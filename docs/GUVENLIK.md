# Güvenlik ve veri koruma

Son doğrulama: 26 Aralık 2026. İddialar `a224101` üzerindeki koda (yedek bölümü bu belgeyle gelen değişikliğe) ve yayımdaki v2.16.0 APK'sına karşı denetlendi. İlk tarama 10 Kasım 2026'da yapılmıştı.

Android'in cihazdaki davranışı (izin pencereleri, yükleyici, dosya seçici) telefonda denenmedi; liste: [CIHAZ-TESTI.md](CIHAZ-TESTI.md).

## İzinler ve bileşenler

- İzinler: internet, **yaklaşık** konum, titreşim, bildirim, tam zamanlı alarm, açılışta çalışma, Rahatsız Etmeyin erişimi, pil kısıtlaması muafiyeti, tam ekran bildirim, diğer uygulamaların üzerinde gösterme. APK ile dağıtılan sürümde ayrıca paket kurma (`REQUEST_INSTALL_PACKAGES`); Play sürümünde yok.
- Dışa açık (`exported=true`) bileşenler yalnızca ana ekran ve 7 widget alıcısıdır. `AlarmReceiver`, `BootReceiver`, `PrayerAlertActivity` ve güncelleme `FileProvider`'ı dışa kapalıdır.

## WebView

- Açılan tek sayfa paket içindeki `file:///android_asset/www/index.html`. Başka her gezinme engellenir; `https` bağlantıları tarayıcıda açılır, iç çerçeve gezinmeleri reddedilir. `AndroidBridge` bu sayede dış sayfaya açılmaz.
- Dosya ve içerik sağlayıcı erişimi (`allowFileAccess`, `allowContentAccess`, `file://` üzerinden erişimler) kapalı, karma içerik engelli.
- JavaScript, DOM depolaması, konum ve yakınlaştırma açık. Web konum isteği, Android yaklaşık konum izni verilmişse onaylanır.
- Köprünün `openUrl` yöntemi yalnızca `https://lyldz.github.io` ve `https://github.com/lyldz/...` adreslerini açar.

## CSP

`www/index.html`: `script-src 'self' 'unsafe-inline'`; `connect-src` yalnızca Aladhan, BigDataCloud ve GitHub API; `frame-src`, `object-src`, `base-uri`, `form-action` `'none'`.

Açık nokta: sayfadaki satır içi olay işleyicileri yüzünden `unsafe-inline` duruyor. `default-src` tanımlı olmadığından görsel, stil ve yazı tipi kaynakları CSP ile sınırlanmaz.

## Ağ

- `usesCleartextTraffic="false"`; uygulama kodunda `http://` isteği yok. Sertifika sabitleme yok, sistem sertifika deposu kullanılır.

| Hizmet | Ne zaman | Gönderilen |
|---|---|---|
| `api.aladhan.com` | Vakit ve imsakiye | Enlem, boylam, tarih, yöntem |
| `api.bigdatacloud.net` | Yalnızca "GPS ile bul" (Ayarlar'dan kapatılabilir) | Enlem, boylam |
| `api.github.com` ve APK indirme | Yalnızca APK sürümü, güncelleme denetimi açıksa ya da elle | IP adresi |

Her istek, her HTTPS isteği gibi IP adresini de karşı tarafa gösterir.

## Konum

- Yalnızca yaklaşık konum (`ACCESS_COARSE_LOCATION`) istenir; arka plan konum izni ve takibi yok.
- "Konumu otomatik güncelle" uygulama açılınca ya da öne gelince konuma bakar; ilçe eşleştirmesi cihazdaki listeyle yapılır, BigDataCloud'a gidilmez. İlçe değişirse yeni ilçe merkezinin koordinatı Aladhan'a gider.
- GPS ile bulunan koordinat cihazda ve dışa aktarılan yedekte saklanır.

## Saklama, şifreleme ve yedek

- Ayarlar, konum, son seçilen yerler ve vakit önbelleği WebView `localStorage`'ında; alarm planı `tamvakti_native` `SharedPreferences`'ında. Uygulama **ek şifreleme yapmaz**; koruma Android'in uygulama alanı ve cihaz şifrelemesidir.
- `allowBackup="false"`: ayarlar Google hesabı yedeğine girmez. Android 12 ve üstünde bazı üreticilerin telefondan telefona aktarımı bu ayara uymayabilir.
- Aynı imzalı APK ile güncellemede uygulama verisi korunur; kaldırınca silinir.
- JSON dışa aktarma **düz metindir** ve seçili konumun adı ile koordinatını içerir. Dosyayı kullanıcının seçtiği yere yazar.
- Yedeğe tüm ayarlar ve seçili konum girer. Kurulum durumu, son seçilen yerler, güncelleme bilgisi ve vakit önbelleği girmez (`tools/backup.test.js` yeni anahtarın sınıflandırılmasını zorunlu tutar).
- İçe aktarma 512 KiB ile sınırlıdır; biçim ve her alan doğrulanır, eski yanlış ilçe koordinatları düzeltilir. Dosya imzalı değildir.
- Dosya seçici açıkken Android uygulamayı kapatırsa bekleyen yedek saklanıp geri yüklenir; sonuç sayfa yüklenince işlenir. Var olan dosyanın üzerine yazılırken eski içerik kesilir.

## Veri silme

- Tümünü silmek: uygulamayı kaldırmak ya da Ayarlar › Uygulamalar › Tam Vakti › Depolama › Verileri temizle.
- Uygulama içindeki "Ayarları sıfırla" veri silme değildir: seçili konum ve son seçilen yerler kalır.
- Dışa aktarılan JSON dosyaları uygulamayla birlikte silinmez.
- Hizmetlere gitmiş istek kayıtları o hizmetlerin politikasına bağlıdır.

## Güncelleyici (yalnızca APK sürümü)

- İndirme adresi `https://github.com/lyldz/tam-vakti/releases/download/vX.Y.Z/<ad>.apk` biçiminde olmalı.
- En çok 5 yönlendirme; yalnızca `https` ile `github.com` ve `*.githubusercontent.com`.
- En çok 64 MiB; boyut ve paket adı (`com.tamvakti.app`) denetlenir. Uygulama ayrıca özet ya da imza denetlemez; aynı imza şartını Android yükleyicisi uygular.
- Play sürümünde köprü indirmeyi reddeder.

## Yayın ve depo

- v2.16.0 APK imza sertifikası SHA-256 `566d48be…17f5`.
- İmza anahtarı GitHub Secrets'ta (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) ya da git dışı `android/keystore.properties` dosyasında. Workflow yalnızca etiket derlemesinde kullanır.
- Workflow izni `contents: read`; yazma izni yalnızca yayın işinde. Action'lar tam commit SHA'sına sabitli.
- İzlenen dosyalarda ve v2.16.0 APK'sında API anahtarı, GitHub token'ı ya da özel anahtar kalıbı bulunmadı.

## Bilinen geçmiş ve açık noktalar

| Konu | Durum |
|---|---|
| Eski imza anahtarı (`android/app/release-key.jks`) ve parolası eski commit'lerde (2eb94eb, 98c13b6) herkese açık depoda | Yayında kullanılmıyor, bir daha kullanılmamalı. Bu anahtarla imzalı eski bir kurulum varsa sahte güncelleme imzalanabilir. Geçmişi silmek etiket ve yayınları bozar, önerilmez. |
| Geçmişteki 22 commit'te yazar e-postası Gmail adresi | Geçmiş yeniden yazılmadı. GitHub'da "Keep my email addresses private" ve "Block command line pushes that expose my email" açılsın. |
| `unsafe-inline` | Açık (yukarıda, CSP). |
| R8 küçültme | Kapalı; cihaz doğrulaması bekliyor. |
