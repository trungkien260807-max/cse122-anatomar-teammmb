import { api } from "../api.js";
import { getCurrentUser, showAlert } from "./auth.js";

const classFilterEl = document.getElementById("class-filter");
const statsRow = document.getElementById("stats-row");
const classWrap = document.getElementById("class-table-wrap");
const matrixWrap = document.getElementById("matrix-wrap");
const statusEl = document.getElementById("dash-status");

let data = null;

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

function levelText(score) {
  return score === null ? "—" : `${score}`;
}

async function load() {
  renderSkeletons();
  try {
    const [users, systems, attempts, markers, organs] = await Promise.all([
      api.list("users"),
      api.list("bodySystems"),
      api.list("quizAttempts"),
      api.list("memorizedMarkers"),
      api.list("organs"),
    ]);
    data = {
      students: users.filter((u) => u.role === "student"),
      systems: systems.filter((s) => s.status === "active"),
      attempts,
      markers,
      organs,
    };
    const classes = [...new Set(data.students.map((s) => s.className).filter(Boolean))].sort();
    classFilterEl.replaceChildren(
      el("option", null, "Tất cả lớp"),
      ...classes.map((c) => {
        const opt = el("option", null, c);
        opt.value = c;
        return opt;
      })
    );
    if (getCurrentUser() && getCurrentUser().role === "teacher") {
      showAlert(statusEl, "info", `Đang xem với vai trò giảng viên: ${getCurrentUser().fullName}.`);
    }
    render();
  } catch (err) {
    renderError("Không tải được dữ liệu lớp: " + err.message);
  }
}

function renderSkeletons() {
  const skel = (n) => {
    const box = el("div");
    for (let i = 0; i < n; i++) box.append(el("div", "skeleton-line"));
    return box;
  };
  statsRow.replaceChildren(
    ...Array.from({ length: 4 }, () => {
      const card = el("div", "stat-card");
      card.setAttribute("role", "status");
      const a = el("div", "skeleton-line");
      a.style.width = "40%";
      const b = el("div", "skeleton-line");
      b.style.width = "70%";
      card.append(a, b);
      return card;
    })
  );
  classWrap.replaceChildren(skel(2));
  matrixWrap.replaceChildren(skel(2));
}

function renderError(message) {
  statsRow.replaceChildren();
  const box = el("div", "state-box is-error");
  box.setAttribute("role", "alert");
  box.append(
    el("p", null, message),
    (() => {
      const btn = el("button", "btn btn-outline btn-sm", "Thử lại");
      btn.addEventListener("click", load);
      return btn;
    })()
  );
  classWrap.replaceChildren(box);
  matrixWrap.replaceChildren();
}

function studentBest(studentId, systemId) {
  const mine = data.attempts.filter((a) => a.userId === studentId && a.systemId === systemId && a.status === "completed");
  if (!mine.length) return null;
  return Math.max(...mine.map((a) => a.score));
}

function visibleStudents() {
  const cls = classFilterEl.value;
  return cls === "all" ? data.students : data.students.filter((s) => s.className === cls);
}

function render() {
  const students = visibleStudents();

  if (!students.length) {
    statsRow.replaceChildren();
    const empty = el("div", "state-box");
    empty.setAttribute("role", "status");
    empty.append(el("p", null, "Chưa có sinh viên nào trong lớp đã chọn."));
    classWrap.replaceChildren(empty);
    matrixWrap.replaceChildren();
    return;
  }

  const allAttempts = data.attempts.filter((a) => students.some((s) => s.id === a.userId));
  const avgScore = allAttempts.length
    ? Math.round(allAttempts.reduce((sum, a) => sum + a.score, 0) / allAttempts.length)
    : null;
  const reviewCount = data.markers.filter(
    (m) => m.status === "review" && students.some((s) => s.id === m.userId)
  ).length;
  const classes = [...new Set(students.map((s) => s.className).filter(Boolean))];

  statsRow.replaceChildren(
    statCard("Sinh viên", `${students.length}`, "bi-people"),
    statCard("Lớp phụ trách", `${classes.length}`, "bi-school"),
    statCard(avgScore === null ? "Điểm TB (chưa có bài)" : "Điểm TB trắc nghiệm", avgScore === null ? "—" : `${avgScore}/100`, "bi-graph-up"),
    statCard("Cần ôn tập", `${reviewCount}`, "bi-arrow-repeat")
  );

  renderClassTable(classes, students);
  renderMatrix(students);
}

function statCard(label, value, icon) {
  const card = el("div", "stat-card");
  const wrap = el("div", "stat-head");
  wrap.append(el("i", `bi ${icon}`), el("span", "stat-label", label));
  card.append(wrap, el("p", "stat-value", value));
  return card;
}

function renderClassTable(classes, students) {
  if (!classes.length) {
    const empty = el("p", "form-hint", "Sinh viên chưa được gán lớp.");
    classWrap.replaceChildren(empty);
    return;
  }
  const table = el("table", "session-table");
  const head = el("tr");
  ["Lớp", "Sĩ số", "Điểm TB", "Đạt ≥ 80", "Đang cần ôn"].forEach((h) => head.append(el("th", null, h)));
  const thead = el("thead");
  thead.append(head);
  const tbody = el("tbody");

  classes.forEach((cls) => {
    const members = students.filter((s) => s.className === cls);
    const ids = new Set(members.map((m) => m.id));
    const mine = data.attempts.filter((a) => ids.has(a.userId) && a.status === "completed");
    const avg = mine.length ? Math.round(mine.reduce((s, a) => s + a.score, 0) / mine.length) : null;
    const goodStudents = members.filter((m) => {
      const best = Math.max(
        ...mine.filter((a) => a.userId === m.id).map((a) => a.score),
        -1
      );
      return best >= 80;
    }).length;
    const reviews = data.markers.filter((mm) => ids.has(mm.userId) && mm.status === "review").length;

    const row = el("tr");
    row.append(
      el("td", null, cls),
      el("td", null, `${members.length}`),
      el("td", null, avg === null ? "—" : `${avg}/100`),
      el("td", null, `${goodStudents}/${members.length}`),
      el("td", null, `${reviews}`)
    );
    tbody.append(row);
  });

  table.append(thead, tbody);
  classWrap.replaceChildren(table);
}

function renderMatrix(students) {
  const table = el("table", "session-table matrix-table");
  table.setAttribute("aria-label", "Điểm ghi nhớ tốt nhất theo hệ cơ quan của từng sinh viên");
  const head = el("tr");
  head.append(el("th", null, "Sinh viên"));
  data.systems.forEach((sys) => {
    const th = el("th", null, sys.name.replace(/^Hệ\s/, ""));
    th.title = sys.name;
    head.append(th);
  });
  const thead = el("thead");
  thead.append(head);
  const tbody = el("tbody");

  students.forEach((stu) => {
    const row = el("tr");
    const nameCell = el("td", null, stu.fullName);
    nameCell.append(el("span", "form-hint", ` (${stu.className || "chưa có lớp"})`));
    row.append(nameCell);
    data.systems.forEach((sys) => {
      const cell = el("td");
      const score = studentBest(stu.id, sys.id);
      cell.append(el("span", `badge ${levelClass(score)}`, levelText(score)));
      row.append(cell);
    });
    tbody.append(row);
  });

  table.append(thead, tbody);
  matrixWrap.replaceChildren(table);
}

classFilterEl.addEventListener("change", render);
document.getElementById("reload-dashboard").addEventListener("click", () => {
  statusEl.replaceChildren();
  load();
});

load();
