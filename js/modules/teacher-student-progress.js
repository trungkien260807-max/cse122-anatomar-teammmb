import { api } from "../api.js";

const classFilterEl = document.getElementById("progress-class");
const searchEl = document.getElementById("progress-search");
const tbodyEl = document.getElementById("student-tbody");
const countEl = document.getElementById("student-count");
const statusEl = document.getElementById("progress-status");
const detailCard = document.getElementById("detail-card");
const detailTitle = document.getElementById("detail-title");
const detailSub = document.getElementById("detail-sub");
const detailAvatar = document.getElementById("detail-avatar");
const detailAvg = document.getElementById("detail-avg");
const barsEl = document.getElementById("system-bars");
const markerGroupsEl = document.getElementById("marker-groups");
const attemptTbodyEl = document.getElementById("attempt-tbody");

let students = [];
let systems = [];
let attempts = [];
let markers = [];
let organMap = new Map();
let selectedId = "";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function levelClass(score) {
  if (score === null || score === undefined) return "level-none";
  if (score >= 80) return "level-good";
  if (score >= 50) return "level-mid";
  return "level-weak";
}

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("vi-VN");
}

function studentStats(student) {
  const done = attempts.filter((a) => a.userId === student.id && a.status === "completed");
  const avg = done.length ? Math.round(done.reduce((s, a) => s + a.score, 0) / done.length) : null;
  const mine = markers.filter((m) => m.userId === student.id);
  const last = attempts
    .filter((a) => a.userId === student.id)
    .map((a) => a.updatedAt || a.createdAt)
    .sort()
    .pop();
  return {
    doneCount: done.length,
    avg,
    memorized: mine.filter((m) => m.status === "memorized").length,
    review: mine.filter((m) => m.status === "review").length,
    last,
  };
}

function bestScore(studentId, systemId) {
  const mine = attempts.filter((a) => a.userId === studentId && a.systemId === systemId && a.status === "completed");
  return mine.length ? Math.max(...mine.map((a) => a.score)) : null;
}

async function load() {
  tbodyEl.replaceChildren(skeletonRow(), skeletonRow());
  try {
    const [users, sysList, attemptList, markerList, organs] = await Promise.all([
      api.list("users"),
      api.list("bodySystems"),
      api.list("quizAttempts"),
      api.list("memorizedMarkers"),
      api.list("organs"),
    ]);
    students = users.filter((u) => u.role === "student" && u.status !== "archived");
    systems = sysList.filter((s) => s.status === "active");
    attempts = attemptList;
    markers = markerList;
    organMap = new Map(organs.map((o) => [o.id, o]));
    fillClassFilter();
    renderTable();
    if (selectedId) showDetail(selectedId);
  } catch (err) {
    const tr = el("tr");
    const cell = el("td");
    cell.colSpan = 8;
    const box = el("p", null, "Không tải được tiến độ sinh viên: " + err.message);
    const btn = el("button", "btn btn-outline btn-sm", "Thử lại");
    btn.addEventListener("click", load);
    box.append(document.createTextNode(" "), btn);
    cell.append(box);
    tr.append(cell);
    tbodyEl.replaceChildren(tr);
  }
}

function skeletonRow() {
  const tr = el("tr");
  for (let i = 0; i < 8; i++) tr.append(el("td", null, ""), ...[]);
  tr.querySelectorAll("td").forEach((td) => td.append(el("div", "skeleton-line", " ")));
  return tr;
}

function fillClassFilter() {
  const classes = [...new Set(students.map((s) => s.className).filter(Boolean))].sort();
  const keep = classFilterEl.value;
  classFilterEl.replaceChildren(el("option", null, "Tất cả lớp"), ...classes.map((c) => {
    const opt = el("option", null, c);
    opt.value = c;
    return opt;
  }));
  if ([...classFilterEl.options].some((o) => o.value === keep)) classFilterEl.value = keep;
}

function filteredStudents() {
  const cls = classFilterEl.value;
  const q = searchEl.value.trim().toLowerCase();
  return students.filter((s) => {
    if (cls !== "all" && s.className !== cls) return false;
    if (q && !String(s.fullName).toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderTable() {
  const list = filteredStudents();
  countEl.textContent = `${list.length} sinh viên`;
  tbodyEl.replaceChildren();
  statusEl.replaceChildren();

  if (!list.length) {
    const row = el("tr");
    const cell = el("td", null, students.length ? "Không có sinh viên khớp bộ lọc." : "Chưa có sinh viên nào trong hệ thống.");
    cell.colSpan = 8;
    if (students.length) {
      const btn = el("button", "btn btn-outline btn-sm", "Đặt lại bộ lọc");
      btn.addEventListener("click", () => {
        classFilterEl.value = "all";
        searchEl.value = "";
        renderTable();
      });
      cell.append(document.createTextNode(" "), btn);
    }
    row.append(cell);
    tbodyEl.append(row);
    return;
  }

  list.forEach((s) => {
    const st = studentStats(s);
    const tr = el("tr", s.id === selectedId ? "is-active" : "");
    tr.append(
      el("td", null, s.fullName),
      el("td", null, s.className || "—"),
      el("td", null, String(st.doneCount)),
      (() => {
        const td = el("td");
        td.append(el("span", `badge ${levelClass(st.avg)}`, st.avg === null ? "—" : String(st.avg)));
        return td;
      })(),
      el("td", null, String(st.memorized)),
      el("td", null, String(st.review)),
      el("td", null, fmtDate(st.last))
    );
    const td = el("td");
    const btn = el("button", "btn btn-outline btn-sm", "Xem tiến độ");
    btn.addEventListener("click", () => showDetail(s.id));
    td.append(btn);
    tr.append(td);
    tbodyEl.append(tr);
  });
}

function showDetail(studentId) {
  const s = students.find((item) => item.id === studentId);
  if (!s) return;
  selectedId = studentId;
  renderTable();

  const st = studentStats(s);
  detailTitle.textContent = s.fullName;
  detailSub.textContent = `${s.className || "Chưa có lớp"} · Hoạt động gần nhất: ${fmtDate(st.last)}`;
  detailAvatar.textContent = s.fullName.split(" ").slice(-2).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  detailAvg.className = `badge ${levelClass(st.avg)}`;
  detailAvg.textContent = st.avg === null ? "Chưa có điểm" : `Điểm TB ${st.avg}`;

  barsEl.replaceChildren();
  const rows = systems.map((sys) => ({ sys, best: bestScore(s.id, sys.id) }));
  if (!rows.some((r) => r.best !== null)) {
    barsEl.append(el("p", "form-hint", "Sinh viên chưa hoàn thành lần làm bài nào."));
  }
  rows.forEach(({ sys, best }) => {
    const row = el("div", "sys-bar-row");
    row.append(el("span", "sys-bar-name", sys.name));
    const track = el("div", "progress-track");
    const fill = el("div", "progress-fill");
    fill.style.width = `${best ?? 0}%`;
    fill.style.background = sys.color;
    track.append(fill);
    row.append(track, el("span", `badge ${levelClass(best)}`, best === null ? "—" : String(best)));
    barsEl.append(row);
  });

  markerGroupsEl.replaceChildren();
  const mine = markers.filter((m) => m.userId === s.id);
  [["memorized", "Đã thuộc", "badge-success"], ["review", "Cần ôn lại", "badge-warning"]].forEach(([key, label, cls]) => {
    const group = el("div", "marker-group");
    const list = mine.filter((m) => m.status === key);
    group.append(el("span", `badge ${cls}`, `${label}: ${list.length}`));
    const chips = el("div", "organ-chips");
    list.forEach((m) => {
      const organ = organMap.get(m.organId);
      if (organ) chips.append(el("span", "badge badge-info", organ.name));
    });
    if (!list.length) chips.append(el("span", "form-hint", "Chưa có."));
    group.append(chips);
    markerGroupsEl.append(group);
  });

  attemptTbodyEl.replaceChildren();
  const recent = attempts
    .filter((a) => a.userId === s.id)
    .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    .slice(0, 5);
  if (!recent.length) {
    const tr = el("tr");
    const td = el("td", null, "Chưa có lần làm bài nào.");
    td.colSpan = 4;
    tr.append(td);
    attemptTbodyEl.append(tr);
  }
  recent.forEach((a) => {
    const sys = systems.find((x) => x.id === a.systemId);
    const running = a.status !== "completed";
    const tr = el("tr");
    tr.append(el("td", null, sys ? sys.name : a.systemId));
    const tdScore = el("td");
    tdScore.append(el("span", `badge ${levelClass(running ? null : a.score)}`, running ? "—" : String(a.score)));
    tr.append(tdScore);
    tr.append(
      (() => {
        const td = el("td");
        td.append(el("span", `badge ${running ? "badge-info" : "badge-success"}`, running ? "Đang làm" : "Hoàn thành"));
        return td;
      })(),
      el("td", null, fmtDate(a.updatedAt || a.createdAt))
    );
    attemptTbodyEl.append(tr);
  });

  detailCard.hidden = false;
  detailCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

classFilterEl.addEventListener("change", () => {
  selectedId = filteredStudents().some((s) => s.id === selectedId) ? selectedId : "";
  renderTable();
});
searchEl.addEventListener("input", () => {
  selectedId = filteredStudents().some((s) => s.id === selectedId) ? selectedId : "";
  renderTable();
});
document.getElementById("reload-progress").addEventListener("click", load);

load();
