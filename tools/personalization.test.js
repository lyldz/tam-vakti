// 6b. Madde: Kişiselleştirme (yazı boyutu, hareket azaltma, AMOLED tema) ve tek elle alt çubuk testleri.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { createDefaults, sanitizeSettings, exportBackupJson, parseBackupJson } = require('../www/js/settings-store.js');

function makeEl(id = '') {
  const classes = new Set();
  const attrs = {};
  return {
    id,
    style: { setProperty() {} },
    dataset: {},
    textContent: '',
    innerHTML: '',
    checked: false,
    offsetWidth: 0,
    isConnected: true,
    setAttribute(k, v) { attrs[k] = String(v); this[k] = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; delete this[k]; },
    hasAttribute(k) { return k in attrs; },
    querySelector: () => null,
    scrollIntoView(opts) { this._lastScroll = opts; },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      contains: c => classes.has(c),
      toggle: (c, on) => {
        if (on === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (on) classes.add(c); else classes.delete(c);
        return !!on;
      },
    },
  };
}

function createAppHarness({ store = {}, systemReducedMotion = false, bridge = null } = {}) {
  const els = {};
  const getEl = id => (els[id] ||= makeEl(id));
  const rootEl = makeEl('html');
  const bodyEl = makeEl('body');
  let mqListener = null;
  let mqMatches = systemReducedMotion;
  const timers = [];

  const ctx = {
    console, Intl, Math, JSON, Promise, Date,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    document: {
      documentElement: rootEl,
      body: bodyEl,
      hidden: false,
      addEventListener() {},
      getElementById: getEl,
      querySelector: () => null,
      createElement: makeEl,
    },
    matchMedia: q => {
      if (q === '(prefers-reduced-motion: reduce)') {
        return {
          get matches() { return mqMatches; },
          addEventListener(_ev, fn) { mqListener = fn; },
        };
      }
      return { matches: false, addEventListener() {} };
    },
    performance: { now: () => 1000 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    addEventListener() {},
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    navigator: {},
  };
  if (bridge) ctx.AndroidBridge = bridge;
  ctx.window = ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ['cities.js', 'location-fix.js', 'settings-store.js', 'prayer-engine.js', 'alarm-plan.js', 'compass.js', 'app.js']) {
    vm.runInContext(read(`www/js/${f}`), ctx);
  }
  const App = vm.runInContext('TamVaktiApp', ctx);
  const QiblaCompass = vm.runInContext('QiblaCompass', ctx);
  const origInit = App.prototype.init;
  App.prototype.init = function () {
    this.applyAppearanceSettings(false);
    this.bindReducedMotionListener();
    this.applyHomeMode(false);
    this.updateThumbNavState();
  };
  // Başlangıçta modallar ve kıble gizli
  getEl('viewQibla').classList.add('hidden');
  getEl('monthlyModal').classList.add('hidden');
  getEl('settingsModal').classList.add('hidden');
  getEl('onboardingModal').classList.add('hidden');

  const app = new App();
  App.prototype.init = origInit;
  return {
    app, ctx, els, rootEl, store, timers, QiblaCompass,
    setSystemReducedMotion(v) { mqMatches = !!v; if (mqListener) mqListener(); },
  };
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test('yazı boyutu: 4 ölçek doğrulanır, kalıcı saklanır, DOM dataset uygulanır ve yedek/sıfırlamadan geçer', () => {
  const def = createDefaults();
  assert.equal(def.fontScale, 'normal');
  for (const s of ['small', 'normal', 'large', 'xlarge']) {
    assert.equal(sanitizeSettings({ fontScale: s }).fontScale, s);
  }
  for (const bad of ['tiny', 'huge', '2.0', '', null, 1.2, true]) {
    assert.equal(sanitizeSettings({ fontScale: bad }).fontScale, 'normal');
  }

  const store = {};
  const { app, rootEl, els } = createAppHarness({ store });
  assert.equal(rootEl.dataset.fontScale, 'normal');

  app.openFontScaleModal();
  app._choiceOnPick('xlarge');
  assert.equal(app.fontScale, 'xlarge');
  assert.equal(store.tamvakti_font_scale, 'xlarge');
  assert.equal(rootEl.dataset.fontScale, 'xlarge');
  assert.equal(els.settingsFontScaleValue.textContent, 'Çok Büyük');

  // Yedek gidiş-dönüş
  const parsed = parseBackupJson(exportBackupJson(app.getAllSettingsSnapshot(), null, 'v2.16.0'));
  assert.equal(parsed.settings.fontScale, 'xlarge');

  // Yeniden açılışta korunur
  const reopened = createAppHarness({ store });
  assert.equal(reopened.app.fontScale, 'xlarge');
  assert.equal(reopened.rootEl.dataset.fontScale, 'xlarge');

  // CSS ölçek token'ları tanımlı
  const css = read('www/css/style.css');
  assert.match(css, /:root\[data-font-scale="small"\]\s*\{\s*--font-scale:\s*0\.9;/);
  assert.match(css, /:root\[data-font-scale="normal"\]\s*\{\s*--font-scale:\s*1;/);
  assert.match(css, /:root\[data-font-scale="large"\]\s*\{\s*--font-scale:\s*1\.1;/);
  assert.match(css, /:root\[data-font-scale="xlarge"\]\s*\{\s*--font-scale:\s*1\.2;/);
});

test('hareket azaltma: ayar + sistem prefers-reduced-motion uyumu, CSS kuralları ve toast/scroll davranışı', () => {
  const store = {};
  const h = createAppHarness({ store, systemReducedMotion: false });
  assert.equal(h.app.reducedMotion, false);
  assert.equal(h.app.isReducedMotionActive(), false);
  assert.equal(h.rootEl.dataset.reducedMotion, 'false');

  // Kullanıcı açtığında
  h.app.toggleReducedMotion(true);
  assert.equal(h.app.reducedMotion, true);
  assert.equal(store.tamvakti_reduced_motion, 'true');
  assert.equal(h.rootEl.dataset.reducedMotion, 'true');
  assert.equal(h.els.reducedMotionToggle.checked, true);

  // Toast kapatmada dissolve animasyon gecikmesi atlanır
  h.els.appToast.classList.add('toast-visible');
  h.app.hideToast();
  assert.equal(h.els.appToast.classList.contains('toast-dissolve'), false);

  // Kullanıcı kapatsa bile sistem prefers-reduced-motion: reduce etkinse aktif kalır
  h.app.toggleReducedMotion(false);
  assert.equal(h.rootEl.dataset.reducedMotion, 'false');
  h.setSystemReducedMotion(true);
  assert.equal(h.app.isReducedMotionActive(), true);
  assert.equal(h.rootEl.dataset.reducedMotion, 'true');

  // CSS kuralları hem @media hem data-reduced-motion="true" için mevcut
  const css = read('www/css/style.css');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /:root\[data-reduced-motion="true"\]\s*\*/);
});

test('hareket azaltma: compass.js rAF yumuşatması açıkken anında düşük gecikmeli güncellenir', () => {
  const h = createAppHarness({ systemReducedMotion: false });
  const c = new h.QiblaCompass(null);
  c.isListening = true;
  c.phase = 'compass';
  c._hasData = true;
  c._accuracy = 3;
  c._dialRot = 0;
  c._heading = 90;

  // Normal modda tek 16ms karede düşük geçiren filtre kısmen yaklaşır (~20°), 90°'ye atlamaz
  c.setReducedMotion(false);
  c._tickCompass(1016, 16);
  const normalStep = Math.abs(c._dialRot);
  assert.ok(normalStep > 10 && normalStep < 35, `normal rAF yumuşatması bekleniyordu, gelen: ${normalStep}`);

  // Hareket azaltma açıkken tek karede doğrudan hedef açıya (-90°) oturur
  c._dialRot = 0;
  c._dialRotApplied = null;
  c.setReducedMotion(true);
  c._tickCompass(1032, 16);
  assert.equal(c._dialRot, -90);
  assert.equal(h.els.compassDial.style.transform, 'rotate(-90deg)');

  // 1° altı küçük sensör gürültüsünde gereksiz titreme yapmaz
  c._heading = 90.4;
  c._tickCompass(1048, 16);
  assert.equal(c._dialRot, -90);

  // >= 1° değişimde anında güncellenir
  c._heading = 95;
  c._tickCompass(1064, 16);
  assert.equal(c._dialRot, -95);
});

test('AMOLED tema: yalnızca arctic/amoled geçerli, açık tema yok, Android köprüsü senkron ve WCAG AA >= 4.5:1', () => {
  assert.equal(createDefaults().theme, 'arctic');
  assert.equal(sanitizeSettings({ theme: 'amoled' }).theme, 'amoled');
  for (const bad of ['light', 'white', 'day', 'system', '', null, 123]) {
    assert.equal(sanitizeSettings({ theme: bad }).theme, 'arctic');
  }

  const nativeThemes = [];
  const store = {};
  const { app, rootEl, els } = createAppHarness({
    store,
    bridge: { setAppTheme: t => nativeThemes.push(t) },
  });
  assert.equal(rootEl.dataset.theme, 'arctic');
  assert.deepEqual(nativeThemes, ['arctic']);

  // Tema seçeneklerinde yalnızca 2 koyu tema var (açık tema yok)
  app.openThemeModal();
  assert.equal(app.constructor.THEMES.length, 2);
  assert.deepEqual(Array.from(app.constructor.THEMES, t => t.id), ['arctic', 'amoled']);
  app._choiceOnPick('amoled');
  assert.equal(app.theme, 'amoled');
  assert.equal(store.tamvakti_theme, 'amoled');
  assert.equal(rootEl.dataset.theme, 'amoled');
  assert.equal(els.settingsThemeValue.textContent, 'AMOLED saf siyah');
  assert.deepEqual(nativeThemes, ['arctic', 'amoled']);

  // AMOLED tokenlarının WCAG AA (>= 4.5:1) kontrast kontrolü
  const css = read('www/css/style.css');
  const amoledBlock = css.match(/:root\[data-theme="amoled"\]\s*\{([\s\S]*?)\}/)[1];
  const tok = name => {
    const m = amoledBlock.match(new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})`));
    return m ? m[1] : null;
  };
  const bgBase = tok('--bg-base');
  const bgSurface = tok('--bg-surface');
  const bgElev = tok('--bg-surface-elevated');
  const txtPrimary = tok('--text-primary');
  const txtMuted = tok('--text-muted');
  assert.equal(bgBase, '#000000');
  for (const bg of [bgBase, bgSurface, bgElev]) {
    for (const fg of [txtPrimary, txtMuted, '#38bdf8', '#7dd3fc', '#fdba74']) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(ratio >= 4.5, `AMOLED kontrast yetersiz: ${fg} / ${bg} = ${ratio.toFixed(2)}`);
    }
  }

  // Android native tarafı yalnızca amoled (#000000) ve arctic (#090E1A) kabul eder
  const kt = read('android/app/src/main/java/com/tamvakti/app/MainActivity.kt');
  assert.match(kt, /fun setAppTheme\(theme: String\)/);
  assert.match(kt, /0xFF000000/);
});

test('tek elle alt çubuk: 3 hedef >= 48px, net etiketler, ARIA ve üst çubukta tekrarlı Kıble yok', () => {
  const html = read('www/index.html');
  assert.doesNotMatch(html, /id="headerQiblaBtn"/, 'üst çubukta tekrarlı Kıble düğmesi olmamalı');
  assert.match(html, /<nav id="bottomThumbNav"[^>]*aria-label="Ana gezinme"/);

  for (const [id, label] of [
    ['homeModeToggleBtn', 'Vakitler'],
    ['thumbNavQibla', 'Kıble'],
    ['thumbNavMonthly', 'İmsakiye'],
  ]) {
    const m = html.match(new RegExp(`<button id="${id}"[\\s\\S]*?<\\/button>`));
    assert.ok(m, `#${id} düğmesi bulunamadı`);
    assert.match(m[0], /min-h-\[48px\]/, `#${id} en az 48px yüksekliğinde olmalı`);
    assert.ok(m[0].includes(label), `#${id} içinde "${label}" etiketi bulunmalı`);
  }

  const css = read('www/css/style.css');
  assert.match(css, /--thumb-min:\s*48px/);
  assert.doesNotMatch(css, /#homeModeToggleBtn\s*\{\s*min-height:\s*0/, 'kısa ekranda alt düğme 48px altına düşmemeli');

  // Davranış: Vakitler'deyken Sade/Detay geçirir; Kıble'deyken önce Vakitler'e döner
  const { app, els } = createAppHarness();
  app.evaluateCurrentPrayer = () => {};
  app.closeSettingsModal = () => {};
  app.loadMonthlyData = () => {};
  app.compass = { stopCompass() {}, startCompass() {}, resumeCompass() {}, setTargetQibla() {}, setReducedMotion() {} };
  app.currentLocation = { name: 'Ankara/Çankaya', lat: 39.9, lon: 32.85 };
  app.engine = { calculateQibla: () => ({ angle: 156, distanceKm: 2000 }) };

  assert.equal(app.homeMode, 'detail');
  assert.equal(els.homeModeToggleBtn.getAttribute('aria-current'), 'page');
  assert.equal(els.homeModeToggleBtn.getAttribute('aria-pressed'), 'false');

  // Vakitler'deyken tekrar dokununca Sade moduna geçer
  app.onThumbPrayerClick();
  assert.equal(app.homeMode, 'focus');
  assert.equal(els.homeModeToggleBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(els.homeModeToggleText.textContent, 'Sade');

  // Kıble sekmesine geçince ARIA güncellenir
  app.switchTab('qibla');
  assert.equal(els.thumbNavQibla.getAttribute('aria-current'), 'page');
  assert.equal(els.thumbNavQibla.getAttribute('aria-pressed'), 'true');
  assert.equal(els.homeModeToggleBtn.getAttribute('aria-current'), null);

  // Kıble'deyken Vakitler'e basınca mod değiştirmeden Vakitler'e döner
  app.onThumbPrayerClick();
  assert.equal(app.homeMode, 'focus');
  assert.equal(els.homeModeToggleBtn.getAttribute('aria-current'), 'page');
  assert.equal(els.thumbNavQibla.getAttribute('aria-current'), null);

  // İmsakiye açılıp kapanınca thumbNavMonthly ARIA güncellenir
  app.openMonthlyModal();
  assert.equal(els.thumbNavMonthly.getAttribute('aria-current'), 'page');
  assert.equal(els.thumbNavMonthly.getAttribute('aria-pressed'), 'true');
  app.closeMonthlyModal();
  assert.equal(els.thumbNavMonthly.getAttribute('aria-current'), null);
  assert.equal(els.thumbNavMonthly.getAttribute('aria-pressed'), 'false');
});
