// "Geri al" (Undo) toast akışları ve konumsuz "Şimdilik önizle" modu regresyon testleri.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

function createHarness({ store = {}, bridge = null } = {}) {
  const els = {};
  const makeEl = (id = '') => {
    const classes = new Set();
    const attrs = new Map();
    return {
      id,
      style: { setProperty() {} },
      dataset: {},
      textContent: '',
      innerHTML: '',
      checked: false,
      offsetWidth: 100,
      children: [],
      appendChild(n) { this.children.push(n); return n; },
      append(...ns) { this.children.push(...ns); },
      setAttribute(k, v) { attrs.set(k, String(v)); this[k] = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); delete this[k]; },
      querySelector: () => null,
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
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
  };

  let timerId = 0;
  const timers = new Map();
  const setTimeoutMock = (fn, ms) => {
    const id = ++timerId;
    timers.set(id, { fn, ms });
    return id;
  };
  const clearTimeoutMock = id => { timers.delete(id); };

  const ls = {
    getItem: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  };

  const ctx = {
    console, Intl, Math, JSON, Promise, Date,
    localStorage: ls,
    navigator: {},
    setTimeout: setTimeoutMock,
    clearTimeout: clearTimeoutMock,
    addEventListener() {},
    document: {
      body: makeEl('body'),
      getElementById: id => (els[id] ||= makeEl(id)),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: tag => makeEl(tag),
      addEventListener() {},
    },
  };
  if (bridge) ctx.AndroidBridge = bridge;
  ctx.window = ctx.self = ctx;

  vm.createContext(ctx);
  for (const file of ['cities.js', 'location-fix.js', 'settings-store.js', 'prayer-engine.js', 'alarm-plan.js', 'app.js']) {
    vm.runInContext(read(`www/js/${file}`), ctx);
  }

  const App = vm.runInContext('TamVaktiApp', ctx);
  App.prototype.init = () => {};
  const app = new App();

  // Varsayılan olarak gizli başlayan modallar/öğeler
  for (const id of ['onboardingModal', 'locationModal', 'monthlyModal', 'settingsModal', 'choiceSheet', 'detailModal', 'previewModeBanner', 'monthlyPreviewBanner', 'toastActionBtn']) {
    ctx.document.getElementById(id).classList.add('hidden');
  }

  // Hızlı sahte aylık veri + ekran çizimi (gerçek ağ çağrısı olmadan)
  const TIMES = { imsak: '05:00', gunes: '06:30', ogle: '13:00', ikindi: '16:15', aksam: '19:00', yatsi: '20:30' };
  app.currentTimes = { ...TIMES };
  app.engine.getCachedPrayerTimes = () => ({ ...TIMES });
  app.engine.calculateTimesOffline = () => ({ ...TIMES });
  app.engine.getPrayerTimes = async () => ({ ...TIMES });
  app.engine.getMonthlyPrayerTimes = async (y, m) => ({
    source: 'aladhan',
    days: Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => ({
      day: i + 1,
      dateStr: `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
      ...TIMES,
    })),
  });
  app.renderDayRibbon = () => {};
  app.updateSolarTransitCurve = () => {};
  app.updateMiladiDate = () => {};
  app.runCompass = () => {};

  return { app, ctx, els, store, timers, App };
}

function flushTimers(timers) {
  for (const [id, entry] of [...timers.entries()]) {
    timers.delete(id);
    entry.fn();
  }
}

// ==========================================
// 1. UNDO (GERİ AL) TESTLERİ
// ==========================================

test('undo (a): ayarları varsayılana sıfırlama tam geri alınır (ayarlar, homeModeHintSeen, localStorage, alarm senkronu)', () => {
  const store = {
    tamvakti_active_location: JSON.stringify({ name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 }),
    tamvakti_home_mode_hint_seen: 'true',
  };
  let syncCalls = 0;
  const { app, els, timers } = createHarness({
    store,
    bridge: { syncSchedule() { syncCalls++; } },
  });

  // Özel ayarlar kur
  app.homeMode = 'focus';
  app.theme = 'amoled';
  app.fontScale = 'xlarge';
  app.reducedMotion = true;
  app.notifMode = 'sessiz';
  app.alertTone = 'kanun';
  app.kerahatAlert = false;
  app.kerahatMinutes = 35;
  app.timeOffsetMin = -3;
  app.toastDurationMs = 2500;
  app.prayerAlerts.ogle = { at: false, before: 15 };
  app.homeModeHintSeen = true;

  // Onay penceresini aç ve "confirm" seç
  app.resetSettingsToDefaults();
  assert.equal(typeof app._choiceOnPick, 'function');
  app._choiceOnPick('confirm');

  // Sıfırlandığını doğrula
  assert.equal(app.homeMode, 'detail');
  assert.equal(app.theme, 'arctic');
  assert.equal(app.fontScale, 'normal');
  assert.equal(app.reducedMotion, false);
  assert.equal(app.notifMode, 'bip');
  assert.equal(app.alertTone, 'telefon');
  assert.equal(app.kerahatAlert, true);
  assert.equal(app.kerahatMinutes, 45);
  assert.equal(app.timeOffsetMin, 0);
  assert.equal(app.prayerAlerts.ogle.at, true);
  assert.equal(app.prayerAlerts.ogle.before, 0);
  assert.equal(app.homeModeHintSeen, false);
  assert.equal(store.tamvakti_home_mode_hint_seen, 'false');

  // Undo toast görünür ve süresi en az 5000ms
  assert.ok(els.appToast.classList.contains('toast-visible'));
  assert.ok(!els.toastActionBtn.classList.contains('hidden'));
  assert.equal(els.toastActionBtn.textContent, 'Geri al');
  const toastTimer = [...timers.values()].find(t => t.ms >= 5000);
  assert.ok(toastTimer, 'undo toast süresi en az 5000 ms olmalı');

  // "Geri al" düğmesine bas
  let stopped = false;
  app.triggerToastAction({ stopPropagation() { stopped = true; }, preventDefault() {} });
  assert.equal(stopped, true);

  // Önceki ayarlar + homeModeHintSeen + localStorage eksiksiz geri yüklendi
  assert.equal(app.homeMode, 'focus');
  assert.equal(app.theme, 'amoled');
  assert.equal(app.fontScale, 'xlarge');
  assert.equal(app.reducedMotion, true);
  assert.equal(app.notifMode, 'sessiz');
  assert.equal(app.alertTone, 'kanun');
  assert.equal(app.kerahatAlert, false);
  assert.equal(app.kerahatMinutes, 35);
  assert.equal(app.timeOffsetMin, -3);
  assert.equal(app.toastDurationMs, 2500);
  assert.deepEqual(plain(app.prayerAlerts.ogle), { at: false, before: 15 });
  assert.equal(app.homeModeHintSeen, true);
  assert.equal(store.tamvakti_home_mode_hint_seen, 'true');
  assert.equal(store.tamvakti_alert_tone, 'kanun');
  assert.equal(JSON.parse(store.tamvakti_prayer_alerts).ogle.before, 15);
  // Geri alma sonrası yeni toast "Geri al" düğmesini gizler
  assert.ok(els.toastActionBtn.classList.contains('hidden'));
  // Alarm senkronizasyonu kuyruğa alınır
  assert.ok(app._syncTimer != null, 'alarm senkronu yeniden zamanlanmalı');
});

test('undo (b): vakit bildirimini açma/kapatma ve vakitten önce uyarısı geri alınır', () => {
  const store = {
    tamvakti_active_location: JSON.stringify({ name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 }),
  };
  let scheduleCount = 0;
  const { app, els } = createHarness({
    store,
    bridge: { syncSchedule() {} },
  });
  const origScheduleSync = app.scheduleSync.bind(app);
  app.scheduleSync = () => { scheduleCount++; return origScheduleSync(); };

  // 1) Öğle vaktinde uyarısını kapat -> geri al
  app._detailKey = 'ogle';
  assert.equal(app.prayerAlerts.ogle.at, true);
  app.setPrayerAlertAt(false);
  assert.equal(app.prayerAlerts.ogle.at, false);
  assert.equal(JSON.parse(store.tamvakti_prayer_alerts).ogle.at, false);
  assert.equal(scheduleCount, 1);
  assert.ok(!els.toastActionBtn.classList.contains('hidden'));

  app.triggerToastAction();
  assert.equal(app.prayerAlerts.ogle.at, true);
  assert.equal(JSON.parse(store.tamvakti_prayer_alerts).ogle.at, true);
  assert.equal(scheduleCount, 2);

  // 2) Güneş vaktinde uyarısını aç -> geri al
  app._detailKey = 'gunes';
  assert.equal(app.prayerAlerts.gunes.at, false);
  app.setPrayerAlertAt(true);
  assert.equal(app.prayerAlerts.gunes.at, true);
  app.triggerToastAction();
  assert.equal(app.prayerAlerts.gunes.at, false);

  // 3) İkindi vakitten önce uyarısını 15 dk yap -> geri al
  app._detailKey = 'ikindi';
  app.openBeforeSheet();
  app._choiceOnPick(15);
  assert.equal(app.prayerAlerts.ikindi.before, 15);
  assert.equal(JSON.parse(store.tamvakti_prayer_alerts).ikindi.before, 15);
  app.triggerToastAction();
  assert.equal(app.prayerAlerts.ikindi.before, 0);
  assert.equal(JSON.parse(store.tamvakti_prayer_alerts).ikindi.before, 0);
});

test('undo (c): elle veya GPS ile gerçek konum değişimi geri alınır; ilk konumda undo açılmaz', () => {
  const initialLoc = { name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 };
  const store = {
    tamvakti_active_location: JSON.stringify(initialLoc),
    tamvakti_recent_locations: JSON.stringify([initialLoc]),
    tamvakti_auto_location: 'false',
  };
  let scheduleCount = 0;
  const { app, els } = createHarness({
    store,
    bridge: { syncSchedule() {} },
  });
  const origScheduleSync = app.scheduleSync.bind(app);
  app.scheduleSync = () => { scheduleCount++; return origScheduleSync(); };

  // Elle Konya/Ilgın -> Ankara/Çankaya
  app.selectLocation('Ankara/Çankaya', 39.9179, 32.8627, false);
  assert.equal(app.currentLocation.name, 'Ankara/Çankaya');
  assert.equal(els.headerCityName.textContent, 'Çankaya');
  assert.equal(els.settingsLocationDesc.textContent, 'Ankara / Çankaya');
  assert.ok(!els.toastActionBtn.classList.contains('hidden'));
  assert.ok(scheduleCount >= 1);

  const countBeforeUndo = scheduleCount;
  app.triggerToastAction();

  assert.deepEqual(plain(app.currentLocation), initialLoc);
  assert.deepEqual(JSON.parse(store.tamvakti_active_location), initialLoc);
  assert.deepEqual(JSON.parse(store.tamvakti_recent_locations), [initialLoc]);
  assert.equal(els.headerCityName.textContent, 'Ilgın');
  assert.equal(els.settingsLocationDesc.textContent, 'Konya / Ilgın');
  assert.equal(app.autoLocation, false);
  assert.ok(scheduleCount > countBeforeUndo, 'konum geri alınınca alarm senkronu tekrar çağrılmalı');

  // GPS ile değişim (auto=true + autoLocation=true olur) -> undo eski konumu ve autoLocation=false'u geri yükler
  app.selectLocation('İstanbul/Kadıköy', 40.9788, 29.0827, true);
  app.setAutoLocation(true, true);
  assert.equal(app.autoLocation, true);
  app.triggerToastAction();
  assert.deepEqual(plain(app.currentLocation), initialLoc);
  assert.equal(app.autoLocation, false);
  assert.equal(store.tamvakti_auto_location, 'false');

  // Boş/örnek konumdan ilk gerçek konuma geçişte geri al sunulmaz
  const fresh = createHarness({ store: {} });
  fresh.app.enterPreviewMode();
  fresh.app.selectLocation('Ankara/Çankaya', 39.9179, 32.8627, false);
  assert.ok(fresh.els.toastActionBtn.classList.contains('hidden'), 'örnek konumdan ilk gerçek konuma geçişte undo açılmamalı');
});

test('undo zamanlayıcı & ardışık toast güvenliği: yeni toast eski undo eylemini geçersiz kılar, süre dolunca ve çift tıkta çalışmaz', () => {
  const { app, els, timers } = createHarness({ store: {} });
  let countA = 0;
  let countB = 0;

  // 1) Undo A -> normal toast geldiğinde A iptal olur
  app.showUndoToast('İşlem A', () => { countA++; });
  assert.ok(!els.toastActionBtn.classList.contains('hidden'));
  app.showToast('Bilgi mesajı', 'ℹ️');
  assert.ok(els.toastActionBtn.classList.contains('hidden'));
  app.triggerToastAction();
  assert.equal(countA, 0);

  // 2) Undo A -> Undo B geldiğinde yalnızca B çalışır ve çift tıklamada tek kez çağrılır
  app.showUndoToast('İşlem A', () => { countA++; });
  app.showUndoToast('İşlem B', () => { countB++; });
  app.triggerToastAction();
  app.triggerToastAction();
  assert.equal(countA, 0);
  assert.equal(countB, 1);

  // 3) Süre dolup toast kapandığında undo çalışmaz
  let countC = 0;
  app.showUndoToast('İşlem C', () => { countC++; });
  flushTimers(timers);
  assert.ok(els.toastActionBtn.classList.contains('hidden'));
  app.triggerToastAction();
  assert.equal(countC, 0);

  // 4) Normal toast varsayılan toastDurationMs'i korur, undo toast >= 5000ms kullanır
  app.toastDurationMs = 3000;
  timers.clear();
  app.showToast('Normal');
  assert.equal([...timers.values()][0].ms, 3000);
  timers.clear();
  app.showUndoToast('Geri alınabilir', () => {});
  assert.equal([...timers.values()][0].ms, 5000);
  app.toastDurationMs = 6000;
  timers.clear();
  app.showUndoToast('Uzun geri alınabilir', () => {});
  assert.equal([...timers.values()][0].ms, 6000);
});

// ==========================================
// 2. "ŞİMDİLİK ÖNİZLE" VE ALARM GÜVENLİĞİ TESTLERİ
// ==========================================

test('önizleme: konumsuz kurulumda doğrulanmış cities.js ilçesi açılır, rozet görünür, HİÇBİR alarm/bildirim kurulmaz', async () => {
  const nativeCalls = [];
  const bridge = {
    syncSchedule: json => nativeCalls.push(['syncSchedule', json]),
    updatePrayerNotification: (...a) => nativeCalls.push(['updatePrayerNotification', a]),
    cancelPrayerNotification: () => nativeCalls.push(['cancelPrayerNotification']),
    requestNotificationPermission: () => nativeCalls.push(['requestNotificationPermission']),
    getScheduleInfo: () => JSON.stringify({ count: 0 }),
  };
  const store = {};
  const { app, ctx, els, timers } = createHarness({ store, bridge });

  // Sihirbaz açık, konum yok
  app.openOnboarding(1);
  assert.equal(els.onboardingSkipBtn.textContent, 'Şimdilik önizle');
  assert.ok(!els.onboardingWelcomePreviewBtn.classList.contains('hidden'));
  assert.ok(!els.onboardingLocPreviewBtn.classList.contains('hidden'));

  // skipOnboarding() -> önizleme moduna geçer
  app.skipOnboarding();
  assert.equal(app.isPreviewMode(), true);
  assert.equal(app.hasChosenLocation(), false);
  assert.equal(store.tamvakti_active_location, undefined, 'örnek konum active_location olarak kaydedilmemeli');
  assert.equal(store.tamvakti_onboarding_completed, undefined, 'önizleme kurulumu tamamlandı saymamalı');

  // Doğrulanmış cities.js kaydıyla birebir eşleşir (İstanbul/Kadıköy)
  const cities = vm.runInContext('TURKEY_CITIES', ctx);
  const istanbul = cities.find(c => c.name === 'İstanbul');
  const kadikoy = istanbul.districts.find(d => d.name === 'Kadıköy');
  assert.equal(app.currentLocation.name, 'İstanbul/Kadıköy');
  assert.equal(app.currentLocation.lat, kadikoy.lat);
  assert.equal(app.currentLocation.lon, kadikoy.lon);
  assert.equal(app.currentLocation.isPreview, true);
  assert.equal(app.currentLocation.isPlaceholder, true);

  // Önizleme rozeti görünür
  assert.ok(!els.previewModeBanner.classList.contains('hidden'));
  assert.equal(els.previewBannerText.textContent, 'Örnek konum — alarm kurulmadı');
  assert.equal(els.headerCityName.textContent, 'Kadıköy');

  // Ana ekran, ayar değişiklikleri, alarm yenileme, geri alma hiçbiri native köprüye alarm/bildirim göndermemeli
  await app.updatePrayers();
  app.evaluateCurrentPrayer();
  app.setOngoingNotifSetting(false);
  app.setOngoingNotifSetting(true);
  app._detailKey = 'ogle';
  app.setPrayerAlertAt(false);
  app.triggerToastAction();
  app.scheduleSync();
  const synced = await app.syncNativeSchedule();
  await app.resyncAlarms();
  flushTimers(timers);

  assert.equal(synced, false);
  assert.deepEqual(nativeCalls, [], `önizlemede native alarm/bildirim çağrısı gitmemeli: ${JSON.stringify(nativeCalls)}`);
});

test('önizleme -> gerçek konum: konum seçilince önizleme kapanır, rozet gizlenir ve alarm senkronu çalışır', async () => {
  const syncedPlans = [];
  const bridge = {
    syncSchedule: json => syncedPlans.push(JSON.parse(json)),
    updatePrayerNotification() {},
  };
  const store = {};
  const { app, els, timers } = createHarness({ store, bridge });

  app.openOnboarding(1);
  app.enterPreviewMode();
  assert.equal(app.isPreviewMode(), true);
  assert.ok(!els.previewModeBanner.classList.contains('hidden'));

  // Kullanıcı gerçek konum seçer
  app.selectLocation('Ankara/Çankaya', 39.9179, 32.8627, false);

  assert.equal(app.isPreviewMode(), false);
  assert.equal(app.hasChosenLocation(), true);
  assert.ok(els.previewModeBanner.classList.contains('hidden'));
  assert.ok(els.monthlyPreviewBanner.classList.contains('hidden'));
  assert.equal(store.tamvakti_onboarding_completed, 'true');
  assert.equal(JSON.parse(store.tamvakti_active_location).name, 'Ankara/Çankaya');

  // Alarm planı senkronize olur
  const ok = await app.syncNativeSchedule();
  assert.equal(ok, true);
  assert.equal(syncedPlans.length, 1);
  assert.equal(syncedPlans[0].city, 'Çankaya');
  assert.ok(syncedPlans[0].events.length > 0);
  timers.clear();
});

test('mevcut gerçek konumu olan kullanıcıda önizleme devreye girmez ve mevcut konum/alarm korunur', async () => {
  const realLoc = { name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 };
  const store = {
    tamvakti_active_location: JSON.stringify(realLoc),
    tamvakti_onboarding_completed: 'true',
    tamvakti_onboarding_version: '2',
  };
  let synced = 0;
  const bridge = {
    syncSchedule: () => { synced++; },
  };
  const { app, els } = createHarness({ store, bridge });

  // Ayarlar > Kurulumu yeniden başlat
  app.openOnboarding(1);
  assert.equal(els.onboardingSkipBtn.textContent, 'Atla');
  assert.ok(els.onboardingWelcomePreviewBtn.classList.contains('hidden'));
  assert.ok(els.onboardingLocPreviewBtn.classList.contains('hidden'));

  // skipOnboarding veya doğrudan enterPreviewMode çağrılsa bile gerçek konum bozulmaz
  app.skipOnboarding();
  assert.equal(app.isPreviewMode(), false);
  assert.deepEqual(plain(app.currentLocation), realLoc);
  assert.ok(els.previewModeBanner.classList.contains('hidden'));

  const previewResult = app.enterPreviewMode();
  assert.equal(previewResult, false);
  assert.deepEqual(plain(app.currentLocation), realLoc);
  assert.equal(await app.syncNativeSchedule(), true);
  assert.equal(synced, 1);
});

// ==========================================
// 3. ERİŞİLEBİLİRLİK VE DOKUNMA ALANI DENETİMİ
// ==========================================

test('erişilebilirlik: undo düğmesi, önizleme çubuğu ve onboarding önizleme düğmeleri dokunma alanı + ARIA kurallarına uyar', () => {
  const html = read('www/index.html');

  // Toast aria-live + undo düğmesi touch-target + aria-label
  const toastTag = html.match(/<div id="appToast"[^>]*>/);
  assert.ok(toastTag && /aria-live="polite"/.test(toastTag[0]), 'appToast aria-live="polite" korumalı');
  const undoBtn = html.match(/<button id="toastActionBtn"[^>]*>/);
  assert.ok(undoBtn, 'toastActionBtn bulunamadı');
  assert.match(undoBtn[0], /\btouch-target\b/, 'toastActionBtn .touch-target sınıfına sahip olmalı');
  assert.match(undoBtn[0], /aria-label="[^"]+"/, 'toastActionBtn aria-label içermeli');

  // Önizleme çubuğu ve "Konumumu seç" düğmesi
  const banner = html.match(/<div id="previewModeBanner"[^>]*>/);
  assert.ok(banner && /role="region"/.test(banner[0]) && /aria-label="[^"]+"/.test(banner[0]), 'previewModeBanner region + aria-label içermeli');
  assert.match(html, /Örnek konum — alarm kurulmadı/);
  const selectBtn = html.match(/<button id="previewSelectLocationBtn"[^>]*>/);
  assert.ok(selectBtn, 'previewSelectLocationBtn bulunamadı');
  assert.match(selectBtn[0], /\btouch-target\b/, 'previewSelectLocationBtn .touch-target sınıfına sahip olmalı');
  assert.match(selectBtn[0], /aria-label="[^"]+"/, 'previewSelectLocationBtn aria-label içermeli');

  // Onboarding önizleme düğmeleri min-h-[44px] + aria-label
  for (const id of ['onboardingWelcomePreviewBtn', 'onboardingLocPreviewBtn']) {
    const btn = html.match(new RegExp(`<button id="${id}"[^>]*>`));
    assert.ok(btn, `${id} bulunamadı`);
    assert.match(btn[0], /min-h-\[44px\]/, `${id} en az 44px dokunma yüksekliğine sahip olmalı`);
    assert.match(btn[0], /aria-label="[^"]+"/, `${id} aria-label içermeli`);
  }
});
