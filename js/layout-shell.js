/**
 * AnatomAR — 4-Role Navigation & Accessible Layout Shell (TASK-04)
 * Nguồn dữ liệu điều hướng chuẩn cho 4 vai trò: Khách, Sinh viên, Giảng viên, Quản trị viên
 */
export const ROLE_CONFIG = {
  visitor: {
    label: "Khách",
    badgeClass: "badge-info",
    items: [
      { file: "visitor-systems-overview.html", label: "Hệ cơ quan tổng quan", crud: "R" },
      { file: "visitor-organ-preview.html", label: "Mô hình mẫu", crud: "R" },
      { file: "visitor-topic-suggestion.html", label: "Đề xuất chủ đề", crud: "C/R" },
    ],
  },
  student: {
    label: "Sinh viên",
    badgeClass: "badge-success",
    items: [
      { file: "student-dashboard.html", label: "Bảng điều khiển", crud: "R" },
      { file: "student-system-view.html", label: "Học theo hệ (SVG)", crud: "R" },
      { file: "student-organ-model.html", label: "Mô hình cơ quan", crud: "R/U" },
      { file: "student-flashcards.html", label: "Thẻ ghi nhớ", crud: "R/U" },
      { file: "student-memory-quiz.html", label: "Trắc nghiệm ghi nhớ", crud: "C/R" },
    ],
  },
  teacher: {
    label: "Giảng viên",
    badgeClass: "badge-warning",
    items: [
      { file: "teacher-dashboard.html", label: "Bảng điều khiển", crud: "R" },
      { file: "teacher-anatomy-manage.html", label: "Quản lý mô hình", crud: "CRUD" },
      { file: "teacher-quiz-builder.html", label: "Soạn trắc nghiệm", crud: "C/R/U" },
      { file: "teacher-visual-builder.html", label: "Dựng học liệu SVG", crud: "CRUD" },
      { file: "teacher-student-progress.html", label: "Tiến độ sinh viên", crud: "R" },
    ],
  },
  admin: {
    label: "Quản trị viên",
    badgeClass: "badge-muted",
    items: [
      { file: "admin-dashboard.html", label: "Bảng điều khiển", crud: "R" },
      { file: "admin-user-management.html", label: "Quản lý người dùng", crud: "CRUD" },
      { file: "admin-body-system-config.html", label: "Cấu hình hệ cơ quan", crud: "C/R/U" },
    ],
  },
};

export const SHARED_MENU = [
  { file: "profile.html", label: "Hồ sơ cá nhân" },
  { file: "settings.html", label: "Cài đặt" },
  { file: "notifications.html", label: "Thông báo" },
  { file: "login.html", label: "Đăng nhập / Đổi vai trò" },
];

export function detectRoleFromPath(pathname = window.location.pathname) {
  const file = pathname.split("/").pop() || "index.html";
  if (file.startsWith("visitor-")) return "visitor";
  if (file.startsWith("student-")) return "student";
  if (file.startsWith("teacher-")) return "teacher";
  if (file.startsWith("admin-")) return "admin";
  return localStorage.getItem("anatomar_active_role") || "student";
}

export function renderRoleSidebar(container, roleKey) {
  if (!container) return;
  const role = ROLE_CONFIG[roleKey] || ROLE_CONFIG.student;
  const inPages = window.location.pathname.includes("/pages/");
  const prefix = inPages ? "./" : "./pages/";
  const currentFile = window.location.pathname.split("/").pop() || "index.html";

  const roleLinks = role.items
    .map((item) => {
      const active = item.file === currentFile ? ' aria-current="page"' : "";
      return `<li><a href="${prefix}${item.file}"${active}><span>${item.label}</span><span class="badge badge-muted">${item.crud}</span></a></li>`;
    })
    .join("");

  const sharedLinks = SHARED_MENU.map((item) => {
    const active = item.file === currentFile ? ' aria-current="page"' : "";
    return `<li><a href="${prefix}${item.file}"${active}>${item.label}</a></li>`;
  }).join("");

  container.innerHTML = `
    <nav aria-label="Điều hướng vai trò ${role.label}">
      <p class="sidebar-heading">Vai trò: ${role.label}</p>
      <ul class="sidebar-menu">${roleLinks}</ul>
      <p class="sidebar-heading">Dùng chung</p>
      <ul class="sidebar-menu">${sharedLinks}</ul>
    </nav>
  `;
}

export function initAccessibilityHelpers() {
  // Tự chèn skip-link nếu trang chưa có
  if (!document.querySelector(".skip-link")) {
    const mainEl = document.querySelector("main");
    if (mainEl) {
      if (!mainEl.id) mainEl.id = "main-content";
      mainEl.setAttribute("tabindex", "-1");
      const skip = document.createElement("a");
      skip.className = "skip-link";
      skip.href = `#${mainEl.id}`;
      skip.textContent = "Bỏ qua đến nội dung chính";
      document.body.prepend(skip);
    }
  }

  // Hỗ trợ nút bật/tắt menu di động với aria-expanded & phím Escape
  const toggleBtn = document.querySelector(".nav-toggle");
  const navContainer = document.querySelector(".nav-container");
  if (toggleBtn && navContainer) {
    toggleBtn.addEventListener("click", () => {
      const isOpen = navContainer.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navContainer.classList.contains("is-open")) {
        navContainer.classList.remove("is-open");
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.focus();
      }
    });
  }
}
