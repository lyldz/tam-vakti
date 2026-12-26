package com.tamvakti.app

/**
 * Sayfa yüklenmeden gelen JS çağrılarını bekletir. Dosya seçici açıkken süreç kapanırsa sonuç,
 * WebView sayfayı yeniden yüklemeden önce teslim edilir ve `window.app` henüz yoktur.
 * Yalnızca ana iş parçacığından kullanılır.
 */
class PageQueue(private val evaluate: (String) -> Unit) {
    private var loaded = false
    private val waiting = mutableListOf<String>()

    fun run(js: String) {
        if (loaded) evaluate(js) else waiting.add(js)
    }

    fun ready() {
        loaded = true
        waiting.forEach(evaluate)
        waiting.clear()
    }
}
