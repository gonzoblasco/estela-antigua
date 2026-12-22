/** Todo el audio se sintetiza: no hay archivos que cargar. */
let ctx: AudioContext | null = null, master: GainNode, music: GainNode, engineG: GainNode, windG: GainNode, noiseBuf: AudioBuffer;
let eng: OscillatorNode, eng2: OscillatorNode, engF: BiquadFilterNode, windF: BiquadFilterNode, beat = 0, next = 0;
export let analyser: AnalyserNode | null = null;
export function initAudio() {
  if (ctx) { void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  master = ctx.createGain(); analyser = ctx.createAnalyser(); const comp = ctx.createDynamicsCompressor();
  master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  engineG = ctx.createGain(); engineG.gain.value = 0; engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 300;
  eng = ctx.createOscillator(); eng.type = 'sawtooth'; eng2 = ctx.createOscillator(); eng2.type = 'triangle';
  eng.connect(engF); eng2.connect(engF); engF.connect(engineG); engineG.connect(master); eng.start(); eng2.start();
  const w = ctx.createBufferSource(); w.buffer = noiseBuf; w.loop = true; windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 500;
  windG = ctx.createGain(); windG.gain.value = 0.03; w.connect(windF); windF.connect(windG); windG.connect(master); w.start();
  (window as unknown as { __audio: AnalyserNode }).__audio = analyser;
}
export function tone(f: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, to?: number, delay = 0, bus?: AudioNode) {
  if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus ?? master); o.start(t); o.stop(t + dur + 0.05);
}
export function noise(dur: number, freq: number, vol = 0.3, to?: number) {
  if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
const arp = (n: number[], gap: number, type: OscillatorType = 'triangle', vol = 0.18) => n.forEach((f, i) => tone(f, 0.35, type, vol, undefined, i * gap));
export const sfx = {
  break: (tier: number, chain: number) => { noise(0.2 + tier * 0.12, 5200 / tier, 0.35, 200); if (tier === 1) arp([880 * 1.06 ** Math.min(chain, 12), 1320 * 1.06 ** Math.min(chain, 12)], 0.05, 'sine'); else tone(160 / tier, 0.4, 'square', 0.25, 40); },
  bounce: () => { tone(110, 0.3, 'square', 0.3, 45); noise(0.15, 600, 0.3); },
  clang: () => { tone(620, 0.25, 'square', 0.12, 590); tone(933, 0.2, 'sawtooth', 0.08); },
  swing: () => noise(0.18, 1800, 0.14, 300),
  tier: (t: number) => arp([[523, 659], [659, 880], [880, 1175, 1568]][t - 1], 0.06),
  pulse: (h: number) => { tone(90, 0.7, 'sine', 0.5, 30); noise(0.6, 3000, h ? 0.35 : 0.1, 100); },
  deny: () => tone(180, 0.18, 'square', 0.1, 120),
  pad: () => tone(240, 0.5, 'sawtooth', 0.14, 900),
  land: () => noise(0.2, 300, 0.3),
  loop: () => arp([523, 784, 1047, 1568], 0.05, 'triangle', 0.2),
  kick: (level: number) => { noise(0.35, 900, 0.2, 5000); arp(level === 2 ? [587, 880, 1175] : [587, 880], 0.05, 'sine'); },
  charged: () => tone(1320, 0.12, 'sine', 0.1, 1760),
  ui: () => tone(720, 0.09, 'triangle', 0.14, 980),
  start: () => arp([392, 523, 784], 0.1),
  win: () => arp([523, 659, 784, 1047, 1319], 0.12, 'triangle', 0.22),
  lose: () => arp([392, 330, 262, 196], 0.18, 'sawtooth', 0.14),
  ending: () => [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 4, 'triangle', 0.1, undefined, i * 0.45)),
};
const CHORDS = [[220, 277, 330, 415], [185, 220, 277, 330], [147, 220, 294, 370], [165, 247, 330, 370]];
/** Qué capas suenan en cada nivel: el oído se entera del impulso antes que la vista llegue a la barra. */
export const layers = (tier: number) => ({ bass: tier >= 1, hats: tier >= 2, lead: tier >= 3 });
let skid: GainNode | null = null, ping = 0;
export function updateAudio(o: { sound: boolean; playing: boolean; speed: number; trial: boolean; paused: boolean; tier: number; drifting: boolean; /** Metros hasta la presa. */ prey?: number }) {
  if (!ctx) return; const t = ctx.currentTime;
  master.gain.setTargetAtTime(o.sound ? 0.8 : 0, t, 0.05);
  music.gain.setTargetAtTime(o.paused ? 0 : 0.5, t, 0.1);
  const v = o.playing ? Math.abs(o.speed) : 0;
  eng.frequency.setTargetAtTime(42 + v * 2.6, t, 0.08); eng2.frequency.setTargetAtTime(84 + v * 5.2, t, 0.08);
  engF.frequency.setTargetAtTime(240 + v * 22, t, 0.1); engineG.gain.setTargetAtTime(o.playing ? 0.05 + v * 0.0012 : 0, t, 0.08);
  windG.gain.setTargetAtTime(o.paused ? 0 : 0.015 + v * 0.0022, t, 0.2); windF.frequency.setTargetAtTime(400 + v * 25, t, 0.2);
  if (!skid) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 2.5;
    skid = ctx.createGain(); skid.gain.value = 0; s.connect(f); f.connect(skid); skid.connect(master); s.start();
  }
  skid.gain.setTargetAtTime(o.playing && o.drifting ? 0.09 : 0, t, 0.05);
  if (o.paused) return;
  // Sonar: cuanto más cerca está la presa, más seguido y agudo suena.
  if (o.playing && o.prey !== undefined && o.prey < 70 && t >= ping) { const near = 1 - o.prey / 70; tone(500 + near * 500, 0.07, 'sine', 0.04 + near * 0.07); ping = t + 1.3 - near * 1.1; }
  if (next < t) next = t + 0.05;
  while (next < t + 0.2) {
    const step = o.trial ? 0.17 : 0.3, chord = CHORDS[Math.floor(beat / 16) % 4], d = next - t;
    if (beat % 16 === 0) chord.forEach(f => tone(f, step * 17, 'sine', 0.07, undefined, d, music));
    if (beat % 2 === 0 || o.trial) tone(chord[(beat * 3) % 4] * 2, step * 1.6, 'triangle', 0.055, undefined, d, music);
    if (o.trial && beat % 4 === 0) tone(100, 0.2, 'sine', 0.35, 40, d, music);
    const on = layers(o.playing ? o.tier : 0);
    if (on.bass && beat % 2 === 0) tone(chord[0] / 2, step * 1.4, 'square', 0.045, undefined, d, music);
    if (on.hats) for (const h of [0, step / 2]) tone(7800, 0.03, 'square', 0.012, 5200, d + h, music);
    if (on.lead) tone(chord[(beat * 5 + 1) % 4] * 4, step * 0.9, 'sawtooth', 0.028, undefined, d + step / 2, music);
    beat++; next += step;
  }
}
