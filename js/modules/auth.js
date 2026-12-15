/**
 * AnatomAR — Quản lý phiên đăng nhập & kiểm tra hợp lệ biểu mẫu dùng chung
 */

export const SESSION_KEY = "anatomar_auth_user";
const LEGACY_SESSION_KEY = "anatomar_current_user";

export function getCurrentUser() {
  try {
    const raw =
      sessionStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(SESSION_KEY) ||
      localStorage.getItem(LEGACY_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Không chấp nhận tài khoản mẫu (demo-*) hoặc phiên Khách ảo
    if (
      !parsed ||
      String(parsed.id || "").startsWith("demo-") ||
      parsed.role === "guest" ||
      parsed.role === "visitor"
    ) {
      clearCurrentUser();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getRoleLabel(role) {
  const map = {
    student: "Sinh viên",
    teacher: "Giảng viên",
    lecturer: "Giảng viên",
    admin: "Quản trị viên",
    visitor: "Khách",
    guest: "Khách",
  };
  return map[role] || "Người dùng";
}

export function setCurrentUser(user, { remember = true } = {}) {
  if (!user) return;
  const name = user.name || user.fullName;
  const safeUser = {
    id: user.id,
    name,
    fullName: name,
    email: user.email,
    role: user.role,
    roleLabel: user.roleLabel || getRoleLabel(user.role),
    status: user.status || "active",
    authProvider: user.authProvider || "password",
  };
  const serialized = JSON.stringify({ ...safeUser, loginAt: Date.now() });
  // remember = false → lưu vào sessionStorage (tự mất phiên khi đóng trình duyệt)
  if (remember) {
    localStorage.setItem(SESSION_KEY, serialized);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, serialized);
    localStorage.removeItem(SESSION_KEY);
  }
  localStorage.removeItem(LEGACY_SESSION_KEY);
  recordLoginHistory(safeUser, remember);
}

function recordLoginHistory(safeUser, remember) {
  try {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua)
      ? "Microsoft Edge"
      : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
      ? "Chrome"
      : /Safari\//.test(ua)
      ? "Safari"
      : "Browser";
    const os = /Windows NT/.test(ua)
      ? "Windows"
      : /Android/.test(ua)
      ? "Android"
      : /(iPhone|iPad|iPod)/.test(ua)
      ? "iOS"
      : /Mac OS X/.test(ua)
      ? "macOS"
      : /Linux/.test(ua)
      ? "Linux"
      : "Unknown OS";
    const key = `anatomar_login_history:${(safeUser.email || "").toLowerCase()}`;
    const history = JSON.parse(localStorage.getItem(key) || "[]");
    history.unshift({
      id: `sess-${Date.now()}`,
      browser,
      os,
      provider: safeUser.authProvider,
      remember,
      at: Date.now(),
    });
    localStorage.setItem(key, JSON.stringify(history.slice(0, 8)));
  } catch {
    /* lịch sử phiên là tiện ích phụ — không chặn đăng nhập */
  }
}

export function clearCurrentUser() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(LEGACY_SESSION_KEY);
}

export function getDashboardPath(role) {
  const isPages = window.location.pathname.includes("/pages/");
  const prefix = isPages ? "./" : "./pages/";
  const routes = {
    student: `${prefix}student-dashboard.html`,
    teacher: `${prefix}teacher-dashboard.html`,
    lecturer: `${prefix}teacher-dashboard.html`,
    admin: `${prefix}admin-dashboard.html`,
  };
  return routes[role] || `${prefix}visitor-systems-overview.html`;
}

export function validateEmail(email) {
  const value = (email || "").trim();
  if (!value) return "Vui lòng nhập địa chỉ email.";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(value)) {
    return "Email không đúng định dạng (ví dụ: ten@anatomar.edu.vn).";
  }
  return "";
}

export function validatePassword(password, minLen = 6) {
  const value = password || "";
  if (!value) return "Vui lòng nhập mật khẩu.";
  if (value.length < minLen) {
    return `Mật khẩu phải có ít nhất ${minLen} ký tự.`;
  }
  return "";
}

export function validateRequired(value, fieldLabel) {
  if (!(value || "").trim()) {
    return `Vui lòng nhập ${fieldLabel}.`;
  }
  return "";
}

export function setFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) return;
  if (message) {
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;
  } else {
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
  }
}

export function showAlert(container, type, message) {
  if (!container) return;
  if (!message) {
    container.innerHTML = "";
    return;
  }
  const role = type === "danger" ? "alert" : "status";
  container.innerHTML = `
    <div class="alert alert-${type}" role="${role}">
      ${message}
    </div>
  `;
}

export function bindPasswordToggles(root = document) {
  root.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-password");
      const input = document.getElementById(targetId);
      if (!input) return;
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.setAttribute("aria-pressed", String(isHidden));
      btn.textContent = isHidden ? "Ẩn" : "Hiện";
    });
  });
}
