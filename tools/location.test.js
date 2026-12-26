const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TURKEY_CITIES } = require('../www/js/cities.js');
const { fixLocation, OLD } = require('../www/js/location-fix.js');
const { provinces } = require('./fixtures/il-sinirlari.json');

const km = (aLat, aLon, bLat, bLon) =>
  Math.hypot((aLat - bLat) * 111.2, (aLon - bLon) * 111.2 * Math.cos(aLat * Math.PI / 180));

// Sınır içinde mi, değilse sınıra en çok toleranceKm mi (kıyı ve sadeleştirme payı)
function inProvince(name, lat, lon, toleranceKm = 3) {
  return provinces[name].some(ring => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
      const sx = 111.2 * Math.cos(lat * Math.PI / 180);
      const ax = (xi - lon) * sx, ay = (yi - lat) * 111.2;
      const dx = (xj - xi) * sx, dy = (yj - yi) * 111.2;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(ax + t * dx, ay + t * dy) <= toleranceKm) return true;
    }
    return inside;
  });
}

const place = (name) => {
  const [c, d] = name.split('/');
  const city = TURKEY_CITIES.find(x => x.name === c);
  return d ? city.districts.find(x => x.name === d) : city;
};

test('her il ve ilçe koordinatı kendi ilinin sınırında', () => {
  assert.equal(TURKEY_CITIES.length, 81);
  const bad = [];
  for (const city of TURKEY_CITIES) {
    for (const p of [city, ...city.districts]) {
      if (!inProvince(city.name, p.lat, p.lon)) bad.push(`${city.name}/${p.name}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('bilinen bozuk örnekler gerçek yerinde', () => {
  const expected = {
    'İstanbul/Fatih': [41.02, 28.94],
    'Ankara/Sincan': [39.97, 32.58],
    'Konya/Ereğli': [37.51, 34.05],
    'Zonguldak/Ereğli': [41.28, 31.42],
    'Kilis/Elbeyli': [36.68, 37.47],
  };
  for (const [name, [lat, lon]] of Object.entries(expected)) {
    const p = place(name);
    assert.ok(km(p.lat, p.lon, lat, lon) < 10, `${name}: ${p.lat}, ${p.lon}`);
  }
});

test('göç: adı ve eski koordinatı tutan kayıt düzelir, tekrar çalışınca değişmez', () => {
  for (const [name, [lat, lon]] of Object.entries(OLD)) {
    const fixed = fixLocation({ name, lat, lon });
    const p = place(name);
    assert.ok(fixed, name);
    assert.deepEqual([fixed.name, fixed.lat, fixed.lon], [name, p.lat, p.lon]);
    assert.equal(fixLocation(fixed), null, name);
  }
});

test('göç: GPS koordinatı, doğru kayıt ve bozuk veri ezilmez', () => {
  assert.equal(fixLocation({ name: 'İstanbul/Fatih', lat: 41.0151, lon: 28.9497 }), null);
  const p = place('Konya/Ilgın');
  assert.equal(fixLocation({ name: 'Konya/Ilgın', lat: p.lat, lon: p.lon }), null);
  for (const bad of [null, {}, { name: 5 }, { name: 'constructor' }, { name: 'İstanbul/Fatih' }]) {
    assert.equal(fixLocation(bad), null);
  }
});

// app.js'i tarayıcısız yükleyip açılış ve içe aktarma yollarını gerçek metotlarla çalıştırır
function loadApp(store) {
  const vm = require('node:vm');
  const read = f => fs.readFileSync(path.join(__dirname, '..', 'www', 'js', f), 'utf8');
  const ctx = {
    console,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { addEventListener() {} },
    addEventListener() {},
    setTimeout() {},
    navigator: {},
  };
  ctx.window = ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ['cities.js', 'location-fix.js', 'settings-store.js', 'app.js']) vm.runInContext(read(f), ctx);
  return { ctx, App: vm.runInContext('TamVaktiApp', ctx) };
}

test('göç: kayıtlı konum, son seçilenler ve içe aktarılan yedek uygulama kodunda düzelir', () => {
  const [lat, lon] = OLD['İstanbul/Fatih'];
  const [sLat, sLon] = OLD['Ankara/Sincan'];
  const fatih = place('İstanbul/Fatih');
  const store = {
    tamvakti_active_location: JSON.stringify({ name: 'İstanbul/Fatih', lat, lon }),
    tamvakti_recent_locations: JSON.stringify([
      { name: 'İstanbul/Fatih', lat, lon },
      { name: 'Ankara/Sincan', lat: sLat, lon: sLon },
    ]),
  };
  const { ctx, App } = loadApp(store);
  const app = Object.create(App.prototype);

  app.currentLocation = app.loadSavedLocation();
  assert.equal(app.currentLocation.lat, fatih.lat);
  assert.equal(JSON.parse(store.tamvakti_active_location).lon, fatih.lon);
  assert.equal(app._locationFixed, true);

  app.fixRecentLocations();
  const recent = JSON.parse(store.tamvakti_recent_locations);
  assert.deepEqual(recent.map(r => r.lat), [fatih.lat, place('Ankara/Sincan').lat]);

  let imported;
  app.applyFullSettingsObject = (s, loc) => { imported = loc; };
  app.showToast = () => {};
  app.importSettingsBackupText(ctx.TamVaktiSettings.exportBackupJson({}, { name: 'Ankara/Sincan', lat: sLat, lon: sLon }, 'v2.16.0'));
  assert.equal(imported.lat, place('Ankara/Sincan').lat);
});
