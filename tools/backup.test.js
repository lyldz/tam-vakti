// JSON dışa/içe aktarma: kapsam, gerçek app.js ile gidiş-dönüş ve Android dosya seçici güvenceleri.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const JS = fs.readdirSync(path.join(ROOT, 'www/js')).map(f => read(`www/js/${f}`)).join('\n');

// Yedeğe giren kayıtlar (ayar ya da seçili konum).
const BACKED_UP = [
  'active_location', 'alert_tone', 'auto_location', 'auto_silent', 'calc_method', 'ext_settings',
  'font_scale', 'fullscreen_alert', 'home_mode', 'kerahat_alert', 'notif_mode', 'ongoing_notif',
  'prayer_alerts', 'reduced_motion', 'theme', 'time_offset',
];
// Bilerek dışarıda: cihaza özgü durum, geçmiş, önbellek ve yalnızca okunan eski anahtarlar.
const NOT_BACKED_UP = [
  'home_mode_hint_seen', 'onboarding_completed', 'onboarding_version', 'recent_locations',
  'update_dismissed', 'update_info', 'reminder_min', 'sound_settings',
  'v2_', 'v3_', 'monthly_v2_', 'monthly_v3_',
];

test('koddaki her tamvakti_ anahtarı yedek kapsamında sınıflandırılmış', () => {
  const used = [...new Set(JS.match(/(?<=["'`]tamvakti_)[a-z0-9_]+/g))].sort();
  assert.deepEqual(used, [...BACKED_UP, ...NOT_BACKED_UP].sort());
});

// Gerçek app.js; yalnızca ekran ve ağ tarafı susturulur.
function boot(store) {
  const element = () => ({ classList: { toggle() {}, add() {}, remove() {} }, style: {} });
  const ctx = {
    console, Intl,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { addEventListener() {}, getElementById: element },
    addEventListener() {}, setTimeout() {}, navigator: {},
  };
  ctx.window = ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ['cities.js', 'location-fix.js', 'settings-store.js', 'prayer-engine.js', 'app.js']) {
    vm.runInContext(read(`www/js/${f}`), ctx);
  }
  const App = vm.runInContext('TamVaktiApp', ctx);
  for (const m of ['init', 'applyHomeMode', 'updateSettingsLabels', 'updatePrayers', 'scheduleSync', 'showToast']) {
    App.prototype[m] = () => {};
  }
  return { ctx, App, app: new App() };
}

const plain = v => JSON.parse(JSON.stringify(v));

test('varsayılan dışındaki her ayar yedekle yeni kuruluma taşınır ve yeniden açılışta korunur', () => {
  const source = boot({});
  const def = source.ctx.TamVaktiSettings.createDefaults();
  const changed = {
    ongoingNotifEnabled: false, autoSilent: false, autoLocation: true, homeMode: 'focus',
    theme: 'amoled', fontScale: 'xlarge', reducedMotion: true, notifMode: 'sessiz',
    kerahatAlert: false, fullScreenAlert: true, alertTone: 'kanun', calcMethodPref: 'mwl', timeOffsetMin: -4,
    prayerAlerts: Object.fromEntries(Object.keys(def.prayerAlerts).map(k => [k, { at: k === 'gunes', before: 7 }])),
    silentDurationMin: 45, fridaySilentDurationMin: 90, kerahatMinutes: 40, showSeconds: false,
    showHijriDate: false, showSolarArc: false, autoUpdateCheck: false, permReminderHint: false,
    showHomeModeHint: false, toastDurationMs: 6000, onlineGeocode: false, autoLocationIntervalMin: 60,
    autoLocationHysteresisKm: 2.5, updateDismissHours: 72, updateCheckTimeoutSec: 10, geocodeTimeoutSec: 5,
    scheduleHorizonDays: 14, scheduleSyncDelayMs: 1200, fullScreenKeepScreenSec: 120, fullScreenAutoCloseMin: 10,
  };
  assert.deepEqual(Object.keys(changed).sort(), Object.keys(def).sort(), 'yeni ayarı bu teste ekleyin');
  for (const k of Object.keys(def)) assert.notDeepEqual(changed[k], plain(def[k]), `${k} varsayılanla aynı`);

  Object.assign(source.app, changed);
  source.app.currentLocation = { name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 };
  let json;
  source.ctx.AndroidBridge = { exportBackupJson: (_name, text) => { json = text; } };
  source.app.exportSettingsBackup();

  const store = {};
  boot(store).app.importSettingsBackupText(json);
  const reopened = boot(store).app;
  assert.deepEqual(plain(reopened.getAllSettingsSnapshot()), changed);
  assert.deepEqual(plain(reopened.currentLocation), { name: 'Konya/Ilgın', lat: 38.2795, lon: 31.9133 });
});

test('uygulamadaki her bildirim sesi yedekten geri gelir', () => {
  const { ctx, App } = boot({});
  for (const { id } of App.TONES) assert.equal(ctx.TamVaktiSettings.sanitizeSettings({ alertTone: id }).alertTone, id);
});

const kotlin = read('android/app/src/main/java/com/tamvakti/app/MainActivity.kt');

test('dosya seçici açıkken süreç kapanırsa bekleyen yedek saklanıp geri yüklenir', () => {
  assert.match(kotlin, /override fun onSaveInstanceState[\s\S]{0,300}putString\(STATE_PENDING_EXPORT, pendingExportJson\)/);
  assert.match(kotlin, /pendingExportJson = savedInstanceState\?\.getString\(STATE_PENDING_EXPORT\)/);
});

test('var olan yedeğin üzerine yazarken eski içerik kesilir', () => {
  assert.match(kotlin, /openOutputStream\(uri, "wt"\)/);
});

test('yedek sonucu sayfa yüklenmeden sayfaya gönderilmez', () => {
  const launchers = kotlin.slice(kotlin.indexOf('private val createBackupLauncher'), kotlin.indexOf('// Native Pusula'));
  assert.doesNotMatch(launchers, /webView\.evaluateJavascript/);
  assert.match(launchers, /page\.run/);
  assert.match(kotlin, /override fun onPageFinished[\s\S]{0,200}page\.ready\(\)/);
});
