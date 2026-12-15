/**
 * AnatomAR — Trang chủ & điều hướng phân quyền thực tế (index.html)
 * - KHÔNG có tài khoản mẫu: bắt buộc đăng ký / đăng nhập tài khoản thật trong db.json
 * - Người chưa đăng nhập chỉ xem được Trang chủ giới thiệu hoặc chế độ Khách (xem giới hạn)
 * - Phiên đăng nhập lưu tại localStorage khóa `anatomar_auth_user`, tự khôi phục khi F5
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
import "../theme-boot.js";

const INTEGRITY_KEY = "anatomar_exam_integrity_logs";
const FLASHCARD_KEY = "anatomar_flashcard_known";

const ROLE_LABELS = {
  guest: "Khách",
  student: "Sinh viên",
  lecturer: "Giảng viên",
  admin: "Quản trị viên",
};

const P = "./pages/";

const ROLE_SCREENS = {
  guest: {
    icon: "bi-compass",
    title: "Vai trò Khách (Xem giới hạn)",
    sub: "Khám phá cơ bản · Không cần đăng ký · Không lưu điểm",
    links: [
      ["Hệ cơ quan tổng quan (Giới hạn)", "visitor-systems-overview.html"],
      ["Xem thử mô hình mẫu cơ bản", "visitor-organ-preview.html"],
      ["Gửi đề xuất chủ đề học tập", "visitor-topic-suggestion.html"],
    ],
  },
  student: {
    icon: "bi-mortarboard",
    title: "Vai trò Sinh viên",
    sub: "Yêu cầu tài khoản Sinh viên đã đăng ký",
    links: [
      ["Bảng điều khiển học tập", "student-dashboard.html"],
      ["Học theo hệ (SVG tương tác)", "student-system-view.html"],
      ["Mô hình cơ quan 3D đầy đủ (5 hệ)", "student-organ-model.html"],
      ["Trắc nghiệm & Thi thử 40 câu", "student-memory-quiz.html"],
      ["Thẻ ghi nhớ (Flashcards)", "student-flashcards.html"],
    ],
  },
  lecturer: {
    icon: "bi-easel2",
    title: "Vai trò Giảng viên",
    sub: "Yêu cầu tài khoản Giảng viên đã đăng ký",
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
    sub: "Yêu cầu tài khoản Quản trị hệ thống",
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
      { label: "Khám phá Mô hình 3D", icon: "bi-box", href: P + "student-organ-model.html", requireRole: "student", primary: true },
      { label: "Luyện tập & Thi thử", icon: "bi-patch-check", href: P + "student-memory-quiz.html", requireRole: "student" },
      { label: "Xem bản Khách (Giới hạn)", icon: "bi-compass", view: "guest" },
    ],
    features: FEATURES_DEFAULT,
  },
  guest: {
    badges: ["Tài khoản Khách", "Xem giới hạn · Không lưu điểm"],
    title: () => "AnatomAR — Chế độ Khách (Xem giới hạn)",
    desc: () =>
      "Bạn đang xem bản giới hạn dành cho Khách: chỉ xem tổng quan hệ cơ quan và mô hình mẫu cơ bản, không mở khóa kho 5 mô hình 3D chuyên sâu và không làm bài / lưu điểm thi thử. Hãy đăng ký tài khoản để mở khóa toàn bộ.",
    ctas: [
      { label: "Xem thử mô hình mẫu", icon: "bi-box", href: P + "visitor-organ-preview.html", primary: true },
      { label: "Tổng quan hệ cơ quan", icon: "bi-diagram-3", href: P + "visitor-systems-overview.html" },
      { label: "Đăng ký tài khoản ngay", icon: "bi-person-plus", href: P + "register.html" },
    ],
    features: [
      ["bi-eye", "Xem thử giới hạn", "Chỉ mở mô hình mẫu cơ bản cho Khách"],
      ["bi-lock", "Khóa phòng thi & 3D Studio", "Phải đăng ký tài khoản mới mở khóa"],
      ["bi-person-plus", "Đăng ký miễn phí", "Mở toàn bộ 5 mô hình 3D & lưu tiến độ"],
    ],
  },
  student: {
    badges: ["Sinh viên", "Đã xác thực tài khoản"],
    title: (u) => `AnatomAR — Trang chủ Sinh viên · ${u.name}`,
    desc: () =>
      "Tài khoản Sinh viên đã mở khóa toàn bộ 5 mô hình 3D chuyên sâu, thẻ ghi nhớ Flashcard và phòng thi thử 40 câu có giám sát tính trung thực.",
    ctas: [
      { label: "Tiếp tục học 3D", icon: "bi-box", href: P + "student-organ-model.html", primary: true },
      { label: "Ôn tập Flashcard", icon: "bi-card-text", href: P + "student-flashcards.html" },
      { label: "Vào phòng thi thử 40 câu", icon: "bi-stopwatch", href: P + "student-memory-quiz.html" },
    ],
    features: FEATURES_DEFAULT,
  },
  lecturer: {
    badges: ["Giảng viên", "Đã xác thực tài khoản"],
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
    badges: ["Quản trị viên", "Đã xác thực tài khoản"],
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
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function normalizeRole(role) {
  if (role === "teacher") return "lecturer";
  if (role === "visitor") return "guest";
  return ROLE_LABELS[role] ? role : null;
}

function readSession() {
  const u = getCurrentUser();
  if (!u) return null;
  // Loại bỏ hoàn toàn mọi phiên tài khoản mẫu cũ (demo-*) hoặc phiên Khách ảo
  if (String(u.id || "").startsWith("demo-") || u.role === "guest" || u.role === "visitor") {
    clearCurrentUser();
    return null;
  }
  const role = normalizeRole(u.role);
  if (!role) return null;
  return {
    id: u.id,
    name: u.name || u.fullName || "Người dùng",
    email: u.email || "",
    role,
    roleLabel: u.roleLabel || ROLE_LABELS[role],
  };
}

function canAccessRole(requiredRole) {
  if (!requiredRole || requiredRole === "guest") return true;
  if (!state.user) return false;
  if (requiredRole === "auth") return true;
  return state.user.role === requiredRole;
}

/* ---------------- Dữ liệu thực tế ---------------- */
async function loadData() {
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
  state.data = { status, systems, organs, models, users, attempts, markers, flashcards, questions };

  // Xác minh phiên hiện tại vẫn tồn tại và đang active trong db.json
  if (state.user && Array.isArray(users)) {
    const real = users.find(
      (u) => u.id === state.user.id || (u.email && u.email.toLowerCase() === state.user.email.toLowerCase())
    );
    if (!real || real.status === "disabled") {
      clearCurrentUser();
      state.user = null;
      state.view = "home";
    }
  }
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
    const best = d.attempts
      .filter((a) => a.userId === uid && !a.flagged && a.status !== "flagged")
      .map((a) => Number(a.score || 0));
    const logs = readIntegrityLogs().filter((l) => l.userId === uid);
    let proctor = "Chưa thi thử";
    let proctorSub = "Bắt đầu một bài thi thử để được giám sát";
    if (logs.length) {
      const last = logs[0];
      proctor = last.flagged
        ? "Bị gắn cờ"
        : last.violationCount > 0
        ? `Cảnh báo ${last.violationCount}/3`
        : "An toàn";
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
    const classes = new Set(
      d.users.filter((u) => u.role === "student" && u.className).map((u) => u.className)
    );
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
      kpi(
        "Trạng thái hệ thống",
        online ? "Trực tuyến" : "Offline (LocalStorage)",
        online ? "JSON Server localhost:3000" : "Đang dùng dữ liệu cục bộ",
        "bi-hdd-network-fill",
        "is-amber",
        true
      ),
    ].join("");
  }

  // home & guest
  return [
    kpi("Hệ cơ quan đang mở", activeSystems, "Hiển thị cho người học", "bi-diagram-3-fill"),
    kpi("Mô hình 3D tương tác", d.models.length, "Mở khóa đầy đủ khi đăng ký tài khoản", "bi-box-seam-fill", "is-blue"),
    kpi("Chuyên đề / Học phần", d.systems.length, "Danh mục hệ cơ quan Giải phẫu", "bi-collection-fill", "is-purple"),
    kpi("Tài khoản hoạt động", activeUsers, "Tài khoản thực đã đăng ký", "bi-people-fill", "is-amber"),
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
      const reqAttr = c.requireRole ? ` data-require-role="${esc(c.requireRole)}"` : "";
      const lockIcon =
        c.requireRole && !canAccessRole(c.requireRole)
          ? ` <i class="bi bi-lock-fill" aria-hidden="true"></i>`
          : "";
      const inner = `<i class="bi ${c.icon}" aria-hidden="true"></i> ${esc(c.label)}${lockIcon}`;
      if (c.href) return `<a class="${cls}" href="${c.href}"${reqAttr}>${inner}</a>`;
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
  const unlocked = canAccessRole(roleKey);
  const tagHtml =
    roleKey === "guest"
      ? `<span class="pt-access-tag is-free"><i class="bi bi-unlock-fill" aria-hidden="true"></i> Xem giới hạn</span>`
      : unlocked
      ? `<span class="pt-access-tag is-unlocked"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> Đã mở khóa</span>`
      : `<span class="pt-access-tag"><i class="bi bi-lock-fill" aria-hidden="true"></i> Cần đăng nhập</span>`;

  return `
    <article class="pt-card">
      <div class="pt-role-card-head">
        <span class="pt-role-card-icon"><i class="bi ${r.icon}" aria-hidden="true"></i></span>
        <div>
          <h3 class="pt-role-card-title">${esc(r.title)}</h3>
          <p class="pt-role-card-sub">${esc(r.sub)}</p>
        </div>
        ${tagHtml}
      </div>
      <ul class="pt-link-list">
        ${r.links
          .map(([label, file]) => {
            const reqAttr = roleKey !== "guest" ? ` data-require-role="${esc(roleKey)}"` : "";
            const cls = unlocked ? "" : "is-locked";
            const trailIcon = unlocked ? "bi-arrow-right" : "bi-lock-fill";
            return `<li><a class="${cls}" href="${P + file}"${reqAttr}><span>${esc(label)}</span><i class="bi ${trailIcon}" aria-hidden="true"></i></a></li>`;
          })
          .join("")}
      </ul>
    </article>`;
}

function renderShortcuts() {
  const mount = $("shortcuts-mount");
  if (state.view === "home") {
    mount.innerHTML = `
      <h2 class="pt-section-title">Không gian làm việc theo 4 vai trò</h2>
      <p class="pt-section-sub">Người chưa đăng ký chỉ xem giới hạn ở mục <strong>Khách</strong>. Hãy đăng ký hoặc đăng nhập để mở khóa các màn hình Sinh viên, Giảng viên và Quản trị.</p>
      <div class="pt-role-cards">${["guest", "student", "lecturer", "admin"].map(roleCard).join("")}</div>`;
    return;
  }

  const lock =
    state.view === "guest"
      ? `<div class="pt-lock-note mb-3"><i class="bi bi-lock-fill" aria-hidden="true"></i><span>Tài khoản <strong>Khách (Xem giới hạn)</strong> chỉ xem được tổng quan &amp; mô hình mẫu cơ bản, <strong>không xem được 5 mô hình 3D Studio và không lưu điểm thi thử</strong>. <a href="./pages/register.html" class="fw-bold text-decoration-underline" style="color:#92400e">Đăng ký tài khoản ngay</a> để mở khóa toàn bộ.</span></div>`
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
  $("portal-alert").innerHTML = message
    ? `<div class="pt-alert ${warn ? "is-warn" : ""}" role="status">${message}</div>`
    : "";
}

function promptRequiredRole(requiredRole) {
  if (!state.user) {
    const label = ROLE_LABELS[requiredRole] || "thành viên";
    openLogin(
      `Chức năng này yêu cầu tài khoản ${label} đã đăng ký. Vui lòng đăng nhập, đăng ký tài khoản mới hoặc chọn xem giới hạn ở chế độ Khách.`
    );
    return;
  }
  const needed = ROLE_LABELS[requiredRole] || "khác";
  openLogin(
    `Bạn đang đăng nhập với vai trò ${state.user.roleLabel}. Hãy đăng nhập bằng tài khoản ${needed} để truy cập mục này.`
  );
}

function goView(view) {
  setAlert("");
  if (view === "home" || view === "guest") {
    state.view = view;
  } else if (state.user && state.user.role === view) {
    state.view = view;
  } else {
    promptRequiredRole(view);
    return;
  }
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function completeLogin(user) {
  // Lưu phiên chuẩn theo đặc tả nhưng sử dụng đúng role gốc cho các trang nội bộ
  const internalRole = user.role === "lecturer" ? "teacher" : user.role;
  setCurrentUser({
    id: user.id,
    name: user.name,
    fullName: user.name,
    email: user.email,
    role: internalRole,
    roleLabel: ROLE_LABELS[user.role],
    status: "active",
  });
  state.user = readSession();
  state.view = state.user.role;
  closeLogin();
  renderAll();
  setAlert(
    `Đăng nhập thành công với vai trò <strong>${esc(state.user.roleLabel)}</strong>. Chào mừng <strong>${esc(state.user.name)}</strong> đến AnatomAR!`
  );
  window.scrollTo({ top: 0, behavior: "smooth" });
  loadData().then(renderKpiMount).catch(() => {});
}

function logout() {
  clearCurrentUser();
  state.user = null;
  state.view = "home";
  renderAll();
  setAlert("Bạn đã đăng xuất khỏi AnatomAR. Hiện chỉ có thể xem giới hạn ở chế độ Khách.");
}

/* ---------------- Modal đăng nhập (Chỉ nhận tài khoản thực) ---------------- */
function openLogin(hintText = "") {
  const modal = $("login-modal");
  const hintEl = $("login-hint");
  $("login-error").hidden = true;
  $("login-email").value = "";
  $("login-password").value = "";

  if (hintEl) {
    if (hintText) {
      hintEl.textContent = hintText;
      hintEl.hidden = false;
    } else {
      hintEl.textContent = "";
      hintEl.hidden = true;
    }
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
    const users = await api.list("users");
    const found = (users || []).find((u) => (u.email || "").toLowerCase() === email);
    if (!found) {
      showLoginError(
        `Email này chưa được đăng ký trong hệ thống. Vui lòng <a href="./pages/register.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">Đăng ký tài khoản mới</a> hoặc xem giới hạn ở chế độ Khách.`
      );
      return;
    }
    if (found.status !== "active") {
      showLoginError("Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ Quản trị viên.");
      return;
    }
    if (!found.password) {
      showLoginError(
        `Tài khoản này được liên kết qua <strong>${esc(found.authProvider || "mạng xã hội")}</strong> và chưa đặt mật khẩu riêng. Vui lòng bấm nút đăng nhập ${esc(found.authProvider || "mạng xã hội")} phía trên hoặc <a href="./pages/forgot-password.html" class="fw-bold text-decoration-underline" style="color:#b91c1c">đặt mật khẩu qua mã Email</a>.`
      );
      return;
    }
    if (found.password !== password) {
      showLoginError("Mật khẩu không chính xác. Vui lòng kiểm tra lại.");
      return;
    }

    const realRole = normalizeRole(found.role) || "student";
    completeLogin({
      id: found.id,
      name: found.fullName || found.name,
      email: found.email,
      role: realRole,
    });
  } catch (err) {
    showLoginError(`Không thể kết nối xác thực lúc này: ${esc(err.message)}`);
  } finally {
    btn.disabled = false;
  }
}

/* ---------------- Khởi tạo ---------------- */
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
    }

    const viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      e.preventDefault();
      goView(viewBtn.dataset.view);
      return;
    }

    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    if (actionBtn.dataset.action === "login") openLogin();
    if (actionBtn.dataset.action === "logout") logout();
  });

  $("login-form").addEventListener("submit", handleLoginSubmit);
  $("btn-close-login").addEventListener("click", closeLogin);
  $("btn-cancel-login").addEventListener("click", closeLogin);
  $("btn-continue-guest")?.addEventListener("click", () => {
    closeLogin();
    goView("guest");
    setAlert("Bạn đang ở chế độ <strong>Khách (Xem giới hạn)</strong>. Đăng ký tài khoản để mở khóa toàn bộ mô hình 3D và phòng thi thử.");
  });

  $("login-modal").addEventListener("click", (e) => {
    if (e.target === $("login-modal")) closeLogin();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("login-modal").hidden) closeLogin();
  });

  window.addEventListener("focus", () => {
    const session = readSession();
    if (!session && state.user) {
      state.user = null;
      state.view = "home";
    } else if (session && !state.user) {
      state.user = session;
      state.view = session.role;
    }
    loadData().then(renderAll).catch(() => {});
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  bindAuthConfigTriggers();

  renderSocialAuthButtons($("portal-social-auth-slot"), {
    compact: true,
    onSuccess: (socialUser) => {
      const realRole = normalizeRole(socialUser.role) || "student";
      completeLogin({
        id: socialUser.id,
        name: socialUser.fullName || socialUser.name,
        email: socialUser.email,
        role: realRole,
      });
    },
    onError: (msg) => {
      showLoginError(esc(msg));
    },
  });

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
