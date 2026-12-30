/**
 * AnatomAR — Logic màn hình Đề xuất chủ đề học liệu cho Khách (pages/visitor-topic-suggestion.html)
 * C: gửi đề xuất mới (trạng thái pending) · R: đọc danh sách đề xuất kèm lọc trạng thái.
 */
import { api } from "../api.js";
import { renderState } from "../main.js";

const STATUS_META = {
  pending: { label: "Đang chờ", badge: "badge-warning" },
  approved: { label: "Được duyệt", badge: "badge-success" },
  rejected: { label: "Bị từ chối", badge: "badge-danger" },
};

let allSuggestions = [];
let systemMap = new Map();

const $ = (id) => document.getElementById(id);

const draftKey = "anatomar:topic-draft";
const draftFields = ["topicName", "category", "systemId", "description"];

function saveDraft() {
  const draft = Object.fromEntries(draftFields.map(key => [key, $("ts-" + key).value]));
  try {
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
  } catch { /* Biểu mẫu vẫn hoạt động khi trình duyệt chặn lưu trữ. */ }
}

function restoreDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    for (const key of draftFields) {
      const field = $("ts-" + key);
      const value = draft?.[key];
      if (typeof value !== "string" || field.value) continue;
      if (!field.options || Array.from(field.options).some(o => o.value === value)) field.value = value;
    }
  } catch { /* Bỏ qua bản nháp không đọc được. */ }
  updateCharCount();
}

const validators = {
  topicName: (v) =>
    v.trim().length >= 5 ? "" : "Tên chủ đề cần tối thiểu 5 ký tự.",
  category: (v) => (v ? "" : "Chọn loại đề xuất."),
  systemId: (v) => (v ? "" : "Chọn hệ cơ quan liên quan."),
  description: (v) =>
    v.trim().length >= 20
      ? ""
      : "Mô tả cần tối thiểu 20 ký tự để giảng viên hiểu rõ nhu cầu.",
  contactEmail: (v) =>
    !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
      ? ""
      : "Email chưa đúng định dạng (ví dụ: ten@tdtu.edu.vn).",
};

function setFieldError(field, message) {
  const input = $(`ts-${field}`);
  const errorEl = $(`ts-${field}-error`);
  if (errorEl) errorEl.textContent = message;
  if (input) {
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  return !message;
}

function validateField(field) {
  const input = $(`ts-${field}`);
  if (!input) return true;
  return setFieldError(field, validators[field](input.value || ""));
}

function validateAll() {
  const fields = Object.keys(validators);
  const results = fields.map((field) => validateField(field));
  const firstInvalid = fields.find((_, i) => !results[i]);
  if (firstInvalid) $(`ts-${firstInvalid}`)?.focus();
  return results.every(Boolean);
}

function systemLabel(systemId) {
  if (systemId === "new") return "Hệ khác / hệ mới";
  return systemMap.get(systemId)?.name || systemId;
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
}

function getFilteredList() {
  const status = $("ts-status-filter")?.value || "all";
  const items =
    status === "all"
      ? allSuggestions
      : allSuggestions.filter((s) => s.status === status);
  return [...items].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

function renderList() {
  const listEl = $("suggestion-list");
  const countEl = $("suggestion-count");
  if (!listEl) return;

  const items = getFilteredList();
  if (countEl) {
    countEl.textContent = `Hiển thị ${items.length} / ${allSuggestions.length} đề xuất`;
  }

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-dashed" role="status">
        <i class="bi bi-inbox" aria-hidden="true"></i>
        <p style="margin: 0;">Chưa có đề xuất nào phù hợp bộ lọc hiện tại.</p>
        <p style="margin: 0; font-size: 0.82rem;">Hãy gửi đề xuất đầu tiên bằng biểu mẫu bên cạnh.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = items
    .map((item) => {
      const meta = STATUS_META[item.status] || STATUS_META.pending;
      return `
        <article class="card suggestion-card" aria-labelledby="ts-item-${item.id}">
          <div class="suggestion-card-head">
            <h3 id="ts-item-${item.id}">${item.topicName}</h3>
            <span class="badge ${meta.badge}">${meta.label}</span>
          </div>
          <p class="suggestion-meta">
            <span><i class="bi bi-diagram-3" aria-hidden="true"></i> ${systemLabel(item.systemId)}</span>
            <span><i class="bi bi-tag" aria-hidden="true"></i> ${item.category || "Khác"}</span>
            <span><i class="bi bi-calendar3" aria-hidden="true"></i> ${formatDate(item.createdAt)}</span>
          </p>
          <p class="suggestion-desc">${item.description}</p>
          ${
            item.status === "rejected" && item.rejectReason
              ? `<p class="reject-reason"><strong>Lý do từ chối:</strong> ${item.rejectReason}</p>`
              : ""
          }
        </article>
      `;
    })
    .join("");
}

async function loadSystems() {
  const systems = await api.list("bodySystems");
  systemMap = new Map((Array.isArray(systems) ? systems : []).map((s) => [s.id, s]));
  const select = $("ts-systemId");
  if (select) {
    const active = (Array.isArray(systems) ? systems : []).filter(
      (s) => s.status !== "archived"
    );
    select.innerHTML =
      '<option value="">— Chọn hệ cơ quan —</option>' +
      active
        .map((s) => `<option value="${s.id}">${s.name}</option>`)
        .join("") +
      '<option value="new">Hệ khác / hệ mới</option>';
  }
}

async function loadSuggestions() {
  const stateBox = $("suggestion-state");
  const layout = $("suggestion-layout");
  if (stateBox) {
    stateBox.hidden = false;
    renderState(stateBox, "loading");
  }
  if (layout) layout.hidden = true;

  try {
    const [suggestions] = await Promise.all([
      api.list("topicSuggestions"),
      loadSystems(),
    ]);
    allSuggestions = Array.isArray(suggestions) ? suggestions : [];
    if (stateBox) stateBox.hidden = true;
    restoreDraft();
    if (layout) layout.hidden = false;
    renderList();
  } catch (error) {
    if (stateBox) {
      stateBox.hidden = false;
      renderState(
        stateBox,
        "error",
        `${error.message || "Không thể tải danh sách đề xuất."}`
      );
      stateBox.insertAdjacentHTML(
        "beforeend",
        '<button type="button" id="btn-retry-suggestions" class="btn btn-outline btn-sm">Thử lại</button>'
      );
      $("btn-retry-suggestions")?.addEventListener("click", loadSuggestions);
    }
  }
}

function updateCharCount() {
  const desc = $("ts-description");
  const count = $("ts-description-count");
  if (desc && count) {
    count.textContent = `${desc.value.trim().length}/500 ký tự (tối thiểu 20)`;
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const successBox = $("ts-success");
  if (successBox) successBox.hidden = true;

  if (!validateAll()) return;

  const submitBtn = $("ts-submit");
  if (submitBtn.disabled) return;
  const originalHtml = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML =
    '<span class="spinner" aria-hidden="true"></span> Đang gửi...';

  try {
    const record = await api.create("topicSuggestions", {
      topicName: $("ts-topicName").value.trim(),
      category: $("ts-category").value,
      systemId: $("ts-systemId").value,
      description: $("ts-description").value.trim(),
      contactEmail: $("ts-contactEmail").value.trim(),
      status: "pending",
      rejectReason: null,
    });
    allSuggestions.push(record);
    renderList();

    if (successBox) {
      successBox.hidden = false;
      successBox.innerHTML = `
        <i class="bi bi-check-circle" aria-hidden="true"></i>
        Đã gửi đề xuất <strong>${record.topicName}</strong> (mã <code>${record.id}</code>).
        Đề xuất đang ở trạng thái <strong>Đang chờ</strong> giảng viên xem xét.
      `;
    }
    event.target.reset();
    try { sessionStorage.removeItem(draftKey); } catch { /* Không có bộ nhớ phiên. */ }
    updateCharCount();
    Object.keys(validators).forEach((f) => setFieldError(f, ""));
  } catch (error) {
    if (successBox) {
      successBox.hidden = false;
      successBox.className = "form-success is-error";
      successBox.innerHTML = `Không thể gửi đề xuất: ${error.message || "lỗi không xác định"}. Vui lòng thử lại.`;
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHtml;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const form = $("suggestion-form");
  form?.addEventListener("submit", handleSubmit);
  form?.addEventListener("input", (e) => {
    saveDraft();
    const field = e.target.id?.replace(/^ts-/, "");
    if (field && validators[field] && e.target.getAttribute("aria-invalid")) {
      validateField(field);
    }
    if (e.target.id === "ts-description") updateCharCount();
  });
  $("ts-status-filter")?.addEventListener("change", renderList);
  updateCharCount();
  loadSuggestions();
});
