// HYROX segments (runs + stations)
const HYROX_ORDER = [
  'Run 1K (1)', 'SkiErg 1K', 'Sled Push', 'Run 1K (2)', 'Sled Pull', 'Run 1K (3)',
  'Burpee Broad Jumps', 'Run 1K (4)', 'Row 1K', 'Run 1K (5)',
  'Farmer’s Carry', 'Run 1K (6)', 'Sandbag Lunges', 'Run 1K (7)', 'Wall Balls', 'Run 1K (8)'
];

// DOM
const $ = (sel) => document.querySelector(sel);
const setup = $("#setup");
const flow = $("#flow");
const summary = $("#summary");
const startBtn = $("#startBtn");
const segmentStart = $("#segmentStart");
const segmentDone = $("#segmentDone");
const cancelBtn = $("#cancelBtn");
const segmentTitle = $("#segmentTitle");
const segmentSubtitle = $("#segmentSubtitle");
const clock = $("#clock");
const progressText = $("#progressText");
const progressFill = $("#progressFill");
const splitsPreview = $("#splitsPreview");
const labelInput = $("#labelInput");

const sumLabel = $("#sumLabel");
const sumTotal = $("#sumTotal");
const splitsList = $("#splitsList");
const saveLocal = $("#saveLocal");
const exportCsv = $("#exportCsv");
const newSession = $("#newSession");

const historyList = $("#historyList");
const clearHistory = $("#clearHistory");

let idx = 0;
let running = false;
let tickInterval = null;
let startMs = null;
let splits = [];

function mmss(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updateClock() {
  if (!running || startMs == null) return;
  const elapsed = Math.round((Date.now() - startMs)/1000);
  clock.textContent = mmss(elapsed);
}

function renderProgress() {
  const total = HYROX_ORDER.length;
  const pos = Math.min(idx+1, total);
  progressText.textContent = `Segment ${pos} / ${total}`;
  progressFill.style.width = `${(idx / total) * 100}%`;
}

function renderCurrentSegment() {
  segmentTitle.textContent = HYROX_ORDER[idx] || "Complete";
  segmentSubtitle.textContent = (idx < HYROX_ORDER.length) ? "Press Start, then Done when you finish this segment." : "";
  renderProgress();
  clock.textContent = "00:00";
  segmentStart.disabled = running || (idx >= HYROX_ORDER.length);
  segmentDone.disabled = !running || (idx >= HYROX_ORDER.length);
}

function renderSplitsPreview() {
  if (!splits.length) { splitsPreview.innerHTML = ""; return; }
  const rows = splits.map((s, i) => `<div class="splits-row"><span>${HYROX_ORDER[s.order_index]}</span><span>${mmss(s.seconds)}</span></div>`).join("");
  splitsPreview.innerHTML = `<h3>Recorded so far</h3>${rows}`;
}

function gotoFlow() {
  setup.classList.add("hidden");
  summary.classList.add("hidden");
  flow.classList.remove("hidden");
  idx = 0;
  running = false;
  splits = [];
  if (tickInterval) clearInterval(tickInterval);
  tickInterval = setInterval(updateClock, 250);
  renderCurrentSegment();
  renderSplitsPreview();
}

function gotoSummary() {
  if (tickInterval) clearInterval(tickInterval);
  flow.classList.add("hidden");
  summary.classList.remove("hidden");
  const label = labelInput.value.trim();
  sumLabel.textContent = label ? label : "Session";
  const total = splits.reduce((a,b) => a + b.seconds, 0);
  sumTotal.textContent = mmss(total);
  splitsList.innerHTML = splits.map(s => (
    `<div class="splits-row"><span>${HYROX_ORDER[s.order_index]}</span><span>${mmss(s.seconds)}</span></div>`
  )).join("");
  renderHistory();
}

startBtn.addEventListener("click", gotoFlow);

segmentStart.addEventListener("click", () => {
  startMs = Date.now();
  running = true;
  renderCurrentSegment();
});

segmentDone.addEventListener("click", () => {
  if (!running || startMs == null) return;
  const seconds = Math.round((Date.now() - startMs)/1000);
  splits.push({ order_index: idx, seconds });
  running = false;
  startMs = null;
  idx += 1;
  renderSplitsPreview();
  if (idx >= HYROX_ORDER.length) {
    gotoSummary();
  } else {
    renderCurrentSegment();
  }
});

cancelBtn.addEventListener("click", () => {
  if (confirm("Cancel this session?")) {
    if (tickInterval) clearInterval(tickInterval);
    flow.classList.add("hidden");
    summary.classList.add("hidden");
    setup.classList.remove("hidden");
  }
});

newSession.addEventListener("click", () => {
  setup.classList.remove("hidden");
  summary.classList.add("hidden");
  flow.classList.add("hidden");
});

saveLocal.addEventListener("click", () => {
  const label = labelInput.value.trim() || "Session";
  const total = splits.reduce((a,b)=>a+b.seconds,0);
  const payload = {
    id: crypto.randomUUID(),
    label,
    createdAt: new Date().toISOString(),
    total,
    splits: splits.map(s => ({
      station: HYROX_ORDER[s.order_index],
      seconds: s.seconds,
      order_index: s.order_index
    }))
  };
  const store = JSON.parse(localStorage.getItem("hyroxWorkouts") || "[]");
  store.unshift(payload);
  localStorage.setItem("hyroxWorkouts", JSON.stringify(store));
  alert("Saved to your browser.");
  renderHistory();
});

exportCsv.addEventListener("click", () => {
  const label = (labelInput.value.trim() || "Session").replace(/,/g," ");
  const lines = ["label,created_at,total_seconds,segment,seconds"];
  const created = new Date().toISOString();
  const total = splits.reduce((a,b)=>a+b.seconds,0);
  splits.forEach(s => {
    const seg = HYROX_ORDER[s.order_index].replace(/,/g," ");
    lines.push(`${label},${created},${total},${seg},${s.seconds}`);
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hyrox_splits_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

function renderHistory() {
  const store = JSON.parse(localStorage.getItem("hyroxWorkouts") || "[]");
  if (!store.length) { historyList.innerHTML = "<p class='muted'>No workouts saved yet.</p>"; return; }
  historyList.innerHTML = store.map(w => {
    const d = new Date(w.createdAt);
    const total = mmss(w.total);
    return `<div class="hist-card">
      <div class="hist-title">${w.label} — ${d.toLocaleString()}</div>
      <div>Total: <b>${total}</b></div>
      <details>
        <summary>View splits</summary>
        ${w.splits.map(s=>`<div class="splits-row"><span>${s.station}</span><span>${mmss(s.seconds)}</span></div>`).join("")}
      </details>
    </div>`;
  }).join("");
}

clearHistory.addEventListener("click", () => {
  if (confirm("Clear all saved workouts from this browser?")) {
    localStorage.removeItem("hyroxWorkouts");
    renderHistory();
  }
});

// Initial render
renderHistory();
