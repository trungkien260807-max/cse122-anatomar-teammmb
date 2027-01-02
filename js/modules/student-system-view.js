/**
 * AnatomAR — Học theo hệ cơ quan, sơ đồ tương tác (pages/student-system-view.html, TASK-10)
 * R: chọn hệ → tô sáng cơ quan trên mô hình giải phẫu thực tế, tooltip khi hover/focus,
 * bấm cơ quan để mở bảng chi tiết; kèm nhãn "Đã thuộc" đọc từ memorizedMarkers của phiên.
 */
import { inspectOrgan } from "./organ-inspect.js";
import { diagram } from "./diagram-tools.js";
import { buildStudyOrgans, textbook } from "./system-atlas.js";
import { studyCards, progressByOrgan } from "./study-cards.js";
import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";

const $ = (id) => document.getElementById(id);

let allSystems = [];
let allOrgans = [];
let modelOrganIds = new Set();
let progress = new Map();
let deck = [];

function studyLabel(id) {
  const p = progress.get(id);
  if (!p) return "";
  const status = p.review ? "Cần ôn lại" : p.known === p.total ? "Đã thuộc" : p.known ? "Đang học" : "Chưa học";
  return `${status} · ${p.known}/${p.total}`;
}
let selectedSystemId = null;
let selectedOrganId = null;

function activeSystems() {
  return allSystems.filter((s) => s.status !== "archived");
}

function organsOfSystem(systemId) {
  return allOrgans.filter(
    (o) => o.systemId === systemId && o.status !== "archived"
  );
}

function renderPicker() {
  const listEl = $("system-picker");
  if (!listEl) return;
  listEl.innerHTML = activeSystems()
    .map((sys) => {
      const count = organsOfSystem(sys.id).length;
      const pressed = sys.id === selectedSystemId;
      return `
        <li>
          <button
            type="button"
            data-system-id="${sys.id}"
            aria-pressed="${String(pressed)}"
          >
            <span class="color-swatch" style="background: ${sys.color};" aria-hidden="true"></span>
            <span>${sys.name}</span>
            <span class="picker-count">${count} mục</span>
          </button>
        </li>
      `;
    })
    .join("");

  listEl.querySelectorAll("button[data-system-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectSystem(btn.getAttribute("data-system-id"));
    });
  });
}

function renderDiagram() {
  diagram.stop();
  const wrap = $("diagram-wrap");
  const svgHost = $("ssv-svg-host");
  if (!svgHost) return;

  const system = allSystems.find((s) => s.id === selectedSystemId);
  const organs = system ? organsOfSystem(system.id) : [];
  const color = system?.color || "#0f766e";

  if (!system || organs.length === 0) {
    svgHost.querySelector("svg")?.remove();
    wrap?.setAttribute("hidden", "");
    return;
  }
  wrap?.removeAttribute("hidden");

  const hotspots = organs
    .map((organ, index) => {
      if (!organ.position) return "";
      const { x, y } = organ.position;
      const cx = x < 150 ? 22 : 278;
      const cy = organ.calloutY ?? y;
      const isActive = organ.id === selectedOrganId;
      const label = `${organ.name} (${organ.latinName})`;
      return `
        <g
          class="svg-hotspot"
          data-organ-id="${organ.id}"
          role="button"
          tabindex="0"
          aria-label="Xem chi tiết ${label}"
          aria-pressed="${String(isActive)}"
        >
          <path d="M ${cx} ${cy} L ${x} ${y}" stroke="${color}" stroke-width="1.4" pointer-events="none"/>
          <circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="white" stroke-width="1.5"/>
          <circle class="pin" cx="${cx}" cy="${cy}" r="13" stroke="${color}" stroke-width="2"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="700">${index + 1}</text>
        </g>
      `;
    })
    .join("");

  const tooltip = $("organ-tooltip");
  svgHost.innerHTML = `
    <svg id="ssv-svg" class="body-svg" viewBox="0 0 300 400" role="group"
      aria-labelledby="ssv-svg-title ssv-svg-desc">
      <title id="ssv-svg-title">Sơ đồ ${system.name} trên mô hình giải phẫu người</title>
      <desc id="ssv-svg-desc">Các điểm trên sơ đồ ${system.name} đánh dấu vị trí cơ quan; di chuột hoặc focus để xem tooltip, bấm để mở chi tiết.</desc>
      <image href="../assets/images/human-anatomy-front.png" x="0" y="0" width="300" height="400" preserveAspectRatio="xMidYMid slice"></image>
      ${hotspots}
    </svg>
  `;
  if (tooltip) svgHost.appendChild(tooltip);

  diagram.attach(organs, progress);
  svgHost.querySelectorAll(".svg-hotspot").forEach((node) => {
    const organId = node.getAttribute("data-organ-id");
    const organ = allOrgans.find((o) => o.id === organId);
    const show = () => showTooltip(organ);
    const hide = () => hideTooltip();
    node.addEventListener("mouseenter", show);
    node.addEventListener("focus", show);
    node.addEventListener("mouseleave", hide);
    node.addEventListener("blur", hide);
    const select = () => { if (!diagram.answer(node)) selectOrgan(organId); };
    node.addEventListener("click", select);
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });
  });
}

function showTooltip(organ) {
  const tip = $("organ-tooltip");
  const wrap = $("diagram-wrap");
  if (!diagram.labels() || !tip || !wrap || !organ?.position) return;
  tip.textContent = `${organ.name} (${organ.latinName}) — ${organ.region}`;
  tip.style.left = "50%";
  tip.style.top = "50%";
  tip.style.transform = organ.position.y < 80 ? "translate(-50%, 16px)" : "translate(-50%, -115%)";
  tip.hidden = false;
}

function hideTooltip() {
  const tip = $("organ-tooltip");
  if (tip) tip.hidden = true;
}

function renderChips() {
  const chipsEl = $("organ-chips");
  if (!chipsEl) return;
  const organs = organsOfSystem(selectedSystemId);
  chipsEl.innerHTML = organs
    .map((organ, index) => {
      const p = progress.get(organ.id);
      return `
        <li>
          <button type="button" data-organ-id="${organ.id}" aria-pressed="${String(organ.id === selectedOrganId)}">
            ${index + 1}. ${organ.name}
            ${p ? `<small>${p.review ? "Cần ôn lại · " : ""}${p.known}/${p.total}</small>` : ""}
          </button>
        </li>
      `;
    })
    .join("");
  chipsEl.querySelectorAll("button[data-organ-id]").forEach((btn) => {
    btn.addEventListener("click", () =>
      selectOrgan(btn.getAttribute("data-organ-id"))
    );
  });
}

function renderDetail() {
  const panel = $("organ-detail-body");
  if (!panel) return;
  const organ = allOrgans.find((o) => o.id === selectedOrganId);
  const system = allSystems.find((s) => s.id === selectedSystemId);

  if (!organ) {
    panel.innerHTML = `
      <div class="empty-dashed" role="status">
        <i class="bi bi-hand-index" aria-hidden="true"></i>
        <p style="margin: 0;">${
          system && organsOfSystem(system.id).length === 0
            ? "Hệ này chưa có cơ quan mẫu nào trong db.json."
            : "Chọn một cơ quan trên sơ đồ hoặc trong danh sách để xem chi tiết."
        }</p>
      </div>
    `;
    return;
  }

  const p = progress.get(organ.id);
  const hasModel = modelOrganIds.has(organ.id);
  panel.innerHTML = `
    <div class="system-card-head">
      <div>
        <h3 style="margin: 0;">${organ.name} <span class="system-en-name">(${organ.latinName})</span></h3>
        <p class="organ-detail-meta">
          <span><i class="bi bi-diagram-3" aria-hidden="true"></i> ${system?.name || ""}</span>
          <span><i class="bi bi-geo-alt" aria-hidden="true"></i> ${organ.region}</span>
        </p>
      </div>
      ${p ? `<span class="badge ${p.known === p.total ? "badge-success" : "badge-muted"}">${studyLabel(organ.id)}</span>` : ""}
    </div>
    ${p ? `<p><a class="btn btn-outline btn-sm" href="./student-flashcards.html?organ=${encodeURIComponent(organ.id)}">Ôn ${p.total} thẻ ghi nhớ</a></p>` : ""}
    <p class="organ-detail-func">${organ.function}</p>
    ${organ.lesson ? `<small>Đọc thêm · <a href="${textbook}#page=${organ.page + 4}" target="_blank" rel="noopener noreferrer">Giải phẫu người – ĐH Y Hà Nội</a> · Bài ${organ.lesson}, bắt đầu ở trang in ${organ.page}</small>` : ""}
    ${
      hasModel
        ? '<div style="margin-top: 0.9rem;"><a href="./visitor-organ-preview.html" class="btn btn-primary btn-sm"><i class="bi bi-box" aria-hidden="true"></i> Xem mô hình 360°</a></div>'
        : ""
    }
  `;
}

function lastLesson(userId) {
  try {
    return new URLSearchParams(localStorage.getItem("anatomar:lesson:" + userId) || "");
  } catch {
    return new URLSearchParams();
  }
}

function rememberLesson() {
  const user = getCurrentUser();
  if (!user) return;
  const params = new URLSearchParams({ system: selectedSystemId });
  if (selectedOrganId) params.set("organ", selectedOrganId);
  try {
    localStorage.setItem("anatomar:lesson:" + user.id, params.toString());
  } catch { /* Vẫn dùng được liên kết khi trình duyệt chặn lưu trữ. */ }
  const url = new URL(location.href);
  url.searchParams.delete("organ");
  params.forEach((value, key) => url.searchParams.set(key, value));
  if (location.href !== url.href) history.replaceState(history.state, "", url);
}

function selectSystem(systemId, requestedOrgan) {
  selectedSystemId = systemId;
  const items = organsOfSystem(systemId);
  const first = items.find(o => o.id === requestedOrgan) ?? items[0];
  selectedOrganId = first ? first.id : null;
  rememberLesson();
  hideTooltip();
  renderPicker();
  renderChips();
  renderDiagram();
  renderDetail();
}

function selectOrgan(organId) {
  selectedOrganId = organId;
  inspectOrgan(allOrgans.find(o => o.id === organId));
  rememberLesson();
  hideTooltip();
  // Giữ vị trí focus khi chọn bằng bàn phím.
  document.querySelectorAll("#ssv-svg-host [data-organ-id], #organ-chips [data-organ-id]").forEach(node => {
    node.setAttribute("aria-pressed", String(node.dataset.organId === organId));
  });
  renderDetail();
}

async function loadView() {
  const stateBox = $("ssv-state");
  const content = $("ssv-content");
  if (stateBox) {
    stateBox.hidden = false;
    renderState(stateBox, "loading");
  }
  if (content) content.hidden = true;

  try {
    const user = getCurrentUser();
    const [systems, organs, models, cards, markers] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("flashcards"),
      user ? api.list("memorizedMarkers", { userId: user.id }) : Promise.resolve([]),
    ]);

    allSystems = Array.isArray(systems) ? systems : [];
    allOrgans = buildStudyOrgans(Array.isArray(organs) ? organs : []);
    modelOrganIds = new Set(
      (Array.isArray(models) ? models : []).map((m) => m.organId)
    );
    deck = studyCards(cards, allOrgans);
    progress = progressByOrgan(deck, markers);

    if (stateBox) stateBox.hidden = true;

    if (activeSystems().length === 0) {
      if (stateBox) {
        stateBox.hidden = false;
        renderState(stateBox, "empty", "Chưa có hệ cơ quan nào đang mở để học.");
      }
      return;
    }

    if (content) content.hidden = false;
    const query = new URLSearchParams(location.search);
    const lesson = query.has("system") || query.has("organ") || !user ? query : lastLesson(user.id);
    const requested = lesson.get("system");
    const initial =
      (requested && activeSystems().some((s) => s.id === requested)
        ? requested
        : null) || activeSystems()[0].id;
    selectSystem(initial, lesson.get("organ"));
  } catch (error) {
    if (stateBox) {
      stateBox.hidden = false;
      renderState(
        stateBox,
        "error",
        error.message || "Không thể tải dữ liệu hệ cơ quan."
      );
      stateBox.insertAdjacentHTML(
        "beforeend",
        '<button type="button" id="btn-retry-system-view" class="btn btn-outline btn-sm">Thử lại</button>'
      );
      $("btn-retry-system-view")?.addEventListener("click", loadView);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadView();
});

// Khi quay lại từ bộ thẻ, giữ nguyên hệ và cơ quan đang xem.
window.addEventListener("pageshow", async event => {
  if (!event.persisted || !deck.length) return;
  const user = getCurrentUser();
  if (!user) return;
  try {
    progress = progressByOrgan(deck, await api.list("memorizedMarkers", { userId: user.id }));
    diagram.paint(progress);
    renderChips();
    renderDetail();
  } catch {
    renderState($("ssv-state"), "error", "Không thể cập nhật tiến độ. Hãy tải lại trang.");
    $("ssv-state").hidden = false;
  }
});
