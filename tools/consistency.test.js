// Vakit/alarm tutarlılığı: gün sınırı, yaz saati, gece yarısını aşan yatsı, çevrimdışı -> çevrimiçi,
// saat dilimi değişimi ve 30 günlük plan. Gerçek motor + app.js, sabit "şimdi" ve sahte DOM ile.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const WWW = path.join(__dirname, '..', 'www', 'js');
const KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const ISTANBUL = { name: 'İstanbul', lat: 41.0082, lon: 28.9784 };

// tz: telefon dilimi. net.online false iken fetch hata verir; net.timings Aladhan yanıtıdır.
function setup({ tz, now, location = ISTANBUL, net = { online: false } }) {
  process.env.TZ = tz;
  const clock = { now: new Date(now).getTime() };
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(clock.now); }
    static now() { return clock.now; }
  }
  const store = new Map();
  const els = {};
  const el = () => ({
    style: {}, textContent: '', innerHTML: '', setAttribute() {}, querySelector: () => null,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  });
  const sent = [];
  const window = { addEventListener() {}, AndroidBridge: { syncSchedule: j => sent.push(JSON.parse(j)) } };
  const reply = async url => {
    if (!net.online) throw new Error('offline');
    const meta = { timezone: 'Europe/Istanbul' };
    const cal = url.match(/calendar\/(\d+)\/(\d+)/);
    const data = cal
      ? Array.from({ length: new Date(+cal[1], +cal[2], 0).getDate() }, (_, i) => ({
        timings: net.timings, meta, date: { gregorian: { day: String(i + 1) } },
      }))
      : { timings: net.timings, meta, date: {} };
    return { ok: true, json: async () => ({ data }) };
  };
  const ctx = {
    console, Intl, Math, JSON, Promise, Date: FakeDate, window, navigator: {}, fetch: reply,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    document: { getElementById: id => (els[id] ||= el()), querySelector: () => null, createElement: el, addEventListener() {}, body: el() },
    setTimeout: () => 0, clearTimeout() {},
  };
  vm.createContext(ctx);
  const src = f => fs.readFileSync(path.join(WWW, f), 'utf8');
  vm.runInContext(src('prayer-engine.js') + '\n' + src('alarm-plan.js') + '\n' + src('app.js') + '\n;this.App = TamVaktiApp; this.Engine = PrayerEngine;', ctx);
  const app = Object.create(ctx.App.prototype);
  const toasts = [];
  Object.assign(app, {
    engine: new ctx.Engine(), currentLocation: { ...location }, currentTimes: null, _syncSeq: 0,
    scheduleHorizonDays: 30, notifMode: 'bip', kerahatMinutes: 45, kerahatAlert: true,
    autoSilent: true, silentDurationMin: 30, fridaySilentDurationMin: 60, timeOffsetMin: 0, calcMethodPref: 'auto',
    prayerAlerts: Object.fromEntries(KEYS.map(k => [k, { at: true, before: 0 }])),
    shortPlaceName: () => 'İstanbul', prayerInfoText: () => '', updateMiladiDate() {}, renderDayRibbon() {},
    updateSolarTransitCurve() {}, scheduleSync() {}, showToast: m => toasts.push(m),
    refreshPermissionStatus() {}, onOnboardingResume() {},
  });
  const plan = async () => { await app.syncNativeSchedule(); return sent.at(-1); };
  return { app, els, clock, net, toasts, plan, sent, ctx };
}
const utc = s => Date.parse(s);
const near = (a, b, min, msg) => assert.ok(Math.abs(a - b) <= min * 60000, `${msg}: ${new Date(a).toISOString()} != ${new Date(b).toISOString()}`);

test('gün sınırı: telefon New York, şehir İstanbul: vakit anları ve sıradaki vakit doğru', async () => {
  // İstanbul 16 Temmuz 05:00 (imsaktan sonra) = New York 15 Temmuz 22:00.
  const s = setup({ tz: 'America/New_York', now: '2027-07-16T02:00:00Z' });
  await s.app.updatePrayers();
  assert.equal(s.app.currentTimes.date, '2027-07-16');
  assert.equal(s.els.currentPrayerBadge.textContent, 'Şu an: İmsak');
  assert.equal(s.els.horizonEndName.textContent, 'Güneş');

  const plan = await s.plan();
  const day = plan.prayers.filter(p => p.day === '2027-07-16');
  assert.deepEqual(day.map(p => p.key), KEYS, 'şehir gününün altı vakti sırayla');
  // İstanbul Diyanet: imsak ~03:44, akşam ~20:35 (+3).
  near(day[0].t, utc('2027-07-16T00:44:00Z'), 10, 'imsak');
  near(day[4].t, utc('2027-07-16T17:35:00Z'), 10, 'akşam');
  for (let i = 1; i < plan.prayers.length; i++) assert.ok(plan.prayers[i].t - plan.prayers[i - 1].t < 12 * 3600000, 'planda boşluk');
});

test('gün sınırı: API saati telefonda önceki güne düşse de doğru ana yazılır', async () => {
  const net = { online: true, timings: { Fajr: '03:45', Sunrise: '05:40', Dhuhr: '13:12', Asr: '17:10', Maghrib: '20:35', Isha: '22:20' } };
  const s = setup({ tz: 'America/New_York', now: '2027-07-16T02:00:00Z', net });
  await s.app.updatePrayers();
  const plan = await s.plan();
  const imsak = plan.prayers.find(p => p.key === 'imsak' && p.day === '2027-07-16');
  assert.equal(imsak.time, '20:45');
  assert.equal(imsak.t, utc('2027-07-16T00:45:00Z'));
});

test('gün sınırı: dilim uyuşuyorsa gün telefon günüdür', () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-07-16T00:10:00+03:00' });
  assert.equal(s.app.prayerDay(new Date(s.clock.now)).getDate(), 16);
});

test('yaz saati: geçiş gününde çevrimdışı vakitler yeni saate göre yazılır', () => {
  // Berlin 28 Mart 2027, 02:00 -> 03:00.
  const s = setup({ tz: 'Europe/Berlin', now: '2027-03-28T12:00:00+02:00' });
  const midnight = s.app.engine.calculateTimesOffline(new Date(2027, 2, 28), 52.52, 13.4);
  const noon = s.app.engine.calculateTimesOffline(new Date(2027, 2, 28, 12), 52.52, 13.4);
  assert.deepEqual(midnight, noon);
  assert.equal(midnight.ogle.slice(0, 2), '13');
});

test('yaz saati: plan geçiş boyunca gerçek anları korur', async () => {
  const s = setup({ tz: 'Europe/Berlin', now: '2027-03-26T12:00:00+01:00', location: { name: 'Berlin', lat: 52.52, lon: 13.4 } });
  const plan = await s.plan();
  const ogle = plan.prayers.filter(p => p.key === 'ogle');
  for (let i = 1; i < ogle.length; i++) near(ogle[i].t - ogle[i - 1].t, 24 * 3600000, 2, 'öğle aralığı');
});

test('gece yarısını aşan yatsı: gece yarısından sonra yeniden eşitlemede alarmı düşmez', async () => {
  const s = setup({ tz: 'Europe/Oslo', now: '2027-06-21T00:00:00+02:00', location: { name: 'Oslo', lat: 59.9, lon: 10.7 } });
  const first = await s.plan();
  const late = first.prayers.find(p => p.key === 'yatsi' && p.day === '2027-06-20' && p.t > s.clock.now);
  assert.ok(late, 'bu senaryoda yatsı gece yarısından sonra girmeli');
  s.clock.now = late.t - 60000;
  const plan = await s.plan();
  assert.ok(plan.events.some(e => e.type === 'vakit' && e.t === late.t));
});

const TIMINGS = { Fajr: '05:10', Sunrise: '06:45', Dhuhr: '12:55', Asr: '15:45', Maghrib: '18:50', Isha: '20:15' };

test('çevrimdışı -> çevrimiçi: aynı gün vakitler ve plan yenilenir, bir kez haber verilir', async () => {
  const net = { online: false, timings: TIMINGS };
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00', net });
  await s.app.updatePrayers();
  await s.plan();
  assert.equal(s.app.currentTimes.source, 'offline-astronomical');
  await s.app.refreshIfOffline();
  assert.equal(s.toasts.length, 0, 'ağ yokken mesaj yok');

  net.online = true;
  let syncs = 0;
  s.app.scheduleSync = () => { syncs++; };
  await s.app.refreshIfOffline();
  assert.equal(s.app.currentTimes.imsak, '05:10');
  assert.ok(syncs > 0);
  assert.equal(s.toasts.length, 1);
  const plan = await s.plan();
  assert.equal(plan.prayers.find(p => p.key === 'imsak' && p.day === '2027-10-06').time, '05:10');

  syncs = 0;
  await s.app.refreshIfOffline();
  assert.equal(syncs, 0, 'güncel veride tekrar yenileme yok');
});

test('çevrimdışı -> çevrimiçi: bugün önbellekteyken yalnız plan yenilenir', async () => {
  const net = { online: true, timings: TIMINGS };
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00', net });
  await s.app.updatePrayers();
  net.online = false;
  await s.plan(); // sonraki ay çekilemedi
  net.online = true;
  let syncs = 0;
  s.app.scheduleSync = () => { syncs++; };
  await s.app.refreshIfOffline();
  assert.equal(syncs, 1);
  assert.equal(s.toasts.length, 0);
});

test('saat dilimi değişimi: uygulama dönünce saatler yeni dilime geçer, anlar aynı kalır', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  await s.app.updatePrayers();
  s.app._dayKey = s.app.dayKey(new Date(s.clock.now));
  const before = await s.plan();
  process.env.TZ = 'Europe/Berlin';
  s.app.onAppResume();
  const after = await s.plan();
  const pick = p => p.prayers.find(x => x.key === 'ogle' && x.day === '2027-10-10');
  assert.equal(pick(after).t, pick(before).t);
  assert.equal(Number(pick(after).time.slice(0, 2)), Number(pick(before).time.slice(0, 2)) - 1);
});

test('30 günlük plan: her şey açıkken kırpılmaz ve ufkun sonuna kadar sürer', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  s.app.prayerAlerts = Object.fromEntries(KEYS.map(k => [k, { at: true, before: 15 }]));
  const plan = await s.plan();
  assert.ok(plan.events.length < 1500);
  const last = plan.events.filter(e => e.type === 'vakit').at(-1);
  near(last.t, utc('2027-11-03T20:00:00+03:00'), 180, 'son vakit 30. günde');
  assert.equal(new Set(plan.prayers.map(p => p.day)).size, 31, 'dün + 30 gün');
});

// Telefon New York'ta 15 Temmuz 22:00, İstanbul'da 16 Temmuz (Cuma) 05:00.
function mismatch(now = '2027-07-16T02:00:00Z') {
  const s = setup({ tz: 'America/New_York', now });
  delete s.app.updateMiladiDate;
  delete s.app.updateSolarTransitCurve;
  Object.assign(s.app, { showHijriDate: true, showSolarArc: true, isAlertOn: () => true });
  return s;
}

test('gün sınırı: üstteki tarih ve Cuma şehrin gününe göre', async () => {
  const s = mismatch();
  await s.app.updatePrayers();
  assert.equal(s.els.miladiDateMain.textContent, 'Cuma, 16 Temmuz');
  assert.equal(s.app.isFriday, true);
});

test('gün sınırı: imsakiyede "Bugün" şehrin günüdür, ay sınırında doğru ay açılır', async () => {
  const s = mismatch();
  await s.app.updatePrayers();
  s.app.monthlyYear = 2027;
  s.app.monthlyMonth = 7;
  await s.app.loadMonthlyData(false);
  const today = s.els.monthlyTableBody.innerHTML.match(/<tr id="monthlyRow-today"[\s\S]*?<\/tr>/g);
  assert.equal(today.length, 1);
  assert.match(today[0], />16<\/span>/);

  const edge = mismatch('2027-07-31T23:00:00Z');
  edge.app.loadMonthlyData = () => {};
  edge.els.monthlyModal = { classList: { remove() {} } };
  edge.app.compass = null;
  edge.app.openMonthlyModal();
  assert.equal(edge.app.monthlyMonth, 8);
});

test('gün sınırı: güneş yayı şehrin gününe göre çizilir', async () => {
  const s = mismatch();
  await s.app.updatePrayers();
  const x = Object.fromEntries([...s.els.solarArcNodes.innerHTML.matchAll(/data-prayer-key="(\w+)"[\s\S]*?<circle cx="([\d.]+)"/g)]
    .map(m => [m[1], Number(m[2])]));
  for (let i = 1; i < KEYS.length; i++) assert.ok(x[KEYS[i]] > x[KEYS[i - 1]], `sıra: ${JSON.stringify(x)}`);
  near(x.ogle * 60000, 170 * 60000, 12, 'öğle yayın ortasında');
  const sun = Number(s.els.solarArcSun.innerHTML.match(/translate\(([\d.]+)/)[1]);
  assert.ok(sun > x.imsak && sun < x.gunes, `güneş imsak ile güneş arasında: ${sun} ${JSON.stringify(x)}`);
});

test('aylık veri reddi, eksik ay ve bozuk saat kurulu planı ezmez; sayaç ve yeni eşitleme çalışır', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  s.app.showSeconds = true;
  await s.app.updatePrayers();
  await s.app._adjacentRefresh;
  const oldPlan = await s.plan();
  assert.equal(s.sent.length, 1);
  const monthly = s.app.engine.getMonthlyPrayerTimes.bind(s.app.engine);
  s.app.monthlyYear = 2027;
  s.app.monthlyMonth = 10;
  for (const broken of [
    async () => { throw new Error('aylık ağ hatası'); },
    async () => ({ days: [{ day: 5 }] }),
    async (...args) => {
      const data = await monthly(...args);
      data.days[4].ogle = '99:00';
      return data;
    },
  ]) {
    s.app.engine.getMonthlyPrayerTimes = broken;
    await s.app.updatePrayers();
    await s.app._adjacentRefresh;
    const before = s.els.mainCountdown.innerHTML;
    assert.ok(before);
    s.clock.now += 1000;
    s.app.tick();
    assert.notEqual(s.els.mainCountdown.innerHTML, before);
    await s.app.loadMonthlyData(false);
    assert.match(s.els.monthlyTableBody.innerHTML, /Hesaplama yapılamadı/);
    assert.equal(await s.app.syncNativeSchedule(), false);
    assert.equal(s.sent.length, 1);
    assert.equal(s.sent[0], oldPlan);
  }

  s.app.engine.getMonthlyPrayerTimes = monthly;
  await s.app.loadMonthlyData(false);
  assert.match(s.els.monthlyTableBody.innerHTML, /monthlyRow-today/);
  assert.equal(await s.app.syncNativeSchedule(), true);
  assert.equal(s.sent.length, 2);
});

test('kıble başlatma, sensör ve çizim hataları günlük açılışı ve eşitlemeyi durdurmaz', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  const fail = () => { throw new Error('test pusula hatası'); };
  s.ctx.QiblaCompass = class { constructor() { fail(); } };
  s.ctx.setInterval = () => 0;
  Object.assign(s.app, {
    setupModalA11y() {}, fixRecentLocations() {}, renderCitySelector() {},
    applyHomeMode() {}, applyExtDisplaySettings() {}, openOnboarding() {},
  });
  await s.app.init();
  assert.ok(s.app.currentTimes.ogle);
  assert.ok(s.els.mainCountdown.innerHTML);
  assert.equal(s.els.qiblaSensorBadge.textContent, 'Pusula kullanılamıyor');
  assert.ok(await s.plan());

  s.app.compass = {
    startCompass: fail, stopCompass: fail, resumeCompass: fail, onNativeUpdate: fail, setTargetQibla() {},
  };
  s.app.switchTab('qibla');
  s.app.onNativeCompassUpdate(120, 3, 0, 0);
  s.app.compass.setTargetQibla = fail;
  s.app.onAppResume();
  await s.app.updatePrayers();
  assert.ok(s.app.currentTimes.ogle);
  assert.ok(s.els.mainCountdown.innerHTML);
  assert.equal(await s.app.syncNativeSchedule(), true);
  assert.equal(s.sent.length, 2);
});

test('imsakiye çizim hatasını kendi tablosunda gösterir, günlük DOM ve plan korunur', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  await s.app.updatePrayers();
  await s.app._adjacentRefresh;
  await s.plan();
  const dailyBefore = s.els.mainCountdown.innerHTML;
  const data = await s.app.engine.getMonthlyPrayerTimes(2027, 10, ISTANBUL.lat, ISTANBUL.lon);
  s.app.engine.getMonthlyPrayerTimes = async () => data;
  Object.defineProperty(data.days[0], 'dayOfWeekShort', {
    get() { throw new Error('test çizim hatası'); },
  });
  s.app.monthlyYear = 2027;
  s.app.monthlyMonth = 10;
  await s.app.loadMonthlyData(false);
  assert.match(s.els.monthlyTableBody.innerHTML, /Hesaplama yapılamadı/);
  assert.equal(s.els.mainCountdown.innerHTML, dailyBefore);
  assert.equal(s.sent.length, 1);
});

test('bekleyen alarm planı yeni eşitlemeden sonra Android köprüsüne ulaşmaz', async () => {
  const s = setup({ tz: 'Europe/Istanbul', now: '2027-10-05T10:00:00+03:00' });
  const monthly = s.app.engine.getMonthlyPrayerTimes.bind(s.app.engine);
  let resumeOldMonth;
  s.app.engine.getMonthlyPrayerTimes = (...args) => new Promise(resolve => {
    resumeOldMonth = async () => resolve(await monthly(...args));
  });
  const stale = s.app.syncNativeSchedule();

  s.app.engine.getMonthlyPrayerTimes = monthly;
  s.app.notifMode = 'sessiz';
  assert.equal(await s.app.syncNativeSchedule(), true);
  await resumeOldMonth();
  assert.equal(await stale, false);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].notifMode, 'sessiz');
});
