/**
 * AnatomAR — Tiện ích dùng chung & Kiểm soát phân quyền truy cập (TASK-04)
 * Bắt buộc đăng ký / đăng nhập tài khoản thật cho các trang Sinh viên, Giảng viên, Quản trị;
 * người chưa đăng nhập chỉ xem giới hạn ở các trang Khách (visitor-*.html).
 */
import {
  detectRoleFromPath,
  initAccessibilityHelpers,
  renderRoleSidebar,
} from "./layout-shell.js";
import { getCurrentUser, getDashboardPath, getRoleLabel } from "./modules/auth.js";

// TASK-31: áp chủ đề Sáng/Tối/Hệ thống đã lưu trong trang Cài đặt ngay khi nạp mọi trang
import "./theme-boot.js";

export function renderState(container, type, message) {
  if (!container) return;
  const labels = {
    loading: "Đang tải dữ liệu...",
    empty: "Chưa có dữ liệu phù hợp.",
    error: "Đã xảy ra lỗi khi tải dữ liệu.",
  };
  const roleAttr = type === "error" ? "alert" : "status";
  container.innerHTML = `
    <div class="state-box ${type === "error" ? "is-error" : ""}" role="${roleAttr}">
      <p>${message || labels[type] || ""}</p>
    </div>
  `;
}

export function highlightActiveNav() {
  const currentFile = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach((link) => {
    const hrefFile = link.getAttribute("href")?.split("/").pop();
    if (hrefFile === currentFile) {
      link.setAttribute("aria-current", "page");
    }
  });
}

function getRequiredRolesForFile(file) {
  if (file.startsWith("student-") || file === "heart-3d-studio.html") {
    return { roles: ["student", "admin"], label: "Sinh viên" };
  }
  if (file.startsWith("teacher-")) {
    return { roles: ["teacher", "lecturer", "admin"], label: "Giảng viên" };
  }
  if (file.startsWith("admin-")) {
    return { roles: ["admin"], label: "Quản trị viên" };
  }
  if (["profile.html", "settings.html", "notifications.html"].includes(file)) {
    return { roles: ["student", "teacher", "lecturer", "admin"], label: "thành viên đã đăng ký" };
  }
  return null; // Trang công khai hoặc trang Khách (visitor-*.html)
}

function enforcePageAccessGuard() {
  const file = window.location.pathname.split("/").pop() || "index.html";
  const rule = getRequiredRolesForFile(file);
  if (!rule) return false;

  const user = getCurrentUser();
  const normalizedUserRole = user?.role === "lecturer" ? "teacher" : user?.role;
  const allowed =
    user &&
    (rule.roles.includes(user.role) || rule.roles.includes(normalizedUserRole));

  if (allowed) return false;

  document.body.dataset.authBlocked = "true";
  document.querySelectorAll(".header-progress-pill, .admin-user-pill").forEach((el) => {
    el.hidden = true;
    el.style.display = "none";
  });
  const mainEl = document.querySelector("main");
  if (!mainEl) return true;

  // Ẩn toàn bộ nội dung chức năng bên trong <main> mà không xóa DOM node
  Array.from(mainEl.children).forEach((child) => {
    child.hidden = true;
    child.style.display = "none";
  });

  const inPages = window.location.pathname.includes("/pages/");
  const prefix = inPages ? "./" : "./pages/";
  const homeHref = inPages ? "../index.html" : "./index.html";

  const gate = document.createElement("section");
  gate.className = "card";
  gate.style.maxWidth = "620px";
  gate.style.margin = "32px auto";
  gate.style.padding = "28px";
  gate.style.textAlign = "center";

  if (!user) {
    gate.innerHTML = `
      <div style="width:54px;height:54px;border-radius:14px;background:#fef3c7;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:1.5rem;margin:0 auto 14px;">
        <i class="bi bi-lock-fill" aria-hidden="true"></i>
      </div>
      <h1 style="font-size:1.25rem;font-weight:800;margin:0 0 8px;color:#0f172a;">Yêu cầu đăng ký hoặc đăng nhập tài khoản</h1>
      <p style="font-size:0.9rem;color:#475569;margin:0 0 20px;line-height:1.55;">
        Màn hình này dành cho tài khoản <strong>${rule.label}</strong> đã đăng ký trên <strong>AnatomAR</strong>.
        Hệ thống không sử dụng tài khoản mẫu — vui lòng đăng ký tài khoản mới, đăng nhập hoặc chuyển sang xem giới hạn ở tài khoản Khách.
      </p>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
        <a href="${prefix}register.html" class="btn btn-primary">Đăng ký tài khoản mới</a>
        <a href="${prefix}login.html" class="btn btn-outline">Đăng nhập</a>
        <a href="${prefix}visitor-systems-overview.html" class="btn btn-outline">Xem giới hạn (Khách)</a>
      </div>
    `;
  } else {
    gate.innerHTML = `
      <div style="width:54px;height:54px;border-radius:14px;background:#fee2e2;color:#dc2626;display:inline-flex;align-items:center;justify-content:center;font-size:1.5rem;margin:0 auto 14px;">
        <i class="bi bi-shield-exclamation" aria-hidden="true"></i>
      </div>
      <h1 style="font-size:1.25rem;font-weight:800;margin:0 0 8px;color:#0f172a;">Không đúng phân quyền vai trò</h1>
      <p style="font-size:0.9rem;color:#475569;margin:0 0 20px;line-height:1.55;">
        Tài khoản <strong>${user.fullName || user.name}</strong> hiện có vai trò <strong>${getRoleLabel(user.role)}</strong>,
        không có quyền mở màn hình dành cho <strong>${rule.label}</strong>.
      </p>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
        <a href="${getDashboardPath(user.role)}" class="btn btn-primary">Về không gian của bạn</a>
        <a href="${homeHref}" class="btn btn-outline">Về Trang chủ AnatomAR</a>
      </div>
    `;
  }

  mainEl.appendChild(gate);
  return true;
}

// Chạy kiểm tra quyền ngay khi module được nạp (trước DOMContentLoaded của các module con)
enforcePageAccessGuard();

document.addEventListener("DOMContentLoaded", () => {
  initAccessibilityHelpers();
  highlightActiveNav();

  const sidebar = document.getElementById("role-sidebar");
  if (sidebar) {
    renderRoleSidebar(sidebar, detectRoleFromPath());
  }
});
