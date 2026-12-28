package com.tamvakti.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/** Tüm bildirim kanalları ve bildirim oluşturma işleri. */
object Notifs {
    const val CH_ONGOING = "tamvakti_ongoing"
    const val CH_ALERT = "tamvakti_alert"
    const val CH_QUIET = "tamvakti_quiet"
    const val ID_ONGOING = 2026
    const val ID_ALERT_VAKIT = 3001
    const val ID_ALERT_REMINDER = 3002
    const val ID_ALERT_KERAHAT = 3003
    const val ID_ALERT_EXPIRY = 3004

    fun createChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        nm.createNotificationChannel(
            NotificationChannel(CH_ONGOING, "Tam Vakti Sabit Sayaç", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Bildirim çubuğunda sıradaki vakti ve kalan süreyi gösterir"
                setShowBadge(false)
            }
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_ALERT, "Vakit bildirimleri", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Vakit girişi ve vakit öncesi hatırlatmalar (sesi telefon ayarlarından değiştirebilirsiniz)"
                setSound(
                    RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                enableVibration(true)
            }
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_QUIET, "Vakit Uyarıları (sessiz)", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Sessiz vakit ve kerahat bildirimleri"
                setSound(null, null)
                enableVibration(false)
            }
        )
    }

    /** Kullanıcı vakit bildirim kanalını (ya da tüm bildirimleri) sistem ayarlarından kapatmış mı? */
    fun alertChannelOk(ctx: Context): Boolean {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!nm.areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            createChannels(ctx)
            val ch = nm.getNotificationChannel(activeChannelId(ctx))
            if (ch != null && ch.importance == NotificationManager.IMPORTANCE_NONE) return false
        }
        return true
    }

    /** Vakit bildirimlerinin şu an gittiği kanal (sessiz modda ayrı kanal). */
    fun activeChannelId(ctx: Context): String =
        if (Store.quietMode(ctx)) CH_QUIET else alertChannelId(ctx)

    /** Kanal adında görünen ses adları. */
    private val TONE_LABELS = mapOf(
        "cagri" to "Çağrı", "billur" to "Billur", "seher" to "Seher", "damla" to "Damla",
        "sabahcani" to "Sabah Çanı", "sudamlasi" to "Su Damlası", "neynefesi" to "Ney Nefesi",
        "udteli" to "Ud Teli", "kanun" to "Kanun Çiseleyişi", "akor" to "Yumuşak Akor"
    )

    /** res/raw/tone_<ad> kaynak kimliği (yoksa 0). */
    fun toneRawId(ctx: Context, tone: String): Int =
        if (Regex("[a-z]{1,20}").matches(tone)) ctx.resources.getIdentifier("tone_$tone", "raw", ctx.packageName) else 0

    /** Seçili ses için vakit kanalı: "telefon" = varsayılan kanal, diğerleri kendi sesli kanalı (kanal sesi sonradan değişmez). */
    fun alertChannelId(ctx: Context): String {
        val tone = Store.tone(ctx)
        val useDefault = tone == "telefon" || toneRawId(ctx, tone) == 0
        val activeId = if (useDefault) CH_ALERT else "tamvakti_alert_$tone"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!useDefault && nm.getNotificationChannel(activeId) == null) {
                val label = TONE_LABELS[tone] ?: tone.replaceFirstChar { it.uppercase() }
                nm.createNotificationChannel(
                    NotificationChannel(activeId, "Vakit bildirimleri ($label)", NotificationManager.IMPORTANCE_HIGH).apply {
                        description = "Tam Vakti $label sesiyle vakit bildirimleri"
                        setSound(
                            android.net.Uri.parse("android.resource://${ctx.packageName}/${toneRawId(ctx, tone)}"),
                            AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                        )
                        enableVibration(true)
                    }
                )
            }
            // Kullanılmayan eski ton kanallarını temizle (ayarlarda kanal birikmesin)
            try {
                for (ch in nm.notificationChannels) {
                    if (ch.id.startsWith("tamvakti_alert_") && ch.id != activeId) {
                        nm.deleteNotificationChannel(ch.id)
                    }
                }
            } catch (e: Exception) {}
        }
        return activeId
    }

    private var tonePlayer: android.media.MediaPlayer? = null
    private var toneRingtone: android.media.Ringtone? = null

    /** Ayarlardaki ses önizlemesi (yaklaşık 2 sn). */
    @Synchronized
    fun playTone(ctx: Context, tone: String) {
        stopTone()
        if (tone == "telefon") {
            try {
                val uri = android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)
                toneRingtone = android.media.RingtoneManager.getRingtone(ctx, uri)?.also { it.play() }
            } catch (e: Exception) {}
            return
        }
        val raw = toneRawId(ctx, tone)
        if (raw == 0) return
        try {
            tonePlayer = android.media.MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                ctx.resources.openRawResourceFd(raw).use { afd ->
                    setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                }
                setOnCompletionListener { stopTone() }
                prepare()
                start()
            }
        } catch (e: Exception) {
            stopTone()
        }
    }

    @Synchronized
    fun stopTone() {
        try { tonePlayer?.release() } catch (e: Exception) {}
        tonePlayer = null
        try { toneRingtone?.stop() } catch (e: Exception) {}
        toneRingtone = null
    }

    fun hasPermission(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED

    fun openAppIntent(ctx: Context): PendingIntent {
        val intent = Intent(ctx, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            ctx, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    @Volatile
    private var cachedLargeIcon: android.graphics.Bitmap? = null

    private fun largeIcon(ctx: Context): android.graphics.Bitmap? {
        cachedLargeIcon?.let { return it }
        return try {
            val opts = android.graphics.BitmapFactory.Options().apply { inSampleSize = 8 }
            android.graphics.BitmapFactory.decodeResource(ctx.resources, R.drawable.logo_full, opts)?.also {
                cachedLargeIcon = it
            }
        } catch (e: Exception) { null }
    }

    fun cancelAlert(ctx: Context, id: Int) {
        try {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(id)
        } catch (e: Exception) {}
    }

    /** Vakit girişi / hatırlatma / kerahat bildirimi. */
    fun postAlert(
        ctx: Context, id: Int, title: String, body: String, quiet: Boolean,
        fullScreen: Intent? = null, timeoutMs: Long = 0L
    ) {
        if (!hasPermission(ctx)) return
        createChannels(ctx)
        val city = Store.city(ctx)
        val builder = NotificationCompat.Builder(ctx, if (quiet) CH_QUIET else alertChannelId(ctx))
            .setSmallIcon(R.drawable.ic_stat_tamvakti)
            .setColor(ContextCompat.getColor(ctx, R.color.primary))
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(openAppIntent(ctx))
            .setPriority(if (quiet) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
        if (timeoutMs > 0L) builder.setTimeoutAfter(timeoutMs)
        if (city.isNotBlank() && city != "Tam Vakti") builder.setSubText(city)
        largeIcon(ctx)?.let { builder.setLargeIcon(it) }
        // Tam ekran bildirim (kilit ekranı / ekran kapalıyken tüm ekranı kaplar; açıkken yukarıdan kayan bildirim olur)
        if (fullScreen != null && !quiet && canUseFullScreen(ctx)) {
            val pi = PendingIntent.getActivity(
                ctx, id, fullScreen, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            builder.setFullScreenIntent(pi, true)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
        }
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(id, builder.build())
    }

    /** Android 14+ tam ekran niyeti kullanıcı iznine bağlıdır; öncesinde manifest izni yeter. */
    fun canUseFullScreen(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return nm.canUseFullScreenIntent()
    }

    /** Durum çubuğundaki sabit bildirim: geçen vakit, sıradaki vakit, ilerleme çubuğu ve geri sayım. */
    fun postOngoing(ctx: Context, city: String, nextName: String, nextTime: String, targetMillis: Long) {
        if (!hasPermission(ctx)) return
        createChannels(ctx)
        val now = System.currentTimeMillis()
        val prev = Store.prevPrayer(ctx)
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        // Android 16+: canlı bildirim (HyperOS adası). Üretilemezse aşağıdaki özel görünüme düşülür.
        if (Build.VERSION.SDK_INT >= 36 && prev != null && targetMillis > now && targetMillis > prev.millis) {
            try {
                nm.notify(ID_ONGOING, LiveUpdate.build(ctx, city, prev, nextName, nextTime, targetMillis, now))
                scheduleTick(ctx, targetMillis)
                return
            } catch (e: Exception) {
                android.util.Log.w("TamVakti", "Canlı bildirim üretilemedi", e)
            }
        }
        val rv = RemoteViews(ctx.packageName, R.layout.notif_ongoing)
        val compactRv = RemoteViews(ctx.packageName, R.layout.notif_ongoing_compact)
        rv.setTextViewText(R.id.nv_next, "$nextName $nextTime")
        compactRv.setTextViewText(R.id.nv_next, "$nextName $nextTime")
        val base = SystemClock.elapsedRealtime()
        val hasTarget = targetMillis > now
        if (prev != null && hasTarget && targetMillis > prev.millis) {
            rv.setTextViewText(R.id.nv_cur, "${prev.name} ${prev.time}")
            val frac = ((now - prev.millis).toDouble() / (targetMillis - prev.millis)).coerceIn(0.0, 1.0)
            val prog = (frac * 1000).toInt()
            rv.setProgressBar(R.id.nv_bar, 1000, prog, false)
            rv.setViewVisibility(R.id.nv_bar, View.VISIBLE)
            compactRv.setProgressBar(R.id.nv_bar, 1000, prog, false)
            compactRv.setViewVisibility(R.id.nv_bar, View.VISIBLE)
            rv.setChronometer(R.id.nv_elapsed, base - (now - prev.millis), "Geçen süre %s", true)
        } else {
            rv.setTextViewText(R.id.nv_cur, city)
            rv.setViewVisibility(R.id.nv_bar, View.GONE)
            compactRv.setViewVisibility(R.id.nv_bar, View.GONE)
            rv.setTextViewText(R.id.nv_elapsed, "")
        }
        if (hasTarget) {
            val targetBase = base + (targetMillis - now)
            rv.setChronometer(R.id.nv_remain, targetBase, "Kalan %s", true)
            rv.setChronometerCountDown(R.id.nv_remain, true)
            compactRv.setChronometer(R.id.nv_remain, targetBase, "%s", true)
            compactRv.setChronometerCountDown(R.id.nv_remain, true)
        } else {
            rv.setTextViewText(R.id.nv_remain, "")
            compactRv.setTextViewText(R.id.nv_remain, "")
        }
        val builder = NotificationCompat.Builder(ctx, CH_ONGOING)
            .setSmallIcon(R.drawable.ic_stat_tamvakti)
            .setColor(ContextCompat.getColor(ctx, R.color.primary))
            .setContentTitle("Tam Vakti • $city")
            .setContentText("Sıradaki: $nextName ($nextTime)")
            .setSubText(city)
            .setStyle(NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(compactRv)
            .setCustomBigContentView(rv)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openAppIntent(ctx))
            .setPriority(NotificationCompat.PRIORITY_LOW)
        nm.notify(ID_ONGOING, builder.build())
        scheduleTick(ctx, targetMillis)
    }

    /** İlerleme çubuğu 10 dk'da bir veya sıradaki vakit sınırında (+2 sn) yenilenir. */
    private fun scheduleTick(ctx: Context, targetMillis: Long = 0L) {
        try {
            val am = ctx.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            val i = Intent(ctx, AlarmReceiver::class.java).apply {
                action = "com.tamvakti.app.ONGOING_TICK"
                putExtra("type", "ongoing_tick")
            }
            val pi = PendingIntent.getBroadcast(
                ctx, 7771, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val now = System.currentTimeMillis()
            val atBoundary = targetMillis > now && (targetMillis - now) <= 10 * 60_000L
            val delay = if (targetMillis > now) {
                minOf(10 * 60_000L, (targetMillis - now) + 2000L).coerceAtLeast(5_000L)
            } else {
                10 * 60_000L
            }
            if (atBoundary) {
                am.setAndAllowWhileIdle(android.app.AlarmManager.RTC, now + delay, pi)
            } else {
                am.set(android.app.AlarmManager.RTC, now + delay, pi)
            }
        } catch (e: Exception) {}
    }

    /** Sabit bildirim kapatıldığında ilerleme çubuğu tazeleme alarmını da iptal eder. */
    fun cancelTick(ctx: Context) {
        try {
            val am = ctx.getSystemService(Context.ALARM_SERVICE) as android.app.AlarmManager
            val i = Intent(ctx, AlarmReceiver::class.java).apply {
                action = "com.tamvakti.app.ONGOING_TICK"
                putExtra("type", "ongoing_tick")
            }
            val pi = PendingIntent.getBroadcast(
                ctx, 7771, i, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pi != null) {
                am.cancel(pi)
                pi.cancel()
            }
        } catch (e: Exception) {}
    }

    fun cancelOngoing(ctx: Context) {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(ID_ONGOING)
        cancelTick(ctx)
    }

    /** Uygulama kapalıyken bile sabit bildirimi sıradaki vakte günceller. */
    fun refreshOngoing(ctx: Context) {
        if (!Store.ongoingEnabled(ctx)) {
            cancelOngoing(ctx)
            return
        }
        val next = Store.nextPrayer(ctx)
        if (next == null) {
            postOngoing(ctx, Store.city(ctx), "Vakitler için uygulamayı açın", "", 0L)
            return
        }
        postOngoing(ctx, Store.city(ctx), next.name, next.time, next.millis)
    }
}
