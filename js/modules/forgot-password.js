/**
 * AnatomAR — Logic màn hình Quên mật khẩu xác thực Email OTP 6 số (pages/forgot-password.html)
 * - Gửi mã OTP 6 chữ số về Email qua EmailJS + Hộp thư OTP trực quan dự phòng
 * - Hỗ trợ cả đặt mật khẩu riêng cho tài khoản đã đăng ký qua Google / Facebook
 */
import { api } from "../api.js";
import {
  bindPasswordToggles,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
} from "./auth.js";
import {
  bindAuthConfigTriggers,
  bindSixDigitOtpWidget,
  formatSecondsMMSS,
  getOtpRemainingInfo,
  sendVerificationOtp,
  syncAuthPageTopbar,
  verifyOtpCode,
} from "./oauth-otp.js";

let usersCache = [];
let targetUser = null;
let forgotTimerId = null;

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function stopTicker() {
  if (forgotTimerId) {
    clearInterval(forgotTimerId);
    forgotTimerId = null;
  }
}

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
  bindAuthConfigTriggers();
  syncAuthPageTopbar("forgot");
  loadUsers();

  const alertBox = document.getElementById("forgot-alert");
  const step1Form = document.getElementById("forgot-step-1");
  const step2Form = document.getElementById("forgot-step-2");

  const emailInput = document.getElementById("forgot-email");
  const emailErr = document.getElementById("forgot-email-error");
  const step1Btn = document.getElementById("btn-forgot-step1");

  const otpSummary = document.getElementById("forgot-otp-summary");
  const otpErr = document.getElementById("forgot-otp-error");
  const otpTimerBadge = document.getElementById("forgot-otp-timer");
  const resendBtn = document.getElementById("btn-forgot-resend");
  const newPassInput = document.getElementById("forgot-new-password");
  const newPassErr = document.getElementById("forgot-new-password-error");
  const confirmPassInput = document.getElementById("forgot-confirm-password");
  const confirmPassErr = document.getElementById("forgot-confirm-password-error");
  const step2Btn = document.getElementById("btn-forgot-step2");
  const backBtn = document.getElementById("btn-forgot-back");

  const otpWidget = bindSixDigitOtpWidget(document.getElementById("forgot-otp-boxes"), {
    onComplete: () => {
      if (otpErr) otpErr.textContent = "";
    },
  });

  function startTicker() {
    stopTicker();
    const tick = () => {
      if (!targetUser) return;
      const info = getOtpRemainingInfo("reset_password", targetUser.email);
      if (info.expiryLeftSec > 0) {
        otpTimerBadge.classList.remove("is-expired");
        otpTimerBadge.innerHTML = `<i class="bi bi-stopwatch" aria-hidden="true"></i> Hiệu lực: ${formatSecondsMMSS(info.expiryLeftSec)}`;
      } else {
        otpTimerBadge.classList.add("is-expired");
        otpTimerBadge.innerHTML = `<i class="bi bi-exclamation-circle" aria-hidden="true"></i> Mã đã hết hạn`;
      }

      if (info.cooldownLeftSec > 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = `Gửi lại mã (${info.cooldownLeftSec}s)`;
      } else {
        resendBtn.disabled = false;
        resendBtn.textContent = "Gửi lại mã mới";
      }
    };
    tick();
    forgotTimerId = setInterval(tick, 1000);
  }

  emailInput?.addEventListener("blur", () => {
    setFieldError(emailInput, emailErr, validateEmail(emailInput.value));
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
    step1Btn.textContent = "Đang gửi mã OTP...";

    try {
      const users = (await api.list("users")) || usersCache;
      const emailNorm = emailInput.value.trim().toLowerCase();
      const matched = (users || []).find((u) => (u.email || "").toLowerCase() === emailNorm);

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
      const delivery = await sendVerificationOtp({
        email: matched.email,
        fullName: matched.fullName || matched.name || "",
        purpose: "reset_password",
        onAutoFill: (code) => otpWidget?.setCode(code),
      });

      otpSummary.innerHTML = `
        <div><i class="bi bi-envelope-check-fill" aria-hidden="true"></i> Tài khoản: <strong>${esc(matched.fullName || matched.email)}</strong> (${esc(matched.email)})</div>
        <div class="small mt-1" style="color:#0f766e">${
          delivery.sentVia === "emailjs"
            ? "Mã OTP 6 chữ số đã được gửi tới hộp thư Email của bạn."
            : "Mã OTP 6 chữ số đã được gửi (xem Hộp thư OTP dự phòng ở góc phải màn hình)."
        }</div>
      `;

      otpWidget?.clear();
      if (otpErr) otpErr.textContent = "";
      step1Form.hidden = true;
      step2Form.hidden = false;
      startTicker();
      setTimeout(() => otpWidget?.focusFirst(), 60);
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        esc(error.message || "Không thể gửi mã xác thực. Vui lòng thử lại.")
      );
    } finally {
      step1Btn.disabled = false;
      step1Btn.innerHTML = `<i class="bi bi-envelope-paper-fill" aria-hidden="true"></i> Gửi mã OTP 6 số về Email`;
    }
  });

  resendBtn?.addEventListener("click", async () => {
    if (!targetUser) return;
    showAlert(alertBox, "", "");
    resendBtn.disabled = true;
    try {
      await sendVerificationOtp({
        email: targetUser.email,
        fullName: targetUser.fullName || targetUser.name || "",
        purpose: "reset_password",
        onAutoFill: (code) => otpWidget?.setCode(code),
      });
      otpWidget?.clear();
      if (otpErr) otpErr.textContent = "";
      startTicker();
      showAlert(alertBox, "info", `Đã gửi mã OTP 6 chữ số mới tới <strong>${esc(targetUser.email)}</strong>.`);
    } catch (err) {
      showAlert(alertBox, "danger", esc(err.message));
      startTicker();
    }
  });

  backBtn?.addEventListener("click", () => {
    stopTicker();
    step2Form.hidden = true;
    step1Form.hidden = false;
    showAlert(alertBox, "", "");
    emailInput.focus();
  });

  step2Form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    if (!targetUser) {
      showAlert(alertBox, "danger", "Phiên khôi phục không hợp lệ. Vui lòng thử lại.");
      return;
    }

    const code = otpWidget?.getCode() || "";
    // Kiểm tra biểu mẫu trước khi xác thực OTP: mã đúng sẽ bị tiêu tốn ngay sau khi verify thành công
    const passMsg = validatePassword(newPassInput.value);
    const confirmMsg = !confirmPassInput.value
      ? "Vui lòng nhập lại mật khẩu mới."
      : confirmPassInput.value !== newPassInput.value
      ? "Mật khẩu xác nhận không khớp."
      : "";

    setFieldError(newPassInput, newPassErr, passMsg);
    setFieldError(confirmPassInput, confirmPassErr, confirmMsg);

    if (passMsg) {
      newPassInput.focus();
      return;
    }
    if (confirmMsg) {
      confirmPassInput.focus();
      return;
    }

    const otpCheck = verifyOtpCode({
      email: targetUser.email,
      purpose: "reset_password",
      inputCode: code,
    });
    otpWidget?.setInvalid(!otpCheck.valid);
    if (otpErr) otpErr.textContent = otpCheck.valid ? "" : otpCheck.message;
    if (!otpCheck.valid) return;

    step2Btn.disabled = true;
    step2Btn.textContent = "Đang cập nhật...";

    try {
      await api.update("users", targetUser.id, {
        password: newPassInput.value,
        emailVerified: true,
      });

      stopTicker();
      step2Form.reset();
      otpWidget?.clear();
      step2Form.hidden = true;
      showAlert(
        alertBox,
        "success",
        `Đặt lại mật khẩu thành công cho <strong>${esc(targetUser.email)}</strong>! <a href="./login.html"><strong>Đăng nhập ngay</strong></a>`
      );
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        esc(error.message || "Không thể cập nhật mật khẩu. Vui lòng thử lại.")
      );
    } finally {
      step2Btn.disabled = false;
      step2Btn.innerHTML = `<i class="bi bi-check2-circle" aria-hidden="true"></i> Đặt lại mật khẩu`;
    }
  });
});
