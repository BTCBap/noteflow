/**
 * NoteFlow shell: navigation, saved settings, and the practice lifecycle.
 * Screens render themselves; this file keeps the data and the audio engine.
 */

import { createAudio } from "./audio.js";
import { icons } from "./icons.js";
import { createPractice } from "./practice.js";
import { previousLike } from "./stats.js";
import { addSession, clearAll, loadAll, replaceAll, saveProfile, saveSettings } from "./storage.js";
import { dayKey, esc } from "./util.js";
import { mount } from "./views.js";

const audio = createAudio();
const main = document.getElementById("main");
const model = {
  route: "home",
  profile: null,
  settings: null,
  sessions: [],
  practice: null,
  result: null,
  resultPrevious: null,
  progressFilter: "all",
  installEvent: null,
  sessionPaint: null,
  syncSessionChrome: null,
};

const api = {
  model,
  go,
  startPractice,
  practiceAgain,
  updateSettings,
  updateProfile,
  audio,
  haptic,
  say,
  toast,
  install,
  exportData,
  importData,
  clearData,
};

let destroyView = () => {};
let toastTimer = 0;
let closeAsk = null;

function dismissAsk() {
  if (closeAsk) closeAsk("dismissed");
}

document.getElementById("tabbar").innerHTML = [
  ["home", "Home", icons.home],
  ["practice", "Practice", icons.practice],
  ["progress", "Progress", icons.progress],
  ["settings", "Settings", icons.settings],
].map(([route, label, icon]) => `
  <button type="button" class="tab" data-route="${route}">
    ${icon}
    <span>${label}</span>
  </button>
`).join("");

document.getElementById("tabbar").addEventListener("click", (event) => {
  const button = event.target.closest("[data-route]");
  if (button) requestLeave(button.dataset.route);
});

document.addEventListener("pointerdown", () => audio.unlock(), { passive: true });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden || model.route !== "session" || !model.practice || model.practice.isOver()) return;
  const status = model.practice.snapshot().status;
  if (status === "asking" || status === "feedback") {
    model.practice.pause();
    audio.stopQuestion();
  }
});
document.addEventListener("keydown", (event) => {
  const modalOpen = document.getElementById("modal") && !document.getElementById("modal").hidden;
  if (!modalOpen && event.key === "Escape" && model.route === "session" && model.practice && !model.practice.isOver()) {
    const status = model.practice.snapshot().status;
    if (status === "paused") document.querySelector("[data-resume]")?.click();
    else if (status === "asking" || status === "feedback") {
      model.practice.pause();
      audio.stopQuestion();
    }
  }
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (model.settings?.theme === "system") applyTheme("system");
});
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  model.installEvent = event;
  if (model.route === "home") go("home");
});

lockAppHeight();
window.addEventListener("pageshow", lockAppHeight);
window.addEventListener("resize", lockAppHeight);
boot();

function lockAppHeight() {
  if (navigator.standalone) document.documentElement.style.setProperty("--app-height", "100vh");
}

async function boot() {
  const data = await loadAll();
  model.profile = data.profile;
  model.settings = data.settings;
  model.sessions = data.sessions;
  applyTheme(model.settings.theme);
  audio.apply(model.settings);
  go("home");
  if ("serviceWorker" in navigator) {
    if (navigator.serviceWorker.controller) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
    }
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function go(route) {
  dismissAsk();
  destroyView();
  destroyView = () => {};
  model.route = route;
  renderChrome();
  main.innerHTML = "";
  main.classList.remove("session-main");
  destroyView = mount(main, api) || (() => {});
  main.scrollTop = 0;
}

async function requestLeave(route) {
  if (model.route !== "session" || !model.practice || model.practice.isOver()) {
    go(route);
    return;
  }
  const answered = model.practice.snapshot().answeredCount;
  if (!answered) {
    go(route);
    return;
  }
  const choice = await ask({
    title: "Leave this session?",
    body: "You can save what you have finished, or drop this round.",
    dismiss: "stay",
    actions: [
      { id: "save", label: "End and save", style: "btn-primary" },
      { id: "drop", label: "Leave without saving", style: "btn-danger" },
      { id: "stay", label: "Keep practicing", style: "btn-ghost" },
    ],
  });
  if (choice === "save" && model.practice && !model.practice.isOver()) model.practice.end();
  else if (choice === "drop") go(route);
}

function startPractice(setup) {
  audio.unlock();
  const next = {
    mode: setup.mode === "chords" ? "chords" : "notes",
    difficulty: setup.difficulty || "easy",
    limitType: setup.limitType === "time" ? "time" : "questions",
    questionCount: setup.questionCount || 10,
    minutes: setup.minutes || 3,
  };
  Object.assign(model.settings.lastSetup, next);
  saveSettings(model.settings);
  audio.apply(model.settings);
  model.practice = createPractice({
    settings: model.settings,
    mode: next.mode,
    difficulty: next.difficulty,
    limitType: next.limitType,
    limitValue: next.limitType === "time" ? next.minutes : next.questionCount,
    onUpdate: (snap) => model.sessionPaint?.(snap),
    onFinish: handleFinish,
  });
  go("session");
}

function practiceAgain(result) {
  startPractice({
    mode: result.mode,
    difficulty: result.difficulty,
    limitType: result.limitType,
    questionCount: result.limitType === "questions" ? result.limitValue : model.settings.lastSetup.questionCount,
    minutes: result.limitType === "time" ? result.limitValue : model.settings.lastSetup.minutes,
  });
}

async function handleFinish(result) {
  const previous = previousLike(model.sessions, result);
  model.practice = null;
  audio.stopQuestion();
  if (!result.questionsAnswered) {
    if (result.reason === "time") toast("Time ran out before an answer.");
    go("home");
    return;
  }
  try {
    await addSession(result);
  } catch {
    toast("Couldn't save this session on the device.");
  }
  model.sessions.push(result);
  model.result = result;
  model.resultPrevious = previous;
  go("results");
}

function updateSettings(patch) {
  Object.assign(model.settings, patch);
  saveSettings(model.settings);
  if (Object.prototype.hasOwnProperty.call(patch, "theme")) applyTheme(model.settings.theme);
  audio.apply(model.settings);
}

function updateProfile(patch) {
  Object.assign(model.profile, patch);
  saveProfile(model.profile);
}

function renderChrome() {
  const titles = {
    home: "NoteFlow",
    practice: "Practice",
    session: "Practice",
    results: "Results",
    progress: "Progress",
    settings: "Settings",
  };
  document.getElementById("top-title").textContent = titles[model.route] || "NoteFlow";
  document.body.dataset.route = model.route;
  const right = document.getElementById("top-right");
  if (model.route === "session") {
    right.innerHTML = "";
    model.syncSessionChrome?.(true);
  } else if (model.route === "settings") {
    right.innerHTML = "";
  } else {
    right.innerHTML = `<button type="button" class="icon-btn" id="open-settings" aria-label="Settings">${icons.settings}</button>`;
    document.getElementById("open-settings").addEventListener("click", () => requestLeave("settings"));
  }
  const current = tabFor(model.route);
  document.querySelectorAll(".tab").forEach((tab) => {
    if (tab.dataset.route === current) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
}

function tabFor(route) {
  if (route === "practice" || route === "session" || route === "results") return "practice";
  if (route === "progress" || route === "settings") return route;
  return "home";
}

function applyTheme(theme) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme !== "light" && systemDark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0c1220" : "#e7eef2";
}

function haptic(kind) {
  if (!model.settings?.haptics || typeof navigator.vibrate !== "function") return;
  navigator.vibrate(kind === "ok" ? 12 : [8, 30, 10]);
}

function say(text) {
  const live = document.getElementById("live");
  live.textContent = "";
  window.setTimeout(() => {
    live.textContent = text;
  }, 30);
}

function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

async function install() {
  if (!model.installEvent) return;
  model.installEvent.prompt();
  await model.installEvent.userChoice;
  model.installEvent = null;
  if (model.route === "home") go("home");
}

function exportData() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: model.profile,
    settings: model.settings,
    sessions: model.sessions,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `noteflow-backup-${dayKey(new Date())}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast("Backup downloaded.");
}

async function importData(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    toast("That file isn't a NoteFlow backup.");
    return;
  }
  if (!data || data.version !== 1 || !Array.isArray(data.sessions)) {
    toast("That file isn't a NoteFlow backup.");
    return;
  }
  const choice = await ask({
    title: "Replace data on this device?",
    body: "Importing overwrites your name, settings, and session history.",
    dismiss: "cancel",
    actions: [
      { id: "import", label: "Replace data", style: "btn-primary" },
      { id: "cancel", label: "Cancel", style: "btn-ghost" },
    ],
  });
  if (choice !== "import") return;
  try {
    const next = await replaceAll(data);
    model.profile = next.profile;
    model.settings = next.settings;
    model.sessions = next.sessions;
    applyTheme(model.settings.theme);
    audio.apply(model.settings);
    toast("Backup restored.");
    go("settings");
  } catch {
    toast("Couldn't read that backup.");
  }
}

async function clearData() {
  const choice = await ask({
    title: "Erase everything on this device?",
    body: "Sessions, streaks, your name, and settings will be removed. This can't be undone.",
    dismiss: "cancel",
    actions: [
      { id: "erase", label: "Erase data", style: "btn-danger" },
      { id: "cancel", label: "Cancel", style: "btn-ghost" },
    ],
  });
  if (choice !== "erase") return;
  await clearAll();
  const fresh = await loadAll();
  model.profile = fresh.profile;
  model.settings = fresh.settings;
  model.sessions = fresh.sessions;
  model.result = null;
  applyTheme(model.settings.theme);
  audio.apply(model.settings);
  toast("Data erased.");
  go("settings");
}

function ask({ title, body, actions, dismiss }) {
  if (closeAsk) return Promise.resolve(dismiss);
  const root = document.getElementById("modal");
  root.hidden = false;
  root.innerHTML = `
    <div class="modal-back">
      <div class="card modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <h2 id="modal-title">${esc(title)}</h2>
        <p>${esc(body)}</p>
        ${actions.map((action) => `<button type="button" class="btn ${action.style}" data-action="${esc(action.id)}">${esc(action.label)}</button>`).join("")}
      </div>
    </div>
  `;
  return new Promise((resolve) => {
    const close = (value) => {
      if (closeAsk !== close) return;
      closeAsk = null;
      root.hidden = true;
      root.innerHTML = "";
      document.removeEventListener("keydown", onKey);
      resolve(value);
    };
    closeAsk = close;
    const onKey = (event) => {
      if (event.key === "Escape") close(dismiss);
    };
    document.addEventListener("keydown", onKey);
    root.querySelector(".modal-back").addEventListener("click", (event) => {
      if (event.target === event.currentTarget) close(dismiss);
    });
    root.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", () => close(button.dataset.action));
    });
    root.querySelector("[data-action]").focus();
  });
}
