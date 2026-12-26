package com.tamvakti.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import org.json.JSONArray

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val batch = intent.getStringExtra("events")
        if (batch != null) {
            val app = context.applicationContext
            val events = JSONArray(batch)
            var silentUntil = 0L
            var hasVakit = false
            for (i in 0 until events.length()) {
                val event = events.optJSONObject(i) ?: continue
                if (PlanTime.isStale(event.optString("type"), event.optLong("t"), System.currentTimeMillis())) continue
                if (event.optString("type") == "silent_start") {
                    silentUntil = event.optLong("until")
                    continue
                }
                if (event.optString("type") == "vakit") hasVakit = true
                handle(
                    app, event.optString("type"), event.optString("title"), event.optString("body"),
                    event.optString("mode"), 0, event.optString("name"), event.optString("time"),
                    event.optString("info"), refreshState = false
                )
            }
            refresh(app)
            Scheduler.rescheduleIfNeeded(app)
            if (silentUntil > 0L) {
                // Aynı alarmda teslim: ikinci bir alarm uyku modunda gecikebiliyor.
                // Vakit sesi başlayabilsin diye titreşime kısa bir süre sonra geçilir.
                if (hasVakit) {
                    val pending = goAsync()
                    Handler(Looper.getMainLooper()).postDelayed({
                        try { Silencer.start(app, silentUntil) } finally { pending.finish() }
                    }, 1500L)
                } else {
                    Silencer.start(app, silentUntil)
                }
            }
            return
        }

        handle(
            context,
            intent.getStringExtra("type") ?: return,
            intent.getStringExtra("title") ?: "Tam Vakti",
            intent.getStringExtra("body") ?: "",
            intent.getStringExtra("mode") ?: "bip",
            intent.getIntExtra("id", 1),
            intent.getStringExtra("name") ?: "",
            intent.getStringExtra("time") ?: "",
            intent.getStringExtra("info") ?: "",
            intent.getBooleanExtra("force_fs", false),
            intent.getLongExtra("until", 0L)
        )
    }

    companion object {
        /** mode: "bip" = telefonun bildirim sesi, "sessiz" = sessiz bildirim. */
        fun handle(
            ctx: Context, type: String, title: String, body: String, mode: String, id: Int,
            name: String = "", time: String = "", info: String = "", forceFullScreen: Boolean = false,
            silentUntil: Long = 0L, refreshState: Boolean = true
        ) {
            val app = ctx.applicationContext
            Silencer.endIfExpired(app)
            if (type == "ongoing_tick") { Notifs.refreshOngoing(app); return }
            when (type) {
                "reminder" -> {
                    // Vakit bildirimi kapalı olsa bile hatırlatma sıradaki vakit girince kendiliğinden silinsin
                    val next = Store.nextPrayer(app)
                    val remain = if (next != null) {
                        (next.millis - System.currentTimeMillis()).coerceIn(5 * 60_000L, 60 * 60_000L)
                    } else 45 * 60_000L
                    Notifs.postAlert(app, Notifs.ID_ALERT_REMINDER, title, body, quiet = mode == "sessiz", timeoutMs = remain)
                }
                "vakit" -> {
                    // Vakit girince önceki "vakitten önce" hatırlatması ve kerahat bildirimini temizle
                    Notifs.cancelAlert(app, Notifs.ID_ALERT_REMINDER)
                    Notifs.cancelAlert(app, Notifs.ID_ALERT_KERAHAT)
                    // Vakit girişinde (ve ayar açıksa) tam ekran bildirim; sessiz modda tam ekran açılmaz (test hariç)
                    var fs: Intent? = null
                    if (forceFullScreen || (mode != "sessiz" && Store.fullScreenEnabled(app))) {
                        val alert = PrayerAlertActivity.intent(app, name.ifBlank { title.removeSuffix(" vakti girdi") }, time, Store.city(app), info)
                        val pm = app.getSystemService(Context.POWER_SERVICE) as? android.os.PowerManager
                        val screenOn = pm?.isInteractive ?: true
                        // Ekran açıkken overlay izniyle doğrudan aç; ekran kapalıyken sistemin setFullScreenIntent mekanizmasını kullan
                        var launched = false
                        if (screenOn && Settings.canDrawOverlays(app)) {
                            try { app.startActivity(alert); launched = true } catch (e: Exception) {}
                        }
                        if (!launched) fs = alert
                    }
                    val next = Store.nextPrayer(app, 5_000L)
                    val cleanBody = when {
                        time.isNotBlank() && next != null -> "$time · Sıradaki: ${next.name} ${next.time}"
                        time.isNotBlank() -> time
                        next != null -> "Sıradaki: ${next.name} ${next.time}"
                        else -> body
                    }
                    Notifs.postAlert(app, Notifs.ID_ALERT_VAKIT, title, cleanBody, quiet = mode == "sessiz", fullScreen = fs, timeoutMs = 60 * 60_000L)
                }
                "kerahat" -> Notifs.postAlert(app, Notifs.ID_ALERT_KERAHAT, title, body, quiet = true, timeoutMs = Store.kerahatMs(app))
                "expiry" -> Notifs.postAlert(app, Notifs.ID_ALERT_EXPIRY, title, body, quiet = true)
                "silent_start" -> Silencer.start(app, silentUntil)
                "silent_end" -> Unit // Sürenin dolması yukarıda denetlenir.
                else -> {}
            }
            if (refreshState) refresh(app)
            if (id >= 5000) Scheduler.rescheduleIfNeeded(app)
        }

        private fun refresh(app: Context) {
            PrayerWidget.updateAll(app)
            Notifs.refreshOngoing(app)
        }
    }
}
