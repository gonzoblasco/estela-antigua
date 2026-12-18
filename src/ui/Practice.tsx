import { KEY_LABEL, words } from './words';
import { PRACTICE, type Key } from '../sim/practice';
import { useGame, world } from '../game/store';

const ORDER: Key[] = ['W', 'A', 'S', 'D', 'Shift', 'Espacio', 'E', 'Clic'];
export function PracticePanel() {
  const g = useGame.getState(), r = world.run!, l = PRACTICE[r.index], demo = r.phase === 'demo' || (r.phase === 'logrado' && r.fromDemo), ok = r.phase === 'logrado';
  const touchOn = g.options.touch, act = (f: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.blur(); f(); };
  return <>
    <section className={`lesson ${demo ? 'demo' : 'mine'}`} aria-live="polite">
      <small>Paso {r.index + 1} de {PRACTICE.length}</small>
      <div className="state">{ok ? (demo ? 'Ahora vos' : '¡Logrado!') : demo ? 'Demo: mirá' : 'Tu turno'}</div>
      <strong>{words(l.title)}</strong><p>{words(l.why)}</p><p className="how">{words(l.how)}</p>
      {r.note && !demo && <p className="note">{r.note}</p>}
      {l.progress && <div className="bar small"><i style={{ width: `${l.progress(r.mem) * 100}%`, background: '#5ff2d6' }} /></div>}
      {l.limit && !demo && !ok && <p className="clock">{r.left.toFixed(1)} s</p>}
      <div className="keys" aria-label={`Teclas de este paso: ${l.keys.join(', ')}`}>{ORDER.filter(k => l.keys.includes(k)).map(k => <kbd key={k} className={r.held[k] > 0 ? 'on' : ''}>{touchOn ? KEY_LABEL[k] : k}</kbd>)}</div>
      <div className="actions">
        {demo ? <button onClick={act(() => g.practice(r.index, 'turno'))}>{touchOn ? 'Probar yo' : 'Probar yo (Enter)'}</button> : <button onClick={act(() => g.practice(r.index, 'demo'))}>{touchOn ? 'Ver demo' : 'Ver demo (R)'}</button>}
        <button onClick={act(g.skipLesson)}>{touchOn ? 'Saltar paso' : 'Saltar paso (N)'}</button>
      </div>
    </section>
  </>;
}
