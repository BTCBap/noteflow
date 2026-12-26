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
import { achievements, bestRun, pointsOnDay, pointsTotal, practiceStreak, questionsOnDay, scoreSession, sessionDelta, sparkline } from "./stats.js";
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
  const run = bestRun(sessions);
  const today = questionsOnDay(sessions, dayKey());
  const points = pointsOnDay(sessions, dayKey());
  const goal = settings.dailyGoal;
  const setup = settings.lastSetup;
  const install = !standalone() && api.model.installEvent
    ? `<button type="button" class="btn btn-ghost" data-install>Install on this phone</button>`
    : "";

  main.innerHTML = `
    <section class="stack">
      <h2>${esc(greeting(profile.name))}</h2>
      <div class="stat-grid">
        <div>
          <span class="stat-label">Days</span>
          <strong class="figure">${streak}</strong>
        </div>
        <div>
          <span class="stat-label">Best run</span>
          <strong class="figure">${run}</strong>
        </div>
        <div>
          <span class="stat-label">Today</span>
          <strong class="figure">${today}/${goal}</strong>
        </div>
        <div>
          <span class="stat-label">Points</span>
          <strong class="figure">${points}</strong>
        </div>
      </div>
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
        <div class="group">
          <p class="section-label">Mode</p>
          <div class="seg" role="radiogroup" aria-label="Mode">
            ${segButton("mode", "notes", "Notes", setup.mode)}
            ${segButton("mode", "chords", "Chords", setup.mode)}
          </div>
        </div>
        <div class="group">
          <p class="section-label">Difficulty</p>
          <div class="seg" role="radiogroup" aria-label="Difficulty">
            ${segButton("difficulty", "easy", "Easy", setup.difficulty)}
            ${segButton("difficulty", "intermediate", "Intermediate", setup.difficulty)}
            ${segButton("difficulty", "expert", "Expert", setup.difficulty)}
          </div>
        </div>
        <div class="group">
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
        <button type="button" class="btn btn-primary" data-begin ${blocked ? "disabled" : ""}>Begin</button>
        ${blocked ? `<p class="help">Range is too narrow.</p><button type="button" class="btn btn-ghost" data-settings>Settings</button>` : ""}
      </section>
    `;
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
    main.querySelector("[data-settings]")?.addEventListener("click", () => api.go("settings"));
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
        <span class="streak-note" data-streak hidden></span>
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
        <div class="sheet pause-card">
          <h2>Paused</h2>
          <button type="button" class="btn btn-primary" data-resume>Resume</button>
          <button type="button" class="btn btn-ghost" data-end>End session</button>
        </div>
      </div>
      <div data-error hidden>
        <p class="help">Range is too narrow.</p>
        <button type="button" class="btn btn-primary" data-fix>Settings</button>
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
  let choiceSignature = "";
  let shownStreak = 0;

  function settings() {
    return api.model.settings;
  }

  function syncChrome() {
    if (api.model.route !== "session") return;
    const snap = practice.snapshot();
    const paused = snap.status === "paused";
    const slot = document.getElementById("top-right");
    let button = document.getElementById("session-pause");
    if (!button) {
      slot.innerHTML = `<button type="button" class="icon-btn icon-swap" id="session-pause" data-tip="Pause" aria-label="Pause practice"><span class="swap-pause">${icons.pause}</span><span class="swap-play">${icons.play}</span></button>`;
      button = slot.querySelector("#session-pause");
      button.addEventListener("click", () => togglePause());
    }
    button.classList.toggle("is-paused", paused);
    button.dataset.tip = paused ? "Resume" : "Pause";
    button.setAttribute("aria-label", paused ? "Resume practice" : "Pause practice");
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

    nodes.timer.hidden = prefs.focusMode;
    if (!prefs.focusMode) nodes.timer.textContent = formatSeconds(snap.elapsedMs);
    if (snap.streak > 1 && snap.status === "asking") {
      const increased = snap.streak > shownStreak;
      nodes.streak.hidden = false;
      nodes.streak.textContent = `Streak ${snap.streak}`;
      if (increased) {
        nodes.streak.classList.remove("pulse");
        void nodes.streak.offsetWidth;
        nodes.streak.classList.add("pulse");
      }
      shownStreak = snap.streak;
    } else if (snap.status === "asking") {
      nodes.streak.hidden = true;
      nodes.streak.classList.remove("pulse");
      shownStreak = snap.streak;
    } else {
      nodes.streak.hidden = true;
    }

    nodes.pause.hidden = snap.status !== "paused";
    nodes.error.hidden = snap.status !== "error";
    nodes.reveal.hidden = !(prefs.multipleAttempts && snap.status === "asking");
    nodes.replay.hidden = prefs.stimulus === "visual" || (snap.status !== "asking" && snap.status !== "feedback");

    if (snap.status === "error") {
      nodes.choices.innerHTML = "";
      choiceSignature = "";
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
    if (prefs.stimulus === "audio") {
      if (!nodes.paper.querySelector(".listen")) {
        nodes.paper.innerHTML = `<div class="listen"><strong>Listen</strong></div>`;
      }
    } else {
      renderStaff(nodes.paper, question, { noteStyle: prefs.noteStyle });
    }
    const signature = `${question.mode}:${question.choices.map((choice) => choice.id).join(",")}`;
    if (signature !== choiceSignature) {
      choiceSignature = signature;
      nodes.choices.className = `choices ${question.mode}`;
      nodes.choices.style.gridTemplateColumns = "";
      nodes.choices.style.gridTemplateRows = "";
      nodes.choices.innerHTML = question.choices.map((choice) => `
        <button type="button" class="choice" data-id="${esc(choice.id)}" aria-label="${esc(choice.spoken || choice.label)}">${esc(choice.label)}</button>
      `).join("");
      if (question.mode === "notes") placeNoteKeys(nodes.choices);
    } else {
      nodes.choices.querySelectorAll(".choice").forEach((button) => {
        button.className = "choice";
        button.disabled = false;
        button.setAttribute("aria-invalid", "false");
      });
    }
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
  const title = result.reason === "time" ? "Time's up" : result.reason === "ended" ? "Session ended" : "Session complete";
  const points = scoreSession(result);
  main.innerHTML = `
    <section class="stack">
      <div class="result-hero">
        <h2>${esc(title)}</h2>
        ${rollScore(result.accuracy)}
        <p class="lede">${result.correct} of ${result.questionsAnswered} ${result.mode === "notes" ? "notes" : "chords"} · ${esc(labelDifficulty(result.difficulty))} · ${formatSeconds(result.avgReactionMs)} average · ${points} points</p>
      </div>
      <p class="lede">${esc(compare)}</p>
      <button type="button" class="btn btn-primary" data-again>Practice again</button>
      <button type="button" class="btn btn-ghost" data-home>Home</button>
    </section>
  `;
  if (result.reason === "complete") celebrate(main.querySelector(".result-hero"));
  main.querySelector("[data-again]").addEventListener("click", () => api.practiceAgain(result));
  main.querySelector("[data-home]").addEventListener("click", () => api.go("home"));
  return () => {};
}

function mountProgress(main, api) {
  const filter = api.model.progressFilter || "all";
  const sessions = [...api.model.sessions].reverse().filter((session) => filter === "all" || session.mode === filter);
  const chronological = sessions.slice().reverse();
  const streak = practiceStreak(api.model.sessions);
  const run = bestRun(api.model.sessions);
  const points = pointsTotal(api.model.sessions);
  const total = api.model.sessions.reduce((sum, session) => sum + session.questionsAnswered, 0);
  const timeLabel = formatSpan(api.model.sessions.reduce((sum, session) => sum + (session.durationMs || 0), 0));

  main.innerHTML = `
    <section class="stack">
      <div class="stat-grid">
        <div>
          <span class="stat-label">Days</span>
          <strong class="figure">${streak}</strong>
        </div>
        <div>
          <span class="stat-label">Best run</span>
          <strong class="figure">${run}</strong>
        </div>
        <div>
          <span class="stat-label">Points</span>
          <strong class="figure">${points}</strong>
        </div>
        <div>
          <span class="stat-label">Questions</span>
          <strong class="figure">${total}</strong>
        </div>
        <div>
          <span class="stat-label">Sessions</span>
          <strong class="figure">${api.model.sessions.length}</strong>
        </div>
        <div>
          <span class="stat-label">Time</span>
          <strong class="figure">${timeLabel}</strong>
        </div>
      </div>
      ${chronological.length > 1 ? `<div>
        <div class="chart-block">
          <span class="stat-label">Accuracy</span>
          ${sparkline(chronological.map((session) => Math.round(session.accuracy * 100)))}
        </div>
        <div class="chart-block">
          <span class="stat-label">Speed</span>
          ${sparkline(chronological.map((session) => session.avgReactionMs), { invert: true })}
        </div>
      </div>` : ""}
      <div class="chips" role="group" aria-label="Filter history">
        ${chip("all", "All", filter)}
        ${chip("notes", "Notes", filter)}
        ${chip("chords", "Chords", filter)}
      </div>
      ${sessions.length ? `<div>
        <p class="section-label">History</p>
        ${sessions.map((session, index) => historyBlock(session, index)).join("")}
        ${sessions.length > 8 ? `<button type="button" class="row" data-more>Show more</button>` : ""}
      </div>` : `<p class="help">None yet.</p>`}
      <div>
        <p class="section-label">Badges</p>
        <div class="badges">
          ${achievements(api.model.sessions, streak).map((badge) => `<span class="badge" data-earned="${badge.earned}">${esc(badge.name)}</span>`).join("")}
        </div>
      </div>
    </section>
  `;
  main.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      api.model.progressFilter = button.dataset.filter;
      api.go("progress");
    });
  });
  main.querySelector("[data-more]")?.addEventListener("click", (event) => {
    main.querySelectorAll(".history-item[hidden]").forEach((item) => {
      item.hidden = false;
    });
    event.currentTarget.remove();
  });
  return () => {};
}

function mountSettings(main, api) {
  const settings = api.model.settings;
  const profile = api.model.profile;
  main.innerHTML = `
    <section class="stack">
      <div class="group">
        <p class="section-label">Profile</p>
        <label class="field">Name
          <input type="text" data-name maxlength="24" autocomplete="nickname" value="${esc(profile.name)}" placeholder="Your name">
        </label>
      </div>
      <div class="group">
        <p class="section-label">Appearance</p>
        <div class="seg" role="radiogroup" aria-label="Theme">
          ${segButton("theme", "dark", "Dark", settings.theme)}
          ${segButton("theme", "light", "Light", settings.theme)}
          ${segButton("theme", "system", "System", settings.theme)}
        </div>
        ${switchRow("focusMode", "Focus mode", settings.focusMode)}
      </div>
      <div class="group">
        <p class="section-label">Sound</p>
        ${switchRow("muted", "Mute", settings.muted)}
        <label class="field">Volume
          <input type="range" min="0" max="100" step="1" data-volume value="${Math.round(settings.volume * 100)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(settings.volume * 100)}">
        </label>
        <div class="seg" role="radiogroup" aria-label="Tone">
          ${segButton("tone", "soft", "Softer", settings.tone)}
          ${segButton("tone", "bright", "Brighter", settings.tone)}
        </div>
        ${switchRow("ambient", "Ambient", settings.ambient)}
        ${switchRow("haptics", "Haptics", settings.haptics)}
        <button type="button" class="row" data-preview>Preview tone</button>
      </div>
      <div class="group">
        <p class="section-label">Show</p>
        <div class="seg" role="radiogroup" aria-label="What a question shows">
          ${segButton("stimulus", "both", "Both", settings.stimulus)}
          ${segButton("stimulus", "audio", "Audio only", settings.stimulus)}
          ${segButton("stimulus", "visual", "Staff only", settings.stimulus)}
        </div>
      </div>
      <div class="group">
        <p class="section-label">Clef</p>
        <div class="seg" role="radiogroup" aria-label="Clef">
          ${segButton("clef", "treble", "Treble", settings.clef)}
          ${segButton("clef", "bass", "Bass", settings.clef)}
          ${segButton("clef", "both", "Both", settings.clef)}
        </div>
      </div>
      <div class="group">
        <p class="section-label">Note heads</p>
        <div class="seg" role="radiogroup" aria-label="Note heads">
          ${segButton("noteStyle", "solid", "Solid", settings.noteStyle)}
          ${segButton("noteStyle", "open", "Open", settings.noteStyle)}
          ${segButton("noteStyle", "mixed", "Mixed", settings.noteStyle)}
        </div>
      </div>
      <details class="range-menu" data-range-menu>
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
      <div class="group">
        <p class="section-label">Key</p>
        <div class="seg" role="radiogroup" aria-label="Key signature">
          ${segButton("keyMode", "off", "Off", settings.keyMode)}
          ${segButton("keyMode", "specific", "One key", settings.keyMode)}
          ${segButton("keyMode", "random", "Random", settings.keyMode)}
        </div>
        <select data-key aria-label="Key" ${settings.keyMode === "specific" ? "" : "hidden"}>${keyOptions(settings.keyId)}</select>
        ${switchRow("accidentals", "Accidentals", settings.accidentals)}
        ${switchRow("multipleAttempts", "Multiple attempts", settings.multipleAttempts)}
      </div>
      <div class="group">
        <p class="section-label">Daily goal</p>
        <div class="stepper">
          <button type="button" data-goal="-5" aria-label="Lower daily goal">−</button>
          <strong data-goal-value>${settings.dailyGoal} questions</strong>
          <button type="button" data-goal="5" aria-label="Raise daily goal">+</button>
        </div>
      </div>
      <div class="group">
        <p class="section-label">Data</p>
        <div class="rows">
          <button type="button" class="row" data-export>Export</button>
          <button type="button" class="row" data-import>Import</button>
          <button type="button" class="row row-danger hold-erase" data-clear><span class="hold-fill" aria-hidden="true"></span><span>Hold to erase</span></button>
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
      const patch = { [key]: value };
      if (key === "noteStyle") patch.noteStyleSet = true;
      api.updateSettings(patch, key === "theme" ? button : null);
      main.querySelectorAll(`[data-seg="${key}"]`).forEach((item) => {
        item.setAttribute("aria-checked", item.dataset.value === value ? "true" : "false");
      });
      if (key === "noteStyle") paintOpenRange();
      if (key === "keyMode") {
        const select = main.querySelector("[data-key]");
        select.hidden = value !== "specific";
        select.disabled = value !== "specific";
      }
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
    }, { noteStyle: api.model.settings.noteStyle });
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
        const end = button.closest(".range-end");
        end.classList.remove("shake");
        void end.offsetWidth;
        end.classList.add("shake");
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
    event.target.hidden = false;
    event.target.disabled = false;
  });

  main.querySelectorAll("[data-goal]").forEach((button) => {
    button.addEventListener("click", () => {
      const goal = clamp(api.model.settings.dailyGoal + Number(button.dataset.goal), 5, 50);
      api.updateSettings({ dailyGoal: goal });
      main.querySelector("[data-goal-value]").textContent = `${goal} questions`;
    });
  });

  main.querySelector("[data-export]").addEventListener("click", () => api.exportData());
  main.querySelector("[data-import]").addEventListener("click", () => main.querySelector("[data-file]").click());
  main.querySelector("[data-file]").addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) api.importData(file);
  });
  bindHoldErase(main.querySelector("[data-clear]"), () => api.clearData());
  return () => {};
}

function bindHoldErase(button, onHold) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = 0;
  let holding = false;
  let finished = false;
  const fill = button.querySelector(".hold-fill");

  button.addEventListener("click", (event) => {
    if (finished) {
      finished = false;
      return;
    }
    if (reduce || event.detail === 0) onHold();
  });
  if (reduce) return;

  const cancel = () => {
    if (!holding) return;
    const width = getComputedStyle(fill).width;
    holding = false;
    window.clearTimeout(timer);
    button.classList.remove("is-holding");
    fill.style.transition = "none";
    fill.style.width = width;
    void fill.offsetWidth;
    fill.style.transition = "width 0.2s linear";
    fill.style.width = "0";
  };

  button.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    holding = true;
    fill.style.transition = "";
    fill.style.width = "";
    button.classList.add("is-holding");
    timer = window.setTimeout(() => {
      holding = false;
      finished = true;
      button.classList.remove("is-holding");
      fill.style.width = "";
      onHold();
    }, 2000);
  });
  button.addEventListener("pointerup", cancel);
  button.addEventListener("pointerleave", cancel);
  button.addEventListener("pointercancel", cancel);
}

function rollScore(ratio) {
  const text = formatPercent(ratio);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !/^\d+%$/.test(text)) {
    return `<div class="score">${esc(text)}</div>`;
  }
  const digits = [...text].map((ch) => {
    if (!/\d/.test(ch)) return `<span class="roll-static">${esc(ch)}</span>`;
    return `<span class="roll-digit" aria-hidden="true"><span>${esc(ch)}</span></span>`;
  }).join("");
  return `<div class="score roll-score"><span class="sr-only">${esc(text)}</span>${digits}</div>`;
}

function celebrate(root) {
  if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  const colors = ["var(--teal)", "color-mix(in srgb, var(--teal) 62%, white)", "var(--paper)"];
  const count = 24;
  for (let i = 0; i < count; i += 1) {
    const bit = document.createElement("span");
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const dist = 54 + (i % 4) * 16;
    const x = Math.round(Math.cos(angle) * (dist + 36));
    const y = Math.round(Math.sin(angle) * dist);
    bit.style.setProperty("--x", `${x}px`);
    bit.style.setProperty("--y", `${y}px`);
    bit.style.setProperty("--r", `${(i % 2 ? 1 : -1) * (40 + (i % 6) * 28)}deg`);
    bit.style.setProperty("--d", `${(i % 7) * 0.02}s`);
    bit.style.setProperty("--c", colors[i % colors.length]);
    bit.style.setProperty("--w", i % 3 === 0 ? "6px" : "8px");
    bit.style.setProperty("--h", i % 3 === 0 ? "6px" : "11px");
    bit.style.setProperty("--rad", i % 3 === 0 ? "99px" : "2px");
    layer.append(bit);
  }
  root.append(layer);
  window.setTimeout(() => layer.remove(), 1400);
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

function placeNoteKeys(container) {
  container.style.gridTemplateColumns = "repeat(5, var(--key))";
  container.style.gridTemplateRows = "";
  container.querySelectorAll(".choice").forEach((button) => {
    button.style.gridColumn = "";
    button.style.gridRow = "";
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

function historyBlock(session, index) {
  const delay = index < 6 ? ` style="--i:${index}"` : "";
  const hidden = index >= 8 ? " hidden" : "";
  return `
    <div class="history-item"${delay}${hidden}>
      <span>
        <strong>${esc(labelMode(session.mode))} · ${esc(labelDifficulty(session.difficulty))}</strong>
        <span>${esc(formatWhen(session.startedAt))}</span>
      </span>
      <span>${formatPercent(session.accuracy)} · ${formatSeconds(session.avgReactionMs)}</span>
    </div>
  `;
}

function canPractice(settings, setup) {
  const clefs = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const key = settings.keyMode === "specific" ? keyById(settings.keyId) : keyById("C");
  return clefs.some((clef) => choiceCount(settings, clef, setup.difficulty, setup.mode, key) > 0);
}

function comparisonSentence(result, delta) {
  const mode = result.mode === "notes" ? "notes" : "chords";
  if (!delta) return `First saved ${mode} session.`;
  const accuracy = delta.accuracyPoints === 0
    ? "Accuracy unchanged"
    : delta.accuracyPoints > 0
      ? `Accuracy up ${delta.accuracyPoints} points`
      : `Accuracy down ${Math.abs(delta.accuracyPoints)} points`;
  const speedHeld = Math.abs(delta.msFaster) < 40;
  if (delta.accuracyPoints === 0 && speedHeld) return `Same as your last ${mode} session.`;
  if (speedHeld) return `${accuracy}. Same speed as last time.`;
  const speed = delta.msFaster > 0 ? `${delta.msFaster} ms faster` : `${Math.abs(delta.msFaster)} ms slower`;
  return `${accuracy}, ${speed}.`;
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


