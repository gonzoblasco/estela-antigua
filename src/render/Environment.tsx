import { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { height, noise } from '../sim/terrain';
import { buildSolids, loopLength, loopPoint, LOOPS, PADS, SHRINES, type Loop } from '../sim/world';
import { TIERS } from '../sim/config';
import { useGame, world } from '../game/store';

export const SUN = new THREE.Vector3(-0.55, 0.42, 0.72).normalize();
const clock = { value: 0 };

function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: clock, sun: { value: SUN } },
    vertexShader: `varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `uniform float t; uniform vec3 sun; varying vec3 d;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
      vec3 c=mix(vec3(.80,.77,.70),vec3(.05,.19,.46),pow(y,.42));
      float side=max(dot(normalize(vec3(v.x,0.,v.z)+1e-4),normalize(vec3(sun.x,0.,sun.z))),0.);
      c=mix(c,vec3(1.,.66,.40),pow(side,3.)*pow(1.-y,5.)*.75);
      // Arco celeste: una ruina del tamaño del cielo, la referencia de escala del mundo.
      float a=dot(v,normalize(vec3(.62,.50,.28)));
      float band=smoothstep(.012,.0,abs(a-.50))+smoothstep(.004,.0,abs(a-.455))*.7+smoothstep(.07,.0,abs(a-.50))*.16;
      c+=vec3(.62,.86,.95)*band*smoothstep(.0,.3,v.y)*.42;
      float s=max(dot(v,sun),0.); c+=vec3(1.,.68,.42)*(pow(s,6.)*.35+pow(s,600.)*3.);
      float k=fbm(v.xz/(y+.18)*1.6+vec2(t*.006,0.)); float cl=smoothstep(.42,.78,k)*smoothstep(0.,.18,v.y);
      c=mix(c,mix(vec3(.24,.3,.45),vec3(1.,.84,.68),clamp(smoothstep(.45,.85,k)+pow(s,4.)*.5,0.,1.)),cl*.92);
      gl_FragColor=vec4(c,1.); }`,
  }), []);
  return <mesh material={mat} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[500, 32, 20]} /></mesh>;
}

/** Mapa de alturas en textura: el agua sabe dónde está la costa y dibuja bajos y espuma sin geometría extra. */
function heightTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = Math.max(0, Math.min(255, Math.round((height((i + 0.5) / N * 500 - 250, (j + 0.5) / N * 500 - 250) + 10) / 20 * 255)));
    data.set([v, v, v, 255], (j * N + i) * 4);
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function Ocean() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, uniforms: { t: clock, sun: { value: SUN }, land: { value: heightTexture() } },
    vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float t; uniform vec3 sun; uniform sampler2D land; varying vec3 w;
    void main(){ vec2 p=w.xz*.12; float a=sin(p.x*1.3+t*1.1)+sin(p.y*1.7-t*.9)+sin((p.x+p.y)*.7+t*.6);
      vec3 nr=normalize(vec3(cos(p.x*2.1+t)*.12+cos((p.x-p.y)*3.7+t*1.7)*.06,1.,sin(p.y*2.4-t*1.2)*.12));
      vec3 v=normalize(cameraPosition-w); float sp=pow(max(dot(reflect(-sun,nr),v),0.),90.);
      float fr=pow(1.-max(v.y,0.),3.); vec3 c=mix(vec3(.03,.2,.27),vec3(.5,.63,.68),fr)+vec3(1.,.8,.6)*sp*1.6+a*.008;
      vec2 uv=(w.xz+250.)/500.; float inside=step(abs(uv.x-.5),.5)*step(abs(uv.y-.5),.5);
      float depth=mix(10.,.2-(texture2D(land,uv).r*20.-10.),inside);
      float shallow=1.-smoothstep(0.,5.,depth); c=mix(c,vec3(.10,.55,.55),shallow*.75);
      float wob=sin(w.x*.35+t*1.4)*sin(w.z*.31-t*1.1);
      float foam=smoothstep(.9,.1,depth+wob*.35)+smoothstep(.22,.0,abs(depth-1.7-sin(t*.9+wob)*.5))*.55;
      c=mix(c,vec3(.96,.97,.92),clamp(foam,0.,1.)*.8*inside);
      float dist=length(w.xz-cameraPosition.xz); c=mix(c,vec3(.74,.74,.71),smoothstep(200.,650.,dist));
      gl_FragColor=vec4(c,mix(.95,.75,shallow)); }`,
  }), []);
  return <mesh rotation-x={-Math.PI / 2} position-y={0.2} material={mat}><planeGeometry args={[1600, 1600]} /></mesh>;
}

export function terrainGeometry(seg: number) {
  const g = new THREE.PlaneGeometry(500, 500, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = height(x, z); p.setY(i, h);
    const slope = Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4;
    c.set('#3f6b2e').lerp(tmp.set('#8b9a45'), noise(x / 23, z / 23)).lerp(tmp.set('#2f5a36'), noise(x / 61 + 9, z / 61) * 0.6);
    c.lerp(tmp.set('#6f6a62'), THREE.MathUtils.smoothstep(slope, 0.35, 0.75));
    if (h < 2.6) c.lerp(tmp.set('#c9b88c'), THREE.MathUtils.smoothstep(2.6 - h, 0, 1.2));
    c.multiplyScalar(0.9 + noise(x / 3, z / 3) * 0.2); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

/** Sombras de nubes que se arrastran por el suelo: dan escala y movimiento sin una luz más. */
function cloudShade(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.t = clock;
    sh.vertexShader = 'varying vec2 cw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cw = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = `uniform float t; varying vec2 cw;
      float ch(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float cn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+1.),f.x),f.y);}
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q=cw/55.+vec2(t*.07,t*.025); float cl=smoothstep(.45,.72,cn(q)*.65+cn(q*2.3)*.35);
      diffuseColor.rgb*=mix(vec3(1.06,1.03,.98),vec3(.60,.66,.80),cl);`);
  };
  return mat;
}
function Terrain() {
  const g = useMemo(() => terrainGeometry(240), []);
  const mat = useMemo(() => cloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), []);
  return <mesh geometry={g} material={mat} receiveShadow />;
}

function instanced(ref: React.RefObject<THREE.InstancedMesh | null>, items: { p: [number, number, number]; r?: number; s: [number, number, number] }[]) {
  const m = ref.current!; const o = new THREE.Object3D();
  items.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, it.r ?? 0, 0); o.scale.set(...it.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
}

function Grass() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const out: { p: [number, number, number]; r: number; s: [number, number, number] }[] = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    while (out.length < 26000) {
      const x = rnd() * 390 - 195, z = rnd() * 390 - 195, h = height(x, z);
      if (h < 2.8 || noise(x / 17 + 3, z / 17) < 0.42) continue;
      const s = 0.6 + rnd() * 0.9; out.push({ p: [x, h, z], r: rnd() * 6.3, s: [s, s, s] });
    }
    return out;
  }, []);
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.BufferGeometry(); const v: number[] = [];
    for (const [ox, oz, h] of [[-0.35, 0, 0.55], [0.1, 0.25, 0.75], [0.35, -0.2, 0.45]]) v.push(ox - 0.12, 0, oz, ox + 0.12, 0, oz, ox + 0.08, h, oz);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mat = new THREE.MeshStandardMaterial({ color: '#a6c255', side: THREE.DoubleSide, roughness: 1 });
    mat.onBeforeCompile = sh => { sh.uniforms.t = clock; sh.vertexShader = 'uniform float t;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3][0]*.13 + instanceMatrix[3][2]*.11; transformed.x += sin(t*2.+ph)*.28*position.y*position.y;`); };
    return { geo, mat };
  }, []);
  useLayoutEffect(() => instanced(ref, items), [items]);
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} receiveShadow />;
}

function Scenery() {
  const solids = useMemo(buildSolids, []);
  const trees = solids.filter(s => s.type === 'arbol'), rocks = solids.filter(s => s.type === 'roca'), cols = solids.filter(s => s.type === 'columna' && s.r < 3);
  const a = useRef<THREE.InstancedMesh>(null), b = useRef<THREE.InstancedMesh>(null), c = useRef<THREE.InstancedMesh>(null), d = useRef<THREE.InstancedMesh>(null);
  const shown = useRef('');
  /** Los árboles arrasados se dibujan con escala cero; el orden coincide con el de la simulación porque el mapa es determinista. */
  const drawTrees = (down: boolean[]) => {
    instanced(a, trees.map((t, i) => ({ p: [t.x, height(t.x, t.z) + 2 * t.s, t.z], s: down[i] ? [0, 0, 0] : [t.s, t.s, t.s] })));
    instanced(b, trees.flatMap((t, i) => [0, 1, 2].map(k => ({ p: [t.x + Math.sin(k * 2.4) * 0.5, height(t.x, t.z) + (3.8 + k * 1.15) * t.s, t.z] as [number, number, number], r: k + t.x, s: (down[i] ? [0, 0, 0] : [t.s * (2.4 - k * 0.55), t.s * 1.05, t.s * (2.4 - k * 0.55)]) as [number, number, number] }))));
  };
  const downNow = () => world.sim.solids.filter(s => s.type === 'arbol').map(s => s.down !== undefined);
  useFrame(() => {
    const down = downNow(), key = down.map(Number).join('');
    if (key !== shown.current) { shown.current = key; drawTrees(down); }
  });
  useLayoutEffect(() => {
    const down = downNow(); shown.current = down.map(Number).join(''); drawTrees(down);
    instanced(c, rocks.map(t => ({ p: [t.x, height(t.x, t.z) + 0.8 * t.s, t.z], r: t.x, s: [t.s * 2.4, t.s * 2, t.s * 2.2] })));
    instanced(d, cols.map((t, i) => ({ p: [t.x, height(t.x, t.z) + 4 + (i % 3), t.z], r: i, s: [1, 1 + (i % 3) * 0.25, 1] })));
  });
  return <>
    <instancedMesh ref={a} args={[undefined, undefined, trees.length]} castShadow><cylinderGeometry args={[0.35, 0.65, 4.5, 6]} /><meshStandardMaterial color="#5a4536" roughness={1} /></instancedMesh>
    <instancedMesh ref={b} args={[undefined, undefined, trees.length * 3]} castShadow><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#2e5c3a" roughness={0.9} flatShading /></instancedMesh>
    <instancedMesh ref={c} args={[undefined, undefined, rocks.length]} castShadow receiveShadow><dodecahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#7c7770" roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={d} args={[undefined, undefined, cols.length]} castShadow><cylinderGeometry args={[1.2, 1.5, 8, 8]} /><meshStandardMaterial color="#b4ac9c" roughness={0.85} flatShading /></instancedMesh>
  </>;
}

const glow = (c: string, k = 2) => <meshStandardMaterial color={c} emissive={c} emissiveIntensity={k} toneMapped={false} />;
const stone = <meshStandardMaterial color="#a49d90" roughness={0.9} flatShading />;

/** Siluetas lejanas: dan escala sin costar nada de juego. */
function Distant() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => ref.current?.children.forEach((c, i) => { c.position.y = c.userData.y + Math.sin(clock.value * 0.3 + i) * 2; }));
  return <>
    <group ref={ref}>{[[-260, 70, 150], [230, 95, 210], [90, 120, 340], [-180, 105, -270], [300, 60, -90], [-340, 80, -40]].map((p, i) =>
      <group key={i} position={p as [number, number, number]} userData={{ y: p[1] }}>
        {[[0, -14, 0, 20, 24], [9, -22, 5, 11, 17], [-10, -18, -6, 12, 14], [2, -36, -2, 7, 12]].map(([x, y, z, r, h], k) =>
          <mesh key={k} position={[x, y, z]} scale={[r, h, r * 0.85]} rotation={[0.2 * k, i + k, 0.15]}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#706d68" flatShading roughness={1} /></mesh>)}
        <mesh position-y={1} scale={[23, 5, 21]} rotation-y={i}><dodecahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#5f8a48" flatShading /></mesh>
        <mesh position-y={17}><boxGeometry args={[4, 24, 4]} />{stone}</mesh>
        <mesh position-y={17}><boxGeometry args={[4.3, 1, 4.3]} />{glow('#5ff2d6', 1.6)}</mesh>
      </group>)}</group>
    {[[-120, -105, 0.9], [150, 120, -0.7], [-20, 178, 0]].map(([x, z, r], i) => <group key={i} position={[x, height(x, z), z]} rotation-y={r}>
      <mesh position-y={8} rotation-z={0.12} castShadow><torusGeometry args={[17, 2.4, 6, 28, Math.PI * (0.8 + i * 0.1)]} />{stone}</mesh>
      <mesh position={[0, 8, 0]} rotation-z={0.12}><torusGeometry args={[17, 0.25, 4, 40, Math.PI * (0.8 + i * 0.1)]} /><meshStandardMaterial color="#5ff2d6" emissive="#5ff2d6" emissiveIntensity={1.2} /></mesh>
    </group>)}
  </>;
}

function Tower() {
  const restored = useGame(s => s.restored), screen = useGame(s => s.screen);
  const all = restored.every(Boolean) || screen === 'ending';
  const ring = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (ring.current) { ring.current.rotation.y += dt * (all ? 1 : 0.15); ring.current.position.y = 36 + Math.sin(clock.value) * 0.8; } });
  const y = height(0, 0);
  return <group position={[0, y, 0]}>
    <mesh position-y={14} castShadow><cylinderGeometry args={[2.2, 4.5, 28, 8]} />{stone}</mesh>
    {[0, 1, 2].map(i => <mesh key={i} position-y={7 + i * 7.5}><cylinderGeometry args={[3.95 - i * 0.65, 4.07 - i * 0.65, 0.7, 8]} />{restored[i] || screen === 'ending' ? glow(TIERS[i + 1].color) : <meshStandardMaterial color="#35414a" />}</mesh>)}
    <group ref={ring}><mesh><octahedronGeometry args={[3.2]} />{all ? glow('#ffe9a8', 3) : <meshStandardMaterial color="#47545c" metalness={0.6} roughness={0.3} />}</mesh>
      <mesh rotation-x={Math.PI / 2}><torusGeometry args={[6, 0.4, 6, 32]} />{all ? glow('#ffe9a8') : stone}</mesh></group>
    {all && <mesh position-y={240}><cylinderGeometry args={[1.6, 2.6, 420, 16, 1, true]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>}
  </group>;
}

function Shrines() {
  const restored = useGame(s => s.restored), screen = useGame(s => s.screen);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const beams = useRef<(THREE.Mesh | null)[]>([]);
  // La columna se desvanece de cerca: sirve para orientarse de lejos y no debe lavar la pantalla al atravesarla.
  useFrame(({ camera }) => beams.current.forEach((m, i) => { if (m) (m.material as THREE.MeshBasicMaterial).opacity = (m.userData.base as number) * THREE.MathUtils.smoothstep(Math.hypot(camera.position.x - SHRINES[i].x, camera.position.z - SHRINES[i].z), 8, 45); }));
  useFrame(() => rings.current.forEach((m, i) => { if (m) { m.rotation.z = clock.value * (0.5 + i * 0.2); const on = world.sim.trial?.id === i + 1; m.scale.setScalar(on ? 1.25 + Math.sin(clock.value * 6) * 0.05 : 1); } }));
  return <>{SHRINES.map((s, i) => {
    const done = restored[i] || screen === 'ending', color = done ? '#ffe9a8' : TIERS[i + 1].color;
    return <group key={s.id} position={[s.x, height(s.x, s.z), s.z]}>
      <mesh position-y={0.12} receiveShadow><cylinderGeometry args={[7, 7.6, 0.3, 32]} />{stone}</mesh>
      <mesh ref={m => { rings.current[i] = m; }} rotation-x={-Math.PI / 2} position-y={0.42}><ringGeometry args={[5.2, 6, 6, 1]} />{glow(color)}</mesh>
      <mesh position-y={11}><octahedronGeometry args={[1.6]} />{glow(color)}</mesh>
      <mesh ref={m => { beams.current[i] = m; }} userData={{ base: done ? 0.45 : 0.2 }} position-y={50}><cylinderGeometry args={[0.7, 1.4, 90, 12, 1, true]} /><meshBasicMaterial color={color} transparent opacity={done ? 0.45 : 0.2} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>;
  })}</>;
}

/** La pista de un aro: una cinta con dos bordes de luz, muestreada con la misma función que usa la simulación. */
function loopGeometry(L: Loop) {
  const from = -10, total = loopLength(L), n = Math.ceil((total - from) / 0.7), hw = 2.4, sn = Math.sin(L.heading), cs = Math.cos(L.heading);
  const pos: number[] = [], idx: number[] = [], edge: THREE.Vector3[][] = [[], []];
  for (let k = 0; k <= n; k++) {
    const p = loopPoint(L, from + (total - from) * k / n), lift = p.on ? 0 : 0.25;
    const a = new THREE.Vector3(p.x - cs * hw, p.y + lift, p.z + sn * hw), b = new THREE.Vector3(p.x + cs * hw, p.y + lift, p.z - sn * hw);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z); edge[0].push(a); edge[1].push(b);
    if (k < n) { const i = k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strip.setIndex(idx);
  return { strip, edges: edge.map(pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1)), 200, 0.22, 6)) };
}
function Tracks() {
  const pads = useRef<THREE.Group>(null);
  useFrame(() => pads.current?.children.forEach(g => g.children.slice(1).forEach((c, i) => { c.position.z = ((clock.value * 5 + i * 1.8) % 5.4) - 2.7; })));
  const rails = useMemo(() => LOOPS.map(loopGeometry), []);
  return <>
    {rails.map((r, i) => <group key={i}>
      <mesh geometry={r.strip}><meshBasicMaterial color="#5ff2d6" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      {r.edges.map((g, k) => <mesh key={k} geometry={g}><meshStandardMaterial color="#9ff7ff" emissive="#4fd9ee" emissiveIntensity={1.6} toneMapped={false} /></mesh>)}
    </group>)}
    <group ref={pads}>{PADS.map((p, i) => { const col = p.type === 'turbo' ? '#ffb23e' : '#5ff2d6';
      return <group key={i} position={[p.x, height(p.x, p.z) + 0.25, p.z]} rotation-y={p.heading}>
        <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[3.4, p.type === 'turbo' ? 6 : 24]} /><meshStandardMaterial color="#26333b" /></mesh>
        {[0, 1, 2].map(k => <mesh key={k} position-y={0.1} rotation-x={Math.PI / 2}><coneGeometry args={[1.5, 1.2, 3, 1]} />{glow(col, 1.4)}</mesh>)}
      </group>; })}</group>
  </>;
}

/** Un macizo irregular: crestas quebradas y base que se pierde en la bruma (el color va en los vértices). */
function ridgeGeometry(seed: number) {
  const g = new THREE.ConeGeometry(1, 1, 18, 7), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const low = new THREE.Color('#aab4b6'), high = new THREE.Color('#34506e'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = y + 0.5, a = Math.atan2(x, z);
    // El ruido depende de ángulo y altura, no del índice: así las caras vecinas no se abren.
    const k = 0.55 + noise(Math.cos(a) * 2.6 + seed, Math.sin(a) * 2.6 + up * 3.1) * 0.95;
    p.setXYZ(i, x * k, y + (up > 0.99 ? 0 : (noise(a * 3 + seed, up * 7) - 0.5) * 0.17), z * k);
    c.copy(low).lerp(high, THREE.MathUtils.smoothstep(up, 0.08, 0.75)); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
/** Cordilleras lejanas: dos formas instanciadas dan toda la profundidad en dos llamadas de dibujo. */
function Horizon() {
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const { geos, sets } = useMemo(() => ({
    geos: [ridgeGeometry(3), ridgeGeometry(11)],
    sets: [0, 1].map(k => Array.from({ length: 15 }, (_, n) => {
      const i = n * 2 + k, a = i / 30 * Math.PI * 2 + noise(i, 3) * 0.3, r = 440 + noise(i * 1.7, 9) * 130, h = 22 + noise(i * 2.3, 1) ** 2 * 120, w = 55 + noise(i, 7) * 60;
      return { p: [Math.sin(a) * r, h * 0.45 - 4, Math.cos(a) * r] as [number, number, number], r: i * 2.1, s: [w, h, w * 0.55] as [number, number, number] };
    })),
  }), []);
  useLayoutEffect(() => refs.forEach((r, k) => instanced(r, sets[k])), [sets]);
  return <>{geos.map((g, k) => <instancedMesh key={k} ref={refs[k]} args={[g, undefined, 15]}><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>)}</>;
}
/** Motas de luz alrededor del buggy: a alta velocidad marcan cuánto te movés. */
function Motes() {
  const ref = useRef<THREE.Points>(null), N = 420, SPAN = 90;
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(), v = new Float32Array(N * 3); for (let i = 0; i < N; i++) v.set([Math.random() * SPAN, Math.random() * 18, Math.random() * SPAN], i * 3); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); return g; }, []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  useFrame(() => {
    const c = world.sim.car, p = geo.attributes.position as THREE.BufferAttribute, wrap = (v: number) => ((v % SPAN) + SPAN) % SPAN - SPAN / 2;
    for (let i = 0; i < N; i++) p.setXYZ(i, c.x + wrap(base[i * 3] + clock.value * 0.8 - c.x), c.y + 0.5 + (base[i * 3 + 1] + clock.value * 0.35) % 18, c.z + wrap(base[i * 3 + 2] - c.z));
    p.needsUpdate = true;
  });
  return <points ref={ref} geometry={geo} frustumCulled={false}><pointsMaterial color="#fff0b8" size={0.22} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}

export function Environment() {
  useFrame((_, dt) => { clock.value += dt; });
  return <>
    <fog attach="fog" args={['#bdc2bd', 120, 620]} />
    <hemisphereLight args={['#b4d6ff', '#8a6f48', 1.55]} />
    <Sky /><Ocean /><Horizon /><Motes /><Terrain /><Grass /><Scenery /><Distant /><Tower /><Shrines /><Tracks />
  </>;
}
