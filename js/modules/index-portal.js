/**
 * AnatomAR — Logic trang chủ / cổng vào hệ thống (index.html)
 * Đồng bộ bố cục Studio (TASK-12, 13, 15, 16, 17) & số liệu thực tế từ Mock API
 */
import { api } from "../api.js";
import { renderState } from "../main.js";
import {
  clearCurrentUser,
  getCurrentUser,
  getDashboardPath,
  getRoleLabel,
} from "./auth.js";

function bindSidebarToggle() {
  const appShell = document.getElementById("organ-app-shell");
  const toggleBtn = document.getElementById("btn-sidebar-toggle");
  const backdrop = document.getElementById("sidebar-backdrop");

  toggleBtn?.addEventListener("click", () => {
    if (!appShell) return;
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
      const open = appShell.classList.toggle("sidebar-drawer-open");
      toggleBtn.setAttribute("aria-expanded", String(open));
      if (backdrop) backdrop.hidden = !open;
    } else {
      const collapsed = appShell.classList.toggle("is-sidebar-collapsed");
      toggleBtn.setAttribute("aria-expanded", String(!collapsed));
    }
  });

  backdrop?.addEventListener("click", () => {
    appShell?.classList.remove("sidebar-drawer-open");
    toggleBtn?.setAttribute("aria-expanded", "false");
    if (backdrop) backdrop.hidden = true;
  });
}

function renderSessionBanner() {
  const banner = document.getElementById("session-banner");
  const authSlot = document.getElementById("topbar-auth-slot");
  const user = getCurrentUser();

  if (authSlot) {
    if (user) {
      authSlot.innerHTML = `
        <a href="${getDashboardPath(user.role)}" class="admin-user-pill text-decoration-none" title="Vào bảng điều khiển của bạn">
          <i class="bi bi-person-check-fill text-primary" aria-hidden="true"></i>
          <span class="header-student-name">${user.fullName}</span>
        </a>
      `;
    } else {
      authSlot.innerHTML = `
        <a href="./pages/register.html" class="btn btn-outline btn-sm portal-auth-btn">Đăng ký</a>
        <a href="./pages/login.html" class="btn btn-primary btn-sm portal-auth-btn">Đăng nhập</a>
      `;
    }
  }

  if (!banner) return;
  if (!user) {
    banner.hidden = true;
    banner.innerHTML = "";
    return;
  }

  banner.hidden = false;
  banner.innerHTML = `
    <div class="alert alert-info form-row-between mb-0" role="status">
      <div>
        Đang đăng nhập: <strong>${user.fullName}</strong>
        <span class="badge badge-info ms-1">${getRoleLabel(user.role)}</span>
      </div>
      <div class="demo-btn-group">
        <a class="btn btn-primary btn-sm" href="${getDashboardPath(user.role)}">Vào bảng điều khiển</a>
        <button type="button" id="btn-logout-home" class="btn btn-outline btn-sm">Đăng xuất</button>
      </div>
    </div>
  `;

  document.getElementById("btn-logout-home")?.addEventListener("click", () => {
    clearCurrentUser();
    renderSessionBanner();
  });
}

async function loadPortalStats({ silent = false } = {}) {
  const container = document.getElementById("portal-stats");
  if (!container) return;

  if (!silent) {
    container.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p class="mb-0">Đang tải dữ liệu tổng quan thực tế từ hệ thống...</p>
      </div>
    `;
  }

  try {
    const [systems, organs, models, users] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("users"),
    ]);

    const activeSystems = (systems || []).filter((item) => item.status !== "archived");
    const activeUsers = (users || []).filter((item) => item.status === "active");

    if (
      activeSystems.length === 0 &&
      (organs || []).length === 0 &&
      (models || []).length === 0 &&
      activeUsers.length === 0
    ) {
      renderState(container, "empty", "Chưa có dữ liệu học liệu trong hệ thống.");
      return;
    }

    container.innerHTML = `
      <div class="admin-kpi-grid">
        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Hệ cơ quan đang mở</span>
            <span class="kpi-icon is-teal"><i class="bi bi-diagram-3-fill" aria-hidden="true"></i></span>
          </div>
          <strong class="kpi-value">${activeSystems.length}</strong>
          <p class="kpi-sub mb-0">Trong tổng số ${(systems || []).length} hệ Giải phẫu</p>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Mô hình 3D tương tác</span>
            <span class="kpi-icon is-blue"><i class="bi bi-box-seam-fill" aria-hidden="true"></i></span>
          </div>
          <strong class="kpi-value">${(models || []).length}</strong>
          <p class="kpi-sub mb-0">Three.js 3D WebGL siêu thực</p>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Cơ quan Giải phẫu</span>
            <span class="kpi-icon is-purple"><i class="bi bi-heart-pulse-fill" aria-hidden="true"></i></span>
          </div>
          <strong class="kpi-value">${(organs || []).length}</strong>
          <p class="kpi-sub mb-0">Kèm mốc định vị &amp; kiến thức MedUC</p>
        </article>

        <article class="card kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Tài khoản hoạt động</span>
            <span class="kpi-icon is-amber"><i class="bi bi-people-fill" aria-hidden="true"></i></span>
          </div>
          <strong class="kpi-value">${activeUsers.length}</strong>
          <p class="kpi-sub mb-0">Đồng bộ trực tiếp từ Mock API</p>
        </article>
      </div>
    `;
  } catch (error) {
    if (!silent) {
      container.innerHTML = `
        <div class="state-box is-error" role="alert">
          <p class="mb-2">${error.message || "Không thể kết nối dữ liệu mẫu db.json."}</p>
          <button type="button" id="btn-retry-stats" class="btn btn-outline btn-sm">Thử lại</button>
        </div>
      `;
      document
        .getElementById("btn-retry-stats")
        ?.addEventListener("click", () => loadPortalStats());
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindSidebarToggle();
  renderSessionBanner();
  loadPortalStats();

  window.addEventListener("focus", () => {
    renderSessionBanner();
    loadPortalStats({ silent: true });
  });
});
