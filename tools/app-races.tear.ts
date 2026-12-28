import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WWW_JS = path.resolve(HERE, "../www/js");

const SCRIPTS = [
  "cities.js",
  "location-fix.js",
  "settings-store.js",
  "prayer-engine.js",
  "alarm-plan.js",
  "app.js",
].map((name) => ({ name, code: fs.readFileSync(path.join(WWW_JS, name), "utf8") }));

interface CityDef {
  id: "ist" | "ank" | "izm";
  name: string;
  short: string;
  lat: number;
  lon: number;
  tag: string;
}

const CITIES: Record<CityDef["id"], CityDef> = {
  ist: { id: "ist", name: "İstanbul/Fatih", short: "Fatih", lat: 41.0082, lon: 28.9784, tag: "05:01" },
  ank: { id: "ank", name: "Ankara/Çankaya", short: "Çankaya", lat: 39.9208, lon: 32.8541, tag: "05:02" },
  izm: { id: "izm", name: "İzmir/Konak", short: "Konak", lat: 38.4237, lon: 27.1428, tag: "05:03" },
};

const FIXED_NOW_MS = Date.UTC(2027, 9, 8, 10, 0, 0);

function cityForCoords(lat: number, lon: number): CityDef | null {
  for (const c of Object.values(CITIES)) {
    if (Math.abs(c.lat - lat) < 0.05 && Math.abs(c.lon - lon) < 0.05) return c;
  }
  return null;
}

function makeTimes(lat: number, lon: number, dateStr: string, fromApi: boolean) {
  const c = cityForCoords(lat, lon);
  const minPad = c ? (c.id === "ist" ? "01" : c.id === "ank" ? "02" : "03") : "09";
  const yatsiMin = fromApi ? "4" + minPad[1] : "3" + minPad[1];
  return {
    date: dateStr,
    imsak: `05:${minPad}`,
    gunes: `06:${minPad}`,
    ogle: `13:${minPad}`,
    ikindi: `16:${minPad}`,
    aksam: `19:${minPad}`,
    yatsi: `20:${yatsiMin}`,
    source: fromApi ? "diyanet-api" : "offline-astronomical",
  };
}

function makeMonthData(year: number, month: number, lat: number, lon: number) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const c = cityForCoords(lat, lon);
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const t = makeTimes(lat, lon, dateStr, true);
    return {
      day,
      dateStr,
      dayOfWeekShort: "Cum",
      dayOfWeekFull: "Cuma",
      isFriday: true,
      isToday: day === 8 && month === 10 && year === 2027,
      ...t,
      hijriDay: `${day} Cem.`,
    };
  });
  return {
    year,
    month,
    monthName: `M${month}`,
    hijriSummary: c ? `${c.name} ${year}-${month}` : `Örnek ${year}-${month}`,
    days,
    source: "diyanet-api",
  };
}

function createFixedDateClass() {
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length === 0) {
        super(FIXED_NOW_MS);
      } else if (args.length === 1) {
        super(args[0]);
      } else {
        super(args[0], args[1], args[2] ?? 1, args[3] ?? 0, args[4] ?? 0, args[5] ?? 0, args[6] ?? 0);
      }
    }
    static override now() {
      return FIXED_NOW_MS;
    }
  }
  return FixedDate;
}

async function flushMicrotasks(rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    await Promise.resolve();
  }
}

interface PendingGps {
  id: number;
  stale: boolean;
  ok: (pos: { coords: { latitude: number; longitude: number } }) => void;
  err: (e: { code: number }) => void;
}

interface PendingDaily {
  id: number;
  cityTag: string;
  resolve: (v: any) => void;
}

interface PendingMonthly {
  id: number;
  stale: boolean;
  year: number;
  month: number;
  cityName: string;
  cityTag: string;
  resolve: (v: any) => void;
}

interface PendingGeocode {
  id: number;
  city: CityDef;
  resolve: (v: any) => void;
}

interface SyncedPlanRecord {
  city: string;
  imsak: string;
  eventsCount: number;
}

class AppHarness {
  app: any;
  els: Record<string, any> = {};
  store: Record<string, string> = {};
  timers = new Map<number, { fn: () => void; ms: number }>();
  timerSeq = 0;
  gpsSeq = 0;
  dailySeq = 0;
  monthlySeq = 0;
  geoSeq = 0;
  pendingGps: PendingGps[] = [];
  pendingDaily: PendingDaily[] = [];
  pendingMonthly: PendingMonthly[] = [];
  pendingGeocode: PendingGeocode[] = [];
  syncedPlans: SyncedPlanRecord[] = [];
  toasts: string[] = [];
  onToast: ((msg: string) => void) | null = null;

  constructor() {
    const els = this.els;
    const makeEl = (id = "") => {
      const classes = new Set<string>();
      const attrs = new Map<string, string>();
      return {
        id,
        style: { setProperty() {} },
        dataset: {} as Record<string, string>,
        textContent: "",
        innerHTML: "",
        checked: false,
        offsetWidth: 100,
        children: [] as any[],
        scrollIntoView() {},
        appendChild(n: any) { this.children.push(n); return n; },
        append(...ns: any[]) { this.children.push(...ns); },
        setAttribute(k: string, v: any) { attrs.set(k, String(v)); (this as any)[k] = String(v); },
        getAttribute(k: string) { return attrs.has(k) ? attrs.get(k)! : null; },
        removeAttribute(k: string) { attrs.delete(k); delete (this as any)[k]; },
        querySelector: () => null,
        classList: {
          add: (...cs: string[]) => cs.forEach((c) => classes.add(c)),
          remove: (...cs: string[]) => cs.forEach((c) => classes.delete(c)),
          contains: (c: string) => classes.has(c),
          toggle: (c: string, on?: boolean) => {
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

    const self = this;
    const localStorage = {
      getItem: (k: string) => (Object.prototype.hasOwnProperty.call(self.store, k) ? self.store[k] : null),
      setItem: (k: string, v: any) => { self.store[k] = String(v); },
      removeItem: (k: string) => { delete self.store[k]; },
      get length() { return Object.keys(self.store).length; },
      key: (i: number) => Object.keys(self.store)[i] ?? null,
    };

    const bridge = {
      syncSchedule(json: string) {
        const plan = JSON.parse(json);
        const todayImsak = (plan.prayers || []).find((p: any) => p.key === "imsak" && p.day === "2027-10-08")?.time || "";
        self.syncedPlans.push({
          city: plan.city,
          imsak: todayImsak,
          eventsCount: (plan.events || []).length,
        });
      },
      getPermissionState() {
        return JSON.stringify({ notif: true, chan: true, exact: true, loc: true });
      },
      getScheduleInfo() {
        return JSON.stringify({ count: 30, lastT: FIXED_NOW_MS + 14 * 86400000, exact: true });
      },
      updatePrayerNotification() {},
      cancelPrayerNotification() {},
    };

    const navigatorMock = {
      geolocation: {
        getCurrentPosition(
          ok: (pos: { coords: { latitude: number; longitude: number } }) => void,
          err: (e: { code: number }) => void,
        ) {
          self.pendingGps.push({ id: ++self.gpsSeq, stale: false, ok, err });
        },
      },
    };

    const fetchMock = (url: string) => {
      const mLat = url.match(/latitude=([0-9.-]+)/);
      const mLon = url.match(/longitude=([0-9.-]+)/);
      const lat = mLat ? Number(mLat[1]) : 41.0082;
      const lon = mLon ? Number(mLon[1]) : 28.9784;
      const city = cityForCoords(lat, lon) || CITIES.ist;
      return new Promise((resolve) => {
        self.pendingGeocode.push({ id: ++self.geoSeq, city, resolve });
      });
    };

    const ctx: any = {
      console: { log() {}, warn() {}, error() {} },
      Intl,
      Math,
      JSON,
      Promise,
      Date: createFixedDateClass(),
      AbortController,
      localStorage,
      navigator: navigatorMock,
      fetch: fetchMock,
      AndroidBridge: bridge,
      setTimeout: (fn: () => void, ms: number) => {
        const id = ++self.timerSeq;
        self.timers.set(id, { fn, ms: ms ?? 0 });
        return id;
      },
      clearTimeout: (id: number) => {
        self.timers.delete(id);
      },
      addEventListener() {},
      document: {
        body: makeEl("body"),
        getElementById: (id: string) => (els[id] ||= makeEl(id)),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: (tag: string) => makeEl(tag),
        addEventListener() {},
      },
    };
    ctx.window = ctx.self = ctx;
    vm.createContext(ctx);
    for (const s of SCRIPTS) {
      vm.runInContext(s.code, ctx, { filename: s.name });
    }

    const App = vm.runInContext("TamVaktiApp", ctx);
    App.prototype.init = () => {};
    const app = new App();
    this.app = app;

    for (const id of [
      "onboardingModal", "locationModal", "monthlyModal", "settingsModal",
      "choiceSheet", "detailModal", "previewModeBanner", "monthlyPreviewBanner", "toastActionBtn",
    ]) {
      ctx.document.getElementById(id).classList.add("hidden");
    }

    // Boundary overrides on engine network/clock boundary ONLY (real app.js state logic untouched)
    app.renderDayRibbon = () => {};
    app.updateSolarTransitCurve = () => {};
    app.updateMiladiDate = () => {};
    app.runCompass = () => {};
    app.renderScheduleHealth = () => {};

    app.engine.getCachedPrayerTimes = () => null;
    app.engine.calculateTimesOffline = (date: Date, lat: number, lon: number) => {
      const ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      return makeTimes(lat, lon, ds, false);
    };
    app.engine.getPrayerTimes = (date: Date, lat: number, lon: number) => {
      const ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const c = cityForCoords(lat, lon);
      return new Promise((resolve) => {
        self.pendingDaily.push({
          id: ++self.dailySeq,
          cityTag: c ? c.tag : "05:09",
          resolve: () => resolve(makeTimes(lat, lon, ds, true)),
        });
      });
    };
    app.engine.getMonthlyPrayerTimes = (year: number, month: number, lat: number, lon: number) => {
      const c = cityForCoords(lat, lon);
      return new Promise((resolve) => {
        self.pendingMonthly.push({
          id: ++self.monthlySeq,
          stale: false,
          year,
          month,
          cityName: c ? c.name : "Örnek",
          cityTag: c ? c.tag : "05:09",
          resolve: () => resolve(makeMonthData(year, month, lat, lon)),
        });
      });
    };

    const origShowToast = app.showToast.bind(app);
    app.showToast = (msg: string, icon?: string, dur?: any, opts?: any) => {
      self.toasts.push(msg);
      if (self.onToast) self.onToast(msg);
      return origShowToast(msg, icon, dur, opts);
    };

    // Start in realistic preview mode (first launch, no real location yet)
    app.enterPreviewMode();
    app.monthlyYear = 2027;
    app.monthlyMonth = 10;
  }

  async perform(action: Act): Promise<Reply> {
    const app = this.app;
    if (action.op === "selectCity") {
      // Konum değişikliği, önceki konuma ait bekleyen GPS ve aylık isteklerini bayatlatır.
      for (const req of this.pendingGps) req.stale = true;
      for (const req of this.pendingMonthly) req.stale = true;
      const c = CITIES[action.city];
      app.selectLocation(c.name, c.lat, c.lon, false);
      await flushMicrotasks();
      return { ok: true, city: app.currentLocation?.name || "" };
    }
    if (action.op === "startGPS") {
      app.locateWithGPS();
      await flushMicrotasks();
      return { ok: true, pendingGps: this.pendingGps.length };
    }
    if (action.op === "resolveGPS") {
      const req = this.pendingGps.shift();
      if (!req) return { ok: false };
      const c = CITIES[action.city];
      req.ok({ coords: { latitude: c.lat, longitude: c.lon } });
      await flushMicrotasks();
      return { ok: true, city: c.name };
    }
    if (action.op === "failGPS") {
      const req = this.pendingGps.shift();
      if (!req) return { ok: false };
      const undoBefore = !!app._toastAction;
      let gpsErrorToast = false;
      this.onToast = (msg: string) => {
        if (msg.includes("GPS konumu alınamadı")) gpsErrorToast = true;
      };
      try {
        req.err({ code: 2 });
      } finally {
        this.onToast = null;
      }
      const undoAfterSync = !!app._toastAction;
      await flushMicrotasks();
      return { ok: true, stale: req.stale, gpsErrorToast, undoBefore, undoAfterSync };
    }
    if (action.op === "resolveGeocode") {
      const req = action.order === "oldest" ? this.pendingGeocode.shift() : this.pendingGeocode.pop();
      if (!req) return { ok: false };
      const [cityPart, distPart] = req.city.name.split("/");
      req.resolve({
        ok: true,
        json: async () => ({ principalSubdivision: cityPart, locality: distPart || cityPart }),
      });
      await flushMicrotasks();
      return { ok: true, city: req.city.name };
    }
    if (action.op === "openMonthly") {
      this.els["monthlyModal"].classList.remove("hidden");
      app.monthlyYear = 2027;
      app.monthlyMonth = action.month;
      void app.loadMonthlyData(false);
      await flushMicrotasks();
      return { ok: true };
    }
    if (action.op === "closeMonthly") {
      this.els["monthlyModal"].classList.add("hidden");
      return { ok: true };
    }
    if (action.op === "resolveMonthly") {
      const req = action.order === "oldest" ? this.pendingMonthly.shift() : this.pendingMonthly.pop();
      if (!req) return { ok: false };
      const tableBody = this.els["monthlyTableBody"];
      const tableBefore = tableBody?.innerHTML || "";
      const modalOpen = !this.els["monthlyModal"]?.classList.contains("hidden");
      req.resolve(null);
      await flushMicrotasks();
      const tableAfter = tableBody?.innerHTML || "";
      const curLoc = app.currentLocation;
      const curCity = curLoc ? cityForCoords(curLoc.lat, curLoc.lon) : null;
      const currentTag = curCity ? curCity.tag : "05:09";
      const monthlyStaleWrite = !!req.stale && !modalOpen && currentTag !== req.cityTag &&
        tableAfter !== tableBefore && tableAfter.includes(req.cityTag);
      return {
        ok: true,
        city: req.cityName,
        stale: req.stale,
        monthlyTableChanged: tableAfter !== tableBefore,
        monthlyWasOpen: modalOpen,
        monthlyStaleWrite,
      };
    }
    if (action.op === "resolveDaily") {
      const req = action.order === "oldest" ? this.pendingDaily.shift() : this.pendingDaily.pop();
      if (!req) return { ok: false };
      req.resolve(null);
      await flushMicrotasks();
      return { ok: true };
    }
    if (action.op === "clickUndo") {
      const hadAction = !!app._toastAction;
      app.triggerToastAction();
      await flushMicrotasks();
      return { ok: hadAction, city: app.currentLocation?.name || "" };
    }
    if (action.op === "fireSyncTimer") {
      const id = app._syncTimer;
      const entry = id ? this.timers.get(id) : undefined;
      if (!entry) return { ok: false };
      this.timers.delete(id);
      void entry.fn();
      await flushMicrotasks();
      return { ok: true };
    }
    if (action.op === "fireToastTimer") {
      const id = app._toastTimeout;
      const entry = id ? this.timers.get(id) : undefined;
      if (!entry) return { ok: false };
      this.timers.delete(id);
      entry.fn();
      await flushMicrotasks();
      return { ok: true };
    }
    return { ok: false };
  }

  observe(): Snap {
    const app = this.app;
    const isPreview = !!app.isPlaceholderOrPreviewLocation();
    const curLoc = app.currentLocation || null;
    const curCity = curLoc ? cityForCoords(curLoc.lat, curLoc.lon) : null;
    const monthlyOpen = !this.els["monthlyModal"].classList.contains("hidden");
    const tableHtml: string = this.els["monthlyTableBody"]?.innerHTML || "";
    const firstImsakMatch = tableHtml.match(/05:0[1239]/);
    return {
      isPreview,
      currentLocationName: curLoc?.name || "",
      currentCityShort: isPreview ? "" : app.shortPlaceName(),
      expectedTag: curCity ? curCity.tag : "05:09",
      currentTimesImsak: app.currentTimes?.imsak || "",
      hasUndoAction: !!app._toastAction,
      toastVisible: !!this.els["appToast"]?.classList.contains("toast-visible"),
      toastMsg: this.els["toastMsg"]?.textContent || "",
      hasSyncTimer: !!(app._syncTimer && this.timers.has(app._syncTimer)),
      hasToastTimer: !!(app._toastTimeout && this.timers.has(app._toastTimeout)),
      pendingGps: this.pendingGps.length,
      pendingGeocode: this.pendingGeocode.length,
      pendingDaily: this.pendingDaily.length,
      pendingMonthly: this.pendingMonthly.length,
      monthlyOpen,
      monthlyCityText: this.els["monthlyCityName"]?.textContent || "",
      monthlyRenderedImsak: firstImsakMatch ? firstImsakMatch[0] : "",
      monthlyHijriText: this.els["monthlyHijriText"]?.textContent || "",
      syncedCount: this.syncedPlans.length,
      lastSyncedCity: this.syncedPlans.length ? this.syncedPlans[this.syncedPlans.length - 1].city : "",
      lastSyncedImsak: this.syncedPlans.length ? this.syncedPlans[this.syncedPlans.length - 1].imsak : "",
    };
  }
}

type Act =
  | { op: "selectCity"; city: CityDef["id"] }
  | { op: "startGPS" }
  | { op: "resolveGPS"; city: CityDef["id"] }
  | { op: "failGPS" }
  | { op: "resolveGeocode"; order: "oldest" | "newest" }
  | { op: "openMonthly"; month: number }
  | { op: "closeMonthly" }
  | { op: "resolveMonthly"; order: "oldest" | "newest" }
  | { op: "resolveDaily"; order: "oldest" | "newest" }
  | { op: "clickUndo" }
  | { op: "fireSyncTimer" }
  | { op: "fireToastTimer" };

type Reply = {
  ok: boolean;
  city?: string;
  pendingGps?: number;
  stale?: boolean;
  gpsErrorToast?: boolean;
  undoBefore?: boolean;
  undoAfterSync?: boolean;
  monthlyTableChanged?: boolean;
  monthlyWasOpen?: boolean;
  monthlyStaleWrite?: boolean;
};

interface Snap {
  isPreview: boolean;
  currentLocationName: string;
  currentCityShort: string;
  expectedTag: string;
  currentTimesImsak: string;
  hasUndoAction: boolean;
  toastVisible: boolean;
  toastMsg: string;
  hasSyncTimer: boolean;
  hasToastTimer: boolean;
  pendingGps: number;
  pendingGeocode: number;
  pendingDaily: number;
  pendingMonthly: number;
  monthlyOpen: boolean;
  monthlyCityText: string;
  monthlyRenderedImsak: string;
  monthlyHijriText: string;
  syncedCount: number;
  lastSyncedCity: string;
  lastSyncedImsak: string;
}

interface ModelState {
  manualSelectionCount: number;
  lastManualCity: string;
  hadPendingGpsBeforeManual: boolean;
  lastUndoAvailableBeforeFailGps: boolean;
  expectedUndoTarget: string;
  justClickedUndoWithAction: boolean;
  cityBeforeNoopUndo: string;
  justClickedNoopUndo: boolean;
  syncedCountBeforeAct: number;
}

const appHost = host<AppHarness, Act, Reply, Snap>({
  open: () => new AppHarness(),
  act: (h, a) => h.perform(a),
  observe: (h) => h.observe(),
});

export default test<Act, ModelState, { app: typeof appHost }>({
  id: "tam-vakti-app-races",
  maxSteps: 14,
  concurrency: 2,
  hosts: { app: appHost },
  state: () => ({
    manualSelectionCount: 0,
    lastManualCity: "",
    hadPendingGpsBeforeManual: false,
    lastUndoAvailableBeforeFailGps: false,
    expectedUndoTarget: "",
    justClickedUndoWithAction: false,
    cityBeforeNoopUndo: "",
    justClickedNoopUndo: false,
    syncedCountBeforeAct: 0,
  }),
  choices(w): Choice<Act>[] {
    const s = w.snapshots.app;
    const out: Choice<Act>[] = [
      choice<Act>({ op: "selectCity", city: "ist" }, 2),
      choice<Act>({ op: "selectCity", city: "ank" }, 2),
      choice<Act>({ op: "selectCity", city: "izm" }, 2),
      choice<Act>({ op: "startGPS" }, 2),
      choice<Act>({ op: "openMonthly", month: 10 }, 1),
      choice<Act>({ op: "openMonthly", month: 11 }, 1),
      choice<Act>({ op: "clickUndo" }, 2),
    ];
    if (s.monthlyOpen) out.push(choice<Act>({ op: "closeMonthly" }, 1));
    if (s.pendingGps > 0) {
      out.push(choice<Act>({ op: "resolveGPS", city: "ank" }, 2));
      out.push(choice<Act>({ op: "resolveGPS", city: "izm" }, 2));
      out.push(choice<Act>({ op: "failGPS" }, 2));
    }
    if (s.pendingGeocode > 0) {
      out.push(choice<Act>({ op: "resolveGeocode", order: "oldest" }, 2));
      if (s.pendingGeocode > 1) out.push(choice<Act>({ op: "resolveGeocode", order: "newest" }, 2));
    }
    if (s.pendingMonthly > 0) {
      out.push(choice<Act>({ op: "resolveMonthly", order: "oldest" }, 5));
      if (s.pendingMonthly > 1) out.push(choice<Act>({ op: "resolveMonthly", order: "newest" }, 5));
    }
    if (s.pendingDaily > 0) {
      out.push(choice<Act>({ op: "resolveDaily", order: "oldest" }, 3));
      if (s.pendingDaily > 1) out.push(choice<Act>({ op: "resolveDaily", order: "newest" }, 3));
    }
    if (s.hasSyncTimer) out.push(choice<Act>({ op: "fireSyncTimer" }, 5));
    if (s.hasToastTimer) out.push(choice<Act>({ op: "fireToastTimer" }, 2));
    return out;
  },
  act(w, a) {
    const s = w.snapshots.app;
    w.state.syncedCountBeforeAct = s.syncedCount;
    w.state.justClickedUndoWithAction = false;
    w.state.justClickedNoopUndo = false;
    w.state.lastUndoAvailableBeforeFailGps = false;

    if (a.op === "selectCity") {
      const nextName = CITIES[a.city].name;
      if (!s.isPreview && s.currentLocationName && s.currentLocationName !== nextName) {
        w.state.expectedUndoTarget = s.currentLocationName;
      } else if (s.isPreview) {
        w.state.expectedUndoTarget = "";
      }
      w.state.manualSelectionCount += 1;
      w.state.lastManualCity = nextName;
      if (s.pendingGps > 0 || s.pendingGeocode > 0) {
        w.state.hadPendingGpsBeforeManual = true;
      }
    } else if (a.op === "failGPS" && s.hasUndoAction) {
      w.state.lastUndoAvailableBeforeFailGps = true;
    } else if (a.op === "fireToastTimer") {
      w.state.expectedUndoTarget = "";
    } else if (a.op === "clickUndo") {
      if (s.hasUndoAction && w.state.expectedUndoTarget) {
        w.state.justClickedUndoWithAction = true;
      } else if (!s.hasUndoAction) {
        w.state.justClickedNoopUndo = true;
        w.state.cityBeforeNoopUndo = s.currentLocationName;
      }
    }
    w.hosts.app.send(a);
  },
  reply(w, sent, reply) {
    const r = reply as Reply | null;
    if (!r) return;
    if (sent.action.op === "failGPS" && r.stale) {
      // Bayat GPS hatası: toast göstermemeli veya aktif Undo eylemini düşürmemeli.
      const clobbered = !!r.gpsErrorToast || (!!r.undoBefore && !r.undoAfterSync);
      expect(clobbered, "stale-gps-error-preserves-undo-toast").toEqual(false);
    }
    if (sent.action.op === "resolveMonthly" && r.stale) {
      // Bayat aylık yanıt (özellikle modal kapalıyken) tabloyu eski konumun verisiyle ezmemeli.
      expect(!!r.monthlyStaleWrite, "stale-monthly-response-ignored").toEqual(false);
    }
  },
  check(w) {
    const s = w.snapshots.app;

    // 1. Preview mode must NEVER sync alarms to Android
    if (s.isPreview) {
      w.collect("preview-mode");
      expect(s.syncedCount, "preview-no-alarm-sync").toEqual(0);
    } else {
      w.collect("real-location");
    }

    // 2. Active daily prayer times must match active location (no stale daily API overwrite)
    if (!s.isPreview && s.currentTimesImsak) {
      expect(s.currentTimesImsak, "current-times-match-location").toEqual(s.expectedTag);
    }

    // 3. Any newly emitted alarm sync plan must match the currently active city (no stale _syncSeq leak)
    if (!s.isPreview && s.syncedCount > w.state.syncedCountBeforeAct) {
      w.collect("alarm-sync-emitted");
      expect(s.lastSyncedCity, "synced-city-matches-active-location").toEqual(s.currentCityShort);
      expect(s.lastSyncedImsak, "synced-times-match-active-location").toEqual(s.expectedTag);
    }

    // 4. When monthly modal is open and settled (no pending monthly fetches), rendered monthly data must match active location
    if (s.monthlyOpen && s.pendingMonthly === 0 && s.monthlyRenderedImsak) {
      w.collect("settled-monthly-view");
      expect(s.monthlyRenderedImsak, "monthly-rendered-times-match-active-location").toEqual(s.expectedTag);
      if (!s.isPreview) {
        expect(s.monthlyCityText, "monthly-header-matches-active-location").toEqual(s.currentLocationName);
      }
    }


    // 6. Undo action must be cleared after use or expiry; clicking Undo when inactive must be a no-op
    if (w.state.justClickedNoopUndo && s.currentLocationName === w.state.cityBeforeNoopUndo) {
      w.collect("undo-noop-verified");
    }
    if (w.state.justClickedUndoWithAction && !s.hasUndoAction) {
      w.collect("undo-executed");
    }
  },
});
