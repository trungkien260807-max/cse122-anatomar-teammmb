/**
 * AnatomAR — Học theo hệ cơ quan, sơ đồ tương tác (pages/student-system-view.html, TASK-10)
 * R: chọn hệ → tô sáng cơ quan trên mô hình giải phẫu thực tế, tooltip khi hover/focus,
 * bấm cơ quan để mở bảng chi tiết; kèm nhãn "Đã thuộc" đọc từ memorizedMarkers của phiên.
 */
import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";

const $ = (id) => document.getElementById(id);

let allSystems = [];
let allOrgans = [];
let modelOrganIds = new Set();
let memorizedOrganIds = new Set();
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
            <span class="picker-count">${count} cơ quan</span>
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
  const wrap = $("diagram-wrap");
  const svgHost = $("ssv-svg-host");
  if (!svgHost) return;

  const system = allSystems.find((s) => s.id === selectedSystemId);
  const organs = system ? organsOfSystem(system.id) : [];
  const color = system?.color || "#0f766e";

  if (!system || organs.length === 0) {
    svgHost.innerHTML = "";
    wrap?.setAttribute("hidden", "");
    return;
  }
  wrap?.removeAttribute("hidden");

  const hotspots = organs
    .filter((o) => o.position)
    .map((organ) => {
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
          <circle cx="${organ.position.x}" cy="${organ.position.y}" r="15"
            fill="${color}" opacity="${isActive ? "0.4" : "0.16"}"></circle>
          <circle cx="${organ.position.x}" cy="${organ.position.y}" r="${isActive ? "10" : "7.5"}"
            fill="${color}" stroke="#ffffff" stroke-width="2"></circle>
          <title>${label}</title>
        </g>
      `;
    })
    .join("");

  const tooltip = $("organ-tooltip");
  svgHost.innerHTML = `
    <svg id="ssv-svg" class="body-svg" viewBox="0 0 300 400" role="img"
      aria-labelledby="ssv-svg-title ssv-svg-desc">
      <title id="ssv-svg-title">Sơ đồ hệ ${system.name} trên mô hình giải phẫu người</title>
      <desc id="ssv-svg-desc">Các điểm sáng tô màu hệ ${system.name} đánh dấu vị trí cơ quan; di chuột hoặc focus để xem tooltip, bấm để mở chi tiết.</desc>
      <image href="../assets/images/human-anatomy-front.png" x="0" y="0" width="300" height="400" preserveAspectRatio="xMidYMid slice"></image>
      ${hotspots}
    </svg>
  `;
  if (tooltip) svgHost.appendChild(tooltip);

  svgHost.querySelectorAll(".svg-hotspot").forEach((node) => {
    const organId = node.getAttribute("data-organ-id");
    const organ = allOrgans.find((o) => o.id === organId);
    const show = () => showTooltip(organ);
    const hide = () => hideTooltip();
    node.addEventListener("mouseenter", show);
    node.addEventListener("focus", show);
    node.addEventListener("mouseleave", hide);
    node.addEventListener("blur", hide);
    const select = () => selectOrgan(organId);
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
  if (!tip || !wrap || !organ?.position) return;
  tip.textContent = `${organ.name} (${organ.latinName}) — ${organ.region}`;
  tip.style.left = `${(organ.position.x / 300) * 100}%`;
  tip.style.top = `${(organ.position.y / 400) * 100}%`;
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
    .map((organ) => {
      const memorized = memorizedOrganIds.has(organ.id);
      return `
        <li>
          <button type="button" data-organ-id="${organ.id}" aria-pressed="${String(organ.id === selectedOrganId)}">
            ${organ.name}
            ${memorized ? '<i class="bi bi-check-circle-fill" aria-label="Đã thuộc"></i>' : ""}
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

  const memorized = memorizedOrganIds.has(organ.id);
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
      ${memorized ? '<span class="badge badge-success">Đã thuộc</span>' : '<span class="badge badge-muted">Chưa thuộc</span>'}
    </div>
    <p class="organ-detail-func">${organ.function}</p>
    ${
      hasModel
        ? '<div style="margin-top: 0.9rem;"><a href="./visitor-organ-preview.html" class="btn btn-primary btn-sm"><i class="bi bi-box" aria-hidden="true"></i> Xem mô hình 360°</a></div>'
        : ""
    }
  `;
}

function selectSystem(systemId) {
  selectedSystemId = systemId;
  const first = organsOfSystem(systemId)[0];
  selectedOrganId = first ? first.id : null;
  hideTooltip();
  renderPicker();
  renderDiagram();
  renderChips();
  renderDetail();
}

function selectOrgan(organId) {
  selectedOrganId = organId;
  hideTooltip();
  renderDiagram();
  renderChips();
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
    const [systems, organs, models, markers] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      user ? api.list("memorizedMarkers", { userId: user.id }) : Promise.resolve([]),
    ]);

    allSystems = Array.isArray(systems) ? systems : [];
    allOrgans = Array.isArray(organs) ? organs : [];
    modelOrganIds = new Set(
      (Array.isArray(models) ? models : []).map((m) => m.organId)
    );
    memorizedOrganIds = new Set(
      (Array.isArray(markers) ? markers : []).map((m) => m.organId)
    );

    if (stateBox) stateBox.hidden = true;

    if (activeSystems().length === 0) {
      if (stateBox) {
        stateBox.hidden = false;
        renderState(stateBox, "empty", "Chưa có hệ cơ quan nào đang mở để học.");
      }
      return;
    }

    if (content) content.hidden = false;
    const requested = new URLSearchParams(window.location.search).get("system");
    const initial =
      (requested && activeSystems().some((s) => s.id === requested)
        ? requested
        : null) || activeSystems()[0].id;
    selectSystem(initial);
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
