import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { height } from '../sim/terrain';
import { KINDS, TIERS, type Kind } from '../sim/config';
import { useGame, world } from '../game/store';
import { active } from '../sim/sim';
import type { Target } from '../sim/world';

type Part = [THREE.BufferGeometry, { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] }, string, number?];
/** Une las piezas de un objetivo en una sola malla (el color va en los vértices): menos llamadas de dibujo, misma forma. */
function merge(parts: Part[]) {
  return mergeGeometries(parts.map(([src, t, color, boost = 1]) => {
    const g = src.index ? src.toNonIndexed() : src;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(t.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0]))), new THREE.Vector3(...(t.s ?? [1, 1, 1]))));
    const c = new THREE.Color(color).multiplyScalar(boost), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
  }))!;
}
interface Model { body?: THREE.BufferGeometry; glow?: THREE.BufferGeometry; mat: THREE.MeshStandardMaterialParameters }
function models(): Record<Kind, Model> {
  const oct = (r = 1) => new THREE.OctahedronGeometry(r);
  const brote = merge(([[0, 1.7, 0, 1, 0], [0.8, 1, 0.3, 0.65, -0.5], [-0.7, 0.9, -0.4, 0.55, 0.55]] as const).map(([x, y, z, s, r]) => [oct(), { p: [x, y, z], r: [0, 0, r], s: [s * 0.75, s * 1.8, s * 0.75] }, '#9ffbe9'] as Part));
  return {
    brote: { body: brote, mat: { emissive: '#1fbfa4', emissiveIntensity: 0.85, roughness: 0.2 } },
    pilar: {
      body: merge([0, 1, 2].map(i => [new THREE.CylinderGeometry(1.55 - i * 0.15, 1.75 - i * 0.15, 1.8, 6), { p: [0, 1.1 + i * 2.1, 0], r: [0, i * 0.5, 0] }, '#8f8578'] as Part)),
      glow: merge([0, 1, 2].map(i => [new THREE.CylinderGeometry(1.45 - i * 0.15, 1.45 - i * 0.15, 0.28, 6), { p: [0, 2.1 + i * 2.1, 0], r: [0, i * 0.5, 0] }, '#ffa224', 1.9] as Part)),
      mat: { roughness: 0.95 },
    },
    coraza: {
      body: merge([[new THREE.CylinderGeometry(3.7, 3.7, 2, 6), { p: [0, 3.4, 0], r: [Math.PI / 2, 0, 0] }, '#4c4658']]),
      glow: merge([...[2.9, 1.6].map(r => [new THREE.TorusGeometry(r, 0.17, 4, 6), { p: [0, 3.4, 1.05] }, '#ff4fcd', 2.2] as Part),
        ...[2.9, 1.6].map(r => [new THREE.TorusGeometry(r, 0.17, 4, 6), { p: [0, 3.4, -1.05] }, '#ff4fcd', 2.2] as Part),
        ...[-1.12, 1.12].map(z => [oct(0.7), { p: [0, 3.4, z] }, '#ff9be4', 2.2] as Part)]),
      mat: { metalness: 0.45, roughness: 0.45 },
    },
    nucleo: { glow: merge([[new THREE.IcosahedronGeometry(1, 0), { p: [0, 2, 0] }, '#ffffff', 1.7], [new THREE.TorusGeometry(1.6, 0.12, 6, 24), { p: [0, 2, 0], r: [1.2, 0, 0] }, '#7ab8ff', 2.2]]), mat: {} },
  };
}
/** La cantidad de tramos del anillo repite la información del color: se lee aunque no distingas los tonos. */
function ringFor(kind: Kind) {
  const k = KINDS[kind], n = k.tier, gap = n === 1 ? 0.9 : 0.55, arc = Math.PI * 2 / n - gap;
  return mergeGeometries(Array.from({ length: n }, (_, i) => new THREE.RingGeometry(k.radius + 0.7, k.radius + 1.3, Math.ceil(28 / n), 1, i * Math.PI * 2 / n + gap / 2, arc)))!;
}

type Assets = { model: Record<Kind, Model>; body: Record<Kind, THREE.Material>; glow: THREE.Material; ring: Record<Kind, THREE.BufferGeometry>; tint: THREE.Material[]; beam: THREE.Material[]; beamGeo: THREE.BufferGeometry };
function assets(): Assets {
  const model = models(), kinds = Object.keys(KINDS) as Kind[];
  const rec = <T,>(f: (k: Kind) => T) => Object.fromEntries(kinds.map(k => [k, f(k)])) as Record<Kind, T>;
  return {
    model, ring: rec(ringFor),
    body: rec(k => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, ...model[k].mat })),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    tint: TIERS.map(t => new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })),
    beam: TIERS.map(t => new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })),
    beamGeo: new THREE.CylinderGeometry(0.18, 0.18, 18, 6, 1, true),
  };
}

function One({ t, a }: { t: Target; a: Assets }) {
  const g = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const live = world.sim.targets[t.id]; if (!live || !g.current || !body.current) return; // al cambiar de escena, React tarda un cuadro en reemplazar los objetivos
    g.current.visible = active(world.sim, live);
    if (t.kind === 'nucleo') { body.current.rotation.y = clock.elapsedTime * 2; body.current.position.y = Math.sin(clock.elapsedTime * 2 + t.id) * 0.4; }
  });
  const tier = KINDS[t.kind].tier, m = a.model[t.kind];
  return <group ref={g} position={[t.x, height(t.x, t.z), t.z]}>
    <group ref={body}>
      {m.body && <mesh geometry={m.body} material={a.body[t.kind]} castShadow />}
      {m.glow && <mesh geometry={m.glow} material={a.glow} />}
    </group>
    <mesh geometry={a.ring[t.kind]} material={a.tint[tier]} rotation-x={-Math.PI / 2} position-y={0.4} />
    {t.group > 0 && <mesh geometry={a.beamGeo} material={a.beam[tier]} position-y={16} />}
  </group>;
}
export function Targets() { const epoch = useGame(s => s.epoch), a = useMemo(assets, []); return <group key={epoch}>{world.sim.targets.map(t => <One key={t.id} t={t} a={a} />)}</group>; }
