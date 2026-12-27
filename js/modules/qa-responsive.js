import { api } from "../api.js";
import { getCurrentUser } from "./auth.js";
import { accessReady } from "./page-access.js";
import { QA_COLLECTIONS, QA_SCREENS } from "./qa-catalog.js";

const STORAGE_KEY = "anatomar_qa_task23_v1";
const ROLE_LABELS = {
  guest: "Khách",
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị",
  shared: "Chung",
};
const STATUS_LABELS = {
  untested: "Chưa kiểm tra",
  passed: "Đạt",
  issue: "Có lỗi",
  blocked: "Bị chặn",
};

const byId = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const qa = hook => byId(`qa-${hook}`);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function emptyRow(columns, message) {
  const row = element("tr");
  const cell = element("td", message, "qa-empty");
  cell.colSpan = columns;
  row.append(cell);
  return row;
}

function appendCell(row, label, content) {
  const cell = element("td");
  cell.dataset.label = label;
  cell.append(content);
  row.append(cell);
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleString("vi-VN");
}

function searchKey(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

function initShell() {
  const shell = byId("organ-app-shell");
  const sidebar = byId("organ-sidebar");
  const toggle = byId("btn-sidebar-toggle");
  const backdrop = byId("sidebar-backdrop");
  const mobile = window.matchMedia("(max-width: 1024px)");
  let desktopCollapsed = shell.classList.contains("is-sidebar-collapsed");

  function syncDrawer() {
    const open = mobile.matches && shell.classList.contains("sidebar-drawer-open");
    const expanded = mobile.matches ? open : !desktopCollapsed;
    sidebar.inert = mobile.matches && !open;
    backdrop.hidden = !open;
    toggle.setAttribute("aria-expanded", String(expanded));
  }

  function closeDrawer() {
    if (!shell.classList.contains("sidebar-drawer-open")) return;
    shell.classList.remove("sidebar-drawer-open");
    syncDrawer();
    toggle.focus();
  }

  toggle.addEventListener("click", () => {
    if (mobile.matches) {
      shell.classList.toggle("sidebar-drawer-open");
    } else {
      desktopCollapsed = shell.classList.toggle("is-sidebar-collapsed");
    }
    syncDrawer();
  });
  backdrop.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeDrawer();
  });
  function syncLayout() {
    shell.classList.remove("sidebar-drawer-open");
    shell.classList.toggle("is-sidebar-collapsed", !mobile.matches && desktopCollapsed);
    syncDrawer();
  }
  mobile.addEventListener("change", syncLayout);
  syncLayout();

  const user = getCurrentUser();
  byId("active-admin-label").textContent = user.fullName || user.name || user.email || "Quản trị viên";
}

async function readConnection() {
  try {
    const status = await api.checkServerStatus();
    if (status.mode === "local-storage") {
      return { ...status, online: false, label: "Đang dùng dữ liệu cục bộ", source: `localStorage (khởi tạo từ ${status.url})` };
    }
    const raw = sessionStorage.getItem("anatomar_api_mode") === "raw-json-server";
    return {
      ...status,
      online: true,
      label: raw ? "json-server phản hồi qua bodySystems" : "Mock API phản hồi qua /health",
      source: status.url,
    };
  } catch (error) {
    return { mode: null, online: false, label: "Lỗi kiểm tra kết nối API", source: null, error: error.message };
  }
}

function showConnection(connection) {
  const label = connection.error ? `${connection.label} · ${connection.error}` : connection.label;
  qa("connection").textContent = label;
  qa("source").textContent = connection.source ?? "Chưa xác định";
  const dot = byId("api-health-dot");
  dot.classList.toggle("is-online", connection.online);
  dot.style.backgroundColor = connection.online ? "var(--color-success)"
    : connection.error ? "var(--color-danger)" : "var(--color-text-muted)";
  dot.title = label;
}

async function checkCollection(collection) {
  const started = performance.now();
  try {
    const records = await api.list(collection);
    if (!Array.isArray(records)) throw new Error("Phản hồi không phải danh sách.");
    return {
      collection,
      count: records.length,
      latencyMs: Math.round(performance.now() - started),
      status: records.length ? "OK" : "Rỗng",
    };
  } catch (error) {
    return {
      collection,
      count: null,
      latencyMs: Math.round(performance.now() - started),
      status: "Lỗi",
      error: error.message,
    };
  }
}

function renderApiResults(results) {
  qa("api-results").replaceChildren(...results.map(result => {
    const row = element("tr");
    appendCell(row, "Collection", result.collection);
    appendCell(row, "Bản ghi", String(result.count ?? "—"));
    appendCell(row, "Thời gian", `${result.latencyMs} ms`);
    appendCell(row, "Trạng thái", result.error ? `${result.status} · ${result.error}` : result.status);
    return row;
  }));
}

function initUx() {
  const buttons = all("[data-ux-state]");
  const output = qa("ux-output");
  const retry = qa("retry");
  let request = 0;
  let started = false;
  retry.hidden = true;

  function display(state, message) {
    output.setAttribute("role", state === "error" ? "alert" : "status");
    output.replaceChildren(element("p", message, state === "loading" ? "visually-hidden" : undefined));
    retry.hidden = state !== "error" && state !== "empty";
    retry.textContent = state === "empty" ? "Tải dữ liệu" : "Thử lại";
    if (state === "loading") {
      for (const width of ["85%", "65%", "45%"]) {
        const line = element("div", undefined, "skeleton-line");
        line.style.width = width;
        line.setAttribute("aria-hidden", "true");
        output.append(line);
      }
    }
  }

  async function select(state) {
    started = true;
    const current = ++request;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.uxState === state));
    }
    if (state === "loading") return display("loading", "Đang tải dữ liệu hệ cơ quan…");
    if (state === "empty") return display("empty", "Danh sách hệ cơ quan trống trong mô phỏng.");
    if (state === "error") return display("error", "Mô phỏng lỗi tải dữ liệu hệ cơ quan.");

    display("loading", "Đang tải dữ liệu hệ cơ quan…");
    try {
      const records = await api.list("bodySystems");
      if (current !== request) return;
      if (!Array.isArray(records)) throw new Error("Phản hồi không phải danh sách.");
      if (!records.length) return display("empty", "Nguồn dữ liệu chưa có hệ cơ quan.");

      display("data", `Hệ cơ quan · ${records.length} bản ghi`);
      const list = element("ul");
      for (const record of records.slice(0, 3)) {
        list.append(element("li", record.name || String(record.id ?? "—")));
      }
      output.append(list);
    } catch (error) {
      if (current === request) display("error", `Không thể tải hệ cơ quan · ${error.message}`);
    }
  }

  retry.addEventListener("click", () => {
    buttons.find(button => button.dataset.uxState === "data").focus();
    select("data");
  });
  for (const button of buttons) {
    button.addEventListener("click", () => select(button.dataset.uxState));
  }
  return () => { if (!started) select("data"); };
}

function initTabs(startUx) {
  const tabs = all("[data-qa-tab]");
  function activate(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      qa(`panel-${tab.dataset.qaTab}`).hidden = !selected;
    }
    if (active.dataset.qaTab === "ux") startUx();
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => activate(tab));
    tab.addEventListener("keydown", event => {
      const destinations = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      const next = tabs[destinations[event.key]];
      activate(next);
      next.focus();
    });
  }
}

function initQa() {
  initShell();
  initTabs(initUx());

  const frame = qa("preview-frame");
  const previewScroll = frame.parentElement;
  previewScroll.tabIndex = 0;
  previewScroll.setAttribute("role", "region");
  previewScroll.setAttribute("aria-label", "Khung xem trước có thể cuộn");
  Object.assign(byId("api-health-dot").style, {
    display: "inline-block",
    inlineSize: "8px",
    blockSize: "8px",
    borderRadius: "50%",
  });
  const viewports = all("[data-viewport]");
  const checks = all("[data-qa-check]");
  const measurements = new Map();
  const statusInput = qa("status");
  const notesInput = qa("notes");
  const runButton = qa("run-api");
  let viewport = Number(frame.width);
  let selected;
  let frameLoaded = false;
  let apiRunning = false;
  let report = null;
  let connection = null;
  let notes = {};
  let storageError = "";

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object" && !Array.isArray(saved)) notes = saved;
  } catch {
    storageError = "Không thể đọc ghi chú đã lưu.";
  }

  function manualFor(screen) {
    const saved = notes[screen.id];
    return {
      status: Object.hasOwn(STATUS_LABELS, saved?.status) ? saved.status : "untested",
      checklist: Object.fromEntries(checks.map(check => [
        check.dataset.qaCheck, saved?.checklist?.[check.dataset.qaCheck] === true,
      ])),
      notes: typeof saved?.notes === "string" ? saved.notes : "",
      savedAt: saved?.savedAt ?? null,
    };
  }

  function renderSummary() {
    const counts = { untested: 0, passed: 0, issue: 0, blocked: 0 };
    for (const screen of QA_SCREENS) counts[manualFor(screen).status]++;
    qa("total").textContent = QA_SCREENS.length;
    qa("implemented").textContent = QA_SCREENS.filter(screen => screen.implemented).length;
    qa("passed").textContent = counts.passed;
    qa("issues").textContent = counts.issue + counts.blocked;
    qa("untested").textContent = counts.untested;
  }

  function measurementKey(screen) {
    return `${screen.id}:${viewport}`;
  }

  function measurementLabel(measurement) {
    return measurement.overflowPx ? `Tràn ${measurement.overflowPx}px` : "Không tràn ngang";
  }

  function renderScreens(focusId) {
    const query = searchKey(qa("search").value.trim());
    const role = qa("role").value;
    const implementation = qa("implementation").value;
    const screens = QA_SCREENS.filter(screen =>
      (!role || screen.role === role) &&
      (!implementation || screen.implemented === (implementation === "ui")) &&
      searchKey(`${screen.title} ${screen.path}`).includes(query)
    );
    qa("result-count").textContent = `${screens.length} / ${QA_SCREENS.length} màn hình`;
    let focusedButton;
    const rows = screens.map(screen => {
      const row = element("tr");
      const description = document.createDocumentFragment();
      description.append(element("strong", screen.title), element("div", screen.path, "qa-muted"),
        element("div", screen.note, "qa-muted"));
      appendCell(row, "Màn hình / Tệp", description);
      appendCell(row, "Vai trò", ROLE_LABELS[screen.role]);
      appendCell(row, "UI", screen.implemented ? "Có UI" : "TODO");
      const measurement = measurements.get(measurementKey(screen));
      const responsive = document.createDocumentFragment();
      responsive.append(
        element("div", `${viewport}px · ${measurement ? measurementLabel(measurement) : "Chưa đo"}`),
        element("div", `QA · ${STATUS_LABELS[manualFor(screen).status]}`, "qa-muted")
      );
      appendCell(row, "Responsive", responsive);
      const button = element("button", "Chọn", "qa-button");
      button.type = "button";
      button.setAttribute("aria-label", `Chọn ${screen.title}`);
      button.setAttribute("aria-pressed", String(screen === selected));
      button.addEventListener("click", () => selectScreen(screen, true));
      if (screen.id === focusId) focusedButton = button;
      appendCell(row, "Chọn", button);
      return row;
    });
    qa("screen-list").replaceChildren(...(rows.length ? rows : [emptyRow(5, "Không có màn hình phù hợp.")]));
    focusedButton?.focus();
  }

  function showNotes() {
    const manual = manualFor(selected);
    statusInput.value = manual.status;
    notesInput.value = manual.notes;
    for (const check of checks) check.checked = manual.checklist[check.dataset.qaCheck];
    qa("save-status").textContent = storageError || (manual.savedAt
      ? `Đã lưu · ${formatTime(manual.savedAt)}`
      : "Chưa có ghi chú được lưu.");
  }

  function saveNotes() {
    const savedAt = new Date().toISOString();
    const updated = {
      ...notes,
      [selected.id]: {
        status: statusInput.value,
        checklist: Object.fromEntries(checks.map(check => [check.dataset.qaCheck, check.checked])),
        notes: notesInput.value,
        savedAt,
      },
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      notes = updated;
      storageError = "";
      qa("save-status").textContent = `Đã lưu · ${formatTime(savedAt)}`;
      renderSummary();
      renderScreens();
    } catch {
      qa("save-status").textContent = "Không thể lưu ghi chú vào localStorage.";
    }
  }

  function showMeasurement() {
    const measurement = measurements.get(measurementKey(selected));
    qa("overflow-result").textContent = measurement
      ? `${measurementLabel(measurement)} · ${viewport}px · ${formatTime(measurement.measuredAt)}`
      : `Chưa đo ở viewport ${viewport}px.`;
  }

  function selectScreen(screen, userSelected = false) {
    const showInspector = userSelected && window.matchMedia("(max-width: 1099.98px)").matches;
    const heading = qa("inspector-title");
    selected = screen;
    heading.textContent = screen.title;
    qa("preview-path").textContent = screen.path;
    qa("open-preview").href = screen.path;
    frame.title = `Xem trước ${screen.title}`;
    frameLoaded = false;
    frame.src = screen.path;
    showNotes();
    showMeasurement();
    renderScreens(userSelected && !showInspector ? screen.id : undefined);
    if (showInspector) {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      heading.closest(".qa-inspector").scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function measureOverflow() {
    const output = qa("overflow-result");
    if (!frameLoaded) {
      output.textContent = "Khung xem trước chưa tải xong.";
      return;
    }
    let doc;
    let location;
    try {
      doc = frame.contentWindow.document;
      location = frame.contentWindow.location;
      // Đọc trong try vì trình duyệt giới hạn quyền truy cập khi khung đổi origin.
      if (location.origin !== window.location.origin && location.href !== "about:blank") {
        output.textContent = "Không thể đo trang khác nguồn.";
        return;
      }
    } catch {
      output.textContent = "Không thể truy cập khung xem trước (khác nguồn hoặc bị trình duyệt chặn).";
      return;
    }
    if (location.pathname.endsWith("/login.html") && selected.id !== "login") {
      output.textContent = "Khung xem trước đã chuyển đến trang đăng nhập.";
      return;
    }
    if (!doc?.documentElement || !doc.body || location.pathname !== new URL(frame.src).pathname) {
      output.textContent = "Trang đã chuyển hướng hoặc bị chặn tải trong khung xem trước.";
      return;
    }
    if (doc.readyState !== "complete" || doc.body.style.visibility === "hidden") {
      output.textContent = "Trang xem trước đang tải hoặc đang xác minh quyền truy cập.";
      return;
    }
    if (doc.body.dataset.authBlocked === "true") {
      output.textContent = "Phiên hiện tại bị chặn truy cập trang xem trước.";
      return;
    }
    const { scrollWidth, clientWidth } = doc.documentElement;
    if (!clientWidth) {
      output.textContent = "Khung xem trước chưa có kích thước để đo.";
      return;
    }
    measurements.set(measurementKey(selected), {
      screenId: selected.id,
      path: selected.path,
      viewport,
      clientWidth,
      scrollWidth,
      overflowPx: Math.max(0, scrollWidth - clientWidth),
      measuredAt: new Date().toISOString(),
    });
    showMeasurement();
    renderScreens();
  }

  async function runApi() {
    apiRunning = true;
    runButton.disabled = true;
    qa("connection").textContent = "Đang kiểm tra kết nối API…";
    qa("api-results").replaceChildren(emptyRow(4, "Đang kiểm tra các collection…"));
    qa("checked-at").textContent = "—";
    try {
      connection = await readConnection();
      showConnection(connection);
      const results = await Promise.all(QA_COLLECTIONS.map(checkCollection));
      const checkedAt = new Date().toISOString();
      report = { checkedAt, connection, results };
      qa("checked-at").textContent = formatTime(checkedAt);
      renderApiResults(results);
    } finally {
      runButton.disabled = false;
      apiRunning = false;
    }
  }

  function exportReport() {
    const data = {
      exportedAt: new Date().toISOString(),
      checkedAt: report?.checkedAt ?? null,
      apiConnection: report?.connection ?? connection,
      apiResults: report?.results ?? [],
      screens: QA_SCREENS.map(screen => ({ ...screen, ...manualFor(screen) })),
      overflowMeasurements: [...measurements.values()],
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = `anatomar-qa-${data.exportedAt.slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  qa("search").addEventListener("input", () => renderScreens());
  qa("role").addEventListener("change", () => renderScreens());
  qa("implementation").addEventListener("change", () => renderScreens());
  for (const button of viewports) {
    button.addEventListener("click", () => {
      viewport = Number(button.dataset.viewport);
      for (const option of viewports) option.setAttribute("aria-pressed", String(option === button));
      qa("viewport-label").textContent = `${viewport}px`;
      frame.width = String(viewport);
      showMeasurement();
      renderScreens();
    });
  }
  frame.addEventListener("load", () => { frameLoaded = true; });
  qa("measure").addEventListener("click", measureOverflow);
  runButton.addEventListener("click", runApi);
  qa("export").addEventListener("click", exportReport);
  statusInput.addEventListener("change", saveNotes);
  notesInput.addEventListener("input", saveNotes);
  for (const check of checks) check.addEventListener("change", saveNotes);
  renderSummary();
  selectScreen(QA_SCREENS.find(screen => screen.id === "admin-dashboard"));
  qa("source").textContent = "Đang xác định…";
  readConnection().then(result => {
    if (apiRunning || report) return;
    connection = result;
    showConnection(connection);
  });
}

if (await accessReady) initQa();
