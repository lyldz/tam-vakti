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
      style: { setProperty() {} }, textContent: '', innerHTML: '', checked: false,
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
        days: Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => ({ day: i + 1, ...TIMES, ...over })),
      }),
    },
  });
  return async () => { await app.syncNativeSchedule(); return sent; };
}
const at = s => new Date(s).getTime();

test('arama: büyük İ ile yazılan adlar küçük harfle bulunur', () => {
  const { app } = load();
  assert.equal(app._normalizeForSearch('İstanbul'), 'istanbul');
  assert.equal(app._normalizeForSearch('İzmir'), app._normalizeForSearch('izmir'));
});

test('imsaktan önce bugünün hiçbir vakti geçmiş ya da aktif görünmez', () => {
  const { app, els } = load('2027-06-21T01:00:00');
  Object.assign(app, { currentTimes: TIMES, activePrayerKey: 'yatsi', isAlertOn: () => true });
  app.renderDayRibbon();
  assert.ok(!els.dayTimesRibbon.innerHTML.includes('text-slate-500'), 'geçmiş kutu var');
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
