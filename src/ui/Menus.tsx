import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SHRINES } from '../sim/world';
import { useGame, world } from '../game/store';
import { ARM_MODES, failAdvice, type ArmMode } from '../sim/sim';
const ARM_LABEL: Record<ArmMode, string> = { manual: 'manual (mouse y clic)', asistido: 'asistido (apunta solo, golpeás vos)', automatico: 'automático (apunta y golpea solo)' };
import { tele } from '../game/telemetry';
import { BENCH_SECS } from '../game/bench';
import { initAudio, sfx } from '../audio/audio';

function Btn({ children, onClick, main, auto }: { children: ReactNode; onClick: () => void; main?: boolean; auto?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (auto) ref.current?.focus(); }, [auto]);
  return <button ref={ref} className={main ? 'main' : ''} onClick={() => { initAudio(); sfx.ui(); onClick(); }} onPointerEnter={() => ref.current?.focus()}>{children}</button>;
}
function Captions({ lines, gap, onEnd }: { lines: string[]; gap: number; onEnd?: () => void }) {
  const [i, set] = useState(0);
  useEffect(() => { const t = setTimeout(() => { if (i < lines.length - 1) set(i + 1); else onEnd?.(); }, gap * 1000); return () => clearTimeout(t); }, [i]);
  return <p key={i} className="caption" aria-live="polite">{lines[i]}</p>;
}
function Mission() {
  return <ol className="mission">
    <li><b>Rompé con velocidad</b><span>Cuanto más rápido vas, más duro es lo que atravesás.</span></li>
    <li><b>Despertá 3 santuarios</b><span>Son las columnas de luz. Cada uno es una prueba contra reloj.</span></li>
    <li><b>Encendé la torre</b><span>Con los tres despiertos, la isla vuelve a la vida.</span></li>
  </ol>;
}
function ReportScreen({ onBack, bench }: { onBack: () => void; bench?: boolean }) {
  const [text, setText] = useState(() => bench ? world.benchText : tele.report()), [msg, setMsg] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setMsg('Copiado. Pegalo donde quieras compartirlo.'); }
    catch { box.current?.select(); setMsg(document.execCommand('copy') ? 'Copiado. Pegalo donde quieras compartirlo.' : 'Seleccioná el texto y copialo con Ctrl+C.'); }
  };
  return <div className="screen center dim"><div className="card wide"><h2>{bench ? 'Prueba de rendimiento' : 'Registro de prueba'}</h2>
    <p>Se guarda solo en este navegador y no se envía a ningún lado: copialo y pegalo donde quieras compartirlo.</p>
    <textarea ref={box} className="reportbox" readOnly value={text} aria-label="Registro de prueba" />
    <Btn main auto onClick={copy}>Copiar registro</Btn>{msg && <p aria-live="polite">{msg}</p>}
    {!bench && <Btn onClick={() => { tele.clear(); setText(tele.report()); setMsg('Registro borrado.'); }}>Borrar registro</Btn>}{bench && <Btn onClick={() => useGame.getState().startBench()}>Repetir la prueba</Btn>}<Btn onClick={onBack}>Volver</Btn></div></div>;
}
const MEDAL = { oro: '#ffd24a', plata: '#dbe6ee', bronce: '#d9925a' };

export function Menus() {
  const g = useGame(); const { screen } = g;
  useEffect(() => { if (screen === 'ending') sfx.ending(); }, [screen]);
  const sound = <Btn onClick={g.toggleSound}>Sonido: {g.sound ? 'activado' : 'desactivado'}</Btn>;
  const best = g.best.map((b, i) => <li key={i}><span>{SHRINES[i].name}</span><span style={{ color: b ? MEDAL[b.medal] : undefined, textTransform: 'capitalize' }}>{b ? `${b.medal} · ${b.score.toLocaleString('es-AR')}` : 'dormido'}</span></li>);
  if (screen === 'intro') return <div className="screen cine">
    <h1>Estela Antigua</h1>
    <Captions gap={5} lines={['La isla Umbral lleva siglos dormida.', 'Su torre solo despierta si tres santuarios vuelven a brillar.', 'Queda una reliquia capaz de hacerlo. Su fuerza es tu velocidad.']} onEnd={() => g.go('menu')} />
    <div className="row"><Btn main auto onClick={() => g.go('menu')}>{g.options.touch ? 'Saltar intro' : 'Saltar intro (Enter)'}</Btn></div>
  </div>;
  if (screen === 'ending') return <div className="screen cine">
    <h1>La torre despertó</h1>
    <Captions gap={4.5} lines={['Tres santuarios, una sola luz.', 'El mar vuelve a ver la isla desde lejos.', 'La reliquia cumplió. Quedan otras islas esperando.', 'Fin del primer viaje']} />
    <div className="row"><Btn main auto onClick={() => g.go('menu')}>Volver al menú</Btn></div>
  </div>;
  if (screen === 'trained') return <div className="screen center win"><div className="card wide"><h2>Práctica completa</h2><Mission />
    <p>En la isla, la flecha dorada y la distancia arriba a la izquierda te llevan al santuario más cercano.</p>
    <Btn main auto onClick={g.newIsland}>Ir a la isla</Btn><Btn onClick={() => g.practice()}>Repetir práctica</Btn><Btn onClick={() => g.go('menu')}>Menú principal</Btn></div></div>;
  if (screen === 'menu') return <div className="screen side">
    <h1>Estela Antigua</h1><p className="tag">Isla Umbral</p>
    <nav><Btn main auto onClick={g.play}>Jugar</Btn><Btn onClick={() => g.practice()}>Práctica guiada{g.trained ? '' : ' (3 min)'}</Btn><Btn onClick={() => g.open('help')}>Cómo jugar</Btn><Btn onClick={() => g.open('settings')}>Ajustes</Btn></nav>
    <ul className="best">{best}</ul>
  </div>;
  if (screen === 'help') return <div className="screen center"><div className="card"><h2>Cómo jugar</h2>
    <p>Tu velocidad es tu fuerza. El anillo de cada objetivo indica el impulso que necesitás: un tramo es Chispa, dos Llama, tres Aurora.</p>
    <dl>{(g.options.touch ? [['Stick (izquierda)', 'Girar; hacia abajo frena y retrocede. El buggy acelera solo'], ['Brazo', 'Con «automático» (Ajustes) golpea solo lo que tenés cerca'], ['TURBO', 'Gasta energía y permite llegar a Aurora'], ['DERRAPE', 'Recarga energía y, si lo sostenés, empuja al soltar'], ['PULSO', 'Rompe Chispa y Llama a tu alrededor'], ['II', 'Pausa']] : [['W A S D o flechas', 'Acelerar, girar, frenar y retroceder'], ['Mouse y clic, o F', 'Apuntar y golpear con el brazo (en Ajustes podés hacerlo automático)'], ['Espacio', 'Turbo: gasta energía y permite llegar a Aurora'], ['Shift al girar', 'Derrapar: recarga energía y, si lo sostenés, empuja al soltar'], ['E', 'Pulso: rompe Chispa y Llama a tu alrededor'], ['Esc', 'Pausa o volver']]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    <Btn main auto onClick={() => g.go(g.back)}>Volver</Btn><Btn onClick={() => g.practice()}>Ver demos en la práctica guiada</Btn></div></div>;
  if (screen === 'report') return <ReportScreen onBack={() => g.go(g.back)} />;
  if (screen === 'bench') return <ReportScreen bench onBack={() => g.go('settings')} />;
  if (screen === 'settings') return <div className="screen center"><div className="card"><h2>Ajustes</h2>{sound}
    <Btn onClick={() => g.setArm(ARM_MODES[(ARM_MODES.indexOf(g.options.arm) + 1) % ARM_MODES.length])}>Brazo: {ARM_LABEL[g.options.arm]}</Btn>
    {([['boostToggle', 'Turbo', 'un toque enciende y apaga', 'mantener Espacio'], ['calm', 'Menos movimiento', 'activado', 'desactivado']] as const).map(([k, name, on, off]) =>
      <Btn key={k} onClick={() => g.toggle(k)}>{name}: {g.options[k] ? on : off}</Btn>)}
    <Btn onClick={() => g.open('report')}>Registro de prueba</Btn><Btn onClick={g.startBench}>Prueba de rendimiento ({BENCH_SECS} s, sin tocar nada)</Btn><Btn onClick={() => g.toggle('touch')}>Controles táctiles: {g.options.touch ? 'sí' : 'no'}</Btn><Btn onClick={() => g.toggle('autoGas')}>Acelerar solo (táctil): {g.options.autoGas ? 'sí' : 'no'}</Btn><Btn onClick={g.toggleQuality}>Calidad gráfica: {g.options.quality === 'alta' ? 'alta' : 'ahorro (menos resolución y sombras)'}</Btn><Btn onClick={g.toggleFps}>Contador de cuadros (F3): {g.fps ? 'visible' : 'oculto'}</Btn>
    <Btn onClick={() => g.go('ending')}>Ver el final</Btn><Btn onClick={g.reset}>Borrar progreso</Btn><Btn main auto onClick={() => g.go(g.back)}>Volver</Btn></div></div>;
  if (screen === 'pause') return <div className="screen center dim"><div className="card"><h2>Pausa</h2>
    <Btn main auto onClick={() => g.go('play')}>Continuar</Btn>{sound}
    <Btn onClick={() => world.run ? g.practice(world.run.index) : world.sim.trial ? g.retry(world.sim.trial.id) : g.newIsland()}>{world.run ? 'Reiniciar paso' : world.sim.trial ? 'Reiniciar desafío' : 'Reiniciar isla'}</Btn>
    <Btn onClick={() => g.open('help')}>Cómo jugar</Btn><Btn onClick={() => g.open('settings')}>Ajustes</Btn><Btn onClick={() => g.open('report')}>Registro de prueba</Btn><Btn onClick={g.leave}>Menú principal</Btn></div></div>;
  const r = g.result; if (!r) return null; const sh = SHRINES[r.id - 1];
  if (screen === 'fail') return <div className="screen center fail"><div className="card"><h2>Se apagó el santuario</h2><p>{sh.name}: se terminó el tiempo.</p><p>{r.info ? failAdvice(r.info) : ''} {sh.hint}</p>
    <Btn main auto onClick={() => g.retry(r.id)}>Reintentar</Btn><Btn onClick={() => g.go('play')}>Volver a la isla</Btn><Btn onClick={() => g.go('menu')}>Menú principal</Btn></div></div>;
  if (screen === 'win') { const all = g.restored.every(Boolean); return <div className="screen center win"><div className="card"><h2>Santuario despierto</h2><p>{sh.name}</p>
    <div className="medal" style={{ background: MEDAL[r.medal!] }}>{r.medal}</div>
    <ul className="best"><li><span>Puntaje</span><span>{r.score.toLocaleString('es-AR')}</span></li><li><span>Tiempo sobrante</span><span>{r.left.toFixed(1)} s</span></li><li><span>Mejor anterior</span><span>{r.prev ? `${r.prev.medal} · ${r.prev.score.toLocaleString('es-AR')}` : 'primera vez'}</span></li></ul>
    {all ? <Btn main auto onClick={() => g.go('ending')}>Despertar la torre</Btn> : <Btn main auto onClick={() => g.go('play')}>Seguir explorando</Btn>}
    <Btn onClick={() => g.retry(r.id)}>Reintentar</Btn><Btn onClick={() => g.go('menu')}>Menú principal</Btn></div></div>; }
  return null;
}
