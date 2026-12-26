package com.tamvakti.app

import org.junit.Assert.assertEquals
import org.junit.Test

class PageQueueTest {
    @Test
    fun sayfaHazirOlmadanGelenlerSiraylaBekletilirSonraBirKezCalisir() {
        val ran = mutableListOf<String>()
        val queue = PageQueue { ran.add(it) }

        queue.run("a")
        queue.run("b")
        assertEquals(emptyList<String>(), ran)

        queue.ready()
        queue.run("c")
        queue.ready()
        assertEquals(listOf("a", "b", "c"), ran)
    }
}
