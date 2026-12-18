import { describe, expect, it } from 'vitest';
import { createSim, idle, startTrial, step, failAdvice, type SimEvent } from '../src/sim/sim';
import { botInput } from '../src/sim/bot';
import { createTelemetry, type Store } from '../src/game/telemetry';
import { SHRINES } from '../src/sim/world';

const mem = (): Store & { d: Record<string, string> } => { const d: Record<string, string> = {}; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; }, removeItem: k => { delete d[k]; } }; };
const clock = () => { let t = 1_000_000; return { now: () => t, tick: (ms: number) => { t += ms; } }; };
const run = (s: ReturnType<typeof createSim>, t: ReturnType<typeof createTelemetry>, secs: number, input: () => ReturnType<typeof idle>) => {
  s.events.forEach(e => t.onSimEvent(e, s));
  for (let n = 0; n < secs * 60 && s.trial; n++) { step(s, input()); s.events.forEach(e => t.onSimEvent(e, s)); }
};
const brote = (group: number): SimEvent => ({ type: 'break', x: 0, y: 0, z: 0, kind: 'brote', by: 'embestida', id: 1, group });

describe('registro de prueba', () => {
  it('sin jugar, el reporte lo dice y no inventa nada', () => {
    const t = createTelemetry({ store: null }); const r = t.report();
    expect(r).toContain('Todavía no hay intentos'); expect(r).toContain('ningún cristal roto'); expect(r).toContain('ganó 0 · perdió 0');
  });
  it('ganar: los rotos reales (eventos) coinciden con el contador y con la cuota', () => {
    const t = createTelemetry({ store: null }); const s = createSim(); startTrial(s, 1);
    const mm = { away: 0, stuck: 0, target: -1 }; run(s, t, 60, () => botInput(s, mm));
    const a = t.attempts[0]; expect(a.end).toBe('ganó'); expect(a.real).toBe(8);
    expect(a.real).toBe(a.shown); expect(a.first).not.toBeNull(); expect(t.report()).not.toContain('INCONSISTENTE');
  });
  it('perder: faltan N, y el mensaje dice qué impulso pedía y a cuál se llegó', () => {
    const t = createTelemetry({ store: null }); const s = createSim(); startTrial(s, 2);
    run(s, t, SHRINES[1].time + 2, () => idle());
    const a = t.attempts[0]; expect(a.end).toBe('perdió'); expect(a.missing).toBe(6); expect(a.shown).toBe(0); expect(a.real).toBe(0);
    const msg = failAdvice({ missing: 6, tiers: Array(6).fill(2), peak: 0, quota: 6 });
    expect(msg).toContain('6 de 6'); expect(msg).toContain('6 de Llama'); expect(msg).toContain('Te faltó impulso');
    expect(failAdvice({ missing: 1, tiers: [1], peak: 2, quota: 8 })).toContain('faltó tiempo');
  });
  it('si el contador y los eventos divergen, el reporte lo marca (no da falso verde)', () => {
    const t = createTelemetry({ store: null }); const s = createSim(); startTrial(s, 1); s.events.forEach(e => t.onSimEvent(e, s));
    for (let i = 0; i < 3; i++) t.onSimEvent(brote(1), s);
    t.onSimEvent({ type: 'trialFail', id: 1, missing: 3, tiers: [1, 1, 1], peak: 1, shown: 5, quota: 8 }, s);
    expect(t.report()).toContain('INCONSISTENTE: eventos 3 y contador 5');
  });
  it('los cristales libres no cuentan como rotos del santuario', () => {
    const t = createTelemetry({ store: null }); const s = createSim(); startTrial(s, 1); s.events.forEach(e => t.onSimEvent(e, s));
    t.onSimEvent(brote(0), s); t.onSimEvent(brote(0), s); t.abandon('salió', s); expect(t.attempts[0].real).toBe(0);
  });
  it('salir y reiniciar no cuentan como derrota', () => {
    const t = createTelemetry({ store: null }); const a = createSim(), b = createSim(); startTrial(a, 1); startTrial(b, 1);
    a.events.forEach(e => t.onSimEvent(e, a)); t.abandon('salió', a);
    b.events.forEach(e => t.onSimEvent(e, b)); t.begin(1, 8, createSim(), 0);
    expect(t.attempts.map(x => x.end)).toEqual(['salió', 'reinició']); expect(t.report()).toContain('perdió 0 · reinició 1 · salió 1');
  });
  it('la pausa se mide aparte del abandono', () => {
    const c = clock(), t = createTelemetry({ store: null, now: c.now }); const s = createSim(); startTrial(s, 1); s.events.forEach(e => t.onSimEvent(e, s));
    t.screenChange('play', 'pause'); c.tick(4000); t.screenChange('pause', 'play'); t.abandon('salió', s);
    expect(t.attempts[0].pauses).toBe(1); expect(t.attempts[0].pauseSecs).toBeCloseTo(4);
  });
  it('registra en qué paso de la práctica pasó cada cosa', () => {
    const c = clock(), t = createTelemetry({ store: null, now: c.now }); t.practice(3, 'demo', 'inicio'); c.tick(5000); t.practice(3, 'turno', 'salió');
    const r = t.report(); expect(r).toContain('paso 3 · demo · inicio'); expect(r).toContain('paso 3 · turno · salió (a los 5 s)');
  });
  it('la práctica y sus eventos no se mezclan con la isla', () => {
    const t = createTelemetry({ store: null }); const s = createSim(); s.practice = true; t.onSimEvent(brote(0), s); expect(t.report()).toContain('ningún cristal roto');
  });
  it('se guarda en el navegador y suma sesiones', () => {
    const store = mem(), t = createTelemetry({ store }); const s = createSim(); startTrial(s, 1); s.events.forEach(e => t.onSimEvent(e, s)); t.abandon('cerró', s);
    const again = createTelemetry({ store }); const r = again.report(); expect(r).toContain('Sesión 1'); expect(r).toContain('Sesión 2'); expect(r).toContain('cerró'); expect(again.attempts).toHaveLength(1);
  });
  it('borrar deja el registro vacío', () => { const t = createTelemetry({ store: mem() }); t.practice(1, 'demo', 'inicio'); t.clear(); expect(t.report()).toContain('Todavía no hay intentos'); expect(t.report()).not.toContain('paso 1'); });
  it('mide cuadros: p50 y p95, y sin cuadros suficientes no inventa', () => {
    const t = createTelemetry({ store: null }); expect(t.stats()).toBeNull();
    for (let i = 0; i < 200; i++) t.frame(i < 190 ? 16 : 50); const st = t.stats()!; expect(st.p50).toBe(16); expect(st.p95).toBe(50);
  });
});
