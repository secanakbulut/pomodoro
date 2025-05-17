// pomodoro timer with daily/weekly stats and a productivity ratio.
// stats live in localStorage as a per-day record.

const RING_CIRCUMFERENCE = 2 * Math.PI * 100; // r=100

const els = {
  time: document.getElementById('timeDisplay'),
  phase: document.getElementById('phaseLabel'),
  cycle: document.getElementById('cycleInfo'),
  ring: document.getElementById('ringProgress'),
  start: document.getElementById('startBtn'),
  pause: document.getElementById('pauseBtn'),
  reset: document.getElementById('resetBtn'),
  interrupt: document.getElementById('interruptBtn'),
  todayPoms: document.getElementById('todayPoms'),
  weekPoms: document.getElementById('weekPoms'),
  totalPoms: document.getElementById('totalPoms'),
  streak: document.getElementById('streak'),
  todayMin: document.getElementById('todayMin'),
  weekMin: document.getElementById('weekMin'),
  ratio: document.getElementById('ratio'),
  settingsBtn: document.getElementById('settingsBtn'),
  dialog: document.getElementById('settingsDialog'),
  closeSettings: document.getElementById('closeSettings'),
  workMin: document.getElementById('workMin'),
  breakMin: document.getElementById('breakMin'),
  soundOn: document.getElementById('soundOn'),
  resetStats: document.getElementById('resetStatsBtn'),
};

els.ring.style.strokeDasharray = RING_CIRCUMFERENCE;

// ---- settings ----
const defaultSettings = { workMin: 25, breakMin: 5, soundOn: true };
let settings = loadSettings();

function loadSettings() {
  try {
    const raw = localStorage.getItem('pom_settings');
    if (!raw) return { ...defaultSettings };
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch (e) {
    return { ...defaultSettings };
  }
}

function saveSettings() {
  localStorage.setItem('pom_settings', JSON.stringify(settings));
}

// ---- stats store ----
// shape: { days: { 'YYYY-MM-DD': { poms, focusMin, breakMin, interruptions } }, total: n }
function loadStats() {
  try {
    const raw = localStorage.getItem('pom_stats');
    if (!raw) return { days: {}, total: 0 };
    const s = JSON.parse(raw);
    if (!s.days) s.days = {};
    if (typeof s.total !== 'number') s.total = 0;
    return s;
  } catch (e) {
    return { days: {}, total: 0 };
  }
}

function saveStats(s) {
  localStorage.setItem('pom_stats', JSON.stringify(s));
}

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function ensureDay(stats, key) {
  if (!stats.days[key]) {
    stats.days[key] = { poms: 0, focusMin: 0, breakMin: 0, interruptions: 0 };
  }
  return stats.days[key];
}

// monday-based week (most of europe). good enough for a personal tool.
function weekKeysFor(d = new Date()) {
  const day = d.getDay(); // 0=sun
  const offsetToMonday = (day + 6) % 7;
  const monday = new Date(d);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - offsetToMonday);
  const keys = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    keys.push(todayKey(day));
  }
  return keys;
}

function calcStreak(stats) {
  let streak = 0;
  const cursor = new Date();
  // if today has nothing yet, start counting from yesterday so a fresh morning still shows yesterday's streak
  if (!stats.days[todayKey(cursor)] || stats.days[todayKey(cursor)].poms === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const k = todayKey(cursor);
    const d = stats.days[k];
    if (d && d.poms > 0) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function calcRatio(stats) {
  let focused = 0, breaks = 0, interruptions = 0;
  for (const k of Object.keys(stats.days)) {
    const d = stats.days[k];
    focused += d.focusMin;
    breaks += d.breakMin;
    interruptions += d.interruptions || 0;
  }
  const denom = focused + breaks + interruptions;
  if (denom === 0) return null;
  return focused / denom;
}

function refreshStats() {
  const stats = loadStats();
  const today = ensureDay(stats, todayKey());
  saveStats(stats);

  const wk = weekKeysFor();
  let weekPoms = 0, weekMin = 0;
  for (const k of wk) {
    const d = stats.days[k];
    if (d) {
      weekPoms += d.poms;
      weekMin += d.focusMin;
    }
  }

  els.todayPoms.textContent = today.poms;
  els.weekPoms.textContent = weekPoms;
  els.totalPoms.textContent = stats.total;
  els.todayMin.textContent = today.focusMin;
  els.weekMin.textContent = weekMin;
  els.streak.textContent = calcStreak(stats);

  const r = calcRatio(stats);
  els.ratio.textContent = r === null ? '--' : (r * 100).toFixed(1) + '%';
}

// ---- timer state ----
let phase = 'work'; // 'work' | 'break'
let remaining = settings.workMin * 60; // seconds
let total = settings.workMin * 60;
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
  els.ring.classList.toggle('break', phase === 'break');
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
    onPhaseEnd();
    return;
  }
  paint();
  tickHandle = requestAnimationFrame(tick);
}

function onPhaseEnd() {
  // record what just finished
  const stats = loadStats();
  const day = ensureDay(stats, todayKey());
  if (phase === 'work') {
    day.poms += 1;
    day.focusMin += settings.workMin;
    stats.total += 1;
  } else {
    day.breakMin += settings.breakMin;
  }
  saveStats(stats);
  refreshStats();

  chime(phase);

  // switch phase
  if (phase === 'work') {
    phase = 'break';
    total = settings.breakMin * 60;
  } else {
    phase = 'work';
    total = settings.workMin * 60;
    cycle += 1;
  }
  remaining = total;
  paint();

  // keep going. user can pause if they want a longer break.
  lastTick = performance.now();
  tickHandle = requestAnimationFrame(tick);
}

// ---- audio chime via web audio, no asset files ----
let audioCtx = null;
function chime(endedPhase) {
  if (!settings.soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const now = ctx.currentTime;
    // two tone chime, slightly different per phase
    const tones = endedPhase === 'work' ? [880, 660] : [523, 784];
    tones.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + i * 0.25);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.25 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.25 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.25);
      osc.stop(now + i * 0.25 + 0.5);
    });
  } catch (e) {
    // some browsers block audio until user gesture, that's fine
    console.warn('chime failed', e);
  }
}

// ---- interruption ----
function logInterruption() {
  const stats = loadStats();
  const day = ensureDay(stats, todayKey());
  day.interruptions = (day.interruptions || 0) + 1;
  saveStats(stats);
  refreshStats();
}

// ---- settings dialog ----
function openSettings() {
  els.workMin.value = settings.workMin;
  els.breakMin.value = settings.breakMin;
  els.soundOn.checked = settings.soundOn;
  els.dialog.classList.remove('hidden');
}

function closeSettings() {
  const w = parseInt(els.workMin.value, 10);
  const b = parseInt(els.breakMin.value, 10);
  if (w >= 1 && w <= 180) settings.workMin = w;
  if (b >= 1 && b <= 60) settings.breakMin = b;
  settings.soundOn = els.soundOn.checked;
  saveSettings();
  els.dialog.classList.add('hidden');
  // if not running, refresh the displayed totals
  if (!running) {
    total = phase === 'work' ? settings.workMin * 60 : settings.breakMin * 60;
    remaining = total;
    paint();
  }
}

function resetAllStats() {
  if (!confirm('wipe all stats? this cannot be undone.')) return;
  localStorage.removeItem('pom_stats');
  refreshStats();
}

// ---- wire up ----
els.start.addEventListener('click', startTimer);
els.pause.addEventListener('click', pauseTimer);
els.reset.addEventListener('click', resetTimer);
els.interrupt.addEventListener('click', logInterruption);
els.settingsBtn.addEventListener('click', openSettings);
els.closeSettings.addEventListener('click', closeSettings);
els.resetStats.addEventListener('click', resetAllStats);

// init
refreshStats();
paint();
