/** Progress math: streaks, daily goal, achievements, and sparklines. */

import { dayKey } from "./util.js";

export function questionsOnDay(sessions, day = dayKey()) {
  return sessions
    .filter((session) => dayKey(new Date(session.startedAt)) === day)
    .reduce((sum, session) => sum + (session.questionsAnswered || 0), 0);
}

/**
 * Consecutive practice days ending today, or yesterday if today is still open.
 * A missed day resets the streak. Same-day sessions do not add extra days.
 */
export function practiceStreak(sessions, today = new Date()) {
  const days = new Set(sessions.map((session) => dayKey(new Date(session.startedAt))));
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function sessionDelta(current, previous) {
  if (!previous || !current) return null;
  return {
    accuracyPoints: Math.round((current.accuracy - previous.accuracy) * 100),
    msFaster: Math.round((previous.avgReactionMs || 0) - (current.avgReactionMs || 0)),
  };
}

/** Points for right answers, with a small bonus when the average is quick. */
export function scoreSession(session) {
  const correct = Number(session?.correct) || 0;
  const ms = Number(session?.avgReactionMs) || 0;
  const speed = ms > 0 && ms <= 2000 ? 4 : ms > 0 && ms <= 4000 ? 2 : 0;
  return correct * (10 + speed);
}

export function pointsTotal(sessions) {
  return sessions.reduce((sum, session) => sum + scoreSession(session), 0);
}

export function pointsOnDay(sessions, day = dayKey()) {
  return sessions
    .filter((session) => dayKey(new Date(session.startedAt)) === day)
    .reduce((sum, session) => sum + scoreSession(session), 0);
}

/** Longest run of correct answers inside one saved session. */
export function bestRun(sessions) {
  return sessions.reduce((best, session) => Math.max(best, Number(session?.bestStreak) || 0), 0);
}

export function previousLike(sessions, current) {
  const older = sessions
    .filter((session) => session.id !== current.id && session.mode === current.mode)
    .sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt));
  return older.length ? older[older.length - 1] : null;
}

export function achievements(sessions, streak) {
  const total = sessions.reduce((sum, session) => sum + (session.questionsAnswered || 0), 0);
  const defs = [
    { id: "first", name: "First session", detail: "Finish a practice round", earned: sessions.length >= 1 },
    { id: "ten", name: "10 sessions", detail: "Finish 10 sessions", earned: sessions.length >= 10 },
    { id: "q100", name: "100 questions", detail: "Answer 100 questions", earned: total >= 100 },
    { id: "q500", name: "500 questions", detail: "Answer 500 questions", earned: total >= 500 },
    { id: "streak3", name: "3-day streak", detail: "Practice 3 days in a row", earned: streak >= 3 },
    { id: "streak7", name: "7-day streak", detail: "Practice 7 days in a row", earned: streak >= 7 },
    {
      id: "clean",
      name: "Perfect round",
      detail: "Score 100% on 10 or more questions",
      earned: sessions.some((session) => session.accuracy === 1 && session.questionsAnswered >= 10),
    },
    {
      id: "quick",
      name: "Under 2 seconds",
      detail: "Average under 2 seconds at 80% or better",
      earned: sessions.some((session) => (
        session.questionsAnswered >= 10
        && session.accuracy >= 0.8
        && session.avgReactionMs > 0
        && session.avgReactionMs <= 2000
      )),
    },
  ];
  return defs;
}

/** Tiny inline chart. Values are app-generated numbers, never user text. */
export function sparkline(values, { width = 280, height = 72, invert = false } = {}) {
  if (!values.length) return "";
  if (values.length === 1) {
    return `<svg class="spark" viewBox="0 0 ${width} ${height}" aria-hidden="true"><circle cx="${width / 2}" cy="${height / 2}" r="3.5" fill="currentColor"/></svg>`;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = values.map((value, index) => {
    const x = 6 + (index / (values.length - 1)) * (width - 12);
    let t = (value - min) / span;
    if (invert) t = 1 - t;
    const y = 8 + (1 - t) * (height - 16);
    return [x, y];
  });
  const line = coords.map((point, index) => `${index ? "L" : "M"}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const first = coords[0];
  const area = `${line} L${last[0].toFixed(1)} ${height - 4} L${first[0].toFixed(1)} ${height - 4} Z`;
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><path class="spark-fill" d="${area}"/><path class="spark-line" d="${line}"/></svg>`;
}
