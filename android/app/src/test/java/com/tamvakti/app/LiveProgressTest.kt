package com.tamvakti.app

import org.junit.Assert.assertEquals
import org.junit.Test

class LiveProgressTest {
    private val min = 60_000L

    @Test fun gecenVakittenSiradakineDakikaOlarakIlerler() {
        assertEquals(LiveProgress(total = 180, done = 45), LiveProgress.of(0L, 180 * min, 45 * min))
    }

    @Test fun aralikDisindakiAnSinirlaraCekilir() {
        assertEquals(0, LiveProgress.of(10 * min, 70 * min, 0L).done)
        assertEquals(60, LiveProgress.of(10 * min, 70 * min, 500 * min).done)
    }

    @Test fun birDakikadanKisaAralikSifirUzunlukluParcaUretmez() {
        assertEquals(LiveProgress(total = 1, done = 0), LiveProgress.of(0L, 30_000L, 10_000L))
    }
}
