const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const { buildAlarmPlan, scheduleDayKey } = vm.runInNewContext(
  readFileSync(join(__dirname, '../www/js/alarm-plan.js'), 'utf8') + '\n;({ buildAlarmPlan, scheduleDayKey })'
);

const TIMES = { imsak: '05:15', gunes: '06:40', ogle: '13:00', ikindi: '13:25', aksam: '19:00', yatsi: '20:00' };
const LABELS = ['İmsak', 'Güneş', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];

function fixture() {
  const start = new Date(2027, 9, 8); // Cuma
  const at = (key, time, date) => {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute);
  };
  return {
    now: new Date(2027, 9, 8, 10), start, horizonDays: 7,
    rows: Array.from({ length: 8 }, (_, i) => {
      const date = new Date(2027, 9, 7 + i);
      return { dateStr: scheduleDayKey(date), day: date.getDate(), ...TIMES };
    }),
    currentTimes: { date: '2027-10-08', ...TIMES, ogle: '13:03' },
    prayerList: Object.keys(TIMES).map((key, i) => ({ key, name: LABELS[i] })),
    prayerDate: at, shiftTime: time => time, prayerInfoText: () => 'Bilgi',
    city: 'İstanbul', mode: 'sessiz', prayerAlerts: { ogle: { at: true, before: 10 } },
    autoSilent: true, silentDurationMin: 30, fridaySilentDurationMin: 60, kerahatAlert: true, kerahatMinutes: 45,
    ongoing: true, fullscreen: false, tone: 'damla', keepScreenSec: 60, autoCloseMin: 5,
  };
}

test('alarm planı köprü alanlarını, Cuma vaktini ve çakışan olay sırasını korur', () => {
  const inputs = fixture();
  const { prayers, events, ...headers } = JSON.parse(JSON.stringify(buildAlarmPlan(inputs)));
  assert.deepEqual(headers, {
    city: 'İstanbul', ongoing: true, fullscreen: false, tone: 'damla', notifMode: 'sessiz',
    kerahatMinutes: 45, keepScreenSec: 60, autoCloseMin: 5,
  });
  assert.equal(prayers.length, 8 * 6);
  const friday = prayers.find(p => p.key === 'ogle' && p.day === '2027-10-08');
  assert.equal(friday.time, '13:03');
  assert.equal(friday.name, 'Cuma (Öğle)');
  assert.deepEqual(events.filter(e => e.t === friday.t).map(e => e.type), ['silent_start', 'vakit']);
  assert.equal(events.find(e => e.type === 'silent_start' && e.t === friday.t).until,
    new Date(2027, 9, 8, 13, 24).getTime());
  assert.equal(events.find(e => e.type === 'reminder' && e.t === friday.t - 600000).mode, 'sessiz');
  const sunrise = prayers.find(p => p.key === 'gunes' && p.day === '2027-10-08');
  assert.deepEqual(events.filter(e => e.t === sunrise.t).map(e => e.type), ['prayer', 'kerahat']);
  assert.equal(events.find(e => e.type === 'expiry').t, new Date(2027, 9, 13, 12).getTime());
  assert.ok(events.every((e, i) => i === 0 || e.t >= events[i - 1].t));
});

test('alarm planı gün, saat veya zaman damgası eksikse üretilmez', () => {
  for (const mutate of [
    inputs => inputs.rows.splice(3, 1),
    inputs => { inputs.rows[2].dateStr = '2027-10-01'; },
    inputs => { inputs.rows[2].ikindi = '15:79'; },
    inputs => { inputs.currentTimes.ogle = undefined; },
    inputs => { inputs.prayerDate = () => new Date(NaN); },
  ]) {
    const inputs = fixture();
    mutate(inputs);
    assert.equal(buildAlarmPlan(inputs), null);
  }
});
