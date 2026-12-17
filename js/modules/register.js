/**
 * AnatomAR — Logic màn hình Đăng ký tài khoản (pages/register.html)
 */
import { api } from "../api.js";
import {
  bindPasswordToggles,
  getDashboardPath,
  setCurrentUser,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
  validateRequired,
} from "./auth.js";

let existingUsers = [];

async function loadExistingUsers() {
  const stateBox = document.getElementById("register-state");
  const form = document.getElementById("register-form");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang đồng bộ dữ liệu tài khoản...</p>
      </div>
    `;
  }
  if (form) form.hidden = true;

  try {
    existingUsers = await api.list("users");
    if (!Array.isArray(existingUsers)) existingUsers = [];
    if (stateBox) stateBox.hidden = true;
    if (form) form.hidden = false;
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

document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();
  loadExistingUsers();

  const form = document.getElementById("register-form");
  const alertBox = document.getElementById("register-alert");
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

  form?.addEventListener("submit", async (event) => {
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
    submitBtn.textContent = "Đang tạo tài khoản...";

    try {
      const users = existingUsers.length ? existingUsers : await api.list("users");
      const emailNorm = emailInput.value.trim().toLowerCase();
      const duplicate = users.some((u) => u.email.toLowerCase() === emailNorm);

      if (duplicate) {
        setFieldError(emailInput, emailErr, "Email này đã tồn tại trong hệ thống.");
        showAlert(
          alertBox,
          "danger",
          "Email đã được sử dụng. Vui lòng dùng email khác hoặc <a href='./login.html'>đăng nhập</a>."
        );
        emailInput.focus();
        return;
      }

      const role = roleSelect.value === "teacher" ? "teacher" : "student";
      const payload = {
        fullName: fullNameInput.value.trim(),
        email: emailNorm,
        role,
        status: "active",
        password: passwordInput.value,
      };
      if (role === "teacher") {
        payload.department = unitInput.value.trim();
      } else {
        payload.className = unitInput.value.trim();
      }

      const created = await api.create("users", payload);
      setCurrentUser(created);
      const targetUrl = getDashboardPath(created.role);

      showAlert(
        alertBox,
        "success",
        `Đăng ký thành công tài khoản <strong>${created.fullName}</strong>! Đang chuyển hướng... <a href="${targetUrl}">Vào ngay</a>`
      );
      form.reset();
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 800);
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        error.message || "Không thể đăng ký tài khoản lúc này. Vui lòng thử lại."
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Đăng ký tài khoản";
    }
  });
});
