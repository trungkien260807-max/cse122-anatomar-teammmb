/**
 * AnatomAR — 4-Role Navigation & Accessible Layout Shell (TASK-04)
 * ROLE_CONFIG/SHARED_MENU được SUY RA từ nguồn sự thật duy nhất
 * js/modules/portal-nav.js — giữ nguyên shape cũ (visitor/student/teacher/admin)
 * để mọi trang con (settings.js, layout-shell-demo...) không phải sửa.
 */
import { layoutRoleConfig, sharedMenu, ACTIVE_ROLE_KEY } from "./modules/portal-nav.js";

export const ROLE_CONFIG = layoutRoleConfig();
export const SHARED_MENU = sharedMenu();

export function detectRoleFromPath(pathname = window.location.pathname) {
  const file = pathname.split("/").pop() || "index.html";
  if (file.startsWith("visitor-")) return "visitor";
  if (file.startsWith("student-")) return "student";
  if (file.startsWith("teacher-")) return "teacher";
  if (file.startsWith("admin-")) return "admin";
  return localStorage.getItem(ACTIVE_ROLE_KEY) || "student";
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
