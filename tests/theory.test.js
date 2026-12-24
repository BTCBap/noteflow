import test from "node:test";
import assert from "node:assert/strict";
import {
  activeBounds,
  choiceCount,
  correctChoiceIds,
  generateQuestion,
  isChoiceCorrect,
  keyAlter,
  keyById,
  midiOf,
  chordButtons,
  noteButtons,
  noteChoices,
  parseNatural,
  pitchLabel,
  pitchSpoken,
  printedAccidental,
  qualitiesForDifficulty,
  signatureSlots,
  spellChord,
  staffSteps,
  voicingsFor,
} from "../js/theory.js";
import { practiceStreak, questionsOnDay, sessionDelta } from "../js/stats.js";

const line = (name, clef, steps) => {
  const pitch = parseNatural(name);
  assert.equal(staffSteps(pitch, clef), steps, `${name} on ${clef}`);
};

test("staff lines and middle C", () => {
  line("E4", "treble", 0);
  line("G4", "treble", 2);
  line("B4", "treble", 4);
  line("D5", "treble", 6);
  line("F5", "treble", 8);
  line("G2", "bass", 0);
  line("B2", "bass", 2);
  line("D3", "bass", 4);
  line("F3", "bass", 6);
  line("A3", "bass", 8);
  const c4 = parseNatural("C4");
  assert.equal(staffSteps(c4, "treble"), -2);
  assert.equal(staffSteps(c4, "bass"), 10);
  assert.equal(midiOf(c4), 60);
  assert.equal(midiOf(parseNatural("A4")), 69);
});

test("key signature alters and written positions", () => {
  const G = keyById("G");
  const F = keyById("F");
  const Bb = keyById("Bb");
  const Csharp = keyById("C#");
  assert.equal(keyAlter(G, 3), 1); // F
  assert.equal(keyAlter(G, 0), 0); // C
  assert.equal(keyAlter(F, 6), -1); // B
  assert.equal(keyAlter(Bb, 2), -1); // E
  assert.equal(keyAlter(Bb, 5), 0); // A
  for (let step = 0; step < 7; step += 1) assert.equal(keyAlter(Csharp, step), 1);

  const gTreble = signatureSlots(G, "treble");
  assert.equal(gTreble.length, 1);
  assert.equal(staffSteps(gTreble[0], "treble"), 8); // F5, top line
  const gBass = signatureSlots(G, "bass");
  assert.equal(staffSteps(gBass[0], "bass"), 6); // F3, 4th line

  const cbBass = signatureSlots(keyById("Cb"), "bass");
  assert.equal(cbBass.length, 7);
  assert.equal(staffSteps(cbBass[6], "bass"), -1); // F♭ below the staff

  const sharp7 = signatureSlots(Csharp, "treble");
  assert.deepEqual(
    sharp7.map((slot) => staffSteps(slot, "treble")),
    [8, 5, 9, 6, 3, 7, 4],
  );
});

test("diatonic and chromatic boards", () => {
  const C = keyById("C");
  const G = keyById("G");
  const low = parseNatural("C4");
  const high = parseNatural("G4");
  const diatonic = noteChoices(low, high, C, false).map((note) => note.label);
  assert.deepEqual(diatonic, ["C4", "D4", "E4", "F4", "G4"]);

  const inG = noteChoices(parseNatural("E4"), parseNatural("G4"), G, false).map((note) => note.label);
  assert.ok(inG.includes("F♯4"));
  assert.ok(!inG.includes("F4"));

  const chromatic = noteChoices(low, high, C, true);
  assert.ok(chromatic.some((note) => note.label === "F♯4"));
  assert.ok(chromatic.some((note) => note.label === "F4"));
  assert.equal(new Set(chromatic.map((note) => note.id)).size, chromatic.length);

  const fSharp = chromatic.find((note) => note.midi === 66);
  assert.equal(fSharp.label, "F♯4");
  assert.equal(printedAccidental(noteChoices(parseNatural("F4"), parseNatural("F4"), G, false)[0], G), null);
});

test("B♯4 is the diatonic spelling of midi 72 in C♯ major", () => {
  const key = keyById("C#");
  const notes = noteChoices(parseNatural("A4"), parseNatural("C5"), key, false);
  const soundingC = notes.find((note) => note.midi === 72);
  assert.equal(soundingC.label, "B♯4");
  assert.equal(pitchSpoken(soundingC, key), "B sharp 4");
});

test("chord spelling", () => {
  const c4 = parseNatural("C4");
  const minor = spellChord(c4, qualitiesForDifficulty("easy").find((q) => q.id === "min"));
  assert.deepEqual(minor.map((note) => pitchLabel(note)), ["C4", "E♭4", "G4"]);

  const dim7 = spellChord(c4, qualitiesForDifficulty("expert").find((q) => q.id === "dim7"));
  assert.equal(pitchLabel(dim7[3]), "B𝄫4");
  assert.equal(dim7[3].midi, 69);

  const easy = qualitiesForDifficulty("easy").map((q) => q.id);
  assert.equal(easy.length, 6);
  assert.equal(qualitiesForDifficulty("expert").length, 12);
});

test("accidentals off keeps chord tones inside the key", () => {
  const settings = baseSettings({ accidentals: false, keyMode: "off" });
  const bounds = activeBounds(settings, "treble", "expert");
  const key = keyById("C");
  for (const quality of qualitiesForDifficulty("expert")) {
    for (const voicing of voicingsFor(quality, bounds, key, false)) {
      for (const note of voicing) {
        assert.equal(note.alter, keyAlter(key, note.step), quality.id);
      }
    }
  }
  const aug = qualitiesForDifficulty("easy").find((q) => q.id === "aug");
  assert.equal(voicingsFor(aug, bounds, key, false).length, 0);
  const major = qualitiesForDifficulty("easy").find((q) => q.id === "maj");
  assert.ok(voicingsFor(major, bounds, key, false).length > 0);
});

test("generated questions stay on the board and inside the narrowed range", () => {
  const settings = baseSettings({ accidentals: true, keyMode: "specific", keyId: "G", clef: "treble" });
  const bounds = activeBounds(settings, "treble", "easy");
  for (let i = 0; i < 40; i += 1) {
    const question = generateQuestion({
      settings,
      difficulty: "easy",
      mode: "notes",
      rng: Math.random,
    });
    assert.equal(question.error, undefined);
    assert.equal(question.clef, "treble");
    assert.ok(question.choices.some((choice) => choice.id === question.answerId));
    const note = question.notes[0];
    assert.ok(note.octave * 7 + note.step >= bounds.low.octave * 7 + bounds.low.step);
    assert.ok(note.octave * 7 + note.step <= bounds.high.octave * 7 + bounds.high.step);
    assert.equal(question.choices.length, choiceCount(settings, "treble", "easy", "notes", question.key));
  }
});

test("easy range sits inside the configured range", () => {
  const settings = baseSettings();
  const easy = activeBounds(settings, "treble", "easy");
  const expert = activeBounds(settings, "treble", "expert");
  assert.ok(easy.low.midi >= expert.low.midi);
  assert.ok(easy.high.midi <= expert.high.midi);
  assert.ok(easy.high.midi > easy.low.midi);
});

test("chord questions name the root and the quality", () => {
  const settings = baseSettings({ accidentals: false, keyMode: "off", clef: "treble" });
  const seen = new Set();
  for (let i = 0; i < 30; i += 1) {
    const question = generateQuestion({ settings, difficulty: "easy", mode: "chords", rng: Math.random });
    assert.equal(question.error, undefined);
    const answer = question.choices.find((choice) => choice.id === question.answerId);
    assert.ok(answer);
    assert.match(answer.label, /^[A-G][♯♭]* (major|minor|diminished|sus2|sus4)$/);
    assert.ok(!question.choices.some((choice) => choice.id.endsWith(":aug")));
    assert.ok(!/[0-9]$/.test(answer.label.replace(/sus[24]/, "sus")));
    seen.add(question.answerId);
  }
  assert.ok([...seen].some((id) => id.endsWith(":maj") || id.endsWith(":min")));
});

test("note buttons are letters, with sharps and flats, once per spelling", () => {
  const settings = baseSettings();
  const question = generateQuestion({ settings, difficulty: "easy", mode: "notes", rng: () => 0.2 });
  const labels = question.choices.map((choice) => choice.label);
  assert.ok(labels.includes("C"));
  assert.ok(labels.includes("C♯"));
  assert.ok(labels.includes("D♭"));
  assert.ok(labels.includes("F"));
  assert.ok(!labels.some((label) => /\d/.test(label)));
  assert.equal(new Set(question.choices.map((choice) => choice.id)).size, question.choices.length);
  assert.ok(question.choices.some((choice) => choice.id === question.answerId));
  const buttons = noteButtons({ low: parseNatural("C4"), high: parseNatural("C5") });
  assert.equal(buttons.filter((button) => button.label === "C").length, 1);
  const chords = chordButtons(
    { low: parseNatural("C4"), high: parseNatural("G5") },
    keyById("C"),
    "easy",
    true,
  );
  assert.ok(chords.some((chord) => chord.label === "C major"));
  assert.ok(chords.some((chord) => chord.label === "C minor"));
  assert.equal(chords.filter((chord) => chord.label === "C major").length, 1);
});

test("audio-only accepts enharmonic note names", () => {
  const question = {
    mode: "notes",
    answerId: "0:1",
    notes: [{ midi: 61, step: 0, alter: 1, octave: 4 }],
    choices: [
      { id: "0:1", midi: 1 },
      { id: "1:-1", midi: 1 },
      { id: "1:0", midi: 2 },
    ],
  };
  assert.equal(isChoiceCorrect(question, "1:-1", "audio"), true);
  assert.equal(isChoiceCorrect(question, "1:-1", "both"), false);
  assert.deepEqual(correctChoiceIds(question, "audio").sort(), ["0:1", "1:-1"]);
});

test("streak counts consecutive local days and pauses after a gap", () => {
  const sessions = [
    { startedAt: "2026-04-10T15:00:00", questionsAnswered: 5 },
    { startedAt: "2026-04-11T15:00:00", questionsAnswered: 5 },
    { startedAt: "2026-04-12T15:00:00", questionsAnswered: 2 },
  ];
  assert.equal(practiceStreak(sessions, new Date(2026, 3, 12, 20)), 3);
  assert.equal(practiceStreak(sessions, new Date(2026, 3, 13, 8)), 3);
  assert.equal(practiceStreak(sessions, new Date(2026, 3, 14, 8)), 0);
  assert.equal(questionsOnDay(sessions, "2026-04-12"), 2);
});

test("session delta treats lower time as faster", () => {
  const delta = sessionDelta(
    { accuracy: 0.9, avgReactionMs: 1500 },
    { accuracy: 0.8, avgReactionMs: 1800 },
  );
  assert.equal(delta.accuracyPoints, 10);
  assert.equal(delta.msFaster, 300);
});

function baseSettings(patch = {}) {
  return {
    clef: "treble",
    trebleLow: "C4",
    trebleHigh: "G5",
    bassLow: "G2",
    bassHigh: "C4",
    keyMode: "off",
    keyId: "C",
    accidentals: false,
    ...patch,
  };
}
