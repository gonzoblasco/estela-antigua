import { create } from 'zustand';
import { ARM_MODES, createSim, startTrial, abortTrial, LESSONS, quota, type ArmMode, type FailInfo, type Medal, type Sim } from '../sim/sim';
import { height } from '../sim/terrain';
import { SHRINES } from '../sim/world';
import { PRACTICE, startLesson, type Run } from '../sim/practice';
import { tele } from './telemetry';
import { newBench, type Bench } from './bench';
import { coarsePointer } from './touch';

export type Screen = 'intro' | 'trained' | 'menu' | 'help' | 'settings' | 'report' | 'bench' | 'play' | 'pause' | 'win' | 'fail' | 'ending';
export interface Best { medal: Medal; score: number }
const KEY = 'estela-antigua-v1';
const load = (): { restored: boolean[]; best: (Best | null)[]; sound: boolean; trained?: boolean; options?: Partial<Options> } => {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) return d; } catch { /* sin almacenamiento */ }
  return { restored: [false, false, false], best: [null, null, null], sound: true };
};
export type Quality = 'alta' | 'ahorro';
export interface Options { calm: boolean; arm: ArmMode; boostToggle: boolean; quality: Quality; touch: boolean; autoGas: boolean }
/** Perfil gráfico: «ahorro» baja la resolución y el mapa de sombras. Arranca así en pantallas táctiles hasta tener mediciones de celulares reales. */
export const QUALITY = { alta: { dpr: [1, 1.5] as [number, number], shadow: 2048 }, ahorro: { dpr: [1, 1] as [number, number], shadow: 1024 } };
const defaultQuality = (): Quality => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'ahorro' : 'alta';
/** En pantallas táctiles no hay mouse ni tecla F: el brazo arranca automático. Se puede cambiar en Ajustes. */
const defaultArm = (): ArmMode => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'automatico' : 'manual';
const prefersCalm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rank = { bronce: 1, plata: 2, oro: 3 };
/** La simulación vive fuera de React: se muta a 60 Hz sin re-renderizar el árbol. */
export const world: { sim: Sim; epoch: number; run: Run | null; bench: Bench | null; benchText: string } = { sim: createSim(load().restored), epoch: 0, run: null, bench: null, benchText: '' };

interface State {
  screen: Screen; back: Screen; sound: boolean; restored: boolean[]; best: (Best | null)[]; epoch: number;
  result: null | { id: number; medal?: Medal; score: number; left: number; prev: Best | null; info?: FailInfo };
  go: (s: Screen) => void; open: (s: 'help' | 'settings' | 'report' | 'bench') => void; fps: boolean; toggleFps: () => void; leave: () => void; toggleSound: () => void;
  newIsland: () => void; retry: (id: number) => void; won: (id: number, medal: Medal, score: number, left: number) => void; lost: (id: number, info?: FailInfo) => void;
  reset: () => void; startBench: () => void;
  options: Options; toggle: (k: 'calm' | 'boostToggle' | 'touch' | 'autoGas') => void; setArm: (m: ArmMode) => void; toggleQuality: () => void; trained: boolean; play: () => void; practice: (index?: number, phase?: 'demo' | 'turno') => void; setRun: (r: Run) => void; skipLesson: () => void; finishPractice: () => void;
}
export const useGame = create<State>((set, get) => {
  const d = load();
  const save = () => { const { restored, best, sound, trained, options } = get(); try { localStorage.setItem(KEY, JSON.stringify({ restored, best, sound, trained, options })); } catch { /* opcional */ } };
  return {
    screen: 'intro', back: 'menu', sound: d.sound, restored: d.restored, best: d.best, epoch: 0, result: null,
    go: screen => set({ screen }),
    open: s => set({ back: get().screen, screen: s }),
    toggleSound: () => { set({ sound: !get().sound }); save(); },
    newIsland: () => { world.bench = null; tele.abandon('reinició', world.sim); world.run = null; world.sim = createSim(get().restored); if (get().trained) world.sim.lesson = LESSONS.length; set({ screen: 'play', epoch: ++world.epoch, result: null }); },
    retry: id => {
      tele.abandon('reinició', world.sim); world.run = null; const sim = createSim(get().restored), sh = SHRINES[id - 1];
      sim.lesson = LESSONS.length;
      Object.assign(sim.car, { x: sh.x, z: sh.z - 4, y: height(sh.x, sh.z - 4) });
      startTrial(sim, id); tele.begin(id, quota(sim), sim); world.sim = sim; set({ screen: 'play', epoch: ++world.epoch, result: null });
    },
    won: (id, medal, score, left) => {
      const best = [...get().best], restored = [...get().restored], prev = best[id - 1];
      best[id - 1] = !prev ? { medal, score } : { medal: rank[medal] > rank[prev.medal] ? medal : prev.medal, score: Math.max(score, prev.score) };
      restored[id - 1] = true; set({ best, restored, screen: 'win', result: { id, medal, score, left, prev } }); save();
    },
    lost: (id, info) => set({ screen: 'fail', result: { id, score: 0, left: 0, prev: get().best[id - 1], info } }),
    trained: !!d.trained,
    options: { calm: prefersCalm(), boostToggle: false, ...d.options, touch: d.options?.touch ?? coarsePointer(), autoGas: d.options?.autoGas ?? true, quality: d.options?.quality === 'alta' || d.options?.quality === 'ahorro' ? d.options.quality : defaultQuality(), arm: ARM_MODES.includes(d.options?.arm as ArmMode) ? d.options!.arm! : (d.options as { autoAim?: boolean } | undefined)?.autoAim ? 'asistido' : defaultArm() },
    toggle: k => { set({ options: { ...get().options, [k]: !get().options[k] } }); save(); },
    toggleQuality: () => { set({ options: { ...get().options, quality: get().options.quality === 'alta' ? 'ahorro' : 'alta' } }); save(); },
    setArm: arm => { set({ options: { ...get().options, arm } }); save(); },
    // Un toque y estás manejando: la misión se cuenta andando, sin pantallas en el medio.
    play: () => get().newIsland(),
    startBench: () => { tele.abandon('salió', world.sim); world.run = null; world.sim = createSim(get().restored); world.sim.lesson = LESSONS.length; world.bench = newBench(); set({ screen: 'play', epoch: ++world.epoch, result: null }); },
    setRun: r => { const changed = world.run !== r; if (changed) tele.practice(r.index + 1, r.phase, 'inicio'); world.run = r; world.sim = r.sim; if (changed) set({ epoch: ++world.epoch }); },
    practice: (index = 0, phase = 'demo') => { get().setRun(startLesson(index, phase)); set({ screen: 'play', result: null }); },
    skipLesson: () => { const r = world.run; if (!r) return; tele.practice(r.index + 1, r.phase, 'saltó'); if (r.index + 1 < PRACTICE.length) get().practice(r.index + 1); else get().finishPractice(); },
    finishPractice: () => { tele.practice(PRACTICE.length, 'turno', 'completó'); set({ trained: true, screen: 'trained' }); save(); },
    fps: false, toggleFps: () => set({ fps: !get().fps }),
    // Salir al menú: si había un santuario o un paso de práctica en curso, queda anotado como salida (no como derrota).
    leave: () => { world.bench = null; tele.abandon('salió', world.sim); if (world.run) tele.practice(world.run.index + 1, world.run.phase, 'salió'); abortTrial(world.sim); world.run = null; set({ screen: 'menu' }); },
    reset: () => { set({ restored: [false, false, false], best: [null, null, null], trained: false }); world.run = null; world.sim = createSim(); set({ epoch: ++world.epoch }); save(); },
  };
});
export { abortTrial };
