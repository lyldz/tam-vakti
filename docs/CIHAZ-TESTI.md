# Xiaomi cihaz testi

Telefonda denenmemiş işlerin listesi. Her satırda ne yapacağınız ve ne görmeniz gerektiği yazar. Tutarsa kutuyu işaretleyin (`[x]`); tutmazsa boş bırakıp altına ne gördüğünüzü yazın (ekran görüntüsü yeterli).

Menü adları telefonunuzun sürümüne göre biraz farklı olabilir.

**Test eden:** ______  **Tarih:** ______  **Telefon / Android sürümü:** ______

## Hangi sürümle ne denenir?

- **Şimdi (v2.16.0):** **(yeni)** yazmayan her madde.
- **Bir sonraki sürümde:** **(yeni)** yazan maddeler. Bunlar v2.16.0'dan sonra yapıldı.
- Geliştirme sırasında üretilen "dev" APK'sını asıl telefonunuza kurmayın: imzası farklıdır, üstüne kurulmaz; önce uygulamayı silmeniz gerekir ve ayarlar gider.

## 0. Başlamadan önce

- [ ] Ayarlar › Gelişmiş Ayarlar & Yedekleme › **Ayarları Dışa Aktar** deyip dosyayı İndirilenler'e kaydedin. → "Ayarlar JSON olarak dışa aktarıldı" yazar.
- [ ] Ayarlar › Sistem izinleri. → Hepsi "hazır" görünür. "Arka planda çalışma" rehberindeki Xiaomi adımlarını (otomatik başlatma, pil "kısıtlama yok") yapın.

## 1. Performans başlangıç ölçümü (güncellemeden ÖNCE, v2.16.0 ile)

Aynı ölçümü güncellemeden sonra tekrarlayıp yan yana yazın. Her ölçümde pil tasarrufu kapalı olsun.

| Ölçüm | v2.16.0 | Yeni sürüm |
|---|---|---|
| Soğuk açılış: 5 denemenin ortancası (saniye) | | |
| İmsakiye kaydırmada takılma (yok / az / çok) | | |
| Bellek kullanımı (MB) | | |
| Uygulama boyutu (MB) | | |

- [ ] **Soğuk açılış:** Ekran kaydını başlatın. Ayarlar › Uygulamalar › Tam Vakti › **Zorla durdur**, sonra simgeye dokunun. 5 kez yapın. Kayıtta, dokunuştan vakitlerin görünmesine kadar geçen süreyi ölçün; 5 sonucun ortadakini yazın.
- [ ] **İmsakiye:** Üstteki tarihe dokunup aylık imsakiyeyi açın, baştan sona 5 kez hızlıca kaydırın, ay değiştirin. Ekran kaydını izleyip takılmayı not edin.
- [ ] **Bellek:** Uygulamayı açıp ana ekran, imsakiye, Kıble ve Ayarlar'da gezin. Geliştirici seçenekleri › Bellek (ya da "Çalışan hizmetler") ekranında Tam Vakti'nin değerini yazın. (Geliştirici seçenekleri: Telefon hakkında › MIUI/HyperOS sürümüne 7 kez dokunun.)
- [ ] **Boyut:** Ayarlar › Uygulamalar › Tam Vakti ekranındaki uygulama boyutunu yazın.

## 2. APK güncellemede veri koruma

Güncellemeden önce şunları not edin: seçili ilçe, hesaplama yöntemi, açık vakit uyarıları, bildirim sesi, ana ekran görünümü.

- [ ] Ayarlar › Hakkında › **Denetle** → yeni sürüm görünür. İndirin; "bilinmeyen kaynak" izni istenirse verip geri dönün. → Kurulum ekranı kendiliğinden gelir.
- [ ] Kurun ve açın. → Kurulum sihirbazı tekrar çıkmaz (yeni adım eklenmediyse); not ettiğiniz her şey aynı.
- [ ] Ana ekrandaki widget'lar. → Silinmemiş, doğru vakti gösteriyor.
- [ ] Güncellemeden sonra uygulamayı açmadan sıradaki vakti bekleyin (mümkünse). → Bildirim yine gelir.
- [ ] Güncellemeyi indirirken "Sonra" deyin ya da kurulum ekranını iptal edin. → Düğme yeniden basılabilir, "Kur" ile devam edilir.

## 3. Vakit, alarm, saat dilimi ve internet

- [ ] Bugünün 6 vaktini Diyanet'in ilçe takvimiyle karşılaştırın. → Aynı (ihtiyat ayarınız 0 ise en çok 1-2 dakika fark).
- [ ] **(yeni)** İlçeniz düzeltilen koordinatlardan biriyse açılışta "koordinatı düzeltildi" yazısı bir kez çıkar. → Konum adı aynı kalır.
- [ ] Bir vakte "vakitten önce" uyarısı kurun. Telefonu kilitleyip bekleyin. → Önce hatırlatma, sonra vakit bildirimi dakikasında gelir.
- [ ] Uçak modunda uygulamayı açın, başka bir ilçe seçin. → Vakitler yine görünür.
- [ ] **(yeni)** Uçak modunu kapatıp uygulamaya dönün. → Vakitler değiştiyse "İnternet geldi; vakitler ve uyarılar güncellendi." yazar.
- [ ] Telefonun otomatik saat dilimini kapatıp Londra seçin, uygulamayı açın. → Türkiye'deki ilçenin vakitleri Londra saatine çevrilmiş görünür (saat olarak geri kayar), geri sayım aynı anı gösterir.
- [ ] **(yeni)** Saat dilimi Londra'dayken uygulamayı açmadan widget'a bakın. → Saatler yeni dilime göre yazılmış.
- [ ] **(yeni)** Saati elle 3 saat ileri alın. → Arada kaçan eski vakit uyarıları art arda çalmaz. Sonra saati ve dilimi **otomatik**e geri alın.
- [ ] **(yeni)** Gece yarısından sonra, imsaktan önce açın. → Bugünün vakitleri geçmiş (soluk) görünmez; güneş yayı, tarih ve imsakiye seçili yerin gününü gösterir.

## 4. Bildirimler ve sessize alma

- [ ] Ayarlar › Test ve sorun giderme › **Bildirimi test et**. → Seçili sesle bildirim gelir.
- [ ] Birkaç farklı hatırlatma tonu seçin, her birini test edin. → Her biri kendi sesiyle çalar.
- [ ] "Sessiz" seçin. → Bildirim yazı olarak gelir, ses çıkmaz.
- [ ] Sabit bildirimi açın, uygulamayı son uygulamalardan silin, bir vakit geçmesini bekleyin. → Sayaç sıradaki vakte geçer. Kapatınca bildirim kaybolur.
- [ ] **(yeni, Android 16 / HyperOS)** Sabit bildirim açıkken ana ekrana dönün. → Durum çubuğunda canlı ada/hap geri sayar; bildirimde geçen vakitten sıradakine ilerleme çubuğu var (dolu görünmüyor).
- [ ] **(yeni, Android 16 / HyperOS)** Ayarlar › Bildirimler › Tam Vakti. → Canlı bildirim seçeneği listelenir ve açıktır. Kapatıp bir vakit bekleyin: bildirim panelde kalır, hap kaybolur.
- [ ] **(yeni, Android 16 / HyperOS)** Uygulamayı açmadan bir vakit girmesini bekleyin. → Hap yeni vakte geri saymaya başlar, eksiye ya da ileri saymaya geçmez.
- [ ] Test ve sorun giderme › **Tam ekranı dene**: telefon kilitliyken ve açıkken. → İki durumda da tam ekran açılır, o vakte ait kısa bilgi görünür, süresi dolunca kapanır.
- [ ] "Namazda sessize al" açık, süre 10 dk. Bir vakti bekleyin. → Telefon titreşime geçer, 10 dakika sonra eski haline döner.
- [ ] Aynı denemeyi süre bitmeden telefonu yeniden başlatarak yapın. → Süre dolunca (ya da uygulamayı açınca) eski haline döner; titreşimde takılı kalmaz.
- [ ] Kerahat uyarısı açıkken kerahat vaktini bekleyin. → Uyarı gelir, sonra kendiliğinden silinir.

## 5. Yeniden başlatma ve izin değişimi

- [ ] Telefonu yeniden başlatın, uygulamayı **açmadan** sıradaki vakti bekleyin. → Bildirim gelir; widget doğru.
- [ ] Bildirim iznini kapatıp açın. → Kapalıyken "eksik izin" görünür; açınca uyarılar yine gelir.
- [ ] "Alarmlar ve hatırlatıcılar" iznini kapatıp açın. → Açtıktan sonra uygulamayı açmadan da vaktinde gelir.
- [ ] Konum iznini reddedin, "GPS ile bul"a basın. → Uygulama çökmez, listeden seçmenizi ister.
- [ ] "Diğer uygulamaların üzerinde göster" iznini kapatın. → Telefon açıkken vakit normal bildirim olarak gelir; "Tam ekranı dene" izin sayfasına götürür.
- [ ] Ayarlar › Test ve sorun giderme › **Alarmları yeniden kur**. → Sıradaki uyarı saati ve kaç gün kurulu olduğu yazar.

## 6. Widget'lar

- [ ] 7 widget'ın her birini ekleyin: Sıradaki Vakit, Geri Sayım, Günün Vakitleri, Vakit Listesi, Büyük Panel, Saat ve Vakit, Sade (Şeffaf). → Hepsi yüklenir, yazılar taşmaz.
- [ ] Bir vakit girerken widget'lara bakın. → Sıradaki vakte geçer; geri sayım eksiye düşmez.
- [ ] Yatsı'dan sonra bakın. → Yarının imsakı gösterilir.
- [ ] Kerahat süresini 20 dk yapın. → Widget'taki kerahat notu buna uyar.

## 7. TalkBack, dokunma ve görünüm

TalkBack: Ayarlar › Erişilebilirlik. Parmağı kaydırınca sıradaki öğeye geçer, çift dokunuş seçer.

- [ ] Ana ekranda vakit kutuları. → Vakit adı ve saati okunur, çift dokununca ayrıntı açılır.
- [ ] **(yeni)** Üst düğmeler, açma/kapama anahtarları ve açılan pencereler. → Her birinin adı ve açık/kapalı durumu okunur; pencere açıkken arkadaki ekrana geçilmez.
- [ ] **(yeni)** Küçük düğmelere (kapat, ok, simge) tek seferde basın. → Iskalamadan açılır.
- [ ] İki parmakla yakınlaştırın. → Büyür, geri küçülür, ekran bozulmaz.
- [ ] Telefonun yazı boyutunu en büyüğe alın. → Ana ekran ve Ayarlar okunur, üst üste binme yok.
- [ ] **(yeni)** Ana, Kıble, İmsakiye ve Ayarlar ekranlarına göz gezdirin. → Koyu tema tutarlı; okunmayan ya da açık renk kalmış yer yok.
- [ ] Kıble sekmesi: kalibrasyonu yapın, telefonu çevirin. → Ok akıcı döner, kıbleye gelince titreşir. Sekmeden çıkınca ekran normal sürede kapanır.
- [ ] Android geri tuşu. → Önce açık pencereyi ya da Kıble'yi kapatır, sonra uygulamadan çıkar.
- [ ] GPS ile konum arayın ve sonuç gelmeden listeden elle seçin. → Elle seçiminiz kalır.

## 8. Yedek

- [ ] **(yeni)** Aynı yedek dosyasının üzerine yeniden dışa aktarın, sonra **Ayarları İçe Aktar** ile açın. → "Ayarlar başarıyla içe aktarıldı".
- [ ] Birkaç ayarı değiştirip 0. adımdaki yedeği içe aktarın. → Eski ayarlar ve konum geri gelir.
- [ ] **(yeni, isteğe bağlı)** Geliştirici seçenekleri › **Etkinlikleri saklama**'yı açın. Dışa ve içe aktarmayı birer kez yapın. → Dosya boş kalmaz, içe aktarma uygulanır. **Bitince bu seçeneği kapatın.**

## 9. R8 küçültme deneyi (yalnızca yedek bir telefonda)

Uygulamayı küçülten deneme sürümü henüz yayında değil; APK'yı geliştirici hazırlar. İmzası farklı olduğu için asıl telefonunuza kurmayın. Ayrıntı: [ölçüm raporu](raporlar/alarm-plani-ve-apk-boyutu.md).

- [ ] Kurulum ve sihirbaz sorunsuz; vakitler görünüyor.
- [ ] Kıble, yedek alma/yükleme ve izin düğmeleri çalışıyor.
- [ ] Her hatırlatma tonu bildirimde çalıyor.
- [ ] 7 widget ekleniyor ve yenileniyor.
- [ ] Kilit ekranında tam ekran bildirim ve otomatik titreşim çalışıyor.
- [ ] Eski bir Android (7.0) telefon ya da öykünücü varsa aynı maddeler.

## Elle denenmesi zor olanlar

- Uygulama haftalarca açılmazsa plan bitmeden iki gün önce "uygulamayı açın" bildirimi gelir. Kendiliğinden denk gelirse not edin.

**Notlar:**
