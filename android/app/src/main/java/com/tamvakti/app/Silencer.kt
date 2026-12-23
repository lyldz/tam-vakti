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
        if (untilMillis <= System.currentTimeMillis()) return
        if (!hasPolicyAccess(ctx)) return
        val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val p = Store.prefs(ctx)
        val owned = p.getBoolean(KEY, false)
        if (owned && am.ringerMode == AudioManager.RINGER_MODE_VIBRATE) {
            val until = maxOf(untilMillis, p.getLong(KEY_UNTIL, 0L))
            p.edit().putLong(KEY_UNTIL, until).apply()
            return
        }
        // Yalnızca telefon normal moddaysa ve biz henüz sessize almadıysak
        if (am.ringerMode == AudioManager.RINGER_MODE_NORMAL && !owned) {
            try {
                am.ringerMode = AudioManager.RINGER_MODE_VIBRATE
                p.edit().putBoolean(KEY, true).putLong(KEY_UNTIL, untilMillis).apply()
            } catch (e: SecurityException) {
            }
        }
    }

    /** Telefon namaz esnasında kapanıp açıldıysa ve sessize alma süresi dolduysa sesi geri açar. */
    @Synchronized
    fun endIfExpired(ctx: Context) {
        val p = Store.prefs(ctx)
        if (!p.getBoolean(KEY, false)) return
        val until = p.getLong(KEY_UNTIL, 0L)
        if (System.currentTimeMillis() >= until) {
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
}
