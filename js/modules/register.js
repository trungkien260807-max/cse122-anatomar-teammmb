/**
 * AnatomAR — Logic màn hình Đăng ký tài khoản xác thực mã Email OTP 6 số (pages/register.html)
 * - Hỗ trợ đăng ký nhanh qua Google (Gmail), Facebook, Microsoft (Firebase Auth)
 * - Hỗ trợ đăng ký tài khoản riêng 2 bước:
 *     Bước 1: Điền thông tin + kiểm tra trùng email -> gửi mã OTP 6 chữ số về Email (EmailJS + hộp thư dự phòng)
 *     Bước 2: Nhập đúng mã OTP 6 chữ số còn hạn (2 phút) mới tạo bản ghi thực trong db.json (`users`)
 */
import { api } from "../api.js";
import {
  bindPasswordToggles,
  getDashboardPath,
  getRoleLabel,
  setCurrentUser,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
  validateRequired,
} from "./auth.js";
import {
  bindAuthConfigTriggers,
  bindSixDigitOtpWidget,
  formatSecondsMMSS,
  getOtpRemainingInfo,
  renderSocialAuthButtons,
  sendVerificationOtp,
  syncAuthPageTopbar,
  verifyOtpCode,
} from "./oauth-otp.js";

let existingUsers = [];
let pendingPayload = null;
let countdownTimerId = null;

function esc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

async function loadExistingUsers() {
  const stateBox = document.getElementById("register-state");
  const contentWrap = document.getElementById("register-content-wrap");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang đồng bộ dữ liệu tài khoản...</p>
      </div>
    `;
  }
  if (contentWrap) contentWrap.hidden = true;

  try {
    existingUsers = await api.list("users");
    if (!Array.isArray(existingUsers)) existingUsers = [];
    if (stateBox) stateBox.hidden = true;
    if (contentWrap) contentWrap.hidden = false;
  } catch (error) {
    if (stateBox) {
      stateBox.innerHTML = `
        <div class="state-box is-error" role="alert">
          <p>${error.message || "Không thể kết nối dữ liệu người dùng."}</p>
          <button type="button" id="btn-retry-register-load" class="btn btn-outline btn-sm">Thử lại</button>
        </div>
      `;
      document
        .getElementById("btn-retry-register-load")
        ?.addEventListener("click", loadExistingUsers);
    }
  }
}

function validateConfirmPassword(password, confirm) {
  if (!confirm) return "Vui lòng nhập lại mật khẩu xác nhận.";
  if (password !== confirm) return "Mật khẩu xác nhận không khớp.";
  return "";
}

function stopOtpTicker() {
  if (countdownTimerId) {
    clearInterval(countdownTimerId);
    countdownTimerId = null;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();
  bindAuthConfigTriggers();
  syncAuthPageTopbar("register");
  loadExistingUsers();

  const alertBox = document.getElementById("register-alert");
  const socialSection = document.getElementById("register-social-section");
  const stepPill1 = document.getElementById("reg-step-pill-1");
  const stepPill2 = document.getElementById("reg-step-pill-2");

  const formStep1 = document.getElementById("register-form");
  const formStep2 = document.getElementById("register-otp-form");

  const fullNameInput = document.getElementById("reg-fullname");
  const emailInput = document.getElementById("reg-email");
  const roleSelect = document.getElementById("reg-role");
  const unitLabel = document.getElementById("reg-unit-label");
  const unitInput = document.getElementById("reg-unit");
  const passwordInput = document.getElementById("reg-password");
  const confirmInput = document.getElementById("reg-confirm");
  const termsInput = document.getElementById("reg-terms");
  const submitBtn = document.getElementById("btn-register-submit");

  const fullNameErr = document.getElementById("reg-fullname-error");
  const emailErr = document.getElementById("reg-email-error");
  const unitErr = document.getElementById("reg-unit-error");
  const passwordErr = document.getElementById("reg-password-error");
  const confirmErr = document.getElementById("reg-confirm-error");
  const termsErr = document.getElementById("reg-terms-error");

  const otpSummary = document.getElementById("reg-otp-summary");
  const otpError = document.getElementById("reg-otp-error");
  const otpTimerBadge = document.getElementById("reg-otp-timer");
  const resendBtn = document.getElementById("btn-reg-resend-otp");
  const backStep1Btn = document.getElementById("btn-reg-back-step1");
  const verifyCreateBtn = document.getElementById("btn-verify-create");

  const otpWidget = bindSixDigitOtpWidget(document.getElementById("register-otp-boxes"), {
    onComplete: () => {
      if (otpError) otpError.textContent = "";
    },
  });

  renderSocialAuthButtons(document.getElementById("social-register-slot"), {
    compact: true,
    onSuccess: (socialUser, info) => {
      setCurrentUser(socialUser);
      const targetUrl = getDashboardPath(socialUser.role);
      showAlert(
        alertBox,
        "success",
        `Xác thực ${info?.provider?.label || "mạng xã hội"} thành công cho <strong>${esc(socialUser.fullName)}</strong> (${getRoleLabel(socialUser.role)})! Đang chuyển hướng... <a href="${targetUrl}">Vào ngay</a>`
      );
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 650);
    },
    onError: (msg) => showAlert(alertBox, "danger", esc(msg)),
  });

  function switchToStep(stepNumber, deliveryMode = "") {
    if (stepNumber === 2 && pendingPayload) {
      formStep1.hidden = true;
      formStep2.hidden = false;
      if (socialSection) socialSection.hidden = true;
      stepPill1.classList.remove("is-active");
      stepPill1.classList.add("is-done");
      stepPill2.classList.add("is-active");

      const viaNote =
        deliveryMode === "emailjs"
          ? "Mã xác thực đã được gửi tới hộp thư Email thật của bạn qua EmailJS."
          : "Mã xác thực đã được gửi tới Email (đồng thời hiển thị ở Hộp thư OTP dự phòng góc phải màn hình).";

      otpSummary.innerHTML = `
        <div><i class="bi bi-envelope-check-fill" aria-hidden="true"></i> Đã gửi mã OTP 6 chữ số tới <strong>${esc(pendingPayload.email)}</strong></div>
        <div class="small mt-1" style="color:#0f766e">${viaNote}</div>
      `;
      otpWidget?.clear();
      if (otpError) otpError.textContent = "";
      startOtpTicker();
      setTimeout(() => otpWidget?.focusFirst(), 60);
    } else {
      stopOtpTicker();
      formStep2.hidden = true;
      formStep1.hidden = false;
      if (socialSection) socialSection.hidden = false;
      stepPill1.classList.remove("is-done");
      stepPill1.classList.add("is-active");
      stepPill2.classList.remove("is-active");
    }
  }

  function startOtpTicker() {
    stopOtpTicker();
    const tick = () => {
      if (!pendingPayload) return;
      const info = getOtpRemainingInfo("register", pendingPayload.email);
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
    countdownTimerId = setInterval(tick, 1000);
  }

  roleSelect?.addEventListener("change", () => {
    const isTeacher = roleSelect.value === "teacher";
    if (unitLabel) {
      unitLabel.innerHTML = isTeacher
        ? 'Bộ môn / Khoa <span class="required-mark" aria-hidden="true">*</span>'
        : 'Lớp học phần <span class="required-mark" aria-hidden="true">*</span>';
    }
    if (unitInput) {
      unitInput.placeholder = isTeacher
        ? "Ví dụ: Bộ môn Giải phẫu học"
        : "Ví dụ: Y1-K47";
    }
  });

  fullNameInput?.addEventListener("blur", () => {
    const msg =
      validateRequired(fullNameInput.value, "họ và tên") ||
      (fullNameInput.value.trim().length < 2 ? "Họ và tên phải có ít nhất 2 ký tự." : "");
    setFieldError(fullNameInput, fullNameErr, msg);
  });

  emailInput?.addEventListener("blur", () => {
    setFieldError(emailInput, emailErr, validateEmail(emailInput.value));
  });

  unitInput?.addEventListener("blur", () => {
    const label = roleSelect?.value === "teacher" ? "bộ môn / khoa" : "lớp học phần";
    setFieldError(unitInput, unitErr, validateRequired(unitInput.value, label));
  });

  passwordInput?.addEventListener("blur", () => {
    setFieldError(passwordInput, passwordErr, validatePassword(passwordInput.value));
  });

  confirmInput?.addEventListener("blur", () => {
    setFieldError(
      confirmInput,
      confirmErr,
      validateConfirmPassword(passwordInput.value, confirmInput.value)
    );
  });

  // BƯỚC 1: KIỂM TRA HỢP LỆ & GỬI MÃ OTP 6 SỐ VỀ EMAIL
  formStep1?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    const nameMsg =
      validateRequired(fullNameInput.value, "họ và tên") ||
      (fullNameInput.value.trim().length < 2 ? "Họ và tên phải có ít nhất 2 ký tự." : "");
    const emailMsg = validateEmail(emailInput.value);
    const unitLabelText = roleSelect?.value === "teacher" ? "bộ môn / khoa" : "lớp học phần";
    const unitMsg = validateRequired(unitInput.value, unitLabelText);
    const passMsg = validatePassword(passwordInput.value);
    const confirmMsg = validateConfirmPassword(passwordInput.value, confirmInput.value);
    const termsMsg = termsInput.checked
      ? ""
      : "Bạn cần đồng ý với điều khoản sử dụng để tiếp tục.";

    setFieldError(fullNameInput, fullNameErr, nameMsg);
    setFieldError(emailInput, emailErr, emailMsg);
    setFieldError(unitInput, unitErr, unitMsg);
    setFieldError(passwordInput, passwordErr, passMsg);
    setFieldError(confirmInput, confirmErr, confirmMsg);
    setFieldError(termsInput, termsErr, termsMsg);

    const firstInvalid = [
      [nameMsg, fullNameInput],
      [emailMsg, emailInput],
      [unitMsg, unitInput],
      [passMsg, passwordInput],
      [confirmMsg, confirmInput],
      [termsMsg, termsInput],
    ].find(([msg]) => Boolean(msg));

    if (firstInvalid) {
      firstInvalid[1]?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Đang gửi mã OTP về Email...";

    try {
      const users = await api.list("users");
      existingUsers = Array.isArray(users) ? users : [];
      const emailNorm = emailInput.value.trim().toLowerCase();
      const duplicate = existingUsers.some((u) => (u.email || "").toLowerCase() === emailNorm);

      if (duplicate) {
        setFieldError(emailInput, emailErr, "Email này đã tồn tại trong hệ thống.");
        showAlert(
          alertBox,
          "danger",
          "Email đã được sử dụng. Vui lòng dùng email khác hoặc <a href='./login.html'><strong>đăng nhập</strong></a>."
        );
        emailInput.focus();
        return;
      }

      const role = roleSelect.value === "teacher" ? "teacher" : "student";
      const draft = {
        fullName: fullNameInput.value.trim(),
        email: emailNorm,
        role,
        status: "active",
        password: passwordInput.value,
        authProvider: "email-otp",
        emailVerified: true,
      };
      if (role === "teacher") draft.department = unitInput.value.trim();
      else draft.className = unitInput.value.trim();

      pendingPayload = draft;

      const delivery = await sendVerificationOtp({
        email: draft.email,
        fullName: draft.fullName,
        purpose: "register",
        onAutoFill: (code) => otpWidget?.setCode(code),
      });

      switchToStep(2, delivery.sentVia);
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        esc(error.message || "Không thể gửi mã xác thực lúc này. Vui lòng thử lại.")
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="bi bi-envelope-paper-fill" aria-hidden="true"></i> Gửi mã xác thực về Email`;
    }
  });

  // GỬI LẠI MÃ OTP
  resendBtn?.addEventListener("click", async () => {
    if (!pendingPayload) return;
    showAlert(alertBox, "", "");
    resendBtn.disabled = true;
    try {
      const delivery = await sendVerificationOtp({
        email: pendingPayload.email,
        fullName: pendingPayload.fullName,
        purpose: "register",
        onAutoFill: (code) => otpWidget?.setCode(code),
      });
      otpWidget?.clear();
      if (otpError) otpError.textContent = "";
      startOtpTicker();
      showAlert(
        alertBox,
        "info",
        delivery.sentVia === "emailjs"
          ? `Đã gửi lại mã OTP 6 chữ số mới tới <strong>${esc(pendingPayload.email)}</strong>.`
          : `Đã phát hành mã OTP 6 chữ số mới cho <strong>${esc(pendingPayload.email)}</strong> (xem Hộp thư OTP góc phải).`
      );
      otpWidget?.focusFirst();
    } catch (err) {
      showAlert(alertBox, "danger", esc(err.message));
      startOtpTicker();
    }
  });

  // QUAY LẠI BƯỚC 1 SỬA THÔNG TIN
  backStep1Btn?.addEventListener("click", () => {
    showAlert(alertBox, "", "");
    switchToStep(1);
    emailInput?.focus();
  });

  // BƯỚC 2: XÁC THỰC MÃ OTP & TẠO TÀI KHOẢN THỰC TRONG DB.JSON
  formStep2?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert(alertBox, "", "");

    if (!pendingPayload) {
      switchToStep(1);
      return;
    }

    const code = otpWidget?.getCode() || "";
    const check = verifyOtpCode({
      email: pendingPayload.email,
      purpose: "register",
      inputCode: code,
    });

    if (!check.valid) {
      otpWidget?.setInvalid(true);
      if (otpError) otpError.textContent = check.message;
      return;
    }

    otpWidget?.setInvalid(false);
    if (otpError) otpError.textContent = "";

    verifyCreateBtn.disabled = true;
    verifyCreateBtn.textContent = "Đang khởi tạo tài khoản...";

    try {
      const latestUsers = (await api.list("users")) || [];
      if (latestUsers.some((u) => (u.email || "").toLowerCase() === pendingPayload.email)) {
        showAlert(alertBox, "danger", "Email này vừa được đăng ký. Vui lòng đăng nhập.");
        switchToStep(1);
        return;
      }

      const created = await api.create("users", {
        ...pendingPayload,
        createdAt: new Date().toISOString(),
      });

      stopOtpTicker();
      setCurrentUser(created);
      const targetUrl = getDashboardPath(created.role);

      showAlert(
        alertBox,
        "success",
        `Xác thực Email thành công! Đã tạo tài khoản <strong>${esc(created.fullName)}</strong> (${getRoleLabel(created.role)}). Đang chuyển hướng... <a href="${targetUrl}">Vào ngay</a>`
      );
      formStep1.reset();
      pendingPayload = null;
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 750);
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        esc(error.message || "Không thể lưu tài khoản mới. Vui lòng thử lại.")
      );
    } finally {
      verifyCreateBtn.disabled = false;
      verifyCreateBtn.innerHTML = `<i class="bi bi-check2-circle" aria-hidden="true"></i> Xác thực mã &amp; Tạo tài khoản`;
    }
  });
});
