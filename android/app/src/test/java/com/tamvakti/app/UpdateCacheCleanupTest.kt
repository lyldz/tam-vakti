package com.tamvakti.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class UpdateCacheCleanupTest {
    @get:Rule
    val temp = TemporaryFolder()

    private val installedVersionCode = 25_700L

    private fun updatesDir(): File =
        File(temp.root, UpdateCacheCleanup.UPDATE_DIR_NAME).apply { mkdirs() }

    private fun file(dir: File, name: String, content: String = "içerik"): File =
        File(dir, name).apply { writeText(content) }

    @Test
    fun kuruluSurumeEsitVeyaEskiApkSilinir() {
        val updates = updatesDir()
        val cached = file(updates, UpdateCacheCleanup.CACHED_APK_NAME)

        val equal = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            installedVersionCode
        }
        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), equal.deleted)
        assertFalse(cached.exists())

        file(updates, UpdateCacheCleanup.CACHED_APK_NAME)
        val older = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            installedVersionCode - 100
        }
        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), older.deleted)
        assertFalse(cached.exists())
    }

    @Test
    fun yeniSurumGuncellemeApkKorunur() {
        val updates = updatesDir()
        val cached = file(updates, UpdateCacheCleanup.CACHED_APK_NAME)

        val result = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            installedVersionCode + 100
        }

        assertEquals(emptyList<String>(), result.deleted)
        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), result.kept)
        assertTrue(cached.exists())
    }

    @Test
    fun aktifIndirmedeHicbirSeySilinmez() {
        val updates = updatesDir()
        val cached = file(updates, UpdateCacheCleanup.CACHED_APK_NAME)
        val partial = file(updates, UpdateCacheCleanup.PARTIAL_APK_NAME)
        var reads = 0

        val result = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = true) {
            reads++
            null
        }

        assertTrue(result.skippedActiveDownload)
        assertEquals(emptyList<String>(), result.deleted)
        assertEquals(emptyList<String>(), result.kept)
        assertEquals(0, reads)
        assertTrue(cached.exists())
        assertTrue(partial.exists())
    }

    @Test
    fun ayniDizindekiIlgisizDosyalarKorunur() {
        val updates = updatesDir()
        val other = file(updates, "other.txt")
        val cacheBin = file(updates, "cache.bin")
        val otherApk = file(updates, "TamVakti-baska.apk")
        val staleApk = file(updates, UpdateCacheCleanup.CACHED_APK_NAME)

        val result = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            installedVersionCode - 100
        }

        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), result.deleted)
        assertFalse(staleApk.exists())
        assertTrue(other.exists())
        assertTrue(cacheBin.exists())
        assertTrue(otherApk.exists())
    }

    @Test
    fun eksikDizinVeBozukApkCokertmez() {
        val missing = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            throw IllegalStateException("dizin yokken okunmamalı")
        }
        assertEquals(emptyList<String>(), missing.deleted)
        assertEquals(emptyList<String>(), missing.kept)

        val updates = updatesDir()
        val corrupt = file(updates, UpdateCacheCleanup.CACHED_APK_NAME, "bozuk apk")

        val unreadable = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) { null }
        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), unreadable.deleted)
        assertFalse(corrupt.exists())

        file(updates, UpdateCacheCleanup.CACHED_APK_NAME, "bozuk apk")
        val throwingReader = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            throw IllegalStateException("okunamadı")
        }
        assertEquals(listOf(UpdateCacheCleanup.CACHED_APK_NAME), throwingReader.deleted)
        assertFalse(corrupt.exists())
    }

    @Test
    fun yarimKalanGeciciDosyaSilinirVeOkunmaz() {
        val updates = updatesDir()
        val partial = file(updates, UpdateCacheCleanup.PARTIAL_APK_NAME, "yarım")
        var reads = 0

        val result = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) {
            reads++
            installedVersionCode + 100
        }

        assertEquals(listOf(UpdateCacheCleanup.PARTIAL_APK_NAME), result.deleted)
        assertEquals(0, reads)
        assertFalse(partial.exists())
    }

    @Test
    fun guncelleyiciDosyaAdiylaDizinVarsaDokunulmaz() {
        val updates = updatesDir()
        val dir = File(updates, UpdateCacheCleanup.CACHED_APK_NAME).apply { mkdirs() }

        val result = UpdateCacheCleanup.cleanup(temp.root, installedVersionCode, isDownloading = false) { null }

        assertEquals(emptyList<String>(), result.deleted)
        assertTrue(dir.isDirectory)
    }
}
