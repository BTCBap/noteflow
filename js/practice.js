/**
 * One practice session.
 *
 * Reaction time runs from the moment a question is shown until the first
 * correct tap, or until the final tap when multiple attempts are off.
 * Pauses are excluded. The view owns audio, haptics, and drawing — this
 * module only tracks the round.
 */

import { generateQuestion, isChoiceCorrect } from "./theory.js";
import { uid } from "./util.js";

export function createPractice(opts) {
  const now = opts.now || (() => performance.now());
  const later = opts.later || ((fn, ms) => setTimeout(fn, ms));
  const cancelLater = opts.cancelLater || ((id) => clearTimeout(id));
  const every = opts.every || ((fn, ms) => setInterval(fn, ms));
  const cancelEvery = opts.cancelEvery || ((id) => clearInterval(id));

  const settings = opts.settings;
  const mode = opts.mode;
  const difficulty = opts.difficulty;
  const limitType = opts.limitType;
  const limitValue = opts.limitValue;

  let status = "ready";
  let question = null;
  let error = null;
  let startedAt = 0;
  let pausedMs = 0;
  let pausedAt = 0;
  let frozenElapsed = 0;
  let sessionStart = 0;
  let sessionPausedMs = 0;
  let wrongIds = [];
  let chosenId = null;
  let feedback = null;
  let reveal = false;
  let eventSeq = 0;
  let answered = [];
  let streak = 0;
  let bestStreak = 0;
  let bestReactionMs = null;
  let avoidKey = null;
  let interval = 0;
  let advanceTimer = 0;
  let done = false;
  let heldFeedback = false;
  let wallStart = new Date().toISOString();

  function emit() {
    opts.onUpdate?.(snapshot());
  }

  function questionElapsed() {
    if (!startedAt) return 0;
    if (status === "feedback") return frozenElapsed;
    if (status === "paused") return Math.max(0, pausedAt - startedAt - pausedMs);
    return Math.max(0, now() - startedAt - pausedMs);
  }

  function sessionElapsed() {
    if (!sessionStart) return 0;
    const end = status === "paused" ? pausedAt : now();
    return Math.max(0, end - sessionStart - sessionPausedMs);
  }

  function limitReached() {
    if (limitType === "questions") return answered.length >= limitValue;
    return sessionElapsed() >= limitValue * 60000;
  }

  function snapshot() {
    const correctCount = answered.filter((item) => item.correct).length;
    const avgMs = answered.length
      ? answered.reduce((sum, item) => sum + item.ms, 0) / answered.length
      : null;
    return {
      question,
      error,
      status,
      elapsedMs: questionElapsed(),
      sessionElapsedMs: sessionElapsed(),
      answeredCount: answered.length,
      correctCount,
      avgMs,
      streak,
      bestStreak,
      wrongIds: wrongIds.slice(),
      chosenId,
      feedback,
      reveal,
      eventSeq,
      limitType,
      limitValue,
      remainingMs: limitType === "time" ? limitValue * 60000 - sessionElapsed() : null,
    };
  }

  function next() {
    if (done) return;
    feedback = null;
    reveal = false;
    chosenId = null;
    wrongIds = [];
    heldFeedback = false;
    let built = null;
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const candidate = generateQuestion({
        settings,
        difficulty,
        mode,
        avoidKey,
      });
      if (!candidate.error) {
        built = candidate;
        break;
      }
    }
    if (!built) {
      error = "range";
      question = null;
      status = "error";
      emit();
      return;
    }
    error = null;
    question = built;
    avoidKey = built.repeatKey;
    status = "asking";
    startedAt = now();
    pausedMs = 0;
    pausedAt = 0;
    emit();
  }

  function finish(reason) {
    if (done) return;
    done = true;
    status = "done";
    cancelEvery(interval);
    cancelLater(advanceTimer);
    const correctCount = answered.filter((item) => item.correct).length;
    const avg = answered.length
      ? answered.reduce((sum, item) => sum + item.ms, 0) / answered.length
      : 0;
    opts.onFinish?.({
      id: uid(),
      startedAt: wallStart,
      endedAt: new Date().toISOString(),
      mode,
      difficulty,
      accuracy: answered.length ? correctCount / answered.length : 0,
      correct: correctCount,
      questionsAnswered: answered.length,
      avgReactionMs: avg,
      bestReactionMs,
      bestStreak,
      durationMs: Math.round(sessionElapsed()),
      limitType,
      limitValue,
      reason: reason || "complete",
      settings: {
        clef: settings.clef,
        trebleLow: settings.trebleLow,
        trebleHigh: settings.trebleHigh,
        bassLow: settings.bassLow,
        bassHigh: settings.bassHigh,
        keyMode: settings.keyMode,
        keyId: settings.keyId,
        accidentals: settings.accidentals,
        multipleAttempts: settings.multipleAttempts,
        stimulus: settings.stimulus,
        focusMode: settings.focusMode,
      },
    });
  }

  function armAdvance(ms) {
    cancelLater(advanceTimer);
    advanceTimer = later(() => {
      advanceTimer = 0;
      if (done || status === "paused") return;
      if (limitReached()) finish(limitType === "time" ? "time" : "complete");
      else next();
    }, ms);
  }

  function grade(choiceId, viaReveal) {
    if (done || status !== "asking" || !question) return;
    const ms = questionElapsed();
    const correct = !viaReveal && isChoiceCorrect(question, choiceId, settings.stimulus);
    eventSeq += 1;
    chosenId = choiceId;
    if (correct) {
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      if (bestReactionMs == null || ms < bestReactionMs) bestReactionMs = ms;
      answered.push({ correct: true, ms });
      status = "feedback";
      frozenElapsed = ms;
      feedback = "correct";
      reveal = true;
      emit();
      armAdvance(680);
      return;
    }
    if (settings.multipleAttempts && !viaReveal) {
      if (!wrongIds.includes(choiceId)) wrongIds.push(choiceId);
      feedback = "wrong";
      reveal = false;
      emit();
      return;
    }
    streak = 0;
    answered.push({ correct: false, ms });
    status = "feedback";
    frozenElapsed = ms;
    feedback = "wrong";
    reveal = true;
    emit();
    armAdvance(viaReveal ? 900 : 1100);
  }

  function tick() {
    if (done || status === "paused" || status === "ready" || status === "error") return;
    if (limitType === "time" && status === "asking" && limitReached()) {
      finish("time");
      return;
    }
    if (status === "asking") emit();
  }

  return {
    start() {
      if (status !== "ready") return;
      sessionStart = now();
      wallStart = new Date().toISOString();
      interval = every(tick, 100);
      next();
    },
    answer(id) { grade(id, false); },
    reveal() {
      if (settings.multipleAttempts && question) grade(question.answerId, true);
    },
    pause() {
      if (done || status === "paused" || status === "ready" || status === "error") return;
      if (status === "feedback") {
        cancelLater(advanceTimer);
        advanceTimer = 0;
        heldFeedback = true;
      }
      pausedAt = now();
      status = "paused";
      emit();
    },
    resume() {
      if (status !== "paused") return;
      const delta = now() - pausedAt;
      pausedMs += delta;
      sessionPausedMs += delta;
      pausedAt = 0;
      if (heldFeedback) {
        heldFeedback = false;
        status = "asking";
        if (limitReached()) finish(limitType === "time" ? "time" : "complete");
        else next();
        return;
      }
      status = "asking";
      emit();
    },
    end() { finish("ended"); },
    destroy() {
      done = true;
      cancelEvery(interval);
      cancelLater(advanceTimer);
    },
    snapshot,
    isOver() { return done; },
  };
}
