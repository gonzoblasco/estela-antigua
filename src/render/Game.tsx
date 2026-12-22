import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ARM, CAR, KINDS, LOOP, PULSE, STEP, TIERS } from '../sim/config';
import { armControl, hunterOut, idle, step, type SimEvent } from '../sim/sim';
import { height } from '../sim/terrain';
import { LOOPS, SHRINES } from '../sim/world';
import { QUALITY, useGame, world } from '../game/store';
import { latch, pointer, readAxes } from '../game/input';
import { PRACTICE, tickPractice } from '../sim/practice';
import { sfx, updateAudio } from '../audio/audio';
import { bursts, emit } from './Fx';
import { SUN } from './Environment';
import { toast, hudBus } from '../ui/bus';
import { tele } from '../game/telemetry';
import { BENCH_SECS, benchInput, benchReport } from '../game/bench';

const fx = { shake: 0, flash: 0, squash: 0, pulse: 99, stop: 0 };
/** Consejos que aparecen la primera vez que hacen falta, en lugar de acumularse al principio. */
const told = new Set<string>();
function tip(id: string, text: string) { if (world.run || told.has(id)) return; told.add(id); toast(text, '#ffe9a8', 4); }
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v2 = new THREE.Vector2();

function react(e: SimEvent) {
  const s = world.sim, c = s.car, g = useGame.getState();
  tele.onSimEvent(e, s);
  switch (e.type) {
    case 'break': { const tier = KINDS[e.kind].tier; if (tier > 1 && e.by !== 'pulso') fx.stop = Math.max(fx.stop, tier === 3 ? 0.09 : 0.04); if (e.kind === 'nucleo') tip('pulso', 'Ganaste un pulso: apretá E cerca de varios objetivos'); sfx.break(tier, s.chain); bursts.push({ x: e.x, y: e.y, z: e.z, kind: e.kind, vx: Math.sin(c.vdir) * c.speed, vz: Math.cos(c.vdir) * c.speed }); emit(e.x, e.y + 2, e.z, TIERS[tier].color, 20 + tier * 15, 14 + tier * 5); fx.shake = Math.max(fx.shake, 0.25 * tier); fx.squash = 1; if (tier === 3) fx.flash = 1; break; }
    case 'bounce': sfx.bounce(); fx.shake = 0.9; fx.squash = 1.4; emit(c.x, c.y + 1, c.z, '#ff5a4f', 18, 12); toast(`Rebote: hace falta ${TIERS[e.need].name}${world.run ? '' : '. Retrocedé con S y tomá carrera'}`, '#ff8a7a', 3.2); break;
    case 'clang': sfx.clang(); fx.shake = 0.35; emit(c.x + Math.sin(s.arm.aim) * 7, c.y + 1.5, c.z + Math.cos(s.arm.aim) * 7, '#d9dde0', 12, 10); toast(`El golpe no entra: hace falta ${TIERS[e.need].name}`, '#ffd08a'); break;
    case 'bump': sfx.bounce(); fx.shake = 0.5; fx.squash = 1; break;
    case 'hunterWake': sfx.deny(); fx.flash = 0.5; toast(s.hunter.rage ? 'El Acechador volvió, más bravo' : 'Un Acechador te encontró. Cazalo: aguanta 3 golpes', '#ff8a7a', 4); break;
    case 'hunterCharge': sfx.charged(); tip('carga', '¡Va a embestir! Apartate y aprovechá cuando se cansa'); break;
    case 'hunterDash': sfx.pad(); break;
    case 'hunterCaught': sfx.lose(); fx.shake = 0.9; fx.squash = 1.4; emit(c.x, c.y + 1.5, c.z, '#ff5a4f', 40, 14); toast('Te alcanzó: perdiste turbo. Tomá carrera', '#ff8a7a', 3.2); break;
    case 'hunterHit': sfx.break(2, s.chain); fx.stop = Math.max(fx.stop, 0.06); fx.shake = 0.6; emit(e.x, e.y + 2.5, e.z, '#ffb23e', 50, 16); toast(`¡Golpe! Le quedan ${e.hp}. ¡Que no se escape!`, '#9ff7ff'); break;
    case 'hunterDown': sfx.break(3, s.chain); sfx.win(); fx.stop = Math.max(fx.stop, 0.14); fx.shake = 1; fx.flash = 1; emit(e.x, e.y + 2.5, e.z, '#ff5a4f', 90, 26); emit(e.x, e.y + 2.5, e.z, '#ffe9a8', 90, 18); toast(`¡Acechador derribado! +${e.points.toLocaleString('es-AR')}`, '#ffe9a8', 4); break;
    case 'tree': sfx.land(); fx.shake = Math.max(fx.shake, 0.3); emit(e.x, e.y + 4, e.z, '#3f7a4c', 26, 13); emit(e.x, e.y + 1.5, e.z, '#8a6a4c', 12, 9); tip('arbol', 'Desde Llama arrasás los árboles'); break;
    case 'swing': sfx.swing(); break;
    case 'pulse': sfx.pulse(e.hits); fx.pulse = 0; fx.shake = e.hits ? 0.8 : 0.15; if (!e.hits) toast('Pulso al vacío: usalo rodeado de objetivos', '#ffd08a'); break;
    case 'nopulse': sfx.deny(); toast('No tenés pulsos: se consiguen en los núcleos blancos', '#cfe6ff'); break;
    case 'tier': sfx.tier(e.tier); emit(c.x, c.y + 1, c.z, TIERS[e.tier].color, 14, 9); break;
    case 'pad': sfx.pad(); fx.shake = 0.3; break;
    case 'land': sfx.land(); fx.squash = 1.2; fx.shake = 0.3; emit(c.x, c.y + 0.3, c.z, '#cdbf98', 16, 8); break;
    case 'rail': sfx.pad(); toast('¡Aro! Mantené W para no perder impulso', '#9ff7ff'); break;
    case 'loop': sfx.loop(); fx.shake = 0.3; emit(c.x, c.y + 1, c.z, '#9ff7ff', 60, 16); toast(`¡Aro completo! +${e.points}`, '#9ff7ff'); break;
    case 'loopFall': sfx.bounce(); fx.shake = 0.7; toast('Perdiste impulso en el aro: tomá más carrera y mantené W', '#ff8a7a', 3.2); break;
    case 'kick': sfx.kick(e.level); fx.shake = 0.3; emit(c.x, c.y + 0.6, c.z, e.level === 2 ? '#ff6fd8' : '#ffb23e', 30, 11); break;
    case 'splash': sfx.land(); toast('El mar te devuelve a tierra', '#9fd8ff'); break;
    case 'trialStart': sfx.start(); toast(SHRINES[e.id - 1].hint + ' Todo lo que ves cuenta.' + (e.id === 1 ? ' El brazo (clic o F) rompe lo que queda al costado.' : ''), '#ffffff', 5); break;
    case 'trialWin': sfx.win(); emit(c.x, c.y + 2, c.z, '#ffe9a8', 120, 24); fx.flash = 1; g.won(e.id, e.medal, e.score, e.left); break;
    case 'trialFail': sfx.lose(); g.lost(e.id, { missing: e.missing, tiers: e.tiers, peak: e.peak, quota: e.quota }); break;
  }
}

function Buggy() {
  const root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), wheels = useRef<THREE.Group>(null), arm = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshStandardMaterial>(null), aim = useRef<THREE.Group>(null), wave = useRef<THREE.Mesh>(null), compass = useRef<THREE.Group>(null), marker = useRef<THREE.Mesh>(null);
  const trail = useMemo(() => {
    const N = 40, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    const idx: number[] = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const mk = () => new THREE.Mesh(g.clone(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    return [mk(), mk()].map((m, i) => { m.frustumCulled = false; return { m, pts: [] as THREE.Vector3[], off: i ? 1.2 : -1.2 }; });
  }, []);
  const epochSeen = useRef(-1);
  useFrame((_, dt) => {
    const s = world.sim, c = s.car, r = root.current; if (!r) return;
    const screen = useGame.getState().screen, d = screen === 'pause' ? 0 : Math.min(dt, 0.05);
    if (epochSeen.current !== world.epoch) { epochSeen.current = world.epoch; trail.forEach(t => t.pts = []); }
    r.position.set(c.x, c.y, c.z); r.rotation.set(0, c.heading, 0);
    const pitch = c.rail >= 0 ? -c.tilt : c.air ? -c.vy * 0.015 : -Math.atan((height(c.x + Math.sin(c.heading) * 2, c.z + Math.cos(c.heading) * 2) - height(c.x - Math.sin(c.heading) * 2, c.z - Math.cos(c.heading) * 2)) / 4);
    body.current!.rotation.x = pitch;
    fx.squash = Math.max(0, fx.squash - d * 5); const q = Math.sin(fx.squash * 9) * fx.squash * 0.14; body.current!.scale.set(1 + q, 1 - q, 1 + q * 0.4);
    body.current!.rotation.z = screen === 'play' ? c.steer * Math.min(1, Math.abs(c.speed) / 30) * 0.1 : 0;
    wheels.current!.children.forEach((w, i) => { w.rotation.y = i < 2 ? -c.steer * 0.45 : 0; w.children[0].rotation.x += c.speed * d * 0.9; });
    // Chispas del derrape: cambian de color cuando el empujón queda cargado.
    if (c.drift > 0 && !c.air && d > 0 && Math.random() < 0.7) { const side = c.steer > 0 ? 1.4 : -1.4; emit(c.x + Math.cos(c.heading) * side - Math.sin(c.heading) * 1.3, c.y + 0.3, c.z - Math.sin(c.heading) * side - Math.cos(c.heading) * 1.3, c.drift >= CAR.kickBig ? '#ff6fd8' : c.drift >= CAR.kickAfter ? '#ffb23e' : '#cdbf98', 2, 5); }
    const col = TIERS[s.tier].color; core.current!.color.set(col); core.current!.emissive.set(col); core.current!.emissiveIntensity = 0.5 + s.tier * 0.9;
    const swinging = s.arm.t / ARM.swing;
    arm.current!.rotation.y = s.arm.aim - c.heading + (swinging > 0 ? (swinging - 0.5) * 2.2 : 0);
    arm.current!.children[0].scale.z = swinging > 0 ? 1.75 : 1; arm.current!.children[1].position.z = swinging > 0 ? ARM.reach : 4.2;
    aim.current!.visible = screen === 'play'; aim.current!.rotation.y = s.arm.aim;
    fx.pulse += d; wave.current!.visible = fx.pulse < 0.6; wave.current!.scale.setScalar(Math.max(0.1, fx.pulse / 0.6 * PULSE.radius)); (wave.current!.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - fx.pulse / 0.6);
    // Brújula: apunta al próximo objetivo del desafío o al santuario más cercano.
    const mk = world.run ? PRACTICE[world.run.index].marker : undefined;
    const list: { x: number; z: number }[] = world.run ? (mk ? [{ x: mk[0], z: mk[1] }] : s.targets.filter(t => t.alive)) : s.trial ? s.targets.filter(t => t.alive && t.group === s.trial!.id && t.kind !== 'nucleo') : SHRINES.filter((_, i) => !s.restored[i]);
    marker.current!.visible = !!mk; if (mk) { marker.current!.position.set(mk[0], height(mk[0], mk[1]) + 0.6, mk[1]); marker.current!.rotation.z += d; }
    const near = list.length ? list.reduce((a, b) => Math.hypot(a.x - c.x, a.z - c.z) < Math.hypot(b.x - c.x, b.z - c.z) ? a : b) : null;
    compass.current!.visible = !!near && screen === 'play' && Math.hypot(near!.x - c.x, near!.z - c.z) > 14;
    if (near) compass.current!.rotation.y = Math.atan2(near.x - c.x, near.z - c.z);
    // Estelas: aparecen desde Chispa y toman el color del nivel.
    for (const t of trail) {
      if (d > 0) { if (s.tier > 0) t.pts.unshift(new THREE.Vector3(c.x + Math.cos(c.heading) * t.off - Math.sin(c.heading) * 2, c.y + 0.6, c.z - Math.sin(c.heading) * t.off - Math.cos(c.heading) * 2)); else t.pts.pop(); if (t.pts.length > 40) t.pts.pop(); }
      const p = t.m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 40; i++) { const q = t.pts[Math.min(i, t.pts.length - 1)] ?? r.position, w = 0.32 * (1 - i / 40); p.setXYZ(i * 2, q.x, q.y - w, q.z); p.setXYZ(i * 2 + 1, q.x, q.y + w, q.z); }
      p.needsUpdate = true; t.m.visible = t.pts.length > 1; (t.m.material as THREE.MeshBasicMaterial).color.set(col === TIERS[0].color ? TIERS[1].color : col);
    }
  });
  const metal = <meshStandardMaterial color="#c9763a" metalness={0.55} roughness={0.35} flatShading />, dark = <meshStandardMaterial color="#232a30" metalness={0.4} roughness={0.6} />;
  return <>
    {trail.map((t, i) => <primitive key={i} object={t.m} />)}
    <mesh ref={marker} visible={false} rotation-x={-Math.PI / 2}><ringGeometry args={[4.6, 6, 8]} /><meshBasicMaterial color="#ffd24a" side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <group ref={root}>
      <group ref={body} position-y={0.1}>
        <mesh position={[0, 1.05, -0.1]} castShadow><boxGeometry args={[1.9, 0.55, 3.5]} />{metal}</mesh>
        <mesh position={[0, 1.05, 2.05]} rotation={[Math.PI / 2, Math.PI / 4, 0]} scale={[1, 1, 0.42]} castShadow><cylinderGeometry args={[0.25, 1.35, 1, 4]} />{metal}</mesh>
        <mesh position={[0, 1.62, -0.35]} castShadow><boxGeometry args={[1.35, 0.7, 1.5]} />{dark}</mesh>
        <mesh position={[0, 1.7, 0.45]} rotation-x={-0.5}><boxGeometry args={[1.2, 0.6, 0.08]} /><meshStandardMaterial color="#9fd6e8" metalness={0.9} roughness={0.1} /></mesh>
        <mesh position={[0, 2.35, -1.25]}><octahedronGeometry args={[0.55]} /><meshStandardMaterial ref={core} toneMapped={false} /></mesh>
        <mesh position={[0, 2.35, -1.25]} rotation-x={1.57}><torusGeometry args={[0.75, 0.09, 6, 18]} />{metal}</mesh>
        <mesh position={[0, 1.35, -2]} castShadow><boxGeometry args={[2.9, 0.16, 0.6]} />{dark}</mesh>
        <group ref={wheels}>{[[-1.4, 1.35], [1.4, 1.35], [-1.45, -1.3], [1.45, -1.3]].map(([x, z], i) => <group key={i} position={[x, 0.75, z]}><group>
          <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.74, 0.74, 0.62, 12]} />{dark}</mesh>
          <mesh><boxGeometry args={[0.66, 0.95, 0.18]} />{metal}</mesh></group></group>)}</group>
      </group>
      <group ref={arm} position-y={2.9}>
        <mesh position-z={2}><boxGeometry args={[0.22, 0.22, 4]} />{dark}</mesh>
        <mesh position-z={4.2} castShadow><dodecahedronGeometry args={[0.75]} /><meshStandardMaterial color="#e8f4ff" emissive="#4aa8c8" emissiveIntensity={0.9} metalness={0.5} roughness={0.3} /></mesh>
      </group>
    </group>
    <Follow target={root}>
      <group ref={aim}><mesh rotation-x={-Math.PI / 2} position-y={0.45}><ringGeometry args={[ARM.reach - 0.4, ARM.reach, 24, 1, -Math.PI / 2 - ARM.halfAngle, ARM.halfAngle * 2]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.65} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
      <group ref={compass}><mesh position={[0, 0.7, 11]} rotation-x={Math.PI / 2}><coneGeometry args={[0.8, 2, 3]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.9} /></mesh></group>
      <mesh ref={wave} rotation-x={-Math.PI / 2} position-y={1}><ringGeometry args={[0.85, 1, 48]} /><meshBasicMaterial color="#bfe0ff" transparent side={THREE.DoubleSide} depthWrite={false} /></mesh>
    </Follow>
  </>;
}
/** Cuerpo oscuro, ojo que dice en qué está, mandíbulas que se abren al cargar y una púa más por cada furia. */
function HunterView() {
  const root = useRef<THREE.Group>(null), ring = useRef<THREE.Group>(null), jawL = useRef<THREE.Group>(null), jawR = useRef<THREE.Group>(null), spikes = useRef<THREE.Group>(null);
  const eye = useRef<THREE.MeshBasicMaterial>(null), line = useRef<THREE.Mesh>(null), t = useRef(0), ember = useRef(0);
  useFrame((_, dt) => {
    const s = world.sim, h = s.hunter, r = root.current; if (!r) return;
    r.visible = hunterOut(s); line.current!.visible = r.visible && h.state === 'carga'; if (!r.visible) return;
    const d = useGame.getState().screen === 'play' ? Math.min(dt, 0.05) : 0; t.current += d;
    const tired = h.state === 'cansado' || h.state === 'aturdido', winding = h.state === 'carga', ground = height(h.x, h.z);
    r.position.set(h.x, ground + (tired ? 1.7 : 3 + Math.sin(t.current * 4) * 0.4), h.z); r.rotation.set(winding ? -0.35 : h.state === 'embiste' ? 0.3 : 0, h.heading, tired ? 0.35 : 0);
    r.scale.setScalar(1.25 + h.rage * 0.1 + (winding ? Math.sin(t.current * 30) * 0.08 : 0));
    ring.current!.rotation.z += d * (tired ? 0.5 : winding ? 16 : h.state === 'huye' ? 9 : 3);
    const open = winding ? 0.9 : h.state === 'embiste' ? 0.5 : tired ? 0.05 : 0.3; jawL.current!.rotation.y = open; jawR.current!.rotation.y = -open;
    spikes.current!.children.forEach((p, i) => { p.visible = i < 2 + h.rage; });
    eye.current!.color.set(h.guard > 0 ? '#ffffff' : tired ? '#8fb8ff' : winding && Math.sin(t.current * 24) > 0 ? '#ffffff' : h.state === 'huye' ? '#ffb23e' : '#ff3b2f');
    if (winding) { line.current!.position.set(h.x + Math.sin(h.heading) * 17, ground + 0.5, h.z + Math.cos(h.heading) * 17); line.current!.rotation.set(-Math.PI / 2, 0, h.heading); }
    ember.current += d;
    if (ember.current > 0.06 && (h.state === 'embiste' || h.state === 'huye')) { ember.current = 0; emit(h.x, ground + 2.5, h.z, h.state === 'huye' ? '#ffb23e' : '#ff5a4f', 3, 4); }
  });
  const hull = <meshStandardMaterial color="#2b2533" metalness={0.6} roughness={0.35} flatShading />, blade = <meshStandardMaterial color="#b8434a" emissive="#5a1016" metalness={0.5} roughness={0.3} flatShading />;
  return <>
    <mesh ref={line} visible={false}><planeGeometry args={[2.2, 34]} /><meshBasicMaterial color="#ff3b2f" transparent opacity={0.4} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <group ref={root} visible={false}>
      <mesh scale={[1, 0.85, 1.25]} castShadow><icosahedronGeometry args={[1.5, 0]} />{hull}</mesh>
      <mesh position={[0, 0.15, 1.65]}><sphereGeometry args={[0.55, 12, 10]} /><meshBasicMaterial ref={eye} toneMapped={false} /></mesh>
      <group ref={jawL} position={[0.9, -0.5, 1]}><mesh position-z={1} rotation-x={Math.PI / 2} castShadow><coneGeometry args={[0.28, 2.2, 4]} />{blade}</mesh></group>
      <group ref={jawR} position={[-0.9, -0.5, 1]}><mesh position-z={1} rotation-x={Math.PI / 2} castShadow><coneGeometry args={[0.28, 2.2, 4]} />{blade}</mesh></group>
      <group ref={spikes}>{[[0, 0], [0.7, -0.5], [-0.7, -0.5], [0.45, 0.5], [-0.45, 0.5]].map(([x, z], i) => <mesh key={i} position={[x, 1.6, z]} rotation={[-0.4, 0, -x * 0.5]} castShadow><coneGeometry args={[0.22, 1.5, 4]} />{blade}</mesh>)}</group>
      <group ref={ring} position-z={-0.3}>{[0, 1, 2].map(i => <group key={i} rotation-z={i * Math.PI * 2 / 3}><mesh position-y={2.3} castShadow><boxGeometry args={[0.3, 1.5, 0.7]} />{blade}</mesh></group>)}
        <mesh><torusGeometry args={[2.1, 0.09, 6, 24]} />{hull}</mesh></group>
    </group>
  </>;
}
function Follow({ target, children }: { target: React.RefObject<THREE.Group | null>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { if (g.current && target.current) g.current.position.copy(target.current.position); });
  return <group ref={g}>{children}</group>;
}

export function Game() {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera, gl = useThree(s => s.gl);
  // El compositor dibuja varias pasadas por cuadro (sombra, escena, efectos): se suman todas y se reinicia a mano.
  useEffect(() => { gl.info.autoReset = false; return () => { gl.info.autoReset = true; }; }, [gl]);
  useEffect(() => { try { const c = gl.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); tele.setGpu(x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'oculta por el navegador'); } catch { /* sin datos */ } }, [gl]);
  const light = useRef<THREE.DirectionalLight>(null), scene = useThree(s => s.scene);
  const sh = QUALITY[useGame(s => s.options.quality)].shadow;
  const st = useRef({ acc: 0, t: 0, hud: 0, look: new THREE.Vector3(), dir: 0, screen: '', since: 0, roll: 0 });
  useFrame((_, dt) => {
    const g = useGame.getState(), m = st.current, d = Math.min(dt, 0.1);
    if (g.screen !== m.screen) { tele.screenChange(m.screen, g.screen); m.screen = g.screen; m.since = 0; }
    if (g.screen === 'play' && dt < 0.5 && !world.bench) tele.frame(dt * 1000);
    const used = { tris: gl.info.render.triangles, calls: gl.info.render.calls }; gl.info.reset();
    const bn = world.bench;
    if (bn && g.screen !== 'play' && g.screen !== 'pause') world.bench = null;
    else if (bn && g.screen === 'play') {
      if (bn.t > 1.5 && dt < 2) { bn.frames.push(dt * 1000); bn.tris.push(used.tris); bn.calls.push(used.calls); }
      if (bn.t >= BENCH_SECS) { bn.mem = { geo: gl.info.memory.geometries, tex: gl.info.memory.textures }; world.benchText = benchReport(bn, { quality: g.options.quality, gpu: tele.gpu(), ratio: gl.getPixelRatio(), w: gl.domElement.width, h: gl.domElement.height }); world.bench = null; useGame.setState({ screen: 'bench', back: 'menu' }); }
    }
    if (g.screen !== 'pause') { m.t += d; m.since += d; }
    let s = world.sim;
    if (g.screen === 'play') {
      // Congelar unos cuadros al romper algo pesado hace sentir el golpe; se omite con menos movimiento.
      if (g.options.calm) fx.stop = 0;
      if (fx.stop > 0) { fx.stop -= d; m.acc = 0; } else m.acc += d;
      while (m.acc >= STEP && useGame.getState().screen === 'play') {
        const c = s.car, i = world.bench ? { ...benchInput(s, world.bench, STEP), aim: c.heading } : { ...idle(), ...readAxes(), swing: pointer.swing, pulse: pointer.pulse, aim: c.heading };
        if (i.boost && s.energy < 1) latch.boost = false;
        if (pointer.moved && g.options.arm === 'manual') { ray.setFromCamera(v2.set(pointer.x, pointer.y), camera); plane.constant = -(c.y + 1); if (ray.ray.intersectPlane(plane, hit)) i.aim = Math.atan2(hit.x - c.x, hit.z - c.z); }
        Object.assign(i, armControl(s, world.bench ? 'automatico' : g.options.arm, i.aim, i.swing));
        pointer.swing = pointer.pulse = false; m.acc -= STEP;
        const charge = world.sim.car.drift;
        const run = world.run;
        if (run) {
          const phase = run.phase, next = tickPractice(run, i);
          run.sim.events.forEach(react);
          if (phase !== 'logrado' && next.phase === 'logrado') { sfx.win(); tele.practice(run.index + 1, phase, 'logrado'); }
          if (next.finished) g.finishPractice(); else if (next !== run) g.setRun(next);
          s = world.sim;
        } else { step(s, i); s.events.forEach(react); if (s.trial?.id === 2 && s.trial.left < 20) tip('turbo', 'Turbo (Espacio): recuperás Llama antes'); if (!s.trial && s.car.rail < 0 && s.car.speed < LOOP.min && LOOPS.some(L => Math.hypot(L.x - s.car.x, L.z - s.car.z) < 22)) tip('aro', 'Aro de luz: entrá con Llama (24 o más) y mantené W para subir por él'); if (s.energy < 20) tip('derrape', 'Poca energía: doblá con Shift para derrapar y recargar'); }
        const now = world.sim.car.drift;
        if ((charge < CAR.kickAfter && now >= CAR.kickAfter) || (charge < CAR.kickBig && now >= CAR.kickBig)) sfx.charged();
        if (fx.stop > 0) break;
      }
      s = world.sim;
    } else { m.acc = 0; pointer.swing = pointer.pulse = false; }
    const c = s.car;
    fx.shake = Math.max(0, fx.shake - d * 2.6); fx.flash = Math.max(0, fx.flash - d * 2);
    const pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = 58, k = 1;
    if (g.screen === 'intro') {
      const p = m.since; if (p < 5) { pos.set(Math.sin(p * 0.12 + 3.6) * 300, 120 - p * 6, Math.cos(p * 0.12 + 3.6) * 300); look.set(0, 15, 0); }
      else if (p < 10) { pos.set(48 - (p - 5) * 4, 44, -70 + (p - 5) * 3); look.set(0, 32, 0); }
      else { pos.set(11 - (p - 10) * 0.5, c.y + 5, c.z + 13); look.set(0, c.y + 3, c.z + 6); }
    } else if (g.screen === 'ending') { const p = m.since, r = 70 + p * 7; pos.set(Math.sin(p * 0.2 + 3.4) * r, 38 + p * 5, Math.cos(p * 0.2 + 3.4) * r); look.set(0, 30 + p, 0); }
    else if (g.screen === 'menu' || ((g.screen === 'help' || g.screen === 'settings' || g.screen === 'report' || g.screen === 'bench') && g.back !== 'pause')) { const a = m.t * 0.05 + 3.3; pos.set(Math.sin(a) * 120, 52, Math.cos(a) * 120); look.set(0, 20, 0); }
    else {
      m.dir += Math.atan2(Math.sin(c.vdir - m.dir), Math.cos(c.vdir - m.dir)) * Math.min(1, d * 3.5);
      const sp = Math.abs(c.speed), back = 15 + sp * 0.14;
      pos.set(c.x - Math.sin(m.dir) * back, c.y + 8.5 + sp * 0.05, c.z - Math.cos(m.dir) * back); pos.y = Math.max(pos.y, height(pos.x, pos.z) + 4);
      look.set(c.x + Math.sin(m.dir) * 7, c.y + 2, c.z + Math.cos(m.dir) * 7);
      const calm = g.options.calm; fov = calm ? 62 : 58 + sp * 0.4 + (readAxes().boost && s.energy > 1 && g.screen === 'play' ? 6 : 0);
      m.roll += (((!calm && g.screen === 'play' && c.drift > 0) ? c.steer * 0.045 : 0) - m.roll) * Math.min(1, d * 5); k = g.screen === 'pause' ? 0 : Math.min(1, d * 7);
    }
    camera.position.lerp(pos, k); m.look.lerp(look, k);
    camera.lookAt(m.look); camera.rotateZ(m.roll);
    if (fx.shake > 0 && g.screen === 'play' && !g.options.calm) camera.position.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(fx.shake * 0.7));
    camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix();
    const l = light.current!; l.position.set(c.x, c.y, c.z).addScaledVector(SUN, 90); l.target.position.set(c.x, c.y, c.z); if (!l.target.parent) scene.add(l.target);
    updateAudio({ sound: g.sound, playing: g.screen === 'play', speed: c.speed, tier: s.tier, drifting: c.drift > 0 && !c.air, trial: !!s.trial && g.screen === 'play', paused: g.screen === 'pause', prey: hunterOut(s) ? Math.hypot(s.hunter.x - c.x, s.hunter.z - c.z) : undefined });
    m.hud += d; if (m.hud > 0.05) { m.hud = 0; hudBus.tick(fx.flash); }
  }, -1);
  return <>
    <directionalLight key={sh} ref={light} color="#ffd6a0" intensity={3.4} castShadow shadow-mapSize={[sh, sh]} shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={70} shadow-camera-bottom={-70} shadow-camera-far={220} shadow-bias={-0.0004} shadow-normalBias={0.6} />
    <Buggy />
    <HunterView />
  </>;
}
