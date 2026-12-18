import { useEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import { latch, pointer } from '../game/input';
import { useGame } from '../game/store';
import { resetTouch, STICK_RADIUS, touch } from '../game/touch';

/** Stick flotante a la izquierda (aparece donde apoyás el pulgar) y botones a la derecha. Solo escriben en `touch`/`pointer`; la simulación no sabe cómo se controla. */
function Stick() {
  const [o, setO] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null), id = useRef(-1);
  const move = (e: RPE) => {
    if (e.pointerId !== id.current || !o) return;
    let dx = e.clientX - o.x, dy = e.clientY - o.y; const d = Math.hypot(dx, dy);
    if (d > STICK_RADIUS) { dx = dx / d * STICK_RADIUS; dy = dy / d * STICK_RADIUS; }
    touch.x = dx / STICK_RADIUS; touch.y = -dy / STICK_RADIUS; setO({ ...o, dx, dy });
  };
  const end = (e: RPE) => { if (e.pointerId !== id.current) return; id.current = -1; touch.x = 0; touch.y = 0; setO(null); };
  return <div className="tc-stickzone" onPointerDown={e => { if (id.current >= 0) return; id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); setO({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); }}
    onPointerMove={move} onPointerUp={end} onPointerCancel={end} onContextMenu={e => e.preventDefault()}>
    {o ? <div className="tc-base" style={{ left: o.x, top: o.y }}><i style={{ transform: `translate(${o.dx}px, ${o.dy}px)` }} /></div> : <div className="tc-hint">Apoyá el pulgar para girar</div>}
  </div>;
}

function Btn({ label, cls, down, up, children }: { label: string; cls: string; down: () => void; up?: () => void; children?: ReactNode }) {
  const [on, setOn] = useState(false);
  return <button className={`tc-btn ${cls} ${on ? 'on' : ''}`} aria-label={label}
    onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setOn(true); down(); }}
    onPointerUp={() => { setOn(false); up?.(); }} onPointerCancel={() => { setOn(false); up?.(); }} onContextMenu={e => e.preventDefault()}>{label}{children}</button>;
}

export function TouchControls() {
  const g = useGame(), arm = g.options.arm, toggleBoost = g.options.boostToggle;
  useEffect(() => { resetTouch(); return resetTouch; }, [g.screen]);
  const [portrait, setPortrait] = useState(() => innerHeight > innerWidth), [hide, setHide] = useState(false);
  useEffect(() => { const f = () => setPortrait(innerHeight > innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return <div className="tc" onContextMenu={e => e.preventDefault()}>
    <Stick />
    <div className="tc-btns">
      <Btn label="TURBO" cls="boost" down={() => { if (toggleBoost) latch.boost = !latch.boost; else touch.boost = true; }} up={() => { if (!toggleBoost) touch.boost = false; }} />
      <Btn label="DERRAPE" cls="drift" down={() => { touch.drift = true; }} up={() => { touch.drift = false; }} />
      <Btn label="PULSO" cls="pulse" down={() => { pointer.pulse = true; }} />
      {arm !== 'automatico' && <Btn label="GOLPE" cls="swing" down={() => { pointer.swing = true; }} />}
    </div>
    <button className="tc-pause" aria-label="Pausa" onClick={() => g.go('pause')}>II</button>
    {portrait && !hide && <div className="tc-rotate" role="status">Girá el celular en horizontal para jugar mejor<button onClick={() => setHide(true)}>Seguir así</button></div>}
  </div>;
}
