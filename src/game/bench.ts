import { idle, type Input, type Sim } from '../sim/sim';
import { height } from '../sim/terrain';
import { SHRINES } from '../sim/world';
import { VERSION } from './telemetry';

/** Prueba de rendimiento: un recorrido fijo por la isla, sin manos, para medir un celular antes de tener controles táctiles. */
export const BENCH_SECS = 30;
const SEGMENTS = [
  { x: 0, z: -135, h: 0 }, { x: SHRINES[0].x, z: SHRINES[0].z - 20, h: 0 }, { x: SHRINES[1].x + 25, z: SHRINES[1].z - 15, h: 1.2 },
  { x: SHRINES[2].x - 25, z: SHRINES[2].z - 15, h: -1.2 }, { x: 0, z: -20, h: 0 },
];
export interface Bench { t: number; frames: number[]; tris: number[]; calls: number[]; done: boolean; mem: { geo: number; tex: number } }
export const newBench = (): Bench => ({ t: 0, frames: [], tris: [], calls: [], done: false, mem: { geo: 0, tex: 0 } });

/** Cada tramo reaparece en otra parte de la isla para que se midan vistas distintas; dentro del tramo conduce en ondas con turbo. */
export function benchInput(s: Sim, b: Bench, dt: number): Input {
  const seg = SEGMENTS[Math.min(SEGMENTS.length - 1, Math.floor(b.t / (BENCH_SECS / SEGMENTS.length)))], within = b.t % (BENCH_SECS / SEGMENTS.length);
  if (within < dt) Object.assign(s.car, { x: seg.x, z: seg.z, y: height(seg.x, seg.z), heading: seg.h, vdir: seg.h, speed: 26, air: false, rail: -1, loop: -1, vy: 0 });
  b.t += dt; s.energy = 80;
  return { ...idle(), throttle: 1, boost: Math.sin(b.t * 0.7) > 0.2, steer: Math.sin(b.t * 0.9) * 0.55, drift: Math.sin(b.t * 0.9) > 0.85 };
}
const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
const med = (a: number[]) => pct(a, 0.5), f1 = (n: number) => n.toFixed(1);

export function benchReport(b: Bench, env: { gpu: string; ratio: number; w: number; h: number; quality?: string }) {
  const ok = b.frames.length >= 30, p50 = med(b.frames), p95 = pct(b.frames, 0.95), worst = Math.max(0, ...b.frames);
  const nav = typeof navigator === 'undefined' ? ({} as Navigator & { deviceMemory?: number }) : (navigator as Navigator & { deviceMemory?: number });
  const verdict = !ok ? 'sin datos suficientes' : p50 <= 33.4 && p95 <= 50 ? 'CUMPLE el criterio (mediana ≤ 33 ms y p95 ≤ 50 ms)' : 'NO cumple el criterio (mediana ≤ 33 ms y p95 ≤ 50 ms)';
  return [`PRUEBA DE RENDIMIENTO · Estela Antigua v${VERSION}`, `Generado: ${new Date().toISOString()}`,
    `Recorrido fijo de ${BENCH_SECS} s con el bot manejando; mide el dibujo, no la jugabilidad.`, '',
    `Resultado: ${verdict}`,
    ok ? `Cuadros: mediana ${f1(p50)} ms (${Math.round(1000 / p50)} fps) · p95 ${f1(p95)} ms (${Math.round(1000 / p95)} fps) · peor ${f1(worst)} ms · ${b.frames.length} cuadros` : 'Cuadros: muy pocos para medir',
    `Cuadros de más de 100 ms: ${b.frames.filter(x => x > 100).length} · de más de 500 ms: ${b.frames.filter(x => x > 500).length} (se cuentan todos hasta 2 s)`,
    `Calidad gráfica: ${env.quality ?? 'sin dato'}`,
    `Triángulos por cuadro (suma de todas las pasadas: sombra, escena y efectos): mediana ${Math.round(med(b.tris))} · máximo ${Math.round(Math.max(0, ...b.tris))}`,
    `Llamadas de dibujo por cuadro (todas las pasadas): mediana ${Math.round(med(b.calls))} · máximo ${Math.round(Math.max(0, ...b.calls))}`,
    `Geometrías ${b.mem.geo} · texturas ${b.mem.tex}`, `GPU: ${env.gpu}`,
    `Pantalla: ${env.w}×${env.h} px de dibujo · ratio de píxeles ${env.ratio}`,
    `Navegador: ${(nav.userAgent ?? '?').slice(0, 140)}`, `Núcleos: ${nav.hardwareConcurrency ?? '?'} · memoria: ${nav.deviceMemory ?? 'no informada'} GB`,
    '', 'Los celulares cuentan con el cargador en la mano y sin ahorro de batería; si el navegador tenía otras pestañas abiertas, anotalo.'].join('\n');
}
