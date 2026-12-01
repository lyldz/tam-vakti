# Antigravity Proje Talimatları (Tam Vakti)

- Her oturum başında ilk olarak `AGENTS.md` ve `PROJE_REHBERI.md` (kronolojik bağlam için `tamvakti.md`) dosyalarını oku ve projenin mevcut durumunu buradan öğren.
- Yeni bir özellik eklendiğinde, sürüm yükseltildiğinde veya mimari değiştiğinde `PROJE_REHBERI.md` ve `AGENTS.md` dosyalarını güncel tut.
- `www/` altında yaptığın her değişikliği `android/app/src/main/assets/www/` ile eşitle (`diff -rq` ile 0 fark doğrula), JS sözdizimini `node --check` ile ve ayar testlerini `node --test tools/settings.test.js tools/settings-tam.test.js` ile denetle.
- Yalnızca doküman değişen commit'lere mutlaka `[skip ci]` ekle.
- Sürüm numarasını elle dosyalara yazma (`./release.sh` kullan) ve yalnızca kullanıcı açıkça "yayınla" dediğinde yayınla.
- Değişmez ürün kurallarını koru: "ezan" adlı ses / Diyanet-TRT kaydı / sentetik ezan ekleme, reklam ve açık tema ekleme, Android 16 Canlı Güncelleme önerme, WebView dosya erişimini kapalı tut.
