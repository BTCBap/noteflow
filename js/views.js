/**
 * Screens. Each mount fills <main> and returns a cleanup function.
 * Practice timing and pitch choice live in practice.js and theory.js.
 */

import { icons } from "./icons.js";
import { renderStaff } from "./staff.js";
import {
  KEYS,
  activeBounds,
  choiceCount,
  correctChoiceIds,
  keyById,
  qualitiesForDifficulty,
  rangeOptions,
  spokenAnswer,
  voicingsFor,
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
  const quick = `${labelMode(setup.mode)} · ${labelDifficulty(setup.difficulty)} · ${lengthLabel(setup)}`;
  const install = standalone()
    ? ""
    : api.model.installEvent
      ? `<button type="button" class="btn btn-ghost" data-install>Install on this phone</button>`
      : iosHint();

  main.innerHTML = `
    <section class="stack">
      <div>
        <p class="kicker">${esc(greeting(profile.name))}</p>
        <h2>Ready when you are.</h2>
        <p class="lede">A short round of notes or chords. Your times stay on this device.</p>
      </div>
      <div class="stat-grid">
        <article class="card">
          <span class="stat-label">Streak</span>
          <strong>${streak} ${streak === 1 ? "day" : "days"}</strong>
          <p class="help">${streak ? "Nice and steady." : "One round today starts it."}</p>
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
          </div>` : `<p class="help">${recent.length ? "One session so far. Another will draw the trend." : "Your trend shows up after a session."}</p>`}
      </article>
      <button type="button" class="btn btn-primary" data-start>Start practice</button>
      <button type="button" class="btn btn-ghost" data-quick>Quick start · ${esc(quick)}</button>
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
            ${modeButton("notes", "Notes", "Name the pitch on the staff.", setup.mode)}
            ${modeButton("chords", "Chords", "Name the quality: major, minor, seventh…", setup.mode)}
          </div>
        </div>
        <div class="card">
          <p class="section-label">Difficulty</p>
          <div class="seg" role="radiogroup" aria-label="Difficulty">
            ${segButton("difficulty", "easy", "Easy", setup.difficulty)}
            ${segButton("difficulty", "intermediate", "Intermediate", setup.difficulty)}
            ${segButton("difficulty", "expert", "Expert", setup.difficulty)}
          </div>
          <p class="help">${esc(difficultyHelp(setup.difficulty, settings))}</p>
          <p class="help">${esc(boardCopy(settings, setup))}</p>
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
          <p>The clock is stopped. Take a breath.</p>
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
    nodes.choices.innerHTML = question.choices.map((choice) => `
      <button type="button" class="choice" data-id="${esc(choice.id)}" aria-label="${esc(choice.spoken || choice.label)}">${esc(choice.label)}</button>
    `).join("");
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
      <article class="card">
        <span class="stat-label">Accuracy</span>
        ${chronological.length > 1 ? sparkline(chronological.map((session) => Math.round(session.accuracy * 100))) : `<p class="help">Accuracy over time appears after two sessions in this filter.</p>`}
      </article>
      <article class="card">
        <span class="stat-label">Speed · faster is higher</span>
        ${chronological.length > 1 ? sparkline(chronological.map((session) => session.avgReactionMs), { invert: true }) : `<p class="help">Speed over time appears after two sessions in this filter.</p>`}
      </article>
      <div class="chips" role="group" aria-label="Filter history">
        ${chip("all", "All", filter)}
        ${chip("notes", "Notes", filter)}
        ${chip("chords", "Chords", filter)}
      </div>
      <article class="card">
        <p class="section-label">History</p>
        ${sessions.length ? sessions.map((session) => historyBlock(session)).join("") : `<p class="help">No sessions yet. A short round today starts your streak.</p>`}
      </article>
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
        <p class="help">Used only for the greeting. Nothing leaves this phone.</p>
      </div>
      <div class="card">
        <p class="section-label">Appearance</p>
        <div class="seg" role="radiogroup" aria-label="Theme">
          ${segButton("theme", "dark", "Dark", settings.theme)}
          ${segButton("theme", "light", "Light", settings.theme)}
          ${segButton("theme", "system", "System", settings.theme)}
        </div>
        ${switchRow("focusMode", "Focus mode", "Hide the running reaction timer during practice.", settings.focusMode)}
      </div>
      <div class="card">
        <p class="section-label">Sound</p>
        ${switchRow("muted", "Mute", "Silence tones, chimes, and the pad.", settings.muted)}
        <label class="field" style="margin-top:10px">Volume
          <input type="range" min="0" max="100" step="1" data-volume value="${Math.round(settings.volume * 100)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(settings.volume * 100)}">
        </label>
        <div class="seg" role="radiogroup" aria-label="Tone" style="margin-top:10px">
          ${segButton("tone", "soft", "Softer", settings.tone)}
          ${segButton("tone", "bright", "Brighter", settings.tone)}
        </div>
        ${switchRow("ambient", "Ambient pad", "A quiet background drone. Off if you want only the question.", settings.ambient)}
        ${switchRow("haptics", "Haptics", "A short vibration on correct and incorrect taps, when the phone allows it.", settings.haptics)}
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
        <p class="help">Both picks treble or bass for each question.</p>
      </div>
      <div class="card">
        <p class="section-label">Treble range</p>
        <div class="pair">
          ${rangeField("trebleLow", "Lowest", settings.trebleLow)}
          ${rangeField("trebleHigh", "Highest", settings.trebleHigh)}
        </div>
        <p class="help" data-range-error="treble" hidden>The lowest note needs to sit below the highest.</p>
      </div>
      <div class="card">
        <p class="section-label">Bass range</p>
        <div class="pair">
          ${rangeField("bassLow", "Lowest", settings.bassLow)}
          ${rangeField("bassHigh", "Highest", settings.bassHigh)}
        </div>
        <p class="help" data-range-error="bass" hidden>The lowest note needs to sit below the highest.</p>
      </div>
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
        <p class="help">Off means C major: no sharps or flats in the signature. Random stays within easier keys on Easy.</p>
        ${switchRow("accidentals", "Accidentals", "Off: only notes that belong to the key. On: sharps and flats outside the key, more often as difficulty rises.", settings.accidentals)}
        ${switchRow("multipleAttempts", "Multiple attempts", "On: keep going until the right answer. Time is measured to that tap. Off: the first tap is final.", settings.multipleAttempts)}
      </div>
      <div class="card">
        <p class="section-label">Daily goal</p>
        <div class="stepper">
          <button type="button" data-goal="-5" aria-label="Lower daily goal">−</button>
          <strong data-goal-value>${settings.dailyGoal}</strong>
          <button type="button" data-goal="5" aria-label="Raise daily goal">+</button>
        </div>
        <p class="help">Questions per day. The streak counts a day once you finish a session.</p>
      </div>
      <div class="card">
        <p class="section-label">On this device</p>
        <div class="actions">
          <button type="button" class="btn btn-ghost" data-export>Export backup</button>
          <button type="button" class="btn btn-ghost" data-import>Import backup</button>
          <button type="button" class="btn btn-danger" data-clear>Erase all data</button>
        </div>
        <input type="file" accept="application/json,.json" data-file hidden>
        <p class="help">Progress, settings, and your name are stored in this browser only. There is no account.</p>
        ${iosInstallCopy()}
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

  main.querySelectorAll("[data-range]").forEach((select) => {
    select.addEventListener("change", () => {
      const field = select.dataset.range;
      const clef = field.startsWith("treble") ? "treble" : "bass";
      const lowField = clef === "treble" ? "trebleLow" : "bassLow";
      const highField = clef === "treble" ? "trebleHigh" : "bassHigh";
      const next = { ...api.model.settings, [field]: select.value };
      const low = NOTES.indexOf(next[lowField]);
      const high = NOTES.indexOf(next[highField]);
      const error = main.querySelector(`[data-range-error="${clef}"]`);
      if (low < 0 || high < 0 || low >= high) {
        select.value = api.model.settings[field];
        error.hidden = false;
        return;
      }
      error.hidden = true;
      api.updateSettings({ [field]: select.value });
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

function modeButton(mode, title, copy, current) {
  return `<button type="button" class="mode-card" data-mode="${mode}" aria-pressed="${mode === current}">
    <strong>${title}</strong><span>${copy}</span>
  </button>`;
}

function segButton(group, value, label, current) {
  return `<button type="button" data-seg="${group}" data-value="${value}" role="radio" aria-checked="${value === current}">${label}</button>`;
}

function switchRow(key, title, help, on) {
  return `<label class="switch-row">
    <span><span class="row-title">${title}</span><span class="row-help">${help}</span></span>
    <span class="switch">
      <input type="checkbox" data-switch="${key}" ${on ? "checked" : ""} aria-label="${esc(title)}">
      <span class="switch-ui" aria-hidden="true"></span>
    </span>
  </label>`;
}

function rangeField(key, label, value) {
  const options = NOTES.map((note) => `<option value="${note}" ${note === value ? "selected" : ""}>${note}</option>`).join("");
  return `<label class="field">${label}<select data-range="${key}">${options}</select></label>`;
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
    `Treble ${settings.trebleLow}–${settings.trebleHigh}`,
    `Bass ${settings.bassLow}–${settings.bassHigh}`,
    key,
    settings.accidentals ? "Accidentals on" : "Diatonic notes only",
    settings.multipleAttempts ? "Multiple attempts" : "First tap is final",
    { both: "Staff and audio", audio: "Audio only", visual: "Staff only" }[settings.stimulus],
  ];
}

function boardCopy(settings, setup) {
  if (setup.mode === "chords") {
    const key = settings.keyMode === "specific" ? keyById(settings.keyId) : keyById("C");
    const clefs = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
    const names = qualitiesForDifficulty(setup.difficulty).filter((quality) => clefs.some((clef) => {
      const bounds = activeBounds(settings, clef, setup.difficulty);
      return bounds && voicingsFor(quality, bounds, key, settings.accidentals).length > 0;
    })).map((quality) => quality.name);
    if (!names.length) return "No chord at this level fits the key and range.";
    if (settings.clef === "both" || settings.keyMode === "random") {
      return "Chord buttons are every type at this level that fits the signature and your range.";
    }
    return `Chord buttons: ${names.join(", ")}.`;
  }
  if (settings.keyMode === "random") {
    return "Every note that fits the key and your range is on the board. The signature changes each question.";
  }
  const key = settings.keyMode === "specific" ? keyById(settings.keyId) : keyById("C");
  const clefs = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const parts = clefs.map((clef) => {
    const count = choiceCount(settings, clef, setup.difficulty, "notes", key);
    return `${clef === "treble" ? "Treble" : "Bass"} ${count}`;
  });
  return `Note buttons: ${parts.join(" · ")}.`;
}

function canPractice(settings, setup) {
  const clefs = settings.clef === "both" ? ["treble", "bass"] : [settings.clef];
  const key = settings.keyMode === "specific" ? keyById(settings.keyId) : keyById("C");
  return clefs.some((clef) => choiceCount(settings, clef, setup.difficulty, setup.mode, key) > 0);
}

function difficultyHelp(difficulty, settings) {
  const base = {
    easy: "Uses the middle of your range.",
    intermediate: "Opens the range up.",
    expert: "Uses your full range and every chord type NoteFlow teaches.",
  }[difficulty];
  const accidentals = settings.accidentals
    ? " Accidentals outside the key show up more often as the level rises."
    : " Accidentals are off, so only notes that belong to the key appear.";
  return base + accidentals;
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

function iosHint() {
  const ua = navigator.userAgent || "";
  if (!/iphone|ipad|ipod/i.test(ua) || standalone()) return "";
  return `<p class="help">To install on iPhone: Share, then Add to Home Screen.</p>`;
}

function iosInstallCopy() {
  return `<p class="help">Install from the browser menu so NoteFlow opens full screen and keeps working offline after the first visit.</p>`;
}
