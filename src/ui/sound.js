// The sound of being under water, made in the browser: filtered noise and two slow tones that sink as you go deeper.
let ctx, noise, tone, master, on = false;
export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  if (on && !ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const n = ctx.sampleRate * 6, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < n; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.2 * Math.min(1, i / 9000, (n - i) / 9000); }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    noise = ctx.createBiquadFilter(); noise.type = 'lowpass'; noise.frequency.value = 700; noise.Q.value = 0.6;
    const ng = ctx.createGain(); ng.gain.value = 0.5; src.connect(noise).connect(ng).connect(master); src.start();
    tone = [55, 82.6].map((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.value = f; g.gain.value = 0.05; l.frequency.value = 0.05 + i * 0.03; lg.gain.value = 0.03; l.connect(lg).connect(g.gain); o.connect(g).connect(master); o.start(); l.start(); return o;
    });
  }
  ctx?.resume(); master?.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.4);
  return on;
}
export function setDepth(k) {
  if (!on) return;
  noise.frequency.setTargetAtTime(900 * (1 - k) ** 2 + 130, ctx.currentTime, 0.5);
  tone[0].frequency.setTargetAtTime(62 - 24 * k, ctx.currentTime, 0.8); tone[1].frequency.setTargetAtTime(93 - 36.4 * k, ctx.currentTime, 0.8);
}
/** A sonar ping: higher for shallow, lower for deep. */
export function ping(k = 0.5) {
  if (!on) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.frequency.setValueAtTime(880 - 520 * k, t); o.frequency.exponentialRampToValueAtTime(860 - 520 * k, t + 1.6);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
  const dl = ctx.createDelay(), dg = ctx.createGain(); dl.delayTime.value = 0.33; dg.gain.value = 0.32; dl.connect(dg).connect(dl);
  o.connect(g).connect(master); g.connect(dl); dg.connect(master); o.start(t); o.stop(t + 2);
}
