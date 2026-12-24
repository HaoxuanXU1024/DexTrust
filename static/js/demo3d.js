/* DexTrust contact-gate demo: Wuji hand (official URDF meshes), noisy reference, tactile gate and reward trust.
   Schematic: a kinematic grasp, not an RL rollout. Gate rule, f0 and trust values follow the paper. */
import * as THREE from "./vendor/three.module.min.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const root = document.getElementById("demo");
if (root) init().catch((e) => { console.error(e); root.classList.add("demo-failed"); });

async function init() {
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const meta = await fetch("static/demo/demo.json").then((r) => r.json());
  const raw = atob(meta.bin), u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  const bin = u8.buffer;

  /* ---------------- constants from the paper ---------------- */
  const F0 = 0.5;
  const TRUST = [
    ["Wrist position", 1, 0.1, "wrist"], ["Wrist rotation", 1, 0.1, "wrist"],
    ["Object position", 0, 0.1, "obj"], ["Object linear velocity", 0, 1, "obj"], ["Object angular velocity", 0, 0.8, "obj"],
  ];
  const FINGERS = ["right_finger1", "right_finger2", "right_finger3", "right_finger4", "right_finger5"];
  const FNAME = ["Thumb", "Index", "Middle", "Ring", "Little"];
  const PEAK = [1.42, 1.12, 0.96, 0.74, 0.38];            // illustrative fingertip forces (N)
  const T_TOUCH = 0.43, T_CARRY = 0.56;

  /* ---------------- renderer, scene, camera ---------------- */
  const canvas = $("scene3d");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; scene.add(world);   // data are z-up
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4cb, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.45);
  sun.position.set(0.35, 0.9, 0.45); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 6; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.1, far: 3 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe9f2, 0.35); fill.position.set(-0.6, 0.3, -0.4); scene.add(fill);

  const camera = new THREE.PerspectiveCamera(28, 16 / 10, 0.01, 10);
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.45;

  /* ---------------- geometry helpers ---------------- */
  const f32 = (o, n, k) => new Float32Array(bin, o, n * k);
  const idx = (o, n, t) => (t === "u32" ? new Uint32Array(bin, o, n) : new Uint16Array(bin, o, n));
  const rows = (r) => new THREE.Matrix4().set(...r.flat());

  const mats = {
    light: new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 0.34, metalness: 0.0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.38, metalness: 0.1 }),
    ghost: glass(0x5d9ee0, 0x1f5f9e),
  };
  function glass(base, rim) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { base: { value: new THREE.Color(base) }, rim: { value: new THREE.Color(rim) }, k: { value: 1 } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 base; uniform vec3 rim; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float r = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (0.14 + 0.62 * pow(r, 1.7)) * k; gl_FragColor = vec4(mix(base, rim, pow(r, 1.2)), a); }",
    });
  }
  const geos = meta.parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(f32(p.v[0], p.v[1], 3), 3));
    g.setIndex(new THREE.BufferAttribute(idx(p.i[0], p.i[1], p.i[2]), 1));
    g.computeVertexNormals(); return g;
  });
  function makeHand(ghost) {
    return meta.parts.map((p, k) => {
      const m = new THREE.Mesh(geos[k], ghost ? mats.ghost : mats[p.color]);
      m.matrixAutoUpdate = false; m.castShadow = !ghost; m.receiveShadow = !ghost; m.renderOrder = ghost ? 2 : 0;
      world.add(m); return { link: p.link, mesh: m };
    });
  }
  const robot = makeHand(false), ghostHand = makeHand(true);

  // object (textured) and its noisy reference
  const ob = meta.object;
  const og = new THREE.BufferGeometry();
  og.setAttribute("position", new THREE.BufferAttribute(f32(ob.v[0], ob.v[1], 3), 3));
  og.setAttribute("uv", new THREE.BufferAttribute(f32(ob.uv[0], ob.uv[1], 2), 2));
  og.setIndex(new THREE.BufferAttribute(idx(ob.i[0], ob.i[1], ob.i[2]), 1));
  og.computeVertexNormals();
  const tex = await new THREE.TextureLoader().loadAsync("static/demo/object_tex.jpg");
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const objMesh = new THREE.Mesh(og, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
  objMesh.castShadow = true; objMesh.matrixAutoUpdate = false; world.add(objMesh);
  const objGhost = new THREE.Mesh(og, glass(0x5d9ee0, 0x1f5f9e)); objGhost.material.uniforms.k.value = 0.75;
  objGhost.matrixAutoUpdate = false; objGhost.renderOrder = 2; world.add(objGhost);

  const zTable = ob.bounds[0][2];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.position.z = zTable - 0.0005; ground.receiveShadow = true; world.add(ground);
  const discCv = document.createElement("canvas"); discCv.width = discCv.height = 256;
  const dg = discCv.getContext("2d"), grd = dg.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,255,255,0.95)"); grd.addColorStop(0.55, "rgba(255,255,255,0.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grd; dg.fillRect(0, 0, 256, 256);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(discCv), transparent: true, depthWrite: false, toneMapped: false }));
  disc.position.set(0.02, 0.0, zTable - 0.001); disc.renderOrder = -1; world.add(disc);

  /* ---------------- kinematics ---------------- */
  const joints = meta.joints.map((j) => ({ ...j, O: rows(j.T), ax: j.axis ? new THREE.Vector3(...j.axis).normalize() : null }));
  const order = []; const done = new Set([meta.root]);
  while (order.length < joints.length) for (const j of joints) if (!done.has(j.child) && done.has(j.parent)) { order.push(j); done.add(j.child); }
  const _R = new THREE.Matrix4();
  function fk(q, rootM) {
    const T = { [meta.root]: rootM };
    for (const j of order) {
      const M = T[j.parent].clone().multiply(j.O);
      if (j.type === "revolute") {
        let v = j.mimic ? (q[j.mimic[0]] || 0) * j.mimic[1] + j.mimic[2] : q[j.name] || 0;
        v = Math.min(j.hi, Math.max(j.lo, v)); M.multiply(_R.makeRotationAxis(j.ax, v));
      }
      T[j.child] = M;
    }
    return T;
  }
  const qGrasp = meta.grasp.q, Rt = rows(meta.grasp.Rt);
  const qOpen = {}; for (const k in qGrasp) qOpen[k] = k.startsWith("right_finger1_joint1") ? qGrasp[k] * 0.6 : (k.endsWith("joint2") ? qGrasp[k] : -0.05);
  const tipLocal = {}; for (const f of FINGERS) tipLocal[f] = { link: meta.tips[f].link, p: new THREE.Vector3(...meta.tips[f].p) };

  // geometry of the approach: palm at grasp, approach direction, monocular camera placement
  const T0 = fk(qGrasp, Rt);
  const palm = new THREE.Vector3().setFromMatrixPosition(T0["right_palm_link"]);
  const objC = new THREE.Vector3(0, 0, (ob.bounds[0][2] + ob.bounds[1][2]) / 2);
  const away = palm.clone().sub(objC); away.z = 0; away.normalize();
  const side = new THREE.Vector3(0, 0, 1).cross(away).normalize();
  const PRE = away.clone().multiplyScalar(0.15).add(new THREE.Vector3(0, 0, 0.06));
  const CARRY = away.clone().multiplyScalar(-0.03).add(side.clone().multiplyScalar(-0.05)).add(new THREE.Vector3(0, 0, 0.062));
  const VIEW = (window.DEXTRUST_VIEW || [0.3, 1, 0.6, 0.8]);
  const UP = new THREE.Vector3(0, 0, 1);
  const TG = window.DEXTRUST_TARGET || [0.07, 0.04];
  const target = objC.clone().add(new THREE.Vector3(0, 0, TG[1])).add(away.clone().multiplyScalar(TG[0]));
  const viewDir = away.clone().multiplyScalar(VIEW[0]).add(side.clone().multiplyScalar(VIEW[1])).add(UP.clone().multiplyScalar(VIEW[2])).normalize();
  const scrRight = viewDir.clone().cross(UP).normalize().negate();
  // monocular camera off to the upper left of the view, so the viewing ray crosses the scene sideways
  const CP = window.DEXTRUST_CAM || [-0.17, 0.075, 0.04];
  const CAM = target.clone().add(scrRight.clone().multiplyScalar(CP[0])).add(UP.clone().multiplyScalar(CP[1])).add(viewDir.clone().multiplyScalar(CP[2]));
  const VIS = 2;   // depth offset drawn at twice its size so it reads at this scale
  const toThree = (v) => new THREE.Vector3(v.x, v.z, -v.y);
  const homeTarget = toThree(target), homePos = toThree(target.clone().add(viewDir.clone().multiplyScalar(VIEW[3])));
  function resetView() { camera.position.copy(homePos); controls.target.copy(homeTarget); controls.update(); }
  resetView();
  canvas.addEventListener("dblclick", resetView);

  // monocular camera glyph + viewing ray
  const camGlyph = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.034, 0.036), new THREE.MeshStandardMaterial({ color: 0x27323b, roughness: 0.4 }));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.022, 24), new THREE.MeshStandardMaterial({ color: 0x1a2128, roughness: 0.3 }));
  lens.rotation.z = Math.PI / 2; lens.position.x = 0.034; camGlyph.add(body, lens); camGlyph.scale.setScalar(0.7); world.add(camGlyph);
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const ray = new THREE.Line(rayGeo, new THREE.LineDashedMaterial({ color: 0x7d8a95, dashSize: 0.008, gapSize: 0.007, transparent: true, opacity: 0.8 }));
  world.add(ray);

  // fingertip contact markers, approach distance lines, arrows
  const tipDots = FINGERS.map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, roughness: 0.3 }));
    m.renderOrder = 3; m.material.depthTest = false; m.material.transparent = true; world.add(m); return m;
  });
  const distLines = [0, 1, 2].map(() => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: 0xc27a70, dashSize: 0.004, gapSize: 0.004, depthTest: false, transparent: true }));
    l.renderOrder = 3; world.add(l); return l;
  });
  function makeArrow(color, r) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, transparent: true, depthTest: false });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14), mat), head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 18), mat);
    g.add(shaft, head); g.renderOrder = 4; shaft.renderOrder = 4; head.renderOrder = 4; world.add(g);
    g.set = (from, vec) => {
      const L = vec.length(); g.visible = L > 0.004; if (!g.visible) return;
      const hl = Math.min(r * 6, L * 0.5); shaft.scale.set(1, L - hl, 1); shaft.position.set(0, (L - hl) / 2, 0); head.position.set(0, L - hl / 2, 0);
      g.position.copy(from); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.clone().normalize());
    };
    return g;
  }
  const trendArrow = makeArrow(0x2e78a8, 0.0042), frameArrow = makeArrow(0x9aa4ac, 0.0024), biasArrow = makeArrow(0x9a8763, 0.003);
  const forceArrows = FINGERS.map(() => makeArrow(0x2e78a8, 0.0019));
  const ringCv = document.createElement("canvas"); ringCv.width = ringCv.height = 128;
  { const g = ringCv.getContext("2d"); g.strokeStyle = "rgba(46,120,168,1)"; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke(); }
  const ringTex = new THREE.CanvasTexture(ringCv);
  const rings = FINGERS.map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false })); sp.renderOrder = 5; world.add(sp); return sp; });

  /* ---------------- side panel ---------------- */
  const forcesEl = $("forces"), bars = [];
  FNAME.forEach((n) => {
    const d = document.createElement("div"); d.className = "force"; d.innerHTML = '<div class="bar"></div><span>' + n + "</span>";
    forcesEl.appendChild(d); bars.push(d);
  });
  const FMAX = 1.6, BAR_H = 64;
  $("f0-line").style.bottom = 22 + (BAR_H * F0) / FMAX + "px";
  const trustEl = $("trust"), fills = [], vals = [];
  TRUST.forEach((r) => {
    const n = document.createElement("span"); n.className = "name"; n.textContent = r[0];
    const tr = document.createElement("div"); tr.className = "track"; const fi = document.createElement("div"); fi.className = "fill " + r[3]; tr.appendChild(fi);
    const v = document.createElement("span"); v.className = "val";
    trustEl.append(n, tr, v); fills.push(fi); vals.push(v);
  });
  const labels = { cam: $("lbl-cam"), ref: $("lbl-ref"), robot: $("lbl-robot"), trend: $("lbl-trend") };

  /* ---------------- state and timeline ---------------- */
  const state = { t: 0, playing: !reduceMotion, cm: 0.04, dm: 1, bias: true, visible: true };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const wob = (t, s) => Math.sin(t * 21.7 + s) * 0.6 + Math.sin(t * 53.3 + s * 2.1) * 0.4;
  const closure = (t) => smooth(0.3, T_TOUCH + 0.015, t);
  const carry = (t) => smooth(T_CARRY, 0.96, t);
  const forceScale = (t) => smooth(T_TOUCH, T_TOUCH + 0.06, t);
  function forces(t) { const s = forceScale(t), c = carry(t); return PEAK.map((p, i) => (s === 0 ? 0 : Math.max(0, p * s + (c > 0 && c < 1 ? 0.05 * wob(t, i) : 0)))); }
  function gateCond(f) { const o = f.slice(1).sort((a, b) => b - a); return Math.min(f[0], o[1]) >= F0; }
  let T_GATE = 1; for (let i = 0; i <= 2000; i++) if (gateCond(forces(i / 2000))) { T_GATE = i / 2000; break; }
  const T_ON = FINGERS.map((_, k) => { for (let i = 0; i <= 2000; i++) if (forces(i / 2000)[k] >= F0) return i / 2000; return null; });
  $("scrub-pre").style.width = T_GATE * 100 + "%";
  $("gate-tick").style.left = T_GATE * 100 + "%"; $("lbl-contact").style.left = T_GATE * 100 + "%";

  function objMatrix(t) {
    const c = carry(t), m = new THREE.Matrix4().makeRotationZ(0.18 * c);
    m.setPosition(CARRY.clone().multiplyScalar(c)); return m;
  }
  function handRoot(t) {
    const a = smooth(0.0, 0.4, t), lift = Math.sin(a * Math.PI) * 0.05, w = 1 - a;
    const rot = new THREE.Matrix4().makeTranslation(palm.x, palm.y, palm.z)
      .multiply(new THREE.Matrix4().makeRotationAxis(UP, 0.32 * w)).multiply(new THREE.Matrix4().makeRotationAxis(side, -0.18 * w))
      .multiply(new THREE.Matrix4().makeTranslation(-palm.x, -palm.y, -palm.z));
    const m = objMatrix(t).multiply(rot).multiply(Rt.clone());
    const off = PRE.clone().multiplyScalar(w).add(new THREE.Vector3(0, 0, lift));
    return new THREE.Matrix4().makeTranslation(off.x, off.y, off.z).multiply(m);
  }
  const STAG = { right_finger2: 0.0, right_finger3: 0.012, right_finger4: 0.024, right_finger5: 0.036, right_finger1: 0.018 };
  function handQ(t) {
    const q = {};
    for (const k in qGrasp) {
      const f = k.split("_joint")[0], o = STAG[f] || 0;
      let u = smooth(0.29 + o, T_TOUCH + 0.012 + o * 0.4, t); u = u + 0.06 * Math.sin(Math.PI * u) * (1 - u);   // slight overshoot-free ease
      q[k] = qOpen[k] + (qGrasp[k] - qOpen[k]) * u;
    }
    return q;
  }

  // bias estimate b_t (Kalman-style tracking of the slow wrist offset along the ray), integrated over the timeline
  let biasTrack = [];
  function rebuildBias() {
    biasTrack = []; let b = new THREE.Vector3(); const N = 400;
    for (let i = 0; i <= N; i++) {
      const t = i / N, w = new THREE.Vector3().setFromMatrixPosition(handRoot(t));
      const u = w.clone().sub(CAM).normalize(), off = u.multiplyScalar(state.cm * VIS);
      const k = t >= T_GATE ? 0.06 : t > 0.18 ? 0.012 : 0;
      b.add(off.clone().negate().sub(b).multiplyScalar(k)); biasTrack.push({ b: b.clone(), off });
    }
  }
  rebuildBias();

  const _v = new THREE.Vector3();
  function place(hand, T) { for (const h of hand) h.mesh.matrix.copy(T[h.link]); }
  function tipWorld(T, f) { return tipLocal[f].p.clone().applyMatrix4(T[tipLocal[f].link]); }
  function nearestOnObject(p, om) {
    // nearest point on an elliptic cylinder around the bottle axis (in object coordinates)
    const inv = om.clone().invert(), lp = p.clone().applyMatrix4(inv);
    const ax = 0.047, ay = 0.033, ang = Math.atan2(lp.y / ay, lp.x / ax);
    const s = new THREE.Vector3(ax * Math.cos(ang), ay * Math.sin(ang), clamp(lp.z, ob.bounds[0][2] + 0.01, ob.bounds[1][2] - 0.03));
    return s.applyMatrix4(om);
  }
  let lastOpen = null;
  function update() {
    const t = state.t, open = t >= T_GATE, dmAmp = [0, 0.1, 0.22][state.dm], post = smooth(T_GATE, T_GATE + 0.05, t);
    const om = objMatrix(t), hr = handRoot(t), q = handQ(t);
    const T = fk(q, hr); place(robot, T); objMesh.matrix.copy(om);

    // reference: common-mode offset along the viewing ray, finger and object noise (larger after contact)
    const bt = biasTrack[Math.round(t * (biasTrack.length - 1))];
    const ref = new THREE.Matrix4().makeTranslation(bt.off.x, bt.off.y, bt.off.z).multiply(hr);
    const qn = {}; let s = 0; for (const k in q) { qn[k] = q[k] + dmAmp * (0.55 + post) * wob(t * 0.8, ++s * 1.7); }
    const Tg = fk(qn, ref); place(ghostHand, Tg);
    const fr = Math.floor(t * 150), jit = dmAmp * (0.25 + 0.75 * post);
    const og = new THREE.Matrix4().makeRotationZ(jit * 1.1 * (hash(fr + 7) - 0.5)).premultiply(new THREE.Matrix4().makeRotationX(jit * 0.9 * (hash(fr + 3) - 0.5)));
    og.setPosition(jit * 0.06 * (hash(fr) - 0.5), jit * 0.06 * (hash(fr + 9) - 0.5), 0); objGhost.matrix.copy(om.clone().multiply(og));

    // camera glyph and ray through the reference wrist
    const rw = new THREE.Vector3().setFromMatrixPosition(Tg["right_palm_link"]);
    const dir = rw.clone().sub(CAM).normalize();
    camGlyph.position.copy(CAM); camGlyph.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    rayGeo.setFromPoints([CAM.clone().add(dir.clone().multiplyScalar(0.04)), CAM.clone().add(dir.clone().multiplyScalar(0.85))]); ray.computeLineDistances();

    // bias arrow from the reference wrist toward the corrected action base
    if (state.bias && state.cm > 0) biasArrow.set(rw, bt.b.clone()); else biasArrow.visible = false;

    // forces, contact dots, approach distances
    const f = forces(t);
    FINGERS.forEach((fn, i) => {
      const p = tipWorld(T, fn); tipDots[i].position.copy(p);
      // contact force arrow into the object surface and a pulse when the finger first presses
      if (f[i] > 0.04) {
        const ax = new THREE.Vector3(0, 0, p.clone().applyMatrix4(om.clone().invert()).z).applyMatrix4(om);
        const dir = ax.sub(p).normalize(), L = 0.01 + 0.02 * Math.min(f[i], 1.5) / 1.5;
        forceArrows[i].set(p.clone().sub(dir.clone().multiplyScalar(L + 0.004)), dir.multiplyScalar(L));
      } else forceArrows[i].visible = false;
      const dt = T_ON[i] == null ? -1 : t - T_ON[i];
      if (dt >= 0 && dt < 0.07) { const u = dt / 0.07; rings[i].visible = true; rings[i].position.copy(p); rings[i].scale.setScalar(0.01 + 0.045 * u); rings[i].material.opacity = 1 - u; }
      else rings[i].visible = false;
      const on = f[i] >= F0; tipDots[i].material.color.set(on ? 0x2e78a8 : 0xffffff); tipDots[i].material.emissive.set(on ? 0x1d5f8c : 0x000000);
      tipDots[i].scale.setScalar(on ? 1.25 : 1);
    });
    if (!open && t > 0.06) {
      const tips = FINGERS.map((fn) => tipWorld(T, fn));
      const d = tips.map((p) => p.distanceTo(nearestOnObject(p, om)));
      const others = [1, 2, 3, 4].sort((a, b) => d[a] - d[b]).slice(0, 2), use = [0, ...others];
      use.forEach((k, i) => {
        const a = tips[k], b = nearestOnObject(a, om); const vis = d[k] > 0.006;
        distLines[i].visible = vis; if (vis) { distLines[i].geometry.setFromPoints([a, b]); distLines[i].computeLineDistances(); }
      });
    } else distLines.forEach((l) => (l.visible = false));

    // after contact: per-frame velocity target versus smoothed trend
    if (open) {
      const sp = 0.045 + 0.04 * Math.sin(Math.PI * clamp((t - T_CARRY) / (0.96 - T_CARRY), 0, 1));
      const trend = CARRY.clone().normalize().multiplyScalar(sp);
      const noisy = trend.clone().add(new THREE.Vector3(hash(fr + 3) - 0.5, hash(fr + 11) - 0.5, hash(fr + 5) - 0.5).multiplyScalar(dmAmp * 0.35 + 0.025));
      const from = new THREE.Vector3(0, 0, ob.bounds[1][2] - 0.02).applyMatrix4(om).add(scrRight.clone().multiplyScalar(0.085));
      trendArrow.set(from, trend); frameArrow.set(from, noisy);
      placeLabel(labels.trend, from.clone().add(trend), 0, -22); labels.trend.style.visibility = "visible";
    } else { trendArrow.visible = false; frameArrow.visible = false; labels.trend.style.visibility = "hidden"; }

    // panel
    f.forEach((v, i) => { bars[i].querySelector(".bar").style.height = (BAR_H * Math.min(v, FMAX)) / FMAX + "px"; bars[i].classList.toggle("on", v >= F0); });
    if (open !== lastOpen) {
      lastOpen = open;
      $("gate-state").textContent = open ? "Open" : "Closed"; $("gate-state").classList.toggle("open", open);
      $("phase-tag").textContent = open ? "After contact" : "Before contact"; $("phase-tag").classList.toggle("after", open);
      root.classList.toggle("is-after", open);
      TRUST.forEach((r, i) => { const tau = open ? r[2] : r[1]; fills[i].style.width = tau * 100 + "%"; vals[i].textContent = tau === 0 || tau === 1 ? String(tau) : tau.toFixed(1); });
      $("stage-reward").textContent = open ? "Reward follows the object's smoothed motion" : "Reward pulls fingertips to the object";
    }
    const offN = (bt.off.length() * 100) / VIS, bN = (bt.b.length() * 100) / VIS;
    $("bias-read").textContent = state.cm === 0 ? "No offset" : state.bias ? bN.toFixed(1) + " / " + offN.toFixed(1) + " cm" : "Off";
    $("t").value = Math.round(t * 1000);

    // labels
    placeLabel(labels.cam, CAM, 0, -78); placeLabel(labels.ref, rw.clone().add(dir.clone().multiplyScalar(0.06)), 0, -28);
    placeLabel(labels.robot, new THREE.Vector3().setFromMatrixPosition(T["right_palm_link"]), 0, 34);
  }
  const phaseTag = $("phase-tag");
  function placeLabel(el, p, dx, dy) {
    if (!el) return; _v.copy(p).applyMatrix4(world.matrixWorld).project(camera);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    let x = ((_v.x + 1) / 2) * w + dx, y = ((1 - _v.y) / 2) * h + dy;
    const lw = el.offsetWidth, lh = el.offsetHeight;
    x = Math.max(lw / 2 + 8, Math.min(w - lw / 2 - 8, x));
    // keep labels clear of the phase tag in the top-right corner
    const tag = phaseTag && phaseTag.offsetParent ? phaseTag : null;
    if (tag && el !== tag) {
      const tl = tag.offsetLeft - 6, tt = tag.offsetTop - 6, tr = tl + tag.offsetWidth + 12, tb = tt + tag.offsetHeight + 12;
      if (x + lw / 2 > tl && x - lw / 2 < tr && y + lh / 2 > tt && y - lh / 2 < tb) y = tb + lh / 2;
    }
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  /* ---------------- controls and loop ---------------- */
  const playBtn = $("play");
  function setPlaying(p) {
    state.playing = p; playBtn.setAttribute("aria-label", p ? "Pause" : "Play");
    $("play-icon").innerHTML = p ? '<rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/>'
      : '<path d="M4 2.5v11a1 1 0 0 0 1.5.86l9-5.5a1 1 0 0 0 0-1.72l-9-5.5A1 1 0 0 0 4 2.5Z"/>';
  }
  playBtn.addEventListener("click", () => { if (state.t >= 1) state.t = 0; setPlaying(!state.playing); });
  $("t").addEventListener("input", (e) => { setPlaying(false); state.t = e.target.value / 1000; });
  $("cm").addEventListener("input", (e) => { state.cm = e.target.value / 100; $("cm-out").textContent = e.target.value + " cm"; rebuildBias(); });
  $("dm").addEventListener("input", (e) => { state.dm = +e.target.value; $("dm-out").textContent = ["Off", "Medium", "High"][state.dm]; });
  $("bias").addEventListener("change", (e) => { state.bias = e.target.checked; });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { state.visible = es[0].isIntersecting; }).observe(canvas);

  if (reduceMotion) state.t = 0.3;
  setPlaying(state.playing);
  let last = null, hold = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!state.visible) { last = null; return; }
    if (state.playing && last != null) {
      const dt = Math.min(0.05, (ts - last) / 1000);
      if (state.t >= 1) { hold += dt; if (hold > 1.2) { state.t = 0; hold = 0; } } else state.t = Math.min(1, state.t + dt / 10);
    }
    last = ts; controls.update(); update(); renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);
  root.classList.add("ready");
  window.__dextrustDemo = { state, setT: (t) => { setPlaying(false); state.t = t; } };
}
