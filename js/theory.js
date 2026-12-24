/**
 * Music theory for NoteFlow.
 *
 * Pitches are spelled letters, not just MIDI numbers. A note on the staff is
 * { step, alter, octave }: step 0 is C … step 6 is B, alter is -2…+2.
 * MIDI is derived from that spelling so audio matches what is written.
 *
 * Key signatures change which alter is "expected" for a letter. If the written
 * alter matches the signature, nothing is printed on the notehead. The answer
 * button still uses the sounding name (F♯ in G major, not F), without the octave.
 * Chord buttons name the root and the quality, such as C major.
 */

export const STEPS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
const SHARP_STEPS = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_STEPS = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

const ALTER_GLYPH = { "-2": "𝄫", "-1": "♭", 0: "", 1: "♯", 2: "𝄪" };

/**
 * Signature accidentals, written as [step, octave] in copyist order.
 * Treble sharps zigzag down from F5, with A and B dropped an octave so they
 * stay on the staff. Bass is the same shape, one line lower.
 */
const TREBLE_SHARPS = [[3, 5], [0, 5], [4, 5], [1, 5], [5, 4], [2, 5], [6, 4]];
const TREBLE_FLATS = [[6, 4], [2, 5], [5, 4], [1, 5], [4, 4], [0, 5], [3, 4]];
const BASS_SHARPS = [[3, 3], [0, 3], [4, 3], [1, 3], [5, 2], [2, 3], [6, 2]];
const BASS_FLATS = [[6, 2], [2, 3], [5, 2], [1, 3], [4, 2], [0, 3], [3, 2]];

/** Major and minor keys. `fifths` is +sharps / −flats, matching the circle of fifths. */
export const KEYS = [
  { id: "C", name: "C major", mode: "major", fifths: 0 },
  { id: "G", name: "G major", mode: "major", fifths: 1 },
  { id: "D", name: "D major", mode: "major", fifths: 2 },
  { id: "A", name: "A major", mode: "major", fifths: 3 },
  { id: "E", name: "E major", mode: "major", fifths: 4 },
  { id: "B", name: "B major", mode: "major", fifths: 5 },
  { id: "F#", name: "F♯ major", mode: "major", fifths: 6 },
  { id: "C#", name: "C♯ major", mode: "major", fifths: 7 },
  { id: "F", name: "F major", mode: "major", fifths: -1 },
  { id: "Bb", name: "B♭ major", mode: "major", fifths: -2 },
  { id: "Eb", name: "E♭ major", mode: "major", fifths: -3 },
  { id: "Ab", name: "A♭ major", mode: "major", fifths: -4 },
  { id: "Db", name: "D♭ major", mode: "major", fifths: -5 },
  { id: "Gb", name: "G♭ major", mode: "major", fifths: -6 },
  { id: "Cb", name: "C♭ major", mode: "major", fifths: -7 },
  { id: "Am", name: "A minor", mode: "minor", fifths: 0 },
  { id: "Em", name: "E minor", mode: "minor", fifths: 1 },
  { id: "Bm", name: "B minor", mode: "minor", fifths: 2 },
  { id: "F#m", name: "F♯ minor", mode: "minor", fifths: 3 },
  { id: "C#m", name: "C♯ minor", mode: "minor", fifths: 4 },
  { id: "G#m", name: "G♯ minor", mode: "minor", fifths: 5 },
  { id: "D#m", name: "D♯ minor", mode: "minor", fifths: 6 },
  { id: "A#m", name: "A♯ minor", mode: "minor", fifths: 7 },
  { id: "Dm", name: "D minor", mode: "minor", fifths: -1 },
  { id: "Gm", name: "G minor", mode: "minor", fifths: -2 },
  { id: "Cm", name: "C minor", mode: "minor", fifths: -3 },
  { id: "Fm", name: "F minor", mode: "minor", fifths: -4 },
  { id: "Bbm", name: "B♭ minor", mode: "minor", fifths: -5 },
  { id: "Ebm", name: "E♭ minor", mode: "minor", fifths: -6 },
  { id: "Abm", name: "A♭ minor", mode: "minor", fifths: -7 },
];

const KEY_MAP = new Map(KEYS.map((key) => [key.id, key]));

/**
 * Chord qualities the app teaches. `tier` 1 is Easy, 2 adds Intermediate
 * sevenths, 3 is the full Expert set. Answer buttons are every quality the
 * current difficulty can actually ask — the whole relevant set, not a
 * 4-choice quiz. Expert shows every quality NoteFlow supports.
 * `degrees` are diatonic steps above the root so the chord is spelled in
 * thirds (or seconds/fourths for sus), not respelled enharmonically.
 */
export const QUALITIES = [
  { id: "maj", name: "Major", intervals: [0, 4, 7], degrees: [0, 2, 4], tier: 1 },
  { id: "min", name: "Minor", intervals: [0, 3, 7], degrees: [0, 2, 4], tier: 1 },
  { id: "dim", name: "Diminished", intervals: [0, 3, 6], degrees: [0, 2, 4], tier: 1 },
  { id: "aug", name: "Augmented", intervals: [0, 4, 8], degrees: [0, 2, 4], tier: 1 },
  { id: "sus2", name: "Sus2", intervals: [0, 2, 7], degrees: [0, 1, 4], tier: 1 },
  { id: "sus4", name: "Sus4", intervals: [0, 5, 7], degrees: [0, 3, 4], tier: 1 },
  { id: "dom7", name: "Dominant 7", intervals: [0, 4, 7, 10], degrees: [0, 2, 4, 6], tier: 2 },
  { id: "maj7", name: "Major 7", intervals: [0, 4, 7, 11], degrees: [0, 2, 4, 6], tier: 2 },
  { id: "min7", name: "Minor 7", intervals: [0, 3, 7, 10], degrees: [0, 2, 4, 6], tier: 2 },
  { id: "m7b5", name: "Half-dim 7", intervals: [0, 3, 6, 10], degrees: [0, 2, 4, 6], tier: 3 },
  { id: "dim7", name: "Diminished 7", intervals: [0, 3, 6, 9], degrees: [0, 2, 4, 6], tier: 3 },
  { id: "minmaj7", name: "Minor maj7", intervals: [0, 3, 7, 11], degrees: [0, 2, 4, 6], tier: 3 },
];

const DIFFICULTY_TIER = { easy: 1, intermediate: 2, expert: 3 };

export function keyById(id) {
  return KEY_MAP.get(id) || KEYS[0];
}

export function qualitiesForDifficulty(difficulty) {
  const max = DIFFICULTY_TIER[difficulty] || 1;
  return QUALITIES.filter((quality) => quality.tier <= max);
}

/** Alter applied to a letter by the key signature: -1, 0, or +1. */
export function keyAlter(key, step) {
  if (key.fifths > 0) {
    const index = SHARP_STEPS.indexOf(step);
    return index > -1 && index < key.fifths ? 1 : 0;
  }
  if (key.fifths < 0) {
    const index = FLAT_STEPS.indexOf(step);
    return index > -1 && index < -key.fifths ? -1 : 0;
  }
  return 0;
}

export function diatonicIndex(step, octave) {
  return octave * 7 + step;
}

export function pitchFromIndex(index, alter = 0) {
  const octave = Math.floor(index / 7);
  const step = index - octave * 7;
  const midi = (octave + 1) * 12 + NATURAL_PC[step] + alter;
  return { step, alter, octave, midi };
}

export function parseNatural(name) {
  const match = /^([A-G])([0-9])$/.exec(name || "");
  if (!match) throw new Error(`Unknown note "${name}"`);
  const step = STEPS.indexOf(match[1]);
  const octave = Number(match[2]);
  return pitchFromIndex(diatonicIndex(step, octave), 0);
}

/** Natural notes offered as range endpoints, C2 through C7. */
export function rangeOptions() {
  const notes = [];
  for (let octave = 2; octave <= 6; octave += 1) {
    for (const step of STEPS) notes.push(`${step}${octave}`);
  }
  notes.push("C7");
  return notes;
}

export function pitchId(pitch) {
  return `${pitch.step}:${pitch.alter}:${pitch.octave}`;
}

export function pitchLabel(pitch) {
  return `${STEPS[pitch.step]}${ALTER_GLYPH[pitch.alter] ?? ""}${pitch.octave}`;
}

/** Letter and accidental only, so C4 and C5 share one button. */
export function letterLabel(pitch) {
  return `${STEPS[pitch.step]}${ALTER_GLYPH[pitch.alter] ?? ""}`;
}

const QUALITY_PHRASE = {
  maj: "major",
  min: "minor",
  dim: "diminished",
  aug: "augmented",
  sus2: "sus2",
  sus4: "sus4",
  dom7: "dominant 7",
  maj7: "major 7",
  min7: "minor 7",
  m7b5: "half-diminished 7",
  dim7: "diminished 7",
  minmaj7: "minor major 7",
};

export function chordPhrase(quality) {
  return QUALITY_PHRASE[quality.id] || quality.name.toLowerCase();
}

/** Spoken form for screen readers. Adds "natural" only when the signature would have altered the letter. */
export function pitchSpoken(pitch, key = null) {
  const name = STEPS[pitch.step];
  let accidental = "";
  if (pitch.alter === 1) accidental = " sharp";
  else if (pitch.alter === -1) accidental = " flat";
  else if (pitch.alter === 2) accidental = " double sharp";
  else if (pitch.alter === -2) accidental = " double flat";
  else if (key && keyAlter(key, pitch.step) !== 0) accidental = " natural";
  return `${name}${accidental} ${pitch.octave}`;
}

export function midiOf(pitch) {
  return (pitch.octave + 1) * 12 + NATURAL_PC[pitch.step] + pitch.alter;
}

/**
 * Staff position in diatonic steps above the bottom line.
 * 0, 2, 4, 6, 8 are the five lines. Negative and >8 need ledger lines.
 * Treble bottom line is E4. Bass bottom line is G2.
 */
export function staffSteps(pitch, clef) {
  const here = diatonicIndex(pitch.step, pitch.octave);
  const bottom = clef === "bass" ? diatonicIndex(4, 2) : diatonicIndex(2, 4);
  return here - bottom;
}

export function signatureSlots(key, clef) {
  const count = Math.abs(key.fifths);
  if (!count) return [];
  const table = key.fifths > 0
    ? (clef === "bass" ? BASS_SHARPS : TREBLE_SHARPS)
    : (clef === "bass" ? BASS_FLATS : TREBLE_FLATS);
  const alter = key.fifths > 0 ? 1 : -1;
  return table.slice(0, count).map(([step, octave]) => ({ step, octave, alter }));
}

/**
 * What to print on the notehead. `null` means the signature already covers it.
 * `'n'` is a natural cancelling the signature.
 */
export function printedAccidental(pitch, key) {
  const expected = keyAlter(key, pitch.step);
  if (pitch.alter === expected) return null;
  if (pitch.alter === 0) return "n";
  return pitch.alter;
}

function decorate(pitch, key) {
  const alter = pitch.alter;
  const full = {
    step: pitch.step,
    alter,
    octave: pitch.octave,
    midi: midiOf({ ...pitch, alter }),
  };
  return {
    ...full,
    id: pitchId(full),
    label: pitchLabel(full),
    spoken: pitchSpoken(full, key),
    chromatic: alter !== keyAlter(key, pitch.step),
  };
}

/**
 * Every note the board should offer inside a staff range.
 * Bounds are letter positions (C4 means "the C4 line/space"), so F♯5 is still
 * inside a range whose top is F5 — it sits on the same staff position.
 * Accidentals off: only the diatonic spelling of each letter.
 * Accidentals on: flat, natural, and sharp for every letter in range.
 */
export function noteChoices(low, high, key, accidentals) {
  const start = diatonicIndex(low.step, low.octave);
  const end = diatonicIndex(high.step, high.octave);
  const notes = [];
  for (let index = start; index <= end; index += 1) {
    const base = pitchFromIndex(index, 0);
    const alters = accidentals ? [-1, 0, 1] : [keyAlter(key, base.step)];
    for (const alter of [...new Set(alters)]) {
      notes.push(decorate({ ...base, alter }, key));
    }
  }
  notes.sort((a, b) => diatonicIndex(a.step, a.octave) - diatonicIndex(b.step, b.octave) || a.alter - b.alter);
  return notes;
}

function letterSpoken(pitch) {
  const name = STEPS[pitch.step];
  const accidental = { "-2": " double flat", "-1": " flat", 0: "", 1: " sharp", 2: " double sharp" }[String(pitch.alter)] || "";
  return `${name}${accidental}`;
}

function pitchClassOf(pitch) {
  return ((midiOf(pitch) % 12) + 12) % 12;
}

/**
 * Every answer button for a note question.
 * One button per letter and accidental in the selected range. Octaves collapse,
 * and flat, natural, and sharp are all present on every question.
 */
export function noteButtons(bounds) {
  const start = diatonicIndex(bounds.low.step, bounds.low.octave);
  const end = diatonicIndex(bounds.high.step, bounds.high.octave);
  const seen = new Set();
  const buttons = [];
  for (let index = start; index <= end; index += 1) {
    const base = pitchFromIndex(index, 0);
    if (seen.has(base.step)) continue;
    seen.add(base.step);
    for (const alter of [-1, 0, 1]) {
      const pitch = { step: base.step, alter, octave: base.octave };
      buttons.push({
        id: `${base.step}:${alter}`,
        label: letterLabel(pitch),
        spoken: letterSpoken(pitch),
        midi: pitchClassOf(pitch),
        step: base.step,
        alter,
      });
    }
  }
  buttons.sort((a, b) => a.step - b.step || a.alter - b.alter);
  return buttons;
}

/** The range saved in settings, before difficulty narrows what is asked. */
export function selectedBounds(settings, clef) {
  try {
    const low = parseNatural(clef === "bass" ? settings.bassLow : settings.trebleLow);
    const high = parseNatural(clef === "bass" ? settings.bassHigh : settings.trebleHigh);
    if (diatonicIndex(high.step, high.octave) <= diatonicIndex(low.step, low.octave)) return null;
    return { low, high };
  } catch {
    return null;
  }
}

/**
 * Easy and intermediate use the inner part of the configured range.
 * A range that is already small is left alone so the drill does not collapse
 * to one or two notes.
 */
export function narrowStaffRange(low, high, difficulty) {
  const start = diatonicIndex(low.step, low.octave);
  const end = diatonicIndex(high.step, high.octave);
  if (end < start) return null;
  const span = end - start;
  const ratio = difficulty === "easy" ? 0.25 : difficulty === "intermediate" ? 0.12 : 0;
  const shrink = Math.floor(span * ratio);
  let nextStart = start + shrink;
  let nextEnd = end - shrink;
  if (nextEnd - nextStart < Math.min(4, span)) {
    nextStart = start;
    nextEnd = end;
  }
  return {
    low: pitchFromIndex(nextStart, 0),
    high: pitchFromIndex(nextEnd, 0),
  };
}

export function activeBounds(settings, clef, difficulty) {
  const lowName = clef === "bass" ? settings.bassLow : settings.trebleLow;
  const highName = clef === "bass" ? settings.bassHigh : settings.trebleHigh;
  try {
    return narrowStaffRange(parseNatural(lowName), parseNatural(highName), difficulty);
  } catch {
    return null;
  }
}

function staffInRange(pitch, low, high) {
  const index = diatonicIndex(pitch.step, pitch.octave);
  return index >= diatonicIndex(low.step, low.octave) && index <= diatonicIndex(high.step, high.octave);
}

/** Spell a chord in tertian (or sus) stacking from a spelled root. */
export function spellChord(root, quality) {
  return quality.degrees.map((degree, i) => {
    let step = root.step + degree;
    let octave = root.octave + Math.floor(step / 7);
    step %= 7;
    const midi = root.midi + quality.intervals[i];
    const natural = (octave + 1) * 12 + NATURAL_PC[step];
    const alter = midi - natural;
    return { step, alter, octave, midi };
  });
}

function voicingOk(notes, low, high, key, accidentals) {
  if (notes.some((note) => note.alter < -2 || note.alter > 2)) return false;
  if (notes.some((note) => !staffInRange(note, low, high))) return false;
  const positions = new Set(notes.map((note) => `${note.step}:${note.octave}`));
  if (positions.size !== notes.length) return false;
  if (!accidentals && notes.some((note) => note.alter !== keyAlter(key, note.step))) return false;
  return true;
}

export function voicingsFor(quality, bounds, key, accidentals) {
  const roots = noteChoices(bounds.low, bounds.high, key, accidentals);
  const voicings = [];
  for (const root of roots) {
    const notes = spellChord(root, quality);
    if (!voicingOk(notes, bounds.low, bounds.high, key, accidentals)) continue;
    voicings.push(notes.map((note) => decorate(note, key)));
  }
  return voicings;
}

/**
 * Every chord the board offers: root plus quality, such as C major.
 * The same root and quality in another octave is one button.
 */
export function chordButtons(bounds, key, difficulty, accidentals) {
  const buttons = new Map();
  for (const quality of qualitiesForDifficulty(difficulty)) {
    for (const notes of voicingsFor(quality, bounds, key, accidentals)) {
      const root = notes[0];
      const id = `${root.step}:${root.alter}:${quality.id}`;
      if (buttons.has(id)) continue;
      const phrase = chordPhrase(quality);
      buttons.set(id, {
        id,
        label: `${letterLabel(root)} ${phrase}`,
        spoken: `${letterSpoken(root)} ${phrase}`,
        midi: pitchClassOf(root),
        qualityId: quality.id,
        step: root.step,
        alter: root.alter,
      });
    }
  }
  return [...buttons.values()].sort((a, b) => a.step - b.step || a.alter - b.alter || a.qualityId.localeCompare(b.qualityId));
}

function selectKey(settings, difficulty, rng) {
  if (settings.keyMode === "specific") return keyById(settings.keyId);
  if (settings.keyMode !== "random") return keyById("C");
  const maxFifths = difficulty === "easy" ? 1 : difficulty === "intermediate" ? 4 : 7;
  const pool = KEYS.filter((key) => Math.abs(key.fifths) <= maxFifths);
  return pool[Math.floor(rng() * pool.length)] || KEYS[0];
}

function pickClef(settings, rng) {
  if (settings.clef === "both") return rng() < 0.5 ? "treble" : "bass";
  return settings.clef === "bass" ? "bass" : "treble";
}

function pickWeighted(notes, difficulty, rng, avoidKey) {
  let pool = notes;
  if (avoidKey && notes.length > 1) {
    const filtered = notes.filter((note) => note.id !== avoidKey);
    if (filtered.length) pool = filtered;
  }
  const chromatic = pool.filter((note) => note.chromatic);
  const diatonic = pool.filter((note) => !note.chromatic);
  const chance = { easy: 0.1, intermediate: 0.25, expert: 0.42 }[difficulty] ?? 0.1;
  if (chromatic.length && diatonic.length && rng() < chance) {
    return chromatic[Math.floor(rng() * chromatic.length)];
  }
  const base = diatonic.length ? diatonic : pool;
  return base[Math.floor(rng() * base.length)];
}

function buildNoteQuestion({ clef, key, bounds, difficulty, settings, rng, avoidKey }) {
  const pool = noteChoices(bounds.low, bounds.high, key, settings.accidentals);
  const selected = selectedBounds(settings, clef);
  const choices = selected ? noteButtons(selected) : [];
  if (!pool.length || !choices.length) return { error: "range" };
  const note = pickWeighted(pool, difficulty, rng, avoidKey);
  return {
    id: `n-${note.id}-${clef}-${key.id}`,
    mode: "notes",
    clef,
    key,
    notes: [note],
    answerId: `${note.step}:${note.alter}`,
    repeatKey: note.id,
    choices: choices.map((choice) => ({
      id: choice.id,
      label: choice.label,
      spoken: choice.spoken,
      midi: choice.midi,
    })),
  };
}

function buildChordQuestion({ clef, key, bounds, difficulty, settings, rng, avoidKey }) {
  const qualities = qualitiesForDifficulty(difficulty);
  const playable = [];
  for (const quality of qualities) {
    for (const notes of voicingsFor(quality, bounds, key, settings.accidentals)) {
      playable.push({ quality, notes, repeatKey: `${quality.id}:${notes[0].id}` });
    }
  }
  if (!playable.length) return { error: "range" };
  let pool = playable;
  if (avoidKey && playable.length > 1) {
    const filtered = playable.filter((item) => item.repeatKey !== avoidKey);
    if (filtered.length) pool = filtered;
  }
  const chosen = pool[Math.floor(rng() * pool.length)];
  const selected = selectedBounds(settings, clef) || bounds;
  const choices = chordButtons(selected, key, difficulty, settings.accidentals);
  const root = chosen.notes[0];
  return {
    id: `c-${chosen.repeatKey}-${clef}`,
    mode: "chords",
    clef,
    key,
    notes: chosen.notes,
    answerId: `${root.step}:${root.alter}:${chosen.quality.id}`,
    repeatKey: chosen.repeatKey,
    choices: choices.map((choice) => ({
      id: choice.id,
      label: choice.label,
      spoken: choice.spoken,
      midi: choice.midi,
      qualityId: choice.qualityId,
    })),
  };
}

/**
 * Build one question from the saved settings.
 * Returns `{ error: "range" }` when nothing fits (range too narrow, or
 * accidentals-off removed every chord of the requested kinds).
 */
export function generateQuestion({ settings, difficulty, mode, rng = Math.random, avoidKey = null }) {
  const clef = pickClef(settings, rng);
  const key = selectKey(settings, difficulty, rng);
  const bounds = activeBounds(settings, clef, difficulty);
  if (!bounds) return { error: "range" };
  const args = { clef, key, bounds, difficulty, settings, rng, avoidKey };
  return mode === "chords" ? buildChordQuestion(args) : buildNoteQuestion(args);
}

function sameSound(question, choice) {
  if (!choice) return false;
  if (question.mode === "notes") return choice.midi === ((question.notes[0].midi % 12) + 12) % 12;
  const answer = question.choices.find((item) => item.id === question.answerId);
  return Boolean(answer && choice.qualityId === answer.qualityId && choice.midi === answer.midi);
}

export function isChoiceCorrect(question, choiceId, stimulus) {
  if (!question || choiceId == null) return false;
  if (choiceId === question.answerId) return true;
  // Audio-only: C♯ and D♭ are the same sound, and the octave is not on the button.
  if (stimulus !== "audio") return false;
  const choice = question.choices.find((item) => item.id === choiceId);
  return sameSound(question, choice);
}

export function correctChoiceIds(question, stimulus) {
  if (!question) return [];
  if (stimulus === "audio") {
    return question.choices.filter((choice) => sameSound(question, choice)).map((choice) => choice.id);
  }
  return [question.answerId];
}

export function spokenAnswer(question) {
  if (!question) return "";
  const choice = question.choices?.find((item) => item.id === question.answerId);
  if (choice) return choice.spoken;
  if (question.mode === "notes") return letterSpoken(question.notes[0]);
  return "the chord";
}

/** How many answer buttons a clef will show for the current key and difficulty. */
export function choiceCount(settings, clef, difficulty, mode, key) {
  const bounds = selectedBounds(settings, clef);
  if (!bounds) return 0;
  if (mode === "chords") return chordButtons(bounds, key, difficulty, settings.accidentals).length;
  return noteButtons(bounds).length;
}
