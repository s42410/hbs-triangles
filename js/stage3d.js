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
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
// night sky light for reflections (Poly Haven, CC0)
const NIGHT_HDR = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/moonless_golf_1k.hdr';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
// rigged athlete with real motion-captured idle / walk / run (three.js example model, Mixamo rig)
const ATHLETE = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb';

const SHOW = { lobby: 1, title: 1, chapter: 1, podium: 1, end: 1 };
const W = 1920, H = 1080, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = document.getElementById('app'), bg = app.querySelector('.bg');

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { console.warn('3D off:', e); }
if (renderer && localStorage.getItem('tri-3d') !== 'off' && !/[?&]no3d/.test(location.search)) init();

function init() {
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'st3d'; bg.after(cv);
  const shade = document.createElement('div'); shade.className = 'st3d-shade'; cv.after(shade);
  document.body.classList.add('has3d');
  // too slow even at the lowest quality (or the coach pressed 3): the 3D goes away for good, the 2D look stays
  let dead = false;
  function off3d(keep = true) { dead = true; running = false; want = 0; cv.remove(); shade.remove(); document.body.classList.remove('has3d'); if (keep) try { localStorage.setItem('tri-3d', 'off'); } catch (e) {} }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030c08);
  scene.fog = new THREE.FogExp2(0x06140f, 0.0085);
  const FOV0 = 34, cam = new THREE.PerspectiveCamera(FOV0, W / H, 0.5, 400);
  const pmrem = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load(NIGHT_HDR, (h) => { scene.environment = pmrem.fromEquirectangular(h).texture; scene.environmentIntensity = .35; h.dispose(); }, undefined, () => {});

  // ---------- light: four floodlights + a cool sky ----------
  scene.add(new THREE.HemisphereLight(0x9fb8ff, 0x0b2a18, 0.55));
  const key = new THREE.DirectionalLight(0xfff1d6, 2.1); key.position.set(-30, 48, 22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 10, far: 120 }); scene.add(key.target);
  key.shadow.bias = -0.0003; key.shadow.normalBias = .02; key.shadow.radius = 3; scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3344, 0.9); rim.position.set(30, 14, -30); scene.add(rim);

  // ---------- the pitch: real turf (mown bands, worn goalmouths, soft paint) + tiled blade detail ----------
  const PL = 64, PWd = 42;   // 9v9 pitch, metres
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = 3072; c.height = 1992; const g = c.getContext('2d');
    const sx = c.width / (PL + 16), sy = c.height / (PWd + 10), ox = 8 * sx, oy = 5 * sy;
    const X = (x) => ox + x * sx, Y = (y) => oy + y * sy;
    g.fillStyle = '#1f6f37'; g.fillRect(0, 0, c.width, c.height);
    // mowing bands: light/dark, slightly uneven like a real mower
    const bands = 16, bw = c.width / bands;
    for (let i = 0; i < bands; i++) { g.fillStyle = i % 2 ? 'rgba(10,40,18,.12)' : 'rgba(170,230,140,.04)'; g.fillRect(i * bw + rnd(-2, 2), 0, bw + 2, c.height); }
    // big soft colour variation (no turf is one green)
    for (let i = 0; i < 140; i++) { const x = rnd(0, c.width), y = rnd(0, c.height), r = rnd(60, 260), gr = g.createRadialGradient(x, y, 0, x, y, r);
      const lite = Math.random() < .5; gr.addColorStop(0, lite ? 'rgba(150,200,90,.06)' : 'rgba(5,30,12,.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    // wear: goalmouths, penalty spots, centre circle — where kids actually play
    const wear = (x, y, rx, ry, a) => { for (let i = 0; i < 26; i++) { const px = X(x + rnd(-rx, rx)), py = Y(y + rnd(-ry, ry)), r = rnd(12, 46), gr = g.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, `rgba(120,95,55,${a * rnd(.5, 1)})`); gr.addColorStop(1, 'rgba(120,95,55,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); } };
    wear(2.5, PWd / 2, 2.5, 3.2, .38); wear(PL - 2.5, PWd / 2, 2.5, 3.2, .38); wear(9, PWd / 2, 2, 2, .2); wear(PL - 9, PWd / 2, 2, 2, .2); wear(PL / 2, PWd / 2, 4, 3, .14);
    // blade speckle
    for (let i = 0; i < 90000; i++) { const l = Math.random() < .5; g.fillStyle = l ? `rgba(190,235,150,${rnd(.02, .07)})` : `rgba(0,20,6,${rnd(.03, .1)})`; g.fillRect(rnd(0, c.width), rnd(0, c.height), 1.5, rnd(2, 5)); }
    // chalk: slightly transparent and soft, painted twice
    const lines = (w, a) => { g.lineWidth = w; g.strokeStyle = `rgba(240,244,235,${a})`; g.fillStyle = `rgba(240,244,235,${a})`;
      g.strokeRect(X(0), Y(0), PL * sx, PWd * sy);
      g.beginPath(); g.moveTo(X(PL / 2), Y(0)); g.lineTo(X(PL / 2), Y(PWd)); g.stroke();
      g.beginPath(); g.ellipse(X(PL / 2), Y(PWd / 2), 6 * sx, 6 * sy, 0, 0, 7); g.stroke();
      [[0, 1], [PL, -1]].forEach(([x0, d]) => { g.strokeRect(Math.min(X(x0), X(x0 + d * 12)), Y(PWd / 2 - 11), 12 * sx, 22 * sy); g.strokeRect(Math.min(X(x0), X(x0 + d * 4)), Y(PWd / 2 - 5), 4 * sx, 10 * sy);
        g.beginPath(); g.arc(X(x0 + d * 9), Y(PWd / 2), 7, 0, 7); g.fill(); });
      [[0, 0], [PL, 0], [0, PWd], [PL, PWd]].forEach(([x, y]) => { g.beginPath(); g.arc(X(x), Y(y), 1 * sx, x ? (y ? Math.PI : Math.PI / 2) : (y ? -Math.PI / 2 : 0), (x ? (y ? Math.PI : Math.PI / 2) : (y ? -Math.PI / 2 : 0)) + Math.PI / 2); g.stroke(); });
      g.beginPath(); g.arc(X(PL / 2), Y(PWd / 2), 8, 0, 7); g.fill(); };
    g.filter = 'blur(2px)'; lines(13, .18); g.filter = 'none'; lines(7, .62);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
  })();
  const blades = (() => {   // tiled grass-blade height map: bump + roughness, so the light catches the turf
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) { const v = rnd(40, 230) | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = rnd(.6, 1.6); const x = rnd(0, 512), y = rnd(0, 512), a = rnd(-.5, .5), L = rnd(3, 9);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * L, y - Math.cos(a) * L); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 46); t.anisotropy = 16; return t;
  })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(PL + 16, PWd + 10), new THREE.MeshStandardMaterial({ map: tex, bumpMap: blades, bumpScale: 1.6, roughnessMap: blades, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  ground.material.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float band = mod(floor((vWp.x + 40.0) / 5.0), 2.0) * 2.0 - 1.0;
      vec3 V = normalize(cameraPosition - vWp);
      diffuseColor.rgb *= 1.0 + 0.2 * band * V.x;`);
  };
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(PL + 40, PWd + 34), new THREE.MeshStandardMaterial({ color: 0x0e3a1c, roughness: 1, bumpMap: blades, bumpScale: 1 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.02; apron.receiveShadow = true; scene.add(apron);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: .95 });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), concrete); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.04; scene.add(outer);

  const cornerFlags = [];
  // ---------- goals (9v9: 5 x 2 m) with a net, corner flags ----------
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: .35, metalness: .1 });
  const netMat = new THREE.LineBasicMaterial({ color: 0xe8ece8, transparent: true, opacity: .32 });
  [[0, 1], [PL, -1]].forEach(([x0, d]) => {
    const G = new THREE.Group(); G.position.set(x0 - PL / 2, 0, 0); scene.add(G);
    const post = (h, x, y, z, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, h, 10), white); m.position.set(x, y, z); m.rotation.set(rx || 0, 0, rz || 0); m.castShadow = true; G.add(m); };
    post(2, 0, 1, -2.5); post(2, 0, 1, 2.5); post(5.1, 0, 2, 0, Math.PI / 2);
    const dp = -d * 1.6, pts = [];
    for (let i = 0; i <= 25; i++) { const z = -2.5 + i * .2; pts.push(0, 2, z, dp, 1.4, z, dp, 1.4, z, dp, 0, z); }
    for (let j = 0; j <= 10; j++) { const t = j / 10; pts.push(dp * Math.min(1, t * 1.6) , 2 - .6 * Math.min(1, t * 1.6), -2.5, dp * Math.min(1, t * 1.6), 2 - .6 * Math.min(1, t * 1.6), 2.5); pts.push(dp, 1.4 * (1 - t), -2.5, dp, 1.4 * (1 - t), 2.5); }
    for (let j = 0; j <= 10; j++) { const y = j * .2; [-2.5, 2.5].forEach((z) => pts.push(0, y, z, dp, Math.min(y, 1.4), z)); }
    const ng = new THREE.BufferGeometry(); const segs = [];
    // build segment pairs: first block is polylines of 4 points, the rest are pairs
    let k = 0; for (let i = 0; i <= 25; i++, k += 12) { for (let s = 0; s < 3; s++) segs.push(...pts.slice(k + s * 3, k + s * 3 + 6)); }
    for (; k < pts.length; k += 6) segs.push(...pts.slice(k, k + 6));
    ng.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3)); G.add(new THREE.LineSegments(ng, netMat));
  });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xe3202c, side: THREE.DoubleSide, roughness: .7 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const F = new THREE.Group(); F.position.set(a * PL / 2, 0, b * PWd / 2); scene.add(F);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6), white); p.position.y = .75; F.add(p);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.4, .3), flagMat); f.position.set(.2, 1.35, 0); F.add(f); F.userData.flag = f; cornerFlags.push(f); });

  // ---------- LED boards around the pitch (they glow and scroll, like at a real match) ----------
  const ledTex = (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const g = c.getContext('2d');
    const items = [['#d8202c', '#fff', 'הפועל באר שבע'], ['#0d0d0d', '#ffd23f', 'המשולשים שלנו'], ['#fff', '#d8202c', 'ילדים ג׳ לבן'], ['#0d0d0d', '#fff', 'מסרת? זוז!']];
    items.forEach(([bgc, fg, t], i) => { g.fillStyle = bgc; g.fillRect(i * 512, 0, 512, 96); g.fillStyle = fg; g.font = '900 58px Heebo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(t, i * 512 + 256, 52); });
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < 2048; x += 4) g.fillRect(x, 0, 1, 96);   // LED pixel grid
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
  })();
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false }); ledMat.color.setScalar(.85);
  const boardBack = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: .8 });
  const boards = [];
  [[0, -(PWd / 2 + 3.2), PL + 4, 0], [0, PWd / 2 + 3.2, PL + 4, Math.PI], [-(PL / 2 + 4.2), 0, PWd + 4, Math.PI / 2], [PL / 2 + 4.2, 0, PWd + 4, -Math.PI / 2]].forEach(([x, z, len, r]) => {
    const B = new THREE.Group(); B.position.set(x, 0, z); B.rotation.y = r; scene.add(B);
    const box = new THREE.Mesh(new THREE.BoxGeometry(len, .9, .25), boardBack); box.position.y = .45; box.castShadow = true; B.add(box);
    const t = ledTex.clone(); t.needsUpdate = true; t.repeat.set(len / 16, 1); const m = ledMat.clone(); m.map = t;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(len, .8), m); face.position.set(0, .45, .13); B.add(face); boards.push(t);
  });

  // ---------- stands: two tiers of red seats, concrete, roof — and a crowd of real-looking fans ----------
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x7a1016, roughness: .7 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: .95 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: .6, metalness: .3 });
  const fans = [];   // {x,y,z,ry}
  const poleMatS = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: .6, roughness: .4 });
  const stands = [[0, -(PWd / 2 + 7), PL + 26, 0], [0, PWd / 2 + 7, PL + 26, Math.PI], [-(PL / 2 + 8), 0, PWd + 12, Math.PI / 2], [PL / 2 + 8, 0, PWd + 12, -Math.PI / 2]];
  stands.forEach(([x, z, len, r]) => {
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = r; scene.add(s); s.updateMatrixWorld();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.4, .4), concrete); wall.position.set(0, .7, 0); s.add(wall);
    const row = (k, tier) => { const y = 1.4 + k * .55 + (tier ? 4 : 0), zz = -(k * .85 + (tier ? 3 : 0)) - .6;
      const st = new THREE.Mesh(new THREE.BoxGeometry(len, .55, .85), stepMat); st.position.set(0, y - .28, zz); st.receiveShadow = true; s.add(st);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(len - .4, .12, .4), seatMat); seat.position.set(0, y + .08, zz + .15); s.add(seat);
      for (let i = -len / 2 + .6; i < len / 2 - .6; i += .55) if (Math.random() < (tier ? .62 : .82)) {
        const v = new THREE.Vector3(i + rnd(-.08, .08), y + .1, zz + .05).applyMatrix4(s.matrixWorld); fans.push({ v, ry: r }); } };
    for (let k = 0; k < 12; k++) row(k, 0);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 1.2, .5), concrete); lip.position.set(0, 1.4 + 12 * .55 + .2, -(12 * .85) - .6); s.add(lip);
    for (let k = 0; k < 10; k++) row(k + 12, 1);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len + 1, 22, .6), concrete); back.position.set(0, 11, -(22 * .85 + 3) - 1.2); s.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 2, .5, 16), roofMat); roof.position.set(0, 21, -15); roof.rotation.x = -.06; s.add(roof);
    // a row of small roof lights along the front edge
    for (let i = -len / 2 + 2; i < len / 2; i += 6) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .18), new THREE.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false })); l.position.set(i, 20.7, -7.05); l.rotation.x = Math.PI / 2 + .2; s.add(l); }
  });
  // fans: instanced billboards from a painted sprite sheet (16 people: shirts, scarves, arms up), animated on the GPU
  const FR = 16, fanTex = (() => {
    const c = document.createElement('canvas'); c.width = 128 * FR; c.height = 256; const g = c.getContext('2d');
    const shirts = ['#d8202c', '#d8202c', '#b5121c', '#f2f2f2', '#d8202c', '#1b1b1b', '#d8202c', '#f2f2f2', '#c41e2a', '#d8202c', '#2b2b2b', '#e8e8e8', '#d8202c', '#9e0f18', '#d8202c', '#f2f2f2'];
    const skins = ['#e2b08c', '#c98d66', '#8d5a3b', '#f0c5a0', '#b07a52'], hairs = ['#1a120c', '#3a2616', '#0d0d0d', '#6b4a2a', '#b7a07a'];
    for (let i = 0; i < FR; i++) {
      const ox = i * 128, sh = shirts[i], sk = skins[i % 5], hr = hairs[(i * 3) % 5], up = i % 4 === 1, scarf = i % 3 === 0, kid = i % 5 === 2;
      const s = kid ? .82 : 1, cx = ox + 64, base = 256;
      g.save(); g.translate(cx, base); g.scale(s, s);
      g.fillStyle = sh; g.beginPath(); g.moveTo(-46, 0); g.lineTo(-44, -96); g.quadraticCurveTo(-40, -126, 0, -130); g.quadraticCurveTo(40, -126, 44, -96); g.lineTo(46, 0); g.fill();   // torso + shoulders
      if (sh === '#d8202c') { g.fillStyle = '#fff'; g.fillRect(-46, -112, 92, 6); }
      g.fillStyle = sh;
      if (up) { [-1, 1].forEach((d) => { g.save(); g.translate(d * 38, -118); g.rotate(d * .35); g.fillRect(-9, -78, 18, 80); g.fillStyle = sk; g.beginPath(); g.arc(0, -82, 10, 0, 7); g.fill(); g.restore(); g.fillStyle = sh; }); }
      if (scarf) { g.fillStyle = '#d8202c'; g.fillRect(-26, -132, 52, 14); g.fillStyle = '#fff'; for (let k = -24; k < 26; k += 12) g.fillRect(k, -132, 6, 14);
        if (up) { g.save(); g.translate(0, -230); g.fillStyle = '#d8202c'; g.fillRect(-58, -6, 116, 18); g.fillStyle = '#fff'; for (let k = -54; k < 58; k += 18) g.fillRect(k, -6, 8, 18); g.restore(); } }
      g.fillStyle = sk; g.fillRect(-11, -150, 22, 22);                                   // neck
      g.beginPath(); g.ellipse(0, -176, 27, 32, 0, 0, 7); g.fill();                        // head
      g.fillStyle = hr; g.beginPath(); g.ellipse(0, -188, 28, 24, 0, Math.PI, 0); g.fill(); // hair
      if (i % 7 === 3) { g.fillStyle = '#d8202c'; g.beginPath(); g.ellipse(0, -194, 30, 18, 0, Math.PI, 0); g.fill(); g.fillRect(-30, -196, 60, 6); }   // cap
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-46, -40, 92, 40);                       // seat shadow on the lap
      g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const fanGeo = new THREE.PlaneGeometry(.62, 1.24); fanGeo.translate(0, .62, 0);
  const fanMat = new THREE.MeshStandardMaterial({ map: fanTex, alphaTest: .5, roughness: .9, side: THREE.DoubleSide });
  const crowdU = { uTime: { value: 0 } };
  fanMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = crowdU.uTime;
    sh.vertexShader = 'attribute float aFrame; attribute float aPhase; attribute float aAng; uniform float uTime;\n' + sh.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv = vec2((aFrame + uv.x) / ${FR}.0, uv.y);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float bob = max(0.0, sin(uTime * 2.4 + aPhase)) * 0.05;
        float wave = smoothstep(0.86, 1.0, sin(uTime * 0.9 - aAng * 2.0)) * 0.45;   // the Mexican wave going round the ground
        transformed.y += (bob + wave) * uv.y + wave * 0.15;
        transformed.x += sin(uTime * 1.7 + aPhase) * 0.03 * uv.y;`);
  };
  const crowd = new THREE.InstancedMesh(fanGeo, fanMat, fans.length);
  const aFrame = new Float32Array(fans.length), aPhase = new Float32Array(fans.length), aAng = new Float32Array(fans.length), m4 = new THREE.Matrix4();
  fans.forEach((f, i) => { m4.makeRotationY(f.ry); m4.setPosition(f.v); crowd.setMatrixAt(i, m4); aFrame[i] = Math.floor(Math.random() * FR); aPhase[i] = Math.random() * 6.28; aAng[i] = Math.atan2(f.v.z, f.v.x); });
  fanGeo.setAttribute('aFrame', new THREE.InstancedBufferAttribute(aFrame, 1)); fanGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(aPhase, 1)); fanGeo.setAttribute('aAng', new THREE.InstancedBufferAttribute(aAng, 1));
  crowd.frustumCulled = false; scene.add(crowd);
  // phone-camera flashes twinkling in the stands
  const NFL = 420, flG = new THREE.BufferGeometry(), flP = new Float32Array(NFL * 3), flS = new Float32Array(NFL);
  for (let i = 0; i < NFL; i++) { const f = fans[Math.floor(Math.random() * fans.length)]; flP.set([f.v.x, f.v.y + 1.05, f.v.z], i * 3); flS[i] = Math.random() * 100; }
  flG.setAttribute('position', new THREE.BufferAttribute(flP, 3)); flG.setAttribute('aSeed', new THREE.BufferAttribute(flS, 1));
  const flashes = new THREE.Points(flG, new THREE.ShaderMaterial({ uniforms: crowdU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA;
      void main(){ float t = uTime * 3.0 + aSeed * 7.0, k = floor(t); float r = fract(sin(k * 12.9898 + aSeed * 78.233) * 43758.5453);
        vA = step(.93, r) * (1.0 - fract(t)) ; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 260.0 * vA / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(1.0, .97, .92) * 3.0, vA * (1.0 - d * 2.0)); }` }));
  flashes.frustumCulled = false; scene.add(flashes);
  // giant screens over both end stands, showing the slide that is on now
  const scrC = document.createElement('canvas'); scrC.width = 1024; scrC.height = 512; const scrT = new THREE.CanvasTexture(scrC); scrT.colorSpace = THREE.SRGBColorSpace;
  function drawScreen(txt) { const g = scrC.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#1a0507'); bg.addColorStop(1, '#3a070c'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#d8202c'; g.fillRect(0, 0, 1024, 92); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 58px Heebo, Arial'; g.fillText('הפועל באר שבע · ילדים ג׳ לבן', 512, 48);
    let size = 120; g.font = `900 ${size}px Heebo, Arial`; while (g.measureText(txt).width > 940 && size > 50) { size -= 6; g.font = `900 ${size}px Heebo, Arial`; }
    g.fillText(txt, 512, 280); g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '700 40px Heebo, Arial'; g.fillText('המשולשים שלנו', 512, 440);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 1024, 1);   // LED rows
    scrT.needsUpdate = true; }
  drawScreen('המשולשים שלנו'); document.fonts?.ready.then(() => drawScreen('המשולשים שלנו'));
  [-1, 1].forEach((d) => { const S = new THREE.Group(); S.position.set(d * (PL / 2 + 22), 25, 0); S.rotation.y = -d * Math.PI / 2; scene.add(S);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(17, 9, .8), poleMatS); fr.position.z = -.45; S.add(fr);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshBasicMaterial({ map: scrT, toneMapped: false, fog: false })); S.add(sc);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.8, 8, .8), poleMatS); leg.position.set(0, -8, -.6); S.add(leg); });
  // a few big flags waving in the stands
  const bigFlag = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
    g.fillStyle = '#d8202c'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#fff'; g.fillRect(0, 64, 256, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() });
  bigFlag.onBeforeCompile = (sh) => { sh.uniforms.uTime = crowdU.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += sin(uTime * 4.0 + position.x * 2.5) * 0.25 * uv.x;'); };
  for (let i = 0; i < 10; i++) { const f = fans[Math.floor(Math.random() * fans.length)]; const F = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5, 12, 4), bigFlag);
    F.position.copy(f.v).add(new THREE.Vector3(0, 2.2, 0)); F.rotation.y = f.ry; scene.add(F); }

  // ---------- floodlight towers: glowing panels, a halo, and a soft beam through the haze ----------
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff4dc, toneMapped: false }), poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: .7, roughness: .35 });
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,246,225,1)'); gr.addColorStop(.15, 'rgba(255,240,210,.5)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const beamTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, 'rgba(255,245,220,0)'); gr.addColorStop(.7, 'rgba(255,245,220,.55)'); gr.addColorStop(1, 'rgba(255,245,220,.9)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); return new THREE.CanvasTexture(c); })();
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    const g = new THREE.Group(); g.position.set(a * (PL / 2 + 26), 0, b * (PWd / 2 + 24)); scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.45, .8, 38, 10), poleMat); pole.position.y = 19; g.add(pole);
    const head = new THREE.Group(); head.position.y = 38.5; g.add(head); g.updateMatrixWorld(); head.lookAt(0, 0, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7, 4.2, .4), poleMat); frame.position.z = -.25; head.add(frame);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const p = new THREE.Mesh(new THREE.CircleGeometry(.52, 16), glowMat); p.position.set(-2.6 + i * 1.3, -1.25 + j * 1.25, .01); head.add(p); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xfff1d6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .9 })); halo.scale.set(26, 26, 1); halo.position.z = .6; head.add(halo);
    // beam: an open cone from the lamp to the pitch, faint, additive
    const from = new THREE.Vector3(g.position.x, 38.5, g.position.z), to = new THREE.Vector3(a * 6, 0, b * 4), L = from.distanceTo(to);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 15, L, 32, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: .028, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false }));
    beam.position.copy(from).lerp(to, .5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()); scene.add(beam);
    const sp = new THREE.SpotLight(0xfff1d6, 260, 160, .42, .55, 1.3); sp.position.copy(from); sp.target.position.set(0, 0, 0); scene.add(sp, sp.target);
  });

  // ---------- players ----------
  const skin = new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: .7 }), hairM = new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: .9 });
  const shortM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .7 }), bootM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .5 });
  const numTex = (n, fg) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = fg; g.font = '900 92px Heebo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const contactMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .55, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.5, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })() });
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
    const cs = new THREE.Mesh(new THREE.CircleGeometry(.55, 24), contactMat); cs.rotation.x = -Math.PI / 2; cs.position.y = .012; P.add(cs);
    scene.add(P); return Object.assign(P, { legs, arms, ring, run: 0, to: new THREE.Vector3(), face: 0, shirt, n });
  }
  const reds = [player(0xd8202c, 0xd8202c, '8'), player(0xd8202c, 0xd8202c, '6'), player(0xd8202c, 0xd8202c, '10')];
  const blue = player(0x2f5fd8, 0x1d2c55, '5'), blue2 = player(0x2f5fd8, 0x1d2c55, '9');

  // a real kit painted on the athlete: regions are read from the bind (T-)pose, in metres (model is 1.8 m tall)
  const KITS = { red: { shirt: 0xd31f2b, trim: 0xffffff, shorts: 0xffffff, socks: 0xd31f2b }, blue: { shirt: 0x2a56c6, trim: 0xffffff, shorts: 0x15204a, socks: 0xffffff } };
  const SKINS = [0xc98d66, 0xe0ac86, 0x8d5a3b, 0xb87a52, 0xd9a07a], HAIRS = [0x1a120c, 0x3b2414, 0x0c0b0a, 0x5a3a1e, 0x241710], EYES = [0x3b2414, 0x4a6a3a, 0x2a1a10, 0x3d5a7a, 0x22150c];
  let kitN = 0;
  function kitMaterial(k, skin, hair, eye) {
    const mt = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 });
    mt.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { cShirt: { value: new THREE.Color(k.shirt) }, cTrim: { value: new THREE.Color(k.trim) }, cShorts: { value: new THREE.Color(k.shorts) },
        cSocks: { value: new THREE.Color(k.socks) }, cSkin: { value: new THREE.Color(skin) }, cHair: { value: new THREE.Color(hair) }, cEye: { value: new THREE.Color(eye) } });
      sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
      sh.fragmentShader = `varying vec3 vBind; uniform vec3 cShirt, cTrim, cShorts, cSocks, cSkin, cHair, cEye;
        // a painted face on the head, from the head's shape in the T-pose (chin 1.52 m, crown 1.81 m, eyes in the dip at 1.64 m)
        float ell(vec2 d, vec2 r) { return length(d / r); }
        vec3 face(vec3 p, float ax, float y) {
          vec3 skin = cSkin;
          skin *= 1.0 - smoothstep(1.56, 1.47, y) * .25 * step(p.z, .09);            // shadow under the chin
          bool front = p.z > .045;
          // hair: crown, a hairline across the forehead, sides above the ears, the back of the head
          float hairline = 1.712 + .02 * smoothstep(.02, .07, ax) - .01 * sin(ax * 90.);
          if (y > 1.775 || (front && y > hairline) || (!front && y > 1.655 && p.z > -.02 && ax > .06) || (p.z < -.02 && y > 1.615 && ax < .16) || (y > 1.70 && !front)) return cHair;
          if (!front) {
            if (ax > .07 && y > 1.6 && y < 1.67 && abs(p.z) < .035) return skin * .86;   // ears
            return skin;
          }
          // brows
          float by = 1.668 + .006 * (1. - pow((ax - .033) / .02, 2.));
          if (ax > .014 && ax < .053 && abs(y - by) < .0042) return mix(cHair, skin, .15);
          // eyes: white, iris, pupil, a dark upper lid
          vec2 e = vec2(ax - .033, y - 1.643);
          float r = ell(e, vec2(.0125, .0062));
          if (r < 1.0) {
            if (e.y > .0035 && r > .55) return vec3(.12, .08, .06);
            float ir = length(e - vec2(0., .0004));
            if (ir < .0022) return vec3(.02);
            if (ir < .0052) return cEye;
            return vec3(.93, .91, .88);
          }
          if (r < 1.25 && e.y > 0.) return skin * .72;                                  // lid crease
          // nose: soft side shading and nostrils
          if (ax < .02 && y > 1.598 && y < 1.64) skin *= 1. - .06 * smoothstep(.006, .016, ax) * smoothstep(1.64, 1.615, y);
          if (abs(ax - .008) < .0042 && abs(y - 1.602) < .0026) return skin * .45;
          // mouth: a small smile
          float my = 1.575 + ax * ax * 8.;
          if (ax < .021 && abs(y - my) < .0026 + .0012 * (1. - ax / .021)) return mix(skin, vec3(.42, .13, .12), .85);
          if (ax < .02 && y < my && y > my - .007) skin = mix(skin, vec3(.75, .4, .35), .25);    // lower lip
          // cheeks
          skin = mix(skin, vec3(.85, .45, .4), .12 * (1. - smoothstep(0., .025, length(vec2(ax - .047, y - 1.605)))));
          return skin;
        }
        vec3 kitColor(vec3 p) {
          float ax = abs(p.x), y = p.y;
          if (y < .085) return vec3(.05);                                   // boots
          if (y < .43) return (y > .40) ? cTrim : cSocks;                    // socks + top band
          if (y < .62) return cSkin;                                         // knees / thighs
          if (y < 1.0 && ax < .26) return (y > .975) ? cShirt : cShorts;     // shorts
          if ((y > 1.5 && ax < .13) || (y > 1.455 && ax < .065)) return face(p, ax, y);                     // head: hair, face, ears, neck
          if (ax > .44) return cSkin;                                        // forearms + hands
          if (ax > .41) return cTrim;                                        // sleeve cuff
          if (y > 1.43 && ax < .07 && p.z > 0.) return cTrim;                // collar
          if (ax > .17 && ax < .2 && y > .98 && y < 1.4) return mix(cShirt, cTrim, .6); // side stripe
          // club crest on the left chest: a round badge, white ring around the team colour
          float cr = length(vec2(p.x - .075, y - 1.31));
          if (p.z > .05 && cr < .03) return cr > .022 ? vec3(.95) : (cr < .012 ? cTrim : cShirt * 1.15);
          return cShirt;
        }
        float folds(vec3 p) { return .5 + .5 * sin(p.y * 70. + sin(p.x * 25.) * 2.) * sin(p.x * 40. + p.z * 30.); }\n` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = kitColor(vBind); if (vBind.y > .62 && vBind.y < 1.43 && abs(vBind.x) < .44) diffuseColor.rgb *= .93 + .07 * folds(vBind);');
    };
    return mt;
  }

  // hair with volume: a deformed half-sphere over the skull, tufted with noise, three styles
  const hairStrands = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, l = 6 + Math.random() * 14, v = 60 + Math.random() * 140; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y + l); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
  function hairGeo(style, seed) {
    const geo = new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * .62), v = geo.attributes.position, q = new THREE.Vector3();
    const R = (a) => { const x = Math.sin(a * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < v.count; i++) { q.fromBufferAttribute(v, i);
      const front = Math.max(0, q.z), drop = front * .55 + Math.max(0, -q.z) * (style === 2 ? -.15 : .05);   // hairline sits high at the forehead, lower at the nape
      const tuft = style === 1 ? .10 * Math.sin(q.x * 23 + seed) * Math.sin(q.z * 19) * Math.sin(q.y * 17) : style === 2 ? .045 * R(i) : .018 * R(i);
      const lift = 1 + tuft + (q.y > .6 ? (style === 2 ? .12 : .05) * (q.y - .6) : 0);
      v.setXYZ(i, q.x * .123 * lift, (q.y - drop * (1 - q.y)) * .108 * lift + .03, q.z * .132 * lift - .006); }
    geo.computeVertexNormals(); return geo; }
  let headLocal = null;
  // swap the simple figures for the rigged athlete once it loads (the simple ones stay if it fails)
  new GLTFLoader().load(ATHLETE, (g) => {
    const clip = (n) => g.animations.find((a) => a.name === n);
    g.scene.updateMatrixWorld(true);
    const H0 = g.scene.getObjectByName('mixamorig:Head'); if (H0) headLocal = H0.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(0, 1.66, 0));
    [...reds, blue, blue2].forEach((P) => {
      const m = SkeletonUtils.clone(g.scene); m.scale.set(.72, .8, .74);   // ~1.45 m and slimmer: a 10-year-old
      const kit = KITS[P.shirt === 0xd8202c ? 'red' : 'blue'], ki = (P.pid ?? kitN++), mat = kitMaterial(kit, SKINS[ki % SKINS.length], HAIRS[(ki * 2) % 5], EYES[(ki * 3) % 5]);
      m.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; o.material = mat; });
      const spine = m.getObjectByName('mixamorig:Spine2');
      if (spine && P.n) { const num = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: numTex(P.n, '#ffffff'), transparent: true, depthWrite: false }));
        num.position.set(0, 6, -13); num.rotation.y = Math.PI; spine.add(num); }
      const head = m.getObjectByName('mixamorig:Head');
      if (head && headLocal) { const hg = new THREE.Group(); hg.matrixAutoUpdate = false; hg.matrix.copy(headLocal); head.add(hg);
        const hm = new THREE.Mesh(hairGeo(ki % 3, ki * 1.7 + 1), new THREE.MeshStandardMaterial({ color: HAIRS[(ki * 2) % 5], roughness: .75, bumpMap: hairStrands, bumpScale: 2.5, map: hairStrands }));
        hm.castShadow = true; hg.add(hm); }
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
  function ballTex2() {   // equirectangular map of a truncated icosahedron: pentagons at the 12 icosahedron vertices
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 1024, 512);
    const verts = [[90, 0], [-90, 0]]; for (let i = 0; i < 5; i++) { verts.push([26.565, i * 72]); verts.push([-26.565, i * 72 + 36]); }
    g.fillStyle = '#141414';
    verts.forEach(([lat, lon]) => { const R = 20; for (let k = -1; k <= 1; k++) { g.beginPath();
      for (let j = 0; j <= 40; j++) { const a = j / 40 * Math.PI * 2, ang = Math.cos(Math.PI / 5) / Math.cos(((a + Math.PI / 2) % (Math.PI * 2 / 5)) - Math.PI / 5);
        const dl = Math.sin(a) * R * ang, dn = Math.cos(a) * R * ang / Math.max(.2, Math.cos((lat + dl) * Math.PI / 180));
        const la = lat + dl, lo = lon + dn + k * 360; const x = (lo + 180) / 360 * 1024, y = (90 - la) / 180 * 512; j ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.fill(); } });
    g.fillStyle = '#141414'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 498, 1024, 14);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const BR = .105; let flightT = .8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 32, 24), new THREE.MeshPhysicalMaterial({ map: ballTex2(), roughness: .38, clearcoat: 1, clearcoatRoughness: .25 })); ball.castShadow = true; scene.add(ball);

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

  // ---------- celebration: fireworks over the stands, confetti over the pitch (podium + end only) ----------
  const FW = 8, FWN = 110, fwG = new THREE.BufferGeometry(), fwPos = new Float32Array(FW * FWN * 3), fwCol = new Float32Array(FW * FWN * 3), fwVel = new Float32Array(FW * FWN * 3), fwAge = new Float32Array(FW).fill(9);
  fwG.setAttribute('position', new THREE.BufferAttribute(fwPos, 3)); fwG.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  const fwMat = new THREE.PointsMaterial({ size: 1.8, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 1 });
  const fireworks = new THREE.Points(fwG, fwMat); fireworks.frustumCulled = false; fireworks.visible = false; scene.add(fireworks);
  const FWC = [[1, .25, .25], [1, 1, 1], [1, .8, .35], [1, .4, .45]]; let fwNext = 0, fwI = 0;
  function burst() { const b = fwI++ % FW, a = Math.random() * 6.28, R = 40 + Math.random() * 20, c = new THREE.Vector3(Math.cos(a) * R, 30 + Math.random() * 14, Math.sin(a) * R * .7), col = FWC[Math.floor(Math.random() * 4)];
    fwAge[b] = 0; for (let i = 0; i < FWN; i++) { const k = (b * FWN + i) * 3, u = Math.random() * 2 - 1, th = Math.random() * 6.28, sp = 9 + Math.random() * 4, sq = Math.sqrt(1 - u * u);
      fwPos.set([c.x, c.y, c.z], k); fwVel.set([sq * Math.cos(th) * sp, u * sp, sq * Math.sin(th) * sp], k); fwCol.set(col, k); } }
  const NCF = 700, cfMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.32, .46), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NCF), cf = [];
  for (let i = 0; i < NCF; i++) { cf.push({ p: new THREE.Vector3(rnd(-30, 30), rnd(0, 30), rnd(-20, 20)), r: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), s: rnd(2, 6), v: rnd(1.2, 2.4) });
    cfMesh.setColorAt(i, new THREE.Color([0xd8202c, 0xffffff, 0xd8202c, 0xffc94a][i % 4])); }
  cfMesh.frustumCulled = false; cfMesh.visible = false; scene.add(cfMesh); const cfO = new THREE.Object3D();
  function celebrate(dt) { const on = (mode === 'podium' || mode === 'end') && !RM; fireworks.visible = cfMesh.visible = on; if (!on) return;
    fwNext -= dt; if (fwNext <= 0) { burst(); fwNext = .5 + Math.random() * .9; }
    for (let b = 0; b < FW; b++) { if (fwAge[b] > 3) { for (let i = 0; i < FWN; i++) fwCol.fill(0, (b * FWN + i) * 3, (b * FWN + i) * 3 + 3); continue; } fwAge[b] += dt; const f = Math.max(0, 1 - fwAge[b] / 2.6);
      for (let i = 0; i < FWN; i++) { const k = (b * FWN + i) * 3; fwVel[k + 1] -= 6 * dt; for (let j = 0; j < 3; j++) { fwVel[k + j] *= 1 - 1.4 * dt; fwPos[k + j] += fwVel[k + j] * dt; } const c = fwCol; c[k] *= f > 0 ? Math.pow(f, dt * 2) : 0; c[k + 1] *= f > 0 ? Math.pow(f, dt * 2.4) : 0; c[k + 2] *= f > 0 ? Math.pow(f, dt * 2.6) : 0; } }
    fwG.attributes.position.needsUpdate = true; fwG.attributes.color.needsUpdate = true;
    cf.forEach((c, i) => { c.p.y -= c.v * dt; c.p.x += Math.sin(clock * 1.3 + i) * dt * .6; if (c.p.y < 0) { c.p.y = 26 + Math.random() * 6; }
      c.r.x += c.s * dt; c.r.y += c.s * .7 * dt; cfO.position.copy(c.p); cfO.rotation.copy(c.r); cfO.updateMatrix(); cfMesh.setMatrixAt(i, cfO.matrix); });
    cfMesh.instanceMatrix.needsUpdate = true; }

  // ---------- post: bloom on lights / lines ----------
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType })); comp.setPixelRatio(1); comp.setSize(W, H);
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .6, .5, .92); comp.addPass(bloom);
  comp.addPass(new OutputPass());
  // broadcast look: soft vignette + a little film grain
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uT) * 43758.5453); }
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - .5; c.rgb *= 1. - dot(d, d) * .55; c.rgb += (h(vUv * 1000.) - .5) * .025; gl_FragColor = c; }` });
  comp.addPass(grade);

  // ---------- cameras per slide ----------
  // shift: where the action sits on screen (-1 left .. 1 right); text lives on the right in our RTL slides
  const VIEWS = {
    lobby: { r: 38, h: 16, a: .35, spin: .035, shift: 0, dim: .55 },
    title: { r: 5, h: 7.5, a: -.55, spin: .02, shift: -.4, dim: 1, tv: true },
    chapter: { r: 21, h: 6, a: .9, spin: .025, shift: -.42, dim: 1 },
    podium: { r: 40, h: 17, a: 2.4, spin: .03, shift: 0, dim: .62 },
    end: { r: 34, h: 12, a: -2.2, spin: .04, shift: 0, dim: .66 },
  };
  let tvx = 0, mode = null, vis = 0, want = 0, ang = 0, camR = 30, camH = 10, camShift = 0, look = new THREE.Vector3(), chapN = 1;
  function setMode(t) {
    if (dead) return;
    const on = !!SHOW[t] && !RM_OFF; want = on ? 1 : 0;
    if (!on) return;
    if (t === 'chapter') { const n = parseInt(document.querySelector('.chap .cnum')?.textContent) || 1; chapN = n; }
    const v = VIEWS[t]; const was = mode; mode = t;
    if (was !== t || t === 'chapter') ang = v.a + (t === 'chapter' ? chapN * 1.25 : 0);
    cv.style.setProperty('--dim', v.dim); document.body.dataset.v3 = t;
    setTimeout(() => { const h = document.querySelector('.view h1, .view h2, .view .ctitle'); drawScreen(t === 'podium' ? 'כל הכבוד!' : t === 'end' ? 'נתראה במגרש!' : (h?.textContent || 'המשולשים שלנו').trim().slice(0, 40)); }, 120);
    loop();
  }
  const RM_OFF = false;

  // ---------- loop ----------
  let last = performance.now(), running = false, clock = 0;
  const perf = { t: 0, n: 0, lv: 0, done: false };
  function loop() { if (REC) return; if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  // v16: ?rec – the stadium is filmed once into short videos (js/stagevid.js plays them); here a frame is stepped by hand
  const REC = /[?&]rec\b/.test(location.search);
  function frame(now) {
    const raw = (now - last) / 1000, dt = REC ? raw : Math.min(.05, raw); last = now; clock += dt;
    if (REC) vis = want;
    vis += (want - vis) * Math.min(1, dt * 3.2); cv.style.opacity = (vis * (+cv.style.getPropertyValue('--dim') || 1)).toFixed(3); shade.style.opacity = vis.toFixed(3);
    if (want === 0 && vis < .01) { running = false; cv.style.opacity = 0; return; }
    if (document.hidden) { running = false; return; }
    play(RM || (window.STAGE3D && STAGE3D.pause) ? 0 : dt);
    const v = VIEWS[mode] || VIEWS.lobby;
    if (!RM) ang += v.spin * dt;
    camR += (v.r - camR) * Math.min(1, dt * 1.6); camH += (v.h - camH) * Math.min(1, dt * 1.6); camShift += (v.shift - camShift) * Math.min(1, dt * 1.6);
    const c = new THREE.Vector3(0, 0, 0); reds.forEach((r) => c.add(r.position)); c.multiplyScalar(1 / 3); if (window.STAGE3D && STAGE3D.focus != null) c.copy(reds[STAGE3D.focus].position);   // debug close-up
    look.lerp(c, Math.min(1, dt * 1.4));
    if (v.tv && !(window.STAGE3D && STAGE3D.focus != null)) {
      tvx += (ball.position.x - tvx) * Math.min(1, dt * .9);
      cam.position.set(tvx * .85 + Math.sin(clock * .23) * .3, camH + Math.sin(clock * .31) * .08, PWd / 2 + camR);
      look.set(tvx, 0, ball.position.z * .5);
      if (cam.fov !== 21) { cam.fov = 21; cam.updateProjectionMatrix(); }
    } else { cam.position.set(look.x + Math.cos(ang) * camR, camH, look.z + Math.sin(ang) * camR); if (cam.fov !== FOV0) { cam.fov = FOV0; cam.updateProjectionMatrix(); } }
    key.position.set(look.x - 30, 48, look.z + 22); key.target.position.copy(look);
    cam.lookAt(look.x, (window.STAGE3D && STAGE3D.lookY) || 1, look.z);
    cam.setViewOffset(W, H, -camShift * W * .5, 0, W, H);
    // crowd, flags, LED boards, film grain: all driven by time
    if (!RM) { crowdU.uTime.value = clock; boards.forEach((t) => (t.offset.x = (clock * .035) % 1)); cornerFlags.forEach((f, i) => (f.rotation.y = Math.sin(clock * 3 + i) * .35)); }
    grade.uniforms.uT.value = clock % 10; celebrate(dt);
    comp.render(dt);
    // weak laptop on the projector? render smaller (CSS scales it up) and keep it smooth
    // a hidden / covered window pauses frames – that is not a slow laptop: don't count it
    if (REC) return;
    if (document.hidden || raw > .25) { perf.t = 0; perf.n = 0; } else { perf.t += raw; perf.n++; }
    if (perf.t > 2) { const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
      if (fps < 40 && perf.lv < 3) { perf.lv++;
        if (perf.lv <= 2) { const k = perf.lv === 1 ? .72 : .5; renderer.setSize(W * k, H * k, false); comp.setSize(W * k, H * k); }
        if (perf.lv === 2) { renderer.shadowMap.enabled = false; bloom.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
        if (perf.lv === 3) { off3d(false); return; } } }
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
  window.STAGE3D = { setMode, VIEWS, get on() { return want; },
    // recording: step one frame of exactly dt seconds and hand back the picture
    step(dt) { running = false; frame(last + dt * 1000); return cv.toDataURL('image/jpeg', .93); } };
}
