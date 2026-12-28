# Tam Vakti — Proje bağlamı ve kurallar

Bu dosya, bu repoda çalışan her geliştirme oturumunun (VPS, uzak oturumlar, sabah otomatik görevi) **tek bağlam kaynağıdır**. Kalıcı bir karar, kural ya da durum değişince burayı güncelle.

## Uygulama
Reklamsız, sade, çevrimdışı çalışan Android namaz vakti uygulaması. Lacivert/camgöbeği "Arctic" koyu tema (açık tema yok). Yazı tipleri ve Tailwind yerel pakette (offline-first).

- Depo: github.com/lyldz/tam-vakti (herkese açık, MIT, dal `main`)
- Paket: `com.tamvakti.app`, minSdk 24, target/compileSdk 36, JDK 17
- Özellikler (ayrıntı README.md): 6 vakit + saniyelik geri sayım, güneş yolu yayı, kerahat uyarısı, vakit/vakit öncesi bildirimler, sabit bildirim, tam ekran vakit bildirimi, 10 özgün sentez bildirim sesi, kıble pusulası (zorunlu kalibrasyon), aylık imsakiye, 7 ana ekran widget'ı, kurulum sihirbazı, hesaplama yöntemleri (varsayılan "Otomatik"), 81 il / 1002 ilçe ya da GPS, uygulama içi güncelleme.

## Mimari
WebView içinde web arayüzü + Kotlin native katman.

- **Web (`www/`):** `index.html`, `js/app.js` (ana mantık, ayarlar, sihirbaz, alarm verisi ve köprü eşitlemesi), `js/alarm-plan.js` (saf alarm planı üretimi), `js/settings-store.js` (ayar doğrulama, JSON yedek biçimi), `js/prayer-engine.js` (çevrimdışı astronomi motoru; çevrimiçi Aladhan), `js/compass.js` (kıble), `js/cities.js` (il/ilçe; koordinat kaynağı `docs/KOORDINAT-KAYNAGI.md`), `js/location-fix.js` (eski yanlış koordinat göçü), `css/`, `assets/`.
- **Native (`android/app/src/main/java/com/tamvakti/app/`):**
  - `MainActivity.kt`: WebView + JS köprüsü `AndroidBridge`, sensörler, izin yönlendirmeleri
  - `Scheduler.kt`, `AlarmReceiver.kt`, `BootReceiver.kt`: alarmlar. 7–30 günlük ufuk; aynı zamandaki olaylar tek alarmda teslim edilir, en yakın 120 alarm kurulur ve 30 kaldığında pencere yenilenir.
  - `Notifs.kt`: kanallar ve bildirimler. Ton başına ayrı kanal (`Notifs.alertChannelId`, sesler `res/raw/tone_<ad>.wav`, liste `TamVaktiApp.TONES`)
  - `PrayerAlertActivity.kt`: tam ekran vakit bildirimi (overlay izniyle telefon açıkken de)
  - `Widgets.kt`: 7 widget'ın ortak kodu; `PrayerWidget.kt` eski sınıf, yerleşik widget'lar bozulmasın diye kalıyor
  - `Store.kt`, `Silencer.kt`: kalıcı veri, Rahatsız Etmeyin
  - `PageQueue.kt`: sayfa yüklenmeden gelen dosya seçici sonuçlarını bekletir
  - `PlanTime.kt`: saatle ilgili saf kurallar (dilime göre yazım, gecikmiş uyarı); testi `android/app/src/test/`
  - `AlarmPlan.kt`: alarm gruplama, pencere ve teslim kuralları. CI'daki JUnit testleri bu kuralları ve `Silencer` süre kurallarını kapsar.
- **Dağıtım flavor'ları:** `github` (APK, uygulama içi kendini güncelleme var) / `play` (AAB, `IS_PLAY=true`, kendini güncelleme yok).
- **`www/` eşitleme:** `www/` değişince `cp -r www/. android/app/src/main/assets/www/`; silinen dosyayı iki yerden de sil. Sonra `diff -rq www android/app/src/main/assets/www` ve `node --check` ile JS'i denetle.
- **Tailwind CSS önceden derlenir:** sınıf ekleyip değiştirince `npm --prefix tools run css` (çıktı `www/css/tailwind.css`, elle düzenlenmez; bayatsa test kırılır).
- **Testler:** `npm --prefix tools test` (Node). Yeni bir `tamvakti_` anahtarı `tools/backup.test.js` içinde sınıflandırılmalı.
- **Araçlar (`tools/`, uygulamaya dahil değil):** `smoke.js` (Playwright duman testi, temiz kalmalı), `fit.js` (ekran sığma), `shot.js`, `store/` (mağaza görselleri), `sounds/` (ses üreticileri).

## Derleme ve CI
- Gradle yerelde çalışmaz; Kotlin yalnızca GitHub Actions'ta derlenir (`build-apk.yml`). VPS'te `gh` oturumu açık.
- `main`'e açılan PR ve `main`'e push: JavaScript testleri, `www/` eşitlik denetimi ve native JUnit testleri ve iki Android dağıtımının deneme derlemesi (artifact `dev`; her derlemede farklı debug anahtarıyla imzalanır, kurulu yayın sürümünün üstüne kurulmaz). Yayın imza anahtarı yalnızca sürüm etiketiyle çalışan derlemede kullanılır.
- `v*` etiketi push: imzalı APK + AAB derlenir, GitHub Release oluşur, gövdesi `notes/<etiket>.md`'den gelir.
- Yalnızca doküman değişen commit'lere (`AGENTS.md`, `TODO.md`, `docs/` vb.) `[skip ci]` ekle.
- İmza anahtarı depoda değil: GitHub Secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) ya da yerel `android/keystore.properties`.

## Sürüm kuralları
Katı SemVer `MAJOR.MINOR.PATCH`. **Sürüm numarasını kullanıcıya sorma; değişikliğin türüne göre kendin belirle.**

- **PATCH** (`2.9.1` → `2.9.2`): yalnızca hata düzeltmesi. Kod adı değişmez.
- **MINOR** (`2.9.1` → `2.10.0`): yeni özellik/izin/ayar; PATCH sıfırlanır; yeni kod adı.
- **MAJOR** (`2.x` → `3.0.0`): uyumsuz değişiklik (veri düzeni, minSdk vb.).
- Birikmiş değişikliklerde en büyüğü belirler: içinde bir yeni özellik varsa MINOR.
- `versionCode` her sürümde **+100**, asla düşmez. Etiket `vX.Y.Z`; uygulamada "vX.Y.Z • Kod adı".
- Kod adları `CODENAMES` dosyasında (2.9 İkindi, 2.10 Gurub, 2.11 Şefak, 2.12 İşa, 2.13 Seher, 2.14 Kuşluk, 2.15 İsfar, 2.16 Tulû, 3.0 Fecr). Yoksa önce satır ekle, `release.sh` durur.
- Sürüm notu: `notes/<etiket>.md` (Türkçe, kullanıcıya dönük madde listesi). Yazılmazsa betik commit konularından üretir; elle yazmak tercih edilir.
- Yayın tek komutla: `./release.sh feature|fix|major|X.Y.Z "mesaj" [--dry]`. Betik sürüm alanlarını (`build.gradle.kts`, `index.html`, `app.js`) günceller, `www/` eşitler, commit + push + etiket atar. Sürüm numarasını elle dosyalara yazma.

## Yayın kararı
- **Yalnızca Lütfi "yayınla" deyince yayınla** ("vX.Y.Z olarak yayınla" ya da kısaca "yayınla"). Numara verilmemişse yukarıdaki kurala göre seç, sorma.
- Sürümler toplu çıkar: birkaç TODO maddesi bitince. Her küçük düzeltmeye ayrı sürüm açma.
- Yeni sürümler Lütfi'nin telefonunda (Xiaomi) test edilir. Telefonda denenmeyen işi TODO'da "Telefonda denenmedi" diye belirt.

## TODO.md işleyişi
- Her sabah otomatik görev en üstteki açık `- [ ]` maddeyi yapar, `[x]` + tarih ile işaretler, `main`'e push eder.
- Yapılamayan madde `- [!]` olur, altına nedeni yazılır. Sonunda `[yayın]` olan madde bitince sürüm de çıkar.
- "BEKLEMEDE" yazan maddeyi atla.

## Ürün kuralları (değişmez)
- Uygulamada "ezan" adlı ses yok. Diyanet/TRT kaydı ve sentetik ezan kullanılmaz. "Diyanet onaylı" denmez. Gerçek ezan/tekbir klibi ancak lisansı kesinse (`docs/EZAN-SESI-ARASTIRMA.md`).
- Reklam yok. Gelir modeli: temel özellikler ücretsiz, isteğe bağlı tek seferlik "Destekçi" (`docs/GELIR-MODELI.md`).
- Açık tema yok; yeni arayüz Arctic koyu temaya uymalı.
- Android 16 Canlı Güncelleme (HyperOS adası) kullanıcı isteğiyle Fasıla'daki yapıyla geri eklendi (`LiveUpdate.kt`; v2.7.2 denemesi v2.7.4'te kaldırılmıştı). API 36+ sabit bildirim `ProgressStyle` kullanır, özel `RemoteViews` yalnızca eski sürümlerde ve yedek olarak kalır (canlı bildirim özel görünüm kabul etmez). Telefonda denenmedi.
- Güvenlik: WebView dosya erişimi kapalı, dış bağlantılar tarayıcıda açılır, APK indirme yalnızca GitHub'dan (`docs/GUVENLIK.md`).

## Durum (güncel: 2026-12-28)
- Son GitHub Release: [v2.18.2 Dahve](https://github.com/lyldz/tam-vakti/releases/tag/v2.18.2) (`versionCode`: 25700, yayın commit'i `d864db5`). Canlı bildirim (HyperOS adası) telefonda denenmedi.
- v2.17.0'daki koordinat göçü, saat dilimi/alarm tutarlılığı, erişilebilirlik, yedek, Geri al, önizleme, yazı boyutu/hareket azaltma/AMOLED ve alt çubuk da telefonda denenmedi olarak kayıtlı.
- Cihaz testi listesi (performans başlangıç ölçümü dahil): `docs/CIHAZ-TESTI.md`.
- R8 ve kaynak küçültme ölçüldü, kapalı; etkinleştirmek için cihaz doğrulaması gerekiyor. [Ölçüm ve test raporu](docs/raporlar/alarm-plani-ve-apk-boyutu.md).
- Açık kalanlar: CSP'de `unsafe-inline`; alarm planı en çok 30 gün sürer (uygulama açılmazsa biter, iki gün önce uyarır).
- BEKLEMEDE, kullanıcıya HATIRLAT: arka plan konum takibi (opsiyonel anahtar, yalnızca github flavor). Rapor: `docs/ARKA-PLAN-KONUM-RAPORU.md`. Kullanıcı karar verince yapılır.
- Sırada (`TODO.md`): Ramazan modu (beklemede, "erken" denildi); gerçek kısa tekbir klibi (`[!]`, lisans); Google Play hazırlığı (ertelendi, `store/PLAY_STORE.md`).

## Dokümanlar
- `tamvakti.md` **proje hafıza ve takip dosyası** (yapılan aşamalar, kararlar, öğrenilen dersler ve güncel durum burada tutulur)
- `docs/raporlar/README.md` inceleme ve tasarım raporları arşivi
- `docs/KURULUM.md` sihirbaz şeması · `docs/RAKIP-ANALIZI.md` · `docs/GELIR-MODELI.md` · `docs/GUVENLIK.md` · `docs/CIHAZ-TESTI.md` · `docs/EZAN-SESI-ARASTIRMA.md` · `store/PLAY_STORE.md`

## Çalışma ortamı
- Geliştirme, VPS'te `/root/repolar/tam-vakti` deposunda (ve worktree'lerinde) yapılır; oturumlar telefondan veya uzaktan yönetilir. `projeler` gibi ara ya da kopya klasör açma, klasör yerini sorma.
- Kardeş uygulama: `/root/repolar/Harf-Tepsisi`.
- VPS ve uzak oturumlar GitHub üzerinden senkron olur: işe başlarken `git pull`, iş bitince commit + push.
- İletişim Türkçe, kısa ve doğrudan.
