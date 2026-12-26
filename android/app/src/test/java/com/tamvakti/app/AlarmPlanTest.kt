package com.tamvakti.app

import android.media.AudioManager
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AlarmPlanTest {
    private fun event(time: Long, type: String = "prayer") = JSONObject().put("t", time).put("type", type)

    @Test
    fun groupsEqualTimesAndLimitsTheWindowByAlarmCount() {
        val events = JSONArray((121 downTo 1).map { event(it.toLong()) })
            .put(event(1, "kerahat"))
            .put(event(0))
        val window = AlarmPlan.window(events, now = 0)
        assertEquals((1L..120L).toList(), window.map { it.time })
        val first = JSONArray(window.first().payload())
        assertEquals("prayer", first.getJSONObject(0).getString("type"))
        assertEquals("kerahat", first.getJSONObject(1).getString("type"))
        assertEquals(2, first.length())

        var remaining = window.size
        repeat(89) { remaining = AlarmPlan.remainingAfterDelivery(remaining) }
        assertFalse(AlarmPlan.shouldRefill(remaining))
        remaining = AlarmPlan.remainingAfterDelivery(remaining)
        assertEquals(30, remaining)
        assertTrue(AlarmPlan.shouldRefill(remaining))
        assertEquals((91L..121L).toList(), AlarmPlan.window(events, now = 90).map { it.time })
        assertEquals(0, AlarmPlan.remainingAfterDelivery(0))
    }

    @Test
    fun explicitEndWinsAndOldPlansFindTheirLaterEnd() {
        val legacyStart = event(10, "silent_start")
        val explicitStart = event(20, "silent_start").put("until", 50)
        val unmatched = event(65, "silent_start")
        val window = AlarmPlan.window(JSONArray(listOf(legacyStart, explicitStart, unmatched, event(40, "silent_end"))), 0)
        assertEquals(listOf(10L, 20L, 40L), window.map { it.time })
        assertEquals(40L, window[0].events.single().getLong("until"))
        assertEquals(50L, window[1].events.single().getLong("until"))
        assertFalse(legacyStart.has("until"))
    }

    @Test
    fun aDeliverySkipsStaleAlertsAndDelaysOnlyLiveSilencingWithVakit() {
        val at = 60 * 60_000L
        val batch = JSONArray(listOf(
            event(at, "silent_start").put("until", at + 20 * 60_000L),
            event(at, "vakit"),
            event(at - 11 * 60_000L, "reminder"),
            event(at, "silent_end")
        ))
        val onTime = AlarmPlan.delivery(batch, at)
        assertEquals(listOf("vakit", "silent_end"), onTime.events.map { it.getString("type") })
        assertEquals(at + 20 * 60_000L, onTime.silentUntil)
        assertTrue(onTime.delaySilencing)

        val late = AlarmPlan.delivery(batch, at + 31 * 60_000L)
        assertEquals("silent_end", late.events.single().getString("type"))
        assertEquals(0L, late.silentUntil)
        assertFalse(late.delaySilencing)
    }

    @Test
    fun silencingExtendsOnlyAnOwnedIntervalAndEndsAtTheDeadline() {
        val normal = AudioManager.RINGER_MODE_NORMAL
        val vibrate = AudioManager.RINGER_MODE_VIBRATE
        assertEquals(40L, Silencer.untilForStart(false, normal, 0, 40, 10))
        assertNull(Silencer.untilForStart(false, normal, 0, 10, 10))
        assertNull(Silencer.untilForStart(false, vibrate, 0, 40, 10))
        assertNull(Silencer.untilForStart(true, normal, 40, 50, 10))
        assertEquals(50L, Silencer.untilForStart(true, vibrate, 40, 50, 10))
        assertEquals(50L, Silencer.untilForStart(true, vibrate, 50, 40, 10))
        assertFalse(Silencer.hasExpired(false, 40, 50))
        assertFalse(Silencer.hasExpired(true, 50, 49))
        assertTrue(Silencer.hasExpired(true, 50, 50))
        assertTrue(Silencer.hasExpired(true, 0, 50)) // Eski saklı durum
    }
}
