# Tam Vakti depo incelemesi

24 Aralık 2026 · Başlangıç commit'i `44d909d`

## Uygulama nasıl çalışıyor?

1. Android, APK içindeki sayfayı WebView'da açar. Kurulum sihirbazı konum ve izinleri alır. Elle seçilen il/ilçenin koordinatları yerel listeden gelir. GPS isteğe bağlıdır.
2. JavaScript motoru seçili yöntem ve koordinatlarla vakitleri hesaplar. Geçerli önbellek yoksa ana ekran önce yerel sonucu gösterir. Aladhan çevrimiçi sonuç verirse ekran tazelenir. İmsakiye aylık takvimi, alarm planı bugün için ana ekranın vakitlerini ve diğer günler için aylık takvimi kullanır.
3. JavaScript, vakit ve uyarı listesini `AndroidBridge` üzerinden Kotlin'e gönderir. Kotlin listeyi saklar ve en yakın 120 alarmı Android'e kurar. Alarm tetiklendiğinde bildirim, otomatik titreşim, widget ve sabit bildirim işlemleri native tarafta yürür.
4. Kıble açısı koordinatlardan bulunur. Android sensörleri telefonun yönünü gönderir. Pusula arayüzü kalibrasyon ve doğruluk durumunu gösterir.
5. GitHub dağıtımı yeni sürüm denetimi yapar ve APK'yı Android paket yükleyicisine verir. Play dağıtımı güncellemeyi mağazaya bırakır.

## Bulgular ve düzeltmeler

| Kategori | Bulgu ve yapılan değişiklik |
|---|---|
| Vakitler ve veri tutarlılığı | Önceki konumun geciken yanıtı, yeni konum altında eski saatleri gösterebiliyordu. Günlük ve aylık ekranlar yalnızca güncel isteği işler. Yeni konum seçildiğinde ekran ve alarm senkronu günlük ağ yanıtını beklemez. Eski otomatik GPS isteği sonradan yapılan elle seçimi değiştiremez. |
| API ve çevrimdışı çalışma | Geçersiz saatler veya eksik bir ay kaydedilebiliyordu. Saat biçimi ve ay bütünlüğü denetleniyor. Eksik ayın tamamı yerelde hesaplanıyor. Ağ bekleme süresi JSON gövdesini de kapsıyor. Aylık çevrimdışı hesap, istek başlatıldığında seçili yöntemi kullanıyor. |
| Alarmlar ve telefon sesi | Aynı saniyedeki vakit ve kerahat gibi olaylar tek Android alarmında teslim ediliyor. Pencere yenilemesi gruptaki bütün olaylar işlendiğinde çalışıyor. Yeniden kurulumda 120 ayrılmış alarm yuvası temizleniyor. Titreşim başlangıcı gerçek bitişi taşıyor. Bitişi geçmiş alarm telefonu titreşime almıyor. Çakışan aralıklarda bitiş uzatılıyor. Eski planlar ayrı bitiş olayından okunabiliyor. Sonraki alarmda veya uygulamaya dönüşte süre tekrar denetleniyor. |
| WebView ve Android bileşenleri | WebView ana sayfası paket içindeki girişle sınırlandı. İç çerçeveler ve gömülü nesneler engellendi. Web ağ istekleri üç hizmet adresiyle sınırlandı. Yeniden kurulum alıcısı gelen sistem eylemlerini doğruluyor. Android uygulamasında açık metin ağ trafiği kapalı. |
| Yedek ve APK güncelleme | Ayar yedeğinin 512 KiB sınırı akış okunurken uygulanıyor. Güncelleme, projenin GitHub sürüm APK'sına sınırlandı. İndirme boyutu ve Android paket adı kontrol ediliyor. FileProvider yalnızca güncelleme önbelleğini paylaşabiliyor. Android paket yükleyicisi uygulamanın imzasını doğruluyor. |
| Gizlilik | Türkçe ve İngilizce politika, hangi koordinatların hangi hizmete gönderildiğini ve dışa aktarılan JSON dosyasının nasıl silineceğini açıklıyor. Diyanet yöntemi için imsakiye, resmî takvimle fark olabileceğini belirtiyor. |
| Arayüz | 320×568 ve 360×640 ekranlarda alt kontrol taşması tekrar görüldü. Kısa ekranlarda boşluklar düzenlendi. 320–412 px arasında sekmeler, imsakiye ve ayarlar duman testinde açıldı. |
| CI ve yayın | PR'da JavaScript testleri, paket içi web kopyası ve iki Android dağıtımı denetleniyor. Derleme işi salt okunur GitHub token'ı kullanıyor. Yayın anahtarı yalnızca sürüm etiketiyle çalışan derlemeye, yazma izni ise yayın işine veriliyor. Etiket değeri kabuğa ortam değişkeni olarak aktarılıyor. |

WebView köprüsü ve CI kabuk girdileri için başvurulan belgeler. [Android Developers](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges), [GitHub Actions](https://docs.github.com/en/actions/concepts/security/script-injections).

## Kalan işler ve doğrulama

1. **Telefon doğrulaması.** Telefonda denenmedi. Xiaomi'de ekran kilitliyken vakit uyarısı, izin kapatılıp açıldığında yeniden kurulum, yeniden başlatma, otomatik titreşimden dönüş, widget ve APK kurulumu birlikte denenmeli. Tarayıcı testi bu Android davranışlarını kapsamıyor.
2. **Alarm ömrü ve zaman dilimi.** Hazır plan 7–30 gün sürüyor. Uygulama uzun süre açılmazsa yeni tarihler üretilmiyor. Saat dilimi değişince plan uygulama öne geldiğinde yeniden hesaplanıyor. O zamana kadar native taraf saklanan zaman damgalarını kullanıyor. Seçilen konumun saat dilimi cihazdan farklıysa günlük API, yerel hesap ve alarm saati ayrı ayrı karşılaştırılmalı.
3. **Vakit doğruluğu.** Otomatik yöntem, ülke sınırı yerine enlem/boylam bölgelerini kullanıyor. Sınır bölgeleri, yaz saati, yüksek enlem ve gün taşması için resmî takvim verileriyle karşılaştırmalı test eksik.
4. **Ürün bekleyenleri.** Arka plan konum takibi kullanıcı kararı bekliyor. Ramazan modu, Google Play hazırlığı ve lisanslı kısa ses için mevcut TODO kararları geçerli.

Yerel denetimlerde 24 Node testi, web dosyalarının eşitliği, JavaScript sözdizimi, dört genişlikte duman testi ve beş ekran boyutunda sığma testi geçti. Yerel Gradle önbelleğinde gerekli AGP 8.9.1 bulunmadığından Kotlin doğrulaması GitHub Actions üzerinden yapılır.
