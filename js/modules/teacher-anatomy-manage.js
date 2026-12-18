import { api } from "../api.js";
import { setFieldError, showAlert } from "./auth.js";

const searchEl = document.getElementById("organ-search");
const systemFilterEl = document.getElementById("organ-system-filter");
const statusFilterEl = document.getElementById("organ-status-filter");
const listEl = document.getElementById("organ-list");
const countEl = document.getElementById("organ-count");
const statusEl = document.getElementById("organ-status");
const formCard = document.getElementById("organ-form-card");
const formTitle = document.getElementById("organ-form-title");
const form = document.getElementById("organ-form");
const editingIdEl = document.getElementById("of-editing-id");
const nameEl = document.getElementById("of-name");
const latinEl = document.getElementById("of-latin");
const systemEl = document.getElementById("of-system");
const regionEl = document.getElementById("of-region");
const xEl = document.getElementById("of-x");
const yEl = document.getElementById("of-y");
const funcEl = document.getElementById("of-function");

let organs = [];
let systems = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function systemById(id) {
  return systems.find((s) => s.id === id) || null;
}

async function load() {
  listEl.replaceChildren(
    (() => {
      const box = el("div", "state-box");
      box.setAttribute("role", "status");
      box.append(el("div", "skeleton-line"), el("div", "skeleton-line"));
      return box;
    })()
  );
  try {
    [organs, systems] = await Promise.all([api.list("organs"), api.list("bodySystems")]);
    fillSystemSelects();
    render();
  } catch (err) {
    renderError("Không tải được danh sách cơ quan: " + err.message);
  }
}

function fillSystemSelects() {
  const active = systems.filter((s) => s.status === "active");
  const keepValue = systemFilterEl.value;
  systemFilterEl.replaceChildren(el("option", null, "Tất cả hệ"), ...active.map((s) => {
    const opt = el("option", null, s.name);
    opt.value = s.id;
    return opt;
  }));
  systemFilterEl.value = [...systemFilterEl.options].some((o) => o.value === keepValue) ? keepValue : "all";

  const keepForm = systemEl.value;
  systemEl.replaceChildren(el("option", null, "— Chọn hệ —"), ...active.map((s) => {
    const opt = el("option", null, s.name);
    opt.value = s.id;
    return opt;
  }));
  if ([...systemEl.options].some((o) => o.value === keepForm)) systemEl.value = keepForm;
}

function renderError(message) {
  const box = el("div", "state-box is-error");
  box.setAttribute("role", "alert");
  box.append(el("p", null, message), retryButton());
  listEl.replaceChildren(box);
}

function retryButton() {
  const btn = el("button", "btn btn-outline btn-sm", "Thử lại");
  btn.addEventListener("click", load);
  return btn;
}

function filtered() {
  const q = searchEl.value.trim().toLowerCase();
  const sys = systemFilterEl.value;
  const st = statusFilterEl.value;
  return organs.filter((o) => {
    if (sys !== "all" && o.systemId !== sys) return false;
    if (st !== "all" && (o.status || "active") !== st) return false;
    if (q && !(`${o.name} ${o.latinName || ""}`.toLowerCase().includes(q))) return false;
    return true;
  });
}

function render() {
  const items = filtered();
  countEl.textContent = `${items.length} cơ quan`;
  listEl.replaceChildren();

  if (!items.length) {
    const empty = el("div", "state-box");
    empty.setAttribute("role", "status");
    empty.append(
      el("p", null, organs.length ? "Không có cơ quan khớp bộ lọc hiện tại." : "Chưa có cơ quan nào — hãy thêm cơ quan đầu tiên."),
      el("button", "btn btn-outline btn-sm", "Đặt lại bộ lọc")
    );
    empty.querySelector("button").addEventListener("click", () => {
      searchEl.value = "";
      systemFilterEl.value = "all";
      statusFilterEl.value = "all";
      render();
    });
    listEl.append(empty);
    return;
  }

  const grid = el("div", "organ-grid");
  items.forEach((o) => grid.append(organCard(o)));
  listEl.append(grid);
}

function organCard(o) {
  const sys = systemById(o.systemId);
  const archived = o.status === "archived";

  const card = el("article", `organ-card${archived ? " is-archived" : ""}`);

  const head = el("div", "organ-head");
  const nameWrap = el("div");
  nameWrap.append(el("h3", "organ-name", o.name));
  if (o.latinName) nameWrap.append(el("p", "organ-latin", o.latinName));
  head.append(nameWrap);
  const badges = el("div", "viewer-badges");
  if (sys) {
    const b = el("span", "badge", sys.name);
    b.style.background = sys.color;
    b.style.color = "#fff";
    badges.append(b);
  } else {
    badges.append(el("span", "badge badge-muted", "Chưa gán hệ"));
  }
  badges.append(
    el("span", `badge ${archived ? "badge-muted" : "badge-success"}`, archived ? "Đã lưu trữ" : "Đang dùng")
  );
  head.append(badges);
  card.append(head);

  if (o.region) card.append(el("p", "organ-region", `Vùng: ${o.region}`));
  if (o.position && (o.position.x !== undefined || o.position.y !== undefined)) {
    card.append(el("p", "organ-pos", `Tọa độ sơ đồ: (${o.position.x ?? "—"}, ${o.position.y ?? "—"})`));
  }
  if (o.function) card.append(el("p", "organ-func", o.function));

  const actions = el("div", "organ-actions");
  const editBtn = el("button", "btn btn-outline btn-sm", "Sửa");
  editBtn.addEventListener("click", () => openForm(o));
  actions.append(editBtn);

  const delBtn = el("button", `btn btn-sm ${archived ? "btn-outline" : "btn-danger"}`, archived ? "Khôi phục" : "Lưu trữ");
  delBtn.addEventListener("click", async () => {
    delBtn.disabled = true;
    try {
      if (archived) await api.update("organs", o.id, { status: "active" });
      else await api.archive("organs", o.id);
      showAlert(statusEl, "success", archived ? `Đã khôi phục “${o.name}”.` : `Đã lưu trữ “${o.name}” (có thể khôi phục).`);
      await load();
    } catch (err) {
      showAlert(statusEl, "danger", "Thao tác thất bại: " + err.message);
      delBtn.disabled = false;
    }
  });
  actions.append(delBtn);
  card.append(actions);
  return card;
}

function openForm(o) {
  statusEl.replaceChildren();
  formTitle.textContent = o ? "Sửa cơ quan" : "Thêm cơ quan";
  editingIdEl.value = o ? o.id : "";
  nameEl.value = o ? o.name : "";
  latinEl.value = o ? o.latinName || "" : "";
  systemEl.value = o ? o.systemId || "" : "";
  regionEl.value = o ? o.region || "" : "";
  xEl.value = o && o.position ? o.position.x ?? "" : "";
  yEl.value = o && o.position ? o.position.y ?? "" : "";
  funcEl.value = o ? o.function || "" : "";
  formCard.hidden = false;
  formCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  nameEl.focus();
}

function closeForm() {
  formCard.hidden = true;
  form.reset();
  editingIdEl.value = "";
  [nameEl, latinEl, systemEl, xEl, yEl].forEach((i) =>
    setFieldError(i, document.getElementById(`${i.id}-error`), "")
  );
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let ok = true;

  const name = nameEl.value.trim();
  const nameError = name.length >= 2 ? "" : "Tên cơ quan cần tối thiểu 2 ký tự.";
  setFieldError(nameEl, document.getElementById("of-name-error"), nameError);
  if (nameError) ok = false;

  const systemError = systemEl.value ? "" : "Vui lòng chọn hệ cơ quan để gán.";
  setFieldError(systemEl, document.getElementById("of-system-error"), systemError);
  if (systemError) ok = false;

  const latin = latinEl.value.trim();
  const latinError = !latin || /^[A-ZÀ-Ỹ]/.test(latin) ? "" : "Tên Latin nên bắt đầu bằng chữ in hoa.";
  setFieldError(latinEl, document.getElementById("of-latin-error"), latinError);
  if (latinError) ok = false;

  const numError = (input, max, label) => {
    if (!input.value) return "";
    const n = Number(input.value);
    return Number.isFinite(n) && n >= 0 && n <= max ? "" : `${label} phải từ 0 đến ${max}.`;
  };
  const xError = numError(xEl, 300, "Tọa độ X");
  setFieldError(xEl, document.getElementById("of-x-error"), xError);
  if (xError) ok = false;
  const yError = numError(yEl, 600, "Tọa độ Y");
  setFieldError(yEl, document.getElementById("of-y-error"), yError);
  if (yError) ok = false;

  if (!ok) return;

  const payload = {
    name,
    latinName: latin,
    systemId: systemEl.value,
    region: regionEl.value.trim(),
    position: {
      x: xEl.value === "" ? null : Number(xEl.value),
      y: yEl.value === "" ? null : Number(yEl.value),
    },
    function: funcEl.value.trim(),
  };

  const submitBtn = document.getElementById("of-submit");
  submitBtn.disabled = true;
  try {
    const editingId = editingIdEl.value;
    if (editingId) {
      await api.update("organs", editingId, payload);
      showAlert(statusEl, "success", `Đã cập nhật “${name}”.`);
    } else {
      await api.create("organs", { ...payload, status: "active" });
      showAlert(statusEl, "success", `Đã thêm cơ quan “${name}”.`);
    }
    closeForm();
    await load();
  } catch (err) {
    showAlert(statusEl, "danger", "Không lưu được: " + err.message);
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById("new-organ-btn").addEventListener("click", () => openForm(null));
document.getElementById("of-cancel").addEventListener("click", closeForm);
searchEl.addEventListener("input", render);
systemFilterEl.addEventListener("change", render);
statusFilterEl.addEventListener("change", render);
document.getElementById("reload-organs").addEventListener("click", () => {
  statusEl.replaceChildren();
  load();
});

load();
