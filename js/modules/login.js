/**
 * AnatomAR — Logic màn hình Đăng nhập Đa phương thức (pages/login.html)
 * - Hỗ trợ đăng nhập Google (Gmail), Facebook qua Firebase Auth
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
    onSuccess: (socialUser, info) => redirectAuthenticatedUser(alertBox, socialUser, info, {
      remember: document.getElementById("login-remember")?.checked ?? true,
    }),
    onError: (msg) => showAlert(alertBox, "danger", msg),
  });

  document.getElementById("login-content-wrap").hidden = false;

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
      const matched = await api.login(emailInput.value, passwordInput.value);
      if (!matched) {
        showAlert(alertBox, "danger", "Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa.");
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
