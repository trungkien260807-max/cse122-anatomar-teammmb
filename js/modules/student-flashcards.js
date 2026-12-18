/**
 * AnatomAR — Thẻ ghi nhớ (pages/student-flashcards.html, TASK-11)
 * R: lật thẻ ôn tên/vị trí/chức năng cơ quan; đánh dấu Đã thuộc / Cần ôn lại.
 * Ghi tiến độ vào memorizedMarkers: { id, userId, organId, systemId, status: 'memorized'|'review', createdAt }
 */
import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";
import { readNotifPrefs } from "./account-settings.js";

const $ = (id) => document.getElementById(id);

const state = {
  user: null,
  cards: [],
  systems: new Map(),
  organs: new Map(),
  markers: new Map(), // organId -> marker
  filterSystem: "all",
  filterStatus: "all",
  index: 0,
  flipped: false,
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cardStatus(card) {
  const marker = state.markers.get(card.organId);
  if (!marker) return "new";
  return marker.status === "review" ? "review" : "known";
}

function filteredCards() {
  return state.cards.filter((card) => {
    if (state.filterSystem !== "all" && card.systemId !== state.filterSystem) return false;
    if (state.filterStatus !== "all" && cardStatus(card) !== state.filterStatus) return false;
    return true;
  });
}

function renderUserPill(user) {
  const pill = document.querySelector(".admin-user-pill");
  if (!pill || !user) return;
  pill.innerHTML = `
    <i class="bi bi-mortarboard" aria-hidden="true"></i>
    Sinh viên · ${esc(user.fullName || user.email)}
    <span class="api-dot is-online" title="API cục bộ sẵn sàng (chế độ dự phòng)" aria-label="Trạng thái API: trực tuyến"></span>
  `;
}

function renderStats() {
  let known = 0;
  let review = 0;
  for (const card of state.cards) {
    const s = cardStatus(card);
    if (s === "known") known += 1;
    if (s === "review") review += 1;
  }
  const total = state.cards.length;
  $("fc-stats").textContent =
    `Đã thuộc ${known}/${total} thẻ · Cần ôn lại ${review} · Chưa học ${total - known - review}`;

  const percent = total > 0 ? Math.round((known / total) * 100) : 0;
  const track = $("fc-progress");
  track.setAttribute("aria-valuenow", String(percent));
  track.setAttribute("aria-valuetext", `${known} trên ${total} thẻ đã thuộc (${percent}%)`);
  track.querySelector(".progress-fill").style.width = `${percent}%`;
}

function renderCard() {
  const deck = filteredCards();
  const empty = $("fc-empty");
  const area = $("fc-card-area");

  if (deck.length === 0) {
    empty.hidden = false;
    area.hidden = true;
    $("fc-counter").textContent = "0/0 thẻ";
    return;
  }
  empty.hidden = true;
  area.hidden = false;

  if (state.index >= deck.length) state.index = 0;
  const card = deck[state.index];
  const system = state.systems.get(card.systemId);
  const organ = state.organs.get(card.organId);
  const status = cardStatus(card);

  $("fc-counter").textContent = `Thẻ ${state.index + 1}/${deck.length}`;

  $("fc-front").innerHTML = `
    <span class="fc-face-kicker">
      ${system ? `<span class="color-swatch" style="background: ${esc(system.color)};" aria-hidden="true"></span>${esc(system.name)}` : "Thẻ ghi nhớ"}
    </span>
    <span class="fc-face-title">${esc(card.front)}</span>
    <span class="fc-face-hint"><i class="bi bi-hand-index-thumb" aria-hidden="true"></i> Bấm để lật xem chi tiết</span>
  `;
  $("fc-back").innerHTML = `
    <span class="fc-face-kicker">Chi tiết</span>
    <p class="fc-back-text">${esc(card.back)}</p>
    ${organ?.region ? `<span class="fc-face-region"><i class="bi bi-geo-alt" aria-hidden="true"></i> ${esc(organ.region)}</span>` : ""}
  `;

  setFlipped(false);

  const reviewBtn = $("fc-mark-review");
  const knownBtn = $("fc-mark-known");
  reviewBtn.setAttribute("aria-pressed", String(status === "review"));
  knownBtn.setAttribute("aria-pressed", String(status === "known"));
}

function setFlipped(flipped) {
  state.flipped = flipped;
  const card = $("fc-card");
  card.classList.toggle("is-flipped", flipped);
  card.setAttribute("aria-pressed", String(flipped));
  $("fc-front").setAttribute("aria-hidden", String(flipped));
  $("fc-back").setAttribute("aria-hidden", String(!flipped));
}

function toggleFlip() {
  setFlipped(!state.flipped);
}

function step(delta) {
  const deck = filteredCards();
  if (deck.length === 0) return;
  state.index = (state.index + delta + deck.length) % deck.length;
  renderCard();
}

async function markStatus(nextStatus) {
  const deck = filteredCards();
  const card = deck[state.index];
  if (!card) return;

  const existing = state.markers.get(card.organId);
  const current = cardStatus(card);
  const advance = nextStatus !== current;

  try {
    if (existing && current === nextStatus) {
      await api.remove("memorizedMarkers", existing.id);
      state.markers.delete(card.organId);
    } else if (existing) {
      const updated = await api.update("memorizedMarkers", existing.id, {
        status: nextStatus === "review" ? "review" : "memorized",
      });
      state.markers.set(card.organId, updated);
    } else {
      const created = await api.create("memorizedMarkers", {
        userId: state.user.id,
        organId: card.organId,
        systemId: card.systemId,
        status: nextStatus === "review" ? "review" : "memorized",
      });
      state.markers.set(card.organId, created);
    }
  } catch (error) {
    renderState($("fc-state"), "error", error.message || "Không thể lưu trạng thái thẻ.");
    $("fc-state").hidden = false;
    return;
  }

  if (advance && nextStatus === "known" && state.cards.every(c => cardStatus(c) === "known")
      && readNotifPrefs(state.user.id).learningActivity) {
    api.create("notifications", {
      userId: state.user.id, type: "progress", status: "unread",
      title: "Hoàn thành bộ thẻ ghi nhớ",
      body: `Bạn đã thuộc cả ${state.cards.length} thẻ. Hãy ôn lại để ghi nhớ lâu hơn.`,
    }).catch(() => console.warn("Không lưu được thông báo hoàn thành bộ thẻ."));
  }
  renderStats();
  if (advance && cardStatus(card) !== "new" && state.filterStatus === "all") {
    step(1);
  } else {
    renderCard();
  }
}

function bindEvents() {
  $("fc-card").addEventListener("click", toggleFlip);
  $("fc-card").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleFlip();
    } else if (event.key === "ArrowRight") {
      step(1);
    } else if (event.key === "ArrowLeft") {
      step(-1);
    }
  });
  $("fc-flip").addEventListener("click", toggleFlip);
  $("fc-prev").addEventListener("click", () => step(-1));
  $("fc-next").addEventListener("click", () => step(1));
  $("fc-mark-known").addEventListener("click", () => markStatus("known"));
  $("fc-mark-review").addEventListener("click", () => markStatus("review"));

  $("fc-system-filter").addEventListener("change", (event) => {
    state.filterSystem = event.target.value;
    state.index = 0;
    renderCard();
  });
  $("fc-status-filter").addEventListener("change", (event) => {
    state.filterStatus = event.target.value;
    state.index = 0;
    renderCard();
  });
}

function renderSystemFilter(systems) {
  const select = $("fc-system-filter");
  const usedSystemIds = new Set(state.cards.map((c) => c.systemId));
  for (const system of systems) {
    if (!usedSystemIds.has(system.id)) continue;
    const option = document.createElement("option");
    option.value = system.id;
    option.textContent = system.name;
    select.appendChild(option);
  }
}

async function loadFlashcards() {
  const user = getCurrentUser();
  const stateBox = $("fc-state");
  const content = $("fc-content");
  if (!user) return;

  state.user = user;
  renderUserPill(user);

  if (stateBox) {
    stateBox.hidden = false;
    renderState(stateBox, "loading");
  }
  if (content) content.hidden = true;

  try {
    const [cards, systems, organs, markers] = await Promise.all([
      api.list("flashcards"),
      api.list("bodySystems"),
      api.list("organs"),
      api.list("memorizedMarkers", { userId: user.id }),
    ]);

    state.cards = Array.isArray(cards) ? cards : [];
    state.systems = new Map((Array.isArray(systems) ? systems : []).map((s) => [s.id, s]));
    state.organs = new Map((Array.isArray(organs) ? organs : []).map((o) => [o.id, o]));
    state.markers = new Map(
      (Array.isArray(markers) ? markers : []).map((m) => [m.organId, m])
    );

    renderSystemFilter(Array.isArray(systems) ? systems : []);

    if (stateBox) stateBox.hidden = true;
    if (content) content.hidden = false;

    renderStats();
    renderCard();
  } catch (error) {
    if (stateBox) {
      stateBox.hidden = false;
      renderState(
        stateBox,
        "error",
        error.message || "Không thể tải bộ thẻ ghi nhớ."
      );
      stateBox.insertAdjacentHTML(
        "beforeend",
        '<button type="button" id="btn-retry-flashcards" class="btn btn-outline btn-sm">Thử lại</button>'
      );
      $("btn-retry-flashcards")?.addEventListener("click", loadFlashcards);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  loadFlashcards();
});
