import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { height } from '../sim/terrain';
import { LIFE, MAX_CHUNKS, stepChunk, type Chunk } from './debris';
import { useGame } from '../game/store';
import type { Kind } from '../sim/config';

export interface Burst { x: number; y: number; z: number; kind: Kind; vx: number; vz: number }
export const bursts: Burst[] = [];
const COLORS: Record<Kind, [string, string]> = { brote: ['#9ffbe9', '#1fbfa4'], pilar: ['#8f8578', '#5a3300'], coraza: ['#5b5468', '#8a1f6c'], nucleo: ['#ffffff', '#4b83d0'] };

/** Escombros: dos mallas instanciadas (una llamada de dibujo cada una), sin motor de física: son decorativos y no alteran la simulación. */
export function Debris() {
  const gems = useRef<THREE.InstancedMesh>(null), boxes = useRef<THREE.InstancedMesh>(null);
  const chunks = useRef<Chunk[]>([]), t = useRef(0), dummy = useMemo(() => new THREE.Object3D(), []), tint = useMemo(() => new THREE.Color(), []);
  const epoch = useGame(s => s.epoch);
  useEffect(() => { chunks.current = []; }, [epoch]);
  useFrame((_, dt) => {
    if (useGame.getState().screen === 'pause') return;
    const step = Math.min(dt, 0.05); t.current += step;
    const list = chunks.current;
    for (const b of bursts.splice(0)) {
      const n = b.kind === 'coraza' ? 22 : b.kind === 'pilar' ? 12 : 8, r = () => Math.random() - 0.5;
      for (let i = 0; i < n; i++) list.push({ kind: b.kind, born: t.current, s: 0.18 + Math.random() * (b.kind === 'coraza' ? 0.65 : 0.25), x: b.x + r() * 2.5, y: b.y + 1 + Math.random() * 4, z: b.z + r() * 2.5, vx: b.vx * 0.55 + r() * 18, vy: 7 + Math.random() * 14, vz: b.vz * 0.55 + r() * 18, wx: r() * 12, wy: r() * 12, wz: r() * 12, rx: 0, ry: 0, rz: 0 });
    }
    while (list.length && (list.length > MAX_CHUNKS || t.current - list[0].born > LIFE)) list.shift();
    let ng = 0, nb = 0;
    for (const c of list) {
      stepChunk(c, step, height);
      const m = c.kind === 'pilar' ? boxes.current : gems.current; if (!m) continue;
      const i = c.kind === 'pilar' ? nb++ : ng++; if (i >= MAX_CHUNKS) continue;
      dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.rx, c.ry, c.rz); dummy.scale.setScalar(c.s * (t.current - c.born > LIFE - 0.4 ? Math.max(0.01, (LIFE - (t.current - c.born)) / 0.4) : 1)); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint.set(COLORS[c.kind][0]));
    }
    for (const [m, n] of [[gems.current, ng], [boxes.current, nb]] as const) if (m) { m.count = Math.min(n, MAX_CHUNKS); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  });
  return <>
    <instancedMesh ref={gems} args={[undefined, undefined, MAX_CHUNKS]} frustumCulled={false}><octahedronGeometry args={[1]} /><meshStandardMaterial emissive="#2a4a44" emissiveIntensity={0.7} flatShading /></instancedMesh>
    <instancedMesh ref={boxes} args={[undefined, undefined, MAX_CHUNKS]} frustumCulled={false}><boxGeometry args={[1.4, 1, 1.2]} /><meshStandardMaterial emissive="#5a3300" emissiveIntensity={0.5} flatShading /></instancedMesh>
  </>;
}

const MAX = 600;
export const sparks = { list: [] as { p: THREE.Vector3; v: THREE.Vector3; life: number; c: THREE.Color }[] };
export function emit(x: number, y: number, z: number, color: string, n: number, power: number) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) sparks.list.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(power * (0.5 + Math.random())), life: 0.4 + Math.random() * 0.5, c });
  if (sparks.list.length > MAX) sparks.list.splice(0, sparks.list.length - MAX);
}
export function Sparks() {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []);
  const paused = useGame(s => s.screen === 'pause');
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return; const d = paused ? 0 : Math.min(dt, 0.05);
    sparks.list = sparks.list.filter(s => (s.life -= d) > 0);
    sparks.list.forEach((s, i) => { s.v.y -= 20 * d; s.p.addScaledVector(s.v, d); o.position.copy(s.p); o.scale.setScalar(Math.min(1, s.life * 2) * 0.28); o.rotation.set(s.life * 9, s.life * 7, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, s.c); });
    m.count = sparks.list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false}><octahedronGeometry args={[1]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}
