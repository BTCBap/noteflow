/**
 * Screens. Each mount fills <main> and returns a cleanup function.
 * Practice timing and pitch choice live in practice.js and theory.js.
 */

import { icons } from "./icons.js";
import { renderStaff } from "./staff.js";
import {
  KEYS,
  choiceCount,
  correctChoiceIds,
  keyById,
  parseNatural,
  rangeOptions,
  spokenAnswer,
} from "./theory.js";
import { achievements, practiceStreak, questionsOnDay, sessionDelta, sparkline } from "./stats.js";
import { dayKey, esc, formatPercent, formatSeconds, formatWhen, greeting } from "./util.js";

const NOTES = rangeOptions();

export function mount(main, api) {
  const route = api.model.route;
  if (route === "practice") return mountSetup(main, api);
  if (route === "session") return mountSession(main, api);
  if (route === "results") return mountResults(main, api);
  if (route === "progress") return mountProgress(main, api);
  if (route === "settings") return mountSettings(main, api);
  return mountHome(main, api);
}

function mountHome(main, api) {
  const { profile, settings, sessions } = api.model;
  const streak = practiceStreak(sessions);
  const today = questionsOnDay(sessions, dayKey());
  const goal = settings.dailyGoal;
  const goalPct = Math.min(100, Math.round((today / goal) * 100));
  const recent = sessions.slice(-8);
  const accuracy = recent.length
    ? recent.reduce((sum, session) => sum + session.accuracy, 0) / recent.length
    : null;
  const speed = recent.length
    ? recent.reduce((sum, session) => sum + session.avgReactionMs, 0) / recent.length
    : null;
  const setup = settings.lastSetup;
  const install = !standalone() && api.model.installEvent
    ? `<button type="button" class="btn btn-ghost" data-install>Install on this phone</button>`
    : "";

  main.innerHTML = `
    <section class="stack">
      <div>
        <p class="kicker">${esc(greeting(profile.name))}</p>
        <h2>Ready when you are.</h2>
      </div>
      <div class="stat-grid">
        <article class="card">
          <span class="stat-label">Streak</span>
          <strong>${streak} ${streak === 1 ? "day" : "days"}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Today</span>
          <strong>${today}/${goal}</strong>
          <div class="bar" role="progressbar" aria-label="Daily goal" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${today}">
            <span style="width:${goalPct}%"></span>
          </div>
        </article>
      </div>
      <article class="card">
        <div class="card-row">
          <div>
            <span class="stat-label">Recent accuracy</span>
            <strong>${accuracy == null ? "—" : formatPercent(accuracy)}</strong>
          </div>
          <div>
            <span class="stat-label">Recent speed</span>
            <strong>${speed == null ? "—" : formatSeconds(speed)}</strong>
          </div>
        </div>
        ${recent.length > 1 ? `
          <div class="trend-grid">
            <div>
              <span class="stat-label">Accuracy trend</span>
              ${sparkline(recent.map((session) => session.accuracy), { height: 56 })}
            </div>
            <div class="spark-speed">
              <span class="stat-label">Speed trend</span>
              ${sparkline(recent.map((session) => session.avgReactionMs), { invert: true, height: 56 })}
            </div>
          </div>` : ""}
      </article>
      <button type="button" class="btn btn-primary" data-start>Start practice</button>
      <button type="button" class="btn btn-ghost" data-quick>Quick start</button>
      ${install}
    </section>
  `;
  main.querySelector("[data-start]").addEventListener("click", () => api.go("practice"));
  main.querySelector("[data-quick]").addEventListener("click", () => api.startPractice(setup));
  main.querySelector("[data-install]")?.addEventListener("click", () => api.install());
  return () => {};
}

function mountSetup(main, api) {
  const setup = { ...api.model.settings.lastSetup };
  draw();

  function draw() {
    const settings = api.model.settings;
    const blocked = !canPractice(settings, setup);
    main.innerHTML = `
      <section class="stack">
        <div class="card">
          <p class="section-label">Mode</p>
          <div class="mode-stack">
            ${modeButton("notes", "Notes", setup.mode)}
            ${modeButton("chords", "Chords", setup.mode)}
          </div>
        </div>
        <div class="card">
          <p class="section-label">Difficulty</p>
          <div class="seg" role="radiogroup" aria-label="Difficulty">
            ${segButton("difficulty", "easy", "Easy", setup.difficulty)}
            ${segButton("difficulty", "intermediate", "Intermediate", setup.difficulty)}
            ${segButton("difficulty", "expert", "Expert", setup.difficulty)}
          </div>
        </div>
        <div class="card">
          <p class="section-label">Length</p>
          <div class="seg" role="radiogroup" aria-label="Session length">
            ${segButton("limitType", "questions", "Questions", setup.limitType)}
            ${segButton("limitType", "time", "Timer", setup.limitType)}
          </div>
          <div class="stepper">
            <button type="button" data-step="-1" aria-label="Decrease length">−</button>
            <strong>${esc(lengthLabel(setup))}</strong>
            <button type="button" data-step="1" aria-label="Increase length">+</button>
          </div>
        </div>
        <div class="card">
          <p class="section-label">From your settings</p>
          <ul class="summary-list">
            ${summaryItems(settings).map((item) => `<li>${esc(item)}</li>`).join("")}
          </ul>
          <button type="button" class="linkish" data-settings>Adjust clef, range, key, and sound</button>
        </div>
        <button type="button" class="btn btn-primary" data-begin ${blocked ? "disabled" : ""}>Begin</button>
        ${blocked ? `<p class="help">This range is too narrow for the current clef and key. Widen it in Settings.</p>` : ""}
      </section>
    `;
    main.querySelectorAll("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        setup.mode = button.dataset.mode;
        draw();
      });
    });
    main.querySelectorAll("[data-seg]").forEach((button) => {
      button.addEventListener("click", () => {
        setup[button.dataset.seg] = button.dataset.value;
        draw();
      });
    });
    main.querySelectorAll("[data-step]").forEach((button) => {
      button.addEventListener("click", () => {
        const delta = Number(button.dataset.step);
        if (setup.limitType === "time") setup.minutes = clamp(setup.minutes + delta, 1, 20);
        else setup.questionCount = clamp(setup.questionCount + delta, 5, 40);
        draw();
      });
    });
    main.querySelector("[data-settings]").addEventListener("click", () => api.go("settings"));
    main.querySelector("[data-begin]").addEventListener("click", () => {
      if (blocked) return;
      api.startPractice(setup);
    });
  }
  return () => {};
}

function mountSession(main, api) {
  const practice = api.model.practice;
  main.classList.add("session-main");
  main.innerHTML = `
    <section class="session">
      <div class="meter-row">
        <span data-count></span>
        <span data-acc></span>
        <span data-avg></span>
      </div>
      <div class="bar" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-progress>
        <span data-bar></span>
      </div>
      <div class="live-timer">
        <span data-timer>0.0s</span>
        <span class="focus-pill" data-focus hidden>Focus mode</span>
        <span class="streak-pill" data-streak hidden></span>
      </div>
      <div class="paper" data-paper></div>
      <div class="tool-row">
        <button type="button" class="btn btn-ghost btn-small" data-replay aria-label="Hear the note or chord again">${icons.speaker} Hear again</button>
        <button type="button" class="btn btn-ghost btn-small" data-reveal>Reveal</button>
      </div>
      <div class="answer-scroller">
        <div class="choices" data-choices role="group" aria-label="Answers"></div>
      </div>
      <div class="pause-layer" data-pause hidden>
        <div class="card pause-card">
          <h2>Paused</h2>
          <button type="button" class="btn btn-primary" data-resume>Resume</button>
          <button type="button" class="btn btn-ghost" data-end>End session</button>
        </div>
      </div>
      <div class="card error-card" data-error hidden>
        <h2>Nothing fits these settings</h2>
        <p class="help">Widen a clef range, or turn accidentals on, then start again.</p>
        <button type="button" class="btn btn-primary" data-fix>Open settings</button>
      </div>
    </section>
  `;

  const nodes = {
    count: main.querySelector("[data-count]"),
    acc: main.querySelector("[data-acc]"),
    avg: main.querySelector("[data-avg]"),
    bar: main.querySelector("[data-bar]"),
    progress: main.querySelector("[data-progress]"),
    timer: main.querySelector("[data-timer]"),
    focus: main.querySelector("[data-focus]"),
    streak: main.querySelector("[data-streak]"),
    paper: main.querySelector("[data-paper]"),
    replay: main.querySelector("[data-replay]"),
    reveal: main.querySelector("[data-reveal]"),
    choices: main.querySelector("[data-choices]"),
    pause: main.querySelector("[data-pause]"),
    resume: main.querySelector("[data-resume]"),
    end: main.querySelector("[data-end]"),
    error: main.querySelector("[data-error]"),
  };

  let drawnId = null;
  let seenEvent = 0;
  let lastStatus = "";

  function settings() {
    return api.model.settings;
  }

  function syncChrome(force = false) {
    if (api.model.route !== "session") return;
    const snap = practice.snapshot();
    const paused = snap.status === "paused";
    const slot = document.getElementById("top-right");
    const existing = document.getElementById("session-pause");
    if (!force && existing && existing.dataset.paused === String(paused)) return;
    slot.innerHTML = `<button type="button" class="icon-btn" id="session-pause" data-paused="${paused}" aria-label="${paused ? "Resume practice" : "Pause practice"}">${paused ? icons.play : icons.pause}</button>`;
    slot.querySelector("button").addEventListener("click", () => togglePause());
  }

  function togglePause() {
    const snap = practice.snapshot();
    if (snap.status === "paused") resume();
    else if (snap.status === "asking" || snap.status === "feedback") {
      practice.pause();
      api.audio.stopQuestion();
    }
  }

  function resume() {
    const before = practice.snapshot().question?.id;
    practice.resume();
    const after = practice.snapshot();
    if (after.status === "asking" && after.question?.id === before && settings().stimulus !== "visual") {
      api.audio.replay();
    }
  }

  function paint(snap) {
    const prefs = settings();
    const total = snap.limitType === "questions" ? snap.limitValue : null;
    nodes.count.textContent = snap.limitType === "questions"
      ? `${snap.answeredCount} of ${total}`
      : `${formatClockSafe(snap.remainingMs)} left`;
    const ratio = snap.answeredCount ? snap.correctCount / snap.answeredCount : null;
    nodes.acc.textContent = ratio == null ? "Accuracy —" : formatPercent(ratio);
    nodes.avg.textContent = snap.avgMs == null ? "Avg —" : `Avg ${formatSeconds(snap.avgMs)}`;
    const progress = snap.limitType === "questions"
      ? (snap.answeredCount / snap.limitValue) * 100
      : Math.min(100, (snap.sessionElapsedMs / (snap.limitValue * 60000)) * 100);
    nodes.bar.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    nodes.progress.setAttribute("aria-valuenow", String(Math.round(progress)));

    const focus = prefs.focusMode;
    nodes.timer.hidden = focus;
    nodes.focus.hidden = !focus;
    if (!focus) nodes.timer.textContent = formatSeconds(snap.elapsedMs);
    if (snap.streak > 1 && snap.status === "asking") {
      nodes.streak.hidden = false;
      nodes.streak.textContent = `Streak ${snap.streak}`;
    } else nodes.streak.hidden = true;

    nodes.pause.hidden = snap.status !== "paused";
    nodes.error.hidden = snap.status !== "error";
    nodes.reveal.hidden = !(prefs.multipleAttempts && snap.status === "asking");
    nodes.replay.hidden = prefs.stimulus === "visual" || (snap.status !== "asking" && snap.status !== "feedback");

    if (snap.status === "error") {
      nodes.choices.innerHTML = "";
      syncChrome();
      return;
    }

    if (snap.question && snap.question.id !== drawnId && snap.status === "asking") {
      drawnId = snap.question.id;
      seenEvent = snap.eventSeq;
      drawQuestion(snap);
    } else if (snap.eventSeq !== seenEvent) {
      seenEvent = snap.eventSeq;
      markChoices(snap, true);
      react(snap);
    } else if (snap.status !== lastStatus) {
      markChoices(snap, false);
    }
    if (snap.status === "paused" && lastStatus !== "paused") api.audio.stopQuestion();
    lastStatus = snap.status;
    syncChrome();
  }

  function drawQuestion(snap) {
    const question = snap.question;
    const prefs = settings();
    nodes.paper.classList.remove("enter");
    if (prefs.stimulus === "audio") {
      nodes.paper.innerHTML = `
        <div class="listen">
          <div class="listen-orb" aria-hidden="true"></div>
          <strong>Listen</strong>
          <span>${question.mode === "notes" ? "Name the pitch" : "Name the chord"}</span>
        </div>`;
    } else {
      renderStaff(nodes.paper, question);
    }
    void nodes.paper.offsetWidth;
    nodes.paper.classList.add("enter");
    nodes.choices.className = `choices ${question.mode}`;
    nodes.choices.style.gridTemplateColumns = "";
    nodes.choices.style.gridTemplateRows = "";
    nodes.choices.innerHTML = question.choices.map((choice) => `
      <button type="button" class="choice" data-id="${esc(choice.id)}" aria-label="${esc(choice.spoken || choice.label)}">${esc(choice.label)}</button>
    `).join("");
    if (question.mode === "notes") placeNoteKeys(nodes.choices, question.choices);
    if (prefs.stimulus !== "visual") api.audio.playQuestion(question.notes.map((note) => note.midi));
    else api.audio.stopQuestion();
    const clef = question.clef === "bass" ? "Bass clef." : "Treble clef.";
    api.say(question.mode === "notes" ? `New note. ${clef}` : `New chord. ${clef}`);
  }

  function markChoices(snap, pulse) {
    const prefs = settings();
    const correct = new Set(snap.reveal ? correctChoiceIds(snap.question, prefs.stimulus) : []);
    nodes.choices.querySelectorAll(".choice").forEach((button) => {
      const id = button.dataset.id;
      const missed = snap.wrongIds.includes(id);
      const finalWrong = snap.reveal && snap.feedback === "wrong" && id === snap.chosenId && !correct.has(id);
      button.classList.toggle("is-correct", correct.has(id));
      button.classList.toggle("is-wrong", finalWrong);
      button.classList.toggle("is-miss", missed && !finalWrong && !correct.has(id));
      button.disabled = snap.status !== "asking" || missed;
      button.setAttribute("aria-invalid", missed || finalWrong ? "true" : "false");
      if (pulse && id === snap.chosenId) {
        button.classList.remove("pop");
        void button.offsetWidth;
        button.classList.add("pop");
      }
    });
  }

  function react(snap) {
    const correct = snap.feedback === "correct";
    api.audio.feedback(correct);
    api.haptic(correct ? "ok" : "no");
    if (correct) api.say(`Correct. ${spokenAnswer(snap.question)}.`);
    else if (snap.reveal) api.say(`Not quite. That was ${spokenAnswer(snap.question)}.`);
    else api.say("Try another.");
  }

  nodes.choices.addEventListener("click", (event) => {
    const button = event.target.closest(".choice");
    if (!button || button.disabled) return;
    practice.answer(button.dataset.id);
  });
  nodes.replay.addEventListener("click", () => {
    api.audio.unlock();
    api.audio.replay();
  });
  nodes.reveal.addEventListener("click", () => practice.reveal());
  nodes.resume.addEventListener("click", () => resume());
  nodes.end.addEventListener("click", () => practice.end());
  nodes.error.querySelector("[data-fix]").addEventListener("click", () => api.go("settings"));

  api.model.syncSessionChrome = syncChrome;
  api.model.sessionPaint = paint;
  practice.start();
  paint(practice.snapshot());

  return () => {
    main.classList.remove("session-main");
    api.model.sessionPaint = null;
    api.model.syncSessionChrome = null;
    if (api.model.practice === practice) practice.destroy();
  };
}

function mountResults(main, api) {
  const result = api.model.result;
  if (!result) {
    api.go("home");
    return () => {};
  }
  const delta = sessionDelta(result, api.model.resultPrevious);
  const compare = comparisonSentence(result, delta);
  const kicker = result.reason === "time" ? "Time's up" : result.reason === "ended" ? "Session ended" : "Session complete";
  main.innerHTML = `
    <section class="stack">
      <div>
        <p class="kicker">${esc(kicker)}</p>
        <div class="score">${formatPercent(result.accuracy)}</div>
        <p class="lede">${result.correct} of ${result.questionsAnswered} ${result.mode === "notes" ? "notes" : "chords"} · ${esc(labelDifficulty(result.difficulty))}</p>
      </div>
      <div class="stat-grid three">
        <article class="card">
          <span class="stat-label">Average</span>
          <strong>${formatSeconds(result.avgReactionMs)}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Fastest</span>
          <strong>${formatSeconds(result.bestReactionMs)}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Best streak</span>
          <strong>${result.bestStreak}</strong>
        </article>
      </div>
      <article class="card"><p class="lede" style="margin:0">${esc(compare)}</p></article>
      <button type="button" class="btn btn-primary" data-again>Practice again</button>
      <button type="button" class="btn btn-ghost" data-home>Back to home</button>
    </section>
  `;
  main.querySelector("[data-again]").addEventListener("click", () => api.practiceAgain(result));
  main.querySelector("[data-home]").addEventListener("click", () => api.go("home"));
  return () => {};
}

function mountProgress(main, api) {
  const filter = api.model.progressFilter || "all";
  const sessions = [...api.model.sessions].reverse().filter((session) => filter === "all" || session.mode === filter);
  const chronological = sessions.slice().reverse();
  const streak = practiceStreak(api.model.sessions);
  const total = api.model.sessions.reduce((sum, session) => sum + session.questionsAnswered, 0);
  const timeLabel = formatSpan(api.model.sessions.reduce((sum, session) => sum + (session.durationMs || 0), 0));
  const badges = achievements(api.model.sessions, streak);
  main.innerHTML = `
    <section class="stack">
      <div class="stat-grid">
        <article class="card">
          <span class="stat-label">Sessions</span>
          <strong>${api.model.sessions.length}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Questions</span>
          <strong>${total}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Streak</span>
          <strong>${streak} ${streak === 1 ? "day" : "days"}</strong>
        </article>
        <article class="card">
          <span class="stat-label">Time</span>
          <strong>${timeLabel}</strong>
        </article>
      </div>
      ${chronological.length > 1 ? `<article class="card">
        <span class="stat-label">Accuracy</span>
        ${sparkline(chronological.map((session) => Math.round(session.accuracy * 100)))}
      </article>
      <article class="card">
        <span class="stat-label">Speed</span>
        ${sparkline(chronological.map((session) => session.avgReactionMs), { invert: true })}
      </article>` : ""}
      <div class="chips" role="group" aria-label="Filter history">
        ${chip("all", "All", filter)}
        ${chip("notes", "Notes", filter)}
        ${chip("chords", "Chords", filter)}
      </div>
      ${sessions.length ? `<article class="card">
        <p class="section-label">History</p>
        ${sessions.map((session) => historyBlock(session)).join("")}
      </article>` : ""}
      <article class="card">
        <p class="section-label">Marks</p>
        <div class="badges">
          ${badges.map((badge) => `<span class="badge" data-earned="${badge.earned}" title="${esc(badge.detail)}">${esc(badge.name)}</span>`).join("")}
        </div>
      </article>
    </section>
  `;
  main.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      api.model.progressFilter = button.dataset.filter;
      api.go("progress");
    });
  });
  main.querySelectorAll("[data-expand]").forEach((button) => {
    button.addEventListener("click", () => {
      const detail = button.nextElementSibling;
      const open = detail.hidden;
      detail.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    });
  });
  return () => {};
}

function mountSettings(main, api) {
  const settings = api.model.settings;
  const profile = api.model.profile;
  main.innerHTML = `
    <section class="stack">
      <div class="card">
        <p class="section-label">Profile</p>
        <label class="field">Name
          <input type="text" data-name maxlength="24" autocomplete="nickname" value="${esc(profile.name)}" placeholder="Your name">
        </label>
      </div>
      <div class="card">
        <p class="section-label">Appearance</p>
        <div class="seg" role="radiogroup" aria-label="Theme">
          ${segButton("theme", "dark", "Dark", settings.theme)}
          ${segButton("theme", "light", "Light", settings.theme)}
          ${segButton("theme", "system", "System", settings.theme)}
        </div>
        ${switchRow("focusMode", "Focus mode", settings.focusMode)}
      </div>
      <div class="card">
        <p class="section-label">Sound</p>
        ${switchRow("muted", "Mute", settings.muted)}
        <label class="field" style="margin-top:10px">Volume
          <input type="range" min="0" max="100" step="1" data-volume value="${Math.round(settings.volume * 100)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(settings.volume * 100)}">
        </label>
        <div class="seg" role="radiogroup" aria-label="Tone" style="margin-top:10px">
          ${segButton("tone", "soft", "Softer", settings.tone)}
          ${segButton("tone", "bright", "Brighter", settings.tone)}
        </div>
        ${switchRow("ambient", "Ambient pad", settings.ambient)}
        ${switchRow("haptics", "Haptics", settings.haptics)}
        <button type="button" class="btn btn-ghost btn-small" data-preview style="width:100%;margin-top:8px">Preview tone</button>
      </div>
      <div class="card">
        <p class="section-label">What you see and hear</p>
        <div class="seg" role="radiogroup" aria-label="Stimulus">
          ${segButton("stimulus", "both", "Both", settings.stimulus)}
          ${segButton("stimulus", "audio", "Audio only", settings.stimulus)}
          ${segButton("stimulus", "visual", "Staff only", settings.stimulus)}
        </div>
      </div>
      <div class="card">
        <p class="section-label">Clefs</p>
        <div class="seg" role="radiogroup" aria-label="Clef">
          ${segButton("clef", "treble", "Treble", settings.clef)}
          ${segButton("clef", "bass", "Bass", settings.clef)}
          ${segButton("clef", "both", "Both", settings.clef)}
        </div>
      </div>
      <details class="card range-menu" data-range-menu>
        <summary>Note range</summary>
        <div class="range-body">
          <div>
            <p class="section-label">Treble</p>
            <div class="paper range-paper">
              <div class="range-staff" data-range-staff="treble"></div>
            </div>
            ${rangeArrows("treble")}
            <p class="help" data-range-error="treble" hidden>The lowest note needs to sit below the highest.</p>
          </div>
          <div>
            <p class="section-label">Bass</p>
            <div class="paper range-paper">
              <div class="range-staff" data-range-staff="bass"></div>
            </div>
            ${rangeArrows("bass")}
            <p class="help" data-range-error="bass" hidden>The lowest note needs to sit below the highest.</p>
          </div>
        </div>
      </details>
      <div class="card">
        <p class="section-label">Key signature</p>
        <div class="seg" role="radiogroup" aria-label="Key signature mode">
          ${segButton("keyMode", "off", "Off", settings.keyMode)}
          ${segButton("keyMode", "specific", "One key", settings.keyMode)}
          ${segButton("keyMode", "random", "Random", settings.keyMode)}
        </div>
        <label class="field" style="margin-top:12px">Key
          <select data-key ${settings.keyMode === "specific" ? "" : "disabled"}>${keyOptions(settings.keyId)}</select>
        </label>
        ${switchRow("accidentals", "Accidentals", settings.accidentals)}
        ${switchRow("multipleAttempts", "Multiple attempts", settings.multipleAttempts)}
      </div>
      <div class="card">
        <p class="section-label">Daily goal</p>
        <div class="stepper">
          <button type="button" data-goal="-5" aria-label="Lower daily goal">−</button>
          <strong data-goal-value>${settings.dailyGoal}</strong>
          <button type="button" data-goal="5" aria-label="Raise daily goal">+</button>
        </div>
      </div>
      <div class="card">
        <p class="section-label">On this device</p>
        <div class="actions">
          <button type="button" class="btn btn-ghost" data-export>Export backup</button>
          <button type="button" class="btn btn-ghost" data-import>Import backup</button>
          <button type="button" class="btn btn-danger" data-clear>Erase all data</button>
        </div>
        <input type="file" accept="application/json,.json" data-file hidden>
      </div>
    </section>
  `;

  main.querySelector("[data-name]").addEventListener("change", (event) => {
    api.updateProfile({ name: event.target.value.trim().slice(0, 24) });
  });

  main.querySelectorAll("[data-seg]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.seg;
      const value = button.dataset.value;
      api.updateSettings({ [key]: value });
      main.querySelectorAll(`[data-seg="${key}"]`).forEach((item) => {
        item.setAttribute("aria-checked", item.dataset.value === value ? "true" : "false");
      });
      if (key === "keyMode") main.querySelector("[data-key]").disabled = value !== "specific";
    });
  });

  main.querySelectorAll("[data-switch]").forEach((input) => {
    input.addEventListener("change", () => {
      api.audio.unlock();
      api.updateSettings({ [input.dataset.switch]: input.checked });
    });
  });

  const volume = main.querySelector("[data-volume]");
  volume.addEventListener("input", () => {
    const next = Number(volume.value) / 100;
    volume.setAttribute("aria-valuenow", volume.value);
    api.updateSettings({ volume: next });
  });
  main.querySelector("[data-preview]").addEventListener("click", () => {
    api.audio.unlock();
    api.audio.preview();
  });

  function paintRange(clef) {
    const staff = main.querySelector(`[data-range-staff="${clef}"]`);
    if (!staff) return;
    const lowName = clef === "treble" ? api.model.settings.trebleLow : api.model.settings.bassLow;
    const highName = clef === "treble" ? api.model.settings.trebleHigh : api.model.settings.bassHigh;
    renderStaff(staff, {
      clef,
      key: keyById("C"),
      notes: [parseNatural(lowName), parseNatural(highName)],
    });
  }
  const rangeMenu = main.querySelector("[data-range-menu]");
  function paintOpenRange() {
    if (!rangeMenu.open) return;
    requestAnimationFrame(() => {
      paintRange("treble");
      paintRange("bass");
    });
  }
  rangeMenu.addEventListener("toggle", paintOpenRange);

  main.querySelectorAll("[data-nudge]").forEach((button) => {
    button.addEventListener("click", () => {
      const field = button.dataset.nudge;
      const dir = Number(button.dataset.dir);
      const clef = field.startsWith("treble") ? "treble" : "bass";
      const lowField = clef === "treble" ? "trebleLow" : "bassLow";
      const highField = clef === "treble" ? "trebleHigh" : "bassHigh";
      const current = api.model.settings[field];
      const index = NOTES.indexOf(current) + dir;
      const error = main.querySelector(`[data-range-error="${clef}"]`);
      if (index < 0 || index >= NOTES.length) return;
      const next = { ...api.model.settings, [field]: NOTES[index] };
      const low = NOTES.indexOf(next[lowField]);
      const high = NOTES.indexOf(next[highField]);
      if (low < 0 || high < 0 || low >= high) {
        error.hidden = false;
        return;
      }
      error.hidden = true;
      api.updateSettings({ [field]: NOTES[index] });
      paintRange(clef);
    });
  });

  main.querySelector("[data-key]").addEventListener("change", (event) => {
    api.updateSettings({ keyId: event.target.value, keyMode: "specific" });
    main.querySelectorAll('[data-seg="keyMode"]').forEach((item) => {
      item.setAttribute("aria-checked", item.dataset.value === "specific" ? "true" : "false");
    });
    event.target.disabled = false;
  });

  main.querySelectorAll("[data-goal]").forEach((button) => {
    button.addEventListener("click", () => {
      const goal = clamp(api.model.settings.dailyGoal + Number(button.dataset.goal), 5, 50);
      api.updateSettings({ dailyGoal: goal });
      main.querySelector("[data-goal-value]").textContent = String(goal);
    });
  });

  main.querySelector("[data-export]").addEventListener("click", () => api.exportData());
  main.querySelector("[data-import]").addEventListener("click", () => main.querySelector("[data-file]").click());
  main.querySelector("[data-file]").addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) api.importData(file);
  });
  main.querySelector("[data-clear]").addEventListener("click", () => api.clearData());
  return () => {};
}

function modeButton(mode, title, current) {
  return `<button type="button" class="mode-card" data-mode="${mode}" aria-pressed="${mode === current}">
    <strong>${title}</strong>
  </button>`;
}

function segButton(group, value, label, current) {
  return `<button type="button" data-seg="${group}" data-value="${value}" role="radio" aria-checked="${value === current}">${label}</button>`;
}

function switchRow(key, title, on) {
  return `<label class="switch-row">
    <span class="row-title">${title}</span>
    <span class="switch">
      <input type="checkbox" data-switch="${key}" ${on ? "checked" : ""} aria-label="${esc(title)}">
      <span class="switch-ui" aria-hidden="true"></span>
    </span>
  </label>`;
}

function placeNoteKeys(container, choices) {
  const steps = [...new Set(choices.map((choice) => Number(String(choice.id).split(":")[0])))]
    .filter((step) => Number.isInteger(step))
    .sort((a, b) => a - b);
  container.style.gridTemplateColumns = `repeat(${Math.max(steps.length, 1)}, minmax(0, 1fr))`;
  container.style.gridTemplateRows = "repeat(3, minmax(0, 1fr))";
  container.querySelectorAll(".choice").forEach((button) => {
    const [step, alter] = button.dataset.id.split(":").map(Number);
    const column = steps.indexOf(step) + 1;
    if (column < 1 || !Number.isInteger(alter)) return;
    button.style.gridColumn = String(column);
    button.style.gridRow = String(alter + 2);
  });
}

function rangeArrows(clef) {
  const low = clef === "treble" ? "trebleLow" : "bassLow";
  const high = clef === "treble" ? "trebleHigh" : "bassHigh";
  const name = clef === "treble" ? "treble" : "bass";
  const end = (field, label) => `
    <div class="range-end">
      <span>${label}</span>
      <button type="button" data-nudge="${field}" data-dir="-1" aria-label="Move the ${label.toLowerCase()} ${name} note down">↓</button>
      <button type="button" data-nudge="${field}" data-dir="1" aria-label="Move the ${label.toLowerCase()} ${name} note up">↑</button>
    </div>`;
  return `<div class="range-controls">${end(low, "Low")}${end(high, "High")}</div>`;
}

function keyOptions(selected) {
  const group = (label, mode) => `<optgroup label="${label}">${
    KEYS.filter((key) => key.mode === mode).map((key) => `<option value="${esc(key.id)}" ${key.id === selected ? "selected" : ""}>${esc(key.name)}</option>`).join("")
  }</optgroup>`;
  return group("Major", "major") + group("Minor", "minor");
}

function chip(id, label, current) {
  return `<button type="button" class="chip" data-filter="${id}" aria-pressed="${id === current}">${label}</button>`;
}

function historyBlock(session) {
  const snap = session.settings || {};
  const detail = [
    formatWhen(session.startedAt),
    `${session.correct} correct`,
    `Best streak ${session.bestStreak}`,
    snap.clef ? `Clef ${snap.clef}` : "",
    snap.keyMode === "specific" ? keyById(snap.keyId).name : snap.keyMode === "random" ? "Random keys" : "No signature",
    snap.accidentals ? "Accidentals on" : "Accidentals off",
    snap.multipleAttempts ? "Multiple attempts" : "One attempt",
  ].filter(Boolean).join(" · ");
  return `
    <button type="button" class="history-item" data-expand aria-expanded="false">
      <span>
        <strong>${esc(labelMode(session.mode))} · ${esc(labelDifficulty(session.difficulty))}</strong>
        <span>${esc(formatWhen(session.startedAt))}</span>
      </span>
      <span>${formatPercent(session.accuracy)} · ${formatSeconds(session.avgReactionMs)}</span>
    </button>
    <div class="history-detail" hidden>${esc(detail)}</div>
  `;
}

function summaryItems(settings) {
  const clef = { treble: "Treble clef", bass: "Bass clef", both: "Treble and bass, chosen per question" }[settings.clef];
  const key = settings.keyMode === "off"
    ? "No key signature"
    : settings.keyMode === "random"
      ? "Random key signatures"
      : keyById(settings.keyId).name;
  return [
    clef,
    key,
    settings.accidentals ? "Accidentals on" : "Diatonic notes only",
    settings.multipleAttempts ? "Multiple attempts" : "First tap is final",
    { both: "Staff and audio", audio: "Audio only", visual: "Staff only" }[settings.stimulus],
  ];
}

function canPractice(settings, setup) {
  const clefs = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const key = settings.keyMode === "specific" ? keyById(settings.keyId) : keyById("C");
  return clefs.some((clef) => choiceCount(settings, clef, setup.difficulty, setup.mode, key) > 0);
}

function comparisonSentence(result, delta) {
  const mode = result.mode === "notes" ? "notes" : "chords";
  if (!delta) return `This is your first saved ${mode} session.`;
  const accuracy = delta.accuracyPoints === 0
    ? "Accuracy held steady"
    : delta.accuracyPoints > 0
      ? `Accuracy up ${delta.accuracyPoints} points`
      : `Accuracy down ${Math.abs(delta.accuracyPoints)} points`;
  const speedHeld = Math.abs(delta.msFaster) < 40;
  if (delta.accuracyPoints === 0 && speedHeld) return `About the same as your last ${mode} session.`;
  if (speedHeld) return `${accuracy}, and speed held steady, compared with your last ${mode} session.`;
  const speed = delta.msFaster > 0 ? `${delta.msFaster} ms faster` : `${Math.abs(delta.msFaster)} ms slower`;
  return `${accuracy}, ${speed} than your last ${mode} session.`;
}

function lengthLabel(setup) {
  return setup.limitType === "time" ? `${setup.minutes} min` : `${setup.questionCount} questions`;
}

function labelMode(mode) {
  return mode === "chords" ? "Chords" : "Notes";
}

function labelDifficulty(difficulty) {
  if (difficulty === "intermediate") return "Intermediate";
  if (difficulty === "expert") return "Expert";
  return "Easy";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatSpan(ms) {
  const seconds = Math.max(0, Math.round((ms || 0) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function formatClockSafe(ms) {
  const total = Math.max(0, Math.ceil((ms || 0) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}


