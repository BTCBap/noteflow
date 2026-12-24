# NoteFlow

A calm music-practice app for reading notes and chords faster. It installs on a phone, works offline after the first visit, and keeps every setting and score on the device.

Live: https://btcbap.github.io/noteflow/

## Run it

From this folder:

```bash
python3 -m http.server 5173
```

or `npm start`. Open http://127.0.0.1:5173.

The app is a set of ES modules with a service worker. Open it over HTTP. A `file://` address will not load it.

## Install

- Android or desktop Chrome: when the browser offers to install, use **Install on this phone** on the home screen.
- iPhone: Share, then **Add to Home Screen**.

## Privacy

There is no account and no server. Your name and settings stay in `localStorage`. Session history stays in IndexedDB, with a `localStorage` copy if IndexedDB is unavailable. Export writes a JSON backup you keep. Import replaces what is on the device.

## Practice

Home shows a greeting, today’s goal, and your recent accuracy and speed. **Start practice** opens setup. **Quick start** begins immediately with the last setup.

- **Notes.** Name the sounding pitch, including the octave. With the staff visible, the written spelling is the answer. Audio only, an enharmonic name of the same pitch also counts.
- **Chords.** Name the quality, not the root. The buttons are the chord types that can actually be voiced for this difficulty, key, and range.
- **Easy, Intermediate, Expert.** Easy uses the middle of your range and fewer accidentals. Expert uses the full range, more accidentals, and every chord type NoteFlow teaches. Nothing fails you for being slow.
- A round ends after the number of questions you set, or when the timer runs out. The clock pauses with you.

## Settings

Display name, light or dark theme, treble, bass, or both clefs, separate treble and bass ranges, a key signature (one key, random, or none), accidentals, multiple attempts, volume, tone, an optional pad, whether you see the staff, hear the pitch, or both, focus mode, haptics, and a daily goal.

## Files

- `index.html`, `css/app.css`, `manifest.json`, `sw.js` — shell, visual design, and offline cache
- `js/theory.js` — pitches, keys, chords, and questions
- `js/staff.js` — the staff
- `js/audio.js` — soft Web Audio tones
- `js/practice.js` — timing and scoring
- `js/storage.js` — settings and history
- `js/views.js`, `js/app.js` — screens
- `tests/` — `npm test`

## Tests

```bash
npm test
```
