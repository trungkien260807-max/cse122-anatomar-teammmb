/**
 * AnatomAR — Logic màn hình Quên mật khẩu (pages/forgot-password.html)
 */
import { api } from "../api.js";
import {
  bindPasswordToggles,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
  validateRequired,
} from "./auth.js";

let usersCache = [];
let targetUser = null;
let demoOtp = "";

async function loadUsers() {
  const stateBox = document.getElementById("forgot-state");
  const step1Form = document.getElementById("forgot-step-1");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang tải dữ liệu tài khoản...</p>
      </div>
    `;
  }
  if (step1Form) step1Form.hidden = true;

  try {
    usersCache = await api.list("users");
    if (!Array.isArray(usersCache) || usersCache.length === 0) {
      if (stateBox) {
        stateBox.innerHTML = `
          <div class="state-box" role="status">
            <p>Hệ thống chưa có tài khoản nào. <a href="./register.html">Đăng ký tài khoản mới</a>.</p>
          </div>
        `;
      }
      return;
    }

    if (stateBox) stateBox.hidden = true;
    if (step1Form) step1Form.hidden = false;
  } catch (error) {
    if (stateBox) {
      stateBox.innerHTML = `
        <div class="state-box is-error" role="alert">
          <p>${error.message || "Không thể kết nối dữ liệu tài khoản."}</p>
          <button type="button" id="btn-retry-forgot-load" class="btn btn-outline btn-sm">Thử lại</button>
        </div>
      `;
      document
        .getElementById("btn-retry-forgot-load")
        ?.addEventListener("click", loadUsers);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();
  loadUsers();

  const alertBox = document.getElementById("forgot-alert");
  const step1Form = document.getElementById("forgot-step-1");
  const step2Form = document.getElementById("forgot-step-2");

  const emailInput = document.getElementById("forgot-email");
  const emailErr = document.getElementById("forgot-email-error");
  const step1Btn = document.getElementById("btn-forgot-step1");

  const otpInput = document.getElementById("forgot-otp");
  const otpErr = document.getElementById("forgot-otp-error");
  const newPassInput = document.getElementById("forgot-new-password");
  const newPassErr = document.getElementById("forgot-new-password-error");
  const confirmPassInput = document.getElementById("forgot-confirm-password");
  const confirmPassErr = document.getElementById("forgot-confirm-password-error");
  const step2Btn = document.getElementById("btn-forgot-step2");
  const backBtn = document.getElementById("btn-forgot-back");

  emailInput?.addEventListener("blur", () => {
    setFieldError(emailInput, emailErr, validateEmail(emailInput.value));
  });

  otpInput?.addEventListener("blur", () => {
    const msg =
      validateRequired(otpInput.value, "mã xác nhận") ||
      (/^\d{6}$/.test(otpInput.value.trim()) ? "" : "Mã xác nhận gồm đúng 6 chữ số.");
    setFieldError(otpInput, otpErr, msg);
  });

  newPassInput?.addEventListener("blur", () => {
    setFieldError(newPassInput, newPassErr, validatePassword(newPassInput.value));
  });

  confirmPassInput?.addEventListener("blur", () => {
    const msg = !confirmPassInput.value
      ? "Vui lòng nhập lại mật khẩu mới."
      : confirmPassInput.value !== newPassInput.value
        ? "Mật khẩu xác nhận không khớp."
        : "";
    setFieldError(confirmPassInput, confirmPassErr, msg);
  });

  step1Form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    const emailMsg = validateEmail(emailInput.value);
    setFieldError(emailInput, emailErr, emailMsg);
    if (emailMsg) {
      emailInput.focus();
      return;
    }

    step1Btn.disabled = true;
    step1Btn.textContent = "Đang kiểm tra...";

    try {
      const users = usersCache.length ? usersCache : await api.list("users");
      const emailNorm = emailInput.value.trim().toLowerCase();
      const matched = users.find((u) => u.email.toLowerCase() === emailNorm);

      if (!matched) {
        showAlert(alertBox, "danger", "Không tìm thấy tài khoản nào ứng với email này.");
        emailInput.focus();
        return;
      }

      if (matched.status === "disabled") {
        showAlert(
          alertBox,
          "danger",
          "Tài khoản đang bị vô hiệu hóa nên không thể đặt lại mật khẩu."
        );
        return;
      }

      targetUser = matched;
      demoOtp = String(Math.floor(100000 + Math.random() * 900000));

      showAlert(
        alertBox,
        "info",
        `Đã tìm thấy tài khoản <strong>${matched.fullName}</strong>. Mã xác nhận mô phỏng của bạn là: <strong>${demoOtp}</strong>`
      );
      step1Form.hidden = true;
      step2Form.hidden = false;
      otpInput.focus();
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        error.message || "Không thể kiểm tra email. Vui lòng thử lại."
      );
    } finally {
      step1Btn.disabled = false;
      step1Btn.textContent = "Gửi mã xác nhận";
    }
  });

  backBtn?.addEventListener("click", () => {
    step2Form.hidden = true;
    step1Form.hidden = false;
    showAlert(alertBox, "", "");
    emailInput.focus();
  });

  step2Form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    const otpVal = otpInput.value.trim();
    const otpMsg =
      validateRequired(otpVal, "mã xác nhận") ||
      (!/^\d{6}$/.test(otpVal)
        ? "Mã xác nhận gồm đúng 6 chữ số."
        : otpVal !== demoOtp
          ? "Mã xác nhận không đúng. Vui lòng kiểm tra lại."
          : "");
    const passMsg = validatePassword(newPassInput.value);
    const confirmMsg = !confirmPassInput.value
      ? "Vui lòng nhập lại mật khẩu mới."
      : confirmPassInput.value !== newPassInput.value
        ? "Mật khẩu xác nhận không khớp."
        : "";

    setFieldError(otpInput, otpErr, otpMsg);
    setFieldError(newPassInput, newPassErr, passMsg);
    setFieldError(confirmPassInput, confirmPassErr, confirmMsg);

    const firstInvalid = [
      [otpMsg, otpInput],
      [passMsg, newPassInput],
      [confirmMsg, confirmPassInput],
    ].find(([msg]) => Boolean(msg));

    if (firstInvalid) {
      firstInvalid[1]?.focus();
      return;
    }

    if (!targetUser) {
      showAlert(alertBox, "danger", "Phiên khôi phục không hợp lệ. Vui lòng thử lại.");
      return;
    }

    step2Btn.disabled = true;
    step2Btn.textContent = "Đang cập nhật...";

    try {
      await api.update("users", targetUser.id, {
        password: newPassInput.value,
      });

      step2Form.reset();
      step2Form.hidden = true;
      showAlert(
        alertBox,
        "success",
        `Đặt lại mật khẩu thành công cho <strong>${targetUser.email}</strong>! <a href="./login.html">Đăng nhập ngay</a>`
      );
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        error.message || "Không thể cập nhật mật khẩu. Vui lòng thử lại."
      );
    } finally {
      step2Btn.disabled = false;
      step2Btn.textContent = "Đặt lại mật khẩu";
    }
  });
});
