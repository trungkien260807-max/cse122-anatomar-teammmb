/**
 * AnatomAR — Khám phá mô hình cơ quan mẫu (pages/visitor-organ-preview.html, TASK-07)
 * - Đọc organModels / organs / bodySystems từ mock API (js/api.js), chỉ hiển thị mô hình công khai.
 * - Mô hình Tim & Khung xương dùng ảnh giải phẫu 4 góc nhìn, xoay 360° bằng kéo chuột/cảm ứng hoặc thanh trượt.
 */
import { api } from "../api.js";
import { renderState } from "../main.js";

const FALLBACK_COLOR = "#0f766e";
const VIEW_LABELS = ["Mặt trước", "Mặt phải", "Mặt sau", "Mặt trái"];
const VIEW_FILES = ["front", "right", "back", "left"];
const MODEL_IMAGE_BASE = {
  "org-heart": "../assets/images/models/heart",
  "org-ribcage": "../assets/images/models/ribcage",
  "org-lungs": "../assets/images/models/lungs",
  "org-brain": "../assets/images/models/brain",
  "org-stomach": "../assets/images/models/stomach",
};

const state = {
  models: [],
  organs: new Map(),
  systems: new Map(),
  selectedId: null,
};

const rotation = {
  views: null,
  angle: 0,
  viewIndex: 0,
  activeFrame: 0,
  hasHotspots: false,
  dragging: false,
  startX: 0,
  startAngle: 0,
};

const els = {
  state: document.getElementById("preview-state"),
  content: document.getElementById("preview-content"),
  list: document.getElementById("model-list"),
  count: document.getElementById("model-count"),
  detailTitle: document.getElementById("model-detail-title"),
  systemBadge: document.getElementById("model-system-badge"),
  selectionStatus: document.getElementById("model-selection-status"),
  stage: document.getElementById("model-stage"),
  frameA: document.getElementById("model-frame-a"),
  frameB: document.getElementById("model-frame-b"),
  fallback: document.getElementById("model-fallback"),
  hotspots: document.getElementById("model-hotspots"),
  note: document.getElementById("hotspot-note"),
  partsList: document.getElementById("model-parts"),
  partsCount: document.getElementById("parts-count"),
  layers: document.getElementById("model-layers"),
  meta: document.getElementById("model-meta"),
  range: document.getElementById("rotate-range"),
  angleLabel: document.getElementById("rotate-angle"),
  viewLabel: document.getElementById("rotate-view-label"),
  btnLeft: document.getElementById("btn-rotate-left"),
  btnRight: document.getElementById("btn-rotate-right"),
};

const SVG_ATTRS = 'viewBox="0 0 100 100" aria-hidden="true" focusable="false"';

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]
  );
}

function safeColor(color) {
  return /^#[0-9a-f]{6}$/i.test(color || "") ? color : FALLBACK_COLOR;
}

function svgFallback(organ) {
  const c = safeColor(organ?.color);
  return `<svg ${SVG_ATTRS}>
    <circle cx="50" cy="50" r="34" fill="${c}" />
    <circle cx="50" cy="50" r="22" fill="#ffffff" fill-opacity="0.35" />
  </svg>`;
}

function imageViewsFor(organId) {
  const base = MODEL_IMAGE_BASE[organId];
  if (!base) return null;
  return VIEW_FILES.map((name) => `${base}-${name}.png`);
}

function clampPercent(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, n));
}

function getOrgan(model) {
  return state.organs.get(model.organId) || null;
}

function getSystem(organ) {
  return organ ? state.systems.get(organ.systemId) || null : null;
}

/* ------------------------------ Xoay 360° ------------------------------ */

function showFrame(index) {
  if (!rotation.views) return;
  const frames = [els.frameA, els.frameB];
  const showing = frames[rotation.activeFrame];
  const incoming = frames[1 - rotation.activeFrame];
  const src = rotation.views[index];

  const swap = () => {
    incoming.classList.add("is-visible");
    showing.classList.remove("is-visible");
    rotation.activeFrame = 1 - rotation.activeFrame;
  };

  if (incoming.getAttribute("src") === src) {
    swap();
    return;
  }
  incoming.src = src;
  if (incoming.complete && incoming.naturalWidth > 0) {
    swap();
  } else {
    incoming.onload = () => {
      incoming.onload = null;
      swap();
    };
  }
}

function updateHotspotVisibility() {
  const canShow = rotation.viewIndex === 0;
  els.hotspots.hidden = !canShow;
  if (!rotation.hasHotspots) {
    els.note.textContent = "Mô hình mẫu này chưa có điểm chạm chú thích.";
    return;
  }
  els.note.textContent = canShow
    ? "Chọn một điểm chạm trên mô hình (hoặc một bộ phận trong danh sách chi tiết) để xem chú thích."
    : "Mô hình đang xoay — dùng danh sách “Bộ phận chi tiết” bên dưới, mô hình sẽ tự quay về góc chứa bộ phận đó.";
}

function setAngle(value) {
  if (!rotation.views) return;

  const normalized = ((Math.round(value) % 360) + 360) % 360;
  const nextView = Math.round(normalized / 90) % 4;
  const viewChanged = nextView !== rotation.viewIndex;

  rotation.angle = normalized;
  els.range.value = String(normalized);
  els.angleLabel.textContent = `${normalized}°`;
  els.viewLabel.value = String(nextView * 90);

  if (viewChanged) {
    rotation.viewIndex = nextView;
    showFrame(nextView);
    updateHotspotVisibility();
    els.selectionStatus.textContent = `Góc nhìn ${VIEW_LABELS[nextView]}, ${normalized} độ.`;
  }
}

function setupRotation(model, organ) {
  rotation.views = imageViewsFor(organ?.id);
  rotation.angle = 0;
  rotation.viewIndex = 0;
  rotation.activeFrame = 0;
  rotation.hasHotspots = (model.hotspots || []).length > 0;

  els.angleLabel.textContent = "0°";
  els.viewLabel.value = "0";
  els.viewLabel.disabled = !rotation.views;
  els.range.value = "0";
  els.range.disabled = !rotation.views;
  els.btnLeft.disabled = !rotation.views;
  els.btnRight.disabled = !rotation.views;

  if (rotation.views) {
    els.fallback.hidden = true;
    els.frameA.hidden = false;
    els.frameB.hidden = false;
    els.frameA.src = rotation.views[0];
    els.frameA.classList.add("is-visible");
    els.frameB.classList.remove("is-visible");
    rotation.views.forEach((src) => {
      const preload = new Image();
      preload.src = src;
    });
  } else {
    els.frameA.hidden = true;
    els.frameB.hidden = true;
    els.fallback.hidden = false;
    els.fallback.innerHTML = svgFallback(organ);
  }
}

function bindRotationControls() {
  els.viewLabel.addEventListener("change", () => setAngle(Number(els.viewLabel.value)));
  els.range.addEventListener("input", (event) => setAngle(Number(event.target.value)));
  els.btnLeft.addEventListener("click", () => setAngle(rotation.angle - 90));
  els.btnRight.addEventListener("click", () => setAngle(rotation.angle + 90));

  els.stage.addEventListener("pointerdown", (event) => {
    if (!rotation.views) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    rotation.dragging = true;
    rotation.startX = event.clientX;
    rotation.startAngle = rotation.angle;
    els.stage.classList.add("is-dragging");
    els.stage.setPointerCapture?.(event.pointerId);
  });

  els.stage.addEventListener("pointermove", (event) => {
    if (!rotation.dragging) return;
    const dx = event.clientX - rotation.startX;
    setAngle(rotation.startAngle + dx * 0.5);
  });

  const endDrag = (event) => {
    if (!rotation.dragging) return;
    rotation.dragging = false;
    els.stage.classList.remove("is-dragging");
    els.stage.releasePointerCapture?.(event.pointerId);
  };
  els.stage.addEventListener("pointerup", endDrag);
  els.stage.addEventListener("pointercancel", endDrag);
  els.stage.addEventListener("lostpointercapture", () => {
    rotation.dragging = false;
    els.stage.classList.remove("is-dragging");
  });
}

/* --------------------------- Danh sách & chi tiết --------------------------- */

function renderList() {
  els.list.innerHTML = "";
  state.models.forEach((model) => {
    const organ = getOrgan(model);
    const system = getSystem(organ);
    const views = imageViewsFor(organ?.id);
    const thumb = views
      ? `<img src="${views[0]}" alt="" loading="lazy" />`
      : svgFallback(organ);

    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "model-tile";
    button.dataset.modelId = model.id;
    button.setAttribute("aria-pressed", String(model.id === state.selectedId));
    button.setAttribute("aria-controls", "model-detail");
    button.innerHTML = `
      <span class="model-thumb" aria-hidden="true">${thumb}</span>
      <span class="model-tile-body">
        <span class="model-tile-title">${escapeHtml(model.title)}</span>
        ${
          system
            ? `<span class="badge" style="background:${safeColor(system.color)}1a;color:${safeColor(system.color)}">${escapeHtml(system.name)}</span>`
            : ""
        }
        <span class="model-tile-meta">${escapeHtml(organ?.name || "Cơ quan")}${
          organ?.region ? ` · ${escapeHtml(organ.region)}` : ""
        }</span>
      </span>`;
    button.addEventListener("click", () => selectModel(model.id, true));
    item.appendChild(button);
    els.list.appendChild(item);
  });
}

function spotNoteHtml(spot) {
  const parts = [`<strong>${escapeHtml(spot.label)}.</strong> ${escapeHtml(spot.note)}`];
  if (spot.tip) parts.push(`<em>Mẹo: ${escapeHtml(spot.tip)}</em>`);
  if (spot.clinical) parts.push(`<span class="spot-clinical"><i class="bi bi-hospital" aria-hidden="true"></i> ${escapeHtml(spot.clinical)}</span>`);
  return parts.join(" ");
}

/** Góc nhìn (bội số 90°) chứa bộ phận, suy ra từ toạ độ pos3d [x,y,z]. */
function viewAngleForPart(spot) {
  const p = Array.isArray(spot.pos3d) ? spot.pos3d : null;
  if (!p) return 0;
  const [x, , z] = p;
  if (Math.hypot(Number(x) || 0, Number(z) || 0) < 0.3) return 0;
  const deg = (Math.atan2(-(Number(x) || 0), Number(z) || 0) * 180) / Math.PI;
  return ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
}

function selectPart(index) {
  const model = state.models.find((item) => item.id === state.selectedId);
  const spots = Array.isArray(model?.hotspots) ? model.hotspots : [];
  const spot = spots[index];
  if (!spot) return;

  els.hotspots.querySelectorAll(".hotspot-btn").forEach((el, i) =>
    el.setAttribute("aria-pressed", String(i === index))
  );
  els.partsList.querySelectorAll(".part-btn").forEach((el, i) =>
    el.setAttribute("aria-pressed", String(i === index))
  );

  setAngle(viewAngleForPart(spot));
  els.note.innerHTML = spotNoteHtml(spot);
  els.selectionStatus.textContent = `Bộ phận ${index + 1}: ${spot.label}. Góc nhìn ${VIEW_LABELS[rotation.viewIndex]}.`;
}

function renderHotspots(model) {
  els.hotspots.innerHTML = "";
  const spots = Array.isArray(model.hotspots) ? model.hotspots : [];
  spots.forEach((spot, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hotspot-btn";
    button.textContent = String(index + 1);
    button.style.left = `${clampPercent(spot.x)}%`;
    button.style.top = `${clampPercent(spot.y)}%`;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", `${spot.label}: ${spot.note}`);
    button.addEventListener("click", () => selectPart(index));
    els.hotspots.appendChild(button);
  });
}

function renderParts(model) {
  const spots = Array.isArray(model.hotspots) ? model.hotspots : [];
  els.partsCount.textContent = spots.length ? `${spots.length} bộ phận` : "";
  els.partsCount.hidden = !spots.length;

  els.partsList.innerHTML = spots.length
    ? spots
        .map(
          (spot, index) => `
          <li>
            <button type="button" class="part-btn" data-index="${index}" aria-pressed="false">
              <span class="part-index" aria-hidden="true">${index + 1}</span>
              <span class="part-body">
                <span class="part-label">${escapeHtml(spot.label)}</span>
                ${spot.tip ? `<span class="part-tip">${escapeHtml(spot.tip)}</span>` : ""}
              </span>
              <i class="bi bi-arrow-repeat part-rotate-icon" aria-hidden="true" title="Tự xoay mô hình về góc chứa bộ phận"></i>
            </button>
          </li>`
        )
        .join("")
    : `<li class="part-empty">Chưa có danh sách bộ phận cho mô hình này.</li>`;

  els.partsList.querySelectorAll(".part-btn").forEach((button) => {
    button.addEventListener("click", () => selectPart(Number(button.dataset.index)));
  });
}

function renderLayers(model) {
  const layers = Array.isArray(model.layers) ? model.layers : [];
  els.layers.innerHTML = layers.length
    ? layers
        .map(
          (layer, index) =>
            `<li class="layer-chip"><span class="layer-index" aria-hidden="true">${index + 1}</span>${escapeHtml(layer)}</li>`
        )
        .join("")
    : `<li class="layer-chip is-muted">Chưa cập nhật cấu tạo.</li>`;
}

function renderMeta(model) {
  const organ = getOrgan(model);
  const system = getSystem(organ);
  const rows = [
    ["Tên La-tinh", organ?.latinName],
    ["Hệ cơ quan", system?.name],
    ["Vị trí", organ?.region],
    ["Chức năng", organ?.function],
  ].filter(([, value]) => value);

  els.meta.innerHTML = rows.length
    ? rows.map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`).join("")
    : `<dt>Thông tin</dt><dd>Chưa cập nhật cho mô hình này.</dd>`;
}

function selectModel(modelId, announce) {
  const model = state.models.find((item) => item.id === modelId);
  if (!model) return;

  state.selectedId = model.id;
  els.list.querySelectorAll(".model-tile").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.modelId === model.id));
  });

  const organ = getOrgan(model);
  const system = getSystem(organ);

  els.detailTitle.textContent = model.title;
  els.systemBadge.hidden = !system;
  if (system) {
    els.systemBadge.textContent = system.name;
    els.systemBadge.style.color = safeColor(system.color);
    els.systemBadge.style.background = `${safeColor(system.color)}1a`;
  }

  els.stage.setAttribute("aria-label", `Mô hình 360 độ: ${model.title}`);
  setupRotation(model, organ);
  renderHotspots(model);
  renderParts(model);
  updateHotspotVisibility();
  renderLayers(model);
  renderMeta(model);

  if (announce) {
    els.selectionStatus.textContent = `Đang xem mô hình ${model.title}.`;
  }
}

/* --------------------------------- Tải dữ liệu --------------------------------- */

function renderError() {
  els.content.hidden = true;
  els.state.innerHTML = `
    <div class="state-box is-error" role="alert">
      <p>Không tải được danh sách mô hình mẫu từ dữ liệu db.json.</p>
      <button type="button" class="btn btn-outline btn-sm" id="btn-retry-preview">Thử lại</button>
    </div>`;
  document.getElementById("btn-retry-preview")?.addEventListener("click", load);
}

async function load() {
  els.state.innerHTML = "";
  els.content.hidden = true;
  renderState(els.state, "loading");

  try {
    const [models, organs, systems] = await Promise.all([
      api.list("organModels"),
      api.list("organs"),
      api.list("bodySystems"),
    ]);

    state.models = models.filter((model) => model.isPublicSample === true);
    state.organs = new Map(organs.map((organ) => [organ.id, organ]));
    state.systems = new Map(systems.map((system) => [system.id, system]));

    els.state.innerHTML = "";

    if (state.models.length === 0) {
      renderState(els.state, "empty", "Hiện chưa có mô hình nào được chia sẻ công khai.");
      return;
    }

    els.count.textContent = String(state.models.length);
    renderList();
    els.content.hidden = false;

    const wanted = new URLSearchParams(window.location.search).get("model");
    const initial =
      (wanted && state.models.find((model) => model.id === wanted)?.id) ||
      state.models[0].id;
    selectModel(initial, false);
  } catch (error) {
    console.error("[visitor-organ-preview] Không tải được dữ liệu:", error);
    renderError();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindRotationControls();
  load();
});
