package com.tamvakti.app

/** Canlı bildirim ilerleme çubuğu (dakika): geçen vakitten sıradaki vakte. Saf Kotlin, birim testlenir. */
data class LiveProgress(val total: Int, val done: Int) {
    companion object {
        fun of(prevMillis: Long, targetMillis: Long, now: Long): LiveProgress {
            val total = ((targetMillis - prevMillis) / 60_000L).toInt().coerceAtLeast(1)
            val done = ((now - prevMillis) / 60_000L).toInt().coerceIn(0, total)
            return LiveProgress(total, done)
        }
    }
}
