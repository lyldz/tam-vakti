/**
 * Tam Vakti - Minimalist Adaçayı Yeşili & Sade Vakit / Kıble Kontrolcüsü
 * Sürüm: v2.18.1
 */

const PRAYER_LIST = [
  { key: "imsak", name: "İmsak", arabic: "الفجر", iconSvg: "assets/icons/imsak.svg" },
  { key: "gunes", name: "Güneş", arabic: "الشروق", iconSvg: "assets/icons/gunes.svg" },
  { key: "ogle", name: "Öğle", arabic: "الظهر", iconSvg: "assets/icons/ogle.svg" },
  { key: "ikindi", name: "İkindi", arabic: "العصر", iconSvg: "assets/icons/ikindi.svg" },
  { key: "aksam", name: "Akşam", arabic: "المغرب", iconSvg: "assets/icons/aksam.svg" },
  { key: "yatsi", name: "Yatsı", arabic: "العشاء", iconSvg: "assets/icons/yatsi.svg" }
];

const POLICY_URL = "https://lyldz.github.io/tam-vakti/";

// Erişilebilirlik: odak tuzağı ve arka plan inert yönetimi bu pencerelere uygulanır.
const MODAL_IDS = [
  "monthlyModal", "settingsModal", "choiceSheet", "locationModal",
  "aboutModal", "detailModal", "updateFoundModal", "onboardingModal"
];

const DOWNLOAD_BTN_HTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v12m0 0l-5-5m5 5l5-5M5 20h14"/></svg><span>İndir</span>`;

// Gelişmiş ayarlar: eskiden koda gömülü olan değerler (varsayılanlar eskisiyle aynı)
const EXT_EXTRA_DEFAULTS = {
  onlineGeocode: true,
  autoLocationIntervalMin: 15,
  autoLocationHysteresisKm: 1,
  updateDismissHours: 24,
  updateCheckTimeoutSec: 5,
  geocodeTimeoutSec: 2,
  scheduleHorizonDays: 30,
  scheduleSyncDelayMs: 600,
  fullScreenKeepScreenSec: 60,
  fullScreenAutoCloseMin: 5
};
const EXT_NUM_DEFS = {
  autoLocationIntervalMin: {
    title: "Konum denetim aralığı", desc: "Otomatik konum açıkken, uygulama öne gelince GPS'e en sık ne kadar aralıkla bakılsın.",
    opts: [1, 5, 15, 30, 60, 120], unit: "dk", def: 15
  },
  autoLocationHysteresisKm: {
    title: "Konum değişim eşiği", desc: "Yeni ilçe merkezi, kayıtlı yerden en az bu kadar km daha yakın değilse vakitler taşınmaz (sınırda gidip gelmeyi önler).",
    opts: [0, 0.5, 1, 2, 5], unit: "km", def: 1
  },
  updateDismissHours: {
    title: "Güncelleme hatırlatma aralığı", desc: "Aynı sürüm için \"sonra\" dediğinizde pencere ne kadar süre tekrar gösterilmesin.",
    opts: [1, 6, 12, 24, 48, 168], unit: "sa", def: 24
  },
  updateCheckTimeoutSec: {
    title: "Güncelleme denetimi zaman aşımı", desc: "Yeni sürüm sorgusunun en fazla bekleyeceği süre.",
    opts: [2, 5, 10, 20, 30], unit: "sn", def: 5
  },
  geocodeTimeoutSec: {
    title: "Çevrimiçi ilçe adı zaman aşımı", desc: "GPS konumundan ilçe adı sorgusunun en fazla bekleyeceği süre; aşılırsa çevrimdışı ad kullanılır.",
    opts: [1, 2, 4, 8, 10], unit: "sn", def: 2
  },
  scheduleHorizonDays: {
    title: "Alarm ufku", desc: "Uygulama açılmasa da alarmların kaç gün ilerisi için hazırlanacağı.",
    opts: [7, 14, 21, 30], unit: "gün", def: 30
  },
  scheduleSyncDelayMs: {
    title: "Alarm eşitleme gecikmesi", desc: "Bir ayar değiştikten sonra alarmların yeniden kurulmadan önce beklenen süre.",
    opts: [200, 600, 1000, 2000, 3000], unit: "ms", def: 600
  },
  fullScreenKeepScreenSec: {
    title: "Tam ekran ekran açık kalma süresi", desc: "Tam ekran vakit bildiriminde ekranın zorla açık tutulacağı süre (pil/OLED koruması).",
    opts: [15, 30, 60, 120, 300], unit: "sn", def: 60
  },
  fullScreenAutoCloseMin: {
    title: "Tam ekran otomatik kapanma", desc: "Tam ekran vakit bildiriminin kendiliğinden kapanacağı süre.",
    opts: [1, 3, 5, 10, 30], unit: "dk", def: 5
  }
};

class TamVaktiApp {
  // Kurulum sihirbazı sürümü: artırılınca sihirbaz mevcut kullanıcılara bir kez daha açılır
  static ONBOARDING_VERSION = 2;
  // Özgün, sentezlenmiş sade hatırlatma sesleri (tools/sounds/make-tones.py; ezan değildir)
  static TONES = [
    { id: "telefon", label: "Telefon sesi", desc: "Telefonun kendi bildirim sesi" },
    { id: "cagri", label: "Çağrı", desc: "İki notalı yumuşak zil" },
    { id: "billur", label: "Billur", desc: "Tek, berrak çan" },
    { id: "seher", label: "Seher", desc: "Yükselen üç nota" },
    { id: "damla", label: "Damla", desc: "İki kısa yumuşak vuruş" },
    { id: "sabahcani", label: "Sabah Çanı", desc: "Cam çan, dört notalı" },
    { id: "sudamlasi", label: "Su Damlası", desc: "Üç yumuşak damla" },
    { id: "neynefesi", label: "Ney Nefesi", desc: "Nefesli, hicaz havasında" },
    { id: "udteli", label: "Ud Teli", desc: "Hicaz arpej, ud teli" },
    { id: "kanun", label: "Kanun Çiseleyişi", desc: "Hızlı inen kanun notaları" },
    { id: "akor", label: "Yumuşak Akor", desc: "Sakin, uzun sönümlü akor" }
  ];

  static THEMES = [
    { id: "arctic", label: "Arctic koyu", desc: "Varsayılan lacivert ve camgöbeği koyu tema" },
    { id: "amoled", label: "AMOLED saf siyah", desc: "OLED ekranlar için saf siyah zemin" }
  ];
  static FONT_SCALES = [
    { id: "small", label: "Küçük", desc: "Daha kompakt metin (%90)" },
    { id: "normal", label: "Normal", desc: "Varsayılan okunaklı boyut (%100)" },
    { id: "large", label: "Büyük", desc: "Daha rahat okuma (%110)" },
    { id: "xlarge", label: "Çok Büyük", desc: "En yüksek okunaklılık (%120)" }
  ];

  constructor() {
    window.app = this;
    window.onNativeCompassUpdate = (heading, accuracy, pitch, roll) => {
      this.onNativeCompassUpdate(heading, accuracy, pitch, roll);
    };

    this.engine = new PrayerEngine();
    this.compass = null;

    this.currentLocation = this.loadSavedLocation();
    this.currentTimes = null;
    this.activePrayerKey = null;
    this.peekTomorrow = false;
    this._tomorrowPreview = null;

    // Ses Tercihleri
    this.prayerAlerts = this.loadPrayerAlerts();

    // Sabit Bildirim Tercihi (Varsayılan: Açık)
    this.ongoingNotifEnabled = this.loadOngoingNotifSetting();

    // Otomatik Güncelleme Sistemi (GitHub Releases)
    // Dağıtım: "play" (kendini güncelleme yok), "github" (APK güncelleyici var) veya "web"
    this.distribution = (window.AndroidBridge && window.AndroidBridge.getDistribution) ? window.AndroidBridge.getDistribution() : "web";
    this.canSelfUpdate = this.distribution !== "play";
    this.currentVersion = "v2.18.1";
    this.versionCodename = "Dahve";
    this.versionDisplay = "v2.18.1 • Dahve";
    this.onboardingStep = 1;
    this.monthlyYear = null;
    this.monthlyMonth = null;
    this.updateInfo = null;
    this.isDownloadingUpdate = false;

    this.autoSilent = localStorage.getItem("tamvakti_auto_silent") !== "false";
    this.autoLocation = localStorage.getItem("tamvakti_auto_location") === "true";
    // Ana ekran görünümü: "detail" (varsayılan, ilk açılışta) veya "focus" (sade odak) — son bırakılan hal kalıcı saklanır
    this.homeMode = localStorage.getItem("tamvakti_home_mode") === "focus" ? "focus" : "detail";
    this.homeModeHintSeen = localStorage.getItem("tamvakti_home_mode_hint_seen") === "true";
    // Kişiselleştirme: tema (yalnızca arctic / amoled), yazı boyutu ölçeği ve hareket azaltma
    this.theme = localStorage.getItem("tamvakti_theme") === "amoled" ? "amoled" : "arctic";
    const savedFontScale = localStorage.getItem("tamvakti_font_scale");
    this.fontScale = TamVaktiApp.FONT_SCALES.some(f => f.id === savedFontScale) ? savedFontScale : "normal";
    this.reducedMotion = localStorage.getItem("tamvakti_reduced_motion") === "true";

    // Bildirim tercihleri
    // bip = telefonun kendi bildirim sesi, sessiz = yalnızca yazı (eski "ezan" ayarı bip'e taşınır)
    this.notifMode = localStorage.getItem("tamvakti_notif_mode") === "sessiz" ? "sessiz" : "bip";
    this.kerahatAlert = localStorage.getItem("tamvakti_kerahat_alert") !== "false";
    this.fullScreenAlert = localStorage.getItem("tamvakti_fullscreen_alert") === "true"; // varsayılan kapalı
    // Vakit bildirim sesi: "telefon" = telefonun bildirim sesi, ya da Tam Vakti'nin özgün sade tonlarından biri
    this.alertTone = localStorage.getItem("tamvakti_alert_tone") || "telefon";
    if (!TamVaktiApp.TONES.some(t => t.id === this.alertTone)) this.alertTone = "telefon";
    // Hesaplama yöntemi: "auto" = konuma göre en sık kullanılan yöntem; ya da CALC_METHODS anahtarı
    this.calcMethodPref = localStorage.getItem("tamvakti_calc_method") || "auto";
    // İhtiyat: tüm vakitlere eklenen dakika (Diyanet ± ayarı)
    this.timeOffsetMin = parseInt(localStorage.getItem("tamvakti_time_offset"), 10) || 0;
    this.loadExtSettings();
    this._syncSeq = 0;

    this.isFriday = false;

    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.checkAutoLocation(); });
    setTimeout(() => this.checkAutoLocation(true), 3000);

    this.init();
  }

  onNativeCompassUpdate(heading, accuracy, pitch, roll) {
    this.runCompass(compass => compass?.onNativeUpdate(heading, accuracy, pitch, roll));
  }

  runCompass(action) {
    try {
      action(this.compass);
    } catch (error) {
      const badge = document.getElementById("qiblaSensorBadge");
      if (badge) badge.textContent = "Pusula kullanılamıyor";
    }
  }

  retryQiblaSensor() {
    this.runCompass(compass => {
      if (compass && typeof compass.retrySensor === "function") compass.retrySensor();
      else if (compass && typeof compass.startCompass === "function") compass.startCompass();
    });
  }

  updateQiblaTarget(lat, lon, displayName) {
    if (!this.compass) return;
    const qibla = this.engine.calculateQibla(lat, lon);
    if (!Number.isFinite(qibla?.angle) || !Number.isFinite(qibla.distanceKm)) {
      throw new Error("Kıble açısı veya mesafesi geçersiz");
    }
    this.compass.setTargetQibla(qibla.angle, lat, lon);
    const labels = {
      qiblaAngleBig: `${Math.round(qibla.angle)}°`,
      headerQibla: `${Math.round(qibla.angle)}°`,
      qiblaDistanceSub: `Kâbe'ye ≈ ${qibla.distanceKm.toLocaleString("tr-TR")} km`,
      qiblaHeaderCity: displayName
    };
    for (const [id, value] of Object.entries(labels)) {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    }
  }

  loadOngoingNotifSetting() {
    const saved = localStorage.getItem("tamvakti_ongoing_notif");
    return saved !== null ? saved === "true" : true;
  }

  setOngoingNotifSetting(enabled) {
    this.ongoingNotifEnabled = enabled;
    localStorage.setItem("tamvakti_ongoing_notif", enabled ? "true" : "false");
    if (!this.isPlaceholderOrPreviewLocation()) {
      if (!enabled) {
        if (window.AndroidBridge && window.AndroidBridge.cancelPrayerNotification) {
          window.AndroidBridge.cancelPrayerNotification();
        }
      } else {
        if (window.AndroidBridge && window.AndroidBridge.requestNotificationPermission) {
          window.AndroidBridge.requestNotificationPermission();
        }
        this.evaluateCurrentPrayer();
      }
    }
    this.scheduleSync();
  }

  toggleOngoingNotification(checked) {
    this.setOngoingNotifSetting(checked);
  }

  // Bildirim ve başlıklarda yalnızca bulunulan yer gösterilir: "Konya/Ilgın" -> "Ilgın"
  shortPlaceName(name) {
    const n = String(name !== undefined ? name : (this.currentLocation && this.currentLocation.name) || "").trim();
    if (n.includes("/")) return n.split("/").pop().trim();
    if (n.includes(",")) return (n.split(",")[1] || n.split(",")[0]).trim();
    return n;
  }

  isPlaceholderOrPreviewLocation(loc = this.currentLocation) {
    return !loc || !!loc.isPlaceholder || !!loc.isPreview || loc.name === "Konum Seçiniz";
  }

  isPreviewMode() {
    return !!this.currentLocation && !!this.currentLocation.isPreview && !this.hasChosenLocation();
  }

  // Önizleme için cities.js içindeki doğrulanmış gerçek bir ilçe kaydını okur
  getPreviewLocation() {
    if (typeof TURKEY_CITIES !== "undefined" && Array.isArray(TURKEY_CITIES)) {
      const findDistrict = (cityName, distName) => {
        const city = TURKEY_CITIES.find(c => c && c.name === cityName);
        if (!city) return null;
        const dist = Array.isArray(city.districts) && city.districts.find(d => d && d.name === distName);
        if (dist) return { name: `${city.name}/${dist.name}`, lat: dist.lat, lon: dist.lon, isPlaceholder: true, isPreview: true };
        return { name: city.name, lat: city.lat, lon: city.lon, isPlaceholder: true, isPreview: true };
      };
      const found = findDistrict("İstanbul", "Kadıköy") || findDistrict("Ankara", "Çankaya");
      if (found) return found;
      const first = TURKEY_CITIES[0];
      if (first) return { name: first.name, lat: first.lat, lon: first.lon, isPlaceholder: true, isPreview: true };
    }
    return { name: "Konum Seçiniz", lat: 39.9179, lon: 32.8627, isPlaceholder: true, isPreview: true };
  }

  updatePreviewBanner() {
    const show = this.isPreviewMode() && !this.isOnboardingOpen();
    const banner = document.getElementById("previewModeBanner");
    if (banner) banner.classList.toggle("hidden", !show);
    const mBanner = document.getElementById("monthlyPreviewBanner");
    if (mBanner) mBanner.classList.toggle("hidden", !show);
    const txt = document.getElementById("previewBannerText");
    if (txt) txt.textContent = "Örnek konum — alarm kurulmadı";
    const btn = document.getElementById("previewSelectLocationBtn");
    if (btn && this.currentLocation && this.currentLocation.isPreview) {
      const locLabel = this.formatGpsPlace(this.currentLocation.name);
      btn.setAttribute("aria-label", locLabel ? `Örnek konum (${locLabel}) yerine konumumu seç` : "Konumumu seç");
    }
  }

  loadSavedLocation() {
    const saved = localStorage.getItem("tamvakti_active_location");
    if (saved) {
      try {
        let parsed = JSON.parse(saved);
        const fixed = window.TamVaktiLocationFix && window.TamVaktiLocationFix.fixLocation(parsed);
        if (fixed) {
          parsed = fixed;
          this._locationFixed = true;
          localStorage.setItem("tamvakti_active_location", JSON.stringify(parsed));
        }
        if (parsed && (parsed.name === "Konumum" || parsed.name === "Konum") && parsed.lat && parsed.lon) {
          const nearest = this.findNearestLocation(parsed.lat, parsed.lon);
          if (nearest) {
            parsed.name = (nearest.districtName && nearest.districtName !== "Merkez" && nearest.districtName !== nearest.cityName)
              ? `${nearest.cityName}/${nearest.districtName}`
              : nearest.cityName;
            localStorage.setItem("tamvakti_active_location", JSON.stringify(parsed));
          }
        }
        return parsed;
      } catch (e) {}
    }
    return { name: "Konum Seçiniz", lat: 39.9334, lon: 32.8597, isPlaceholder: true };
  }

  // Son seçilenlerdeki eski (yanlış) ilçe koordinatlarını da düzelt
  fixRecentLocations() {
    const fix = window.TamVaktiLocationFix;
    if (!fix) return;
    try {
      const list = JSON.parse(localStorage.getItem("tamvakti_recent_locations") || "[]");
      if (!Array.isArray(list)) return;
      let changed = false;
      const next = list.map(item => {
        const fixed = fix.fixLocation(item);
        if (fixed) changed = true;
        return fixed || item;
      });
      if (changed) localStorage.setItem("tamvakti_recent_locations", JSON.stringify(next));
    } catch (e) {}
  }

  saveLocation(loc) {
    this.currentLocation = loc;
    localStorage.setItem("tamvakti_active_location", JSON.stringify(loc));
    if (loc && !loc.isPlaceholder && loc.name && loc.name !== "Konum Seçiniz" && loc.lat != null && loc.lon != null) {
      try {
        const list = JSON.parse(localStorage.getItem("tamvakti_recent_locations") || "[]");
        const filtered = Array.isArray(list) ? list.filter(x => x && x.name !== loc.name) : [];
        filtered.unshift({ name: loc.name, lat: loc.lat, lon: loc.lon });
        localStorage.setItem("tamvakti_recent_locations", JSON.stringify(filtered.slice(0, 3)));
      } catch (e) {}
    }
  }

  async init() {
    this.setupModalA11y();
    if (this.engine && this.engine.pruneCache) this.engine.pruneCache();
    this.fixRecentLocations();
    this.renderCitySelector();
    this.runCompass(() => { this.compass = new QiblaCompass(this.engine); });

    // Eski kayıtlı 'Konumum' varsa otomatik ilçe/ile yükselt
    if (this.currentLocation && (this.currentLocation.name === "Konumum" || this.currentLocation.name === "Konum") && this.currentLocation.lat && this.currentLocation.lon) {
      const nearest = this.findNearestLocation(this.currentLocation.lat, this.currentLocation.lon);
      if (nearest) {
        this.currentLocation.name = (nearest.districtName && nearest.districtName !== "Merkez" && nearest.districtName !== nearest.cityName)
          ? `${nearest.cityName}/${nearest.districtName}`
          : nearest.cityName;
        this.saveLocation(this.currentLocation);
      }
    }

    // Modal açıldığında toggle durumunu senkronize et
    ["ongoingNotifToggle", "onboardingOngoingToggle"].forEach(id => {
      const cb = document.getElementById(id);
      if (cb) cb.checked = this.ongoingNotifEnabled;
    });

    // Bildirim izni: kurulum tamamlandıysa burada, değilse sihirbazın bildirim adımında istenir
    const setupDone = localStorage.getItem("tamvakti_onboarding_completed") === "true";
    if (setupDone && this.ongoingNotifEnabled && window.AndroidBridge && window.AndroidBridge.requestNotificationPermission) {
      window.AndroidBridge.requestNotificationPermission();
    }

    // Canlı Saat & Tarih Sayacı
    this.applyAppearanceSettings(false);
    this.bindReducedMotionListener();
    this.applyHomeMode(false);
    this.applyExtDisplaySettings();
    this.updateThumbNavState();
    setInterval(() => this.tick(), 1000);
    this.tick();
    window.addEventListener("online", () => this.refreshIfOffline());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.handleBack();
    });
    const bindTapOnce = (id, handler) => {
      const el = document.getElementById(id);
      if (!el || typeof el.addEventListener !== "function") return;
      if (typeof el.hasAttribute === "function" && el.hasAttribute("onclick")) return;
      if (el.dataset && el.dataset.tamvaktiBound === "1") return;
      if (el.dataset) el.dataset.tamvaktiBound = "1";
      el.addEventListener("click", handler);
    };
    bindTapOnce("dayPeekToggle", () => this.toggleTomorrowPeek());
    bindTapOnce("qiblaRetryBtn", () => this.retryQiblaSensor());
    this._updateDayPeekUi();

    if (this._locationFixed) {
      this.showToast(`${this.shortPlaceName()} koordinatı düzeltildi; vakitler ve alarmlar güncellendi.`, "📍", 6000);
    }
    await this.updatePrayers();
    if (typeof this.updateOnboardingLocationDisplay === "function") {
      this.updateOnboardingLocationDisplay();
    }

    // Kurulum sihirbazı: yalnızca ilk açılışta; konum kaybolduysa doğrudan konum adımından
    // Sihirbaz sürümü: yeni adımlar eklenince (v2: izin adımları) eski kullanıcılara bir kez daha gösterilir
    const onboardingDone = localStorage.getItem("tamvakti_onboarding_completed") === "true" &&
      (parseInt(localStorage.getItem("tamvakti_onboarding_version"), 10) || 1) >= TamVaktiApp.ONBOARDING_VERSION;
    const hasSavedLocation = !!localStorage.getItem("tamvakti_active_location");
    if (!onboardingDone) {
      this.openOnboarding(1);
    } else if (!hasSavedLocation) {
      this.openOnboarding("location");
    }

    // Eksik izin varsa (alarm / bildirim) bir kez nazikçe hatırlat
    if (this.permReminderHint) {
      setTimeout(() => {
        const p = this.getPermissionState();
        if (this.permReminderHint && p && !this._permHinted && (!p.exact || !p.notif) && localStorage.getItem("tamvakti_onboarding_completed") === "true") {
          this._permHinted = true;
          this.showToast("Uyarıların zamanında gelmesi için Ayarlar › İzinler bölümünü kontrol edin.", "⏰", 4500);
        }
      }, 5000);
    }

    // Arka planda sessizce yeni GitHub sürümünü denetle (bilinen sürüm için rozet hemen görünür)
    if (this.canSelfUpdate) {
      this.loadCachedUpdate();
      if (this.autoUpdateCheck) {
        setTimeout(() => this.checkForUpdates(true), 2500);
      }
    }
  }

  // Aktif hesaplama yöntemini (otomatik ya da seçilen) motora uygula; değiştiyse true döner
  applyCalcMethod() {
    const loc = this.currentLocation;
    let key = this.calcMethodPref;
    if (key === "auto" || !CALC_METHODS[key]) {
      key = (loc && loc.lat != null) ? this.engine.methodForLocation(loc.lat, loc.lon) : "diyanet";
    }
    const changed = this.engine.method !== key;
    this.engine.setMethod(key);
    return changed;
  }

  async updatePrayers() {
    const seq = (this._prayerSeq = (this._prayerSeq || 0) + 1);
    this.applyCalcMethod();
    const now = new Date();
    this._prayerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    this._prayerZoneOffset = now.getTimezoneOffset();
    const { lat, lon } = this.currentLocation;
    const today = this.prayerDay(now); // seçili yerin günü (dilim uyuşuyorsa telefon günü)

    // Şehir Rozeti
    const isPlaceholder = this.isPlaceholderOrPreviewLocation();
    const displayName = (this.currentLocation && this.currentLocation.isPreview)
      ? this.shortPlaceName()
      : (isPlaceholder ? "Konum Seçiniz" : this.shortPlaceName());
    const headerCityEl = document.getElementById("headerCityName");
    if (headerCityEl) headerCityEl.textContent = displayName;
    if (typeof this.updatePreviewBanner === "function") this.updatePreviewBanner();

    // Yarının gerçek imsak ve dünün yatsı saatini hazırla (gece yarısı geri sayım ve başlangıç saati için)
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const tomorrowRaw = (this.engine.getCachedPrayerTimes && this.engine.getCachedPrayerTimes(tomorrow, lat, lon))
      || this.engine.calculateTimesOffline(tomorrow, lat, lon);
    const tomorrowShifted = this.applyOffset(tomorrowRaw);
    this.tomorrowImsak = (tomorrowShifted && tomorrowShifted.imsak) || null;
    const tomorrowSnap = (this.engine.getDayPrayerSnapshot && !isPlaceholder)
      ? this.engine.getDayPrayerSnapshot(tomorrow, lat, lon)
      : null;
    this._tomorrowPreview = tomorrowSnap ? this.applyOffset(tomorrowSnap) : null;

    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yesterdayRaw = (this.engine.getCachedPrayerTimes && this.engine.getCachedPrayerTimes(yesterday, lat, lon))
      || this.engine.calculateTimesOffline(yesterday, lat, lon);
    const yesterdayShifted = this.applyOffset(yesterdayRaw);
    this.yesterdayYatsi = (yesterdayShifted && yesterdayShifted.yatsi) || null;
    this.yesterdayAksam = (yesterdayShifted && yesterdayShifted.aksam) || null;

    const renderNow = () => {
      this.updateMiladiDate();
      this.renderDayRibbon();
      this.evaluateCurrentPrayer();
      this.updateSolarTransitCurve();
    };

    // Yarın/dün değerlerini alarm planıyla aynı aylık kaynaktan tazele (ekran önce yerelle çizilir).
    const refreshAdjacent = async () => {
      const monthRows = {};
      const getRow = d => {
        const y = d.getFullYear(), m = d.getMonth() + 1;
        const key = `${y}-${m}`;
        if (!monthRows[key]) {
          monthRows[key] = Promise.resolve()
            .then(() => this.engine.getMonthlyPrayerTimes(y, m, lat, lon))
            .catch(() => null);
        }
        return monthRows[key].then(data => {
          const row = Array.isArray(data?.days) && data.days.find(x => x?.day === d.getDate());
          return hasValidPrayerTimes(row) ? row : null;
        });
      };
      const [tRow, yRow] = await Promise.all([getRow(tomorrow), getRow(yesterday)]);
      if (seq !== this._prayerSeq) return;
      if (!tRow && !yRow) return;
      if (tRow) {
        const shifted = this.applyOffset(tRow);
        if (shifted && shifted.imsak) this.tomorrowImsak = shifted.imsak;
        if (shifted) {
          const prev = this._tomorrowPreview || {};
          this._tomorrowPreview = {
            ...prev, ...shifted,
            hijri: prev.hijri || null,
            hijriDay: shifted.hijriDay || prev.hijriDay || null
          };
        }
      }
      if (yRow) {
        const shifted = this.applyOffset(yRow);
        if (shifted && shifted.yatsi) this.yesterdayYatsi = shifted.yatsi;
        if (shifted && shifted.aksam) this.yesterdayAksam = shifted.aksam;
      }
      renderNow();
    };

    // Önbellekte yoksa önce çevrimdışı hesapla ekranı gecikmesiz çiz, ardından API'yi bekle
    const cachedToday = this.engine.getCachedPrayerTimes ? this.engine.getCachedPrayerTimes(today, lat, lon) : null;
    this.currentTimes = this.applyOffset(cachedToday || this.engine.calculateTimesOffline(today, lat, lon));
    renderNow();
    this.scheduleSync();
    this.runCompass(() => this.updateQiblaTarget(lat, lon, displayName));
    this._adjacentRefresh = refreshAdjacent().catch(() => {});
    if (cachedToday) return;

    // Geciken yanıt, başka konum/yöntem için güncellenen ekranı geri almasın.
    const rawTimes = await this.engine.getPrayerTimes(today, lat, lon);
    if (seq !== this._prayerSeq) return;
    const updatedTimes = this.applyOffset(rawTimes);
    const changed = PRAYER_LIST.some(({ key }) => updatedTimes[key] !== this.currentTimes[key]);
    this.currentTimes = updatedTimes;

    renderNow();
    if (changed) this.scheduleSync();
  }

  // Çevrimdışı hesapla kalan vakit ya da alarm planını internet gelince yeniler.
  // Ağ yoksa hiçbir şeye dokunmaz; yalnızca saatler gerçekten değişirse haber verir.
  async refreshIfOffline() {
    const offline = t => !t || t.source === "offline-astronomical";
    const todayOffline = !!this.currentTimes && offline(this.currentTimes);
    if ((!todayOffline && !this._planOffline) || this._netRefreshing) return;
    if (this.isPlaceholderOrPreviewLocation()) return;
    this._netRefreshing = true;
    this._netRetryAt = Date.now();
    try {
      const { lat, lon } = this.currentLocation;
      this.applyCalcMethod();
      if (todayOffline) {
        if (offline(await this.engine.getPrayerTimes(this.prayerDay(new Date()), lat, lon))) return;
        const before = this.currentTimes;
        await this.updatePrayers();
        if (PRAYER_LIST.some(({ key }) => before[key] !== this.currentTimes[key])) {
          this.showToast("İnternet geldi; vakitler ve uyarılar güncellendi.", "🔄", 3500);
        }
      } else {
        const retryMonth = this._planOffline;
        const [y, m] = retryMonth;
        if (offline(await this.engine.getMonthlyPrayerTimes(y, m, lat, lon))) return;
        if (retryMonth === this._planOffline) this.scheduleSync();
      }
    } catch (e) {
      // Çevrimdışı/çevrimiçi tazeleme başarısız; mevcut yerel veri korunur.
    } finally {
      this._netRefreshing = false;
    }
  }

  // ==========================================
  // İHTİYAT (dakika ayarı)
  // ==========================================
  shiftTime(str, minutes) {
    if (!str || !/^\d{1,2}:\d{2}$/.test(str) || !minutes) return str;
    const [h, m] = str.split(":").map(Number);
    const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }

  applyOffset(times) {
    if (!times || !this.timeOffsetMin) return times;
    const out = { ...times };
    PRAYER_LIST.forEach(p => { out[p.key] = this.shiftTime(times[p.key], this.timeOffsetMin); });
    return out;
  }

  offsetLabel() {
    const o = this.timeOffsetMin;
    return `${o > 0 ? "+" : o < 0 ? "−" : "±"}${Math.abs(o)} dk`;
  }

  updateMiladiDate() {
    const now = this.prayerDay(new Date()); // seçili yerin günü
    const months = [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    ];
    const days = [
      "Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"
    ];

    const dayNum = now.getDate();
    const monthName = months[now.getMonth()];
    const dayName = days[now.getDay()];
    this.isFriday = (now.getDay() === 5);

    const mainEl = document.getElementById("miladiDateMain");
    if (mainEl) mainEl.textContent = `${dayName}, ${dayNum} ${monthName}`;

    // Hicri Takvim (Diyanet / civil uyumlu format: "Pazartesi • 29 Rebiülahir")
    const hicriEl = document.getElementById("hicriDateSub");
    if (hicriEl) {
      hicriEl.classList.toggle("hidden", !this.showHijriDate);
      try {
        const islamicMonths = [
          "",
          "Muharrem", "Sefer", "Rebiülevvel", "Rebiülahir",
          "Cemaziyelevvel", "Cemaziyelahir", "Recep", "Şaban",
          "Ramazan", "Şevval", "Zilkade", "Zilhicce"
        ];
        const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
          day: 'numeric',
          month: 'numeric'
        }).formatToParts(now);
        const hDay = parts.find(p => p.type === 'day')?.value || '';
        const hMonthNum = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10);
        const hMonth = islamicMonths[hMonthNum] || '';
        // Çevrimiçi Diyanet/Aladhan verisi varsa onu esas al; yoksa Ümmü'l-Kurâ hesabı
        const apiHijri = this.currentTimes && this.currentTimes.hijriDay;
        hicriEl.textContent = apiHijri || `${hDay} ${hMonth}`;
      } catch (e) {
        hicriEl.textContent = "";
      }
    }
  }

  // Günün güneş yolu: x = günün saati (00:00-24:00), y = o andaki gerçek güneş yüksekliği.
  // Vakit noktaları gerçek saatlerine oturur; şu anki yerde güneş (geceleyin hilal) parlar.
  updateSolarTransitCurve() {
    if (!this.showSolarArc) return;
    const viewPrayer = document.getElementById("viewPrayer");
    if (viewPrayer && viewPrayer.classList.contains("hidden")) return;
    const nodesEl = document.getElementById("solarArcNodes");
    const sunEl = document.getElementById("solarArcSun");
    const baseEl = document.getElementById("arcBase");
    const passedEl = document.getElementById("arcPassed");
    if (!nodesEl || !sunEl || !baseEl || !passedEl || !this.currentTimes || !this.currentLocation) return;

    const W = 340, PAD = 16, Y0 = 150, K = 1.9;
    const { lat, lon } = this.currentLocation;
    const now = new Date();
    const day = this.prayerDay(now);
    const dayStart = this.dayStart(now);
    // Vaktin, yerin günü içindeki dakikası (0-1440); gün dışına taşan uçta kalır.
    const arcMin = (key) => {
      const t = this.prayerDate(key, this.currentTimes[key], day);
      return t ? Math.max(0, Math.min(1440, (t.getTime() - dayStart.getTime()) / 60000)) : null;
    };
    const xOf = (min) => PAD + (min / 1440) * (W - 2 * PAD);
    const altAt = (min) => {
      const d = new Date(dayStart.getTime() + min * 60000);
      return this.engine.getSunPositionNow(d, lat, lon).altitude;
    };
    // Ufkun üstü tam ölçek, altı sıkıştırılmış (eğri kırpılmadan sığsın)
    const yOf = (alt) => alt >= 0 ? Y0 - Math.min(alt, 80) * K : Y0 - Math.max(alt, -75) * 0.7;
    const nowMin = Math.max(0, Math.min(1440, (now.getTime() - dayStart.getTime()) / 60000));

    // Eğri: 10 dakikalık adımlar gün+konum başına bir kez hesaplanır, dakikada yalnızca geçen yay ve güneş güncellenir
    const cacheKey = `${dayStart.getTime()}_${lat.toFixed(3)}_${lon.toFixed(3)}`;
    if (!this._solarBaseCache || this._solarBaseCache.key !== cacheKey) {
      let dBaseCalc = "";
      let maxAltCalc = 10;
      const pts = [];
      for (let m = 0; m <= 1440; m += 10) {
        const a = altAt(m);
        if (a > maxAltCalc) maxAltCalc = a;
        const x = xOf(m), y = yOf(a);
        const pt = `${x.toFixed(1)} ${y.toFixed(1)}`;
        dBaseCalc += (m === 0 ? "M " : " L ") + pt;
        pts.push({ m, a, x, pt });
      }
      this._solarBaseCache = { key: cacheKey, dBase: dBaseCalc, maxDayAlt: maxAltCalc, pts };
    }
    const { dBase, maxDayAlt, pts } = this._solarBaseCache;
    let dPassed = "", dDayFill = "";
    let dayStartX = null, dayLastX = null;
    for (let i = 0; i < pts.length; i++) {
      const { m, a, x, pt } = pts[i];
      if (m <= nowMin) {
        dPassed += (dPassed ? " L " : "M ") + pt;
        if (a > 0) {
          if (dayStartX === null) {
            dayStartX = x;
            dDayFill = `M ${x.toFixed(1)} ${Y0} L ${pt}`;
          } else {
            dDayFill += ` L ${pt}`;
          }
          dayLastX = x;
        }
      }
    }
    const altNow = altAt(nowMin);
    const sx = xOf(nowMin), sy = yOf(altNow);
    dPassed += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    if (altNow > 0) {
      if (dayStartX === null) {
        dayStartX = sx;
        dDayFill = `M ${sx.toFixed(1)} ${Y0} L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      } else {
        dDayFill += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      }
      dayLastX = sx;
    }
    if (dDayFill && dayLastX !== null) {
      dDayFill += ` L ${dayLastX.toFixed(1)} ${Y0} Z`;
    }
    baseEl.setAttribute("d", dBase);
    passedEl.setAttribute("d", dPassed);
    const passedGlowEl = document.getElementById("arcPassedGlow");
    if (passedGlowEl) passedGlowEl.setAttribute("d", dPassed);
    const dayFillEl = document.getElementById("arcDayFill");
    if (dayFillEl) dayFillEl.setAttribute("d", dDayFill);

    // Vakit işaretleri (isim + saat)
    const keys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
    const names = { imsak: "İmsak", gunes: "Güneş", ogle: this.isFriday ? "Cuma" : "Öğle", ikindi: "İkindi", aksam: "Akşam", yatsi: "Yatsı" };
    // Etiketler eğrinin çizgisine ve güneş parıltısına binmesin
    const place = {
      imsak:  { anchor: "start",  dx: 9,  dy: 21 },
      gunes:  { anchor: "end",    dx: -9, dy: -19 },
      ogle:   { anchor: "middle", dx: 0,  dy: -36 },
      ikindi: { anchor: "start",  dx: 9,  dy: -19 },
      aksam:  { anchor: "end",    dx: -9, dy: 21 },
      yatsi:  { anchor: "start",  dx: 9,  dy: -23 }
    };
    const curIdx = this.isBeforeImsak() ? -1 : keys.indexOf(this.activePrayerKey);
    // Dakikalık yeniden çizimde klavye odağı işaretin üzerinde kalsın
    const focusedMark = document.activeElement && nodesEl.contains && nodesEl.contains(document.activeElement)
      ? document.activeElement
      : null;
    let focusedKey = null;
    if (focusedMark) {
      const g = focusedMark.closest ? focusedMark.closest("g[data-prayer-key]") : null;
      focusedKey = g ? g.getAttribute("data-prayer-key") : focusedMark.getAttribute("data-prayer-key");
    }
    let html = "";
    keys.forEach((k, idx) => {
      const str = this.currentTimes[k];
      if (!/^\d{1,2}:\d{2}$/.test(str || "")) return;
      // Gece yarısını aşan yatsı (00:11 gibi) gün sonuna (24:00) çizilir; etiketi sağa taşmasın.
      const min = arcMin(k);
      const lateYatsi = k === "yatsi" && min >= 1440;
      const x = xOf(min), y = yOf(altAt(min));
      const past = idx < curIdx, active = idx === curIdx;
      const fill = active ? "var(--accent)" : past ? "var(--warning)" : "var(--border-muted)";
      const nameCol = active ? "var(--accent-soft)" : past ? "var(--warning-soft)" : "var(--text-muted)";
      const pl = lateYatsi ? { anchor: "end", dx: -9, dy: -23 } : place[k];
      const tx = x + pl.dx, ty = y + pl.dy;
      const alertOff = !!(this.prayerAlerts && typeof this.isAlertOn === "function" && !this.isAlertOn(k));
      const label = `${names[k]} ${str}${alertOff ? ", uyarı kapalı" : ""}`;
      html += `
        <g onclick="app.showPrayerDetail('${k}')" onkeydown="app.onSolarMarkKeydown(event, '${k}')" role="button" tabindex="0" data-prayer-key="${k}" aria-label="${label}"${active ? ' aria-current="time"' : ''} class="cursor-pointer solar-mark">
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${active ? 5 : 3.8}" fill="${fill}" stroke="var(--bg-base)" stroke-width="1.5"/>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="transparent"/>
          <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${pl.anchor}" fill="${nameCol}" font-size="13.5" font-weight="${active ? 800 : 700}">${names[k]}</text>
          <text x="${tx.toFixed(1)}" y="${(ty + 11.5).toFixed(1)}" text-anchor="${pl.anchor}" fill="${active ? "var(--accent-bright)" : "var(--text-muted)"}" font-size="12" font-family="'JetBrains Mono', monospace">${str}</text>
        </g>`;
    });
    nodesEl.innerHTML = html;
    if (focusedKey && nodesEl.querySelector) {
      const restored = nodesEl.querySelector(`[data-prayer-key="${focusedKey}"]`);
      if (restored && typeof restored.focus === "function") restored.focus({ preventScroll: true });
    }

    // Şu anki yer: gündüz öğleye doğru artıp akşama doğru azalan parlak güneş;
    // gece yatsıda en parlak, sabaha doğru sönümlenen sakin hilal
    const horizonEl = document.getElementById("arcHorizon");
    if (altNow > -0.833) {
      const dayRatio = Math.max(0, Math.min(1, altNow / maxDayAlt));
      const dayGlow = 0.35 + 0.65 * Math.pow(dayRatio, 0.75);
      const atmosR = (30 + 26 * dayGlow).toFixed(1);
      const coronaR = (14 + 8 * dayGlow).toFixed(1);
      const coreR = (7.5 + 1.5 * dayGlow).toFixed(1);
      const atmosOp = (0.45 + 0.55 * dayGlow).toFixed(2);
      if (dayFillEl) dayFillEl.setAttribute("opacity", (0.35 + 0.65 * dayGlow).toFixed(2));
      if (passedGlowEl) passedGlowEl.setAttribute("stroke-opacity", (0.14 + 0.22 * dayGlow).toFixed(2));
      if (horizonEl) horizonEl.setAttribute("stroke", "url(#horizonGlow)");
      sunEl.innerHTML = `
        <g transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)})" pointer-events="none">
          <circle r="${atmosR}" fill="url(#sunAtmos)" opacity="${atmosOp}"/>
          <circle r="${coronaR}" fill="url(#sunCorona)" opacity="${(0.75 + 0.25 * dayGlow).toFixed(2)}"/>
          <circle r="${coreR}" fill="#fffbeb"/>
          <circle r="${(parseFloat(coreR) + 2.4).toFixed(1)}" fill="none" stroke="#fde047" stroke-opacity="${(0.25 + 0.35 * dayGlow).toFixed(2)}" stroke-width="1.2"/>
        </g>`;
    } else {
      const aksamMin = arcMin("aksam") ?? 18 * 60;
      const gunesMin = arcMin("gunes") ?? 7 * 60;
      const elapsedNight = nowMin >= aksamMin ? (nowMin - aksamMin) : (1440 - aksamMin + nowMin);
      const totalNight = Math.max(60, (1440 - aksamMin) + gunesMin);
      const nightProgress = Math.max(0, Math.min(1, elapsedNight / totalNight));
      const nightGlow = 1.0 - 0.68 * Math.pow(nightProgress, 1.15);
      const moonR = (24 + 22 * nightGlow).toFixed(1);
      const moonHaloOp = (0.35 + 0.65 * nightGlow).toFixed(2);
      const moonCoreOp = (0.65 + 0.35 * nightGlow).toFixed(2);
      if (dayFillEl) dayFillEl.setAttribute("opacity", "0.25");
      if (passedGlowEl) passedGlowEl.setAttribute("stroke-opacity", "0.14");
      if (horizonEl) horizonEl.setAttribute("stroke", "rgba(148,163,184,0.24)");
      sunEl.innerHTML = `
        <g transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)})" pointer-events="none">
          <circle r="${moonR}" fill="url(#moonAtmos)" opacity="${moonHaloOp}"/>
          <path d="M 4 -9.5 A 10 10 0 1 0 4 9.5 A 8 8 0 1 1 4 -9.5 Z" fill="#e0f2fe" opacity="${moonCoreOp}"/>
        </g>`;
    }
  }

  isBeforeImsak() {
    const now = new Date();
    const imsak = this.prayerDate("imsak", this.currentTimes?.imsak, this.prayerDay(now));
    return !!imsak && now < imsak;
  }

  onSolarMarkKeydown(event, key) {
    if (!event) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      if (typeof event.preventDefault === "function") event.preventDefault();
      this.showPrayerDetail(key);
    }
  }

  renderDayRibbon() {
    const ribbon = document.getElementById("dayTimesRibbon");
    const isPeek = !!this.peekTomorrow && !!this._tomorrowPreview;
    const times = isPeek ? this._tomorrowPreview : this.currentTimes;
    if (!ribbon || !times) return;

    const orderKeys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
    const today = this.prayerDay(new Date());
    const shownDay = isPeek
      ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
      : today;
    const shownFriday = shownDay.getDay() === 5;
    // İmsaktan önce aktif vakit dünün yatsısıdır; bugünün kutuları henüz başlamadı.
    const beforeImsak = !isPeek && this.isBeforeImsak();
    const currentIdx = isPeek ? -1 : (beforeImsak ? -1 : Math.max(0, orderKeys.indexOf(this.activePrayerKey)));

    // 3x2 büyük kutu: yaşlılar ve küçük ekranlar için okunaklı (ad 15px, saat 22px)
    ribbon.innerHTML = PRAYER_LIST.map((item, idx) => {
      const timeVal = times[item.key] || "--:--";
      const isCurrent = !isPeek && !beforeImsak && item.key === this.activePrayerKey;
      const isPassed = !isPeek && idx < currentIdx;

      let box = "relative flex flex-col items-center justify-center py-3 px-1 rounded-2xl transition-all border";
      let nameColor, timeColor;
      if (isCurrent) {
        box += " vakit-nefes bg-sky-500/20 border-sky-400/70";
        nameColor = "text-sky-200 font-bold";
        timeColor = "text-white font-bold";
      } else if (isPassed) {
        // geçen vakit: soluk ama WCAG AA okunur
        box += " bg-slate-900/30 border-transparent";
        nameColor = "text-slate-400 font-semibold";
        timeColor = "text-slate-400 font-semibold";
      } else {
        box += " bg-slate-800/60 border-slate-500/60";
        nameColor = "text-sky-100 font-semibold";
        timeColor = "text-sky-50 font-bold";
      }

      const displayName = (item.key === "ogle" && shownFriday) ? "Cuma" : item.name;
      const alertOff = !this.isAlertOn(item.key);
      const ariaLabel = `${isPeek ? "Yarın " : ""}${displayName} ${timeVal}${alertOff ? ", uyarı kapalı" : ""}`;
      const state = isCurrent ? "current" : isPassed ? "past" : "upcoming";
      // Yalnızca uyarısı kapalı vakitlerde köşede soluk sessiz zil ikonu (uyarı açık olan kutular tertemiz kalır)
      const mutedIcon = alertOff
        ? '<svg class="w-3 h-3 text-slate-400 absolute top-1.5 right-2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M13.73 21a2 2 0 01-3.46 0M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M3 3l18 18"/></svg>'
        : '';

      return `
        <button type="button" onclick="app.showPrayerDetail('${item.key}')" data-state="${state}"${isCurrent ? ' aria-current="time"' : ''} class="${box} cursor-pointer active:scale-95" title="${displayName}: ${timeVal}" aria-label="${ariaLabel}">
          ${mutedIcon}
          <span class="text-[15px] ${nameColor}">${displayName}</span>
          <span class="text-[22px] leading-tight font-mono tabular-nums mt-0.5 ${timeColor}">${timeVal}</span>
        </button>
      `;
    }).join("");
  }

  _hasSixValidTimes(times) {
    return !!times && PRAYER_LIST.every(p => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(times[p.key] || "")));
  }

  _updateDayPeekUi() {
    const on = !!this.peekTomorrow;
    const btn = document.getElementById("dayPeekToggle");
    if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    const banner = document.getElementById("dayPeekBanner");
    if (banner) banner.classList.toggle("hidden", !on);
  }

  // Bugün ↔ Yarın: yalnızca vakit kartlarını yarının 6 vaktiyle çizer; geri sayım ve alarmlara dokunmaz.
  toggleTomorrowPeek() {
    if (this.peekTomorrow) {
      this.exitTomorrowPeek();
      return false;
    }
    const today = this.prayerDay(new Date());
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const loc = this.currentLocation || {};
    const snap = (this.engine && this.engine.getDayPrayerSnapshot)
      ? this.engine.getDayPrayerSnapshot(tomorrow, loc.lat, loc.lon)
      : null;
    const shifted = snap ? this.applyOffset(snap) : null;
    if (!this._hasSixValidTimes(shifted)) return false;
    this._tomorrowPreview = shifted;
    this.peekTomorrow = true;
    this._updateDayPeekUi();
    this.renderDayRibbon();
    return true;
  }

  exitTomorrowPeek() {
    if (!this.peekTomorrow) return false;
    this.peekTomorrow = false;
    this._updateDayPeekUi();
    this.renderDayRibbon();
    return true;
  }

  // ==========================================
  // VAKİT UYARILARI (her vakit için: vaktinde + vakitten önce)
  // ==========================================
  loadPrayerAlerts() {
    const keys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
    // Varsayılan: Güneş hariç beş vakitte vaktinde uyarı açık, vakitten önce kapalı
    const def = {};
    keys.forEach(k => { def[k] = { at: k !== "gunes", before: 0 }; });
    try {
      const saved = JSON.parse(localStorage.getItem("tamvakti_prayer_alerts"));
      if (saved) {
        keys.forEach(k => { if (saved[k]) def[k] = { at: !!saved[k].at, before: Number(saved[k].before) || 0 }; });
        return def;
      }
      // Eski sürümün tek anahtarlı ayarından taşı
      const old = JSON.parse(localStorage.getItem("tamvakti_sound_settings"));
      if (old) {
        const rem = parseInt(localStorage.getItem("tamvakti_reminder_min"), 10) || 15;
        keys.forEach(k => { def[k] = old[k] ? { at: true, before: rem } : { at: false, before: 0 }; });
      }
    } catch (e) {}
    return def;
  }

  savePrayerAlerts() {
    localStorage.setItem("tamvakti_prayer_alerts", JSON.stringify(this.prayerAlerts));
  }

  isAlertOn(key) {
    const a = this.prayerAlerts[key];
    return !!a && (a.at || a.before > 0);
  }

  alertSummary(key) {
    const a = this.prayerAlerts[key];
    const parts = [];
    if (a.before > 0) parts.push(`${a.before} dk önce`);
    if (a.at) parts.push("vaktinde");
    return parts.length ? parts.join(" + ") : "Kapalı";
  }

  prayerDisplayName(key) {
    const p = PRAYER_LIST.find(x => x.key === key);
    return (key === "ogle" && this.isFriday) ? "Cuma (Öğle)" : (p ? p.name : key);
  }

  // Vakte dokununca: o vakit için uyarı ayarları
  showPrayerDetail(key) {
    if (!this.prayerAlerts[key]) return;
    this._detailKey = key;
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set("detailModalTitle", this.prayerDisplayName(key));
    set("detailModalTime", (this.currentTimes && this.currentTimes[key]) || "--:--");
    const infoEl = document.getElementById("detailModalInfo");
    if (infoEl) {
      const infoTxt = this.prayerInfoText ? this.prayerInfoText(key, this.isFriday) : "";
      infoEl.textContent = infoTxt;
      infoEl.classList.toggle("hidden", !infoTxt);
    }
    this.refreshDetailAlerts();
    document.getElementById("detailModal").classList.remove("hidden");
  }

  refreshDetailAlerts() {
    const key = this._detailKey;
    if (!key) return;
    const a = this.prayerAlerts[key];
    const at = document.getElementById("detailAtToggle");
    if (at) at.checked = a.at;
    const before = document.getElementById("detailBeforeValue");
    if (before) before.textContent = a.before > 0 ? `${a.before} dk önce` : "Kapalı";
    const how = document.getElementById("detailAtHint");
    if (how) how.textContent = this.notifMode === "sessiz" ? "Sessiz bildirim gelir" : "Seçtiğiniz sesle bildirim gelir";
  }

  setPrayerAlertAt(checked) {
    const key = this._detailKey;
    if (!key || !this.prayerAlerts[key]) return;
    const prev = { ...this.prayerAlerts[key] };
    const nextAt = !!checked;
    if (prev.at === nextAt) return;
    this.prayerAlerts[key].at = nextAt;
    this.savePrayerAlerts();
    this.afterAlertChange();
    const label = this.prayerDisplayName(key);
    const msg = nextAt ? `${label} vaktinde uyarı açıldı` : `${label} vaktinde uyarı kapatıldı`;
    this.showUndoToast(
      msg,
      () => {
        if (!this.prayerAlerts[key]) return;
        this.prayerAlerts[key] = { ...prev };
        this.savePrayerAlerts();
        this.afterAlertChange();
        this.showToast(`${label} uyarısı geri alındı`, "✓");
      },
      { icon: nextAt ? "🔔" : "🔕", actionAriaLabel: `${label} uyarı değişikliğini geri al` }
    );
  }

  openBeforeSheet() {
    const key = this._detailKey;
    if (!key || !this.prayerAlerts[key]) return;
    const opts = [0, 5, 10, 15, 20, 30, 45].map(m => ({ value: m, label: m === 0 ? "Kapalı" : `${m} dakika önce` }));
    this.openChoice(`${this.prayerDisplayName(key)} • vakitten önce uyar`, "Vakit girmeden ne kadar önce haber verilsin?", opts, this.prayerAlerts[key].before, (v) => {
      const prev = { ...this.prayerAlerts[key] };
      const nextBefore = Number(v);
      if (prev.before === nextBefore) return;
      this.prayerAlerts[key].before = nextBefore;
      this.savePrayerAlerts();
      this.afterAlertChange();
      const label = this.prayerDisplayName(key);
      const msg = nextBefore > 0
        ? `${label}: ${nextBefore} dk önce uyarı açıldı`
        : `${label}: vakitten önce uyarı kapatıldı`;
      this.showUndoToast(
        msg,
        () => {
          if (!this.prayerAlerts[key]) return;
          this.prayerAlerts[key] = { ...prev };
          this.savePrayerAlerts();
          this.afterAlertChange();
          this.showToast(`${label} uyarısı geri alındı`, "✓");
        },
        { icon: nextBefore > 0 ? "🔔" : "🔕", actionAriaLabel: `${label} ön uyarı değişikliğini geri al` }
      );
    });
  }

  afterAlertChange() {
    this.refreshDetailAlerts();
    this.renderDayRibbon();
    this.updateSolarTransitCurve();
    this.updateSettingsLabels();
    this.scheduleSync();
  }

  // Ayarlar: altı vaktin özeti; birine dokununca aynı pencere açılır
  openPrayerAlertList() {
    const keys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
    const opts = keys.map(k => ({
      value: k,
      label: `${this.prayerDisplayName(k)}  ${(this.currentTimes && this.currentTimes[k]) || ""}`.trim(),
      desc: this.alertSummary(k)
    }));
    this.openChoice("Vakit uyarıları", "Düzenlemek istediğiniz vakte dokunun.", opts, null, (k) => this.showPrayerDetail(k));
  }

  closePrayerDetail() {
    document.getElementById("detailModal").classList.add("hidden");
  }

  tick() {
    if (typeof document !== "undefined" && document.hidden) return;
    const _n = new Date();
    if (this.currentTimes && this._arcMin !== _n.getMinutes()) {
      this._arcMin = _n.getMinutes();
      this.updateSolarTransitCurve();
    }
    // Gece yarısı geçildiyse tarihi ve vakitleri yeniden yükle
    const t = new Date();
    const todayKey = this.dayKey(t);
    if (this._dayKey && this._dayKey !== todayKey && !this._refreshingDay) {
      this._refreshingDay = true;
      this._dayKey = todayKey;
      this.updatePrayers().finally(() => { this._refreshingDay = false; });
      return;
    }
    this._dayKey = todayKey;

    // "online" olayı her WebView'da gelmez; çevrimdışı veri varsa 5 dakikada bir dene.
    if (t.getTime() - (this._netRetryAt || 0) >= 300000) {
      this._netRetryAt = t.getTime();
      this.refreshIfOffline();
    }
    if (!this._healthCheckedAt || t.getTime() - this._healthCheckedAt >= 60000) {
      this._healthCheckedAt = t.getTime();
      this.renderScheduleHealth();
    }

    if (this.currentTimes) {
      this.evaluateCurrentPrayer();
    }
  }

  isQiblaVisible() {
    const view = document.getElementById("viewQibla");
    return !!view && !view.classList.contains("hidden");
  }

  // Android uygulaması arka plandan döndüğünde çağrılır
  onAppResume() {
    const t = new Date();
    const todayKey = this.dayKey(t);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!this.currentTimes || this._dayKey !== todayKey || zone !== this._prayerZone ||
        t.getTimezoneOffset() !== this._prayerZoneOffset) {
      this._dayKey = todayKey;
      this.updatePrayers();
    } else {
      this.evaluateCurrentPrayer();
      this.updateSolarTransitCurve();
      this.refreshIfOffline();
    }
    this.refreshPermissionStatus();
    this.onOnboardingResume();
    if (this._updateInstallerLaunched) {
      this.resetUpdateDownloadUI(!!this._updateDownloaded);
    }
    if (this.compass && this.isQiblaVisible() && !this.isOnboardingOpen()) {
      this.runCompass(compass => compass.resumeCompass(true)); // native taraf onPause'da durdu
    }
  }

  // Android fiziksel geri tuşu: açık modal/sekme varsa onu kapatır ve true döner
  handleBack() {
    // Yarın önizlemesi açıksa geri tuşu önce bugüne döndürür.
    if (this.peekTomorrow) { this.exitTomorrowPeek(); return true; }
    const isOpen = (id) => {
      const el = document.getElementById(id);
      return !!el && !el.classList.contains("hidden");
    };
    if (isOpen("choiceSheet")) { this.closeChoice(); return true; }
    if (isOpen("locationModal")) {
      if (this._selectedCityForDistricts) { this.backToCityList(); return true; }
      this.closeLocationModal();
      return true;
    }
    if (isOpen("detailModal")) { this.closePrayerDetail(); return true; }
    if (isOpen("aboutModal")) { this.closeAboutModal(); return true; }
    if (isOpen("updateFoundModal")) { this.closeUpdateFoundModal(); return true; }
    if (isOpen("monthlyModal")) { this.closeMonthlyModal(); return true; }
    if (isOpen("settingsModal")) { this.closeSettingsModal(); return true; }
    if (isOpen("onboardingModal")) {
      if (this.onboardingStep > 1 && typeof this.prevOnboardingStep === "function") this.prevOnboardingStep();
      return true;
    }
    if (isOpen("viewQibla")) { this.switchTab("prayer"); return true; }
    return false;
  }

  // ==========================================
  // ERİŞİLEBİLİRLİK: MODAL ODAK + ARKA PLAN INERT
  // ==========================================
  // Açma/kapama noktalarına dokunmadan tüm modalların class değişimini izler.
  setupModalA11y() {
    this._modalStack = [];
    this._modalReturn = new Map();
    const modals = MODAL_IDS.map(id => document.getElementById(id)).filter(Boolean);
    modals.forEach(el => {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    });
    if (typeof MutationObserver !== "undefined" && !this._modalObserver) {
      this._modalObserver = new MutationObserver(() => this._syncModals());
      modals.forEach(el => this._modalObserver.observe(el, { attributes: true, attributeFilter: ["class"] }));
    }
    this._syncModals();
  }

  _applyModalInert(topEl) {
    if (!document.body) return;
    const toast = document.getElementById("appToast");
    const gps = document.getElementById("gpsLocationBanner");
    Array.from(document.body.children || []).forEach(el => {
      // Toast ve GPS bildirimi asla inert olmaz
      if ((toast && el === toast) || (gps && el === gps)) {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
        return;
      }
      if (!topEl) {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
        return;
      }
      const keepActive = el === topEl || (typeof el.contains === "function" && el.contains(topEl));
      if (keepActive || el.tagName === "SCRIPT") {
        if (el.hasAttribute("inert")) el.removeAttribute("inert");
      } else if (!el.hasAttribute("inert")) {
        el.setAttribute("inert", "");
      }
    });
  }

  _syncModals() {
    if (typeof document === "undefined" || !document.body) return;
    const modals = MODAL_IDS.map(id => document.getElementById(id)).filter(Boolean);
    const isOpen = el => !el.classList.contains("hidden");
    const openEls = modals.filter(isOpen);
    const prevStack = Array.isArray(this._modalStack) ? this._modalStack : [];
    if (!this._modalReturn) this._modalReturn = new Map();
    const prevTopId = prevStack[prevStack.length - 1] || null;
    const active = document.activeElement;
    const stack = prevStack.filter(id => openEls.some(el => el.id === id));
    const newlyOpened = [];

    openEls.forEach(el => {
      if (stack.includes(el.id)) return;
      let ret = active;
      if (ret && ret !== document.body) {
        const owner = modals.find(m => m !== el && typeof m.contains === "function" && m.contains(ret));
        if (owner && !isOpen(owner) && this._modalReturn.has(owner.id)) {
          ret = this._modalReturn.get(owner.id);
        }
      }
      if (!ret || ret === document.body || ret.isConnected === false) ret = null;
      this._modalReturn.set(el.id, ret);
      stack.push(el.id);
      newlyOpened.push(el.id);
    });

    this._modalStack = stack;
    const topId = stack[stack.length - 1] || null;
    const topEl = topId ? document.getElementById(topId) : null;
    this._applyModalInert(topEl);

    const focusIn = el => {
      if (!el || typeof el.focus !== "function") return;
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
    };
    const closedIds = prevStack.filter(id => !stack.includes(id));
    const canUse = el => !!el && el.isConnected !== false && typeof el.focus === "function" &&
      !(typeof el.closest === "function" && el.closest("[inert]"));

    if (topEl && newlyOpened.length) {
      const activeNow = document.activeElement;
      if (!topEl.contains || !topEl.contains(activeNow)) focusIn(topEl);
    } else if (!topEl) {
      let restored = false;
      for (let i = closedIds.length - 1; i >= 0; i--) {
        const ret = this._modalReturn.get(closedIds[i]);
        if (canUse(ret)) {
          ret.focus({ preventScroll: true });
          restored = true;
          break;
        }
      }
      if (!restored) {
        const activeNow = document.activeElement;
        if (activeNow && activeNow !== document.body && typeof activeNow.blur === "function" &&
            activeNow.closest && activeNow.closest("[role='dialog']")) {
          activeNow.blur();
        }
      }
    } else if (topId !== prevTopId) {
      let restored = false;
      for (let i = closedIds.length - 1; i >= 0; i--) {
        const ret = this._modalReturn.get(closedIds[i]);
        if (canUse(ret)) {
          ret.focus({ preventScroll: true });
          restored = true;
          break;
        }
      }
      if (!restored) focusIn(topEl);
    }
    closedIds.forEach(id => this._modalReturn.delete(id));
  }

  parseTimeToDate(timeStr, baseDate) {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(":").map(Number);
    const d = new Date(baseDate);
    d.setHours(h, m, 0, 0);
    return d;
  }

  // Yatsı hiçbir zaman öğleden önce girmez: "00:11" gibi bir saat ertesi güne aittir (yüksek enlem, ihtiyat payı).
  parsePrayerTime(key, timeStr, baseDate) {
    const d = this.parseTimeToDate(timeStr, baseDate);
    if (d && key === "yatsi" && d.getHours() < 12) d.setDate(d.getDate() + 1);
    return d;
  }

  // Vakitlerin ait olduğu gün. Telefon dilimi seçili yerin boylamıyla uyuşuyorsa telefon günüdür;
  // belirgin biçimde ayrışıyorsa (ör. telefon New York'ta, şehir İstanbul) o yerin günü alınır.
  prayerDay(now) {
    const solar = this.solarOffsetHours(now);
    if (solar !== null) {
      const d = new Date(now.getTime() + solar * 3600000);
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  // Yalnızca ayrışma varsa seçili yerin boylama göre saat farkı; uyuşuyorsa null.
  solarOffsetHours(now) {
    const lon = this.currentLocation && this.currentLocation.lon;
    const solar = Number(lon) / 15;
    if (lon == null || !Number.isFinite(solar)) return null;
    return Math.abs(-now.getTimezoneOffset() / 60 - solar) > 3.5 ? solar : null;
  }

  // Seçili yerin gününün başladığı an (güneş yayının sol ucu).
  dayStart(now) {
    const d = this.prayerDay(now);
    const solar = this.solarOffsetHours(now);
    return solar === null ? d : new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - solar * 3600000);
  }

  dayKey(now) {
    return `${now.toDateString()}|${this.prayerDay(now).toDateString()}`;
  }

  // "dayDate" gününün vaktinin gerçek anı.
  prayerDate(key, timeStr, dayDate) {
    const loc = this.currentLocation;
    if (this.engine && this.engine.instantOf && loc && loc.lat != null && loc.lon != null) {
      return this.engine.instantOf(dayDate, key, timeStr, loc.lat, loc.lon);
    }
    return this.parsePrayerTime(key, timeStr, dayDate);
  }

  getKerahatTime(targetDate, minusMinutes = 45) {
    if (!targetDate) return "--:--";
    const kerahatDate = new Date(targetDate.getTime() - minusMinutes * 60 * 1000);
    const kh = String(kerahatDate.getHours()).padStart(2, '0');
    const km = String(kerahatDate.getMinutes()).padStart(2, '0');
    return `${kh}:${km}`;
  }

  evaluateCurrentPrayer() {
    if (!this.currentTimes) return;
    const now = new Date();

    const day = this.prayerDay(now);
    const tImsak = this.prayerDate("imsak", this.currentTimes.imsak, day);
    const tGunes = this.prayerDate("gunes", this.currentTimes.gunes, day);
    const tOgle = this.prayerDate("ogle", this.currentTimes.ogle, day);
    const tIkindi = this.prayerDate("ikindi", this.currentTimes.ikindi, day);
    const tAksam = this.prayerDate("aksam", this.currentTimes.aksam, day);
    const tYatsi = this.prayerDate("yatsi", this.currentTimes.yatsi, day);

    const tomorrowDate = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const nextImsakStr = this.tomorrowImsak || this.currentTimes.imsak;
    const tNextImsak = this.prayerDate("imsak", nextImsakStr, tomorrowDate) || new Date(tImsak.getTime() + 86400000);

    const ogleName = this.isFriday ? "Cuma" : "Öğle";
    const prayerOrder = [
      { key: "imsak", name: "İmsak", start: tImsak, end: tGunes, nextName: "Güneş", nextTime: tGunes, nextTimeStr: this.currentTimes.gunes },
      { key: "gunes", name: "Güneş", start: tGunes, end: tOgle, nextName: ogleName, nextTime: tOgle, nextTimeStr: this.currentTimes.ogle },
      { key: "ogle", name: ogleName, start: tOgle, end: tIkindi, nextName: "İkindi", nextTime: tIkindi, nextTimeStr: this.currentTimes.ikindi },
      { key: "ikindi", name: "İkindi", start: tIkindi, end: tAksam, nextName: "Akşam", nextTime: tAksam, nextTimeStr: this.currentTimes.aksam },
      { key: "aksam", name: "Akşam", start: tAksam, end: tYatsi, nextName: "Yatsı", nextTime: tYatsi, nextTimeStr: this.currentTimes.yatsi },
      { key: "yatsi", name: "Yatsı", start: tYatsi, end: tNextImsak, nextName: "İmsak", nextTime: tNextImsak, nextTimeStr: nextImsakStr }
    ];

    let current = null;
    if (now < tImsak) {
      const yesterdayDate = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1);
      const prevYatsiStr = this.yesterdayYatsi || this.currentTimes.yatsi;
      const prevYatsi = this.prayerDate("yatsi", prevYatsiStr, yesterdayDate) || new Date(tYatsi.getTime() - 86400000);
      const prevAksamStr = this.yesterdayAksam || this.currentTimes.aksam;
      current = now < prevYatsi ? {
        key: "aksam",
        name: "Akşam",
        start: this.prayerDate("aksam", prevAksamStr, yesterdayDate),
        startTimeStr: prevAksamStr,
        end: prevYatsi,
        nextName: "Yatsı",
        nextTime: prevYatsi,
        nextTimeStr: prevYatsiStr
      } : {
        key: "yatsi",
        name: "Yatsı",
        start: prevYatsi,
        startTimeStr: prevYatsiStr,
        end: tImsak,
        nextName: "İmsak",
        nextTime: tImsak,
        nextTimeStr: this.currentTimes.imsak
      };
    } else {
      for (let p of prayerOrder) {
        if (now >= p.start && now < p.end) {
          current = p;
          break;
        }
      }
    }

    if (!current) current = prayerOrder[0];

    // Aktif Vakit Rozeti
    if (this.activePrayerKey !== current.key) {
      this.activePrayerKey = current.key;
      this.renderDayRibbon();
    }

    // 1. Üst Başlık: "Akşam'a kalan · 18:26"
    const nextLabel = document.getElementById("nextPrayerInfo");
    const suffixes = {
      "imsak": "İmsak'a",
      "gunes": "Güneş'e",
      "ogle": this.isFriday ? "Cuma'ya" : "Öğle'ye",
      "ikindi": "İkindi'ye",
      "aksam": "Akşam'a",
      "yatsi": "Yatsı'ya"
    };
    const orderKeys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
    const currentIdx = orderKeys.indexOf(current.key);
    const nextKey = currentIdx >= 0 ? orderKeys[(currentIdx + 1) % 6] : "aksam";
    const suffixName = suffixes[nextKey] || `${current.nextName}'e`;
    if (nextLabel) {
      nextLabel.textContent = this.homeMode === "focus" && current.nextTimeStr
        ? `${suffixName} Kalan · ${current.nextTimeStr}`
        : `${suffixName} Kalan`;
    }

    // Horizon 2B: Şu An Vakit Rozeti
    const currentBadge = document.getElementById("currentPrayerBadge");
    if (currentBadge) {
      currentBadge.textContent = `Şu an: ${current.name}`;
    }
    const cuma = document.getElementById("cumaTebrik");
    if (cuma) cuma.classList.toggle("hidden", !this.isFriday);

    // 2. Canlı Geri Sayım (HH:MM:SS) - Tabular ve Soluk Saniye
    const diffMs = Math.max(0, current.nextTime.getTime() - now.getTime());
    const diffSec = Math.floor(diffMs / 1000);
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;

    const hrsStr = String(hrs).padStart(2, '0');
    const minsStr = String(mins).padStart(2, '0');
    const secsStr = String(secs).padStart(2, '0');

    const countEl = document.getElementById("mainCountdown");
    if (countEl) {
      countEl.innerHTML = this.showSeconds
        ? `<span class="cd-main">${hrsStr}:${minsStr}</span><span class="cd-sec">:${secsStr}</span>`
        : `<span class="cd-main">${hrsStr}:${minsStr}</span>`;
    }

    // 2. İlerleme çizgisi: mevcut vaktin ne kadarı geçti
    const totalDuration = Math.max(1, current.end.getTime() - current.start.getTime());
    const elapsed = Math.min(Math.max(0, now.getTime() - current.start.getTime()), totalDuration);
    const progressRatio = Math.min(1, Math.max(0, elapsed / totalDuration));
    const progressTransform = `scaleX(${progressRatio.toFixed(4)})`;

    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const hPassed = document.getElementById("horizonPassedSegment");
    const hHead = document.getElementById("horizonPassedHead");
    // Ölçüleri yazmadan önce oku (tek okuma, ardından yalnız transform): layout thrashing yok.
    const passedW = hPassed ? hPassed.offsetWidth : 0;
    const headW = hHead ? hHead.offsetWidth : 0;
    const passedLeft = hPassed ? hPassed.offsetLeft : 0;
    if (hPassed) hPassed.style.transform = progressTransform;
    if (hHead) {
      if (passedW > 0 && headW > 0) {
        const headX = passedLeft + progressRatio * passedW - headW / 2;
        hHead.style.transform = `translateX(${headX.toFixed(2)}px) translateY(-50%)`;
      } else {
        hHead.style.transform = `translateX(${(progressRatio * 100).toFixed(2)}%) translateY(-50%)`;
      }
    }
    setText("horizonStartName", current.name);
    setText("horizonStartTime", current.startTimeStr || this.currentTimes[current.key] || "--:--");
    setText("horizonEndName", current.nextName);
    setText("horizonEndTime", current.nextTimeStr || "--:--");
    setText("horizonElapsedText", `${Math.floor(elapsed / 3600000)} sa ${Math.floor((elapsed % 3600000) / 60000)} dk`);

    // 3. Kerahat: doğuştan sonraki kerahatMinutes dk, öğleye ve akşama kerahatMinutes dk kala
    const K = (this.kerahatMinutes || 45) * 60000;
    const nowMs = now.getTime();
    let kerahatEnd = null;        // şu an kerahattaysak bitiş zamanı
    let kerahatNextStart = null;  // yaklaşan kerahatin başlangıcı
    let zoneStart = null;         // çubuktaki kerahat bölgesinin başlangıcı
    if (current.key === "gunes") {
      zoneStart = tOgle.getTime() - K;
      if (nowMs < tGunes.getTime() + K) kerahatEnd = tGunes.getTime() + K;
      else if (nowMs >= zoneStart) kerahatEnd = tOgle.getTime();
      else kerahatNextStart = zoneStart;
    } else if (current.key === "ikindi") {
      zoneStart = tAksam.getTime() - K;
      if (nowMs >= zoneStart) kerahatEnd = tAksam.getTime();
      else kerahatNextStart = zoneStart;
    }

    const kZone = document.getElementById("horizonKerahatZone");
    const kMorningZone = document.getElementById("horizonMorningKerahatZone");
    if (kZone) {
      if (zoneStart !== null) {
        const w = Math.min(60, Math.max(8, (K / totalDuration) * 100));
        kZone.style.width = `${w.toFixed(1)}%`;
        kZone.classList.remove("hidden");
      } else {
        kZone.classList.add("hidden");
      }
    }
    if (kMorningZone) {
      if (current.key === "gunes") {
        const w = Math.min(40, Math.max(8, (K / totalDuration) * 100));
        kMorningZone.style.width = `${w.toFixed(1)}%`;
        kMorningZone.classList.remove("hidden");
      } else {
        kMorningZone.classList.add("hidden");
      }
    }
    const kBadge = document.getElementById("horizonKerahatBadge");
    const kRemain = document.getElementById("horizonKerahatRemainText");
    const fmtHM = (ms) => this.getKerahatTime(new Date(ms), 0);
    // 60 dk ve üstü "1 sa 36 dk", altı "45 dk" olarak yazılır
    const fmtDur = (ms) => {
      const mins = Math.max(1, Math.ceil(ms / 60000));
      if (mins < 60) return `${mins} dk`;
      const h = Math.floor(mins / 60), m = mins % 60;
      return m === 0 ? `${h} sa` : `${h} sa ${m} dk`;
    };
    let badgeTxt = "", remainTxt = "", warn = false;
    if (kerahatEnd !== null) {
      badgeTxt = "Kerahat vakti";
      remainTxt = `${fmtDur(kerahatEnd - nowMs)} sonra biter`;
      warn = true;
    } else if (kerahatNextStart !== null) {
      badgeTxt = `Kerahat ${fmtHM(kerahatNextStart)}`;
      remainTxt = `Kerahate ${fmtDur(kerahatNextStart - nowMs)}`;
      warn = true;
    }
    // Kerahat yoksa hiçbir şey gösterme (sade)
    if (kBadge) {
      kBadge.classList.toggle("hidden", !warn);
      const sp = kBadge.querySelector("span:last-child");
      if (sp) sp.textContent = badgeTxt;
    }
    if (kRemain) {
      kRemain.textContent = remainTxt;
      kRemain.classList.toggle("hidden", !warn);
    }

    // Sade / Odak modu ince ilerleme çizgisi ve tek satır kerahat hapı
    const fBar = document.getElementById("focusProgressBar");
    if (fBar) fBar.style.transform = progressTransform;
    const fZone = document.getElementById("focusKerahatZone");
    if (fZone) {
      if (zoneStart !== null) {
        const w = Math.min(60, Math.max(8, (K / totalDuration) * 100));
        fZone.style.width = `${w.toFixed(1)}%`;
        fZone.classList.remove("hidden");
      } else {
        fZone.classList.add("hidden");
      }
    }
    const fPill = document.getElementById("focusKerahatPill");
    const fTxt = document.getElementById("focusKerahatText");
    if (fPill && fTxt) {
      fPill.classList.toggle("hidden", !warn);
      if (warn) {
        fTxt.textContent = kerahatEnd !== null
          ? `Kerahat vakti · ${remainTxt}`
          : `${remainTxt} · ${fmtHM(kerahatNextStart)}`;
      }
    }

    // 3. Android Durum Çubuğu Sabit Bildirimini Güncelle (örnek konumda gönderilmez)
    if (this.ongoingNotifEnabled && !this.isPlaceholderOrPreviewLocation() && window.AndroidBridge && window.AndroidBridge.updatePrayerNotification) {
      const targetTimeMillis = current.nextTime.getTime();
      // Her saniye gereksiz IPC çağrısı yapmamak için hedef vakit değiştiğinde güncelle
      if (this._lastNotifTargetMillis !== targetTimeMillis || this._lastNotifCity !== this.currentLocation.name) {
        this._lastNotifTargetMillis = targetTimeMillis;
        this._lastNotifCity = this.currentLocation.name;
        const cityName = this.shortPlaceName();
        window.AndroidBridge.updatePrayerNotification(
          cityName,
          current.nextName,
          current.nextTimeStr,
          targetTimeMillis
        );
      }
    }
  }

  // Sekme Değiştirici: Vakitler / Kıble / Aylık Vakitler / Ayarlar
  onThumbPrayerClick() {
    const viewQibla = document.getElementById("viewQibla");
    const monthly = document.getElementById("monthlyModal");
    const isQiblaOpen = viewQibla && !viewQibla.classList.contains("hidden");
    const isMonthlyOpen = monthly && !monthly.classList.contains("hidden");
    if (isQiblaOpen || isMonthlyOpen) {
      this.switchTab("prayer");
    } else {
      this.toggleHomeMode();
    }
  }

  updateThumbNavState() {
    const viewQibla = document.getElementById("viewQibla");
    const monthly = document.getElementById("monthlyModal");
    const isVisible = (el) => !!(el && el.classList && typeof el.classList.contains === "function" && !el.classList.contains("hidden"));
    const isMonthly = isVisible(monthly);
    const isQibla = !isMonthly && isVisible(viewQibla);
    const isPrayer = !isMonthly && !isQibla;

    const prayerBtn = document.getElementById("homeModeToggleBtn");
    const qiblaBtn = document.getElementById("thumbNavQibla");
    const monthlyBtn = document.getElementById("thumbNavMonthly");
    const mode = this.homeMode === "focus" ? "focus" : "detail";

    const setAttr = (el, k, v) => { if (el && typeof el.setAttribute === "function") el.setAttribute(k, v); };
    const rmAttr = (el, k) => { if (el && typeof el.removeAttribute === "function") el.removeAttribute(k); };

    if (prayerBtn) {
      prayerBtn.classList.toggle("is-active", isPrayer);
      if (isPrayer) setAttr(prayerBtn, "aria-current", "page");
      else rmAttr(prayerBtn, "aria-current");
      setAttr(prayerBtn, "aria-pressed", mode === "focus" ? "true" : "false");
      setAttr(
        prayerBtn,
        "aria-label",
        isPrayer
          ? (mode === "focus"
              ? "Vakitler, Sade görünüm. Detay görünümüne geçmek için dokunun"
              : "Vakitler, Detay görünümü. Sade görünüme geçmek için dokunun")
          : "Vakitler ekranına geç"
      );
    }
    if (qiblaBtn) {
      qiblaBtn.classList.toggle("is-active", isQibla);
      if (isQibla) setAttr(qiblaBtn, "aria-current", "page");
      else rmAttr(qiblaBtn, "aria-current");
      setAttr(qiblaBtn, "aria-pressed", isQibla ? "true" : "false");
    }
    if (monthlyBtn) {
      monthlyBtn.classList.toggle("is-active", isMonthly);
      if (isMonthly) setAttr(monthlyBtn, "aria-current", "page");
      else rmAttr(monthlyBtn, "aria-current");
      setAttr(monthlyBtn, "aria-pressed", isMonthly ? "true" : "false");
    }
    const hint = document.getElementById("homeModeHint");
    if (hint) {
      const showHint = isPrayer && this.showHomeModeHint && !this.homeModeHintSeen && !this.isOnboardingOpen() && !this.isPreviewMode();
      hint.classList.toggle("hidden", !showHint);
    }
  }

  toggleQiblaTab() {
    const viewQibla = document.getElementById("viewQibla");
    const isQiblaVisible = viewQibla && !viewQibla.classList.contains("hidden");
    if (isQiblaVisible) {
      this.switchTab("prayer");
    } else {
      this.switchTab("qibla");
    }
  }

  switchTab(tab) {
    const viewPrayer = document.getElementById("viewPrayer");
    const viewQibla = document.getElementById("viewQibla");

    if (tab === "prayer") {
      this.closeMonthlyModal();
      this.closeSettingsModal();
      if (viewPrayer) viewPrayer.classList.remove("hidden");
      if (viewQibla) viewQibla.classList.add("hidden");
      if (this.compass) {
        this.runCompass(compass => compass.stopCompass());
      }
      this.updateThumbNavState();
    } else if (tab === "qibla") {
      this.closeMonthlyModal();
      this.closeSettingsModal();
      if (viewPrayer) viewPrayer.classList.add("hidden");
      if (viewQibla) viewQibla.classList.remove("hidden");
      this.updateThumbNavState();

      this.runCompass(() => {
        if (!this.compass) this.compass = new QiblaCompass(this.engine);
        if (typeof this.compass.setReducedMotion === "function") {
          this.compass.setReducedMotion(this.isReducedMotionActive());
        }
        const { lat, lon } = this.currentLocation;
        this.updateQiblaTarget(lat, lon, this.shortPlaceName());
        this.compass.startCompass();
      });
    } else if (tab === "monthly") {
      this.openMonthlyModal();
    } else if (tab === "settings") {
      this.openSettingsModal();
    }
  }

  // ==========================================
  // AYLIK NAMAZ VAKİTLERİ (İMSAKİYE) YÖNETİMİ
  // ==========================================
  openMonthlyModal() {
    if (this.compass) {
      this.runCompass(compass => compass.stopCompass());
    }
    const modal = document.getElementById("monthlyModal");
    if (!modal) return;

    const now = this.prayerDay(new Date());
    if (!this.monthlyYear || !this.monthlyMonth) {
      this.monthlyYear = now.getFullYear();
      this.monthlyMonth = now.getMonth() + 1;
    }

    modal.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");
    this.updateThumbNavState();

    this.loadMonthlyData();
  }

  closeMonthlyModal() {
    const modal = document.getElementById("monthlyModal");
    if (modal) modal.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
    this.updateThumbNavState();

    const viewQibla = document.getElementById("viewQibla");
    const isQiblaActive = viewQibla && !viewQibla.classList.contains("hidden");
    if (isQiblaActive && this.compass) {
      this.runCompass(compass => compass.resumeCompass());
    }
  }

  changeMonthlyMonth(delta) {
    this.monthlyMonth += delta;
    if (this.monthlyMonth < 1) {
      this.monthlyMonth = 12;
      this.monthlyYear -= 1;
    } else if (this.monthlyMonth > 12) {
      this.monthlyMonth = 1;
      this.monthlyYear += 1;
    }
    this.loadMonthlyData();
  }

  scrollMonthlyToToday() {
    const todayRow = document.getElementById("monthlyRow-today");
    if (todayRow) {
      todayRow.scrollIntoView({ behavior: this.isReducedMotionActive() ? "auto" : "smooth", block: "center" });
      this.showToast("Bugünkü vakitler gösteriliyor");
    } else {
      const now = this.prayerDay(new Date());
      this.monthlyYear = now.getFullYear();
      this.monthlyMonth = now.getMonth() + 1;
      this.loadMonthlyData(true);
    }
  }

  async loadMonthlyData(autoScroll = true) {
    const seq = (this._monthlySeq = (this._monthlySeq || 0) + 1);
    const titleEl = document.getElementById("monthlyTitleText");
    const hijriEl = document.getElementById("monthlyHijriText");
    const cityEl = document.getElementById("monthlyCityName");
    const tableBody = document.getElementById("monthlyTableBody");
    const sourceEl = document.getElementById("monthlySourceBadge");

    try {
      this.applyCalcMethod();
      if (typeof this.updatePreviewBanner === "function") this.updatePreviewBanner();
      if (cityEl) {
        if (this.currentLocation && !this.currentLocation.isPlaceholder) {
          cityEl.textContent = this.currentLocation.name;
        } else if (this.currentLocation && this.currentLocation.isPreview) {
          cityEl.textContent = `${this.shortPlaceName()} (Örnek)`;
        } else {
          cityEl.textContent = "Konum Seçiniz";
        }
      }

      const trMonths = [
        '', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
      ];
      if (titleEl) {
        titleEl.textContent = `${trMonths[this.monthlyMonth] || ''} ${this.monthlyYear}`;
      }

      if (tableBody) {
        tableBody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400 font-sans text-xs">Vakitler yükleniyor...</td></tr>`;
      }

      const data = await this.engine.getMonthlyPrayerTimes(
        this.monthlyYear,
        this.monthlyMonth,
        this.currentLocation.lat,
        this.currentLocation.lon
      );
      if (seq !== this._monthlySeq) return; // hızlı ay değiştirmede eski yanıtı yoksay

      const days = data?.days;
      if (!hasCompletePrayerMonth(days, this.monthlyYear, this.monthlyMonth)) {
        throw new Error("Aylık vakitler eksik veya geçersiz");
      }

      if (hijriEl) {
        hijriEl.classList.toggle("hidden", !this.showHijriDate);
        hijriEl.textContent = data.hijriSummary || "Hicri Takvim";
      }

      if (sourceEl) {
        const mi = this.engine.methodInfo();
        sourceEl.textContent = `${mi.short} ${data.source === 'offline-astronomical' ? 'Çevrimdışı' : 'Çevrimiçi'}`;
      }
      const noteEl = document.getElementById("monthlyMethodNote");
      if (noteEl) {
        const baseNote = this.engine.method === "diyanet"
          ? "Vakitler Diyanet yöntemiyle hesaplanır; resmî takvimden farklılık gösterebilir."
          : `Vakitler "${this.engine.methodInfo().name}" yöntemiyle hesaplanır.`;
        const offNote = this.timeOffsetMin ? ` İhtiyat (${this.offsetLabel()}) uygulanmıştır.` : "";
        noteEl.textContent = baseNote + offNote;
      }

      if (!tableBody) return;

      const orderKeys = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"];
      const curIdx = orderKeys.indexOf(this.activePrayerKey);
      const nextKey = curIdx >= 0 ? orderKeys[(curIdx + 1) % 6] : null;
      const shortHijri = (s) => {
        if (!s) return "";
        const p = String(s).trim().split(/\s+/);
        if (p.length < 2) return s;
        return `${p[0]} ${p[1].slice(0, 4)}${p[1].length > 4 ? "." : ""}`;
      };

      // "Bugün" seçili yerin günüdür (motor telefon gününü işaretler).
      const today = this.prayerDay(new Date());
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

      tableBody.innerHTML = days.map(d0 => {
        const shifted = this.applyOffset(d0);
        const d = { ...d0, ...shifted, isToday: d0.dateStr ? d0.dateStr === todayStr : d0.isToday };
        const rowClass = d.isToday ? 'monthly-row-today' : (d.isFriday ? 'monthly-row-friday' : '');
        const todayAttr = d.isToday ? 'id="monthlyRow-today" aria-current="date"' : '';
        const todayBadge = d.isToday ? '<span class="monthly-today-badge">Bugün</span>' : '';
        const friDot = d.isFriday && !d.isToday ? ' •' : '';
        const hSub = (this.showHijriDate && d.hijriDay) ? `<span class="block text-[11px] font-medium text-slate-400 leading-tight mt-0.5">${this.escapeHtml(shortHijri(d.hijriDay))}</span>` : '';
        const tdCls = (k, extra = "") => (d.isToday && nextKey === k)
          ? `py-2 px-1 ${extra} text-sky-300 font-extrabold`
          : `py-2 px-1 ${extra}`;

        return `
          <tr ${todayAttr} class="${rowClass} hover:bg-slate-800/60 transition-colors">
            <td class="py-2 px-1.5 text-left pl-3 font-sans">
              <span class="font-extrabold">${d.day}</span>
              <span class="text-[11px] opacity-90 font-semibold ml-0.5">${d.dayOfWeekShort}${friDot}</span>
              ${todayBadge}
              ${hSub}
            </td>
            <td class="${tdCls('imsak')}">${d.imsak}</td>
            <td class="${tdCls('gunes')}">${d.gunes}</td>
            <td class="${tdCls('ogle')}">${d.ogle}</td>
            <td class="${tdCls('ikindi')}">${d.ikindi}</td>
            <td class="${tdCls('aksam')}">${d.aksam}</td>
            <td class="${tdCls('yatsi', 'pr-3 font-semibold')}">${d.yatsi}</td>
          </tr>
        `;
      }).join('');

      if (autoScroll) {
        setTimeout(() => {
          if (seq !== this._monthlySeq) return;
          const todayRow = document.getElementById("monthlyRow-today");
          if (todayRow) {
            todayRow.scrollIntoView({ behavior: this.isReducedMotionActive() ? "auto" : "smooth", block: "center" });
          }
        }, 120);
      }
    } catch (e) {
      if (seq === this._monthlySeq) {
        if (sourceEl) sourceEl.textContent = "";
        if (hijriEl) hijriEl.textContent = "";
        if (tableBody) tableBody.innerHTML = `<tr><td colspan="7" class="py-6 px-4 text-center font-sans text-xs text-slate-200">Hesaplama yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.<div class="mt-2"><button type="button" onclick="app.loadMonthlyData(false)" class="min-h-[44px] px-4 rounded-full bg-slate-800 border border-slate-500 text-slate-100 text-xs font-bold active:scale-95 transition-transform">Tekrar dene</button></div></td></tr>`;
      }
    }
  }

  // Modern 2 Adımlı Şehir ve İlçe Seçimi (Adım 1: İl → Adım 2: İlçe + Canlı Arama + Son Seçilenler)
  renderCitySelector() {
    this._selectedCityForDistricts = null;
    this._renderRecentLocations();
    this._updateLocationHeader();
    const listEl = document.getElementById("cityListContainer");
    if (!listEl) return;
    this._renderCityList(listEl, TURKEY_CITIES, "");
  }

  _renderRecentLocations() {
    const wrap = document.getElementById("recentLocationsWrap");
    const box = document.getElementById("recentLocationsList");
    if (!wrap || !box) return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem("tamvakti_recent_locations") || "[]"); } catch (e) {}
    if (!Array.isArray(list) || !list.length) {
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");
    this._recentLocationsCache = list.slice(0, 3);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    box.innerHTML = this._recentLocationsCache.map((r, idx) => {
      const label = esc(this.shortPlaceName(r.name));
      const isCur = this.currentLocation && this.currentLocation.name === r.name;
      return `
        <button type="button" onclick="app.selectRecentLocation(${idx})" aria-pressed="${isCur ? "true" : "false"}"
                class="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] touch-target rounded-full text-[12px] font-semibold border transition-all active:scale-95 cursor-pointer ${isCur ? "bg-sky-500/20 border-sky-400/50 text-sky-200" : "bg-surface-card border-slate-700/70 text-slate-200 hover:border-sky-400/40"}">
          <span class="w-1.5 h-1.5 rounded-full ${isCur ? "bg-sky-400" : "bg-slate-400"}" aria-hidden="true"></span>
          <span>${label}</span>
        </button>`;
    }).join("");
  }

  selectRecentLocation(idx) {
    const r = (this._recentLocationsCache || [])[idx];
    if (r) this.selectLocation(r.name, r.lat, r.lon);
  }

  _updateLocationHeader(query = "") {
    const city = this._selectedCityForDistricts;
    const backBtn = document.getElementById("locationBackBtn");
    const titleEl = document.getElementById("locationModalTitle");
    const subEl = document.getElementById("locationModalSub");
    const quickEl = document.getElementById("locationQuickArea");
    const input = document.getElementById("citySearchInput");
    const clearBtn = document.getElementById("citySearchClear");
    const hasQ = !!String(query || "").trim();

    if (backBtn) backBtn.classList.toggle("hidden", !city);
    if (titleEl) titleEl.textContent = city ? city.name : "Konum Seçimi";
    if (subEl) subEl.textContent = city ? `${(city.districts || []).length} ilçe — seçiminizi yapın` : "Önce il, sonra ilçe seçin veya arayın";
    if (quickEl) quickEl.classList.toggle("hidden", !!city || hasQ);
    if (input) input.placeholder = city ? `${city.name} ilçelerinde ara...` : "İl veya ilçe ara...";
    if (clearBtn) clearBtn.classList.toggle("hidden", !hasQ);
  }

  openCityDistricts(cityId) {
    const city = TURKEY_CITIES.find(c => c.id === cityId);
    if (!city) return;
    if (!city.districts || !city.districts.length) {
      this.selectLocation(city.name, city.lat, city.lon);
      return;
    }
    this._selectedCityForDistricts = city;
    const input = document.getElementById("citySearchInput");
    if (input) input.value = "";
    this._updateLocationHeader("");
    const listEl = document.getElementById("cityListContainer");
    if (listEl) {
      this._renderDistrictGrid(listEl, city, "");
      listEl.scrollTop = 0;
    }
  }

  backToCityList() {
    this._selectedCityForDistricts = null;
    const input = document.getElementById("citySearchInput");
    if (input) input.value = "";
    this._updateLocationHeader("");
    const listEl = document.getElementById("cityListContainer");
    if (listEl) {
      this._renderCityList(listEl, TURKEY_CITIES, "");
      listEl.scrollTop = 0;
    }
  }

  clearCitySearch() {
    const input = document.getElementById("citySearchInput");
    if (input) {
      input.value = "";
      input.focus();
    }
    this.filterCities("");
  }

  _renderDistrictGrid(listEl, city, query) {
    const q = this._normalizeForSearch(query);
    const all = (city.districts || []).filter(d => d.name !== "Merkez" && d.name !== city.name);
    all.sort((a, b) => a.name.localeCompare(b.name, "tr"));
    const filtered = q ? all.filter(d => this._normalizeForSearch(d.name).includes(q)) : all;
    const safeCity = city.name.replace(/'/g, "\\'");
    const showCenter = !q || this._normalizeForSearch("merkez " + city.name).includes(q);

    let html = "";
    if (showCenter) {
      html += `
        <button onclick="app.selectLocation('${safeCity}', ${city.lat}, ${city.lon})"
                class="w-full mb-2.5 px-4 py-3 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-between text-left active:scale-[0.99] transition-all cursor-pointer">
          <span>
            <span class="block text-[14px] font-bold text-sky-100">${city.name} (İl Merkezi)</span>
            <span class="block text-[11px] text-sky-300/80">Merkez ilçe vakitleri</span>
          </span>
          <svg class="w-4 h-4 text-sky-300 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
        </button>`;
    }

    if (filtered.length) {
      html += `<div class="grid grid-cols-2 gap-2 pb-4">` + filtered.map(d => {
        const safeDist = d.name.replace(/'/g, "\\'");
        return `
          <button onclick="app.selectLocation('${safeCity}/${safeDist}', ${d.lat}, ${d.lon})"
                  class="px-3.5 py-3 rounded-2xl bg-surface-card border border-sky-400/15 hover:border-sky-400/45 text-left active:scale-95 transition-all cursor-pointer">
            <span class="block text-[13.5px] font-bold text-slate-100 truncate">${d.name}</span>
          </button>`;
      }).join("") + `</div>`;
    } else if (!showCenter) {
      html = `<div class="text-center py-10 px-2">
        <div class="text-sm font-bold text-slate-200">İlçe bulunamadı</div>
        <div class="text-[11px] text-slate-400 mt-1">Farklı bir ilçe adı deneyin veya aramayı temizleyin.</div>
        <button type="button" onclick="app.clearCitySearch()" class="mt-3 min-h-[44px] px-4 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-100 text-xs font-bold active:scale-95 transition-transform">Aramayı temizle</button>
      </div>`;
    }

    listEl.innerHTML = html;
    const countEl = document.getElementById("cityResultCount");
    if (countEl) countEl.textContent = `${filtered.length + (showCenter ? 1 : 0)} ilçe`;
  }

  _renderCityList(listEl, cities, query) {
    const q = this._normalizeForSearch(query);
    if (this._selectedCityForDistricts) {
      this._renderDistrictGrid(listEl, this._selectedCityForDistricts, query);
      return;
    }

    // Arama varsa: tüm 81 il ve 1002 ilçe içinde anlık düz sonuçlar
    if (q) {
      const results = [];
      for (const c of cities) {
        if (this._normalizeForSearch(c.name).includes(q) || String(c.id).padStart(2, "0") === q) {
          results.push({ label: c.name, sub: "İl merkezi", name: c.name, lat: c.lat, lon: c.lon, cityId: c.id, hasDistricts: (c.districts || []).length > 0 });
        }
        for (const d of (c.districts || [])) {
          if (d.name === "Merkez" || d.name === c.name) continue;
          if (this._normalizeForSearch(d.name).includes(q)) {
            results.push({ label: d.name, sub: c.name, name: `${c.name}/${d.name}`, lat: d.lat, lon: d.lon });
          }
        }
      }
      const shown = results.slice(0, 50);
      listEl.innerHTML = shown.length ? `<div class="space-y-1.5 pb-4">` + shown.map(r => {
        const safeName = r.name.replace(/'/g, "\\'");
        return `
          <div class="flex items-center gap-1.5">
            <button onclick="app.selectLocation('${safeName}', ${r.lat}, ${r.lon})"
                    class="flex-1 min-w-0 px-3.5 py-3 rounded-2xl bg-surface-card border border-sky-400/15 hover:border-sky-400/45 flex items-center justify-between text-left active:scale-[0.99] transition-all cursor-pointer">
              <span class="min-w-0">
                <span class="block text-[14px] font-bold text-slate-100 truncate">${r.label}</span>
                <span class="block text-[11px] text-slate-400 truncate">${r.sub}</span>
              </span>
              <svg class="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
            </button>
            ${r.hasDistricts ? `
              <button type="button" onclick="app.openCityDistricts(${r.cityId})" class="px-3 py-3 min-h-[44px] min-w-[44px] rounded-2xl bg-sky-500/10 border border-sky-400/25 text-sky-300 text-[11px] font-bold shrink-0 active:scale-95 cursor-pointer">İlçeler</button>
            ` : ""}
          </div>`;
      }).join("") + `</div>` : `
        <div class="text-center py-10 px-2">
          <div class="text-sm font-bold text-slate-200">Sonuç bulunamadı</div>
          <div class="text-[11px] text-slate-400 mt-1">Farklı bir il veya ilçe adı deneyin veya aramayı temizleyin.</div>
          <button type="button" onclick="app.clearCitySearch()" class="mt-3 min-h-[44px] px-4 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-100 text-xs font-bold active:scale-95 transition-transform">Aramayı temizle</button>
        </div>`;
      const countEl = document.getElementById("cityResultCount");
      if (countEl) countEl.textContent = `${results.length} sonuç bulundu`;
      return;
    }

    // Adım 1: 81 İl — 2 sütunlu ferah plaka + il kartları
    listEl.innerHTML = `<div class="grid grid-cols-2 gap-2 pb-4">` + cities.map(c => {
      const plate = String(c.id).padStart(2, "0");
      const distCount = (c.districts || []).length;
      return `
        <button type="button" onclick="app.openCityDistricts(${c.id})"
                class="px-3 py-3 rounded-2xl bg-surface-card border border-sky-400/15 hover:border-sky-400/45 flex items-center gap-2.5 text-left active:scale-95 transition-all cursor-pointer">
          <span class="w-7 h-7 rounded-xl bg-sky-500/12 border border-sky-400/20 text-sky-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">${plate}</span>
          <span class="min-w-0">
            <span class="block text-[13.5px] font-bold text-slate-100 truncate">${c.name}</span>
            <span class="block text-[11px] text-slate-400">${distCount} ilçe</span>
          </span>
        </button>`;
    }).join("") + `</div>`;

    const countEl = document.getElementById("cityResultCount");
    if (countEl) countEl.textContent = `${cities.length} il • 1002 ilçe`;
  }

  _normalizeForSearch(str) {
    return str
      .replace(/İ/g, "i") // toLowerCase "İ"yi "i" + birleşik nokta yapar
      .toLowerCase()
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/â/g, "a")
      .replace(/î/g, "i")
      .replace(/û/g, "u")
      .trim();
  }

  filterCities(query) {
    this._updateLocationHeader(query);
    const listEl = document.getElementById("cityListContainer");
    if (!listEl) return;
    this._renderCityList(listEl, TURKEY_CITIES, query);
  }

  selectLocation(name, lat, lon, auto = false) {
    const cur = this.currentLocation;
    const wasReal = !!cur && !this.isPlaceholderOrPreviewLocation(cur);
    const wasPreview = this.isPreviewMode();
    const isSame = wasReal && cur.name === name && Number(cur.lat) === Number(lat) && Number(cur.lon) === Number(lon);
    const prevLoc = wasReal ? { name: cur.name, lat: cur.lat, lon: cur.lon } : null;
    const prevAutoLocation = this.autoLocation;
    let prevRecentRaw = null;
    if (wasReal) {
      try { prevRecentRaw = localStorage.getItem("tamvakti_recent_locations"); } catch (e) {}
    }

    if (!auto) this.setAutoLocation(false); // listeden elle seçim otomatik takibi kapatır
    this.saveLocation({ name, lat, lon });
    // Konum değişince eski aya ait bekleyen imsakiye yanıtları (modal kapalı olsa bile) geçersiz olsun.
    this._monthlySeq = (this._monthlySeq || 0) + 1;
    this.closeLocationModal();

    const onboardingModal = document.getElementById("onboardingModal");
    const onboardingOpen = !!onboardingModal && !onboardingModal.classList.contains("hidden");
    if (wasPreview && !onboardingOpen) {
      try {
        localStorage.setItem("tamvakti_onboarding_completed", "true");
        localStorage.setItem("tamvakti_onboarding_version", String(TamVaktiApp.ONBOARDING_VERSION));
      } catch (e) {}
    }

    this.updatePreviewBanner();
    this.applyHomeMode(false);
    this.updateSettingsLabels();
    this.updatePrayers();

    // Kurulum sihirbazı açıksa konum adımından bir sonrakine geç
    if (onboardingOpen) {
      this.updateOnboardingLocationDisplay();
      this.advanceOnboardingFrom("location", 500);
    }

    const monthlyModal = document.getElementById("monthlyModal");
    if (monthlyModal && !monthlyModal.classList.contains("hidden")) {
      this.loadMonthlyData();
    }

    // Gerçek bir konumdan başka bir gerçek konuma geçildiyse geri alma sun
    if (wasReal && !isSame && !onboardingOpen) {
      const nextShort = this.shortPlaceName(name);
      const prevShort = this.shortPlaceName(prevLoc.name);
      this.showUndoToast(
        `Konum değişti: ${nextShort}`,
        () => {
          this.setAutoLocation(prevAutoLocation, true);
          this.currentLocation = { ...prevLoc };
          this._monthlySeq = (this._monthlySeq || 0) + 1;
          try {
            localStorage.setItem("tamvakti_active_location", JSON.stringify(prevLoc));
            if (prevRecentRaw === null) localStorage.removeItem("tamvakti_recent_locations");
            else localStorage.setItem("tamvakti_recent_locations", prevRecentRaw);
          } catch (e) {}
          this.updatePreviewBanner();
          this.updateSettingsLabels();
          this.updatePrayers();
          const mModal = document.getElementById("monthlyModal");
          if (mModal && !mModal.classList.contains("hidden")) {
            this.loadMonthlyData();
          }
          this.showToast(`Konum geri alındı: ${prevShort}`, "📍");
        },
        { icon: "📍", actionAriaLabel: `Konumu ${prevShort} olarak geri al` }
      );
    } else if (wasPreview && !onboardingOpen && !auto) {
      this.showToast(`Konum seçildi: ${this.shortPlaceName(name)}`, "📍");
    }
  }

  findNearestLocation(lat, lon) {
    if (typeof TURKEY_CITIES === "undefined" || !Array.isArray(TURKEY_CITIES) || !TURKEY_CITIES.length) {
      return null;
    }

    let closest = null;
    let minDistanceSq = Infinity;
    const radLat = (lat * Math.PI) / 180;
    const cosLat = Math.cos(radLat);

    for (const city of TURKEY_CITIES) {
      // İl merkezi kontrolü
      const dLatCity = city.lat - lat;
      const dLonCity = (city.lon - lon) * cosLat;
      const distCitySq = dLatCity * dLatCity + dLonCity * dLonCity;

      if (distCitySq < minDistanceSq) {
        minDistanceSq = distCitySq;
        closest = {
          cityName: city.name,
          districtName: city.name,
          lat: city.lat,
          lon: city.lon
        };
      }

      // Tüm ilçeleri kontrol et
      if (city.districts && city.districts.length) {
        for (const district of city.districts) {
          const dLat = district.lat - lat;
          const dLon = (district.lon - lon) * cosLat;
          const distSq = dLat * dLat + dLon * dLon;

          if (distSq < minDistanceSq) {
            minDistanceSq = distSq;
            closest = {
              cityName: city.name,
              districtName: district.name,
              lat: district.lat,
              lon: district.lon
            };
          }
        }
      }
    }

    return closest;
  }

  async resolveLocationName(lat, lon) {
    // 1. Çevrimdışı ve anlık en yakın ilçe tespiti (TURKEY_CITIES veritabanından)
    const nearest = this.findNearestLocation(lat, lon);
    let fallbackName = "Konum";
    if (nearest) {
      if (nearest.districtName && nearest.districtName !== "Merkez" && nearest.districtName !== nearest.cityName) {
        fallbackName = `${nearest.cityName}/${nearest.districtName}`;
      } else {
        fallbackName = nearest.cityName;
      }
    }

    // 2. İnternet bağlantısı varsa daha detaylı ilçe tespiti için hızlı ters coğrafi kodlama dene
    if (!this.onlineGeocode) return fallbackName;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.geocodeTimeoutSec * 1000);
    try {
      const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=tr`, { signal: controller.signal });
      if (res.ok) {
        const data = await res.json();
        const district = data.locality || data.district || "";
        const city = data.principalSubdivision || data.city || "";
        if (city && district && district.toLowerCase() !== city.toLowerCase()) {
          return `${city}/${district}`;
        } else if (district) {
          return district;
        } else if (city) {
          return city;
        }
      }
    } catch (e) {
      // Çevrimdışı veya ağ hatasında yerleşik veritabanı (fallbackName) kullanılır
    } finally {
      clearTimeout(timeoutId);
    }

    return fallbackName;
  }

  setAutoLocation(on, skipCheck = false) {
    this.autoLocation = !!on;
    localStorage.setItem("tamvakti_auto_location", this.autoLocation ? "true" : "false");
    const cb = document.getElementById("autoLocationToggle");
    if (cb) cb.checked = this.autoLocation;
    if (this.autoLocation && !skipCheck) {
      const p = this.getPermissionState();
      if (p && !p.loc) {
        this.showToast("Otomatik güncelleme için konum izni gerekli (Ayarlar › Uygulama izni).", "📍", 3500);
      }
      this.checkAutoLocation(true);
    }
  }

  // Açıkken uygulama açılınca/öne gelince konuma bakar; il/ilçe değiştiyse vakitleri yeni ilçeye taşır.
  // Çevrimdışı ilçe verisi kullanılır, konum dışarı gönderilmez. Arka planda sürekli takip yok (pil, gizlilik).
  checkAutoLocation(force = false) {
    if (!this.autoLocation || !navigator.geolocation) return;
    const now = Date.now();
    if (!force && now - (this._autoLocAt || 0) < this.autoLocationIntervalMin * 60 * 1000) return;
    this._autoLocAt = now;
    const locationAtRequest = this.currentLocation;
    navigator.geolocation.getCurrentPosition((pos) => {
      if (!this.autoLocation || this.currentLocation !== locationAtRequest) return;
      const { latitude: lat, longitude: lon } = pos.coords;
      // Türkiye + KKTC sınırları dışındayken TURKEY_CITIES eşleştirmesi yapma (yanlış sınır ilçesine çekmesin)
      if (lat < 34.5 || lat > 42.5 || lon < 25.5 || lon > 45.2) return;
      const cur = this.currentLocation;
      const n = this.findNearestLocation(lat, lon);
      if (!n) return;
      const name = (n.districtName && n.districtName !== "Merkez" && n.districtName !== n.cityName)
        ? `${n.cityName}/${n.districtName}` : n.cityName;
      if (cur && cur.name === name) return;
      // Sınırda gidip gelmesin: yeni ilçe merkezi, kayıtlı yerden en az 1 km daha yakın olmalı
      const km = (la, lo) => Math.hypot((lat - la) * 111.2, (lon - lo) * 111.2 * Math.cos(lat * Math.PI / 180));
      if (cur && !cur.isPlaceholder && km(n.lat, n.lon) > km(cur.lat, cur.lon) - this.autoLocationHysteresisKm) return;
      this.saveLocation({ name, lat: n.lat, lon: n.lon });
      this._monthlySeq = (this._monthlySeq || 0) + 1;
      this.updatePrayers();
      this.showGpsBanner(name, "KONUM GÜNCELLENDİ");
    }, () => {}, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  locateWithGPS() {
    const lbl = document.getElementById("gpsLocateLabel") || document.getElementById("gpsLocateBtn");
    const idleTxt = "Konumumu otomatik bul (GPS)";
    if (lbl) lbl.textContent = "Konum tespit ediliyor…";

    const locationAtRequest = this.currentLocation;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const locName = await this.resolveLocationName(lat, lon);
          if (this.currentLocation !== locationAtRequest) { // beklerken elle seçim yapıldı
            if (lbl) lbl.textContent = idleTxt;
            return;
          }
          this.selectLocation(locName, lat, lon, true);
          this._autoLocAt = Date.now();
          this.setAutoLocation(true, true);
          this.showGpsBanner(locName, "GPS KONUMU BULUNDU");
          if (lbl) lbl.textContent = idleTxt;
        },
        (err) => {
          // Beklerken elle başka şehir seçildiyse geç gelen hata eski Undo toast'ını ezmesin.
          if (this.currentLocation !== locationAtRequest) {
            if (lbl) lbl.textContent = idleTxt;
            return;
          }
          this.showToast("GPS konumu alınamadı. Lütfen listeden şehir seçiniz.", "⚠️");
          if (lbl) lbl.textContent = idleTxt;
        },
        { enableHighAccuracy: false, timeout: 10000 }
      );
    } else {
      this.showToast("GPS desteği bulunamadı.", "⚠️");
      if (lbl) lbl.textContent = idleTxt;
    }
  }

  openLocationModal() {
    const modal = document.getElementById("locationModal");
    if (modal) {
      modal.classList.remove("hidden");
      const searchInput = document.getElementById("citySearchInput");
      if (searchInput) searchInput.value = "";
      this.renderCitySelector();
      const listEl = document.getElementById("cityListContainer");
      if (listEl) listEl.scrollTop = 0;
    }
  }

  closeLocationModal() {
    document.getElementById("locationModal").classList.add("hidden");
  }

  openSettingsModal() {
    if (this.compass) {
      this.runCompass(compass => compass.stopCompass());
    }
    const modal = document.getElementById("settingsModal");
    if (modal) modal.classList.remove("hidden");
    const locDesc = document.getElementById("settingsLocationDesc");
    if (locDesc) {
      if (this.currentLocation && !this.currentLocation.isPlaceholder) {
        locDesc.textContent = this.currentLocation.name.replace("/", " / ");
      } else if (this.currentLocation && this.currentLocation.isPreview) {
        locDesc.textContent = `${this.currentLocation.name.replace("/", " / ")} (Örnek · alarm kapalı)`;
      } else {
        locDesc.textContent = "Konum Seçiniz";
      }
    }
    const locToggle = document.getElementById("autoLocationToggle");
    if (locToggle) locToggle.checked = this.autoLocation;
    const silentToggle = document.getElementById("autoSilentToggle");
    if (silentToggle) {
      silentToggle.checked = this.autoSilent;
    }
    const ongoingToggle = document.getElementById("ongoingNotifToggle");
    if (ongoingToggle) ongoingToggle.checked = this.ongoingNotifEnabled;
    this.updateSettingsLabels();
  }

  updateSettingsLabels() {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set("settingsBrandVersion", this.currentVersion);
    const locDesc = document.getElementById("settingsLocationDesc");
    if (locDesc) {
      if (this.currentLocation && !this.currentLocation.isPlaceholder) {
        locDesc.textContent = this.currentLocation.name.replace("/", " / ");
      } else if (this.currentLocation && this.currentLocation.isPreview) {
        locDesc.textContent = `${this.currentLocation.name.replace("/", " / ")} (Örnek · alarm kapalı)`;
      } else {
        locDesc.textContent = "Konum Seçiniz";
      }
    }
    const nOn = ["imsak", "gunes", "ogle", "ikindi", "aksam", "yatsi"].filter(k => this.isAlertOn(k)).length;
    set("settingsAlertsSummary", nOn === 0 ? "Kapalı" : `${nOn} vakit açık`);
    const tone = TamVaktiApp.TONES.find(t => t.id === this.alertTone) || TamVaktiApp.TONES[0];
    set("settingsSoundAction", this.notifMode === "sessiz" ? "Sessiz" : tone.label);
    set("settingsSoundDesc", this.notifMode === "sessiz" ? "Yalnızca bildirim yazısı gösterilir" : "Seçince kısa önizleme çalar");
    this.applyCalcMethod();
    const mi = this.engine.methodInfo();
    const offStr = this.timeOffsetMin === 0 ? "" : ` · ${this.offsetLabel()}`;
    set("settingsCalcSummary", (this.calcMethodPref === "auto" ? mi.short : mi.short) + offStr);
    set("settingsMethodDesc", (this.calcMethodPref === "auto" ? `Otomatik: ${mi.name}` : mi.name) + (this.timeOffsetMin ? ` (${this.offsetLabel()})` : ""));
    const k = document.getElementById("kerahatToggle");
    if (k) k.checked = this.kerahatAlert;
    const fs = document.getElementById("fullScreenToggle");
    if (fs) fs.checked = this.fullScreenAlert;
    set("settingsHomeModeValue", this.homeMode === "focus" ? "Sade" : "Detay");
    const themeObj = TamVaktiApp.THEMES.find(t => t.id === this.theme) || TamVaktiApp.THEMES[0];
    set("settingsThemeValue", themeObj.label);
    const fontObj = TamVaktiApp.FONT_SCALES.find(f => f.id === this.fontScale) || TamVaktiApp.FONT_SCALES[1];
    set("settingsFontScaleValue", fontObj.label);
    set("autoSilentDesc", `Vakitte ${this.silentDurationMin} dk (Cuma ${this.fridaySilentDurationMin} dk) titreşime alır`);
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
    setChk("reducedMotionToggle", this.reducedMotion);
    setChk("showSecondsToggle", this.showSeconds);
    setChk("showHijriToggle", this.showHijriDate);
    setChk("showSolarArcToggle", this.showSolarArc);
    setChk("autoUpdateToggle", this.autoUpdateCheck);
    setChk("permHintToggle", this.permReminderHint);
    setChk("homeHintToggle", this.showHomeModeHint);
    set("settingsSilentDurVal", `${this.silentDurationMin} dk`);
    set("settingsFriSilentDurVal", `${this.fridaySilentDurationMin} dk`);
    set("settingsKerahatMinVal", `${this.kerahatMinutes} dk`);
    set("settingsToastDurVal", `${(this.toastDurationMs / 1000).toFixed(this.toastDurationMs % 1000 === 0 ? 0 : 1)} sn`);
    setChk("onlineGeocodeToggle", this.onlineGeocode);
    for (const k of Object.keys(EXT_NUM_DEFS)) set(`settingsExt_${k}`, `${this[k]} ${EXT_NUM_DEFS[k].unit}`);
    this.refreshPermissionStatus();
  }

  openCalcAndOffsetModal() {
    this.applyCalcMethod();
    const mi = this.engine.methodInfo();
    const opts = [
      { value: "method", label: "Hesaplama yöntemi", desc: this.calcMethodPref === "auto" ? `Otomatik (${mi.name})` : mi.name },
      { value: "offset", label: "İhtiyat dakikası", desc: this.timeOffsetMin === 0 ? "Yok (±0 dk)" : `${this.offsetLabel()} (tüm vakitlere eklenir)` }
    ];
    this.openChoice("Hesaplama ve ihtiyat", "Düzenlemek istediğiniz ayara dokunun.", opts, null, (v) => {
      if (v === "method") this.openCalcMethodModal();
      else if (v === "offset") this.openIhtiyatModal();
    });
  }

  openTroubleshootModal() {
    const b = window.AndroidBridge;
    const opts = [
      { value: "test", label: "Bildirimi test et", desc: "Şimdi bir deneme bildirimi gönderir" }
    ];
    if (b && b.testFullScreenAlert) {
      opts.push({ value: "fs", label: "Tam ekranı dene", desc: "10 sn sonra tam ekran bildirim gelir" });
    }
    if (b && b.syncSchedule) {
      opts.push({ value: "resync", label: "Alarmları yeniden kur", desc: "Uyarılar gelmiyorsa tüm alarmları tazeler" });
    }
    opts.push({ value: "ob", label: "Kurulumu yeniden başlat", desc: "Konum ve izin adımlarını tekrar gösterir" });
    this.openChoice("Test ve sorun giderme", "Tanı ve bakım araçları", opts, null, (v) => {
      if (v === "test") this.sendTestNotification();
      else if (v === "fs") this.testFullScreenAlert();
      else if (v === "resync") this.resyncAlarms();
      else if (v === "ob") this.restartOnboarding();
    });
  }

  togglePermPanel() {
    const panel = document.getElementById("permListPanel");
    const chev = document.getElementById("permSummaryChevron");
    const btn = document.getElementById("permToggleBtn");
    if (!panel) return;
    const closed = panel.classList.toggle("hidden");
    if (chev) chev.classList.toggle("rotate-180", !closed);
    if (btn) btn.setAttribute("aria-expanded", String(!closed));
  }

  // ==========================================
  // KİŞİSELLEŞTİRME: TEMA, YAZI BOYUTU VE HAREKET AZALTMA
  // ==========================================
  isSystemReducedMotion() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    try {
      return !!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }

  isReducedMotionActive() {
    return !!this.reducedMotion || this.isSystemReducedMotion();
  }

  bindReducedMotionListener() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    try {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (!mq || this._reducedMotionMq) return;
      this._reducedMotionMq = mq;
      const onChange = () => this.applyReducedMotion(false);
      if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
      else if (typeof mq.addListener === "function") mq.addListener(onChange);
    } catch (e) {}
  }

  applyTheme(save = true) {
    const theme = this.theme === "amoled" ? "amoled" : "arctic";
    this.theme = theme;
    const root = typeof document !== "undefined" ? document.documentElement : null;
    if (root && root.dataset) root.dataset.theme = theme;
    const themeObj = TamVaktiApp.THEMES.find(t => t.id === theme) || TamVaktiApp.THEMES[0];
    const lbl = document.getElementById("settingsThemeValue");
    if (lbl) lbl.textContent = themeObj.label;
    if (save) {
      try { localStorage.setItem("tamvakti_theme", theme); } catch (e) {}
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.setAppTheme === "function") {
      try { window.AndroidBridge.setAppTheme(theme); } catch (e) {}
    }
  }

  applyFontScale(save = true) {
    const scale = TamVaktiApp.FONT_SCALES.some(f => f.id === this.fontScale) ? this.fontScale : "normal";
    this.fontScale = scale;
    const root = typeof document !== "undefined" ? document.documentElement : null;
    if (root && root.dataset) root.dataset.fontScale = scale;
    const fontObj = TamVaktiApp.FONT_SCALES.find(f => f.id === scale) || TamVaktiApp.FONT_SCALES[1];
    const lbl = document.getElementById("settingsFontScaleValue");
    if (lbl) lbl.textContent = fontObj.label;
    if (save) {
      try { localStorage.setItem("tamvakti_font_scale", scale); } catch (e) {}
    }
  }

  applyReducedMotion(save = true) {
    this.reducedMotion = !!this.reducedMotion;
    const active = this.isReducedMotionActive();
    const root = typeof document !== "undefined" ? document.documentElement : null;
    if (root && root.dataset) root.dataset.reducedMotion = active ? "true" : "false";
    const chk = document.getElementById("reducedMotionToggle");
    if (chk) chk.checked = this.reducedMotion;
    if (this.compass && typeof this.compass.setReducedMotion === "function") {
      this.compass.setReducedMotion(active);
    }
    if (save) {
      try { localStorage.setItem("tamvakti_reduced_motion", this.reducedMotion ? "true" : "false"); } catch (e) {}
    }
  }

  applyAppearanceSettings(save = false) {
    this.applyTheme(save);
    this.applyFontScale(save);
    this.applyReducedMotion(save);
  }

  openThemeModal() {
    const opts = TamVaktiApp.THEMES.map(t => ({ value: t.id, label: t.label, desc: t.desc }));
    this.openChoice("Tema", "Tam Vakti yalnızca koyu temalarla çalışır.", opts, this.theme, (v) => {
      this.theme = v === "amoled" ? "amoled" : "arctic";
      this.applyTheme(true);
      this.updateSettingsLabels();
      const t = TamVaktiApp.THEMES.find(x => x.id === this.theme);
      this.showToast(`Tema: ${t ? t.label : this.theme}`, "✓");
    });
  }

  openFontScaleModal() {
    const opts = TamVaktiApp.FONT_SCALES.map(f => ({ value: f.id, label: f.label, desc: f.desc }));
    this.openChoice("Yazı boyutu", "Tüm ekranlarda metin ölçeğini ayarlar.", opts, this.fontScale, (v) => {
      this.fontScale = TamVaktiApp.FONT_SCALES.some(f => f.id === v) ? v : "normal";
      this.applyFontScale(true);
      this.updateSettingsLabels();
      const f = TamVaktiApp.FONT_SCALES.find(x => x.id === this.fontScale);
      this.showToast(`Yazı boyutu: ${f ? f.label : this.fontScale}`, "✓");
    });
  }

  toggleReducedMotion(checked) {
    this.reducedMotion = !!checked;
    this.applyReducedMotion(true);
    this.updateSettingsLabels();
    this.showToast(
      this.reducedMotion ? "Hareketler azaltıldı" : "Hareket azaltma ayarı kapatıldı",
      "✓"
    );
  }

  // ==========================================
  // ANA EKRAN SADE (ODAK) / DETAY GEÇİŞİ
  // ==========================================
  applyHomeMode(save = true) {
    const mode = this.homeMode === "focus" ? "focus" : "detail";
    this.homeMode = mode;
    const view = document.getElementById("viewPrayer");
    if (view) view.dataset.mode = mode;
    const txt = document.getElementById("homeModeToggleText");
    if (txt) txt.textContent = mode === "focus" ? "Sade" : "Detay";
    const sVal = document.getElementById("settingsHomeModeValue");
    if (sVal) sVal.textContent = mode === "focus" ? "Sade" : "Detay";
    this.updateThumbNavState();
    if (save) {
      try { localStorage.setItem("tamvakti_home_mode", mode); } catch (e) {}
    }
  }

  toggleHomeMode() {
    this.homeMode = this.homeMode === "focus" ? "detail" : "focus";
    if (!this.homeModeHintSeen) {
      this.homeModeHintSeen = true;
      try { localStorage.setItem("tamvakti_home_mode_hint_seen", "true"); } catch (e) {}
    }
    this.applyHomeMode(true);
    this.evaluateCurrentPrayer();
  }

  dismissHomeModeHint() {
    this.homeModeHintSeen = true;
    try { localStorage.setItem("tamvakti_home_mode_hint_seen", "true"); } catch (e) {}
    const hint = document.getElementById("homeModeHint");
    if (hint) hint.classList.add("hidden");
  }

  openHomeModeModal() {
    this.openChoice("Ana ekran görünümü", "Son seçtiğiniz görünüm kalıcı olarak saklanır. Alttaki Vakitler düğmesine tekrar dokunarak da değiştirebilirsiniz.", [
      { value: "detail", label: "Detay (tüm vakitler)", desc: "İlerleme kartı ve 6 vakit kutusu açık" },
      { value: "focus", label: "Sade (tek vakit odağı)", desc: "Yalnızca sıradaki vakit ve geri sayım" }
    ], this.homeMode, (v) => {
      this.homeMode = v === "focus" ? "focus" : "detail";
      this.homeModeHintSeen = true;
      try { localStorage.setItem("tamvakti_home_mode_hint_seen", "true"); } catch (e) {}
      this.applyHomeMode(true);
      this.evaluateCurrentPrayer();
    });
  }

  // ==========================================
  // GELİŞMİŞ AYARLAR, JSON YEDEKLEME VE SIFIRLAMA
  // ==========================================
  loadExtSettings() {
    const store = window.TamVaktiSettings;
    let raw = {};
    try {
      raw = JSON.parse(localStorage.getItem("tamvakti_ext_settings") || "{}");
    } catch (e) { raw = {}; }
    const s = store ? store.sanitizeSettings(raw) : {
      silentDurationMin: 30, fridaySilentDurationMin: 60, kerahatMinutes: 45,
      showSeconds: true, showHijriDate: true, showSolarArc: true,
      autoUpdateCheck: true, permReminderHint: true, showHomeModeHint: true,
      toastDurationMs: 3000
    };
    this.silentDurationMin = s.silentDurationMin;
    this.fridaySilentDurationMin = s.fridaySilentDurationMin;
    this.kerahatMinutes = s.kerahatMinutes;
    this.showSeconds = s.showSeconds;
    this.showHijriDate = s.showHijriDate;
    this.showSolarArc = s.showSolarArc;
    this.autoUpdateCheck = s.autoUpdateCheck;
    this.permReminderHint = s.permReminderHint;
    this.showHomeModeHint = s.showHomeModeHint;
    this.toastDurationMs = s.toastDurationMs;
    for (const k of Object.keys(EXT_EXTRA_DEFAULTS)) this[k] = s[k] !== undefined ? s[k] : EXT_EXTRA_DEFAULTS[k];
  }

  saveExtSettings() {
    const data = {
      silentDurationMin: this.silentDurationMin,
      fridaySilentDurationMin: this.fridaySilentDurationMin,
      kerahatMinutes: this.kerahatMinutes,
      showSeconds: this.showSeconds,
      showHijriDate: this.showHijriDate,
      showSolarArc: this.showSolarArc,
      autoUpdateCheck: this.autoUpdateCheck,
      permReminderHint: this.permReminderHint,
      showHomeModeHint: this.showHomeModeHint,
      toastDurationMs: this.toastDurationMs
    };
    for (const k of Object.keys(EXT_EXTRA_DEFAULTS)) data[k] = this[k];
    try { localStorage.setItem("tamvakti_ext_settings", JSON.stringify(data)); } catch (e) {}
  }

  getAllSettingsSnapshot() {
    const snap = {
      ongoingNotifEnabled: this.ongoingNotifEnabled,
      autoSilent: this.autoSilent,
      autoLocation: this.autoLocation,
      homeMode: this.homeMode,
      theme: this.theme,
      fontScale: this.fontScale,
      reducedMotion: this.reducedMotion,
      notifMode: this.notifMode,
      kerahatAlert: this.kerahatAlert,
      fullScreenAlert: this.fullScreenAlert,
      alertTone: this.alertTone,
      calcMethodPref: this.calcMethodPref,
      timeOffsetMin: this.timeOffsetMin,
      prayerAlerts: this.prayerAlerts,
      silentDurationMin: this.silentDurationMin,
      fridaySilentDurationMin: this.fridaySilentDurationMin,
      kerahatMinutes: this.kerahatMinutes,
      showSeconds: this.showSeconds,
      showHijriDate: this.showHijriDate,
      showSolarArc: this.showSolarArc,
      autoUpdateCheck: this.autoUpdateCheck,
      permReminderHint: this.permReminderHint,
      showHomeModeHint: this.showHomeModeHint,
      toastDurationMs: this.toastDurationMs
    };
    for (const k of Object.keys(EXT_EXTRA_DEFAULTS)) snap[k] = this[k];
    return snap;
  }

  applyExtDisplaySettings() {
    const solar = document.getElementById("solarTransitContainer");
    if (solar) solar.classList.toggle("hidden", !this.showSolarArc);
    const hicri = document.getElementById("hicriDateSub");
    if (hicri) hicri.classList.toggle("hidden", !this.showHijriDate);
    this.applyAppearanceSettings(false);
    this.applyHomeMode(false);
    if (this.currentTimes) this.evaluateCurrentPrayer();
  }

  toggleExtSetting(key, checked) {
    const allowed = new Set(["showSeconds", "showHijriDate", "showSolarArc", "autoUpdateCheck", "permReminderHint", "showHomeModeHint", "onlineGeocode"]);
    if (!allowed.has(key)) return;
    this[key] = !!checked;
    if (key === "showHomeModeHint" && checked) {
      this.homeModeHintSeen = false;
      try { localStorage.setItem("tamvakti_home_mode_hint_seen", "false"); } catch (e) {}
    }
    this.saveExtSettings();
    this.applyExtDisplaySettings();
    this.updateSettingsLabels();
  }

  openSilentDurationModal() {
    const opts = [10, 15, 20, 30, 45, 60, 90].map(m => ({
      value: String(m), label: `${m} dakika`, desc: m === 30 ? "Varsayılan süre" : `Vakitte ${m} dk titreşimde kalır`
    }));
    this.openChoice("Sessize alma süresi", "Normal namaz vakitlerinde telefonun sessizde kalma süresi.", opts, String(this.silentDurationMin), (v) => {
      this.silentDurationMin = Math.min(90, Math.max(10, parseInt(v, 10) || 30));
      this.saveExtSettings();
      this.updateSettingsLabels();
      this.scheduleSync();
      this.showToast(`Sessize alma süresi ${this.silentDurationMin} dk yapıldı`, "📵");
    });
  }

  openFridaySilentDurationModal() {
    const opts = [30, 45, 60, 75, 90, 120].map(m => ({
      value: String(m), label: `${m} dakika`, desc: m === 60 ? "Varsayılan Cuma süresi" : `Cuma öğlede ${m} dk titreşimde kalır`
    }));
    this.openChoice("Cuma sessize alma süresi", "Cuma namazı boyunca telefonun sessizde kalma süresi.", opts, String(this.fridaySilentDurationMin), (v) => {
      this.fridaySilentDurationMin = Math.min(120, Math.max(20, parseInt(v, 10) || 60));
      this.saveExtSettings();
      this.updateSettingsLabels();
      this.scheduleSync();
      this.showToast(`Cuma sessize alma süresi ${this.fridaySilentDurationMin} dk yapıldı`, "📵");
    });
  }

  openKerahatMinutesModal() {
    const opts = [20, 30, 40, 45, 50, 60].map(m => ({
      value: String(m), label: `${m} dakika`, desc: m === 45 ? "Diyanet varsayılanı (45 dk)" : `Kerahat penceresi ${m} dakika`
    }));
    this.openChoice("Kerahat süresi", "Güneş doğuşu sonrası ve öğle/akşam öncesi kerahat penceresi.", opts, String(this.kerahatMinutes), (v) => {
      this.kerahatMinutes = Math.min(60, Math.max(20, parseInt(v, 10) || 45));
      this.saveExtSettings();
      this.updateSettingsLabels();
      this.evaluateCurrentPrayer();
      this.scheduleSync();
      this.showToast(`Kerahat süresi ${this.kerahatMinutes} dk yapıldı`, "⚠️");
    });
  }

  openExtNumModal(key) {
    const d = EXT_NUM_DEFS[key];
    if (!d) return;
    const opts = d.opts.map(v => ({
      value: String(v), label: `${v} ${d.unit}`, desc: v === d.def ? "Varsayılan değer" : ""
    }));
    this.openChoice(d.title, d.desc, opts, String(this[key]), (v) => {
      const store = window.TamVaktiSettings;
      const cur = this.getAllSettingsSnapshot();
      cur[key] = Number(v);
      const clean = store ? store.sanitizeSettings(cur)[key] : Number(v);
      this[key] = clean;
      this.saveExtSettings();
      this.updateSettingsLabels();
      if (key === "scheduleHorizonDays" || key === "scheduleSyncDelayMs" || key === "fullScreenKeepScreenSec" || key === "fullScreenAutoCloseMin") this.scheduleSync();
      this.showToast(`${d.title}: ${clean} ${d.unit}`, "✓");
    });
  }

  openToastDurationModal() {
    const opts = [
      { value: "1500", label: "1.5 saniye", desc: "Hızlı kapanır" },
      { value: "2500", label: "2.5 saniye", desc: "Kısa gösterim" },
      { value: "3000", label: "3 saniye", desc: "Varsayılan süre" },
      { value: "4500", label: "4.5 saniye", desc: "Uzun gösterim" },
      { value: "6000", label: "6 saniye", desc: "Daha rahat okuma" }
    ];
    this.openChoice("Uyarı mesajı süresi", "Ekran altındaki bilgi balonlarının açık kalma süresi.", opts, String(this.toastDurationMs), (v) => {
      this.toastDurationMs = Math.min(8000, Math.max(1500, parseInt(v, 10) || 3000));
      this.saveExtSettings();
      this.updateSettingsLabels();
      this.showToast(`Uyarı süresi ${(this.toastDurationMs / 1000).toFixed(this.toastDurationMs % 1000 === 0 ? 0 : 1)} sn yapıldı`, "ℹ️");
    });
  }

  applyFullSettingsObject(s, loc) {
    this.ongoingNotifEnabled = s.ongoingNotifEnabled;
    this.autoSilent = s.autoSilent;
    this.autoLocation = s.autoLocation;
    this.homeMode = s.homeMode;
    this.theme = s.theme;
    this.fontScale = s.fontScale;
    this.reducedMotion = s.reducedMotion;
    this.notifMode = s.notifMode;
    this.kerahatAlert = s.kerahatAlert;
    this.fullScreenAlert = s.fullScreenAlert;
    this.alertTone = s.alertTone;
    this.calcMethodPref = s.calcMethodPref;
    this.timeOffsetMin = s.timeOffsetMin;
    this.prayerAlerts = s.prayerAlerts;
    this.silentDurationMin = s.silentDurationMin;
    this.fridaySilentDurationMin = s.fridaySilentDurationMin;
    this.kerahatMinutes = s.kerahatMinutes;
    this.showSeconds = s.showSeconds;
    this.showHijriDate = s.showHijriDate;
    this.showSolarArc = s.showSolarArc;
    this.autoUpdateCheck = s.autoUpdateCheck;
    this.permReminderHint = s.permReminderHint;
    this.showHomeModeHint = s.showHomeModeHint;
    this.toastDurationMs = s.toastDurationMs;
    for (const k of Object.keys(EXT_EXTRA_DEFAULTS)) this[k] = s[k] !== undefined ? s[k] : EXT_EXTRA_DEFAULTS[k];

    try {
      localStorage.setItem("tamvakti_ongoing_notif", this.ongoingNotifEnabled ? "true" : "false");
      localStorage.setItem("tamvakti_auto_silent", this.autoSilent ? "true" : "false");
      localStorage.setItem("tamvakti_auto_location", this.autoLocation ? "true" : "false");
      localStorage.setItem("tamvakti_home_mode", this.homeMode);
      localStorage.setItem("tamvakti_theme", this.theme);
      localStorage.setItem("tamvakti_font_scale", this.fontScale);
      localStorage.setItem("tamvakti_reduced_motion", this.reducedMotion ? "true" : "false");
      localStorage.setItem("tamvakti_notif_mode", this.notifMode);
      localStorage.setItem("tamvakti_kerahat_alert", this.kerahatAlert ? "true" : "false");
      localStorage.setItem("tamvakti_fullscreen_alert", this.fullScreenAlert ? "true" : "false");
      localStorage.setItem("tamvakti_alert_tone", this.alertTone);
      localStorage.setItem("tamvakti_calc_method", this.calcMethodPref);
      localStorage.setItem("tamvakti_time_offset", String(this.timeOffsetMin));
      localStorage.setItem("tamvakti_prayer_alerts", JSON.stringify(this.prayerAlerts));
    } catch (e) {}
    this.saveExtSettings();
    if (loc) this.saveLocation(loc);
    if (!this.ongoingNotifEnabled && !this.isPlaceholderOrPreviewLocation() && window.AndroidBridge && window.AndroidBridge.cancelPrayerNotification) {
      window.AndroidBridge.cancelPrayerNotification();
    }

    const locToggle = document.getElementById("autoLocationToggle");
    if (locToggle) locToggle.checked = this.autoLocation;
    const silentToggle = document.getElementById("autoSilentToggle");
    if (silentToggle) silentToggle.checked = this.autoSilent;
    const ongoingToggle = document.getElementById("ongoingNotifToggle");
    if (ongoingToggle) ongoingToggle.checked = this.ongoingNotifEnabled;

    this.updatePreviewBanner();
    this.applyExtDisplaySettings();
    this.updateSettingsLabels();
    this.updatePrayers();
    this.scheduleSync();
  }

  exportSettingsBackup() {
    const store = window.TamVaktiSettings;
    if (!store) return;
    const json = store.exportBackupJson(this.getAllSettingsSnapshot(), this.currentLocation, this.currentVersion);
    const filename = `tam-vakti-ayarlar-${new Date().toISOString().slice(0, 10)}.json`;
    if (window.AndroidBridge && typeof window.AndroidBridge.exportBackupJson === "function") {
      window.AndroidBridge.exportBackupJson(filename, json);
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.showToast("Ayarlar JSON olarak dışa aktarıldı", "✓");
  }

  triggerImportSettingsBackup() {
    if (window.AndroidBridge && typeof window.AndroidBridge.importBackupJson === "function") {
      window.AndroidBridge.importBackupJson();
      return;
    }
    const input = document.getElementById("settingsImportFile");
    if (input) input.click();
  }

  importSettingsBackupText(rawText) {
    if (!window.TamVaktiSettings) return;
    const parsed = window.TamVaktiSettings.parseBackupJson(String(rawText || ""));
    if (!parsed) {
      this.showToast("Geçersiz ayar yedek dosyası", "⚠️");
      return;
    }
    const fixed = window.TamVaktiLocationFix && window.TamVaktiLocationFix.fixLocation(parsed.location);
    this.applyFullSettingsObject(parsed.settings, fixed || parsed.location);
    this.showToast(fixed ? "Ayarlar içe aktarıldı; yedekteki ilçe koordinatı düzeltildi." : "Ayarlar başarıyla içe aktarıldı", "✓");
  }

  importSettingsBackup(file) {
    if (!file || !window.TamVaktiSettings) return;
    const reader = new FileReader();
    reader.onload = () => this.importSettingsBackupText(reader.result);
    reader.readAsText(file);
  }

  resetSettingsToDefaults() {
    if (!window.TamVaktiSettings) return;
    this.openChoice(
      "Ayarları Sıfırla",
      "Tüm ayarlar varsayılan değerlere döner. Seçili konumunuz korunur.",
      [
        { value: "confirm", label: "Evet, varsayılanlara sıfırla", desc: "Bildirim, görünüm ve zamanlama ayarları sıfırlanır" },
        { value: "cancel", label: "Vazgeç" }
      ],
      null,
      (val) => {
        if (val !== "confirm") return;
        const prevSettings = window.TamVaktiSettings.sanitizeSettings(JSON.parse(JSON.stringify(this.getAllSettingsSnapshot())));
        const prevHomeModeHintSeen = this.homeModeHintSeen;
        let prevHomeModeHintRaw = null;
        try { prevHomeModeHintRaw = localStorage.getItem("tamvakti_home_mode_hint_seen"); } catch (e) {}
        const def = window.TamVaktiSettings.createDefaults();
        this.homeModeHintSeen = false;
        try { localStorage.setItem("tamvakti_home_mode_hint_seen", "false"); } catch (e) {}
        this.applyFullSettingsObject(def, null);
        this.showUndoToast(
          "Tüm ayarlar varsayılanlara sıfırlandı",
          () => {
            this.homeModeHintSeen = prevHomeModeHintSeen;
            try {
              if (prevHomeModeHintRaw === null) localStorage.removeItem("tamvakti_home_mode_hint_seen");
              else localStorage.setItem("tamvakti_home_mode_hint_seen", prevHomeModeHintRaw);
            } catch (e) {}
            this.applyFullSettingsObject(prevSettings, null);
            this.showToast("Sıfırlama geri alındı", "✓");
          },
          { icon: "✓", actionAriaLabel: "Ayarları sıfırlamayı geri al" }
        );
      }
    );
  }

  closeSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (modal) modal.classList.add("hidden");

    const viewQibla = document.getElementById("viewQibla");
    const isQiblaActive = viewQibla && !viewQibla.classList.contains("hidden");
    if (isQiblaActive && this.compass) {
      this.runCompass(compass => compass.resumeCompass());
    }
  }

  sendTestNotification() {
    if (window.AndroidBridge && window.AndroidBridge.testAlert) {
      window.AndroidBridge.testAlert(
        "vakit",
        "Test: vakit girdi",
        (this.currentLocation && !this.currentLocation.isPlaceholder) ? this.shortPlaceName() : "Tam Vakti",
        this.notifMode
      );
      this.showToast("Test bildirimi gönderildi", "🔔", 2500);
      return;
    }
    this.playAlertTone();
    if (navigator.vibrate) navigator.vibrate(200);
    this.showToast("Test sesi çalındı (bildirimler yalnızca Android uygulamasında çalışır).", "🔔");
  }

  // Vakit bildirim sesi ve Sessiz modu tek pencerede (seçince kısa önizleme çalar)
  openToneModal() {
    const opts = [{ value: "__silent", label: "Sessiz (yalnızca yazı)", desc: "Ses çalmaz, yalnızca bildirim gösterilir" }]
      .concat(TamVaktiApp.TONES.map(t => ({ value: t.id, label: t.label, desc: t.desc })))
      .concat([{ value: "__sys", label: "Telefon ses ayarları", desc: "Ses düzeyi, titreşim ve kanal ayarı" }]);
    const current = this.notifMode === "sessiz" ? "__silent" : this.alertTone;
    this.openChoice("Bildirim sesi", "Bir sese dokununca seçilir ve kısa önizleme çalar.", opts, current, (v) => {
      if (v === "__sys") return this.openSoundSettings();
      if (v === "__silent") {
        this.notifMode = "sessiz";
        localStorage.setItem("tamvakti_notif_mode", "sessiz");
        this.updateSettingsLabels();
        this.scheduleSync();
        this.showToast("Vakit bildirimleri sessiz olarak ayarlandı", "🔕", 2200);
        return;
      }
      this.notifMode = "bip";
      localStorage.setItem("tamvakti_notif_mode", "bip");
      this.alertTone = v;
      localStorage.setItem("tamvakti_alert_tone", v);
      this.updateSettingsLabels();
      this.scheduleSync();
      const b = window.AndroidBridge;
      if (b && b.playTone) b.playTone(v);
      else this.playAlertTone();
      const t = TamVaktiApp.TONES.find(x => x.id === v);
      this.showToast(`Bildirim sesi: ${t ? t.label : v}`, "🔔", 2200);
    });
  }

  openSoundSettings() {
    if (window.AndroidBridge && window.AndroidBridge.openSoundSettings) {
      window.AndroidBridge.openSoundSettings();
    } else {
      this.showToast("Bu ayar yalnızca Android uygulamasında vardır.", "ℹ️");
    }
  }

  // ==========================================
  // İZİNLER (alarm, rahatsız etme, bildirim)
  // Sıradaki uyarı bilgisi, "Vakit uyarıları" satırının altında kısa gösterilir
  renderScheduleHealth() {
    const banner = document.getElementById("scheduleHealthBanner");
    const textEl = document.getElementById("scheduleHealthText");
    const actionEl = document.getElementById("scheduleHealthAction");
    const hide = () => {
      if (banner) banner.classList.add("hidden");
      if (textEl) textEl.textContent = "";
      if (actionEl) {
        actionEl.classList.add("hidden");
        actionEl.onclick = null;
        if (typeof actionEl.removeAttribute === "function") actionEl.removeAttribute("onclick");
      }
      return null;
    };
    if (!banner) return null;
    const bridge = window.AndroidBridge;
    if (!bridge || typeof bridge.getScheduleInfo !== "function" || this.isPlaceholderOrPreviewLocation()) {
      return hide();
    }
    let info = null;
    try {
      const raw = bridge.getScheduleInfo();
      info = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch (e) { info = null; }
    if (!info || typeof info !== "object") return hide();
    const perm = this.getPermissionState ? this.getPermissionState() : null;
    const health = typeof evaluateScheduleHealth === "function"
      ? evaluateScheduleHealth(info, perm, Date.now())
      : null;
    if (!health) return hide();
    banner.classList.remove("hidden");
    if (textEl) textEl.textContent = health.message || health.text || "";
    if (actionEl) {
      actionEl.classList.remove("hidden");
      actionEl.textContent = health.actionLabel || "Alarmları yenile";
      actionEl.onclick = (event) => {
        if (event && typeof event.preventDefault === "function") event.preventDefault();
        this.handleScheduleHealthAction(health.action);
      };
    }
    return health;
  }

  handleScheduleHealthAction(action) {
    if (action === "resync") return this.resyncAlarms();
    if (action === "open_notifications") return this.fixPermission("notif");
    if (action === "open_exact") return this.fixPermission("exact");
    return null;
  }

  refreshAlarmInfo() {
    const el = document.getElementById("settingsAlertsDesc");
    if (!el) return;
    if (this.isPlaceholderOrPreviewLocation()) {
      el.textContent = "Örnek konumda alarm kurulmaz — önce konumunuzu seçin";
      return;
    }
    el.textContent = "Vaktinde ve vakitten önce, her vakit ayrı";
    if (!window.AndroidBridge || !window.AndroidBridge.getScheduleInfo) return;
    try {
      const i = JSON.parse(window.AndroidBridge.getScheduleInfo());
      if (i.nextT) {
        const hm = new Date(i.nextT).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
        const days = i.lastT ? Math.max(0, Math.floor((i.lastT - Date.now()) / 86400000)) : 0;
        el.textContent = `Sıradaki uyarı: ${hm}` + (days >= 1 ? ` • ${days} gün kurulu` : " • yakında bitiyor, uygulamayı açın");
      }
    } catch (e) {}
  }

  // İzinler bölümü: her izin için durum ve doğru ayar ekranına kısayol
  refreshPermissionStatus() {
    this.refreshAlarmInfo();
    const sec = document.getElementById("permSection");
    if (!sec) return;
    const p = this.getPermissionState();
    sec.classList.toggle("hidden", !p);
    if (!p) return;
    const chip = (id, ok, okTxt, badTxt) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = ok ? okTxt : badTxt;
      el.className = "text-[13px] font-semibold " + (ok ? "text-sky-300" : "text-amber-300");
    };
    // Bildirim izni var ama vakit bildirim kanalı sistem ayarından kapatılmış olabilir
    if (p.notif && p.chan === false) chip("permChipNotif", false, "Açık", "Kanal kapalı");
    else chip("permChipNotif", p.notif, "Açık", "Kapalı");
    // Uygulamayı arka planda öldüren üreticiler için ek ipucu satırı
    const oemRow = document.getElementById("permRowOem");
    if (oemRow) oemRow.hidden = !this.oemHint(p.mfr);
    chip("permChipExact", p.exact, "Açık", "Kapalı");
    chip("permChipDnd", p.dnd, "Açık", "Kapalı");
    chip("permChipBattery", p.battery, "Serbest", "Kısıtlı");
    const dndRow = document.getElementById("permRowDnd");
    if (dndRow) dndRow.classList.toggle("hidden", !this.autoSilent);
    // Akıllı özet satır: eksik izin sayısını hesapla
    let missing = 0;
    if (!p.notif || p.chan === false) missing++;
    if (!p.exact) missing++;
    if (!p.battery) missing++;
    if (this.autoSilent && !p.dnd) missing++;
    const sumChip = document.getElementById("permSummaryChip");
    if (sumChip) {
      sumChip.textContent = missing === 0 ? "Tümü hazır" : `${missing} izin eksik`;
      sumChip.className = "text-[13px] font-semibold " + (missing === 0 ? "text-sky-300" : "text-amber-300");
    }
    this.renderScheduleHealth();
  }

  // Üreticiye özel adımlar (yalnızca arka planda uygulama öldürmesiyle bilinen markalarda gösterilir)
  oemInfo(mfr) {
    const m = String(mfr || "");
    if (/xiaomi|redmi|poco/.test(m)) return { name: "Xiaomi / Redmi / POCO", steps: [
      "“Otomatik başlat”: Ayarlar > Uygulamalar > İzinler > Otomatik başlat listesinde Tam Vakti'ni açın (düğme bu listeyi doğrudan açar; açılmazsa bu yolu elle izleyin).",
      "UYGULAMAYI KİLİTLEYİN (en önemlisi): Güvenlik > Hız artır > Ayarlar > “Uygulamaları kilitle” listesinde Tam Vakti'ni açın (düğme Güvenlik uygulamasını açar, oradan bu yolu izleyin). Ya da son uygulamalar ekranında Tam Vakti kartına basılı tutup kilit simgesine dokunun.",
      "“İzin sayfası”: “Kilit ekranında göster” ve “Arka planda açılır pencere” anahtarlarını açın (tam ekran bildirim için).",
      "“Pil ayarı”: “Kısıtlama yok” seçin (Pil tasarrufu kapalı).",
      "“Bildirim kanalı”: Vakit bildirimlerinde “Kilit ekranında göster” ve “Yüzen bildirim” açık olsun."] };
    if (/samsung/.test(m)) return { name: "Samsung", steps: [
      "Son uygulamalar ekranında Tam Vakti simgesine dokunup “Açık tut”u seçin (cihazınızda varsa).",
      "Pil > Arka plan kullanım sınırları sayfasında “Kullanılmayan uygulamaları uyut”u kapatın.",
      "“Uyutulmayacak uygulamalar” listesine Tam Vakti'ni ekleyin.",
      "Uygulama bilgisi > Pil > “Sınırlandırılmamış” seçin."] };
    if (/huawei|honor/.test(m)) return { name: "Huawei / Honor", steps: [
      "Son görevler ekranında Tam Vakti kartını aşağı kaydırıp kilit simgesine dokunarak kilitleyin.",
      "Açılan listede Tam Vakti'ni bulun, “Otomatik yönet”i kapatın.",
      "Açılan pencerede “Otomatik başlat”, “İkincil başlatma” ve “Arka planda çalış” anahtarlarının üçünü de açın."] };
    if (/oppo|realme|oneplus/.test(m)) return { name: "Oppo / Realme / OnePlus", steps: [
      "Son uygulamalar ekranında Tam Vakti kartına basılı tutup (OnePlus'ta sağ üstteki) kilit simgesine dokunarak kilitleyin.",
      "Açılan listede Tam Vakti için “Otomatik başlat”ı açın.",
      "Uygulama bilgisi > Pil kullanımı > “Arka planda çalışmaya izin ver”i açın.",
      "İsteğe bağlı: son uygulamalar ekranında Tam Vakti kartını kilitleyin."] };
    if (/vivo|iqoo/.test(m)) return { name: "Vivo / iQOO", steps: [
      "Son uygulamalar ekranında Tam Vakti kartının menüsünden “Kilitle”yi seçin.",
      "Açılan listede Tam Vakti için arka planda başlatmaya izin verin (Otomatik başlat).",
      "Uygulama bilgisi > Pil > “Arka plan güç tüketimi”: “Kısıtlama yok” seçin."] };
    return null;
  }
  oemHint(mfr) { const i = this.oemInfo(mfr); return i ? i.name : ""; }

  // Markaya özel arka plan ayar rehberi: adımlar + doğrudan ayar sayfalarını açan düğmeler
  openOemGuide(mfr) {
    const b = window.AndroidBridge;
    const info = this.oemInfo(mfr);
    const steps = info ? info.steps.map((t, i) => `${i + 1}) ${t}`).join("\n") : "Uygulama bilgisinden arka plan kısıtlamasını kaldırın.";
    const xiaomi = /xiaomi|redmi|poco/.test(String(mfr));
    const opts = [];
    if (xiaomi) opts.push({ value: "auto", label: "1. Otomatik başlat", desc: "Uygulama listesinde Tam Vakti'ni açın" });
    if (xiaomi) opts.push({ value: "lock", label: "2. Uygulamayı kilitle", desc: "Güvenlik uygulaması: Hız artır > Ayarlar > Uygulamaları kilitle" });
    opts.push({ value: "perm", label: xiaomi ? "3. İzin sayfası" : "Ayarları aç", desc: xiaomi ? "Kilit ekranında göster, arka planda açılır pencere" : "Otomatik başlatma / izin sayfası" });
    if (xiaomi) opts.push({ value: "batt", label: "4. Pil ayarı (Kısıtlama yok)", desc: "Xiaomi pil tasarrufu sayfası" });
    if (xiaomi) opts.push({ value: "chan", label: "5. Bildirim kanalı ayarı", desc: "Kilit ekranı ve yüzen bildirim" });
    opts.push({ value: "ign", label: "Pil muafiyeti isteği", desc: "Android'in pil optimizasyonu penceresi" });
    opts.push({ value: "app", label: "Uygulama bilgisi", desc: "Genel sistem sayfası (yedek yol)" });
    this.openChoice(info ? `${info.name}: arka planda çalışma` : "Arka planda çalışma", steps, opts, null, (v) => {
      if (!b) return;
      let ok = false;
      if (v === "chan") return void (b.openSoundSettings ? b.openSoundSettings() : (b.openAppNotificationSettings && b.openAppNotificationSettings()));
      if (v === "ign") return void (b.requestIgnoreBatteryOptimizations ? b.requestIgnoreBatteryOptimizations() : (b.openBatteryOptimizationSettings && b.openBatteryOptimizationSettings()));
      if (v === "perm") ok = !!(b.openOemSettings && b.openOemSettings(0));
      else if (v === "auto") ok = !!(b.openOemSettings && b.openOemSettings(2));
      else if (v === "lock") {
        ok = !!(b.openOemSettings && b.openOemSettings(3));
        if (ok) { this.showToast("Hız artır > Ayarlar > Uygulamaları kilitle: Tam Vakti'ni açın", "🔒", 6000); return; }
        this.showToast("Güvenlik uygulaması açılamadı: Son uygulamalar ekranında Tam Vakti kartını kilitleyin", "🔒", 6000);
        return;
      }
      else if (v === "batt") ok = !!(b.openOemSettings && b.openOemSettings(1));
      if (v === "perm" || v === "batt" || v === "auto") {
        if (ok) return;
        this.showToast("Bu telefonda doğrudan açılamadı: Uygulama bilgisi açılıyor", "ℹ️", 3500);
        if (v === "batt" && b.openBatteryOptimizationSettings) return setTimeout(() => b.openBatteryOptimizationSettings(), 800);
      }
      setTimeout(() => b.openAppDetailsSettings && b.openAppDetailsSettings(), 800);
    });
  }

  // Alarmları baştan kur ve sonucu göster (uyarılar gelmiyorsa ilk deneme)
  async resyncAlarms() {
    if (!window.AndroidBridge || !window.AndroidBridge.syncSchedule) {
      return this.showToast("Alarmlar yalnızca Android uygulamasında kurulur.", "ℹ️");
    }
    if (this.isPlaceholderOrPreviewLocation()) {
      return this.showToast("Örnek konumda alarm kurulmaz. Önce konumunuzu seçin.", "📍", 3500);
    }
    this.showToast("Alarmlar yeniden kuruluyor…", "⏰", 1500);
    clearTimeout(this._syncTimer);
    if (!await this.syncNativeSchedule()) {
      return this.showToast("Alarm planı yenilenemedi.", "⚠️", 3500);
    }
    this.refreshAlarmInfo();
    try {
      const i = JSON.parse(window.AndroidBridge.getScheduleInfo());
      const days = i.lastT ? Math.max(0, Math.floor((i.lastT - Date.now()) / 86400000)) : 0;
      this.showToast(`${i.count} alarm kuruldu (${days} gün ilerisi)` + (i.exact ? "" : " • tam zamanlı izin kapalı"), "✓", 3500);
    } catch (e) {
      this.showToast("Alarmlar kuruldu", "✓", 2500);
    }
  }

  fixPermission(kind) {
    const b = window.AndroidBridge;
    const p = this.getPermissionState();
    if (!b || !p) return;
    if (kind === "notif") {
      if (p.notif && p.chan === false) {
        this.showToast("Vakit bildirimlerini açın (kanal kapalı)", "🔔", 3500);
        setTimeout(() => (b.openSoundSettings || b.openAppNotificationSettings) && (b.openSoundSettings ? b.openSoundSettings() : b.openAppNotificationSettings()), 700);
        return;
      }
      if (p.notif) return this.showToast("Bildirimler açık", "✓", 1800);
      b.openAppNotificationSettings && b.openAppNotificationSettings();
    } else if (kind === "oem") {
      this.openOemGuide(p.mfr);
    } else if (kind === "exact") {
      if (p.exact) return this.showToast("Tam zamanlı uyarı açık", "✓", 1800);
      this.showToast("“Alarmlar ve hatırlatıcılar” iznini açın", "⏰", 3000);
      setTimeout(() => b.openExactAlarmSettings && b.openExactAlarmSettings(), 700);
    } else if (kind === "dnd") {
      if (p.dnd) return this.showToast("Sessize alma erişimi açık", "✓", 1800);
      this.showToast("Listeden Tam Vakti'ni açın", "📵", 3000);
      setTimeout(() => b.openDndSettings && b.openDndSettings(), 700);
    } else if (kind === "battery") {
      if (p.battery) return this.showToast("Pil kısıtlaması yok", "✓", 1800);
      this.showToast("Tam Vakti için “Kısıtlama yok” seçin", "🔋", 3000);
      setTimeout(() => b.openBatteryOptimizationSettings && b.openBatteryOptimizationSettings(), 700);
    }
  }

  // ==========================================
  getPermissionState() {
    if (!window.AndroidBridge || !window.AndroidBridge.getPermissionState) return null;
    try { return JSON.parse(window.AndroidBridge.getPermissionState()); } catch (e) { return null; }
  }

  // ==========================================
  scheduleSync() {
    if (!window.AndroidBridge || !window.AndroidBridge.syncSchedule) return;
    ++this._syncSeq;
    clearTimeout(this._syncTimer);
    if (this.isPlaceholderOrPreviewLocation()) return;
    this._syncTimer = setTimeout(() => this.syncNativeSchedule(), this.scheduleSyncDelayMs);
  }

  async syncNativeSchedule() {
    const bridge = window.AndroidBridge;
    if (!bridge?.syncSchedule || this.isPlaceholderOrPreviewLocation()) return false;
    const seq = ++this._syncSeq;
    const { lat, lon } = this.currentLocation;
    const now = new Date();
    const start = this.prayerDay(now);
    const horizonDays = this.scheduleHorizonDays;
    const months = new Map();
    const rows = [];
    let planOffline = null;
    let requestedMonth = null;

    try {
      this.applyCalcMethod();
      const inputs = {
        now, start, horizonDays, rows, prayerList: PRAYER_LIST,
        city: this.shortPlaceName(),
        mode: this.notifMode,
        prayerAlerts: this.prayerAlerts,
        autoSilent: this.autoSilent,
        silentDurationMin: this.silentDurationMin,
        fridaySilentDurationMin: this.fridaySilentDurationMin,
        kerahatAlert: this.kerahatAlert,
        kerahatMinutes: this.kerahatMinutes,
        ongoing: !!this.ongoingNotifEnabled,
        fullscreen: !!this.fullScreenAlert,
        tone: this.alertTone,
        keepScreenSec: this.fullScreenKeepScreenSec,
        autoCloseMin: this.fullScreenAutoCloseMin
      };
      const offset = this.timeOffsetMin;
      for (let i = -1; i < horizonDays; i++) {
        const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const year = day.getFullYear(), month = day.getMonth() + 1;
        const key = `${year}-${month}`;
        requestedMonth = [year, month];
        if (!months.has(key)) {
          months.set(key, await this.engine.getMonthlyPrayerTimes(year, month, lat, lon));
        }
        if (seq !== this._syncSeq) return false;
        const data = months.get(key);
        const row = Array.isArray(data?.days) && data.days.find(entry => entry?.day === day.getDate());
        if (row?.dateStr !== scheduleDayKey(day) || !hasValidPrayerTimes(row)) {
          throw new Error(`Geçersiz alarm takvimi (${scheduleDayKey(day)})`);
        }
        if (i >= 0 && !planOffline && data.source === "offline-astronomical") planOffline = requestedMonth;
        rows.push(row);
      }

      const plan = buildAlarmPlan({
        ...inputs,
        currentTimes: this.currentTimes,
        prayerDate: (key, time, date) => this.prayerDate(key, time, date),
        shiftTime: time => this.shiftTime(time, offset),
        prayerInfoText: (key, friday) => this.prayerInfoText(key, friday)
      });
      if (!plan) throw new Error("Alarm planı eksik veya geçersiz");
      bridge.syncSchedule(JSON.stringify(plan));
      this._planOffline = planOffline;
      setTimeout(() => this.renderScheduleHealth(), 900);
      return true;
    } catch (e) {
      if (seq === this._syncSeq) {
        this._planOffline = requestedMonth;
      }
      return false;
    }
  }

  escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Vakit bildirimi türü: telefonun bildirim sesi veya sessiz (sadece yazı)
  // ==========================================
  // SEÇİM PENCERESİ (alttan açılır, ayarlar için ortak)
  // ==========================================
  openChoice(title, note, options, current, onPick) {
    this._choiceOptions = options;
    this._choiceOnPick = onPick;
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    set("choiceTitle", title);
    set("choiceNote", note || "");
    const list = document.getElementById("choiceList");
    if (!list) return;
    const isSelect = current !== null;
    if (isSelect) list.setAttribute("role", "radiogroup");
    else if (typeof list.removeAttribute === "function") list.removeAttribute("role");
    list.innerHTML = options.map((o, i) => {
      const on = isSelect && String(o.value) === String(current);
      const safeLabel = this.escapeHtml(o.label);
      const safeDesc = o.desc ? this.escapeHtml(o.desc) : "";
      const roleAttrs = isSelect ? ` role="radio" aria-checked="${on ? "true" : "false"}"` : "";
      return `
        <div class="flex items-center gap-2">
          <button type="button" onclick="app.pickChoice(${i})"${roleAttrs} class="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 px-3 py-3 rounded-2xl text-left border ${on ? "bg-sky-400/15 border-sky-400/40" : "bg-slate-800/40 border-transparent"}">
            ${isSelect ? `<span class="w-4 h-4 rounded-full border-2 shrink-0 ${on ? "border-sky-400 bg-sky-400" : "border-slate-500"}" aria-hidden="true"></span>` : ""}
            <span class="min-w-0">
              <span class="block text-[14px] font-semibold text-slate-100">${safeLabel}</span>
              ${safeDesc ? `<span class="block text-[12px] text-slate-400">${safeDesc}</span>` : ""}
            </span>
          </button>
        </div>`;
    }).join("");
    const sheet = document.getElementById("choiceSheet");
    if (sheet) sheet.classList.remove("hidden");
  }

  pickChoice(i) {
    const o = this._choiceOptions && this._choiceOptions[i];
    const cb = this._choiceOnPick;
    this.closeChoice();
    if (o && cb) cb(o.value);
  }

  closeChoice() {
    const sheet = document.getElementById("choiceSheet");
    if (sheet) sheet.classList.add("hidden");
  }

  // Hesaplama yöntemi seçimi: otomatik (konuma göre) ya da elle
  openCalcMethodModal() {
    const loc = this.currentLocation;
    const auto = (loc && loc.lat != null) ? CALC_METHODS[this.engine.methodForLocation(loc.lat, loc.lon)] : CALC_METHODS.diyanet;
    // Her yöntemin bugünkü yaklaşık İmsak / Yatsı saati: farkı seçmeden görebilmek için
    const prev = (k) => {
      try {
        if (!loc || loc.lat == null) return "";
        const t = this.engine.previewTimes(k, new Date(), loc.lat, loc.lon);
        return `İmsak ${t.imsak} • Yatsı ${t.yatsi}`;
      } catch (e) { return ""; }
    };
    const opts = [{ value: "auto", label: "Otomatik (önerilen)", desc: `Konumunuza göre: ${auto.name}` }]
      .concat(Object.keys(CALC_METHODS).map(k => ({ value: k, label: CALC_METHODS[k].name, desc: `${CALC_METHODS[k].region}${prev(k) ? " • " + prev(k) : ""}` })));
    this.openChoice("Hesaplama yöntemi", "Vakitler seçilen yönteme göre hesaplanır. Türkiye'de Diyanet kullanılır.", opts, this.calcMethodPref, (v) => {
      this.calcMethodPref = String(v);
      localStorage.setItem("tamvakti_calc_method", this.calcMethodPref);
      this.applyCalcMethod();
      this.updateSettingsLabels();
      this.updatePrayers();
      const monthly = document.getElementById("monthlyModal");
      if (monthly && !monthly.classList.contains("hidden")) this.loadMonthlyData(false);
      this.showToast(`Yöntem: ${this.engine.methodInfo().short}`, "🧮", 2200);
    });
  }

  openIhtiyatModal() {
    const opts = [-5, -3, -2, -1, 0, 1, 2, 3, 5].map(m => ({
      value: m,
      label: m === 0 ? "Yok (hesaplanan vakit aynen)" : `${m > 0 ? "+" : "−"}${Math.abs(m)} dk`
    }));
    this.openChoice("İhtiyat", "Seçilen dakika tüm vakitlere eklenir.", opts, this.timeOffsetMin, (v) => {
      this.timeOffsetMin = Number(v);
      localStorage.setItem("tamvakti_time_offset", String(this.timeOffsetMin));
      this.updateSettingsLabels();
      const obTemkin = document.getElementById("obTemkinValue");
      if (obTemkin) obTemkin.textContent = this.timeOffsetMin ? this.offsetLabel() : "Kapalı";
      this.updatePrayers();
      const monthly = document.getElementById("monthlyModal");
      if (monthly && !monthly.classList.contains("hidden")) this.loadMonthlyData(false);
    });
  }

  // Tam ekran bildirim: yalnızca Android uygulamasında; Android 14+ için ayrı izin gerekir
  toggleFullScreenAlert(checked) {
    const b = window.AndroidBridge;
    if (!b || !b.testFullScreenAlert) {
      this.fullScreenAlert = false;
      const cb = document.getElementById("fullScreenToggle");
      if (cb) cb.checked = false;
      this.showToast("Tam ekran bildirim yalnızca Android uygulamasında vardır.", "ℹ️");
      return;
    }
    this.fullScreenAlert = !!checked;
    localStorage.setItem("tamvakti_fullscreen_alert", this.fullScreenAlert ? "true" : "false");
    if (this.fullScreenAlert && !this.hasFullScreenPermission()) {
      this.askFullScreenPermission();
    } else {
      this.showToast(this.fullScreenAlert ? "Vakit girince tam ekran bildirim gelecek" : "Tam ekran bildirim kapatıldı", "🔔", 2500);
    }
    this.scheduleSync();
  }

  // Telefon açıkken tam ekran için "diğer uygulamaların üzerinde göster" izni gerekir;
  // yoksa yalnızca ekran kapalı/kilitliyken tam ekran (Android 14+'ta ayrı izinle) çalışır.
  hasFullScreenPermission() {
    const b = window.AndroidBridge;
    if (!b) return false;
    if (this.getPermissionState()?.fsi === false) return false;
    return !!(b.canDrawOverlays && b.canDrawOverlays());
  }

  askFullScreenPermission() {
    const b = window.AndroidBridge;
    if (this.getPermissionState()?.fsi === false && b && b.openFullScreenIntentSettings) {
      this.showToast("Açılan sayfada tam ekran bildirim iznini verin", "🔔", 4500);
      setTimeout(() => b.openFullScreenIntentSettings(), 700);
      return;
    }
    this.showToast("Açılan sayfada \"Diğer uygulamaların üzerinde göster\" iznini verin", "🔔", 4500);
    if (b && b.openOverlaySettings) setTimeout(() => b.openOverlaySettings(), 700);
  }

  testFullScreenAlert() {
    const b = window.AndroidBridge;
    if (!b || !b.testFullScreenAlert) return;
    if (!this.hasFullScreenPermission()) {
      this.askFullScreenPermission();
      return;
    }
    b.testFullScreenAlert(10);
    this.showToast("10 sn sonra tam ekran gelecek (başka uygulamada ya da kilitliyken deneyebilirsiniz)", "🔔", 4500);
  }

  // Giren vakte ait kısa bilgi (tam ekran bildirimde gösterilir; Hanefi/Diyanet rekât düzeni)
  prayerInfoText(key, isFri) {
    const km = this.kerahatMinutes || 45;
    const t = {
      imsak: "Sabah namazı: 2 rekât sünnet, 2 rekât farz.",
      gunes: `Sabah vakti çıktı. Güneşin doğuşundan itibaren yaklaşık ${km} dk kerahat vaktidir; nafile namaz kılınmaz.`,
      ogle: "Öğle namazı: 4 rekât ilk sünnet, 4 rekât farz, 2 rekât son sünnet.",
      ikindi: "İkindi namazı: 4 rekât sünnet, 4 rekât farz.",
      aksam: "Akşam namazı: 3 rekât farz, 2 rekât sünnet.",
      yatsi: "Yatsı namazı: 4 rekât ilk sünnet, 4 rekât farz, 2 rekât son sünnet, 3 rekât vitir."
    };
    if (key === "ogle" && isFri) return "Cuma namazı: 4 rekât ilk sünnet, 2 rekât farz, 4 rekât son sünnet, 2 rekât sünnet.";
    return t[key] || "";
  }

  toggleKerahatAlert(checked) {
    this.kerahatAlert = !!checked;
    localStorage.setItem("tamvakti_kerahat_alert", this.kerahatAlert ? "true" : "false");
    this.showToast(this.kerahatAlert ? "Kerahat vakitlerinde bildirim gelecek" : "Kerahat bildirimi kapatıldı", "⚠️", 2500);
    this.scheduleSync();
  }

  toggleAutoSilent(checked) {
    this.autoSilent = !!checked;
    localStorage.setItem("tamvakti_auto_silent", this.autoSilent ? "true" : "false");
    if (this.autoSilent) {
      const perm = this.getPermissionState();
      this.refreshPermissionStatus();
      if (window.AndroidBridge && perm && !perm.dnd) {
        this.showToast("Bunun için 'Rahatsız Etme' erişimi gerekli. Açılan ekranda Tam Vakti'ni etkinleştirin.", "📵", 4500);
        setTimeout(() => window.AndroidBridge.openDndSettings && window.AndroidBridge.openDndSettings(), 1200);
      } else {
        this.showToast("Namaz esnasında telefon otomatik titreşime alınacak.", "📵", 3000);
      }
    } else {
      this.showToast("Otomatik sessize alma kapatıldı.", "🔔", 2500);
    }
    ["autoSilentToggle", "onboardingSilentToggle"].forEach(id => {
      const cb = document.getElementById(id);
      if (cb) cb.checked = this.autoSilent;
    });
    this.scheduleSync();
  }

  // Gizlilik politikası: Android'de dış tarayıcıda, web'de yeni sekmede açılır
  openPrivacy() {
    if (window.AndroidBridge && window.AndroidBridge.openUrl) {
      window.AndroidBridge.openUrl(POLICY_URL);
    } else {
      window.open(POLICY_URL, "_blank");
    }
  }

  openAboutModal() {
    const row = document.getElementById("updateCheckRow");
    if (row) row.classList.toggle("hidden", !this.canSelfUpdate);
    this.renderUpdateCard();
    document.getElementById("aboutModal").classList.remove("hidden");
  }

  closeAboutModal() {
    document.getElementById("aboutModal").classList.add("hidden");
  }

  // Semver / sürüm karşılaştırma (örn: v1.00.05 > v1.00.04 ise 1 döner)
  compareVersions(v1, v2) {
    const parse = (v) => (v || "").replace(/^v/, "").split(".").map(Number);
    const p1 = parse(v1);
    const p2 = parse(v2);
    for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
      const n1 = p1[i] || 0;
      const n2 = p2[i] || 0;
      if (n1 > n2) return 1;
      if (n1 < n2) return -1;
    }
    return 0;
  }

  toastIconMeta(icon) {
    const svg = (body) => `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
    switch (icon) {
      case "⚠️":
        return { tone: "warn", svg: svg('<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>') };
      case "🔔":
        return { tone: "info", svg: svg('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>') };
      case "🔕":
        return { tone: "muted", svg: svg('<path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/>') };
      case "⏰":
        return { tone: "info", svg: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M5 3L2 6"/><path d="M22 6l-3-3"/>') };
      case "📵":
        return { tone: "info", svg: svg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>') };
      case "🔋":
        return { tone: "info", svg: svg('<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/>') };
      case "🔒":
        return { tone: "info", svg: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>') };
      case "📍":
        return { tone: "info", svg: svg('<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="7.5"/><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/>') };
      case "ℹ️":
      case "🧮":
        return { tone: "info", svg: svg('<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>') };
      default:
        return { tone: "ok", svg: svg('<polyline points="20 6 9 17 4 12"/>') };
    }
  }

  showUndoToast(msg, onUndo, opts = {}) {
    const baseDur = this.toastDurationMs || 3000;
    const dur = Math.max(baseDur, (typeof opts.duration === "number" && opts.duration > 0) ? opts.duration : 5000);
    this.showToast(msg, opts.icon || "✓", dur, {
      actionLabel: opts.actionLabel || "Geri al",
      actionAriaLabel: opts.actionAriaLabel || "Son işlemi geri al",
      onAction: onUndo
    });
  }

  showToast(msg, icon = "✓", duration, options = null) {
    const opts = (duration && typeof duration === "object") ? duration : options;
    const rawDur = (typeof duration === "number" && duration > 0) ? duration : null;
    const dur = rawDur || (this.toastDurationMs || 3000);
    const toast = document.getElementById("appToast");
    const msgEl = document.getElementById("toastMsg");
    const iconEl = document.getElementById("toastIcon");
    const badgeEl = document.getElementById("toastBadge");
    const actionBtn = document.getElementById("toastActionBtn");
    if (!toast || !msgEl) return;

    const token = (this._toastToken = (this._toastToken || 0) + 1);
    if (this._toastTimeout) {
      clearTimeout(this._toastTimeout);
      this._toastTimeout = null;
    }
    if (this._toastCleanupTimeout) {
      clearTimeout(this._toastCleanupTimeout);
      this._toastCleanupTimeout = null;
    }

    const hasAction = !!(opts && typeof opts.onAction === "function");
    this._toastAction = hasAction ? { token, fn: opts.onAction } : null;
    if (actionBtn) {
      actionBtn.classList.toggle("hidden", !hasAction);
      if (hasAction) {
        actionBtn.textContent = opts.actionLabel || "Geri al";
        actionBtn.setAttribute("aria-label", opts.actionAriaLabel || "Son işlemi geri al");
      }
    }

    const meta = this.toastIconMeta(icon);
    msgEl.textContent = msg;
    if (badgeEl) badgeEl.setAttribute("data-tone", meta.tone);
    if (iconEl) iconEl.innerHTML = meta.svg;

    toast.classList.remove("toast-dissolve", "toast-visible");
    void toast.offsetWidth;
    toast.classList.add("toast-visible");

    this._toastTimeout = setTimeout(() => {
      if (this._toastToken === token) this.hideToast();
    }, dur);
  }

  triggerToastAction(event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    const act = this._toastAction;
    if (!act || act.token !== this._toastToken || typeof act.fn !== "function") return;
    this._toastAction = null;
    if (this._toastTimeout) {
      clearTimeout(this._toastTimeout);
      this._toastTimeout = null;
    }
    const actionBtn = document.getElementById("toastActionBtn");
    if (actionBtn) actionBtn.classList.add("hidden");
    const tokenBefore = this._toastToken;
    act.fn();
    if (this._toastToken === tokenBefore) {
      this.hideToast();
    }
  }

  hideToast() {
    const toast = document.getElementById("appToast");
    this._toastToken = (this._toastToken || 0) + 1;
    this._toastAction = null;
    const actionBtn = document.getElementById("toastActionBtn");
    if (actionBtn) actionBtn.classList.add("hidden");
    if (!toast) return;
    if (this._toastTimeout) {
      clearTimeout(this._toastTimeout);
      this._toastTimeout = null;
    }
    if (!toast.classList.contains("toast-visible")) return;
    toast.classList.remove("toast-visible");
    if (this._toastCleanupTimeout) clearTimeout(this._toastCleanupTimeout);
    if (this.isReducedMotionActive()) {
      toast.classList.remove("toast-dissolve");
      return;
    }
    toast.classList.add("toast-dissolve");
    this._toastCleanupTimeout = setTimeout(() => {
      toast.classList.remove("toast-dissolve");
    }, 800);
  }

  formatGpsPlace(locName) {
    if (!locName) return "";
    if (!locName.includes("/")) return locName;
    const [city, dist] = locName.split("/").map(s => s.trim());
    if (!dist || dist === "Merkez" || dist === city) return city;
    return `${city} · ${dist}`;
  }

  showGpsBanner(locName, label = "GPS KONUMU BULUNDU", duration = 3200) {
    const banner = document.getElementById("gpsLocationBanner");
    const labelEl = document.getElementById("gpsBannerLabel");
    const placeEl = document.getElementById("gpsBannerPlace");
    if (!banner || !placeEl) {
      this.showToast(`${label}: ${this.formatGpsPlace(locName)}`, "✓", duration);
      return;
    }

    if (this._gpsBannerTimer) clearTimeout(this._gpsBannerTimer);
    if (this._gpsBannerCleanupTimer) clearTimeout(this._gpsBannerCleanupTimer);

    if (labelEl) labelEl.textContent = label;
    placeEl.textContent = this.formatGpsPlace(locName);

    banner.classList.remove("gps-dissolve", "gps-visible");
    void banner.offsetWidth;
    banner.classList.add("gps-visible");

    this._gpsBannerTimer = setTimeout(() => {
      this.hideGpsBanner();
    }, duration);
  }

  hideGpsBanner() {
    const banner = document.getElementById("gpsLocationBanner");
    if (!banner) return;
    if (this._gpsBannerTimer) {
      clearTimeout(this._gpsBannerTimer);
      this._gpsBannerTimer = null;
    }
    if (!banner.classList.contains("gps-visible")) return;
    banner.classList.remove("gps-visible");
    if (this._gpsBannerCleanupTimer) clearTimeout(this._gpsBannerCleanupTimer);
    if (this.isReducedMotionActive()) {
      banner.classList.remove("gps-dissolve");
      return;
    }
    banner.classList.add("gps-dissolve");
    this._gpsBannerCleanupTimer = setTimeout(() => {
      banner.classList.remove("gps-dissolve");
    }, 900);
  }

  formatChangelog(rawText) {
    if (!rawText) return "<div class='text-slate-300 py-1'>Yeni özellikler ve performans iyileştirmeleri.</div>";

    const lines = rawText.split("\n");
    const bulletItems = [];

    for (let line of lines) {
      let trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith("#") || trimmed.startsWith("- **Sürüm:**") || trimmed.startsWith("- **Paket Adı:**")) {
        continue;
      }
      // Otomatik "Full Changelog" bağlantı satırı ve dosya adı satırları gösterilmez
      if (/^\**Full Changelog/i.test(trimmed) || trimmed.includes(".apk")) {
        continue;
      }
      const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        let content = esc(trimmed.substring(2).trim());
        content = content.replace(/\*\*(.*?)\*\*/g, "<strong class='text-white font-bold'>$1</strong>");
        bulletItems.push(content);
      } else if (trimmed.length > 5 && !trimmed.startsWith("```")) {
        let content = esc(trimmed).replace(/\*\*(.*?)\*\*/g, "<strong class='text-white font-bold'>$1</strong>");
        bulletItems.push(content);
      }
    }

    if (bulletItems.length === 0) {
      return "<div class='text-slate-300 py-1'>Hata düzeltmeleri ve iyileştirmeler.</div>";
    }

    return bulletItems.map(item => `
      <div class="flex items-start gap-2 py-1.5 border-b border-white/5 last:border-0">
        <span class="text-sky-400 text-sm leading-none mt-0.5">•</span>
        <div class="text-[12px] text-slate-100 leading-snug">${item}</div>
      </div>
    `).join("");
  }

  openUpdateFoundModal() {
    if (!this.updateInfo) return;
    const modal = document.getElementById("updateFoundModal");
    const tagEl = document.getElementById("updateModalNewTag");
    const notesEl = document.getElementById("updateModalChangelog");
    const progressArea = document.getElementById("modalUpdateProgressArea");
    const btn = document.getElementById("modalBtnStartUpdate");

    if (tagEl) tagEl.textContent = this.updateInfo.version;
    if (notesEl) notesEl.innerHTML = this.formatChangelog(this.updateInfo.body);
    if (!this.isDownloadingUpdate) {
      if (progressArea) progressArea.classList.add("hidden");
      if (btn) {
        btn.classList.remove("opacity-50", "pointer-events-none");
        btn.innerHTML = this._updateDownloaded ? `<span>Kurulumu Başlat</span>` : DOWNLOAD_BTN_HTML;
      }
    }

    if (modal) {
      modal.classList.remove("hidden");
    }
  }

  // "Sonra" / kapat: aynı sürüm için 24 saat boyunca pencere tekrar açılmaz (rozet kalır)
  closeUpdateFoundModal() {
    const modal = document.getElementById("updateFoundModal");
    if (modal) modal.classList.add("hidden");
    if (this.updateInfo && !this.isDownloadingUpdate) {
      try {
        localStorage.setItem("tamvakti_update_dismissed", JSON.stringify({ version: this.updateInfo.version, ts: Date.now() }));
      } catch (e) {}
    }
  }

  // Bu sürüm için pencere gösterilmeli mi? (daha yeni sürüm çıktıysa ya da 24 saat dolduysa evet)
  shouldShowUpdatePrompt() {
    if (!this.updateInfo) return false;
    try {
      const d = JSON.parse(localStorage.getItem("tamvakti_update_dismissed"));
      if (d && d.version === this.updateInfo.version && Date.now() - d.ts < this.updateDismissHours * 60 * 60 * 1000) return false;
    } catch (e) {}
    const ob = document.getElementById("onboardingModal");
    if (ob && !ob.classList.contains("hidden")) return false; // kurulum sırasında rahatsız etme
    return true;
  }

  // Rozet nokta + Ayarlar'daki "Yeni sürüm" işareti (güncelleme yapılana kadar görünür)
  renderUpdateIndicators() {
    const dot = document.getElementById("updateBadgeDot");
    const statusEl = document.getElementById("updateCheckStatus");
    const aboutDesc = document.getElementById("settingsAboutDesc");
    const has = !!this.updateInfo;
    if (dot) dot.classList.toggle("hidden", !has);
    if (statusEl && has) statusEl.textContent = `Yeni sürüm ${this.updateInfo.version}`;
    if (aboutDesc) {
      aboutDesc.textContent = has ? `Yeni sürüm ${this.updateInfo.version}` : "Sürüm, güncelleme, lisanslar";
      aboutDesc.classList.toggle("text-sky-300", has);
      aboutDesc.classList.toggle("font-semibold", has);
      aboutDesc.classList.toggle("text-slate-400", !has);
    }
    this.renderUpdateCard();
  }

  // Son bulunan sürümü sakla: internet yokken de rozet görünsün
  loadCachedUpdate() {
    if (!this.canSelfUpdate) return;
    try {
      const c = JSON.parse(localStorage.getItem("tamvakti_update_info"));
      if (c && c.version && this.compareVersions(c.version, this.currentVersion) > 0) {
        this.updateInfo = c;
        this.renderUpdateIndicators();
      } else if (c) {
        localStorage.removeItem("tamvakti_update_info");
      }
    } catch (e) {}
  }

  startUpdateDownloadFromModal() {
    if (this.isDownloadingUpdate) return;
    this.startUpdateDownload();
  }

  async checkForUpdates(silent = true) {
    if (!this.canSelfUpdate) return;
    const statusEl = document.getElementById("updateCheckStatus");

    if (!silent && statusEl) {
      statusEl.textContent = "Denetleniyor...";
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), this.updateCheckTimeoutSec * 1000) : null;
    try {
      const res = await fetch("https://api.github.com/repos/lyldz/tam-vakti/releases/latest", {
        headers: { "Accept": "application/vnd.github.v3+json" },
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const latestTag = data.tag_name || "";

      if (this.compareVersions(latestTag, this.currentVersion) > 0) {
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const apkAsset = assets.find(a => a.name === "TamVakti.apk")
          || assets.find(a => typeof a.name === "string" && a.name.endsWith(".apk"));
        if (!apkAsset?.browser_download_url) throw new Error("Sürümün APK dosyası bulunamadı");
        // Yeni sürüm bulundu!
        this.updateInfo = {
          version: latestTag,
          name: data.name || latestTag,
          body: data.body || "Yeni sürüm yayınlandı.",
          downloadUrl: apkAsset.browser_download_url
        };

        try { localStorage.setItem("tamvakti_update_info", JSON.stringify(this.updateInfo)); } catch (e) {}
        this.renderUpdateIndicators();

        // Elle denetimde her zaman, sessiz denetimde "Sonra" süresi dolduysa pencere açılır
        if (!silent || this.shouldShowUpdatePrompt()) this.openUpdateFoundModal();
      } else {
        // Güncel
        this.updateInfo = null;
        try {
          localStorage.removeItem("tamvakti_update_info");
          localStorage.removeItem("tamvakti_update_dismissed");
        } catch (e) {}
        this.renderUpdateIndicators();
        if (statusEl) statusEl.textContent = "Sürüm güncel";

        if (!silent) {
          this.showToast("Uygulamanız zaten en güncel sürümde (" + this.currentVersion + ").", "✓");
        }
      }
    } catch (e) {
      // İnternet yoksa / hata varsa sessizce geç (bilinen güncelleme rozeti kalır)
      if (!silent) {
        if (this.updateInfo) this.renderUpdateIndicators();
        else if (statusEl) statusEl.innerHTML = 'Denetlenemedi · <button type="button" onclick="app.checkForUpdates(false)" class="underline font-bold text-sky-300 min-h-[44px] px-1">Tekrar dene</button>';
        this.showToast("Güncelleme kontrolü yapılamadı. İnternet bağlantınızı kontrol ediniz.", "⚠️");
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  renderUpdateCard() {
    const card = document.getElementById("updateNoticeCard");
    if (!card) return;

    if (this.updateInfo) {
      card.classList.remove("hidden");
      const tagEl = document.getElementById("updateNewVersionTag");
      const notesEl = document.getElementById("updateReleaseNotes");
      if (tagEl) tagEl.textContent = this.updateInfo.version;
      if (notesEl) {
        const firstLine = this.updateInfo.body
          .split("\n")
          .map(l => l.trim())
          .filter(l => l && !l.startsWith("#"))[0] || "Yeni özellikler ve iyileştirmeler eklendi.";
        notesEl.textContent = firstLine;
      }
    } else {
      card.classList.add("hidden");
    }
  }

  resetUpdateDownloadUI(readyToInstall = false) {
    if (this._updateResetTimer) {
      clearTimeout(this._updateResetTimer);
      this._updateResetTimer = null;
    }
    this.isDownloadingUpdate = false;
    this._updateInstallerLaunched = false;

    const progressArea = document.getElementById("updateProgressArea");
    const btn = document.getElementById("btnStartUpdate");
    const modalProgressArea = document.getElementById("modalUpdateProgressArea");
    const modalBtn = document.getElementById("modalBtnStartUpdate");

    if (progressArea) progressArea.classList.add("hidden");
    if (modalProgressArea) modalProgressArea.classList.add("hidden");

    if (btn) {
      btn.classList.remove("opacity-50", "pointer-events-none");
      btn.innerHTML = readyToInstall ? `<span>Kur</span>` : `<span>İndir</span>`;
    }
    if (modalBtn) {
      modalBtn.classList.remove("opacity-50", "pointer-events-none");
      modalBtn.innerHTML = readyToInstall ? `<span>Kurulumu Başlat</span>` : DOWNLOAD_BTN_HTML;
    }
  }

  startUpdateDownload() {
    if (!this.canSelfUpdate) return;
    if (!this.updateInfo || !this.updateInfo.downloadUrl) return;
    if (this.isDownloadingUpdate) return;

    if (this._updateResetTimer) {
      clearTimeout(this._updateResetTimer);
      this._updateResetTimer = null;
    }
    this.isDownloadingUpdate = true;
    this._updateInstallerLaunched = false;

    const progressArea = document.getElementById("updateProgressArea");
    const btn = document.getElementById("btnStartUpdate");
    const modalProgressArea = document.getElementById("modalUpdateProgressArea");
    const modalBtn = document.getElementById("modalBtnStartUpdate");

    if (progressArea) progressArea.classList.remove("hidden");
    if (modalProgressArea) modalProgressArea.classList.remove("hidden");
    if (btn) {
      btn.classList.add("opacity-50", "pointer-events-none");
      btn.innerHTML = `<span>İndiriliyor…</span>`;
    }
    if (modalBtn) {
      modalBtn.classList.add("opacity-50", "pointer-events-none");
      modalBtn.innerHTML = `<span>İndiriliyor…</span>`;
    }

    if (window.AndroidBridge && window.AndroidBridge.downloadAndInstallApk) {
      window.AndroidBridge.downloadAndInstallApk(this.updateInfo.downloadUrl);
    } else {
      window.open(this.updateInfo.downloadUrl, "_blank");
      this.resetUpdateDownloadUI(false);
    }
  }

  onUpdateDownloadProgress(percent, statusText) {
    const bar = document.getElementById("updateProgressBar");
    const status = document.getElementById("updateProgressStatus");
    const btn = document.getElementById("btnStartUpdate");

    const modalBar = document.getElementById("modalUpdateProgressBar");
    const modalStatus = document.getElementById("modalUpdateProgressStatus");
    const modalBtn = document.getElementById("modalBtnStartUpdate");

    const txt = statusText || `İndiriliyor... %${percent}`;
    const pctNum = Math.min(100, Math.max(0, Number(percent) || 0));
    const barTransform = `scaleX(${(pctNum / 100).toFixed(4)})`;
    if (bar) bar.style.transform = barTransform;
    if (status) status.textContent = txt;
    if (modalBar) modalBar.style.transform = barTransform;
    if (modalStatus) modalStatus.textContent = txt;

    if (percent >= 100) {
      this.isDownloadingUpdate = false;
      this._updateDownloaded = true;
      this._updateInstallerLaunched = true;
      const finishText = `<span>Paket Yükleyici Başlatılıyor...</span>`;
      if (btn) btn.innerHTML = finishText;
      if (modalBtn) modalBtn.innerHTML = finishText;

      // Bazı cihazlarda yükleyici iptalinde onResume tetiklenmese bile düğmeler kilitli kalmasın
      if (this._updateResetTimer) clearTimeout(this._updateResetTimer);
      this._updateResetTimer = setTimeout(() => {
        if (this._updateInstallerLaunched) {
          this.resetUpdateDownloadUI(true);
        }
      }, 2500);
    }
  }

  onUpdateDownloadError(errorMsg) {
    if (this._updateResetTimer) {
      clearTimeout(this._updateResetTimer);
      this._updateResetTimer = null;
    }
    this.isDownloadingUpdate = false;
    this._updateDownloaded = false;
    this._updateInstallerLaunched = false;

    const progressArea = document.getElementById("updateProgressArea");
    const btn = document.getElementById("btnStartUpdate");
    const modalProgressArea = document.getElementById("modalUpdateProgressArea");
    const modalBtn = document.getElementById("modalBtnStartUpdate");

    if (progressArea) progressArea.classList.add("hidden");
    if (modalProgressArea) modalProgressArea.classList.add("hidden");

    if (btn) {
      btn.classList.remove("opacity-50", "pointer-events-none");
      btn.innerHTML = `<span>Tekrar Dene</span>`;
    }
    if (modalBtn) {
      modalBtn.classList.remove("opacity-50", "pointer-events-none");
      modalBtn.innerHTML = DOWNLOAD_BTN_HTML;
    }

    this.showToast("İndirme sırasında hata oluştu: " + errorMsg, "⚠️", 4000);
  }


  // ==========================================
  // BAŞLANGIÇ & KURULUM SİHİRBAZI (ONBOARDING)
  // ==========================================
  // Kurulum adımları (docs/KURULUM.md). Liste sihirbaz açılırken bir kez çıkarılır;
  // izin bu Android sürümünde gerekmiyorsa ya da zaten verilmişse adım gösterilmez.
  onboardingSteps() {
    const p = this.getPermissionState();
    const steps = ["welcome", "location"];
    if (p) {
      const sdk = p.sdk || 0;
      if (sdk >= 33 && !p.notif) steps.push("notif");
      if (sdk >= 31 && !p.exact) steps.push("exact");
      if (sdk >= 23 && !p.battery) steps.push("battery");
      if (!p.dnd) steps.push("dnd");
    }
    steps.push("prefs", "done");
    return steps;
  }

  isOnboardingOpen() {
    const m = document.getElementById("onboardingModal");
    return !!m && !m.classList.contains("hidden");
  }

  hasChosenLocation() {
    return !!localStorage.getItem("tamvakti_active_location") && !!this.currentLocation && !this.currentLocation.isPlaceholder;
  }

  // step: 1 tabanlı sıra numarası ya da adım anahtarı ("location" gibi)
  openOnboarding(step = 1) {
    const modal = document.getElementById("onboardingModal");
    if (!modal) return;
    this.runCompass(compass => compass?.stopCompass());
    this._obSteps = this.onboardingSteps();
    this._obDenied = { notif: false, loc: false };
    this._obVisited = {};
    this._obAwaiting = null;

    // Noktalar adım listesine göre üretilir
    const dots = document.getElementById("onboardingDotsBar");
    if (dots) {
      dots.innerHTML = "";
      const total = this._obSteps.length;
      this._obSteps.forEach((key, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "onboarding-dot";
        const label = `Adım ${i + 1} / ${total}`;
        b.title = label;
        b.setAttribute("aria-label", label);
        b.onclick = () => this.goToOnboardingStep(i + 1);
        dots.appendChild(b);
      });
    }

    // Tercih anahtarlarını mevcut ayarlarla eşitle
    const sync = (id, val) => { const cb = document.getElementById(id); if (cb) cb.checked = !!val; };
    sync("onboardingOngoingToggle", this.ongoingNotifEnabled);
    sync("onboardingKerahatToggle", this.kerahatAlert);
    sync("onboardingSilentToggle", this.autoSilent);
    const tk = document.getElementById("obTemkinValue");
    if (tk) tk.textContent = this.timeOffsetMin ? `${this.timeOffsetMin > 0 ? "+" : ""}${this.timeOffsetMin} dk` : "Kapalı (0 dk)";

    modal.classList.remove("hidden");
    document.body.classList.add("overflow-hidden");
    document.body.classList.add("onboarding-active");
    if (typeof this.updatePreviewBanner === "function") this.updatePreviewBanner();

    // Kurulum esnasında alt sekmeler / dock tamamen gizlenir
    const dock = document.getElementById("mainBottomDock") || document.querySelector(".minimal-dock");
    if (dock) {
      dock.classList.add("hidden");
      dock.style.setProperty("display", "none", "important");
    }

    this.goToOnboardingStep(step);
  }

  // Ayarlar › Kurulumu yeniden başlat (tercihler silinmez)
  restartOnboarding() {
    this.closeSettingsModal();
    this.openOnboarding(1);
  }

  closeOnboarding(savePreference = true) {
    if (savePreference) {
      localStorage.setItem("tamvakti_onboarding_completed", "true");
      localStorage.setItem("tamvakti_onboarding_version", String(TamVaktiApp.ONBOARDING_VERSION));
    }
    const modal = document.getElementById("onboardingModal");
    if (modal) modal.classList.add("hidden");
    document.body.classList.remove("overflow-hidden");
    document.body.classList.remove("onboarding-active");
    this._obAwaiting = null;

    this.refreshPermissionStatus();
    this.updatePreviewBanner();
    this.applyHomeMode(false);
    if (this.compass && this.isQiblaVisible()) this.runCompass(compass => compass.resumeCompass());
  }

  // Konum ve izin vermeden doğrulanmış örnek ilçe ile önizleme (yalnız gerçek konum yoksa)
  enterPreviewMode() {
    if (this.hasChosenLocation()) {
      this.scheduleSync();
      this.closeOnboarding(true);
      return false;
    }
    this.currentLocation = this.getPreviewLocation();
    this.closeOnboarding(false);
    this.updatePreviewBanner();
    this.updateSettingsLabels();
    this.updatePrayers();
    this.showToast("Örnek konum açıldı — gerçek konum seçilene kadar alarm kurulmaz.", "📍", 4000);
    return true;
  }

  // "Atla" / "Şimdilik önizle": gerçek konum yoksa önizlemeye geçer, varsa kurulumu kapatır
  skipOnboarding() {
    if (!this.hasChosenLocation()) {
      this.enterPreviewMode();
      return;
    }
    this.scheduleSync();
    this.closeOnboarding(true);
  }

  updateOnboardingLocationDisplay() {
    const cEl = document.getElementById("onboardingCurrentCity");
    const badge = document.getElementById("onboardingLocationBadge");
    const contBtn = document.getElementById("onboardingStep2ContinueBtn");
    const chosen = this.hasChosenLocation();
    if (contBtn) contBtn.classList.toggle("hidden", !chosen);
    if (badge) badge.classList.toggle("opacity-50", !chosen);
    if (cEl) cEl.textContent = chosen ? this.shortPlaceName() : "Henüz seçilmedi";
    const denied = document.getElementById("obLocDenied");
    if (denied) denied.classList.toggle("hidden", !(this._obDenied && this._obDenied.loc) || chosen);
    const skipBtn = document.getElementById("onboardingSkipBtn");
    if (skipBtn) {
      skipBtn.textContent = chosen ? "Atla" : "Şimdilik önizle";
      skipBtn.setAttribute("aria-label", chosen ? "Kurulumu atla" : "Konum vermeden şimdilik önizle");
    }
    const welcomePreviewBtn = document.getElementById("onboardingWelcomePreviewBtn");
    if (welcomePreviewBtn) welcomePreviewBtn.classList.toggle("hidden", chosen);
    const locPreviewBtn = document.getElementById("onboardingLocPreviewBtn");
    if (locPreviewBtn) locPreviewBtn.classList.toggle("hidden", chosen);
  }

  currentOnboardingKey() {
    return this._obSteps ? this._obSteps[this.onboardingStep - 1] : null;
  }

  goToOnboardingStep(step) {
    if (!this._obSteps) this._obSteps = this.onboardingSteps();
    const steps = this._obSteps;
    let idx = typeof step === "string" ? steps.indexOf(step) + 1 : step;
    if (!idx) idx = 1;
    idx = Math.max(1, Math.min(steps.length, idx));

    // Konum seçilmeden konum adımının ötesine geçilmez
    const locIdx = steps.indexOf("location") + 1;
    if (idx > locIdx && !this.hasChosenLocation()) {
      if (this.onboardingStep === locIdx) this.showToast("Önce konumunuzu seçin.", "📍", 2200);
      idx = locIdx;
    }

    this.onboardingStep = idx;
    this._obAwaiting = null;
    const key = steps[idx - 1];

    document.querySelectorAll("#onboardingModal .onboarding-step-pane").forEach(el => {
      el.classList.toggle("hidden", el.id !== `onboardingStep-${key}`);
    });
    document.querySelectorAll("#onboardingActionArea > [id^='onboardingBtnGroup-']").forEach(el => {
      el.classList.toggle("hidden", el.id !== `onboardingBtnGroup-${key}`);
    });

    const backBtn = document.getElementById("onboardingBackBtn");
    if (backBtn) backBtn.classList.toggle("invisible", idx <= 1);
    const skipBtn = document.getElementById("onboardingSkipBtn");
    if (skipBtn) skipBtn.classList.toggle("hidden", key === "done");

    if (key === "prefs") {
      this.applyCalcMethod();
      const mi = this.engine.methodInfo();
      const mName = document.getElementById("obCalcMethodName");
      if (mName) mName.textContent = mi.name;
      const mDesc = document.getElementById("obCalcMethodDesc");
      if (mDesc) {
        mDesc.textContent = this.engine.method === "diyanet"
          ? "Vakitler resmi takvimle aynı yöntemle hesaplanır."
          : `Konumunuza göre önerilen "${mi.short}" yöntemi seçildi.`;
      }
      const obTemkin = document.getElementById("obTemkinValue");
      if (obTemkin) obTemkin.textContent = this.timeOffsetMin ? this.offsetLabel() : "Kapalı";
    }

    const modal = document.getElementById("onboardingModal");
    if (modal) modal.setAttribute("aria-labelledby", `obHeading-${key}`);

    const dots = document.querySelectorAll("#onboardingDotsBar .onboarding-dot");
    dots.forEach((dot, i) => {
      const isCur = i + 1 === idx;
      dot.classList.toggle("active", isCur);
      if (isCur) dot.setAttribute("aria-current", "step");
      else if (typeof dot.removeAttribute === "function") dot.removeAttribute("aria-current");
    });

    this.updateOnboardingLocationDisplay();
    this.refreshOnboardingPermissions();
  }

  nextOnboardingStep() {
    this.goToOnboardingStep(this.onboardingStep + 1);
  }

  prevOnboardingStep() {
    if (this.onboardingStep > 1) {
      this.goToOnboardingStep(this.onboardingStep - 1);
    }
  }

  // Yalnızca hâlâ o adımdaysak ilerle (çift tetiklemeye karşı)
  advanceOnboardingFrom(key, delay = 500) {
    setTimeout(() => {
      if (this.isOnboardingOpen() && this.currentOnboardingKey() === key) this.nextOnboardingStep();
    }, delay);
  }

  // İzin durumu: ok (Verildi) / bad (Reddedildi) / go (Ayarlara git) / wait (Bekliyor)
  onboardingPermStatus(kind, p) {
    if (!p) return "wait";
    if (kind === "notif") return p.notif ? "ok" : (this._obDenied.notif ? "bad" : "wait");
    if (kind === "exact") return p.exact ? "ok" : (this._obVisited.exact ? "bad" : "go");
    if (kind === "battery") return p.battery ? "ok" : (this._obVisited.battery ? "bad" : "wait");
    if (kind === "dnd") return p.dnd ? "ok" : (this._obVisited.dnd ? "bad" : "go");
    return "wait";
  }

  refreshOnboardingPermissions() {
    if (!this._obSteps) return;
    const p = this.getPermissionState();
    const labels = { ok: "Verildi", bad: "Reddedildi", go: "Ayarlara git", wait: "Bekliyor" };
    const actions = {
      notif: { ok: "Devam", wait: "Bildirimlere izin ver", go: "Ayarlara git", bad: "Ayarlara git" },
      exact: { ok: "Devam", wait: "Ayarlara git", go: "Ayarlara git", bad: "Tekrar dene" },
      battery: { ok: "Devam", wait: "İzin ver", go: "Ayarlara git", bad: "Tekrar dene" },
      dnd: { ok: "Devam", wait: "Ayarlara git", go: "Ayarlara git", bad: "Tekrar dene" }
    };
    ["notif", "exact", "battery", "dnd"].forEach(kind => {
      const st = this.onboardingPermStatus(kind, p);
      const badge = document.getElementById(`obBadge-${kind}`);
      if (badge) {
        badge.textContent = labels[st];
        badge.className = `ob-badge ${st}`;
        badge.onclick = st === "go" || st === "bad" ? () => this.obRequest(kind) : null;
      }
      const lbl = document.getElementById(`obBtnLabel-${kind}`);
      if (lbl) lbl.textContent = actions[kind][st];
    });

    // Sessize alma kapalıysa izin gerekmez
    const dndRow = document.getElementById("obDndStatusRow");
    if (dndRow) dndRow.classList.toggle("invisible", !this.autoSilent);
    if (!this.autoSilent) {
      const l = document.getElementById("obBtnLabel-dnd");
      if (l) l.textContent = "Devam";
    }

    const note = document.getElementById("obOngoingNote");
    if (note) note.classList.toggle("hidden", !(p && !p.notif && this.ongoingNotifEnabled));

    if (this.currentOnboardingKey() === "done") this.renderOnboardingSummary(p);
  }

  renderOnboardingSummary(p) {
    const box = document.getElementById("obSummary");
    if (!box) return;
    const rows = [["Konum", this.hasChosenLocation() ? this.shortPlaceName() : "Seçilmedi", this.hasChosenLocation() ? "ok" : "bad"]];
    let missing = false;
    if (p) {
      const add = (label, ok) => { rows.push([label, ok ? "Verildi" : "Kapalı", ok ? "ok" : "bad"]); if (!ok) missing = true; };
      add("Bildirimler", p.notif);
      add("Tam zamanında uyarı", p.exact);
      add("Pil kısıtlaması yok", p.battery);
      if (this.autoSilent) add("Sessize alma erişimi", p.dnd);
    }
    box.innerHTML = "";
    rows.forEach(([label, val, st]) => {
      const row = document.createElement("div");
      row.className = "flex items-center justify-between gap-3 px-3.5 py-2.5";
      const l = document.createElement("span");
      l.className = "text-xs font-bold text-sky-50";
      l.textContent = label;
      const v = document.createElement("span");
      v.className = `ob-badge ${st}`;
      v.textContent = val;
      row.append(l, v);
      box.appendChild(row);
    });
    const note = document.getElementById("obSummaryNote");
    if (note) note.classList.toggle("hidden", !missing);
  }

  // İzin adımlarının ana düğmesi
  obRequest(kind) {
    const b = window.AndroidBridge;
    const p = this.getPermissionState();
    if (!b || !p) return this.nextOnboardingStep();

    if (kind === "dnd" && !this.autoSilent) return this.nextOnboardingStep();
    if (p[kind]) return this.nextOnboardingStep();

    this._obAwaiting = kind;
    if (kind === "notif") {
      if (this._obDenied.notif) {
        this.showToast("Bildirimler › İzin ver seçeneğini açın", "🔔", 3000);
        b.openAppNotificationSettings && b.openAppNotificationSettings();
      } else {
        b.requestNotificationPermission && b.requestNotificationPermission();
      }
    } else if (kind === "exact") {
      this._obVisited.exact = true;
      this.showToast("“Alarmlar ve hatırlatıcılar” iznini açın", "⏰", 3000);
      setTimeout(() => b.openExactAlarmSettings && b.openExactAlarmSettings(), 600);
    } else if (kind === "battery") {
      this._obVisited.battery = true;
      if (b.requestIgnoreBatteryOptimizations) {
        b.requestIgnoreBatteryOptimizations();
      } else {
        this.showToast("Tam Vakti için “Kısıtlama yok” seçin", "🔋", 3000);
        setTimeout(() => b.openBatteryOptimizationSettings && b.openBatteryOptimizationSettings(), 600);
      }
    } else if (kind === "dnd") {
      this._obVisited.dnd = true;
      this.showToast("Listeden Tam Vakti'ni açın", "📵", 3000);
      setTimeout(() => b.openDndSettings && b.openDndSettings(), 600);
    }
  }

  obOpenAppDetails() {
    const b = window.AndroidBridge;
    if (b && b.openAppDetailsSettings) {
      this.showToast("İzinler › Konum › Uygulamayı kullanırken izin ver", "📍", 3500);
      b.openAppDetailsSettings();
    }
  }

  // Sihirbazdaki sessize alma anahtarı: ayar ekranını kendiliğinden açmaz
  obSetAutoSilent(checked) {
    this.autoSilent = !!checked;
    localStorage.setItem("tamvakti_auto_silent", this.autoSilent ? "true" : "false");
    const cb = document.getElementById("autoSilentToggle");
    if (cb) cb.checked = this.autoSilent;
    this.scheduleSync();
    this.refreshOnboardingPermissions();
  }

  // Native izin penceresi sonucu (MainActivity.notifyPermissionResult)
  onPermissionResult(kind, granted) {
    if (!this._obDenied) this._obDenied = { notif: false, loc: false };
    if (kind === "notif") {
      this._obDenied.notif = !granted;
      if (granted) {
        this._lastNotifTargetMillis = null;
        this.evaluateCurrentPrayer();
      }
    } else if (kind === "loc") {
      this._obDenied.loc = !granted;
    }
    this.refreshPermissionStatus();
    if (!this.isOnboardingOpen()) return;
    this.updateOnboardingLocationDisplay();
    this.refreshOnboardingPermissions();
    if (granted && kind === "notif") this.advanceOnboardingFrom("notif", 600);
  }

  // Sistem ayar ekranından dönüş: rozetleri tazele, izin verildiyse ilerle
  onOnboardingResume() {
    if (!this.isOnboardingOpen()) return;
    this.refreshOnboardingPermissions();
    const kind = this._obAwaiting;
    const p = this.getPermissionState();
    if (kind && p && p[kind] && this.currentOnboardingKey() === kind) {
      this._obAwaiting = null;
      this.showToast("İzin verildi", "✓", 1500);
      this.advanceOnboardingFrom(kind, 700);
    }
  }

  onboardingLocateWithGPS() {
    const btn = document.getElementById("onboardingGpsBtn");
    const origHtml = btn ? btn.innerHTML : "";
    if (btn) btn.innerHTML = `<span>⏳</span><span>Konum tespiti yapılıyor...</span>`;

    const locationAtRequest = this.currentLocation;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const locName = await this.resolveLocationName(lat, lon);
          if (this.currentLocation !== locationAtRequest) { // beklerken elle seçim yapıldı
            if (btn) btn.innerHTML = origHtml;
            return;
          }
          this.selectLocation(locName, lat, lon, true); // konum adımından kendiliğinden ilerler
          this._autoLocAt = Date.now();
          this.setAutoLocation(true, true);
          this.showGpsBanner(locName, "GPS KONUMU BULUNDU");
          if (btn) btn.innerHTML = origHtml;
        },
        (err) => {
          if (err && err.code === 1 && this._obDenied) this._obDenied.loc = true;
          this.updateOnboardingLocationDisplay();
          this.showToast("GPS konumu alınamadı, lütfen listeden seçiniz.", "⚠️");
          if (btn) btn.innerHTML = origHtml;
          this.openLocationModal();
        },
        { enableHighAccuracy: false, timeout: 10000 }
      );
    } else {
      this.showToast("GPS desteği bulunamadı.", "⚠️");
      if (btn) btn.innerHTML = origHtml;
      this.openLocationModal();
    }
  }

  completeOnboarding() {
    this.scheduleSync();
    this.closeOnboarding(true);
    this.showToast("Tam Vakti\x27ne Hoş Geldiniz! Hayırlı ibadetler dileriz.", "✓", 3500);
  }

  playAlertTone() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880.00, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => { try { ctx.close(); } catch (e) {} };
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    } catch (e) {}
  }


}

let app = null;
window.addEventListener("DOMContentLoaded", () => {
  app = new TamVaktiApp();
  window.app = app;
});
