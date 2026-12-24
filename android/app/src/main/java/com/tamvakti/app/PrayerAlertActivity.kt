package com.tamvakti.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.IntentFilter
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Tam ekran vakit bildirimi. Kilit ekranının üstünde açılır, ekranı uyandırır.
 * Gösterilenler: logo, anlık saat, il/ilçe, giren vakit ve vakte ait kısa bilgi.
 */
class PrayerAlertActivity : AppCompatActivity() {
    private val handler = Handler(Looper.getMainLooper())
    private val screenOffReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            finishAndRemoveTask() // kullanıcı ekranı kapattı
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showOverLockscreen()
        androidx.core.view.WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_prayer_alert)
        // Android 15+ kenardan kenara çizer: durum/navigasyon çubuğu ve çentik boşluklarını uygula
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.alertRoot)) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        // Her zaman Arctic koyu tema: çubuk renkleri koyu, simgeler açık
        val bg = androidx.core.content.ContextCompat.getColor(this, R.color.alert_bg)
        @Suppress("DEPRECATION")
        run { window.statusBarColor = bg; window.navigationBarColor = bg }
        androidx.core.view.WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        bind(intent)
        findViewById<Button>(R.id.alertClose).setOnClickListener {
            Notifs.cancelAlert(this, Notifs.ID_ALERT_VAKIT)
            finishAndRemoveTask()
        }
        findViewById<Button>(R.id.alertOpen).setOnClickListener {
            Notifs.cancelAlert(this, Notifs.ID_ALERT_VAKIT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val km = getSystemService(Context.KEYGUARD_SERVICE) as? android.app.KeyguardManager
                if (km?.isKeyguardLocked == true) {
                    km.requestDismissKeyguard(this, null)
                }
            }
            startActivity(Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            })
            finishAndRemoveTask()
        }
        // Ekran kapatılana kadar açık kalır; ekran kapanınca kendini kapatır
        androidx.core.content.ContextCompat.registerReceiver(
            this,
            screenOffReceiver,
            IntentFilter(Intent.ACTION_SCREEN_OFF),
            androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED
        )
        scheduleTimeouts()
    }

    private fun scheduleTimeouts() {
        handler.removeCallbacksAndMessages(null)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        // Pil / OLED koruması: varsayılan 60 sn sonra ekranı zorla açık tutmayı bırak, 5 dk sonra pencereyi kapat
        val keepScreenMs = runCatching { Store.fullScreenKeepScreenMs(this) }.getOrDefault(KEEP_SCREEN_MS)
        val autoCloseMs = runCatching { Store.fullScreenAutoCloseMs(this) }.getOrDefault(AUTO_CLOSE_MS)
        handler.postDelayed({ window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }, keepScreenMs)
        handler.postDelayed({ finishAndRemoveTask() }, autoCloseMs)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        bind(intent)
        scheduleTimeouts()
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        try { unregisterReceiver(screenOffReceiver) } catch (e: Exception) {}
        super.onDestroy()
    }

    private fun showOverLockscreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun bind(i: Intent) {
        val name = i.getStringExtra(EXTRA_NAME).orEmpty().ifBlank { "Namaz" }
        val place = i.getStringExtra(EXTRA_PLACE).orEmpty().ifBlank { Store.city(this) }

        findViewById<TextView>(R.id.alertTitle).text = "$name vakti girdi"
        findViewById<TextView>(R.id.alertPlace).text = place.replace("/", " / ")
        val info = i.getStringExtra(EXTRA_INFO).orEmpty().trim()
        findViewById<TextView>(R.id.alertInfo).apply {
            if (info.isNotEmpty()) {
                text = info
                visibility = android.view.View.VISIBLE
            } else {
                text = ""
                visibility = android.view.View.GONE
            }
        }
        val next = Store.nextPrayer(this, 5_000L)
        findViewById<TextView>(R.id.alertNext).apply {
            if (next != null) {
                text = "Sıradaki: ${next.name} · ${next.time}"
                visibility = android.view.View.VISIBLE
            } else {
                visibility = android.view.View.GONE
            }
        }
    }

    companion object {
        const val EXTRA_NAME = "pa_name"
        const val EXTRA_TIME = "pa_time"
        const val EXTRA_PLACE = "pa_place"
        const val EXTRA_INFO = "pa_info"
        private const val KEEP_SCREEN_MS = 60 * 1000L
        private const val AUTO_CLOSE_MS = 5 * 60 * 1000L

        fun intent(ctx: Context, name: String, time: String, place: String, info: String): Intent =
            Intent(ctx, PrayerAlertActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(EXTRA_NAME, name)
                putExtra(EXTRA_TIME, time)
                putExtra(EXTRA_PLACE, place)
                putExtra(EXTRA_INFO, info)
            }
    }
}
