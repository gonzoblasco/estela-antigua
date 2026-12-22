import { describe, expect, it } from 'vitest';
import { createSim, idle, type Input, startTrial, step, tierOf, remaining, autoAim, armControl, abortTrial, LESSONS } from '../src/sim/sim';
import { PRACTICE, startLesson, tickPractice } from '../src/sim/practice';
import { runBot } from '../src/sim/bot';
import { buildSolids, loopLength, loopPoint, LOOPS, SHRINES } from '../src/sim/world';
import { height } from '../src/sim/terrain';
import { CAR, HUNTER, KINDS, LOOP, STEP } from '../src/sim/config';

const drive = (s: ReturnType<typeof createSim>, sec: number, o: Partial<ReturnType<typeof idle>>) => { const ev: string[] = []; for (let n = 0; n < sec * 60; n++) { step(s, { ...idle(), ...o }); ev.push(...s.events.map(e => e.type)); } return ev; };

describe('el impulso es el arma', () => {
  it('los umbrales definen el nivel', () => { expect([tierOf(0), tierOf(13), tierOf(25), tierOf(40)]).toEqual([0, 1, 2, 3]); });
  it('no gira sobre su eje', () => { const s = createSim(); drive(s, 1, { steer: 1 }); expect(s.car.heading).toBe(0); });
  for (const [kind, speed, breaks] of [['brote', 18, true], ['pilar', 18, false], ['pilar', 28, true], ['coraza', 30, false], ['coraza', 42, true]] as const)
    it(`${kind} a ${speed} ${breaks ? 'se rompe' : 'rebota'}`, () => {
      const s = createSim(); const t = s.targets.find(t => t.kind === kind && t.group === 0)!;
      Object.assign(s.car, { x: t.x, z: t.z - KINDS[kind].radius - 1.8, speed });
      const ev = drive(s, 0.1, { throttle: 1 }); expect(t.alive).toBe(!breaks); expect(ev.includes(breaks ? 'break' : 'bounce')).toBe(true);
    });
  it('un golpe al vacío responde distinto de un acierto', () => { const s = createSim(); step(s, { ...idle(), swing: true, aim: Math.PI / 2 }); expect(s.events).toContainEqual({ type: 'swing', hit: false }); });
  it('el pulso sin carga avisa', () => { const s = createSim(); step(s, { ...idle(), pulse: true }); expect(s.events[0].type).toBe('nopulse'); });
  it('los santuarios esperan a que hayas roto algo', () => { const s = createSim(); Object.assign(s.car, { x: 0, z: -95 }); step(s, idle()); expect(s.trial).toBeNull(); s.lesson = 2; step(s, idle()); expect(s.trial?.id).toBe(1); });
  it('el desafío falla al agotarse el tiempo y se limpia', () => { const s = createSim(); startTrial(s, 1); const ev = drive(s, SHRINES[0].time + 1, {}); expect(ev).toContain('trialFail'); expect(remaining(s)).toBe(0); });
});

describe('presión de cada santuario (bot)', () => {
  for (const sh of SHRINES) it(sh.name, () => {
    const runs = Array.from({ length: 60 }, (_, k) => runBot(sh.id, 90, k)), won = runs.filter(r => r.won);
    const used = won.map(r => r.used).sort((a, b) => a - b)[Math.floor((won.length - 1) / 2)], pressure = used / sh.time;
    console.log(sh.name, `bot gana ${won.length}/60, mediana ${used.toFixed(1)}s / límite ${sh.time}s = presión ${pressure.toFixed(2)}`);
    expect(won.length).toBeGreaterThanOrEqual(54); expect(pressure).toBeGreaterThan(0.25); // Tope 0,65: la mediana de 60 salidas no es comparable con la corrida única anterior (con ella, la Aurora ya daba 0,67 en v0.5.0).
    expect(pressure).toBeLessThan(0.65);
  }, 60000);
});

describe('aros', () => {
  const at = (k: number, u: number, speed: number) => {
    const L = LOOPS[k], s = createSim();
    Object.assign(s.car, { x: L.x + Math.sin(L.heading) * u, z: L.z + Math.cos(L.heading) * u, heading: L.heading, vdir: L.heading, speed });
    s.car.y = height(s.car.x, s.car.z); s.energy = 50; return s;
  };
  const run = (s: ReturnType<typeof createSim>, secs: number, input: Partial<Input>) => { const ev: string[] = []; for (let n = 0; n < secs * 60; n++) { step(s, { ...idle(), ...input }, STEP); ev.push(...s.events.map(e => e.type)); } return ev; };
  it('a velocidad de Llama y con W se completa el aro y se sale al suelo', () => {
    const s = at(0, -2, 28), ev = run(s, 0.2, { throttle: 1 }); expect(ev).toContain('rail');
    ev.push(...run(s, 6, { throttle: 1 })); expect(ev).toContain('loop'); expect(s.car.rail).toBe(-1); expect(s.car.air).toBe(false); expect(s.score).toBeGreaterThanOrEqual(300);
  });
  it('por debajo de la velocidad mínima no engancha', () => {
    const s = at(0, -2, LOOP.min - 3); expect(run(s, 0.3, {})).not.toContain('rail');
  });
  it('sin W y con poca velocidad, te caés en lo alto', () => {
    const s = at(0, -2, LOOP.min + 1), ev = run(s, 6, {}); expect(ev).toContain('rail'); expect(ev).toContain('loopFall'); expect(ev).not.toContain('loop');
  });
  it('los tres aros se pueden completar con carrera de turbo y W', () => {
    for (let k = 0; k < LOOPS.length; k++) { const s = at(k, -2, 36), ev = run(s, 8, { throttle: 1 }); expect(ev, `aro ${k}`).toContain('loop'); }
  });
  it('el terreno bajo cada aro es llano y no hay obstáculos en la pista', () => {
    const solids = buildSolids();
    LOOPS.forEach((L, k) => {
      const a = loopPoint(L, 0), b = loopPoint(L, loopLength(L));
      expect(Math.abs(a.y - b.y), `aro ${k}`).toBeLessThan(1.5);
      for (let d = 0; d <= loopLength(L); d += 1) { const p = loopPoint(L, d); expect(solids.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1.5), `aro ${k} @${d}`).toBe(false); }
    });
  });
});

describe('práctica guiada', () => {
  PRACTICE.forEach((l, index) => {
    it(`la demo "${l.title}" logra lo que enseña y entrega el turno`, () => {
      let r = startLesson(index); const seen: string[] = [];
      for (let n = 0; n < 25 * 60 && r.phase !== 'turno'; n++) { r = tickPractice(r, idle()); seen.push(...r.sim.events.map(e => e.type)); }
      expect(r.phase).toBe('turno'); expect(r.index).toBe(index);
      if (index === 2) expect(seen).toContain('bounce');
    });
    it(`el paso ${index + 1} no se completa sin hacer nada`, () => { let r = startLesson(index, 'turno'); for (let n = 0; n < 5 * 60; n++) r = tickPractice(r, idle()); expect(r.phase).toBe('turno'); });
  });
  it('romper chocando cuando se pide el brazo reinicia el paso con explicación', () => {
    let r = startLesson(3, 'turno'); Object.assign(r.sim.car, { x: 8, z: -141, speed: 20 });
    for (let n = 0; n < 20; n++) r = tickPractice(r, { ...idle(), throttle: 1 });
    expect(r.note).toMatch(/brazo/); expect(r.sim.targets.every(t => t.alive)).toBe(true);
  });
});

describe('manejo v0.3', () => {
  const flat = () => { const s = createSim(); s.practice = true; s.solids = []; s.targets = []; Object.assign(s.car, { x: 0, z: -165 }); return s; };
  it('el volante es progresivo: no dobla a fondo en un cuadro', () => { const s = flat(); step(s, { ...idle(), steer: 1 }); expect(s.car.steer).toBeGreaterThan(0); expect(s.car.steer).toBeLessThan(0.2); drive(s, 0.3, { steer: 1 }); expect(s.car.steer).toBe(1); });
  it('llega a Chispa en menos de 0,7 s', () => { const s = flat(); drive(s, 0.7, { throttle: 1 }); expect(tierOf(s.car.speed)).toBe(1); });
  const drift = (sec: number) => { const s = flat(); s.car.speed = 24; drive(s, sec, { throttle: 1, steer: 1, drift: true }); const before = s.car.speed; step(s, { ...idle(), throttle: 1 }); return { s, before, kick: s.events.find(e => e.type === 'kick') }; };
  it('un derrape sostenido empuja al soltarlo', () => { const r = drift(1); expect(r.kick).toEqual({ type: 'kick', level: 1 }); expect(r.s.car.speed).toBeGreaterThan(r.before + 3); });
  it('un derrape corto no premia', () => { expect(drift(0.3).kick).toBeUndefined(); });
  it('el empujón nunca alcanza Aurora: la coraza sigue pidiendo turbo', () => { const r = drift(2); expect(r.kick).toBeDefined(); expect(r.s.car.speed).toBeLessThanOrEqual(CAR.kickCap + 0.01); });
});

describe('apuntado asistido', () => {
  const at = (kind: 'brote' | 'coraza') => { const s = createSim(); s.targets = [{ id: 0, kind, x: s.car.x + 6, z: s.car.z, group: 0, alive: true }]; return s; };
  it('elige el objetivo al alcance', () => { expect(autoAim(at('brote'))).toBeCloseTo(Math.PI / 2); });
  it('ignora lo que el brazo no puede romper', () => { expect(autoAim(at('coraza'))).toBeNull(); });
  it('modo manual respeta lo que decide el jugador', () => { const r = armControl(at('brote'), 'manual', 1.23, false); expect(r).toEqual({ aim: 1.23, swing: false }); });
  it('modo asistido apunta solo pero no golpea solo', () => { const r = armControl(at('brote'), 'asistido', 0, false); expect(r.aim).toBeCloseTo(Math.PI / 2); expect(r.swing).toBe(false); expect(armControl(at('brote'), 'asistido', 0, true).swing).toBe(true); });
  it('modo automático golpea solo si hay algo al alcance, y no si no hay', () => { expect(armControl(at('brote'), 'automatico', 0, false).swing).toBe(true); expect(armControl(at('coraza'), 'automatico', 0, false).swing).toBe(false); });
  it('acelerar en línea recta desde el inicio lleva al primer santuario en menos de 12 s', () => {
    const s = createSim(); let at = 99;
    for (let n = 0; n < 12 * 60; n++) { step(s, { ...idle(), throttle: 1 }); if (s.trial) { at = s.time; break; } }
    expect(LESSONS.length).toBe(3); expect(s.trial?.id).toBe(1); expect(at).toBeLessThan(12);
  });
});

describe('durante un santuario, todo lo que se ve cuenta', () => {
  it('todo brote que se puede romper en la prueba descuenta del contador', () => {
    const base = createSim(); startTrial(base, 1);
    const visibles = base.targets.filter(t => t.alive && t.kind === 'brote').map(t => t.id);
    const noCuentan = visibles.filter(id => {
      const s = createSim(); s.solids = []; startTrial(s, 1); const t = s.targets[id], before = remaining(s);
      Object.assign(s.car, { x: t.x, z: t.z - 3.3, speed: 20 }); drive(s, 0.1, { throttle: 1 });
      return !t.alive && remaining(s) === before;
    });
    expect(noCuentan).toEqual([]);
  });
  it('los objetivos libres vuelven al terminar la prueba', () => {
    const s = createSim(); startTrial(s, 1); const t = s.targets.find(t => t.group === 0 && t.kind === 'brote')!;
    drive(s, SHRINES[0].time + 1, {});
    expect(s.trial).toBeNull(); Object.assign(s.car, { x: t.x, z: t.z - 3.3, speed: 20 }); drive(s, 0.1, { throttle: 1 }); expect(t.alive).toBe(false);
  });
});

describe('prueba de rendimiento', () => {
  it('el recorrido fijo no rompe la simulación en 30 s y el informe cuenta con datos', async () => {
    const { newBench, benchInput, benchReport, BENCH_SECS } = await import('../src/game/bench');
    const s = createSim(), b = newBench(); let n = 0;
    while (b.t < BENCH_SECS && n++ < 60 * 40) { const i = benchInput(s, b, STEP); Object.assign(i, armControl(s, 'automatico', i.aim, i.swing)); step(s, i); b.frames.push(16.7); }
    expect(b.t).toBeGreaterThanOrEqual(BENCH_SECS); expect(Number.isFinite(s.car.x) && Number.isFinite(s.car.z)).toBe(true);
    const txt = benchReport(b, { gpu: 'prueba', ratio: 2, w: 800, h: 400 });
    expect(txt).toContain('CUMPLE'); expect(txt).toContain('mediana 16.7 ms');
  });
});

describe('escombros sin física', () => {
  it('caen, rebotan contra el terreno, se frenan y no lo atraviesan', async () => {
    const { stepChunk } = await import('../src/render/debris');
    const c = { x: 5, y: 30, z: 5, vx: 6, vy: 8, vz: 0, rx: 0, ry: 0, rz: 0, wx: 3, wy: 0, wz: 0, s: 0.4, kind: 'brote' as const, born: 0 };
    let maxBounce = 0, below = 0, touched = false;
    for (let n = 0; n < 60 * 6; n++) { stepChunk(c, STEP, height); const floor = height(c.x, c.z) + c.s * 0.6; if (c.y < floor - 1e-6) below++; if (c.y <= floor + 1e-6) touched = true; if (touched && n > 60 * 3) maxBounce = Math.max(maxBounce, c.y - floor); }
    expect(touched).toBe(true); expect(below).toBe(0); expect(Math.abs(c.vx)).toBeLessThan(0.5); expect(maxBounce).toBeLessThan(3);
  });
});

describe('controles táctiles', () => {
  it('acelerar solo: sin tocar el stick avanza; hacia abajo frena', async () => {
    const { touchAxes } = await import('../src/game/touch');
    expect(touchAxes({ x: 0, y: 0 }, true)).toEqual({ steer: 0, throttle: 1 });
    expect(touchAxes({ x: 0.9, y: -0.8 }, true)).toEqual({ steer: 0.9, throttle: -1 });
    expect(touchAxes({ x: 0.1, y: 0.2 }, true).steer).toBe(0);
  });
  it('manual: el stick decide el acelerador y hay zona muerta', async () => {
    const { touchAxes } = await import('../src/game/touch');
    expect(touchAxes({ x: 0, y: 0 }, false).throttle).toBe(0);
    expect(touchAxes({ x: 0, y: 0.8 }, false).throttle).toBe(1);
    expect(touchAxes({ x: 0, y: -0.8 }, false).throttle).toBe(-1);
    expect(touchAxes({ x: 2, y: 0 }, false).steer).toBe(1);
  });
  it('los textos con teclas se traducen a botones solo en pantalla táctil', async () => {
    const { useGame } = await import('../src/game/store'); const { words } = await import('../src/ui/words');
    const st = useGame.getState(); useGame.setState({ options: { ...st.options, touch: false } });
    expect(words('Turbo (Espacio): recuperás')).toContain('Espacio');
    useGame.setState({ options: { ...st.options, touch: true } });
    expect(words('Turbo (Espacio): recuperás')).toContain('botón TURBO'); expect(words('Mantené W y Shift')).not.toMatch(/\bW\b|Shift/);
    useGame.setState({ options: st.options });
  });
});

describe('que no se corte', () => {
  const tree = (speed: number) => {
    const s = createSim(); s.targets = []; const t = s.solids.find(o => o.type === 'arbol')!; s.solids = [t];
    Object.assign(s.car, { x: t.x, z: t.z - t.r * t.s - CAR.radius - 0.2, speed, heading: 0, vdir: 0 }); s.car.y = height(s.car.x, s.car.z);
    const ev: string[] = []; for (let n = 0; n < 20; n++) { step(s, { ...idle(), throttle: 1 }); ev.push(...s.events.map(e => e.type)); }
    return { s, t, ev };
  };
  it('en Llama el árbol se rompe y casi no frena', () => { const { s, t, ev } = tree(28); expect(ev).toContain('tree'); expect(t.down).toBeDefined(); expect(s.car.speed).toBeGreaterThan(23); });
  it('por debajo de Llama el árbol sigue sólido, pero nunca te manda marcha atrás', () => { const { s, t, ev } = tree(18); expect(t.down).toBeUndefined(); expect(ev).toContain('bump'); expect(s.car.speed).toBeGreaterThan(5); });
  it('el árbol y el cristal libre vuelven cuando estás lejos, no encima tuyo', () => {
    const s = createSim(), t = s.targets.find(t => t.kind === 'brote' && t.group === 0)!, o = s.solids.find(o => o.type === 'arbol')!;
    t.alive = false; t.back = 1; o.down = 1; s.time = 2;
    Object.assign(s.car, { x: t.x, z: t.z }); step(s, idle()); expect(t.alive).toBe(false);
    Object.assign(s.car, { x: 0, z: -172 }); Object.assign(t, { x: 100, z: 100 }); Object.assign(o, { x: -100, z: 100 }); step(s, idle());
    expect(t.alive).toBe(true); expect(o.down).toBeUndefined();
  });
});

describe('Acechador', () => {
  /** Ya despierto, `gap` metros delante del buggy y sin poder cargar todavía. */
  const awake = (speed = 0, gap = 4) => {
    const s = createSim(); s.targets = []; s.solids = []; drive(s, HUNTER.wake + 0.1, {});
    Object.assign(s.car, { speed }); Object.assign(s.hunter, { x: s.car.x, z: s.car.z + gap, heading: Math.PI, state: 'caza', cool: 99 });
    return s;
  };
  const dist = (s: ReturnType<typeof createSim>) => Math.hypot(s.hunter.x - s.car.x, s.hunter.z - s.car.z);
  it('despierta pronto y lejos del buggy', () => {
    const s = createSim(); expect(drive(s, HUNTER.wake - 1, {})).not.toContain('hunterWake');
    expect(drive(s, 1.1, {})).toContain('hunterWake'); expect(HUNTER.wake).toBeLessThanOrEqual(30); expect(dist(s)).toBeGreaterThan(25);
  });
  it('si te alcanza lento, te saca turbo', () => { const s = awake(); s.energy = 80; expect(drive(s, 0.5, {})).toContain('hunterCaught'); expect(s.energy).toBeCloseTo(50, 0); });
  it('un golpe lo hace huir, no lo derriba, y se aleja', () => {
    const s = awake(30); const ev = drive(s, 0.3, {}); expect(ev.filter(e => e === 'hunterHit').length).toBe(1);
    expect(s.hunter.state).toBe('huye'); expect(s.hunter.hp).toBe(HUNTER.hp - 1);
    s.car.speed = 0; const before = dist(s); drive(s, 2, {}); expect(dist(s)).toBeGreaterThan(before + 20);
  });
  it('tres golpes lo derriban y vuelve más bravo', () => {
    const s = awake(0, 8); let ev: string[] = [];
    for (let k = 0; k < HUNTER.hp; k++) { Object.assign(s.hunter, { x: s.car.x, z: s.car.z + 8, guard: 0, state: 'caza' }); s.arm.cd = 0; step(s, { ...idle(), swing: true, aim: 0 }); ev.push(...s.events.map(e => e.type)); }
    expect(ev).toContain('hunterDown'); expect(s.hunter.state).toBe('caido');
    ev = drive(s, HUNTER.down + 0.2, {}); expect(ev).toContain('hunterWake'); expect(s.hunter.rage).toBe(1); expect(s.hunter.hp).toBe(HUNTER.hp);
  });
  it('avisa antes de embestir; si te apartás, queda agotado y se lo frena lento', () => {
    const s = awake(0, 20); s.hunter.cool = 0; step(s, idle()); expect(s.hunter.state).toBe('carga');
    drive(s, HUNTER.windup + 0.05, {}); expect(s.hunter.state).toBe('embiste');
    s.car.x += 15; const ev = drive(s, HUNTER.dashSecs, {}); expect(ev).not.toContain('hunterCaught'); expect(s.hunter.state).toBe('cansado');
    Object.assign(s.car, { x: s.hunter.x, z: s.hunter.z, speed: 2 }); step(s, idle()); expect(s.events.map(e => e.type)).toContain('hunterHit');
  });
  it('si no te movés, la embestida te agarra', () => { const s = awake(0, 20); s.hunter.cool = 0; expect(drive(s, HUNTER.windup + HUNTER.dashSecs, {})).toContain('hunterCaught'); });
  it('en automático el brazo apunta solo', () => { const s = awake(0, 8); const a = armControl(s, 'automatico', 0, false); expect(a.swing).toBe(true); step(s, { ...idle(), ...a }); expect(s.events.map(e => e.type)).toContain('hunterHit'); });
  it('no persigue durante una prueba y da gracia al terminar', () => {
    const s = awake(); s.targets = createSim().targets; startTrial(s, 1); const z = s.hunter.z; drive(s, 1, {}); expect(s.hunter.z).toBe(z);
    abortTrial(s); expect(s.hunter.state).toBe('aturdido');
  });
  it('nunca supera al buggy sostenido: siempre se lo puede alcanzar', () => { expect(HUNTER.fleeSpeed + HUNTER.rageMax * HUNTER.rageSpeed).toBeLessThan(CAR.maxSpeed); });
});

describe('Acechador astuto', () => {
  const at = (speed: number, x: number, z: number) => {
    const s = createSim(); s.targets = []; s.solids = []; drive(s, HUNTER.wake + 0.1, {});
    Object.assign(s.car, { x: 0, z: -60, y: height(0, -60), speed, heading: 0, vdir: 0 });
    Object.assign(s.hunter, { x, z: -60 + z, heading: Math.PI, state: 'caza', cool: 99 }); return s;
  };
  const angle = (s: ReturnType<typeof createSim>) => Math.abs(Math.atan2(s.hunter.x - s.car.x, s.hunter.z - s.car.z) - s.car.vdir);
  it('parado vos, no se queda de frente: te busca el costado', () => { const s = at(0, 1, 40); drive(s, 4, {}); expect(angle(s)).toBeGreaterThan(1); });
  it('si venís rápido hacia él, se abre', () => { const s = at(28, 1, 26); drive(s, 0.7, { throttle: 1 }); expect(Math.abs(s.hunter.x - s.car.x)).toBeGreaterThan(8); });
  it('no carga de frente contra un buggy lanzado, sí contra uno lento', () => {
    const fast = at(28, 0, 25); fast.hunter.cool = 0; step(fast, { ...idle(), throttle: 1 }); expect(fast.hunter.state).toBe('caza');
    const slow = at(2, 0, 25); slow.hunter.cool = 0; step(slow, idle()); expect(slow.hunter.state).toBe('carga');
  });
  it('la embestida apunta adelante de tu marcha', () => {
    const s = at(11, 0, 24); Object.assign(s.hunter, { x: s.car.x, z: s.car.z + 24, state: 'carga', t: HUNTER.windup });
    s.car.heading = s.car.vdir = Math.PI / 2; for (let n = 0; n < 40; n++) step(s, { ...idle(), throttle: 0 });
    const direct = Math.atan2(s.car.x - s.hunter.x, s.car.z - s.hunter.z), aim = s.hunter.heading;
    expect(Math.sin(aim - direct)).not.toBeCloseTo(0, 1); expect(Math.sin(aim)).toBeGreaterThan(Math.sin(direct));
  });
});

describe('finta del Acechador', () => {
  it('se aparta de un salto y después queda sin finta un rato', () => {
    const s = createSim(); s.targets = []; s.solids = []; drive(s, HUNTER.wake + 0.1, {});
    Object.assign(s.car, { x: 0, z: -60, y: height(0, -60), speed: 30, heading: 0, vdir: 0 }); Object.assign(s.hunter, { x: 0.5, z: -42, state: 'caza', cool: 99, feintWait: 0 });
    drive(s, HUNTER.feintSecs, { throttle: 1 }); expect(Math.abs(s.hunter.x - s.car.x)).toBeGreaterThan(10); expect(s.hunter.feintWait).toBeGreaterThan(2);
  });
});

describe('embestida blindada', () => {
  for (const [speed, event] of [[28, 'hunterCaught'], [40, 'hunterHit']] as const) it(`de frente a ${speed}: ${event}`, () => {
    const s = createSim(); s.targets = []; s.solids = []; drive(s, HUNTER.wake + 0.1, {});
    Object.assign(s.car, { speed }); Object.assign(s.hunter, { x: s.car.x, z: s.car.z + 6, heading: Math.PI, state: 'embiste', t: 1 });
    expect(drive(s, 0.3, { throttle: 1 })).toContain(event);
  });
});
