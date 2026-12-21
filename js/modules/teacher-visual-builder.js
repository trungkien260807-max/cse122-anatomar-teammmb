import { api } from "../api.js";
import { setFieldError, showAlert } from "./auth.js";

const searchEl = document.getElementById("visual-search");
const systemFilterEl = document.getElementById("visual-system-filter");
const statusFilterEl = document.getElementById("visual-status-filter");
const listEl = document.getElementById("visual-list");
const countEl = document.getElementById("visual-count");
const statusEl = document.getElementById("visual-status");
const editorCard = document.getElementById("visual-editor-card");
const editorTitle = document.getElementById("visual-editor-title");
const form = document.getElementById("visual-form");
const editingIdEl = document.getElementById("vf-editing-id");
const titleEl = document.getElementById("vf-title");
const systemEl = document.getElementById("vf-system");
const descEl = document.getElementById("vf-desc");
const publishEl = document.getElementById("vf-publish");
const paletteEl = document.getElementById("organ-palette");
const rowsEl = document.getElementById("placement-rows");
const canvas = document.getElementById("builder-canvas");
const placedGroup = document.getElementById("placed-organs");

const STATUS_LABEL = { published: "Đã xuất bản", draft: "Bản nháp", archived: "Đã lưu trữ" };
let visuals = [];
let organs = [];
let systems = [];
let placements = [];
let selectedOrganId = "";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function systemById(id) {
  return systems.find((s) => s.id === id) || null;
}

function organById(id) {
  return organs.find((o) => o.id === id) || null;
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
    [visuals, organs, systems] = await Promise.all([
      api.list("visuals"),
      api.list("organs"),
      api.list("bodySystems"),
    ]);
    fillSystemSelects();
    render();
  } catch (err) {
    renderError("Không tải được thư viện học liệu: " + err.message);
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

  const keepForm = systemEl.value;
  systemEl.replaceChildren(el("option", null, "— Chọn hệ chính —"), ...active.map((s) => {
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

/* ---------- Hình SVG của từng cơ quan (vẽ quanh gốc 0,0) ---------- */

function organShapes(organ, color) {
  const id = String(organ.id);
  const g = svgEl("g", {});
  const stroke = "#0f172a";
  if (id.includes("heart")) {
    g.append(svgEl("path", {
      d: "M0 14 C -16 -2 -12 -20 0 -10 C 12 -20 16 -2 0 14 Z",
      fill: color, stroke, "stroke-width": 1.5, transform: "scale(1.6)",
    }));
  } else if (id.includes("lung")) {
    g.append(
      svgEl("ellipse", { cx: -16, cy: 0, rx: 14, ry: 26, fill: color, stroke, "stroke-width": 1.5, opacity: 0.9 }),
      svgEl("ellipse", { cx: 16, cy: 0, rx: 14, ry: 26, fill: color, stroke, "stroke-width": 1.5, opacity: 0.9 })
    );
  } else if (id.includes("brain")) {
    g.append(
      svgEl("ellipse", { cx: 0, cy: 0, rx: 26, ry: 18, fill: color, stroke, "stroke-width": 1.5 }),
      svgEl("path", { d: "M-18 -4 Q -8 6 0 -4 Q 8 6 18 -4", fill: "none", stroke, "stroke-width": 1.2 }),
      svgEl("path", { d: "M-16 6 Q -6 14 2 6 Q 10 14 16 6", fill: "none", stroke, "stroke-width": 1.2 })
    );
  } else if (id.includes("stomach")) {
    g.append(svgEl("path", {
      d: "M-14 -18 Q 12 -22 16 0 Q 18 18 -2 20 Q -16 20 -14 6 Q -6 4 -6 -6 Q -6 -14 -14 -18 Z",
      fill: color, stroke, "stroke-width": 1.5,
    }));
  } else if (id.includes("liver")) {
    g.append(svgEl("path", {
      d: "M-22 -10 L 18 -14 Q 24 -2 14 12 L -8 16 Q -22 12 -22 -10 Z",
      fill: color, stroke, "stroke-width": 1.5,
    }));
  } else if (id.includes("rib")) {
    for (const [i, w] of [34, 30, 26, 22].entries()) {
      g.append(svgEl("path", {
        d: `M${-w} ${-24 + i * 14} Q 0 ${-14 + i * 14} ${w} ${-24 + i * 14}`,
        fill: "none", stroke: color, "stroke-width": 3, "stroke-linecap": "round",
      }));
    }
    g.append(svgEl("line", { x1: 0, y1: -30, x2: 0, y2: 36, stroke: color, "stroke-width": 3, "stroke-linecap": "round" }));
  } else {
    g.append(
      svgEl("circle", { cx: 0, cy: 0, r: 18, fill: color, stroke, "stroke-width": 1.5, opacity: 0.9 }),
      svgEl("text", { x: 0, y: 5, "text-anchor": "middle", "font-size": 14, fill: "#fff", "font-weight": 700 })
    );
    g.lastChild.textContent = organ.name.slice(0, 2).toUpperCase();
  }
  return g;
}

function organColor(organ) {
  const sys = systemById(organ.systemId);
  return sys ? sys.color : "#64748b";
}

function drawPlacements(group, list, interactive) {
  group.replaceChildren();
  list.forEach((p) => {
    const organ = organById(p.organId);
    if (!organ) return;
    const g = svgEl("g", {
      transform: `translate(${p.x} ${p.y}) scale(${p.scale})`,
      class: "placed-organ" + (interactive ? " is-draggable" : ""),
      "data-organ": p.organId,
    });
    if (interactive) {
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `Kéo ${organ.name} để chỉnh vị trí`);
      if (p.organId === selectedOrganId) g.classList.add("is-selected");
    }
    g.append(organShapes(organ, organColor(organ)));
    group.append(g);
  });
}

function miniPreview(list) {
  const svg = svgEl("svg", { viewBox: "0 0 240 480", class: "mini-preview", "aria-hidden": "true" });
  const body = svgEl("g", { class: "silhouette" });
  body.append(
    svgEl("circle", { cx: 120, cy: 46, r: 26 }),
    svgEl("path", { d: "M70 92 Q120 78 170 92 L178 210 Q180 260 168 300 L158 420 Q156 452 138 452 L126 452 L120 330 L114 452 L102 452 Q84 452 82 420 L72 300 Q60 260 62 210 Z" })
  );
  svg.append(body);
  const g = svgEl("g", {});
  svg.append(g);
  drawPlacementsInto(g, list);
  return svg;
}

function drawPlacementsInto(group, list) {
  list.forEach((p) => {
    const organ = organById(p.organId);
    if (!organ) return;
    const w = svgEl("g", { transform: `translate(${p.x} ${p.y}) scale(${p.scale})` });
    w.append(organShapes(organ, organColor(organ)));
    group.append(w);
  });
}

/* ---------- Bảng dựng ---------- */

function openEditor(v) {
  statusEl.replaceChildren();
  editorTitle.textContent = v ? "Sửa học liệu SVG" : "Dựng học liệu mới";
  editingIdEl.value = v ? v.id : "";
  titleEl.value = v ? v.title : "";
  systemEl.value = v ? v.systemId || "" : "";
  descEl.value = v ? v.description || "" : "";
  publishEl.checked = !!v && v.status === "published";
  placements = v ? (v.placements || []).map((p) => ({ ...p })) : [];
  selectedOrganId = "";
  editorCard.hidden = false;
  renderPalette();
  renderCanvas();
  renderRows();
  editorCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  titleEl.focus();
}

function closeEditor() {
  editorCard.hidden = true;
  form.reset();
  editingIdEl.value = "";
  placements = [];
  selectedOrganId = "";
  setFieldError(titleEl, document.getElementById("vf-title-error"), "");
  setFieldError(systemEl, document.getElementById("vf-system-error"), "");
  document.getElementById("vf-place-error").textContent = "";
}

function renderPalette() {
  const activeOrgans = organs.filter((o) => (o.status || "active") === "active");
  paletteEl.replaceChildren(...activeOrgans.map((o) => {
    const added = placements.some((p) => p.organId === o.id);
    const btn = el("button", `palette-chip${added ? " is-added" : ""}`, o.name);
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(added));
    btn.style.setProperty("--chip-color", organColor(o));
    btn.addEventListener("click", () => {
      if (added) placements = placements.filter((p) => p.organId !== o.id);
      else {
        const n = placements.length;
        placements.push({ organId: o.id, x: 80 + (n % 3) * 40, y: 120 + Math.floor(n / 3) * 60, scale: 1 });
        selectedOrganId = o.id;
      }
      renderPalette();
      renderCanvas();
      renderRows();
    });
    return btn;
  }));
}

function renderRows() {
  rowsEl.replaceChildren(...placements.map((p, idx) => {
    const organ = organById(p.organId);
    const row = el("div", "placement-row");
    row.append(el("span", "placement-name", organ ? organ.name : p.organId));

    const mk = (label, key, min, max, step) => {
      const wrap = el("label", "placement-field");
      wrap.append(el("span", null, label));
      const input = document.createElement("input");
      input.type = "number";
      input.className = "form-control form-control-sm";
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = p[key];
      input.setAttribute("aria-label", `${label} của ${organ ? organ.name : p.organId}`);
      input.addEventListener("change", () => {
        const n = Number(input.value);
        p[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : p[key];
        input.value = p[key];
        renderCanvas();
      });
      wrap.append(input);
      return wrap;
    };

    row.append(mk("X", "x", 0, 240, 1), mk("Y", "y", 0, 480, 1), mk("Size", "scale", 0.4, 2.5, 0.05));

    const sel = el("button", "btn btn-outline btn-sm", "Chọn");
    sel.type = "button";
    sel.addEventListener("click", () => {
      selectedOrganId = p.organId;
      renderCanvas();
      renderRows();
    });
    const rm = el("button", "btn btn-danger btn-sm", "Gỡ");
    rm.type = "button";
    rm.addEventListener("click", () => {
      placements.splice(idx, 1);
      renderPalette();
      renderCanvas();
      renderRows();
    });
    row.append(sel, rm);
    if (p.organId === selectedOrganId) row.classList.add("is-selected");
    return row;
  }));
}

function svgPoint(evt) {
  const pt = canvas.createSVGPoint();
  pt.x = evt.clientX;
  pt.y = evt.clientY;
  return pt.matrixTransform(canvas.getScreenCTM().inverse());
}

canvas.addEventListener("pointerdown", (evt) => {
  const target = evt.target.closest("[data-organ]");
  if (!target) return;
  const organId = target.getAttribute("data-organ");
  const p = placements.find((item) => item.organId === organId);
  if (!p) return;
  selectedOrganId = organId;
  renderCanvas();
  renderRows();
  canvas.setPointerCapture(evt.pointerId);

  const move = (e) => {
    const pos = svgPoint(e);
    p.x = Math.round(Math.min(230, Math.max(10, pos.x)));
    p.y = Math.round(Math.min(470, Math.max(10, pos.y)));
    renderCanvas();
    renderRows();
  };
  const up = () => {
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
});

function renderCanvas() {
  drawPlacements(placedGroup, placements, true);
}

/* ---------- Danh sách ---------- */

function filtered() {
  const q = searchEl.value.trim().toLowerCase();
  const sys = systemFilterEl.value;
  const st = statusFilterEl.value;
  return visuals.filter((v) => {
    if (sys !== "all" && v.systemId !== sys) return false;
    if (st !== "all" && (v.status || "draft") !== st) return false;
    if (q && !String(v.title).toLowerCase().includes(q)) return false;
    return true;
  });
}

function render() {
  const items = filtered();
  countEl.textContent = `${items.length} học liệu`;
  listEl.replaceChildren();

  if (!items.length) {
    const empty = el("div", "state-box");
    empty.setAttribute("role", "status");
    empty.append(
      el("p", null, visuals.length ? "Không có học liệu khớp bộ lọc hiện tại." : "Chưa có học liệu nào — hãy dựng bản đầu tiên."),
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

  const grid = el("div", "visual-grid");
  items.forEach((v) => grid.append(visualCard(v)));
  listEl.append(grid);
}

function visualCard(v) {
  const sys = systemById(v.systemId);
  const archived = v.status === "archived";
  const card = el("article", `visual-card${archived ? " is-archived" : ""}`);

  const body = el("div", "visual-body");
  body.append(miniPreview(v.placements || []));

  const info = el("div", "visual-info");
  const head = el("div", "visual-head");
  head.append(el("h3", "visual-name", v.title));
  const badges = el("div", "viewer-badges");
  if (sys) {
    const b = el("span", "badge", sys.name);
    b.style.background = sys.color;
    b.style.color = "#fff";
    badges.append(b);
  }
  const statusClass = archived ? "badge-muted" : v.status === "published" ? "badge-success" : "badge-warning";
  badges.append(el("span", `badge ${statusClass}`, STATUS_LABEL[v.status || "draft"] || v.status));
  head.append(badges);
  info.append(head);

  const chips = el("div", "organ-chips");
  (v.organIds || []).forEach((oid) => {
    const o = organById(oid);
    if (o) chips.append(el("span", "badge badge-info", o.name));
  });
  info.append(chips);
  if (v.description) info.append(el("p", "visual-desc", v.description));

  const actions = el("div", "visual-actions");
  const editBtn = el("button", "btn btn-outline btn-sm", archived ? "Xem / sửa" : "Sửa");
  editBtn.addEventListener("click", () => openEditor(v));
  actions.append(editBtn);

  if (!archived) {
    const pubBtn = el("button", `btn btn-sm ${v.status === "published" ? "btn-outline" : "btn-primary"}`);
    pubBtn.textContent = v.status === "published" ? "Về nháp" : "Xuất bản";
    pubBtn.addEventListener("click", async () => {
      pubBtn.disabled = true;
      try {
        await api.update("visuals", v.id, { status: v.status === "published" ? "draft" : "published" });
        showAlert(statusEl, "success", `Học liệu “${v.title}” → ${v.status === "published" ? "Bản nháp" : "Đã xuất bản"}.`);
        await load();
      } catch (err) {
        showAlert(statusEl, "danger", "Thao tác thất bại: " + err.message);
        pubBtn.disabled = false;
      }
    });
    actions.append(pubBtn);
  }

  const delBtn = el("button", `btn btn-sm ${archived ? "btn-outline" : "btn-danger"}`, archived ? "Khôi phục" : "Lưu trữ");
  delBtn.addEventListener("click", async () => {
    delBtn.disabled = true;
    try {
      if (archived) await api.update("visuals", v.id, { status: "draft" });
      else await api.archive("visuals", v.id);
      showAlert(statusEl, "success", archived ? `Đã khôi phục “${v.title}” về Bản nháp.` : `Đã lưu trữ “${v.title}” (không mất dữ liệu).`);
      await load();
    } catch (err) {
      showAlert(statusEl, "danger", "Thao tác thất bại: " + err.message);
      delBtn.disabled = false;
    }
  });
  actions.append(delBtn);
  info.append(actions);
  card.append(body, info);
  return card;
}

/* ---------- Lưu form ---------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  let ok = true;

  const title = titleEl.value.trim();
  const titleError = title.length >= 3 ? "" : "Tên học liệu cần tối thiểu 3 ký tự.";
  setFieldError(titleEl, document.getElementById("vf-title-error"), titleError);
  if (titleError) ok = false;

  const sysError = systemEl.value ? "" : "Chọn hệ cơ quan chính cho học liệu.";
  setFieldError(systemEl, document.getElementById("vf-system-error"), sysError);
  if (sysError) ok = false;

  const placeErrEl = document.getElementById("vf-place-error");
  const placeError = placements.length ? "" : "Cần ghép ít nhất 1 cơ quan lên sơ đồ.";
  placeErrEl.textContent = placeError;
  if (placeError) ok = false;

  if (!ok) return;

  const payload = {
    title,
    systemId: systemEl.value,
    description: descEl.value.trim(),
    organIds: placements.map((p) => p.organId),
    placements: placements.map((p) => ({ ...p })),
    status: publishEl.checked ? "published" : "draft",
  };

  const submitBtn = document.getElementById("vf-submit");
  submitBtn.disabled = true;
  try {
    const editingId = editingIdEl.value;
    if (editingId) {
      await api.update("visuals", editingId, payload);
      showAlert(statusEl, "success", `Đã cập nhật học liệu “${title}”.`);
    } else {
      await api.create("visuals", { id: "vis-" + Date.now().toString(36), ...payload });
      showAlert(statusEl, "success", `Đã dựng học liệu “${title}” (${publishEl.checked ? "Đã xuất bản" : "Bản nháp"}).`);
    }
    closeEditor();
    await load();
  } catch (err) {
    showAlert(statusEl, "danger", "Không lưu được: " + err.message);
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById("new-visual-btn").addEventListener("click", () => openEditor(null));
document.getElementById("vf-cancel").addEventListener("click", closeEditor);
searchEl.addEventListener("input", render);
systemFilterEl.addEventListener("change", render);
statusFilterEl.addEventListener("change", render);
document.getElementById("reload-visuals").addEventListener("click", () => {
  statusEl.replaceChildren();
  load();
});

load();
