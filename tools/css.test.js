// Önceden derlenmiş www/css/tailwind.css ve merkezi tasarım token katmanı denetimi.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const OUTPUT = path.join(ROOT, 'www', 'css', 'tailwind.css');
const STYLE_CSS = path.join(ROOT, 'www', 'css', 'style.css');
const INDEX_HTML = path.join(ROOT, 'www', 'index.html');
const APP_JS = path.join(ROOT, 'www', 'js', 'app.js');
const COMPASS_JS = path.join(ROOT, 'www', 'js', 'compass.js');
const DESIGN_DOC = path.join(ROOT, 'docs', 'DESIGN.md');
const CLI = require.resolve('tailwindcss/lib/cli.js', { paths: [__dirname] });

test('www/css/tailwind.css güncel (npm --prefix tools run css)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tamvakti-css-'));
  const tmp = path.join(dir, 'tailwind.css');
  try {
    execFileSync(process.execPath, [
      CLI,
      '-c', path.join(__dirname, 'tailwind.config.js'),
      '-i', path.join(__dirname, 'tailwind.input.css'),
      '-o', tmp,
    ], { cwd: __dirname, stdio: 'pipe' });
    const built = fs.readFileSync(tmp, 'utf8');
    const committed = fs.readFileSync(OUTPUT, 'utf8');
    assert.equal(committed, built, 'www/css/tailwind.css bayat: npm --prefix tools run css');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CSS kaynaklarında Amiri ve eski indigo renkleri bulunmaz', () => {
  // Üretilmiş CSS, paketler birleştirildikten sonra yenilenir.
  for (const file of ['www/css/fonts.css', 'www/css/style.css', 'tools/tailwind.input.css', 'tools/tailwind.config.js']) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.doesNotMatch(source, /\bAmiri\b/i, `${file}: Amiri tanımı bulunmamalı`);
    assert.doesNotMatch(source, /#(?:818cf8|4f46e5)(?![\da-f])/i, `${file}: eski indigo rengi bulunmamalı`);
  }
});

test('tasarım tokenları: :root zorunlu tokenları tanımlı, style.css dışında sabit hex ve html.dark yok', () => {
  const css = fs.readFileSync(STYLE_CSS, 'utf8');
  const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
  assert.ok(rootMatch, 'style.css içinde :root bloğu bulunamadı');
  const rootBody = rootMatch[1];

  const requiredTokens = [
    // Yüzeyler
    '--bg-base', '--bg-base-rgb', '--bg-deep', '--bg-deep-rgb',
    '--bg-surface', '--bg-surface-rgb', '--bg-surface-elevated',
    '--bg-surface-bar', '--bg-surface-toast', '--bg-overlay',
    // Kenarlık & odak
    '--border-subtle', '--border-card', '--border-accent', '--focus-ring',
    // Metinler
    '--text-strong', '--text-primary', '--text-secondary', '--text-muted', '--text-inverse',
    // Vurgu & anlamsal
    '--accent', '--accent-rgb', '--accent-strong', '--accent-soft', '--accent-glow',
    '--success', '--warning', '--danger',
    // Switch (PR #15 uyumu)
    '--switch-track-off', '--switch-track-on', '--switch-thumb',
    // Boşluk & yarıçap
    '--space-1', '--space-2', '--space-4', '--touch-min', '--thumb-min', '--font-scale',
    '--thumb-nav-bg', '--thumb-nav-border', '--thumb-nav-active-bg', '--thumb-nav-active-border',
    '--radius-sm', '--radius-md', '--radius-lg', '--radius-panel', '--radius-full',
    // Geriye dönük takma adlar
    '--bg-sage', '--text-dark',
  ];
  for (const token of requiredTokens) {
    assert.match(
      rootBody,
      new RegExp(`${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`),
      `:root içinde zorunlu token eksik: ${token}`
    );
  }

  // AMOLED saf siyah tema bloğu zorunlu tokenları tanımlı, açık tema yok
  const amoledMatch = css.match(/:root\[data-theme="amoled"\]\s*\{([\s\S]*?)\}/);
  assert.ok(amoledMatch, 'style.css içinde :root[data-theme="amoled"] bloğu bulunamadı');
  const amoledBody = amoledMatch[1];
  for (const token of ['--bg-base', '--bg-deep', '--bg-canvas', '--bg-radial']) {
    assert.match(amoledBody, new RegExp(`${token}\\s*:\\s*#000000\\b`), `AMOLED ${token} #000000 olmalı`);
  }
  for (const token of ['--bg-surface', '--bg-surface-elevated', '--text-primary', '--text-muted', '--switch-track-off', '--thumb-nav-bg']) {
    assert.match(amoledBody, new RegExp(`${token}\\s*:`), `AMOLED bloğunda ${token} eksik`);
  }

  // :root ve :root[data-theme="amoled"] blokları + yorumlar çıkarıldığında style.css'te sabit hex kalmamalı
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const outsideRoot = withoutComments
    .replace(/:root\s*\{[\s\S]*?\}/, '')
    .replace(/:root\[data-theme="amoled"\]\s*\{[\s\S]*?\}/, '');
  const strayHex = outsideRoot.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(strayHex, [], `style.css (:root / AMOLED dışı) sabit hex içeriyor: ${strayHex.join(', ')}`);

  assert.doesNotMatch(withoutComments, /\bhtml\.dark\b/, 'style.css içinde tekrarlı html.dark kuralı olmamalı');
  assert.doesNotMatch(withoutComments, /data-theme\s*=\s*["']light["']/i, 'açık tema kuralı eklenmemeli');
});

test('tasarım tokenları: HTML/JS içinde rastgele Tailwind hex sınıfı yok ve docs/DESIGN.md mevcut', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  const appJs = fs.readFileSync(APP_JS, 'utf8');
  const compassJs = fs.readFileSync(COMPASS_JS, 'utf8');

  const arbitraryHexRe = /\b(?:[a-z0-9-]+:)*(?:bg|text|border|from|to|via|ring|shadow)-\[[^\]]*#[0-9a-fA-F]{3,8}[^\]]*\]/g;
  assert.deepEqual(html.match(arbitraryHexRe) || [], [], 'www/index.html içinde sabit hex Tailwind sınıfı kalmamalı');
  const htmlWithoutSvg = html.replace(/<svg\b[\s\S]*?<\/svg>/g, '');
  assert.deepEqual(htmlWithoutSvg.match(/#[0-9a-fA-F]{3,8}\b/g) || [], [], 'www/index.html (<svg> dışı) sabit hex içermemeli');
  assert.deepEqual(appJs.match(arbitraryHexRe) || [], [], 'www/js/app.js içinde sabit hex Tailwind sınıfı kalmamalı');
  assert.deepEqual(compassJs.match(/#[0-9a-fA-F]{3,8}\b/g) || [], [], 'www/js/compass.js içinde sabit hex kalmamalı');

  assert.ok(fs.existsSync(DESIGN_DOC), 'docs/DESIGN.md dosyası eksik');
  const doc = fs.readFileSync(DESIGN_DOC, 'utf8');
  assert.match(doc, /Arctic koyu tema/i);
  assert.match(doc, /--bg-base/);
  assert.match(doc, /--text-muted/);
  assert.match(doc, /Bilinçli İstisnalar/i);
});

// npm test dosyaları tek tek listeler. Paket C denetimlerini var olan test komutuna bağla.
require('./upgrade-v2.test.js');
