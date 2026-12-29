/* =========================================================
   Atelier Piano — Metrónomo, Registro de Ensayos y Progreso
   Sesión persistente de 45 días + Roles (Alumno / Profesor)
   ========================================================= */

(() => {
  const STORAGE_KEY = "atelier_piano_state_v1";
  const SESSION_KEY = "atelier_piano_session_v1";
  const SESSION_DAYS = 45;
  const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

  // Deterministic lightweight hash for static client-side check
  function hashCredential(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  const ACCOUNTS = [
    {
      username: "MarioAdolfo",
      passHash: hashCredential("MarioAdolfo::M12345"),
      role: "student",
      displayName: "Mario Adolfo"
    },
    {
      username: "Admin",
      passHash: hashCredential("Admin::Admin123"),
      role: "teacher",
      displayName: "Profesor"
    }
  ];

  const DEFAULT_EXERCISES = [
    {
      id: "ex-escala-do",
      title: "Escala de Do Mayor (2 octavas)",
      bpm: 76,
      timeSig: 4,
      points: 15,
      notes: "Cuidar el paso del pulgar sin levantar el codo. Primero manos separadas y luego juntas.",
      pdfUrl: "",
      videoUrl: ""
    },
    {
      id: "ex-hanon-1",
      title: "Hanon N° 1 — Independencia de dedos",
      bpm: 88,
      timeSig: 4,
      points: 20,
      notes: "Sonido parejo en las 4 semicorcheas por pulso. Mantener la muñeca relajada.",
      pdfUrl: "",
      videoUrl: ""
    },
    {
      id: "ex-minueto-sol",
      title: "Minueto en Sol Mayor — Compases 1 al 16",
      bpm: 104,
      timeSig: 3,
      points: 30,
      notes: "Respetar el carácter de danza en 3/4, acentuando suavemente el primer tiempo.",
      pdfUrl: "",
      videoUrl: ""
    },
    {
      id: "ex-arpegios",
      title: "Arpegios de tríadas mayores (Do, Fa, Sol)",
      bpm: 66,
      timeSig: 3,
      points: 25,
      notes: "Buscar un legato fluido acompañando con un movimiento circular de la muñeca.",
      pdfUrl: "",
      videoUrl: ""
    }
  ];

  // ---------------- State ----------------
  const state = loadState();
  let session = loadSession();
  let selectedId = state.exercises[0]?.id || null;

  // Current practice session state (for the selected exercise)
  let currentBpm = 80;
  let currentTimeSig = 4;
  let sessionSeconds = 0;
  let timerInterval = null;
  let hasPracticedCurrent = false;

  // Web Audio Metronome Engine
  let audioCtx = null;
  let isPlaying = false;
  let currentBeat = 0;
  let nextNoteTime = 0;
  let schedulerTimerId = null;
  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_SEC = 0.1;

  // ---------------- DOM Elements ----------------
  const els = {
    loginScreen: document.getElementById("loginScreen"),
    loginForm: document.getElementById("loginForm"),
    loginUser: document.getElementById("loginUser"),
    loginPass: document.getElementById("loginPass"),
    togglePassBtn: document.getElementById("togglePassBtn"),
    loginError: document.getElementById("loginError"),
    appShell: document.getElementById("appShell"),

    studentGreeting: document.getElementById("studentGreeting"),
    userBadge: document.getElementById("userBadge"),
    logoutBtn: document.getElementById("logoutBtn"),
    teacherTabBtn: document.getElementById("teacherTabBtn"),
    tabs: document.querySelectorAll(".tab-btn"),
    panels: {
      practice: document.getElementById("panel-practice"),
      history: document.getElementById("panel-history"),
      teacher: document.getElementById("panel-teacher")
    },

    progressSummary: document.getElementById("progressSummary"),
    progressPercent: document.getElementById("progressPercent"),
    progressFill: document.getElementById("progressFill"),
    progressTrack: document.getElementById("progressTrack"),
    totalPoints: document.getElementById("totalPoints"),
    studentLevel: document.getElementById("studentLevel"),
    totalTime: document.getElementById("totalTime"),

    exerciseList: document.getElementById("exerciseList"),
    newRoundBtn: document.getElementById("newRoundBtn"),

    emptyStudioState: document.getElementById("emptyStudioState"),
    emptyStudioDesc: document.getElementById("emptyStudioDesc"),
    studioContent: document.getElementById("studioContent"),
    activeTargetBpmBadge: document.getElementById("activeTargetBpmBadge"),
    activePointsBadge: document.getElementById("activePointsBadge"),
    activeDoneBadge: document.getElementById("activeDoneBadge"),
    activeTitle: document.getElementById("activeTitle"),
    activeNotes: document.getElementById("activeNotes"),

    bpmValue: document.getElementById("bpmValue"),
    bpmSlider: document.getElementById("bpmSlider"),
    bpmMinusBtn: document.getElementById("bpmMinusBtn"),
    bpmPlusBtn: document.getElementById("bpmPlusBtn"),
    speedChips: document.querySelectorAll(".chip-btn"),
    beatDots: document.getElementById("beatDots"),
    timeSigSelect: document.getElementById("timeSigSelect"),
    soundSelect: document.getElementById("soundSelect"),

    playPauseBtn: document.getElementById("playPauseBtn"),
    playIcon: document.getElementById("playIcon"),
    playLabel: document.getElementById("playLabel"),
    sessionTimer: document.getElementById("sessionTimer"),
    completeExerciseBtn: document.getElementById("completeExerciseBtn"),
    completeBtnLabel: document.getElementById("completeBtnLabel"),
    flowHint: document.getElementById("flowHint"),

    materialSection: document.getElementById("materialSection"),
    materialActions: document.getElementById("materialActions"),
    videoWrapper: document.getElementById("videoWrapper"),

    historyList: document.getElementById("historyList"),
    exportProgressBtn: document.getElementById("exportProgressBtn"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),

    exerciseForm: document.getElementById("exerciseForm"),
    formHeading: document.getElementById("formHeading"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),
    editExerciseId: document.getElementById("editExerciseId"),
    exTitle: document.getElementById("exTitle"),
    exBpm: document.getElementById("exBpm"),
    exTimeSig: document.getElementById("exTimeSig"),
    exPoints: document.getElementById("exPoints"),
    exNotes: document.getElementById("exNotes"),
    exPdf: document.getElementById("exPdf"),
    exVideo: document.getElementById("exVideo"),
    saveExerciseBtn: document.getElementById("saveExerciseBtn"),

    studentNameInput: document.getElementById("studentNameInput"),
    copyShareLinkBtn: document.getElementById("copyShareLinkBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    teacherExerciseList: document.getElementById("teacherExerciseList"),

    toast: document.getElementById("toast")
  };

  // ---------------- Session (45 days) ----------------
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.username && parsed.role && typeof parsed.expiresAt === "number") {
        if (Date.now() < parsed.expiresAt) {
          return parsed;
        }
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  function saveSession(account) {
    const data = {
      username: account.username,
      role: account.role,
      displayName: account.displayName,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_MS
    };
    session = data;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }

  function clearSession() {
    session = null;
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
  }

  function isTeacher() {
    return session?.role === "teacher";
  }

  function switchTab(target) {
    // Enforce role access: student can never open teacher tab
    if (target === "teacher" && !isTeacher()) {
      target = "practice";
    }
    if (target !== "practice" && isPlaying) {
      stopMetronome(false);
    }
    els.tabs.forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    Object.entries(els.panels).forEach(([key, panel]) => {
      const active = key === target;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
  }

  function applyAuthUI() {
    if (!session) {
      stopMetronome(false);
      els.appShell.hidden = true;
      els.loginScreen.hidden = false;
      els.loginError.hidden = true;
      return;
    }

    els.loginScreen.hidden = true;
    els.appShell.hidden = false;

    const admin = isTeacher();
    els.teacherTabBtn.hidden = !admin;
    els.clearHistoryBtn.hidden = !admin;
    els.userBadge.textContent = session.username;
    els.userBadge.classList.toggle("is-admin", admin);

    els.emptyStudioDesc.textContent = admin
      ? "Ve a la pestaña Profesor para crear el primer ejercicio con su BPM y material."
      : "Tu profesor aún no ha agregado ejercicios a tu rutina.";

    // Always start cleanly on Practice tab when entering
    switchTab("practice");
    renderAll();
  }

  // ---------------- Persistence & URL Import ----------------
  function loadState() {
    const fallback = {
      studentName: "Mario Adolfo",
      exercises: structuredClone(DEFAULT_EXERCISES),
      completedIds: [],
      points: 0,
      history: []
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.exercises)) {
          return { ...fallback, ...parsed };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return fallback;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function applySharedRoutineFromHash() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#rutina=")) return;
    try {
      const encoded = hash.slice("#rutina=".length);
      const jsonStr = decodeURIComponent(escape(atob(encoded.replace(/-/g, "+").replace(/_/g, "/"))));
      const payload = JSON.parse(jsonStr);
      if (payload && Array.isArray(payload.exercises) && payload.exercises.length > 0) {
        state.exercises = payload.exercises;
        if (typeof payload.studentName === "string" && payload.studentName.trim()) {
          state.studentName = payload.studentName.trim();
        }
        const validIds = new Set(state.exercises.map((e) => e.id));
        state.completedIds = state.completedIds.filter((id) => validIds.has(id));
        selectedId = state.exercises[0].id;
        saveState();
        showToast("Rutina del profesor cargada correctamente");
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch {
      showToast("No se pudo leer el enlace de rutina");
    }
  }

  // ---------------- Web Audio Metronome ----------------
  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function scheduleClick(beatIndex, time) {
    const isAccent = beatIndex === 0;
    const soundType = els.soundSelect.value;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if (soundType === "wood") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isAccent ? 1150 : 780, time);
      osc.frequency.exponentialRampToValueAtTime(isAccent ? 480 : 340, time + 0.035);
      gain.gain.setValueAtTime(isAccent ? 0.55 : 0.32, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    } else if (soundType === "classic") {
      osc.type = "square";
      osc.frequency.setValueAtTime(isAccent ? 1320 : 880, time);
      gain.gain.setValueAtTime(isAccent ? 0.25 : 0.14, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(isAccent ? 880 : 587, time);
      gain.gain.setValueAtTime(isAccent ? 0.42 : 0.24, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    }

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(time);
    osc.stop(time + 0.07);

    const delayMs = Math.max(0, (time - audioCtx.currentTime) * 1000);
    window.setTimeout(() => {
      if (isPlaying) highlightBeatDot(beatIndex);
    }, delayMs);
  }

  function playCompletionChime() {
    try {
      ensureAudioContext();
      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.001, now + idx * 0.07);
        gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.38);
      });
    } catch {
      // Audio optional
    }
  }

  function scheduler() {
    while (nextNoteTime < audioCtx.currentTime + SCHEDULE_AHEAD_SEC) {
      scheduleClick(currentBeat, nextNoteTime);
      const secondsPerBeat = 60.0 / currentBpm;
      nextNoteTime += secondsPerBeat;
      currentBeat = (currentBeat + 1) % currentTimeSig;
    }
  }

  function startMetronome() {
    if (isPlaying) return;
    ensureAudioContext();
    isPlaying = true;
    hasPracticedCurrent = true;
    currentBeat = 0;
    nextNoteTime = audioCtx.currentTime + 0.04;
    schedulerTimerId = window.setInterval(scheduler, LOOKAHEAD_MS);

    if (!timerInterval) {
      timerInterval = window.setInterval(() => {
        sessionSeconds += 1;
        els.sessionTimer.textContent = formatClock(sessionSeconds);
      }, 1000);
    }

    updateMetronomeControlsUI();
  }

  function stopMetronome(showReadyPrompt = true) {
    if (!isPlaying) return;
    isPlaying = false;
    window.clearInterval(schedulerTimerId);
    schedulerTimerId = null;

    if (timerInterval) {
      window.clearInterval(timerInterval);
      timerInterval = null;
    }

    clearBeatHighlights();
    updateMetronomeControlsUI(showReadyPrompt);
  }

  function resetSessionTimer() {
    sessionSeconds = 0;
    hasPracticedCurrent = false;
    els.sessionTimer.textContent = "00:00";
    els.completeExerciseBtn.classList.remove("pulse-ready");
  }

  function updateMetronomeControlsUI(showReadyPrompt = false) {
    const ex = getSelectedExercise();
    els.playPauseBtn.classList.toggle("playing", isPlaying);
    els.playPauseBtn.setAttribute("aria-pressed", String(isPlaying));
    els.playIcon.textContent = isPlaying ? "⏸" : "▶";
    els.playLabel.textContent = isPlaying ? "Pausar metrónomo" : "Iniciar metrónomo";

    if (isPlaying) {
      els.completeExerciseBtn.classList.remove("pulse-ready");
      els.flowHint.innerHTML = "Ensayando… Cuando termines el ejercicio, presiona <strong>Pausar</strong> y luego haz clic en <strong>Marcar completado</strong>.";
    } else if (showReadyPrompt && hasPracticedCurrent && ex) {
      els.completeExerciseBtn.classList.add("pulse-ready");
      els.flowHint.innerHTML = `¡Muy bien! Haz clic en <strong>Marcar completado</strong> para guardar tu ensayo y sumar <strong>+${ex.points} pts</strong>.`;
    } else {
      els.completeExerciseBtn.classList.remove("pulse-ready");
      els.flowHint.innerHTML = "Presiona <strong>Iniciar metrónomo</strong> para ensayar. Al pausar, haz clic en <strong>Marcar completado</strong> para sumar tus puntos.";
    }
  }

  function renderBeatDots() {
    els.beatDots.innerHTML = "";
    for (let i = 0; i < currentTimeSig; i++) {
      const dot = document.createElement("span");
      dot.className = i === 0 ? "beat-dot accent" : "beat-dot";
      els.beatDots.appendChild(dot);
    }
  }

  function highlightBeatDot(index) {
    const dots = els.beatDots.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.toggle("active", i === index);
    }
  }

  function clearBeatHighlights() {
    const dots = els.beatDots.children;
    for (let i = 0; i < dots.length; i++) {
      dots[i].classList.remove("active");
    }
  }

  function setBpm(value) {
    const clamped = Math.max(40, Math.min(208, Math.round(value)));
    currentBpm = clamped;
    els.bpmValue.textContent = String(clamped);
    els.bpmSlider.value = String(clamped);

    const ex = getSelectedExercise();
    if (ex) {
      els.speedChips.forEach((chip) => {
        const mult = parseFloat(chip.dataset.speed);
        const targetForChip = Math.round(ex.bpm * mult);
        chip.classList.toggle("active", clamped === targetForChip);
      });
    }
  }

  // ---------------- Exercise & Progress Rendering ----------------
  function getSelectedExercise() {
    return state.exercises.find((e) => e.id === selectedId) || null;
  }

  function getLevelName(points) {
    if (points >= 600) return "Virtuoso";
    if (points >= 350) return "Concertista";
    if (points >= 180) return "Intérprete";
    if (points >= 70) return "Pianista";
    return "Aprendiz";
  }

  function renderHeaderAndProgress() {
    const name = state.studentName.trim() || "Mario Adolfo";
    els.studentGreeting.textContent = isTeacher()
      ? `Modo Profesor · Alumno: ${name}`
      : `Hola, ${name}`;
    els.studentNameInput.value = state.studentName;

    const total = state.exercises.length;
    const validIds = new Set(state.exercises.map((e) => e.id));
    const doneCount = state.completedIds.filter((id) => validIds.has(id)).length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    els.progressSummary.textContent = `${doneCount} de ${total} ensayos completados`;
    els.progressPercent.textContent = `${pct}%`;
    els.progressFill.style.width = `${pct}%`;
    els.progressTrack.setAttribute("aria-valuenow", String(pct));

    els.totalPoints.textContent = String(state.points);
    els.studentLevel.textContent = getLevelName(state.points);

    const totalSec = state.history.reduce((sum, item) => sum + (item.durationSec || 0), 0);
    els.totalTime.textContent = formatTotalDuration(totalSec);
  }

  function renderExerciseList() {
    els.exerciseList.innerHTML = "";
    if (state.exercises.length === 0) {
      els.exerciseList.innerHTML = `<div class="empty-state"><p class="empty-desc">Aún no hay ejercicios.</p></div>`;
      return;
    }

    state.exercises.forEach((ex) => {
      const isDone = state.completedIds.includes(ex.id);
      const isSelected = ex.id === selectedId;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `exercise-item${isSelected ? " selected" : ""}${isDone ? " completed" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(isSelected));

      const extras = [];
      if (ex.pdfUrl) extras.push("PDF");
      if (ex.videoUrl) extras.push("Video");

      btn.innerHTML = `
        <span class="item-status-dot" aria-hidden="true">${isDone ? "✓" : ""}</span>
        <span class="item-body">
          <span class="item-title">${escapeHtml(ex.title)}</span>
          <span class="item-meta">
            <span class="item-tag">${ex.bpm} BPM</span>
            <span class="item-tag">+${ex.points} pts</span>
            ${extras.map((t) => `<span class="item-tag">${t}</span>`).join("")}
          </span>
        </span>
      `;

      btn.addEventListener("click", () => {
        if (selectedId !== ex.id) {
          stopMetronome(false);
          resetSessionTimer();
          selectedId = ex.id;
          renderExerciseList();
          renderActiveStudio();
          if (window.innerWidth <= 900) {
            els.activeStudio.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      });

      els.exerciseList.appendChild(btn);
    });
  }

  function renderActiveStudio() {
    const ex = getSelectedExercise();
    if (!ex) {
      els.emptyStudioState.hidden = false;
      els.studioContent.hidden = true;
      return;
    }

    els.emptyStudioState.hidden = true;
    els.studioContent.hidden = false;

    const isDone = state.completedIds.includes(ex.id);
    els.activeTargetBpmBadge.textContent = `${ex.bpm} BPM objetivo`;
    els.activePointsBadge.textContent = `+${ex.points} pts`;
    els.activeDoneBadge.hidden = !isDone;
    els.activeTitle.textContent = ex.title;
    els.activeNotes.textContent = ex.notes || "";

    currentTimeSig = Number(ex.timeSig) || 4;
    els.timeSigSelect.value = String(currentTimeSig);
    renderBeatDots();
    setBpm(ex.bpm);

    els.completeBtnLabel.textContent = isDone ? `Registrar otro ensayo (+${ex.points})` : "Marcar completado";
    updateMetronomeControlsUI(false);

    renderMaterial(ex);
  }

  function renderMaterial(ex) {
    const pdfHref = sanitizeLink(ex.pdfUrl);
    const videoHref = sanitizeLink(ex.videoUrl);
    const ytEmbed = getYouTubeEmbedUrl(videoHref);

    if (!pdfHref && !videoHref) {
      els.materialSection.hidden = true;
      els.materialActions.innerHTML = "";
      els.videoWrapper.hidden = true;
      els.videoWrapper.innerHTML = "";
      return;
    }

    els.materialSection.hidden = false;
    els.materialActions.innerHTML = "";

    if (pdfHref) {
      const a = document.createElement("a");
      a.className = "material-link";
      a.href = pdfHref;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "📄 Abrir partitura / PDF";
      els.materialActions.appendChild(a);
    }

    if (videoHref) {
      const a = document.createElement("a");
      a.className = "material-link";
      a.href = videoHref;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "🎬 Ver video de referencia";
      els.materialActions.appendChild(a);
    }

    if (ytEmbed) {
      els.videoWrapper.hidden = false;
      els.videoWrapper.innerHTML = `<iframe src="${ytEmbed}" title="Video de referencia" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else {
      els.videoWrapper.hidden = true;
      els.videoWrapper.innerHTML = "";
    }
  }

  function completeCurrentExercise() {
    const ex = getSelectedExercise();
    if (!ex) return;

    if (isPlaying) {
      stopMetronome(false);
    }

    if (!state.completedIds.includes(ex.id)) {
      state.completedIds.push(ex.id);
    }

    state.points += Number(ex.points) || 0;
    state.history.unshift({
      id: `log-${Date.now()}`,
      exerciseId: ex.id,
      title: ex.title,
      bpmPracticed: currentBpm,
      targetBpm: ex.bpm,
      durationSec: sessionSeconds,
      points: Number(ex.points) || 0,
      completedAt: new Date().toISOString()
    });

    saveState();
    playCompletionChime();
    resetSessionTimer();

    renderHeaderAndProgress();
    renderExerciseList();
    renderActiveStudio();
    renderHistory();

    const allDone = state.exercises.every((item) => state.completedIds.includes(item.id));
    if (allDone && state.exercises.length > 0) {
      showToast(`🎉 ¡Rutina completada! +${ex.points} pts`);
    } else {
      showToast(`✓ Ensayo guardado · +${ex.points} pts`);
    }
  }

  // ---------------- History ----------------
  function renderHistory() {
    els.historyList.innerHTML = "";
    if (state.history.length === 0) {
      els.historyList.innerHTML = `
        <div class="empty-state">
          <p class="empty-title">Todavía no hay ensayos registrados</p>
          <p class="empty-desc">Cuando completes tu primer ejercicio con el metrónomo aparecerá aquí.</p>
        </div>
      `;
      return;
    }

    state.history.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-row";
      const durationLabel = item.durationSec > 0 ? formatClock(item.durationSec) : "Sin cronómetro";
      row.innerHTML = `
        <div>
          <div class="history-title">${escapeHtml(item.title)}</div>
          <div class="history-sub">
            ${formatDate(item.completedAt)} · ${item.bpmPracticed} BPM (objetivo ${item.targetBpm}) · ${durationLabel}
          </div>
        </div>
        <span class="history-pts">+${item.points} pts</span>
      `;
      els.historyList.appendChild(row);
    });
  }

  // ---------------- Teacher Mode (Admin only) ----------------
  function renderTeacherList() {
    if (!isTeacher()) return;
    els.teacherExerciseList.innerHTML = "";
    if (state.exercises.length === 0) {
      els.teacherExerciseList.innerHTML = `<p class="helper-note">No hay ensayos creados aún.</p>`;
      return;
    }

    state.exercises.forEach((ex) => {
      const row = document.createElement("div");
      row.className = "teacher-row";
      row.innerHTML = `
        <div>
          <div class="teacher-row-title">${escapeHtml(ex.title)}</div>
          <div class="teacher-row-meta">${ex.bpm} BPM · ${ex.timeSig === 6 ? "6/8" : `${ex.timeSig}/4`} · +${ex.points} pts</div>
        </div>
        <div class="teacher-row-actions">
          <button type="button" class="btn-text" data-action="edit">Editar</button>
          <button type="button" class="btn-text danger" data-action="delete">Eliminar</button>
        </div>
      `;

      row.querySelector('[data-action="edit"]').addEventListener("click", () => startEditingExercise(ex));
      row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteExercise(ex.id));

      els.teacherExerciseList.appendChild(row);
    });
  }

  function startEditingExercise(ex) {
    if (!isTeacher()) return;
    els.editExerciseId.value = ex.id;
    els.exTitle.value = ex.title;
    els.exBpm.value = ex.bpm;
    els.exTimeSig.value = String(ex.timeSig || 4);
    els.exPoints.value = ex.points;
    els.exNotes.value = ex.notes || "";
    els.exPdf.value = ex.pdfUrl || "";
    els.exVideo.value = ex.videoUrl || "";

    els.formHeading.textContent = "Editar ensayo";
    els.saveExerciseBtn.textContent = "Guardar cambios";
    els.cancelEditBtn.hidden = false;
    els.exTitle.focus();
  }

  function resetTeacherForm() {
    els.exerciseForm.reset();
    els.editExerciseId.value = "";
    els.exBpm.value = "80";
    els.exTimeSig.value = "4";
    els.exPoints.value = "20";
    els.formHeading.textContent = "Nuevo ensayo";
    els.saveExerciseBtn.textContent = "Guardar ensayo";
    els.cancelEditBtn.hidden = true;
  }

  function deleteExercise(id) {
    if (!isTeacher()) return;
    state.exercises = state.exercises.filter((e) => e.id !== id);
    state.completedIds = state.completedIds.filter((cid) => cid !== id);
    if (selectedId === id) {
      stopMetronome(false);
      resetSessionTimer();
      selectedId = state.exercises[0]?.id || null;
    }
    saveState();
    renderAll();
    showToast("Ensayo eliminado");
  }

  function buildShareLink() {
    const payload = {
      studentName: state.studentName,
      exercises: state.exercises
    };
    const json = JSON.stringify(payload);
    const encoded = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    return `${window.location.origin}${window.location.pathname}#rutina=${encoded}`;
  }

  // ---------------- Auth Events ----------------
  els.loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = els.loginUser.value.trim();
    const pass = els.loginPass.value;

    const matched = ACCOUNTS.find(
      (acc) => acc.username === user && acc.passHash === hashCredential(`${user}::${pass}`)
    );

    if (!matched) {
      els.loginError.textContent = "Usuario o contraseña incorrectos. Verifica las mayúsculas.";
      els.loginError.hidden = false;
      els.loginPass.select();
      return;
    }

    els.loginError.hidden = true;
    saveSession(matched);
    els.loginForm.reset();
    applyAuthUI();
    showToast(`Bienvenido, ${matched.displayName}`);
  });

  els.togglePassBtn.addEventListener("click", () => {
    const isHidden = els.loginPass.type === "password";
    els.loginPass.type = isHidden ? "text" : "password";
    els.togglePassBtn.textContent = isHidden ? "Ocultar" : "Ver";
  });

  els.logoutBtn.addEventListener("click", () => {
    clearSession();
    applyAuthUI();
    showToast("Sesión cerrada");
  });

  // ---------------- App Events ----------------
  els.tabs.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  els.bpmSlider.addEventListener("input", (e) => setBpm(Number(e.target.value)));
  els.bpmMinusBtn.addEventListener("click", () => setBpm(currentBpm - 2));
  els.bpmPlusBtn.addEventListener("click", () => setBpm(currentBpm + 2));

  els.speedChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const ex = getSelectedExercise();
      if (!ex) return;
      const mult = parseFloat(chip.dataset.speed);
      setBpm(Math.round(ex.bpm * mult));
    });
  });

  els.timeSigSelect.addEventListener("change", (e) => {
    currentTimeSig = Number(e.target.value) || 4;
    currentBeat = 0;
    renderBeatDots();
  });

  els.playPauseBtn.addEventListener("click", () => {
    if (isPlaying) stopMetronome(true);
    else startMetronome();
  });

  els.completeExerciseBtn.addEventListener("click", completeCurrentExercise);

  els.newRoundBtn.addEventListener("click", () => {
    if (state.completedIds.length === 0) {
      showToast("Ya estás en una ronda nueva");
      return;
    }
    state.completedIds = [];
    saveState();
    renderHeaderAndProgress();
    renderExerciseList();
    renderActiveStudio();
    showToast("Nueva ronda lista · tus puntos se mantienen");
  });

  els.exerciseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!isTeacher()) return;

    const editId = els.editExerciseId.value;
    const item = {
      id: editId || `ex-${Date.now()}`,
      title: els.exTitle.value.trim(),
      bpm: Math.max(40, Math.min(208, Number(els.exBpm.value) || 80)),
      timeSig: Number(els.exTimeSig.value) || 4,
      points: Math.max(5, Number(els.exPoints.value) || 20),
      notes: els.exNotes.value.trim(),
      pdfUrl: els.exPdf.value.trim(),
      videoUrl: els.exVideo.value.trim()
    };

    if (!item.title) return;

    if (editId) {
      state.exercises = state.exercises.map((ex) => (ex.id === editId ? item : ex));
      showToast("Ensayo actualizado");
    } else {
      state.exercises.push(item);
      selectedId = item.id;
      showToast("Ensayo agregado a la rutina");
    }

    saveState();
    resetTeacherForm();
    renderAll();
  });

  els.cancelEditBtn.addEventListener("click", resetTeacherForm);

  els.studentNameInput.addEventListener("input", (e) => {
    if (!isTeacher()) return;
    state.studentName = e.target.value;
    saveState();
    renderHeaderAndProgress();
  });

  els.copyShareLinkBtn.addEventListener("click", async () => {
    if (!isTeacher()) return;
    const link = buildShareLink();
    try {
      await navigator.clipboard.writeText(link);
      showToast("Enlace copiado · compártelo con tu alumno");
    } catch {
      window.prompt("Copia este enlace para compartir la rutina:", link);
    }
  });

  els.exportJsonBtn.addEventListener("click", () => {
    if (!isTeacher()) return;
    const data = JSON.stringify({ studentName: state.studentName, exercises: state.exercises }, null, 2);
    downloadFile("rutina-piano.json", data, "application/json");
    showToast("Archivo rutina-piano.json descargado");
  });

  els.exportProgressBtn.addEventListener("click", () => {
    const summary = {
      alumno: state.studentName || "Mario Adolfo",
      puntosTotales: state.points,
      nivel: getLevelName(state.points),
      ensayosRegistrados: state.history
    };
    downloadFile("progreso-piano.json", JSON.stringify(summary, null, 2), "application/json");
    showToast("Registro de progreso descargado");
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    if (!isTeacher()) return;
    if (state.history.length === 0 && state.points === 0) return;
    if (!window.confirm("¿Seguro que deseas reiniciar el historial y los puntos acumulados?")) return;
    state.history = [];
    state.points = 0;
    state.completedIds = [];
    saveState();
    renderAll();
    showToast("Historial reiniciado");
  });

  document.addEventListener("keydown", (e) => {
    if (!session || e.code !== "Space") return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
    if (!els.panels.practice.classList.contains("active")) return;
    e.preventDefault();
    if (isPlaying) stopMetronome(true);
    else startMetronome();
  });

  // ---------------- Utilities ----------------
  function formatClock(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatTotalDuration(totalSeconds) {
    if (totalSeconds < 60) return `${totalSeconds} s`;
    const mins = Math.round(totalSeconds / 60);
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h} h ${m} m` : `${h} h`;
  }

  function formatDate(iso) {
    try {
      return new Intl.DateTimeFormat("es", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeLink(raw) {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z0-9._/-]+$/.test(trimmed)) return trimmed;
    return "";
  }

  function getYouTubeEmbedUrl(url) {
    if (!url) return "";
    const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : "";
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 3200);
  }

  function renderAll() {
    if (!state.exercises.some((e) => e.id === selectedId)) {
      selectedId = state.exercises[0]?.id || null;
    }
    renderHeaderAndProgress();
    renderExerciseList();
    renderActiveStudio();
    renderHistory();
    renderTeacherList();
  }

  // ---------------- Init ----------------
  applySharedRoutineFromHash();
  applyAuthUI();
})();
