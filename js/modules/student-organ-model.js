/**
 * AnatomAR — Logic màn hình Mô hình cơ quan 3D tương tác (TASK-12)
 * CRUD: R (organModels, organs, bodySystems) + R/U (memorizedMarkers)
 */
import { api } from "../api.js";
import { getCurrentUser, setFieldError, showAlert } from "./auth.js";
import { Organ3DViewer } from "./organ-3d-renderer.js";

const DEMO_STUDENT = {
  id: "u-01",
  fullName: "Nguyễn Minh Anh",
  role: "student",
  isDemoFallback: true,
};

const state = {
  user: null,
  systems: [],
  organs: [],
  models: [],
  markers: [],
  selectedModelId: null,
  selectedHotspotIndex: 0,
  activeStudyTab: "externalAnatomy",
  filters: {
    search: "",
    systemId: "all",
    memory: "all",
  },
  viewer: null,
};

const el = {
  appShell: document.getElementById("organ-app-shell"),
  btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  btnQuickMemorized: document.getElementById("btn-quick-memorized"),
  btnToggleHotspots: document.getElementById("btn-toggle-hotspots"),
  studentLabel: document.getElementById("active-student-label"),
  counterBadge: document.getElementById("memorized-counter"),
  progressBar: document.getElementById("memorized-progressbar"),
  progressFill: document.getElementById("memorized-progress-fill"),
  sessionHint: document.getElementById("session-hint"),
  searchInput: document.getElementById("model-search"),
  systemFilter: document.getElementById("system-filter"),
  memoryFilter: document.getElementById("memory-filter"),
  btnResetFilters: document.getElementById("btn-reset-filters"),
  pageState: document.getElementById("model-page-state"),
  workspace: document.getElementById("model-workspace"),
  catalogCount: document.getElementById("catalog-count"),
  rendererBadge: document.getElementById("renderer-mode-badge"),
  modelList: document.getElementById("model-list"),
  detailSystemBadge: document.getElementById("detail-system-badge"),
  detailMemoryBadge: document.getElementById("detail-memory-badge"),
  detailTitle: document.getElementById("detail-title"),
  detailLatin: document.getElementById("detail-latin"),
  viewerStage: document.getElementById("viewer-stage"),
  hotspotOverlay: document.getElementById("hotspot-overlay"),
  cardiacPhasePill: document.getElementById("cardiac-phase-pill"),
  cardiacPhaseText: document.getElementById("cardiac-phase-text"),
  heartStudioBar: document.getElementById("heart-studio-bar"),
  bpmRange: document.getElementById("bpm-range"),
  bpmValue: document.getElementById("bpm-value"),
  btnCutaway: document.getElementById("btn-cutaway"),
  lungStudioBar: document.getElementById("lung-studio-bar"),
  respRange: document.getElementById("resp-range"),
  respValue: document.getElementById("resp-value"),
  pleuraRange: document.getElementById("pleura-range"),
  pleuraValue: document.getElementById("pleura-value"),
  btnAirflow: document.getElementById("btn-airflow"),
  brainStudioBar: document.getElementById("brain-studio-bar"),
  cortexRange: document.getElementById("cortex-range"),
  cortexValue: document.getElementById("cortex-value"),
  neuralRange: document.getElementById("neural-range"),
  neuralValue: document.getElementById("neural-value"),
  btnWaveAlpha: document.getElementById("btn-wave-alpha"),
  btnWaveGamma: document.getElementById("btn-wave-gamma"),
  stomachStudioBar: document.getElementById("stomach-studio-bar"),
  btnStoActive: document.getElementById("btn-sto-active"),
  btnStoResting: document.getElementById("btn-sto-resting"),
  stomachCutRange: document.getElementById("stomach-cut-range"),
  stomachCutValue: document.getElementById("stomach-cut-value"),
  serosaRange: document.getElementById("serosa-range"),
  serosaValue: document.getElementById("serosa-value"),
  ribcageStudioBar: document.getElementById("ribcage-studio-bar"),
  btnRibQuiet: document.getElementById("btn-rib-quiet"),
  btnRibDeep: document.getElementById("btn-rib-deep"),
  btnRibColor: document.getElementById("btn-rib-color"),
  btnRibGhost: document.getElementById("btn-rib-ghost"),
  intercostalRange: document.getElementById("intercostal-range"),
  intercostalValue: document.getElementById("intercostal-value"),
  btnRotateLeft: document.getElementById("btn-rotate-left"),
  btnRotateRight: document.getElementById("btn-rotate-right"),
  btnAutoRotate: document.getElementById("btn-auto-rotate"),
  btnZoomOut: document.getElementById("btn-zoom-out"),
  btnZoomIn: document.getElementById("btn-zoom-in"),
  zoomRange: document.getElementById("zoom-range"),
  zoomValue: document.getElementById("zoom-value"),
  btnXray: document.getElementById("btn-xray"),
  btnResetView: document.getElementById("btn-reset-view"),
  detailRegion: document.getElementById("detail-region"),
  detailFunction: document.getElementById("detail-function"),
  layerList: document.getElementById("layer-list"),
  hotspotButtons: document.getElementById("hotspot-buttons"),
  hotspotDetail: document.getElementById("hotspot-detail"),
  studyTabPanel: document.getElementById("study-tabpanel"),
  studyMemoryTip: document.getElementById("study-memory-tip"),
  studySourceLink: document.getElementById("study-source-link"),
  markerUpdatedAt: document.getElementById("marker-updated-at"),
  memoryAlert: document.getElementById("memory-alert"),
  btnMarkMemorized: document.getElementById("btn-mark-memorized"),
  btnMarkReview: document.getElementById("btn-mark-review"),
  noteForm: document.getElementById("memory-note-form"),
  noteInput: document.getElementById("memory-note"),
  noteError: document.getElementById("memory-note-error"),
  noteCharCount: document.getElementById("note-char-count"),
  btnSaveNote: document.getElementById("btn-save-note"),
  btnClearNote: document.getElementById("btn-clear-note"),
};

function resolveActiveUser() {
  const sessionUser = getCurrentUser();
  if (sessionUser && sessionUser.id) {
    return { ...sessionUser, isDemoFallback: false };
  }
  return DEMO_STUDENT;
}

function getOrganById(organId) {
  return state.organs.find((o) => o.id === organId) || null;
}

function getSystemById(systemId) {
  return state.systems.find((s) => s.id === systemId) || null;
}

function getMarkerForOrgan(organId) {
  return (
    state.markers.find(
      (m) => m.userId === state.user.id && m.organId === organId
    ) || null
  );
}

function getMemoryStatusInfo(status) {
  if (status === "memorized") {
    return { label: "Đã thuộc", badgeClass: "badge-success" };
  }
  if (status === "review") {
    return { label: "Cần ôn lại", badgeClass: "badge-warning" };
  }
  return { label: "Chưa đánh dấu", badgeClass: "badge-muted" };
}

function showPageState(type, message) {
  el.workspace.hidden = true;
  el.pageState.hidden = false;

  if (type === "loading") {
    el.pageState.innerHTML = `
      <div class="state-box" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p class="mb-0">${message}</p>
      </div>
    `;
  } else if (type === "error") {
    el.pageState.innerHTML = `
      <div class="state-box is-error" role="alert">
        <p>${message}</p>
        <button type="button" id="btn-retry-models" class="btn btn-outline btn-sm">Thử tải lại</button>
      </div>
    `;
    document
      .getElementById("btn-retry-models")
      ?.addEventListener("click", loadAllData);
  } else {
    el.pageState.innerHTML = `
      <div class="state-box" role="status">
        <p>${message}</p>
        <button type="button" id="btn-empty-reset" class="btn btn-outline btn-sm">Xem tất cả mô hình</button>
      </div>
    `;
    document
      .getElementById("btn-empty-reset")
      ?.addEventListener("click", resetFilters);
  }
}

function updateProgressSummary() {
  const total = state.models.length;
  const memorizedCount = state.models.filter((m) => {
    const marker = getMarkerForOrgan(m.organId);
    return marker && marker.status === "memorized";
  }).length;

  const percent = total ? Math.round((memorizedCount / total) * 100) : 0;
  el.studentLabel.textContent = state.user.fullName;
  el.counterBadge.textContent = `${memorizedCount}/${total} đã thuộc`;
  el.progressBar.setAttribute("aria-valuenow", String(percent));
  el.progressFill.style.width = `${percent}%`;

  if (el.sessionHint) {
    if (state.user.isDemoFallback) {
      el.sessionHint.innerHTML = `Đang dùng phiên SV mẫu (<code>u-01</code>). <a href="./login.html">Đăng nhập tài khoản riêng</a>`;
    } else {
      el.sessionHint.textContent = `Đã đồng bộ phiên đăng nhập (${state.user.email || state.user.id}).`;
    }
  }
}

function populateSystemFilter() {
  const activeSystems = state.systems.filter((s) => s.status !== "archived");
  el.systemFilter.innerHTML =
    `<option value="all">Tất cả hệ (${activeSystems.length})</option>` +
    activeSystems
      .map((s) => `<option value="${s.id}">${s.name}</option>`)
      .join("");
}

function getFilteredModels() {
  const q = state.filters.search.trim().toLowerCase();
  return state.models.filter((model) => {
    const organ = getOrganById(model.organId);
    const system = organ ? getSystemById(organ.systemId) : null;
    const marker = getMarkerForOrgan(model.organId);
    const memStatus = marker ? marker.status : "unmarked";

    if (state.filters.systemId !== "all" && organ?.systemId !== state.filters.systemId) {
      return false;
    }
    if (state.filters.memory !== "all" && memStatus !== state.filters.memory) {
      return false;
    }
    if (q) {
      const haystack = [
        model.title,
        organ?.name,
        organ?.latinName,
        organ?.region,
        system?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function renderCatalog(filtered) {
  el.catalogCount.textContent = String(filtered.length);
  el.pageState.hidden = true;
  el.workspace.hidden = false;

  if (filtered.length === 0) {
    el.modelList.innerHTML = `
      <li class="catalog-empty-item" role="status">
        <p class="mb-2 small text-secondary">Không tìm thấy mô hình khớp với bộ lọc hiện tại.</p>
        <button type="button" id="btn-empty-reset" class="btn btn-outline btn-sm">Xem tất cả mô hình</button>
      </li>
    `;
    document
      .getElementById("btn-empty-reset")
      ?.addEventListener("click", resetFilters);
    return;
  }

  if (!filtered.some((m) => m.id === state.selectedModelId)) {
    state.selectedModelId = filtered[0].id;
  }

  el.modelList.innerHTML = filtered
    .map((model) => {
      const organ = getOrganById(model.organId);
      const system = organ ? getSystemById(organ.systemId) : null;
      const marker = getMarkerForOrgan(model.organId);
      const statusInfo = getMemoryStatusInfo(marker?.status);
      const selected = model.id === state.selectedModelId;
      const layerCount = (model.layers || []).length;
      const hotspotCount = (model.hotspots || []).length;

      return `
        <li role="option" aria-selected="${selected}">
          <button
            type="button"
            class="model-list-btn"
            data-model-id="${model.id}"
            aria-selected="${selected}"
          >
            <div class="model-list-top">
              <span class="model-list-name">
                <span class="model-color-dot" style="background:${model.color || "#0f766e"}"></span>
                <span>${organ ? organ.name : model.title}</span>
              </span>
              <span class="badge ${statusInfo.badgeClass}">${statusInfo.label}</span>
            </div>
            <div class="model-list-meta">
              <span>${system ? system.name : "Giải phẫu"}</span>
              <span aria-hidden="true">·</span>
              <span>${layerCount} lớp · ${hotspotCount} mốc</span>
            </div>
          </button>
        </li>
      `;
    })
    .join("");

  el.modelList.querySelectorAll("[data-model-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedModelId = btn.dataset.modelId;
      state.selectedHotspotIndex = 0;
      showAlert(el.memoryAlert, "info", "");
      renderCatalog(getFilteredModels());
      renderSelectedModel();
    });
  });

  renderSelectedModel();
}

function renderHotspots(model) {
  const hotspots = model.hotspots || [];
  if (!hotspots.length) {
    el.hotspotOverlay.innerHTML = "";
    el.hotspotButtons.innerHTML = `<span class="small text-secondary">Chưa có điểm chú thích nào cho mô hình này.</span>`;
    el.hotspotDetail.innerHTML = `<p class="mb-0 small text-secondary">Chưa có dữ liệu hotspot.</p>`;
    return;
  }

  if (state.selectedHotspotIndex >= hotspots.length) {
    state.selectedHotspotIndex = 0;
  }

  el.hotspotOverlay.innerHTML = hotspots
    .map(
      (h, idx) => `
      <button
        type="button"
        class="hotspot-pin"
        style="left:${h.x}%; top:${h.y}%;"
        data-hs-index="${idx}"
        aria-label="Điểm giải phẫu ${idx + 1}: ${h.label}"
        aria-pressed="${idx === state.selectedHotspotIndex}"
        title="${h.label}"
      >${idx + 1}</button>
    `
    )
    .join("");

  el.hotspotButtons.innerHTML = hotspots
    .map(
      (h, idx) => `
      <button
        type="button"
        class="btn btn-sm ${idx === state.selectedHotspotIndex ? "btn-primary" : "btn-outline"}"
        data-hs-index="${idx}"
      >${idx + 1}. ${h.label}</button>
    `
    )
    .join("");

  const active = hotspots[state.selectedHotspotIndex];
  el.hotspotDetail.innerHTML = `
    <p class="fw-semibold mb-1">${state.selectedHotspotIndex + 1}. ${active.label}</p>
    <p class="mb-2 small">${active.note}</p>
    ${active.clinical ? `<p class="mb-2 small"><strong>Liên hệ lâm sàng:</strong> ${active.clinical}</p>` : ""}
    ${active.tip ? `<p class="mb-0 small text-warning-emphasis"><strong>Mẹo nhớ:</strong> ${active.tip}</p>` : ""}
  `;

  const bindHotspotEvents = (root) => {
    root.querySelectorAll("[data-hs-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedHotspotIndex = Number(btn.dataset.hsIndex);
        renderHotspots(model);
      });
      btn.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        focusPartKnowledge(model, Number(btn.dataset.hsIndex));
      });
    });
  };
  bindHotspotEvents(el.hotspotOverlay);
  bindHotspotEvents(el.hotspotButtons);
  projectHotspotPins(model);
}

function projectHotspotPins(model) {
  if (!model || !state.viewer || state.viewer.mode !== "threejs") return;
  const hotspots = model.hotspots || [];
  el.hotspotOverlay.querySelectorAll("[data-hs-index]").forEach((pin) => {
    const h = hotspots[Number(pin.dataset.hsIndex)];
    if (!h?.pos3d) return;
    const p = state.viewer.projectLocalPoint(h.pos3d);
    if (!p) return;
    pin.style.left = `${Math.max(4, Math.min(96, p.xPct))}%`;
    pin.style.top = `${Math.max(6, Math.min(94, p.yPct))}%`;
    pin.classList.toggle("is-occluded", p.occluded);
  });
}

function focusPartKnowledge(model, hotspotIndex) {
  const hotspots = model.hotspots || [];
  const h = hotspots[hotspotIndex];
  if (!h) return;

  state.selectedHotspotIndex = hotspotIndex;
  if (h.id === "heart-valves" && el.btnCutaway) {
    state.viewer?.setCutaway(true);
    el.btnCutaway.setAttribute("aria-pressed", "true");
    el.btnCutaway.className = "btn btn-primary btn-sm";
  }
  if ((h.id === "bronchial-tree" || h.id === "carina" || h.id === "right-bronchus" || h.id === "left-bronchus") && el.pleuraRange) {
    state.viewer?.setPleuraOpacity(0.26);
    el.pleuraRange.value = "0.26";
    if (el.pleuraValue) el.pleuraValue.textContent = "26%";
  }
  if ((h.id === "corpus-callosum" || h.id === "diencephalon") && el.cortexRange) {
    state.viewer?.setCortexOpacity(0.26);
    el.cortexRange.value = "0.26";
    if (el.cortexValue) el.cortexValue.textContent = "26%";
  }

  if (h.studyTab) {
    state.activeStudyTab = h.studyTab;
    renderStudyGuide(model);
  }

  renderHotspots(model);
  el.hotspotDetail.classList.add("is-highlighted");
  el.hotspotDetail.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => el.hotspotDetail.classList.remove("is-highlighted"), 1600);
}

function syncZoomUi(zoomVal) {
  el.zoomRange.value = String(zoomVal.toFixed(1));
  el.zoomValue.textContent = `${Math.round(zoomVal * 100)}%`;
}

function renderStudyGuide(model) {
  if (!el.studyTabPanel) return;
  const guide = model.studyGuide;
  if (!guide) {
    el.studyTabPanel.innerHTML = `<p class="small text-secondary mb-0">Đang cập nhật chuyên đề giải phẫu chi tiết cho cơ quan này.</p>`;
    if (el.studyMemoryTip) el.studyMemoryTip.hidden = true;
    return;
  }

  if (el.studySourceLink && guide.sourceRef) {
    el.studySourceLink.href = guide.sourceRef;
  }

  const tabButtons = document.querySelectorAll("[data-study-tab]");
  tabButtons.forEach((btn) => {
    const isActive = btn.dataset.studyTab === state.activeStudyTab;
    btn.setAttribute("aria-selected", String(isActive));
    btn.className = isActive ? "btn btn-sm btn-primary" : "btn btn-sm btn-outline";
    if (isActive) {
      el.studyTabPanel.setAttribute("aria-labelledby", btn.id);
    }
  });

  const points = guide[state.activeStudyTab] || [];
  el.studyTabPanel.innerHTML = points.length
    ? `<ul class="study-points-list">${points
        .map((item) => `<li><strong>${item.term}:</strong> ${item.detail}</li>`)
        .join("")}</ul>`
    : `<p class="small text-secondary mb-0">Chưa có nội dung cho mục này.</p>`;

  if (el.studyMemoryTip) {
    if (guide.memoryTip) {
      el.studyMemoryTip.hidden = false;
      el.studyMemoryTip.innerHTML = `<i class="bi bi-lightbulb-fill" aria-hidden="true"></i> <strong>Mẹo ghi nhớ nhanh:</strong> ${guide.memoryTip}`;
    } else {
      el.studyMemoryTip.hidden = true;
    }
  }
}

function renderSelectedModel() {
  const model = state.models.find((m) => m.id === state.selectedModelId);
  if (!model) return;

  const organ = getOrganById(model.organId);
  const system = organ ? getSystemById(organ.systemId) : null;
  const marker = getMarkerForOrgan(model.organId);
  const memInfo = getMemoryStatusInfo(marker?.status);

  el.detailSystemBadge.textContent = system ? system.name : "Hệ cơ quan";
  el.detailSystemBadge.style.background = system?.color || "";
  el.detailSystemBadge.style.color = system?.color ? "#ffffff" : "";

  el.detailMemoryBadge.className = `badge ${memInfo.badgeClass}`;
  el.detailMemoryBadge.textContent = memInfo.label;

  el.detailTitle.textContent = model.title;
  el.detailLatin.textContent = organ
    ? `${organ.name}${organ.latinName ? ` (${organ.latinName})` : ""}`
    : "";

  el.detailRegion.textContent = organ?.region || "Đang cập nhật";
  el.detailFunction.textContent = organ?.function || "Đang cập nhật";

  el.layerList.innerHTML = (model.layers || [])
    .map((layer) => `<li class="layer-chip">${layer}</li>`)
    .join("");

  renderHotspots(model);
  renderStudyGuide(model);

  // Nạp mô hình vào 3D Viewer
  const isHeart = model.id === "mdl-heart";
  const isLungs = model.id === "mdl-lungs";
  const isBrain = model.id === "mdl-brain";
  const isStomach = model.id === "mdl-stomach";
  const isRibcage = model.id === "mdl-ribcage";
  if (el.heartStudioBar) el.heartStudioBar.hidden = !isHeart;
  if (el.lungStudioBar) el.lungStudioBar.hidden = !isLungs;
  if (el.brainStudioBar) el.brainStudioBar.hidden = !isBrain;
  if (el.stomachStudioBar) el.stomachStudioBar.hidden = !isStomach;
  if (el.ribcageStudioBar) el.ribcageStudioBar.hidden = !isRibcage;
  if (el.cardiacPhasePill) el.cardiacPhasePill.hidden = !(isHeart || isLungs || isBrain || isStomach || isRibcage);
  if (el.btnCutaway) {
    el.btnCutaway.setAttribute("aria-pressed", "false");
    el.btnCutaway.className = "btn btn-outline btn-sm";
  }
  if (el.pleuraRange) { el.pleuraRange.value = "0.96"; if (el.pleuraValue) el.pleuraValue.textContent = "96%"; }
  if (el.cortexRange) { el.cortexRange.value = "0.98"; if (el.cortexValue) el.cortexValue.textContent = "98%"; }
  if (el.stomachCutRange) { el.stomachCutRange.value = "0"; if (el.stomachCutValue) el.stomachCutValue.textContent = "0%"; }
  if (el.serosaRange) { el.serosaRange.value = "0.98"; if (el.serosaValue) el.serosaValue.textContent = "98%"; }
  if (el.intercostalRange) { el.intercostalRange.value = "0"; if (el.intercostalValue) el.intercostalValue.textContent = "0%"; }
  if (el.btnRibColor) { el.btnRibColor.setAttribute("aria-pressed", "false"); el.btnRibColor.className = "btn btn-outline btn-sm"; }
  if (el.btnRibGhost) { el.btnRibGhost.setAttribute("aria-pressed", "false"); el.btnRibGhost.className = "btn btn-outline btn-sm"; }

  if (state.viewer) {
    state.viewer.loadModel(model);
    syncZoomUi(1);
    el.btnXray.setAttribute("aria-pressed", "false");
    el.btnXray.classList.remove("is-active");
    projectHotspotPins(model);
  }

  // Đồng bộ form Đã thuộc & Ghi chú + nút nhanh trên thanh tiêu đề 3D
  const isMemorized = marker?.status === "memorized";
  const isReview = marker?.status === "review";
  el.btnMarkMemorized.setAttribute("aria-pressed", String(isMemorized));
  el.btnMarkMemorized.className = isMemorized ? "btn btn-primary" : "btn btn-outline";
  el.btnMarkReview.setAttribute("aria-pressed", String(isReview));
  el.btnMarkReview.className = isReview ? "btn btn-primary" : "btn btn-outline";

  if (el.btnQuickMemorized) {
    el.btnQuickMemorized.setAttribute("aria-pressed", String(isMemorized));
    el.btnQuickMemorized.className = isMemorized ? "btn btn-primary btn-sm is-memorized" : "btn btn-outline btn-sm";
    el.btnQuickMemorized.innerHTML = isMemorized
      ? `<i class="bi bi-check-circle-fill" aria-hidden="true"></i><span>Đã thuộc</span>`
      : `<i class="bi bi-check-circle" aria-hidden="true"></i><span>Đánh dấu đã thuộc</span>`;
  }

  el.noteInput.value = marker?.note || "";
  updateCharCount();
  setFieldError(el.noteInput, el.noteError, "");

  el.markerUpdatedAt.textContent = marker?.updatedAt
    ? `Cập nhật: ${new Date(marker.updatedAt).toLocaleString("vi-VN")}`
    : "Chưa có bản ghi ghi nhớ";
}

function updateCharCount() {
  el.noteCharCount.textContent = `${el.noteInput.value.length} / 300`;
}

function validateNoteInput() {
  const val = el.noteInput.value.trim();
  if (val.length > 0 && val.length < 3) {
    setFieldError(
      el.noteInput,
      el.noteError,
      "Ghi chú quá ngắn — hãy nhập ít nhất 3 ký tự hoặc để trống."
    );
    return false;
  }
  if (val.length > 300) {
    setFieldError(el.noteInput, el.noteError, "Ghi chú không vượt quá 300 ký tự.");
    return false;
  }
  setFieldError(el.noteInput, el.noteError, "");
  return true;
}

async function saveMarker(nextStatus) {
  const model = state.models.find((m) => m.id === state.selectedModelId);
  if (!model) return;
  if (!validateNoteInput()) return;

  const existing = getMarkerForOrgan(model.organId);
  const statusToSave = nextStatus || existing?.status || "memorized";
  const noteToSave = el.noteInput.value.trim();

  el.btnSaveNote.disabled = true;
  el.btnMarkMemorized.disabled = true;
  el.btnMarkReview.disabled = true;

  try {
    let saved;
    if (existing) {
      saved = await api.update("memorizedMarkers", existing.id, {
        status: statusToSave,
        note: noteToSave,
      });
      const idx = state.markers.findIndex((m) => m.id === existing.id);
      if (idx !== -1) state.markers[idx] = saved;
    } else {
      saved = await api.create("memorizedMarkers", {
        userId: state.user.id,
        organId: model.organId,
        status: statusToSave,
        note: noteToSave,
      });
      state.markers.push(saved);
    }

    updateProgressSummary();
    renderCatalog(getFilteredModels());
    const label = statusToSave === "memorized" ? "Đã thuộc" : "Cần ôn lại";
    showAlert(
      el.memoryAlert,
      "success",
      `Đã lưu trạng thái <strong>${label}</strong> và ghi chú cho cơ quan này.`
    );
  } catch (err) {
    showAlert(
      el.memoryAlert,
      "danger",
      `Không thể lưu trạng thái ghi nhớ: ${err.message}`
    );
  } finally {
    el.btnSaveNote.disabled = false;
    el.btnMarkMemorized.disabled = false;
    el.btnMarkReview.disabled = false;
  }
}

function resetFilters() {
  state.filters = { search: "", systemId: "all", memory: "all" };
  el.searchInput.value = "";
  el.systemFilter.value = "all";
  el.memoryFilter.value = "all";
  renderCatalog(getFilteredModels());
}

function bindControls() {
  el.searchInput.addEventListener("input", () => {
    state.filters.search = el.searchInput.value;
    renderCatalog(getFilteredModels());
  });

  el.systemFilter.addEventListener("change", () => {
    state.filters.systemId = el.systemFilter.value;
    renderCatalog(getFilteredModels());
  });

  el.memoryFilter.addEventListener("change", () => {
    state.filters.memory = el.memoryFilter.value;
    renderCatalog(getFilteredModels());
  });

  el.btnResetFilters.addEventListener("click", resetFilters);

  // Chuyển tab Kiến thức Giải phẫu chi tiết
  document.querySelectorAll("[data-study-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeStudyTab = btn.dataset.studyTab;
      const model = state.models.find((m) => m.id === state.selectedModelId);
      if (model) renderStudyGuide(model);
    });
  });

  // Thu gọn / mở rộng Left Sidebar (desktop: icon-only 68px; mobile/tablet: drawer)
  const syncSidebarResize = () => {
    setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
  };
  el.btnSidebarToggle?.addEventListener("click", () => {
    if (!el.appShell) return;
    const isMobile = window.innerWidth <= 1024;
    if (isMobile) {
      const open = el.appShell.classList.toggle("sidebar-drawer-open");
      el.btnSidebarToggle.setAttribute("aria-expanded", String(open));
      if (el.sidebarBackdrop) el.sidebarBackdrop.hidden = !open;
    } else {
      const collapsed = el.appShell.classList.toggle("is-sidebar-collapsed");
      el.btnSidebarToggle.setAttribute("aria-expanded", String(!collapsed));
      syncSidebarResize();
    }
  });
  el.sidebarBackdrop?.addEventListener("click", () => {
    el.appShell?.classList.remove("sidebar-drawer-open");
    el.btnSidebarToggle?.setAttribute("aria-expanded", "false");
    if (el.sidebarBackdrop) el.sidebarBackdrop.hidden = true;
  });

  // Điều khiển 3D Viewer
  el.btnRotateLeft.addEventListener("click", () => state.viewer?.rotateBy(-0.45));
  el.btnRotateRight.addEventListener("click", () => state.viewer?.rotateBy(0.45));

  el.btnAutoRotate.addEventListener("click", () => {
    const next = el.btnAutoRotate.getAttribute("aria-pressed") !== "true";
    el.btnAutoRotate.setAttribute("aria-pressed", String(next));
    el.btnAutoRotate.classList.toggle("is-active", next);
    el.btnAutoRotate.innerHTML = `<i class="bi bi-${next ? "play" : "pause"}-circle" aria-hidden="true"></i><span class="glass-btn-label">${next ? "Xoay 360°" : "Tạm dừng"}</span>`;
    state.viewer?.setAutoRotate(next);
  });

  el.zoomRange.addEventListener("input", () => {
    const z = state.viewer?.setZoom(el.zoomRange.value) || 1;
    syncZoomUi(z);
  });

  el.btnZoomIn.addEventListener("click", () => {
    const z = state.viewer?.setZoom((state.viewer?.zoom || 1) + 0.2) || 1;
    syncZoomUi(z);
  });

  el.btnZoomOut.addEventListener("click", () => {
    const z = state.viewer?.setZoom((state.viewer?.zoom || 1) - 0.2) || 1;
    syncZoomUi(z);
  });

  el.viewerStage.addEventListener("viewer:zoom", (e) => {
    syncZoomUi(e.detail.zoom);
  });

  // Nháy đúp chuột trực tiếp trên khối 3D Tim -> nhảy tới kiến thức chi tiết bộ phận đó
  el.viewerStage.addEventListener("viewer:part-dblclick", (e) => {
    const model = state.models.find((m) => m.id === state.selectedModelId);
    if (!model) return;
    const idx = (model.hotspots || []).findIndex((h) => h.id === e.detail.partId);
    if (idx !== -1) focusPartKnowledge(model, idx);
  });

  // Điều khiển BPM, Mặt cắt 4 buồng và Góc nhìn cho Tim 3D
  el.bpmRange?.addEventListener("input", () => {
    const val = Number(el.bpmRange.value);
    if (el.bpmValue) el.bpmValue.textContent = `${val} BPM`;
    state.viewer?.setBpm(val);
  });

  el.btnCutaway?.addEventListener("click", () => {
    const next = el.btnCutaway.getAttribute("aria-pressed") !== "true";
    el.btnCutaway.setAttribute("aria-pressed", String(next));
    el.btnCutaway.className = next ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    state.viewer?.setCutaway(next);
  });

  document.querySelectorAll("[data-cam-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.camPreset;
      state.viewer?.setCameraPreset(preset);
      el.btnAutoRotate.setAttribute("aria-pressed", "false");
      el.btnAutoRotate.classList.remove("is-active");
      el.btnAutoRotate.innerHTML = `<i class="bi bi-pause-circle" aria-hidden="true"></i><span class="glass-btn-label">Tạm dừng</span>`;
      syncZoomUi(state.viewer?.zoom || 1);
      if (preset === "bronchial-tree" && el.pleuraRange) {
        el.pleuraRange.value = "0.26";
        if (el.pleuraValue) el.pleuraValue.textContent = "26%";
      }
      if (preset === "internal-rugae" && el.stomachCutRange) {
        el.stomachCutRange.value = "0.65";
        if (el.stomachCutValue) el.stomachCutValue.textContent = "65%";
      }
    });
  });

  // Điều khiển Nhịp thở, Độ trong suốt màng phổi & Hạt khí O2 cho Phổi 3D
  el.respRange?.addEventListener("input", () => {
    const val = Number(el.respRange.value);
    if (el.respValue) el.respValue.textContent = `${val} nhịp/phút`;
    state.viewer?.setRespRate(val);
  });

  el.pleuraRange?.addEventListener("input", () => {
    const val = Number(el.pleuraRange.value);
    if (el.pleuraValue) el.pleuraValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setPleuraOpacity(val);
  });

  el.btnAirflow?.addEventListener("click", () => {
    const next = el.btnAirflow.getAttribute("aria-pressed") !== "true";
    el.btnAirflow.setAttribute("aria-pressed", String(next));
    el.btnAirflow.className = next ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    el.btnAirflow.innerHTML = `<i class="bi bi-wind" aria-hidden="true"></i> Hạt khí O₂: ${next ? "Bật" : "Tắt"}`;
    state.viewer?.setAirflowEnabled(next);
  });

  // Điều khiển Vỏ não X-ray, Cường độ xung thần kinh & Sóng Alpha/Gamma cho Não bộ 3D
  el.cortexRange?.addEventListener("input", () => {
    const val = Number(el.cortexRange.value);
    if (el.cortexValue) el.cortexValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setCortexOpacity(val);
  });

  el.neuralRange?.addEventListener("input", () => {
    const val = Number(el.neuralRange.value);
    if (el.neuralValue) el.neuralValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setNeuralIntensity(val);
  });

  const setWaveUi = (wave) => {
    state.viewer?.setBrainState(wave);
    const isAlpha = wave === "alpha";
    el.btnWaveAlpha?.setAttribute("aria-pressed", String(isAlpha));
    el.btnWaveGamma?.setAttribute("aria-pressed", String(!isAlpha));
    if (el.btnWaveAlpha) el.btnWaveAlpha.className = isAlpha ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (el.btnWaveGamma) el.btnWaveGamma.className = !isAlpha ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  };
  el.btnWaveAlpha?.addEventListener("click", () => setWaveUi("alpha"));
  el.btnWaveGamma?.addEventListener("click", () => setWaveUi("gamma"));

  // Điều khiển Dạ dày 3D (Nhu động, Mặt cắt Rugae, Thanh mạc)
  const setStoModeUi = (mode) => {
    state.viewer?.setStomachMode(mode);
    const isAct = mode === "active";
    el.btnStoActive?.setAttribute("aria-pressed", String(isAct));
    el.btnStoResting?.setAttribute("aria-pressed", String(!isAct));
    if (el.btnStoActive) el.btnStoActive.className = isAct ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (el.btnStoResting) el.btnStoResting.className = !isAct ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  };
  el.btnStoActive?.addEventListener("click", () => setStoModeUi("active"));
  el.btnStoResting?.addEventListener("click", () => setStoModeUi("resting"));

  el.stomachCutRange?.addEventListener("input", () => {
    const val = Number(el.stomachCutRange.value);
    if (el.stomachCutValue) el.stomachCutValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setStomachCut(val);
  });

  el.serosaRange?.addEventListener("input", () => {
    const val = Number(el.serosaRange.value);
    if (el.serosaValue) el.serosaValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setSerosaOpacity(val);
  });

  // Điều khiển Lồng ngực 3D (Thở êm/Hít sâu, Phân màu nhóm sườn, Cơ gian sườn, Bóng Tim & Phổi)
  const setRibModeUi = (mode) => {
    state.viewer?.setRibBreathMode(mode);
    const isQuiet = mode === "quiet";
    el.btnRibQuiet?.setAttribute("aria-pressed", String(isQuiet));
    el.btnRibDeep?.setAttribute("aria-pressed", String(!isQuiet));
    if (el.btnRibQuiet) el.btnRibQuiet.className = isQuiet ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (el.btnRibDeep) el.btnRibDeep.className = !isQuiet ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  };
  el.btnRibQuiet?.addEventListener("click", () => setRibModeUi("quiet"));
  el.btnRibDeep?.addEventListener("click", () => setRibModeUi("deep"));

  el.btnRibColor?.addEventListener("click", () => {
    const next = el.btnRibColor.getAttribute("aria-pressed") !== "true";
    el.btnRibColor.setAttribute("aria-pressed", String(next));
    el.btnRibColor.className = next ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    state.viewer?.setRibColorCoded(next);
  });

  el.btnRibGhost?.addEventListener("click", () => {
    const next = el.btnRibGhost.getAttribute("aria-pressed") !== "true";
    el.btnRibGhost.setAttribute("aria-pressed", String(next));
    el.btnRibGhost.className = next ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    state.viewer?.setGhostOrgans(next);
  });

  el.intercostalRange?.addEventListener("input", () => {
    const val = Number(el.intercostalRange.value);
    if (el.intercostalValue) el.intercostalValue.textContent = `${Math.round(val * 100)}%`;
    state.viewer?.setIntercostalOpacity(val);
  });

  el.btnXray.addEventListener("click", () => {
    const next = el.btnXray.getAttribute("aria-pressed") !== "true";
    el.btnXray.setAttribute("aria-pressed", String(next));
    el.btnXray.classList.toggle("is-active", next);
    state.viewer?.setXray(next);
  });

  el.btnToggleHotspots?.addEventListener("click", () => {
    const next = el.btnToggleHotspots.getAttribute("aria-pressed") !== "true";
    el.btnToggleHotspots.setAttribute("aria-pressed", String(next));
    el.btnToggleHotspots.classList.toggle("is-active", next);
    el.hotspotOverlay.hidden = !next;
  });

  el.btnResetView.addEventListener("click", () => {
    state.viewer?.resetView();
    syncZoomUi(1);
  });

  // Đánh dấu Đã thuộc / Cần ôn lại & Ghi chú
  el.btnQuickMemorized?.addEventListener("click", () => saveMarker("memorized"));
  el.btnMarkMemorized.addEventListener("click", () => saveMarker("memorized"));
  el.btnMarkReview.addEventListener("click", () => saveMarker("review"));

  el.noteInput.addEventListener("input", () => {
    updateCharCount();
    validateNoteInput();
  });

  el.noteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    saveMarker();
  });

  el.btnClearNote.addEventListener("click", () => {
    el.noteInput.value = "";
    updateCharCount();
    setFieldError(el.noteInput, el.noteError, "");
    el.noteInput.focus();
  });
}

async function loadAllData() {
  showPageState("loading", "Đang tải thư viện mô hình cơ quan 3D từ Mock API...");
  try {
    const [systems, organs, models, markers] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("memorizedMarkers"),
    ]);

    state.systems = systems || [];
    state.organs = organs || [];
    state.models = models || [];
    state.markers = markers || [];

    if (!state.models.length) {
      showPageState("empty", "Chưa có mô hình cơ quan nào trong db.json.");
      return;
    }

    // Hỗ trợ mở trực tiếp qua query ?organId=org-heart hoặc ?modelId=mdl-heart
    const params = new URLSearchParams(window.location.search);
    const qModelId = params.get("modelId");
    const qOrganId = params.get("organId");
    if (qModelId && state.models.some((m) => m.id === qModelId)) {
      state.selectedModelId = qModelId;
    } else if (qOrganId) {
      const matched = state.models.find((m) => m.organId === qOrganId);
      if (matched) state.selectedModelId = matched.id;
    }

    populateSystemFilter();
    updateProgressSummary();
    renderCatalog(getFilteredModels());
  } catch (err) {
    showPageState(
      "error",
      `Không thể tải dữ liệu mô hình cơ quan: ${err.message}`
    );
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  if (document.body.dataset.authBlocked === "true") return;
  state.user = resolveActiveUser();
  bindControls();

  state.viewer = new Organ3DViewer(el.viewerStage);
  state.viewer.onProjectHotspots = () => {
    const model = state.models.find((m) => m.id === state.selectedModelId);
    if (model) projectHotspotPins(model);
  };
  state.viewer.onPhaseUpdate = (rateLabel, phaseText) => {
    if (el.cardiacPhaseText) {
      const prefix = typeof rateLabel === "number" ? `${rateLabel} BPM` : rateLabel;
      el.cardiacPhaseText.textContent = `${prefix} · ${phaseText}`;
    }
  };
  const mode = await state.viewer.init();
  if (mode === "threejs") {
    el.rendererBadge.className = "badge badge-success";
    el.rendererBadge.textContent = "Three.js 3D WebGL";
  } else {
    el.rendererBadge.className = "badge badge-warning";
    el.rendererBadge.textContent = "SVG 2D dự phòng";
  }

  await loadAllData();
});
