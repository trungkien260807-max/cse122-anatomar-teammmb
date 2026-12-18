const NOTIF_DEFAULTS = {
  examIntegrity: true,
  learningActivity: true,
  adminAnnouncements: true,
  emailReminders: false,
};

export function readNotifPrefs(userId) {
  try {
    return { ...NOTIF_DEFAULTS, ...(JSON.parse(localStorage.getItem("anatomar_notif_prefs:" + userId) || "{}")) };
  } catch {
    return { ...NOTIF_DEFAULTS };
  }
}

export function saveNotifPrefs(userId, prefs) {
  localStorage.setItem("anatomar_notif_prefs:" + userId, JSON.stringify(prefs));
}

export function allowsNotification(item, prefs) {
  if (item.type === "exam-proctoring" && item.severity !== "success") return prefs.examIntegrity;
  if (["progress", "quiz", "exam-proctoring"].includes(item.type)) return prefs.learningActivity;
  if (["system", "announcement", "admin"].includes(item.type)) return prefs.adminAnnouncements;
  return true;
}

/* ========================== UA PARSING ========================== */

export function detectDevice() {
  const ua = globalThis.navigator?.userAgent || "";
  let browser = "Browser";
  if (/Edg\//.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\//.test(ua)) browser = "Opera";
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) browser = "Chrome";
  else if (/Firefox\//.test(ua)) browser = "Firefox";
  else if (/Safari\//.test(ua)) browser = "Safari";

  let os = "Unknown OS";
  if (/Windows NT/.test(ua)) os = "Windows";
  else if (/Android/.test(ua)) os = "Android";
  else if (/(iPhone|iPad|iPod)/.test(ua)) os = "iOS";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";

  return { browser, os, label: `${browser} · ${os}` };
}

const historyKey = id => "anatomar_login_history:" + id;

export function readHistory(id) {
  try {
    const rows = JSON.parse(localStorage.getItem(historyKey(id)) || "[]");
    return Array.isArray(rows) ? rows.filter(row => row?.at) : [];
  } catch {
    return [];
  }
}

export function recordLogin(id, remember = true, provider = "password") {
  if (id == null) return;
  const { browser, os } = detectDevice();
  const entry = { at: new Date().toISOString(), browser, os, remember, provider };
  try {
    localStorage.setItem(historyKey(id), JSON.stringify([entry, ...readHistory(id)].slice(0, 20)));
  } catch {
    // Browser storage limits should not prevent a verified login.
  }
}

export function clearPreviousLogins(id) {
  localStorage.setItem(historyKey(id), JSON.stringify(readHistory(id).slice(0, 1)));
}
