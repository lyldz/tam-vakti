package com.tamvakti.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.TimeZone

class PlanTimeTest {
    private fun zone(id: String) = TimeZone.getTimeZone(id)

    // 2027-10-05T10:10:00Z
    private val t = 1_822_731_000_000L

    @Test
    fun sameInstantIsWrittenInTheNewZone() {
        assertEquals("13:10", PlanTime.hhmm(t, zone("Europe/Istanbul")))
        assertEquals("12:10", PlanTime.hhmm(t, zone("Europe/Berlin")))
        assertEquals("06:10", PlanTime.hhmm(t, zone("America/New_York")))
    }

    @Test
    fun daylightSavingIsAppliedPerInstant() {
        // Berlin 28 Mart 2027: 00:59Z = 01:59 (+1), 01:00Z = 03:00 (+2)
        val before = 1_806_195_540_000L
        assertEquals("01:59", PlanTime.hhmm(before, zone("Europe/Berlin")))
        assertEquals("03:00", PlanTime.hhmm(before + 60_000L, zone("Europe/Berlin")))
    }

    @Test
    fun onlyTheTrailingTimeIsReplaced() {
        assertEquals("Ilgın • 12:10", PlanTime.replaceTrailingTime("Ilgın • 13:10", "12:10"))
        assertEquals("Güneş doğdu.", PlanTime.replaceTrailingTime("Güneş doğdu.", "12:10"))
    }

    @Test
    fun lateAlertsAreDroppedButSilencingAndExpiryAreNot() {
        val min = 60_000L
        assertFalse(PlanTime.isStale("vakit", t, t + 5 * min))
        assertTrue(PlanTime.isStale("vakit", t, t + 60 * min))
        assertTrue(PlanTime.isStale("kerahat", t, t + 60 * min))
        assertTrue(PlanTime.isStale("reminder", t, t + 15 * min))
        assertFalse(PlanTime.isStale("silent_start", t, t + 60 * min))
        assertFalse(PlanTime.isStale("expiry", t, t + 600 * min))
        assertFalse(PlanTime.isStale("vakit", 0L, t))
    }
}
