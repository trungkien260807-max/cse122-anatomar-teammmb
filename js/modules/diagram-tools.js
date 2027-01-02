const el = id => document.getElementById(id);
const wrap = el("diagram-wrap");
const button = key => el("map-" + key);
const message = button("message");
const next = button("next");
const chips = el("organ-chips");
const detail = el("organ-detail-body").closest("section");
let svg, pins = [], organs = [], quiz = null;
let zoom = 1, x = 0, y = 0;
const enabled = key => button(key).getAttribute("aria-pressed") === "true";
const labels = () => !quiz && enabled("label");

function view(scale, fx = .5, fy = .5) {
  if (!svg) return;
  const s = Math.min(4, Math.max(1, scale));
  x = Math.max(0, Math.min(300 - 300/s, x + 300*fx*(1/zoom - 1/s)));
  y = Math.max(0, Math.min(400 - 400/s, y + 400*fy*(1/zoom - 1/s)));
  zoom = s;
  svg.setAttribute("viewBox", [x,y,300/s,400/s].join(" "));
  svg.classList.toggle("zoomed", s > 1);
  button("reset").textContent = Math.round(s*100) + "%";
  button("minus").disabled = s === 1;
  button("plus").disabled = s === 4;
  el("organ-tooltip").hidden = true;
}

function gestures() {
  let drag, moved = false;
  svg.addEventListener("wheel", e => {
    if (e.ctrlKey || (zoom === 1 && e.deltaY > 0)) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    view(zoom * (e.deltaY < 0 ? 1.25 : .8), (e.clientX-r.left)/r.width, (e.clientY-r.top)/r.height);
  }, { passive:false });
  svg.onpointerdown = e => {
    moved = false;
    if (zoom > 1 && e.isPrimary && e.button === 0) drag = { id:e.pointerId, left:e.clientX, top:e.clientY, x, y };
  };
  svg.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX-drag.left, dy = e.clientY-drag.top;
    if (!moved && Math.hypot(dx,dy)<5) return;
    moved = true;
    svg.setPointerCapture(e.pointerId);
    const ratio = 300 / (svg.getBoundingClientRect().width * zoom);
    x = drag.x - dx*ratio;
    y = drag.y - dy*ratio;
    view(zoom);
  };
  svg.onpointerup = svg.onpointercancel = () => { drag = null; };
  svg.addEventListener("click", e => {
    if (moved && e.detail) e.stopPropagation();
  }, true);
}

function paint(progress) {
  for (const pin of pins) {
    const p = progress.get(pin.dataset.organId);
    const color = p?.review ? "#c42c40" : p?.known === p?.total && p?.total ? "#12804c" : p?.known ? "#bd7900" : "#64748b";
    pin.style.setProperty("--study", color);
  }
}

function announce(text) {
  message.textContent = text;
  message.hidden = !text;
}

function sync() {
  chips.hidden = !labels();
  detail.hidden = !labels();
  el("organ-tooltip").hidden = true;
  for (const key of ["focus","color","label"]) button(key).disabled = !!quiz;
  wrap.classList.toggle("isolated", !quiz && enabled("focus"));
  wrap.classList.toggle("colored", !quiz && enabled("color"));
  wrap.classList.toggle("testing", !!quiz);
  pins.forEach((pin,i) => {
    pin.setAttribute("aria-label", labels() ? pin.dataset.label : "Điểm " + (i+1));
    if (quiz) pin.removeAttribute("aria-pressed");
    else pin.setAttribute("aria-pressed", String(pin.dataset.organId === chips.querySelector('[aria-pressed="true"]')?.dataset.organId));
  });
  if (!quiz) announce(enabled("color") ? "Xanh lá: đã thuộc · Vàng: đang học · Đỏ: cần ôn · Xám: chưa học" : "");
}

function clearMarks() {
  pins.forEach(p => p.classList.remove("right","wrong"));
}

function stop() {
  if (!quiz) return;
  quiz = null;
  next.hidden = true;
  button("test").textContent = "Tự kiểm tra";
  clearMarks();
  sync();
}

function question() {
  clearMarks();
  view(1);
  next.hidden = true;
  quiz.solved = quiz.missed = false;
  const target = quiz.items[quiz.index];
  announce("Câu " + (quiz.index+1) + "/" + organs.length + " · Hãy chọn " + target.name);
}

function answer(pin) {
  if (!quiz) return false;
  if (quiz.solved) return true;
  const target = quiz.items[quiz.index];
  if (target.id !== pin.dataset.organId) {
    quiz.missed = true;
    pin.classList.add("wrong");
    announce("Chưa đúng. Thử lại: " + target.name + " · Gợi ý: " + target.region);
    return true;
  }
  pin.classList.add("right");
  quiz.solved = true;
  if (!quiz.missed) quiz.score++;
  const end = ++quiz.index === organs.length;
  announce("Đúng! " + target.name + " · Đúng ngay lần đầu: " + quiz.score + "/" + (end ? organs.length : quiz.index));
  next.textContent = end ? "Hoàn tất" : "Câu tiếp";
  next.hidden = false;
  return true;
}

next.onclick = () => quiz.index === organs.length ? stop() : question();
button("test").onclick = () => {
  if (quiz) return stop();
  const items = [...organs];
  for (let i = items.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  quiz = { items, index:0, score:0 };
  button("test").textContent = "Dừng";
  sync();
  question();
};
for (const key of ["focus","color","label"]) {
  button(key).onclick = () => {
    button(key).setAttribute("aria-pressed", String(!enabled(key)));
    sync();
  };
}
button("minus").onclick = () => view(zoom/1.25);
button("plus").onclick = () => view(zoom*1.25);
button("reset").onclick = () => view(1);
button("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await wrap.requestFullscreen();
  } catch {
    wrap.classList.toggle("expanded");
  }
};
document.addEventListener("keydown", e => {
  if (e.key === "Escape") wrap.classList.remove("expanded");
});

function attach(items, progress) {
  svg = el("ssv-svg");
  pins = [...svg.querySelectorAll(".svg-hotspot")];
  organs = items.filter(o => o.position);
  pins.forEach(pin => pin.dataset.label = pin.getAttribute("aria-label"));
  button("test").disabled = !pins.length;
  view(1);
  gestures();
  paint(progress);
  sync();
}

export const diagram = { attach, stop, labels, answer, paint };
