/**
 * Tam Vakti - Diyanet Uyumlu Namaz Vakti ve Astronomik Hesaplama Motoru
 * Sürüm: v2.4
 */

// Hicri ay adları (Aladhan "month.number" 1-12 ile eşleşir; API Türkçe ad döndürmez)
const HIJRI_MONTHS_TR = [
  '', 'Muharrem', 'Sefer', 'Rebiülevvel', 'Rebiülahir',
  'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban',
  'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'
];

// Hesaplama yöntemleri (id = Aladhan API yöntem numarası). temkin: dakika cinsinden eklenen paylar (yalnızca Diyanet).
const CALC_METHODS = {
  diyanet:   { id: 13, name: 'Diyanet (Türkiye)', short: 'Diyanet', region: 'Türkiye', fajr: 18, isha: 17, temkin: { imsak: -2, gunes: -3, ogle: 6, ikindi: 5, aksam: 7, yatsi: 1 } },
  mwl:       { id: 3,  name: 'Dünya İslam Birliği (MWL)', short: 'MWL', region: 'Avrupa, Afrika, Orta ve Doğu Asya, diğer', fajr: 18, isha: 17 },
  isna:      { id: 2,  name: 'ISNA (Kuzey Amerika)', short: 'ISNA', region: 'ABD, Kanada', fajr: 15, isha: 15 },
  makkah:    { id: 4,  name: 'Ümmü\'l-Kurâ (Mekke)', short: 'Ümmü\'l-Kurâ', region: 'Arap Yarımadası, Körfez', fajr: 18.5, ishaMin: 90 },
  egypt:     { id: 5,  name: 'Mısır Genel Otoritesi', short: 'Mısır', region: 'Mısır', fajr: 19.5, isha: 17.5 },
  karachi:   { id: 1,  name: 'Karaçi İslami Bilimler Üniv.', short: 'Karaçi', region: 'Pakistan, Hindistan, Bangladeş, Afganistan', fajr: 18, isha: 18 },
  singapore: { id: 11, name: 'Singapur / Malezya (MUIS, JAKIM)', short: 'Singapur', region: 'Malezya, Endonezya, Singapur, Brunei', fajr: 20, isha: 18 }
};

// Konuma göre en sık kullanılan yöntem (kaba bölge kutuları; kullanıcı Ayarlar'dan değiştirebilir)
function methodForLocation(lat, lon) {
  const inBox = (la0, la1, lo0, lo1) => lat >= la0 && lat <= la1 && lon >= lo0 && lon <= lo1;
  const inTurkey = inBox(35.8, 42.2, 25.6, 44.9)
    && !(lon > 36.7 && lat < 36.62)                // güney komşular: Halep (sınır kapıları içeride kalır)
    && !(lon >= 41.0 && lat < 37.0)                // kuzey Irak sınırı: Musul, Zaho
    && !(lon > 41.0 && lon < 42.2 && lat > 41.55); // kuzeydoğu: Batum
  if (inTurkey) return 'diyanet';                  // Türkiye
  if (inBox(34.9, 35.75, 32.2, 34.7)) return 'diyanet';  // KKTC (Kıbrıs)
  if (inBox(24, 72, -170, -50)) return 'isna';           // ABD, Kanada
  if (inBox(21.5, 31.8, 24.5, 36.0)) return 'egypt';     // Mısır
  if (inBox(12, 32.5, 34.5, 60)) return 'makkah';        // Arap Yarımadası, Körfez
  if (inBox(5, 37, 60.5, 93)) return 'karachi';          // Pakistan, Hindistan, Bangladeş, Afganistan
  if (inBox(-11, 8, 95, 141)) return 'singapore';        // Malezya, Endonezya, Singapur
  return 'mwl';                                          // Avrupa ve diğer
}

function hijriMonthTr(h) {
  if (!h || !h.month) return '';
  const n = parseInt(h.month.number, 10);
  return HIJRI_MONTHS_TR[n] || h.month.en || '';
}

function hasValidPrayerTimes(times) {
  return !!times && ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'].every(key =>
    typeof times[key] === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(times[key]));
}

function hasCompletePrayerMonth(days, year, month) {
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  return Array.isArray(days) && days.length === new Date(year, month, 0).getDate() &&
    days.every((row, index) => row?.day === index + 1 &&
      row.dateStr === `${monthKey}-${String(index + 1).padStart(2, '0')}` && hasValidPrayerTimes(row));
}

// --- Saat dilimi dönüşümü (Aladhan konum dilimi -> telefon yerel saati) ---
const _zoneFormatters = new Map();

function _resolveTimeZone(tz) {
  if (typeof tz !== 'string' || !tz) return null;
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz }).resolvedOptions().timeZone || null;
  } catch (e) {
    return null;
  }
}

function _deviceTimeZone() {
  try {
    return _resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch (e) {
    return null;
  }
}

function _zoneFormatter(tz) {
  let fmt = _zoneFormatters.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    });
    _zoneFormatters.set(tz, fmt);
  }
  return fmt;
}

function _zoneTimeParts(instantMs, tz) {
  const parts = _zoneFormatter(tz).formatToParts(new Date(instantMs));
  const val = type => Number(parts.find(p => p.type === type)?.value);
  return {
    year: val('year'), month: val('month'), day: val('day'),
    hour: val('hour'), minute: val('minute'), second: val('second')
  };
}

// Belirli bir IANA diliminde "YYYY-MM-DD HH:MM" duvar saatini UTC anına çevirir.
function _zonedWallTimeToInstant(dateStr, hhmm, tz) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const [hh, mm] = String(hhmm).split(':').map(Number);
  const target = Date.UTC(y, m - 1, d, hh, mm, 0);
  let ts = target;
  for (let i = 0; i < 3; i++) {
    const p = _zoneTimeParts(ts, tz);
    const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const offset = wallAsUtc - ts;
    const next = target - offset;
    if (next === ts) break;
    ts = next;
  }
  return ts;
}

function _convertTimeToDevice(dateStr, hhmm, sourceTz, deviceTz) {
  if (!deviceTz || !sourceTz || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm;
  const src = _resolveTimeZone(sourceTz);
  if (!src || src === deviceTz) return hhmm;
  try {
    const instant = _zonedWallTimeToInstant(dateStr, hhmm, src);
    const p = _zoneTimeParts(instant, deviceTz);
    return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  } catch (e) {
    return hhmm;
  }
}

class PrayerEngine {
  constructor() {
    this.KAABA_LAT = 21.4225;
    this.KAABA_LON = 39.8262;
    this.FAJR_ANGLE = 18.0;   // Diyanet İmsak açısı
    this.ISHA_ANGLE = 17.0;   // Diyanet Yatsı açısı
    this.DEFAULT_TZ = 3.0;    // Türkiye UTC+3 sabit saat
    this.method = 'diyanet';  // aktif hesaplama yöntemi (CALC_METHODS anahtarı)
  }

  setMethod(key) { if (CALC_METHODS[key]) this.method = key; }
  methodInfo() { return CALC_METHODS[this.method] || CALC_METHODS.diyanet; }
  // Yöntemi geçici değiştirip o günün çevrimdışı hesabını döndürür (seçim listesindeki önizleme için)
  previewTimes(key, date, lat, lon, tz) {
    const old = this.method;
    this.setMethod(key);
    try { return this.calculateTimesOffline(date, lat, lon, tz); } finally { this.method = old; }
  }
  methodForLocation(lat, lon) { return methodForLocation(lat, lon); }
  // Önbellek anahtarı eki: Diyanet için boş (eski önbellek geçerli kalır)
  _mk() { return this.method === 'diyanet' ? '' : `_${this.method}`; }
  // Cihazın saat dilimi (cihaz dilimi değişince farklı anahtar üretilir)
  _cacheTz() {
    return _deviceTimeZone() || `off${new Date().getTimezoneOffset()}`;
  }
  _dailyCacheKey(dateStr, lat, lon) {
    return `tamvakti_v3_${lat.toFixed(2)}_${lon.toFixed(2)}_${dateStr}${this._mk()}_${this._cacheTz()}`;
  }
  _monthlyCacheKey(year, monthPadded, lat, lon) {
    return `tamvakti_monthly_v3_${lat.toFixed(2)}_${lon.toFixed(2)}_${year}_${monthPadded}${this._mk()}_${this._cacheTz()}`;
  }

  // Derece / Radyan Dönüşümleri
  d2r(deg) { return (deg * Math.PI) / 180.0; }
  r2d(rad) { return (rad * 180.0) / Math.PI; }

  // Kıble Açısı ve Mesafesi (Büyük Daire Formülü)
  calculateQibla(lat, lon) {
    const phi1 = this.d2r(lat);
    const phi2 = this.d2r(this.KAABA_LAT);
    const deltaLambda = this.d2r(this.KAABA_LON - lon);

    const y = Math.sin(deltaLambda);
    const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLambda);
    let qibla = this.r2d(Math.atan2(y, x));
    qibla = (qibla + 360) % 360;

    // Kabe'ye Kuş Uçuşu Mesafe (Haversine)
    const R = 6371; // km
    const dLat = this.d2r(this.KAABA_LAT - lat);
    const dLon = this.d2r(this.KAABA_LON - lon);
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distanceKm = Math.round(R * c);

    return {
      angle: parseFloat(qibla.toFixed(1)),
      distanceKm: distanceKm
    };
  }

  // Astronomik Güneş Pozisyonu ve Denklem Zamanı
  getSolarPosition(julianDay) {
    const D = julianDay - 2451545.0;
    const g = (357.529 + 0.98560028 * D) % 360;
    const q = (280.459 + 0.98564736 * D) % 360;
    const L = (q + 1.915 * Math.sin(this.d2r(g)) + 0.020 * Math.sin(this.d2r(2 * g))) % 360;

    const e = 23.439 - 0.00000036 * D;
    const d = this.r2d(Math.asin(Math.sin(this.d2r(e)) * Math.sin(this.d2r(L))));
    let RA = this.r2d(Math.atan2(Math.cos(this.d2r(e)) * Math.sin(this.d2r(L)), Math.cos(this.d2r(L)))) / 15;
    RA = (RA + 24) % 24;

    // Zaman denklemi (saat cinsinden); 24 sa sarmasını [-12, 12) aralığına indir
    let EqT = q / 15 - RA;
    EqT = ((EqT + 12) % 24 + 24) % 24 - 12;
    return { declination: d, equationOfTime: EqT };
  }

  // Canlı Güneş Azimutu (0-360 derece, Kuzeyden saat yönünde) ve Yükseklik Açısı
  getSunPositionNow(date, lat, lon, tz) {
    if (tz === undefined || tz === null) tz = -date.getTimezoneOffset() / 60;
    const jd = this.julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const solar = this.getSolarPosition(jd);
    const declination = solar.declination;
    const EqT = solar.equationOfTime;

    const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const solarTime = hours + EqT + ((lon - 15 * tz) / 15);
    const hourAngleDeg = (solarTime - 12) * 15;
    const H = this.d2r(hourAngleDeg);
    const phi = this.d2r(lat);
    const delta = this.d2r(declination);

    // Güneş Yüksekliği (Altitude)
    const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(H);
    const altitudeDeg = this.r2d(Math.asin(Math.max(-1, Math.min(1, sinAlt))));

    // Güneş Azimutu (Kuzeyden saat yönünde 0-360°)
    const y = -Math.sin(H);
    const x = Math.tan(delta) * Math.cos(phi) - Math.sin(phi) * Math.cos(H);
    let azimuth = this.r2d(Math.atan2(y, x));
    azimuth = (azimuth + 360) % 360;

    return {
      azimuth: parseFloat(azimuth.toFixed(1)),
      altitude: parseFloat(altitudeDeg.toFixed(1)),
      isDaylight: altitudeDeg > -0.833
    };
  }

  // Diyanet Klasik Kıble Saati (Güneşin tam Kâbe açısında olduğu saat)
  calculateQiblaHour(date, lat, lon, qiblaAngle, tz) {
    try {
      if (tz === undefined || tz === null) tz = -date.getTimezoneOffset() / 60;
      const jd = this.julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
      const solar = this.getSolarPosition(jd);
      const delta = this.d2r(solar.declination);
      const phi = this.d2r(lat);
      const q = this.d2r(qiblaAngle);

      const A = Math.cos(q);
      const B = -Math.sin(q) * Math.sin(phi);
      const C = -Math.sin(q) * Math.cos(phi) * Math.tan(delta);

      const R = Math.sqrt(A * A + B * B);
      if (R === 0 || Math.abs(C / R) > 1) return null;

      const theta = Math.atan2(B, A);
      const asinVal = Math.asin(C / R);

      const H1 = this.r2d(asinVal - theta);
      const H2 = this.r2d(Math.PI - asinVal - theta);

      const candidates = [H1, H2];
      for (const hDeg of candidates) {
        const Hrad = this.d2r(hDeg);
        const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(Hrad);
        if (sinAlt > 0) {
          const y = -Math.sin(Hrad);
          const x = Math.tan(delta) * Math.cos(phi) - Math.sin(phi) * Math.cos(Hrad);
          const az = (this.r2d(Math.atan2(y, x)) + 360) % 360;
          const diff = Math.abs(((az - qiblaAngle + 540) % 360) - 180);
          if (diff > 2) continue;
          const solarHours = 12 + (hDeg / 15);
          const localHours = solarHours - solar.equationOfTime - ((lon - 15 * tz) / 15);
          return this.formatTime(localHours);
        }
      }
    } catch (e) {
      // Kıble saati bu tarihte hesaplanamadı; sessizce yok say.
    }
    return null;
  }

  julianDate(year, month, day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  // Güneş batımı/doğumu veya belirli bir açı için saat açısı hesabı
  getHourAngle(lat, declination, angle) {
    const cosHA = (Math.sin(this.d2r(angle)) - Math.sin(this.d2r(lat)) * Math.sin(this.d2r(declination))) /
                  (Math.cos(this.d2r(lat)) * Math.cos(this.d2r(declination)));
    if (cosHA > 1 || cosHA < -1) return null;
    return this.r2d(Math.acos(cosHA)) / 15;
  }

  // İkindi Vakti Açı Hesabı (Gölge faktörü t = 1, Asr-ı Evvel)
  getAsrHourAngle(lat, declination, factor = 1) {
    const phi = this.d2r(lat);
    const delta = this.d2r(declination);
    const noonAlt = 90 - Math.abs(lat - declination);
    const tAlt = this.r2d(Math.atan(1 / (factor + Math.tan(this.d2r(90 - noonAlt)))));
    return this.getHourAngle(lat, declination, tAlt);
  }

  formatTime(decimalHours) {
    if (decimalHours === null || isNaN(decimalHours)) return "--:--";
    decimalHours = (decimalHours + 24) % 24;
    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60) % 24;
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  // Güneş hesabı: verilen dilimde (saat farkı tz) ondalık saatler; 0'dan küçük ya da 24'ten büyük olabilir.
  _solarHours(date, lat, lon, tz) {
    const M = this.methodInfo();
    const tk = M.temkin || { imsak: 0, gunes: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0 };
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    const JD = this.julianDate(year, month, day);
    const { declination, equationOfTime } = this.getSolarPosition(JD);

    // Gerçek Güneş Öğlesi (Dhuhr / Zeval)
    const solarNoon = 12 + tz - (lon / 15) - equationOfTime;

    // Saat Açıları
    const haSunriseRaw = this.getHourAngle(lat, declination, -0.8333); // Ufuk kırılması
    const haSunrise = haSunriseRaw !== null ? haSunriseRaw : 6;
    const night = Math.max(0, 24 - 2 * haSunrise);
    const haFajr = this.getHourAngle(lat, declination, -M.fajr);
    const haIsha = M.ishaMin ? null : this.getHourAngle(lat, declination, -M.isha);
    const haAsr = this.getAsrHourAngle(lat, declination, 1);

    // Temkin Payları (Diyanet Standart Temkini)
    const tkMin = {
      imsak: (tk.imsak || 0) / 60,
      gunes: (tk.gunes || 0) / 60,
      ogle: (tk.ogle || 0) / 60,
      ikindi: (tk.ikindi || 0) / 60,
      aksam: (tk.aksam || 0) / 60,
      yatsi: (tk.yatsi || 0) / 60
    };

    // Yüksek enlemlerde (>48.5°) yazın güneş batış açısı yeterli derinliğe inmezse Açısal Yöntem (Angle-Based) uygulanır
    const rawFajrOffset = haFajr !== null ? haFajr : (haSunrise + (M.fajr / 60) * night);
    const rawIshaOffset = haIsha !== null ? haIsha : (haSunrise + (M.isha / 60) * night);
    const rawAsrOffset = haAsr !== null ? haAsr : 3;

    // Kutup gecesi/gündüzü ve ufka çok yakın güneşte vakitlerin sırası bozulabilir (ör. imsak > güneş,
    // yatsı < akşam veya kış dönencesinde öğle >= ikindi). Normal enlemlerdeki değerlere dokunmadan,
    // yalnızca sıralama daraldığında her komşu vakit arasında en az 2 dakika bırak.
    const MIN_GAP = 1.01 / 60; // saat (~1 dk, yuvarlamada kesin artış için)
    let sunSpan = haSunrise;
    sunSpan = Math.max(sunSpan, MIN_GAP - (tkMin.ogle - tkMin.gunes));
    sunSpan = Math.max(sunSpan, 2 * MIN_GAP + (tkMin.ogle - tkMin.aksam));

    const fajrOffset = Math.max(rawFajrOffset, sunSpan + MIN_GAP + (tkMin.imsak - tkMin.gunes));
    const minAsr = MIN_GAP + (tkMin.ogle - tkMin.ikindi);
    const maxAsr = Math.max(minAsr, sunSpan + (tkMin.aksam - tkMin.ikindi) - MIN_GAP);
    const asrOffset = Math.min(Math.max(rawAsrOffset, minAsr), maxAsr);
    const ishaOffset = M.ishaMin
      ? null
      : Math.max(rawIshaOffset, sunSpan + MIN_GAP + (tkMin.aksam - tkMin.yatsi));

    const imsak = solarNoon - fajrOffset + tkMin.imsak;
    const gunes = solarNoon - sunSpan + tkMin.gunes;
    const ogle = solarNoon + tkMin.ogle;
    const ikindi = solarNoon + asrOffset + tkMin.ikindi;
    const aksam = solarNoon + sunSpan + tkMin.aksam;
    // Ümmü'l-Kurâ: yatsı = akşam + 90 dk; diğerleri açıya göre
    const yatsi = M.ishaMin ? aksam + (M.ishaMin / 60) : solarNoon + ishaOffset + tkMin.yatsi;

    return { imsak, gunes, ogle, ikindi, aksam, yatsi };
  }

  // "date" gününe ait vakitlerin gerçek anları (ms). İhtiyat payı içermez.
  referenceInstants(date, lat, lon) {
    const h = this._solarHours(date, lat, lon, 0);
    const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const out = {};
    for (const key of Object.keys(h)) out[key] = day + Math.round(h[key] * 60) * 60000;
    return out;
  }

  // Telefon saatindeki "HH:MM" değerinin, "date" (şehrin günü) için hangi ana denk geldiğini bulur.
  // Şehir ile telefon çok farklı dilimdeyse vakit telefonda önceki ya da sonraki güne düşebilir;
  // güneş hesabına en yakın gün seçilir.
  instantOf(date, key, hhmm, lat, lon) {
    if (!/^\d{1,2}:\d{2}$/.test(hhmm || '')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    const ref = this.referenceInstants(date, lat, lon)[key];
    let best = null;
    for (let off = -2; off <= 2; off++) {
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + off, h, m, 0, 0);
      if (!best || Math.abs(d.getTime() - ref) < Math.abs(best.getTime() - ref)) best = d;
    }
    return best;
  }

  // Tam Diyanet Modeliyle Çevrimdışı Vakit Hesaplama
  calculateTimesOffline(date, lat, lon, tz) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const times = {};
    if (tz === undefined || tz === null) {
      // Telefon dilimi: her vakit kendi anındaki saat farkıyla yazılır (yaz saati geçiş günü dahil).
      const at = this.referenceInstants(date, lat, lon);
      for (const key of Object.keys(at)) {
        const d = new Date(at[key]);
        times[key] = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
    } else {
      const h = this._solarHours(date, lat, lon, tz);
      for (const key of Object.keys(h)) times[key] = this.formatTime(h[key]);
    }

    return {
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      ...times,
      source: 'offline-astronomical'
    };
  }

  // Zaman aşımı yanıt gövdesini okurken de geçerli kalır.
  async _fetchJsonWithTimeout(url, opts = {}, ms = 4000) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const id = controller ? setTimeout(() => controller.abort(), ms) : null;
    try {
      const response = await fetch(url, controller ? { ...opts, signal: controller.signal } : opts);
      return response.ok ? await response.json() : null;
    } finally {
      if (id) clearTimeout(id);
    }
  }

  // Belirli bir günün 6 vaktini + tarih/hicri bilgisini anında (önbellek veya çevrimdışı hesap) döndürür.
  // İsteğe bağlı `offsetDays` komşu günü (ör. +1 yarın) seçmek içindir.
  getDayPrayerSnapshot(date, lat, lon, offsetDays = 0) {
    let day;
    if (date instanceof Date) {
      day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    } else if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
      const [y, m, d] = date.slice(0, 10).split("-").map(Number);
      day = new Date(y, m - 1, d);
    } else {
      day = new Date();
      day = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    }
    if (Number.isNaN(day.getTime())) return null;
    const shift = Number(offsetDays);
    if (Number.isFinite(shift) && shift !== 0) day.setDate(day.getDate() + Math.trunc(shift));

    const nLat = Number(lat), nLon = Number(lon);
    if (!Number.isFinite(nLat) || !Number.isFinite(nLon)) return null;

    const cached = this.getCachedPrayerTimes(day, nLat, nLon);
    const raw = cached || this.calculateTimesOffline(day, nLat, nLon);
    if (!raw || !hasValidPrayerTimes(raw)) return null;

    let hijri = raw.hijri || null;
    let hijriDay = raw.hijriDay || null;
    if (!hijri || !hijriDay) {
      try {
        const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          day: 'numeric', month: 'numeric', year: 'numeric'
        }).formatToParts(day);
        const hDay = (parts.find(p => p.type === 'day')?.value || '').replace(/\D/g, '');
        const hMonthNum = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10);
        const hYear = (parts.find(p => p.type === 'year')?.value || '').replace(/\D/g, '');
        const hMonth = HIJRI_MONTHS_TR[hMonthNum] || '';
        if (hDay && hMonth) {
          if (!hijriDay) hijriDay = `${hDay} ${hMonth}`;
          if (!hijri) hijri = `${hDay} ${hMonth}${hYear ? ' ' + hYear : ''}`;
        }
      } catch (e) { /* hicri hesap desteklenmiyorsa boş kalır */ }
    }

    const dateStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    return {
      date: raw.date || dateStr,
      imsak: raw.imsak,
      gunes: raw.gunes,
      ogle: raw.ogle,
      ikindi: raw.ikindi,
      aksam: raw.aksam,
      yatsi: raw.yatsi,
      hijriDay,
      hijri,
      source: raw.source || (cached ? 'cache' : 'offline-astronomical')
    };
  }

  // Önbellekte bugüne ait kayıt varsa eşzamanlı döndür (açılışta gecikmesiz çizim için)
  getCachedPrayerTimes(date, lat, lon) {
    if (typeof localStorage === "undefined") return null;
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const cacheKey = this._dailyCacheKey(dateStr, lat, lon);
    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;
    try {
      const times = JSON.parse(cached);
      return times?.date === dateStr && hasValidPrayerTimes(times) ? times : null;
    } catch (e) { return null; }
  }

  // Eski önbellek kayıtlarını temizle (localStorage kota dolumunu önler)
  pruneCache() {
    if (typeof localStorage === "undefined") return;
    try {
      const now = Date.now();
      const dailyCutoff = now - 45 * 86400000;
      const dNow = new Date(now);
      const curYM = dNow.getFullYear() * 12 + dNow.getMonth();
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith("tamvakti_v2_") || k.startsWith("tamvakti_v3_")) {
          const m = k.match(/_(\d{4})-(\d{2})-(\d{2})(?:_|$)/);
          if (m) {
            const ts = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
            if (ts < dailyCutoff) toRemove.push(k);
          }
        } else if (k.startsWith("tamvakti_monthly_v2_") || k.startsWith("tamvakti_monthly_v3_")) {
          const m = k.match(/_(\d{4})_(\d{2})(?:_|$)/);
          if (m) {
            const ym = Number(m[1]) * 12 + (Number(m[2]) - 1);
            if (curYM - ym > 3) toRemove.push(k);
          }
        }
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }

  // Çevrimiçi Diyanet API'den Çekme ve Yerel Önbelleğe (Cache) Alma
  async getPrayerTimes(date, lat, lon, tz) {
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const cacheKey = this._dailyCacheKey(dateStr, lat, lon);

    // Önbellek kontrolü
    const cached = this.getCachedPrayerTimes(date, lat, lon);
    if (cached) return cached;
    const method = this.method;

    // Çevrimdışı hesaplamayı anında üret (Gecikmesiz yedek)
    const offlineTimes = this.calculateTimesOffline(date, lat, lon, tz);

    // İnternet varsa Aladhan Diyanet API'den asenkron dene (Method 13: Diyanet İşleri Başkanlığı)
    try {
      const d = String(date.getDate()).padStart(2, '0');
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const y = date.getFullYear();
      const url = `https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${lat}&longitude=${lon}&method=${this.methodInfo().id}`;
      
      const json = await this._fetchJsonWithTimeout(url, { cache: "force-cache" }, 4000);
      if (json) {
        if (json && json.data && json.data.timings) {
          const t = json.data.timings;
          const sourceTz = json.data.meta && json.data.meta.timezone;
          const deviceTz = _deviceTimeZone();
          const conv = hhmm => _convertTimeToDevice(dateStr, hhmm, sourceTz, deviceTz);
          const apiTimes = {
            date: dateStr,
            imsak: conv(t.Fajr.substring(0, 5)),
            gunes: conv(t.Sunrise.substring(0, 5)),
            ogle: conv(t.Dhuhr.substring(0, 5)),
            ikindi: conv(t.Asr.substring(0, 5)),
            aksam: conv(t.Maghrib.substring(0, 5)),
            yatsi: conv(t.Isha.substring(0, 5)),
            hijri: json.data.date.hijri ? `${json.data.date.hijri.day} ${hijriMonthTr(json.data.date.hijri)} ${json.data.date.hijri.year}` : null,
            hijriDay: json.data.date.hijri ? `${parseInt(json.data.date.hijri.day, 10)} ${hijriMonthTr(json.data.date.hijri)}` : null,
            source: method === 'diyanet' ? 'diyanet-api' : 'api'
          };
          if (hasValidPrayerTimes(apiTimes)) {
            try { localStorage.setItem(cacheKey, JSON.stringify(apiTimes)); } catch (e) {}
            return apiTimes;
          }
        }
      }
    } catch (e) {
      // Ağ hatasında offlineTimes ile devam et
    }

    return offlineTimes;
  }

  // Aylık Namaz Vakitleri (Çevrimiçi Diyanet API veya %100 Çevrimdışı Astronomik Hesaplama)
  async getMonthlyPrayerTimes(year, month, lat, lon, tz) {
    const method = this.method;
    const daysInMonth = new Date(year, month, 0).getDate();
    const monthPadded = String(month).padStart(2, '0');
    const cacheKey = this._monthlyCacheKey(year, monthPadded, lat, lon);

    const trMonths = [
      '', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
      'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
    ];
    const trDaysShort = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const trDaysFull = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // 1. Önbellek kontrolü
    const cached = typeof localStorage !== "undefined" ? localStorage.getItem(cacheKey) : null;
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (hasCompletePrayerMonth(parsed?.days, year, month)) {
          // Güncel 'isToday' durumunu yenile
          parsed.days.forEach(d => {
            d.isToday = (d.dateStr === todayStr);
          });
          return parsed;
        }
      } catch (e) {}
    }

    // 2. Çevrimiçi Aladhan Diyanet Calendar API (Method 13)
    try {
      const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${lat}&longitude=${lon}&method=${this.methodInfo().id}`;
      const json = await this._fetchJsonWithTimeout(url, {}, 5000);
      if (json) {
        if (json && Array.isArray(json.data) && json.data.length > 0) {
          let firstH = null, lastH = null;
          const deviceTz = _deviceTimeZone();
          const days = json.data.map(item => {
            const t = item.timings;
            const greg = item.date.gregorian;
            const hijri = item.date.hijri;
            const dNum = parseInt(greg.day, 10);
            const dDate = new Date(year, month - 1, dNum);
            const dateStr = `${year}-${monthPadded}-${String(dNum).padStart(2, '0')}`;
            const sourceTz = item.meta && item.meta.timezone;
            const conv = key => _convertTimeToDevice(dateStr, t[key].substring(0, 5), sourceTz, deviceTz);

            if (hijri && hijri.month) {
              const hm = hijriMonthTr(hijri);
              if (!firstH) firstH = { m: hm, y: hijri.year };
              lastH = { m: hm, y: hijri.year };
            }

            return {
              day: dNum,
              dateStr: dateStr,
              dayOfWeekShort: trDaysShort[dDate.getDay()],
              dayOfWeekFull: trDaysFull[dDate.getDay()],
              isFriday: (dDate.getDay() === 5),
              isToday: (dateStr === todayStr),
              imsak: conv('Fajr'),
              gunes: conv('Sunrise'),
              ogle: conv('Dhuhr'),
              ikindi: conv('Asr'),
              aksam: conv('Maghrib'),
              yatsi: conv('Isha'),
              hijriDay: hijri ? `${parseInt(hijri.day, 10)} ${hijriMonthTr(hijri)}` : null
            };
          });

          const hijriSummary = firstH
            ? (lastH && lastH.m !== firstH.m
              ? (lastH.y !== firstH.y ? `${firstH.m} ${firstH.y} – ${lastH.m} ${lastH.y}` : `${firstH.m} – ${lastH.m} ${lastH.y}`)
              : `${firstH.m} ${firstH.y}`)
            : '';

          const result = {
            year,
            month,
            monthName: trMonths[month] || '',
            hijriSummary: hijriSummary || '',
            days,
            source: method === 'diyanet' ? 'diyanet-api' : 'api'
          };
          if (hasCompletePrayerMonth(days, year, month)) {
            try {
              if (typeof localStorage !== "undefined") { localStorage.setItem(cacheKey, JSON.stringify(result)); }
            } catch(e) {}
            return result;
          }
        }
      }
    } catch (e) {
      // Ağ hatasında hemen yerel hesaba geç
    }

    // 3. %100 Çevrimdışı Astronomik Hesaplama (Yedek & Tam Güvenilirlik)
    const days = [];
    let firstHOff = null, lastHOff = null;

    for (let d = 1; d <= daysInMonth; d++) {
      const dDate = new Date(year, month - 1, d, 12, 0, 0);
      const times = this.previewTimes(method, dDate, lat, lon, tz);
      const isFri = (dDate.getDay() === 5);
      const isTod = (times.date === todayStr);

      let hijriDayStr = null;
      try {
        const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          day: 'numeric',
          month: 'numeric',
          year: 'numeric'
        }).formatToParts(dDate);
        const hDay = parts.find(p => p.type === 'day')?.value || '';
        const hMonthNum = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10);
        const hYear = (parts.find(p => p.type === 'year')?.value || '').replace(/\D/g, '');
        const hMonth = HIJRI_MONTHS_TR[hMonthNum] || '';
        hijriDayStr = `${hDay} ${hMonth}`;
        if (hMonth) {
          if (!firstHOff) firstHOff = { m: hMonth, y: hYear };
          lastHOff = { m: hMonth, y: hYear };
        }
      } catch(e) {}

      days.push({
        day: d,
        dateStr: times.date,
        dayOfWeekShort: trDaysShort[dDate.getDay()],
        dayOfWeekFull: trDaysFull[dDate.getDay()],
        isFriday: isFri,
        isToday: isTod,
        imsak: times.imsak,
        gunes: times.gunes,
        ogle: times.ogle,
        ikindi: times.ikindi,
        aksam: times.aksam,
        yatsi: times.yatsi,
        hijriDay: hijriDayStr
      });
    }

    const hijriSummaryOffline = firstHOff
      ? (lastHOff && lastHOff.m !== firstHOff.m
        ? (lastHOff.y && firstHOff.y && lastHOff.y !== firstHOff.y
          ? `${firstHOff.m} ${firstHOff.y} – ${lastHOff.m} ${lastHOff.y}`
          : `${firstHOff.m} – ${lastHOff.m}${lastHOff.y ? ' ' + lastHOff.y : ''}`)
        : `${firstHOff.m}${firstHOff.y ? ' ' + firstHOff.y : ''}`)
      : '';

    return {
      year,
      month,
      monthName: trMonths[month] || '',
      hijriSummary: hijriSummaryOffline,
      days,
      source: 'offline-astronomical'
    };
  }
}


if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PrayerEngine, hijriMonthTr, CALC_METHODS, methodForLocation };
}
