import { api } from "../api.js";
import { getCurrentUser, setCurrentUser, validateEmail, setFieldError, showAlert } from "./auth.js";

const ROLE_LABELS = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" };
const STATUS_BADGES = { active: "badge-success", disabled: "badge-danger" };

const viewEl = document.getElementById("profile-view");
const formEl = document.getElementById("profile-edit-form");
const statusEl = document.getElementById("profile-form-status");
const nameInput = document.getElementById("pf-name");
const emailInput = document.getElementById("pf-email");
const classInput = document.getElementById("pf-class");

let currentUser = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function initials(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[parts.length - 1]?.[0] || "")).toUpperCase() || "?";
}

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("vi-VN");
}

function renderSummary(user) {
  viewEl.replaceChildren();

  const summary = el("div", "profile-summary");
  summary.append(el("span", "avatar-circle", initials(user.fullName)));
  const nameBlock = el("div");
  nameBlock.append(el("h3", "h5 mb-1", user.fullName));
  const badgeRow = el("div", "d-flex flex-wrap gap-1");
  badgeRow.append(
    el("span", "badge badge-info", ROLE_LABELS[user.role] || user.role),
    el("span", `badge ${STATUS_BADGES[user.status] || "badge-muted"}`, user.status === "active" ? "Đang hoạt động" : "Đã vô hiệu hóa")
  );
  nameBlock.append(badgeRow);
  summary.append(nameBlock);

  const dl = el("dl", "definition-list");
  [
    ["Email", user.email],
    ["Lớp / Bộ môn", user.className || user.department || "Chưa cập nhật"],
    ["Thành viên từ", formatDateTime(user.createdAt)],
    ["Cập nhật lần cuối", formatDateTime(user.updatedAt)],
  ].forEach(([term, desc]) => {
    dl.append(el("dt", null, term), el("dd", null, desc));
  });

  viewEl.append(summary, dl);
}

function validate() {
  let ok = true;
  const nameError = nameInput.value.trim().length < 2 ? "Họ tên phải có ít nhất 2 ký tự." : "";
  setFieldError(nameInput, document.getElementById("pf-name-error"), nameError);
  if (nameError) ok = false;

  const emailError = validateEmail(emailInput.value);
  setFieldError(emailInput, document.getElementById("pf-email-error"), emailError);
  if (emailError) ok = false;

  return ok;
}

function fillForm(user) {
  nameInput.value = user.fullName || "";
  emailInput.value = user.email || "";
  classInput.value = user.className || user.department || "";
  formEl.hidden = false;
}

async function load() {
  viewEl.replaceChildren(
    (() => {
      const box = el("div", "state-box");
      box.setAttribute("role", "status");
      [60, 80, 45].forEach((w) => {
        const line = el("div", "skeleton-line");
        line.style.width = w + "%";
        box.append(line);
      });
      return box;
    })()
  );
  formEl.hidden = true;
  try {
    const users = await api.list("users");
    if (!users.length) {
      viewEl.replaceChildren(el("div", "state-box", "Chưa có tài khoản nào trong db.json."));
      return;
    }
    const session = getCurrentUser();
    currentUser = users.find((u) => u.id === session?.id);
    renderSummary(currentUser);
    fillForm(currentUser);
  } catch (err) {
    viewEl.replaceChildren();
    const box = el("div", "state-box is-error");
    box.setAttribute("role", "alert");
    box.append(el("p", null, "Không tải được hồ sơ: " + err.message));
    const retry = el("button", "btn btn-outline", "Thử tải lại");
    retry.addEventListener("click", load);
    box.append(retry);
    viewEl.append(box);
  }
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !validate()) return;

  const patch = {
    fullName: nameInput.value.trim(),
    email: emailInput.value.trim(),
  };
  if (currentUser.role === "student") patch.className = classInput.value.trim();
  else patch.department = classInput.value.trim();

  try {
    currentUser = await api.update("users", currentUser.id, patch);
    setCurrentUser(currentUser, { refresh: true });
    renderSummary(currentUser);
    showAlert(statusEl, "success", "Đã lưu thay đổi hồ sơ.");
  } catch (err) {
    showAlert(statusEl, "danger", "Lỗi khi lưu: " + err.message);
  }
});

document.getElementById("pf-reset").addEventListener("click", async () => {
  await api.resetLocalCache();
  showAlert(statusEl, "info", "Đã khôi phục dữ liệu mock ban đầu.");
  load();
});

load();
