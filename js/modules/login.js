/**
 * AnatomAR — Logic màn hình Đăng nhập Đa phương thức (pages/login.html)
 * - Hỗ trợ đăng nhập Google (Gmail), Facebook, Microsoft qua Firebase Auth
 * - Hỗ trợ đăng nhập bằng tài khoản riêng đã đăng ký (không có tài khoản mẫu)
 */
import { api } from "../api.js";
import {
  bindPasswordToggles,
  getCurrentUser,
  getDashboardPath,
  getRoleLabel,
  setCurrentUser,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
} from "./auth.js";
import {
  bindAuthConfigTriggers,
  renderSocialAuthButtons,
  syncAuthPageTopbar,
} from "./oauth-otp.js";

let cachedUsers = [];

async function initUsers() {
  const stateBox = document.getElementById("login-state");
  const contentWrap = document.getElementById("login-content-wrap");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang đồng bộ danh sách tài khoản hệ thống...</p>
      </div>
    `;
  }
  if (contentWrap) contentWrap.hidden = true;

  try {
    cachedUsers = await api.list("users");
    if (!Array.isArray(cachedUsers)) cachedUsers = [];
    if (stateBox) stateBox.hidden = true;
    if (contentWrap) contentWrap.hidden = false;
  } catch (error) {
    if (stateBox) {
      stateBox.innerHTML = `
        <div class="state-box is-error" role="alert">
          <p>${error.message || "Không thể kết nối dữ liệu người dùng."}</p>
          <button type="button" id="btn-retry-login-load" class="btn btn-outline btn-sm">Thử lại</button>
        </div>
      `;
      document
        .getElementById("btn-retry-login-load")
        ?.addEventListener("click", initUsers);
    }
  }
}

function redirectAuthenticatedUser(alertBox, user, providerInfo = null, { remember = true } = {}) {
  setCurrentUser(user, { remember });
  const targetUrl = getDashboardPath(user.role);
  const viaText = providerInfo?.provider?.label
    ? ` qua <strong>${providerInfo.provider.label}</strong>`
    : "";

  showAlert(
    alertBox,
    "success",
    `Đăng nhập thành công${viaText}! Đang chuyển tới không gian <strong>${getRoleLabel(user.role)}</strong>... <a href="${targetUrl}">Chuyển ngay</a>`
  );
  setTimeout(() => {
    window.location.href = targetUrl;
  }, 600);
}

document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();
  bindAuthConfigTriggers();
  syncAuthPageTopbar("login");

  const alertBox = document.getElementById("login-alert");
  const currentUser = getCurrentUser();
  if (currentUser) {
    showAlert(
      alertBox,
      "info",
      `Bạn đang đăng nhập với tài khoản <strong>${currentUser.fullName}</strong> (${getRoleLabel(currentUser.role)}). <a href="${getDashboardPath(currentUser.role)}">Vào bảng điều khiển</a>`
    );
  }

  renderSocialAuthButtons(document.getElementById("social-login-slot"), {
    compact: false,
    onSuccess: (socialUser, info) => redirectAuthenticatedUser(alertBox, socialUser, info),
    onError: (msg) => showAlert(alertBox, "danger", msg),
  });

  initUsers();

  const form = document.getElementById("login-form");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const emailError = document.getElementById("login-email-error");
  const passwordError = document.getElementById("login-password-error");
  const submitBtn = document.getElementById("btn-login-submit");
  const rememberInput = document.getElementById("login-remember");

  emailInput?.addEventListener("blur", () => {
    setFieldError(emailInput, emailError, validateEmail(emailInput.value));
  });

  passwordInput?.addEventListener("blur", () => {
    setFieldError(passwordInput, passwordError, validatePassword(passwordInput.value));
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    const emailMsg = validateEmail(emailInput.value);
    const passMsg = validatePassword(passwordInput.value);
    setFieldError(emailInput, emailError, emailMsg);
    setFieldError(passwordInput, passwordError, passMsg);

    if (emailMsg) {
      emailInput.focus();
      return;
    }
    if (passMsg) {
      passwordInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Đang xác thực...";

    try {
      const users = cachedUsers.length ? cachedUsers : await api.list("users");
      const emailNorm = emailInput.value.trim().toLowerCase();
      const matched = (users || []).find((u) => (u.email || "").toLowerCase() === emailNorm);

      if (!matched) {
        showAlert(
          alertBox,
          "danger",
          "Email này chưa được đăng ký trong hệ thống. Vui lòng <a href='./register.html'><strong>đăng ký tài khoản mới</strong></a> hoặc đăng nhập qua Google / Facebook / Microsoft."
        );
        emailInput.focus();
        return;
      }

      if (matched.status === "disabled") {
        showAlert(
          alertBox,
          "danger",
          "Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên."
        );
        return;
      }

      if (!matched.password) {
        showAlert(
          alertBox,
          "danger",
          `Tài khoản này được liên kết qua <strong>${matched.authProvider || "mạng xã hội"}</strong> và chưa đặt mật khẩu riêng. Hãy bấm nút đăng nhập ${matched.authProvider || "mạng xã hội"} ở trên hoặc <a href="./forgot-password.html"><strong>đặt mật khẩu qua mã Email</strong></a>.`
        );
        return;
      }

      if (matched.password !== passwordInput.value) {
        showAlert(alertBox, "danger", "Mật khẩu không chính xác. Vui lòng thử lại.");
        passwordInput.focus();
        return;
      }

      redirectAuthenticatedUser(alertBox, matched, null, {
        remember: !rememberInput || rememberInput.checked,
      });
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        error.message || "Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại."
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Đăng nhập`;
    }
  });
});
