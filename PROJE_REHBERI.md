# Tam Vakti — Proje Rehberi & Mimari Dokümantasyonu

> **Son Güncelleme:** 2026-12-15 • **`main`:** `v2.14.5` (`versionCode = 25000`, `dec3a7dd`) • **Son yayın:** `v2.14.4` (`versionCode = 24900`) • **Lisans:** `MIT`
> *Not: Proje kurallarının birincil bağlam dosyası [`AGENTS.md`](AGENTS.md), kronolojik proje hafızası [`tamvakti.md`](tamvakti.md) dosyasıdır; bu rehber hızlı mimari özet sunar.*

GitHub durumu (`2026-12-15`): `main` derlemesinin son CI çalışması başarılı ([run 48539661241](https://github.com/lyldz/tam-vakti/actions/runs/48539661241)); denetim başında açık PR yoktu. Bu doküman güncellemesi [PR #8](https://github.com/lyldz/tam-vakti/pull/8) olarak açık ve birleştirilebilir. `v2.14.5` henüz release değil.

---

## 1. Proje Ne Yapar? (Gerçek Mimari & Çalışma Mantığı)

**Tam Vakti**, reklamsız, sade ve çevrimdışı öncelikli bir **WebView (`www/`) + Native Kotlin Android** namaz vakti uygulamasıdır. Yalnızca lacivert/camgöbeği **"Arctic" koyu tema** ile çalışır (açık tema yoktur); Tailwind ve yazı tipleri (`Plus Jakarta Sans`, `JetBrains Mono`, `Amiri`) tamamen yerel pakettedir.

### Temel Çalışma Mantığı
1. **Web Arayüzü & Çevrimdışı Astronomi Motoru (`www/`):**
   - `prayer-engine.js`: Çevrimdışı astronomi motoru + çevrimiçi Aladhan API (4–5 sn zaman aşımı, `localStorage` önbelleği ve `pruneCache()`). 7 hesaplama yöntemi (Diyanet, MWL, ISNA, Umm al-Qura, Mısır, Karaçi, Singapur; varsayılan bölge bazlı `"Otomatik"`), yüksek enlem (`>48.5°`) düzeltmesi ve Kıble Saati hesabı.
   - `app.js`: 6 vakit + saniyelik geri sayım, Sade (`focus`) / Detay (`detail`) ana ekran kipleri, atmosferik güneş yolu yayı, kerahat uyarısı, aylık imsakiye, 81 il / 1002 ilçe (`cities.js`) veya GPS seçimi, kurulum sihirbazı, JSON yedekleme ve 30 günlük alarm ufku üreten `syncNativeSchedule()`.
   - `compass.js`: Zorunlu kalibrasyonlu kıble pusulası (native sensör akışı, `requestAnimationFrame` + EMA alçak geçiren filtre, `±4°` hizalama titreşimi).
   - `settings-store.js`: Merkezi ayar doğrulama/temizleme katmanı (14/14 Node birim testiyle doğrulanır).
2. **Native Kotlin Katmanı (`android/app/src/main/java/com/tamvakti/app/`):**
   - `MainActivity.kt`: WebView dosya erişimi kapalı, dış bağlantılar tarayıcıda açılır, APK indirme yalnızca GitHub'a kısıtlıdır. `AndroidBridge` üzerinden pusula, alarm senkronu, izin durumu, bildirim, ton önizleme, OEM pil ayarları ve JSON yedekleme köprüsünü sağlar.
   - `Scheduler.kt` + `AlarmReceiver.kt` + `BootReceiver.kt`: 30 günlük olay ufkunu `Store.kt` (`SharedPreferences("tamvakti_native")`) içinde tutar; Android `AlarmManager` ~500 sınırına takılmamak için en yakın `WINDOW = 120` olayı kurar ve kalan alarm `<= 30` olunca pencereyi kaydırır (`rescheduleIfNeeded()`). Yeniden başlatma, güncelleme, saat/saat dilimi ve tam alarm izni değişiminde otomatik yeniden kurulur.
   - `Notifs.kt`: Sabit geri sayım bildirimi (Doze uyumlu 10 dk tik), vakit/vakit öncesi bildirimler ve 10 özgün sentez ton (`res/raw/tone_*.wav`) için ton başına ayrı bildirim kanalı (`tamvakti_alert_<tone>`).
   - `PrayerAlertActivity.kt` & `Silencer.kt`: İsteğe bağlı tam ekran vakit bildirimi (kilit ekranı + overlay izniyle açık ekranda) ve namaz vakitlerinde otomatik Rahatsız Etmeyin (DND).
   - `Widgets.kt` (+ eski `PrayerWidget.kt` geriye dönük uyumluluk sınıfı): 7 Arctic ana ekran widget'ı.
3. **İki Dağıtım Flavor'ı:**
   - `github` (`IS_PLAY = false`): İmzalı APK + `src/github/AndroidManifest.xml` (`REQUEST_INSTALL_PACKAGES`, `FileProvider`) ile uygulama içi kendini güncelleme.
   - `play` (`IS_PLAY = true`): Google Play için imzalı AAB; kendini güncelleme kodu/izni bulunmaz.

---

## 2. Klasör ve Dosya Yapısı

### A. Web Katmanı (`www/` ↔ `android/app/src/main/assets/www/`)
| Dosya / Klasör | Görev |
|---|---|
| `www/index.html`, `www/css/{style,fonts}.css`, `www/lib/tailwind/` | Arctic koyu arayüz, yerel yazı tipleri ve yerel Tailwind paketi. |
| `www/js/app.js`, `prayer-engine.js`, `compass.js`, `cities.js`, `settings-store.js` | Ana mantık, astronomi/Aladhan motoru, kıble pusulası, 81 il/1002 ilçe veritabanı ve ayar doğrulama. |
| `android/app/src/main/assets/www/` | `www/` klasörünün birebir eşitlenmiş APK kopyası (`diff -rq` ile 0 fark korunur). |

### B. Native Android, Araçlar & CI/CD
| Dosya / Klasör | Görev |
|---|---|
| `android/app/build.gradle.kts` | `com.tamvakti.app`, `minSdk 24`, `targetSdk/compileSdk 36`, JDK 17, `main` üzerinde `v2.14.5` (`25000`), `github` & `play` flavor'ları, kalıcı release imzası. |
| `android/app/src/main/java/com/tamvakti/app/*.kt` | 10 Kotlin sınıfı (`MainActivity`, `Scheduler`, `AlarmReceiver`, `BootReceiver`, `Notifs`, `PrayerAlertActivity`, `Silencer`, `Store`, `Widgets`, `PrayerWidget`). |
| `android/app/src/main/res/raw/tone_*.wav` | 10 özgün telifsiz sentez bildirim sesi (ezan kaydı yok). |
| `release.sh`, `CODENAMES`, `notes/v*.md` | Tek komutla SemVer sürüm betiği, kod adı tablosu (`2.14 Kuşluk`, `3.0 Fecr`) ve Türkçe sürüm notları. |
| `.github/workflows/build-apk.yml` | `main` push'ta deneme derlemesi (`dev`); `v*` etiketinde imzalı `github` APK + `play` AAB ve GitHub Release üretir. |
| `tools/` | Geliştirme/QA araçları (uygulamaya dahil değil): `smoke.js`, `fit.js`, `shot.js`, `settings*.test.js` (14/14 OK), `sounds/`, `icons/`, `store/`. |
| `AGENTS.md`, `TODO.md`, `tamvakti.md`, `docs/*`, `store/PLAY_STORE.md` | Tek bağlam kaynağı, günlük iş listesi, proje hafızası ve teknik raporlar. |

---

## 3. Tamamlanan Özellikler & Yapılacak İşler

### Tamamlananlar
- [x] 6 vakit + saniyelik geri sayım, güneş yolu yayı, Sade/Detay kipleri, kerahat uyarısı ve aylık imsakiye.
- [x] 7 hesaplama yöntemi (varsayılan Otomatik), çevrimdışı astronomi + Aladhan API, 81 il / 1002 ilçe + GPS.
- [x] Zorunlu kalibrasyonlu kıble pusulası + Kıble Saati, 30 günlük kayan pencereli alarm motoru (`WINDOW = 120`), 10 özgün sentez ton, sabit & tam ekran bildirim, otomatik DND.
- [x] 7 Arctic ana ekran widget'ı, kurulum sihirbazı, JSON yedekleme/geri yükleme, `github` güncelleyici + `play` AAB flavor'ı ve 14/14 ayar birim testi (`main`, `v2.14.5`).

### Yarım Kalan / Beklemede Olan İşler (`TODO.md` & `AGENTS.md`)
- [ ] **Arka Plan Konum Takibi (BEKLEMEDE — kullanıcıya hatırlat):** Yalnızca `github` flavor için isteğe bağlı anahtar (`docs/ARKA-PLAN-KONUM-RAPORU.md`).
- [ ] **Ramazan Modu (BEKLEMEDE):** Sahur/İftar sayacı ve uyarıları (şimdilik "erken" denilerek ertelendi).
- [ ] **Gerçek Kısa Tekbir Klibi (`[!]`):** Kesin telif/yazılı izin olmadan eklenemiyor (`docs/EZAN-SESI-ARASTIRMA.md`).
- [ ] **Google Play Hazırlığı (Ertelendi):** Mağaza yayını (`store/PLAY_STORE.md`).

---

## 4. İleride Eklenecek Özellikler (Roadmap)
1. **v2.15.x:** Kullanıcı onayıyla opsiyonel arka plan konum takibi (`github` flavor).
2. **v2.16.x / Ramazan:** Ramazan modu (Sahur/İftar geri sayımı ve bildirimleri).
3. **v3.0.0 · Fecr:** Büyük mimari/Play Store yayını ve isteğe bağlı tek seferlik Destekçi modeli (`docs/GELIR-MODELI.md`).

---

## 5. Dikkat Edilmesi Gereken Teknik Kısıtlar
- **`www/` Eşitleme & Denetim:** `www/` değiştiğinde `cp -r www/. android/app/src/main/assets/www/` çalıştırılmalı, silinen dosyalar iki yerden de silinmeli; `diff -rq`, `node --check www/js/*.js` ve `node --test tools/settings*.test.js` ile doğrulanmalıdır.
- **Yayın & Sürüm Kuralı:** **Yalnızca kullanıcı "yayınla" deyince yayınlanır.** Sürüm numarası elle yazılmaz, `./release.sh` kullanılır (`versionCode` her sürümde `+100`). Yalnızca doküman değişen commit'lere `[skip ci]` eklenir.
- **Değişmez Ürün Kuralları:** "Ezan" adlı ses, Diyanet/TRT kaydı, sentetik ezan ve "Diyanet onaylı" ifadesi yasaktır. Reklam ve açık tema yoktur. Android 16 Canlı Güncelleme önerilmez.
- **Güvenlik & Derleme:** WebView dosya erişimi kapalı, APK indirme yalnızca GitHub'dan (`docs/GUVENLIK.md`). Gradle yalnızca GitHub Actions'ta derlenir.
