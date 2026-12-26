package com.tamvakti.app

import java.util.Calendar
import java.util.TimeZone

/** Alarm planının saatle ilgili saf kuralları (Android bağımlılığı yok, birim testi var). */
object PlanTime {
    private const val MIN = 60_000L
    private val TRAILING_TIME = Regex("""\d{1,2}:\d{2}$""")

    /** Vakit anı değişmez; ekranda yazan "HH:MM" telefonun güncel dilimine göre üretilir. */
    fun hhmm(millis: Long, zone: TimeZone): String {
        val c = Calendar.getInstance(zone).apply { timeInMillis = millis }
        return "%02d:%02d".format(java.util.Locale.ROOT, c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE))
    }

    /** "Konya • 05:10" gibi metnin sonundaki saati değiştirir; saat yoksa metne dokunmaz. */
    fun replaceTrailingTime(text: String, time: String): String = TRAILING_TIME.replace(text, time)

    /**
     * Saat ileri alınınca ya da alarm çok geç teslim edilince geçmiş uyarılar topluca çalmasın.
     * Sessize alma kendi bitiş saatine, plan bitiş uyarısı ise güne bağlı olduğundan atlanmaz.
     */
    fun isStale(type: String, t: Long, now: Long): Boolean {
        if (t <= 0L) return false
        val grace = when (type) {
            "reminder" -> 10 * MIN
            "vakit", "kerahat" -> 30 * MIN
            else -> return false
        }
        return now - t > grace
    }
}
