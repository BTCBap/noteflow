/**
 * Device-only persistence.
 * Profile and settings live in localStorage. Session history lives in
 * IndexedDB, with a localStorage fallback if IndexedDB is unavailable.
 */

import { KEYS, parseNatural } from "./theory.js";

const SETTINGS_KEY = "noteflow.settings.v1";
const PROFILE_KEY = "noteflow.profile.v1";
const FALLBACK_KEY = "noteflow.sessions.v1";
const DB_NAME = "noteflow";
const DB_VERSION = 1;

export const DEFAULT_SETTINGS = {
  theme: "dark",
  volume: 0.75,
  muted: false,
  tone: "soft",
  ambient: false,
  haptics: true,
  stimulus: "both",
  focusMode: false,
  clef: "both",
  trebleLow: "C4",
  trebleHigh: "G5",
  bassLow: "G2",
  bassHigh: "C4",
  keyMode: "off",
  keyId: "C",
  accidentals: false,
  noteStyle: "open",
  multipleAttempts: true,
  dailyGoal: 15,
  lastSetup: {
    mode: "notes",
    difficulty: "easy",
    limitType: "questions",
    questionCount: 10,
    minutes: 3,
  },
};

export const DEFAULT_PROFILE = {
  name: "",
  createdAt: null,
};

let dbPromise = null;
let useFallback = false;

function canUseStorage() {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

function readJson(key, fallback) {
  if (!canUseStorage()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (!canUseStorage()) return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function mergeSettings(saved) {
  const base = {
    ...DEFAULT_SETTINGS,
    ...(saved || {}),
    lastSetup: { ...DEFAULT_SETTINGS.lastSetup, ...(saved?.lastSetup || {}) },
  };
  base.volume = clampVolume(base.volume);
  base.dailyGoal = clampGoal(base.dailyGoal);
  if (!["dark", "light", "system"].includes(base.theme)) base.theme = "dark";
  if (!["soft", "bright"].includes(base.tone)) base.tone = "soft";
  if (!["both", "audio", "visual"].includes(base.stimulus)) base.stimulus = "both";
  if (!["treble", "bass", "both"].includes(base.clef)) base.clef = "both";
  if (!["off", "specific", "random"].includes(base.keyMode)) base.keyMode = "off";
  if (base.noteStyleSet !== true || !["solid", "open", "mixed"].includes(base.noteStyle)) base.noteStyle = "open";
  if (!["notes", "chords"].includes(base.lastSetup.mode)) base.lastSetup.mode = "notes";
  if (!["easy", "intermediate", "expert"].includes(base.lastSetup.difficulty)) base.lastSetup.difficulty = "easy";
  if (!["questions", "time"].includes(base.lastSetup.limitType)) base.lastSetup.limitType = "questions";
  base.lastSetup.questionCount = clampCount(base.lastSetup.questionCount, 5, 40, 10);
  base.lastSetup.minutes = clampCount(base.lastSetup.minutes, 1, 20, 3);
  if (!KEYS.some((key) => key.id === base.keyId)) base.keyId = "C";
  fixRange(base, "trebleLow", "trebleHigh", "C4", "G5");
  fixRange(base, "bassLow", "bassHigh", "G2", "C4");
  return base;
}

function fixRange(settings, lowKey, highKey, fallbackLow, fallbackHigh) {
  try {
    const low = parseNatural(settings[lowKey]);
    const high = parseNatural(settings[highKey]);
    if (!(low.midi < high.midi)) {
      settings[lowKey] = fallbackLow;
      settings[highKey] = fallbackHigh;
    }
  } catch {
    settings[lowKey] = fallbackLow;
    settings[highKey] = fallbackHigh;
  }
}

function clampVolume(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.volume;
  return Math.min(1, Math.max(0, n));
}

function clampGoal(value) {
  return clampCount(value, 5, 50, DEFAULT_SETTINGS.dailyGoal);
}

function clampCount(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") {
    useFallback = true;
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }
  dbPromise = new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("sessions")) {
        db.createObjectStore("sessions", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      useFallback = true;
      resolve(null);
    };
  });
  return dbPromise;
}

function storeRequest(mode, fn) {
  return openDb().then((db) => {
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction("sessions", mode);
      const store = tx.objectStore("sessions");
      const request = fn(store);
      if (request) {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } else {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }
    });
  });
}

async function readSessions() {
  if (useFallback) return readJson(FALLBACK_KEY, []);
  const db = await openDb();
  if (!db) return readJson(FALLBACK_KEY, []);
  const rows = await storeRequest("readonly", (store) => store.getAll());
  return Array.isArray(rows) ? rows : [];
}

function sortSessions(sessions) {
  return sessions
    .filter((session) => session && session.id && session.startedAt)
    .sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
}

export async function loadAll() {
  await openDb();
  const profile = { ...DEFAULT_PROFILE, ...readJson(PROFILE_KEY, {}) };
  if (!profile.createdAt) profile.createdAt = new Date().toISOString();
  const settings = mergeSettings(readJson(SETTINGS_KEY, null));
  const sessions = sortSessions(await readSessions());
  writeJson(PROFILE_KEY, profile);
  writeJson(SETTINGS_KEY, settings);
  return { profile, settings, sessions };
}

export function saveSettings(settings) {
  writeJson(SETTINGS_KEY, settings);
}

export function saveProfile(profile) {
  writeJson(PROFILE_KEY, profile);
}

export async function addSession(session) {
  const db = await openDb();
  if (!db || useFallback) {
    const all = readJson(FALLBACK_KEY, []);
    all.push(session);
    writeJson(FALLBACK_KEY, all);
    return;
  }
  await storeRequest("readwrite", (store) => store.put(session));
}

export async function replaceAll({ profile, settings, sessions }) {
  const nextProfile = { ...DEFAULT_PROFILE, ...(profile || {}), createdAt: profile?.createdAt || new Date().toISOString() };
  const nextSettings = mergeSettings(settings);
  const nextSessions = sortSessions(sessions || []);
  writeJson(PROFILE_KEY, nextProfile);
  writeJson(SETTINGS_KEY, nextSettings);
  const db = await openDb();
  if (!db || useFallback) {
    writeJson(FALLBACK_KEY, nextSessions);
    return { profile: nextProfile, settings: nextSettings, sessions: nextSessions };
  }
  await new Promise((resolve, reject) => {
    const tx = db.transaction("sessions", "readwrite");
    const store = tx.objectStore("sessions");
    store.clear();
    for (const session of nextSessions) store.put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  writeJson(FALLBACK_KEY, []);
  return { profile: nextProfile, settings: nextSettings, sessions: nextSessions };
}

export async function clearAll() {
  if (canUseStorage()) {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(FALLBACK_KEY);
  }
  const db = await openDb();
  if (db && !useFallback) {
    await storeRequest("readwrite", (store) => store.clear());
  }
}
