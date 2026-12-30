/**
 * AnatomAR — Thẻ ghi nhớ (pages/student-flashcards.html, TASK-11)
 * R: lật thẻ ôn kiến thức giải phẫu (chuẩn ĐH Y Hà Nội); đánh dấu Đã thuộc / Cần ôn lại.
 * Ghi tiến độ vào memorizedMarkers: { id, userId, flashcardId, organId, systemId, status: 'memorized'|'review', createdAt }
 */
import { buildStudyOrgans, textbook } from "./system-atlas.js";
import { studyCards } from "./study-cards.js";
import { api } from "../api.js";
import { renderState } from "../main.js";
import { getCurrentUser } from "./auth.js";

const $ = (id) => document.getElementById(id);

const state = {
  user: null,
  cards: [],
  systems: new Map(),
  organs: new Map(),
  markers: new Map(), // flashcardId (hoặc organId cũ) -> marker
  filterSystem: "all",
  filterOrgan: "all",
  saving: false,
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

function cardMarkerKey(card) {
  return card.id;
}

function getCardMarker(card) {
  return state.markers.get(card.id) || null;
}

function cardStatus(card) {
  const marker = getCardMarker(card);
  if (!marker) return "new";
  return marker.status === "review" ? "review" : "known";
}

function filteredCards() {
  const deck = state.cards.filter((card) => {
    if (state.filterSystem !== "all" && card.systemId !== state.filterSystem) return false;
    if (state.filterOrgan !== "all" && card.organId !== state.filterOrgan) return false;
    if (state.filterStatus === "priority") return cardStatus(card) !== "known";
    if (state.filterStatus !== "all" && cardStatus(card) !== state.filterStatus) return false;
    return true;
  });
  if (state.filterStatus === "priority") {
    deck.sort((a, b) => Number(cardStatus(b) === "review") - Number(cardStatus(a) === "review"));
  }
  return deck;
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
    `Toàn bộ · Đã thuộc ${known}/${total} thẻ · Cần ôn lại ${review} · Chưa học ${total - known - review}`;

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

  const diagram = "./student-system-view.html?" + new URLSearchParams({ system: card.systemId, organ: card.organId });
  $("fc-context").innerHTML = `
    <a href="${esc(diagram)}">Xem ${esc(organ.name)} trên sơ đồ</a>
    ${organ.lesson ? `<a href="${textbook}#page=${organ.page + 4}" target="_blank" rel="noopener noreferrer">Giải phẫu người · Bài ${organ.lesson} · tr. ${organ.page}</a>` : ""}
  `;
  $("fc-front").innerHTML = `
    <span class="fc-face-kicker">
      ${system ? `<span class="color-swatch" style="background: ${esc(system.color)};" aria-hidden="true"></span>${esc(system.name)}` : "Thẻ ghi nhớ"}
    </span>
    ${card.topic ? `<span class="fc-topic-badge">${esc(card.topic)}</span>` : ""}
    <span class="fc-face-title">${esc(card.front)}</span>
    <span class="fc-face-hint"><i class="bi bi-hand-index-thumb" aria-hidden="true"></i> Bấm để lật xem chi tiết</span>
  `;
  $("fc-back").innerHTML = `
    <span class="fc-face-kicker">Chi tiết giải phẫu</span>
    <p class="fc-back-text">${esc(card.back)}</p>
    ${card.clinicalNote ? `<p class="fc-clinical-note"><i class="bi bi-hospital" aria-hidden="true"></i> <strong>Lâm sàng:</strong> ${esc(card.clinicalNote)}</p>` : ""}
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

function shuffleDeck() {
  for (let i = state.cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.cards[i], state.cards[j]] = [state.cards[j], state.cards[i]];
  }
  state.index = 0;
  renderCard();
}

async function markStatus(nextStatus) {
  const deck = filteredCards();
  const card = deck[state.index];
  if (!card || state.saving) return;
  state.saving = true;
  $("fc-state").hidden = true;

  const markerKey = cardMarkerKey(card);
  const existing = getCardMarker(card);
  const current = cardStatus(card);
  const advance = nextStatus !== current;

  try {
    if (existing && current === nextStatus) {
      await api.remove("memorizedMarkers", existing.id);
      state.markers.delete(markerKey);
    } else if (existing) {
      const updated = await api.update("memorizedMarkers", existing.id, {
        status: nextStatus === "review" ? "review" : "memorized",
      });
      state.markers.set(markerKey, updated);
    } else {
      const created = await api.create("memorizedMarkers", {
        userId: state.user.id,
        flashcardId: card.id,
        organId: card.organId,
        systemId: card.systemId,
        status: nextStatus === "review" ? "review" : "memorized",
      });
      state.markers.set(markerKey, created);
    }
  } catch (error) {
    renderState($("fc-state"), "error", error.message || "Không thể lưu trạng thái thẻ.");
    $("fc-state").hidden = false;
    return;
  } finally {
    state.saving = false;
  }

  renderStats();
  if (state.filterStatus === "priority") {
    const remaining = filteredCards();
    const next = deck[(deck.indexOf(card) + 1) % deck.length];
    state.index = Math.max(0, remaining.findIndex(c => c.id === next.id));
    renderCard();
    return;
  }
  if (filteredCards()[state.index]?.id !== card.id) {
    renderCard();
    return;
  }
  if (advance && cardStatus(card) !== "new" && state.filterStatus === "all") {
    step(1);
  } else {
    renderCard();
  }
}

function bindEvents() {
  $("fc-status-filter").add(new Option("Ưu tiên ôn lại, sau đó học thẻ mới", "priority"));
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
  $("fc-shuffle")?.addEventListener("click", shuffleDeck);
  $("fc-prev").addEventListener("click", () => step(-1));
  $("fc-next").addEventListener("click", () => step(1));
  $("fc-mark-known").addEventListener("click", () => markStatus("known"));
  $("fc-mark-review").addEventListener("click", () => markStatus("review"));

  $("fc-system-filter").addEventListener("change", (event) => {
    state.filterSystem = event.target.value;
    state.filterOrgan = "all";
    renderOrganFilter();
    state.index = 0;
    renderCard();
  });
  $("fc-organ-filter").addEventListener("change", (event) => {
    state.filterOrgan = event.target.value;
    state.index = 0;
    renderCard();
  });
  $("fc-status-filter").addEventListener("change", (event) => {
    state.filterStatus = event.target.value;
    state.index = 0;
    renderCard();
  });
}

function renderOrganFilter() {
  const select = $("fc-organ-filter");
  select.replaceChildren(new Option("Tất cả cơ quan", "all"));
  const counts = new Map();
  for (const card of state.cards) {
    if (state.filterSystem !== "all" && card.systemId !== state.filterSystem) continue;
    counts.set(card.organId, (counts.get(card.organId) || 0) + 1);
  }
  for (const [id, count] of counts) {
    select.add(new Option(`${state.organs.get(id).name} (${count})`, id));
  }
  select.value = state.filterOrgan;
}

function renderSystemFilter(systems) {
  const select = $("fc-system-filter");
  select.replaceChildren(new Option("Tất cả các hệ", "all"));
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

    const active = systems.filter(s => s.status !== "archived");
    state.systems = new Map(active.map(s => [s.id, s]));
    const atlas = buildStudyOrgans(organs).filter(o => state.systems.has(o.systemId));
    state.organs = new Map(atlas.map(o => [o.id, o]));
    state.cards = studyCards(cards, atlas);
    state.markers = new Map(
      (Array.isArray(markers) ? markers : []).map((m) => [m.flashcardId || m.organId, m])
    );

    const requested = new URLSearchParams(location.search).get("organ");
    const match = state.cards.find(c => c.organId === requested);
    state.filterSystem = match?.systemId ?? "all";
    state.filterOrgan = match?.organId ?? "all";
    renderSystemFilter(active);
    $("fc-system-filter").value = state.filterSystem;
    renderOrganFilter();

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
