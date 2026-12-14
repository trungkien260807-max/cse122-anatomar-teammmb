/**
 * AnatomAR — Logic màn hình Đăng nhập (pages/login.html)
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

let cachedUsers = [];

function renderDemoAccounts(users) {
  const demoBox = document.getElementById("demo-accounts");
  if (!demoBox) return;

  const sampleEmails = [
    { label: "Sinh viên", email: "minhanh.sv@anatomar.edu.vn" },
    { label: "Giảng viên", email: "hung.gv@anatomar.edu.vn" },
    { label: "Quản trị", email: "admin@anatomar.edu.vn" },
    { label: "SV bị khóa", email: "thaovy.sv@anatomar.edu.vn" },
  ];

  const available = sampleEmails.filter((sample) =>
    users.some((u) => u.email.toLowerCase() === sample.email)
  );

  if (available.length === 0) {
    demoBox.hidden = true;
    return;
  }

  demoBox.hidden = false;
  const group = demoBox.querySelector(".demo-btn-group");
  group.innerHTML = available
    .map(
      (item) => `
      <button type="button" class="btn btn-outline btn-sm" data-demo-email="${item.email}">
        ${item.label}
      </button>
    `
    )
    .join("");

  group.querySelectorAll("[data-demo-email]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const emailInput = document.getElementById("login-email");
      const passwordInput = document.getElementById("login-password");
      if (emailInput) {
        emailInput.value = btn.getAttribute("data-demo-email") || "";
        setFieldError(emailInput, document.getElementById("login-email-error"), "");
      }
      if (passwordInput && !passwordInput.value) {
        passwordInput.value = "123456";
        setFieldError(
          passwordInput,
          document.getElementById("login-password-error"),
          ""
        );
      }
      emailInput?.focus();
    });
  });
}

async function initUsers() {
  const stateBox = document.getElementById("login-state");
  const form = document.getElementById("login-form");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang tải danh sách tài khoản từ <code>db.json</code>...</p>
      </div>
    `;
  }
  if (form) form.hidden = true;

  try {
    cachedUsers = await api.list("users");
    if (!Array.isArray(cachedUsers) || cachedUsers.length === 0) {
      if (stateBox) {
        stateBox.innerHTML = `
          <div class="state-box" role="status">
            <p>Chưa có tài khoản nào trong hệ thống. Vui lòng <a href="./register.html">đăng ký tài khoản mới</a>.</p>
          </div>
        `;
      }
      return;
    }

    if (stateBox) stateBox.hidden = true;
    if (form) form.hidden = false;
    // Không hiển thị tài khoản mẫu: bắt buộc đăng nhập bằng tài khoản đã đăng ký
    const demoBox = document.getElementById("demo-accounts");
    if (demoBox) demoBox.hidden = true;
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

document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();

  const alertBox = document.getElementById("login-alert");
  const currentUser = getCurrentUser();
  if (currentUser) {
    showAlert(
      alertBox,
      "info",
      `Bạn đang đăng nhập với tài khoản <strong>${currentUser.fullName}</strong> (${getRoleLabel(currentUser.role)}). <a href="${getDashboardPath(currentUser.role)}">Vào bảng điều khiển</a>`
    );
  }

  initUsers();

  const form = document.getElementById("login-form");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const emailError = document.getElementById("login-email-error");
  const passwordError = document.getElementById("login-password-error");
  const submitBtn = document.getElementById("btn-login-submit");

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
      const matched = users.find((u) => u.email.toLowerCase() === emailNorm);

      if (!matched) {
        showAlert(alertBox, "danger", "Email chưa được đăng ký trong hệ thống.");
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

      if (matched.password && matched.password !== passwordInput.value) {
        showAlert(alertBox, "danger", "Mật khẩu không chính xác. Vui lòng thử lại.");
        passwordInput.focus();
        return;
      }

      setCurrentUser(matched);
      const targetUrl = getDashboardPath(matched.role);
      showAlert(
        alertBox,
        "success",
        `Đăng nhập thành công! Đang chuyển hướng tới trang ${getRoleLabel(matched.role)}... <a href="${targetUrl}">Chuyển ngay</a>`
      );
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 650);
    } catch (error) {
      showAlert(
        alertBox,
        "danger",
        error.message || "Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại."
      );
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Đăng nhập";
    }
  });
});
