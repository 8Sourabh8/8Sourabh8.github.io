// A gear pump you can turn, open and cut. Geometry is a true involute gear pair.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const PI = Math.PI, N = 12, M = 0.25, PA = 25 * PI / 180;
const RP = M * N / 2, RA = RP + M, RR = RP - 1.22 * M, RB = RP * Math.cos(PA), BORE = 1.785;
const HW = 2.6, HH = 3.85, CH = 0.6, ZW = 0.65, OX = 5.6;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const inv = a => Math.tan(a) - a;
const std = (color, roughness, metalness, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

export function startPump(box, { still = false, onPart = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: still });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200), root = new THREE.Group();
  scene.add(root);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight('#fff6ea', 2.4);
  key.position.set(2, 20, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006;
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 45 });
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.9); fill.position.set(-9, 5, 6);
  scene.add(key, fill, new THREE.HemisphereLight('#ffffff', '#c9a400', 0.5));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.26 }));
  ground.rotation.x = -PI / 2; ground.position.y = -HH - 0.46; ground.receiveShadow = true; scene.add(ground);

  const BLUE = std('#1a4fc4', 0.42, 0.2), STEEL = std('#cdd3da', 0.28, 0.72), BRASS = std('#e0a82f', 0.3, 0.68), DARK = std('#22272e', 0.45, 0.55), PLATE = std('#aeb7c2', 0.36, 0.7);
  const FACE = std('#ccd3db', 0.4, 0.6), plain = new THREE.Color('#ccd3db'), cutRed = new THREE.Color('#b81a12');
  const RED = std('#b81a12', 0.6, 0);
  const put = (geo, mat, x, y, z, parent, part) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (part) m.userData.part = part; parent.add(m); return m;
  };
  const cyl = (r, l, seg = 40) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateX(PI / 2); return g; };
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });

  // ---- gears
  function gear(mat, part) {
    const s = new THREE.Shape(), half = PI / (2 * N) + inv(PA) - 0.03 / RP / 2; let first = true;
    const pt = (r, a) => { s[first ? 'moveTo' : 'lineTo'](r * Math.cos(a), r * Math.sin(a)); first = false; };
    for (let k = 0; k < N; k++) {
      const c = 2 * PI * k / N, rs = [...Array(8)].map((_, i) => lerp(Math.max(RB, RR), RA, i / 7)), an = rs.map(r => half - inv(Math.acos(Math.min(1, RB / r))));
      pt(RR, c - half - 0.02); rs.forEach((r, i) => pt(r, c - an[i])); for (let i = 7; i >= 0; i--) pt(rs[i], c + an[i]); pt(RR, c + half + 0.02);
    }
    const g = new THREE.Group(), body = extrude(s, ZW * 2 - 0.02); put(body, mat, 0, 0, -ZW + 0.01, g, part); put(cyl(0.5, 1.9), STEEL, 0, 0, 0, g, part);
    return g;
  }
  // ---- housing: two C shapes around the figure-8 bore, a back plate and a front cover
  const ax = Math.sqrt(BORE ** 2 - (RP - CH) ** 2), A0 = Math.atan2(CH - RP, -ax) + 2 * PI, A1 = Math.atan2(CH - RP, ax);
  function cShape(q) {
    const s = new THREE.Shape(), r = 0.75; s.moveTo(-HW, CH * q); s.lineTo(-ax, CH * q);
    for (let i = 0; i <= 60; i++) { const a = lerp(A0, A1, i / 60); s.lineTo(Math.cos(a) * BORE, (RP + Math.sin(a) * BORE) * q); }
    s.lineTo(HW, CH * q);
    for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; s.lineTo(HW - r + Math.cos(a) * r, (HH - r + Math.sin(a) * r) * q); }
    for (let i = 0; i <= 10; i++) { const a = PI / 2 + i / 10 * PI / 2; s.lineTo(-HW + r + Math.cos(a) * r, (HH - r + Math.sin(a) * r) * q); }
    return s;
  }
  const plate = new THREE.Shape(); { const a = HW, b = HH, r = 0.75; plate.moveTo(-a + r, -b); plate.lineTo(a - r, -b); plate.absarc(a - r, -b + r, r, -PI / 2, 0); plate.lineTo(a, b - r); plate.absarc(a - r, b - r, r, 0, PI / 2); plate.lineTo(-a + r, b); plate.absarc(-a + r, b - r, r, PI / 2, PI); plate.lineTo(-a, -b + r); plate.absarc(-a + r, -b + r, r, PI, PI * 1.5); }
  put(extrude(cShape(1), ZW * 2), [FACE, BLUE], 0, 0, -ZW, root, 'housing'); put(extrude(cShape(-1), ZW * 2), [FACE, BLUE], 0, 0, -ZW, root, 'housing');
  put(extrude(plate, 0.6), BLUE, 0, 0, -ZW - 0.6, root, 'housing');
  for (const x of [-1.7, 1.7]) put(new THREE.BoxGeometry(1.3, 0.5, 2.3), DARK, x, -HH - 0.2, -0.2, root, 'housing');

  const cover = new THREE.Group(); root.add(cover);
  put(extrude(plate, 0.55), [PLATE, BLUE], 0, 0, 0, cover, 'cover');
  const boss = new THREE.CylinderGeometry(0.95, 1.08, 0.4, 44); boss.rotateX(PI / 2); put(boss, PLATE, 0, RP, 0.74, cover, 'cover');
  put(new THREE.TorusGeometry(0.58, 0.07, 10, 40), std('#15181d', 0.7, 0), 0, RP, 0.95, cover, 'seal');
  const bolts = [];
  for (const x of [-1.95, 1.95]) for (const y of [-3.15, 0, 3.15]) {
    const b = new THREE.Group(); b.position.set(x, y, 0.55); cover.add(b); bolts.push(b);
    put(cyl(0.36, 0.07, 28), STEEL, 0, 0, 0.035, b, 'bolts'); put(cyl(0.28, 0.26, 6), DARK, 0, 0, 0.2, b, 'bolts'); put(cyl(0.13, 1.5, 16), STEEL, 0, 0, -0.7, b, 'bolts');
  }
  const gearA = gear(STEEL, 'drive'), gearB = gear(BRASS, 'driven'); gearA.position.y = RP; gearB.position.y = -RP; root.add(gearA, gearB);
  const shaft = new THREE.Group(); shaft.position.y = RP; root.add(shaft); put(cyl(0.42, 2.4), STEEL, 0, 0, 1.9, shaft, 'shaft'); put(new THREE.BoxGeometry(0.18, 0.2, 1.1), BRASS, 0, 0.42, 2.4, shaft, 'shaft');

  // ---- pipes: whole, and cut in half
  const whole = new THREE.Group(), halves = new THREE.Group(); root.add(whole, halves);
  const side = (r, l, a0 = 0, a1 = 2 * PI) => { const g = new THREE.CylinderGeometry(r, r, l, 40, 1, a1 < 6, a0, a1); g.rotateZ(PI / 2); return g; };
  for (const q of [-1, 1]) {
    const p = q < 0 ? 'inlet' : 'outlet', two = m => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
    put(side(0.74, 2.6), PLATE, q * 4.2, 0, 0, whole, p); put(side(1.1, 0.4), DARK, q * 2.82, 0, 0, whole, p); put(side(0.95, 0.3), DARK, q * 5.4, 0, 0, whole, p);
    put(side(0.74, 3, PI / 2, PI), two(PLATE), q * (HW + 1.5), 0, 0, halves, p); put(side(1.1, 0.4, PI / 2, PI), two(DARK), q * 2.82, 0, 0, halves, p);
    for (const y of [-1, 1]) { put(new THREE.BoxGeometry(3, 0.13, 0.06), RED, q * (HW + 1.5), y * 0.69, 0, halves, p); put(new THREE.BoxGeometry(0.4, 0.42, 0.07), RED, q * 2.82, y * 0.89, 0, halves, p); }
  }

  // ---- oil: blue at the inlet, orange at the outlet
  const cv = document.createElement('canvas'); cv.width = 1120; cv.height = 720; const cx = cv.getContext('2d'), img = cx.createImageData(1120, 720);
  for (let j = 0; j < 720; j++) for (let i = 0; i < 1120; i++) {
    const X = (i / 1120 - 0.5) * 2 * OX, Y = (0.5 - j / 720) * 2 * OX * 720 / 1120;
    if (!(Math.hypot(X, Math.abs(Y) - RP) < BORE || (Math.abs(Y) < CH && Math.abs(X) > 0.9))) continue;
    let k = Math.abs(Y) < RP * 0.62 ? clamp((X + 0.12) / 0.24) : clamp((X + 1.5) / 3); k = k * k * (3 - 2 * k);
    img.data.set([lerp(8, 240, k), lerp(84, 92, k), lerp(225, 0, k), 255], (j * 1120 + i) * 4);
  }
  cx.putImageData(img, 0, 0); const oilMap = new THREE.CanvasTexture(cv); oilMap.colorSpace = THREE.SRGBColorSpace;
  const wet = new THREE.Group(); root.add(wet);
  const oil = put(new THREE.PlaneGeometry(OX * 2, OX * 2 * 720 / 1120), std('#ffffff', 0.2, 0, { map: oilMap, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: oilMap, emissiveIntensity: 0.3 }), 0, 0, 0.22, wet); oil.castShadow = false;
  const PIPE = 80, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), std('#ffffff', 0.15, 0), PIPE + N * 6); drops.frustumCulled = false; wet.add(drops);
  const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
  const seed = [...Array(PIPE)].map((_, i) => [rnd(i), rnd(i + 500) * 2 - 1, rnd(i + 900), i % 2]);
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), tint = new THREE.Color(), c0 = new THREE.Color('#d6eaff'), c1 = new THREE.Color('#ffe6c4');
  function moveDrops(angle, run) {
    let n = 0;
    const drop = (x, y, z, s, k) => { mat4.compose(pos.set(x, y, z), quat, size.setScalar(Math.max(s, 1e-4))); drops.setMatrixAt(n, mat4); drops.setColorAt(n++, tint.copy(c0).lerp(c1, k)); };
    for (const [a, b, z, right] of seed) { const u = (a + run) % 1, x = right ? lerp(1.25, OX, u) : lerp(-OX, -1.25, u); drop(x, b * CH * 0.84, 0.27 + z * 0.28, 0.058 * Math.min(1, u * 7, (1 - u) * 7), right); }
    for (const q of [1, -1]) for (let j = 0; j < N; j++) {
      let a = -PI / 2 - angle + (j + 0.5) * 2 * PI / N; a = ((a % (2 * PI)) + 2 * PI) % (2 * PI); if (a > PI * 1.5) a -= 2 * PI;
      const p = (A0 - a) / (A0 - A1), v = clamp(p / 0.05) * clamp((1 - p) / 0.05);
      [[-0.05, 0.1], [0.055, 0.06], [0, -0.1]].forEach(([d, r]) => drop(Math.cos(a + d) * (RP + r), (RP + Math.sin(a + d) * (RP + r)) * q, 0.42, 0.064 * v, clamp((Math.cos(a) * RP + 1.5) / 3)));
    }
    drops.instanceMatrix.needsUpdate = drops.instanceColor.needsUpdate = true;
  }

  // ---- state
  const S = { mode: 'closed', open: 0, cut: 0, yaw: -0.5, pitch: 0.16, speed: 1, auto: true, angle: 0.3, run: 0 };
  const VIEW = { closed: [-0.5, 0.16, 12.6, 9.6, 0.6], open: [0.92, 0.2, 16.6, 10.8, 3.6], cut: [-0.1, 0.06, 12.0, 9.4, 0] };
  let goal = null, W = 0, H = 0, view = [...VIEW.closed];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; if (reduce) { S.speed = 0; S.auto = false; }
  const lit = std('#ff2d1f', 0.45, 0.1, { emissive: '#ff2d1f', emissiveIntensity: 0.55 }), own = new Map();
  root.traverse(o => { if (o.isMesh && o.userData.part) own.set(o, o.material); });
  const api = {
    highlight(part) { for (const [o, m] of own) o.material = o.userData.part === part ? (Array.isArray(m) ? m.map(() => lit) : lit) : m; },
    face(yaw, pitch) { goal = [yaw, pitch]; S.auto = false; },
    set(mode) { S.mode = mode; goal = VIEW[mode]; S.auto = !reduce && mode !== 'cut'; }, speed(v) { S.speed = v; },
    labels: { open: [['Cover', 1.2, 3.5, 6.0], ['Driving gear', 0.6, RP + 1.5, 3.0], ['Driven gear', 0.9, -RP - 1.2, 3.0], ['Housing', 2.6, 3.3, -0.4]], cut: [['Oil in', -3.9, 0.95, 0.2], ['Oil out', 3.9, 0.95, 0.2]], closed: [] },
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(root.matrixWorld).project(camera); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; }, state: S, draw, resize, renderer
  };
  function resize() { W = box.clientWidth; H = box.clientHeight; if (!W || !H) return; renderer.setPixelRatio(still ? 1 : Math.min(2, devicePixelRatio)); renderer.setSize(W, H); renderer.domElement.style.cssText += ';width:100%;height:100%'; camera.aspect = W / H; }
  function draw(dt) {
    const e = 1 - Math.exp(-dt * 4.2);
    S.open = lerp(S.open, S.mode === 'open' ? 1 : 0, e); S.cut = lerp(S.cut, S.mode === 'cut' ? 1 : 0, e * 1.3 > 1 ? 1 : e * 1.3);
    if (goal) { S.yaw = lerp(S.yaw, goal[0], e); S.pitch = lerp(S.pitch, goal[1], e); if (Math.abs(S.yaw - goal[0]) < 0.004) goal = null; } else if (S.auto) S.yaw += Math.sin(performance.now() / 2600) * dt * 0.09;
    view = view.map((v, i) => lerp(v, VIEW[S.mode][i], e));
    S.angle += dt * S.speed * 0.9; S.run += dt * S.speed * 0.3;
    gearA.rotation.z = -PI / 2 - S.angle; gearB.rotation.z = PI / 2 + PI / N + S.angle; shaft.rotation.z = -S.angle;
    const z = S.open * 2.35, away = clamp(S.cut * 1.6), cutNow = S.cut > 0.45;
    gearA.position.z = gearB.position.z = z; shaft.position.z = z; cover.position.z = ZW + S.open * 5 + away * 7; bolts.forEach(b => (b.position.z = 0.55 + S.open * 2.1));
    cover.visible = away < 0.97; shaft.visible = S.cut < 0.5; whole.visible = !cutNow; halves.visible = cutNow; wet.visible = S.cut > 0.3;
    FACE.color.copy(plain).lerp(cutRed, clamp((S.cut - 0.3) * 2)); FACE.metalness = lerp(0.6, 0, S.cut); key.intensity = lerp(2.4, 1.75, S.cut);
    if (wet.visible) moveDrops(S.angle, S.run);
    const t = Math.tan(camera.fov * PI / 360), dist = Math.max(view[3] / 2 / t, view[2] / 2 / t / camera.aspect), look = new THREE.Vector3(0, -0.25, view[4] * 0.45);
    camera.position.set(look.x + dist * Math.sin(S.yaw) * Math.cos(S.pitch), look.y + dist * Math.sin(S.pitch), look.z + dist * Math.cos(S.yaw) * Math.cos(S.pitch)); camera.lookAt(look); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  // ---- drag to turn, tap for a name
  const el = renderer.domElement, ray = new THREE.Raycaster(); let down = null;
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, far: 0 }; S.auto = false; goal = null; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy)); S.yaw = down.yaw - dx * 0.008; S.pitch = clamp(down.pitch + dy * 0.006, -0.25, 1.1); });
  const up = e => { if (down && down.far < 6 && e.type === 'pointerup') { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); const hit = ray.intersectObjects(root.children, true).find(h => { let o = h.object; for (; o; o = o.parent) if (!o.visible) return false; return h.object.userData.part; }); onPart(hit ? hit.object.userData.part : null); } down = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  resize();
  if (!still) {
    const sizer = new ResizeObserver(resize); sizer.observe(box);
    let seen = true, last = performance.now(); const watcher = new IntersectionObserver(r => (seen = r[0].isIntersecting)); watcher.observe(box);
    (function loop(now = performance.now()) { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (seen && !document.hidden) { draw(dt); api.after?.(); } })();
  }
  return api;
}
