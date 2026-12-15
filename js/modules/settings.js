/**
 * AnatomAR — Logic màn hình Cài đặt tài khoản (pages/settings.html · TASK-31)
 * - Đổi mật khẩu: xác minh mật khẩu hiện tại + mã OTP 6 chữ số qua EmailJS
 * - Phiên đăng nhập: phiên hiện tại + lịch sử, thu hồi / đăng xuất thiết bị
 * - Giao diện & Ngôn ngữ: theme Sáng/Tối/Hệ thống + i18n vi/en cho màn hình
 * - Toggle thông báo: lưu theo tài khoản, luồng giám sát thi đọc prefs để ghi thông báo
 */
import { api } from "../api.js";
import { ROLE_CONFIG, SHARED_MENU } from "../layout-shell.js";
import {
  bindPasswordToggles,
  clearCurrentUser,
  getCurrentUser,
  getRoleLabel,
  setFieldError,
  showAlert,
  validatePassword,
} from "./auth.js";
import {
  bindSixDigitOtpWidget,
  formatSecondsMMSS,
  getOtpRemainingInfo,
  sendVerificationOtp,
  verifyOtpCode,
} from "./oauth-otp.js";

const THEME_KEY = "anatomar_ui_theme";
const LANG_KEY = "anatomar_ui_lang";
const NOTIF_PREFS_KEY = "anatomar_notif_prefs";
const LOGIN_HISTORY_PREFIX = "anatomar_login_history:";
const OTP_PURPOSE = "change_password";

/* Icon cho sidebar studio — đồng bộ phong cách TASK-12/13/15/17 */
const MENU_ICONS = {
  "student-dashboard.html": "bi-speedometer2",
  "student-system-view.html": "bi-diagram-3",
  "student-organ-model.html": "bi-box",
  "student-flashcards.html": "bi-deck",
  "student-memory-quiz.html": "bi-patch-question",
  "teacher-dashboard.html": "bi-speedometer2",
  "teacher-anatomy-manage.html": "bi-boxes",
  "teacher-quiz-builder.html": "bi-ui-checks",
  "teacher-visual-builder.html": "bi-vector-pen",
  "teacher-student-progress.html": "bi-graph-up-arrow",
  "admin-dashboard.html": "bi-speedometer2",
  "admin-user-management.html": "bi-people",
  "admin-body-system-config.html": "bi-diagram-3",
  "visitor-systems-overview.html": "bi-eye",
  "visitor-organ-preview.html": "bi-box",
  "visitor-topic-suggestion.html": "bi-chat-dots",
  "profile.html": "bi-person-circle",
  "settings.html": "bi-gear",
  "notifications.html": "bi-bell",
  "login.html": "bi-box-arrow-in-right",
};

function renderStudioSidebar(roleKey) {
  const sidebar = document.getElementById("settings-sidebar");
  if (!sidebar) return;
  const role = ROLE_CONFIG[roleKey] || ROLE_CONFIG.student;
  const link = (file, label, extra = "") => {
    const icon = MENU_ICONS[file] || "bi-link-45deg";
    const current = file === "settings.html" ? ' aria-current="page"' : "";
    return `<li><a href="./${file}"${current} title="${esc(label)}"><i class="bi ${icon}" aria-hidden="true"></i><span class="sidebar-link-text">${esc(label)}</span>${extra}</a></li>`;
  };
  sidebar.innerHTML = `
    <nav aria-label="Điều hướng ${esc(role.label)}">
      <p class="sidebar-section-label">${esc(role.label)}</p>
      <ul class="organ-sidebar-menu">
        ${role.items.map((item) => link(item.file, item.label, ` <span class="badge badge-muted">${esc(item.crud)}</span>`)).join("")}
      </ul>
      <p class="sidebar-section-label">Dùng chung</p>
      <ul class="organ-sidebar-menu">
        ${SHARED_MENU.map((item) => link(item.file, item.label)).join("")}
      </ul>
    </nav>
  `;
  sidebar.setAttribute("aria-label", `Menu chức năng ${role.label}`);
}

function bindStudioSidebarToggle() {
  const shell = document.getElementById("stg-app-shell");
  const toggle = document.getElementById("btn-sidebar-toggle");
  const backdrop = document.getElementById("sidebar-backdrop");
  if (!shell || !toggle) return;
  toggle.addEventListener("click", () => {
    if (window.innerWidth <= 1024) {
      const open = shell.classList.toggle("sidebar-drawer-open");
      toggle.setAttribute("aria-expanded", String(open));
      if (backdrop) backdrop.hidden = !open;
    } else {
      const collapsed = shell.classList.toggle("is-sidebar-collapsed");
      toggle.setAttribute("aria-expanded", String(!collapsed));
    }
  });
  backdrop?.addEventListener("click", () => {
    shell.classList.remove("sidebar-drawer-open");
    toggle.setAttribute("aria-expanded", "false");
    backdrop.hidden = true;
  });
}

const I18N = {
  vi: {
    "nav.home": "Trang chủ",
    "nav.visitor": "Khách",
    "nav.student": "Sinh viên",
    "nav.teacher": "Giảng viên",
    "nav.admin": "Quản trị",
    "page.title": "Cài đặt tài khoản",
    "page.subtitle":
      "Đổi mật khẩu có xác thực OTP, quản lý phiên đăng nhập, giao diện, ngôn ngữ và thông báo cá nhân.",
    "page.loading": "Đang tải cấu hình tài khoản...",
    "page.owner": "Phụ trách: Kiên (SV2)",
    "sec.security": "Mật khẩu & Bảo mật",
    "sec.sessions": "Phiên đăng nhập",
    "sec.appearance": "Giao diện & Ngôn ngữ",
    "sec.notifications": "Thông báo",
    "security.title": "Đổi mật khẩu",
    "security.subtitle":
      "Xác minh mật khẩu hiện tại, nhận mã OTP 6 chữ số qua Email rồi đặt mật khẩu mới.",
    "security.current": "Mật khẩu hiện tại",
    "security.currentPh": "Nhập mật khẩu hiện tại",
    "security.sendOtp": "Gửi mã OTP xác thực",
    "security.resend": "Gửi lại mã",
    "security.new": "Mật khẩu mới",
    "security.newPh": "Tối thiểu 6 ký tự",
    "security.confirm": "Xác nhận mật khẩu mới",
    "security.confirmPh": "Nhập lại mật khẩu mới",
    "security.apply": "Cập nhật mật khẩu",
    "security.cancel": "Hủy, nhập lại từ đầu",
    "sessions.title": "Phiên đăng nhập",
    "sessions.subtitle":
      "Thiết bị đang dùng tài khoản này và lịch sử đăng nhập gần đây trên trình duyệt.",
    "sessions.history": "Lịch sử phiên gần đây",
    "sessions.revoke": "Thu hồi các phiên khác",
    "sessions.logout": "Đăng xuất thiết bị này",
    "appearance.title": "Giao diện & Ngôn ngữ",
    "appearance.subtitle": "Tùy chọn được lưu theo tài khoản và áp dụng ngay toàn hệ thống.",
    "appearance.theme": "Chủ đề hiển thị",
    "appearance.themeHint": "Sáng · Tối · Theo hệ điều hành",
    "appearance.light": "Sáng",
    "appearance.dark": "Tối",
    "appearance.system": "Hệ thống",
    "appearance.lang": "Ngôn ngữ giao diện",
    "appearance.langHint": "Áp dụng cho màn hình Cài đặt và lưu tùy chọn toàn hệ thống",
    "notif.title": "Thông báo",
    "notif.subtitle": "Chọn luồng thông báo bạn muốn nhận trên Trung tâm Thông báo.",
    "notif.integrity": "Cảnh báo giám sát thi thử",
    "notif.integrityHint":
      "Rời trang ≥ 1 lần hoặc bài thi bị gắn cờ trong phòng thi thử 40 câu",
    "notif.activity": "Hoạt động học tập",
    "notif.activityHint": "Hoàn thành bộ flashcard, cột mốc tiến độ theo hệ cơ quan",
    "notif.announcements": "Thông báo từ quản trị viên",
    "notif.announcementsHint": "Cập nhật học liệu, hệ cơ quan mới hoặc thay đổi cấu hình",
    "notif.email": "Nhắc ôn tập qua Email",
    "notif.emailHint":
      "Gửi email nhắc ôn flashcard sau 3 ngày không hoạt động (tắt theo mặc định)",
    footer:
      "AnatomAR · CSE122 — Cài đặt tài khoản (TASK-31) · OTP qua EmailJS · Mock API db.json",
    "err.load": "Không thể tải dữ liệu tài khoản.",
    "err.retry": "Thử lại",
    "err.notFound": "Không tìm thấy tài khoản của bạn trong hệ thống. Vui lòng đăng nhập lại.",
    "pw.wrongCurrent": "Mật khẩu hiện tại không đúng. Vui lòng thử lại.",
    "pw.socialNote":
      "Tài khoản của bạn liên kết qua {provider} và chưa có mật khẩu riêng — hệ thống sẽ gửi mã OTP để đặt mật khẩu mới.",
    "pw.otpSentEmailjs": "Mã OTP 6 chữ số đã gửi tới {email} (EmailJS). Hiệu lực 02:00.",
    "pw.otpSentFallback": "Mã OTP đã sẵn sàng — xem Hộp thư OTP dự phòng ở góc phải màn hình.",
    "pw.otpRequired": "Vui lòng nhập đủ 6 chữ số mã OTP.",
    "pw.mismatch": "Mật khẩu xác nhận không khớp.",
    "pw.updated": "Đổi mật khẩu thành công! Mật khẩu mới đã đồng bộ vào hệ thống.",
    "pw.cancelled": "Đã hủy yêu cầu đổi mật khẩu.",
    "pw.sending": "Đang gửi mã OTP...",
    "pw.saving": "Đang cập nhật...",
    "pw.btnText": "Cập nhật mật khẩu",
    "session.current": "Thiết bị này (phiên hiện tại)",
    "session.typePersistent": "Duy trì sau khi đóng trình duyệt",
    "session.typeTemporary": "Kết thúc khi đóng trình duyệt",
    "session.startPrefix": "Bắt đầu phiên:",
    "session.never": "Chưa ghi nhận phiên nào trước đó trên trình duyệt này.",
    "session.colDevice": "Thiết bị / Trình duyệt",
    "session.colWhen": "Thời điểm",
    "session.colType": "Loại phiên",
    "session.colMethod": "Phương thức",
    "session.currentTag": "Hiện tại",
    "session.revoked": "Đã thu hồi toàn bộ phiên khác khỏi lịch sử.",
    "session.logoutDone": "Đang đăng xuất thiết bị này...",
    "theme.applied": "Đã áp dụng chủ đề: {value}",
    "lang.applied": "Đã chuyển ngôn ngữ giao diện sang {value}.",
    "notif.saved": "Đã lưu tùy chọn thông báo.",
    "provider.google": "Google",
    "provider.facebook": "Facebook",
    "provider.microsoft": "Microsoft",
    "provider.password": "Mật khẩu",
    "provider.email-otp": "Email OTP",
    "theme.light": "Sáng",
    "theme.dark": "Tối",
    "theme.system": "Theo hệ thống",
    "lang.vi": "Tiếng Việt",
    "lang.en": "English",
  },
  en: {
    "nav.home": "Home",
    "nav.visitor": "Guest",
    "nav.student": "Student",
    "nav.teacher": "Lecturer",
    "nav.admin": "Admin",
    "page.title": "Account settings",
    "page.subtitle":
      "Change password with OTP verification, manage sessions, appearance, language and personal notifications.",
    "page.loading": "Loading account settings...",
    "page.owner": "Owner: Kien (SV2)",
    "sec.security": "Password & Security",
    "sec.sessions": "Login sessions",
    "sec.appearance": "Appearance & Language",
    "sec.notifications": "Notifications",
    "security.title": "Change password",
    "security.subtitle":
      "Verify your current password, receive a 6-digit OTP by email, then set a new password.",
    "security.current": "Current password",
    "security.currentPh": "Enter current password",
    "security.sendOtp": "Send OTP code",
    "security.resend": "Resend code",
    "security.new": "New password",
    "security.newPh": "At least 6 characters",
    "security.confirm": "Confirm new password",
    "security.confirmPh": "Re-enter new password",
    "security.apply": "Update password",
    "security.cancel": "Cancel and start over",
    "sessions.title": "Login sessions",
    "sessions.subtitle":
      "This device and recent sign-in history on this browser.",
    "sessions.history": "Recent session history",
    "sessions.revoke": "Revoke other sessions",
    "sessions.logout": "Sign out this device",
    "appearance.title": "Appearance & Language",
    "appearance.subtitle": "Preferences are saved per account and applied system-wide.",
    "appearance.theme": "Color theme",
    "appearance.themeHint": "Light · Dark · Follow OS",
    "appearance.light": "Light",
    "appearance.dark": "Dark",
    "appearance.system": "System",
    "appearance.lang": "Interface language",
    "appearance.langHint": "Applied to the Settings screen and stored system-wide",
    "notif.title": "Notifications",
    "notif.subtitle": "Choose which notification streams appear in the Notification center.",
    "notif.integrity": "Exam proctoring alerts",
    "notif.integrityHint": "Leaving the page or a flagged attempt in the 40-question exam room",
    "notif.activity": "Learning activity",
    "notif.activityHint": "Flashcard milestones and progress per organ system",
    "notif.announcements": "Admin announcements",
    "notif.announcementsHint": "New learning content, organ systems or configuration changes",
    "notif.email": "Email revision reminders",
    "notif.emailHint": "Flashcard reminder email after 3 inactive days (off by default)",
    footer:
      "AnatomAR · CSE122 — Account settings (TASK-31) · OTP via EmailJS · Mock API db.json",
    "err.load": "Could not load account data.",
    "err.retry": "Retry",
    "err.notFound": "Your account was not found in the system. Please sign in again.",
    "pw.wrongCurrent": "Current password is incorrect. Please try again.",
    "pw.socialNote":
      "Your account is linked via {provider} with no password yet — we will send an OTP to set one.",
    "pw.otpSentEmailjs": "A 6-digit OTP was sent to {email} (EmailJS). Valid for 02:00.",
    "pw.otpSentFallback": "OTP is ready — see the fallback inbox toast at the top right.",
    "pw.otpRequired": "Enter all 6 OTP digits.",
    "pw.mismatch": "Confirmation password does not match.",
    "pw.updated": "Password updated! The new password is synced to the system.",
    "pw.cancelled": "Password change cancelled.",
    "pw.sending": "Sending OTP...",
    "pw.saving": "Updating...",
    "pw.btnText": "Update password",
    "session.current": "This device (current session)",
    "session.typePersistent": "Persists after closing the browser",
    "session.typeTemporary": "Ends when the browser closes",
    "session.startPrefix": "Session started:",
    "session.never": "No earlier sessions recorded on this browser.",
    "session.colDevice": "Device / Browser",
    "session.colWhen": "When",
    "session.colType": "Type",
    "session.colMethod": "Method",
    "session.currentTag": "Current",
    "session.revoked": "All other sessions were removed from history.",
    "session.logoutDone": "Signing out this device...",
    "theme.applied": "Theme applied: {value}",
    "lang.applied": "Interface language switched to {value}.",
    "notif.saved": "Notification preferences saved.",
    "provider.google": "Google",
    "provider.facebook": "Facebook",
    "provider.microsoft": "Microsoft",
    "provider.password": "Password",
    "provider.email-otp": "Email OTP",
    "theme.light": "Light",
    "theme.dark": "Dark",
    "theme.system": "System",
    "lang.vi": "Tiếng Việt",
    "lang.en": "English",
  },
};

let lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "vi";

function t(key, vars = {}) {
  const raw = (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function applyLanguage() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (I18N[lang][key] !== undefined) el.textContent = I18N[lang][key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (I18N[lang][key] !== undefined) el.placeholder = I18N[lang][key];
  });
}

/* ============================ THEME ============================ */

export function resolveTheme(pref) {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(pref) {
  localStorage.setItem(THEME_KEY, pref);
  document.documentElement.setAttribute("data-bs-theme", resolveTheme(pref));
  document.querySelectorAll("[data-theme-value]").forEach((btn) => {
    btn.setAttribute("aria-checked", String(btn.dataset.themeValue === pref));
  });
}

/* ========================= NOTIF PREFS ========================= */

const NOTIF_DEFAULTS = {
  examIntegrity: true,
  learningActivity: true,
  adminAnnouncements: true,
  emailReminders: false,
};

function readNotifPrefs() {
  try {
    return { ...NOTIF_DEFAULTS, ...(JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || "{}")) };
  } catch {
    return { ...NOTIF_DEFAULTS };
  }
}

function saveNotifPrefs(prefs) {
  localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs));
}

/* ========================== UA PARSING ========================== */

function detectDevice() {
  const ua = navigator.userAgent;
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

function formatWhen(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString(lang === "en" ? "en-US" : "vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/* ============================ BOOT ============================ */

document.addEventListener("DOMContentLoaded", async () => {
  const user = getCurrentUser();
  const alertBox = document.getElementById("stg-alert");
  const stateBox = document.getElementById("stg-state");
  const content = document.getElementById("stg-content");

  bindPasswordToggles();

  const userPill = document.querySelector(".stg-user-pill");
  if (user && userPill) {
    userPill.hidden = false;
    document.getElementById("stg-user-label").textContent = user.fullName || user.name || "";
    document.getElementById("stg-user-role").textContent = getRoleLabel(user.role);
  }

  renderStudioSidebar(user?.role === "lecturer" ? "teacher" : user?.role);
  bindStudioSidebarToggle();

  let record = null;
  try {
    const users = (await api.list("users")) || [];
    record =
      users.find((u) => String(u.id) === String(user?.id)) ||
      users.find((u) => (u.email || "").toLowerCase() === (user?.email || "").toLowerCase()) ||
      null;
    if (!record) throw new Error(t("err.notFound"));
    stateBox.hidden = true;
    content.hidden = false;
  } catch (error) {
    stateBox.hidden = false;
    stateBox.classList.add("is-error");
    stateBox.innerHTML = `
      <div role="alert">
        <p>${esc(error.message || t("err.load"))}</p>
        <button type="button" id="stg-btn-retry" class="btn btn-outline btn-sm">${esc(t("err.retry"))}</button>
      </div>
    `;
    document.getElementById("stg-btn-retry")?.addEventListener("click", () => location.reload());
    return;
  }

  /* ---------------------- NHÓM 3: THEME + LANG ---------------------- */
  applyTheme(localStorage.getItem(THEME_KEY) || "system");
  applyLanguage();

  document.querySelectorAll("[data-theme-value]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTheme(btn.dataset.themeValue);
      showAlert(alertBox, "info", t("theme.applied", { value: t(`theme.${btn.dataset.themeValue}`) }));
    });
  });

  const setLangSeg = () =>
    document.querySelectorAll("[data-lang-value]").forEach((btn) => {
      btn.setAttribute("aria-checked", String(btn.dataset.langValue === lang));
    });

  document.querySelectorAll("[data-lang-value]").forEach((btn) => {
    btn.addEventListener("click", () => {
      lang = btn.dataset.langValue;
      localStorage.setItem(LANG_KEY, lang);
      applyLanguage();
      setLangSeg();
      renderSessions();
      showAlert(alertBox, "info", t("lang.applied", { value: lang === "en" ? "English" : "Tiếng Việt" }));
    });
  });
  setLangSeg();

  /* ----------------------- NHÓM 4: NOTIF TOGGLES ----------------------- */
  const prefs = readNotifPrefs();
  const toggleMap = [
    ["stg-toggle-integrity", "examIntegrity"],
    ["stg-toggle-activity", "learningActivity"],
    ["stg-toggle-announcements", "adminAnnouncements"],
    ["stg-toggle-email", "emailReminders"],
  ];
  toggleMap.forEach(([id, key]) => {
    const sw = document.getElementById(id);
    if (!sw) return;
    sw.setAttribute("aria-checked", String(Boolean(prefs[key])));
    sw.addEventListener("click", () => {
      const next = sw.getAttribute("aria-checked") !== "true";
      sw.setAttribute("aria-checked", String(next));
      saveNotifPrefs({ ...readNotifPrefs(), [key]: next });
      showAlert(alertBox, "success", t("notif.saved"));
    });
  });

  /* ------------------------ NHÓM 2: PHIÊN ĐĂNG NHẬP ------------------------ */
  function renderSessions() {
    const currentBox = document.getElementById("stg-current-session");
    const listBox = document.getElementById("stg-session-list");
    const isPersistent = !sessionStorage.getItem("anatomar_auth_user");
    const device = detectDevice();
    const providerLabel = t(`provider.${record.authProvider || "password"}`) || record.authProvider;

    currentBox.innerHTML = `
      <span class="stg-session-icon"><i class="bi bi-pc-display" aria-hidden="true"></i></span>
      <div class="stg-session-body">
        <p class="stg-session-title">${esc(t("session.current"))}</p>
        <p class="stg-session-meta">
          ${esc(device.label)} · ${esc(record.email)} · ${esc(t(`provider.${record.authProvider || "password"}`))}<br />
          <strong>${esc(isPersistent ? t("session.typePersistent") : t("session.typeTemporary"))}</strong>
          ${user.loginAt ? ` — ${esc(t("session.startPrefix"))} ${esc(formatWhen(user.loginAt))}` : ""}
        </p>
      </div>
    `;

    let history = [];
    try {
      history = JSON.parse(localStorage.getItem(LOGIN_HISTORY_PREFIX + record.email) || "[]");
    } catch {
      history = [];
    }

    if (!history.length) {
      listBox.innerHTML = `<p class="stg-empty">${esc(t("session.never"))}</p>`;
      return;
    }

    const rows = history
      .slice(1)
      .map(
        (h) => `
        <tr>
          <td>${esc(h.browser)} · ${esc(h.os)}</td>
          <td>${esc(formatWhen(h.at))}</td>
          <td>${esc(h.remember ? t("session.typePersistent") : t("session.typeTemporary"))}</td>
          <td>${esc(t(`provider.${h.provider || "password"}`))}</td>
        </tr>`
      )
      .join("");

    if (!rows) {
      listBox.innerHTML = `<p class="stg-empty">${esc(t("session.never"))}</p>`;
      return;
    }

    listBox.innerHTML = `
      <div class="table-responsive">
        <table class="stg-session-table">
          <thead>
            <tr>
              <th>${esc(t("session.colDevice"))}</th>
              <th>${esc(t("session.colWhen"))}</th>
              <th>${esc(t("session.colType"))}</th>
              <th>${esc(t("session.colMethod"))}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  renderSessions();

  document.getElementById("stg-btn-revoke-others")?.addEventListener("click", () => {
    try {
      const history = JSON.parse(localStorage.getItem(LOGIN_HISTORY_PREFIX + record.email) || "[]");
      localStorage.setItem(LOGIN_HISTORY_PREFIX + record.email, JSON.stringify(history.slice(0, 1)));
    } catch { /* lịch sử rỗng — bỏ qua */ }
    renderSessions();
    showAlert(alertBox, "success", t("session.revoked"));
  });

  document.getElementById("stg-btn-logout-device")?.addEventListener("click", () => {
    showAlert(alertBox, "info", t("session.logoutDone"));
    clearCurrentUser();
    setTimeout(() => {
      window.location.href = "./login.html";
    }, 500);
  });

  /* ------------------ NHÓM 1: ĐỔI MẬT KHẨU (CŨ + OTP) ------------------ */
  const step1 = document.getElementById("stg-pw-step1");
  const step2 = document.getElementById("stg-pw-step2");
  const currentWrap = document.getElementById("stg-current-wrap");
  const currentInput = document.getElementById("stg-current-password");
  const currentError = document.getElementById("stg-current-error");
  const sendBtn = document.getElementById("stg-btn-send-otp");
  const otpNote = document.getElementById("stg-otp-note");
  const otpError = document.getElementById("stg-otp-error");
  const otpTimer = document.getElementById("stg-otp-timer");
  const resendBtn = document.getElementById("stg-btn-resend");
  const newInput = document.getElementById("stg-new-password");
  const newError = document.getElementById("stg-new-error");
  const confirmInput = document.getElementById("stg-confirm-password");
  const confirmError = document.getElementById("stg-confirm-error");
  const applyBtn = document.getElementById("stg-btn-apply-pw");
  const cancelBtn = document.getElementById("stg-btn-cancel-pw");

  const otpWidget = bindSixDigitOtpWidget(document.getElementById("stg-otp-boxes"), {
    onComplete: () => {
      otpError.textContent = "";
    },
  });

  const hasPassword = Boolean(record.password);
  if (!hasPassword) {
    currentWrap.hidden = true;
    otpNote.textContent = t("pw.socialNote", {
      provider: t(`provider.${record.authProvider || "google"}`),
    });
  }

  let tickerId = null;
  const stopTicker = () => {
    if (tickerId) clearInterval(tickerId);
    tickerId = null;
  };

  function startTicker() {
    stopTicker();
    const tick = () => {
      const info = getOtpRemainingInfo(OTP_PURPOSE, record.email);
      if (info.expiryLeftSec > 0) {
        otpTimer.classList.remove("is-expired");
        otpTimer.innerHTML = `<i class="bi bi-stopwatch" aria-hidden="true"></i> ${formatSecondsMMSS(info.expiryLeftSec)}`;
      } else {
        otpTimer.classList.add("is-expired");
        otpTimer.innerHTML = `<i class="bi bi-exclamation-circle" aria-hidden="true"></i> ${esc(lang === "en" ? "Code expired" : "Mã đã hết hạn")}`;
      }
      if (info.cooldownLeftSec > 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = `${t("security.resend")} (${info.cooldownLeftSec}s)`;
      } else {
        resendBtn.disabled = false;
        resendBtn.textContent = t("security.resend");
      }
    };
    tick();
    tickerId = setInterval(tick, 1000);
  }

  async function issueOtp() {
    const delivery = await sendVerificationOtp({
      email: record.email,
      fullName: record.fullName || record.name || "",
      purpose: OTP_PURPOSE,
      onAutoFill: (code) => otpWidget?.setCode(code),
    });
    otpNote.textContent =
      delivery.sentVia === "emailjs"
        ? t("pw.otpSentEmailjs", { email: record.email })
        : t("pw.otpSentFallback");
    otpWidget?.clear();
    otpError.textContent = "";
    step1.hidden = true;
    step2.hidden = false;
    startTicker();
    setTimeout(() => otpWidget?.focusFirst(), 60);
  }

  step1.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    if (hasPassword) {
      const typed = currentInput.value;
      if (!typed || typed !== record.password) {
        setFieldError(currentInput, currentError, t("pw.wrongCurrent"));
        currentInput.focus();
        return;
      }
    }
    setFieldError(currentInput, currentError, "");

    sendBtn.disabled = true;
    const original = sendBtn.innerHTML;
    sendBtn.innerHTML = `<i class="bi bi-hourglass-split" aria-hidden="true"></i> ${esc(t("pw.sending"))}`;
    try {
      await issueOtp();
    } catch (error) {
      showAlert(alertBox, "danger", esc(error.message || t("err.load")));
    } finally {
      sendBtn.disabled = false;
      sendBtn.innerHTML = original;
    }
  });

  resendBtn.addEventListener("click", async () => {
    try {
      await issueOtp();
    } catch (error) {
      showAlert(alertBox, "danger", esc(error.message));
      startTicker();
    }
  });

  cancelBtn.addEventListener("click", () => {
    stopTicker();
    step2.hidden = true;
    step1.hidden = false;
    step2.reset();
    otpWidget?.clear();
    currentInput.value = "";
    showAlert(alertBox, "info", t("pw.cancelled"));
  });

  step2.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    // Kiểm tra mật khẩu mới trước: mã OTP đúng là bị tiêu tốn nên chỉ xác thực khi biểu mẫu hợp lệ
    const code = otpWidget?.getCode() || "";
    const passMsg = validatePassword(newInput.value);
    const confirmMsg =
      newInput.value && newInput.value === confirmInput.value
        ? ""
        : t("pw.mismatch");
    setFieldError(newInput, newError, passMsg);
    setFieldError(confirmInput, confirmError, confirmMsg);

    if (passMsg) {
      newInput.focus();
      return;
    }
    if (confirmMsg) {
      confirmInput.focus();
      return;
    }

    const otpCheck = verifyOtpCode({ email: record.email, purpose: OTP_PURPOSE, inputCode: code });
    otpWidget?.setInvalid(!otpCheck.valid);
    otpError.textContent = otpCheck.valid ? "" : otpCheck.message || t("pw.otpRequired");
    if (!otpCheck.valid) return;

    applyBtn.disabled = true;
    const original = applyBtn.innerHTML;
    applyBtn.innerHTML = `<i class="bi bi-hourglass-split" aria-hidden="true"></i> ${esc(t("pw.saving"))}`;
    try {
      await api.update("users", record.id, {
        password: newInput.value,
        emailVerified: true,
      });
      record.password = newInput.value;
      stopTicker();
      step2.reset();
      otpWidget?.clear();
      step2.hidden = true;
      step1.hidden = false;
      showAlert(alertBox, "success", t("pw.updated"));
    } catch (error) {
      showAlert(alertBox, "danger", esc(error.message || t("err.load")));
    } finally {
      applyBtn.disabled = false;
      applyBtn.innerHTML = original;
    }
  });
});
