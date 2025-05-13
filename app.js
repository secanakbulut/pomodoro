// pomodoro timer with phase switching and a soft chime via web audio.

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
  soundOn: document.getElementById('soundOn'),
};

els.ring.style.strokeDasharray = RING_CIRCUMFERENCE;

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
  chime(phase);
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
  // keep rolling, user can pause when they want a longer break
  lastTick = performance.now();
  tickHandle = requestAnimationFrame(tick);
}

// audio chime via web audio, no asset files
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
    console.warn('chime failed', e);
  }
}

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
  if (!running) {
    total = phase === 'work' ? settings.workMin * 60 : settings.breakMin * 60;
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
