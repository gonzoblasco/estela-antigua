import type { Kind } from './config';
import { height, noise } from './terrain';

export interface Target { id: number; kind: Kind; x: number; z: number; group: number; alive: boolean; /** Momento en que vuelve a aparecer un cristal libre. */ back?: number; }
export interface Solid { x: number; z: number; r: number; type: 'arbol' | 'roca' | 'columna'; s: number; /** Árbol arrasado: momento en que vuelve a crecer. */ down?: number; }
export interface Shrine { id: number; name: string; x: number; z: number; time: number; gold: number; silver: number; hint: string; }
export interface Pad { x: number; z: number; type: 'salto' | 'turbo'; heading: number; }

export const SHRINES: Shrine[] = [
  { id: 1, name: 'Santuario del Brote', x: 0, z: -95, time: 40, gold: 25, silver: 19, hint: 'Rompé 8 brotes. Con Chispa alcanza.' },
  { id: 2, name: 'Santuario de la Llama', x: -90, z: 45, time: 24, gold: 10, silver: 5, hint: 'Rompé 6 pilares. Necesitás Llama: tomá carrera.' },
  { id: 3, name: 'Santuario de la Aurora', x: 100, z: 40, time: 23, gold: 9, silver: 4, hint: 'La Coraza solo cae en Aurora: turbo (Espacio) en línea recta.' },
];
export const PADS: Pad[] = [
  { x: 0, z: -62, type: 'turbo', heading: 0 },
  { x: -45, z: 22, type: 'turbo', heading: -1.1 },
  { x: 55, z: 25, type: 'turbo', heading: 1.25 },
  { x: -25, z: -80, type: 'salto', heading: -1.6 },
  { x: 60, z: -70, type: 'salto', heading: 0.8 },
];
/** Aros: un círculo vertical en el plano de la marcha. Se entra por abajo y se sale al costado, para que la pista no se cruce. */
export interface Loop { x: number; z: number; heading: number; R: number; run: number; out: number; w: number }
const ahead = (p: Pad, d: number) => ({ x: p.x + Math.sin(p.heading) * d, z: p.z + Math.cos(p.heading) * d });
/** Cada aro está a continuación de una plataforma de turbo: la plataforma da la velocidad y el aro la gasta. */
export const LOOPS: Loop[] = [0, 1, 2].map(i => ({ ...ahead(PADS[i], 14), heading: PADS[i].heading, R: 13, run: 8, out: 10, w: 7 }));
export const loopLength = (L: Loop) => L.run + L.R * Math.PI * 2 + L.out;
/** Posición sobre la pista a distancia s de la entrada: u hacia adelante, y hacia arriba, w de costado y th ángulo en el círculo. */
export function loopAt(L: Loop, s: number) {
  const arc = L.R * Math.PI * 2;
  if (s < L.run) return { u: s, y: 0, w: 0, th: 0 };
  if (s <= L.run + arc) { const th = (s - L.run) / L.R; return { u: L.run + L.R * Math.sin(th), y: L.R * (1 - Math.cos(th)), w: L.w * th / (Math.PI * 2), th }; }
  return { u: L.run + (s - L.run - arc), y: 0, w: L.w, th: 0 };
}
/** Punto del mundo: lo usan la simulación y el dibujo, así la pista que se ve es la que se recorre. */
export function loopPoint(L: Loop, s: number, rw = 0) {
  const p = loopAt(L, s), w = p.w + rw, sn = Math.sin(L.heading), cs = Math.cos(L.heading);
  const x = L.x + sn * p.u + cs * w, z = L.z + cs * p.u - sn * w, on = s > L.run && s < loopLength(L) - L.out;
  return { x, z, y: on ? height(L.x, L.z) + p.y : height(x, z), th: on ? p.th : 0, on };
}

export function buildTargets(): Target[] {
  const out: Target[] = []; let id = 0;
  const add = (kind: Kind, x: number, z: number, group = 0) => out.push({ id: id++, kind, x, z, group, alive: group === 0 });
  // Exploración libre
  for (let i = 0; i < 6; i++) add('brote', 3 * Math.sin(i), -150 + i * 7);
  [[-40, -110], [-46, -102], [-53, -94], [42, -120], [50, -114], [58, -106], [-130, -20], [-134, -10], [130, -30], [133, -19], [20, 95], [10, 101], [0, 105], [-11, 103]].forEach(p => add('brote', p[0], p[1]));
  [[-70, -60], [-78, -52], [75, -45], [84, -36], [-30, 120], [-42, 116]].forEach(p => add('pilar', p[0], p[1]));
  add('coraza', 10, 140); add('coraza', -150, 55);
  add('nucleo', 22, -108); add('nucleo', -60, 80); add('nucleo', 70, 90);
  // Desafío 1: anillo de brotes
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4; add('brote', Math.sin(a) * 23, -95 + Math.cos(a) * 23, 1); }
  // Desafío 2: seis pilares en óvalo amplio, para poder tomar carrera entre uno y otro
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; add('pilar', -90 + Math.sin(a) * 42, 45 + Math.cos(a) * 42, 2); }
  add('nucleo', -90, 45 + 20, 2);
  // Desafío 3: mezcla y dos corazas al final de rectas
  [[100, 72], [128, 58], [134, 28]].forEach(p => add('pilar', p[0], p[1], 3));
  [[116, 6], [90, -2], [68, 14]].forEach(p => add('brote', p[0], p[1], 3));
  add('coraza', 62, 62, 3); add('coraza', 142, 78, 3);
  return out;
}

export function buildSolids(): Solid[] {
  const out: Solid[] = [];
  const clear = (x: number, z: number) =>
    [[0, -95, 36], [-90, 45, 62], [100, 40, 62], [0, 0, 20], [0, -40, 30], [0, -140, 26], [0, -180, 32], [0, -135, 55], ...LOOPS.map(L => [L.x + Math.sin(L.heading) * 6, L.z + Math.cos(L.heading) * 6, 26])].every(c => Math.hypot(x - c[0], z - c[1]) > c[2]) &&
    PADS.every(p => Math.hypot(x - p.x, z - p.z) > 20) &&
    buildTargets().every(t => Math.hypot(x - t.x, z - t.z) > 11);
  for (let gx = -190; gx <= 190; gx += 17) for (let gz = -190; gz <= 190; gz += 17) {
    const x = gx + (noise(gx * 0.7, gz) - 0.5) * 15, z = gz + (noise(gz, gx * 0.9) - 0.5) * 15;
    const n = noise(x / 40 + 31, z / 40 + 11);
    if (height(x, z) < 3 || !clear(x, z)) continue;
    if (n > 0.55) out.push({ x, z, r: 1.0, type: 'arbol', s: 0.8 + noise(x, z) * 0.9 });
    else if (n < 0.2) out.push({ x, z, r: 2.2, type: 'roca', s: 0.8 + noise(z, x) });
  }
  out.push({ x: 0, z: 0, r: 4.5, type: 'columna', s: 1 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; out.push({ x: Math.sin(a) * 27, z: Math.cos(a) * 27, r: 1.6, type: 'columna', s: 1 }); }
  return out;
}
