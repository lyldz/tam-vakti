# İl / ilçe koordinatları: kaynak ve lisans

`www/js/cities.js` içindeki bütün il, ilçe ve "Merkez" koordinatları 2026-12-26 tarihinde yeniden üretildi.

## Kaynak
- **Koordinatlar:** [GeoNames](https://www.geonames.org/) Türkiye dökümü (`download.geonames.org/export/dump/TR.zip`), lisans [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Atıf uygulamada (Hakkında › Lisanslar), README'de ve `cities.js` başlığında. Değişiklik: ilçe merkezleri seçildi, 4 haneye yuvarlandı.
- **Denetim sınırları:** [geoBoundaries](https://www.geoboundaries.org/) TUR (OpenStreetMap kaynaklı). ADM2 (ODbL 1.0) yalnız doğru GeoNames noktasını seçmek için kullanıldı, depoya girmedi. ADM1'in (CC BY-SA 2.0) sadeleştirilmiş hâli yalnız testte: `tools/fixtures/il-sinirlari.json` (uygulamaya dahil değil).

## Yöntem (`tools/coords/build.py`)
İl: GeoNames il merkezi (PPLA/PPLC). İlçe: ilçe sınırı **içindeki** yerleşimlerden sırasıyla adı tutan ilçe merkezi, adı tutan yerleşim, ilçe merkezi (PPLA2); hiçbiri yoksa (15 büyükşehir/yeni ilçe) GeoNames ilçe (ADM2) kaydının noktası.

## Kayıtlı konum göçü
Eski değeri 5 km'den fazla yanlış olan kayıtlar `www/js/location-fix.js` içinde. Adı ve eski koordinatı birebir tutan kayıtlı konum, son seçilenler ve içe aktarılan yedek düzeltilir. GPS koordinatı değişmez.

## Resmî Diyanet referans testi neden yok
Diyanet vakit verisinin yeniden dağıtımına izin veren açık bir lisans bulunamadı (AwqatSalah API kayıt ister, kullanım koşulları doğrulanamadı). Bu yüzden depoya Diyanet vakti kopyalanmadı.

## Bilinen sınırlar
- Koordinat ilçe merkezini gösterir; ilçe sınırı içindeki farklar olabilir. Bazı noktalar (ör. Eyüp, Atakum) GeoNames ilçe noktasıdır, çarşı merkezinden birkaç–20 km sapabilir.
- Hakkâri/Derecik ilçesi listede yok.
