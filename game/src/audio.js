// audio.js — all sound is synthesised with WebAudio: engine hum, wind, ring
// chime, impact thud. No audio files, no network. Silent until the first
// user gesture, and guarded so capture mode never throws.
export function createAudio() {
  const a = { ctx: null, engineOsc: null, engineOsc2: null, engineGain: null, windGain: null, muted: false };
  a.start = () => {
    if (a.ctx) { if (a.ctx.state === 'suspended') a.ctx.resume().catch(() => {}); return; }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      a.ctx = ctx;
      // Engine: two detuned saws through a lowpass.
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 82;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      const g = ctx.createGain(); g.gain.value = 0.0;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(ctx.destination);
      o1.start(); o2.start();
      a.engineOsc = o1; a.engineOsc2 = o2; a.engineGain = g;
      // Wind: looped noise buffer through a bandpass.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
      const wg = ctx.createGain(); wg.gain.value = 0.0;
      src.connect(bp); bp.connect(wg); wg.connect(ctx.destination);
      src.start();
      a.windGain = wg;
    } catch (e) { /* audio is optional */ }
  };
  a.update = (throttle, speed) => {
    if (!a.ctx || a.muted) return;
    try {
      const t = a.ctx.currentTime;
      a.engineOsc.frequency.setTargetAtTime(45 + throttle * 70, t, 0.1);
      a.engineOsc2.frequency.setTargetAtTime(68 + throttle * 105, t, 0.1);
      a.engineGain.gain.setTargetAtTime(0.02 + throttle * 0.05, t, 0.1);
      a.windGain.gain.setTargetAtTime(Math.min(0.09, speed * 0.0011), t, 0.2);
    } catch (e) {}
  };
  a.chime = () => {
    if (!a.ctx || a.muted) return;
    try {
      const t = a.ctx.currentTime;
      for (const [freq, when] of [[880, 0], [1318, 0.09]]) {
        const o = a.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
        const g = a.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + when);
        g.gain.exponentialRampToValueAtTime(0.12, t + when + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + when + 0.5);
        o.connect(g); g.connect(a.ctx.destination);
        o.start(t + when); o.stop(t + when + 0.55);
      }
    } catch (e) {}
  };
  a.thud = () => {
    if (!a.ctx || a.muted) return;
    try {
      const t = a.ctx.currentTime;
      const o = a.ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      const g = a.ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g); g.connect(a.ctx.destination);
      o.start(t); o.stop(t + 0.32);
    } catch (e) {}
  };
  a.toggleMute = () => {
    a.muted = !a.muted;
    if (a.ctx && a.engineGain) a.engineGain.gain.value = a.muted ? 0 : 0.05;
    if (a.ctx && a.windGain) a.windGain.gain.value = a.muted ? 0 : 0.02;
    return a.muted;
  };
  return a;
}
