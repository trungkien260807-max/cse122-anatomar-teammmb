import { accessReady } from "./page-access.js";
/**
 * AnatomAR — Logic màn hình Cấu hình hệ cơ quan (TASK-17)
 * CRUD: C/R/U & Lưu trữ mềm (archived) trên thực thể `bodySystems` qua js/api.js
 */
import { api } from "../api.js";
import { getCurrentUser, setFieldError, showAlert, validateRequired } from "./auth.js";

const CODE_REGEX = /^[A-Z0-9_]{2,24}$/;
const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

async function announceSystem(system, isNew) {
  if (system.status !== "active") return;
  const users = await api.list("users");
  for (const user of users) {
    if (user.status !== "active" || user.role === "admin" ||
        user.notificationPrefs?.adminAnnouncements === false) continue;
    await api.create("notifications", {
      userId: user.id, type: "system", status: "unread",
      title: isNew ? "Hệ cơ quan mới" : "Cập nhật hệ cơ quan",
      body: system.name,
    });
  }
}

const state = {
  systems: [],
  organs: [],
  models: [],
  questions: [],
  filters: {
    search: "",
    status: "all",
  },
  editingSystemId: null,
  pendingArchiveTarget: null, // { system, nextStatus }
};

const el = {
  appShell: document.getElementById("organ-app-shell"),
  btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  adminLabel: document.getElementById("active-admin-label"),
  apiHealthDot: document.getElementById("api-health-dot"),
  syncBadge: document.getElementById("systems-sync-badge"),
  btnRefresh: document.getElementById("btn-refresh-systems"),
  btnOpenCreate: document.getElementById("btn-open-create-system"),
  systemsAlert: document.getElementById("systems-alert"),
  pageState: document.getElementById("systems-page-state"),
  workspace: document.getElementById("systems-workspace"),

  // Stats
  statTotal: document.getElementById("stat-total-systems"),
  statActive: document.getElementById("stat-active-systems"),
  statArchived: document.getElementById("stat-archived-systems"),
  statLinked: document.getElementById("stat-linked-assets"),
  filteredCount: document.getElementById("filtered-systems-count"),

  // Filters & Grid
  searchInput: document.getElementById("system-search-input"),
  statusFilter: document.getElementById("system-status-filter"),
  btnResetFilters: document.getElementById("btn-reset-system-filters"),
  cardGrid: document.getElementById("systems-card-grid"),

  // Modal Create / Edit
  formModal: document.getElementById("system-form-modal"),
  modalTitle: document.getElementById("system-modal-title"),
  btnCloseModal: document.getElementById("btn-close-system-modal"),
  btnCancelModal: document.getElementById("btn-cancel-system-modal"),
  form: document.getElementById("system-crud-form"),
  inputId: document.getElementById("form-sys-id"),
  inputCode: document.getElementById("form-sys-code"),
  inputStatus: document.getElementById("form-sys-status"),
  inputName: document.getElementById("form-sys-name"),
  inputEnglish: document.getElementById("form-sys-english"),
  inputColor: document.getElementById("form-sys-color"),
  inputColorHex: document.getElementById("form-sys-color-hex"),
  inputDesc: document.getElementById("form-sys-desc"),
  errCode: document.getElementById("err-sys-code"),
  errName: document.getElementById("err-sys-name"),
  errEnglish: document.getElementById("err-sys-english"),
  errColor: document.getElementById("err-sys-color"),
  errDesc: document.getElementById("err-sys-desc"),
  modalAlert: document.getElementById("system-modal-alert"),
  btnSaveSystem: document.getElementById("btn-save-system"),

  // Modal Confirm Archive / Restore
  confirmModal: document.getElementById("confirm-archive-modal"),
  confirmIcon: document.getElementById("confirm-archive-icon"),
  confirmTitle: document.getElementById("confirm-archive-title"),
  confirmDesc: document.getElementById("confirm-archive-desc"),
  confirmImpact: document.getElementById("confirm-archive-impact"),
  btnCancelArchive: document.getElementById("btn-cancel-archive"),
  btnConfirmArchive: document.getElementById("btn-confirm-archive"),
};

function getLinkedMetrics(systemId) {
  const sysOrgans = state.organs.filter((o) => o.systemId === systemId);
  const organIds = new Set(sysOrgans.map((o) => o.id));
  const modelsCount = state.models.filter((m) => organIds.has(m.organId)).length;
  const questionsCount = state.questions.filter(
    (q) => q.systemId === systemId && q.status !== "archived"
  ).length;
  return {
    organsCount: sysOrgans.length,
    modelsCount,
    questionsCount,
  };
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
        <button type="button" id="btn-retry-systems" class="btn btn-primary btn-sm">Thử tải lại</button>
      </div>
    `;
    document.getElementById("btn-retry-systems")?.addEventListener("click", () => loadSystems());
  }
}

function renderStats() {
  const total = state.systems.length;
  const active = state.systems.filter((s) => s.status !== "archived").length;
  const archived = total - active;

  el.statTotal.textContent = String(total);
  el.statActive.textContent = String(active);
  el.statArchived.textContent = String(archived);
  el.statLinked.textContent = `${state.organs.length} CQ · ${state.models.length} 3D · ${state.questions.length} CH`;
}

function getFilteredSystems() {
  const q = state.filters.search.trim().toLowerCase();
  return state.systems.filter((sys) => {
    const isArchived = sys.status === "archived";
    if (state.filters.status === "active" && isArchived) return false;
    if (state.filters.status === "archived" && !isArchived) return false;
    if (q) {
      const hay = `${sys.code || ""} ${sys.name || ""} ${sys.englishName || ""} ${sys.description || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderGrid() {
  const items = getFilteredSystems();
  el.filteredCount.textContent = String(items.length);

  if (!items.length) {
    el.cardGrid.innerHTML = `
      <div class="state-box" style="grid-column: 1 / -1;">
        <p class="mb-2">Không tìm thấy hệ cơ quan nào khớp với bộ lọc hiện tại.</p>
        <button type="button" id="btn-empty-reset-sys" class="btn btn-outline btn-sm">Xem tất cả hệ cơ quan</button>
      </div>
    `;
    document.getElementById("btn-empty-reset-sys")?.addEventListener("click", resetFilters);
    return;
  }

  el.cardGrid.innerHTML = items
    .map((sys) => {
      const isArchived = sys.status === "archived";
      const metrics = getLinkedMetrics(sys.id);
      const color = HEX_REGEX.test(sys.color || "") ? sys.color : "#0f766e";
      const updatedStr = sys.updatedAt
        ? new Date(sys.updatedAt).toLocaleDateString("vi-VN")
        : "—";

      const statusBtn = isArchived
        ? `<button type="button" class="btn btn-sm btn-soft-success" data-action="restore" data-sys-id="${sys.id}">
             <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Khôi phục
           </button>`
        : `<button type="button" class="btn btn-sm btn-soft-danger" data-action="archive" data-sys-id="${sys.id}">
             <i class="bi bi-archive" aria-hidden="true"></i> Lưu trữ
           </button>`;

      return `
        <article class="system-config-card ${isArchived ? "is-archived" : ""}">
          <div class="system-color-strip" style="background: ${color}"></div>
          <div class="system-card-body">
            <div class="system-card-top">
              <span class="system-code-chip">
                <span class="system-code-dot" style="background: ${color}"></span>
                ${sys.code || "N/A"}
              </span>
              <span class="badge ${isArchived ? "badge-muted" : "badge-success"}">
                ${isArchived ? "Đã lưu trữ" : "Đang mở"}
              </span>
            </div>

            <div>
              <h3 class="system-card-title">${sys.name}</h3>
              <p class="system-card-en">${sys.englishName || ""}</p>
            </div>

            <p class="system-card-desc">${sys.description || "Chưa có mô tả."}</p>

            <div class="system-metrics-row">
              <span class="sys-metric-pill"><i class="bi bi-heart-pulse" aria-hidden="true"></i> ${metrics.organsCount} cơ quan</span>
              <span class="sys-metric-pill"><i class="bi bi-box" aria-hidden="true"></i> ${metrics.modelsCount} mô hình 3D</span>
              <span class="sys-metric-pill"><i class="bi bi-patch-question" aria-hidden="true"></i> ${metrics.questionsCount} câu hỏi</span>
            </div>
          </div>

          <div class="system-card-footer">
            <span class="system-card-date">Cập nhật: ${updatedStr}</span>
            <div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-sys-id="${sys.id}">
                <i class="bi bi-pencil-square" aria-hidden="true"></i> Sửa
              </button>
              ${statusBtn}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  el.cardGrid.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      const sys = state.systems.find((s) => s.id === btn.dataset.sysId);
      if (!sys) return;
      if (action === "edit") openEditModal(sys);
      else if (action === "archive") openConfirmArchiveModal(sys, "archived");
      else if (action === "restore") openConfirmArchiveModal(sys, "active");
    });
  });
}

function resetFilters() {
  state.filters = { search: "", status: "all" };
  el.searchInput.value = "";
  el.statusFilter.value = "all";
  renderGrid();
}

function syncColorInputs(hex) {
  const clean = String(hex || "").trim();
  if (HEX_REGEX.test(clean)) {
    el.inputColor.value = clean;
    el.inputColorHex.value = clean.toUpperCase();
  }
}

function clearFormErrors() {
  setFieldError(el.inputCode, el.errCode, "");
  setFieldError(el.inputName, el.errName, "");
  setFieldError(el.inputEnglish, el.errEnglish, "");
  setFieldError(el.inputColorHex, el.errColor, "");
  setFieldError(el.inputDesc, el.errDesc, "");
  showAlert(el.modalAlert, "", "");
}

function openCreateModal() {
  state.editingSystemId = null;
  el.form.reset();
  clearFormErrors();
  el.inputId.value = "";
  el.modalTitle.textContent = "Thêm hệ cơ quan mới";
  el.inputStatus.value = "active";
  syncColorInputs("#0f766e");
  el.formModal.hidden = false;
  el.inputCode.focus();
}

function openEditModal(sys) {
  state.editingSystemId = sys.id;
  clearFormErrors();
  el.inputId.value = sys.id;
  el.modalTitle.textContent = `Chỉnh sửa — ${sys.name}`;
  el.inputCode.value = sys.code || "";
  el.inputStatus.value = sys.status || "active";
  el.inputName.value = sys.name || "";
  el.inputEnglish.value = sys.englishName || "";
  el.inputDesc.value = sys.description || "";
  syncColorInputs(sys.color || "#0f766e");
  el.formModal.hidden = false;
  el.inputName.focus();
}

function closeFormModal() {
  el.formModal.hidden = true;
  state.editingSystemId = null;
}

function openConfirmArchiveModal(sys, nextStatus) {
  state.pendingArchiveTarget = { system: sys, nextStatus };
  const isArchiving = nextStatus === "archived";
  const m = getLinkedMetrics(sys.id);

  el.confirmIcon.className = isArchiving ? "confirm-icon is-warning" : "confirm-icon is-success";
  el.confirmIcon.innerHTML = isArchiving
    ? `<i class="bi bi-archive-fill" aria-hidden="true"></i>`
    : `<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>`;
  el.confirmTitle.textContent = isArchiving
    ? `Lưu trữ ${sys.name}?`
    : `Khôi phục ${sys.name}?`;
  el.confirmDesc.innerHTML = isArchiving
    ? `Hệ cơ quan <strong>${sys.name}</strong> (<code>${sys.code}</code>) sẽ chuyển sang trạng thái <strong>Đã lưu trữ</strong> và tạm ẩn khỏi bộ lọc học tập của sinh viên.`
    : `Hệ cơ quan <strong>${sys.name}</strong> (<code>${sys.code}</code>) sẽ được mở lại trạng thái <strong>Đang mở</strong> cho sinh viên và giảng viên.`;

  el.confirmImpact.className = isArchiving
    ? "archive-impact-box mb-3"
    : "archive-impact-box is-restore mb-3";
  el.confirmImpact.innerHTML = `Học liệu đang liên kết: <strong>${m.organsCount} cơ quan</strong> · <strong>${m.modelsCount} mô hình 3D</strong> · <strong>${m.questionsCount} câu hỏi</strong> (dữ liệu gốc vẫn được giữ nguyên an toàn).`;

  el.btnConfirmArchive.textContent = isArchiving ? "Xác nhận lưu trữ" : "Khôi phục ngay";
  el.confirmModal.hidden = false;
  el.btnConfirmArchive.focus();
}

function closeConfirmArchiveModal() {
  el.confirmModal.hidden = true;
  state.pendingArchiveTarget = null;
}

async function handleSaveSystem(e) {
  e.preventDefault();
  clearFormErrors();

  const rawCode = el.inputCode.value.trim().toUpperCase().replace(/\s+/g, "_");
  el.inputCode.value = rawCode;
  const name = el.inputName.value.trim();
  const englishName = el.inputEnglish.value.trim();
  const color = el.inputColorHex.value.trim();
  const description = el.inputDesc.value.trim();
  const status = el.inputStatus.value;
  const isEditing = Boolean(state.editingSystemId);

  let codeMsg = validateRequired(rawCode, "mã hệ");
  if (!codeMsg && !CODE_REGEX.test(rawCode)) {
    codeMsg = "Mã hệ chỉ gồm chữ in hoa, số và dấu gạch dưới (2–24 ký tự, VD: TIET_NIEU).";
  }
  if (!codeMsg) {
    const duplicate = state.systems.some(
      (s) => (s.code || "").toUpperCase() === rawCode && s.id !== state.editingSystemId
    );
    if (duplicate) {
      codeMsg = `Mã hệ "${rawCode}" đã tồn tại. Vui lòng chọn mã khác.`;
    }
  }

  const nameMsg =
    validateRequired(name, "tên hệ cơ quan") ||
    (name.length < 3 ? "Tên hệ cơ quan phải có ít nhất 3 ký tự." : "");
  const engMsg =
    validateRequired(englishName, "tên tiếng Anh") ||
    (englishName.length < 3 ? "Tên tiếng Anh phải có ít nhất 3 ký tự." : "");
  const colorMsg = HEX_REGEX.test(color)
    ? ""
    : "Mã màu phải theo chuẩn Hex (VD: #0F766E).";
  const descMsg =
    validateRequired(description, "mô tả chức năng") ||
    (description.length < 10 ? "Mô tả quá ngắn — hãy nhập ít nhất 10 ký tự." : "");

  setFieldError(el.inputCode, el.errCode, codeMsg);
  setFieldError(el.inputName, el.errName, nameMsg);
  setFieldError(el.inputEnglish, el.errEnglish, engMsg);
  setFieldError(el.inputColorHex, el.errColor, colorMsg);
  setFieldError(el.inputDesc, el.errDesc, descMsg);

  if (codeMsg || nameMsg || engMsg || colorMsg || descMsg) {
    if (codeMsg) el.inputCode.focus();
    else if (nameMsg) el.inputName.focus();
    else if (engMsg) el.inputEnglish.focus();
    else if (colorMsg) el.inputColorHex.focus();
    else el.inputDesc.focus();
    return;
  }

  const payload = {
    code: rawCode,
    name,
    englishName,
    color: color.toLowerCase(),
    description,
    status,
  };

  el.btnSaveSystem.disabled = true;
  try {
    if (isEditing) {
      const updated = await api.update("bodySystems", state.editingSystemId, payload);
      const idx = state.systems.findIndex((s) => s.id === state.editingSystemId);
      if (idx !== -1) state.systems[idx] = { ...state.systems[idx], ...updated };
      closeFormModal();
      renderStats();
      renderGrid();
      showAlert(el.systemsAlert, "success", `Đã cập nhật cấu hình <strong>${name}</strong> thành công.`);
    } else {
      const slug = rawCode.toLowerCase().replace(/_/g, "-");
      const created = await api.create("bodySystems", {
        id: `sys-${slug}-${Date.now().toString().slice(-4)}`,
        ...payload,
      });
      state.systems.push(created);
      closeFormModal();
      renderStats();
      renderGrid();
      showAlert(el.systemsAlert, "success", `Đã thêm mới hệ cơ quan <strong>${name}</strong> (${rawCode}).`);
    }
    await announceSystem(payload, !isEditing).catch(() => {
      showAlert(el.systemsAlert, "info", "Đã lưu hệ cơ quan. Một số thông báo chưa gửi được.");
    });
  } catch (err) {
    showAlert(el.modalAlert, "danger", `Không thể lưu hệ cơ quan: ${err.message}`);
  } finally {
    el.btnSaveSystem.disabled = false;
  }
}

async function handleConfirmArchive() {
  if (!state.pendingArchiveTarget) return;
  const { system, nextStatus } = state.pendingArchiveTarget;
  el.btnConfirmArchive.disabled = true;

  try {
    const updated =
      nextStatus === "archived"
        ? await api.archive("bodySystems", system.id, "archived")
        : await api.update("bodySystems", system.id, { status: "active" });

    const idx = state.systems.findIndex((s) => s.id === system.id);
    if (idx !== -1) state.systems[idx] = { ...state.systems[idx], ...updated };
    closeConfirmArchiveModal();
    renderStats();
    renderGrid();
    showAlert(
      el.systemsAlert,
      "success",
      nextStatus === "archived"
        ? `Đã lưu trữ hệ cơ quan <strong>${system.name}</strong>.`
        : `Đã khôi phục hệ cơ quan <strong>${system.name}</strong> về trạng thái Đang mở.`
    );
  } catch (err) {
    closeConfirmArchiveModal();
    showAlert(el.systemsAlert, "danger", `Thao tác thất bại: ${err.message}`);
  } finally {
    el.btnConfirmArchive.disabled = false;
  }
}

async function loadSystems({ silent = false } = {}) {
  if (!silent) {
    showPageState("loading", "Đang tải danh mục hệ cơ quan & học liệu liên kết...");
  }
  try {
    const [statusInfo, systems, organs, models, questions] = await Promise.all([
      api.checkServerStatus(),
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("quizQuestions"),
    ]);

    state.systems = Array.isArray(systems) ? systems : [];
    state.organs = Array.isArray(organs) ? organs : [];
    state.models = Array.isArray(models) ? models : [];
    state.questions = Array.isArray(questions) ? questions : [];

    el.pageState.hidden = true;
    el.workspace.hidden = false;

    const isRemote = statusInfo.mode === "json-server";
    if (el.apiHealthDot) {
      el.apiHealthDot.className = isRemote ? "api-dot is-online" : "api-dot";
      el.apiHealthDot.title = isRemote ? "JSON Server (127.0.0.1:3000)" : "LocalStorage Fallback";
    }
    el.syncBadge.textContent = `Đồng bộ · ${new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })}`;

    renderStats();
    renderGrid();
  } catch (err) {
    if (!silent) {
      showPageState("error", `Không thể tải danh mục hệ cơ quan: ${err.message}`);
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
    renderGrid();
  });
  el.statusFilter?.addEventListener("change", () => {
    state.filters.status = el.statusFilter.value;
    renderGrid();
  });
  el.btnResetFilters?.addEventListener("click", resetFilters);

  // Actions
  el.btnRefresh?.addEventListener("click", async () => {
    await loadSystems({ silent: true });
    showAlert(el.systemsAlert, "success", "Đã làm mới danh mục hệ cơ quan mới nhất.");
  });
  el.btnOpenCreate?.addEventListener("click", openCreateModal);

  // Color Picker Sync
  el.inputColor?.addEventListener("input", () => {
    el.inputColorHex.value = el.inputColor.value.toUpperCase();
  });
  el.inputColorHex?.addEventListener("input", () => {
    const val = el.inputColorHex.value.trim();
    if (HEX_REGEX.test(val)) el.inputColor.value = val;
  });
  document.querySelectorAll(".preset-color-dot").forEach((dot) => {
    dot.addEventListener("click", () => syncColorInputs(dot.dataset.color));
  });

  // Form Modal
  el.btnCloseModal?.addEventListener("click", closeFormModal);
  el.btnCancelModal?.addEventListener("click", closeFormModal);
  el.form?.addEventListener("submit", handleSaveSystem);

  // Confirm Modal
  el.btnCancelArchive?.addEventListener("click", closeConfirmArchiveModal);
  el.btnConfirmArchive?.addEventListener("click", handleConfirmArchive);

  // Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!el.formModal.hidden) closeFormModal();
      if (!el.confirmModal.hidden) closeConfirmArchiveModal();
    }
  });

  // Tự động đồng bộ ngầm theo dữ liệu thực tế
  const silentSync = () => {
    if (!document.hidden && el.formModal.hidden && el.confirmModal.hidden) {
      loadSystems({ silent: true });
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
  await loadSystems();
});
