/* 3D night stadium behind the big moments of the lesson (lobby, title, chapters, podium, end).
   Three of ours keep a passing triangle alive around one defender; the ball flies, the triangle lights up,
   then they re-make it further up the pitch. Teaching pitches stay 2D: this is only the stage.
   Loads as a module; if WebGL or the CDN fails, nothing changes (the CSS look stays). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
// rigged athlete with real motion-captured idle / walk / run (three.js example model, Mixamo rig)
const ATHLETE = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb';

const SHOW = { lobby: 1, title: 1, chapter: 1, podium: 1, end: 1 };
const W = 1920, H = 1080, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = document.getElementById('app'), bg = app.querySelector('.bg');

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { console.warn('3D off:', e); }
if (renderer) init();

function init() {
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'st3d'; bg.after(cv);
  const shade = document.createElement('div'); shade.className = 'st3d-shade'; cv.after(shade);
  document.body.classList.add('has3d');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030c08);
  scene.fog = new THREE.FogExp2(0x041610, 0.0105);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.5, 400);

  // ---------- light: four floodlights + a cool sky ----------
  scene.add(new THREE.HemisphereLight(0x9fb8ff, 0x0b2a18, 0.55));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.1); key.position.set(-30, 48, 22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 10, far: 140 });
  key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3344, 0.9); rim.position.set(30, 14, -30); scene.add(rim);

  // ---------- the pitch: mown stripes + chalk lines, painted on a canvas ----------
  const PL = 64, PWd = 42;   // 9v9 pitch, metres
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1344; const g = c.getContext('2d');
    const sx = c.width / (PL + 16), sy = c.height / (PWd + 10), ox = 8 * sx, oy = 5 * sy;
    for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#1d6b34' : '#237a3c'; g.fillRect(i * c.width / 20, 0, c.width / 20 + 1, c.height); }
    const n = g.createRadialGradient(c.width / 2, c.height / 2, 100, c.width / 2, c.height / 2, c.width * .7);
    n.addColorStop(0, 'rgba(255,255,255,.06)'); n.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = n; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .05})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2); }
    g.strokeStyle = 'rgba(235,240,230,.62)'; g.lineWidth = 6;
    const X = (x) => ox + x * sx, Y = (y) => oy + y * sy;
    g.strokeRect(X(0), Y(0), PL * sx, PWd * sy);
    g.beginPath(); g.moveTo(X(PL / 2), Y(0)); g.lineTo(X(PL / 2), Y(PWd)); g.stroke();
    g.beginPath(); g.ellipse(X(PL / 2), Y(PWd / 2), 6 * sx, 6 * sy, 0, 0, 7); g.stroke();
    [[0, 1], [PL, -1]].forEach(([x0, d]) => { g.strokeRect(Math.min(X(x0), X(x0 + d * 12)), Y(PWd / 2 - 11), 12 * sx, 22 * sy); g.strokeRect(Math.min(X(x0), X(x0 + d * 4)), Y(PWd / 2 - 5), 4 * sx, 10 * sy);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X(x0 + d * 9), Y(PWd / 2), 6, 0, 7); g.fill(); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(PL / 2), Y(PWd / 2), 7, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(PL + 16, PWd + 10), new THREE.MeshStandardMaterial({ map: tex, roughness: .92 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ color: 0x0c2a17, roughness: 1 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.02; scene.add(apron);

  // ---------- stands with a crowd (instanced) ----------
  const standMat = new THREE.MeshStandardMaterial({ color: 0x10161b, roughness: .9 });
  const crowdGeo = new THREE.BoxGeometry(.42, .55, .35), crowdMat = new THREE.MeshStandardMaterial({ roughness: .8 });
  const stands = [[0, -(PWd / 2 + 12), PL + 30, 0], [0, PWd / 2 + 12, PL + 30, Math.PI], [-(PL / 2 + 13), 0, PWd + 18, Math.PI / 2], [PL / 2 + 13, 0, PWd + 18, -Math.PI / 2]];
  const seats = []; stands.forEach(([x, z, len, r]) => {
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = r; scene.add(s);
    for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(len, 1, 1.6), standMat); st.position.set(0, .5 + k * 1.05, -k * 1.5); st.receiveShadow = true; s.add(st);
      for (let i = -len / 2 + 1; i < len / 2 - 1; i += .75) if (Math.random() < .72) seats.push({ s, x: i + Math.random() * .2, y: 1.3 + k * 1.05, z: -k * 1.5 + .1 }); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .4, 9), standMat); roof.position.set(0, 10.5, -6); s.add(roof);
  });
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, seats.length), m4 = new THREE.Matrix4(), col = new THREE.Color(), v3 = new THREE.Vector3();
  seats.forEach((p, i) => { p.s.updateMatrixWorld(); v3.set(p.x, p.y, p.z).applyMatrix4(p.s.matrixWorld); m4.makeRotationY(p.s.rotation.y); m4.setPosition(v3); crowd.setMatrixAt(i, m4);
    const r = Math.random(); crowd.setColorAt(i, col.set(r < .55 ? 0xd8202c : r < .8 ? 0xeeeeee : r < .9 ? 0x222222 : 0x8a1018)); p.base = v3.clone(); p.ph = Math.random() * 6; });
  scene.add(crowd);

  // ---------- floodlight towers (bloom makes the panels glow) ----------
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc }), poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: .6, roughness: .4 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    const g = new THREE.Group(); g.position.set(a * (PL / 2 + 17), 0, b * (PWd / 2 + 17)); scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .6, 30, 8), poleMat); pole.position.y = 15; g.add(pole);
    const head = new THREE.Group(); head.position.y = 30.5; head.lookAt(0, 0, 0); g.add(head);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .9), glowMat); p.position.set(-1.9 + i * 1.3, -1 + j * 1, 0); p.rotation.y = Math.PI; head.add(p); }
    const sp = new THREE.SpotLight(0xfff1d6, 170, 120, .55, .6, 1.4); sp.position.set(g.position.x * .9, 30, g.position.z * .9); sp.target.position.set(0, 0, 0); scene.add(sp, sp.target);
  });

  // ---------- players ----------
  const skin = new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: .7 }), hairM = new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: .9 });
  const shortM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .7 }), bootM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .5 });
  const numTex = (n, fg) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = fg; g.font = '900 92px Heebo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  function player(shirt, sock, n) {
    const P = new THREE.Group(), shirtM = new THREE.MeshStandardMaterial({ color: shirt, roughness: .55 }), sockM = new THREE.MeshStandardMaterial({ color: sock, roughness: .7 });
    const legs = [-1, 1].map((s) => { const L = new THREE.Group(); L.position.set(s * .13, .82, 0);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(.075, .065, .45, 8), skin); sh.position.y = -.2; L.add(sh);
      const so = new THREE.Mesh(new THREE.CylinderGeometry(.07, .06, .32, 8), sockM); so.position.y = -.55; L.add(so);
      const bo = new THREE.Mesh(new THREE.BoxGeometry(.11, .08, .24), bootM); bo.position.set(0, -.76, .05); L.add(bo); P.add(L); return L; });
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(.23, .25, .3, 10), shortM); shorts.position.y = .9; P.add(shorts);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .38, 4, 12), shirtM); torso.position.y = 1.3; torso.scale.z = .75; P.add(torso);
    const arms = [-1, 1].map((s) => { const A = new THREE.Group(); A.position.set(s * .33, 1.5, 0);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .22, 3, 8), shirtM); up.position.y = -.14; A.add(up);
      const lo = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .22, 3, 8), skin); lo.position.y = -.42; A.add(lo); P.add(A); return A; });
    const head = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), skin); head.position.y = 1.82; P.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(.18, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), hairM); hair.position.y = 1.84; P.add(hair);
    if (n) { const back = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: numTex(n, '#ffffff'), transparent: true })); back.position.set(0, 1.36, -.19); back.rotation.y = Math.PI; P.add(back); }
    P.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // a soft ring under each player
    const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .55, 40), new THREE.MeshBasicMaterial({ color: shirt === 0xd8202c ? 0xff3b47 : 0x4d86ff, transparent: true, opacity: .0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .02; P.add(ring);
    scene.add(P); return Object.assign(P, { legs, arms, ring, run: 0, to: new THREE.Vector3(), face: 0, shirt, n });
  }
  const reds = [player(0xd8202c, 0xd8202c, '8'), player(0xd8202c, 0xd8202c, '6'), player(0xd8202c, 0xd8202c, '10')];
  const blue = player(0x2f5fd8, 0x1d2c55, '5'), blue2 = player(0x2f5fd8, 0x1d2c55, '9');

  // a real kit painted on the athlete: regions are read from the bind (T-)pose, in metres (model is 1.8 m tall)
  const KITS = { red: { shirt: 0xd31f2b, trim: 0xffffff, shorts: 0xffffff, socks: 0xd31f2b }, blue: { shirt: 0x2a56c6, trim: 0xffffff, shorts: 0x15204a, socks: 0xffffff } };
  const SKINS = [0xc98d66, 0xe0ac86, 0x8d5a3b, 0xb87a52, 0xd9a07a];
  let kitN = 0;
  function kitMaterial(k, skin) {
    const mt = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 });
    mt.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { cShirt: { value: new THREE.Color(k.shirt) }, cTrim: { value: new THREE.Color(k.trim) }, cShorts: { value: new THREE.Color(k.shorts) },
        cSocks: { value: new THREE.Color(k.socks) }, cSkin: { value: new THREE.Color(skin) } });
      sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
      sh.fragmentShader = `varying vec3 vBind; uniform vec3 cShirt, cTrim, cShorts, cSocks, cSkin;
        vec3 kitColor(vec3 p) {
          float ax = abs(p.x), y = p.y;
          if (y < .085) return vec3(.05);                                   // boots
          if (y < .43) return (y > .40) ? cTrim : cSocks;                    // socks + top band
          if (y < .62) return cSkin;                                         // knees / thighs
          if (y < .98 && ax < .26) return (y > .955) ? cShirt : cShorts;     // shorts
          if (y > 1.63 || (y > 1.5 && p.z < -.035 && ax < .11)) return vec3(.07, .045, .03); // hair
          if (y > 1.47 && ax < .12) return cSkin;                            // neck + face
          if (ax > .44) return cSkin;                                        // forearms + hands
          if (ax > .41) return cTrim;                                        // sleeve cuff
          if (y > 1.43 && ax < .07 && p.z > 0.) return cTrim;                // collar
          if (ax > .17 && ax < .2 && y > .98 && y < 1.4) return mix(cShirt, cTrim, .6); // side stripe
          return cShirt;
        }\n` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = kitColor(vBind);');
    };
    return mt;
  }

  // swap the simple figures for the rigged athlete once it loads (the simple ones stay if it fails)
  new GLTFLoader().load(ATHLETE, (g) => {
    const clip = (n) => g.animations.find((a) => a.name === n);
    [...reds, blue, blue2].forEach((P) => {
      const m = SkeletonUtils.clone(g.scene); m.scale.setScalar(.8);   // ~1.45 m: a 10-year-old
      const kit = KITS[P.shirt === 0xd8202c ? 'red' : 'blue'], mat = kitMaterial(kit, SKINS[(P.pid ?? kitN++) % SKINS.length]);
      m.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; o.material = mat; });
      const spine = m.getObjectByName('mixamorig:Spine2');
      if (spine && P.n) { const num = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: numTex(P.n, '#ffffff'), transparent: true, depthWrite: false }));
        num.position.set(0, 6, -13); num.rotation.y = Math.PI; spine.add(num); }
      P.children.forEach((c) => { if (c !== P.ring) c.visible = false; });
      P.add(m);
      const mx = new THREE.AnimationMixer(m), A = { idle: mx.clipAction(clip('idle')), walk: mx.clipAction(clip('walk')), run: mx.clipAction(clip('run')) };
      Object.values(A).forEach((a) => { a.play(); a.setEffectiveWeight(0); }); A.idle.setEffectiveWeight(1);
      mx.setTime(Math.random() * 3);
      P.rig = { mx, A };
    });
  }, undefined, (e) => console.warn('athlete model not loaded, keeping simple players', e));

  // ---------- the ball ----------
  const ballTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fafafa'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#151515'; for (let i = 0; i < 12; i++) { const x = (i % 6) * 44 + (i > 5 ? 22 : 0) + 10, y = i > 5 ? 92 : 34; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); } g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const BR = .105; let flightT = .8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 24, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: .4 })); ball.castShadow = true; scene.add(ball);

  // ---------- the triangle on the grass + the pass lane ----------
  const triMat = new THREE.MeshBasicMaterial({ color: 0xff4a55, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const triFill = new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const edges = [0, 1, 2].map(() => { const e = new THREE.Mesh(new THREE.PlaneGeometry(1, .3), triMat); e.rotation.x = -Math.PI / 2; e.position.y = .04; scene.add(e); return e; });
  const fillGeo = new THREE.BufferGeometry(); fillGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const fill = new THREE.Mesh(fillGeo, triFill); fill.position.y = .03; scene.add(fill);
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, .22), laneMat); lane.rotation.x = -Math.PI / 2; lane.position.y = .05; scene.add(lane);
  function setEdge(e, a, b) { const dx = b.x - a.x, dz = b.z - a.z; e.scale.x = Math.hypot(dx, dz); e.position.set((a.x + b.x) / 2, e.position.y, (a.z + b.z) / 2); e.rotation.z = -Math.atan2(dz, dx); }

  // ---------- the play: a triangle around the defender, pass, re-make it further on ----------
  const shapes = [   // positions of the 3 reds around a defender; x = up the pitch
    [[-14, -3], [-6, 6], [-5, -9]], [[-6, 6], [2, -1], [-2, 12]], [[2, -1], [9, 8], [10, -7]], [[9, 8], [17, 1], [14, 13]], [[17, 1], [22, -7], [24, 6]]];
  let step = 0, owner = 0, tPhase = 0, phase = 'hold', from = new THREE.Vector3(), toV = new THREE.Vector3(), flight = 0, triOn = 0;
  const vec = (p) => new THREE.Vector3(p[0], 0, p[1]);
  function place(k, instant) {
    const S = shapes[k % shapes.length];
    reds.forEach((r, i) => { r.to.copy(vec(S[i])); if (instant) r.position.copy(r.to); });
    const c = vec(S[0]).add(vec(S[1])).add(vec(S[2])).multiplyScalar(1 / 3);
    blue.to.copy(c).add(new THREE.Vector3(.5, 0, .6)); blue2.to.copy(vec(S[2])).add(new THREE.Vector3(5, 0, -3));
    if (instant) { blue.position.copy(blue.to); blue2.position.copy(blue2.to); }
  }
  place(0, true); ball.position.copy(reds[0].position).add(new THREE.Vector3(.4, BR, 0));

  // ---------- post: bloom on lights / lines ----------
  const comp = new EffectComposer(renderer); comp.setPixelRatio(1); comp.setSize(W, H);
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .6, .5, .92); comp.addPass(bloom);
  comp.addPass(new OutputPass());

  // ---------- cameras per slide ----------
  // shift: where the action sits on screen (-1 left .. 1 right); text lives on the right in our RTL slides
  const VIEWS = {
    lobby: { r: 46, h: 22, a: .35, spin: .035, shift: 0, dim: .55 },
    title: { r: 24, h: 7, a: -.55, spin: .02, shift: -.45, dim: 1 },
    chapter: { r: 21, h: 6, a: .9, spin: .025, shift: -.42, dim: 1 },
    podium: { r: 50, h: 26, a: 2.4, spin: .03, shift: 0, dim: .4 },
    end: { r: 40, h: 16, a: -2.2, spin: .04, shift: 0, dim: .5 },
  };
  let mode = null, vis = 0, want = 0, ang = 0, camR = 30, camH = 10, camShift = 0, look = new THREE.Vector3(), chapN = 1;
  function setMode(t) {
    const on = !!SHOW[t] && !RM_OFF; want = on ? 1 : 0;
    if (!on) return;
    if (t === 'chapter') { const n = parseInt(document.querySelector('.chap .cnum')?.textContent) || 1; chapN = n; }
    const v = VIEWS[t]; const was = mode; mode = t;
    if (was !== t || t === 'chapter') ang = v.a + (t === 'chapter' ? chapN * 1.25 : 0);
    cv.style.setProperty('--dim', v.dim); document.body.dataset.v3 = t;
    loop();
  }
  const RM_OFF = false;

  // ---------- loop ----------
  let last = performance.now(), running = false, clock = 0;
  const perf = { t: 0, n: 0, lv: 0, done: false };
  function loop() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    vis += (want - vis) * Math.min(1, dt * 3.2); cv.style.opacity = (vis * (+cv.style.getPropertyValue('--dim') || 1)).toFixed(3); shade.style.opacity = vis.toFixed(3);
    if (want === 0 && vis < .01) { running = false; cv.style.opacity = 0; return; }
    if (document.hidden) { running = false; return; }
    play(RM ? 0 : dt);
    const v = VIEWS[mode] || VIEWS.lobby;
    if (!RM) ang += v.spin * dt;
    camR += (v.r - camR) * Math.min(1, dt * 1.6); camH += (v.h - camH) * Math.min(1, dt * 1.6); camShift += (v.shift - camShift) * Math.min(1, dt * 1.6);
    const c = new THREE.Vector3(0, 0, 0); reds.forEach((r) => c.add(r.position)); c.multiplyScalar(1 / 3); if (window.STAGE3D && STAGE3D.focus != null) c.copy(reds[STAGE3D.focus].position);   // debug close-up
    look.lerp(c, Math.min(1, dt * 1.4));
    cam.position.set(look.x + Math.cos(ang) * camR, camH, look.z + Math.sin(ang) * camR);
    cam.lookAt(look.x, 1, look.z);
    cam.setViewOffset(W, H, -camShift * W * .5, 0, W, H);
    // crowd: a slow wave
    if (!RM) for (let i = 0; i < seats.length; i += 1) { const p = seats[i]; if ((i + (clock * 60 | 0)) % 4) continue;
      const y = p.base.y + Math.max(0, Math.sin(clock * 2.2 + p.base.x * .15 + p.ph * .2)) * .18; m4.makeRotationY(p.s.rotation.y); m4.setPosition(p.base.x, y, p.base.z); crowd.setMatrixAt(i, m4); }
    crowd.instanceMatrix.needsUpdate = true;
    comp.render(dt);
    // weak laptop on the projector? render smaller (CSS scales it up) and keep it smooth
    perf.t += dt; perf.n++;
    if (perf.t > 2 && !perf.done) { const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
      if (fps < 42 && perf.lv < 2) { perf.lv++; const k = perf.lv === 1 ? .72 : .5; renderer.setSize(W * k, H * k, false); comp.setSize(W * k, H * k);
        if (perf.lv === 2) { renderer.shadowMap.enabled = false; bloom.enabled = false; } }
      else perf.done = perf.lv > 0 || fps >= 42; }
    requestAnimationFrame(frame);
  }

  function animPlayer(P, dt, target) {
    const d = P.to.clone().sub(P.position); d.y = 0; const dist = d.length();
    const want = dist > 2 ? 5 : dist > .15 ? Math.max(1.2, dist * 2.2) : 0;   // m/s: sprint, then ease into the spot
    P.v = (P.v || 0) + (want - (P.v || 0)) * Math.min(1, dt * 4);
    const sp = Math.min(dist, P.v * dt); const dir = d.clone().normalize(); if (dist > .02) P.position.add(dir.clone().multiplyScalar(sp));
    P.run += ((P.v > .3 ? 1 : 0) - P.run) * Math.min(1, dt * 6);
    if (P.rig) {
      const { A, mx } = P.rig, r = Math.min(1, Math.max(0, (P.v - 1.6) / 2.4)), w = P.v < .25 ? 0 : 1;
      A.idle.setEffectiveWeight(1 - w); A.walk.setEffectiveWeight(w * (1 - r)); A.run.setEffectiveWeight(w * r);
      A.run.timeScale = .8 + P.v * .1; A.walk.timeScale = .9 + P.v * .25; mx.update(dt);
      P.position.y = 0;
      const tx = P.v > .6 ? P.position.x + dir.x : target.x, tz = P.v > .6 ? P.position.z + dir.z : target.z;
      const f = Math.atan2(tx - P.position.x, tz - P.position.z);
      let df = f - P.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); P.rotation.y += df * Math.min(1, dt * 7);
      return;
    }
    const ph = clock * 11;
    P.legs[0].rotation.x = Math.sin(ph) * .8 * P.run; P.legs[1].rotation.x = -Math.sin(ph) * .8 * P.run;
    P.arms[0].rotation.x = -Math.sin(ph) * .7 * P.run; P.arms[1].rotation.x = Math.sin(ph) * .7 * P.run;
    P.position.y = Math.abs(Math.sin(ph)) * .06 * P.run + Math.sin(clock * 2 + (P.pid || 0)) * .008;
    const f = Math.atan2(target.x - P.position.x, target.z - P.position.z);
    let df = f - P.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); P.rotation.y += df * Math.min(1, dt * 6);
  }

  // a size-4 ball (r = 0.105 m) rolls without slipping: turn it by distance / radius around the axis across its path
  function rollBall(a, b) { const d = b.clone().sub(a); d.y = 0; const L = d.length(); if (L < 1e-5) return;
    const axis = new THREE.Vector3(d.z, 0, -d.x).normalize(); ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, L / BR)); }
  function play(dt) {
    tPhase += dt;
    const all = [...reds, blue, blue2];
    if (phase === 'hold' && tPhase > 1.5) {          // pass to the next corner of the triangle
      const next = (owner + 1 + (step % 2)) % 3; from.copy(ball.position); from.y = BR;
      const rc = reds[next]; toV.copy(rc.position).add(new THREE.Vector3(Math.sin(rc.rotation.y) * .35, 0, Math.cos(rc.rotation.y) * .35)); toV.y = BR;
      flightT = Math.max(.55, from.distanceTo(toV) / 10.5);   // ~10 m/s pass, slowing as it rolls
      owner = next; flight = 0; phase = 'fly'; tPhase = 0;
    } else if (phase === 'fly') {
      flight = Math.min(1, flight + dt / flightT);
      const e = 1 - Math.pow(1 - flight, 1.7), prev = ball.position.clone();   // rolling ball loses speed on grass
      ball.position.lerpVectors(from, toV, e); ball.position.y = BR;
      rollBall(prev, ball.position);
      setEdge(lane, from, toV); laneMat.opacity = Math.sin(flight * Math.PI) * .85;
      if (flight >= 1) { phase = 'move'; tPhase = 0; laneMat.opacity = 0; step++; if (step % shapes.length === 0) { place(0, false); } else place(step, false); }
    } else if (phase === 'move' && tPhase > 1.7) { phase = 'hold'; tPhase = 0; }
    if (phase !== 'fly') { const o = reds[owner], prev = ball.position.clone(); ball.position.lerp(o.position.clone().add(new THREE.Vector3(Math.sin(o.rotation.y) * .38, 0, Math.cos(o.rotation.y) * .38)), Math.min(1, dt * 8)); ball.position.y = BR; rollBall(prev, ball.position); }
    all.forEach((P, i) => { P.pid = i; animPlayer(P, dt, P === reds[owner] ? reds[(owner + 1) % 3].position : ball.position); });
    // the triangle glows when all three have arrived (hold), fades while they move
    triOn += ((phase === 'hold' || phase === 'fly' ? 1 : 0) - triOn) * Math.min(1, dt * 3);
    const A = reds[0].position, B = reds[1].position, C = reds[2].position;
    setEdge(edges[0], A, B); setEdge(edges[1], B, C); setEdge(edges[2], C, A);
    triMat.opacity = triOn * (.95 + Math.sin(clock * 4) * .05); triFill.opacity = triOn * .24;
    const pa = fillGeo.attributes.position.array; [A, B, C].forEach((p, i) => { pa[i * 3] = p.x; pa[i * 3 + 1] = 0; pa[i * 3 + 2] = p.z; }); fillGeo.attributes.position.needsUpdate = true; fillGeo.computeBoundingSphere();
    reds.forEach((r, i) => (r.ring.material.opacity = i === owner ? .9 : .35 * triOn));
  }

  // follow the lesson: body[data-slide] tells which slide is on
  const sync = () => setMode(document.body.dataset.slide);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-slide'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && want) loop(); });
  sync();
  window.STAGE3D = { setMode, VIEWS, get on() { return want; } };
}
