const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { gen, property } = require('@anomaly/tear/pbt');
const { propTest } = require('@anomaly/tear/pbt/node');

function loadPrayerEngineModule() {
  const code = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'prayer-engine.js'), 'utf8');
  const ctx = {
    console, Math, Date, Intl, Number, String, Array, Object, Map,
    isNaN, parseInt, parseFloat,
  };
  vm.createContext(ctx);
  vm.runInContext(
    code + '\n;this.__exports = { PrayerEngine, CALC_METHODS, hasValidPrayerTimes, _convertTimeToDevice, _zonedWallTimeToInstant, _zoneTimeParts, _resolveTimeZone };',
    ctx,
  );
  return ctx.__exports;
}

const {
  PrayerEngine,
  CALC_METHODS,
  hasValidPrayerTimes,
  _convertTimeToDevice,
  _zonedWallTimeToInstant,
  _zoneTimeParts,
} = loadPrayerEngineModule();

const PRAYER_KEYS = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];
const METHOD_KEYS = Object.keys(CALC_METHODS);

const HHMM_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toMin(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

const offlineSpecGen = gen.record({
  method: gen.constantFrom(...METHOD_KEYS),
  // Kutuplar dahil: |lat| >= 66.5 (Arctic/Antarctic) kış dönencesi ve kutup gecesi/gündüzü
  // sıralama düzeltmeleri bu aralıkta doğrulanır.
  lat: gen.oneOf(
    gen.constantFrom(-75, -68, -67, -66.5, -66, -65, -55, -34, 0, 21, 41, 49, 59, 64, 65, 66, 66.5, 67, 68, 75),
    gen.int({ min: -75, max: 75 }),
  ),
  lon: gen.oneOf(
    gen.constantFrom(-180, -74, 0, 18, 29, 40, 104, 151, 180),
    gen.int({ min: -180, max: 180 }),
  ),
  dayOfYear: gen.oneOf(
    gen.constantFrom(0, 79, 87, 171, 172, 265, 297, 354, 355, 364),
    gen.int({ min: 0, max: 364 }),
  ),
  tzDelta: gen.int({ min: -2, max: 2 }),
});

propTest(
  'calculateTimesOffline and referenceInstants stay valid and strictly ordered across latitudes, dates, and methods',
  property(offlineSpecGen, (spec, cx) => {
    const engine = new PrayerEngine();
    engine.setMethod(spec.method);

    const date = new Date(2026, 0, 1 + spec.dayOfYear, 12, 0, 0);
    const solarTz = Math.round(spec.lon / 15);
    const tz = Math.max(-12, Math.min(14, solarTz + spec.tzDelta));

    cx.collect(Math.abs(spec.lat) >= 66.5 ? 'polar-latitude' : Math.abs(spec.lat) >= 49 ? 'high-latitude' : 'standard-latitude');
    cx.collect(`method:${spec.method}`);

    const times = engine.calculateTimesOffline(date, spec.lat, spec.lon, tz);
    assert.equal(times.date, fmtDate(date), 'offline result date must match input date');
    assert.equal(times.source, 'offline-astronomical');
    assert.ok(hasValidPrayerTimes(times), `all 6 prayer times must be valid HH:MM: ${JSON.stringify(times)}`);

    // Continuous UTC instants must stay strictly ordered (independent of 24h midnight wrap)
    const ref = engine.referenceInstants(date, spec.lat, spec.lon);
    for (let i = 0; i < PRAYER_KEYS.length; i++) {
      const k = PRAYER_KEYS[i];
      assert.ok(Number.isSafeInteger(ref[k]), `referenceInstant(${k}) must be a safe integer`);
      if (i > 0) {
        const prev = PRAYER_KEYS[i - 1];
        assert.ok(
          ref[k] > ref[prev],
          `referenceInstants must be strictly increasing (${prev}=${ref[prev]} < ${k}=${ref[k]}) for ${spec.method} lat=${spec.lat} lon=${spec.lon} date=${times.date}`,
        );
      }
    }

    if (spec.method === 'makkah') {
      assert.equal(ref.yatsi - ref.aksam, 90 * 60000, 'makkah yatsi must be exactly 90 minutes after aksam');
    }

    // In device timezone mode, instantOf must recover the exact reference instant for each prayer
    const deviceTimes = engine.calculateTimesOffline(date, spec.lat, spec.lon);
    assert.ok(hasValidPrayerTimes(deviceTimes), 'device-timezone offline times must be valid HH:MM');
    for (const k of PRAYER_KEYS) {
      const resolved = engine.instantOf(date, k, deviceTimes[k], spec.lat, spec.lon);
      assert.ok(resolved instanceof Date && Number.isFinite(resolved.getTime()), `instantOf(${k}) must return a valid Date`);
      assert.equal(
        resolved.getTime(),
        ref[k],
        `instantOf(${k}, ${deviceTimes[k]}) must match referenceInstants for ${spec.method} lat=${spec.lat} lon=${spec.lon} date=${times.date}`,
      );
    }

    // Near solar meridian at non-polar latitudes, formatted HH:MM must match the continuous local
    // timeline. A prayer can legitimately wrap across midnight there (e.g. Diyanet imsak=23:59
    // on the previous day at 49°N in early July), so wall-clock HH:MM is only compared within
    // the same calendar day.
    if (spec.tzDelta === 0 && Math.abs(spec.lat) <= 55) {
      const dayStart = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
      const localMins = PRAYER_KEYS.map((k) => Math.round((ref[k] - dayStart) / 60000) + tz * 60);
      const mins = PRAYER_KEYS.map((k) => toMin(times[k]));
      for (let i = 0; i < PRAYER_KEYS.length; i++) {
        const expected = ((localMins[i] % 1440) + 1440) % 1440;
        assert.equal(
          mins[i],
          expected,
          `formatted ${PRAYER_KEYS[i]}=${times[PRAYER_KEYS[i]]} must match local reference minute ${expected} for ${spec.method} lat=${spec.lat} lon=${spec.lon} date=${times.date}`,
        );
        if (i > 0) {
          assert.ok(
            localMins[i] > localMins[i - 1],
            `local minutes must stay ordered near meridian (${PRAYER_KEYS[i - 1]}=${localMins[i - 1]} < ${PRAYER_KEYS[i]}=${localMins[i]})`,
          );
          if (Math.floor(localMins[i - 1] / 1440) === Math.floor(localMins[i] / 1440)) {
            assert.ok(
              mins[i] > mins[i - 1],
              `formatted HH:MM must stay ordered near meridian within the same day (${PRAYER_KEYS[i - 1]}=${times[PRAYER_KEYS[i - 1]]} < ${PRAYER_KEYS[i]}=${times[PRAYER_KEYS[i]]})`,
            );
          }
        }
      }
    }
  }).example([{ method: 'diyanet', lat: 49, lon: 3, dayOfYear: 183, tzDelta: 0 }]),
);

// Regression for lyldz/tam-vakti#27: at 49°N on 2026-07-03 with a UTC (solar-meridian)
// timezone, Diyanet imsak is genuinely 23:59 on the previous UTC day and precedes gunes=03:46
// on the continuous timeline even though its HH:MM string is numerically larger.
test('#27: pre-midnight Diyanet imsak stays ordered on the continuous timeline while HH:MM wraps', () => {
  const engine = new PrayerEngine();
  engine.setMethod('diyanet');
  const date = new Date(2026, 0, 1 + 183, 12, 0, 0);
  const lat = 49;
  const lon = 3;
  const tz = 0; // Math.round(lon / 15) + tzDelta(0)
  const times = engine.calculateTimesOffline(date, lat, lon, tz);
  assert.equal(times.date, '2026-07-03');
  assert.equal(times.imsak, '23:59');
  assert.equal(times.gunes, '03:46');
  assert.equal(times.ogle, '11:58');
  assert.equal(times.ikindi, '16:14');
  assert.equal(times.aksam, '20:02');
  assert.equal(times.yatsi, '22:58');

  const ref = engine.referenceInstants(date, lat, lon);
  assert.equal(new Date(ref.imsak).toISOString(), '2026-07-02T23:59:00.000Z');
  assert.equal(new Date(ref.gunes).toISOString(), '2026-07-03T03:46:00.000Z');
  for (let i = 1; i < PRAYER_KEYS.length; i++) {
    const prev = PRAYER_KEYS[i - 1];
    const k = PRAYER_KEYS[i];
    assert.ok(
      ref[k] > ref[prev],
      `referenceInstants must stay strictly increasing (${prev}=${ref[prev]} < ${k}=${ref[k]})`,
    );
  }

  const deviceTimes = engine.calculateTimesOffline(date, lat, lon);
  assert.ok(hasValidPrayerTimes(deviceTimes), 'device-timezone offline times must be valid HH:MM');
  for (const key of PRAYER_KEYS) {
    assert.equal(
      engine.instantOf(date, key, deviceTimes[key], lat, lon).getTime(),
      ref[key],
      `instantOf(${key}) must recover the reference instant`,
    );
  }
});

const IANA_ZONES = [
  'UTC',
  'Europe/Istanbul',
  'Europe/Berlin',
  'America/New_York',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

const DST_AND_REGULAR_DATES = [
  '2026-01-15', // Northern winter / Southern summer
  '2026-02-28', // Month boundary
  '2026-03-08', // US DST spring forward
  '2026-03-29', // EU DST spring forward
  '2026-04-05', // AU/NZ DST fall back
  '2026-06-21', // June solstice
  '2026-09-27', // NZ DST spring forward
  '2026-10-04', // AU DST spring forward
  '2026-10-25', // EU DST fall back
  '2026-11-01', // US DST fall back
  '2026-12-31', // Year boundary
];

const tzSpecGen = gen.record({
  dateStr: gen.constantFrom(...DST_AND_REGULAR_DATES),
  hour: gen.int({ min: 0, max: 23 }),
  minute: gen.int({ min: 0, max: 59 }),
  sourceTz: gen.constantFrom(...IANA_ZONES),
  deviceTz: gen.constantFrom(...IANA_ZONES),
});

function partsDateStr(p) {
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function partsHHMM(p) {
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

// Checks whether a wall-clock instant in tz is uniquely invertible (not a DST spring-forward gap or fall-back fold).
function isUnambiguousWallTime(instantMs, dateStr, hhmm, tz) {
  const selfParts = _zoneTimeParts(instantMs, tz);
  if (partsDateStr(selfParts) !== dateStr || partsHHMM(selfParts) !== hhmm) return false;
  const hourBefore = _zoneTimeParts(instantMs - 3600000, tz);
  const hourAfter = _zoneTimeParts(instantMs + 3600000, tz);
  if (partsDateStr(hourBefore) === dateStr && partsHHMM(hourBefore) === hhmm) return false;
  if (partsDateStr(hourAfter) === dateStr && partsHHMM(hourAfter) === hhmm) return false;
  return true;
}

propTest(
  '_convertTimeToDevice and _zonedWallTimeToInstant preserve instants across IANA zones, DST changes, and midnight crossings',
  property(tzSpecGen, (spec, cx) => {
    const hhmm = `${String(spec.hour).padStart(2, '0')}:${String(spec.minute).padStart(2, '0')}`;

    // Identity and invalid/missing timezone passthrough
    assert.equal(_convertTimeToDevice(spec.dateStr, hhmm, spec.sourceTz, spec.sourceTz), hhmm, 'same timezone must be identity');
    assert.equal(_convertTimeToDevice(spec.dateStr, hhmm, 'Mars/Olympus', spec.deviceTz), hhmm, 'unknown sourceTz must pass through');
    assert.equal(_convertTimeToDevice(spec.dateStr, hhmm, null, spec.deviceTz), hhmm, 'missing sourceTz must pass through');

    const instant = _zonedWallTimeToInstant(spec.dateStr, hhmm, spec.sourceTz);
    assert.ok(Number.isSafeInteger(instant), '_zonedWallTimeToInstant must return a safe integer timestamp');

    const converted = _convertTimeToDevice(spec.dateStr, hhmm, spec.sourceTz, spec.deviceTz);
    assert.match(converted, HHMM_RE, `converted time must be valid HH:MM: ${converted}`);

    const devParts = _zoneTimeParts(instant, spec.deviceTz);
    const expectedHHMM = partsHHMM(devParts);
    const devDateStr = partsDateStr(devParts);
    if (spec.sourceTz !== spec.deviceTz) {
      assert.equal(converted, expectedHHMM, 'converted HH:MM must match Intl instant projection in deviceTz');
    }

    cx.collect(devDateStr === spec.dateStr ? 'same-day' : 'midnight-crossing');

    // When both source and device wall times are unambiguous (outside DST gap/fold), converting back must round-trip exactly
    if (
      isUnambiguousWallTime(instant, spec.dateStr, hhmm, spec.sourceTz) &&
      isUnambiguousWallTime(instant, devDateStr, converted, spec.deviceTz)
    ) {
      cx.collect('unambiguous-roundtrip');
      const roundTrip = _convertTimeToDevice(devDateStr, converted, spec.deviceTz, spec.sourceTz);
      assert.equal(
        roundTrip,
        hhmm,
        `round-trip ${spec.sourceTz} (${spec.dateStr} ${hhmm}) -> ${spec.deviceTz} (${devDateStr} ${converted}) -> ${spec.sourceTz} must equal ${hhmm}`,
      );
    } else {
      cx.collect('dst-gap-or-fold');
    }
  }),
);
