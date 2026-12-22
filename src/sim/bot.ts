import { CAR, KINDS, TIERS } from './config';
import { idle, startTrial, step, createSim, type Input, type Sim } from './sim';
import { SHRINES } from './world';

/** Bot simple (va al objetivo más conveniente y toma carrera). Sirve para medir presión, no para jugar bien. */
export function botInput(s: Sim, mem: { away: number; stuck: number; target: number }): Input {
  const c = s.car, i = idle();
  const list = s.targets.filter(t => t.alive && t.group === s.trial?.id && t.kind !== 'nucleo');
  if (!list.length) return i;
  let t = list.find(t => t.id === mem.target);
  if (!t) {
    const cost = (u: typeof list[number]) => { const d = Math.atan2(u.x - c.x, u.z - c.z) - c.heading; return Math.hypot(u.x - c.x, u.z - c.z) + Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 18; };
    t = list.reduce((a, b) => cost(a) < cost(b) ? a : b); mem.target = t.id;
  }
  const dist = Math.hypot(t.x - c.x, t.z - c.z);
  const want = Math.atan2(t.x - c.x, t.z - c.z);
  const diff = Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading));
  const need = TIERS[KINDS[t.kind].tier].min + 1;
  if (mem.away > 0) { mem.away -= 1 / 60; i.throttle = 1; const d2 = Math.atan2(Math.sin(want + Math.PI - c.heading), Math.cos(want + Math.PI - c.heading)); i.steer = -Math.max(-1, Math.min(1, d2 * 2)); if (dist > 38) mem.away = 0; return i; }
  if (dist < 20 && (c.speed < need - 4 || Math.abs(diff) > 1.1)) mem.away = 1.8;
  i.steer = -Math.max(-1, Math.min(1, diff * 2.4));
  i.throttle = Math.abs(diff) > 1.3 && c.speed > 18 ? -1 : 1;
  i.boost = Math.abs(diff) < 0.25 && (need > CAR.maxSpeed || (dist > 30 && s.energy > 50));
  i.drift = Math.abs(diff) > 0.7 && c.speed > 14;
  i.aim = want; i.swing = dist < 9 && Math.abs(diff) < 0.6;
  return i;
}

/** `start` varía el punto de partida (anillo alrededor del santuario): pocas trayectorias no alcanzan para medir presión. */
export function runBot(id: number, limit = 120, start?: number) {
  const s = createSim(); const sh = SHRINES[id - 1];
  Object.assign(s.car, { x: sh.x, z: sh.z - 4, heading: 0, vdir: 0 });
  if (start !== undefined) { const a = (start % 12) / 12 * Math.PI * 2, r = 2 + (start % 5) * 3; Object.assign(s.car, { x: sh.x + Math.sin(a) * r, z: sh.z + Math.cos(a) * r, heading: a * 1.7, vdir: a * 1.7 }); }
  startTrial(s, id); s.trial!.left = limit;
  const mem = { away: 0, stuck: 0, target: -1 };
  for (let n = 0; n < limit * 60 + 10; n++) {
    step(s, botInput(s, mem));
    for (const e of s.events) { if (e.type === 'trialWin') return { won: true, used: limit - e.left, pressure: (limit - e.left) / sh.time }; if (e.type === 'trialFail') return { won: false, used: limit, pressure: limit / sh.time }; }
  }
  return { won: false, used: limit, pressure: limit / sh.time };
}
