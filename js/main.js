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
import { accessReady } from "./modules/page-access.js";
export { accessReady };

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



document.addEventListener("DOMContentLoaded", async () => {
  if (!await accessReady) return;
  initAccessibilityHelpers();
  highlightActiveNav();
  const sidebar = document.getElementById("role-sidebar");
  if (sidebar) renderRoleSidebar(sidebar, detectRoleFromPath());
});
