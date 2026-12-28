package com.tamvakti.app

import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.os.Bundle
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat

/**
 * Android 16 canlı bildirimi (HyperOS adası): Notification.ProgressStyle + "promoted ongoing".
 * Canlı bildirim özel RemoteViews kabul etmez; eski sürümler Notifs.postOngoing içindeki özel görünümü kullanır.
 */
@RequiresApi(36)
internal object LiveUpdate {

    // compileSdk 36.0'da setRequestPromotedOngoing yok; platformun okuduğu extra doğrudan yazılır.
    private const val EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing"

    fun build(
        ctx: Context, city: String, prev: Store.NextPrayer,
        nextName: String, nextTime: String, targetMillis: Long, now: Long
    ): Notification {
        val accent = ContextCompat.getColor(ctx, R.color.notif_accent)
        val progress = LiveProgress.of(prev.millis, targetMillis, now)
        val style = Notification.ProgressStyle()
            .setStyledByProgress(true)
            .setProgressSegments(listOf(Notification.ProgressStyle.Segment(progress.total).setColor(accent)))
            .setProgress(progress.done)
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return Notification.Builder(ctx, Notifs.CH_ONGOING)
            .setSmallIcon(R.drawable.ic_stat_tamvakti)
            .setColor(accent)
            .setContentTitle("$nextName $nextTime")
            .setContentText("${prev.name} ${prev.time} • $city")
            .setContentIntent(Notifs.openAppIntent(ctx))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            // Durum çubuğu hapı canlı geri sayan chronometer'dan beslenir (statik kısa metin bayatlardı).
            .setShowWhen(true)
            .setWhen(targetMillis)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setStyle(style)
            .addExtras(Bundle().apply {
                putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, nm.canPostPromotedNotifications())
            })
            .build()
    }
}
