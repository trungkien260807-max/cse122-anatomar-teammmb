import { accessReady } from "./page-access.js";
/**
 * AnatomAR — Logic màn hình Quản lý người dùng (TASK-16)
 * CRUD: C/R/U/D (Vô hiệu hóa mềm) trên thực thể `users` qua js/api.js
 */
import { api } from "../api.js";
import {
  getCurrentUser,
  setFieldError,
  showAlert,
  validateEmail,
  validatePassword,
  validateRequired,
} from "./auth.js";

const ROOT_ADMIN_ID = "u-06";

const ROLE_META = {
  student: { label: "Sinh viên", badge: "badge-success", avatar: "is-student" },
  teacher: { label: "Giảng viên", badge: "badge-info", avatar: "is-teacher" },
  admin: { label: "Quản trị viên", badge: "badge-warning", avatar: "is-admin" },
};

const state = {
  users: [],
  filters: {
    search: "",
    role: "all",
    status: "all",
  },
  editingUserId: null,
  pendingStatusTarget: null, // { user, nextStatus }
};

const el = {
  appShell: document.getElementById("organ-app-shell"),
  btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  adminLabel: document.getElementById("active-admin-label"),
  apiHealthDot: document.getElementById("api-health-dot"),
  syncBadge: document.getElementById("users-sync-badge"),
  btnRefresh: document.getElementById("btn-refresh-users"),
  btnOpenCreate: document.getElementById("btn-open-create-user"),
  usersAlert: document.getElementById("users-alert"),
  pageState: document.getElementById("users-page-state"),
  workspace: document.getElementById("users-workspace"),

  // Stats
  statTotal: document.getElementById("stat-total-users"),
  statActive: document.getElementById("stat-active-users"),
  statDisabled: document.getElementById("stat-disabled-users"),
  statRoles: document.getElementById("stat-role-breakdown"),
  filteredCount: document.getElementById("filtered-users-count"),

  // Filters
  searchInput: document.getElementById("user-search-input"),
  roleFilter: document.getElementById("user-role-filter"),
  statusFilter: document.getElementById("user-status-filter"),
  btnResetFilters: document.getElementById("btn-reset-user-filters"),
  tableContainer: document.getElementById("users-table-container"),

  // Modal Create / Edit
  userModal: document.getElementById("user-form-modal"),
  modalTitle: document.getElementById("user-modal-title"),
  btnCloseModal: document.getElementById("btn-close-user-modal"),
  btnCancelModal: document.getElementById("btn-cancel-user-modal"),
  form: document.getElementById("user-crud-form"),
  inputId: document.getElementById("form-user-id"),
  inputFullName: document.getElementById("form-fullname"),
  inputEmail: document.getElementById("form-email"),
  inputRole: document.getElementById("form-role"),
  inputStatus: document.getElementById("form-status"),
  inputUnit: document.getElementById("form-unit"),
  unitLabel: document.getElementById("form-unit-label"),
  inputPassword: document.getElementById("form-password"),
  passwordLabel: document.getElementById("form-password-label"),
  errFullName: document.getElementById("err-fullname"),
  errEmail: document.getElementById("err-email"),
  errUnit: document.getElementById("err-unit"),
  errPassword: document.getElementById("err-password"),
  modalAlert: document.getElementById("user-modal-alert"),
  btnSaveUser: document.getElementById("btn-save-user"),

  // Modal Confirm Soft Delete / Reactivate
  confirmModal: document.getElementById("confirm-status-modal"),
  confirmIcon: document.getElementById("confirm-status-icon"),
  confirmTitle: document.getElementById("confirm-status-title"),
  confirmDesc: document.getElementById("confirm-status-desc"),
  btnCancelStatus: document.getElementById("btn-cancel-status"),
  btnConfirmStatus: document.getElementById("btn-confirm-status"),
};

function getInitials(name) {
  const parts = String(name || "?").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function showPageState(type, message) {
  el.workspace.hidden = true;
  el.pageState.hidden = false;

  if (type === "loading") {
    el.pageState.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p class="mb-0">${message}</p>
      </div>
    `;
  } else if (type === "error") {
    el.pageState.innerHTML = `
      <div class="state-box is-error" role="alert">
        <p class="mb-2">${message}</p>
        <button type="button" id="btn-retry-users" class="btn btn-primary btn-sm">Thử tải lại</button>
      </div>
    `;
    document.getElementById("btn-retry-users")?.addEventListener("click", loadUsers);
  }
}

function renderStats() {
  const total = state.users.length;
  const active = state.users.filter((u) => u.status === "active").length;
  const disabled = total - active;
  const sv = state.users.filter((u) => u.role === "student").length;
  const gv = state.users.filter((u) => u.role === "teacher").length;
  const qt = state.users.filter((u) => u.role === "admin").length;

  el.statTotal.textContent = String(total);
  el.statActive.textContent = String(active);
  el.statDisabled.textContent = String(disabled);
  el.statRoles.textContent = `${sv} SV · ${gv} GV · ${qt} QT`;
}

function getFilteredUsers() {
  const q = state.filters.search.trim().toLowerCase();
  return state.users.filter((u) => {
    if (state.filters.role !== "all" && u.role !== state.filters.role) return false;
    if (state.filters.status !== "all" && u.status !== state.filters.status) return false;
    if (q) {
      const hay = `${u.fullName || ""} ${u.email || ""} ${u.className || ""} ${u.department || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderTable() {
  const rows = getFilteredUsers();
  el.filteredCount.textContent = String(rows.length);

  if (!rows.length) {
    el.tableContainer.innerHTML = `
      <div class="state-box">
        <p class="mb-2">Không tìm thấy tài khoản nào khớp với bộ lọc hiện tại.</p>
        <button type="button" id="btn-empty-reset-users" class="btn btn-outline btn-sm">Xem tất cả tài khoản</button>
      </div>
    `;
    document.getElementById("btn-empty-reset-users")?.addEventListener("click", resetFilters);
    return;
  }

  el.tableContainer.innerHTML = `
    <table class="admin-data-table">
      <thead>
        <tr>
          <th>Người dùng</th>
          <th>Vai trò</th>
          <th>Lớp / Bộ môn</th>
          <th>Trạng thái</th>
          <th>Ngày tạo</th>
          <th class="text-end">Thao tác</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map((u) => {
            const roleInfo = ROLE_META[u.role] || { label: u.role, badge: "badge-muted", avatar: "" };
            const isActive = u.status === "active";
            const isRootAdmin = u.id === ROOT_ADMIN_ID;
            const unitText = u.className || u.department || "Hệ thống";
            const dateStr = u.createdAt
              ? new Date(u.createdAt).toLocaleDateString("vi-VN")
              : "—";

            const toggleBtnHtml = isRootAdmin
              ? `<span class="badge badge-muted" title="Tài khoản Quản trị viên gốc được bảo vệ"><i class="bi bi-lock-fill" aria-hidden="true"></i> Admin gốc</span>`
              : isActive
              ? `<button type="button" class="btn btn-sm btn-soft-danger" data-action="disable" data-user-id="${u.id}">
                   <i class="bi bi-person-slash" aria-hidden="true"></i> Vô hiệu hóa
                 </button>`
              : `<button type="button" class="btn btn-sm btn-soft-success" data-action="activate" data-user-id="${u.id}">
                   <i class="bi bi-person-check" aria-hidden="true"></i> Kích hoạt
                 </button>`;

            return `
              <tr>
                <td>
                  <div class="user-cell">
                    <span class="user-avatar ${roleInfo.avatar}" aria-hidden="true">${getInitials(u.fullName)}</span>
                    <div>
                      <div class="user-cell-name">${u.fullName}</div>
                      <div class="user-cell-email">${u.email}</div>
                    </div>
                  </div>
                </td>
                <td><span class="badge ${roleInfo.badge}">${roleInfo.label}</span></td>
                <td>${unitText}</td>
                <td>
                  <span class="badge ${isActive ? "badge-success" : "badge-danger"}">
                    ${isActive ? "Hoạt động" : "Vô hiệu hóa"}
                  </span>
                </td>
                <td class="text-secondary small">${dateStr}</td>
                <td class="text-end">
                  <div class="row-actions">
                    <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-user-id="${u.id}">
                      <i class="bi bi-pencil-square" aria-hidden="true"></i> Sửa
                    </button>
                    ${toggleBtnHtml}
                  </div>
                </td>
              </tr>
            `;
          })
          .join("")}
      </tbody>
    </table>
  `;

  el.tableContainer.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      const user = state.users.find((u) => u.id === btn.dataset.userId);
      if (!user) return;
      if (action === "edit") openEditModal(user);
      else if (action === "disable") openConfirmStatusModal(user, "disabled");
      else if (action === "activate") openConfirmStatusModal(user, "active");
    });
  });
}

function resetFilters() {
  state.filters = { search: "", role: "all", status: "all" };
  el.searchInput.value = "";
  el.roleFilter.value = "all";
  el.statusFilter.value = "all";
  renderTable();
}

function updateUnitFieldByRole(role) {
  if (role === "teacher") {
    el.unitLabel.textContent = "Bộ môn / Khoa";
    el.inputUnit.placeholder = "Ví dụ: Bộ môn Giải phẫu học";
  } else if (role === "admin") {
    el.unitLabel.textContent = "Đơn vị quản trị";
    el.inputUnit.placeholder = "Ví dụ: Ban quản trị AnatomAR";
  } else {
    el.unitLabel.textContent = "Lớp học phần";
    el.inputUnit.placeholder = "Ví dụ: Y1-K47";
  }
}

function clearFormErrors() {
  setFieldError(el.inputFullName, el.errFullName, "");
  setFieldError(el.inputEmail, el.errEmail, "");
  setFieldError(el.inputUnit, el.errUnit, "");
  setFieldError(el.inputPassword, el.errPassword, "");
  showAlert(el.modalAlert, "", "");
}

function openCreateModal() {
  state.editingUserId = null;
  el.form.reset();
  clearFormErrors();
  el.inputId.value = "";
  el.modalTitle.textContent = "Thêm tài khoản mới";
  el.inputRole.disabled = false;
  el.inputStatus.disabled = false;
  el.inputRole.value = "student";
  el.inputStatus.value = "active";
  updateUnitFieldByRole("student");
  el.passwordLabel.innerHTML = 'Mật khẩu <span class="text-danger">*</span>';
  el.inputPassword.placeholder = "Tối thiểu 6 ký tự";
  el.userModal.hidden = false;
  el.inputFullName.focus();
}

function openEditModal(user) {
  state.editingUserId = user.id;
  clearFormErrors();
  el.inputId.value = user.id;
  el.modalTitle.textContent = `Chỉnh sửa tài khoản — ${user.fullName}`;
  el.inputFullName.value = user.fullName || "";
  el.inputEmail.value = user.email || "";
  el.inputRole.value = user.role || "student";
  el.inputStatus.value = user.status || "active";
  el.inputUnit.value = user.className || user.department || "";
  el.inputPassword.value = "";

  const isRoot = user.id === ROOT_ADMIN_ID;
  el.inputRole.disabled = isRoot;
  el.inputStatus.disabled = isRoot;

  updateUnitFieldByRole(user.role);
  el.passwordLabel.textContent = "Mật khẩu mới (để trống để giữ nguyên)";
  el.inputPassword.placeholder = "Nhập nếu muốn đổi mật khẩu...";
  el.userModal.hidden = false;
  el.inputFullName.focus();
}

function closeUserModal() {
  el.userModal.hidden = true;
  state.editingUserId = null;
}

function openConfirmStatusModal(user, nextStatus) {
  if (user.id === ROOT_ADMIN_ID && nextStatus === "disabled") return;
  state.pendingStatusTarget = { user, nextStatus };
  const isDisabling = nextStatus === "disabled";

  el.confirmIcon.className = isDisabling ? "confirm-icon is-warning" : "confirm-icon is-success";
  el.confirmIcon.innerHTML = isDisabling
    ? `<i class="bi bi-person-slash" aria-hidden="true"></i>`
    : `<i class="bi bi-person-check" aria-hidden="true"></i>`;
  el.confirmTitle.textContent = isDisabling
    ? "Xác nhận vô hiệu hóa tài khoản"
    : "Xác nhận kích hoạt lại tài khoản";
  el.confirmDesc.innerHTML = isDisabling
    ? `Tài khoản <strong>${user.fullName}</strong> (${user.email}) sẽ bị khóa đăng nhập (xóa mềm) và có thể kích hoạt lại bất cứ lúc nào.`
    : `Tài khoản <strong>${user.fullName}</strong> (${user.email}) sẽ được mở khóa và hoạt động trở lại bình thường.`;
  el.btnConfirmStatus.textContent = isDisabling ? "Vô hiệu hóa" : "Kích hoạt lại";
  el.confirmModal.hidden = false;
  el.btnConfirmStatus.focus();
}

function closeConfirmStatusModal() {
  el.confirmModal.hidden = true;
  state.pendingStatusTarget = null;
}

async function handleSaveUser(e) {
  e.preventDefault();
  clearFormErrors();

  const fullName = el.inputFullName.value.trim();
  const email = el.inputEmail.value.trim().toLowerCase();
  const role = el.inputRole.value;
  const status = el.inputStatus.value;
  const unitVal = el.inputUnit.value.trim();
  const password = el.inputPassword.value;
  const isEditing = Boolean(state.editingUserId);

  const nameMsg =
    validateRequired(fullName, "họ và tên") ||
    (fullName.length < 2 ? "Họ và tên phải có ít nhất 2 ký tự." : "");
  let emailMsg = validateEmail(email);
  if (!emailMsg) {
    const duplicate = state.users.some(
      (u) => u.email.toLowerCase() === email && u.id !== state.editingUserId
    );
    if (duplicate) {
      emailMsg = "Email này đã được sử dụng bởi một tài khoản khác.";
    }
  }
  const passMsg =
    !isEditing || password.length > 0 ? validatePassword(password, 6) : "";

  setFieldError(el.inputFullName, el.errFullName, nameMsg);
  setFieldError(el.inputEmail, el.errEmail, emailMsg);
  setFieldError(el.inputPassword, el.errPassword, passMsg);

  if (nameMsg || emailMsg || passMsg) {
    if (nameMsg) el.inputFullName.focus();
    else if (emailMsg) el.inputEmail.focus();
    else el.inputPassword.focus();
    return;
  }

  const payload = {
    fullName,
    email,
    role: state.editingUserId === ROOT_ADMIN_ID ? "admin" : role,
    status: state.editingUserId === ROOT_ADMIN_ID ? "active" : status,
  };
  if (payload.role === "teacher") {
    payload.department = unitVal || "Bộ môn Giải phẫu học";
    payload.className = "";
  } else if (payload.role === "student") {
    payload.className = unitVal || "Y1-K47";
    payload.department = "";
  } else {
    payload.department = unitVal || "Ban quản trị AnatomAR";
    payload.className = "";
  }
  if (password) payload.password = password;

  el.btnSaveUser.disabled = true;
  try {
    if (isEditing) {
      const updated = await api.update("users", state.editingUserId, payload);
      const idx = state.users.findIndex((u) => u.id === state.editingUserId);
      if (idx !== -1) state.users[idx] = { ...state.users[idx], ...updated };
      closeUserModal();
      renderStats();
      renderTable();
      showAlert(el.usersAlert, "success", `Đã cập nhật tài khoản <strong>${fullName}</strong> thành công.`);
    } else {
      const created = await api.create("users", {
        id: `u-${Date.now()}`,
        ...payload,
      });
      state.users.unshift(created);
      closeUserModal();
      renderStats();
      renderTable();
      showAlert(el.usersAlert, "success", `Đã tạo mới tài khoản <strong>${fullName}</strong> (${email}).`);
    }
  } catch (err) {
    showAlert(el.modalAlert, "danger", `Không thể lưu tài khoản: ${err.message}`);
  } finally {
    el.btnSaveUser.disabled = false;
  }
}

async function handleConfirmStatusChange() {
  if (!state.pendingStatusTarget) return;
  const { user, nextStatus } = state.pendingStatusTarget;
  el.btnConfirmStatus.disabled = true;

  try {
    const updated =
      nextStatus === "disabled"
        ? await api.archive("users", user.id, "disabled")
        : await api.update("users", user.id, { status: "active" });

    const idx = state.users.findIndex((u) => u.id === user.id);
    if (idx !== -1) state.users[idx] = { ...state.users[idx], ...updated };
    closeConfirmStatusModal();
    renderStats();
    renderTable();
    showAlert(
      el.usersAlert,
      "success",
      nextStatus === "disabled"
        ? `Đã vô hiệu hóa tài khoản <strong>${user.fullName}</strong>.`
        : `Đã kích hoạt lại tài khoản <strong>${user.fullName}</strong>.`
    );
  } catch (err) {
    closeConfirmStatusModal();
    showAlert(el.usersAlert, "danger", `Thao tác thất bại: ${err.message}`);
  } finally {
    el.btnConfirmStatus.disabled = false;
  }
}

async function loadUsers({ silent = false } = {}) {
  if (!silent) {
    showPageState("loading", "Đang tải danh sách tài khoản từ Mock API...");
  }
  try {
    const [statusInfo, users] = await Promise.all([
      api.checkServerStatus(),
      api.list("users"),
    ]);

    state.users = Array.isArray(users) ? users : [];
    el.pageState.hidden = true;
    el.workspace.hidden = false;

    const isRemote = statusInfo.mode === "json-server";
    if (el.apiHealthDot) {
      el.apiHealthDot.className = isRemote ? "api-dot is-online" : "api-dot";
      el.apiHealthDot.title = isRemote ? "JSON Server (127.0.0.1:3000)" : "LocalStorage Fallback";
    }
    el.syncBadge.textContent = `Đồng bộ · ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

    renderStats();
    renderTable();
  } catch (err) {
    if (!silent) {
      showPageState("error", `Không thể tải danh sách người dùng: ${err.message}`);
    }
  }
}

function bindEvents() {
  // Sidebar toggle
  el.btnSidebarToggle?.addEventListener("click", () => {
    if (!el.appShell) return;
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
      const open = el.appShell.classList.toggle("sidebar-drawer-open");
      el.btnSidebarToggle.setAttribute("aria-expanded", String(open));
      if (el.sidebarBackdrop) el.sidebarBackdrop.hidden = !open;
    } else {
      const collapsed = el.appShell.classList.toggle("is-sidebar-collapsed");
      el.btnSidebarToggle.setAttribute("aria-expanded", String(!collapsed));
    }
  });

  el.sidebarBackdrop?.addEventListener("click", () => {
    el.appShell?.classList.remove("sidebar-drawer-open");
    el.btnSidebarToggle?.setAttribute("aria-expanded", "false");
    if (el.sidebarBackdrop) el.sidebarBackdrop.hidden = true;
  });

  // Filters
  el.searchInput?.addEventListener("input", () => {
    state.filters.search = el.searchInput.value;
    renderTable();
  });
  el.roleFilter?.addEventListener("change", () => {
    state.filters.role = el.roleFilter.value;
    renderTable();
  });
  el.statusFilter?.addEventListener("change", () => {
    state.filters.status = el.statusFilter.value;
    renderTable();
  });
  el.btnResetFilters?.addEventListener("click", resetFilters);

  // Actions
  el.btnRefresh?.addEventListener("click", async () => {
    await loadUsers({ silent: true });
    showAlert(el.usersAlert, "success", "Đã làm mới danh sách người dùng mới nhất.");
  });
  el.btnOpenCreate?.addEventListener("click", openCreateModal);

  // Form Modal
  el.inputRole?.addEventListener("change", () => updateUnitFieldByRole(el.inputRole.value));
  el.btnCloseModal?.addEventListener("click", closeUserModal);
  el.btnCancelModal?.addEventListener("click", closeUserModal);
  el.form?.addEventListener("submit", handleSaveUser);

  // Confirm Modal
  el.btnCancelStatus?.addEventListener("click", closeConfirmStatusModal);
  el.btnConfirmStatus?.addEventListener("click", handleConfirmStatusChange);

  // Phím Escape đóng modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!el.userModal.hidden) closeUserModal();
      if (!el.confirmModal.hidden) closeConfirmStatusModal();
    }
  });

  // Tự động đồng bộ ngầm theo dữ liệu thực tế (khi quay lại tab / tab khác đăng ký tài khoản mới)
  const silentSync = () => {
    if (!document.hidden && el.userModal.hidden && el.confirmModal.hidden) {
      loadUsers({ silent: true });
    }
  };
  window.addEventListener("focus", silentSync);
  document.addEventListener("visibilitychange", silentSync);
  window.addEventListener("storage", silentSync);
  setInterval(silentSync, 15000);
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!await accessReady) return;
  const sessionUser = getCurrentUser();
  if (sessionUser?.fullName && el.adminLabel) {
    el.adminLabel.textContent = sessionUser.fullName;
  }
  bindEvents();
  await loadUsers();
});
