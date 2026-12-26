# Tam Vakti — Yükseltme ve İyileştirme Planı (`UPGRADE_PLAN.md`)

> **Hazırlayan:** Baş Müdür (Antigravity) · **Tarih:** 2026-12-26  
> **Referans Sürüm:** `v2.17.0` İşrak (`versionCode: 25400`) · **Anayasa:** `/root/proje-hafiza/STANDARDS.md`  
> **Çalışma Dalı / Worktree:** `lyldz/kesif-ve-planlama` (`/root/orca/workspaces/tam-vakti/kittiwake`)  
> **Git Durumu:** `HEAD = 1b2d872` (`origin/main` ile `0 ahead / 0 behind` — güncel `main` üzerinde, temiz çalışma ağacı)

---

## 1. Baseline Ölçümleri ve Klasör Sorumluluk Haritası

### 1.1. Sayısal Baseline Tablosu

| Metrik | Mevcut Değer (`v2.17.0`) | Hedef (Tur Sonu) | Kaynak / Not |
|---|---|---|---|
| **GitHub Release APK** | **7.66 MB** (`7.662.123 B`) | **≤ 4.1 MB** (~%46+ düşüş) | Taban CI ölçümü (`docs/raporlar/alarm-plani-ve-apk-boyutu.md`) |
| **Play Release AAB** | **6.79 MB** (`6.788.121 B`) | **≤ 4.4 MB** (~%35+ düşüş) | Taban CI ölçümü |
| **`www/` toplam boyutu** | **1012 KB** (`950.012 B`) | **≤ 740 KB** (~%27 düşüş) | `Amiri` (263 KB) kaldırıldığında |
| **`www/assets/fonts/`** | **361.5 KB** (10 dosya, **3 font ailesi**) | **91.9 KB** (4 dosya, **2 font ailesi**) | `Amiri` 6 dosya (269.6 KB) hiç kullanılmıyor |
| **`android/.../res/` toplamı** | **2.6 MB** (WAV: 2.10 MB, PNG: 280 KB) | **~2.35 MB** (PNG→WebP; WAV faz 2) | `logo_full.png` (193.5 KB) + 10 mipmap PNG (86.7 KB) |
| **Android runtime bağımlılıkları** | **3** (`core-ktx`, `appcompat`, `material`) | **2** (`material` kaldırılır) | `material:1.12.0` yalnızca 2 XML satırında kullanılıyor |
| **Android test bağımlılıkları** | **2** (`junit:4.13.2`, `org.json:20240303`) | **2** (değişmez) | JVM birim testleri için |
| **`tools/` devDependencies** | **2** (`playwright-core`, `tailwindcss`) | **2** (uygulamaya dahil değil) | `tools/package.json` |
| **R8 / Kaynak küçültme** | **Kapalı** (`isMinifyEnabled = false`, `proguard-rules.pro` yok) | **Açık** (`isMinifyEnabled = true`, `isShrinkResources = true`) | CI'da -%42.9 APK kazancı ölçüldü; API 24/36 cihaz doğrulaması gerekir |
| **Kod hacmi (`www` + `android`)** | **19.699 satır** (`www`: 16.929, `Kotlin`: 2.770) | Sadeleştirilmiş, ölü kod/log 0 | `cities.js` 5.668 satır, `app.js` 4.419 satır |
| **`www/` ↔ `assets/www/` farkı** | **0 fark** (`diff -rq` temiz) | **0 fark** | CI zorunlu kapısı |
| **Node testleri (`tools/`)** | **12 dosya / 104 test** (103 geçti, `css.test.js` `node_modules` kurulu olmadığı için fail) | **100% yeşil** (`npm --prefix tools ci && npm --prefix tools test`) | Yeni akış + anti-slop testleri eklenecek |
| **Android JUnit testleri** | **3 dosya / 9 `@Test`** (`AlarmPlanTest`, `PageQueueTest`, `PlanTimeTest`) | **100% yeşil** (CI: `gradle testGithubDebugUnitTest`) | Yerelde Gradle SDK yok; CI'da koşar |
| **Playwright doğrulama** | `tools/smoke.js`, `tools/fit.js` mevcut | Temiz geçer | 320–412 px genişlik ve kısa ekranlar |

### 1.2. Dosya ve Sorumluluk Haritası

| Katman | Dosya / Klasör | Satır / Boyut | Sorumluluk Türü |
|---|---|---|---|
| **Web — Mantık / State** | `www/js/app.js` | 4.419 satır / 197 KB | Ana uygulama state'i, vakit döngüsü, ayarlar, imsakiye, konum seçici, kurulum, güncelleme, AndroidBridge senkronu |
| **Web — Mantık / Veri** | `www/js/prayer-engine.js` | 685 satır / 29 KB | Çevrimdışı astronomi motoru (7 yöntem), Aladhan API, `localStorage` önbelleği, Kıble Saati |
| **Web — Mantık / Plan** | `www/js/alarm-plan.js` | 112 satır / 5.2 KB | Saf 7–30 günlük alarm planı ve Android JSON sözleşme üretimi |
| **Web — Mantık / Sensör** | `www/js/compass.js` | 577 satır / 20.9 KB | Zorunlu kalibrasyonlu kıble pusulası, EMA filtresi, rAF dönüş ve hizalama titreşimi |
| **Web — Mantık / Ayar** | `www/js/settings-store.js` | 173 satır / 7.6 KB | 34 ayar alanının doğrulaması, sınırlandırılması ve JSON yedek biçimi |
| **Web — Veri / Göç** | `www/js/cities.js`, `www/js/location-fix.js` | 5.668 + 173 satır / 109 KB | 81 il / 1002 ilçe koordinat verisi (GeoNames) ve eski hatalı koordinat göçü |
| **Web — UI / Stil / Animasyon** | `www/index.html`, `www/css/style.css`, `www/css/fonts.css`, `www/css/tailwind.css` | 1.526 + 1.050 + 11 + 2.540 satır | Arctic/AMOLED tema token'ları, tüm ekranlar/modallar/sihirbaz, güneş yayı SVG, mikro-animasyonlar (`tailwind.css` derlenir) |
| **Web — Varlıklar** | `www/assets/fonts/` (10 woff2), `www/assets/icons/` (7 SVG) | 369 KB | Yerel yazı tipleri (`Plus Jakarta Sans`, `JetBrains Mono`, kullanılmayan `Amiri`) ve vakit/logo SVG'leri |
| **Android — Çekirdek Köprü** | `MainActivity.kt`, `PageQueue.kt` | 1.238 + 21 satır | WebView güvenliği, 29 `@JavascriptInterface` metodu, sensörler, izinler, JSON yedek dosya seçici, APK güncelleyici |
| **Android — Alarm / Bildirim** | `Scheduler.kt`, `AlarmPlan.kt`, `PlanTime.kt`, `AlarmReceiver.kt`, `BootReceiver.kt`, `Notifs.kt`, `Silencer.kt`, `Store.kt` | 909 satır | Kayan 120 alarmlık pencere (30 gün ufuk), ton başına kanal, sabit bildirim, otomatik DND, kalıcı depo |
| **Android — Tam Ekran & Widget** | `PrayerAlertActivity.kt`, `Widgets.kt`, `PrayerWidget.kt` | 442 satır | Kilit/overlay tam ekran vakit bildirimi ve 7 ana ekran widget'ı |
| **Android — UI XML & Asset** | `res/layout/*.xml` (11), `res/drawable*/*`, `res/mipmap*/*`, `res/raw/tone_*.wav` (10), `res/values/*.xml` | 2.6 MB | Widget/bildirim/tam ekran düzenleri, uygulama teması, `logo_full.png` ve 10 özgün sentez WAV tonu |
| **Build / CI / Test** | `android/app/build.gradle.kts`, `.github/workflows/build-apk.yml`, `tools/*.test.js` (12), `android/app/src/test/*.kt` (3), `tools/tailwind.config.js`, `release.sh` | — | `github` APK & `play` AAB derleme, web/native testler, Tailwind üretimi, SemVer yayın otomasyonu |

---

## 2. `STANDARDS.md` Uyumluluk Özeti ve AI Slop / Performans Bulguları

### 2.1. `STANDARDS.md` Uyumluluk Tablosu

| Bölüm | Durum | Özet Değerlendirme |
|---|---|---|
| **§1. Kapsam & Çalışma Sınırları** | **Uygun** | İzole dalda çalışılıyor; ürün odağı çok temiz, yan özellik kirliliği yok. |
| **§2.1. Renk, Yüzey ve Kontrast** | **Kısmen Uygun** | Arctic/AMOLED kontrastı WCAG AA (≥ 4.5:1) ve merkezi token sistemi güçlü (`docs/DESIGN.md`). **Ancak:** 14 yerde `backdrop-blur`/`backdrop-filter` (ana ekran kartları dahil), 65 satırda gradient/glow/box-shadow, `tailwind.config.js`'de kullanılmayan indigo (`#818cf8`, `#4f46e5`) tanımları ve onboarding butonlarında gradyan var. |
| **§2.2. Düzen ve Hiyerarşi** | **Uygun** | 44px dokunma alanı, 48px tek elle alt çubuk ve 320–412 px sığma testlerle korunuyor. |
| **§2.3. Tipografi ve Copy** | **Kısmen Uygun** | Copy sade ve yapay coşku/pazarlama klişesi yok (`0` eşleşme). **Ancak:** 3 font ailesi yüklü (`Amiri` tamamen ölü, 263 KB); `www/index.html` içinde 7+ satır ve `www/js/app.js` içinde 11+ doğrudan metin/etiket satırında ham emoji (`📱📍🔍🔔🔋📵📦🔄⚙`) var; 5 sayısal göstergede (`#headerQibla`, `#qiblaCalibAngle`, `#qiblaAngleBig`, `#qiblaHourValue`, 6 vakit kartı) `tabular-nums` eksik (`activity_prayer_alert.xml` `alertClock`'ta da `fontFeatureSettings="tnum"` yok). |
| **§2.4. Gerçek Durumlar (States)** | **Kısmen Uygun** | Çevrimdışı anlık açılış iyi. **Ancak:** Aylık imsakiye hatasında ham `e.message` basılıyor ve **"Tekrar dene"** düğmesi yok; şehir/ilçe arama boş sonucunda **"Aramayı temizle"** aksiyonu yok; güncelleme hatasında satır içi **"Tekrar dene"** yok; kıble sensörü yokken yeniden deneme aksiyonu yok. |
| **§3. Hafif Mikro-Animasyonlar** | **İhlal Var** | `prefers-reduced-motion` ve uygulama içi `data-reduced-motion` çok iyi kurulmuş. **Ancak:** Toast (`0.75s`) ve GPS kartı (`0.85s`) **350 ms üstü** ve GPU-dışı **`filter: blur()`** animasyonu yapıyor; `.vakit-nefes` ve `.arctic-switch` **`box-shadow`** animasyonu yapıyor; 4 ilerleme çubuğu (`#focusProgressBar`, `#horizonPassedSegment`, `#updateProgressBar`, `#modalUpdateProgressBar`) `transition-all` ile **`width`** animasyonu (layout thrashing) yapıyor; `style.css:674` `transition: all 0.35s` kullanıyor. |
| **§4. Hız, Hafiflik & Temizlik** | **İyileştirme Gerekli** | R8 ve kaynak küçültme kapalı (APK 7.66 MB); kullanılmayan `com.google.android.material:material:1.12.0` dahil; 263 KB kullanılmayan `Amiri` fontu pakette; 193.5 KB `logo_full.png` WebP değil; `MainActivity.kt:430, 456` debug `Log.d` içeriyor; `www/js/` içinde 8 `console.warn` var. |

### 2.2. Dosya Bazlı Kritik AI Slop & Performans Bulguları

| Dosya | Bulgu | Etki / Öncelik |
|---|---|---|
| `android/app/build.gradle.kts` | `isMinifyEnabled = false`, `isShrinkResources` yok, `proguard-rules.pro` yok; `com.google.android.material:material:1.12.0` yalnızca 2 XML satırı için tutuluyor | **Kritik** (~3.3+ MB APK tasarrufu) |
| `www/assets/fonts/Amiri-*.woff2` + `www/css/fonts.css` | 6 dosya (**269.6 KB**) hiç kullanılmıyor; 3 font ailesi sınırı aşılıyor | **Yüksek** (263 KB tasarruf + §2.3 uyumu) |
| `android/app/src/main/res/drawable-nodpi/logo_full.png` & `mipmap-*/*.png` | `logo_full.png` **193.5 KB** PNG (yalnızca 76dp/128px gösteriliyor); 10 mipmap PNG toplam **86.7 KB** | **Yüksek** (~190+ KB tasarruf, WebP) |
| `www/css/style.css` | `0.75s` / `0.85s` + `filter: blur()` (L431, 445, 476, 489); `box-shadow` animasyonu (`.vakit-nefes` L953, `.arctic-switch` L204); `transition: all 0.35s` (L674); `backdrop-filter: blur(20px)` (L539); `filter` transition (L341, 346) | **Yüksek** (GPU jank & §3 ihlali) |
| `www/index.html` | 12 `backdrop-blur-*` öğesi (ana ekran kartları dahil); 8 onboarding/CTA butonunda gradyan + `blur-lg animate-pulse` (L1237); 7 UI emojisi (L1106, 1401, 1430, 1433, 1445, 1459, 1466); 4 `transition-all` width progress bar; 4 göstergede eksik `tabular-nums` | **Yüksek** (AI slop + layout thrashing) |
| `www/js/app.js` | 11+ doğrudan DOM/metin emojisi (L3014, 3024, 3058, 3795, 3915, 3948, 4237–4244); `dayTimesRibbon` (L860) eksik `tabular-nums`; imsakiye hata satırında ham `e.message` + eksik "Tekrar dene"; arama boş durumunda eksik "Aramayı temizle"; 4 `console.warn` | **Yüksek** (§2.3, §2.4, §4.1) |
| `android/app/src/main/java/com/tamvakti/app/MainActivity.kt` | L430 ve L456'da release'te çalışan `android.util.Log.d("TamVaktiCompass", ...)` | **Orta** (§4.1 debug log temizliği) |
| `tools/tailwind.config.js` | Kullanılmayan indigo token'ları (`tertiary: "#818cf8"`, `"tertiary-container": "#4f46e5"`), kullanılmayan 10+ Material yüzey rengi ve `arabic: ["Amiri"]` | **Orta** (§2.1 & §4.1 temizlik) |
| `tools/personalization.test.js` | Test sırasında mock eksikliğinden `compass.resumeCompass is not a function` uyarısı düşüyor (test geçiyor ama çıktı kirli) | **Düşük** (test hijyeni) |
| `android/app/src/main/res/raw/tone_*.wav` | 10 WAV dosyası toplam **2.10 MB** (R8 sonrası APK'nın ~%48'i) | **Not (Faz 2):** NotificationChannel OGG uyumu gerçek cihazda test edilmeden bu turda değiştirilmez |

---

## 3. Önce Hafiflet / Temizle Listesi (Özelliklerden Önce)

`STANDARDS.md §1` gereği aşağıdaki temizlik ve hafifletme işleri yeni özelliklerden önce / taban olarak tamamlanır:

1. **Bağımlılık & R8 hafifletmesi:** `themes.xml` ve `activity_prayer_alert.xml` üzerindeki son 2 Material referansı `AppCompat`'e geçirilip `com.google.android.material:material:1.12.0` bağımlılığı kaldırılır; `proguard-rules.pro` (`@JavascriptInterface` koruması) ve `res/raw/keep.xml` (`@raw/tone_*`) eklenerek `isMinifyEnabled = true` ve `isShrinkResources = true` açılır.
2. **Ölü font & asset temizliği:** Hiç kullanılmayan 6 `Amiri-*.woff2` dosyası (269.6 KB), `fonts.css` `@font-face` tanımları ve `tailwind.config.js` içindeki `arabic` + kullanılmayan indigo/Material renk tanımları silinir; `logo_full.png` (193.5 KB) ve 10 `mipmap-*/*.png` dosyası WebP'ye dönüştürülür.
3. **Debug log ve test kirliliği temizliği:** `MainActivity.kt` (L430, L456) `Log.d` satırları, `www/js/{app,compass,prayer-engine}.js` içindeki gereksiz `console.warn` çağrıları ve `personalization.test.js` mock uyarısı temizlenir.
4. **AI slop & GPU-dışı animasyon temizliği:** Ana ekran kartlarından `backdrop-blur-xl`/glow fazlalıkları, onboarding buton gradyanları, ham UI emojileri ve >350 ms / `filter` / `box-shadow` / `width` animasyonları kaldırılır; eksik `tabular-nums` alanları tamamlanır.

---

## 4. Önerilen Yüksek Etkili Yeni Özellikler (Maksimum 3)

Tüm öneriler Tam Vakti'nin ana amacına (**namaz vakitleri, kıble, imsakiye, çevrimdışı güvenilirlik**) doğrudan hizmet eder; değişmez ürün kurallarını (ezan/reklam/açık tema/Canlı Güncelleme yasağı) ve `TODO.md` içindeki kullanıcı ertelemelerini (**Ramazan Modu**, **Arka Plan Konum Takibi** — ikisi de `BEKLEMEDE`; **kısa tekbir klibi** — `[!]` lisans engelinde) ihlal etmez.

1. **Ana Ekranda "Yarın" Hızlı Vakit Bakışı (`Bugün ↔ Yarın`):**
   - *Sorun:* Kullanıcı yarının İmsak veya herhangi bir vaktini görmek için tam Aylık İmsakiye tablosunu açıp satır aramak zorunda kalıyor.
   - *Çözüm:* `prayer-engine.js` zaten yarını çevrimdışı anında hesaplayabiliyor. Ana ekranda sakin bir "Yarın" önizleme geçişi sunulur: yarının 6 vakti ve tarihi tek dokunuşla salt-okunur görüntülenir, tek dokunuşlu **"Bugüne dön"** hapıyla geri dönülür; aktif geri sayım, alarmlar ve kalıcı ayarlar etkilenmez.
2. **Eyleme Dönük Gerçek Durumlar (Boş / Yükleniyor / Hata + Tekrar Dene):**
   - *Sorun:* İmsakiye hata durumunda ham `e.message` gösterip aksiyon sunmuyor; şehir/ilçe arama boş sonucu ve güncelleme/pusula hata akışlarında tek dokunuşlu toparlanma düğmesi eksik (`STANDARDS.md §2.4`).
   - *Çözüm:* (a) İmsakiye hata ekranında anlaşılır Türkçe mesaj + **"Tekrar dene"** düğmesi; (b) Şehir/ilçe araması boş döndüğünde tek cümle rehber + **"Aramayı temizle"** düğmesi; (c) Güncelleme denetimi başarısız olduğunda satır içi **"Tekrar dene"**; (d) Kıble sensörü bulunamadığında/yanıt vermediğinde Kıble Saati yönlendirmesiyle birlikte **"Sensörü yeniden dene"** düğmesi.
3. **Sessiz Alarm ve İzin Sağlık Şeridi (Yalnızca Sorun Varsa Görünür):**
   - *Sorun:* Alarm ufku 30 günle sınırlı ve Android OEM pil/tam-zamanlı-alarm/bildirim kanalı kapanınca kullanıcı vakit kaçırana kadar fark etmiyor (`AGENTS.md` & `depo-incelemesi-2026-12-24.md`).
   - *Çözüm:* `alarm-plan.js` içinde saf `evaluateScheduleHealth(info, perms, now)` kuralı yazılır. Her şey yolundaysa arayüzde **sıfır gürültü** (tamamen gizli); yalnızca kalan ufuk ≤ 3 günse veya kritik bildirim/alarm izni kapalıysa ana ekranda tek satırlık sakin bir şerit ve tek bir düzeltme aksiyonu (**"Alarmları yenile"** veya **"İzni aç"**) gösterilir.

---

## 5. Dosya Çakışmasız 3 İş Paketi

> **Kesin Kural:** Hiçbir dosya iki pakette birden yer almaz. Bir paketin kendi alanı dışındaki bir dosyaya ihtiyacı olursa doğrudan düzenlemez; Baş Müdür'e blokaj notu bırakır.

### Paket A — Çekirdek & Özellik (İş Mantığı, State, Veri & Hata Akışları)

**Sadece bu paket tarafından değiştirilecek dosyalar (4 dosya):**
- `www/js/prayer-engine.js`
- `www/js/alarm-plan.js`
- `www/js/app.js`
- `www/js/compass.js`

**Yapılacaklar:**
1. `www/js/prayer-engine.js`:
   - Seçili konum + yöntem için yarının (veya `offsetDays` parametresiyle komşu günün) 6 vaktini + tarih/hicri bilgisini anında önbellek/çevrimdışı olarak döndüren saf/async yardımcı metot ekle (`getDayPrayerSnapshot(date, lat, lon)`).
   - L284 `console.warn` çağrısını sessiz hata dönüşüne indirge.
2. `www/js/alarm-plan.js`:
   - `evaluateScheduleHealth(scheduleInfo, permState, nowMs)` saf fonksiyonunu ekle ve dışa aktar: kalan ufuk ≤ 3 gün (`low_horizon`), bildirim/kanal kapalı (`notif_off`), tam zamanlı alarm kapalı (`exact_off`) durumlarını öncelik sırasıyla sade Türkçe özet ve aksiyon türüyle döndürsün; her şey tamamsa `null` dönsün.
3. `www/js/app.js`:
   - **Özellik 1 (`Bugün ↔ Yarın`):** `peekTomorrow` (kalıcı olmayan UI state) + `toggleTomorrowPeek()` / `exitTomorrowPeek()` ekle; yarın kipinde 6 vakit kartını yarının saatleriyle çiz, geri sayım ve alarmlara dokunma, geri tuşu (`handleBack()`) önce yarın kipinden çıkıp bugüne dönsün.
   - **Özellik 2 (Gerçek boş/hata durumları):**
     - `loadMonthlyData()` catch bloğunda ham `e.message` yerine sade Türkçe mesaj + `onclick="app.loadMonthlyData(false)"` **"Tekrar dene"** düğmesi bas.
     - `_renderCityList()` ve `_renderDistrictGrid()` boş sonuçlarında tek cümle açıklama + `onclick="app.clearCitySearch()"` **"Aramayı temizle"** aksiyonu ekle.
     - `checkForUpdates()` hata durumunda satır içi **"Tekrar dene"** düğmesi göster.
   - **Özellik 3 (Alarm sağlık şeridi):** `renderScheduleHealth()` ekle; yalnızca önizleme dışındaki gerçek konumda ve Android köprüsü varken `evaluateScheduleHealth(...)` sonucuna göre `#scheduleHealthBanner` şeridini göster/gizle ve tek aksiyonu bağla.
   - **Temizlik & Performans (`app.js` içi):**
     - Doğrudan DOM/metin içine yazılan ham emojileri (L3014 `✓`, L3024/3058 `⚙`, L3795 `✓`, L3915 `📦`, L3948 `🔄`, L4237–4244 `📍🔔🔋📵`) kaldırıp düz metin veya mevcut satır içi SVG yardımcısıyla değiştir (`toastIconMeta` mevcut çağrıları kırmadan korunur).
     - `dayTimesRibbon` vakit saatlerine (L860) `tabular-nums` ekle.
     - İlerleme çubuklarını (`#focusProgressBar`, `#horizonPassedSegment`, `#updateProgressBar`, `#modalUpdateProgressBar`) `style.width` yerine GPU dostu `style.transform = scaleX(...)` ile güncelle.
     - 4 `console.warn` çağrısını (L180, L508, L549, L3218) temizle.
4. `www/js/compass.js`:
   - Sensör bulunamadığında / 3 sn yanıt gelmediğinde `retrySensor()` akışını ekle (sayacı sıfırla, sensör köprüsünü yeniden dene, Kıble Saati hatırlatmasını koru).
   - 3 `console.warn` çağrısını (L218, L247, L419) temizle.

---

### Paket B — Tasarım & Animasyon (UI Bileşenleri, Tema, Stiller, Layout, Mikro-Animasyonlar)

**Sadece bu paket tarafından değiştirilecek dosyalar (5 dosya):**
- `www/index.html`
- `www/css/style.css`
- `android/app/src/main/res/layout/activity_prayer_alert.xml`
- `android/app/src/main/res/values/themes.xml`
- `docs/DESIGN.md`

**Yapılacaklar:**
1. `www/index.html`:
   - **Emoji temizliği:** Kurulum sihirbazı ve Hakkında ekranındaki UI emojilerini (`📱` L1401, `📍` L1430, `🔍` L1433, `🔔` L1445, `🔋` L1459, `📵` L1466, `✓` L1106) küçük sade SVG ikonlar veya düz metinle değiştir.
   - **Anti-AI-Slop yüzey ve vurgu temizliği:**
     - Ana ekrandaki sürekli görünür kart ve rozetlerden (`#horizonCard`, `#dayTimesRibbon`, konum/tarih hapları, geri sayım rozeti, `#bottomThumbNav`) ağır `backdrop-blur-xl`/`backdrop-blur-md` ve abartılı glow gölgelerini (`drop-shadow-[0_0_28px_...]`, `shadow-[0_0_12px_...]`, onboarding L1237 `blur-lg animate-pulse`) kaldır; yerine yüzey ton farkı (`bg-surface-card` / `bg-surface-elevated`) + 1px kenarlık kullan.
     - Onboarding birincil butonlarındaki `bg-gradient-to-r from-accent-strong to-accent` gradyanlarını düz `bg-accent-strong active:bg-accent-pressed` vurgu rengine çevir.
   - **Tipografi (`tabular-nums`):** `#headerQibla` (L27), `#qiblaCalibAngle` (L250), `#qiblaAngleBig` (L270), `#qiblaHourValue` (L339) öğelerine `tabular-nums` ekle.
   - **GPU progress bar:** `#focusProgressBar` (L144), `#horizonPassedSegment` (L179), `#updateProgressBar` (L1093), `#modalUpdateProgressBar` (L1193) `transition-all` yerine `w-full origin-left transition-transform duration-200` kullanacak şekilde düzenle.
   - **Paket A UI yuvaları (sabit ID kontratı):** Ana ekrana `#dayPeekToggle` / `#dayPeekBanner`, `#scheduleHealthBanner` (`#scheduleHealthText`, `#scheduleHealthAction` — varsayılan `hidden`), Kıble no-sensor kutusuna `#qiblaRetryBtn` ("Sensörü yeniden dene") ekle.
   - **Font atfı:** Hakkında (L1118) metninden kullanılmayan `Amiri` adını çıkar (`Plus Jakarta Sans, JetBrains Mono (SIL OFL)`).
2. `www/css/style.css`:
   - **300 ms bütçesi & GPU-dostu animasyonlar (`STANDARDS.md §3`):**
     - Toast (`#appToast`, L428–445) ve GPS kartı (`#gpsLocationBanner`, L473–489): `0.75s` / `0.85s` ve `filter: blur(...)` kaldır → giriş `220 ms cubic-bezier(0.2, 0.8, 0.2, 1)`, çıkış `180 ms cubic-bezier(0.4, 0, 1, 1)`, yalnızca `opacity` + `transform`.
     - `.vakit-nefes` (L953–957): `box-shadow` animasyonunu kaldır → statik 1px camgöbeği çerçeve + opsiyonel hafif `opacity` (GPU-only).
     - `.arctic-switch` (L204): `box-shadow` transition'ını kaldır; yalnızca `background-color` (150 ms) ve thumb `transform` (150 ms).
     - `L674` (`transition: all 0.35s`) → `transition: transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 200ms ease`.
     - `L341, L346` (`filter` transition) → `opacity` / `transform` tabanlı sakin vurgu.
     - `L539` (`backdrop-filter: blur(20px)`) kaldır; sakin yüksek kontrastlı yüzey + 1px kenarlık kullan.
   - **Mikro-etkileşimler:** Ana buton/kartlarda `120 ms` `scale(0.97)` basma tepkisi; `#bottomThumbNav` aktif sekme göstergesinde `180 ms` geçiş; modal/sheet açılışında scrim + panel senkron `200–220 ms` (`cubic-bezier(0.2, 0.8, 0.2, 1)`). Tümünün `@media (prefers-reduced-motion: reduce)` ve `:root[data-reduced-motion="true"]` altında kapandığını doğrula.
3. `android/app/src/main/res/layout/activity_prayer_alert.xml`:
   - L133 `style="@style/Widget.MaterialComponents.Button.TextButton"` → `style="@style/Widget.AppCompat.Button.Borderless"`.
   - `alertClock` üzerine `android:fontFeatureSettings="tnum"` ekle.
4. `android/app/src/main/res/values/themes.xml`:
   - L2 `parent="Theme.MaterialComponents.DayNight.NoActionBar"` → `parent="Theme.AppCompat.NoActionBar"`.
5. `docs/DESIGN.md`:
   - Sadeleştirilmiş yüzey/kenarlık kuralı, 2 font ailesi sınırı ve 100–300 ms mikro-animasyon tablosunu işle.

---

### Paket C — Hız, Temizlik & Test (Bağımlılıklar, Build/R8, Asset Optimizasyonu, Log Temizliği, Testler)

**Sadece bu paket tarafından değiştirilecek / eklenecek / silinecek dosyalar:**
- `android/app/build.gradle.kts`
- `android/app/proguard-rules.pro` *(yeni)*
- `android/app/src/main/res/raw/keep.xml` *(yeni)*
- `android/app/src/main/java/com/tamvakti/app/MainActivity.kt`
- `www/assets/fonts/Amiri-*.woff2` *(6 dosya silinecek)*
- `www/css/fonts.css`
- `android/app/src/main/res/drawable-nodpi/logo_full.png` → `logo_full.webp`
- `android/app/src/main/res/mipmap-*/ic_launcher*.png` → `.webp` *(10 dosya)*
- `tools/tailwind.config.js`
- `tools/css.test.js`
- `tools/personalization.test.js`
- `tools/upgrade-v2.test.js` *(yeni)*

**Yapılacaklar:**
1. **Android Build & R8 (`android/app/build.gradle.kts`, `proguard-rules.pro`, `res/raw/keep.xml`):**
   - `implementation("com.google.android.material:material:1.12.0")` satırını kaldır (runtime bağımlılık 3 → 2).
   - `buildTypes.release` altında `isMinifyEnabled = true` ve `isShrinkResources = true` etkinleştir.
   - `android/app/proguard-rules.pro` oluştur: `WebAppInterface` ve `@JavascriptInterface` yöntemleri + runtime anotasyonunu (`-keepattributes RuntimeVisibleAnnotations`, `-keepclassmembers class com.tamvakti.app.MainActivity$WebAppInterface { @android.webkit.JavascriptInterface <methods>; }`) koru.
   - `android/app/src/main/res/raw/keep.xml` oluştur: `tools:keep="@raw/tone_*"` ile dinamik çağrılan 10 bildirim tonunu kaynak küçültmeden koru.
2. **Debug Log Temizliği (`MainActivity.kt`):**
   - L430 ve L456'daki `android.util.Log.d("TamVaktiCompass", ...)` satırlarını kaldır.
3. **Font & PNG Asset Optimizasyonu:**
   - Kullanılmayan 6 `www/assets/fonts/Amiri-*.woff2` dosyasını sil (269.6 KB tasarruf); `www/css/fonts.css` içinden 6 `Amiri` `@font-face` kuralını kaldır.
   - `android/app/src/main/res/drawable-nodpi/logo_full.png` (193.5 KB) dosyasını 256×256 yüksek kaliteli `logo_full.webp`'ye çevirip `.png`'yi sil (`R.drawable.logo_full` adı değişmez).
   - `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher{,_round}.png` (10 dosya, 86.7 KB) dosyalarını WebP'ye çevirip `.png`'leri sil.
   - `tools/tailwind.config.js` içinden kullanılmayan `arabic` font ailesi, indigo (`tertiary`, `tertiary-container`) ve kullanılmayan Material yüzey renklerini temizle.
4. **Test Paketi & Regresyon Korumaları:**
   - `tools/personalization.test.js`: compass mock nesnesine `resumeCompass() {}` ekleyerek test çıktısındaki gürültülü uyarıyı gider.
   - `tools/css.test.js`: `Amiri` ve indigo (`#818cf8`/`#4f46e5`) geri dönmesin diye kontrol ekle; güncel `tailwind.css` doğrulamasını koru.
   - `tools/upgrade-v2.test.js`:
     - `evaluateScheduleHealth()` tüm durumları (sağlıklı → `null`, ufuk ≤ 3 gün, izin kapalı),
     - `Bugün ↔ Yarın` vakit önizlemesi ve geri tuşuyla bugüne dönüş (alarmlara dokunmadığı doğrulaması),
     - İmsakiye hata "Tekrar dene", konum arama boş "Aramayı temizle", kıble `retrySensor()`,
     - Anti-AI-slop & animasyon bütçesi statik denetimi (UI'da yasak emoji yok, `style.css`'te >350 ms animasyon ve `box-shadow`/`filter` animasyonu yok, `MainActivity.kt`'de `Log.d` yok, `Amiri` font dosyası yok).

---

### Baş Müdür (Antigravity) Entegrasyon ve Ortak Dosya Notları

Paketler arası çakışmayı sıfırlamak için aşağıdaki ortak/türetilmiş dosyalar ve kontratlar **yalnızca entegrasyon aşamasında Baş Müdür** tarafından yönetilir:

| Ortak Konu | İlgili Paketler | Baş Müdür Kuralı / Kontrat |
|---|---|---|
| **`www/css/tailwind.css`** | B + C | Hiçbir paket elle düzenlemez. Birleştirme sonrası Baş Müdür `npm --prefix tools ci && npm --prefix tools run css` çalıştırır. |
| **`android/app/src/main/assets/www/`** | A + B + C | Hiçbir paket doğrudan dokunmaz. Birleştirme sonrası Baş Müdür eski `Amiri-*.woff2` dosyalarını temizleyip `www/` içeriğini birebir eşitler ve `diff -rq` ile 0 fark doğrular. |
| **DOM ID & `scaleX` Kontratı** | A ↔ B | Paket B `www/index.html` içinde `#dayPeekToggle`, `#dayPeekBanner`, `#scheduleHealthBanner`, `#scheduleHealthText`, `#scheduleHealthAction`, `#qiblaRetryBtn` ve `origin-left` progress bar'ları hazırlar; Paket A `app.js`/`compass.js` içinde tam bu ID'lere bağlanır. |
| **Material → AppCompat Geçişi** | B ↔ C | Paket B (`themes.xml`, `activity_prayer_alert.xml`) ve Paket C (`build.gradle.kts`) birlikte birleştirilip CI Android derlemesi (`assembleGithubRelease`, `bundlePlayRelease`) tek seferde doğrulanır. |
| **Dokümantasyon Kapanışı** | Baş Müdür | Kalite Kapısı geçildikten sonra `AGENTS.md`, `PROJE_REHBERI.md`, `tamvakti.md` ve `/root/proje-hafiza/PORTFOLIO_BOARD.md` güncellenir. Sürüm yayını (`./release.sh`) yalnızca kullanıcı açıkça **"yayınla"** dediğinde yapılır. |

---

## 6. Kalite Kapısı (5 Maddelik Definition of Done)

Bu yükseltme turu **Tamamlandı** sayılmadan önce Baş Müdür şu 5 kanıtı doğrulayıp raporlar:

1. **Derleme & Test:** `npm --prefix tools ci && npm --prefix tools run css`, `diff -rq www android/app/src/main/assets/www` (0 fark), `node --check www/js/*.js`, `npm --prefix tools test` (100% yeşil), `tools/smoke.js` + `tools/fit.js` temiz, ve GitHub Actions CI'da `gradle testGithubDebugUnitTest assembleGithubRelease bundlePlayRelease` hatasız geçti.
2. **Boyut & Bağımlılık Karşılaştırması:** Öncesi (`7.66 MB` APK / `6.79 MB` AAB / `1012 KB` `www/` / 3 Android bağımlılığı) vs. sonrası değerler CI çıktısından bayt/MB bazında yazıldı.
3. **AI Slop Denetimi:** Ana ekran ve modallarda gereksiz `backdrop-blur`/glow/gradyan, ham UI emojisi, indigo kalıntısı, `tabular-nums` eksikliği ve aksiyonsuz boş/hata durumu kalmadığı statik test + ekran kontrolüyle doğrulandı.
4. **Animasyon & Akıcılık:** Tüm CSS geçişleri/animasyonları ≤ 300 ms, yalnızca GPU dostu (`transform`, `opacity`), layout-thrashing (`width`/`box-shadow`/`filter`) sıfır ve hem sistem `prefers-reduced-motion` hem uygulama içi `data-reduced-motion="true"` ile tam uyumlu.
5. **Değişiklik Özeti & Cihaz Doğrulama Notu:** Eklenen 3 özellik, silinen ölü kod/asset/bağımlılık listesi ve R8 + `AppCompat` geçişi için cihaz doğrulama (API 24/36, Xiaomi) gereksinimi açıkça not edildi.

---

## 7. Manuel Test Edilecek Kullanıcı Senaryoları (3 Senaryo)

1. **Günlük Vakitler & Yarın Hızlı Bakış + Tek Elle Kullanım (Arctic & AMOLED):**
   - Uygulamayı aç → ana ekranda geri sayım rakamlarının saniye değişiminde kaymadığını (`tabular-nums`), kartlarda bulanıklık/parıltı kirliliği olmadığını doğrula.
   - "Yarın" önizlemesine dokun → yarının 6 vaktinin açıldığını, geri tuşuyla veya "Bugüne dön" ile ana ekrana dönüldüğünü ve aktif geri sayım/alarmların bozulmadığını doğrula.
   - Ayarlar'dan AMOLED tema ve "Hareketleri azalt" seçeneklerini aç → alt çubukla Vakitler / Kıble / İmsakiye arasında akıcı, 300 ms altı ve reduced-motion uyumlu geçişi doğrula.
2. **Çevrimdışı / Hata ve Boş Durum Toparlanma Akışları:**
   - Uçak modunda uygulamayı aç → vakitlerin anında yerel motorla geldiğini doğrula.
   - Konum aramasında eşleşmeyen metin yaz (örn. `zzzzz`) → tek cümle boş durum ve **"Aramayı temizle"** düğmesinin listeyi geri getirdiğini doğrula.
   - Aylık İmsakiye veya güncelleme denetimi hata verdiğinde teknik hata metni yerine anlaşılır mesaj ve **"Tekrar dene"** düğmesinin çalıştığını doğrula.
3. **R8 + Kaynak Küçültme + Bildirim/Widget/Kıble Gerçek Cihaz Doğrulaması (Xiaomi):**
   - Yeni R8/AppCompat imzalı veya test APK'sını kur → kurulum sihirbazında emojiler yerine temiz SVG ikonların göründüğünü ve `AndroidBridge` izin/konum çağrılarının eksiksiz çalıştığını doğrula.
   - Ayarlar > Bildirim sesi bölümünde 10 sentez tondan birkaçını çal (`keep.xml` koruması), tam ekran vakit bildirimini test et (`logo_full.webp` + `AppCompat` düğmesi + `tnum` saat), ana ekran widget'larının güncellendiğini ve bildirim izni kapatılınca ana ekranda yalnızca tek satırlık alarm sağlık şeridinin çıktığını doğrula.
