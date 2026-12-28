const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const ANDROID_APP = path.join(ROOT, 'android', 'app');

function mockEl(id, hidden = false) {
  return {
    id,
    style: {},
    textContent: '',
    innerHTML: '',
    className: '',
    value: '',
    dataset: {},
    scrollTop: 0,
    onclick: null,
    classList: {
      _set: new Set(hidden ? ['hidden'] : []),
      add(...names) { names.forEach(n => this._set.add(n)); },
      remove(...names) { names.forEach(n => this._set.delete(n)); },
      toggle(name, force) {
        if (force === undefined) force = !this._set.has(name);
        if (force) this._set.add(name); else this._set.delete(name);
        return force;
      },
      contains(name) { return this._set.has(name); }
    },
    setAttribute(k, v) { this['attr:' + k] = String(v); },
    getAttribute(k) { return this['attr:' + k]; },
    removeAttribute(k) { delete this['attr:' + k]; },
    hasAttribute(k) { return ('attr:' + k) in this; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    closest() { return null; },
    scrollIntoView() {},
    focus() {}
  };
}

const APP_MODAL_IDS = new Set([
  'choiceSheet', 'locationModal', 'detailModal', 'aboutModal', 'updateFoundModal',
  'monthlyModal', 'settingsModal', 'onboardingModal', 'viewQibla'
]);

async function createAppHarness() {
  const els = {};
  const get = id => (els[id] ||= mockEl(id, APP_MODAL_IDS.has(id)));
  const store = new Map();
  const clock = { now: new Date('2027-10-05T10:00:00+03:00').getTime() };
  class FakeDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clock.now); }
    static now() { return clock.now; }
  }
  const sent = [];
  const window = {
    addEventListener() {},
    AndroidBridge: { syncSchedule: json => sent.push(JSON.parse(json)) }
  };
  const ctx = {
    console, Intl, Math, JSON, Promise, Date: FakeDate, NaN, isNaN,
    parseInt, parseFloat, Number, String, Array, Object,
    window, navigator: {},
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    document: {
      hidden: false,
      getElementById: get,
      querySelector: () => null,
      createElement: () => mockEl('created'),
      addEventListener() {},
      body: mockEl('body')
    },
    fetch: async () => { throw new Error('offline'); },
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    performance: { now: () => 1 },
    TURKEY_CITIES: [{ id: 34, name: 'İstanbul', lat: 41.0082, lon: 28.9784, districts: [] }]
  };
  vm.createContext(ctx);
  const src = file => fs.readFileSync(path.join(ROOT, 'www', 'js', file), 'utf8');
  vm.runInContext(
    src('prayer-engine.js') + '\n' + src('alarm-plan.js') + '\n' + src('app.js') +
    '\n;this.App = TamVaktiApp; this.Engine = PrayerEngine;',
    ctx
  );
  const app = Object.create(ctx.App.prototype);
  Object.assign(app, {
    engine: new ctx.Engine(),
    currentLocation: { name: 'İstanbul', lat: 41.0082, lon: 28.9784 },
    currentTimes: null,
    _syncSeq: 0,
    scheduleHorizonDays: 30,
    notifMode: 'bip',
    kerahatMinutes: 45,
    kerahatAlert: true,
    autoSilent: true,
    silentDurationMin: 30,
    fridaySilentDurationMin: 60,
    timeOffsetMin: 0,
    calcMethodPref: 'auto',
    homeMode: 'detail',
    showSeconds: true,
    showHijriDate: false,
    showSolarArc: false,
    toastDurationMs: 3000,
    canSelfUpdate: true,
    updateCheckTimeoutSec: 5,
    updateInfo: null,
    prayerAlerts: Object.fromEntries(
      ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'].map(k => [k, { at: true, before: 0 }])
    ),
    shortPlaceName: () => 'İstanbul',
    prayerInfoText: () => '',
    updateMiladiDate() {},
    updateSolarTransitCurve() {},
    scheduleSync() {},
    showToast() {},
    refreshPermissionStatus() {},
    onOnboardingResume() {}
  });
  await app.updatePrayers();
  if (app._adjacentRefresh) await app._adjacentRefresh;
  return { app, ctx, els, get, sent, clock };
}

function createCompassHarness() {
  const els = {};
  const get = id => (els[id] ||= mockEl(id));
  const timing = { now: 100, setCount: 0, cleared: [] };
  const bridge = {
    startCalls: 0,
    stopCalls: 0,
    startCompass() { this.startCalls++; },
    stopCompass() { this.stopCalls++; }
  };
  const window = { AndroidBridge: bridge, addEventListener() {}, removeEventListener() {} };
  const ctx = {
    console, Date, Math, Number, String, Array, Object, isNaN, parseInt, parseFloat, Intl,
    window,
    document: { hidden: false, getElementById: get, addEventListener() {} },
    performance: { now: () => timing.now },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout: () => ++timing.setCount,
    clearTimeout: id => timing.cleared.push(id)
  };
  vm.createContext(ctx);
  const code = fs.readFileSync(path.join(ROOT, 'www', 'js', 'compass.js'), 'utf8');
  vm.runInContext(code + '\n;this.QiblaCompass = QiblaCompass;', ctx);
  const engine = {
    getSunPositionNow: () => ({ azimuth: 10, isDaylight: true }),
    calculateQiblaHour: () => '12:34'
  };
  const compass = new ctx.QiblaCompass(engine);
  return { compass, els, get, bridge, timing };
}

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

test('evaluateScheduleHealth sağlıklı durumda null, ufuk 3 gün veya altındaysa ve izinler kapalıysa öncelikli durumu döndürür', () => {
  const { evaluateScheduleHealth } = require(path.join(ROOT, 'www', 'js', 'alarm-plan.js'));
  const DAY = 86400000;
  const now = Date.parse('2027-10-05T10:00:00Z');
  const healthyInfo = { count: 20, lastT: now + 20 * DAY, exact: true };
  const healthyPerm = { notif: true, chan: true, exact: true };

  assert.equal(evaluateScheduleHealth(healthyInfo, healthyPerm, now), null);

  const low = evaluateScheduleHealth({ count: 20, lastT: now + 3 * DAY, exact: true }, healthyPerm, now);
  assert.equal(low.code, 'low_horizon');
  assert.equal(low.action, 'resync');
  assert.match(low.message, /3 gün/);

  const notif = evaluateScheduleHealth(healthyInfo, { notif: false, chan: true, exact: true }, now);
  assert.equal(notif.code, 'notif_off');
  assert.equal(notif.action, 'open_notifications');

  const channel = evaluateScheduleHealth(healthyInfo, { notif: true, chan: false, exact: true }, now);
  assert.equal(channel.code, 'notif_off');

  const exact = evaluateScheduleHealth(healthyInfo, { notif: true, chan: true, exact: false }, now);
  assert.equal(exact.code, 'exact_off');
  assert.equal(exact.action, 'open_exact');

  // Öncelik: düşük ufuk > bildirim/kanal kapalı > tam zamanlı alarm kapalı.
  const allOff = { notif: false, chan: false, exact: false };
  assert.equal(evaluateScheduleHealth({ count: 20, lastT: now + 2 * DAY, exact: false }, allOff, now).code, 'low_horizon');
  assert.equal(evaluateScheduleHealth(healthyInfo, allOff, now).code, 'notif_off');
  // Sınır: 3 günden fazla ufuk sağlıklıdır.
  assert.equal(evaluateScheduleHealth({ count: 20, lastT: now + 3 * DAY + 60000, exact: true }, healthyPerm, now), null);
});

test('toggleTomorrowPeek altı yarın vaktini gösterir, geri tuşu bugüne döner ve alarm planı korunur', async () => {
  const s = await createAppHarness();
  const ribbon = s.get('dayTimesRibbon');
  const toggle = s.get('dayPeekToggle');
  const banner = s.get('dayPeekBanner');
  const todayHtml = ribbon.innerHTML;
  const todayImsak = s.app.currentTimes.imsak;
  const countdownBefore = s.get('mainCountdown').innerHTML;
  assert.equal(await s.app.syncNativeSchedule(), true);
  const sentBefore = JSON.stringify(s.sent);

  assert.equal(s.app.toggleTomorrowPeek(), true);
  assert.equal(s.app.peekTomorrow, true);
  assert.match(ribbon.innerHTML, /Yarın İmsak/);
  assert.ok(ribbon.innerHTML.includes(s.app._tomorrowPreview.imsak));
  assert.match(ribbon.innerHTML, new RegExp(s.app._tomorrowPreview.yatsi));
  assert.equal(s.app.currentTimes.imsak, todayImsak);
  assert.equal(s.get('mainCountdown').innerHTML, countdownBefore);
  assert.equal(toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(banner.classList.contains('hidden'), false);
  assert.equal(JSON.stringify(s.sent), sentBefore, 'önizleme yeni alarm planı göndermemeli');

  assert.equal(s.app.handleBack(), true);
  assert.equal(s.app.peekTomorrow, false);
  assert.equal(ribbon.innerHTML, todayHtml);
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(banner.classList.contains('hidden'), true);
  assert.equal(JSON.stringify(s.sent), sentBefore);
});

test('retrySensor sensör dinleyicisini yeniden başlatır ve Kıble Saati hatırlatmasını korur', () => {
  const s = createCompassHarness();
  const c = s.compass;
  c.startCompass();
  c.updateSunPosition();
  assert.equal(s.bridge.startCalls, 1);
  assert.equal(s.get('qiblaHourValue').textContent, '12:34');

  c._noSensor = true;
  c._hasData = true;
  c._accuracy = 3;
  c._goodSince = 50;
  c._lowSince = 60;
  c._motion = 200;
  c._startTs = 10;
  s.timing.now = 500;

  assert.equal(c.retrySensor(), true);
  assert.equal(s.bridge.stopCalls, 1, 'eski sensör dinleyicisi durdurulur');
  assert.equal(s.bridge.startCalls, 2, 'sensör dinleyicisi yeniden başlatılır');
  assert.ok(s.timing.cleared.length >= 1, 'sensör zamanlayıcısı temizlenir');
  assert.equal(c._noSensor, false);
  assert.equal(c._hasData, false);
  assert.equal(c._accuracy, -1);
  assert.equal(c._goodSince, 0);
  assert.equal(c._lowSince, 0);
  assert.equal(c._motion, 0);
  assert.equal(c._startTs, 500, 'sayaç sıfırlanır');
  assert.equal(c.phase, 'calib');
  assert.equal(s.get('qiblaHourValue').textContent, '12:34', 'Kıble Saati bilgisi korunur');
});

test('imsakiye hatasında Tekrar dene, konum araması boşken Aramayı temizle aksiyonları çalışır', async () => {
  const s = await createAppHarness();
  const { app } = s;

  // İmsakiye hatası: ham hata metni yok, sade mesaj + Tekrar dene.
  app.engine.getMonthlyPrayerTimes = async () => { throw new Error('test ağ hatası'); };
  app.monthlyYear = 2027;
  app.monthlyMonth = 10;
  await app.loadMonthlyData(false);
  const table = s.get('monthlyTableBody').innerHTML;
  assert.match(table, /Hesaplama yapılamadı/);
  assert.match(table, /Tekrar dene/);
  assert.match(table, /app\.loadMonthlyData\(false\)/);
  assert.doesNotMatch(table, /test ağ hatası/);

  // Şehir araması boş sonucu.
  const list = s.get('cityListContainer');
  app._renderCityList(list, [{ id: 1, name: 'İstanbul', lat: 41.0082, lon: 28.9784, districts: [] }], 'zzzz');
  assert.match(list.innerHTML, /Sonuç bulunamadı/);
  assert.match(list.innerHTML, /Aramayı temizle/);
  assert.match(list.innerHTML, /app\.clearCitySearch\(\)/);

  // İlçe araması boş sonucu.
  const city = { name: 'İstanbul', lat: 41.0082, lon: 28.9784, districts: [{ name: 'Kadıköy', lat: 40.99, lon: 29.03 }] };
  app._renderDistrictGrid(list, city, 'zzzz');
  assert.match(list.innerHTML, /İlçe bulunamadı/);
  assert.match(list.innerHTML, /Aramayı temizle/);
  assert.match(list.innerHTML, /app\.clearCitySearch\(\)/);

  // Güncelleme denetimi hatası: satır içi Tekrar dene.
  app.canSelfUpdate = true;
  app.updateInfo = null;
  app.updateCheckTimeoutSec = 5;
  s.ctx.fetch = async () => { throw new Error('offline'); };
  await app.checkForUpdates(false);
  const status = s.get('updateCheckStatus').innerHTML;
  assert.match(status, /Denetlenemedi/);
  assert.match(status, /Tekrar dene/);
  assert.match(status, /app\.checkForUpdates\(false\)/);
});

test('selectLocation gizli imsakiyeye gecikmiş ay yanıtının yazmasını engeller', async () => {
  const s = await createAppHarness();
  const { app } = s;
  // Yalnızca konum değişiminin sekansı geçersiz kılması test edilir; UI yan etkileri sadeleştirilir.
  app.updatePrayers = async () => {};
  app.applyHomeMode = () => {};
  app.updateSettingsLabels = () => {};
  app.setAutoLocation = () => {};
  app.showUndoToast = () => {};
  app.showToast = () => {};

  const oldData = await app.engine.getMonthlyPrayerTimes(2027, 10, 41.0082, 28.9784);
  assert.ok(Array.isArray(oldData.days) && oldData.days.length === 31);

  let resolveOld;
  app.engine.getMonthlyPrayerTimes = () => new Promise(resolve => { resolveOld = resolve; });
  app.monthlyYear = 2027;
  app.monthlyMonth = 10;
  const tableBody = s.get('monthlyTableBody');
  tableBody.innerHTML = 'ONCEKI_GIZLI_TABLO';

  const loadPromise = app.loadMonthlyData(false);
  assert.equal(typeof resolveOld, 'function', 'loadMonthlyData aylık isteği başlatmalı');
  const loadingHtml = tableBody.innerHTML;
  const seqBefore = app._monthlySeq;

  // Modal gizliyken konum değişir: eski aya ait yanıt artık geçersiz olmalı.
  app.selectLocation('Ankara/Çankaya', 39.9208, 32.8541, false);
  assert.equal(app._monthlySeq, seqBefore + 1, 'selectLocation _monthlySeq değerini artırmalı');

  resolveOld(oldData);
  await loadPromise;
  assert.equal(tableBody.innerHTML, loadingHtml, 'gecikmiş eski ay yanıtı gizli tabloyu ezmemeli');
  const staleImsak = oldData.days[0].imsak;
  assert.ok(!tableBody.innerHTML.includes(`>${staleImsak}<`), 'eski ayın vakitleri gizli tabloya yazılmamalı');
});

test('arayüzdeki emojiler ve animasyon süreleri Paket B tasarım kurallarını karşılar', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'www', 'css', 'style.css'), 'utf8');
  const tailwind = fs.readFileSync(path.join(ROOT, 'tools', 'tailwind.config.js'), 'utf8');
  const fontsCss = fs.readFileSync(path.join(ROOT, 'www', 'css', 'fonts.css'), 'utf8');

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2705}\u{274C}\u{2713}\u{2699}\u{26A0}\u{2139}\u{FE0F}]/u;
  assert.doesNotMatch(html, emojiRe, 'index.html içinde ham UI emojisi kalmamalı');
  assert.doesNotMatch(html, /backdrop-blur/, 'index.html içinde backdrop-blur kalmamalı');

  assert.doesNotMatch(css, /backdrop-filter/, 'style.css içinde backdrop-filter kalmamalı');
  const transitions = css.match(/transition(?:-[a-z-]+)?\s*:[^;}]+/g) || [];
  for (const decl of transitions) {
    assert.doesNotMatch(decl, /\b(width|box-shadow|filter)\b/, 'layout/pahalı özellik transition ile canlandırılmamalı: ' + decl);
    for (const m of decl.matchAll(/(\d+(?:\.\d+)?)(m?s)\b/g)) {
      const ms = m[2] === 's' ? parseFloat(m[1]) * 1000 : parseFloat(m[1]);
      assert.ok(ms <= 350, '350 ms üzeri transition: ' + decl);
    }
  }

  assert.doesNotMatch(tailwind, /amiri|indigo/i, 'tailwind.config.js içinde Amiri/indigo kalmamalı');
  assert.doesNotMatch(tailwind, /#818cf8|#4f46e5/i, 'tailwind.config.js içinde indigo hex kalmamalı');
  assert.doesNotMatch(fontsCss, /amiri|indigo/i, 'fonts.css içinde Amiri/indigo kalmamalı');
  assert.doesNotMatch(fontsCss, /#818cf8|#4f46e5/i, 'fonts.css içinde indigo hex kalmamalı');
});
