/**
 * AnatomAR — Logic màn hình Trắc nghiệm ghi nhớ (TASK-13)
 * CRUD: R (quizQuestions, bodySystems, organs) + C/R (quizAttempts)
 * Hỗ trợ 2 chế độ: Luyện tập (chấm & giải thích ngay) & Thi thử (đếm giờ, nộp bài chấm cuối)
 */
import { api } from "../api.js";
import { getCurrentUser, showAlert } from "./auth.js";

const DEMO_STUDENT = {
  id: "u-01",
  fullName: "Nguyễn Minh Anh",
  role: "student",
  isDemoFallback: true,
};

const LETTERS = ["A", "B", "C", "D"];
const EXAM_DURATION_SECONDS = 60 * 60; // Giới hạn 60 phút cho chế độ Thi thử
const MAX_VIOLATIONS = 3; // Tối đa 3 lần rời trang trước khi tự nộp
const VIOLATION_COOLDOWN_MS = 1500; // Chống đếm trùng blur + visibilitychange trong 1.5s
const STORAGE_INTEGRITY_KEY = "anatomar_exam_integrity_logs";
const STORAGE_NOTIFICATIONS_KEY = "anatomar_notifications";

const state = {
  user: null,
  systems: [],
  organs: [],
  questions: [],
  attempts: [],
  // Trạng thái phiên làm bài hiện tại
  phase: "setup", // "setup" | "active" | "result"
  mode: "practice", // "practice" | "exam"
  selectedSystemId: "all",
  activeQuestions: [],
  answers: {}, // { [questionId]: optionIndex }
  currentIndex: 0,
  elapsedSeconds: 0,
  timerId: null,
  confirmUnanswered: false,
  reviewFilter: "all", // "all" | "wrong"
  lastResult: null,
  // Trạng thái giám sát chống gian lận khi Thi thử
  proctor: {
    isExamActive: false,
    violationCount: 0,
    violations: [],
    leftAt: null,
    lastViolationAt: 0,
    flagged: false,
    pendingExamQuestions: null,
  },
};

const el = {
  appShell: document.getElementById("organ-app-shell"),
  btnSidebarToggle: document.getElementById("btn-sidebar-toggle"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  studentLabel: document.getElementById("active-student-label"),
  avgBadge: document.getElementById("quiz-avg-badge"),
  avgProgressBar: document.getElementById("quiz-avg-progressbar"),
  avgProgressFill: document.getElementById("quiz-avg-progress-fill"),

  pageState: document.getElementById("quiz-page-state"),
  workspace: document.getElementById("quiz-workspace"),

  // Setup
  setupCard: document.getElementById("quiz-setup-card"),
  bankCountBadge: document.getElementById("bank-count-badge"),
  examBlueprintBanner: document.getElementById("exam-blueprint-banner"),
  setupForm: document.getElementById("quiz-setup-form"),
  systemSelect: document.getElementById("quiz-system-select"),
  countSelect: document.getElementById("quiz-count-select"),
  shuffleCheck: document.getElementById("quiz-shuffle"),
  btnStartQuiz: document.getElementById("btn-start-quiz"),
  setupAlert: document.getElementById("setup-alert"),

  // Active Quiz
  activeCard: document.getElementById("quiz-active-card"),
  activeModeBadge: document.getElementById("active-mode-badge"),
  activeSystemBadge: document.getElementById("active-system-badge"),
  activePoolBadge: document.getElementById("active-pool-badge"),
  activeProgressText: document.getElementById("active-progress-text"),
  proctorStatusBadge: document.getElementById("proctor-status-badge"),
  proctorStatusText: document.getElementById("proctor-status-text"),
  timerPill: document.getElementById("quiz-timer-pill"),
  timerText: document.getElementById("quiz-timer-text"),
  btnQuitQuiz: document.getElementById("btn-quit-quiz"),
  stepFill: document.getElementById("quiz-step-fill"),
  questionText: document.getElementById("quiz-question-text"),
  optionsList: document.getElementById("quiz-options-list"),
  feedbackBox: document.getElementById("quiz-feedback-box"),
  feedbackStatusTitle: document.getElementById("feedback-status-title"),
  feedback3dLink: document.getElementById("feedback-3d-link"),
  feedbackExplanation: document.getElementById("feedback-explanation"),
  actionAlert: document.getElementById("quiz-action-alert"),
  btnPrevQ: document.getElementById("btn-prev-q"),
  btnNextQ: document.getElementById("btn-next-q"),
  btnSubmitQuiz: document.getElementById("btn-submit-quiz"),

  // Result & Review
  resultCard: document.getElementById("quiz-result-card"),
  resultSaveAlert: document.getElementById("result-save-alert"),
  resultScoreRing: document.getElementById("result-score-ring"),
  resultScorePercent: document.getElementById("result-score-percent"),
  resultGradeBadge: document.getElementById("result-grade-badge"),
  resultHeadline: document.getElementById("result-headline"),
  resultMetrics: document.getElementById("result-metrics"),
  btnRetryWrong: document.getElementById("btn-retry-wrong"),
  wrongCountLabel: document.getElementById("wrong-count-label"),
  btnNewQuiz: document.getElementById("btn-new-quiz"),
  btnReviewAll: document.getElementById("btn-review-all"),
  btnReviewWrong: document.getElementById("btn-review-wrong"),
  resultReviewList: document.getElementById("result-review-list"),

  // Integrity Report & Proctor Modals
  integrityReportBox: document.getElementById("integrity-report-box"),
  integrityStatusBadge: document.getElementById("integrity-status-badge"),
  integritySummaryText: document.getElementById("integrity-summary-text"),
  integrityLogList: document.getElementById("integrity-log-list"),
  examRulesModal: document.getElementById("exam-rules-modal"),
  btnCancelExamRules: document.getElementById("btn-cancel-exam-rules"),
  btnConfirmStartExam: document.getElementById("btn-confirm-start-exam"),
  proctorWarningModal: document.getElementById("proctor-warning-modal"),
  proctorWarningCard: document.getElementById("proctor-warning-card"),
  proctorWarningDetail: document.getElementById("proctor-warning-detail"),
  proctorWarningBadge: document.getElementById("proctor-warning-badge"),
  btnDismissWarning: document.getElementById("btn-dismiss-warning"),

  // Side Column
  questionNavCard: document.getElementById("question-nav-card"),
  navAnsweredBadge: document.getElementById("nav-answered-badge"),
  questionNavGrid: document.getElementById("question-nav-grid"),
  historyCountBadge: document.getElementById("history-count-badge"),
  kpiBestScore: document.getElementById("kpi-best-score"),
  kpiTotalAttempts: document.getElementById("kpi-total-attempts"),
  attemptHistoryList: document.getElementById("attempt-history-list"),
};

function resolveActiveUser() {
  const sessionUser = getCurrentUser();
  if (sessionUser && sessionUser.id) {
    return { ...sessionUser, isDemoFallback: false };
  }
  return DEMO_STUDENT;
}

function getSystemById(systemId) {
  return state.systems.find((s) => s.id === systemId) || null;
}

function getOrganById(organId) {
  return state.organs.find((o) => o.id === organId) || null;
}

function formatDuration(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Xáo trộn thứ tự 4 đáp án A/B/C/D của câu hỏi và cập nhật lại correctIndex */
function shuffleQuestionOptions(q) {
  const indexed = (q.options || []).map((text, idx) => ({
    text,
    isCorrect: idx === q.correctIndex,
  }));
  const mixed = shuffleArray(indexed);
  return {
    ...q,
    options: mixed.map((item) => item.text),
    correctIndex: mixed.findIndex((item) => item.isCorrect),
  };
}

/**
 * Tạo đề Thi thử chuẩn 40 câu phủ đều tất cả các hệ cơ quan có câu hỏi (5 hệ × 8 câu/hệ):
 * - Chỉ lấy 12 câu (~30%) từ kho Luyện tập (pool === "practice")
 * - Còn lại 28 câu (~70%) là các câu hỏi kiến thức nền tảng & lâm sàng khác biệt (pool === "exam")
 */
function buildExam40Questions(published, doShuffle) {
  const bySystem = new Map();
  published.forEach((q) => {
    if (!bySystem.has(q.systemId)) {
      bySystem.set(q.systemId, { practice: [], exam: [] });
    }
    const bucket = bySystem.get(q.systemId);
    if (q.pool === "exam") bucket.exam.push(q);
    else bucket.practice.push(q);
  });

  const systemIds = shuffleArray([...bySystem.keys()]);
  const numSystems = systemIds.length;
  if (!numSystems) return [];

  const targetTotal = 40;
  const targetPracticeTotal = 12; // 30% từ phần luyện tập
  const perSystemTotal = Math.floor(targetTotal / numSystems); // 8 câu/hệ khi có 5 hệ
  const basePractice = Math.floor(targetPracticeTotal / numSystems); // 2 câu/hệ
  const extraPracticeSystems = targetPracticeTotal % numSystems; // 2 hệ lấy thêm 1 câu practice (=3)

  const selected = [];
  systemIds.forEach((sysId, idx) => {
    const bucket = bySystem.get(sysId);
    const wantPractice = basePractice + (idx < extraPracticeSystems ? 1 : 0);
    const wantExam = perSystemTotal - wantPractice;

    const pickedPractice = shuffleArray(bucket.practice).slice(0, wantPractice);
    const pickedExam = shuffleArray(bucket.exam).slice(0, wantExam);
    selected.push(...pickedPractice, ...pickedExam);
  });

  // Bù thêm nếu tổng chưa đủ 40 (phòng trường hợp dữ liệu ít hơn)
  if (selected.length < targetTotal) {
    const usedIds = new Set(selected.map((q) => q.id));
    const remainingExam = shuffleArray(
      published.filter((q) => q.pool === "exam" && !usedIds.has(q.id))
    );
    const remainingPractice = shuffleArray(
      published.filter((q) => q.pool !== "exam" && !usedIds.has(q.id))
    );
    selected.push(
      ...remainingExam.slice(0, targetTotal - selected.length),
      ...remainingPractice
    );
  }

  const trimmed = selected.slice(0, targetTotal);
  const ordered = doShuffle ? shuffleArray(trimmed) : trimmed;
  return ordered.map(shuffleQuestionOptions);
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
        <button type="button" id="btn-retry-load" class="btn btn-primary btn-sm">Thử tải lại</button>
      </div>
    `;
    document.getElementById("btn-retry-load")?.addEventListener("click", loadAllData);
  } else {
    el.pageState.innerHTML = `
      <div class="state-box" role="status">
        <p class="mb-0">${message}</p>
      </div>
    `;
  }
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateTimerDisplay() {
  if (state.mode === "exam") {
    const remaining = Math.max(0, EXAM_DURATION_SECONDS - state.elapsedSeconds);
    el.timerText.textContent = formatDuration(remaining);
    if (el.timerPill) {
      el.timerPill.title = "Thời gian còn lại của bài Thi thử (giới hạn 60 phút)";
      el.timerPill.className =
        remaining <= 60
          ? "quiz-timer-pill is-danger"
          : remaining <= 300
          ? "quiz-timer-pill is-warning"
          : "quiz-timer-pill";
    }
    return remaining;
  }

  el.timerText.textContent = formatDuration(state.elapsedSeconds);
  if (el.timerPill) {
    el.timerPill.title = "Thời gian luyện tập";
    el.timerPill.className = "quiz-timer-pill";
  }
  return null;
}

function startTimer() {
  stopTimer();
  state.elapsedSeconds = 0;
  updateTimerDisplay();
  state.timerId = setInterval(() => {
    state.elapsedSeconds += 1;
    const remaining = updateTimerDisplay();
    if (state.mode === "exam" && remaining !== null && remaining <= 0) {
      stopTimer();
      submitQuiz({ autoSubmittedByTimeout: true });
    }
  }, 1000);
}

function updateHeaderStats() {
  el.studentLabel.textContent = state.user.fullName;
  const userAttempts = state.attempts.filter((a) => a.userId === state.user.id);
  const count = userAttempts.length;

  if (!count) {
    el.avgBadge.textContent = "Chưa có lượt thi";
    el.avgProgressBar.setAttribute("aria-valuenow", "0");
    el.avgProgressFill.style.width = "0%";
    return;
  }

  const validAttempts = userAttempts.filter((a) => !a.flagged && a.status !== "flagged");
  if (!validAttempts.length) {
    el.avgBadge.textContent = `0% (${count} lượt · bị hủy)`;
    el.avgProgressBar.setAttribute("aria-valuenow", "0");
    el.avgProgressFill.style.width = "0%";
    return;
  }

  const avg = Math.round(
    validAttempts.reduce((sum, a) => sum + Number(a.score || 0), 0) / validAttempts.length
  );
  el.avgBadge.textContent = `TB: ${avg}% (${count} lượt)`;
  el.avgProgressBar.setAttribute("aria-valuenow", String(avg));
  el.avgProgressFill.style.width = `${avg}%`;
}

function renderAttemptHistory() {
  const userAttempts = state.attempts
    .filter((a) => a.userId === state.user.id)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  el.historyCountBadge.textContent = String(userAttempts.length);
  el.kpiTotalAttempts.textContent = String(userAttempts.length);

  if (!userAttempts.length) {
    el.kpiBestScore.textContent = "--%";
    el.attemptHistoryList.innerHTML = `
      <li class="catalog-empty-item">
        <p class="mb-0 small text-secondary">Chưa có lượt kiểm tra thực tế nào. Hãy hoàn thành một bài Luyện tập hoặc Thi thử để lưu kết quả tại đây!</p>
      </li>
    `;
    return;
  }

  const validAttempts = userAttempts.filter((a) => !a.flagged && a.status !== "flagged");
  const best = validAttempts.length
    ? Math.max(...validAttempts.map((a) => Number(a.score || 0)))
    : 0;
  el.kpiBestScore.textContent = validAttempts.length ? `${best}%` : "0%";

  el.attemptHistoryList.innerHTML = userAttempts
    .slice(0, 15)
    .map((att) => {
      const isFlagged = Boolean(att.flagged || att.status === "flagged");
      const isExam = att.mode === "exam";
      const sys = att.systemId === "all" ? null : getSystemById(att.systemId);
      const titleText = isExam
        ? "Thi thử 40 câu (5 hệ)"
        : sys
        ? sys.name
        : "Luyện tập tổng hợp";
      const score = Number(att.score || 0);
      const badgeClass = isFlagged
        ? "badge-danger"
        : score >= 80
        ? "badge-success"
        : score >= 50
        ? "badge-warning"
        : "badge-danger";
      const badgeText = isFlagged ? "Bị hủy (3/3)" : `${score}%`;
      const modeLabel = isExam
        ? att.violationCount > 0 && !isFlagged
          ? `Thi thử · ${att.violationCount}/3 rời trang`
          : "Thi thử"
        : "Luyện tập";
      const durText =
        typeof att.elapsedSeconds === "number" ? ` · ${formatDuration(att.elapsedSeconds)}` : "";
      const timeStr = att.createdAt
        ? new Date(att.createdAt).toLocaleString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "Vừa xong";

      return `
        <li class="attempt-item">
          <div class="attempt-item-top">
            <span class="attempt-sys-name">${titleText}</span>
            <span class="badge ${badgeClass}">${badgeText}</span>
          </div>
          <div class="attempt-meta">
            <span>Đúng ${att.correctCount}/${att.totalQuestions}${durText}</span>
            <span>${timeStr}</span>
          </div>
          <div class="attempt-meta">
            <span>${modeLabel}</span>
          </div>
        </li>
      `;
    })
    .join("");
}

function populateSystemSelect() {
  const published = state.questions.filter((q) => q.status !== "archived");
  const practiceOnly = published.filter((q) => q.pool !== "exam");
  const examOnly = published.filter((q) => q.pool === "exam");
  el.bankCountBadge.textContent = `${published.length} câu (${practiceOnly.length} luyện tập · ${examOnly.length} nền tảng thi thử)`;

  const totalBySys = {};
  const practiceBySys = {};
  published.forEach((q) => {
    totalBySys[q.systemId] = (totalBySys[q.systemId] || 0) + 1;
    if (q.pool !== "exam") {
      practiceBySys[q.systemId] = (practiceBySys[q.systemId] || 0) + 1;
    }
  });

  const activeSystems = state.systems.filter((s) => s.status !== "archived");
  el.systemSelect.innerHTML =
    `<option value="all">Tất cả hệ cơ quan (${practiceOnly.length} câu luyện tập · ${published.length} tổng)</option>` +
    activeSystems
      .map((s) => {
        const pCount = practiceBySys[s.id] || 0;
        const tCount = totalBySys[s.id] || 0;
        return `<option value="${s.id}">${s.name} (${pCount} luyện tập · ${tCount} tổng)</option>`;
      })
      .join("");
}

function setPhase(phase) {
  state.phase = phase;
  el.setupCard.hidden = phase !== "setup";
  el.activeCard.hidden = phase !== "active";
  el.resultCard.hidden = phase !== "result";
  el.questionNavCard.hidden = phase === "setup";
}

function renderQuestionNav() {
  const total = state.activeQuestions.length;
  const answeredCount = Object.keys(state.answers).length;
  el.navAnsweredBadge.textContent = `${answeredCount}/${total} đã chọn`;

  el.questionNavGrid.innerHTML = state.activeQuestions
    .map((q, idx) => {
      const chosen = state.answers[q.id];
      const hasAnswer = chosen !== undefined;
      const showTruth =
        state.phase === "result" || (state.mode === "practice" && hasAnswer);

      let cls = "q-nav-btn";
      if (state.phase === "active" && idx === state.currentIndex) {
        cls += " is-current";
      }
      if (showTruth && hasAnswer) {
        cls += chosen === q.correctIndex ? " is-correct" : " is-wrong";
      } else if (hasAnswer) {
        cls += " is-answered";
      }

      return `<button type="button" class="${cls}" data-nav-idx="${idx}" aria-label="Đi tới câu ${idx + 1}">${idx + 1}</button>`;
    })
    .join("");

  el.questionNavGrid.querySelectorAll("[data-nav-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.navIdx);
      if (state.phase === "active") {
        state.currentIndex = idx;
        state.confirmUnanswered = false;
        showAlert(el.actionAlert, "info", "");
        renderActiveQuestion();
      } else if (state.phase === "result") {
        const target = document.getElementById(`review-q-${idx}`);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });
}

function get3DModelUrl(organId) {
  return organId
    ? `./student-organ-model.html?organId=${encodeURIComponent(organId)}`
    : "./student-organ-model.html";
}

function renderActiveQuestion() {
  const total = state.activeQuestions.length;
  const q = state.activeQuestions[state.currentIndex];
  if (!q) return;

  const sys = getSystemById(q.systemId);
  const organ = getOrganById(q.organId);
  const chosen = state.answers[q.id];
  const hasAnswer = chosen !== undefined;
  const revealNow = state.mode === "practice" && hasAnswer;

  el.activeModeBadge.textContent =
    state.mode === "practice" ? "Chế độ Luyện tập" : "Thi thử chuẩn 40 câu";
  el.activeModeBadge.className =
    state.mode === "practice" ? "badge badge-info" : "badge badge-warning";
  el.activeSystemBadge.textContent = organ
    ? `${sys ? sys.name : "Giải phẫu"} · ${organ.name}`
    : sys
    ? sys.name
    : "Giải phẫu";
  if (el.activePoolBadge) {
    if (state.mode === "exam") {
      el.activePoolBadge.hidden = false;
      const isFoundation = q.pool === "exam";
      el.activePoolBadge.className = isFoundation
        ? "badge badge-foundation"
        : "badge badge-muted";
      el.activePoolBadge.textContent = isFoundation
        ? "Kiến thức nền tảng mới"
        : "Trích từ Luyện tập";
    } else {
      el.activePoolBadge.hidden = true;
    }
  }
  el.activeProgressText.textContent = `Câu ${state.currentIndex + 1} / ${total}`;
  el.stepFill.style.width = `${Math.round(((state.currentIndex + 1) / total) * 100)}%`;

  el.questionText.textContent = `Câu ${state.currentIndex + 1}: ${q.question}`;

  el.optionsList.innerHTML = (q.options || [])
    .map((optText, idx) => {
      let cls = "quiz-option-btn";
      let iconHtml = "";

      if (revealNow) {
        if (idx === q.correctIndex) {
          cls += " is-correct";
          iconHtml = `<i class="bi bi-check-circle-fill option-status-icon text-success" aria-hidden="true"></i>`;
        } else if (idx === chosen) {
          cls += " is-wrong";
          iconHtml = `<i class="bi bi-x-circle-fill option-status-icon text-danger" aria-hidden="true"></i>`;
        }
      } else if (idx === chosen) {
        cls += " is-selected";
      }

      return `
        <button
          type="button"
          class="${cls}"
          role="radio"
          aria-checked="${idx === chosen}"
          data-opt-idx="${idx}"
          ${revealNow ? "disabled" : ""}
        >
          <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
          <span class="option-text">${optText}</span>
          ${iconHtml}
        </button>
      `;
    })
    .join("");

  el.optionsList.querySelectorAll("[data-opt-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const optIdx = Number(btn.dataset.optIdx);
      selectOption(optIdx);
    });
  });

  // Hiển thị giải thích ngay trong chế độ Luyện tập
  if (revealNow) {
    const isCorrect = chosen === q.correctIndex;
    el.feedbackBox.hidden = false;
    el.feedbackBox.className = isCorrect
      ? "quiz-feedback-box"
      : "quiz-feedback-box is-wrong";
    el.feedbackStatusTitle.innerHTML = isCorrect
      ? `<i class="bi bi-check-circle-fill" aria-hidden="true"></i> Chính xác!`
      : `<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> Chưa chính xác — Đáp án đúng là ${LETTERS[q.correctIndex]}`;
    el.feedbackExplanation.textContent = q.explanation || "Xem lại lý thuyết giải phẫu tương ứng.";
    el.feedback3dLink.href = get3DModelUrl(q.organId);
    el.feedback3dLink.hidden = !q.organId;
  } else {
    el.feedbackBox.hidden = true;
  }

  // Nút điều hướng Trước / Tiếp / Nộp bài
  el.btnPrevQ.disabled = state.currentIndex === 0;
  const isLast = state.currentIndex === total - 1;
  const allAnswered = Object.keys(state.answers).length === total;

  el.btnNextQ.hidden = isLast;
  el.btnSubmitQuiz.hidden = !(isLast || allAnswered || state.mode === "exam");

  renderQuestionNav();
}

function selectOption(optIdx) {
  const q = state.activeQuestions[state.currentIndex];
  if (!q) return;
  if (state.mode === "practice" && state.answers[q.id] !== undefined) return;

  state.answers[q.id] = optIdx;
  state.confirmUnanswered = false;
  showAlert(el.actionAlert, "info", "");
  renderActiveQuestion();
}

/* ==========================================================================
   HỆ THỐNG GIÁM SÁT CHỐNG THOÁT TRANG TRA CỨU KHI THI THỬ (PROCTORING)
   ========================================================================== */
function updateProctorBadge() {
  if (!el.proctorStatusBadge || !el.proctorStatusText) return;
  if (state.mode !== "exam" || state.phase !== "active") {
    el.proctorStatusBadge.hidden = true;
    return;
  }

  const count = state.proctor.violationCount;
  el.proctorStatusBadge.hidden = false;

  if (count === 0) {
    el.proctorStatusBadge.className = "badge badge-success proctor-badge";
    el.proctorStatusBadge.innerHTML = `<i class="bi bi-shield-check" aria-hidden="true"></i><span>Giám sát thi: An toàn (0/${MAX_VIOLATIONS})</span>`;
  } else if (count < MAX_VIOLATIONS) {
    el.proctorStatusBadge.className = "badge badge-warning proctor-badge";
    el.proctorStatusBadge.innerHTML = `<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i><span>Cảnh báo rời trang: ${count}/${MAX_VIOLATIONS}</span>`;
  } else {
    el.proctorStatusBadge.className = "badge badge-danger proctor-badge";
    el.proctorStatusBadge.innerHTML = `<i class="bi bi-shield-x" aria-hidden="true"></i><span>Vi phạm tối đa: ${count}/${MAX_VIOLATIONS}</span>`;
  }
}

function resetProctor(enableMonitoring) {
  state.proctor.isExamActive = Boolean(enableMonitoring);
  state.proctor.violationCount = 0;
  state.proctor.violations = [];
  state.proctor.leftAt = null;
  state.proctor.lastViolationAt = 0;
  state.proctor.flagged = false;
  el.activeCard?.classList.toggle("is-exam-locked", state.proctor.isExamActive);
  if (el.proctorWarningModal) el.proctorWarningModal.hidden = true;
  updateProctorBadge();
}

function deactivateProctor() {
  state.proctor.isExamActive = false;
  el.activeCard?.classList.remove("is-exam-locked");
  if (el.proctorWarningModal) el.proctorWarningModal.hidden = true;
}

function showProctorWarningModal(violation) {
  if (!el.proctorWarningModal || !el.proctorWarningDetail || !el.proctorWarningBadge) return;
  const dur = violation.durationSec || 1;
  el.proctorWarningDetail.innerHTML = `Bạn vừa <strong>${violation.reason}</strong> trong <strong>${dur} giây</strong> (Lần ${violation.index}/${MAX_VIOLATIONS}). Vui lòng ở nguyên trong màn hình thi và không tra cứu tài liệu bên ngoài.`;
  el.proctorWarningBadge.textContent = `Vi phạm lần ${violation.index} / ${MAX_VIOLATIONS}`;
  el.proctorWarningModal.hidden = false;

  if (el.proctorWarningCard) {
    el.proctorWarningCard.classList.remove("is-shaking");
    // Force reflow để hiệu ứng rung chạy lại mỗi lần cảnh báo
    void el.proctorWarningCard.offsetWidth;
    el.proctorWarningCard.classList.add("is-shaking");
  }
}

function handleLeaveExam(source) {
  if (!state.proctor.isExamActive || state.phase !== "active" || state.mode !== "exam") return;
  const now = Date.now();
  // Chống đếm trùng: nếu đang ở ngoài trang hoặc vừa ghi nhận trong vòng 1.5s thì bỏ qua
  if (state.proctor.leftAt !== null) return;
  if (now - state.proctor.lastViolationAt < VIOLATION_COOLDOWN_MS) return;

  state.proctor.leftAt = now;
  state.proctor.lastViolationAt = now;
  state.proctor.violationCount += 1;

  const reason =
    source === "visibility"
      ? "chuyển sang tab khác hoặc thu nhỏ trình duyệt"
      : "chuyển sang cửa sổ ứng dụng khác";

  const entry = {
    index: state.proctor.violationCount,
    reason,
    leftAtIso: new Date(now).toISOString(),
    durationSec: 0,
  };
  state.proctor.violations.push(entry);
  updateProctorBadge();

  // Chạm ngưỡng vi phạm tối đa (lần 3) -> khóa toàn bộ đáp án, dừng đồng hồ, tự nộp ngay
  if (state.proctor.violationCount >= MAX_VIOLATIONS) {
    state.proctor.flagged = true;
    state.proctor.isExamActive = false;
    el.optionsList?.querySelectorAll("button").forEach((b) => {
      b.disabled = true;
    });
    submitQuiz({ autoSubmittedByViolation: true });
  }
}

function handleReturnToExam() {
  if (state.proctor.leftAt === null) return;
  const durationSec = Math.max(1, Math.round((Date.now() - state.proctor.leftAt) / 1000));
  state.proctor.leftAt = null;

  const lastEntry = state.proctor.violations[state.proctor.violations.length - 1];
  if (lastEntry) {
    lastEntry.durationSec = durationSec;
  }

  if (state.proctor.isExamActive && state.phase === "active" && state.proctor.violationCount < MAX_VIOLATIONS && lastEntry) {
    showProctorWarningModal(lastEntry);
  } else if (state.phase === "result" && state.mode === "exam") {
    // Cập nhật lại thời lượng lần cuối nếu bài vừa bị tự nộp khi đạt 3/3
    renderIntegrityReport();
  }
}

function persistIntegrityLogAndNotification(res) {
  if (state.mode !== "exam") return;
  const nowIso = new Date().toISOString();
  const totalOutsideSec = state.proctor.violations.reduce((s, v) => s + Number(v.durationSec || 0), 0);
  const record = {
    id: `proctor-${Date.now()}`,
    userId: state.user.id,
    studentName: state.user.fullName,
    score: res.score,
    correctCount: res.correctCount,
    totalQuestions: res.total,
    flagged: state.proctor.flagged,
    violationCount: state.proctor.violationCount,
    totalOutsideSec,
    violations: state.proctor.violations,
    createdAt: nowIso,
  };

  try {
    const existingLogs = JSON.parse(localStorage.getItem(STORAGE_INTEGRITY_KEY) || "[]");
    existingLogs.unshift(record);
    localStorage.setItem(STORAGE_INTEGRITY_KEY, JSON.stringify(existingLogs.slice(0, 50)));
  } catch (_) {}

  try {
    const existingNotifs = JSON.parse(localStorage.getItem(STORAGE_NOTIFICATIONS_KEY) || "[]");
    const severity = state.proctor.flagged
      ? "danger"
      : state.proctor.violationCount > 0
      ? "warning"
      : "success";
    const title = state.proctor.flagged
      ? `[Hủy bài thi thử] ${state.user.fullName} vi phạm rời trang ${state.proctor.violationCount}/${MAX_VIOLATIONS} lần`
      : state.proctor.violationCount > 0
      ? `[Cảnh báo giám sát thi] ${state.user.fullName} rời trang ${state.proctor.violationCount}/${MAX_VIOLATIONS} lần`
      : `[Thi thử hợp lệ] ${state.user.fullName} hoàn thành 40 câu (${res.score}%)`;
    const message = state.proctor.flagged
      ? `Bài thi thử 40 câu đã bị tự động nộp và gắn cờ flagged=true do thoát trang ${state.proctor.violationCount} lần (tổng ${totalOutsideSec}s ngoài màn hình thi).`
      : state.proctor.violationCount > 0
      ? `Điểm ${res.score}% (${res.correctCount}/${res.total}). Ghi nhận ${state.proctor.violationCount} lần rời trang (tổng ${totalOutsideSec}s).`
      : `Không phát hiện hành vi rời trang tra cứu. Kết quả: ${res.score}% (${res.correctCount}/${res.total} câu đúng).`;

    existingNotifs.unshift({
      id: `notif-${Date.now()}`,
      type: "exam-proctoring",
      severity,
      title,
      message,
      studentName: state.user.fullName,
      flagged: state.proctor.flagged,
      violationCount: state.proctor.violationCount,
      violations: state.proctor.violations,
      createdAt: nowIso,
      read: false,
    });
    localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(existingNotifs.slice(0, 50)));
  } catch (_) {}
}

function renderIntegrityReport() {
  if (!el.integrityReportBox) return;
  if (state.mode !== "exam") {
    el.integrityReportBox.hidden = true;
    return;
  }

  el.integrityReportBox.hidden = false;
  const count = state.proctor.violationCount;
  const flagged = state.proctor.flagged;

  if (flagged || count >= MAX_VIOLATIONS) {
    el.integrityReportBox.className = "integrity-report-box is-flagged";
    el.integrityStatusBadge.className = "badge badge-danger";
    el.integrityStatusBadge.textContent = "Bài thi bị hủy kết quả (flagged = true)";
    el.integritySummaryText.innerHTML =
      `<strong class="text-danger">Bài thi thử bị hủy kết quả do thoát trang tra cứu quá số lần quy định (${count}/${MAX_VIOLATIONS} lần).</strong> Hệ thống đã tự động khóa đáp án và nộp bài.`;
  } else if (count > 0) {
    el.integrityReportBox.className = "integrity-report-box is-warning";
    el.integrityStatusBadge.className = "badge badge-warning";
    el.integrityStatusBadge.textContent = `Có ${count}/${MAX_VIOLATIONS} lần rời trang`;
    el.integritySummaryText.textContent =
      `Hệ thống phát hiện ${count} lần rời khỏi màn hình thi thử trong quá trình làm bài. Chi tiết thời điểm và thời lượng được ghi nhận bên dưới:`;
  } else {
    el.integrityReportBox.className = "integrity-report-box";
    el.integrityStatusBadge.className = "badge badge-success";
    el.integrityStatusBadge.textContent = "Hoàn thành hợp lệ – Không phát hiện thoát trang";
    el.integritySummaryText.textContent =
      "Sinh viên hoàn thành toàn bộ bài thi thử trong màn hình giám sát, không phát hiện hành vi chuyển tab hoặc rời cửa sổ thi.";
  }

  if (state.proctor.violations.length > 0) {
    el.integrityLogList.hidden = false;
    el.integrityLogList.innerHTML = state.proctor.violations
      .map((v) => {
        const timeStr = new Date(v.leftAtIso).toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        const durLabel = v.durationSec > 0 ? `${v.durationSec} giây` : "Tự nộp ngay";
        return `
          <li>
            <span><strong>Lần ${v.index}:</strong> ${v.reason}</span>
            <span class="text-secondary">Lúc ${timeStr} · Thời lượng: <strong>${durLabel}</strong></span>
          </li>
        `;
      })
      .join("");
  } else {
    el.integrityLogList.hidden = true;
    el.integrityLogList.innerHTML = "";
  }
}

function startQuizSession(questionsList, { mode, systemId }) {
  state.mode = mode;
  state.selectedSystemId = systemId;
  state.activeQuestions = questionsList;
  state.answers = {};
  state.currentIndex = 0;
  state.confirmUnanswered = false;
  state.reviewFilter = "all";

  showAlert(el.setupAlert, "info", "");
  showAlert(el.actionAlert, "info", "");
  setPhase("active");
  resetProctor(mode === "exam");
  startTimer();
  renderActiveQuestion();
}

async function submitQuiz(options = {}) {
  const autoSubmittedByTimeout = Boolean(options && options.autoSubmittedByTimeout);
  const autoSubmittedByViolation = Boolean(options && options.autoSubmittedByViolation);
  const total = state.activeQuestions.length;
  const unansweredIndices = state.activeQuestions
    .map((q, i) => (state.answers[q.id] === undefined ? i + 1 : null))
    .filter(Boolean);

  // Validation: nhắc nếu còn câu chưa chọn (hết 60p hoặc vi phạm 3/3 thì tự nộp ngay)
  if (!autoSubmittedByTimeout && !autoSubmittedByViolation && unansweredIndices.length > 0 && !state.confirmUnanswered) {
    state.confirmUnanswered = true;
    showAlert(
      el.actionAlert,
      "error",
      `Bạn còn ${unansweredIndices.length} câu chưa chọn đáp án (câu ${unansweredIndices.slice(0, 6).join(", ")}${unansweredIndices.length > 6 ? "..." : ""}). Hãy chọn nốt hoặc bấm "Nộp bài & Chấm điểm" thêm lần nữa để nộp ngay.`
    );
    return;
  }

  stopTimer();
  deactivateProctor();

  let correctCount = 0;
  const wrongQuestions = [];
  state.activeQuestions.forEach((q) => {
    if (state.answers[q.id] === q.correctIndex) {
      correctCount += 1;
    } else {
      wrongQuestions.push(q);
    }
  });

  const score = total ? Math.round((correctCount / total) * 100) : 0;
  const nowIso = new Date().toISOString();
  const isFlagged = Boolean(state.proctor.flagged || autoSubmittedByViolation);

  state.lastResult = {
    score,
    correctCount,
    total,
    elapsedSeconds: state.elapsedSeconds,
    wrongQuestions,
    flagged: isFlagged,
    autoSubmittedByViolation,
    autoSubmittedByTimeout,
  };

  setPhase("result");
  renderResultScreen();
  persistIntegrityLogAndNotification(state.lastResult);

  // Lưu lượt làm bài vào Mock API (POST /quizAttempts)
  el.btnSubmitQuiz.disabled = true;
  showAlert(el.resultSaveAlert, "info", "Đang lưu kết quả bài làm vào hệ thống...");

  try {
    const newAttempt = await api.create("quizAttempts", {
      id: `att-${Date.now()}`,
      userId: state.user.id,
      systemId: state.selectedSystemId,
      mode: state.mode,
      elapsedSeconds: state.elapsedSeconds,
      score,
      correctCount,
      totalQuestions: total,
      status: isFlagged ? "flagged" : "completed",
      flagged: isFlagged,
      violationCount: state.mode === "exam" ? state.proctor.violationCount : 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    state.attempts.push(newAttempt);
    updateHeaderStats();
    renderAttemptHistory();
    showAlert(
      el.resultSaveAlert,
      isFlagged ? "error" : "success",
      autoSubmittedByViolation
        ? `Bài thi thử bị hủy kết quả (flagged = true) và tự động nộp do thoát trang quá ${MAX_VIOLATIONS} lần quy định.`
        : autoSubmittedByTimeout
        ? `Hết thời gian 60 phút! Hệ thống đã tự động nộp bài và lưu kết quả (${score}% · ${correctCount}/${total} câu đúng).`
        : `Đã lưu kết quả (${score}% · ${correctCount}/${total} câu đúng) vào lịch sử học tập.`
    );
  } catch (err) {
    showAlert(
      el.resultSaveAlert,
      "error",
      `Chấm điểm xong nhưng không thể lưu lên Mock API: ${err.message}`
    );
  } finally {
    el.btnSubmitQuiz.disabled = false;
  }
}

function renderResultScreen() {
  const res = state.lastResult;
  if (!res) return;

  el.resultScorePercent.textContent = `${res.score}%`;
  el.resultScoreRing.className = res.flagged
    ? "result-score-ring is-danger"
    : res.score >= 80
    ? "result-score-ring"
    : res.score >= 50
    ? "result-score-ring is-warning"
    : "result-score-ring is-danger";

  if (res.flagged) {
    el.resultGradeBadge.className = "badge badge-danger";
    el.resultGradeBadge.textContent = "Bị hủy kết quả (Vi phạm 3/3)";
    el.resultHeadline.textContent = "Bài thi thử bị hủy kết quả do thoát trang tra cứu quá số lần quy định";
  } else if (res.score >= 85) {
    el.resultGradeBadge.className = "badge badge-success";
    el.resultGradeBadge.textContent = "Xuất sắc";
    el.resultHeadline.textContent = "Nắm rất vững kiến thức Giải phẫu!";
  } else if (res.score >= 60) {
    el.resultGradeBadge.className = "badge badge-warning";
    el.resultGradeBadge.textContent = "Khá — Cần ôn thêm";
    el.resultHeadline.textContent = "Kết quả tốt, hãy xem lại các câu sai nhé!";
  } else {
    el.resultGradeBadge.className = "badge badge-danger";
    el.resultGradeBadge.textContent = "Cần ôn tập lại";
    el.resultHeadline.textContent = "Hãy mở mô hình 3D để ôn kỹ lại các cơ quan chưa vững.";
  }

  el.resultMetrics.textContent = `Đúng ${res.correctCount} / ${res.total} câu · Thời gian: ${formatDuration(res.elapsedSeconds)} · Chế độ: ${state.mode === "practice" ? "Luyện tập" : "Thi thử (60 phút)"}`;

  const wrongCount = res.wrongQuestions.length;
  el.btnRetryWrong.hidden = wrongCount === 0;
  el.wrongCountLabel.textContent = String(wrongCount);

  renderIntegrityReport();
  renderReviewList();
  renderQuestionNav();
}

function renderReviewList() {
  const isWrongOnly = state.reviewFilter === "wrong";
  el.btnReviewAll.className = !isWrongOnly ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  el.btnReviewAll.setAttribute("aria-pressed", String(!isWrongOnly));
  el.btnReviewWrong.className = isWrongOnly ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
  el.btnReviewWrong.setAttribute("aria-pressed", String(isWrongOnly));

  const items = state.activeQuestions
    .map((q, idx) => ({ q, idx, chosen: state.answers[q.id] }))
    .filter((item) => (!isWrongOnly ? true : item.chosen !== item.q.correctIndex));

  if (!items.length) {
    el.resultReviewList.innerHTML = `
      <div class="catalog-empty-item">
        <p class="mb-0 small text-secondary">Tuyệt vời! Bạn không làm sai câu nào trong lượt này.</p>
      </div>
    `;
    return;
  }

  el.resultReviewList.innerHTML = items
    .map(({ q, idx, chosen }) => {
      const isCorrect = chosen === q.correctIndex;
      const sys = getSystemById(q.systemId);
      const chosenText =
        chosen !== undefined ? `${LETTERS[chosen]}. ${q.options[chosen]}` : "Chưa chọn đáp án";
      const correctText = `${LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}`;

      return `
        <article id="review-q-${idx}" class="review-item ${isCorrect ? "is-correct" : "is-wrong"}">
          <div class="review-item-top">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="badge ${isCorrect ? "badge-success" : "badge-danger"}">
                ${isCorrect ? "Đúng" : "Sai"} · Câu ${idx + 1}
              </span>
              <span class="badge badge-muted">${sys ? sys.name : "Giải phẫu"}</span>
              <span class="badge ${q.pool === "exam" ? "badge-foundation" : "badge-muted"}">
                ${q.pool === "exam" ? "Kiến thức nền tảng" : "Kho Luyện tập"}
              </span>
            </div>
            ${
              q.organId
                ? `<a href="${get3DModelUrl(q.organId)}" class="btn btn-outline btn-sm feedback-3d-btn">
                     <i class="bi bi-box" aria-hidden="true"></i> Xem mô hình 3D
                   </a>`
                : ""
            }
          </div>
          <p class="review-item-question">${q.question}</p>
          <p class="review-answer-line">
            <strong>Bạn chọn:</strong> <span class="${isCorrect ? "text-success" : "text-danger"} fw-semibold">${chosenText}</span>
          </p>
          ${
            !isCorrect
              ? `<p class="review-answer-line"><strong>Đáp án đúng:</strong> <span class="text-success fw-semibold">${correctText}</span></p>`
              : ""
          }
          <p class="review-explanation"><strong>Giải thích:</strong> ${q.explanation || "—"}</p>
        </article>
      `;
    })
    .join("");
}

function bindEvents() {
  // Sidebar toggle (đồng bộ TASK-12)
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

  // Highlight mode card + đồng bộ cấu hình đề Thi thử chuẩn 40 câu (Tất cả 5 hệ)
  const syncModeSetupUi = (mode) => {
    const isExam = mode === "exam";
    if (el.examBlueprintBanner) el.examBlueprintBanner.hidden = !isExam;
    if (isExam) {
      el.systemSelect.value = "all";
      el.systemSelect.disabled = true;
      el.countSelect.value = "40";
      el.countSelect.disabled = true;
    } else {
      el.systemSelect.disabled = false;
      el.countSelect.disabled = false;
      if (el.countSelect.value === "40") el.countSelect.value = "10";
    }
  };

  document.querySelectorAll('input[name="quizMode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      document.querySelectorAll(".mode-option-card").forEach((card) => {
        card.classList.toggle("is-selected", card.contains(radio) && radio.checked);
      });
      if (radio.checked) syncModeSetupUi(radio.value);
    });
  });

  // Bắt đầu làm bài
  el.setupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const mode =
      document.querySelector('input[name="quizMode"]:checked')?.value || "practice";
    const doShuffle = el.shuffleCheck.checked;
    const published = state.questions.filter((q) => q.status !== "archived");

    if (mode === "exam") {
      const examQuestions = buildExam40Questions(published, doShuffle);
      if (!examQuestions.length) {
        showAlert(el.setupAlert, "error", "Không đủ câu hỏi trong ngân hàng để tạo đề Thi thử 40 câu.");
        return;
      }
      // Mở hộp thoại xác nhận nội quy trước khi bật giám sát isExamActive = true
      state.proctor.pendingExamQuestions = examQuestions;
      if (el.examRulesModal) {
        el.examRulesModal.hidden = false;
        el.btnConfirmStartExam?.focus();
      } else {
        startQuizSession(examQuestions, { mode: "exam", systemId: "all" });
      }
      return;
    }

    // Chế độ Luyện tập: lấy từ kho Luyện tập (pool !== "exam")
    const systemId = el.systemSelect.value;
    const countVal = el.countSelect.value;

    let pool = published.filter((q) => q.pool !== "exam");
    if (systemId !== "all") {
      pool = pool.filter((q) => q.systemId === systemId);
    }

    if (!pool.length) {
      showAlert(
        el.setupAlert,
        "error",
        "Hệ cơ quan này hiện chưa có câu hỏi nào trong ngân hàng. Vui lòng chọn hệ khác hoặc 'Tất cả hệ cơ quan'."
      );
      return;
    }

    if (doShuffle) pool = shuffleArray(pool);
    if (countVal !== "all") {
      const limit = Number(countVal);
      if (Number.isFinite(limit) && limit > 0) {
        pool = pool.slice(0, limit);
      }
    }

    const prepared = pool.map(shuffleQuestionOptions);
    startQuizSession(prepared, { mode: "practice", systemId });
  });

  // Điều hướng câu hỏi
  el.btnPrevQ.addEventListener("click", () => {
    if (state.currentIndex > 0) {
      state.currentIndex -= 1;
      state.confirmUnanswered = false;
      showAlert(el.actionAlert, "info", "");
      renderActiveQuestion();
    }
  });

  el.btnNextQ.addEventListener("click", () => {
    if (state.currentIndex < state.activeQuestions.length - 1) {
      state.currentIndex += 1;
      state.confirmUnanswered = false;
      showAlert(el.actionAlert, "info", "");
      renderActiveQuestion();
    }
  });

  el.btnSubmitQuiz.addEventListener("click", () => submitQuiz());

  el.btnQuitQuiz.addEventListener("click", () => {
    stopTimer();
    deactivateProctor();
    setPhase("setup");
  });

  // Modal xác nhận nội quy Thi thử & Modal cảnh báo vi phạm
  el.btnCancelExamRules?.addEventListener("click", () => {
    state.proctor.pendingExamQuestions = null;
    if (el.examRulesModal) el.examRulesModal.hidden = true;
  });

  el.btnConfirmStartExam?.addEventListener("click", () => {
    const qs = state.proctor.pendingExamQuestions;
    state.proctor.pendingExamQuestions = null;
    if (el.examRulesModal) el.examRulesModal.hidden = true;
    if (qs && qs.length) {
      startQuizSession(qs, { mode: "exam", systemId: "all" });
    }
  });

  el.btnDismissWarning?.addEventListener("click", () => {
    if (el.proctorWarningModal) el.proctorWarningModal.hidden = true;
  });

  // Giám sát rời tab / rời cửa sổ (chống đếm trùng 1.5s)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      handleLeaveExam("visibility");
    } else {
      handleReturnToExam();
    }
  });

  window.addEventListener("blur", () => {
    handleLeaveExam("blur");
  });

  window.addEventListener("focus", () => {
    handleReturnToExam();
  });

  // Chặn thao tác hỗ trợ tra cứu nhanh (copy, cut, chuột phải) trong vùng bài thi
  const blockCheatingAction = (e, label) => {
    if (!state.proctor.isExamActive) return;
    e.preventDefault();
    showAlert(
      el.actionAlert,
      "error",
      `Chế độ giám sát Thi thử đã vô hiệu hóa thao tác ${label} để đảm bảo tính trung thực.`
    );
  };

  el.activeCard?.addEventListener("copy", (e) => blockCheatingAction(e, "sao chép (Copy)"));
  el.activeCard?.addEventListener("cut", (e) => blockCheatingAction(e, "cắt nội dung (Cut)"));
  el.activeCard?.addEventListener("contextmenu", (e) => blockCheatingAction(e, "chuột phải"));

  // Màn hình kết quả
  el.btnNewQuiz.addEventListener("click", () => {
    stopTimer();
    setPhase("setup");
  });

  el.btnRetryWrong.addEventListener("click", () => {
    const wrong = state.lastResult?.wrongQuestions || [];
    if (!wrong.length) return;
    startQuizSession(shuffleArray(wrong), {
      mode: "practice",
      systemId: state.selectedSystemId,
    });
  });

  el.btnReviewAll.addEventListener("click", () => {
    state.reviewFilter = "all";
    renderReviewList();
  });

  el.btnReviewWrong.addEventListener("click", () => {
    state.reviewFilter = "wrong";
    renderReviewList();
  });

  // Phím tắt 1-4 & mũi tên trái/phải + chặn phím tắt tra cứu khi đang Thi thử
  document.addEventListener("keydown", (e) => {
    if (state.proctor.isExamActive) {
      const k = (e.key || "").toLowerCase();
      const blockedShortcut =
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && (k === "c" || k === "t" || k === "n")) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "i" || k === "j" || k === "c"));
      if (blockedShortcut) {
        e.preventDefault();
        showAlert(
          el.actionAlert,
          "error",
          `Phím tắt ${e.key === "F12" ? "F12" : "tra cứu/sao chép"} đã bị khóa trong lúc Thi thử.`
        );
        return;
      }
    }

    if (state.phase !== "active") return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    if (e.key >= "1" && e.key <= "4") {
      selectOption(Number(e.key) - 1);
    } else if (e.key === "ArrowLeft" && state.currentIndex > 0) {
      state.currentIndex -= 1;
      renderActiveQuestion();
    } else if (
      e.key === "ArrowRight" &&
      state.currentIndex < state.activeQuestions.length - 1
    ) {
      state.currentIndex += 1;
      renderActiveQuestion();
    }
  });
}

async function loadAllData() {
  showPageState("loading", "Đang tải ngân hàng câu hỏi & lịch sử làm bài từ Mock API...");
  try {
    const [systems, organs, questions, attempts] = await Promise.all([
      api.list("bodySystems"),
      api.list("organs"),
      api.list("quizQuestions"),
      api.list("quizAttempts"),
    ]);

    state.systems = systems || [];
    state.organs = organs || [];
    state.questions = questions || [];
    state.attempts = attempts || [];

    if (!state.questions.length) {
      showPageState("empty", "Chưa có câu hỏi trắc nghiệm nào trong db.json.");
      return;
    }

    el.pageState.hidden = true;
    el.workspace.hidden = false;

    populateSystemSelect();

    // Hỗ trợ query ?systemId=sys-circulatory
    const params = new URLSearchParams(window.location.search);
    const qSys = params.get("systemId");
    if (qSys && state.systems.some((s) => s.id === qSys)) {
      el.systemSelect.value = qSys;
    }

    updateHeaderStats();
    renderAttemptHistory();
    setPhase("setup");
  } catch (err) {
    showPageState(
      "error",
      `Không thể tải dữ liệu trắc nghiệm: ${err.message}`
    );
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  state.user = resolveActiveUser();
  bindEvents();
  await loadAllData();
});
