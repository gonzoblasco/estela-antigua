import { ARM, CAR, CHAIN_WINDOW, FLOW, HUNTER, KINDS, LOOP, PULSE, STEP, TIERS, type Kind } from './config';
import { height, ISLAND_R } from './terrain';
import { buildSolids, buildTargets, loopAt, loopLength, loopPoint, LOOPS, PADS, SHRINES, type Solid, type Target } from './world';

export interface Input { throttle: number; steer: number; boost: boolean; drift: boolean; swing: boolean; pulse: boolean; aim: number; }
export const idle = (): Input => ({ throttle: 0, steer: 0, boost: false, drift: false, swing: false, pulse: false, aim: 0 });
export type Medal = 'oro' | 'plata' | 'bronce';
export type SimEvent =
  | { type: 'break'; x: number; y: number; z: number; kind: Kind; by: 'embestida' | 'brazo' | 'pulso'; id: number; group: number }
  | { type: 'bounce'; need: number } | { type: 'clang'; need: number } | { type: 'bump' } | { type: 'hunterWake' } | { type: 'hunterCaught'; lost: number } | { type: 'hunterHit'; x: number; y: number; z: number; hp: number; points: number } | { type: 'hunterDown'; x: number; y: number; z: number; points: number } | { type: 'hunterCharge' } | { type: 'hunterDash' } | { type: 'tree'; x: number; y: number; z: number } | { type: 'kick'; level: 1 | 2 }
  | { type: 'swing'; hit: boolean } | { type: 'pulse'; hits: number } | { type: 'nopulse' }
  | { type: 'tier'; tier: number } | { type: 'pad'; pad: 'salto' | 'turbo' } | { type: 'land' } | { type: 'rail' } | { type: 'loop'; points: number } | { type: 'loopFall' } | { type: 'splash' }
  | { type: 'trialStart'; id: number } | { type: 'trialWin'; id: number; medal: Medal; left: number; score: number; shown: number; quota: number; peak: number }
  | { type: 'trialFail'; id: number; missing: number; tiers: number[]; peak: number; shown: number; quota: number };
/** Lo que se sabe al perder: cuántos faltaron, qué impulso pedían y a cuál se llegó. */
export interface FailInfo { missing: number; tiers: number[]; peak: number; quota: number }

export interface Sim {
  car: { x: number; y: number; z: number; vy: number; heading: number; vdir: number; speed: number; air: boolean; rail: number; loop: number; tilt: number; rw: number; steer: number; drift: number };
  energy: number; pulses: number; score: number; chain: number; chainT: number; tier: number;
  arm: { t: number; cd: number; aim: number };
  targets: Target[]; solids: Solid[]; restored: boolean[];
  trial: null | { id: number; left: number; score: number; peak: number };
  hunter: Hunter; shrineLock: number; loopLock: number; time: number; events: SimEvent[]; lesson: number; practice: boolean;
}

/** caza → carga → embiste → cansado; un golpe lo manda a huir; `aturdido` es el respiro tras atraparte; `caido`, derribado. */
export interface Hunter { x: number; z: number; heading: number; state: 'dormido' | 'caza' | 'carga' | 'embiste' | 'cansado' | 'huye' | 'aturdido' | 'caido'; t: number; hp: number; rage: number; cool: number; guard: number; feint: number; feintWait: number; side: number }
export const hunterOut = (s: Sim) => s.hunter.state !== 'dormido' && s.hunter.state !== 'caido' && !s.trial && !s.practice;

export const tierOf = (speed: number) => { const s = Math.abs(speed); let t = 0; for (let i = 1; i < TIERS.length; i++) if (s >= TIERS[i].min) t = i; return t; };

export function createSim(restored: boolean[] = [false, false, false]): Sim {
  return {
    car: { x: 0, y: height(0, -172), z: -172, vy: 0, heading: 0, vdir: 0, speed: 0, air: false, rail: -1, loop: -1, tilt: 0, rw: 0, steer: 0, drift: 0 },
    energy: 60, pulses: 0, score: 0, chain: 0, chainT: 0, tier: 0,
    arm: { t: 0, cd: 0, aim: 0 }, targets: buildTargets(), solids: buildSolids(), restored: [...restored],
    trial: null, hunter: { x: 0, z: 0, heading: 0, state: 'dormido', t: HUNTER.wake, hp: HUNTER.hp, rage: 0, cool: 3, guard: 0, feint: 0, feintWait: 0, side: 0 }, shrineLock: 0, loopLock: 0, time: 0, events: [], lesson: restored.some(Boolean) ? LESSONS.length : 0, practice: false,
  };
}

/** Enseñanza jugando: cada paso se completa al hacer la acción, nunca al leerla. */
export const LESSONS = [
  'Acelerá con W (o flecha arriba)',
  'Atravesá los brotes verdes a toda marcha',
  'Seguí la flecha dorada y entrá en el círculo del santuario',
];
function learn(s: Sim) {
  const done = [s.car.speed > 8, s.events.some(e => e.type === 'break' && e.by === 'embestida'), s.trial !== null];
  if (s.lesson < done.length && done[s.lesson]) s.lesson++;
}

/** Apuntado asistido: el jugador decide cuándo golpear; la dirección la elige el objetivo válido más cercano. */
export function autoAim(s: Sim): number | null {
  const c = s.car, tier = Math.max(1, tierOf(c.speed)); let best: number | null = null, bd = Infinity;
  const h = s.hunter;
  if (hunterOut(s) && h.guard <= 0 && h.state !== 'embiste') { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d <= ARM.reach + HUNTER.radius) { bd = d; best = Math.atan2(h.x - c.x, h.z - c.z); } }
  for (const t of s.targets) {
    if (!active(s, t)) continue;
    const k = KINDS[t.kind], d = Math.hypot(t.x - c.x, t.z - c.z);
    if (k.tier > tier || d > ARM.reach + k.radius || d >= bd) continue;
    bd = d; best = Math.atan2(t.x - c.x, t.z - c.z);
  }
  return best;
}

/** Cómo se controla el brazo. La decisión vive en la simulación para que escritorio y celular compartan la misma regla. */
export type ArmMode = 'manual' | 'asistido' | 'automatico';
export const ARM_MODES: ArmMode[] = ['manual', 'asistido', 'automatico'];
/** manual: apuntás y golpeás vos. asistido: apunta solo, golpeás vos. automatico: apunta y golpea solo cuando hay algo al alcance. */
export function armControl(s: Sim, mode: ArmMode, aim: number, swing: boolean): { aim: number; swing: boolean } {
  if (mode === 'manual') return { aim, swing };
  const target = autoAim(s);
  return { aim: target ?? s.car.heading, swing: mode === 'automatico' ? target !== null : swing };
}

function breakTarget(s: Sim, t: Target, by: 'embestida' | 'brazo' | 'pulso') {
  const k = KINDS[t.kind];
  t.alive = false;
  if (t.group === 0) t.back = s.time + FLOW.targetBack;
  s.chain = s.chainT > 0 ? s.chain + 1 : 1; s.chainT = CHAIN_WINDOW;
  const pts = Math.round(k.points * (1 + Math.min(s.chain - 1, 10) * 0.25));
  s.score += pts; if (s.trial) s.trial.score += pts;
  s.energy = Math.min(100, s.energy + k.energy);
  if (t.kind === 'nucleo') s.pulses = Math.min(PULSE.maxHeld, s.pulses + 1);
  s.events.push({ type: 'break', x: t.x, y: height(t.x, t.z), z: t.z, kind: t.kind, by, id: t.id, group: t.group });
}

/** Durante una prueba solo está en juego lo que cuenta: lo libre se oculta y vuelve al terminar. */
export const active = (s: Sim, t: Target) => t.alive && (!s.trial || t.group === s.trial.id);
export const quota = (s: Sim) => s.trial ? s.targets.filter(t => t.group === s.trial!.id && t.kind !== 'nucleo').length : 0;
function setGroup(s: Sim, group: number, alive: boolean) { for (const t of s.targets) if (t.group === group) t.alive = alive; }
export const remaining = (s: Sim) => s.trial ? s.targets.filter(t => t.group === s.trial!.id && t.alive && t.kind !== 'nucleo').length : 0;

/** Mensaje de derrota: dice qué faltó y si el problema fue impulso o tiempo. */
export function failAdvice(f: FailInfo) {
  const by = [1, 2, 3].map(t => ({ t, n: f.tiers.filter(x => x === t).length })).filter(x => x.n > 0).map(x => `${x.n} de ${TIERS[x.t].name}`).join(', ');
  const need = Math.max(0, ...f.tiers);
  const tip = need > f.peak ? `Te faltó impulso: lo que quedaba pedía ${TIERS[need].name}.` : 'Tu impulso alcanzaba: faltó tiempo. Probá otra ruta o encadená más seguido.';
  return `Te faltaron ${f.missing} de ${f.quota} (${by}). Llegaste a ${TIERS[f.peak].name}. ${tip}`;
}
export function startTrial(s: Sim, id: number) {
  const sh = SHRINES[id - 1];
  s.trial = { id, left: sh.time, score: 0, peak: 0 }; s.chain = 0; s.chainT = 0;
  s.energy = Math.max(s.energy, 70);
  setGroup(s, id, true);
  s.events.push({ type: 'trialStart', id });
}
export function abortTrial(s: Sim) {
  if (!s.trial) return;
  setGroup(s, s.trial.id, false); s.shrineLock = s.trial.id; s.trial = null;
  // Gracia al salir de la prueba: el Acechador no puede atraparte en el mismo instante.
  if (s.hunter.state !== 'dormido' && s.hunter.state !== 'caido') { s.hunter.state = 'aturdido'; s.hunter.t = HUNTER.sated; }
}

export function step(s: Sim, i: Input, dt = STEP) {
  s.events = []; s.time += dt; s.loopLock = Math.max(0, s.loopLock - dt);
  const c = s.car;
  if (c.rail >= 0) { rideLoop(s, i, dt); finish(s, i, dt); return; }

  // --- Manejo tipo auto: solo gira si avanza, así no rota sobre su eje ---
  const boosting = i.boost && s.energy > 0.5;
  if (boosting) { s.energy = Math.max(0, s.energy - CAR.boostDrain * dt); c.speed = Math.min(CAR.boostSpeed, c.speed + CAR.boostAccel * dt); }
  else if (i.throttle > 0) {
    // Arranca con empuje y se calma cerca del tope: los primeros segundos responden sin cambiar la velocidad máxima.
    const punch = c.speed < 0 ? 2.2 : 1.5 - 0.7 * Math.min(1, c.speed / CAR.maxSpeed);
    if (c.speed < CAR.maxSpeed) c.speed = Math.min(CAR.maxSpeed, c.speed + CAR.accel * punch * dt);
  }
  else if (i.throttle < 0) c.speed = Math.max(-CAR.reverseSpeed, c.speed - (c.speed > 0 ? CAR.brake : CAR.accel) * dt);
  else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), CAR.drag * dt);
  if (!boosting && c.speed > CAR.maxSpeed) c.speed = Math.max(CAR.maxSpeed, c.speed - CAR.overDrag * dt);

  const grip = Math.min(1, Math.abs(c.speed) / 9);
  const drifting = i.drift && c.speed > 12 && !c.air;
  const rate = (Math.abs(i.steer) > Math.abs(c.steer) ? CAR.steerIn : CAR.steerOut) * dt;
  c.steer += Math.max(-rate, Math.min(rate, i.steer - c.steer));
  c.heading -= c.steer * (drifting ? CAR.driftTurn : CAR.turn) * grip * Math.sign(c.speed || 1) * (1 - Math.min(0.35, Math.abs(c.speed) / 130)) * dt;
  const follow = drifting ? 2.6 : c.air ? 1.2 : 12;
  c.vdir += Math.atan2(Math.sin(c.heading - c.vdir), Math.cos(c.heading - c.vdir)) * Math.min(1, follow * dt);
  if (drifting && Math.abs(i.steer) > 0) { s.energy = Math.min(100, s.energy + CAR.driftGain * dt); c.drift += dt; }
  else if (!drifting || !i.drift) {
    if (c.drift >= CAR.kickAfter && c.speed > 12) {
      const level = c.drift >= CAR.kickBig ? 2 : 1;
      c.speed = Math.max(c.speed, Math.min(CAR.kickCap, c.speed + (level === 2 ? CAR.kickLarge : CAR.kickSmall)));
      s.events.push({ type: 'kick', level });
    }
    c.drift = 0;
  }
  s.energy = Math.min(100, s.energy + (s.energy < 25 ? CAR.regen * dt : 0));

  const dx = Math.sin(c.vdir), dz = Math.cos(c.vdir);
  const slope = (height(c.x + dx, c.z + dz) - height(c.x - dx, c.z - dz)) / 2;
  if (!c.air && Math.abs(c.speed) > 1) c.speed -= slope * CAR.slopeGravity * dt;
  const px = c.x, pz = c.z;
  c.x += dx * c.speed * dt; c.z += dz * c.speed * dt;

  const ground = height(c.x, c.z);
  if (c.air) { c.vy -= CAR.gravity * dt; c.y += c.vy * dt; if (c.y <= ground) { c.y = ground; c.air = false; c.vy = 0; s.events.push({ type: 'land' }); } }
  else c.y = ground;

  if (ground < 0.6 || Math.hypot(c.x, c.z) > ISLAND_R) {
    const k = 0.8; c.x = px * k; c.z = pz * k; c.y = height(c.x, c.z); c.speed = 0; c.air = false;
    s.events.push({ type: 'splash' });
  }

  // --- El impulso es el arma ---
  const tier = tierOf(c.speed);
  for (const t of s.targets) {
    if (!active(s, t)) continue;
    const k = KINDS[t.kind], ox = c.x - t.x, oz = c.z - t.z, d = Math.hypot(ox, oz), min = CAR.radius + k.radius;
    if (d >= min || c.y - height(t.x, t.z) > 5) continue;
    if (tier >= k.tier) { breakTarget(s, t, 'embestida'); c.speed *= 1 - 0.035 * k.tier; }
    else {
      c.x = t.x + (ox / (d || 1)) * min; c.z = t.z + (oz / (d || 1)) * min;
      if (Math.abs(c.speed) > 4) { s.events.push({ type: 'bounce', need: k.tier }); s.chain = 0; s.chainT = 0; }
      c.speed *= -0.3; c.vdir = c.heading; c.drift = 0;
    }
  }
  for (const o of s.solids) {
    if (o.down !== undefined) continue;
    const ox = c.x - o.x, oz = c.z - o.z, min = CAR.radius + o.r * o.s;
    if (Math.abs(ox) > min || Math.abs(oz) > min) continue;
    const d = Math.hypot(ox, oz);
    if (d >= min || c.y - height(o.x, o.z) > 4 * o.s) continue;
    if (o.type === 'arbol' && tierOf(c.speed) >= FLOW.treeTier) {
      o.down = s.time + FLOW.treeBack; c.speed *= FLOW.treeKeep;
      s.events.push({ type: 'tree', x: o.x, y: height(o.x, o.z), z: o.z }); continue;
    }
    const nx = ox / (d || 1), nz = oz / (d || 1), sg = Math.sign(c.speed) || 1;
    const mx = Math.sin(c.vdir) * sg, mz = Math.cos(c.vdir) * sg, head = -(mx * nx + mz * nz);
    c.x = o.x + nx * min; c.z = o.z + nz * min;
    // Nunca rebota hacia atrás: sale por la tangente y pierde más cuanto más de frente entró.
    if (head > FLOW.deflectFrom && Math.abs(c.speed) > 6) {
      let tx = mx + nx * head, tz = mz + nz * head;
      if (Math.hypot(tx, tz) < 0.15) { tx = -nz; tz = nx; }
      const turn = wrapAngle(Math.atan2(tx, tz) + (sg < 0 ? Math.PI : 0) - c.vdir);
      c.vdir += turn; c.heading = c.vdir; c.speed *= 1 - FLOW.deflectLoss * head;
      if (head > 0.7) { c.drift = 0; s.events.push({ type: 'bump' }); }
    } else c.speed *= 0.985;
  }

  for (const p of s.practice ? [] : PADS) if (!c.air && Math.hypot(c.x - p.x, c.z - p.z) < 3.6 && c.speed > 3) {
    if (p.type === 'turbo' && c.speed < 43) { c.speed = 45; s.events.push({ type: 'pad', pad: 'turbo' }); }
    if (p.type === 'salto') { c.air = true; c.vy = 17; c.y += 0.2; c.speed = Math.max(c.speed, 30); s.events.push({ type: 'pad', pad: 'salto' }); }
  }
  captureLoop(s);

  finish(s, i, dt);
}

/** Un golpe. Con vida, escapa (y se lo puede alcanzar); sin vida, cae y vuelve más tarde con más furia. */
function hitHunter(s: Sim) {
  const h = s.hunter, at = { x: h.x, y: height(h.x, h.z), z: h.z };
  h.hp--; h.guard = HUNTER.guard; s.energy = Math.min(100, s.energy + HUNTER.energyGiven);
  if (h.hp > 0) { h.state = 'huye'; h.t = HUNTER.fleeSecs; s.score += HUNTER.points; s.events.push({ type: 'hunterHit', ...at, hp: h.hp, points: HUNTER.points }); return; }
  const points = HUNTER.killPoints * (h.rage + 1);
  h.state = 'caido'; h.t = HUNTER.down; s.score += points; s.pulses = Math.min(PULSE.maxHeld, s.pulses + 1);
  s.events.push({ type: 'hunterDown', ...at, points });
}

/** Lo coloca a tiro de vista, a tus espaldas y siempre sobre la isla. */
function spawnHunter(s: Sim) {
  const h = s.hunter, c = s.car;
  let x = c.x - Math.sin(c.heading) * HUNTER.spawnDist, z = c.z - Math.cos(c.heading) * HUNTER.spawnDist;
  const d = Math.hypot(x, z), max = ISLAND_R - 10;
  if (d > max) { x *= max / d; z *= max / d; }
  if (Math.hypot(x - c.x, z - c.z) < HUNTER.spawnDist / 2) { x = c.x * 0.3; z = c.z * 0.3; }
  Object.assign(h, { x, z, heading: Math.atan2(c.x - x, c.z - z), hp: HUNTER.hp, cool: 3, guard: 0, state: 'caza' });
  s.events.push({ type: 'hunterWake' });
}

/** Ángulo del Acechador respecto de tu trompa: 0 adelante, ±π atrás. */
const bearing = (s: Sim) => wrapAngle(Math.atan2(s.hunter.x - s.car.x, s.hunter.z - s.car.z) - s.car.vdir);
/** Dónde va a estar el buggy dentro de `sec` segundos si no cambia de rumbo. */
const ahead = (s: Sim, sec: number) => ({ x: s.car.x + Math.sin(s.car.vdir) * s.car.speed * sec * HUNTER.lead, z: s.car.z + Math.cos(s.car.vdir) * s.car.speed * sec * HUNTER.lead });
/** A qué punto quiere ir: se corre si lo vas a arrollar, te ronda de lejos si venís rápido y busca tu costado si vas lento. */
function plan(s: Sim) {
  const c = s.car, h = s.hunter, rel = bearing(s), side = Math.sign(rel) || 1, d = Math.hypot(h.x - c.x, h.z - c.z);
  const fast = tierOf(c.speed) >= HUNTER.ramTier, dodge = fast && Math.abs(rel) < HUNTER.front && d < HUNTER.dodgeAt;
  const at = ahead(s, 1), a = c.vdir + side * (fast ? Math.PI / 2 : 2);
  const r = dodge || fast ? HUNTER.keepAway : HUNTER.flank;
  return { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, dodge };
}

/** Flota: ignora árboles y rocas. Durante una prueba se queda fuera. */
function hunt(s: Sim, dt: number) {
  const h = s.hunter, c = s.car; if (s.trial) return;
  h.guard = Math.max(0, h.guard - dt);
  if (h.state === 'dormido' || h.state === 'caido') {
    h.t -= dt; if (h.t > 0) return;
    if (h.state === 'caido') h.rage = Math.min(HUNTER.rageMax, h.rage + 1);
    spawnHunter(s); return;
  }
  const toCar = () => Math.atan2(c.x - h.x, c.z - h.z), dist = () => Math.hypot(c.x - h.x, c.z - h.z);
  const steer = (goal: number, rate: number) => { h.heading += Math.max(-rate * dt, Math.min(rate * dt, wrapAngle(goal - h.heading))); };
  const move = (v: number) => {
    h.x += Math.sin(h.heading) * v * dt; h.z += Math.cos(h.heading) * v * dt;
    const d = Math.hypot(h.x, h.z), max = ISLAND_R - 6; if (d > max) { h.x *= max / d; h.z *= max / d; }
  };
  let next: Hunter['state'] | null = null;
  h.t -= dt; h.feintWait = Math.max(0, h.feintWait - dt);
  const agile = h.state === 'caza' || h.state === 'huye';
  if (agile && h.feintWait === 0 && h.guard === 0 && tierOf(c.speed) >= HUNTER.ramTier && Math.abs(bearing(s)) < HUNTER.front && dist() < HUNTER.feintAt) {
    h.feint = HUNTER.feintSecs; h.feintWait = HUNTER.feintCooldown - h.rage * HUNTER.feintRage; h.side = c.vdir + (Math.sign(bearing(s)) || 1) * Math.PI / 2;
  }
  if (h.feint > 0) {
    h.feint -= dt; h.x += Math.sin(h.side) * HUNTER.feintSpeed * dt; h.z += Math.cos(h.side) * HUNTER.feintSpeed * dt;
    const d = Math.hypot(h.x, h.z), max = ISLAND_R - 6; if (d > max) { h.x *= max / d; h.z *= max / d; }
  }
  switch (h.feint > 0 && agile ? null : h.state) {
    case 'caza': {
      h.cool -= dt;
      const d = dist(), p = plan(s), fast = tierOf(c.speed) >= HUNTER.ramTier;
      const gap = Math.hypot(p.x - h.x, p.z - h.z), top = HUNTER.speed + h.rage * HUNTER.rageSpeed;
      steer(Math.atan2(p.x - h.x, p.z - h.z), p.dodge ? 2.8 : HUNTER.turn + 0.5);
      move(d > HUNTER.farDist ? HUNTER.farSpeed : p.dodge || fast ? top : Math.min(top, 6 + gap * 2));
      // No ataca de frente a algo que puede arrollarlo: espera tu costado, tu espalda o que vayas lento.
      const safe = Math.abs(c.speed) < HUNTER.safeSpeed || Math.abs(bearing(s)) > HUNTER.front;
      if (h.cool <= 0 && safe && d > HUNTER.chargeMin && d < HUNTER.chargeMax) { h.state = 'carga'; h.t = HUNTER.windup; s.events.push({ type: 'hunterCharge' }); }
      break;
    }
    // Apunta a donde vas a estar, no a donde estás: cambiar de rumbo tras el aviso lo hace errar.
    case 'carga': { const a = ahead(s, dist() / HUNTER.dashSpeed + h.t); steer(Math.atan2(a.x - h.x, a.z - h.z), 4); } if (h.t <= 0) { h.state = 'embiste'; h.t = HUNTER.dashSecs; s.events.push({ type: 'hunterDash' }); } break;
    case 'embiste': move(HUNTER.dashSpeed); if (h.t <= 0) { next = 'cansado'; h.t = HUNTER.tired; } break;
    case 'huye': {
      // Se aleja de vos; si llega a la orilla, corre bordeándola para no quedar acorralado contra el mar.
      let goal = toCar() + Math.PI + Math.sin(h.t * 2.4) * 0.7;
      if (Math.hypot(h.x, h.z) > ISLAND_R - 35) { const out = Math.atan2(h.x, h.z), side = Math.sign(wrapAngle(goal - out)) || 1; goal = out + side * 1.9; }
      steer(goal, 3); move(HUNTER.fleeSpeed + h.rage * HUNTER.rageSpeed);
      if (h.t <= 0) { next = 'caza'; h.cool = 1.5; }
      break;
    }
    case 'cansado': case 'aturdido': if (h.t <= 0) { next = 'caza'; h.cool = HUNTER.cooldown - h.rage * HUNTER.rageCooldown; } break;
  }
  if (next) h.state = next;
  if (dist() >= CAR.radius + HUNTER.radius || c.rail >= 0 || c.y - height(h.x, h.z) > 5 || h.guard > 0 || h.state === 'aturdido') return;
  if (tierOf(c.speed) >= (h.state === 'embiste' ? HUNTER.armorTier : HUNTER.ramTier) || h.state === 'cansado') { hitHunter(s); return; }
  if (h.state === 'huye') return;
  const lost = Math.min(s.energy, HUNTER.energyTaken);
  s.energy -= lost; c.speed *= HUNTER.slow; s.chain = 0; s.chainT = 0;
  h.state = 'aturdido'; h.t = HUNTER.sated; s.events.push({ type: 'hunterCaught', lost });
}

/** La isla se vuelve a llenar, lejos del buggy para que nada aparezca de golpe encima. */
function regrow(s: Sim) {
  const far = (o: { x: number; z: number }) => Math.hypot(o.x - s.car.x, o.z - s.car.z) > FLOW.backDist;
  for (const t of s.targets) if (t.back !== undefined && s.time >= t.back && far(t)) { t.alive = true; t.back = undefined; }
  for (const o of s.solids) if (o.down !== undefined && s.time >= o.down && far(o)) o.down = undefined;
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Entrar a un aro: a velocidad de Llama o más, de frente y en la franja de la entrada. */
function captureLoop(s: Sim) {
  const c = s.car; if (s.practice || c.air || s.trial || s.loopLock > 0 || c.speed < LOOP.min) return;
  for (let k = 0; k < LOOPS.length; k++) {
    const L = LOOPS[k], dx = c.x - L.x, dz = c.z - L.z, sn = Math.sin(L.heading), cs = Math.cos(L.heading);
    const u = dx * sn + dz * cs, w = dx * cs - dz * sn;
    if (Math.abs(w) < LOOP.gate && u > -2.5 && u < 1.5 && Math.abs(wrapAngle(c.heading - L.heading)) < 0.6) {
      c.loop = k; c.rail = Math.max(0, u); c.rw = w; c.heading = c.vdir = L.heading; s.events.push({ type: 'rail' }); return;
    }
  }
}

/** Recorrer el aro: la velocidad se gasta al subir y se recupera al bajar; si se agota arriba, te soltás y caés. */
function rideLoop(s: Sim, i: Input, dt: number) {
  const c = s.car, L = LOOPS[c.loop], total = loopLength(L), here = loopAt(L, c.rail);
  const onCircle = c.rail > L.run && c.rail < total - L.out, boosting = i.boost && s.energy > 0.5;
  if (boosting) s.energy = Math.max(0, s.energy - CAR.boostDrain * dt);
  const push = boosting ? CAR.boostAccel * LOOP.accel : i.throttle > 0 ? CAR.accel * LOOP.accel : 0;
  const v = Math.min(CAR.boostSpeed, c.speed + (push - (onCircle ? LOOP.gravity * Math.sin(here.th) : 0) - LOOP.drag - (i.throttle < 0 ? CAR.brake : 0)) * dt);
  const upper = onCircle && here.th > Math.PI / 2 && here.th < Math.PI * 1.5;
  if (onCircle && (v < LOOP.stall || (upper && v < LOOP.fall))) {
    // Salís por la tangente: arriba, la caída va hacia atrás.
    c.speed = v * Math.cos(here.th); c.vy = v * Math.sin(here.th); c.air = true;
    c.rail = -1; c.loop = -1; c.tilt = 0; c.rw = 0; s.loopLock = 1.5; s.events.push({ type: 'loopFall' }); return;
  }
  c.speed = v; c.rail += v * dt;
  const p = loopPoint(L, Math.min(c.rail, total), c.rw); c.rw *= Math.max(0, 1 - 6 * dt);
  c.x = p.x; c.y = p.y; c.z = p.z; c.tilt = p.th; c.heading = c.vdir = L.heading;
  if (c.rail >= total) {
    c.rail = -1; c.loop = -1; c.tilt = 0; c.rw = 0; c.air = false; c.vy = 0; s.loopLock = 1.5;
    s.energy = Math.min(100, s.energy + LOOP.energy); s.score += LOOP.bonus; s.events.push({ type: 'loop', points: LOOP.bonus });
  }
}

function finish(s: Sim, i: Input, dt: number) {
  const c = s.car;
  const tier = tierOf(c.speed);
  if (tier > s.tier) s.events.push({ type: 'tier', tier });
  s.tier = tier;

  s.arm.cd = Math.max(0, s.arm.cd - dt); s.arm.t = Math.max(0, s.arm.t - dt); s.arm.aim = i.aim;
  if (i.swing && s.arm.cd === 0) {
    s.arm.t = ARM.swing; s.arm.cd = ARM.cooldown; let hit = false;
    for (const t of s.targets) {
      if (!active(s, t)) continue;
      const k = KINDS[t.kind], ox = t.x - c.x, oz = t.z - c.z;
      if (Math.hypot(ox, oz) > ARM.reach + k.radius) continue;
      const diff = Math.atan2(ox, oz) - i.aim;
      if (Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) > ARM.halfAngle) continue;
      // El brazo hereda tu impulso; en reposo conserva fuerza de Chispa.
      if (Math.max(1, tier) >= k.tier) { breakTarget(s, t, 'brazo'); hit = true; }
      else s.events.push({ type: 'clang', need: k.tier });
    }
    const h = s.hunter, hx = h.x - c.x, hz = h.z - c.z;
    if (hunterOut(s) && h.guard <= 0 && h.state !== 'embiste' && Math.hypot(hx, hz) <= ARM.reach + HUNTER.radius && Math.abs(wrapAngle(Math.atan2(hx, hz) - i.aim)) <= ARM.halfAngle) { hitHunter(s); hit = true; }
    s.events.push({ type: 'swing', hit });
  }
  if (i.pulse) {
    if (s.pulses === 0) s.events.push({ type: 'nopulse' });
    else {
      s.pulses--; let hits = 0;
      for (const t of s.targets) if (active(s, t) && KINDS[t.kind].tier <= PULSE.maxTier && Math.hypot(t.x - c.x, t.z - c.z) < PULSE.radius) { breakTarget(s, t, 'pulso'); hits++; }
      if (hunterOut(s) && s.hunter.guard <= 0 && s.hunter.state !== 'embiste' && Math.hypot(s.hunter.x - c.x, s.hunter.z - c.z) < PULSE.radius) { hitHunter(s); hits++; }
      s.events.push({ type: 'pulse', hits });
    }
  }
  if (s.chainT > 0) { s.chainT -= dt; if (s.chainT <= 0) s.chain = 0; }

  if (s.practice) return;
  regrow(s);
  hunt(s, dt);
  if (s.shrineLock && Math.hypot(c.x - SHRINES[s.shrineLock - 1].x, c.z - SHRINES[s.shrineLock - 1].z) > 12) s.shrineLock = 0;
  if (!s.trial) {
    for (const sh of SHRINES) if (s.lesson >= 2 && s.shrineLock !== sh.id && Math.hypot(c.x - sh.x, c.z - sh.z) < 6) { startTrial(s, sh.id); break; }
  } else {
    const t = s.trial, sh = SHRINES[t.id - 1];
    if (remaining(s) === 0) {
      const medal: Medal = t.left >= sh.gold ? 'oro' : t.left >= sh.silver ? 'plata' : 'bronce';
      s.restored[t.id - 1] = true;
      const score = t.score + Math.round(t.left * 50);
      s.events.push({ type: 'trialWin', id: t.id, medal, left: t.left, score, shown: quota(s) - remaining(s), quota: quota(s), peak: t.peak });
      abortTrial(s);
    } else {
      t.left -= dt; t.peak = Math.max(t.peak, tier);
      if (t.left <= 0) {
        const left = s.targets.filter(u => u.group === t.id && u.alive && u.kind !== 'nucleo');
        s.events.push({ type: 'trialFail', id: t.id, missing: left.length, tiers: left.map(u => KINDS[u.kind].tier), peak: t.peak, shown: quota(s) - left.length, quota: quota(s) });
        abortTrial(s);
      }
    }
  }
  learn(s);
}
