// 2026-12-24 denetiminde bulunan hataların testleri (www/js/app.js ve release.sh).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

// app.js'i sabit bir "şimdi" ile, sahte DOM üzerinde yükler.
function load(now = '2027-06-21T12:00:00', extra = {}) {
  const els = {};
  const el = () => {
    const classes = new Set();
    return {
      style: { setProperty() {} }, dataset: {}, textContent: '', innerHTML: '', checked: false,
      setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
      appendChild() {}, append() {}, querySelector: () => null,
      classList: {
        add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
    };
  };
  const fixed = new Date(now).getTime();
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(fixed); }
    static now() { return fixed; }
  }
  const window = { addEventListener() {}, ...extra.window };
  const ctx = {
    console, Intl, Math, JSON, Promise, Date: FakeDate, window,
    navigator: extra.navigator || {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      getElementById: id => (els[id] ||= el()),
      querySelector: () => null, createElement: el, addEventListener() {}, body: el(),
    },
    setTimeout: () => 0, clearTimeout() {},
  };
  vm.createContext(ctx);
  for (const file of ['prayer-engine.js', 'alarm-plan.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'www/js', file), 'utf8'), ctx);
  }
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'www/js/app.js'), 'utf8') + '\n;this.App = TamVaktiApp;', ctx);
  return { app: Object.create(ctx.App.prototype), els, ctx, window };
}

const TIMES = { imsak: '03:00', gunes: '05:00', ogle: '13:00', ikindi: '17:00', aksam: '21:00', yatsi: '23:00' };

function syncFixture(app, window, over = {}) {
  let sent = null;
  window.AndroidBridge = { syncSchedule: json => { sent = JSON.parse(json); } };
  Object.assign(app, {
    currentLocation: { name: 'Test', lat: 59.9, lon: 10.7 }, currentTimes: null, _syncSeq: 0,
    scheduleHorizonDays: 7, notifMode: 'bip', kerahatMinutes: 30, kerahatAlert: true,
    autoSilent: true, silentDurationMin: 90, fridaySilentDurationMin: 60, timeOffsetMin: 0,
    prayerAlerts: Object.fromEntries(Object.keys(TIMES).map(k => [k, { at: true, before: 0 }])),
    applyCalcMethod() {}, shortPlaceName: () => 'Test', prayerInfoText: () => '',
    engine: {
      getMonthlyPrayerTimes: async (y, m) => ({
        days: Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => ({
          day: i + 1, dateStr: `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
          ...TIMES, ...over
        })),
      }),
    },
  });
  return async () => { await app.syncNativeSchedule(); return sent; };
}
const at = s => new Date(s).getTime();

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// updatePrayers için sahte motor: bugün önbellekte, çevrimdışı sabit, aylık kaynak verilen.
function prayerApp(now, { monthly, offset = 0, location = { lat: 59.9, lon: 10.7 } } = {}) {
  const { app } = load(now);
  let renders = 0;
  const today = new Date(now).getDate();
  Object.assign(app, {
    currentLocation: { ...location }, timeOffsetMin: offset, calcMethodPref: 'auto',
    applyCalcMethod() {}, shortPlaceName: () => 'Test', updateMiladiDate() {},
    renderDayRibbon() {}, updateSolarTransitCurve() {},
    evaluateCurrentPrayer() { renders++; },
    engine: {
      getCachedPrayerTimes: d => (d.getDate() === today ? { ...TIMES } : null),
      calculateTimesOffline: () => ({ ...TIMES }),
      getMonthlyPrayerTimes: monthly,
    },
  });
  return { app, renders: () => renders };
}

test('arama: büyük İ ile yazılan adlar küçük harfle bulunur', () => {
  const { app } = load();
  assert.equal(app._normalizeForSearch('İstanbul'), 'istanbul');
  assert.equal(app._normalizeForSearch('İzmir'), app._normalizeForSearch('izmir'));
});

test('imsaktan önce bugünün hiçbir vakti geçmiş ya da aktif görünmez', () => {
  const { app, els } = load('2027-06-21T01:00:00');
  Object.assign(app, { currentTimes: TIMES, activePrayerKey: 'yatsi', isAlertOn: () => true });
  app.renderDayRibbon();
  assert.ok(!els.dayTimesRibbon.innerHTML.includes('data-state="past"'), 'geçmiş kutu var');
  assert.ok(!els.dayTimesRibbon.innerHTML.includes('vakit-nefes'), 'ileriki yatsı aktif görünüyor');
});

test('eşitleme: kerahat süresi ve bildirim modu Android tarafına gönderilir', async () => {
  const { app, window } = load();
  const s = await syncFixture(app, window)();
  assert.equal(s.kerahatMinutes, 30);
  assert.equal(s.notifMode, 'bip');
});

test('eşitleme: gece yarısından sonraki yatsı ertesi güne yazılır', async () => {
  const { app, window } = load();
  const s = await syncFixture(app, window, { yatsi: '00:11' })();
  // İlk kayıt dünün (20 Haziran) yatsısıdır; 21 Haziran 00:11'e düşmeli.
  assert.equal(s.prayers.find(p => p.key === 'yatsi').t, at('2027-06-21T00:11:00'));
});

test('eşitleme: dünden taşan sessize alma bitişi korunur', async () => {
  const { app, window } = load('2027-06-21T00:05:00');
  const s = await syncFixture(app, window)();
  assert.ok(s.events.some(e => e.type === 'silent_end' && e.t === at('2027-06-21T00:30:00')));
});

test('eşitleme: sessize alma vakitle aynı alarmda teslim edilir', async () => {
  const { app, window } = load();
  const s = await syncFixture(app, window)();
  const ogle = at('2027-06-22T13:00:00');
  assert.ok(s.events.some(e => e.type === 'silent_start' && e.t === ogle));
});

test('eşitleme: plan bitmeden iki gün önce uyarı eklenir', async () => {
  const { app, window } = load();
  const s = await syncFixture(app, window)();
  const x = s.events.filter(e => e.type === 'expiry');
  assert.equal(x.length, 1);
  assert.equal(x[0].t, at('2027-06-26T12:00:00'));
});

test('geri sayım: akşamdan sonra gece yarısını aşan yatsıya sayar', () => {
  const { app, els } = load('2027-06-21T23:00:00');
  Object.assign(app, {
    currentTimes: { ...TIMES, aksam: '22:44', yatsi: '00:11' }, activePrayerKey: 'aksam',
    showSeconds: true, homeMode: 'detail', kerahatMinutes: 45, renderDayRibbon() {},
  });
  app.evaluateCurrentPrayer();
  assert.match(els.mainCountdown.innerHTML, />01:11</);
});

test('geri sayım: gece yarısından sonra, dünün yatsısı henüz girmediyse ona sayar', () => {
  const { app, els } = load('2027-06-22T00:05:00');
  Object.assign(app, {
    currentTimes: { ...TIMES, aksam: '22:44', yatsi: '00:11' }, activePrayerKey: 'aksam',
    yesterdayAksam: '22:44', yesterdayYatsi: '00:11',
    showSeconds: true, homeMode: 'detail', kerahatMinutes: 45, renderDayRibbon() {},
  });
  app.evaluateCurrentPrayer();
  assert.match(els.mainCountdown.innerHTML, />00:06</);
  assert.equal(els.horizonEndName.textContent, 'Yatsı');
});

test('vakitler: yarın ve dünün satırı aylık kaynaktan alınıp ihtiyatla güncellenir', async () => {
  const d = deferred();
  const calls = [];
  const { app, renders } = prayerApp('2027-06-21T12:00:00', {
    offset: 5,
    monthly: async (y, m) => { calls.push([y, m]); return d.promise; },
  });
  const pending = app.updatePrayers();
  // Ekran önce yerel hesapla gecikmesiz çizilir.
  assert.equal(app.tomorrowImsak, '03:05');
  assert.equal(app.yesterdayYatsi, '23:05');
  assert.equal(app.yesterdayAksam, '21:05');
  assert.equal(renders(), 1);
  d.resolve({
    days: [
      { day: 20, imsak: '02:50', gunes: '04:50', ogle: '13:00', ikindi: '17:00', aksam: '21:10', yatsi: '23:40' },
      { day: 21, ...TIMES },
      { day: 22, imsak: '02:35', gunes: '04:40', ogle: '13:00', ikindi: '17:00', aksam: '21:05', yatsi: '23:30' },
    ],
  });
  await pending;
  await app._adjacentRefresh;
  assert.ok(calls.length > 0 && calls.every(([y, m]) => y === 2027 && m === 6));
  assert.equal(app.tomorrowImsak, '02:40');
  assert.equal(app.yesterdayYatsi, '23:45');
  assert.equal(app.yesterdayAksam, '21:15');
  assert.equal(renders(), 2);
});

test('vakitler: ay/yıl sınırında yarın ve dün doğru aydan alınır', async () => {
  const monthly = async (y, m) => {
    if (y === 2027 && m === 1) return { days: [
      { day: 1, ...TIMES },
      { day: 2, imsak: '06:10', gunes: '07:30', ogle: '13:00', ikindi: '17:00', aksam: '19:00', yatsi: '20:30' },
    ]};
    if (y === 2026 && m === 12) return { days: [
      { day: 30, ...TIMES },
      { day: 31, imsak: '06:00', gunes: '07:20', ogle: '13:00', ikindi: '17:00', aksam: '18:40', yatsi: '20:10' },
    ]};
    throw new Error('beklenmeyen ay');
  };
  const { app } = prayerApp('2027-01-01T12:00:00', { monthly });
  await app.updatePrayers();
  await app._adjacentRefresh;
  assert.equal(app.tomorrowImsak, '06:10');
  assert.equal(app.yesterdayYatsi, '20:10');
  assert.equal(app.yesterdayAksam, '18:40');
});

test('vakitler: aylık kaynak hata verirse yerel değerler korunur', async () => {
  let called = 0;
  const { app } = prayerApp('2027-06-21T12:00:00', {
    monthly: async () => { called++; throw new Error('çevrimdışı'); },
  });
  await app.updatePrayers();
  await app._adjacentRefresh;
  assert.ok(called > 0);
  assert.equal(app.tomorrowImsak, '03:00');
  assert.equal(app.yesterdayYatsi, '23:00');
  assert.equal(app.yesterdayAksam, '21:00');
});

test('vakitler: konum değişince geç gelen aylık yanıt ekranı ezmez', async () => {
  const first = deferred();
  const monthly = async (y, m, lat) => {
    if (lat === 1) return first.promise;
    return { days: [
      { day: 20, imsak: '02:50', gunes: '04:50', ogle: '13:00', ikindi: '17:00', aksam: '21:10', yatsi: '22:22' },
      { day: 21, ...TIMES },
      { day: 22, imsak: '04:20', gunes: '06:00', ogle: '13:00', ikindi: '17:00', aksam: '21:00', yatsi: '23:00' },
    ]};
  };
  const { app } = prayerApp('2027-06-21T12:00:00', { monthly, location: { lat: 1, lon: 1 } });
  await app.updatePrayers();
  const p1 = app._adjacentRefresh;
  app.currentLocation = { lat: 2, lon: 2 };
  await app.updatePrayers();
  await app._adjacentRefresh;
  assert.equal(app.tomorrowImsak, '04:20');
  assert.equal(app.yesterdayYatsi, '22:22');
  first.resolve({ days: [
    { day: 20, imsak: '02:50', gunes: '04:50', ogle: '13:00', ikindi: '17:00', aksam: '21:10', yatsi: '23:59' },
    { day: 21, ...TIMES },
    { day: 22, imsak: '01:11', gunes: '06:00', ogle: '13:00', ikindi: '17:00', aksam: '21:00', yatsi: '23:00' },
  ]});
  await p1;
  assert.equal(app.tomorrowImsak, '04:20');
  assert.equal(app.yesterdayYatsi, '22:22');
});

for (const fn of ['locateWithGPS', 'onboardingLocateWithGPS']) {
  test(`${fn}: beklerken elle seçilen konum ezilmez`, async () => {
    let done;
    const { app } = load(undefined, { navigator: { geolocation: { getCurrentPosition: ok => { done = ok; } } } });
    const picked = [];
    Object.assign(app, {
      currentLocation: { name: 'Eski' }, resolveLocationName: async () => 'GPS',
      selectLocation: n => picked.push(n), setAutoLocation() {}, showGpsBanner() {}, showToast() {},
    });
    app[fn]();
    app.currentLocation = { name: 'Elle' };
    await done({ coords: { latitude: 41, longitude: 29 } });
    assert.deepEqual(picked, []);
  });
}

test('kurulum sihirbazı açılınca pusula durur', () => {
  const { app } = load();
  let stopped = 0;
  Object.assign(app, {
    compass: { stopCompass: () => stopped++ }, onboardingSteps: () => ['welcome'], goToOnboardingStep() {},
  });
  app.openOnboarding(1);
  assert.equal(stopped, 1);
});

test('tam ekran: Android 14 izni kapalıysa o ayar sayfası açılır', () => {
  const calls = [];
  const { app, ctx } = load();
  ctx.setTimeout = f => f();
  ctx.window.AndroidBridge = {
    canDrawOverlays: () => true,
    openFullScreenIntentSettings: () => calls.push('fsi'),
    openOverlaySettings: () => calls.push('overlay'),
  };
  Object.assign(app, { getPermissionState: () => ({ fsi: false }), showToast() {} });
  assert.equal(app.hasFullScreenPermission(), false);
  app.askFullScreenPermission();
  assert.deepEqual(calls, ['fsi']);
});

// ---- release.sh ----
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-rel-'));
  const env = {
    ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid',
    GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.invalid',
  };
  const repo = path.join(dir, 'repo');
  const git = (...a) => execFileSync('git', a, { cwd: repo, env, encoding: 'utf8' }).trim();
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(dir, 'origin.git')]);
  execFileSync('git', ['init', '-q', '-b', 'main', repo]);
  const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), s); };
  fs.copyFileSync(path.join(ROOT, 'release.sh'), path.join(repo, 'release.sh'));
  put('CODENAMES', '1.0 Bir\n1.1 İki\n');
  put('android/app/build.gradle.kts', 'versionCode = 100\nversionName = "1.0.0"\n');
  put('www/index.html', 'v1.0.0 • Bir\n');
  put('www/js/app.js', ' * Sürüm: v1.0.0\n');
  put('android/app/src/main/assets/www/silinmis.js', 'x\n');
  git('add', '-A'); git('commit', '-qm', 'ilk');
  git('remote', 'add', 'origin', path.join(dir, 'origin.git')); git('push', '-q', 'origin', 'main');
  const run = () => spawnSync('bash', ['release.sh', 'feature'], { cwd: repo, env, encoding: 'utf8' });
  return { repo, git, put, run };
}

test('release.sh: origin/main dışındaki koddan yayın yapmaz', () => {
  const s = sandbox();
  s.git('switch', '-qc', 'dal'); s.put('yeni', '1'); s.git('add', '-A'); s.git('commit', '-qm', 'birlesmemis');
  assert.notEqual(s.run().status, 0);
  assert.equal(s.git('ls-remote', '--tags', 'origin'), '');
});

test('release.sh: kaydedilmemiş dosya varsa durur', () => {
  const s = sandbox();
  s.put('gizli.txt', 'x');
  assert.notEqual(s.run().status, 0);
  assert.equal(s.git('ls-remote', '--tags', 'origin'), '');
});

test('release.sh: ayrık HEAD ile yayınlar, silinen web dosyasını kopyada bırakmaz', () => {
  const s = sandbox();
  s.git('checkout', '-q', '--detach');
  s.put('notes/v1.1.0.md', '- not\n');
  const r = s.run();
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(!fs.existsSync(path.join(s.repo, 'android/app/src/main/assets/www/silinmis.js')));
  assert.equal(s.git('ls-remote', 'origin', 'refs/heads/main').split('\t')[0], s.git('rev-parse', 'v1.1.0'));
});

test('vakitler: açılış aylık kaynağı beklemez', async () => {
  const { app } = prayerApp('2027-06-21T12:00:00', { monthly: () => new Promise(() => {}) });
  let done = false;
  app.updatePrayers().then(() => { done = true; });
  await new Promise(r => setImmediate(r));
  assert.ok(done);
});

test('güneş yolu: gece yarısını aşan yatsı sağ uçta, etiketi taşmadan çizilir', () => {
  const { app, els } = load('2027-06-21T01:00:00');
  Object.assign(app, {
    showSolarArc: true, currentLocation: { lat: 59.9, lon: 10.7 },
    currentTimes: { ...TIMES, aksam: '22:44', yatsi: '00:11' }, activePrayerKey: 'aksam',
    engine: { getSunPositionNow: () => ({ altitude: -6 }) },
  });
  app.updateSolarTransitCurve();
  const html = els.solarArcNodes.innerHTML;
  const block = k => html.match(new RegExp(`showPrayerDetail\\('${k}'\\)[\\s\\S]*?<\\/g>`))[0];
  const yatsi = block('yatsi'), aksam = block('aksam');
  // 00:11 -> gün sonu (1440 dk) konumu; etiket sağdan sola, viewBox (W=340) dışına taşmadan.
  assert.match(yatsi, /<circle cx="324\.0"/);
  assert.match(yatsi, /<text x="315\.0" y="[\d.]+" text-anchor="end"[^>]*>Yatsı<\/text>/);
  assert.match(yatsi, /<text x="315\.0" y="[\d.]+" text-anchor="end"[^>]*>00:11<\/text>/);
  // Akşam etiketiyle dikey çakışma yok: yatsı saati tabanı (134.3) + 12 < akşam ad tabanı (166.8).
  const yatsiTimeY = Number(yatsi.match(/<text x="315\.0" y="([\d.]+)" text-anchor="end"[^>]*>00:11<\/text>/)[1]);
  const aksamNameY = Number(aksam.match(/<text x="[\d.]+" y="([\d.]+)"/)[1]);
  assert.ok(yatsiTimeY + 12 < aksamNameY, `${yatsiTimeY} + 12 < ${aksamNameY}`);

  // Normal yatsı (23:00) değişmez.
  app.currentTimes = { ...TIMES, aksam: '22:44', yatsi: '23:00' };
  app.updateSolarTransitCurve();
  const normal = els.solarArcNodes.innerHTML.match(/showPrayerDetail\('yatsi'\)[\s\S]*?<\/g>/)[0];
  assert.match(normal, /<circle cx="311\.2"/);
  assert.match(normal, /<text x="320\.2" y="[\d.]+" text-anchor="start"[^>]*>Yatsı<\/text>/);
  assert.match(normal, />23:00<\/text>/);
});

// ---- erişilebilirlik: vakit kutuları, güneş yolu, modallar, yakınlaştırma ----

test('gün şeridi: vakit kutuları anlamlı etiketli düğmedir', () => {
  const { app, els } = load('2027-06-21T12:00:00');
  Object.assign(app, {
    currentTimes: TIMES, activePrayerKey: 'ogle',
    isAlertOn: key => key !== 'gunes',
  });
  app.renderDayRibbon();
  const html = els.dayTimesRibbon.innerHTML;
  assert.ok(!/<div[^>]*onclick="app\.showPrayerDetail/.test(html), 'kutu hâlâ div');
  assert.equal((html.match(/<button type="button"/g) || []).length, 6);
  assert.match(html, /onclick="app\.showPrayerDetail\('imsak'\)"[\s\S]*?aria-label="İmsak 03:00"/);
  assert.match(html, /onclick="app\.showPrayerDetail\('gunes'\)"[\s\S]*?aria-label="Güneş 05:00, uyarı kapalı"/);
  assert.match(html, /onclick="app\.showPrayerDetail\('ogle'\)"[\s\S]*?aria-label="Öğle 13:00"/);
  assert.match(html, /vakit-nefes/);
});

test('güneş yolu: işaretler klavyeyle açılır, odak sınıfı ve etiketi vardır', () => {
  const { app, els } = load('2027-06-21T12:00:00');
  Object.assign(app, {
    showSolarArc: true, currentLocation: { lat: 59.9, lon: 10.7 },
    currentTimes: TIMES, activePrayerKey: 'ogle',
    engine: { getSunPositionNow: () => ({ altitude: -6 }) },
  });
  app.updateSolarTransitCurve();
  const html = els.solarArcNodes.innerHTML;
  const block = html.match(/showPrayerDetail\('ogle'\)[\s\S]*?<\/g>/)[0];
  assert.match(block, /role="button"/);
  assert.match(block, /tabindex="0"/);
  assert.match(block, /aria-label="Öğle 13:00"/);
  assert.match(block, /onkeydown="app\.onSolarMarkKeydown\(event, 'ogle'\)"/);

  const opened = [];
  let prevented = 0;
  Object.assign(app, { showPrayerDetail: k => opened.push(k) });
  app.onSolarMarkKeydown({ key: 'Enter', preventDefault() { prevented++; } }, 'imsak');
  app.onSolarMarkKeydown({ key: ' ', preventDefault() { prevented++; } }, 'aksam');
  app.onSolarMarkKeydown({ key: 'Tab', preventDefault() { prevented++; } }, 'aksam');
  assert.deepEqual(opened, ['imsak', 'aksam']);
  assert.equal(prevented, 2);
});

test('güneş yolu: dakikalık yeniden çizimde odaklı işarete odak geri döner', () => {
  const { app, ctx } = load('2027-06-21T12:00:00');
  const nodes = ctx.document.getElementById('solarArcNodes');
  const mark = { getAttribute: n => (n === 'data-prayer-key' ? 'ogle' : null) };
  const focused = [];
  nodes.contains = el => el === mark;
  nodes.querySelector = sel => (sel === '[data-prayer-key="ogle"]' ? { focus: opts => focused.push(opts) } : null);
  ctx.document.activeElement = mark;
  Object.assign(app, {
    showSolarArc: true, currentLocation: { lat: 59.9, lon: 10.7 },
    currentTimes: TIMES, activePrayerKey: 'ogle',
    engine: { getSunPositionNow: () => ({ altitude: -6 }) },
  });
  app.updateSolarTransitCurve();
  assert.equal(focused.length, 1);
  assert.equal(focused[0].preventScroll, true);
});

function modalFixture() {
  const doc = { body: null, activeElement: null };
  const byId = {};
  const make = (id, tag = 'DIV', parent = null) => {
    const attrs = new Map();
    const classes = new Set(['hidden']);
    const el = {
      id, tagName: tag, children: [], parentElement: parent, isConnected: true,
      classList: {
        contains: c => classes.has(c),
        add: c => classes.add(c),
        remove: c => classes.delete(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
      hasAttribute: k => attrs.has(k),
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : null),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: k => attrs.delete(k),
      focus() { doc.activeElement = el; },
      blur() { if (doc.activeElement === el) doc.activeElement = doc.body; },
      contains(other) { return other === el || el.children.includes(other); },
      closest(sel) {
        if (sel !== '[inert]' && sel !== "[role='dialog']") return null;
        if (sel === "[role='dialog']") return el.getAttribute('role') === 'dialog' ? el : null;
        let cur = el;
        while (cur) { if (cur.hasAttribute('inert')) return cur; cur = cur.parentElement; }
        return null;
      },
    };
    if (parent) parent.children.push(el);
    if (id) byId[id] = el;
    return el;
  };
  const body = make('', 'BODY');
  doc.body = body;
  const wrap = make('appWrap', 'DIV', body);
  const trigger = make('trigger', 'BUTTON', wrap);
  byId.trigger = trigger;
  ['monthlyModal', 'settingsModal', 'choiceSheet', 'locationModal', 'aboutModal', 'detailModal', 'updateFoundModal', 'onboardingModal']
    .forEach(id => make(id, 'DIV', body));
  const row = make('row', 'BUTTON', byId.settingsModal);
  byId.row = row;
  const toast = make('appToast', 'DIV', body);
  const gps = make('gpsLocationBanner', 'DIV', body);
  const script = make('', 'SCRIPT', body);
  doc.getElementById = id => byId[id] || null;
  doc.activeElement = trigger;
  return { document: doc, byId, wrap, trigger, row, toast, gps, script };
}

test('modallar: odak içeri taşınır, arka plan inert olur, kapanınca temizlenir', () => {
  const { app, ctx } = load();
  const m = modalFixture();
  ctx.document = m.document;
  app._modalStack = [];
  app._modalReturn = new Map();
  app.setupModalA11y();

  const settings = m.byId.settingsModal, choice = m.byId.choiceSheet;
  m.trigger.focus();
  settings.classList.remove('hidden');
  app._syncModals();
  assert.equal(m.document.activeElement, settings);
  assert.ok(m.wrap.hasAttribute('inert'));
  assert.ok(choice.hasAttribute('inert'));
  assert.ok(!m.toast.hasAttribute('inert'));
  assert.ok(!m.gps.hasAttribute('inert'));

  m.row.focus();
  choice.classList.remove('hidden');
  app._syncModals();
  assert.equal(m.document.activeElement, choice);
  assert.ok(settings.hasAttribute('inert'));
  assert.ok(!choice.hasAttribute('inert'));

  choice.classList.add('hidden');
  app._syncModals();
  assert.equal(m.document.activeElement, m.row);
  assert.ok(!settings.hasAttribute('inert'));

  settings.classList.add('hidden');
  app._syncModals();
  assert.equal(m.document.activeElement, m.trigger);
  for (const el of m.document.body.children) {
    assert.ok(!el.hasAttribute('inert'), `${el.id || el.tagName} inert kaldı`);
  }
});

test('ayarlar penceresi diyalog rolünde; yakınlaştırma açık', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)[1];
  assert.ok(!/maximum-scale/.test(viewport));
  assert.ok(!/user-scalable/.test(viewport));
  const settings = html.match(/<div id="settingsModal"[^>]*>/)[0];
  assert.match(settings, /role="dialog"/);
  assert.match(settings, /aria-modal="true"/);
  assert.match(settings, /aria-labelledby="settingsModalTitle"/);
  const kt = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/com/tamvakti/app/MainActivity.kt'), 'utf8');
  assert.match(kt, /settings\.setSupportZoom\(true\)/);
  assert.match(kt, /settings\.setBuiltInZoomControls\(true\)/);
  assert.match(kt, /settings\.setDisplayZoomControls\(false\)/);
});

// ---- tasarım ve erişilebilirlik hızlı kazanımları regresyon testleri ----

test('tasarım/a11y: düşük kontrast, mikro yazı (<11px) ve açık tema switch artığı yok', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'www/css/style.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'www/js/app.js'), 'utf8');

  assert.doesNotMatch(html, /\btext-slate-[56]00\b/, 'HTML içinde düşük kontrastlı text-slate-500/600 kalmamalı');
  assert.doesNotMatch(appJs, /\btext-slate-[56]00\b/, 'app.js içinde düşük kontrastlı text-slate-500/600 kalmamalı');
  assert.doesNotMatch(html, /\btext-\[(?:[0-9]|10(?:\.\d+)?)px\]/, 'HTML içinde 11px altı yazı kalmamalı');
  assert.doesNotMatch(appJs, /\btext-\[(?:[0-9]|10(?:\.\d+)?)px\]/, 'app.js içinde 11px altı yazı kalmamalı');
  assert.doesNotMatch(css, /font-size:\s*(?:[0-9]|10(?:\.\d+)?)px\b/, 'style.css içinde 11px altı font-size kalmamalı');
  assert.doesNotMatch(html, /\bbg-slate-200\b/, 'HTML içinde açık tema artığı bg-slate-200 switch kalmamalı');
  assert.doesNotMatch(html, /\bbg-\[#252f38\]/, 'HTML içinde dağınık bg-[#252f38] switch kalmamalı');
  assert.equal((html.match(/class="arctic-switch"/g) || []).length, 17, '17 switch ortak arctic-switch sınıfını kullanmalı');
  assert.doesNotMatch(css, /html\.dark\b/, 'style.css içinde tekrarlı html.dark kuralları temizlenmiş olmalı');
});

test('tasarım/a11y: 8 modalda geçerli aria-labelledby, canlı bölgeler ve dinamik ARIA durumları', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
  const modalIds = [
    'monthlyModal', 'settingsModal', 'choiceSheet', 'locationModal',
    'aboutModal', 'detailModal', 'updateFoundModal', 'onboardingModal',
  ];
  for (const id of modalIds) {
    const tag = html.match(new RegExp(`<div id="${id}"[^>]*>`));
    assert.ok(tag, `${id} bulunamadı`);
    const m = tag[0].match(/aria-labelledby="([^"]+)"/);
    assert.ok(m, `${id} üzerinde aria-labelledby yok`);
    assert.ok(html.includes(`id="${m[1]}"`), `${id} -> #${m[1]} başlık öğesi bulunamadı`);
  }
  for (const liveId of ['appToast', 'gpsLocationBanner', 'qiblaAccLabel', 'qiblaGuidePill']) {
    const tag = html.match(new RegExp(`<div id="${liveId}"[^>]*>`));
    assert.ok(tag && /aria-live="polite"/.test(tag[0]), `${liveId} üzerinde aria-live="polite" yok`);
  }

  // Dinamik durumlar: alt başparmak çubuğu (homeModeToggleBtn, thumbNavQibla, thumbNavMonthly), aktif vakit aria-current, onboarding noktaları
  const { app, els, ctx } = load('2027-06-21T14:00:00');
  els.viewQibla = ctx.document.getElementById('viewQibla');
  els.viewQibla.classList.add('hidden');
  els.monthlyModal = ctx.document.getElementById('monthlyModal');
  els.monthlyModal.classList.add('hidden');
  Object.assign(app, {
    currentTimes: TIMES, activePrayerKey: 'ogle', isAlertOn: () => true,
    homeMode: 'detail', showHomeModeHint: false, homeModeHintSeen: true,
    isOnboardingOpen: () => false, isPreviewMode: () => false, closeMonthlyModal() {}, closeSettingsModal() {},
    compass: { stopCompass() {}, startCompass() {}, setTargetQibla() {}, setReducedMotion() {} },
    currentLocation: { lat: 41, lon: 29 },
    engine: { calculateQibla: () => ({ angle: 150, distanceKm: 2400 }) },
  });
  app.applyHomeMode(false);
  assert.equal(els.homeModeToggleBtn['aria-pressed'], 'false');
  assert.equal(els.homeModeToggleBtn['aria-current'], 'page');
  app.homeMode = 'focus';
  app.applyHomeMode(false);
  assert.equal(els.homeModeToggleBtn['aria-pressed'], 'true');

  app.switchTab('qibla');
  assert.equal(els.thumbNavQibla['aria-pressed'], 'true');
  assert.equal(els.thumbNavQibla['aria-current'], 'page');
  assert.equal(els.homeModeToggleBtn['aria-current'], undefined);
  app.switchTab('prayer');
  assert.equal(els.thumbNavQibla['aria-pressed'], 'false');
  assert.equal(els.thumbNavQibla['aria-current'], undefined);
  assert.equal(els.homeModeToggleBtn['aria-current'], 'page');

  app.renderDayRibbon();
  assert.match(els.dayTimesRibbon.innerHTML, /onclick="app\.showPrayerDetail\('ogle'\)"[^>]*aria-current="time"/);

  // Onboarding noktaları: Türkçe aria-label ve aktif adıma aria-current="step"
  const dots = [];
  ctx.document.getElementById('onboardingDotsBar').appendChild = (node) => dots.push(node);
  ctx.document.querySelectorAll = (sel) => (sel === '#onboardingDotsBar .onboarding-dot' ? dots : []);
  Object.assign(app, {
    onboardingSteps: () => ['welcome', 'location', 'done'],
    hasChosenLocation: () => true, shortPlaceName: () => 'Ankara',
    refreshOnboardingPermissions() {},
  });
  app.openOnboarding(1);
  assert.equal(dots.length, 3);
  assert.equal(dots[0]['aria-label'], 'Adım 1 / 3');
  assert.equal(dots[2]['aria-label'], 'Adım 3 / 3');
  assert.equal(dots[0]['aria-current'], 'step');
  assert.equal(els.onboardingModal['aria-labelledby'], 'obHeading-welcome');
});
