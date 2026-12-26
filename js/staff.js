/**
 * Staff notation as SVG.
 *
 * Treble and bass clefs, key signatures, noteheads, stems, ledgers, and
 * accidentals. Positions come from theory.staffSteps so clef, range, and
 * signature agree.
 *
 * The treble glyph is a public-domain path (Wikimedia GClef.svg, author っ).
 * Its spiral sits on the G line. The bass glyph is a CC0 path (Wikimedia
 * Clef_Bass_(F).svg, author pd4u). The two dots in that path sit one staff
 * space above and below the F line.
 */

import { printedAccidental, signatureSlots, staffSteps } from "./theory.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const LS = 12;

// Path-space point of the treble spiral that must land on the staff's G line.
const TREBLE = {
  d: "m12.049 3.5296c0.305 3.1263-2.019 5.6563-4.0772 7.7014-0.9349 0.897-0.155 0.148-0.6437 0.594-0.1022-0.479-0.2986-1.731-0.2802-2.11 0.1304-2.6939 2.3198-6.5875 4.2381-8.0236 0.309 0.5767 0.563 0.6231 0.763 1.8382zm0.651 16.142c-1.232-0.906-2.85-1.144-4.3336-0.885-0.1913-1.255-0.3827-2.51-0.574-3.764 2.3506-2.329 4.9066-5.0322 5.0406-8.5394 0.059-2.232-0.276-4.6714-1.678-6.4836-1.7004 0.12823-2.8995 2.156-3.8019 3.4165-1.4889 2.6705-1.1414 5.9169-0.57 8.7965-0.8094 0.952-1.9296 1.743-2.7274 2.734-2.3561 2.308-4.4085 5.43-4.0046 8.878 0.18332 3.334 2.5894 6.434 5.8702 7.227 1.2457 0.315 2.5639 0.346 3.8241 0.099 0.2199 2.25 1.0266 4.629 0.0925 6.813-0.7007 1.598-2.7875 3.004-4.3325 2.192-0.5994-0.316-0.1137-0.051-0.478-0.252 1.0698-0.257 1.9996-1.036 2.26-1.565 0.8378-1.464-0.3998-3.639-2.1554-3.358-2.262 0.046-3.1904 3.14-1.7356 4.685 1.3468 1.52 3.833 1.312 5.4301 0.318 1.8125-1.18 2.0395-3.544 1.8325-5.562-0.07-0.678-0.403-2.67-0.444-3.387 0.697-0.249 0.209-0.059 1.193-0.449 2.66-1.053 4.357-4.259 3.594-7.122-0.318-1.469-1.044-2.914-2.302-3.792zm0.561 5.757c0.214 1.991-1.053 4.321-3.079 4.96-0.136-0.795-0.172-1.011-0.2626-1.475-0.4822-2.46-0.744-4.987-1.116-7.481 1.6246-0.168 3.4576 0.543 4.0226 2.184 0.244 0.577 0.343 1.197 0.435 1.812zm-5.1486 5.196c-2.5441 0.141-4.9995-1.595-5.6343-4.081-0.749-2.153-0.5283-4.63 0.8207-6.504 1.1151-1.702 2.6065-3.105 4.0286-4.543 0.183 1.127 0.366 2.254 0.549 3.382-2.9906 0.782-5.0046 4.725-3.215 7.451 0.5324 0.764 1.9765 2.223 2.7655 1.634-1.102-0.683-2.0033-1.859-1.8095-3.227-0.0821-1.282 1.3699-2.911 2.6513-3.198 0.4384 2.869 0.9413 6.073 1.3797 8.943-0.5054 0.1-1.0211 0.143-1.536 0.143z",
  scale: 2.48,
  anchorX: 7.15,
  anchorY: 24.55,
};

// Path-space centers of the two bass-clef dots. Their midpoint is the F line.
// Dot separation in the path is 250; scale LS/250 puts them one staff space apart.
const BASS = {
  d: "M567 -386c0,29,23,52,52,52s52,-23,52,-52s-23,-52,-52,-52s-52,23,-52,52zm0,250c0,29,23,52,52,52s52,-23,52,-52s-23,-52,-52,-52s-52,23,-52,52zm-323,136c171,0,292,-86,292,-248c0,-263,-264,-415,-517,-521c-2,-2,-5,-3,-8,-3c-6,0,-11,5,-11,11c0,3,1,6,3,8c203,118,415,265,415,494c0,121,-64,237,-174,237c-79,0,-138,-57,-164,-133c14,8,28,13,43,13c55,0,100,-45,100,-100c0,-58,-44,-107,-100,-107c-60,0,-112,48,-112,107c0,132,103,242,233,242z",
  scale: LS / 250,
  anchorX: 619,
  anchorY: -261,
};

function el(name, attrs, parent) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, String(value));
  if (parent) parent.append(node);
  return node;
}

function layoutNotes(notes, clef) {
  const items = notes.map((note) => ({ ...note, pos: staffSteps(note, clef), col: 0 }));
  items.sort((a, b) => a.pos - b.pos);
  for (let i = 1; i < items.length; i += 1) {
    if (items[i].pos - items[i - 1].pos <= 1) items[i].col = items[i - 1].col === 0 ? 1 : 0;
  }
  return items;
}

/** Stacked accidentals step left when they would collide. */
function layoutAccidentals(items, key) {
  const placed = [];
  let column = 0;
  let lastPos = 99;
  const sorted = [...items].sort((a, b) => b.pos - a.pos);
  for (const item of sorted) {
    const kind = printedAccidental(item, key);
    if (kind == null) continue;
    if (lastPos - item.pos < 6) column += 1;
    else column = 0;
    lastPos = item.pos;
    placed.push({ item, kind, column });
  }
  return placed;
}

function drawSharp(parent, x, y) {
  const g = el("g", { transform: `translate(${x} ${y})`, fill: "none", stroke: "currentColor", "stroke-linecap": "round" }, parent);
  el("line", { x1: -2.15, y1: -14.5, x2: -2.15, y2: 14.5, "stroke-width": 1.15 }, g);
  el("line", { x1: 2.25, y1: -14.5, x2: 2.25, y2: 14.5, "stroke-width": 1.15 }, g);
  el("line", { x1: -4.6, y1: 3.3, x2: 4.7, y2: 0.7, "stroke-width": 2.35 }, g);
  el("line", { x1: -4.6, y1: -1.5, x2: 4.7, y2: -4.1, "stroke-width": 2.35 }, g);
}

function drawFlat(parent, x, y) {
  const g = el("g", { transform: `translate(${x} ${y})` }, parent);
  // One filled outline: the stem is the left edge, and the bowl meets it at both ends.
  el("path", {
    d: "M0.4 -18 L0.4 5.2 C0.8 7.4 4.6 8.2 8.2 6.2 C12.6 3.8 13.2 -0.8 9.4 -3.2 C6.6 -5 2.8 -4.2 1.8 -2.4 L1.8 -18 Z",
    fill: "currentColor",
  }, g);
}

function drawNatural(parent, x, y) {
  const g = el("g", {
    transform: `translate(${x} ${y})`,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.35,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }, parent);
  el("path", { d: "M-3.1 5.2 V-12.2 M3.1 12.2 V-5.2 M-3.1 -1.6 L3.1 -5.6 M-3.1 5.6 L3.1 1.6" }, g);
}

function drawDoubleSharp(parent, x, y) {
  const g = el("g", {
    transform: `translate(${x} ${y})`,
    stroke: "currentColor",
    "stroke-width": 2.15,
    "stroke-linecap": "round",
  }, parent);
  el("line", { x1: -4.6, y1: -4.6, x2: 4.6, y2: 4.6 }, g);
  el("line", { x1: -4.6, y1: 4.6, x2: 4.6, y2: -4.6 }, g);
}

function drawAccidental(parent, kind, x, y) {
  if (kind === 1) drawSharp(parent, x, y);
  else if (kind === -1) drawFlat(parent, x, y);
  else if (kind === "n") drawNatural(parent, x, y);
  else if (kind === 2) drawDoubleSharp(parent, x, y);
  else if (kind === -2) {
    drawFlat(parent, x - 9, y);
    drawFlat(parent, x + 2, y);
  }
}

function drawTreble(parent, gLineY) {
  const { scale, anchorX, anchorY, d } = TREBLE;
  const originX = 4 - anchorX * scale;
  const originY = gLineY - anchorY * scale;
  el("path", {
    d,
    fill: "currentColor",
    transform: `translate(${originX} ${originY}) scale(${scale})`,
  }, parent);
  return 50;
}

function drawBass(parent, fLineY) {
  const { d, scale, anchorX, anchorY } = BASS;
  // Negative Y scale matches the source file, which draws the glyph flipped.
  const originX = 33;
  el("path", {
    d,
    fill: "currentColor",
    transform: `translate(${originX} ${fLineY}) scale(${scale} ${-scale}) translate(${-anchorX} ${-anchorY})`,
  }, parent);
}

function ledgerSet(items) {
  const spots = new Set();
  for (const item of items) {
    if (item.pos <= -2) {
      const lowest = item.pos % 2 === 0 ? item.pos : item.pos + 1;
      for (let pos = -2; pos >= lowest; pos -= 2) spots.add(pos);
    } else if (item.pos >= 10) {
      const highest = item.pos % 2 === 0 ? item.pos : item.pos - 1;
      for (let pos = 10; pos <= highest; pos += 2) spots.add(pos);
    }
  }
  return [...spots];
}

const FRAME_TOP = 13;
const FRAME_BOTTOM = -5;
const STAFF_W = 228;
const NOTE_X = 164;

export function renderStaff(container, question, options = {}) {
  const noteStyle = options.noteStyle === "open" || options.noteStyle === "mixed" ? options.noteStyle : "solid";
  const { clef, key, notes } = question;
  const items = layoutNotes(notes, clef);
  const accidentals = layoutAccidentals(items, key);
  const slots = signatureSlots(key, clef);
  const topPos = FRAME_TOP;
  const bottomPos = FRAME_BOTTOM;
  const topY = 8;
  const yOf = (pos) => topY + (topPos - pos) * (LS / 2);
  const width = STAFF_W;
  const height = yOf(bottomPos) + 8;

  // Extra room on the left and top is fixed, so the clef can extend
  // without moving the five lines or changing size between questions.
  const viewX = -18;
  const viewY = -32;
  const svg = el("svg", {
    viewBox: `${viewX} ${viewY} ${width - viewX} ${height - viewY}`,
    width: "100%",
    height: "100%",
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-hidden": "true",
  });
  svg.style.display = "block";
  svg.style.color = "var(--paper-ink)";

  const x1 = 2;
  const x2 = width - 2;
  for (let line = 0; line < 5; line += 1) {
    const y = yOf(line * 2);
    el("line", {
      x1, y1: y, x2, y2: y,
      stroke: "currentColor",
      "stroke-width": 1.05,
      opacity: 0.88,
    }, svg);
  }

  const clefWidth = clef === "bass" ? drawBassWidth() : 52;
  const cols = items.map((item) => item.col);
  const midCol = cols.length ? (Math.min(...cols) + Math.max(...cols)) / 2 : 0;
  const centerX = (item) => NOTE_X + (item.col - midCol) * 13;
  const minX = cols.length ? Math.min(...items.map(centerX)) : NOTE_X;
  const maxX = cols.length ? Math.max(...items.map(centerX)) : NOTE_X;
  for (const pos of ledgerSet(items)) {
    el("line", {
      x1: minX - 12,
      x2: maxX + 12,
      y1: yOf(pos),
      y2: yOf(pos),
      stroke: "currentColor",
      "stroke-width": 1.05,
    }, svg);
  }

  if (clef === "bass") drawBass(svg, yOf(6));
  else drawTreble(svg, yOf(2));

  slots.forEach((slot, index) => {
    const y = yOf(staffSteps(slot, clef));
    drawAccidental(svg, slot.alter, 6 + clefWidth + index * 12, y);
  });

  const rx = 6.7;
  const openHead = (item, index) => {
    if (noteStyle === "open") return true;
    if (noteStyle !== "mixed") return false;
    if (items.length < 2) return ((item.step || 0) + (item.octave || 0)) % 2 === 1;
    return index % 2 === 1;
  };
  const filled = items.filter((item, index) => !openHead(item, index));
  if (filled.length) {
    const positions = filled.map((item) => item.pos);
    const avg = positions.reduce((sum, pos) => sum + pos, 0) / positions.length;
    const stemUp = avg < 4;
    const filledMin = Math.min(...filled.map(centerX));
    const filledMax = Math.max(...filled.map(centerX));
    const stemX = stemUp ? filledMax + rx - 0.7 : filledMin - rx + 0.7;
    const top = Math.min(...filled.map((item) => yOf(item.pos)));
    const bot = Math.max(...filled.map((item) => yOf(item.pos)));
    const reach = LS * 3.35;
    el("line", {
      x1: stemX,
      x2: stemX,
      y1: stemUp ? bot - 1 : top + 1,
      y2: stemUp ? top - reach : bot + reach,
      stroke: "currentColor",
      "stroke-width": 1.25,
      "stroke-linecap": "round",
    }, svg);
  }

  items.forEach((item, index) => {
    const cx = centerX(item);
    const cy = yOf(item.pos);
    const open = openHead(item, index);
    el("ellipse", {
      cx, cy, rx, ry: 4.75,
      fill: open ? "none" : "currentColor",
      stroke: open ? "currentColor" : "none",
      "stroke-width": open ? 1.45 : 0,
      transform: `rotate(-20 ${cx} ${cy})`,
    }, svg);
  });

  for (const acc of accidentals) {
    const x = centerX(acc.item) - rx - 16 - acc.column * 14;
    drawAccidental(svg, acc.kind, x, yOf(acc.item.pos));
  }

  const barTop = yOf(8);
  const barBot = yOf(0);
  el("line", {
    x1: width - 3, x2: width - 3, y1: barTop, y2: barBot,
    stroke: "currentColor", "stroke-width": 1.15,
  }, svg);

  container.replaceChildren(svg);
}

function drawBassWidth() {
  return 46;
}
