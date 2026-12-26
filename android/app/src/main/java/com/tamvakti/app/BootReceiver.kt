package com.tamvakti.app

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.TimeZone
import kotlin.concurrent.thread

/** Cihaz yeniden açılınca / uygulama güncellenince / alarm izni değişince alarmları yeniden kurar. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_TIME_CHANGED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED -> Unit
            else -> return
        }
        val app = context.applicationContext
        val pending = goAsync()
        thread(name = "tamvakti-boot-reschedule") {
            try {
                // Süreç zaten açıksa eski dilim önbellekte kalabiliyor.
                if (intent.action == Intent.ACTION_TIMEZONE_CHANGED) TimeZone.setDefault(null)
                Scheduler.reschedule(app)
            } catch (_: Exception) {
            } finally {
                pending.finish()
            }
        }
    }
}
