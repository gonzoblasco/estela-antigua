import type { Kind } from '../sim/config';

/** Escombros decorativos sin motor de física: gravedad, rebote contra la altura del terreno y fricción. No alteran la simulación. */
export interface Chunk { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; wx: number; wy: number; wz: number; s: number; kind: Kind; born: number }
export const GRAVITY = 30, BOUNCE = 0.35, LIFE = 1.8, MAX_CHUNKS = 90;

export function stepChunk(c: Chunk, dt: number, ground: (x: number, z: number) => number) {
  c.vy -= GRAVITY * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  const floor = ground(c.x, c.z) + c.s * 0.6, grounded = c.y <= floor;
  if (grounded) { c.y = floor; if (c.vy < 0) c.vy = Math.abs(c.vy) < 3 ? 0 : -c.vy * BOUNCE; const k = Math.max(0, 1 - 4 * dt); c.vx *= k; c.vz *= k; c.wx *= k; c.wy *= k; c.wz *= k; }
  c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt;
}
