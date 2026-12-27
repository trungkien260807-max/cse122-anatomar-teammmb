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

export function renderState(container, type, message, { onRetry } = {}) {
  if (!container) return;
  const labels = {
    loading: "Đang tải dữ liệu...",
    empty: "Chưa có dữ liệu phù hợp.",
    error: "Đã xảy ra lỗi khi tải dữ liệu.",
  };
  const isError = type === "error";
  const box = document.createElement("div");
  box.className = isError ? "state-box is-error" : "state-box";
  box.setAttribute("role", isError ? "alert" : "status");
  box.setAttribute("aria-live", isError ? "assertive" : "polite");
  const description = document.createElement("p");
  description.textContent = message || labels[type] || "";
  box.append(description);
  if (typeof onRetry === "function") {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-outline";
    retry.textContent = "Thử lại";
    retry.addEventListener("click", onRetry);
    box.append(retry);
  }
  container.replaceChildren(box);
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
