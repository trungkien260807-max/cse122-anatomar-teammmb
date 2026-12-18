import { api } from "../api.js";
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
  if (item) {
    item.read = true;
    localStorage.setItem(examKey, JSON.stringify(items));
  }
}

const TYPE_META = {
  quiz: { label: "Trắc nghiệm", badge: "badge-info" },
  system: { label: "Hệ thống", badge: "badge-muted" },
  progress: { label: "Ôn tập", badge: "badge-warning" },
  suggestion: { label: "Đề xuất", badge: "badge-success" },
};

const contentEl = document.getElementById("notif-content");
const unreadBadge = document.getElementById("unread-count");
const filterButtons = {
  all: document.getElementById("filter-all"),
  unread: document.getElementById("filter-unread"),
  read: document.getElementById("filter-read"),
};

let notifications = [];
let activeFilter = "all";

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
  [70, 90, 55].forEach((w) => {
    const line = el("div", "skeleton-line");
    line.style.width = w + "%";
    box.append(line);
  });
  contentEl.append(box);
}

function renderEmptyOrError(type, message, withRetry) {
  contentEl.replaceChildren();
  const box = el("div", `state-box${type === "error" ? " is-error" : ""}`);
  box.setAttribute("role", type === "error" ? "alert" : "status");
  box.append(el("p", null, message));
  if (withRetry) {
    const retry = el("button", "btn btn-outline", "Thử tải lại");
    retry.addEventListener("click", load);
    box.append(retry);
  }
  contentEl.append(box);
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

function render() {
  const unread = notifications.filter((n) => n.status === "unread").length;
  unreadBadge.hidden = unread === 0;
  unreadBadge.textContent = unread > 0 ? `${unread} chưa đọc` : "";

  const items = visibleItems();
  contentEl.replaceChildren();
  if (!items.length) {
    renderEmptyOrError("empty", activeFilter === "unread" ? "Không còn thông báo chưa đọc." : "Chưa có thông báo nào.");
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
      markBtn.setAttribute("aria-label", `Đánh dấu đã đọc: ${n.title}`);
      markBtn.addEventListener("click", async () => {
        try {
          await markRead(n);
        } catch {
          /* vẫn cập nhật giao diện khi mock API lỗi */
        }
        n.status = "read";
        render();
      });
      actions.append(markBtn);
    }
    li.append(actions);
    list.append(li);
  });
  contentEl.append(list);
}

async function load() {
  renderSkeleton();
  const uid = getCurrentUser()?.id;
  notifications = [];
  if (!uid) return renderEmptyOrError("empty", "Vui lòng đăng nhập.", false);
  const prefs = readNotifPrefs(uid);
  const visible = n => n?.userId === uid && allowsNotification(n, prefs);
  const exams = examItems()
    .filter(n => visible(n) && n.type === "exam-proctoring")
    .map(n => ({ ...n, localExam: true, type: "quiz", body: n.message,
      status: n.read ? "read" : "unread" }));
  try {
    const all = await api.list("notifications");
    const mine = all.filter(visible).map(n => ({ ...n, localExam: false }));
    notifications = [...exams, ...mine].sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    render();
  } catch (err) {
    if (exams.length) { notifications = exams; return render(); }
    renderEmptyOrError("error", "Không tải được thông báo: " + err.message, true);
  }
}

filterButtons.all.addEventListener("click", () => setFilter("all"));
filterButtons.unread.addEventListener("click", () => setFilter("unread"));
filterButtons.read.addEventListener("click", () => setFilter("read"));

document.getElementById("mark-all-read").addEventListener("click", async () => {
  const unreadItems = notifications.filter((n) => n.status === "unread");
  await Promise.all(
    unreadItems.map((n) => markRead(n).catch(() => null))
  );
  unreadItems.forEach((n) => (n.status = "read"));
  render();
});

document.getElementById("reload-notif").addEventListener("click", load);
window.addEventListener("storage", event => {
  if (event.key === "anatomar_notif_prefs:" + getCurrentUser()?.id) load();
});

load();
