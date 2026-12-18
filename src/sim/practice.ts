import { STEP, type Kind } from './config';
import { createSim, idle, step, type Input, type Sim } from './sim';
import { height } from './terrain';

/** Práctica guiada. Cada demo es la simulación real manejada por un guion: no son videos, así nunca quedan viejas. */
export type Key = 'W' | 'A' | 'S' | 'D' | 'Shift' | 'Espacio' | 'E' | 'Clic';
interface Mem { t: number; phase: number; drift: number }
export interface Lesson {
  title: string; why: string; how: string; keys: Key[]; limit?: number;
  car: [number, number]; targets?: [Kind, number, number][]; marker?: [number, number]; pulses?: number;
  /** Cómo hay que romper los objetivos; si se rompen de otra forma, el paso se reinicia. */
  by?: 'brazo' | 'pulso';
  done: (s: Sim, m: Mem) => boolean; progress?: (m: Mem) => number; demo: (s: Sim, m: Mem) => Input;
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function toward(s: Sim, x: number, z: number): Input {
  const d = wrap(Math.atan2(x - s.car.x, z - s.car.z) - s.car.heading);
  return { ...idle(), throttle: 1, steer: Math.abs(d) < 0.04 ? 0 : -Math.max(-1, Math.min(1, d * 2.5)) };
}
const cleared = (s: Sim) => s.targets.every(t => !t.alive);
const DRIFT_GOAL = 1.2;

export const PRACTICE: Lesson[] = [
  { title: 'Manejá hasta el aro dorado', why: 'El buggy gira como un auto: solo dobla si está avanzando.', how: 'W acelera. A y D doblan. S frena y retrocede.', keys: ['W', 'A', 'S', 'D'],
    car: [0, -168], marker: [16, -130], done: s => Math.hypot(s.car.x - 16, s.car.z + 130) < 6, demo: s => toward(s, 16, -130) },
  { title: 'Tu velocidad es tu arma', why: 'Desde el nivel Chispa (barra de abajo) atravesás los cristales verdes.', how: 'Mantené W y pasales por encima.', keys: ['W'],
    car: [0, -170], targets: [['brote', 0, -143], ['brote', 0, -130], ['brote', 0, -117]], done: cleared, demo: s => toward(s, 0, -100) },
  { title: 'Si rebotás, tomá carrera', why: 'El pilar pide Llama. Desde cerca no llegás a esa velocidad.', how: 'Retrocedé con S para ganar distancia y volvé a acelerar con W.', keys: ['W', 'S'],
    car: [0, -134], targets: [['pilar', 0, -118]], done: cleared,
    demo: (s, m) => { if (m.phase === 0 && s.events.some(e => e.type === 'bounce')) m.phase = 1; if (m.phase === 1 && s.car.z < -164) m.phase = 2; return { ...idle(), throttle: m.phase === 1 ? -1 : 1 }; } },
  { title: 'Golpeá con el brazo', why: 'El brazo alcanza lo que está al costado, sin chocar y sin moverte.', how: 'Apuntá con el mouse a cada cristal y hacé clic.', keys: ['Clic'],
    car: [0, -140], targets: [['brote', -8, -137], ['brote', 8, -137]], by: 'brazo', done: cleared,
    demo: (s, m) => { const t = s.targets.find(t => t.alive); if (!t) return idle(); const aim = Math.atan2(t.x - s.car.x, t.z - s.car.z); return { ...idle(), aim, swing: m.t > 1.2 && s.arm.cd === 0 && (m.t % 1.4) < 0.1 }; } },
  { title: 'Turbo: llegá a Aurora', why: 'La coraza violeta solo cae a la máxima velocidad, y esa solo se alcanza con turbo.', how: 'Mantené W y Espacio en línea recta.', keys: ['W', 'Espacio'],
    car: [0, -172], targets: [['coraza', 0, -112]], done: cleared, demo: s => ({ ...toward(s, 0, -112), boost: true }) },
  { title: 'Derrapá para recargar', why: 'El turbo gasta energía. Derrapando la recuperás, y al soltar recibís un empujón.', how: 'Tomá velocidad y doblá manteniendo Shift.', keys: ['W', 'A', 'D', 'Shift'],
    car: [-10, -160], done: (_, m) => m.drift >= DRIFT_GOAL, progress: m => Math.min(1, m.drift / DRIFT_GOAL),
    demo: s => ({ ...idle(), throttle: 1, steer: s.car.speed > 20 ? 1 : 0, drift: s.car.speed > 20 }) },
  { title: 'Pulso: limpiá todo alrededor', why: 'El pulso es escaso. Rinde cuando tenés muchos objetivos cerca.', how: 'Apretá E.', keys: ['E'],
    car: [0, -138], pulses: 1, by: 'pulso', targets: [['brote', -11, -138], ['brote', 11, -138], ['brote', -7, -127], ['brote', 7, -127], ['pilar', 0, -123]], done: cleared,
    demo: (_, m) => ({ ...idle(), pulse: m.phase === 0 && m.t > 1.5 ? (m.phase = 1, true) : false }) },
  { title: 'Así es un santuario', why: 'En la isla entrás a su círculo, arranca un reloj y rompés todo lo que tiene luz. Con los tres, se enciende la torre.', how: 'Rompé los tres objetivos antes de que llegue el reloj a cero.', keys: ['W', 'A', 'D'], limit: 30,
    car: [0, -170], targets: [['brote', 5, -146], ['brote', -6, -126], ['brote', 5, -106]], done: cleared,
    demo: s => { const t = s.targets.find(t => t.alive); return t ? { ...toward(s, t.x, t.z), throttle: s.car.speed < 17 ? 1 : 0 } : idle(); } },
];

export interface Run { index: number; phase: 'demo' | 'turno' | 'logrado'; fromDemo: boolean; wait: number; left: number; sim: Sim; mem: Mem; input: Input; held: Record<Key, number>; finished: boolean; note: string }

function lessonSim(l: Lesson): Sim {
  const s = createSim();
  s.practice = true; s.solids = []; s.energy = 100; s.pulses = l.pulses ?? 0;
  Object.assign(s.car, { x: l.car[0], z: l.car[1], y: height(l.car[0], l.car[1]) });
  s.targets = (l.targets ?? []).map(([kind, x, z], id) => ({ id, kind, x, z, group: 0, alive: true }));
  return s;
}
export function startLesson(index: number, phase: 'demo' | 'turno' = 'demo', note = ''): Run {
  const l = PRACTICE[index];
  return { index, phase, fromDemo: false, wait: 0, left: l.limit ?? 0, sim: lessonSim(l), mem: { t: 0, phase: 0, drift: 0 }, input: idle(), held: { W: 0, A: 0, S: 0, D: 0, Shift: 0, Espacio: 0, E: 0, Clic: 0 }, finished: false, note };
}

/** Avanza un paso fijo. Devuelve la misma corrida o una nueva cuando hay que cambiar de escena. */
export function tickPractice(r: Run, user: Input, dt = STEP): Run {
  const l = PRACTICE[r.index];
  r.mem.t += dt;
  const i = r.phase === 'demo' ? l.demo(r.sim, r.mem) : user;
  r.input = i;
  // Las teclas quedan iluminadas un instante para que un toque corto se alcance a ver.
  const down: Record<Key, boolean> = { W: i.throttle > 0, S: i.throttle < 0, A: i.steer < -0.2, D: i.steer > 0.2, Shift: i.drift, Espacio: i.boost, E: i.pulse, Clic: i.swing };
  for (const k in down) { const key = k as Key; r.held[key] = down[key] ? 0.35 : Math.max(0, r.held[key] - dt); }
  step(r.sim, i, dt);
  if (r.phase === 'logrado') {
    r.wait -= dt;
    if (r.wait > 0) return r;
    // Tras la demo viene tu turno en la misma lección; tras tu turno, la siguiente.
    const next = r.fromDemo ? startLesson(r.index, 'turno') : r.index + 1 < PRACTICE.length ? startLesson(r.index + 1) : null;
    if (!next) { r.finished = true; return r; }
    return next;
  }
  if (i.drift && i.steer !== 0 && r.sim.car.speed > 14) r.mem.drift += dt;
  if (l.by && r.sim.events.some(e => e.type === 'break' && e.by !== l.by)) return startLesson(r.index, r.phase, l.by === 'brazo' ? 'Ese se rompió chocando. Probá con el brazo, sin moverte.' : 'Ese no cayó con el pulso. Probá apretar E sin moverte.');
  if (l.done(r.sim, r.mem)) { r.fromDemo = r.phase === 'demo'; r.phase = 'logrado'; r.wait = 1.6; return r; }
  if (l.pulses && r.sim.pulses === 0 && r.sim.events.some(e => e.type === 'pulse')) return startLesson(r.index, r.phase, 'Quedaron objetivos fuera del alcance. Usá el pulso desde el centro.');
  if (r.phase === 'turno') {
    r.sim.energy = Math.max(r.sim.energy, 40);
    if (l.limit) { r.left -= dt; if (r.left <= 0) return startLesson(r.index, 'turno', 'Se acabó el tiempo. En la isla podés reintentar igual.'); }
    if (Math.hypot(r.sim.car.x, r.sim.car.z + 135) > 75) return startLesson(r.index, 'turno', 'Te alejaste de la zona de práctica.');
  }
  return r;
}
