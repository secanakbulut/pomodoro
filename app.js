// pomodoro timer, first pass. just the countdown and the ring for now.

const RING_CIRCUMFERENCE = 2 * Math.PI * 100; // r=100

const els = {
  time: document.getElementById('timeDisplay'),
  phase: document.getElementById('phaseLabel'),
  cycle: document.getElementById('cycleInfo'),
  ring: document.getElementById('ringProgress'),
  start: document.getElementById('startBtn'),
  pause: document.getElementById('pauseBtn'),
  reset: document.getElementById('resetBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  dialog: document.getElementById('settingsDialog'),
  closeSettings: document.getElementById('closeSettings'),
  workMin: document.getElementById('workMin'),
  breakMin: document.getElementById('breakMin'),
};

els.ring.style.strokeDasharray = RING_CIRCUMFERENCE;

const defaultSettings = { workMin: 25, breakMin: 5 };
let settings = { ...defaultSettings };

let phase = 'work';
let total = settings.workMin * 60;
let remaining = total;
let cycle = 1;
let running = false;
let tickHandle = null;
let lastTick = 0;

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function paint() {
  els.time.textContent = fmt(Math.max(0, Math.ceil(remaining)));
  els.phase.textContent = phase;
  els.cycle.textContent = `cycle ${cycle}`;
  const pct = total > 0 ? remaining / total : 0;
  els.ring.style.strokeDashoffset = (1 - pct) * RING_CIRCUMFERENCE;
  document.title = `${fmt(Math.max(0, Math.ceil(remaining)))} ${phase} - pomodoro`;
}

function startTimer() {
  if (running) return;
  running = true;
  els.start.disabled = true;
  els.pause.disabled = false;
  lastTick = performance.now();
  tickHandle = requestAnimationFrame(tick);
}

function pauseTimer() {
  running = false;
  els.start.disabled = false;
  els.pause.disabled = true;
  if (tickHandle) cancelAnimationFrame(tickHandle);
}

function resetTimer() {
  pauseTimer();
  phase = 'work';
  cycle = 1;
  total = settings.workMin * 60;
  remaining = total;
  paint();
}

function tick(now) {
  if (!running) return;
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  remaining -= dt;
  if (remaining <= 0) {
    // phase switching comes next commit
    pauseTimer();
    remaining = 0;
    paint();
    return;
  }
  paint();
  tickHandle = requestAnimationFrame(tick);
}

function openSettings() {
  els.workMin.value = settings.workMin;
  els.breakMin.value = settings.breakMin;
  els.dialog.classList.remove('hidden');
}

function closeSettings() {
  const w = parseInt(els.workMin.value, 10);
  const b = parseInt(els.breakMin.value, 10);
  if (w >= 1 && w <= 180) settings.workMin = w;
  if (b >= 1 && b <= 60) settings.breakMin = b;
  els.dialog.classList.add('hidden');
  if (!running) {
    total = settings.workMin * 60;
    remaining = total;
    paint();
  }
}

els.start.addEventListener('click', startTimer);
els.pause.addEventListener('click', pauseTimer);
els.reset.addEventListener('click', resetTimer);
els.settingsBtn.addEventListener('click', openSettings);
els.closeSettings.addEventListener('click', closeSettings);

paint();
