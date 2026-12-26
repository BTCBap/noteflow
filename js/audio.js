/**
 * Soft tones via the Web Audio API.
 *
 * Notes are sine or triangle waves through a low-pass filter, with a slow
 * attack and a long release so they read as pure tones rather than beeps.
 * Question tones, bass notes, and the answer chime share one level.
 * Low notes put more energy in higher partials so a phone speaker can play them.
 */

export function createAudio() {
  let ctx = null;
  let master = null;
  let settings = { volume: 0.75, muted: false, tone: "soft", ambient: false };
  let question = null;
  let answerTone = null;
  let lastMidis = [];
  let pad = null;
  let padStopTimer = 0;

  function unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = settings.muted ? 0 : settings.volume;
      master.connect(ctx.destination);
    }
    if (ctx.state !== "running") ctx.resume();
    syncPad();
    return ctx;
  }

  function apply(next) {
    settings = { ...settings, ...next };
    if (!ctx || !master) return;
    const level = settings.muted ? 0 : settings.volume;
    master.gain.setTargetAtTime(level, ctx.currentTime, 0.03);
    syncPad();
  }

  // A fresh GainNode stays at 1 until its envelope runs. Reading that default
  // during a fast restart puts a full-scale click on the output.
  function silenceGain(param, time, release) {
    const raw = Number.isFinite(param.value) ? param.value : 0.0001;
    // A GainNode starts at 1. Real envelopes stay under this, so a reading
    // near 1 is that default and not a tone we should ramp down from.
    const level = raw > 0.85 ? 0.0001 : Math.max(raw, 0.0001);
    param.cancelScheduledValues(time);
    param.setValueAtTime(level, time);
    param.exponentialRampToValueAtTime(0.0001, time + release);
  }

  function stopHandle(handle) {
    if (!handle || !ctx) return;
    const time = ctx.currentTime;
    const release = 0.025;
    for (const gain of handle.gains) silenceGain(gain.gain, time, release);
    for (const osc of handle.oscs) {
      const stopAt = Math.max(time + release, osc.start + 0.001);
      try { osc.node.stop(stopAt); } catch { /* already stopped */ }
    }
  }

  /**
   * Keep a low note, a middle note, and the answer chime near the same level.
   * Low partials sit inside the same gain so the voice stays under clipping.
   */
  function toneMix(midi, bright) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    // `gain` scales the whole voice. Low notes lean on the octave and the
    // fourth harmonic, which a phone speaker can play. High notes are pulled
    // down so the answer chime matches a middle note.
    if (freq < 150) return { partial: 0.7, fourth: 1.15, gain: 0.62 };
    if (freq < 230) return { partial: 0.45, fourth: 0.4, gain: 0.95 };
    if (freq > 1000) return { partial: 0.04, fourth: 0, gain: 0.9 };
    if (freq > 700) return { partial: 0.05, fourth: 0, gain: 0.95 };
    return { partial: bright ? 0.12 : 0.035, fourth: 0, gain: 1 };
  }

  /**
   * One voice: fundamental plus a quiet octave partial.
   * `bright` opens the filter and raises the partial. `soft` stays near a sine.
   * Low notes add a fourth harmonic the phone speaker can actually play.
   */
  function voice(midi, when, duration, peak, lowpass, shape) {
    const time = when ?? ctx.currentTime;
    const confirm = shape === "confirm";
    const bright = !confirm && settings.tone === "bright";
    const mix = confirm ? { partial: 0.015, fourth: 0, gain: 1 } : toneMix(midi, bright);
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const osc = ctx.createOscillator();
    const partial = ctx.createOscillator();
    const partialGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = bright ? "triangle" : "sine";
    osc.frequency.value = freq;
    partial.type = "sine";
    partial.frequency.value = freq * 2;
    partialGain.gain.value = mix.partial;

    filter.type = "lowpass";
    filter.frequency.value = lowpass ?? (confirm ? 760 : (bright ? 1700 : 980));
    filter.Q.value = 0.4;

    const attack = confirm ? 0.09 : (bright ? 0.018 : 0.04);
    const hold = Math.max(duration, attack + 0.22);
    const now = ctx.currentTime;
    // Hold silence until `time`. Otherwise the default gain of 1 plays through.
    gain.gain.setValueAtTime(0.0001, now);
    if (time > now + 0.001) gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), time + attack);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak * (confirm ? 0.7 : 0.55), 0.0002), time + attack + (confirm ? 0.24 : 0.16));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    partial.connect(partialGain);
    partialGain.connect(filter);
    osc.connect(filter);
    let fourth = null;
    if (mix.fourth > 0) {
      fourth = ctx.createOscillator();
      const fourthGain = ctx.createGain();
      fourth.type = "sine";
      fourth.frequency.value = freq * 4;
      fourthGain.gain.value = mix.fourth;
      fourth.connect(fourthGain);
      fourthGain.connect(filter);
    }
    filter.connect(gain);
    gain.connect(master);
    osc.start(time);
    partial.start(time);
    osc.stop(time + hold + 0.05);
    partial.stop(time + hold + 0.05);
    if (fourth) {
      fourth.start(time);
      fourth.stop(time + hold + 0.05);
    }
    return { osc, partial, fourth, gain, mix };
  }

  function playMidis(midis, { duration, peakScale = 1, lowpass, delay = 0, spacing = 0.014, shape } = {}) {
    if (!unlock() || settings.muted || settings.volume <= 0 || !midis.length) return null;
    const dur = duration ?? (midis.length > 1 ? 1.65 : 1.2);
    const base = (settings.tone === "bright" ? 0.4 : 0.34) * peakScale;
    const gains = [];
    const oscs = [];
    const begin = ctx.currentTime + delay;
    // Simultaneous chord tones share the level. A spaced figure, such as the
    // answer chime, is a series of single notes and should not get quieter.
    const share = spacing < 0.05 ? Math.sqrt(midis.length) : 1;
    midis.forEach((midi, index) => {
      const when = begin + index * spacing;
      const mix = shape === "confirm" ? { gain: 1 } : toneMix(midi, settings.tone === "bright");
      const played = voice(midi, when, dur, (base * mix.gain) / share, lowpass, shape);
      gains.push(played.gain);
      oscs.push({ node: played.osc, start: when }, { node: played.partial, start: when });
      if (played.fourth) oscs.push({ node: played.fourth, start: when });
    });
    return { gains, oscs };
  }

  function stopAnswer() {
    stopHandle(answerTone);
    answerTone = null;
  }

  function playQuestion(midis) {
    // Let the previous tone fall away before the new attack, so repeated
    // "Hear again" taps replace the sound instead of stacking it.
    const delay = question ? 0.03 : 0;
    stopAnswer();
    stopQuestion();
    lastMidis = midis.slice();
    question = playMidis(midis, { delay });
  }

  function replay() {
    if (lastMidis.length) playQuestion(lastMidis);
  }

  function stopQuestion() {
    stopHandle(question);
    question = null;
  }

  function feedback(correct) {
    stopQuestion();
    stopAnswer();
    if (!unlock()) return;
    if (correct) {
      // Soft mid-range confirmation. Spaced so the two peaks do not add,
      // and quieter than a practice note.
      // The second tone starts after the first has ended, so the peaks do not add.
      answerTone = playMidis([64, 67], {
        duration: 0.28,
        spacing: 0.34,
        peakScale: 0.75,
        lowpass: 760,
        shape: "confirm",
      });
      return;
    }
    answerTone = playMidis([55], {
      duration: 0.32,
      peakScale: 0.8,
      lowpass: 680,
      shape: "confirm",
    });
  }

  function preview() {
    playQuestion([69]);
  }

  function startPad() {
    if (!ctx) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.connect(gain);
    gain.connect(master);
    // Open fifth, two octaves down, heavily filtered.
    const oscs = [110, 164.81, 220].map((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    pad = { gain, oscs };
  }

  function syncPad() {
    const want = Boolean(settings.ambient && !settings.muted && settings.volume > 0);
    if (want && !pad) {
      if (!ctx) return;
      startPad();
    }
    if (!pad || !ctx) return;
    clearTimeout(padStopTimer);
    const level = want ? 0.011 * settings.volume : 0.0001;
    pad.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.12);
    if (!want) {
      const current = pad;
      padStopTimer = setTimeout(() => {
        if (pad !== current) return;
        for (const osc of current.oscs) {
          try { osc.stop(); } catch { /* already stopped */ }
        }
        pad = null;
      }, 500);
    }
  }

  return { unlock, apply, playQuestion, replay, stopQuestion, feedback, preview };
}
