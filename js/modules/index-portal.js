/**
 * AnatomAR — Logic trang chủ / cổng vào hệ thống (index.html)
 */
import { api } from "../api.js";
import { renderState } from "../main.js";
import {
  clearCurrentUser,
  getCurrentUser,
  getDashboardPath,
  getRoleLabel,
} from "./auth.js";

function renderSessionBanner() {
  const banner = document.getElementById("session-banner");
  if (!banner) return;

  const user = getCurrentUser();
  if (!user) {
    banner.hidden = true;
    banner.innerHTML = "";
    return;
  }

  banner.hidden = false;
  banner.innerHTML = `
    <div class="alert alert-info form-row-between" role="status">
      <div>
        Đang đăng nhập: <strong>${user.fullName}</strong>
        <span class="badge badge-info">${getRoleLabel(user.role)}</span>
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

async function loadPortalStats() {
  const container = document.getElementById("portal-stats");
  if (!container) return;

  container.innerHTML = `
    <div class="state-box" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <p>Đang tải dữ liệu tổng quan từ <code>db.json</code>...</p>
    </div>
  `;

  try {
    const [systems, organs, quizzes, users] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("quizzes"),
      api.list("users"),
    ]);

    const activeSystems = systems.filter((item) => item.status !== "archived");
    const activeUsers = users.filter((item) => item.status === "active");

    if (
      activeSystems.length === 0 &&
      organs.length === 0 &&
      quizzes.length === 0 &&
      activeUsers.length === 0
    ) {
      renderState(container, "empty", "Chưa có dữ liệu học liệu trong hệ thống.");
      return;
    }

    container.innerHTML = `
      <div class="grid grid-4">
        <article class="card stat-card">
          <span class="stat-value">${activeSystems.length}</span>
          <span class="stat-label">Hệ cơ quan đang mở</span>
        </article>
        <article class="card stat-card">
          <span class="stat-value">${organs.length}</span>
          <span class="stat-label">Cơ quan &amp; mô hình</span>
        </article>
        <article class="card stat-card">
          <span class="stat-value">${quizzes.length}</span>
          <span class="stat-label">Câu hỏi trắc nghiệm</span>
        </article>
        <article class="card stat-card">
          <span class="stat-value">${activeUsers.length}</span>
          <span class="stat-label">Tài khoản hoạt động</span>
        </article>
      </div>
    `;
  } catch (error) {
    container.innerHTML = `
      <div class="state-box is-error" role="alert">
        <p>${error.message || "Không thể kết nối dữ liệu mẫu db.json."}</p>
        <button type="button" id="btn-retry-stats" class="btn btn-outline btn-sm">Thử lại</button>
      </div>
    `;
    document
      .getElementById("btn-retry-stats")
      ?.addEventListener("click", loadPortalStats);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderSessionBanner();
  loadPortalStats();
});
