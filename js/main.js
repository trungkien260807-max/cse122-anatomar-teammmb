/**
 * AnatomAR — Tiện ích dùng chung cho toàn hệ thống (TASK-04)
 */
import {
  detectRoleFromPath,
  initAccessibilityHelpers,
  renderRoleSidebar,
} from "./layout-shell.js";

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

document.addEventListener("DOMContentLoaded", () => {
  initAccessibilityHelpers();
  highlightActiveNav();

  const sidebar = document.getElementById("role-sidebar");
  if (sidebar) {
    renderRoleSidebar(sidebar, detectRoleFromPath());
  }
});
