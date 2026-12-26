// WebView köprüsüne giden planı, sağlanan takvim ve ayarlardan üretir.
function scheduleDayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function buildAlarmPlan({
  now, start, horizonDays, rows, currentTimes, prayerList, prayerDate, shiftTime, prayerInfoText,
  city, mode, prayerAlerts, autoSilent, silentDurationMin, fridaySilentDurationMin, kerahatAlert, kerahatMinutes,
  ongoing, fullscreen, tone, keepScreenSec, autoCloseMin
}) {
  if (!Number.isInteger(horizonDays) || horizonDays < 7 || horizonDays > 30 ||
      rows.length !== horizonDays + 1 || !Number.isFinite(start.getTime())) return null;
  const prayers = [];
  const events = [];
  const MIN = 60000;

  for (let i = -1; i < horizonDays; i++) { // Dün gece yarısını aşan vakit ve bitişler için gerekli.
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const row = rows[i + 1];
    if (row?.day !== d.getDate() || row.dateStr !== scheduleDayKey(d)) return null;
    const isFri = d.getDay() === 5;
    const at = {};
    const todayTimes = i === 0 && currentTimes?.date === row.dateStr ? currentTimes : null;
    for (const p of prayerList) {
      const str = todayTimes ? todayTimes[p.key] : shiftTime(row[p.key]);
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(str || "")) return null;
      const dt = prayerDate(p.key, str, d);
      if (!Number.isSafeInteger(dt?.getTime()) || dt.getTime() <= 0) return null;
      at[p.key] = { dt, str };
      const name = (p.key === "ogle" && isFri) ? "Cuma (Öğle)" : p.name;
      prayers.push({ key: p.key, name, time: str, t: dt.getTime(), day: row.dateStr });
    }
    // Sessize alma dün için de üretilir: gece yarısını aşan bitiş plandan düşmesin.
    // (Android tarafı geçmiş olayları zaten atar.)
    if (autoSilent) {
      prayerList.forEach((p, pIdx) => {
        const x = at[p.key];
        if (p.key === "gunes") return;
        const t = x.dt.getTime();
        const dur = (p.key === "ogle" && isFri) ? (fridaySilentDurationMin || 60) : (silentDurationMin || 30);
        let endT = t + dur * MIN;
        const nextP = prayerList[pIdx + 1];
        if (nextP && nextP.key !== "gunes") {
          const limitT = at[nextP.key].dt.getTime() - MIN;
          if (endT > limitT) endT = limitT;
        }
        if (endT > t && endT > now.getTime()) {
          events.push({ t, type: "silent_start", until: endT });
          events.push({ t: endT, type: "silent_end" });
        }
      });
    }
    prayerList.forEach(p => {
      const x = at[p.key];
      // Dünden yalnızca henüz girmemiş vakit (gece yarısını aşan yatsı gibi) kalır.
      if (i < 0 && x.dt.getTime() <= now.getTime()) return;
      const t = x.dt.getTime();
      const name = (p.key === "ogle" && isFri) ? "Cuma (Öğle)" : p.name;

      const al = prayerAlerts[p.key];
      // Vaktinde bildirim yoksa widget ve sabit bildirimin sıradaki vakte geçmesi için hafif olay ekle
      if (!al || !al.at) {
        events.push({ t, type: "prayer" });
      }
      if (al && al.before > 0) {
        events.push({
          t: t - al.before * MIN, type: "reminder",
          title: `${name} vaktine ${al.before} dk kaldı`,
          body: `${city} • ${x.str}`,
          mode: mode === "sessiz" ? "sessiz" : "bip"
        });
      }
      if (al && al.at) {
        events.push({
          t, type: "vakit",
          title: `${name} vakti girdi`,
          body: `${city} • ${x.str}`,
          mode: mode,
          name: (p.key === "ogle" && isFri) ? "Cuma" : p.name,
          time: x.str,
          info: prayerInfoText(p.key, isFri)
        });
      }
    });

    if (kerahatAlert && i >= 0) {
      const km = kerahatMinutes || 45;
      events.push({ t: at.gunes.dt.getTime(), type: "kerahat", title: "Kerahat vakti başladı", body: `Güneş doğdu; yaklaşık ${km} dk nafile namaz kılınmaz.` });
      events.push({ t: at.ogle.dt.getTime() - km * MIN, type: "kerahat", title: "Kerahat vakti (istiva)", body: `Öğle vaktine ${km} dk kaldı.` });
      events.push({ t: at.aksam.dt.getTime() - km * MIN, type: "kerahat", title: "Kerahat vakti", body: `Güneş batımına ${km} dk kaldı; ikindi namazını kılmadıysanız acele edin.` });
    }
  }

  // Uygulama hiç açılmazsa plan biter; bitmeden iki gün önce haber ver.
  const expiryT = new Date(start.getFullYear(), start.getMonth(), start.getDate() + horizonDays - 2, 12).getTime();
  if (events.some(e => e.title || e.type === "silent_start")) {
    events.push({
      t: expiryT, type: "expiry",
      title: "Vakit uyarıları yakında bitecek",
      body: "Uyarıların devam etmesi için Tam Vakti'yi bir kez açın."
    });
  }

  events.sort((a, b) => a.t - b.t);
  prayers.sort((a, b) => a.t - b.t);
  if (events.length > 1500 || events.some(({ t, until }) =>
    !Number.isSafeInteger(t) || t <= 0 || (until !== undefined && !Number.isSafeInteger(until)))) return null;

  return {
    city, ongoing, fullscreen, tone, notifMode: mode, kerahatMinutes, keepScreenSec, autoCloseMin, prayers, events
  };
}
