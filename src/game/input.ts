import { useGame, world } from './store';
import { touch, touchAxes } from './touch';
export const keys = new Set<string>();
/** Turbo alternable: quien no puede mantener una tecla lo enciende y lo apaga con un toque. */
export const latch = { boost: false };
export const pointer = { x: 0, y: 0, moved: false, swing: false, pulse: false };
export function bindInput() {
  addEventListener('keydown', e => {
    const g = useGame.getState();
    if (e.code === 'F3') { e.preventDefault(); g.toggleFps(); return; }
    // Solo jugando: en menús, Espacio tiene que seguir activando el botón enfocado.
    if (g.screen === 'play' && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    if (e.code === 'Escape' && !e.repeat) {
      if (g.screen === 'play') g.go('pause'); else if (g.screen === 'pause') g.go('play');
      else if (g.screen === 'help' || g.screen === 'settings' || g.screen === 'report') g.go(g.back);
      else if (g.screen === 'intro' || g.screen === 'ending') g.go('menu');
      else if (g.screen === 'win' || g.screen === 'fail' || g.screen === 'trained') g.go('menu');
      return;
    }
    // preventDefault: si no, el mismo Enter activa el botón que el menú enfoca y arranca la partida.
    if (e.code === 'Enter' && (g.screen === 'intro' || g.screen === 'ending')) { e.preventDefault(); g.go('menu'); return; }
    if (g.screen === 'play' && world.run && !e.repeat) {
      if (e.code === 'KeyR') { g.practice(world.run.index, 'demo'); return; }
      if (e.code === 'KeyN') { g.skipLesson(); return; }
      if (e.code === 'Enter' && world.run.phase === 'demo') { e.preventDefault(); g.practice(world.run.index, 'turno'); return; }
    }
    if (e.code === 'KeyE' && !e.repeat) pointer.pulse = true;
    if (e.code === 'KeyF' && !e.repeat && g.screen === 'play') pointer.swing = true;
    if (e.code === 'Space' && !e.repeat && g.screen === 'play' && g.options.boostToggle) latch.boost = !latch.boost;
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = -(e.clientY / innerHeight) * 2 + 1; pointer.moved = true; });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && !(e.target as Element).closest?.('button') && useGame.getState().screen === 'play') pointer.swing = true; });
  const lose = () => { keys.clear(); latch.boost = false; const g = useGame.getState(); if (g.screen === 'play') g.go('pause'); };
  addEventListener('blur', lose);
}
const any = (...c: string[]) => c.some(k => keys.has(k));
export function readAxes() {
  const o = useGame.getState().options, t = o.touch ? touchAxes(touch, o.autoGas) : { steer: 0, throttle: 0 };
  const key = { throttle: (any('KeyW', 'ArrowUp') ? 1 : 0) - (any('KeyS', 'ArrowDown') ? 1 : 0), steer: (any('KeyD', 'ArrowRight') ? 1 : 0) - (any('KeyA', 'ArrowLeft') ? 1 : 0) };
  return {
    throttle: key.throttle || t.throttle, steer: Math.max(-1, Math.min(1, key.steer + t.steer)),
    boost: o.boostToggle ? latch.boost : any('Space') || touch.boost, drift: any('ShiftLeft', 'ShiftRight') || touch.drift,
  };
}
