const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadEngine(globals = {}) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'prayer-engine.js'), 'utf8');
  const ctx = { console, Math, Date, Intl, Number, String, Array, Object, isNaN, parseInt, parseFloat, ...globals };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;this.__exports = { PrayerEngine, CALC_METHODS, methodForLocation, HIJRI_MONTHS_TR };', ctx);
  return ctx.__exports;
}

const { PrayerEngine, CALC_METHODS, methodForLocation } = loadEngine();

const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};

test('all 7 calculation methods produce strictly ordered daily prayer times', () => {
  const date = new Date(2026, 4, 15, 12, 0, 0);
  for (const key of Object.keys(CALC_METHODS)) {
    const eng = new PrayerEngine();
    eng.setMethod(key);
    const t = eng.calculateTimesOffline(date, 41.0082, 28.9784, 3);
    const mins = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'].map(k => toMin(t[k]));
    for (let i = 1; i < mins.length; i++) {
      assert.ok(mins[i] > mins[i - 1], `${key}: ${t.imsak} ${t.gunes} ${t.ogle} ${t.ikindi} ${t.aksam} ${t.yatsi}`);
    }
    if (key === 'makkah') {
      assert.equal(mins[5] - mins[4], 90, 'Ümmü\'l-Kurâ yatsı akşamdan 90 dk sonra olmalı');
    }
  }
});

test('methodForLocation maps regions accurately', () => {
  assert.equal(methodForLocation(41.01, 28.98), 'diyanet'); // İstanbul
  assert.equal(methodForLocation(35.18, 33.36), 'diyanet'); // Lefkoşa
  assert.equal(methodForLocation(40.71, -74.00), 'isna');   // New York
  assert.equal(methodForLocation(21.42, 39.82), 'makkah');  // Mekke
  assert.equal(methodForLocation(30.04, 31.23), 'egypt');   // Kahire
  assert.equal(methodForLocation(24.86, 67.00), 'karachi'); // Karaçi
  assert.equal(methodForLocation(1.35, 103.82), 'singapore'); // Singapur
  assert.equal(methodForLocation(52.52, 13.40), 'mwl');     // Berlin
});

const { TURKEY_CITIES } = require('../www/js/cities.js');

test('all Turkish cities and districts stay on Diyanet while Aleppo, Mosul and Batumi do not', () => {
  for (const city of TURKEY_CITIES) {
    assert.equal(methodForLocation(city.lat, city.lon), 'diyanet', `${city.name} (il)`);
    for (const district of city.districts || []) {
      assert.equal(methodForLocation(district.lat, district.lon), 'diyanet', `${district.name}/${city.name}`);
    }
  }
  assert.equal(methodForLocation(35.18, 33.36), 'diyanet'); // Lefkoşa (KKTC)
  assert.equal(methodForLocation(36.643, 37.083), 'diyanet'); // Öncüpınar sınır kapısı
  assert.equal(methodForLocation(36.235, 36.685), 'diyanet'); // Cilvegözü sınır kapısı
  assert.equal(methodForLocation(36.20, 37.16), 'mwl'); // Halep
  assert.equal(methodForLocation(36.34, 43.13), 'mwl'); // Musul
  assert.equal(methodForLocation(41.64, 41.64), 'mwl'); // Batum
});

test('calculateQibla returns accurate bearing and distance for Istanbul and Ankara', () => {
  const eng = new PrayerEngine();
  const ist = eng.calculateQibla(41.0082, 28.9784);
  assert.ok(ist.angle >= 150 && ist.angle <= 154, `Istanbul qibla angle=${ist.angle}`);
  assert.ok(ist.distanceKm >= 2350 && ist.distanceKm <= 2450, `Istanbul dist=${ist.distanceKm}`);

  const ank = eng.calculateQibla(39.9334, 32.8597);
  assert.ok(ank.angle >= 158 && ank.angle <= 163, `Ankara qibla angle=${ank.angle}`);
});

test('offline monthly prayer times handle Hijri year rollover with both years', async () => {
  const eng = new PrayerEngine();
  // Haziran 2026: Zilhicce 1447 -> Muharrem 1448 geçişi
  const res = await eng.getMonthlyPrayerTimes(2026, 6, 41.0082, 28.9784);
  assert.equal(res.days.length, 30);
  assert.equal(res.source, 'offline-astronomical');
  assert.match(res.hijriSummary, /1447.*1448/, `Beklenen iki yıl aralığı: ${res.hijriSummary}`);
});

test('formatTime handles midnight wrap and NaN safely', () => {
  const eng = new PrayerEngine();
  assert.equal(eng.formatTime(NaN), '--:--');
  assert.equal(eng.formatTime(24.0), '00:00');
  assert.equal(eng.formatTime(-0.5), '23:30');
  assert.equal(eng.formatTime(5.25), '05:15');
});

test('invalid daily times and incomplete API months use the offline calculation', async () => {
  const timings = { Fajr: '29:00', Sunrise: '06:00', Dhuhr: '12:00', Asr: '15:00', Maghrib: '18:00', Isha: '19:00' };
  const { PrayerEngine } = loadEngine({
    fetch: async url => ({
      ok: true,
      json: async () => ({
        data: url.includes('/calendar/')
          ? [{ timings: { ...timings, Fajr: '04:00 (+03)' }, date: { gregorian: { day: '01' } } }]
          : { timings, date: {} }
      })
    })
  });
  const engine = new PrayerEngine();
  assert.equal((await engine.getPrayerTimes(new Date(2026, 5, 1), 41, 29)).source, 'offline-astronomical');
  const month = await engine.getMonthlyPrayerTimes(2026, 6, 41, 29);
  assert.equal(month.source, 'offline-astronomical');
  assert.equal(month.days.length, 30);
});

test('the offline monthly fallback keeps the method selected when its request started', async () => {
  let finishRequest;
  const { PrayerEngine } = loadEngine({
    fetch: () => new Promise(resolve => { finishRequest = resolve; })
  });
  const engine = new PrayerEngine();
  const expected = engine.calculateTimesOffline(new Date(2026, 5, 1, 12), 41, 29, 3);
  const pending = engine.getMonthlyPrayerTimes(2026, 6, 41, 29, 3);
  engine.setMethod('isna');
  finishRequest({ ok: false });
  const result = await pending;
  assert.equal(result.days[0].imsak, expected.imsak);
  assert.equal(result.days[0].yatsi, expected.yatsi);
  assert.equal(engine.method, 'isna');
});
