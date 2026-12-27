import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";
import { allowsNotification, readNotifPrefs } from "./account-settings.js";

const examKey = "anatomar_notifications";

function examItems() {
  try {
    const data = JSON.parse(localStorage.getItem(examKey) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function markRead(n) {
  if (!n.localExam) return api.update("notifications", n.id, { status: "read" });
  const items = examItems();
  const item = items.find(row => row?.id === n.id && row.userId === n.userId);
  if (!item) throw new Error("Không tìm thấy thông báo trên thiết bị.");
  item.read = true;
  localStorage.setItem(examKey, JSON.stringify(items));
}

const TYPE_META = {
  quiz: { label: "Trắc nghiệm", badge: "badge-info" },
  system: { label: "Hệ thống", badge: "badge-muted" },
  progress: { label: "Ôn tập", badge: "badge-warning" },
  suggestion: { label: "Đề xuất", badge: "badge-success" },
};

const contentEl = document.getElementById("notif-content");
const unreadBadge = document.getElementById("unread-count");
const markAllButton = document.getElementById("mark-all-read");
const filterButtons = {
  all: document.getElementById("filter-all"),
  unread: document.getElementById("filter-unread"),
  read: document.getElementById("filter-read"),
};

let notifications = [];
let activeFilter = "all";
let loading = false;
let loadError = "";
let markError = "";
let markRequest = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function relativeTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return "vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.round(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return d.toLocaleDateString("vi-VN");
}

function renderSkeleton() {
  contentEl.replaceChildren();
  const box = el("div", "state-box");
  box.setAttribute("role", "status");
  box.setAttribute("aria-live", "polite");
  box.append(el("span", "visually-hidden sr-only", "Đang tải thông báo..."));
  [70, 90, 55].forEach((w) => {
    const line = el("div", "skeleton-line");
    line.style.width = w + "%";
    line.setAttribute("aria-hidden", "true");
    box.append(line);
  });
  contentEl.append(box);
}

function appendState(type, message, options) {
  const state = document.createDocumentFragment();
  renderState(state, type, message, options);
  contentEl.append(state);
}

function setFilter(key) {
  activeFilter = key;
  Object.entries(filterButtons).forEach(([name, btn]) =>
    btn.setAttribute("aria-pressed", String(name === key))
  );
  render();
}

function visibleItems() {
  if (activeFilter === "unread") return notifications.filter((n) => n.status === "unread");
  if (activeFilter === "read") return notifications.filter((n) => n.status === "read");
  return notifications;
}

function render(emptyMessage) {
  if (loading) return;
  const unread = notifications.filter((n) => n.status === "unread").length;
  unreadBadge.hidden = unread === 0;
  unreadBadge.textContent = unread > 0 ? `${unread} chưa đọc` : "";
  markAllButton.disabled = unread === 0 || Boolean(markRequest);

  const items = visibleItems();
  contentEl.replaceChildren();
  if (loadError) appendState("error", loadError, { onRetry: load });
  if (markError) appendState("error", markError);
  if (!items.length) {
    if (loadError && !notifications.length) return;
    const emptyMessages = {
      all: "Chưa có thông báo nào.",
      unread: "Không còn thông báo chưa đọc.",
      read: "Chưa có thông báo đã đọc.",
    };
    appendState("empty", emptyMessage || emptyMessages[activeFilter]);
    return;
  }

  const list = el("ul", "notif-list");
  items.forEach((n) => {
    const isUnread = n.status === "unread";
    const li = el("li", `notif-item ${isUnread ? "is-unread" : "is-read"}`);
    li.append(el("span", "notif-dot", ""));

    const body = el("div", "notif-body");
    body.append(el("h3", "notif-title", n.title), el("p", "notif-text", n.body));
    const meta = el("div", "notif-meta");
    const typeMeta = TYPE_META[n.type] || { label: n.type, badge: "badge-muted" };
    meta.append(el("span", `badge ${typeMeta.badge}`, typeMeta.label), el("span", null, relativeTime(n.createdAt)));
    body.append(meta);
    li.append(body);

    const actions = el("div", "notif-actions");
    if (isUnread) {
      const markBtn = el("button", "btn-link", "Đánh dấu đã đọc");
      markBtn.type = "button";
      markBtn.setAttribute("aria-label", `Đánh dấu đã đọc: ${n.title}`);
      markBtn.addEventListener("click", () => markReadItems([n]));
      actions.append(markBtn);
    }
    li.append(actions);
    list.append(li);
  });
  contentEl.append(list);
}

async function markReadItems(items) {
  if (loading || markRequest || !items.length) return;
  markAllButton.disabled = true;
  markError = "";
  markRequest = Promise.allSettled(items.map(markRead));
  const results = await markRequest;
  markRequest = null;
  let succeeded = 0;
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      items[index].status = "read";
      succeeded++;
    }
  });
  if (succeeded === 0) {
    markError = "Không thể đánh dấu đã đọc. Vui lòng thử lại.";
  } else if (succeeded < items.length) {
    markError = `Đã đánh dấu ${succeeded}/${items.length} thông báo là đã đọc. Vui lòng thử lại với các thông báo còn lại.`;
  }
  render();
}

async function load() {
  if (loading) return;
  loading = true;
  markAllButton.disabled = true;
  renderSkeleton();
  loadError = "";
  markError = "";
  if (markRequest) await markRequest;
  const uid = getCurrentUser()?.id;
  if (!uid) {
    notifications = [];
    loading = false;
    render("Vui lòng đăng nhập.");
    return;
  }
  let all = [];
  let failed = false;
  try {
    const response = await api.list("notifications");
    if (!Array.isArray(response)) throw new Error("Danh sách thông báo không hợp lệ.");
    all = response;
  } catch {
    failed = true;
  }
  const prefs = readNotifPrefs(uid);
  const visible = n => n?.userId === uid && allowsNotification(n, prefs);
  const exams = examItems()
    .filter(n => visible(n) && n.type === "exam-proctoring")
    .map(n => ({ ...n, localExam: true, type: "quiz", body: n.message,
      status: n.read ? "read" : "unread" }));
  const mine = all.filter(visible).map(n => ({ ...n, localExam: false }));
  notifications = [...exams, ...mine].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (failed) {
    loadError = exams.length
      ? "Không tải được thông báo từ máy chủ. Đang hiển thị thông báo trên thiết bị."
      : "Không tải được thông báo. Vui lòng thử lại.";
  }
  loading = false;
  render();
}

filterButtons.all.addEventListener("click", () => setFilter("all"));
filterButtons.unread.addEventListener("click", () => setFilter("unread"));
filterButtons.read.addEventListener("click", () => setFilter("read"));

markAllButton.addEventListener("click", () => {
  return markReadItems(notifications.filter((n) => n.status === "unread"));
});

document.getElementById("reload-notif").addEventListener("click", load);
window.addEventListener("storage", event => {
  if (event.key === "anatomar_notif_prefs:" + getCurrentUser()?.id) load();
});

load();
