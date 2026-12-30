package com.tamvakti.app

import java.io.File

/**
 * Uygulama içi güncelleyicinin önbellekte bıraktığı dosyaları güvenli biçimde temizler.
 *
 * Güncelleyici (`MainActivity.startApkDownload`) yalnızca `cacheDir/updates` altında iki dosya yazar:
 *  - [PARTIAL_APK_NAME]: indirme sürerken yazılan geçici dosya
 *  - [CACHED_APK_NAME]: indirme bitince kuruluma hazırlanan APK
 *
 * Kurallar:
 *  - Aktif indirme sürüyorsa ([cleanup] `isDownloading = true`) hiçbir dosya silinmez.
 *  - Yalnızca yukarıdaki iki güncelleyici dosyası hedeflenir; aynı dizindeki diğer dosyalara dokunulmaz.
 *  - Aktif indirme yokken kalan [PARTIAL_APK_NAME] yarım kalmış geçici dosyadır ve silinir.
 *  - [CACHED_APK_NAME] için sürüm kodu okunur: APK'nın `versionCode` değeri
 *    `installedVersionCode` değerinden büyükse bekleyen geçerli güncelleme olarak korunur; kurulu
 *    sürüme eşit veya daha eskiyse, ayrıca okunamıyor/geçersizse silinir.
 *  - Dizin yoksa veya silme/okuma başarısız olursa sessizce ve çökmeden döner.
 */
object UpdateCacheCleanup {
    const val UPDATE_DIR_NAME = "updates"
    const val CACHED_APK_NAME = "TamVakti-update.apk"
    const val PARTIAL_APK_NAME = "TamVakti-partial.apk"

    private val UPDATER_FILES = setOf(CACHED_APK_NAME, PARTIAL_APK_NAME)

    data class CleanupResult(
        val skippedActiveDownload: Boolean = false,
        val deleted: List<String> = emptyList(),
        val kept: List<String> = emptyList()
    )

    /**
     * @param cacheDir uygulamanın `cacheDir` klasörü; güncelleme dosyaları `cacheDir/updates` altında aranır
     * @param installedVersionCode kurulu uygulamanın `versionCode` değeri
     * @param isDownloading aktif indirme sürüyorsa `true`; `true` ise hiçbir dosya silinmez
     * @param readVersionCode APK dosyasından sürüm kodunu okur; bozuk/okunamayan/yanlış paket için `null`
     */
    fun cleanup(
        cacheDir: File?,
        installedVersionCode: Long,
        isDownloading: Boolean,
        readVersionCode: (File) -> Long?
    ): CleanupResult {
        if (isDownloading) return CleanupResult(skippedActiveDownload = true)
        if (cacheDir == null) return CleanupResult()

        val updateDir = File(cacheDir, UPDATE_DIR_NAME)
        if (!updateDir.isDirectory) return CleanupResult()

        val entries = try {
            updateDir.listFiles()
        } catch (_: Exception) {
            null
        } ?: return CleanupResult()

        val deleted = ArrayList<String>()
        val kept = ArrayList<String>()
        for (entry in entries) {
            if (entry.name !in UPDATER_FILES || !entry.isFile) continue
            try {
                val shouldDelete = if (entry.name == PARTIAL_APK_NAME) {
                    true
                } else {
                    val versionCode = try {
                        readVersionCode(entry)
                    } catch (_: Exception) {
                        null
                    }
                    versionCode == null || versionCode <= installedVersionCode
                }
                if (shouldDelete) {
                    if (entry.delete()) deleted.add(entry.name) else kept.add(entry.name)
                } else {
                    kept.add(entry.name)
                }
            } catch (_: Exception) {
                kept.add(entry.name)
            }
        }
        return CleanupResult(deleted = deleted, kept = kept)
    }
}
