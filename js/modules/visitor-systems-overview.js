/**
 * AnatomAR — Logic màn hình Hệ cơ quan tổng quan cho Khách (pages/visitor-systems-overview.html)
 */
import { api } from "../api.js";
import { renderState } from "../main.js";

let allSystems = [];
let allOrgans = [];
let publicModelByOrgan = new Map();
let selectedSystemId = null;

function normalizeSearch(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

function getFilteredSystems() {
  const keyword = (document.getElementById("system-search")?.value || "")
    .trim()
    .toLowerCase();
  const statusFilter =
    document.getElementById("system-status-filter")?.value || "active";

  return allSystems.filter((sys) => {
    const matchStatus =
      statusFilter === "all" ? true : sys.status === statusFilter;
    if (!matchStatus) return false;

    if (!keyword) return true;
    const haystack = [sys.name, sys.englishName, sys.code, sys.description,
      ...getOrgansBySystem(sys.id).map(organ => organ.name)]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return normalizeSearch(haystack).includes(normalizeSearch(keyword));
  });
}

function getOrgansBySystem(systemId) {
  return allOrgans.filter(
    (organ) => organ.systemId === systemId && organ.status !== "archived"
  );
}

function renderSvgDiagram(visibleSystems) {
  const svgContainer = document.getElementById("svg-stage");
  if (!svgContainer) return;

  const visibleIds = new Set(visibleSystems.map((s) => s.id));
  const systemMap = new Map(allSystems.map((s) => [s.id, s]));

  const hotspotsMarkup = allOrgans
    .filter((organ) => organ.position && visibleIds.has(organ.systemId))
    .map((organ) => {
      const sys = systemMap.get(organ.systemId);
      const color = sys?.color || "#0f766e";
      const isActive = organ.systemId === selectedSystemId;
      const label = `${organ.name} (${sys?.name || "Hệ cơ quan"})`;
      return `
        <g
          class="svg-hotspot ${isActive ? "is-active" : ""}"
          data-system-id="${organ.systemId}"
          role="button"
          tabindex="0"
          aria-label="Chọn ${label}"
          aria-pressed="${String(isActive)}"
        >
          <circle
            class="hotspot-ring"
            cx="${organ.position.x}"
            cy="${organ.position.y}"
            r="14"
            fill="${color}"
            opacity="${isActive ? "0.35" : "0.14"}"
          />
          <circle
            class="hotspot-dot"
            cx="${organ.position.x}"
            cy="${organ.position.y}"
            r="${isActive ? "10" : "7.5"}"
            fill="${color}"
            stroke="#ffffff"
            stroke-width="2"
          />
          <title>${label}</title>
        </g>
      `;
    })
    .join("");

  svgContainer.innerHTML = `
    <svg
      id="body-diagram-svg"
      class="body-svg"
      viewBox="0 0 300 400"
      role="img"
      aria-labelledby="svg-diagram-title svg-diagram-desc"
    >
      <title id="svg-diagram-title">Mô hình giải phẫu người thực tế AnatomAR</title>
      <desc id="svg-diagram-desc">
        Mô hình giải phẫu người nhìn chính diện với các điểm đánh dấu vị trí cơ quan theo từng hệ. Nhấn vào điểm để xem chi tiết hệ cơ quan.
      </desc>
      <image
        href="../assets/images/human-anatomy-front.png"
        x="0"
        y="0"
        width="300"
        height="400"
        preserveAspectRatio="xMidYMid slice"
      />
      ${hotspotsMarkup}
    </svg>
  `;

  svgContainer.querySelectorAll(".svg-hotspot").forEach((node) => {
    const select = () => {
      const id = node.getAttribute("data-system-id");
      if (id) selectSystem(id);
    };
    node.addEventListener("click", select);
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });
  });
}

function renderDetailPanel(system) {
  const detailPanel = document.getElementById("system-detail-panel");
  if (!detailPanel) return;

  if (!system) {
    detailPanel.innerHTML = `
      <div class="state-box" role="status">
        <p>Chọn một hệ cơ quan hoặc điểm trên sơ đồ để xem mô tả chi tiết và các cơ quan trực thuộc.</p>
      </div>
    `;
    return;
  }

  const organs = getOrgansBySystem(system.id);
  const statusBadge =
    system.status === "archived"
      ? '<span class="badge badge-muted">Lưu trữ</span>'
      : '<span class="badge badge-success">Đang mở</span>';

  const organsHtml =
    organs.length === 0
      ? '<p class="system-en-name">Chưa có cơ quan mẫu nào được gán cho hệ này trong <code>db.json</code>.</p>'
      : `
        <ul class="organ-list">
          ${organs
            .map(
              (organ) => `
            <li class="organ-item">
              <div class="organ-item-title">${organ.name} <span class="system-en-name">(${organ.latinName})</span></div>
              <p class="organ-item-region"><strong>Vị trí:</strong> ${organ.region}</p>
              <p class="organ-item-func">${organ.function}</p>
              ${
                publicModelByOrgan.has(organ.id)
                  ? `<a class="organ-model-link" href="./visitor-organ-preview.html?model=${publicModelByOrgan.get(organ.id)}">
                      <i class="bi bi-box" aria-hidden="true"></i> Xem mô hình 360° &amp; bộ phận chi tiết
                    </a>`
                  : ""
              }
            </li>
          `
            )
            .join("")}
        </ul>
      `;

  detailPanel.innerHTML = `
    <div class="system-card-head">
      <div class="system-title-wrap">
        <span class="color-swatch" style="background: ${system.color};" aria-hidden="true"></span>
        <div>
          <h3 style="margin: 0;">${system.name}</h3>
          <p class="system-en-name">${system.englishName} · Mã: <code>${system.code}</code></p>
        </div>
      </div>
      ${statusBadge}
    </div>
    <p class="system-desc" style="margin-top: 0.65rem;">${system.description}</p>
    <h4 style="margin: 1rem 0 0.25rem; font-size: 0.95rem;">Cơ quan tiêu biểu (${organs.length})</h4>
    ${organsHtml}
    <div class="action-row">
      <a href="./visitor-organ-preview.html" class="btn btn-primary btn-sm">Xem mô hình mẫu</a>
      <a href="./visitor-topic-suggestion.html" class="btn btn-outline btn-sm">Đề xuất chủ đề</a>
    </div>
  `;
}

function renderSystemsGrid(visibleSystems) {
  const gridContainer = document.getElementById("systems-grid");
  const countEl = document.getElementById("systems-count");
  if (!gridContainer) return;

  if (countEl) {
    countEl.textContent = `Hiển thị ${visibleSystems.length} / ${allSystems.length} hệ cơ quan`;
  }

  if (visibleSystems.length === 0) {
    gridContainer.innerHTML = `
      <div class="state-box" role="status">
        <p>Không tìm thấy hệ cơ quan phù hợp với từ khóa hoặc bộ lọc hiện tại.</p>
        <button type="button" id="btn-reset-filters" class="btn btn-outline btn-sm">Xóa bộ lọc</button>
      </div>
    `;
    document
      .getElementById("btn-reset-filters")
      ?.addEventListener("click", () => {
        const searchEl = document.getElementById("system-search");
        const statusEl = document.getElementById("system-status-filter");
        if (searchEl) searchEl.value = "";
        if (statusEl) statusEl.value = "active";
        updateView();
      });
    return;
  }

  gridContainer.innerHTML = `
    <div class="grid grid-2">
      ${visibleSystems
        .map((sys) => {
          const isSelected = sys.id === selectedSystemId;
          const organCount = getOrgansBySystem(sys.id).length;
          const statusBadge =
            sys.status === "archived"
              ? '<span class="badge badge-muted">Lưu trữ</span>'
              : '<span class="badge badge-success">Đang mở</span>';
          return `
            <article
              class="card system-card ${isSelected ? "is-selected" : ""}"
              data-system-id="${sys.id}"
              tabindex="0"
              role="button"
              aria-pressed="${String(isSelected)}"
            >
              <div class="system-card-head">
                <div class="system-title-wrap">
                  <span class="color-swatch" style="background: ${sys.color};" aria-hidden="true"></span>
                  <div>
                    <h3 style="margin: 0; font-size: 1.05rem;">${sys.name}</h3>
                    <p class="system-en-name">${sys.englishName}</p>
                  </div>
                </div>
                ${statusBadge}
              </div>
              <p class="system-desc">${sys.description}</p>
              <div class="system-meta">
                <span>Mã: <code>${sys.code}</code></span>
                <span>${organCount} cơ quan minh họa</span>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;

  gridContainer.querySelectorAll(".system-card").forEach((card) => {
    const select = () => {
      const id = card.getAttribute("data-system-id");
      if (id) selectSystem(id);
    };
    card.addEventListener("click", select);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });
  });
}

function selectSystem(systemId) {
  selectedSystemId = systemId;
  updateView();
}

function updateView() {
  const visible = getFilteredSystems();
  if (
    visible.length > 0 &&
    !visible.some((sys) => sys.id === selectedSystemId)
  ) {
    selectedSystemId = visible[0].id;
  } else if (visible.length === 0) {
    selectedSystemId = null;
  }

  const selectedObj =
    visible.find((sys) => sys.id === selectedSystemId) || null;
  renderSvgDiagram(visible);
  renderDetailPanel(selectedObj);
  renderSystemsGrid(visible);
  const suggestions = document.getElementById("organ-suggestions");
  suggestions.replaceChildren(...visible.flatMap(sys =>
    getOrgansBySystem(sys.id).map(organ => new Option(organ.name, organ.name))
  ));
}

async function loadData() {
  const stateBox = document.getElementById("overview-state");
  const layout = document.getElementById("overview-layout");

  if (stateBox) {
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>Đang tải danh sách hệ cơ quan từ <code>db.json</code>...</p>
      </div>
    `;
  }
  if (layout) layout.hidden = true;

  try {
    const [systems, organs, models] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
    ]);

    allSystems = Array.isArray(systems) ? systems : [];
    allOrgans = Array.isArray(organs) ? organs : [];
    publicModelByOrgan = new Map(
      (Array.isArray(models) ? models : [])
        .filter((model) => model.isPublicSample === true)
        .map((model) => [model.organId, model.id])
    );

    if (allSystems.length === 0) {
      if (stateBox) {
        renderState(
          stateBox,
          "empty",
          "Chưa có dữ liệu hệ cơ quan nào trong hệ thống."
        );
      }
      return;
    }

    if (stateBox) stateBox.hidden = true;
    if (layout) layout.hidden = false;
    updateView();
  } catch (error) {
    if (stateBox) {
      stateBox.innerHTML = `
        <div class="state-box is-error" role="alert">
          <p>${error.message || "Không thể tải dữ liệu hệ cơ quan."}</p>
          <button type="button" id="btn-retry-overview" class="btn btn-outline btn-sm">Thử lại</button>
        </div>
      `;
      document
        .getElementById("btn-retry-overview")
        ?.addEventListener("click", loadData);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("system-search")
    ?.addEventListener("input", updateView);
  document
    .getElementById("system-status-filter")
    ?.addEventListener("change", updateView);

  loadData();
});
