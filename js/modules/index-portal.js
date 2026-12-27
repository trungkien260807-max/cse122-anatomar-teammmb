/**
 * AnatomAR — Trang chủ portal (index.html) — bản đồng bộ một nguồn sự thật
 * - Dữ liệu điều hướng (views, màn hình vai trò, menu chung) đọc từ js/modules/portal-nav.js
 * - State machine: { view, user, lang, data } — mọi đổi state đi qua scheduleRender() (rAF gộp 1 DOM write/mount)
 * - URL hash #/view là trạng thái; đồng bộ tab khác qua storage/visibilitychange; theme+i18n áp live
 * - KHÔNG có tài khoản mẫu: bắt buộc tài khoản thật trong db.json
 */
import { api } from "../api.js";
import {
  clearCurrentUser,
  getCurrentUser,
  setCurrentUser,
  validateEmail,
  validatePassword,
} from "./auth.js";
import {
  bindAuthConfigTriggers,
  renderSocialAuthButtons,
} from "./oauth-otp.js";
import { applyStoredTheme } from "../theme-boot.js";
import {
  VIEWS,
  ROLE_SCREENS,
  SHARED_MENU,
  SESSION_KEY,
  ACTIVE_ROLE_KEY,
  PORTAL_VIEW_KEY,
  PORTAL_SCROLL_KEY,
  THEME_KEY,
  LANG_KEY,
  localized,
  viewFromRole,
  sessionRoleFromView,
} from "./portal-nav.js";

const INTEGRITY_KEY = "anatomar_exam_integrity_logs";
const FLASHCARD_KEY = "anatomar_flashcard_known";
const P = "./pages/";
const KPI_DEBOUNCE_MS = 120;
const DATA_STALE_MS = 45000;

/* ============================ i18n ============================ */
const T = {
  "title.home": { vi: "AnatomAR — Giải phẫu cơ thể người trực quan 3D", en: "AnatomAR — Interactive 3D Human Anatomy" },
  "title.view": { vi: "AnatomAR — Trang chủ {role}", en: "AnatomAR — {role} Home" },
  "portal.skip": { vi: "Chuyển đến nội dung chính", en: "Skip to main content" },
  "portal.navAria": { vi: "Chuyển không gian vai trò (dùng phím mũi tên)", en: "Switch role workspace (arrow keys)" },
  "portal.sharedTitle": { vi: "Màn hình dùng chung & Xác thực", en: "Shared screens & Authentication" },
  "portal.footLeft": { vi: "AnatomAR · CSE122 — Giải phẫu cơ thể người trực quan 3D (BTL-17)", en: "AnatomAR · CSE122 — Interactive 3D Human Anatomy (BTL-17)" },
  "portal.footRight": { vi: "Mock API (db.json) · Three.js 3D WebGL · Responsive 360px", en: "Mock API (db.json) · Three.js 3D WebGL · Responsive 360px" },
  "portal.register": { vi: "Đăng ký", en: "Register" },
  "portal.login": { vi: "Đăng nhập", en: "Log in" },
  "portal.logout": { vi: "Đăng xuất", en: "Log out" },

  "modal.title": { vi: "Đăng nhập AnatomAR", en: "Sign in to AnatomAR" },
  "modal.sub": { vi: "Chọn Google (Gmail), Facebook hoặc tài khoản riêng đã xác thực mã Email.", en: "Use Google (Gmail), Facebook or a verified private account." },
  "modal.keyTip": { vi: "Cấu hình khóa Firebase OAuth & EmailJS OTP", en: "Firebase OAuth & EmailJS OTP key config" },
  "modal.close": { vi: "Đóng hộp thoại", en: "Close dialog" },
  "modal.divider": { vi: "hoặc đăng nhập bằng tài khoản riêng", en: "or sign in with a private account" },
  "modal.emailLabel": { vi: "Email đã đăng ký", en: "Registered email" },
  "modal.emailPh": { vi: "Ví dụ: ten.sv@anatomar.edu.vn", en: "e.g. name.st@anatomar.edu.vn" },
  "modal.passLabel": { vi: "Mật khẩu", en: "Password" },
  "modal.showPassword": { vi: "Hiện mật khẩu", en: "Show password" },
  "modal.hidePassword": { vi: "Ẩn mật khẩu", en: "Hide password" },
  "modal.passPh": { vi: "Nhập mật khẩu đã đăng ký (tối thiểu 6 ký tự)", en: "Enter your password (min 6 characters)" },
  "modal.forgot": { vi: "Quên mật khẩu?", en: "Forgot password?" },
  "modal.cancel": { vi: "Hủy", en: "Cancel" },
  "modal.submit": { vi: "Đăng nhập", en: "Sign in" },
  "modal.noAccount": { vi: 'Chưa có tài khoản? <a href="./pages/register.html">Đăng ký tài khoản riêng (nhận mã Email)</a>', en: 'No account yet? <a href="./pages/register.html">Create a private account (email code)</a>' },
  "modal.guest": { vi: "Tiếp tục xem giới hạn ở tài khoản Khách", en: "Continue with limited Guest access" },
  "auth.registerLabel": { vi: "Đăng ký tài khoản mới", en: "Create new account" },
  "auth.forgotLabel": { vi: "Quên mật khẩu", en: "Forgot password" },

  "view.home": { vi: "Trang chủ", en: "Home" },
  "roles.homeTitle": { vi: "Không gian làm việc theo 4 vai trò", en: "Workspace for 4 roles" },
  "roles.homeSub": {
    vi: "Người chưa đăng ký chỉ xem giới hạn ở mục <strong>Khách</strong>. Hãy đăng ký hoặc đăng nhập để mở khóa các màn hình Sinh viên, Giảng viên và Quản trị.",
    en: "Visitors can only use the limited <strong>Guest</strong> section. Register or sign in to unlock Student, Lecturer and Admin screens.",
  },
  "roles.viewTitle": { vi: "Màn hình của {role}", en: "{role} screens" },
  "roles.viewSub": { vi: "Lối tắt đến các chức năng chính theo vai trò hiện tại.", en: "Shortcuts to the main features of the current role." },
  "tag.free": { vi: "Xem giới hạn", en: "Limited view" },
  "tag.unlocked": { vi: "Đã mở khóa", en: "Unlocked" },
  "tag.locked": { vi: "Cần đăng nhập", en: "Sign-in required" },
  "guest.lockNote": {
    vi: 'Tài khoản <strong>Khách (Xem giới hạn)</strong> chỉ xem được tổng quan &amp; mô hình mẫu cơ bản, <strong>không xem được 5 mô hình 3D Studio và không lưu điểm thi thử</strong>. <a href="{p}register.html" class="fw-bold text-decoration-underline" style="color:#92400e">Đăng ký tài khoản ngay</a> để mở khóa toàn bộ.',
    en: 'The <strong>Guest (Limited)</strong> account only sees the overview and basic sample models, <strong>without the 5 Studio 3D models and mock-exam scoring</strong>. <a href="{p}register.html" class="fw-bold text-decoration-underline" style="color:#92400e">Register now</a> to unlock everything.',
  },

  "kpi.loading": { vi: "Đang tải số liệu thực tế...", en: "Loading live metrics..." },
  "kpi.error": { vi: "Không tải được số liệu — kiểm tra JSON Server (127.0.0.1:3000).", en: "Metrics unavailable — check JSON Server (127.0.0.1:3000)." },

  "alert.loginOk": { vi: "Đăng nhập thành công với vai trò <strong>{role}</strong>. Chào mừng <strong>{name}</strong> đến AnatomAR!", en: "Signed in successfully as <strong>{role}</strong>. Welcome, <strong>{name}</strong>!" },
  "alert.logout": { vi: "Bạn đã đăng xuất khỏi AnatomAR. Hiện chỉ có thể xem giới hạn ở chế độ Khách.", en: "You have signed out of AnatomAR. Only the limited Guest view is available now." },
  "alert.guest": { vi: "Bạn đang ở chế độ <strong>Khách (Xem giới hạn)</strong>. Đăng ký tài khoản để mở khóa toàn bộ mô hình 3D và phòng thi thử.", en: "You are in <strong>Guest (limited)</strong> mode. Register to unlock all 3D models and the mock exam room." },
  "alert.expired": { vi: "Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.", en: "Your session ended. Please sign in again." },
  "alert.invalidAccount": { vi: "Tài khoản đã lưu không còn khớp với dữ liệu hiện tại. Vui lòng đăng nhập lại.", en: "The saved account no longer matches the current data. Please sign in again." },
  "alert.dataError": { vi: "Không thể tải số liệu thực tế: {msg}", en: "Failed to load live metrics: {msg}" },
  "alert.blockedView": { vi: "View <strong>{role}</strong> yêu cầu đúng phân quyền — bạn được đưa về không gian hiện có.", en: "The <strong>{role}</strong> view requires proper role access — you were kept in your current workspace." },
  "prompt.noAccount": { vi: "Chức năng này yêu cầu tài khoản {role} đã đăng ký. Vui lòng đăng nhập, đăng ký tài khoản mới hoặc chọn xem giới hạn ở chế độ Khách.", en: "This feature requires a registered {role} account. Please sign in, register, or continue as Guest." },
  "prompt.wrongRole": { vi: "Bạn đang đăng nhập với vai trò {have}. Hãy đăng nhập bằng tài khoản {need} để truy cập mục này.", en: "You are signed in as {have}. Sign in with a {need} account to open this section." },

  "login.noEmail": { vi: 'Email này chưa được đăng ký trong hệ thống. Vui lòng <a href="./pages/register.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">Đăng ký tài khoản mới</a> hoặc xem giới hạn ở chế độ Khách.', en: 'This email is not registered. Please <a href="./pages/register.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">create an account</a> or browse as Guest.' },
  "login.disabled": { vi: "Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ Quản trị viên.", en: "This account is disabled. Please contact an Administrator." },
  "login.socialNoPass": { vi: 'Tài khoản này được liên kết qua <strong>{provider}</strong> và chưa đặt mật khẩu riêng. Vui lòng bấm nút đăng nhập {provider} phía trên hoặc <a href="./pages/forgot-password.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">đặt mật khẩu qua mã Email</a>.', en: 'This account is linked via <strong>{provider}</strong> without a private password. Use the {provider} button above or <a href="./pages/forgot-password.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">set a password via email code</a>.' },
  "login.wrongPass": { vi: "Thông tin đăng nhập sai hoặc tài khoản đã bị khóa.", en: "Invalid credentials or disabled account." },
  "login.connError": { vi: "Không thể kết nối xác thực lúc này: {msg}", en: "Authentication is unreachable right now: {msg}" },
};

const REDUCED = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ============================ State ============================ */
const state = {
  view: "home",
  user: null,
  lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "vi",
  data: null,
  dataAt: 0,
  dataError: false,
};

const $ = (id) => document.getElementById(id);

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function t(key, params = {}) {
  const s = localized(T[key], state.lang);
  return s.replace(/\{(\w+)\}/g, (_, k) => esc(params[k] ?? ""));
}

const viewLabel = (view) => localized((VIEWS.find((v) => v.key === view) || {}).label, state.lang) || view;

/* ============================ Phiên đăng nhập ============================ */
function readSession() {
  const u = getCurrentUser();
  if (!u) return null;
  if (String(u.id || "").startsWith("demo-") || u.role === "guest" || u.role === "visitor") {
    clearCurrentUser();
    return null;
  }
  const role = viewFromRole(u.role);
  if (!role || role === "guest") return null;
  return {
    id: u.id,
    name: u.name || u.fullName || (state.lang === "en" ? "User" : "Người dùng"),
    email: u.email || "",
    role,
    roleLabel: viewLabel(role),
  };
}

/** View portal nào user hiện tại được xem */
function canAccess(view) {
  if (view === "home" || view === "guest") return true;
  return state.user?.role === view;
}

/** Nhánh cũ: yêu cầu role cho link/pill (auth = mọi thành viên đăng nhập) */
function canAccessRole(requiredRole) {
  if (!requiredRole || requiredRole === "guest") return true;
  if (!state.user) return false;
  if (requiredRole === "auth") return true;
  return state.user.role === requiredRole;
}

/* ============================ Dữ liệu + fingerprint ============================ */
let latestLoad = 0;
async function loadData() {
  const request = ++latestLoad;
  const session = getCurrentUser();
  const [status, systems, organs, models, users, attempts, markers, flashcards, questions] =
    await Promise.all([
      api.checkServerStatus(),
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("users"),
      api.list("quizAttempts"),
      api.list("memorizedMarkers"),
      api.list("flashcards"),
      api.list("quizQuestions"),
    ]);
  if (request !== latestLoad) return;
  state.data = { status, systems, organs, models, users, attempts, markers, flashcards, questions };
  state.dataAt = Date.now();
  state.dataError = false;

  // Xác minh phiên vẫn tồn tại + active trong db.json; nếu bị xóa/vô hiệu hóa → session hết hạn
  const current = getCurrentUser();
  if (state.user && session && current && session.id === current.id &&
      current.id === state.user.id && session.loginAt === current.loginAt && Array.isArray(users)) {
    const real = users.find(
      (u) => u.id === state.user.id
    );
    if (!real || real.status !== "active" || viewFromRole(real.role) !== state.user.role ||
        (real.sessionVersion ?? null) !== (current.sessionVersion ?? null) ||
        real.email?.toLowerCase() !== current.email?.toLowerCase()) {
      clearCurrentUser();
      onSessionGone("invalidAccount");
      return;
    }
  }
}

function refreshData() {
  return loadData().then(scheduleRender).catch((err) => {
    state.dataError = true;
    scheduleRender();
    setAlert(t("alert.dataError", { msg: err.message }), true);
  });
}

function readArray(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/** Chữ ký dữ liệu cho KPI — trùng là bỏ qua render (chống re-render khi tab khác ping) */
function kpiFingerprint() {
  const d = state.data;
  if (!d) return state.dataError ? `err|${state.view}|${state.lang}` : `load|${state.view}|${state.lang}`;
  return [
    state.view, state.lang, state.user?.id || "-",
    d.systems.length, d.organs.length, d.models.length, d.users.length,
    d.attempts.length, d.markers.length, d.flashcards.length, d.questions.length,
    d.status?.mode, readArray(INTEGRITY_KEY).length, readArray(FLASHCARD_KEY).length,
  ].join("|");
}

/* ============================ Render (1 DOM write / mount) ============================ */
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderPortal();
  });
}

function cssEscape(value) {
  return window.CSS?.escape ? window.CSS.escape(value) : String(value).replace(/["\\]/g, "\\$&");
}

/** Thay innerHTML mount nhưng giữ focus nếu phần tử đang focus nằm trong mount */
function writeMount(id, html) {
  const el = $(id);
  if (!el) return;
  const active = document.activeElement;
  const key = active?.dataset?.focusKey;
  const hadFocus = Boolean(key) && el.contains(active);
  el.innerHTML = html;
  if (hadFocus) {
    el.querySelector(`[data-focus-key="${cssEscape(key)}"]`)?.focus();
  }
}

function renderNavTabs() {
  const nav = $("pt-nav-center");
  if (!nav) return;
  nav.setAttribute("aria-label", t("portal.navAria"));
  nav.innerHTML = VIEWS.map(
    (v) => `<button type="button" class="pt-nav-item" role="tab" data-view="${v.key}" data-focus-key="tab:${v.key}">${esc(localized(v.label, state.lang))}</button>`
  ).join("");
  syncNavTabs();
}

/** Cập nhật aria-pressed/.is-active/aria-current + roving tabindex — không đụng cấu trúc */
function syncNavTabs() {
  document.querySelectorAll("#pt-nav-center .pt-nav-item").forEach((btn) => {
    const active = btn.dataset.view === state.view;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.setAttribute("tabindex", active ? "0" : "-1");
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}

let navLang = "";
function renderNavAuth() {
  const slot = $("nav-auth-slot");
  if (!state.user) {
    slot.innerHTML = `
      <a href="${P}register.html" class="pt-btn pt-btn-outline" data-focus-key="auth:register">${t("portal.register")}</a>
      <button type="button" class="pt-btn pt-btn-primary" data-action="login" data-focus-key="auth:login">${t("portal.login")}</button>`;
  } else {
    slot.innerHTML = `
      <span class="pt-user-chip">
        <span class="pt-user-name">${esc(state.user.name)}</span>
        <span class="pt-role-badge">${esc(state.user.roleLabel)}</span>
      </span>
      <button type="button" class="pt-btn pt-btn-outline" data-action="logout" data-focus-key="auth:logout"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> ${t("portal.logout")}</button>`;
  }
}

function heroCta(c) {
  const cls = c.primary ? "pt-cta pt-cta-primary" : "pt-cta pt-cta-glass";
  const reqAttr = c.requireRole ? ` data-require-role="${esc(c.requireRole)}"` : "";
  const lockIcon =
    c.requireRole && !canAccessRole(c.requireRole)
      ? ` <i class="bi bi-lock-fill" aria-hidden="true"></i>`
      : "";
  const inner = `<i class="bi ${c.icon}" aria-hidden="true"></i> ${esc(localized(c.label, state.lang))}${lockIcon}`;
  if (c.file) return `<a class="${cls}" href="${P}${c.file}"${reqAttr} data-focus-key="cta:${c.file}">${inner}</a>`;
  if (c.view) return `<button type="button" class="${cls}" data-view="${c.view}" data-focus-key="cta:view:${c.view}">${inner}</button>`;
  return "";
}

const FEATURES_DEFAULT = [
  { icon: "bi-heart-pulse-fill", title: { vi: "5 Mô hình 3D siêu thực", en: "5 photorealistic 3D models" }, sub: { vi: "Tim, Phổi, Não bộ, Dạ dày, Lồng ngực", en: "Heart, Lungs, Brain, Stomach, Thoracic cage" } },
  { icon: "bi-shield-check", title: { vi: "Thi thử 40 câu · 60 phút", en: "40-question mock exam · 60 min" }, sub: { vi: "Chống thoát trang & Báo cáo trung thực", en: "Anti tab-switch & integrity report" } },
  { icon: "bi-speedometer2", title: { vi: "Quản trị thời gian thực", en: "Real-time administration" }, sub: { vi: "KPI, biểu đồ, phân quyền & cấu hình hệ", en: "KPIs, charts, role & system configuration" } },
];

const HERO_CONFIG = {
  home: {
    badges: [{ vi: "CSE122 · BTL-17", en: "CSE122 · BTL-17" }, { vi: "Three.js 3D WebGL · 4 Vai trò", en: "Three.js 3D WebGL · 4 Roles" }],
    title: { vi: "AnatomAR — Giải phẫu cơ thể người trực quan 3D", en: "AnatomAR — Interactive 3D Human Anatomy" },
    desc: {
      vi: "Nền tảng hỗ trợ giảng dạy và học tập môn Giải phẫu học tương tác: 5 mô hình cơ quan 3D siêu thực, học theo hệ cơ quan, ôn luyện bằng flashcard và thi thử có giám sát tính trung thực.",
      en: "A teaching & learning platform for interactive anatomy: 5 photorealistic 3D organ models, system-based learning, flashcard revision and proctored mock exams.",
    },
    ctas: [
      { label: { vi: "Khám phá Mô hình 3D", en: "Explore 3D models" }, icon: "bi-box", file: "student-organ-model.html", requireRole: "student", primary: true },
      { label: { vi: "Luyện tập & Thi thử", en: "Practice & mock exam" }, icon: "bi-patch-check", file: "student-memory-quiz.html", requireRole: "student" },
      { label: { vi: "Xem bản Khách (Giới hạn)", en: "Limited Guest view" }, icon: "bi-compass", view: "guest" },
    ],
    features: FEATURES_DEFAULT,
  },
  guest: {
    badges: [{ vi: "Tài khoản Khách", en: "Guest account" }, { vi: "Xem giới hạn · Không lưu điểm", en: "Limited view · No score saving" }],
    title: { vi: "AnatomAR — Chế độ Khách (Xem giới hạn)", en: "AnatomAR — Guest mode (Limited)" },
    desc: {
      vi: "Bạn đang xem bản giới hạn dành cho Khách: chỉ xem tổng quan hệ cơ quan và mô hình mẫu cơ bản, không mở khóa kho 5 mô hình 3D chuyên sâu và không làm bài / lưu điểm thi thử. Hãy đăng ký tài khoản để mở khóa toàn bộ.",
      en: "You are on the limited Guest edition: overview systems and a basic sample model only — no full 5-model 3D library and no mock-exam scoring. Register to unlock everything.",
    },
    ctas: [
      { label: { vi: "Xem thử mô hình mẫu", en: "Preview sample model" }, icon: "bi-box", file: "visitor-organ-preview.html", primary: true },
      { label: { vi: "Tổng quan hệ cơ quan", en: "Systems overview" }, icon: "bi-diagram-3", file: "visitor-systems-overview.html" },
      { label: { vi: "Đăng ký tài khoản ngay", en: "Register now" }, icon: "bi-person-plus", file: "register.html" },
    ],
    features: [
      { icon: "bi-eye", title: { vi: "Xem thử giới hạn", en: "Limited preview" }, sub: { vi: "Chỉ mở mô hình mẫu cơ bản cho Khách", en: "Guests only get the basic sample model" } },
      { icon: "bi-lock", title: { vi: "Khóa phòng thi & 3D Studio", en: "Exam room & 3D Studio locked" }, sub: { vi: "Phải đăng ký tài khoản mới mở khóa", en: "Registration required to unlock" } },
      { icon: "bi-person-plus", title: { vi: "Đăng ký miễn phí", en: "Free registration" }, sub: { vi: "Mở toàn bộ 5 mô hình 3D & lưu tiến độ", en: "Opens all 5 3D models & saves progress" } },
    ],
  },
  student: {
    badges: [{ vi: "Sinh viên", en: "Student" }, { vi: "Đã xác thực tài khoản", en: "Verified account" }],
    title: { vi: "AnatomAR — Trang chủ Sinh viên · {name}", en: "AnatomAR — Student home · {name}" },
    desc: {
      vi: "Tài khoản Sinh viên đã mở khóa toàn bộ 5 mô hình 3D chuyên sâu, thẻ ghi nhớ Flashcard và phòng thi thử 40 câu có giám sát tính trung thực.",
      en: "Your student account unlocks all 5 advanced 3D models, flashcards and the proctored 40-question mock exam room.",
    },
    ctas: [
      { label: { vi: "Tiếp tục học 3D", en: "Continue 3D learning" }, icon: "bi-box", file: "student-organ-model.html", primary: true },
      { label: { vi: "Ôn tập Flashcard", en: "Review flashcards" }, icon: "bi-card-text", file: "student-flashcards.html" },
      { label: { vi: "Vào phòng thi thử 40 câu", en: "Enter the mock exam" }, icon: "bi-stopwatch", file: "student-memory-quiz.html" },
    ],
    features: FEATURES_DEFAULT,
  },
  lecturer: {
    badges: [{ vi: "Giảng viên", en: "Lecturer" }, { vi: "Đã xác thực tài khoản", en: "Verified account" }],
    title: { vi: "AnatomAR — Trang chủ Giảng viên · {name}", en: "AnatomAR — Lecturer home · {name}" },
    desc: {
      vi: "Quản lý bài giảng 3D, xây dựng ngân hàng đề thi và theo dõi báo cáo giám sát tính trung thực của sinh viên.",
      en: "Manage 3D lessons, build the question bank and track student exam-integrity reports.",
    },
    ctas: [
      { label: { vi: "Quản lý bài giảng 3D", en: "Manage 3D lessons" }, icon: "bi-box", file: "teacher-anatomy-manage.html", primary: true },
      { label: { vi: "Ngân hàng đề thi", en: "Question bank" }, icon: "bi-journal-check", file: "teacher-quiz-builder.html" },
      { label: { vi: "Báo cáo giám sát thi", en: "Exam integrity report" }, icon: "bi-shield-check", file: "teacher-student-progress.html" },
    ],
    features: [
      { icon: "bi-box", title: { vi: "Quản lý bài giảng 3D", en: "3D lesson management" }, sub: { vi: "Mô hình cơ quan & học liệu SVG", en: "Organ models & SVG lessons" } },
      { icon: "bi-journal-check", title: { vi: "Ngân hàng đề thi", en: "Question bank" }, sub: { vi: "Soạn và quản lý câu hỏi trắc nghiệm", en: "Author and manage MCQ items" } },
      { icon: "bi-shield-check", title: { vi: "Giám sát thi thử", en: "Exam proctoring" }, sub: { vi: "Cảnh báo thoát trang theo thời gian thực", en: "Real-time tab-switch alerts" } },
    ],
  },
  admin: {
    badges: [{ vi: "Quản trị viên", en: "Administrator" }, { vi: "Đã xác thực tài khoản", en: "Verified account" }],
    title: { vi: "AnatomAR — Trang chủ Quản trị · {name}", en: "AnatomAR — Admin home · {name}" },
    desc: {
      vi: "Điều hành toàn hệ thống: phân quyền người dùng, cấu hình hệ cơ quan & mô hình 3D, theo dõi nhật ký và biểu đồ vận hành.",
      en: "Run the whole system: user roles, body-system & 3D model configuration, operation logs and charts.",
    },
    ctas: [
      { label: { vi: "Quản lý người dùng & Phân quyền", en: "Users & roles" }, icon: "bi-people", file: "admin-user-management.html", primary: true },
      { label: { vi: "Cấu hình mô hình 3D", en: "3D model config" }, icon: "bi-diagram-3", file: "admin-body-system-config.html" },
      { label: { vi: "Nhật ký & Biểu đồ hệ thống", en: "Logs & charts" }, icon: "bi-bar-chart", file: "admin-dashboard.html" },
    ],
    features: FEATURES_DEFAULT,
  },
};

function renderHero() {
  const cfg = HERO_CONFIG[state.view] || HERO_CONFIG.home;
  const user = state.user || { name: "" };
  writeMount(
    "hero-mount",
    `<div class="pt-hero pt-view-anim">
      <div>
        <div class="pt-hero-badges">
          ${cfg.badges.map((b) => `<span class="pt-hero-badge">${esc(localized(b, state.lang))}</span>`).join("")}
        </div>
        <h1 class="pt-hero-title">${esc(localized(cfg.title, state.lang).replace(/\{name\}/g, esc(user.name)))}</h1>
        <p class="pt-hero-desc">${esc(localized(cfg.desc, state.lang))}</p>
        <div class="pt-hero-actions">${cfg.ctas.map(heroCta).join("")}</div>
      </div>
      <div class="pt-hero-features">
        ${cfg.features
          .map(
            (f) => `<div class="pt-feature">
            <span class="pt-feature-icon"><i class="bi ${f.icon}" aria-hidden="true"></i></span>
            <div><strong>${esc(localized(f.title, state.lang))}</strong><span>${esc(localized(f.sub, state.lang))}</span></div>
          </div>`
          )
          .join("")}
      </div>
    </div>`
  );
}

function kpi(label, value, sub, icon, tone = "", isText = false) {
  return `
    <article class="pt-kpi">
      <div class="pt-kpi-top">
        <span class="pt-kpi-label">${esc(label)}</span>
        <span class="pt-kpi-icon ${tone}"><i class="bi ${icon}" aria-hidden="true"></i></span>
      </div>
      <strong class="pt-kpi-value ${isText ? "is-text" : ""}">${esc(value)}</strong>
      <p class="pt-kpi-sub">${esc(sub)}</p>
    </article>`;
}

const L = (pair) => localized(pair, state.lang);
const KP = {
  learned: { vi: ["Mô hình đã học", "Đánh dấu Đã thuộc ở màn hình 3D"], en: ["Models learned", "Marked as known in the 3D view"] },
  flash: { vi: ["Flashcard đã thuộc", "Thẻ ghi nhớ đã nắm vững"], en: ["Known flashcards", "Flashcards mastered"] },
  best: { vi: ["Điểm thi cao nhất", "Tính trên các lượt thi hợp lệ"], en: ["Best exam score", "Across valid attempts"] },
  proctor: { vi: ["Trạng thái giám sát", "Theo lượt thi thử gần nhất"], en: ["Proctor status", "From the latest mock exam"] },
  classes: { vi: ["Lớp phụ trách", "Tính theo lớp của sinh viên đã đăng ký"], en: ["Classes assigned", "From registered students' classes"] },
  openExam: { vi: ["Đề thi đang mở", "Đề thi thử 40 câu · 60 phút"], en: ["Open exam paper", "40-question mock · 60 min"] },
  attempts: { vi: ["Lượt sinh viên thi", "Số lượt thi thử đã nộp"], en: ["Student attempts", "Submitted mock exams"] },
  warnings: { vi: ["Cảnh báo thoát trang", "Lượt thi có hành vi rời trang"], en: ["Tab-switch alerts", "Attempts with leave events"] },
  systems: { vi: ["Hệ cơ quan đang mở", "Hiển thị cho người học"], en: ["Open body systems", "Visible to learners"] },
  models3d: { vi: ["Mô hình 3D tương tác", "Mở khóa đầy đủ khi đăng ký tài khoản"], en: ["Interactive 3D models", "Fully unlocked after registration"] },
  catalog: { vi: ["Chuyên đề / Học phần", "Danh mục hệ cơ quan Giải phẫu"], en: ["Topics / modules", "Anatomy body-system catalog"] },
  activeUsers: { vi: ["Tài khoản hoạt động", "Tài khoản thực đã đăng ký"], en: ["Active accounts", "Real registered accounts"] },
  adminUsers: { vi: ["Hệ cơ quan mở", "Trong tổng số {n} hệ"], en: ["Open systems", "Out of {n} systems"] },
};

function buildKpis() {
  const d = state.data;
  const en = state.lang === "en";
  const p = (o) => o[en ? "en" : "vi"];
  if (!d) return `<div class="pt-card"><p class="mb-0 small text-secondary">${esc(state.dataError ? T["kpi.error"][en ? "en" : "vi"] : T["kpi.loading"][en ? "en" : "vi"])}</p></div>`;

  const activeSystems = d.systems.filter((s) => s.status !== "archived").length;
  const activeUsers = d.users.filter((u) => u.status === "active").length;
  const uid = state.user?.id;
  let cards = [];

  if (state.view === "student") {
    const learned = d.markers.filter((m) => m.userId === uid && m.status === "memorized").length;
    const best = d.attempts
      .filter((a) => a.userId === uid && !a.flagged && a.status !== "flagged")
      .map((a) => Number(a.score || 0));
    const logs = readArray(INTEGRITY_KEY).filter((l) => l.userId === uid);
    let proctor = en ? "No mock exam yet" : "Chưa thi thử";
    let proctorSub = en ? "Start a mock exam to get proctored" : "Bắt đầu một bài thi thử để được giám sát";
    if (logs.length) {
      const last = logs[0];
      proctor = last.flagged
        ? en ? "Flagged" : "Bị gắn cờ"
        : last.violationCount > 0
        ? `${en ? "Alert" : "Cảnh báo"} ${last.violationCount}/3`
        : en ? "Safe" : "An toàn";
      proctorSub = p(KP.proctor)[1];
    }
    cards = [
      kpi(p(KP.learned)[0], `${learned}/${d.models.length}`, p(KP.learned)[1], "bi-box-seam-fill"),
      kpi(p(KP.flash)[0], `${readArray(FLASHCARD_KEY).length}/${d.flashcards.length}`, p(KP.flash)[1], "bi-card-text", "is-blue"),
      kpi(p(KP.best)[0], best.length ? `${Math.max(...best)}%` : en ? "None" : "Chưa có", p(KP.best)[1], "bi-trophy-fill", "is-amber", !best.length),
      kpi(p(KP.proctor)[0], proctor, proctorSub, "bi-shield-check", "is-purple", true),
    ];
  } else if (state.view === "lecturer") {
    const classes = new Set(d.users.filter((u) => u.role === "student" && u.className).map((u) => u.className));
    const examAttempts = d.attempts.filter((a) => a.mode === "exam").length;
    const warnLogs = readArray(INTEGRITY_KEY).filter((l) => l.flagged || l.violationCount > 0).length;
    cards = [
      kpi(p(KP.classes)[0], classes.size, p(KP.classes)[1], "bi-people-fill"),
      kpi(p(KP.openExam)[0], d.questions.length >= 40 ? 1 : 0, p(KP.openExam)[1], "bi-journal-check", "is-blue"),
      kpi(p(KP.attempts)[0], examAttempts, p(KP.attempts)[1], "bi-person-check-fill", "is-purple"),
      kpi(p(KP.warnings)[0], warnLogs, p(KP.warnings)[1], "bi-exclamation-triangle-fill", "is-amber"),
    ];
  } else if (state.view === "admin") {
    const online = d.status?.mode === "json-server";
    cards = [
      kpi(L({ vi: "Tổng tài khoản", en: "Total accounts" }), d.users.length, `${activeUsers} ${en ? "active" : "đang hoạt động"}`, "bi-people-fill"),
      kpi(L(KP.adminUsers), activeSystems, L({ vi: `Trong tổng số ${d.systems.length} hệ`, en: `Out of ${d.systems.length} systems` }).replace(/\{n\}/g, d.systems.length), "bi-diagram-3-fill", "is-blue"),
      kpi(L({ vi: "Mô hình WebGL trực tuyến", en: "Online WebGL models" }), d.models.length, en ? "Three.js interactive 3D" : "Three.js 3D tương tác", "bi-box-seam-fill", "is-purple"),
      kpi(
        L({ vi: "Trạng thái hệ thống", en: "System status" }),
        online ? (en ? "Online" : "Trực tuyến") : en ? "Offline (LocalStorage)" : "Offline (LocalStorage)",
        online ? "JSON Server 127.0.0.1:3000" : en ? "Using local data" : "Đang dùng dữ liệu cục bộ",
        "bi-hdd-network-fill", "is-amber", true
      ),
    ];
  } else {
    cards = [
      kpi(p(KP.systems)[0], activeSystems, p(KP.systems)[1], "bi-diagram-3-fill"),
      kpi(p(KP.models3d)[0], d.models.length, p(KP.models3d)[1], "bi-box-seam-fill", "is-blue"),
      kpi(p(KP.catalog)[0], d.systems.length, p(KP.catalog)[1], "bi-collection-fill", "is-purple"),
      kpi(p(KP.activeUsers)[0], activeUsers, p(KP.activeUsers)[1], "bi-people-fill", "is-amber"),
    ];
  }
  return `<div class="pt-kpi-grid pt-view-anim">${cards.join("")}</div>`;
}

/* KPI debounce + skip khi fingerprint không đổi */
let kpiTimer = null;
let lastKpiKey = "";
function scheduleKpi() {
  clearTimeout(kpiTimer);
  kpiTimer = setTimeout(() => {
    const key = kpiFingerprint();
    if (key === lastKpiKey && $("kpi-mount")?.innerHTML) return;
    lastKpiKey = key;
    writeMount("kpi-mount", buildKpis());
  }, KPI_DEBOUNCE_MS);
}

function accessTag(roleKey) {
  const unlocked = canAccessRole(roleKey);
  if (roleKey === "guest") {
    return `<span class="pt-access-tag is-free"><i class="bi bi-unlock-fill" aria-hidden="true"></i> ${t("tag.free")}</span>`;
  }
  if (unlocked) {
    return `<span class="pt-access-tag is-unlocked"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> ${t("tag.unlocked")}</span>`;
  }
  return `<span class="pt-access-tag"><i class="bi bi-lock-fill" aria-hidden="true"></i> ${t("tag.locked")}</span>`;
}

/** Role card render thẳng từ ROLE_SCREENS (portal-nav) — một nguồn sự thật */
function roleCard(roleKey) {
  const r = ROLE_SCREENS[roleKey];
  const unlocked = canAccessRole(roleKey);
  return `
    <article class="pt-card">
      <div class="pt-role-card-head">
        <span class="pt-role-card-icon"><i class="bi ${r.icon}" aria-hidden="true"></i></span>
        <div>
          <h3 class="pt-role-card-title">${esc(L(r.title))}</h3>
          <p class="pt-role-card-sub">${esc(L(r.sub))}</p>
        </div>
        ${accessTag(roleKey)}
      </div>
      <ul class="pt-link-list">
        ${r.items
          .map((item) => {
            const reqAttr = roleKey !== "guest" ? ` data-require-role="${esc(roleKey)}"` : "";
            const cls = unlocked ? "" : "is-locked";
            const trailIcon = unlocked ? "bi-arrow-right" : "bi-lock-fill";
            return `<li><a class="${cls}" href="${P}${item.file}"${reqAttr} data-focus-key="role:${roleKey}:${item.file}"><span>${esc(L(item.label))}</span><i class="bi ${trailIcon}" aria-hidden="true"></i></a></li>`;
          })
          .join("")}
      </ul>
    </article>`;
}

function renderShortcuts() {
  if (state.view === "home") {
    writeMount(
      "shortcuts-mount",
      `<div class="pt-view-block pt-view-anim">
        <h2 class="pt-section-title">${t("roles.homeTitle")}</h2>
        <p class="pt-section-sub">${t("roles.homeSub")}</p>
      </div>
      <div class="pt-role-cards">${["guest", "student", "lecturer", "admin"].map(roleCard).join("")}</div>`
    );
    return;
  }
  const lock =
    state.view === "guest"
      ? `<div class="pt-lock-note mb-3"><i class="bi bi-lock-fill" aria-hidden="true"></i><span>${t("guest.lockNote", { p: P })}</span></div>`
      : "";
  writeMount(
    "shortcuts-mount",
    `<div class="pt-view-block pt-view-anim">
      <h2 class="pt-section-title">${t("roles.viewTitle", { role: viewLabel(state.view) })}</h2>
      <p class="pt-section-sub">${t("roles.viewSub")}</p>
      ${lock}
    </div>
    <div class="pt-role-cards is-single">${roleCard(state.view)}</div>`
  );
}

function renderShared() {
  const authPills = [
    { file: "register.html", label: T["auth.registerLabel"], icon: "bi-person-plus", require: null },
    { file: "forgot-password.html", label: T["auth.forgotLabel"], icon: "bi-key", require: null },
    ...SHARED_MENU.map((item) => ({
      file: item.file,
      label: item.label,
      icon: item.icon,
      require: ["profile.html", "settings.html", "notifications.html"].includes(item.file) ? "auth" : null,
    })),
  ];
  const order = ["login.html", "register.html", "forgot-password.html", "profile.html", "settings.html", "notifications.html"];
  const byFile = Object.fromEntries(authPills.map((a) => [a.file, a]));
  writeMount(
    "shared-mount",
    order
      .map((file) => {
        const it = byFile[file];
        const locked = it.require && !canAccessRole(it.require);
        return `<a href="${P}${file}" class="pt-pill ${locked ? "is-locked" : ""}" ${it.require ? `data-require-role="${it.require}"` : ""} data-focus-key="pill:${file}"><i class="bi ${it.icon}" aria-hidden="true"></i> ${esc(L(it.label))}${locked ? ' <i class="bi bi-lock-fill" aria-hidden="true"></i>' : ""}</a>`;
      })
      .join("")
  );
}

function renderPortal() {
  if (navLang !== state.lang) {
    navLang = state.lang;
    renderNavTabs();
  } else {
    syncNavTabs();
  }
  renderNavAuth();
  renderHero();
  renderShortcuts();
  renderShared();
  applyLanguageStatic();
  document.documentElement.lang = state.lang;
  document.title =
    state.view === "home" ? T["title.home"][state.lang] : t("title.view", { role: viewLabel(state.view) });
  scheduleKpi();
}

/* ============================ State transitions ============================ */
function setAlert(message, warn = false) {
  $("portal-alert").innerHTML = message
    ? `<div class="pt-alert ${warn ? "is-warn" : ""}" role="status">${message}</div>`
    : "";
}

function persistView() {
  localStorage.setItem(PORTAL_VIEW_KEY, state.view);
  const roleView = state.view === "home" ? state.user?.role || "guest" : state.view;
  localStorage.setItem(ACTIVE_ROLE_KEY, sessionRoleFromView(roleView));
}

function viewFromHash() {
  const m = /^#\/(home|guest|student|lecturer|admin)(?:\?.*)?$/.exec(location.hash || "");
  return m ? m[1] : null;
}

function syncHash(push = true) {
  const target = `#/${state.view}`;
  if (location.hash === target) return;
  if (push) history.pushState({ view: state.view }, "", target);
  else history.replaceState({ view: state.view }, "", target);
}

function scrollTopSmooth() {
  window.scrollTo({ top: 0, behavior: REDUCED() ? "auto" : "smooth" });
}

/** Chuyển view tập trung duy nhất: guard quyền → state → hash/localStorage → render → alert */
function switchView(view, { push = true, allowPrompt = true } = {}) {
  const target = VIEWS.some((v) => v.key === view) ? view : "home";
  if (!canAccess(target)) {
    if (allowPrompt) promptRequiredRole(target);
    return false;
  }
  const changed = target !== state.view;
  state.view = target;
  persistView();
  syncHash(push);
  setAlert("");
  scheduleRender();
  if (changed) scrollTopSmooth();
  return true;
}

function promptRequiredRole(requiredRole) {
  const label = requiredRole === "auth" ? (state.lang === "en" ? "member" : "thành viên") : viewLabel(requiredRole);
  if (!state.user) {
    openLogin(t("prompt.noAccount", { role: label }));
    return;
  }
  openLogin(t("prompt.wrongRole", { have: state.user.roleLabel, need: label }));
}

/** Đăng nhập/đăng xuất ở tab-khác-trang-khác: trạng thái về lại theo phiên thực */
function onSessionGone(reason) {
  const hadView = state.view !== "home";
  state.user = null;
  state.view = "home";
  persistView();
  syncHash(false);
  scheduleRender();
  if (reason === "invalidAccount") setAlert(t("alert.invalidAccount"), true);
  else if (reason === "expired") setAlert(t("alert.expired"), true);
  else if (hadView) setAlert("");
}

function onSessionArrived(user) {
  state.user = user;
  // Đăng nhập ở tab/khác trang → vào thẳng không gian vai trò thật của tài khoản
  state.view = user.role;
  persistView();
  syncHash(false);
  setAlert(t("alert.loginOk", { role: user.roleLabel, name: user.name }));
  scheduleRender();
  refreshData();
}

function handleSessionSync() {
  const session = readSession();
  const same =
    (!session && !state.user) ||
    (session && state.user && session.id === state.user.id && session.role === state.user.role);
  if (same) return;
  if (!session && state.user) onSessionGone("expired");
  else if (session) onSessionArrived(session);
}

/* ============================ Điều hướng & phiên ============================ */
function completeLogin(user) {
  const internalRole = user.role === "lecturer" ? "teacher" : user.role;
  setCurrentUser({
    id: user.id,
    name: user.name,
    fullName: user.name,
    email: user.email,
    role: internalRole,
    roleLabel: viewLabel(user.role),
    authProvider: user.authProvider,
    sessionVersion: user.sessionVersion,
    status: "active",
  }, { remember: internalRole !== "admin" }); // Keep quick admin login isolated from stale tabs.
  state.user = readSession();
  closeLogin();
  switchView(state.user.role, { push: true, allowPrompt: false });
  setAlert(t("alert.loginOk", { role: state.user.roleLabel, name: state.user.name }));
  refreshData();
}

function logout() {
  clearCurrentUser();
  state.user = null;
  switchView("home");
  setAlert(t("alert.logout"));
  refreshData();
}

/* ============================ Modal đăng nhập ============================ */
function setPasswordVisible(visible) {
  const button = $("login-reveal");
  $("login-password").type = visible ? "text" : "password";
  button.querySelector("i").className = visible ? "bi bi-eye-slash" : "bi bi-eye";
  button.dataset.i18nAria = visible ? "modal.hidePassword" : "modal.showPassword";
  button.setAttribute("aria-label", t(button.dataset.i18nAria));
}

function openLogin(hintText = "") {
  const modal = $("login-modal");
  const hintEl = $("login-hint");
  $("login-error").hidden = true;
  $("login-email").value = "";
  $("login-password").value = "";
  setPasswordVisible(false);

  if (hintEl) {
    hintEl.textContent = hintText;
    hintEl.hidden = !hintText;
  }

  modal.hidden = false;
  $("login-email").focus();
}

function closeLogin() {
  $("login-modal").hidden = true;
}

function showLoginError(msg) {
  const el = $("login-error");
  el.innerHTML = msg;
  el.hidden = false;
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  $("login-error").hidden = true;

  const email = $("login-email").value.trim().toLowerCase();
  const password = $("login-password").value;

  const emailErr = validateEmail(email);
  if (emailErr) {
    showLoginError(emailErr);
    $("login-email").focus();
    return;
  }

  const passErr = validatePassword(password, 6);
  if (passErr) {
    showLoginError(passErr);
    $("login-password").focus();
    return;
  }

  const btn = $("btn-submit-login");
  btn.disabled = true;
  try {
    const found = await api.login(email, password);
    if (!found) {
      showLoginError(t("login.wrongPass"));
      return;
    }

    const realRole = viewFromRole(found.role) || "student";
    completeLogin({
      id: found.id,
      sessionVersion: found.sessionVersion,
      name: found.fullName || found.name,
      email: found.email,
      role: realRole,
    });
  } catch (err) {
    showLoginError(t("login.connError", { msg: err.message }));
  } finally {
    btn.disabled = false;
  }
}

/* ============================ i18n tĩnh (modal/footer) ============================ */
function applyLanguageStatic() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const v = localized(T[el.dataset.i18n], state.lang);
    if (v) el.innerHTML = v;
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    const v = localized(T[el.dataset.i18nPh], state.lang);
    if (v) el.setAttribute("placeholder", v);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const v = localized(T[el.dataset.i18nTitle], state.lang);
    if (v) el.setAttribute("title", v);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const v = localized(T[el.dataset.i18nAria], state.lang);
    if (v) el.setAttribute("aria-label", v);
  });
}

/* ============================ Sự kiện ============================ */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const gatedLink = e.target.closest("[data-require-role]");
    if (gatedLink) {
      const req = gatedLink.getAttribute("data-require-role");
      if (!canAccessRole(req)) {
        e.preventDefault();
        promptRequiredRole(req);
        return;
      }
      // Sắp rời sang trang con: ghi lại view + role để Tab này quay về khôi phục
      persistView();
    }

    const viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      e.preventDefault();
      switchView(viewBtn.dataset.view);
      return;
    }

    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    if (actionBtn.dataset.action === "login") openLogin();
    if (actionBtn.dataset.action === "logout") logout();
  });

  // tablist: trái/phải/home/end di chuyển focus, Enter/Space kích hoạt (manual activation)
  $("pt-nav-center").addEventListener("keydown", (e) => {
    const tabs = [...document.querySelectorAll("#pt-nav-center .pt-nav-item")];
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    let next = null;
    if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
    else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
    else if (e.key === "Home") next = tabs[0];
    else if (e.key === "End") next = tabs[tabs.length - 1];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  });

  $("login-form").addEventListener("submit", handleLoginSubmit);
  $("login-reveal").addEventListener("click", () => {
    setPasswordVisible($("login-password").type === "password");
  });
  $("btn-close-login").addEventListener("click", closeLogin);
  $("btn-cancel-login").addEventListener("click", closeLogin);
  $("btn-continue-guest")?.addEventListener("click", () => {
    closeLogin();
    switchView("guest");
    setAlert(t("alert.guest"));
  });

  $("login-modal").addEventListener("click", (e) => {
    if (e.target === $("login-modal")) closeLogin();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("login-modal").hidden) closeLogin();
  });

  // Back/forward: hashchange khôi phục view, vẫn chặn view quá quyền
  window.addEventListener("hashchange", () => {
    const v = viewFromHash() || "home";
    if (v === state.view) return;
    if (canAccess(v)) {
      state.view = v;
      persistView();
      setAlert("");
      scheduleRender();
      scrollTopSmooth();
    } else {
      syncHash(false);
      setAlert(t("alert.blockedView", { role: viewLabel(v) }), true);
      promptRequiredRole(v);
    }
  });

  // Đồng bộ THẬT giữa tab: storage event cho session/theme/lang
  window.addEventListener("storage", (e) => {
    if (e.key === SESSION_KEY || e.key === null) {
      handleSessionSync();
    } else if (e.key === THEME_KEY) {
      applyStoredTheme();
    } else if (e.key === LANG_KEY) {
      const lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "vi";
      if (lang !== state.lang) {
        state.lang = lang;
        state.user = state.user ? { ...state.user, roleLabel: viewLabel(state.user.role) } : null;
        lastKpiKey = "";
        scheduleRender();
      }
    }
  });

  // Quay lại tab: đọc lại phiên + làm mới dữ liệu cũ sau 45s
  const resync = () => {
    handleSessionSync();
    applyStoredTheme();
    const lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "vi";
    if (lang !== state.lang) {
      state.lang = lang;
      lastKpiKey = "";
      scheduleRender();
    }
    if (!state.data || Date.now() - state.dataAt > DATA_STALE_MS) refreshData();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resync();
  });
  window.addEventListener("pageshow", resync);

  // Giữ vị trí cuộn khi sang trang con rồi quay lại (F5 cũng khôi phục)
  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(PORTAL_SCROLL_KEY, String(Math.round(window.scrollY)));
  });
}

/* ============================ Boot ============================ */
function resolveInitialView() {
  const hashView = viewFromHash();
  const saved = localStorage.getItem(PORTAL_VIEW_KEY);
  const wanted = hashView || saved || state.user?.role || "home";
  if (canAccess(wanted)) return wanted;
  state._blockedView = wanted;
  return state.user?.role || "home";
}

document.addEventListener("DOMContentLoaded", async () => {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  bindEvents();
  bindAuthConfigTriggers();

  renderSocialAuthButtons($("portal-social-auth-slot"), {
    compact: true,
    onSuccess: (socialUser, info) => {
      const realRole = viewFromRole(socialUser.role) || "student";
      completeLogin({
        id: socialUser.id,
        sessionVersion: socialUser.sessionVersion,
        name: socialUser.fullName || socialUser.name,
        email: socialUser.email,
        authProvider: info.provider.key,
        role: realRole,
      });
    },
    onError: (msg) => {
      showLoginError(esc(msg));
    },
  });

  state.user = readSession();
  applyLanguageStatic();
  renderNavTabs();

  state.view = resolveInitialView();
  persistView();
  syncHash(false);
  renderPortal();

  try {
    await loadData();
  } catch (err) {
    state.dataError = true;
    setAlert(t("alert.dataError", { msg: err.message }), true);
  }
  scheduleRender();

  if (state._blockedView) {
    setAlert(t("alert.blockedView", { role: viewLabel(state._blockedView) }), true);
    promptRequiredRole(state._blockedView);
  }

  const savedScroll = Number(sessionStorage.getItem(PORTAL_SCROLL_KEY) || "0");
  sessionStorage.removeItem(PORTAL_SCROLL_KEY);
  if (savedScroll > 0) {
    requestAnimationFrame(() => window.scrollTo(0, savedScroll));
  }
});
