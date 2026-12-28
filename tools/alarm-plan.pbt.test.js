const test = require('node:test');
const assert = require('node:assert/strict');
const { gen, property } = require('@anomaly/tear/pbt');
const { propTest } = require('@anomaly/tear/pbt/node');
const { buildAlarmPlan, scheduleDayKey, evaluateScheduleHealth } = require('../www/js/alarm-plan.js');

const MIN = 60000;
const BASE_YEAR = 2027;
const BASE_MONTH = 9; // Ekim (0-indexed)
const BASE_DAY = 4;   // 2027-10-04 Pazartesi

const PRAYER_LIST = [
  { key: 'imsak', name: 'İmsak' },
  { key: 'gunes', name: 'Güneş' },
  { key: 'ogle', name: 'Öğle' },
  { key: 'ikindi', name: 'İkindi' },
  { key: 'aksam', name: 'Akşam' },
  { key: 'yatsi', name: 'Yatsı' },
];

function fmtHHMM(totalMinutes) {
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function prayerDate(key, timeStr, baseDate) {
  const [hour, minute] = timeStr.split(':').map(Number);
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hour, minute);
  if (key === 'yatsi' && hour < 12) d.setDate(d.getDate() + 1);
  return d;
}

const alertConfigGen = gen.record({
  at: gen.bool(),
  before: gen.constantFrom(0, 5, 10, 15, 30, 45),
});

const scheduleSpecGen = gen.record({
  horizonDays: gen.int({ min: 7, max: 30 }),
  startOffsetDays: gen.int({ min: 0, max: 13 }),
  nowMin: gen.int({ min: 0, max: 1439 }),
  imsakMin: gen.int({ min: 240, max: 330 }),
  gapGunes: gen.int({ min: 60, max: 100 }),
  gapOgle: gen.int({ min: 300, max: 380 }),
  gapIkindi: gen.int({ min: 1, max: 150 }),
  gapAksam: gen.int({ min: 1, max: 240 }),
  midnightYatsi: gen.bool(),
  yatsiDelta: gen.int({ min: 1, max: 90 }),
  useCurrentTimes: gen.bool(),
  mode: gen.constantFrom('bip', 'sessiz'),
  autoSilent: gen.bool(),
  silentDurationMin: gen.int({ min: 10, max: 90 }),
  fridaySilentDurationMin: gen.int({ min: 20, max: 120 }),
  kerahatAlert: gen.bool(),
  kerahatMinutes: gen.int({ min: 20, max: 60 }),
  prayerAlerts: gen.record({
    imsak: alertConfigGen,
    gunes: alertConfigGen,
    ogle: alertConfigGen,
    ikindi: alertConfigGen,
    aksam: alertConfigGen,
    yatsi: alertConfigGen,
  }),
});

function buildInputs(spec) {
  const start = new Date(BASE_YEAR, BASE_MONTH, BASE_DAY + spec.startOffsetDays);
  const now = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    Math.floor(spec.nowMin / 60),
    spec.nowMin % 60,
  );

  const imsak = spec.imsakMin;
  const gunes = imsak + spec.gapGunes;
  const ogle = gunes + spec.gapOgle;
  const ikindi = ogle + spec.gapIkindi;
  const aksam = ikindi + spec.gapAksam;
  const yatsiAbs = spec.midnightYatsi
    ? 1440 + spec.yatsiDelta
    : Math.min(1439, aksam + spec.yatsiDelta);

  const baseTimes = {
    imsak: fmtHHMM(imsak),
    gunes: fmtHHMM(gunes),
    ogle: fmtHHMM(ogle),
    ikindi: fmtHHMM(ikindi),
    aksam: fmtHHMM(aksam),
    yatsi: fmtHHMM(yatsiAbs),
  };

  const rows = Array.from({ length: spec.horizonDays + 1 }, (_, idx) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx - 1);
    return { dateStr: scheduleDayKey(d), day: d.getDate(), ...baseTimes };
  });

  const currentTimes = spec.useCurrentTimes
    ? { date: scheduleDayKey(start), ...baseTimes }
    : null;

  return {
    now,
    start,
    horizonDays: spec.horizonDays,
    rows,
    currentTimes,
    prayerList: PRAYER_LIST,
    prayerDate,
    shiftTime: (t) => t,
    prayerInfoText: () => 'Bilgi',
    city: 'İstanbul',
    mode: spec.mode,
    prayerAlerts: spec.prayerAlerts,
    autoSilent: spec.autoSilent,
    silentDurationMin: spec.silentDurationMin,
    fridaySilentDurationMin: spec.fridaySilentDurationMin,
    kerahatAlert: spec.kerahatAlert,
    kerahatMinutes: spec.kerahatMinutes,
    ongoing: true,
    fullscreen: false,
    tone: 'damla',
    keepScreenSec: 60,
    autoCloseMin: 5,
  };
}

function isFridayDayKey(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 5;
}

propTest(
  'buildAlarmPlan preserves schedule ordering, silent bounds, Friday naming, yesterday overflow, and expiry invariants',
  property(scheduleSpecGen, (spec, cx) => {
    const inputs = buildInputs(spec);
    const plan = buildAlarmPlan(inputs);

    cx.collect(spec.midnightYatsi ? 'midnight-yatsi' : 'same-day-yatsi');
    cx.collect(spec.autoSilent ? 'autoSilent-on' : 'autoSilent-off');
    if (spec.autoSilent && (spec.gapIkindi <= spec.fridaySilentDurationMin || spec.gapAksam <= spec.silentDurationMin)) {
      cx.collect('autoSilent-clamped');
    }

    assert.notEqual(plan, null, 'valid schedule inputs must produce a non-null plan');
    assert.equal(plan.city, inputs.city);
    assert.equal(plan.notifMode, spec.mode);
    assert.equal(plan.kerahatMinutes, spec.kerahatMinutes);

    // 1. Prayers: exact count, monotonic ordering, Friday naming
    assert.equal(plan.prayers.length, (spec.horizonDays + 1) * PRAYER_LIST.length);
    for (let i = 1; i < plan.prayers.length; i++) {
      assert.ok(plan.prayers[i].t >= plan.prayers[i - 1].t, 'prayers must be sorted by timestamp');
    }
    const prayersByDay = new Map();
    const prayerByTime = new Map();
    for (const p of plan.prayers) {
      if (p.key === 'ogle') {
        assert.equal(p.name, isFridayDayKey(p.day) ? 'Cuma (Öğle)' : 'Öğle');
      }
      if (!prayersByDay.has(p.day)) prayersByDay.set(p.day, new Map());
      prayersByDay.get(p.day).set(p.key, p);
      prayerByTime.set(p.t, p);
    }

    // 2. Events: bounded count, safe positive timestamps, monotonic ordering
    assert.ok(plan.events.length <= 1500, 'events must not exceed 1500');
    for (let i = 0; i < plan.events.length; i++) {
      const e = plan.events[i];
      assert.ok(Number.isSafeInteger(e.t) && e.t > 0, 'event timestamp must be a safe positive integer');
      if (e.until !== undefined) {
        assert.ok(Number.isSafeInteger(e.until), 'event until must be a safe integer');
      }
      if (i > 0) {
        assert.ok(e.t >= plan.events[i - 1].t, 'events must be sorted by timestamp');
      }
    }

    // 3. Auto-silent: exact start/end pairing, never on gunes, strictly bounded before next non-gunes prayer
    const nowMs = inputs.now.getTime();
    const silentStarts = plan.events.filter((e) => e.type === 'silent_start');
    const silentEnds = plan.events.filter((e) => e.type === 'silent_end');
    assert.equal(silentStarts.length, silentEnds.length, 'silent_start and silent_end counts must match');
    assert.deepEqual(
      silentStarts.map((e) => e.until).sort((a, b) => a - b),
      silentEnds.map((e) => e.t).sort((a, b) => a - b),
      'every silent_start.until must match a silent_end.t',
    );
    if (!spec.autoSilent) {
      assert.equal(silentStarts.length, 0, 'autoSilent=false must emit no silent events');
    } else {
      const silentStartByT = new Map(silentStarts.map((e) => [e.t, e]));
      for (const s of silentStarts) {
        assert.ok(s.until > s.t, 'silent_start.until must be strictly greater than start');
        assert.ok(s.until > nowMs, 'silent_start.until must be in the future relative to now');
        const p = prayerByTime.get(s.t);
        assert.ok(p, 'silent_start must align with a scheduled prayer');
        assert.notEqual(p.key, 'gunes', 'gunes must never trigger auto-silent');
        const maxDur = (p.key === 'ogle' && isFridayDayKey(p.day))
          ? spec.fridaySilentDurationMin
          : spec.silentDurationMin;
        assert.ok(s.until - s.t <= maxDur * MIN, 'silent duration must not exceed configured duration');
        const pIdx = PRAYER_LIST.findIndex((x) => x.key === p.key);
        const nextDef = PRAYER_LIST[pIdx + 1];
        if (nextDef && nextDef.key !== 'gunes') {
          const nextPrayer = prayersByDay.get(p.day).get(nextDef.key);
          assert.ok(s.until <= nextPrayer.t - MIN, 'silent_end must not bleed into the next prayer');
        }
      }
      // Completeness check: any future non-gunes prayer with >=2 min headroom must have a silent_start
      for (const p of plan.prayers) {
        if (p.key === 'gunes' || p.t <= nowMs) continue;
        const pIdx = PRAYER_LIST.findIndex((x) => x.key === p.key);
        const nextDef = PRAYER_LIST[pIdx + 1];
        const headroomOk = !nextDef || nextDef.key === 'gunes'
          || (prayersByDay.get(p.day).get(nextDef.key).t - p.t >= 2 * MIN);
        if (headroomOk) {
          assert.ok(silentStartByT.has(p.t), `expected silent_start for future prayer ${p.day} ${p.key}`);
        }
      }
    }

    // 4. Yesterday boundary: past yesterday prayers emit no vakit/prayer events; future midnight-crossing yatsi does
    const yesterdayKey = inputs.rows[0].dateStr;
    const yesterdayPrayers = prayersByDay.get(yesterdayKey);
    const prayerOrVakitTimes = new Set(
      plan.events.filter((e) => e.type === 'prayer' || e.type === 'vakit').map((e) => e.t),
    );
    for (const p of yesterdayPrayers.values()) {
      if (p.t <= nowMs) {
        assert.ok(!prayerOrVakitTimes.has(p.t), `past yesterday prayer ${p.key} must not emit prayer/vakit`);
      } else {
        assert.ok(prayerOrVakitTimes.has(p.t), `future yesterday prayer ${p.key} must emit prayer/vakit`);
      }
    }

    // 5. Reminder mode, Friday vakit naming, kerahat count, and expiry rule
    const expectedReminderMode = spec.mode === 'sessiz' ? 'sessiz' : 'bip';
    for (const e of plan.events) {
      if (e.type === 'reminder') {
        assert.equal(e.mode, expectedReminderMode, 'reminder mode must match plan mode contract');
      }
      if (e.type === 'vakit') {
        const p = prayerByTime.get(e.t);
        if (p && p.key === 'ogle' && isFridayDayKey(p.day)) {
          assert.equal(e.name, 'Cuma', 'Friday ogle vakit event must use Cuma');
        }
      }
    }

    const kerahatEvents = plan.events.filter((e) => e.type === 'kerahat');
    assert.equal(kerahatEvents.length, spec.kerahatAlert ? spec.horizonDays * 3 : 0);

    const expiryEvents = plan.events.filter((e) => e.type === 'expiry');
    const hasAlertOrSilent = plan.events.some((e) => e.type !== 'expiry' && (e.title || e.type === 'silent_start'));
    if (hasAlertOrSilent) {
      assert.equal(expiryEvents.length, 1, 'expiry warning must be emitted once when alerts/silent exist');
      const expectedExpiryT = new Date(
        inputs.start.getFullYear(),
        inputs.start.getMonth(),
        inputs.start.getDate() + spec.horizonDays - 2,
        12,
      ).getTime();
      assert.equal(expiryEvents[0].t, expectedExpiryT, 'expiry warning must be at horizonDays - 2 noon');
    } else {
      assert.equal(expiryEvents.length, 0, 'expiry warning must not be emitted when no alerts/silent exist');
    }
  }),
);

const DAY_MS = 86400000;
const BASE_NOW_MS = new Date(2027, 9, 8, 12, 0, 0).getTime();

const healthSpecGen = gen.record({
  infoMode: gen.constantFrom('object', 'object', 'object', 'object', 'null', 'undefined'),
  remainingDeltaMs: gen.oneOf(
    gen.constantFrom(
      -DAY_MS, 0,
      3 * DAY_MS - 1, 3 * DAY_MS, 3 * DAY_MS + 1,
      7 * DAY_MS, null, NaN,
    ),
    gen.int({ min: -2 * DAY_MS, max: 10 * DAY_MS }),
  ),
  count: gen.constantFrom(undefined, -1, 0, 1, 10, 120, NaN),
  infoExact: gen.constantFrom(undefined, true, false),
  permMode: gen.constantFrom('object', 'object', 'object', 'null', 'undefined'),
  notif: gen.constantFrom(undefined, true, false),
  chan: gen.constantFrom(undefined, true, false),
  exact: gen.constantFrom(undefined, null, true, false),
});

propTest(
  'evaluateScheduleHealth enforces strict priority order (low_horizon > notif_off > exact_off > null) and 3-day boundary',
  property(healthSpecGen, (spec, cx) => {
    const nowMs = BASE_NOW_MS;
    const lastT = typeof spec.remainingDeltaMs === 'number' && Number.isFinite(spec.remainingDeltaMs)
      ? nowMs + spec.remainingDeltaMs
      : spec.remainingDeltaMs;

    const scheduleInfo = spec.infoMode === 'null'
      ? null
      : spec.infoMode === 'undefined'
        ? undefined
        : { lastT, count: spec.count, exact: spec.infoExact };

    const permState = spec.permMode === 'null'
      ? null
      : spec.permMode === 'undefined'
        ? undefined
        : { notif: spec.notif, chan: spec.chan, exact: spec.exact };

    const res = evaluateScheduleHealth(scheduleInfo, permState, nowMs);

    const hasHorizon = spec.infoMode === 'object' && typeof lastT === 'number' && Number.isFinite(lastT) && lastT > 0;
    const remainingDays = hasHorizon ? (lastT - nowMs) / DAY_MS : -Infinity;
    const zeroCount = spec.infoMode === 'object' && typeof spec.count === 'number' && Number.isFinite(spec.count) && spec.count <= 0;
    const isLowHorizon = spec.infoMode !== 'object' || zeroCount || !hasHorizon || remainingDays <= 3;
    const isNotifOff = spec.permMode === 'object' && (spec.notif === false || spec.chan === false);
    const exactMissing = spec.permMode !== 'object' || spec.exact === undefined || spec.exact === null;
    const isExactOff = (spec.permMode === 'object' && spec.exact === false) ||
      (exactMissing && spec.infoMode === 'object' && spec.infoExact === false);

    const expectedCode = isLowHorizon
      ? 'low_horizon'
      : isNotifOff
        ? 'notif_off'
        : isExactOff
          ? 'exact_off'
          : null;

    cx.collect(expectedCode || 'healthy');

    if (expectedCode === null) {
      assert.equal(res, null, 'healthy schedule with enabled permissions must return null');
    } else {
      assert.ok(res && typeof res === 'object', `expected ${expectedCode} object, got ${res}`);
      assert.equal(res.code, expectedCode, `expected priority code ${expectedCode}, got ${res.code}`);
      assert.equal(res.reason, res.code);
      assert.equal(res.type, res.code);
      assert.equal(res.action, res.actionType);
      assert.equal(res.message, res.text);
      assert.equal(res.message, res.summary);
      assert.ok(typeof res.message === 'string' && res.message.length > 0);
      assert.ok(typeof res.actionLabel === 'string' && res.actionLabel.length > 0);
    }
  }),
);

const invalidMutationGen = gen.record({
  kind: gen.constantFrom(
    'badHorizonLow',
    'badHorizonHigh',
    'badHorizonFloat',
    'missingRow',
    'extraRow',
    'wrongDateStr',
    'wrongDayNum',
    'badPrayerTime',
    'invalidStartDate',
    'nanPrayerDate',
  ),
  badTime: gen.constantFrom('', '24:00', '12:60', '5:00', 'ab:cd', null),
  badRowIdx: gen.int({ min: 0, max: 7 }),
  badPrayerKey: gen.constantFrom('imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'),
});

propTest(
  'buildAlarmPlan rejects invalid horizon, mismatched calendar rows, and malformed timestamps by returning null',
  property(invalidMutationGen, (mut, cx) => {
    cx.collect(mut.kind);
    const inputs = buildInputs({
      horizonDays: 7,
      startOffsetDays: 0,
      nowMin: 600,
      imsakMin: 300,
      gapGunes: 80,
      gapOgle: 360,
      gapIkindi: 180,
      gapAksam: 180,
      midnightYatsi: false,
      yatsiDelta: 75,
      useCurrentTimes: false,
      mode: 'bip',
      autoSilent: true,
      silentDurationMin: 30,
      fridaySilentDurationMin: 60,
      kerahatAlert: true,
      kerahatMinutes: 45,
      prayerAlerts: {
        imsak: { at: true, before: 0 },
        gunes: { at: false, before: 0 },
        ogle: { at: true, before: 10 },
        ikindi: { at: true, before: 0 },
        aksam: { at: true, before: 0 },
        yatsi: { at: true, before: 0 },
      },
    });

    if (mut.kind === 'badHorizonLow') inputs.horizonDays = 6;
    else if (mut.kind === 'badHorizonHigh') inputs.horizonDays = 31;
    else if (mut.kind === 'badHorizonFloat') inputs.horizonDays = 7.5;
    else if (mut.kind === 'missingRow') inputs.rows.pop();
    else if (mut.kind === 'extraRow') inputs.rows.push({ ...inputs.rows[inputs.rows.length - 1] });
    else if (mut.kind === 'wrongDateStr') inputs.rows[mut.badRowIdx].dateStr = '2020-01-01';
    else if (mut.kind === 'wrongDayNum') inputs.rows[mut.badRowIdx].day = 99;
    else if (mut.kind === 'badPrayerTime') inputs.rows[mut.badRowIdx][mut.badPrayerKey] = mut.badTime;
    else if (mut.kind === 'invalidStartDate') inputs.start = new Date(NaN);
    else if (mut.kind === 'nanPrayerDate') inputs.prayerDate = () => new Date(NaN);

    assert.equal(buildAlarmPlan(inputs), null, `mutation ${mut.kind} must return null`);
  }),
);


test('evaluateScheduleHealth treats explicit null exact permission as missing and reports exact_off when scheduleInfo.exact is false', () => {
  const nowMs = BASE_NOW_MS;
  const info = { lastT: nowMs + 10 * DAY_MS, count: 30, exact: false };
  const perm = { notif: true, chan: true, exact: null };
  const res = evaluateScheduleHealth(info, perm, nowMs);
  assert.ok(res, 'exact null + scheduleInfo.exact=false must not be treated as healthy');
  assert.equal(res.code, 'exact_off');
  assert.equal(res.action, 'open_exact');
});
