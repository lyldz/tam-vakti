<p align="center">
  <img src="docs/logo.png" alt="Tam Vakti simgesi" width="160" height="160">
</p>

<h1 align="center">Tam Vakti</h1>

<p align="center">
  <b>Reklamsız, sade ve çevrimdışı çalışabilen Android namaz vakti uygulaması.</b>
</p>

<p align="center">
  <a href="https://github.com/lyldz/tam-vakti/actions/workflows/build-apk.yml"><img src="https://github.com/lyldz/tam-vakti/actions/workflows/build-apk.yml/badge.svg" alt="Build APK"></a>
  <a href="https://github.com/lyldz/tam-vakti/releases/latest"><img src="https://img.shields.io/github/v/release/lyldz/tam-vakti?label=S%C3%BCr%C3%BCm&color=22d3ee" alt="Son sürüm"></a>
  <img src="https://img.shields.io/badge/Android-7.0%2B-3DDC84?logo=android&logoColor=white" alt="Android 7.0+">
  <img src="https://img.shields.io/badge/Kotlin-2.0.21-7F52FF?logo=kotlin&logoColor=white" alt="Kotlin 2.0.21">
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lisans-MIT-blue.svg" alt="MIT Lisansı"></a>
</p>

<p align="center">
  <a href="https://github.com/lyldz/tam-vakti/releases/latest"><b>APK indir</b></a> ·
  <a href="#-özellikler">Özellikler</a> ·
  <a href="#-kurulum">Kurulum</a> ·
  <a href="https://lyldz.github.io/tam-vakti/">Gizlilik politikası</a>
</p>

---

## 🔭 Genel bakış

Tam Vakti; namaz vakitlerini, kıble yönünü ve aylık imsakiyeyi reklam, hesap ve izleme olmadan görmek isteyenler için geliştirilmiştir. İnternet varken vakitleri Aladhan API'den alır, internet yokken cihazdaki astronomi motoruyla hesaplar. Arayüz lacivert ve camgöbeği "Arctic" koyu temadır.

Paket adı: `com.tamvakti.app`

### Ekran görüntüleri

<table>
  <tr>
    <th>Vakitler</th>
    <th>Kıble</th>
    <th>İmsakiye</th>
  </tr>
  <tr>
    <td><img src="tools/store/screen-1-vakitler.png" alt="Ana ekran: güneş yayı, geri sayım ve altı vakit" width="240"></td>
    <td><img src="tools/store/screen-2-kible.png" alt="Kıble pusulası ve günün kıble saati" width="240"></td>
    <td><img src="tools/store/screen-3-imsakiye.png" alt="Aylık imsakiye çizelgesi" width="240"></td>
  </tr>
  <tr>
    <th>Ayarlar</th>
    <th>Kurulum</th>
    <th></th>
  </tr>
  <tr>
    <td><img src="tools/store/screen-4-ayarlar.png" alt="Ayarlar ekranı" width="240"></td>
    <td><img src="tools/store/screen-5-kurulum.png" alt="Kurulum sihirbazının karşılama adımı" width="240"></td>
    <td></td>
  </tr>
</table>

> Görseller eski bir sürümden alınmıştır; güncel arayüz bazı ayrıntılarda farklıdır.

---

## ✨ Özellikler

### Vakitler

- İmsak, Güneş, Öğle, İkindi, Akşam ve Yatsı; sonraki vakte canlı geri sayım ve güneş yolu yayı
- **Detay** ve **Sade** olmak üzere iki ana ekran görünümü
- Kerahat vakti uyarısı
- Aylık imsakiye çizelgesi ve hicri tarih
- 7 hesaplama yöntemi: Diyanet, MWL, ISNA, Ümmü'l-Kurâ, Mısır, Karaçi, Singapur/Malezya. Varsayılan "Otomatik" seçeneği yöntemi konuma göre belirler
- İhtiyat (temkin) dakikası ayarı

### Konum ve kıble

- GPS ile konum ya da listeden seçim (81 il, 1002 ilçe)
- İsteğe bağlı otomatik konum güncelleme
- Kıble pusulası: sensör kalibrasyonu, Kâbe'ye mesafe, hizalanınca titreşim ve günün kıble saati

### Bildirimler

- Her vakit için ayrı "vakit girince" ve "vakitten önce" uyarısı
- Telefonun bildirim sesi ya da uygulamayla gelen 10 özgün sentez ton (uygulamada ezan kaydı yoktur)
- Sabit bildirimde canlı sayaç (Android 16+ cihazlarda canlı bildirim / HyperOS adası)
- İsteğe bağlı tam ekran vakit bildirimi
- Vakitte telefonu titreşime alıp sonra eski haline döndürme; Cuma için ayrı süre
- Yeniden başlatma, güncelleme ve saat değişikliğinden sonra alarmların yeniden kurulması

### Ana ekran widget'ları

Sıradaki Vakit · Geri Sayım · Günün Vakitleri · Vakit Listesi · Büyük Panel · Saat ve Vakit · Sade (Şeffaf)

### Kurulum ve yönetim

- İzinleri adım adım isteyen, durum gösteren kurulum sihirbazı
- Ayarları ve seçili konumu JSON olarak dışa/içe aktarma; ayarları varsayılanlara sıfırlama
- GitHub sürümünde uygulama içi güncelleme

---

## 🧱 Teknoloji ve mimari

| Katman | Teknoloji |
|---|---|
| Arayüz | HTML, CSS, JavaScript; pakete gömülü Tailwind ve yazı tipleri |
| Yerel katman | Kotlin 2.0.21, Android WebView ve `AndroidBridge` JS köprüsü |
| Derleme | Android Gradle Plugin 8.9.1, Gradle 8.11.1, JDK 17 |
| Android | `minSdk` 24, `targetSdk` / `compileSdk` 36 |
| Test araçları | `node:test`, `playwright-core` |
| CI/CD | GitHub Actions |

```mermaid
flowchart LR
    subgraph WEB["WebView arayüzü (www/)"]
        APP["app.js"]
        PLAN["alarm-plan.js"]
        ENGINE["prayer-engine.js"]
        QIBLA["compass.js"]
        SETTINGS["settings-store.js"]
        APP --> PLAN
        APP --> ENGINE
        APP --> QIBLA
        APP --> SETTINGS
    end

    subgraph NATIVE["Kotlin katmanı"]
        MAIN["MainActivity"]
        SCHED["Scheduler"]
        STORE[("Store")]
        RECEIVER["AlarmReceiver"]
        NOTIFS["Notifs"]
        SILENCER["Silencer"]
        FULL["PrayerAlertActivity"]
        WIDGETS["Widgets"]
    end

    APP <-->|AndroidBridge| MAIN
    MAIN --> SCHED
    SCHED --> STORE
    SCHED -->|AlarmManager| RECEIVER
    RECEIVER --> NOTIFS
    RECEIVER --> SILENCER
    NOTIFS --> FULL
    STORE --> WIDGETS

    ENGINE -.->|çevrimiçiyken| ALADHAN["Aladhan API"]
    APP -.->|ilçe adı, isteğe bağlı| GEO["BigDataCloud"]
    APP -.->|güncelleme, github sürümü| GH["GitHub Releases"]
```

Arayüz önümüzdeki günlerin olaylarını (varsayılan 30 gün) üretip yerel katmana aktarır. `Scheduler` bunlardan en yakın 120 tanesini kurar ve pencereyi alarmlar ilerledikçe kaydırır.

### Dizin yapısı

```
tam-vakti/
├── .github/workflows/build-apk.yml   # Derleme ve yayın
├── android/                          # Gradle / Kotlin projesi
│   └── app/src/
│       ├── main/java/com/tamvakti/app/   # Yerel katman
│       ├── main/assets/www/              # www/ klasörünün gömülü kopyası
│       ├── main/res/                     # Widget düzenleri, tonlar, simgeler
│       └── github/                       # Yalnızca GitHub sürümü (güncelleyici izni)
├── www/                              # Arayüz kaynağı (index.html, css/, js/, assets/)
├── tools/                            # Testler, ekran görüntüsü ve simge/ses üreticileri
├── docs/                             # Gizlilik politikası, kurulum şeması, raporlar
├── notes/                            # Sürüm notları
├── store/PLAY_STORE.md               # Google Play mağaza metinleri
├── release.sh  CODENAMES             # Sürümleme
└── LICENSE
```

---

## 🚀 Kurulum

### Telefona kurulum

1. [Releases](https://github.com/lyldz/tam-vakti/releases/latest) sayfasından en güncel `.apk` dosyasını indirin (Android 7.0 ve üstü).
2. APK'ya dokunun; gerekirse "bilinmeyen kaynaklardan kuruluma izin ver" seçeneğini açın.
3. Kurulum sihirbazını tamamlayın.

| Dağıtım | Çıktı | Uygulama içi güncelleme |
|---|---|---|
| `github` | APK (Releases) | Var |
| `play` | AAB (CI artifact'ı, Google Play için) | Yok |

### Geliştirme ortamı

**Önkoşullar**

- Git
- JDK 17
- Android SDK, API 36 (`ANDROID_HOME` ya da `android/local.properties` ile tanımlı)
- Node.js 20 ve üstü (yalnızca testler ve `tools/` için)

**Derleme**

```bash
git clone https://github.com/lyldz/tam-vakti.git
cd tam-vakti

# Web dosyalarını Android projesine eşitleyin
cp -r www/. android/app/src/main/assets/www/

# GitHub sürümünün debug APK'sı
cd android
./gradlew assembleGithubDebug
```

Çıktı `android/app/build/outputs/apk/github/debug/` altında oluşur.

**İmzalı yayın derlemesi**

```bash
cd android
./gradlew assembleGithubRelease bundlePlayRelease
```

İmza anahtarı depoda yoktur. Aşağıdaki ortam değişkenlerini ya da git'e eklenmeyen `android/keystore.properties` dosyasını (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`) kullanın. Ortam değişkenleri önceliklidir. Anahtar tanımlı değilse yayın derlemesi debug anahtarıyla imzalanır; bu çıktı **dağıtılmamalıdır**.

| Değişken | Zorunlu mu? | Açıklama | Örnek Değer |
|---|---|---|---|
| `TAMVAKTI_KEYSTORE_FILE` | İmzalı yayın için | Anahtar deposunun yolu | `/path/to/release.jks` |
| `TAMVAKTI_KEYSTORE_PASSWORD` | İmzalı yayın için | Anahtar deposu parolası | `your-store-password` |
| `TAMVAKTI_KEY_ALIAS` | İmzalı yayın için | Anahtar takma adı | `your-key-alias` |
| `TAMVAKTI_KEY_PASSWORD` | İmzalı yayın için | Anahtar parolası | `your-key-password` |
| `CHROME_PATH` | Hayır | `tools/` betiklerinin kullanacağı Chromium yolu | `/usr/bin/chromium` |

GitHub Actions için karşılık gelen Secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.

---

## 🧭 Kullanım ve yapılandırma

### İlk açılış

Sihirbaz sırasıyla konum, bildirim, tam zamanlı alarm, pil muafiyeti ve Rahatsız Etmeyin erişimini ele alır; ardından tercihleri sorar. Konum adımı zorunludur, diğer izinler ertelenebilir. Ayrıntılar: [docs/KURULUM.md](docs/KURULUM.md).

### Ayarlar

| Bölüm | Başlıca seçenekler |
|---|---|
| Konum ve Vakit | Konum, otomatik güncelleme, hesaplama yöntemi, ihtiyat |
| Bildirimler | Vakit uyarıları, ses, sabit bildirim, sessize alma, kerahat, tam ekran bildirim |
| Görünüm ve Sistem | Detay / Sade görünüm, sistem izinleri, test ve sorun giderme |
| Gelişmiş Ayarlar & Yedekleme | Saniye, hicri tarih ve güneş yayı gösterimi; süre ve zaman aşımı ayarları; JSON yedekleme |

Uyarılar gecikiyorsa **Ayarlar › Sistem izinleri** altından tam zamanlı alarm, pil ve arka plan ayarlarını kontrol edin.

### Gizlilik

Konum ve ayarlar cihazda saklanır. İnternet varken vakit için Aladhan'a koordinat ve tarih, ilçe adı için BigDataCloud'a koordinat gönderilir; çevrimiçi ilçe adı sorgusu Ayarlar'dan kapatılabilir. GitHub sürümü güncelleme denetimi için GitHub'a bağlanır. Tam metin: [Gizlilik politikası](https://lyldz.github.io/tam-vakti/).

---

## 🛠️ Geliştirme

`www/` değiştiğinde Android kopyasını eşitleyin (silinen dosyaları iki yerden de silin) ve denetleyin:

```bash
cp -r www/. android/app/src/main/assets/www/
diff -rq www android/app/src/main/assets/www
for f in www/js/*.js; do node --check "$f"; done
```

Testler:

```bash
cd tools
npm ci            # test ve araç bağımlılıkları (CSS testi için de gerekli)
npm test          # ayar, yedek, vakit, alarm planı ve tutarlılık testleri
npm run smoke     # duman testi
npm run fit       # ekrana sığma denetimi
npm run store     # mağaza görsellerini yeniden üretir
```

Kotlin kurallarının JUnit testleri (`android/app/src/test/`) GitHub Actions'ta çalışır. Cihazda elle denenecekler: [docs/CIHAZ-TESTI.md](docs/CIHAZ-TESTI.md).

`smoke`, `fit` ve `store` için bir Chromium gerekir: Playwright önbelleğindeki kurulum bulunur ya da `CHROME_PATH` ile gösterilir.

Proje kuralları için [AGENTS.md](AGENTS.md), mimari özet için [PROJE_REHBERI.md](PROJE_REHBERI.md), yapılacaklar için [TODO.md](TODO.md) dosyasına bakın.

### Sürümleme ve yayın

- `versionName` `MAJOR.MINOR.PATCH` biçimindedir; her minor sürümün [CODENAMES](CODENAMES) dosyasında bir kod adı vardır.
- `versionCode` her sürümde 100 artar.
- `main` dalına açılan PR ve push deneme derlemesi üretir; `vX.Y.Z` etiketi GitHub Release oluşturur. Sürüm notu `notes/<etiket>.md` dosyasından alınır.

```bash
./release.sh feature --dry   # ne yapılacağını gösterir, hiçbir şeyi değiştirmez
./release.sh feature         # yeni minor sürüm
./release.sh fix             # düzeltme sürümü
./release.sh major           # büyük sürüm
./release.sh X.Y.Z           # sürümü elle belirtme
```

> [!WARNING]
> `--dry` olmadan çalıştırılan betik sürüm alanlarını commit'ler, `main` dalına push eder ve etiketi gönderir. Yalnızca temiz ve `origin/main` ile aynı ağaçtan çalışır.

---

## 🗺️ Yol haritası

[PROJE_REHBERI.md](PROJE_REHBERI.md) ve [TODO.md](TODO.md) dosyalarında kayıtlı, henüz tamamlanmamış işler:

- [ ] İsteğe bağlı arka plan konum takibi (yalnızca GitHub sürümü; beklemede)
- [ ] Ramazan modu: sahur ve iftar sayacı ile uyarıları (beklemede)
- [ ] Lisansı kesinleşirse kısa tekbir klibi
- [ ] Google Play yayını (ertelendi)
- [ ] İsteğe bağlı, tek seferlik "Destekçi" modeli ([docs/GELIR-MODELI.md](docs/GELIR-MODELI.md))

---

## 🙏 Kaynaklar

- Vakit verisi: [Aladhan API](https://aladhan.com/)
- İl/ilçe koordinatları: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (uyarlanmıştır; [ayrıntı](docs/KOORDINAT-KAYNAGI.md))
- Yazı tipleri: Plus Jakarta Sans, JetBrains Mono, Amiri (SIL OFL)

## 📄 Lisans

[MIT Lisansı](LICENSE) · Copyright (c) 2026 Tam Vakti
