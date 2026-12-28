const assert = require('node:assert/strict');
const { gen, property } = require('@anomaly/tear/pbt');
const { propTest } = require('@anomaly/tear/pbt/node');
const {
  createDefaults,
  sanitizeSettings,
  exportBackupJson,
  parseBackupJson,
} = require('../www/js/settings-store.js');

const DEF = createDefaults();
const ALL_KEYS = Object.keys(DEF).sort();
const PRAYER_KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];

const VALID_TONES = new Set([
  'telefon', 'cagri', 'billur', 'seher', 'damla', 'sabahcani',
  'sudamlasi', 'neynefesi', 'udteli', 'kanun', 'akor',
]);
const VALID_NOTIF_MODES = new Set(['bip', 'sessiz']);
const VALID_HOME_MODES = new Set(['detail', 'focus']);
const VALID_THEMES = new Set(['arctic', 'amoled']);
const VALID_FONT_SCALES = new Set(['small', 'normal', 'large', 'xlarge']);

const BOOL_KEYS = [
  'ongoingNotifEnabled', 'autoSilent', 'autoLocation', 'reducedMotion',
  'kerahatAlert', 'fullScreenAlert', 'showSeconds', 'showHijriDate',
  'showSolarArc', 'autoUpdateCheck', 'permReminderHint', 'showHomeModeHint',
  'onlineGeocode',
];

const INT_RANGES = {
  timeOffsetMin: [-15, 15],
  silentDurationMin: [10, 90],
  fridaySilentDurationMin: [20, 120],
  kerahatMinutes: [20, 60],
  toastDurationMs: [1500, 8000],
  autoLocationIntervalMin: [1, 120],
  updateDismissHours: [1, 168],
  updateCheckTimeoutSec: [2, 30],
  geocodeTimeoutSec: [1, 10],
  scheduleHorizonDays: [7, 30],
  scheduleSyncDelayMs: [200, 3000],
  fullScreenKeepScreenSec: [10, 300],
  fullScreenAutoCloseMin: [1, 30],
};

// Mix of valid values, numeric edge values (-0, -0.4, NaN, Infinity, out-of-range), strings, booleans, nullish, arrays, objects
const dirtyValueGen = gen.oneOf(
  gen.bool(),
  gen.int({ min: -500, max: 10000 }),
  gen.constantFrom(
    null, undefined, '', '   ', '0', '-0', '-0.4', '15.6', 'abc', 'light', 'ezan',
    'arctic', 'amoled', 'detail', 'focus', 'bip', 'sessiz', 'small', 'normal', 'large', 'xlarge',
    'telefon', 'neynefesi', 'kanun', 'diyanet', 'mwl', '   mwl   ', 'x'.repeat(50),
    -0, -0.4, -0.01, 0.04, 0.05, 2.26, NaN, Infinity, -Infinity, [], [1], {}, { nested: true },
  ),
);

const dirtyPrayerAlertGen = gen.oneOf(
  gen.constantFrom(null, undefined, 'bad', 42, []),
  gen.record({
    at: dirtyValueGen,
    before: dirtyValueGen,
  }),
);

const dirtySettingsRecordGen = gen.record({
  ongoingNotifEnabled: dirtyValueGen,
  autoSilent: dirtyValueGen,
  autoLocation: dirtyValueGen,
  homeMode: dirtyValueGen,
  theme: dirtyValueGen,
  fontScale: dirtyValueGen,
  reducedMotion: dirtyValueGen,
  notifMode: dirtyValueGen,
  kerahatAlert: dirtyValueGen,
  fullScreenAlert: dirtyValueGen,
  alertTone: dirtyValueGen,
  calcMethodPref: dirtyValueGen,
  timeOffsetMin: dirtyValueGen,
  silentDurationMin: dirtyValueGen,
  fridaySilentDurationMin: dirtyValueGen,
  kerahatMinutes: dirtyValueGen,
  showSeconds: dirtyValueGen,
  showHijriDate: dirtyValueGen,
  showSolarArc: dirtyValueGen,
  autoUpdateCheck: dirtyValueGen,
  permReminderHint: dirtyValueGen,
  showHomeModeHint: dirtyValueGen,
  toastDurationMs: dirtyValueGen,
  onlineGeocode: dirtyValueGen,
  autoLocationIntervalMin: dirtyValueGen,
  autoLocationHysteresisKm: dirtyValueGen,
  updateDismissHours: dirtyValueGen,
  updateCheckTimeoutSec: dirtyValueGen,
  geocodeTimeoutSec: dirtyValueGen,
  scheduleHorizonDays: dirtyValueGen,
  scheduleSyncDelayMs: dirtyValueGen,
  fullScreenKeepScreenSec: dirtyValueGen,
  fullScreenAutoCloseMin: dirtyValueGen,
  prayerAlerts: gen.oneOf(
    gen.constantFrom(null, undefined, 'bad', [], 123),
    gen.record({
      imsak: dirtyPrayerAlertGen,
      gunes: dirtyPrayerAlertGen,
      ogle: dirtyPrayerAlertGen,
      ikindi: dirtyPrayerAlertGen,
      aksam: dirtyPrayerAlertGen,
      yatsi: dirtyPrayerAlertGen,
    }),
  ),
});

const dirtySettingsGen = gen.oneOf(
  dirtySettingsRecordGen,
  gen.constantFrom(null, undefined, '', 0, false, [], { extraKey: 123, theme: 'light' }),
);

const locationGen = gen.oneOf(
  gen.constantFrom(null, undefined),
  gen.record({
    name: gen.constantFrom('', '   ', 'İstanbul/Fatih', '  Ankara/Çankaya  ', 'A'.repeat(100)),
    lat: gen.oneOf(
      gen.int({ min: -120, max: 120 }),
      gen.constantFrom(-90, 0, 41.0082, 90, 90.1, -90.1, NaN, Infinity, '41.0', null),
    ),
    lon: gen.oneOf(
      gen.int({ min: -200, max: 200 }),
      gen.constantFrom(-180, 0, 28.9784, 180, 180.1, -180.1, NaN, -Infinity, '29.0', null),
    ),
    isPlaceholder: gen.constantFrom(false, true, undefined),
  }),
);

function assertValidSanitizedShape(out) {
  assert.deepEqual(Object.keys(out).sort(), ALL_KEYS, 'sanitized output must have exact 34 keys');
  for (const k of BOOL_KEYS) {
    assert.equal(typeof out[k], 'boolean', `${k} must be boolean`);
  }
  assert.ok(VALID_HOME_MODES.has(out.homeMode), `invalid homeMode: ${out.homeMode}`);
  assert.ok(VALID_THEMES.has(out.theme), `invalid theme: ${out.theme}`);
  assert.ok(VALID_FONT_SCALES.has(out.fontScale), `invalid fontScale: ${out.fontScale}`);
  assert.ok(VALID_NOTIF_MODES.has(out.notifMode), `invalid notifMode: ${out.notifMode}`);
  assert.ok(VALID_TONES.has(out.alertTone), `invalid alertTone: ${out.alertTone}`);
  assert.equal(typeof out.calcMethodPref, 'string');
  assert.ok(out.calcMethodPref.length >= 1 && out.calcMethodPref.length <= 32, 'calcMethodPref length must be 1..32');
  assert.equal(out.calcMethodPref, out.calcMethodPref.trim(), 'calcMethodPref must be trimmed');

  for (const [k, [min, max]] of Object.entries(INT_RANGES)) {
    assert.ok(Number.isInteger(out[k]), `${k} must be an integer, got ${out[k]}`);
    assert.ok(!Object.is(out[k], -0), `${k} must not leak -0`);
    assert.ok(out[k] >= min && out[k] <= max, `${k}=${out[k]} out of [${min}, ${max}]`);
  }
  assert.ok(Number.isFinite(out.autoLocationHysteresisKm), 'autoLocationHysteresisKm must be finite');
  assert.ok(
    out.autoLocationHysteresisKm >= 0 && out.autoLocationHysteresisKm <= 10,
    `autoLocationHysteresisKm=${out.autoLocationHysteresisKm} out of [0, 10]`,
  );

  assert.deepEqual(Object.keys(out.prayerAlerts).sort(), PRAYER_KEYS.slice().sort());
  for (const k of PRAYER_KEYS) {
    const a = out.prayerAlerts[k];
    assert.equal(typeof a.at, 'boolean', `prayerAlerts.${k}.at must be boolean`);
    assert.ok(Number.isInteger(a.before) && a.before >= 0 && a.before <= 60, `prayerAlerts.${k}.before=${a.before}`);
  }
}

propTest(
  'sanitizeSettings is total, bounded, and idempotent over arbitrary dirty and nested inputs',
  property(dirtySettingsGen, (raw, cx) => {
    cx.collect(raw && typeof raw === 'object' && !Array.isArray(raw) ? 'object-input' : 'non-object-input');
    const once = sanitizeSettings(raw);
    assertValidSanitizedShape(once);
    const twice = sanitizeSettings(once);
    assert.deepEqual(twice, once, 'sanitizeSettings(sanitizeSettings(x)) must equal sanitizeSettings(x)');
  }),
);

propTest(
  'exportBackupJson and parseBackupJson round-trip sanitized settings and validate locations safely',
  property(dirtySettingsGen, locationGen, gen.constantFrom('', 'v2.18.0', null), (rawSettings, rawLoc, version, cx) => {
    const sanitized = sanitizeSettings(rawSettings);
    const json = exportBackupJson(rawSettings, rawLoc, version);
    assert.equal(typeof json, 'string');

    const parsed = parseBackupJson(json);
    assert.notEqual(parsed, null, 'exported backup JSON must always parse back');
    // Artık -0 normalizasyonu üretimde yapılıyor: JSON gidiş-dönüşü olmadan katı eşitlik.
    assert.deepEqual(parsed.settings, sanitized, 'parsed.settings must strictly match sanitizeSettings(rawSettings)');

    const locValid = !!(
      rawLoc &&
      !rawLoc.isPlaceholder &&
      typeof rawLoc.lat === 'number' && Number.isFinite(rawLoc.lat) && rawLoc.lat >= -90 && rawLoc.lat <= 90 &&
      typeof rawLoc.lon === 'number' && Number.isFinite(rawLoc.lon) && rawLoc.lon >= -180 && rawLoc.lon <= 180 &&
      String(rawLoc.name || '').trim().length > 0
    );
    cx.collect(locValid ? 'valid-location' : 'dropped-location');

    if (locValid) {
      assert.deepEqual(parsed.location, {
        name: String(rawLoc.name).trim().slice(0, 80),
        lat: rawLoc.lat,
        lon: rawLoc.lon,
      });
    } else {
      assert.equal(parsed.location, null, 'invalid or placeholder location must parse as null');
    }

    // Second export/parse pass must be completely idempotent
    const reparsed = parseBackupJson(exportBackupJson(parsed.settings, parsed.location, version));
    assert.deepEqual(reparsed, parsed, 'second backup export/parse round-trip must be idempotent');
  }),
);

const malformedBackupGen = gen.oneOf(
  gen.string({ maxLength: 40 }),
  gen.constantFrom(
    '', 'null', '[]', '123', '"str"', '{}',
    JSON.stringify({ format: 'wrong', settings: {} }),
    JSON.stringify({ format: 'tam-vakti-settings' }),
    JSON.stringify({ format: 'tam-vakti-settings', settings: null }),
    JSON.stringify({ format: 'tam-vakti-settings', settings: [] }),
    JSON.stringify({ format: 'tam-vakti-settings', settings: 'bad' }),
  ),
);

propTest(
  'parseBackupJson rejects malformed strings and invalid envelope shapes without throwing',
  property(malformedBackupGen, (raw) => {
    assert.equal(parseBackupJson(raw), null);
  }),
);
