# Tam Vakti — Tasarım Sistemi ve Token Rehberi

Tam Vakti arayüzü yalnızca koyu temalarla çalışır: **Arctic koyu tema** (varsayılan, lacivert ve camgöbeği) ve **AMOLED saf siyah** (`#000000` zemin); açık tema yoktur. Bu belge, web arayüzündeki (`www/`) renk, kenarlık, metin, yazı boyutu ölçeği, hareket azaltma, tek elle başparmak çubuğu ve köşe yarıçapı token'larının tek başvuru kaynağıdır.

## 1. Koyu Tema ve Erişilebilirlik İlkeleri

- **Yalnızca koyu temalar:** `color-scheme: dark` ve `<html class="dark">` sabit olarak kullanılır; açık tema desteği veya `html.dark` tekrarı eklenmez. Yalnız iki geçerli tema vardır: `data-theme="arctic"` (varsayılan) ve `data-theme="amoled"`.
- **Kontrast (WCAG AA):** Tüm metin/arka plan eşleşmelerinde (hem Arctic hem AMOLED temasında) en az **4.5:1** kontrast korunur (`--text-muted` Arctic'te `#94a3b8` ~7.9:1, AMOLED'de `#a1b0c4` `#000000` üzerinde ~9.8:1 ve `#0a0b0e` üzerinde ~9.5:1). Düşük kontrastlı `text-slate-500` / `text-slate-600` sınıfları kullanılmaz.
- **Okunabilir yazı boyutu ve ölçekleme:** Taban en küçük yazı boyutu **11px**'tir (`text-[11px]`). Ayarlar › Görünüm bölümünde 4 ölçek (`--font-scale` / `data-font-scale`) sunulur: `small` (`0.9` — Küçük), `normal` (`1` — Normal, varsayılan), `large` (`1.1` — Büyük) ve `xlarge` (`1.2` — Çok Büyük).
- **Dokunma alanı ve tek elle kullanım:** Etkileşimli her düğme en az **44×44px** (`--touch-min`), alttaki tek elle başparmak gezinme çubuğundaki 3 ana hedef (**Vakitler / Mod geçişi**, **Kıble**, **İmsakiye**) ise en az **48px** (`--thumb-min`) yüksekliğindedir.
- **Hareket ve odak erişilebilirliği:** Klavye odağı yalnızca `:focus-visible` ile `--focus-ring` üzerinden gösterilir. `reducedMotion` (`tamvakti_reduced_motion`, varsayılan `false`) ayarı açıksa **veya** sistemde `prefers-reduced-motion: reduce` etkinse (`data-reduced-motion="true"`), tüm CSS animasyon/geçişleri en aza indirilir, JS yumuşak kaydırma/silinme efektleri kapatılır ve `compass.js` pusula rAF yumuşatması düşük gecikmeli doğrudan açı güncellemesine geçer.
- **Sade dil ve içerik:** Uygulama yalnızca namaz vakitleri, kıble ve imsakiye sunar; reklam ve gereksiz süsleme eklenmez.
- **Font sınırı:** En fazla 2 font ailesi kullanılır: **Plus Jakarta Sans** (arayüz) ve **JetBrains Mono** (sayısal değerler). Ek font ailesi yüklenmez; hiyerarşi ağırlık ve boyutla kurulur.
- **Sade yüzey kuralı:** Sürekli görünen kartlar `bg-surface-card` / `bg-surface-elevated` ton farkı ve 1px kenarlıkla ayrılır; `backdrop-blur`, glow `drop-shadow` ve ağır gölgeler kullanılmaz. Birincil butonlar düz `bg-accent-strong` (`active:bg-accent-pressed`), gradyan kullanılmaz.

## 2. Merkezi Tasarım Token Tablosu

Tüm CSS değişkenleri [`www/css/style.css`](../www/css/style.css) dosyasındaki `:root` bloğunda tanımlıdır; Tailwind yardımcı sınıfları [`tools/tailwind.config.js`](../tools/tailwind.config.js) üzerinden bu RGB değişkenlerine bağlıdır.

### Arka Planlar ve Yüzeyler

| Token | Değer | Tailwind Sınıfı | Kullanım Yeri |
|---|---|---|---|
| `--bg-base` / `--bg-base-rgb` | `#090e1a` / `9 14 26` | `bg-surface` | Ana uygulama zemini, ayarlar/konum tam ekran modalları |
| `--bg-deep` / `--bg-deep-rgb` | `#060a14` / `6 10 20` | `bg-surface-deep` | Aylık imsakiye zemini, konum alt bilgi çubuğu |
| `--bg-canvas` / `--bg-canvas-rgb` | `#050e15` / `5 14 21` | `bg-surface-canvas` | Sayfa gövdesi (`body`) taban rengi |
| `--bg-radial` | `#060a12` | `.arctic-radial-glow` | Ana kapsayıcı radyal parıltı zemini |
| `--bg-surface` / `--bg-surface-rgb` | `#0d1527` / `13 21 39` | `bg-surface-card` | Ayarlar kartları, konum satırları, modal/alt sayfa panelleri, güncelleme kutuları |
| `--bg-surface-elevated` / `-rgb` | `#111e38` / `17 30 56` | `bg-surface-elevated` | İmsakiye tablo başlığı (`thead`), yükseltilmiş yüzey |
| `--bg-surface-bar` | `rgba(9, 14, 26, 0.95)` | `bg-surface/95` | Ayarlar ve konum üst yapışkan çubukları |
| `--bg-surface-bar-deep` | `rgba(6, 10, 20, 0.95)` | `bg-surface-deep/95` | İmsakiye üst yapışkan çubuğu |
| `--bg-surface-input` | `#0e1317` | `#citySearchInput` | Şehir/ilçe arama giriş kutusu |
| `--bg-surface-control` | `#1e293b` | — | Kıble kalibrasyon çubukları ve ilerleme izi |
| `--bg-surface-action` | `#12304a` | `#gpsLocateBtn` | Konum ekranı GPS eylem yüzeyi |
| `--bg-surface-toast` / `-rgb` | `#0c2340` / `12 35 64` | `bg-surface-toast/95` | Alt toast bildirimi ve GPS konum kartı |
| `--bg-surface-mihrab` | `rgba(12, 21, 29, 0.78)` | `.mihrab-frame` | Kıble paneli / mihrap çerçevesi |
| `--bg-surface-row-alt` | `rgba(15, 23, 42, 0.55)` | — | İmsakiye çift satır zemini |
| `--bg-surface-bubble` | `rgba(9, 14, 26, 0.7)` | `.bubble-target` | Kıble su terazisi hedef halkası |
| `--bg-overlay` | `rgba(0, 0, 0, 0.75)` | `.modal-overlay` | Modal arka plan perdesi |
| `--bg-onboarding-start` / `-end` | `#081016` → `#0f1c26` | `#onboardingModal` | Kurulum sihirbazı arka plan gradyanı |

### Çizgiler, Kenarlıklar ve Odak

| Token | Değer | Kullanım Yeri |
|---|---|---|
| `--border-subtle` | `rgba(56, 189, 248, 0.08)` | İmsakiye tablo satır çizgileri |
| `--border-card` | `rgba(56, 189, 248, 0.2)` | Kartlar, üst çubuklar, arama kutusu, güncelleme kartları |
| `--border-mihrab` | `rgba(113, 166, 210, 0.22)` | Mihrap / kıble paneli dış çerçevesi |
| `--border-accent-soft` | `rgba(56, 189, 248, 0.25)` | Kıble yönlendirme rozeti kenarlığı |
| `--border-accent` | `rgba(56, 189, 248, 0.35)` | Aktif vurgu, bilgi toast'ı, izin verildi rozeti |
| `--border-accent-dashed` | `rgba(56, 189, 248, 0.4)` | Su terazisi kesikli hedef çemberi |
| `--border-muted` | `#475569` | Pasif güneş yayı noktası, ince pusula kadran çizgileri |
| `--focus-ring` | `#38bdf8` | `:focus-visible`, switch odağı, güneş yayı odak halkası |

### Metin Hiyerarşisi

| Token | Değer | Kullanım Yeri |
|---|---|---|
| `--text-strong` | `#ffffff` | Ana geri sayım, bugünkü imsakiye satırı, switch düğmesi |
| `--text-primary` | `#f1f5f9` | Birincil başlıklar ve gövde metinleri (`--text-dark` takma adı korunur) |
| `--text-heading` | `#f1f7fc` | Ana ekran üst Miladi tarih başlığı |
| `--text-secondary` | `#e2e8f0` | İmsakiye tablo değerleri, değişiklik listesi |
| `--text-body` | `#d2dde6` | Temel sayfa gövde metni |
| `--text-soft` | `#cbd5e1` | Nötr toast rozeti ve yardımcı metin |
| `--text-muted` | `#94a3b8` | İkincil açıklamalar, Hicri tarih, bekleyen izin rozeti, pusula ana çizgileri |
| `--text-inverse` | `#030a16` | Bugün rozeti gibi camgöbeği vurgu üzeri koyu metin |
| `--text-inverse-accent` | `#04121f` | Hizalı kıble yönlendirme rozeti koyu metni |

### Vurgu, Anlamsal Renkler ve Bileşen Token'ları

| Token | Değer | Tailwind Sınıfı | Kullanım Yeri |
|---|---|---|---|
| `--accent` / `--accent-rgb` | `#38bdf8` / `56 189 248` | `bg-accent` / `primary` | Ana camgöbeği vurgu, aktif vakit, kalibrasyon/hizalama, güncelleme noktası |
| `--accent-strong` / `-rgb` | `#0ea5e9` / `14 165 233` | `bg-accent-strong` | Düz birincil düğme, aktif switch, hizalı kıble rozeti |
| `--accent-pressed` / `-rgb` | `#0284c7` / `2 132 199` | `active:bg-accent-pressed` | Birincil düğme basılı durumu, bugün rozeti |
| `--accent-soft` | `#7dd3fc` | — | Geri sayım saniyesi, bilgi toast'ı, aktif güneş yayı etiketi, izin tamam rozeti |
| `--accent-pale` | `#bae6fd` | — | Kıble yönlendirme rozeti (dönüş) metni |
| `--accent-bright` | `#e0f2fe` | — | Güneş yayı aktif vakit saati |
| `--accent-tint` / `-soft` | `rgba(56, 189, 248, 0.15)` / `0.1` | — | Yumuşak vurgu zeminleri |
| `--accent-glow` / `-strong` | `rgba(56, 189, 248, 0.45)` / `0.7` | — | Aktif vakit nefes parıltısı ve güncelleme noktası gölgesi |
| `--success` / `-bg` / `-border` | `#6ee7b7` / `rgba(52,211,153,0.15)` / `0.35` | — | Başarılı işlem toast rozeti |
| `--warning` / `-soft` / `-bg` / `-bg-subtle` / `-border` | `#fb923c` / `#fdba74` / `rgba(251,146,60,0.12)` / `0.07` / `0.35` | — | Kerahat, düşük sensör doğruluğu, eğim uyarısı, Cuma imsakiye satırı, geçmiş güneş yayı noktası |
| `--amber-text` / `-bg` / `-bg-soft` / `-border` | `#fcd34d` / `rgba(251,191,36,0.15)` / `rgba(245,158,11,0.12)` / `0.35` | — | Uyarı toast'ı, eksik/reddedilen izin rozetleri |
| `--danger` / `-soft` / `-bg` / `-border` | `#f43f5e` / `#fda4af` / `rgba(244,63,94,0.14)` / `0.35` | — | Pusula Kuzey işareti, hata/sıfırlama vurgusu |
| `--switch-track-off` / `-on` / `-thumb` | `#252f38` / `var(--accent-strong)` / `var(--text-strong)` | `.arctic-switch` | Ayarlar, detay ve sihirbaz anahtar bileşeni |

### Boşluk ve Köşe Yarıçapı Ölçeği

| Token | Değer | Karşılığı / Kullanım |
|---|---|---|
| `--space-1` .. `--space-6` | `0.25rem` (`4px`) .. `1.5rem` (`24px`) | Temel iç/dış boşluk ölçeği (`4, 8, 12, 16, 20, 24px`) |
| `--touch-min` | `44px` | Minimum dokunma alanı (`.touch-target`, `.onboarding-dot`) |
| `--thumb-min` | `48px` | Tek elle alt gezinme çubuğu düğme yüksekliği (`.thumb-nav-btn`) |
| `--font-scale` | `0.9` / `1` / `1.1` / `1.2` | Yazı boyutu ölçeği (`small` / `normal` / `large` / `xlarge`) |
| `--radius-xs` | `2px` | Kalibrasyon doğruluk çubukları |
| `--radius-sm` | `0.75rem` (`12px`) | Küçük düğme ve rozet kutuları (`rounded-xl`) |
| `--radius-md` | `1rem` (`16px`) | Kartlar, ayar satırları, toast ve konum öğeleri (`rounded-2xl`) |
| `--radius-lg` | `1.5rem` (`24px`) | Modallar, alt sayfalar, imsakiye kartları (`rounded-3xl`) |
| `--radius-panel` | `2rem` (`32px`) | Kıble ve mihrap panelleri |
| `--radius-arch` | `120px` | Mihrap üst kemer yarıçapı |
| `--radius-full` | `9999px` | Hap rozetler, switch, yuvarlak simge düğmeleri |

### AMOLED Saf Siyah Tema Override'ları (`:root[data-theme="amoled"]`)

Tüm AMOLED renk override'ları `www/css/style.css` içindeki tek `:root[data-theme="amoled"]` bloğunda tutulur; bileşen kuralları aynı CSS değişkenlerini tüketir:

| Token | AMOLED Değeri | Amaç |
|---|---|---|
| `--bg-base` / `--bg-deep` / `--bg-canvas` / `--bg-radial` | `#000000` (`0 0 0`) | Saf siyah OLED zemin; arka plan gradyanları (`--bg-radial-glow`, `--bg-body-pattern`) `none` yapılır |
| `--bg-surface` / `--bg-surface-elevated` | `#0a0b0e` / `#12141a` | Saf siyah üzerinde ayırt edilebilen kart, modal ve imsakiye başlık yüzeyleri |
| `--bg-surface-mihrab` / `--bg-surface-input` | `#08090c` / `#0a0b0e` | Kıble paneli ve arama giriş alanı |
| `--text-primary` / `--text-muted` | `#f8fafc` / `#a1b0c4` | Yüksek kontrastlı metin hiyerarşisi (WCAG AA ≥ 4.5:1) |
| `--switch-track-off` | `#272b35` | Saf siyah yüzeyde kapalı switch izinin görünürlüğü |
| `--thumb-nav-bg` / `--thumb-nav-active-bg` | `rgba(10,11,14,0.96)` / `rgba(56,189,248,0.18)` | Tek elle alt çubuk yüzeyi ve aktif hedef vurgusu |

## 3. Yüzey, Metin ve Durum Eşleşme Rehberi

- **Ana Ekran:** Zemin `.arctic-radial-glow` (`--bg-radial`) üzerinde `bg-surface-card` yüzeyler + 1px kenarlık (`--border-card`); `backdrop-blur` ve glow gölgeleri yoktur. Aktif vakit `.vakit-nefes` (statik 1px camgöbeği çerçeve + hafif opacity nefesi), geri sayım `--text-strong` + saniye `--accent-soft`, kerahat `.kerahat-stripes` + amber/turuncu uyarı tonları. İlerleme çubukları `origin-left` + `scaleX` (`transition-transform`) ile yalnızca transform animasyonu yapar.
- **Kıble:** Panel `.mihrab-frame.qibla-panel` (`--bg-surface`, 1px `--border-mihrab`, `--radius-panel`); kalibrasyon çubukları `--bg-surface-control` → `--accent` / `--warning`; hizalanınca `.guide-aligned` (`--accent-strong` + `--text-inverse-accent`); eğim uyarısı `.qibla-warn`.
- **İmsakiye:** Tam ekran `--bg-deep`, yapışkan üst bar `--bg-surface-bar-deep`, tablo başlığı `--bg-surface-elevated` + `--accent`, normal satırlar `--text-secondary` (çift satır `--bg-surface-row-alt`), Cuma satırı `--warning-bg-subtle` + `--warning-soft`, bugünkü satır `--accent` çerçeve + `--text-strong` + `.monthly-today-badge` (`--text-inverse`).
- **Ayarlar & Modallar / Alt Sayfalar:** Tam ekran modallar `bg-surface` (`--bg-base`), kartlar ve alt sayfalar `bg-surface-card` (`--bg-surface`), modal perdesi `--bg-overlay` (bulanıklık yok, 200 ms opacity + panel senkron girişi), alt toast / GPS kartı `bg-surface-toast/95`.
- **Onboarding:** Birincil butonlar düz `bg-accent-strong` / `active:bg-accent-pressed`; gradyan, glow ve `animate-pulse` süs objeleri yoktur.
- **Anahtarlar (Switch):** Tüm 17 anahtar ortak `.arctic-switch` sınıfını ve `--switch-*` token'larını kullanır; ayrı ayrı renk sınıfı yazılmaz.
- **Tek Elle Alt Gezinme Çubuğu (`#bottomThumbNav`):** Alt başparmak alanında 3 hedef (**Vakitler / Mod geçişi**, **Kıble**, **İmsakiye**) sunar; her biri `min-height: var(--thumb-min)` (≥ 48px), net Türkçe etiketli ve dinamik `aria-current` / `aria-pressed` durumludur. Aktif sekme göstergesi 180 ms `transform` + `opacity` geçişiyle çalışır.

### Mikro-Animasyon Bütçesi (100–300 ms)

Tüm geçişler yalnızca `transform` ve `opacity` kullanır; süre 300 ms'i geçmez, `width`/`height`/`box-shadow`/`filter` animasyonu yoktur. `prefers-reduced-motion: reduce` veya `data-reduced-motion="true"` altında hareket ve ölçek kapanır, gerekirse çok hafif opacity geçişi kalır.

| Etkileşim | Süre | Easing | Özellik |
|---|---|---|---|
| Buton / kart basma tepkisi (`scale(0.97)`) | 120 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform` |
| Anahtar / switch thumb + iz rengi | 150 ms | `ease` / `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform`, `background-color` |
| Alt çubuk aktif sekme göstergesi | 180 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform`, `opacity` |
| Toast / GPS kartı girişi | 220 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform`, `opacity` |
| Toast / GPS kartı çıkışı | 180 ms | `cubic-bezier(0.4, 0, 1, 1)` | `transform`, `opacity` |
| Modal / alt sayfa scrim + panel | 200 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform`, `opacity` |
| İlerleme çubukları (`scaleX`) | 200 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform` |
| Sayfa / adım geçişi | 280 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform`, `opacity` |
| Onboarding nokta göstergesi | 200 ms | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `transform` |

## 4. Katkı Kuralları

1. **Sabit hex yazma:** `www/css/style.css` kurallarında (`:root` ve `:root[data-theme="amoled"]` token blokları dışı), `www/index.html` ve `www/js/*.js` arayüz sınıflarında dağınık `#...` veya `bg-[#...]` / `from-[#...]` kullanma; `:root` token'larını (`var(--...)`) veya `tailwind.config.js` üzerindeki karşılıklarını (`bg-surface`, `bg-surface-card`, `bg-surface-deep`, `bg-surface-elevated`, `bg-surface-toast`, `bg-accent-strong`, `active:bg-accent-pressed`) kullan.
2. **Tailwind çıktısını elle düzenleme:** `www/css/tailwind.css` otomatik üretilir. Sınıf veya `tools/tailwind.config.js` değişince `npm --prefix tools run css` çalıştır (`tools/css.test.js` bunu doğrular).
3. **Web kopyasını eşitle:** `www/` altındaki her değişiklikten sonra `cp -r www/. android/app/src/main/assets/www/` çalıştır ve `diff -rq www android/app/src/main/assets/www` ile 0 fark doğrula.

## 5. Bilinçli İstisnalar

Aşağıdaki görsel öğeler UI bileşeni değil sabit SVG/grafik çizimi olduğu için kendi sabit renk değerlerini korur:

- **Güneş yolu SVG gradyanları ve gök cisimleri** (`www/index.html` `#solarArc <defs>` ve `www/js/app.js` güneş/hilal çekirdek çizimleri: `#fffbeb`, `#fde047`, `#e0f2fe` vb.): Gündüz/gece atmosferik parlaklık geçişi için çok duraklı SVG gradyanlarıdır. (Vakit noktaları ve etiketleri ise `:root` token'larını kullanır.)
- **Pusula kadranı ve Kâbe SVG illüstrasyonu** (`www/index.html` `#qiblaCalib`, `#qiblaOuterRing`, `#qiblaKaaba`): Kâbe'nin siyah-altın kisve çizimi ve sabit kadran gölgeleri illüstrasyona özgüdür. (JS ile çizilen kadran çizgileri ise `var(--border-muted)`, `var(--text-muted)` ve `var(--danger)` token'larını kullanır.)
- **Uygulama logosu** (`www/assets/icons/logo.svg`): Bağımsız marka varlığıdır.
