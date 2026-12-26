const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const ANDROID_APP = path.join(ROOT, 'android', 'app');

test('web yazı tipi paketinde Amiri dosyası bulunmaz', () => {
  const fonts = fs.readdirSync(path.join(ROOT, 'www', 'assets', 'fonts'));
  assert.deepEqual(fonts.filter(file => /^Amiri.*\.woff2$/i.test(file)), []);
});

test('MainActivity hata ayıklama günlüğü yazmaz', () => {
  const activity = fs.readFileSync(path.join(ANDROID_APP, 'src/main/java/com/tamvakti/app/MainActivity.kt'), 'utf8');
  assert.doesNotMatch(activity, /\bLog\s*\.\s*d\s*\(/);
});

test('release derlemesinde R8 ve kaynak küçültme açık, Material bağımlılığı kaldırılmış', () => {
  const gradle = fs.readFileSync(path.join(ANDROID_APP, 'build.gradle.kts'), 'utf8');
  const release = gradle.match(/\bbuildTypes\s*\{\s*release\s*\{([\s\S]*?)\}/);
  assert.ok(release, 'release yapılandırması eksik');
  assert.match(release[1], /^\s*isMinifyEnabled\s*=\s*true\s*$/m);
  assert.match(release[1], /^\s*isShrinkResources\s*=\s*true\s*$/m);
  assert.match(release[1], /\bproguardFiles\(\s*getDefaultProguardFile\("[^"]+"\),\s*"proguard-rules\.pro"\s*\)/);
  assert.doesNotMatch(gradle, /com\.google\.android\.material:material/);
});

test('R8, WebView köprüsünü ve dinamik bildirim tonu kaynaklarını korur', () => {
  const proguard = fs.readFileSync(path.join(ANDROID_APP, 'proguard-rules.pro'), 'utf8');
  assert.match(proguard, /^\s*-keepattributes\s+RuntimeVisibleAnnotations\s*$/m);
  assert.match(proguard, /-keep\s+class\s+com\.tamvakti\.app\.MainActivity\$WebAppInterface\s*\{\s*@android\.webkit\.JavascriptInterface\s+<methods>;\s*\}/);

  const keep = fs.readFileSync(path.join(ANDROID_APP, 'src/main/res/raw/keep.xml'), 'utf8');
  assert.match(keep, /xmlns:tools="http:\/\/schemas\.android\.com\/tools"/);
  assert.match(keep, /tools:keep="@raw\/tone_\*"/);
});

// Paket A ve B birleştirildiğinde davranış ve arayüz denetimlerini etkinleştir.
test.todo('evaluateScheduleHealth sağlıklı durumda null, ufuk 3 gün veya altındaysa ve izinler kapalıysa öncelikli durumu döndürür');
test.todo('toggleTomorrowPeek altı yarın vaktini gösterir, geri tuşu bugüne döner ve alarm planı korunur');
test.todo('retrySensor sensör dinleyicisini yeniden başlatır ve Kıble Saati hatırlatmasını korur');
test.todo('imsakiye hatasında Tekrar dene, konum araması boşken Aramayı temizle aksiyonları çalışır');
test.todo('arayüzdeki emojiler ve animasyon süreleri Paket B tasarım kurallarını karşılar');
