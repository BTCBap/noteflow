import test from "node:test";
import assert from "node:assert/strict";
import { createPractice } from "../js/practice.js";
import { bestRun, pointsOnDay, pointsTotal, scoreSession } from "../js/stats.js";
import { DEFAULT_SETTINGS, mergeSettings } from "../js/storage.js";

function harness(patch = {}, limitValue = 3) {
  let time = 5000;
  const queued = [];
  let result = null;
  const settings = {
    ...DEFAULT_SETTINGS,
    clef: "treble",
    keyMode: "off",
    accidentals: false,
    multipleAttempts: true,
    stimulus: "both",
    ...patch,
  };
  const practice = createPractice({
    settings,
    mode: "notes",
    difficulty: "easy",
    limitType: "questions",
    limitValue,
    now: () => time,
    later: (fn) => {
      queued.push(fn);
      return queued.length;
    },
    cancelLater: (id) => {
      if (id) queued[id - 1] = null;
    },
    every: () => 1,
    cancelEvery: () => {},
    onFinish: (value) => {
      result = value;
    },
  });
  practice.start();
  return {
    practice,
    result: () => result,
    setTime: (value) => {
      time = value;
    },
    flush() {
      const fn = queued.pop();
      if (fn) fn();
    },
  };
}

test("multiple attempts time the correct tap and ignore misses", () => {
  const session = harness();
  const question = session.practice.snapshot().question;
  session.setTime(6200);
  session.practice.answer("nope");
  assert.equal(session.practice.snapshot().answeredCount, 0);
  assert.equal(session.practice.snapshot().status, "asking");
  session.setTime(7800);
  session.practice.answer(question.answerId);
  const snap = session.practice.snapshot();
  assert.equal(snap.answeredCount, 1);
  assert.equal(snap.correctCount, 1);
  assert.equal(snap.elapsedMs, 2800);
  assert.equal(snap.feedback, "correct");
});

test("one attempt ends the question on the first tap", () => {
  const session = harness({ multipleAttempts: false });
  session.setTime(6400);
  session.practice.answer("nope");
  const snap = session.practice.snapshot();
  assert.equal(snap.answeredCount, 1);
  assert.equal(snap.correctCount, 0);
  assert.equal(snap.reveal, true);
  assert.equal(snap.elapsedMs, 1400);
  assert.equal(snap.streak, 0);
});

test("pause time is left out of the reaction time", () => {
  const session = harness();
  const answerId = session.practice.snapshot().question.answerId;
  session.setTime(6000);
  session.practice.pause();
  session.setTime(9000);
  session.practice.resume();
  session.setTime(9600);
  session.practice.answer(answerId);
  assert.equal(session.practice.snapshot().elapsedMs, 1600);
});

test("the question limit ends the session after the last answer is shown", () => {
  const session = harness({}, 1);
  const answerId = session.practice.snapshot().question.answerId;
  session.setTime(6100);
  session.practice.answer(answerId);
  assert.equal(session.result(), null);
  session.flush();
  assert.equal(session.result().questionsAnswered, 1);
  assert.equal(session.result().accuracy, 1);
  assert.equal(session.result().reason, "complete");
  assert.equal(session.result().bestReactionMs, 1100);
});

test("points reward correct answers and a faster average", () => {
  assert.equal(scoreSession(null), 0);
  assert.equal(scoreSession({}), 0);
  assert.equal(scoreSession({ correct: 0, avgReactionMs: 500 }), 0);
  assert.equal(scoreSession({ correct: 3, avgReactionMs: 1500 }), 42);
  assert.equal(scoreSession({ correct: 3, avgReactionMs: 3000 }), 36);
  assert.equal(scoreSession({ correct: 3, avgReactionMs: 5000 }), 30);
});

test("day points and the best run read old sessions as zero", () => {
  const sessions = [
    { startedAt: "2026-12-25T12:00:00", correct: 2, avgReactionMs: 1000, bestStreak: 2 },
    { startedAt: "2026-12-24T12:00:00", correct: 4, avgReactionMs: 1000, bestStreak: 5 },
    { startedAt: "2026-12-25T18:00:00" },
  ];
  assert.equal(pointsOnDay(sessions, "2026-12-25"), 28);
  assert.equal(pointsTotal(sessions), 84);
  assert.equal(bestRun(sessions), 5);
  assert.equal(bestRun([{}]), 0);
});

test("note heads stay open until the player picks a style", () => {
  assert.equal(mergeSettings({ volume: 0.5 }).noteStyle, "open");
  assert.equal(mergeSettings({ noteStyle: "solid" }).noteStyle, "open");
  assert.equal(mergeSettings({ noteStyle: "solid", noteStyleSet: true }).noteStyle, "solid");
  assert.equal(mergeSettings({ noteStyle: "mixed", noteStyleSet: true }).noteStyle, "mixed");
  assert.equal(mergeSettings({ noteStyle: "nope", noteStyleSet: true }).noteStyle, "open");
});
