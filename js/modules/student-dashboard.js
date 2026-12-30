import { buildStudyOrgans } from "./system-atlas.js";
import { studyCards, progressByOrgan } from "./study-cards.js";
/**
 * AnatomAR — Bảng điều khiển Sinh viên (pages/student-dashboard.html, TASK-09)
 * R: tiến độ ghi nhớ theo hệ cơ quan, KPI và hoạt động gần đây của chính tài khoản đang đăng nhập.
 * Shape dữ liệu tiến độ (ghi bởi TASK-11/13):
 *   memorizedMarkers: { id, userId, organId, systemId, status: 'memorized'|'review', createdAt }
 *   (marker status 'review' do TASK-11 ghi — không tính là "đã thuộc")
 *   quizAttempts:     { id, userId, scorePercent, correctCount, questionCount, createdAt }
 */
import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";

const $ = (id) => document.getElementById(id);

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

function renderUserPill(user) {
  const pill = document.querySelector(".admin-user-pill");
  if (!pill || !user) return;
  pill.innerHTML = `
    <i class="bi bi-mortarboard" aria-hidden="true"></i>
    Sinh viên · ${user.fullName || user.email}
    <span class="api-dot is-online" title="API cục bộ sẵn sàng (chế độ dự phòng)" aria-label="Trạng thái API: trực tuyến"></span>
  `;
}

function renderKpis(markers, attempts, totalOrgans) {
  const percent =
    totalOrgans > 0 ? Math.round((markers.length / totalOrgans) * 100) : 0;
  const avg =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((sum, a) => sum + (Number(a.scorePercent) || 0), 0) /
            attempts.length
        )
      : 0;

  $("kpi-memorized").textContent = `${markers.length}/${totalOrgans}`;
  $("kpi-percent").textContent = `${percent}%`;
  $("kpi-attempts").textContent = String(attempts.length);
  $("kpi-avg").textContent = attempts.length > 0 ? `${avg}%` : "—";
}

function renderSystemProgress(systems, organs, markers) {
  const listEl = $("system-progress-list");
  if (!listEl) return;

  const memorizedOrganIds = new Set(markers.map((m) => m.organId));
  const rows = systems
    .filter((s) => s.status !== "archived")
    .map((system) => {
      const systemOrgans = organs.filter((o) => o.systemId === system.id);
      const done = systemOrgans.filter((o) =>
        memorizedOrganIds.has(o.id)
      ).length;
      const next = systemOrgans.find(o => !memorizedOrganIds.has(o.id)) ?? systemOrgans[0];
      const target = new URLSearchParams({ system: system.id });
      if (next) target.set("organ", next.id);
      const total = systemOrgans.length;
      const percent = total > 0 ? Math.round((done / total) * 100) : 0;
      const completeBadge =
        total > 0 && done === total
          ? '<span class="badge badge-success">Hoàn thành</span>'
          : "";
      return `
        <li>
          <div class="progress-row-head">
            <span class="progress-row-name">
              <span class="color-swatch" style="background: ${system.color};" aria-hidden="true"></span>
              <a href="./student-system-view.html?${target}" title="${done === total ? "Xem lại hệ" : "Học cơ quan chưa thuộc"}">${system.name}</a>
            </span>
            <span class="progress-row-value">${done}/${total} cơ quan · ${percent}% ${completeBadge}</span>
          </div>
          <div
            class="progress-track"
            role="progressbar"
            aria-label="Tiến độ ghi nhớ ${system.name}"
            aria-valuenow="${percent}"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div class="progress-fill" style="width: ${percent}%;"></div>
          </div>
        </li>
      `;
    })
    .join("");

  listEl.innerHTML = rows;
}

function renderActivity(markers, attempts, organs) {
  const listEl = $("activity-list");
  if (!listEl) return;

  const organName = new Map(organs.map((o) => [o.id, o.name]));
  const items = [
    ...markers.map((m) => ({
      icon: "bi-check-circle",
      text: `Đã đánh dấu thuộc <strong>${organName.get(m.organId) || m.organId}</strong>`,
      at: m.createdAt,
    })),
    ...attempts.map((a) => ({
      icon: "bi-patch-question",
      text: `Làm trắc nghiệm: <strong>${a.scorePercent}%</strong> (${a.correctCount}/${a.questionCount} câu)`,
      at: a.createdAt,
    })),
  ]
    .sort((a, b) => (b.at || "").localeCompare(a.at || ""))
    .slice(0, 6);

  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-dashed" role="status">
        <i class="bi bi-journal-plus" aria-hidden="true"></i>
        <p style="margin: 0;">Chưa có hoạt động học tập nào được ghi nhận.</p>
        <p style="margin: 0; font-size: 0.82rem;">Bắt đầu để bảng điều khiển hiển thị tiến độ của bạn.</p>
        <div class="dash-cta-row">
          <a href="./student-flashcards.html" class="btn btn-primary btn-sm">Học thẻ ghi nhớ</a>
          <a href="./student-memory-quiz.html" class="btn btn-outline btn-sm">Làm trắc nghiệm</a>
        </div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = items
    .map(
      (item) => `
      <li class="activity-item">
        <i class="bi ${item.icon}" aria-hidden="true"></i>
        <div>
          <span>${item.text}</span>
          <time datetime="${item.at}">${formatDate(item.at)}</time>
        </div>
      </li>
    `
    )
    .join("");
}

async function loadDashboard() {
  const user = getCurrentUser();
  const stateBox = $("dash-state");
  const content = $("dash-content");
  if (!user) return;

  renderUserPill(user);

  if (stateBox) {
    stateBox.hidden = false;
    renderState(stateBox, "loading");
  }
  if (content) content.hidden = true;

  try {
    const [systems, organs, markers, attempts, cards] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("memorizedMarkers", { userId: user.id }),
      api.list("quizAttempts", { userId: user.id }),
      api.list("flashcards"),
    ]);

    const sysList = systems.filter(s => s.status !== "archived");
    const organList = buildStudyOrgans(organs).filter(o =>
      o.status !== "archived" && sysList.some(s => s.id === o.systemId)
    );
    const progress = progressByOrgan(studyCards(cards, organList), markers);
    // Một cơ quan chỉ đóng góp một lần vào KPI, dù đã thuộc nhiều thẻ.
    const myMarkers = organList.flatMap(organ => {
      const p = progress.get(organ.id);
      const rows = markers.filter(m => m.organId === organ.id);
      if (p && p.known !== p.total && rows.some(m => m.flashcardId)) return [];
      return rows.filter(m => m.status === "memorized")
        .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
        .slice(0, 1);
    });
    const myAttempts = Array.isArray(attempts) ? attempts : [];

    if (stateBox) stateBox.hidden = true;
    if (content) content.hidden = false;

    renderKpis(myMarkers, myAttempts, organList.length);
    renderSystemProgress(sysList, organList, myMarkers);
    renderActivity(myMarkers, myAttempts, organList);
  } catch (error) {
    if (stateBox) {
      stateBox.hidden = false;
      renderState(
        stateBox,
        "error",
        error.message || "Không thể tải dữ liệu tiến độ học."
      );
      stateBox.insertAdjacentHTML(
        "beforeend",
        '<button type="button" id="btn-retry-dashboard" class="btn btn-outline btn-sm">Thử lại</button>'
      );
      $("btn-retry-dashboard")?.addEventListener("click", loadDashboard);
    }
  }
}

window.addEventListener("pageshow", event => {
  if (event.persisted) loadDashboard();
});

document.addEventListener("DOMContentLoaded", () => {
  loadDashboard();
});
