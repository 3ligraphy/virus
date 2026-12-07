// The 3D maquette city: board, buildings, 400 residents as instanced capsules,
// infection halos, hospital ward beds and a protective dome.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BEDS, HOUSES, N, type City } from './core';

const COL = {
  ok: new THREE.Color('#3ee08f'),
  vac: new THREE.Color('#4fb3ff'),
  inf: new THREE.Color('#ff5468'),
  wait: new THREE.Color('#ffb547'),
  rec: new THREE.Color('#b8c2d6'),
};

/** Bed positions in the ward in front of the hospital (two rows of six). */
export const WARD: [number, number][] = Array.from({ length: BEDS }, (_, b) => [15 + (b % 6) * 2.8, -14 + Math.floor(b / 6) * 2.4]);

function sign(text: string, bg: string, fg: string, w = 256, h = 96) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill();
  g.fillStyle = fg; g.font = `600 ${Math.round(h * 0.46)}px "Readex Pro", "IBM Plex Sans Arabic", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function kuwaitFlag() {
  const c = document.createElement('canvas');
  c.width = 240; c.height = 120;
  const g = c.getContext('2d')!;
  const bands = ['#007a3d', '#ffffff', '#ce1126'];
  bands.forEach((b, i) => { g.fillStyle = b; g.fillRect(0, i * 40, 240, 40); });
  // black trapezoid at the hoist (left) side
  g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 40); g.lineTo(60, 80); g.lineTo(0, 120); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra });

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

function edges(mesh: THREE.Mesh, color = '#7fe7ff', opacity = 0.35) {
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  e.position.copy(mesh.position); e.rotation.copy(mesh.rotation);
  return e;
}

function gableRoof(w: number, d: number, h: number, color: string) {
  // a prism: triangle in the x/y plane extruded along z
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - 0.4, 0); s.lineTo(w / 2 + 0.4, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.8, bevelEnabled: false });
  g.translate(0, 0, -(d + 0.8) / 2);
  const m = new THREE.Mesh(g, std(color, { roughness: 0.6 }));
  m.castShadow = true;
  return m;
}

function building(group: THREE.Group, o: { x: number; z: number; w: number; d: number; h: number; wall: string; roof: string; label?: THREE.Texture; labelW?: number; flat?: boolean }) {
  const body = box(o.w, o.h, o.d, std(o.wall), o.x, o.h / 2, o.z);
  group.add(body, edges(body));
  if (o.flat) {
    const top = box(o.w + 0.6, 0.6, o.d + 0.6, std(o.roof), o.x, o.h + 0.3, o.z);
    group.add(top);
  } else {
    const roof = gableRoof(o.w, o.d, o.h * 0.55, o.roof);
    roof.position.set(o.x, o.h, o.z);
    group.add(roof);
  }
  // windows on the front (+z) face
  const win = std('#cfeeff', { emissive: '#4fb3ff', emissiveIntensity: 0.35 });
  const cols = Math.max(1, Math.floor(o.w / 3));
  for (let c = 0; c < cols; c++) {
    const wx = o.x - o.w / 2 + (c + 0.5) * (o.w / cols);
    group.add(box(1.1, 1.1, 0.12, win, wx, o.h * 0.62, o.z + o.d / 2 + 0.05));
  }
  // door
  group.add(box(1.4, 2.2, 0.14, std('#3b2a20'), o.x, 1.1, o.z + o.d / 2 + 0.07));
  if (o.label) {
    const lw = o.labelW ?? 7;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(lw, lw * 0.375), new THREE.MeshBasicMaterial({ map: o.label, transparent: true }));
    p.position.set(o.x, o.h * 0.9 + (o.flat ? 0.4 : 0), o.z + o.d / 2 + 0.12);
    group.add(p);
  }
  return body;
}

export interface CityScene {
  update(city: City, time: number): void;
  setShield(strength: number): void;
  resize(): void;
  render(): void;
  dispose(): void;
  controls: OrbitControls;
}

export function createScene(host: HTMLElement, reduced: boolean): CityScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'مدينة ثلاثية الأبعاد فيها 400 ساكن يتحركون');
  renderer.domElement.setAttribute('role', 'img');

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#071318', 120, 260);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
  camera.position.set(-62, 70, 86);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 2, 0);
  controls.minDistance = 40;
  controls.maxDistance = 190;
  controls.maxPolarAngle = 1.32;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  // light
  scene.add(new THREE.HemisphereLight('#bfefff', '#0b2a2a', 1.3));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
  sun.position.set(-50, 80, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 10, far: 220 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#4fb3ff', 0.8);
  rim.position.set(60, 30, -60);
  scene.add(rim);

  const city = new THREE.Group();
  scene.add(city);

  // floor grid far below the board
  const grid = new THREE.GridHelper(400, 80, '#1f5563', '#123139');
  grid.position.y = -6;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.55;
  scene.add(grid);

  // board: 80 x 60 like the 60 x 80 cm foam board, with a green rim
  const base = box(84, 5, 64, std('#1f7a3c'), 0, -2.5, 0);
  city.add(base, edges(base, '#3ee08f', 0.5));
  const top = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), std('#16323a', { roughness: 0.95 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.01; top.receiveShadow = true;
  city.add(top);

  // neighbourhood zones (pink and blue like the maquette) and a park
  const zone = (x: number, z: number, w: number, d: number, color: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std(color, { roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.receiveShadow = true; city.add(m);
  };
  zone(-20, 16, 36, 24, '#3a2730');
  zone(20, 16, 36, 24, '#1c3550');
  zone(-12, 4, 12, 8, '#1f5b3a');

  // roads with dashed glowing centre lines
  const road = std('#0c1418', { roughness: 0.9 });
  const rx = new THREE.Mesh(new THREE.PlaneGeometry(80, 4), road); rx.rotation.x = -Math.PI / 2; rx.position.set(0, 0.03, -6); rx.receiveShadow = true;
  const rz = new THREE.Mesh(new THREE.PlaneGeometry(4, 60), road); rz.rotation.x = -Math.PI / 2; rz.position.set(0, 0.035, 0); rz.receiveShadow = true;
  city.add(rx, rz);
  const dash = new THREE.MeshBasicMaterial({ color: '#7fe7ff' });
  for (let i = -38; i < 40; i += 5) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.25), dash); d.rotation.x = -Math.PI / 2; d.position.set(i, 0.05, -6); city.add(d); }
  for (let i = -28; i < 30; i += 5) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.2), dash); d.rotation.x = -Math.PI / 2; d.position.set(0, 0.06, i); city.add(d); }

  // buildings
  building(city, { x: -24, z: -20, w: 16, d: 9, h: 8, wall: '#f2c94c', roof: '#d9534f', label: sign('مدرسة', '#0b2a3a', '#ffffff'), labelW: 6 });
  const hosp = building(city, { x: 22, z: -21, w: 17, d: 9, h: 9, wall: '#f4f7f8', roof: '#c9d6db', flat: true, label: sign('مستشفى', '#ffffff', '#d7263d'), labelW: 6.5 });
  void hosp;
  // red cross on the hospital roof
  const cross = std('#ff3b4f', { emissive: '#ff3b4f', emissiveIntensity: 0.6 });
  city.add(box(4, 0.3, 1.2, cross, 22, 9.8, -21), box(1.2, 0.3, 4, cross, 22, 9.8, -21));
  // market with a striped awning
  building(city, { x: -35, z: 6, w: 8, d: 8, h: 5.5, wall: '#c8a27a', roof: '#8d6a4b', flat: true, label: sign('سوق', '#2b1d12', '#ffd27a'), labelW: 4.5 });
  for (let i = 0; i < 6; i++) {
    const a = box(1.33, 0.25, 2.2, std(i % 2 ? '#ffffff' : '#e8424f'), -38.33 + i * 1.33, 4.1, 11.1);
    a.rotation.x = 0.35; city.add(a);
  }
  // houses
  const roofs = ['#d9534f', '#e07a3f', '#c0392b', '#d35400'];
  HOUSES.forEach(([x, z], i) => building(city, { x, z: z + 1.5, w: 5, d: 5, h: 4, wall: i % 2 ? '#e9dcc8' : '#f3e7d3', roof: roofs[i % roofs.length] }));
  // park trees
  const leaf = std('#2fae66'), trunk = std('#5b3b25');
  [[-16, 2], [-9, 6], [-13, 7], [-8, 1.5]].forEach(([x, z]) => {
    city.add(box(0.4, 1.4, 0.4, trunk, x, 0.7, z));
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 7), leaf); c.position.set(x, 2.9, z); c.castShadow = true; city.add(c);
  });
  // Kuwait flag next to the school
  city.add(box(0.25, 10, 0.25, std('#cfd8dc', { metalness: 0.6, roughness: 0.3 }), -12.5, 5, -18));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshStandardMaterial({ map: kuwaitFlag(), side: THREE.DoubleSide }));
  flag.position.set(-10.4, 8.8, -18); city.add(flag);

  // hospital ward beds
  const bedGeo = new THREE.BoxGeometry(2.2, 0.3, 1.6);
  const bedMat = std('#ffffff', { emissive: '#ffb547', emissiveIntensity: 0.15 });
  WARD.forEach(([x, z]) => { const b = new THREE.Mesh(bedGeo, bedMat); b.position.set(x, 0.15, z); b.receiveShadow = true; city.add(b); });

  // residents
  const capsule = new THREE.CapsuleGeometry(0.36, 0.7, 4, 10);
  capsule.translate(0, 0.71, 0);
  const people = new THREE.InstancedMesh(capsule, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 }), N);
  people.castShadow = true;
  people.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < N; i++) people.setColorAt(i, COL.ok);
  city.add(people);

  // infection halos
  const halo = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.75, 1.25, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ff5468', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    N,
  );
  halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  city.add(halo);

  // protective dome
  const domeGeo = new THREE.SphereGeometry(58, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ color: '#4fb3ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  const domeWire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(58, 24, 9, 0, Math.PI * 2, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: '#7fd3ff', transparent: true, opacity: 0 }));
  dome.scale.y = domeWire.scale.y = 0.62;
  scene.add(dome, domeWire);
  let shieldTarget = 0, shieldNow = 0;

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), hs = new THREE.Vector3();

  function update(c: City, time: number) {
    for (let i = 0; i < N; i++) {
      let x = c.x[i], z = c.z[i];
      if (c.hosp[i] === 1 && c.bed[i] >= 0) { [x, z] = WARD[c.bed[i]]; }
      const moving = c.dw[i] === 0 && c.hosp[i] !== 1;
      const bob = moving && !reduced ? Math.abs(Math.sin(time * 9 + i)) * 0.18 : 0;
      pos.set(x, c.hosp[i] === 1 ? 0.3 : bob, z);
      if (c.hosp[i] === 1) { q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); pos.y = 0.75; }
      else q.identity();
      m4.compose(pos, q, one);
      people.setMatrixAt(i, m4);
      const s = c.st[i];
      people.setColorAt(i, s === 1 ? (c.hosp[i] === 2 ? COL.wait : COL.inf) : s === 2 ? COL.rec : c.vac[i] ? COL.vac : COL.ok);
      if (s === 1 && c.hosp[i] !== 1) {
        const k = reduced ? 1 : 0.85 + Math.sin(time * 5 + i) * 0.2;
        hs.set(k, 1, k); pos.set(x, 0.06, z); m4.compose(pos, q.identity(), hs);
      } else { m4.compose(pos.set(0, -50, 0), q.identity(), zero); }
      halo.setMatrixAt(i, m4);
    }
    people.instanceMatrix.needsUpdate = true;
    if (people.instanceColor) people.instanceColor.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    shieldNow += (shieldTarget - shieldNow) * 0.06;
    (dome.material as THREE.MeshBasicMaterial).opacity = shieldNow * 0.12;
    (domeWire.material as THREE.LineBasicMaterial).opacity = shieldNow * 0.4;
    dome.visible = domeWire.visible = shieldNow > 0.01;
    if (!reduced) domeWire.rotation.y = time * 0.03;
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // pull back on narrow screens so the whole board fits
    camera.fov = w < 600 ? 52 : 38;
    camera.updateProjectionMatrix();
  }
  resize();

  return {
    controls,
    update,
    setShield(s) { shieldTarget = s; },
    resize,
    render() { controls.update(); renderer.render(scene, camera); },
    dispose() { controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
