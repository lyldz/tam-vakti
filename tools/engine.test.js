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

// Aladhan yanıtları konumun saat dilimindedir; uygulama telefonun yerel saatini bekler.
const { spawnSync } = require('node:child_process');

function runEngineInZone(tz, body, vars = {}) {
  const enginePath = path.join(__dirname, '..', 'www', 'js', 'prayer-engine.js');
  const script = `
const fs = require('node:fs');
const vm = require('node:vm');
const enginePath = ${JSON.stringify(enginePath)};
const vars = ${JSON.stringify(vars)};
function loadEngine(globals = {}) {
  const code = fs.readFileSync(enginePath, 'utf8');
  const ctx = { console, Math, Date, Intl, Number, String, Array, Object, isNaN, parseInt, parseFloat, ...globals };
  vm.createContext(ctx);
  vm.runInContext(code + '\\n;this.__exports = { PrayerEngine, CALC_METHODS, methodForLocation, HIJRI_MONTHS_TR };', ctx);
  return ctx.__exports;
}
function makeLocalStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    storage: map,
    localStorage: {
      getItem: k => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { map.set(k, String(v)); },
      removeItem: k => { map.delete(k); },
      clear: () => map.clear(),
      key: i => Array.from(map.keys())[i] ?? null,
      get length() { return map.size; }
    }
  };
}
(async () => {
${body}
})().then(result => process.stdout.write(JSON.stringify(result))).catch(err => { console.error(err); process.exit(1); });
`;
  const res = spawnSync(process.execPath, ['-e', script], {
    env: { ...process.env, TZ: tz },
    encoding: 'utf8'
  });
  if (res.status !== 0) throw new Error(res.stderr || String(res.error));
  return JSON.parse(res.stdout);
}

test('getPrayerTimes converts location timezone to device time in summer and winter', () => {
  const result = runEngineInZone('Europe/Berlin', `
    const { localStorage, storage } = makeLocalStorage();
    const timings = { Fajr: '06:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' };
    let fetchCount = 0;
    const { PrayerEngine } = loadEngine({
      localStorage,
      fetch: async () => {
        fetchCount++;
        return { ok: true, json: async () => ({ data: {
          timings, date: { hijri: { day: '1', month: { number: 1 }, year: '1448' } },
          meta: { timezone: vars.sourceTz }
        }})};
      }
    });
    const eng = new PrayerEngine();
    const winter = await eng.getPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784, 3);
    const summer = await eng.getPrayerTimes(new Date(2026, 6, 15), 41.0082, 28.9784, 3);
    return { winter, summer, fetchCount, keys: Array.from(storage.keys()) };
  `, { sourceTz: 'Europe/Istanbul' });

  assert.equal(result.fetchCount, 2);
  // Ocak: Berlin UTC+1, İstanbul UTC+3 -> 2 saat geri
  assert.equal(result.winter.imsak, '04:30');
  assert.equal(result.winter.gunes, '06:10');
  assert.equal(result.winter.ogle, '11:15');
  assert.equal(result.winter.ikindi, '13:30');
  assert.equal(result.winter.aksam, '15:45');
  assert.equal(result.winter.yatsi, '17:30');
  // Temmuz: Berlin UTC+2, İstanbul UTC+3 -> 1 saat geri
  assert.equal(result.summer.imsak, '05:30');
  assert.equal(result.summer.gunes, '07:10');
  assert.equal(result.summer.ogle, '12:15');
  assert.equal(result.summer.ikindi, '14:30');
  assert.equal(result.summer.aksam, '16:45');
  assert.equal(result.summer.yatsi, '18:30');
  assert.ok(result.keys.some(k => k.includes('Europe/Berlin')), `Önbellek anahtarı cihaz dilimini içermeli: ${result.keys}`);
});

test('getPrayerTimes leaves times unchanged when timezone is same, missing or unknown', () => {
  const result = runEngineInZone('Europe/Berlin', `
    const cases = [
      ['same', 'Europe/Berlin'],
      ['missing', undefined],
      ['unknown', 'Mars/Olympus']
    ];
    const out = {};
    for (const [name, tz] of cases) {
      const { localStorage } = makeLocalStorage();
      const data = {
        timings: { Fajr: '06:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' },
        date: {},
        meta: tz === undefined ? {} : { timezone: tz }
      };
      const { PrayerEngine } = loadEngine({
        localStorage,
        fetch: async () => ({ ok: true, json: async () => ({ data }) })
      });
      const eng = new PrayerEngine();
      const t = await eng.getPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784, 1);
      out[name] = { imsak: t.imsak, yatsi: t.yatsi };
    }
    return out;
  `);

  for (const name of ['same', 'missing', 'unknown']) {
    assert.deepEqual(result[name], { imsak: '06:30', yatsi: '19:30' }, name);
  }
});

test('getMonthlyPrayerTimes converts each day using its meta timezone across DST change', () => {
  const result = runEngineInZone('Europe/Berlin', `
    const { localStorage, storage } = makeLocalStorage();
    const days = Array.from({ length: 31 }, (_, i) => {
      const day = i + 1;
      const meta = day === 15 ? {} : { timezone: 'Europe/Istanbul' };
      return {
        timings: { Fajr: '06:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' },
        date: { gregorian: { day: String(day).padStart(2, '0') }, hijri: { day: String(day), month: { number: 1 }, year: '1448' } },
        meta
      };
    });
    const { PrayerEngine } = loadEngine({
      localStorage,
      fetch: async () => ({ ok: true, json: async () => ({ data: days }) })
    });
    const eng = new PrayerEngine();
    const res = await eng.getMonthlyPrayerTimes(2026, 3, 41.0082, 28.9784, 1, 1);
    return {
      source: res.source,
      day15: res.days[14].imsak,
      day28: res.days[27].imsak,
      day29: res.days[28].imsak,
      day30: res.days[29].imsak,
      keys: Array.from(storage.keys())
    };
  `);

  assert.equal(result.source, 'diyanet-api');
  assert.equal(result.day15, '06:30', 'meta yoksa değişmemeli');
  assert.equal(result.day28, '04:30', '28 Mart henüz kış saati (UTC+1)');
  assert.equal(result.day29, '05:30', '29 Mart yaz saati başladı (UTC+2)');
  assert.equal(result.day30, '05:30');
  assert.ok(result.keys.some(k => k.startsWith('tamvakti_monthly_v3_') && k.includes('Europe/Berlin')), `Aylık anahtar: ${result.keys}`);
});

test('unconverted legacy cache is ignored and device timezone is part of cache key', () => {
  const legacyTimes = {
    date: '2026-01-15', imsak: '06:30', gunes: '08:10', ogle: '13:15',
    ikindi: '15:30', aksam: '17:45', yatsi: '19:30', source: 'diyanet-api'
  };
  const berlin = runEngineInZone('Europe/Berlin', `
    const { localStorage, storage } = makeLocalStorage(vars.initial || {});
    const cachedBefore = (() => {
      const { PrayerEngine } = loadEngine({ localStorage, fetch: async () => ({ ok: false }) });
      return new PrayerEngine().getCachedPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784);
    })();
    let fetchCount = 0;
    const { PrayerEngine } = loadEngine({
      localStorage,
      fetch: async () => {
        fetchCount++;
        return { ok: true, json: async () => ({ data: {
          timings: { Fajr: '06:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' },
          date: {},
          meta: { timezone: 'Europe/Istanbul' }
        }})};
      }
    });
    const eng = new PrayerEngine();
    const t = await eng.getPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784, 1);
    return { cachedBefore: !!cachedBefore, fetchCount, imsak: t.imsak, stored: Object.fromEntries(storage) };
  `, { initial: { 'tamvakti_v2_41.01_28.98_2026-01-15': JSON.stringify(legacyTimes) } });

  assert.equal(berlin.cachedBefore, false, 'Eski çevrilmemiş kayıt kullanılmamalı');
  assert.equal(berlin.fetchCount, 1);
  assert.equal(berlin.imsak, '04:30');
  assert.ok(Object.keys(berlin.stored).some(k => k.startsWith('tamvakti_v3_') && k.includes('Europe/Berlin')));

  // Cihaz Berlin'den İstanbul'a geçince Berlin anahtarındaki kayıt kullanılmamalı.
  const istanbul = runEngineInZone('Europe/Istanbul', `
    const { localStorage, storage } = makeLocalStorage(vars.initial || {});
    const { PrayerEngine } = loadEngine({ localStorage, fetch: async () => ({ ok: false }) });
    const cachedBefore = new PrayerEngine().getCachedPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784);
    let fetchCount = 0;
    const { PrayerEngine: E2 } = loadEngine({
      localStorage,
      fetch: async () => {
        fetchCount++;
        return { ok: true, json: async () => ({ data: {
          timings: { Fajr: '06:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' },
          date: {},
          meta: { timezone: 'Europe/Istanbul' }
        }})};
      }
    });
    const eng = new E2();
    const t = await eng.getPrayerTimes(new Date(2026, 0, 15), 41.0082, 28.9784, 3);
    return { cachedBefore: !!cachedBefore, fetchCount, imsak: t.imsak, keys: Array.from(storage.keys()) };
  `, { initial: berlin.stored });

  assert.equal(istanbul.cachedBefore, false, 'Cihaz dilimi değişince eski çevrim kullanılmamalı');
  assert.equal(istanbul.fetchCount, 1);
  assert.equal(istanbul.imsak, '06:30');
  assert.ok(istanbul.keys.some(k => k.includes('Europe/Istanbul')));
});

test('pruneCache keeps working with device-timezone cache keys', () => {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const oldDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
  const recentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
  const oldMonthDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const tzTag = 'Europe/Berlin';
  const oldDaily = `tamvakti_v3_41.01_28.98_${ymd(oldDate)}_${tzTag}`;
  const recentDaily = `tamvakti_v3_41.01_28.98_${ymd(recentDate)}_${tzTag}`;
  const oldMonthly = `tamvakti_monthly_v3_41.01_28.98_${oldMonthDate.getFullYear()}_${pad(oldMonthDate.getMonth() + 1)}_${tzTag}`;
  const recentMonthly = `tamvakti_monthly_v3_41.01_28.98_${now.getFullYear()}_${pad(now.getMonth() + 1)}_${tzTag}`;
  const legacyDaily = `tamvakti_v2_41.01_28.98_${ymd(oldDate)}`;
  const items = new Map([
    [oldDaily, '{}'], [recentDaily, '{}'], [oldMonthly, '{}'], [recentMonthly, '{}'], [legacyDaily, '{}']
  ]);
  const localStorage = {
    getItem: k => (items.has(k) ? items.get(k) : null),
    setItem: (k, v) => { items.set(k, String(v)); },
    removeItem: k => { items.delete(k); },
    key: i => Array.from(items.keys())[i] ?? null,
    get length() { return items.size; }
  };
  const { PrayerEngine } = loadEngine({ localStorage });
  new PrayerEngine().pruneCache();
  assert.equal(items.has(oldDaily), false);
  assert.equal(items.has(oldMonthly), false);
  assert.equal(items.has(legacyDaily), false);
  assert.equal(items.has(recentDaily), true);
  assert.equal(items.has(recentMonthly), true);
});

test('far timezone conversion wraps HH:MM across day boundary (documented limitation)', () => {
  const result = runEngineInZone('America/New_York', `
    const { localStorage } = makeLocalStorage();
    const { PrayerEngine } = loadEngine({
      localStorage,
      fetch: async () => ({
        ok: true,
        json: async () => ({
          data: {
            timings: { Fajr: '00:30', Sunrise: '08:10', Dhuhr: '13:15', Asr: '15:30', Maghrib: '17:45', Isha: '19:30' },
            date: {},
            meta: { timezone: 'Europe/Istanbul' }
          }
        })
      })
    });
    const eng = new PrayerEngine();
    const t = await eng.getPrayerTimes(new Date(2026, 6, 15), 41.0082, 28.9784, 3);
    return { imsak: t.imsak, date: t.date };
  `);
  // İstanbul 15 Temmuz 00:30 (+3) = New York 14 Temmuz 17:30 (-4): gün sarılır, yalnızca HH:MM kalır.
  assert.equal(result.imsak, '17:30');
  assert.equal(result.date, '2026-07-15');
});
