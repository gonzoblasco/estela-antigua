import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { Environment } from './render/Environment';
import { Game } from './render/Game';
import { Targets } from './render/Targets';
import { Debris, Sparks } from './render/Fx';
import { FpsMeter, Hud } from './ui/Hud';
import { tele } from './game/telemetry';
import { Menus } from './ui/Menus';
import { Boundary } from './ui/Boundary';
import { TouchControls } from './ui/TouchControls';
import { bindInput } from './game/input';
import { QUALITY, useGame, world } from './game/store';
import { initAudio } from './audio/audio';
import './ui/styles.css';

bindInput();
addEventListener('pointerdown', initAudio); addEventListener('keydown', initAudio);
// Ganchos solo para las pruebas en navegador.
Object.assign(window, { __game: { useGame, world, tele } });
addEventListener('pagehide', () => tele.close(world.sim));

// La preferencia vive en el juego (y arranca desde la del sistema) para poder cambiarla sin salir.
const calm = () => { const o = useGame.getState().options; document.body.classList.toggle('calm', o.calm); document.body.classList.toggle('touch', o.touch); };
useGame.subscribe(calm); calm();

function App() {
  const screen = useGame(s => s.screen), back = useGame(s => s.back), fps = useGame(s => s.fps), quality = useGame(s => s.options.quality), touchUI = useGame(s => s.options.touch);
  const hud = screen === 'play' || screen === 'pause' || (screen === 'help' && back === 'pause');
  return <>
    <Boundary label="el dibujo 3D" show><Canvas shadows="percentage" dpr={QUALITY[quality].dpr} camera={{ fov: 58, near: 0.5, far: 1200, position: [0, 120, -300] }} onContextMenu={e => e.preventDefault()}>
      <Environment /><Targets /><Game /><Sparks />
      <Boundary label="los escombros"><Debris /></Boundary>
      <EffectComposer><Bloom intensity={0.65} luminanceThreshold={0.85} mipmapBlur /><Vignette darkness={0.55} offset={0.25} /></EffectComposer>
    </Canvas></Boundary>
    {hud && <Hud />}
    {screen === 'play' && touchUI && !world.bench && <TouchControls />}
    {fps && <FpsMeter />}
    <Menus />
  </>;
}
createRoot(document.getElementById('root')!).render(<App />);
