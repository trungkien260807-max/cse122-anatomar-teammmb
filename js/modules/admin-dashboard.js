import { accessReady } from "./page-access.js";
/**
 * AnatomAR — Logic màn hình Bảng điều khiển Quản trị viên (TASK-15)
 * Nghiệp vụ: Read (R) tổng quan toàn hệ thống từ Mock API + log giám sát thi thử
 */
import { api } from "../api.js";
import { getCurrentUser, showAlert } from "./auth.js";

const STORAGE_INTEGRITY_KEY = "anatomar_exam_integrity_logs";

const ROLE_META = {
  student: { label: "Sinh viên", color: "#0f766e", badge: "badge-success" },
  teacher: { label: "Giảng viên", color: "#0284c7", badge: "badge-info" },
  admin: { label: "Quản trị viên", color: "#7c3aed", badge: "badge-warning" },
};

const state = {
  users: [],
  systems: [],
  organs: [],
  models: [],
  questions: [],
  attempts: [],
  flashcards: [],
  markers: [],
  suggestions: [],
  proctorLogs: [],
  serverStatus: { mode: "checking", url: "" },
  activeTab: "users",
  searchQuery: "",
  isRefreshing: false,
};

const el = {
  appShell: document.getElementById("organ-app-shell"),
  btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  adminLabel: document.getElementById("active-admin-label"),
  apiHealthDot: document.getElementById("api-health-dot"),
  lastSyncBadge: document.getElementById("last-sync-badge"),
  btnRefresh: document.getElementById("btn-refresh-dashboard"),
  btnExport: document.getElementById("btn-export-report"),
  adminAlert: document.getElementById("admin-alert"),
  pageState: document.getElementById("admin-page-state"),
  workspace: document.getElementById("admin-workspace"),

  // KPIs
  kpiUsersTotal: document.getElementById("kpi-users-total"),
  kpiUsersSub: document.getElementById("kpi-users-sub"),
  kpiSystemsTotal: document.getElementById("kpi-systems-total"),
  kpiSystemsSub: document.getElementById("kpi-systems-sub"),
  kpiQuestionsTotal: document.getElementById("kpi-questions-total"),
  kpiQuestionsSub: document.getElementById("kpi-questions-sub"),
  kpiAlertsTotal: document.getElementById("kpi-alerts-total"),
  kpiAlertsSub: document.getElementById("kpi-alerts-sub"),

  // Charts
  roleDonutWrap: document.getElementById("role-donut-wrap"),
  roleLegendList: document.getElementById("role-legend-list"),
  systemBarsList: document.getElementById("system-bars-list"),

  // Tabs & Table
  tabCountUsers: document.getElementById("tab-count-users"),
  tabCountSuggestions: document.getElementById("tab-count-suggestions"),
  tabCountProctoring: document.getElementById("tab-count-proctoring"),
  quickSearch: document.getElementById("admin-quick-search"),
  tabPanel: document.getElementById("admin-tabpanel"),

  // Health
  healthApiSource: document.getElementById("health-api-source"),
  healthOrgansCount: document.getElementById("health-organs-count"),
  healthFlashcardsCount: document.getElementById("health-flashcards-count"),
  healthMarkersCount: document.getElementById("health-markers-count"),
};

function readProctorLogs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_INTEGRITY_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch (_) {
    return [];
  }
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
        <p class="mb-2">${message}</p>
        <button type="button" id="btn-retry-admin" class="btn btn-primary btn-sm">Thử tải lại</button>
      </div>
    `;
    document.getElementById("btn-retry-admin")?.addEventListener("click", loadDashboard);
  }
}

function getMergedProctorEntries() {
  // Hợp nhất log chi tiết từ localStorage với các lượt Thi thử từ quizAttempts (tránh trùng theo mốc thời gian)
  const logs = [...state.proctorLogs];
  const existingTimes = new Set(
    logs.map((l) => (l.createdAt ? l.createdAt.slice(0, 19) : ""))
  );

  state.attempts
    .filter((a) => a.mode === "exam" || a.flagged || Number(a.violationCount || 0) > 0)
    .forEach((a) => {
      const key = a.createdAt ? a.createdAt.slice(0, 19) : "";
      if (key && existingTimes.has(key)) return;
      const user = state.users.find((u) => u.id === a.userId);
      logs.push({
        id: a.id,
        userId: a.userId,
        studentName: user ? user.fullName : a.userId,
        score: Number(a.score || 0),
        correctCount: Number(a.correctCount || 0),
        totalQuestions: Number(a.totalQuestions || 0),
        flagged: Boolean(a.flagged || a.status === "flagged"),
        violationCount: Number(a.violationCount || 0),
        totalOutsideSec: 0,
        createdAt: a.createdAt,
      });
    });

  return logs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

function renderKpis() {
  const totalUsers = state.users.length;
  const activeUsers = state.users.filter((u) => u.status === "active").length;
  const disabledUsers = totalUsers - activeUsers;
  el.kpiUsersTotal.textContent = String(totalUsers);
  el.kpiUsersSub.textContent = `${activeUsers} hoạt động · ${disabledUsers} vô hiệu hóa`;

  const totalSys = state.systems.length;
  const activeSys = state.systems.filter((s) => s.status !== "archived").length;
  el.kpiSystemsTotal.textContent = `${activeSys}/${totalSys}`;
  el.kpiSystemsSub.textContent = `${activeSys} hệ đang mở · ${state.models.length} mô hình 3D`;

  const publishedQ = state.questions.filter((q) => q.status !== "archived").length;
  const totalAttempts = state.attempts.length;
  const validAttempts = state.attempts.filter((a) => !a.flagged && a.status !== "flagged");
  const avgScore = validAttempts.length
    ? Math.round(
        validAttempts.reduce((sum, a) => sum + Number(a.score || 0), 0) / validAttempts.length
      )
    : null;
  el.kpiQuestionsTotal.textContent = String(publishedQ);
  el.kpiQuestionsSub.textContent =
    totalAttempts > 0
      ? `${totalAttempts} lượt thi thực tế${avgScore !== null ? ` · TB ${avgScore}%` : ""}`
      : "0 lượt thi thực tế";

  const mergedProctor = getMergedProctorEntries();
  const pendingSug = state.suggestions.filter((s) => s.status === "pending").length;
  const flaggedCount = mergedProctor.filter((l) => l.flagged || l.violationCount > 0).length;
  el.kpiAlertsTotal.textContent = String(pendingSug + flaggedCount);
  el.kpiAlertsSub.textContent = `${pendingSug} đề xuất chờ · ${flaggedCount} cảnh báo thi`;

  // Health panel phản ánh trạng thái API thực tế
  const isRemote = state.serverStatus.mode === "json-server";
  el.healthOrgansCount.textContent = String(state.organs.length);
  el.healthFlashcardsCount.textContent = String(state.flashcards.length);
  el.healthMarkersCount.textContent = String(state.markers.length);
  el.healthApiSource.textContent = isRemote
    ? "JSON Server (127.0.0.1:3000)"
    : "LocalStorage (Offline Fallback)";
  if (el.apiHealthDot) {
    el.apiHealthDot.className = isRemote ? "api-dot is-online" : "api-dot";
    el.apiHealthDot.title = el.healthApiSource.textContent;
  }
}

function renderRoleDonut() {
  const total = state.users.length;
  const counts = { student: 0, teacher: 0, admin: 0 };
  state.users.forEach((u) => {
    if (counts[u.role] !== undefined) counts[u.role] += 1;
  });

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = Object.entries(ROLE_META).map(([roleKey, meta]) => {
    const count = counts[roleKey] || 0;
    const ratio = total ? count / total : 0;
    const dash = ratio * circumference;
    const seg = `<circle
      cx="78" cy="78" r="${radius}"
      fill="none"
      stroke="${meta.color}"
      stroke-width="18"
      stroke-dasharray="${dash.toFixed(2)} ${circumference.toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}"
      transform="rotate(-90 78 78)"
    />`;
    offset += dash;
    return { roleKey, meta, count, percent: total ? Math.round(ratio * 100) : 0, seg };
  });

  el.roleDonutWrap.innerHTML = `
    <svg width="156" height="156" viewBox="0 0 156 156" role="img" aria-label="Tổng ${total} tài khoản">
      <circle cx="78" cy="78" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="18" />
      ${segments.map((s) => s.seg).join("")}
    </svg>
    <div class="donut-center-text">
      <span class="donut-center-num">${total}</span>
      <span class="donut-center-label">Tài khoản</span>
    </div>
  `;

  el.roleLegendList.innerHTML = segments
    .map(
      (s) => `
      <li class="role-legend-item">
        <span class="role-legend-left">
          <span class="role-swatch" style="background:${s.meta.color}"></span>
          <span>${s.meta.label}</span>
        </span>
        <span><strong>${s.count}</strong> <span class="text-secondary">(${s.percent}%)</span></span>
      </li>
    `
    )
    .join("");
}

function renderSystemBars() {
  if (!state.systems.length) {
    el.systemBarsList.innerHTML = `<p class="small text-secondary mb-0">Chưa có dữ liệu hệ cơ quan.</p>`;
    return;
  }

  const qCounts = {};
  state.questions.forEach((q) => {
    qCounts[q.systemId] = (qCounts[q.systemId] || 0) + 1;
  });

  const modelCounts = {};
  state.models.forEach((m) => {
    const organ = state.organs.find((o) => o.id === m.organId);
    if (organ) modelCounts[organ.systemId] = (modelCounts[organ.systemId] || 0) + 1;
  });

  const maxQ = Math.max(1, ...state.systems.map((s) => qCounts[s.id] || 0));

  el.systemBarsList.innerHTML = state.systems
    .map((sys) => {
      const qNum = qCounts[sys.id] || 0;
      const mNum = modelCounts[sys.id] || 0;
      const isArchived = sys.status === "archived";
      const pct = Math.max(qNum ? 10 : 4, Math.round((qNum / maxQ) * 100));

      return `
        <div class="sys-bar-row">
          <div class="sys-bar-top">
            <span class="sys-bar-name">
              <span>${sys.name}</span>
              <span class="badge ${isArchived ? "badge-muted" : "badge-success"}">${isArchived ? "Lưu trữ" : "Đang mở"}</span>
            </span>
            <span class="sys-bar-meta">${qNum} câu hỏi · ${mNum} mô hình 3D</span>
          </div>
          <div class="sys-bar-track">
            <div class="sys-bar-fill ${isArchived ? "is-archived" : ""}" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderActiveTab() {
  const mergedProctor = getMergedProctorEntries();
  el.tabCountUsers.textContent = String(state.users.length);
  el.tabCountSuggestions.textContent = String(state.suggestions.length);
  el.tabCountProctoring.textContent = String(mergedProctor.length);

  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    const active = btn.dataset.adminTab === state.activeTab;
    btn.setAttribute("aria-selected", String(active));
    btn.className = active ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  });

  const q = state.searchQuery.trim().toLowerCase();

  if (state.activeTab === "users") {
    const rows = state.users.filter((u) => {
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.role} ${u.className || ""} ${u.department || ""}`
        .toLowerCase()
        .includes(q);
    });

    if (!rows.length) {
      el.tabPanel.innerHTML = `<div class="state-box"><p class="mb-0">Không tìm thấy tài khoản nào khớp với "${state.searchQuery}".</p></div>`;
      return;
    }

    el.tabPanel.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>Họ và tên</th>
              <th>Email</th>
              <th>Vai trò</th>
              <th>Đơn vị / Lớp</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((u) => {
                const roleInfo = ROLE_META[u.role] || { label: u.role, badge: "badge-muted" };
                const active = u.status === "active";
                return `
                  <tr>
                    <td><strong>${u.fullName}</strong></td>
                    <td class="text-secondary">${u.email}</td>
                    <td><span class="badge ${roleInfo.badge}">${roleInfo.label}</span></td>
                    <td>${u.className || u.department || "Hệ thống"}</td>
                    <td><span class="badge ${active ? "badge-success" : "badge-danger"}">${active ? "Hoạt động" : "Vô hiệu hóa"}</span></td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  if (state.activeTab === "suggestions") {
    const rows = state.suggestions.filter((s) => {
      if (!q) return true;
      return `${s.senderName} ${s.email} ${s.topic} ${s.reason}`.toLowerCase().includes(q);
    });

    if (!rows.length) {
      el.tabPanel.innerHTML = `<div class="state-box"><p class="mb-0">Không có đề xuất chủ đề nào phù hợp.</p></div>`;
      return;
    }

    el.tabPanel.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-data-table">
          <thead>
            <tr>
              <th>Chủ đề đề xuất</th>
              <th>Người gửi</th>
              <th>Lý do</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((s) => {
                const isPending = s.status === "pending";
                return `
                  <tr>
                    <td><strong>${s.topic}</strong></td>
                    <td>${s.senderName}<br /><span class="small text-secondary">${s.email}</span></td>
                    <td class="small text-secondary">${s.reason}</td>
                    <td><span class="badge ${isPending ? "badge-warning" : "badge-success"}">${isPending ? "Đang chờ" : "Đã duyệt"}</span></td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  // Tab Giám sát thi thử (dữ liệu hợp nhất thực tế)
  const rows = mergedProctor.filter((l) => {
    if (!q) return true;
    return `${l.studentName} ${l.score} ${l.flagged ? "hủy" : "hợp lệ"}`.toLowerCase().includes(q);
  });

  if (!rows.length) {
    el.tabPanel.innerHTML = `
      <div class="state-box">
        <p class="mb-0">Chưa có nhật ký giám sát Thi thử nào. Khi sinh viên hoàn thành bài Thi thử 40 câu, báo cáo tính trung thực sẽ tự động xuất hiện tại đây.</p>
      </div>
    `;
    return;
  }

  el.tabPanel.innerHTML = `
    <div class="admin-table-wrap">
      <table class="admin-data-table">
        <thead>
          <tr>
            <th>Sinh viên</th>
            <th>Điểm</th>
            <th>Rời trang</th>
            <th>Thời gian</th>
            <th>Đánh giá</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map((l) => {
              const badgeCls = l.flagged ? "badge-danger" : l.violationCount > 0 ? "badge-warning" : "badge-success";
              const badgeTxt = l.flagged ? "Bị hủy (3/3)" : l.violationCount > 0 ? `Cảnh báo (${l.violationCount}/3)` : "Hợp lệ";
              const timeStr = l.createdAt ? new Date(l.createdAt).toLocaleString("vi-VN") : "—";
              return `
                <tr>
                  <td><strong>${l.studentName}</strong></td>
                  <td>${l.score}% (${l.correctCount}/${l.totalQuestions})</td>
                  <td>${l.violationCount}/3 (${l.totalOutsideSec || 0}s)</td>
                  <td class="small text-secondary">${timeStr}</td>
                  <td><span class="badge ${badgeCls}">${badgeTxt}</span></td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function exportJsonReport() {
  const payload = {
    generatedAt: new Date().toISOString(),
    system: "AnatomAR · BTL-17",
    summary: {
      totalUsers: state.users.length,
      activeUsers: state.users.filter((u) => u.status === "active").length,
      totalBodySystems: state.systems.length,
      activeBodySystems: state.systems.filter((s) => s.status !== "archived").length,
      totalOrgans: state.organs.length,
      totalModels3D: state.models.length,
      totalQuizQuestions: state.questions.length,
      totalQuizAttempts: state.attempts.length,
      pendingTopicSuggestions: state.suggestions.filter((s) => s.status === "pending").length,
      proctorLogsCount: state.proctorLogs.length,
    },
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `anatomar-admin-report-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showAlert(el.adminAlert, "success", "Đã xuất báo cáo tổng quan hệ thống (JSON) thành công.");
}

async function loadDashboard({ silent = false } = {}) {
  if (state.isRefreshing) return;
  state.isRefreshing = true;

  if (!silent) {
    showPageState("loading", "Đang tải dữ liệu thực tế từ hệ thống...");
  }

  try {
    const [
      serverStatus,
      users,
      systems,
      organs,
      models,
      questions,
      attempts,
      flashcards,
      markers,
      suggestions,
    ] = await Promise.all([
      api.checkServerStatus(),
      api.list("users"),
      api.list("bodySystems"),
      api.list("organs"),
      api.list("organModels"),
      api.list("quizQuestions"),
      api.list("quizAttempts"),
      api.list("flashcards"),
      api.list("memorizedMarkers"),
      api.list("topicSuggestions"),
    ]);

    state.serverStatus = serverStatus || { mode: "local-storage", url: "" };
    state.users = users || [];
    state.systems = systems || [];
    state.organs = organs || [];
    state.models = models || [];
    state.questions = questions || [];
    state.attempts = attempts || [];
    state.flashcards = flashcards || [];
    state.markers = markers || [];
    state.suggestions = suggestions || [];
    state.proctorLogs = readProctorLogs();

    el.pageState.hidden = true;
    el.workspace.hidden = false;

    const nowTime = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    el.lastSyncBadge.textContent = `Đồng bộ thực tế · ${nowTime}`;

    renderKpis();
    renderRoleDonut();
    renderSystemBars();
    renderActiveTab();
  } catch (err) {
    if (!silent) {
      showPageState("error", `Không thể tải dữ liệu Quản trị: ${err.message}`);
    }
  } finally {
    state.isRefreshing = false;
  }
}

function bindEvents() {
  // Sidebar toggle (đồng bộ TASK-12 & TASK-13)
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
    }
  });

  el.sidebarBackdrop?.addEventListener("click", () => {
    el.appShell?.classList.remove("sidebar-drawer-open");
    el.btnSidebarToggle?.setAttribute("aria-expanded", "false");
    if (el.sidebarBackdrop) el.sidebarBackdrop.hidden = true;
  });

  // Tabs
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.adminTab;
      renderActiveTab();
    });
  });

  el.quickSearch?.addEventListener("input", () => {
    state.searchQuery = el.quickSearch.value;
    renderActiveTab();
  });

  el.btnRefresh?.addEventListener("click", async () => {
    showAlert(el.adminAlert, "info", "");
    await loadDashboard({ silent: true });
    showAlert(el.adminAlert, "success", "Đã đồng bộ toàn bộ số liệu thực tế mới nhất.");
  });

  el.btnExport?.addEventListener("click", exportJsonReport);

  // Tự động đồng bộ ngầm khi quay lại tab hoặc tab khác thay đổi dữ liệu thực tế
  const silentSync = () => {
    if (!document.hidden) loadDashboard({ silent: true });
  };
  window.addEventListener("focus", silentSync);
  document.addEventListener("visibilitychange", silentSync);
  window.addEventListener("storage", silentSync);
  setInterval(silentSync, 15000);
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!await accessReady) return;
  const sessionUser = getCurrentUser();
  if (sessionUser?.fullName && el.adminLabel) {
    el.adminLabel.textContent = sessionUser.fullName;
  }
  bindEvents();
  await loadDashboard();
});
