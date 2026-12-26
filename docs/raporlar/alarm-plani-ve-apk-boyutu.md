# Alarm planı, hata sınırları ve APK boyutu

26 Aralık 2026 · Başlangıç noktası `8854e7b` (v2.16.0 Tulû) · [PR #16](https://github.com/lyldz/tam-vakti/pull/16)

## Uygulama ve testler

- `alarm-plan.js` günleri, vakitleri ve ayarları açık girdi olarak alıp mevcut Android JSON sözleşmesini üretir. Planın dün ve 7–30 günlük ufuk için altı vakti, geçerli saatleri ve zaman damgalarını içermesi gerekir. Eksik veya bozuk kaynakta ve geç kalan eski eşitlemede köprü çağrısı yapılmaz. Tam çevrimdışı takvim kullanılabilir.
- Günlük vakit ve geri sayım, kıble ve aylık isteklerden bağımsız başlar. Aylık veri yoksa önceki/sonraki gün için yerel hesap korunur. İmsakiye, veri veya çizim hatasını kendi tablosunda gösterir. Pusula başlatma, sensör ve çizim hataları kendi akışında karşılanır.
- Node testleri Cuma süreleri, gece yarısını aşan yatsı, saat dilimi, 30 günlük ufuk, bozuk aylık veri, kalan süre, pusula hataları ve eski eşitlemenin geç dönmesini kapsar. Playwright smoke dört genişlikte, fit beş ekran boyutunda çalıştırıldı.
- CI'daki JUnit, `Scheduler` ve `AlarmReceiver` tarafından kullanılan gerçek gruplama ve teslim kurallarını sınar. En yakın 120 alarm ve 30 kaldığında yenileme, aynı anda teslim edilen olaylar, eski plandan sessize alma bitişi, gecikmiş uyarılar, çakışan titreşim aralıkları ve bitiş sınırı kapsanır. Android hizmetlerinin cihazdaki davranışı bu JVM testlerinin kapsamı dışındadır. [PR kontrolleri](https://github.com/lyldz/tam-vakti/pull/16/checks)

## CI ölçümü

Üç çalışmada GitHub release APK ve Play release AAB üretildi. APK toplamı fiziksel dosya boyutudur. İçerik boyutları ZIP girdilerinin paket içindeki ve açılmış boyutlarıdır. Birim bayt. R8 deneyleri aynı `9eeefe1` commit'inden çalıştı ve ikinci deney yalnızca kaynak küçültmeyi ayrıca açtı. [Taban CI](https://github.com/lyldz/tam-vakti/actions/runs/51875986912) · [Yalnız R8 CI](https://github.com/lyldz/tam-vakti/actions/runs/51876443087) · [R8 ve kaynak küçültme CI](https://github.com/lyldz/tam-vakti/actions/runs/51876446526)

| GitHub APK içeriği | Taban, pakette | Taban, açılmış | R8, pakette | R8 ve kaynak küçültme, pakette |
|---|---:|---:|---:|---:|
| `classes.dex` | 3.361.197 | 9.260.288 | 611.289 | 611.289 |
| `res/` içindeki 10 WAV | 2.104.006 | 2.104.006 | 2.104.006 | 2.104.006 |
| `res/` içindeki diğer kaynaklar | 550.137 | 859.175 | 550.223 | 461.722 |
| `resources.arsc` | 1.022.724 | 1.022.724 | 1.022.784 | 610.280 |
| `assets/` (web dosyaları ve derleyici profili) | 487.672 | 901.889 | 486.640 | 486.640 |
| Manifest, `META-INF`, Kotlin ve diğer girdiler | 15.501 | 46.582 | 15.472 | 15.472 |
| **ZIP girdileri toplamı** | **7.541.237** | **14.194.664** | **4.790.414** | **4.289.409** |
| ZIP üstbilgileri, hizalama ve imza | 120.886 | | 120.520 | 82.161 |
| **APK dosyası toplamı** | **7.662.123** | | **4.910.934** | **4.371.570** |

Taban APK'daki en büyük tekil girdiler `classes.dex`, `resources.arsc`, Ney Nefesi (352.844 bayt), Yumuşak Akor (299.924), Sabah Çanı / Ud Teli / Kanun Çiseleyişi (her biri 282.284), Su Damlası (247.002), logo PNG (168.468) ve Amiri normal WOFF2 (108.018) oldu. Tam dosya dökümü, bağlantılardaki `TamVakti-APK` yapıtından alınan APK üzerinde `unzip -lv TamVakti-dev.apk` ile görülebilir.

| Ölçüm | Taban | Yalnız R8 | R8 ve kaynak küçültme |
|---|---:|---:|---:|
| GitHub `classes.dex` açılmış bayt | 9.260.288 | 1.266.240 | 1.266.240 |
| GitHub DEX yöntem kimlikleri / sınıf tanımları | 62.723 / 6.734 | 10.451 / 1.170 | 10.451 / 1.170 |
| Play `base/dex/classes.dex` açılmış bayt | 9.259.840 | 1.255.364 | 1.255.364 |
| Play DEX yöntem kimlikleri / sınıf tanımları | 62.723 / 6.734 | 10.381 / 1.165 | 10.381 / 1.165 |
| Play AAB dosyası | 6.788.121 | 4.988.136 | 4.743.430 |
| Play AAB'den yerelde üretilen universal APK | 7.729.884 | 4.973.126 | 4.500.658 |

Her pakette tek DEX var. GitHub APK'da R8 **2.751.189 bayt (%35,9)** kazandırdı. Kaynak küçültme bunun üzerine **539.364 bayt (%11,0)** ek kazanç sağladı. İki adım birlikte taban APK'ya göre **3.290.553 bayt (%42,9)** tasarruf sağladı. Play AAB boyutuna deneylerde 955.640 paketlenmiş baytlık R8 eşleme dosyası da dahil.

## Paket denetimi ve karar

- Deneyde `WebAppInterface` içindeki `@JavascriptInterface` üyeleriyle çalışma zamanı anotasyonunu koruyan R8 kuralı, sesler için ise `tools:keep="@raw/tone_*"` kullanıldı. Kaynak küçültme R8 ile birlikte değerlendirildi. [Android R8 belgeleri](https://developer.android.com/topic/performance/app-optimization/enable-app-optimization) · [Kaynak koruma belgeleri](https://developer.android.com/topic/performance/app-optimization/customize-which-resources-to-keep)
- GitHub APK ve Play universal APK çıktılarında DEX'teki 28 WebView köprü yöntemi özgün adları ve çalışma zamanı anotasyonlarıyla bulundu. Paket manifesti API 24/36 değerlerini ve yedi widget alıcısını içeriyor. Yedi widget'ın sağlayıcı XML'i ve yerleşimleri ile on `tone_*` kaynağı mevcut. WAV baytları depo dosyalarıyla eşleşiyor. Kontrol için `dexdump -a`, `aapt dump badging/xmltree`, `aapt2 dump resources` ve Play için `bundletool build-apks --mode=universal` kullanıldı.
- Bu PR'da küçültme deney dalında tutuldu. API 24 ve 36'da kurulum ve WebView köprü çağrıları, mevcut widget'ların yükseltme sonrası yenilenmesi, kaynak adından ses bulma ve bildirimde çalma, kilit ekranı ve otomatik titreşim gerçek Android çalıştırmasıyla doğrulanmadı. Sonraki adım iki dağıtımda önce R8'i bu senaryolarla doğrulamak, ardından kaynak küçültmeyi ayrı bir adayda aynı kontrollerle denemek. Telefonda denenmedi.
