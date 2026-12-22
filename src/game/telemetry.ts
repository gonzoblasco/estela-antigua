import { TIERS } from '../sim/config';
import { quota, remaining, type Sim, type SimEvent } from '../sim/sim';
import { SHRINES } from '../sim/world';

/**
 * Registro de prueba. Vive fuera de la simulación (no altera su repetibilidad), no usa red
 * y se guarda solo en este navegador. Los "rotos reales" se cuentan desde los eventos de la sim,
 * aparte del contador que ve el jugador: si algún día divergen, el reporte lo marca.
 */
export const VERSION = '0.6.0';
const KEY = 'estela-telemetria-v1';
export type EndKind = 'ganó' | 'perdió' | 'reinició' | 'salió' | 'cerró';
export interface Attempt {
  n: number; session: number; shrine: number; end: EndKind; secs: number; quota: number; shown: number; real: number; peak: number;
  first: number | null; bounces: number; clangs: number; pauses: number; pauseSecs: number; missing?: number; need?: number;
}
export interface Stats { p50: number; p95: number; n: number }
interface Session { n: number; start: string; screen: string; agent: string; gpu: string; frames: Stats | null; first: number | null; bounces: number; clangs: number; loops: number; loopFalls: number }
interface PracticeRow { session: number; index: number; phase: string; what: string; t: number }
interface Data { sessions: Session[]; attempts: Attempt[]; practice: PracticeRow[]; seq: number }
interface Open { key: object; shrine: number; quota: number; t0: number; real: number; first: number | null; bounces: number; clangs: number; pauses: number; pauseSecs: number; pausedAt: number | null }
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
interface End { shown: number; peak: number; secs: number; quota: number; missing?: number; need?: number }

const f1 = (n: number) => n.toFixed(1).replace('.', ',');
const safeLocal = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function createTelemetry(o: { store?: Store | null; now?: () => number; screen?: string; agent?: string } = {}) {
  const now = o.now ?? (() => Date.now()), store = o.store === undefined ? safeLocal() : o.store;
  const load = (): Data => {
    try { const d = JSON.parse(store?.getItem(KEY) ?? 'null'); if (d && Array.isArray(d.sessions) && Array.isArray(d.attempts) && Array.isArray(d.practice)) return d; } catch { /* sin datos previos */ }
    return { sessions: [], attempts: [], practice: [], seq: 0 };
  };
  let data = load();
  const born = now();
  const newSession = (n: number): Session => ({ n, start: new Date(born).toISOString(), screen: o.screen ?? '', agent: (o.agent ?? '').slice(0, 140), gpu: 'sin datos', frames: null, first: null, bounces: 0, clangs: 0, loops: 0, loopFalls: 0 });
  let ses = newSession((data.sessions[data.sessions.length - 1]?.n ?? 0) + 1); data.sessions.push(ses);
  let cur: Open | null = null;
  const save = () => {
    data.attempts = data.attempts.slice(-200); data.practice = data.practice.slice(-400); data.sessions = data.sessions.slice(-20);
    try { store?.setItem(KEY, JSON.stringify(data)); } catch { /* opcional */ }
  };

  const ring = new Float32Array(1500); let rn = 0, ri = 0, cache = { at: -1e9, v: null as Stats | null };
  const frame = (ms: number) => { ring[ri] = ms; ri = (ri + 1) % ring.length; rn = Math.min(ring.length, rn + 1); };
  const stats = (): Stats | null => {
    if (rn < 30) return null; if (now() - cache.at < 500) return cache.v;
    const s = Array.from(ring.subarray(0, rn)).sort((a, b) => a - b), at = (p: number) => s[Math.min(rn - 1, Math.floor(p * rn))];
    cache = { at: now(), v: { p50: at(0.5), p95: at(0.95), n: rn } }; return cache.v;
  };

  const finish = (end: EndKind, r: End) => {
    if (!cur) return; const c = cur; cur = null;
    const pauseSecs = c.pauseSecs + (c.pausedAt !== null ? (now() - c.pausedAt) / 1000 : 0);
    data.attempts.push({ n: ++data.seq, session: ses.n, shrine: c.shrine, end, secs: r.secs, quota: r.quota, shown: r.shown, real: c.real, peak: r.peak, first: c.first, bounces: c.bounces, clangs: c.clangs, pauses: c.pauses, pauseSecs, missing: r.missing, need: r.need });
    ses.frames = stats() ?? ses.frames; save();
  };
  const begin = (shrine: number, q: number, key: object, t0 = 0) => {
    if (cur && cur.key === key) return;
    if (cur) finish('reinició', { shown: cur.real, peak: 0, secs: 0, quota: cur.quota });
    cur = { key, shrine, quota: q, t0, real: 0, first: null, bounces: 0, clangs: 0, pauses: 0, pauseSecs: 0, pausedAt: null };
  };
  /** Cierra un intento abierto por una salida del jugador (no cuenta como derrota). */
  const abandon = (kind: EndKind, sim: Sim) => {
    if (!cur || !sim.trial) return; const sh = SHRINES[sim.trial.id - 1];
    finish(kind, { shown: quota(sim) - remaining(sim), peak: sim.trial.peak, secs: sh.time - sim.trial.left, quota: quota(sim) });
  };
  const onSimEvent = (e: SimEvent, sim: Sim) => {
    if (sim.practice) return;
    switch (e.type) {
      case 'break':
        if (ses.first === null) ses.first = sim.time;
        if (cur && e.group === cur.shrine && e.kind !== 'nucleo') { cur.real++; if (cur.first === null) cur.first = sim.time - cur.t0; }
        break;
      case 'bounce': ses.bounces++; if (cur) cur.bounces++; break;
      case 'clang': ses.clangs++; if (cur) cur.clangs++; break;
      case 'loop': ses.loops++; break;
      case 'loopFall': ses.loopFalls++; break;
      case 'trialStart': begin(e.id, quota(sim), sim, sim.time); break;
      case 'trialWin': finish('ganó', { shown: e.shown, peak: e.peak, secs: SHRINES[e.id - 1].time - e.left, quota: e.quota }); break;
      case 'trialFail': finish('perdió', { shown: e.shown, peak: e.peak, secs: SHRINES[e.id - 1].time, quota: e.quota, missing: e.missing, need: Math.max(0, ...e.tiers) }); break;
    }
  };
  const pause = (on: boolean) => {
    if (!cur) return;
    if (on && cur.pausedAt === null) { cur.pauses++; cur.pausedAt = now(); }
    else if (!on && cur.pausedAt !== null) { cur.pauseSecs += (now() - cur.pausedAt) / 1000; cur.pausedAt = null; }
  };
  const screenChange = (from: string, to: string) => { if (to === 'pause') pause(true); else if (from === 'pause') pause(false); };
  const practice = (index: number, phase: string, what: string) => { data.practice.push({ session: ses.n, index, phase, what, t: Math.round((now() - born) / 1000) }); save(); };

  const report = () => {
    const L: string[] = [`REGISTRO DE PRUEBA · Estela Antigua v${VERSION}`, `Generado: ${new Date(now()).toISOString()}`,
      'Tiempos de intento = tiempo de juego (sin pausas). "Rotos" se cuentan desde los eventos del juego; entre paréntesis, lo que mostraba el contador.', ''];
    for (const s of data.sessions) {
      const fr = s === ses ? stats() ?? s.frames : s.frames;
      L.push(`Sesión ${s.n} · ${s.start} · pantalla ${s.screen || '?'}`, `  Navegador: ${s.agent || '?'}`, `  GPU: ${s.gpu}`);
      L.push(fr ? `  Cuadros jugando: p50 ${f1(fr.p50)} ms (${Math.round(1000 / fr.p50)} fps) · p95 ${f1(fr.p95)} ms (${Math.round(1000 / fr.p95)} fps) · ${fr.n} cuadros` : '  Cuadros jugando: sin datos suficientes');
      L.push(`  Isla: ${s.first === null ? 'ningún cristal roto' : `primer cristal roto a los ${f1(s.first)} s de juego`} · rebotes contra lo irrompible ${s.bounces} · golpes del brazo que no entran ${s.clangs} · aros completos ${s.loops ?? 0} · caídas en aros ${s.loopFalls ?? 0}`);
      const pr = data.practice.filter(p => p.session === s.n);
      if (pr.length) { L.push('  Práctica:'); for (const p of pr) L.push(`    paso ${p.index} · ${p.phase} · ${p.what} (a los ${p.t} s)`); }
    }
    L.push('', `Intentos de santuario (${data.attempts.length}):`);
    if (!data.attempts.length) L.push('  Todavía no hay intentos registrados.');
    for (const a of data.attempts) {
      const bad = a.real !== a.shown ? ` · ⚠ INCONSISTENTE: eventos ${a.real} y contador ${a.shown}` : '';
      L.push(`  ${a.n}. S${a.session} · ${SHRINES[a.shrine - 1].name} · ${a.end} · ${f1(a.secs)} s · rotos ${a.real} de ${a.quota} (contador ${a.shown}) · máx. ${TIERS[a.peak].name}`
        + ` · primer rompimiento ${a.first === null ? 'nunca' : `${f1(a.first)} s`} · rebotes ${a.bounces} · golpes que no entran ${a.clangs} · pausas ${a.pauses} (${f1(a.pauseSecs)} s)`
        + (a.end === 'perdió' ? ` · faltaron ${a.missing}, pedían hasta ${TIERS[a.need ?? 0].name}` : '') + bad);
    }
    const c = (k: EndKind) => data.attempts.filter(a => a.end === k).length;
    L.push('', `Resumen: ganó ${c('ganó')} · perdió ${c('perdió')} · reinició ${c('reinició')} · salió ${c('salió')} · cerró la pestaña ${c('cerró')}. Reiniciar o salir no cuenta como derrota.`);
    return L.join('\n');
  };
  const clear = () => { cur = null; data = { sessions: [], attempts: [], practice: [], seq: 0 }; ses = { ...ses, n: 1, first: null, bounces: 0, clangs: 0, loops: 0, loopFalls: 0, frames: null }; data.sessions.push(ses); save(); };
  return {
    frame, stats, begin, abandon, onSimEvent, pause, screenChange, practice, report, clear,
    close: (sim: Sim) => { abandon('cerró', sim); ses.frames = stats() ?? ses.frames; save(); },
    setGpu: (g: string) => { ses.gpu = g.slice(0, 120); }, gpu: () => ses.gpu, gpuShort: () => ses.gpu.replace(/^ANGLE \(/, '').replace(/\)$/, '').slice(0, 44),
    get attempts() { return data.attempts; },
  };
}
const nav = typeof navigator === 'undefined' ? null : navigator;
export const tele = createTelemetry({ screen: typeof innerWidth === 'undefined' ? '' : `${innerWidth}x${innerHeight}`, agent: nav?.userAgent });
