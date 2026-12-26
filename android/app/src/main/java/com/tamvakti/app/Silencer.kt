package com.tamvakti.app

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

/** Namaz süresince telefonu titreşime alır, sonra eski haline döndürür. */
object Silencer {
    private const val KEY = "silenced_by_us"
    private const val KEY_UNTIL = "silenced_until"

    fun hasPolicyAccess(ctx: Context): Boolean {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return nm.isNotificationPolicyAccessGranted
    }

    @Synchronized
    fun start(ctx: Context, untilMillis: Long) {
        val now = System.currentTimeMillis()
        if (untilMillis <= now) return
        if (!hasPolicyAccess(ctx)) return
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val p = Store.prefs(ctx)
        val owned = p.getBoolean(KEY, false)
        val until = untilForStart(owned, am.ringerMode, p.getLong(KEY_UNTIL, 0L), untilMillis, now) ?: return
        if (owned) {
            p.edit().putLong(KEY_UNTIL, until).apply()
            return
        }
        try {
            am.ringerMode = AudioManager.RINGER_MODE_VIBRATE
            p.edit().putBoolean(KEY, true).putLong(KEY_UNTIL, until).apply()
        } catch (e: SecurityException) {
        }
    }

    /** Telefon namaz esnasında kapanıp açıldıysa ve sessize alma süresi dolduysa sesi geri açar. */
    @Synchronized
    fun endIfExpired(ctx: Context) {
        val p = Store.prefs(ctx)
        if (hasExpired(p.getBoolean(KEY, false), p.getLong(KEY_UNTIL, 0L), System.currentTimeMillis())) {
            end(ctx)
        }
    }

    @Synchronized
    fun end(ctx: Context) {
        val p = Store.prefs(ctx)
        if (!p.getBoolean(KEY, false)) return
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        // Kullanıcı bu arada kendisi değiştirdiyse dokunma
        if (am.ringerMode == AudioManager.RINGER_MODE_VIBRATE) {
            try {
                am.ringerMode = AudioManager.RINGER_MODE_NORMAL
            } catch (e: SecurityException) {
                return
            }
        }
        p.edit().remove(KEY).remove(KEY_UNTIL).apply()
    }

    internal fun untilForStart(owned: Boolean, mode: Int, storedUntil: Long, requestedUntil: Long, now: Long): Long? =
        when {
            requestedUntil <= now -> null
            owned && mode == AudioManager.RINGER_MODE_VIBRATE -> maxOf(storedUntil, requestedUntil)
            !owned && mode == AudioManager.RINGER_MODE_NORMAL -> requestedUntil
            else -> null
        }

    internal fun hasExpired(owned: Boolean, until: Long, now: Long): Boolean = owned && now >= until
}
