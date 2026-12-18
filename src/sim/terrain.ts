export const ISLAND_R = 210;
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (t: number) => t * t * (3 - 2 * t);
export function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
/** Zonas aplanadas: donde hay santuarios y rutas, la lectura importa más que el relieve. */
export const FLATS = [
  { x: 0, z: -135, r: 52, h: 7 }, // patio de práctica
  { x: 0, z: -95, r: 30, h: 7 }, { x: -90, z: 45, r: 55, h: 9 },
  { x: 100, z: 40, r: 55, h: 8 }, { x: 0, z: 0, r: 34, h: 11 }, { x: 0, z: -35, r: 28, h: 9 },
];
export function height(x: number, z: number) {
  let h = 5 + noise(x / 55, z / 55) * 9 + noise(x / 19 + 7, z / 19) * 1.6;
  for (const f of FLATS) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < f.r * 1.7) { const k = d < f.r ? 1 : 1 - smooth((d - f.r) / (f.r * 0.7)); h += (f.h - h) * k; }
  }
  const edge = Math.hypot(x, z) + (noise(x / 30, z / 30) - 0.5) * 24;
  if (edge > ISLAND_R - 28) h += (-9 - h) * smooth(Math.min(1, (edge - (ISLAND_R - 28)) / 40));
  return h;
}
