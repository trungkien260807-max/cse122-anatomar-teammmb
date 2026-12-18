import { api } from "../api.js";
import { setFieldError, showAlert } from "./auth.js";

const searchEl = document.getElementById("quiz-search");
const systemFilterEl = document.getElementById("quiz-system-filter");
const poolFilterEl = document.getElementById("quiz-pool-filter");
const statusFilterEl = document.getElementById("quiz-status-filter");
const listEl = document.getElementById("question-list");
const countEl = document.getElementById("question-count");
const pagerEl = document.getElementById("pager-row");
const statusEl = document.getElementById("quiz-status");
const formCard = document.getElementById("question-form-card");
const formTitle = document.getElementById("question-form-title");
const form = document.getElementById("question-form");
const editingIdEl = document.getElementById("qf-editing-id");
const sysEl = document.getElementById("qf-system");
const organEl = document.getElementById("qf-organ");
const poolEl = document.getElementById("qf-pool");
const questionEl = document.getElementById("qf-question");
const optionEls = [0, 1, 2, 3].map((i) => document.getElementById(`qf-opt${i}`));
const correctEls = [0, 1, 2, 3].map((i) => document.getElementById(`qf-c${i}`));
const explainEl = document.getElementById("qf-explain");

const PAGE_SIZE = 20;
let renderedCount = PAGE_SIZE;

let questions = [];
let organs = [];
let systems = [];

const POOL_LABEL = { practice: "Luyện tập", exam: "Thi thử" };
const STATUS_LABEL = { pending: "Đang chờ", published: "Đã xuất bản" };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function systemById(id) {
  return systems.find((s) => s.id === id) || null;
}

function organById(id) {
  return organs.find((o) => o.id === id) || null;
}

function selectedCorrectIndex() {
  const hit = correctEls.findIndex((r) => r.checked);
  return hit;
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
    [questions, organs, systems] = await Promise.all([
      api.list("quizQuestions"),
      api.list("organs"),
      api.list("bodySystems"),
    ]);
    fillSystemSelects();
    render();
  } catch (err) {
    renderError("Không tải được bộ câu hỏi: " + err.message);
  }
}

function fillSystemSelects() {
  const active = systems.filter((s) => s.status === "active");

  const keepFilter = systemFilterEl.value;
  systemFilterEl.replaceChildren(el("option", null, "Tất cả hệ"), ...active.map((s) => {
    const opt = el("option", null, s.name);
    opt.value = s.id;
    return opt;
  }));
  if ([...systemFilterEl.options].some((o) => o.value === keepFilter)) systemFilterEl.value = keepFilter;

  const keepForm = sysEl.value;
  sysEl.replaceChildren(el("option", null, "— Chọn hệ —"), ...active.map((s) => {
    const opt = el("option", null, s.name);
    opt.value = s.id;
    return opt;
  }));
  if ([...sysEl.options].some((o) => o.value === keepForm)) sysEl.value = keepForm;

  fillOrganSelect();
}

function fillOrganSelect(keepValue = "") {
  const list = organs.filter((o) => (o.status || "active") === "active" && (!sysEl.value || sysEl.value === "all" || o.systemId === sysEl.value));
  organEl.replaceChildren(el("option", null, "— Không gán cơ quan —"), ...list.map((o) => {
    const opt = el("option", null, o.name);
    opt.value = o.id;
    return opt;
  }));
  if (keepValue && list.some((o) => o.id === keepValue)) organEl.value = keepValue;
}

function renderError(message) {
  const box = el("div", "state-box is-error");
  box.setAttribute("role", "alert");
  box.append(el("p", null, message), retryButton());
  listEl.replaceChildren(box);
  pagerEl.replaceChildren();
}

function retryButton() {
  const btn = el("button", "btn btn-outline btn-sm", "Thử lại");
  btn.addEventListener("click", load);
  return btn;
}

function filtered() {
  const q = searchEl.value.trim().toLowerCase();
  const sys = systemFilterEl.value;
  const pool = poolFilterEl.value;
  const st = statusFilterEl.value;
  return questions.filter((item) => {
    if (sys !== "all" && item.systemId !== sys) return false;
    if (pool !== "all" && item.pool !== pool) return false;
    if (st !== "all" && (item.status || "pending") !== st) return false;
    if (q && !String(item.question).toLowerCase().includes(q)) return false;
    return true;
  });
}

function render() {
  const items = filtered();
  countEl.textContent = `${items.length} câu hỏi`;
  listEl.replaceChildren();
  pagerEl.replaceChildren();

  if (!items.length) {
    const empty = el("div", "state-box");
    empty.setAttribute("role", "status");
    empty.append(
      el("p", null, questions.length ? "Không có câu hỏi khớp bộ lọc hiện tại." : "Chưa có câu hỏi nào — hãy soạn câu đầu tiên."),
      el("button", "btn btn-outline btn-sm", "Đặt lại bộ lọc")
    );
    empty.querySelector("button").addEventListener("click", () => {
      searchEl.value = "";
      systemFilterEl.value = "all";
      poolFilterEl.value = "all";
      statusFilterEl.value = "all";
      renderedCount = PAGE_SIZE;
      render();
    });
    listEl.append(empty);
    return;
  }

  const shown = items.slice(0, renderedCount);
  const wrap = el("div", "question-grid");
  shown.forEach((item) => wrap.append(questionCard(item)));
  listEl.append(wrap);

  if (items.length > shown.length) {
    const more = el("button", "btn btn-outline btn-sm", `Tải thêm (${items.length - shown.length} còn lại)`);
    more.addEventListener("click", () => {
      renderedCount += PAGE_SIZE;
      render();
    });
    pagerEl.append(more);
  }
}

function questionCard(item) {
  const sys = systemById(item.systemId);
  const organ = organById(item.organId);
  const pending = (item.status || "pending") === "pending";

  const card = el("article", `question-card${pending ? " is-pending" : ""}`);

  const head = el("div", "question-head");
  head.append(el("h3", "question-text", item.question));
  const badges = el("div", "viewer-badges");
  if (sys) {
    const b = el("span", "badge", sys.name);
    b.style.background = sys.color;
    b.style.color = "#fff";
    badges.append(b);
  }
  if (organ) badges.append(el("span", "badge badge-info", organ.name));
  badges.append(el("span", "badge badge-muted", POOL_LABEL[item.pool] || item.pool));
  badges.append(el("span", `badge ${pending ? "badge-warning" : "badge-success"}`, STATUS_LABEL[item.status || "pending"] || item.status));
  head.append(badges);
  card.append(head);

  const opts = el("ol", "option-list");
  (item.options || []).forEach((text, i) => {
    const li = el("li", `option-item${i === item.correctIndex ? " is-correct" : ""}`);
    li.append(el("span", "option-letter", String.fromCharCode(65 + i)), el("span", null, text));
    opts.append(li);
  });
  card.append(opts);

  if (item.explanation) card.append(el("p", "question-explain", "Giải thích: " + item.explanation));

  const actions = el("div", "question-actions");
  const editBtn = el("button", "btn btn-outline btn-sm", "Sửa");
  editBtn.addEventListener("click", () => openForm(item));
  actions.append(editBtn);

  const toggleBtn = el("button", `btn btn-sm ${pending ? "btn-primary" : "btn-outline"}`, pending ? "Xuất bản" : "Về trạng thái chờ");
  toggleBtn.addEventListener("click", async () => {
    toggleBtn.disabled = true;
    try {
      await api.update("quizQuestions", item.id, { status: pending ? "published" : "pending" });
      showAlert(statusEl, "success", pending ? `Đã xuất bản câu hỏi “${truncate(item.question)}”.` : `Câu hỏi đã trở lại trạng thái Đang chờ.`);
      await load();
    } catch (err) {
      showAlert(statusEl, "danger", "Thao tác thất bại: " + err.message);
      toggleBtn.disabled = false;
    }
  });
  actions.append(toggleBtn);
  card.append(actions);
  return card;
}

function truncate(text, max = 70) {
  const t = String(text || "");
  return t.length > max ? t.slice(0, max) + "…" : t;
}

function openForm(item) {
  statusEl.replaceChildren();
  formTitle.textContent = item ? "Sửa câu hỏi" : "Soạn câu hỏi mới";
  editingIdEl.value = item ? item.id : "";
  sysEl.value = item ? item.systemId || "" : "";
  fillOrganSelect(item ? item.organId || "" : "");
  poolEl.value = item && POOL_LABEL[item.pool] ? item.pool : "practice";
  questionEl.value = item ? item.question : "";
  optionEls.forEach((input, i) => {
    input.value = item && item.options ? item.options[i] || "" : "";
  });
  correctEls.forEach((radio, i) => {
    radio.checked = !!item && item.correctIndex === i;
  });
  explainEl.value = item ? item.explanation || "" : "";
  formCard.hidden = false;
  formCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  questionEl.focus();
}

function closeForm() {
  formCard.hidden = true;
  form.reset();
  editingIdEl.value = "";
  setFieldError(questionEl, document.getElementById("qf-question-error"), "");
  setFieldError(sysEl, document.getElementById("qf-system-error"), "");
  document.getElementById("qf-opt-error").textContent = "";
  optionEls.forEach((input) => input.setAttribute("aria-invalid", "false"));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let ok = true;

  const systemError = sysEl.value && sysEl.value !== "all" ? "" : "Vui lòng chọn hệ cơ quan cho câu hỏi.";
  setFieldError(sysEl, document.getElementById("qf-system-error"), systemError);
  if (systemError) ok = false;

  const question = questionEl.value.trim();
  const questionError = question.length >= 10 ? "" : "Nội dung câu hỏi cần tối thiểu 10 ký tự.";
  setFieldError(questionEl, document.getElementById("qf-question-error"), questionError);
  if (questionError) ok = false;

  const options = optionEls.map((input) => input.value.trim());
  const optErrEl = document.getElementById("qf-opt-error");
  let optError = "";
  if (options.some((o) => !o)) optError = "Cả 4 phương án A–D đều phải có nội dung.";
  else if (new Set(options.map((o) => o.toLowerCase())).size !== 4) optError = "4 phương án phải khác nhau.";
  optErrEl.textContent = optError;
  optionEls.forEach((input) => input.setAttribute("aria-invalid", optError ? "true" : "false"));
  if (optError) ok = false;

  const correctIndex = selectedCorrectIndex();
  if (!optError && correctIndex === -1) {
    optErrEl.textContent = "Chọn 1 phương án là đáp án đúng.";
    ok = false;
  }

  if (!ok) return;

  const payload = {
    systemId: sysEl.value,
    organId: organEl.value || null,
    pool: poolEl.value,
    question,
    options,
    correctIndex,
    explanation: explainEl.value.trim(),
  };

  const submitBtn = document.getElementById("qf-submit");
  submitBtn.disabled = true;
  try {
    const editingId = editingIdEl.value;
    if (editingId) {
      await api.update("quizQuestions", editingId, payload);
      showAlert(statusEl, "success", "Đã cập nhật câu hỏi.");
    } else {
      await api.create("quizQuestions", {
        id: "q-" + Date.now().toString(36),
        ...payload,
        status: "pending",
      });
      showAlert(statusEl, "success", "Đã lưu câu hỏi mới — trạng thái Đang chờ, bấm Xuất bản khi sẵn sàng.");
      searchEl.value = "";
      systemFilterEl.value = "all";
      poolFilterEl.value = "all";
      statusFilterEl.value = "pending";
    }
    closeForm();
    await load();
  } catch (err) {
    showAlert(statusEl, "danger", "Không lưu được: " + err.message);
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById("new-question-btn").addEventListener("click", () => openForm(null));
document.getElementById("qf-cancel").addEventListener("click", closeForm);
sysEl.addEventListener("change", () => fillOrganSelect());
searchEl.addEventListener("input", () => {
  renderedCount = PAGE_SIZE;
  render();
});
systemFilterEl.addEventListener("change", () => {
  renderedCount = PAGE_SIZE;
  render();
});
poolFilterEl.addEventListener("change", () => {
  renderedCount = PAGE_SIZE;
  render();
});
statusFilterEl.addEventListener("change", () => {
  renderedCount = PAGE_SIZE;
  render();
});
document.getElementById("reload-quiz").addEventListener("click", () => {
  statusEl.replaceChildren();
  renderedCount = PAGE_SIZE;
  load();
});

load();
