import { words } from './words';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { PULSE, TIERS, CAR, HUNTER } from '../sim/config';
import { LESSONS, active, quota, remaining, hunterOut } from '../sim/sim';
import { LOOPS, SHRINES } from '../sim/world';
import { ISLAND_R } from '../sim/terrain';
import { useGame, world } from '../game/store';
import { hudBus } from './bus';
import { PracticePanel } from './Practice';
import { tele } from '../game/telemetry';
import { BENCH_SECS } from '../game/bench';

const useTick = () => useSyncExternalStore(f => { hudBus.subs.add(f); return () => { hudBus.subs.delete(f); }; }, () => hudBus.n);

function Map() {
  const ref = useRef<HTMLCanvasElement>(null); const n = useTick();
  useEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g) return; const s = world.sim, k = 80 / ISLAND_R;
    const P = (x: number, z: number): [number, number] => [90 - x * k, 90 - z * k];
    g.clearRect(0, 0, 180, 180); g.fillStyle = 'rgba(8,20,28,.72)'; g.beginPath(); g.arc(90, 90, 88, 0, 7); g.fill();
    g.fillStyle = 'rgba(110,150,100,.35)'; g.beginPath(); g.arc(90, 90, (ISLAND_R - 14) * k, 0, 7); g.fill();
    for (const t of s.targets) if (active(s, t)) { const tier = t.kind === 'coraza' ? 3 : t.kind === 'pilar' ? 2 : 1; g.fillStyle = t.kind === 'nucleo' ? '#fff' : TIERS[tier].color; const r = t.group ? 3.4 : 1.6; const [x, y] = P(t.x, t.z); g.fillRect(x - r, y - r, r * 2, r * 2); }
    SHRINES.forEach((sh, i) => { const [x, y] = P(sh.x, sh.z); g.strokeStyle = s.restored[i] ? '#ffe9a8' : TIERS[i + 1].color; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke(); if (s.restored[i]) { g.fillStyle = '#ffe9a8'; g.fill(); } });
    for (const L of LOOPS) { const [lx, ly] = P(L.x, L.z); g.strokeStyle = '#9ff7ff'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, 4, 0, 7); g.stroke(); }
    if (hunterOut(s)) { const [hx, hy] = P(s.hunter.x, s.hunter.z); g.fillStyle = s.hunter.state === 'aturdido' || s.hunter.state === 'cansado' ? '#8fb8ff' : '#ff3b2f'; g.beginPath(); g.arc(hx, hy, 5, 0, 7); g.fill(); }
    const [x, y] = P(s.car.x, s.car.z); g.save(); g.translate(x, y); g.rotate(-s.car.heading); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.restore();
  }, [n]);
  return <canvas ref={ref} width={180} height={180} className="map" aria-label="Mapa de la isla" />;
}

/** Dónde está la presa: flecha relativa a hacia dónde mirás, distancia, golpes que le quedan y en qué está. */
function Prey() {
  const s = world.sim, h = s.hunter, c = s.car, d = Math.hypot(h.x - c.x, h.z - c.z);
  const turn = -Math.atan2(Math.sin(Math.atan2(h.x - c.x, h.z - c.z) - c.heading), Math.cos(Math.atan2(h.x - c.x, h.z - c.z) - c.heading));
  const note = h.state === 'carga' ? '¡Va a embestir!' : h.state === 'embiste' ? '¡Esquivá!' : h.state === 'cansado' ? '¡Agotado, dale!' : h.state === 'huye' ? 'Se escapa' : h.state === 'aturdido' ? 'Se relame' : d < 45 ? 'Te acecha' : 'Acechador';
  return <div className={`prey ${h.state === 'carga' || h.state === 'embiste' ? 'danger' : h.state === 'cansado' ? 'open' : d < 25 ? 'near' : ''}`} role="status" aria-label={`Acechador a ${Math.round(d)} metros`}>
    <svg className="arrow" viewBox="0 0 24 24" width="24" height="24" style={{ transform: `rotate(${turn}rad)` }} aria-hidden="true"><path d="M12 2 L20 12 H15 V22 H9 V12 H4 Z" fill="currentColor" /></svg>
    <b>{Math.round(d)} m</b><small>{note}</small>
    <span className="hp" aria-label={`Le quedan ${h.hp} golpes`}>{Array.from({ length: HUNTER.hp }, (_, i) => <i key={i} className={i < h.hp ? 'on' : ''} />)}</span>
  </div>;
}

function nearest(s: typeof world.sim) {
  const list = SHRINES.filter((_, i) => !s.restored[i]).map(sh => ({ sh, d: Math.hypot(sh.x - s.car.x, sh.z - s.car.z) })).sort((a, b) => a.d - b.d);
  if (!list.length) return '';
  return `${list[0].sh.name} a ${Math.round(list[0].d)} m. ${s.lesson < 2 ? 'Se activa cuando rompas tu primer brote.' : 'Entrá en su círculo.'}`;
}
export function Hud() {
  useTick(); const best = useGame(s => s.best), options = useGame(s => s.options);
  const s = world.sim, sp = Math.max(0, s.car.speed), tr = s.trial, sh = tr ? SHRINES[tr.id - 1] : null, t = hudBus.toast;
  const done = s.restored.filter(Boolean).length;
  return <div className="hud">
    {world.bench && <div className="fps" role="status">Prueba: {Math.min(BENCH_SECS, Math.round(world.bench.t))}/{BENCH_SECS} s · no toques nada</div>}
    <div className="flash" style={{ opacity: hudBus.flash * 0.55 }} />
    <div className="speedlines" style={{ opacity: Math.max(0, (sp - 30) / 18) }} />
    {world.run ? <PracticePanel /> : <><div className="panel goal">
      <small>{sh ? sh.name : `Santuarios despiertos ${done} de 3`}</small>
      <strong>{sh ? `Rotos ${quota(s) - remaining(s)} de ${quota(s)}` : s.lesson < LESSONS.length ? words(LESSONS[s.lesson]) : done === 3 ? 'La isla despertó: explorala libre' : 'Seguí la flecha dorada hasta un santuario'}</strong>
      {!tr && done < 3 && <small className="way">{nearest(s)}</small>}
      {sh && <div className="pips" aria-hidden="true">{Array.from({ length: quota(s) }, (_, i) => <i key={i} className={i < quota(s) - remaining(s) ? 'on' : ''} />)}</div>}
    </div>
    {tr && sh && <div className={`timer ${tr.left < 7 ? 'warn' : ''}`}>{tr.left.toFixed(1)}<small>segundos</small></div>}
    <div className="panel score"><small>Puntaje</small><strong>{(tr ? tr.score : s.score).toLocaleString('es-AR')}</strong>
      {s.chain > 1 && <em key={s.chain}>Cadena ×{s.chain}</em>}
      {tr && <small>Mejor: {best[tr.id - 1]?.score.toLocaleString('es-AR') ?? 'sin marca'}</small>}</div></>}
    {!world.run && !tr && done === 0 && s.time < 14 && s.lesson < LESSONS.length && <div className="mission-banner"><b>Rompé con velocidad</b><span>Despertá los 3 santuarios para encender la torre</span></div>}
    {t && t.until > performance.now() && <div className="toast" key={t.id} style={{ color: t.color }}>{t.text}</div>}
    {!world.run && hunterOut(s) && <Prey />}
    <div className="impulse">
      <strong style={{ color: TIERS[s.tier].color }}>{TIERS[s.tier].name}</strong>
      <div className="bar" role="meter" aria-label="Impulso" aria-valuemin={0} aria-valuemax={CAR.boostSpeed} aria-valuenow={Math.round(sp)}>
        <i style={{ width: `${Math.min(100, sp / CAR.boostSpeed * 100)}%`, background: TIERS[s.tier].color }} />
        {TIERS.slice(1).map((x, i) => <span key={x.name} style={{ left: `${x.min / CAR.boostSpeed * 100}%`, color: x.color }}>{x.name} {'▮'.repeat(i + 1)}</span>)}
      </div>
    </div>
    <div className="panel energy"><small>{options.touch ? 'Energía de turbo' : 'Energía de turbo (Espacio)'}{options.boostToggle ? ' · alternable' : ''}</small><div className="bar small"><i style={{ width: `${s.energy}%`, background: s.energy < 20 ? '#ff6a5c' : '#ffd36a' }} /></div>
      <small>{options.touch ? 'Pulsos' : 'Pulsos (E)'} {Array.from({ length: PULSE.maxHeld }, (_, i) => <b key={i} className={i < s.pulses ? 'on' : ''} />)}</small></div>
    {!world.run && <Map />}
  </div>;
}

/** Contador de cuadros (F3): mediana y p95, que cuentan más que un promedio para notar tirones. */
export function FpsMeter() {
  useTick(); const s = tele.stats();
  return <div className="fps" aria-hidden="true">{s ? `${Math.round(1000 / s.p50)} fps · p95 ${s.p95.toFixed(0)} ms · ${tele.gpuShort()}` : 'Contador: jugá unos segundos'}</div>;
}
