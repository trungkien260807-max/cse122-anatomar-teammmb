import "../theme-boot.js";
import { api } from "../api.js";
import { readNotifPrefs, saveNotifPrefs } from "./account-settings.js";
import { clearCurrentUser, getCurrentUser, getDashboardPath, getRoleLabel } from "./auth.js";

function getRequiredRolesForFile(file) {
  if (file.startsWith("student-") || file === "heart-3d-studio.html") {
    return { roles: ["student", "admin"], label: "Sinh viên" };
  }
  if (file.startsWith("teacher-")) {
    return { roles: ["teacher", "lecturer", "admin"], label: "Giảng viên" };
  }
  if (file.startsWith("admin-") || file === "qa-responsive.html") {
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
        Tài khoản <strong><span data-account-name></span></strong> hiện có vai trò <strong>${getRoleLabel(user.role)}</strong>,
        không có quyền mở màn hình dành cho <strong>${rule.label}</strong>.
      </p>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
        <a href="${getDashboardPath(user.role)}" class="btn btn-primary">Về không gian của bạn</a>
        <a href="${homeHref}" class="btn btn-outline">Về Trang chủ AnatomAR</a>
      </div>
    `;
  }

  if (user) gate.querySelector("[data-account-name]").textContent = user.fullName || user.name || "";
  mainEl.appendChild(gate);
  return true;
}

const protectedPage = getRequiredRolesForFile(location.pathname.split("/").pop());
const initial = getCurrentUser();
const normalize = role => role === "lecturer" ? "teacher" : role;

async function verifySession() {
  const current = getCurrentUser();
  if (!initial?.id || !current || current.id !== initial.id) return false;
  let user;
  try {
    user = await api.getById("users", initial.id);
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  const latest = getCurrentUser();
  if (!latest || latest.id !== current.id || latest.loginAt !== current.loginAt) return false;
  if (latest.sessionVersion !== current.sessionVersion) return verifySession();
  if (!user || user.id !== initial.id || user.status !== "active" || normalize(user.role) !== normalize(initial.role)
      || (user.sessionVersion ?? null) !== (current.sessionVersion ?? null)
      || user.email?.toLowerCase() !== current.email?.toLowerCase()) {
    clearCurrentUser();
    return false;
  }
  if (user.notificationPrefs) {
    const cached = readNotifPrefs(user.id);
    if (Object.entries(user.notificationPrefs).some(([key, value]) => cached[key] !== value)) {
      saveNotifPrefs(user.id, user.notificationPrefs);
    }
  }
  return true;
}

async function authorize() {
  if (!protectedPage) return true;
  document.body.style.visibility = "hidden";
  try {
    if (initial && !await verifySession() && getCurrentUser()) {
      location.reload();
      return false;
    }
    if (enforcePageAccessGuard()) {
      if (!document.querySelector("main")) location.replace("./login.html");
      return false;
    }
    const recheck = async () => {
      try {
        if (!await verifySession()) location.replace("./login.html");
      } catch {
        location.reload();
      }
    };
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", event => { if (event.persisted) recheck(); });
    setInterval(() => { if (!document.hidden) recheck(); }, 15000);
    return true;
  } catch {
    document.body.dataset.authBlocked = "true";
    const message = document.createElement("p");
    message.textContent = "Không thể xác minh phiên đăng nhập. Kiểm tra kết nối rồi tải lại trang.";
    document.body.replaceChildren(message);
    return false;
  } finally {
    document.body.style.visibility = "";
  }
}

export const accessReady = authorize();
