/**
 * AnatomAR — Trang chủ & điều hướng theo vai trò (index.html)
 * - Phiên đăng nhập lưu ở localStorage khóa `anatomar_auth_user`
 * - Sau khi đăng nhập: tự chuyển đúng giao diện trang chủ của vai trò, khôi phục khi F5
 * - Các chỉ số KPI lấy từ Mock API / localStorage thực tế
 */
import { api } from "../api.js";
import { clearCurrentUser, getCurrentUser, setCurrentUser } from "./auth.js";

const INTEGRITY_KEY = "anatomar_exam_integrity_logs";
const FLASHCARD_KEY = "anatomar_flashcard_known";

const ROLE_LABELS = {
  guest: "Khách",
  student: "Sinh viên",
  lecturer: "Giảng viên",
  admin: "Quản trị viên",
};

// Tài khoản mẫu chọn nhanh (chỉ tồn tại trong phiên, không ghi vào db.json)
const SAMPLE_ACCOUNTS = {
  guest: { id: "demo-guest", name: "Khách tham quan", email: "" },
  student: { id: "demo-student", name: "Nguyễn Minh Anh", email: "minhanh.sv@anatomar.edu.vn" },
  lecturer: { id: "demo-lecturer", name: "TS. Phạm Văn Hùng", email: "hung.gv@anatomar.edu.vn" },
  admin: { id: "demo-admin", name: "Quản trị viên AnatomAR", email: "admin@anatomar.edu.vn" },
};

const P = "./pages/";

const ROLE_SCREENS = {
  guest: {
    icon: "bi-compass",
    title: "Vai trò Khách",
    sub: "Khám phá tự do, không lưu điểm",
    links: [
      ["Hệ cơ quan tổng quan", "visitor-systems-overview.html"],
      ["Mô hình mẫu (Tim, Xương)", "visitor-organ-preview.html"],
      ["Đề xuất chủ đề học tập", "visitor-topic-suggestion.html"],
    ],
  },
  student: {
    icon: "bi-mortarboard",
    title: "Vai trò Sinh viên",
    sub: "Học tập trực quan & thi thử",
    links: [
      ["Bảng điều khiển học tập", "student-dashboard.html"],
      ["Học theo hệ (SVG tương tác)", "student-system-view.html"],
      ["Mô hình cơ quan 3D", "student-organ-model.html"],
      ["Trắc nghiệm & Thi thử", "student-memory-quiz.html"],
      ["Thẻ ghi nhớ (Flashcards)", "student-flashcards.html"],
    ],
  },
  lecturer: {
    icon: "bi-easel2",
    title: "Vai trò Giảng viên",
    sub: "Soạn học liệu & theo dõi sinh viên",
    links: [
      ["Bảng điều khiển Giảng viên", "teacher-dashboard.html"],
      ["Quản lý mô hình giải phẫu", "teacher-anatomy-manage.html"],
      ["Soạn câu hỏi trắc nghiệm", "teacher-quiz-builder.html"],
      ["Theo dõi tiến độ sinh viên", "teacher-student-progress.html"],
      ["Dựng học liệu SVG", "teacher-visual-builder.html"],
    ],
  },
  admin: {
    icon: "bi-shield-lock",
    title: "Vai trò Quản trị viên",
    sub: "Quản trị hệ thống & dữ liệu",
    links: [
      ["Bảng điều khiển Quản trị", "admin-dashboard.html"],
      ["Quản lý người dùng & Phân quyền", "admin-user-management.html"],
      ["Cấu hình hệ cơ quan", "admin-body-system-config.html"],
    ],
  },
};

const FEATURES_DEFAULT = [
  ["bi-heart-pulse-fill", "5 Mô hình 3D siêu thực", "Tim, Phổi, Não bộ, Dạ dày, Lồng ngực"],
  ["bi-shield-check", "Thi thử 40 câu · 60 phút", "Chống thoát trang & Báo cáo trung thực"],
  ["bi-speedometer2", "Quản trị thời gian thực", "KPI, biểu đồ, phân quyền & cấu hình hệ"],
];

const HERO_CONFIG = {
  home: {
    badges: ["CSE122 · BTL-17", "Three.js 3D WebGL · 4 Vai trò"],
    title: () => "AnatomAR — Giải phẫu cơ thể người trực quan 3D",
    desc: () =>
      "Nền tảng hỗ trợ giảng dạy và học tập môn Giải phẫu học tương tác: 5 mô hình cơ quan 3D siêu thực, học theo hệ cơ quan, ôn luyện bằng flashcard và thi thử có giám sát tính trung thực.",
    ctas: [
      { label: "Khám phá Mô hình 3D", icon: "bi-box", href: P + "student-organ-model.html", primary: true },
      { label: "Luyện tập & Thi thử", icon: "bi-patch-check", href: P + "student-memory-quiz.html" },
      { label: "Xem bản Khách", icon: "bi-compass", view: "guest" },
    ],
    features: FEATURES_DEFAULT,
  },
  guest: {
    badges: ["Chế độ Khách", "Xem thử · Không lưu điểm"],
    title: () => "AnatomAR — Trang chủ Khách tham quan",
    desc: () =>
      "Giới thiệu AnatomAR và xem thử mô hình 3D cơ bản. Đăng nhập để học đầy đủ, ôn luyện flashcard và lưu điểm thi thử.",
    ctas: [
      { label: "Xem thử mô hình 3D", icon: "bi-box", href: P + "visitor-organ-preview.html", primary: true },
      { label: "Khám phá hệ cơ quan", icon: "bi-diagram-3", href: P + "visitor-systems-overview.html" },
      { label: "Đăng nhập để lưu điểm", icon: "bi-box-arrow-in-right", action: "login" },
    ],
    features: [
      ["bi-box", "Xem thử mô hình 3D cơ bản", "Tim và Khung xương lồng ngực"],
      ["bi-lock", "Khóa lưu điểm thi thử", "Cần đăng nhập Sinh viên để lưu kết quả"],
      ["bi-lightbulb", "Đề xuất chủ đề", "Gửi chủ đề bạn muốn học thêm"],
    ],
  },
  student: {
    badges: ["Sinh viên", "Không gian học tập AnatomAR"],
    title: (u) => `AnatomAR — Trang chủ Sinh viên · ${u.name}`,
    desc: () =>
      "Tiếp tục hành trình học Giải phẫu: ôn lại mô hình 3D, luyện flashcard và sẵn sàng cho bài thi thử 40 câu có giám sát.",
    ctas: [
      { label: "Tiếp tục học 3D", icon: "bi-box", href: P + "student-organ-model.html", primary: true },
      { label: "Ôn tập Flashcard", icon: "bi-card-text", href: P + "student-flashcards.html" },
      { label: "Vào phòng thi thử 40 câu", icon: "bi-stopwatch", href: P + "student-memory-quiz.html" },
    ],
    features: FEATURES_DEFAULT,
  },
  lecturer: {
    badges: ["Giảng viên", "Không gian giảng dạy AnatomAR"],
    title: (u) => `AnatomAR — Trang chủ Giảng viên · ${u.name}`,
    desc: () =>
      "Quản lý bài giảng 3D, xây dựng ngân hàng đề thi và theo dõi báo cáo giám sát tính trung thực của sinh viên.",
    ctas: [
      { label: "Quản lý bài giảng 3D", icon: "bi-box", href: P + "teacher-anatomy-manage.html", primary: true },
      { label: "Ngân hàng đề thi", icon: "bi-journal-check", href: P + "teacher-quiz-builder.html" },
      { label: "Báo cáo giám sát thi", icon: "bi-shield-check", href: P + "teacher-student-progress.html" },
    ],
    features: [
      ["bi-box", "Quản lý bài giảng 3D", "Mô hình cơ quan & học liệu SVG"],
      ["bi-journal-check", "Ngân hàng đề thi", "Soạn và quản lý câu hỏi trắc nghiệm"],
      ["bi-shield-check", "Giám sát thi thử", "Cảnh báo thoát trang theo thời gian thực"],
    ],
  },
  admin: {
    badges: ["Quản trị viên", "Không gian quản trị AnatomAR"],
    title: (u) => `AnatomAR — Trang chủ Quản trị · ${u.name}`,
    desc: () =>
      "Điều hành toàn hệ thống: phân quyền người dùng, cấu hình hệ cơ quan & mô hình 3D, theo dõi nhật ký và biểu đồ vận hành.",
    ctas: [
      { label: "Quản lý người dùng & Phân quyền", icon: "bi-people", href: P + "admin-user-management.html", primary: true },
      { label: "Cấu hình mô hình 3D", icon: "bi-diagram-3", href: P + "admin-body-system-config.html" },
      { label: "Nhật ký & Biểu đồ hệ thống", icon: "bi-bar-chart", href: P + "admin-dashboard.html" },
    ],
    features: FEATURES_DEFAULT,
  },
};

const state = {
  view: "home",
  user: null,
  data: null,
};

const $ = (id) => document.getElementById(id);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Chuẩn hóa vai trò lưu trong phiên về 4 khóa: guest | student | lecturer | admin */
function normalizeRole(role) {
  if (role === "teacher") return "lecturer";
  if (role === "visitor") return "guest";
  return ROLE_LABELS[role] ? role : null;
}

function readSession() {
  const u = getCurrentUser();
  if (!u) return null;
  const role = normalizeRole(u.role);
  if (!role) return null;
  return {
    id: u.id,
    name: u.name || u.fullName || "Người dùng",
    role,
    roleLabel: u.roleLabel || ROLE_LABELS[role],
  };
}

/* ---------------- Dữ liệu thực tế ---------------- */
async function loadData() {
  const [status, systems, organs, models, users, attempts, markers, flashcards, questions] = await Promise.all([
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
  state.data = { status, systems, organs, models, users, attempts, markers, flashcards, questions };
}

function readIntegrityLogs() {
  try {
    const arr = JSON.parse(localStorage.getItem(INTEGRITY_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function readKnownFlashcards() {
  try {
    const arr = JSON.parse(localStorage.getItem(FLASHCARD_KEY) || "[]");
    return Array.isArray(arr) ? arr.length : 0;
  } catch {
    return 0;
  }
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

function buildKpis(view) {
  const d = state.data;
  if (!d) return "";
  const activeSystems = d.systems.filter((s) => s.status !== "archived").length;
  const activeUsers = d.users.filter((u) => u.status === "active").length;
  const uid = state.user?.id;

  if (view === "student") {
    const learned = d.markers.filter((m) => m.userId === uid && m.status === "memorized").length;
    const best = d.attempts.filter((a) => a.userId === uid && !a.flagged && a.status !== "flagged").map((a) => Number(a.score || 0));
    const logs = readIntegrityLogs().filter((l) => l.userId === uid);
    let proctor = "Chưa thi thử";
    let proctorSub = "Bắt đầu một bài thi thử để được giám sát";
    if (logs.length) {
      const last = logs[0];
      proctor = last.flagged ? "Bị gắn cờ" : last.violationCount > 0 ? `Cảnh báo ${last.violationCount}/3` : "An toàn";
      proctorSub = "Theo lượt thi thử gần nhất";
    }
    return [
      kpi("Mô hình đã học", `${learned}/${d.models.length}`, "Đánh dấu Đã thuộc ở màn hình 3D", "bi-box-seam-fill"),
      kpi("Flashcard đã thuộc", `${readKnownFlashcards()}/${d.flashcards.length}`, "Thẻ ghi nhớ đã nắm vững", "bi-card-text", "is-blue"),
      kpi("Điểm thi cao nhất", best.length ? `${Math.max(...best)}%` : "Chưa có", "Tính trên các lượt thi hợp lệ", "bi-trophy-fill", "is-amber", !best.length),
      kpi("Trạng thái giám sát", proctor, proctorSub, "bi-shield-check", "is-purple", true),
    ].join("");
  }

  if (view === "lecturer") {
    const classes = new Set(d.users.filter((u) => u.role === "student" && u.className).map((u) => u.className));
    const examAttempts = d.attempts.filter((a) => a.mode === "exam").length;
    const warnLogs = readIntegrityLogs().filter((l) => l.flagged || l.violationCount > 0).length;
    return [
      kpi("Lớp phụ trách", classes.size, "Tính theo lớp của sinh viên đã đăng ký", "bi-people-fill"),
      kpi("Đề thi đang mở", d.questions.length >= 40 ? 1 : 0, "Đề thi thử 40 câu · 60 phút", "bi-journal-check", "is-blue"),
      kpi("Lượt sinh viên thi", examAttempts, "Số lượt thi thử đã nộp", "bi-person-check-fill", "is-purple"),
      kpi("Cảnh báo thoát trang", warnLogs, "Lượt thi có hành vi rời trang", "bi-exclamation-triangle-fill", "is-amber"),
    ].join("");
  }

  if (view === "admin") {
    const online = d.status?.mode === "json-server";
    return [
      kpi("Tổng tài khoản", d.users.length, `${activeUsers} đang hoạt động`, "bi-people-fill"),
      kpi("Hệ cơ quan mở", activeSystems, `Trong tổng số ${d.systems.length} hệ`, "bi-diagram-3-fill", "is-blue"),
      kpi("Mô hình WebGL trực tuyến", d.models.length, "Three.js 3D tương tác", "bi-box-seam-fill", "is-purple"),
      kpi("Trạng thái hệ thống", online ? "Trực tuyến" : "Offline (LocalStorage)", online ? "JSON Server localhost:3000" : "Đang dùng dữ liệu cục bộ", "bi-hdd-network-fill", "is-amber", true),
    ].join("");
  }

  // home & guest
  return [
    kpi("Hệ cơ quan đang mở", activeSystems, "Hiển thị cho người học", "bi-diagram-3-fill"),
    kpi("Mô hình 3D tương tác", d.models.length, "Three.js 3D WebGL siêu thực", "bi-box-seam-fill", "is-blue"),
    kpi("Chuyên đề / Học phần", d.systems.length, "Danh mục hệ cơ quan Giải phẫu", "bi-collection-fill", "is-purple"),
    kpi("Tài khoản hoạt động", activeUsers, "Đồng bộ từ Mock API", "bi-people-fill", "is-amber"),
  ].join("");
}

/* ---------------- Render ---------------- */
function renderNavAuth() {
  const slot = $("nav-auth-slot");
  if (!state.user) {
    slot.innerHTML = `
      <a href="./pages/register.html" class="pt-btn pt-btn-outline">Đăng ký</a>
      <button type="button" class="pt-btn pt-btn-primary" data-action="login">Đăng nhập</button>`;
  } else {
    slot.innerHTML = `
      <span class="pt-user-chip">
        <span class="pt-user-name">${esc(state.user.name)}</span>
        <span class="pt-role-badge">${esc(state.user.roleLabel)}</span>
      </span>
      <button type="button" class="pt-btn pt-btn-outline" data-action="logout"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Đăng xuất</button>`;
  }
}

function renderNavActive() {
  document.querySelectorAll(".pt-nav-item").forEach((btn) => {
    const active = btn.dataset.view === state.view;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}

function renderHero() {
  const cfg = HERO_CONFIG[state.view] || HERO_CONFIG.home;
  const user = state.user || { name: "" };
  const ctas = cfg.ctas
    .map((c) => {
      const cls = c.primary ? "pt-cta pt-cta-primary" : "pt-cta pt-cta-glass";
      const inner = `<i class="bi ${c.icon}" aria-hidden="true"></i> ${esc(c.label)}`;
      if (c.href) return `<a class="${cls}" href="${c.href}">${inner}</a>`;
      if (c.view) return `<button type="button" class="${cls}" data-view="${c.view}">${inner}</button>`;
      return `<button type="button" class="${cls}" data-action="${c.action}">${inner}</button>`;
    })
    .join("");

  $("hero-mount").innerHTML = `
    <div class="pt-hero">
      <div>
        <div class="pt-hero-badges">
          ${cfg.badges.map((b) => `<span class="pt-hero-badge">${esc(b)}</span>`).join("")}
        </div>
        <h1 class="pt-hero-title">${esc(cfg.title(user))}</h1>
        <p class="pt-hero-desc">${esc(cfg.desc(user))}</p>
        <div class="pt-hero-actions">${ctas}</div>
      </div>
      <div class="pt-hero-features">
        ${cfg.features
          .map(
            ([icon, title, sub]) => `
          <div class="pt-feature">
            <span class="pt-feature-icon"><i class="bi ${icon}" aria-hidden="true"></i></span>
            <div><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
          </div>`
          )
          .join("")}
      </div>
    </div>`;
}

function renderKpiMount() {
  const html = buildKpis(state.view);
  $("kpi-mount").innerHTML = html
    ? `<div class="pt-kpi-grid">${html}</div>`
    : `<div class="pt-card"><p class="mb-0 small text-secondary">Đang tải số liệu thực tế...</p></div>`;
}

function roleCard(roleKey) {
  const r = ROLE_SCREENS[roleKey];
  return `
    <article class="pt-card">
      <div class="pt-role-card-head">
        <span class="pt-role-card-icon"><i class="bi ${r.icon}" aria-hidden="true"></i></span>
        <div><h3 class="pt-role-card-title">${esc(r.title)}</h3><p class="pt-role-card-sub">${esc(r.sub)}</p></div>
      </div>
      <ul class="pt-link-list">
        ${r.links.map(([label, file]) => `<li><a href="${P + file}"><span>${esc(label)}</span><i class="bi bi-arrow-right" aria-hidden="true"></i></a></li>`).join("")}
      </ul>
    </article>`;
}

function renderShortcuts() {
  const mount = $("shortcuts-mount");
  if (state.view === "home") {
    mount.innerHTML = `
      <h2 class="pt-section-title">Không gian làm việc theo 4 vai trò</h2>
      <p class="pt-section-sub">Chọn vai trò để truy cập nhanh vào đúng nhóm màn hình chức năng.</p>
      <div class="pt-role-cards">${["guest", "student", "lecturer", "admin"].map(roleCard).join("")}</div>`;
    return;
  }

  const lock =
    state.view === "guest"
      ? `<div class="pt-lock-note mb-3"><i class="bi bi-lock-fill" aria-hidden="true"></i><span>Chế độ Khách <strong>không lưu điểm thi thử</strong>. Hãy đăng nhập vai trò Sinh viên để lưu kết quả và tiến độ học.</span></div>`
      : "";
  mount.innerHTML = `
    <h2 class="pt-section-title">Màn hình của ${esc(ROLE_LABELS[state.view])}</h2>
    <p class="pt-section-sub">Lối tắt đến các chức năng chính theo vai trò hiện tại.</p>
    ${lock}
    <div class="pt-role-cards is-single">${roleCard(state.view)}</div>`;
}

function renderAll() {
  renderNavAuth();
  renderNavActive();
  renderHero();
  renderKpiMount();
  renderShortcuts();
  document.title =
    state.view === "home"
      ? "AnatomAR — Giải phẫu cơ thể người trực quan 3D"
      : `AnatomAR — Trang chủ ${ROLE_LABELS[state.view]}`;
}

/* ---------------- Điều hướng & phiên ---------------- */
function setAlert(message, warn = false) {
  $("portal-alert").innerHTML = message ? `<div class="pt-alert ${warn ? "is-warn" : ""}" role="status">${message}</div>` : "";
}

function goView(view) {
  setAlert("");
  if (view === "home" || view === "guest") {
    state.view = view;
  } else if (state.user && state.user.role === view) {
    state.view = view;
  } else {
    // Cần đăng nhập đúng vai trò để vào trang chủ vai trò đó
    openLogin(view);
    return;
  }
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function completeLogin(user) {
  setCurrentUser({ id: user.id, name: user.name, email: user.email, role: user.role, roleLabel: ROLE_LABELS[user.role], status: "active" });
  state.user = readSession();
  state.view = state.user.role; // chuyển thẳng tới trang chủ đúng vai trò
  closeLogin();
  renderAll();
  setAlert(`Đăng nhập thành công với vai trò <strong>${esc(state.user.roleLabel)}</strong>. Chào mừng <strong>${esc(state.user.name)}</strong> đến AnatomAR!`);
  window.scrollTo({ top: 0, behavior: "smooth" });
  loadData().then(renderKpiMount).catch(() => {});
}

function logout() {
  clearCurrentUser();
  state.user = null;
  state.view = "home";
  renderAll();
  setAlert("Bạn đã đăng xuất khỏi AnatomAR.");
}

/* ---------------- Modal đăng nhập ---------------- */
function openLogin(roleKey) {
  const modal = $("login-modal");
  $("login-error").hidden = true;
  $("login-email").value = "";
  $("login-password").value = "";
  const target = ROLE_LABELS[roleKey] ? roleKey : "student";
  const radio = document.querySelector(`input[name="loginRole"][value="${target}"]`);
  if (radio) radio.checked = true;
  modal.hidden = false;
  $("login-email").focus();
}

function closeLogin() {
  $("login-modal").hidden = true;
}

function showLoginError(msg) {
  const el = $("login-error");
  el.textContent = msg;
  el.hidden = false;
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const role = document.querySelector('input[name="loginRole"]:checked')?.value || "student";
  const email = $("login-email").value.trim().toLowerCase();
  const password = $("login-password").value;

  if (!email) {
    completeLogin({ ...SAMPLE_ACCOUNTS[role], role });
    return;
  }

  const btn = $("btn-submit-login");
  btn.disabled = true;
  try {
    const users = await api.list("users");
    const found = users.find((u) => (u.email || "").toLowerCase() === email);
    if (!found) return showLoginError("Không tìm thấy tài khoản với email này. Hãy đăng ký hoặc chọn tài khoản mẫu.");
    if (found.status !== "active") return showLoginError("Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ Quản trị viên.");
    if (!found.password || found.password !== password) return showLoginError("Mật khẩu không đúng hoặc tài khoản chưa đặt mật khẩu.");
    const realRole = normalizeRole(found.role) || "student";
    completeLogin({ id: found.id, name: found.fullName, email: found.email, role: realRole });
  } catch (err) {
    showLoginError(`Không thể đăng nhập lúc này: ${err.message}`);
  } finally {
    btn.disabled = false;
  }
}

/* ---------------- Khởi tạo ---------------- */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      e.preventDefault();
      goView(viewBtn.dataset.view);
      return;
    }
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    if (actionBtn.dataset.action === "login") openLogin(state.view === "home" ? "student" : state.view);
    if (actionBtn.dataset.action === "logout") logout();
  });

  $("login-form").addEventListener("submit", handleLoginSubmit);
  $("btn-close-login").addEventListener("click", closeLogin);
  $("btn-cancel-login").addEventListener("click", closeLogin);
  $("login-modal").addEventListener("click", (e) => {
    if (e.target === $("login-modal")) closeLogin();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("login-modal").hidden) closeLogin();
  });

  document.querySelectorAll("[data-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const role = btn.dataset.quick;
      completeLogin({ ...SAMPLE_ACCOUNTS[role], role });
    });
  });

  window.addEventListener("focus", () => {
    // Đồng bộ lại số liệu thực tế & phiên khi quay lại tab
    const session = readSession();
    if (!session && state.user) {
      state.user = null;
      state.view = "home";
    }
    loadData().then(renderAll).catch(() => {});
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();

  // Khôi phục phiên (F5): vào thẳng trang chủ đúng vai trò
  state.user = readSession();
  state.view = state.user ? state.user.role : "home";
  renderAll();

  try {
    await loadData();
  } catch (err) {
    setAlert(`Không thể tải số liệu thực tế: ${esc(err.message)}`, true);
  }
  renderAll();
});
