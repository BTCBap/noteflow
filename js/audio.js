/**
 * Soft tones via the Web Audio API.
 *
 * Notes are sine or triangle waves through a low-pass filter, with a slow
 * attack and a long release so they read as pure tones rather than beeps.
 * Feedback chimes stay quiet. The incorrect sound is a short low tone.
 */

export function createAudio() {
  let ctx = null;
  let master = null;
  let settings = { volume: 0.75, muted: false, tone: "soft", ambient: false };
  let question = null;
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
   * One voice: fundamental plus a very quiet octave partial.
   * `bright` opens the filter and raises the partial. `soft` stays near a sine.
   */
  function voice(midi, when, duration, peak, lowpass) {
    const time = when ?? ctx.currentTime;
    const bright = settings.tone === "bright";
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
    partialGain.gain.value = bright ? 0.12 : 0.035;

    filter.type = "lowpass";
    filter.frequency.value = lowpass ?? (bright ? 1700 : 980);
    filter.Q.value = 0.4;

    const attack = bright ? 0.018 : 0.04;
    const hold = Math.max(duration, attack + 0.22);
    const now = ctx.currentTime;
    // Hold silence until `time`. Otherwise the default gain of 1 plays through.
    gain.gain.setValueAtTime(0.0001, now);
    if (time > now + 0.001) gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), time + attack);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak * 0.55, 0.0002), time + attack + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + hold);

    partial.connect(partialGain);
    partialGain.connect(filter);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(time);
    partial.start(time);
    osc.stop(time + hold + 0.05);
    partial.stop(time + hold + 0.05);
    return { osc, partial, gain };
  }

  function playMidis(midis, { duration, peakScale = 1, lowpass, delay = 0 } = {}) {
    if (!unlock() || settings.muted || settings.volume <= 0 || !midis.length) return null;
    const dur = duration ?? (midis.length > 1 ? 1.65 : 1.2);
    const peak = ((settings.tone === "bright" ? 0.4 : 0.34) * peakScale) / Math.sqrt(midis.length);
    const gains = [];
    const oscs = [];
    const begin = ctx.currentTime + delay;
    midis.forEach((midi, index) => {
      const when = begin + index * 0.014;
      const played = voice(midi, when, dur, peak, lowpass);
      gains.push(played.gain);
      oscs.push({ node: played.osc, start: when }, { node: played.partial, start: when });
    });
    return { gains, oscs };
  }

  function playQuestion(midis) {
    // Let the previous tone fall away before the new attack, so repeated
    // "Hear again" taps replace the sound instead of stacking it.
    const delay = question ? 0.03 : 0;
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
    if (!unlock()) return;
    if (correct) {
      // Quiet major third, high and short. Not a fanfare.
      playMidis([84], { duration: 0.42, peakScale: 0.45, lowpass: 2200 });
      setTimeout(() => {
        if (ctx) playMidis([88], { duration: 0.5, peakScale: 0.32, lowpass: 2200 });
      }, 70);
      return;
    }
    playMidis([43], { duration: 0.16, peakScale: 0.22, lowpass: 380 });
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
