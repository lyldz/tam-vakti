package com.tamvakti.app

import org.json.JSONArray
import org.json.JSONObject

/** Scheduler ve AlarmReceiver'ın kullandığı, Android hizmetlerinden bağımsız plan kuralları. */
internal object AlarmPlan {
    const val WINDOW = 120
    private const val REFILL_AT = 30

    data class Batch(val time: Long, val events: List<JSONObject>) {
        fun payload(): String = JSONArray(events).toString()
    }

    data class Delivery(val events: List<JSONObject>, val silentUntil: Long, val delaySilencing: Boolean)

    fun window(events: JSONArray?, now: Long): List<Batch> {
        val upcoming = objects(events).filter { it.optLong("t") > now }.sortedBy { it.optLong("t") }
        return upcoming.groupBy { it.optLong("t") }.entries.take(WINDOW).mapNotNull { (time, group) ->
            val batch = group.mapNotNull { event ->
                if (event.optString("type") != "silent_start" || event.optLong("until") > time) {
                    event
                } else {
                    // Önceki sürümlerde başlangıç kaydı bitiş zamanını içermiyordu.
                    val end = upcoming.firstOrNull { it.optLong("t") > time && it.optString("type") == "silent_end" }
                    end?.let { JSONObject(event.toString()).put("until", it.optLong("t")) }
                }
            }
            if (batch.isEmpty()) null else Batch(time, batch)
        }
    }

    fun remainingAfterDelivery(remaining: Int): Int = (remaining - 1).coerceAtLeast(0)

    fun shouldRefill(remaining: Int): Boolean = remaining <= REFILL_AT

    fun delivery(payload: JSONArray, now: Long): Delivery {
        val events = objects(payload).filterNot { PlanTime.isStale(it.optString("type"), it.optLong("t"), now) }
        val (starts, alerts) = events.partition { it.optString("type") == "silent_start" }
        val until = starts.maxOfOrNull { it.optLong("until") }?.takeIf { it > now } ?: 0L
        return Delivery(alerts, until, until > 0L && alerts.any { it.optString("type") == "vakit" })
    }

    private fun objects(array: JSONArray?): List<JSONObject> =
        if (array == null) emptyList() else (0 until array.length()).mapNotNull { array.optJSONObject(it) }
}
