package com.tamvakti.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlin.concurrent.thread

/** Cihaz yeniden açılınca / uygulama güncellenince / alarm izni değişince alarmları yeniden kurar. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext
        val pending = goAsync()
        thread(name = "tamvakti-boot-reschedule") {
            try {
                Scheduler.reschedule(app)
            } catch (_: Exception) {
            } finally {
                pending.finish()
            }
        }
    }
}
