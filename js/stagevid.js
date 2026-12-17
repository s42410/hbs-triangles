/* v17 · behind the big moments: a live tactics board, not a 3D stadium.
   Coach 17.12: the 3D (and even the filmed stadium) still stuttered. So the default is now a flat night pitch, painted once,
   with our three players passing and moving in a triangle on top: only `transform` and `opacity` change – the cheapest
   thing a browser can animate. And it teaches while it plays: pass → the passer moves → a new triangle → two options.
   Keys: 3 = board → filmed stadium → off → board · L = the old live 3D (heaviest). */
(function () {
  const SHOW = { lobby: 1, title: 1, chapter: 1, podium: 1, end: 1 };
  const DIM = { lobby: 1, title: 1, chapter: 1, podium: .55, end: .6 };
  const pref = () => { try { return localStorage.getItem('tri-3d') || ''; } catch (e) { return ''; } };
  const setPref = (v) => { try { v ? localStorage.setItem('tri-3d', v) : localStorage.removeItem('tri-3d'); } catch (e) {} };
  const REC = /[?&]rec\b/.test(location.search);

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === '3') { const p = pref(); setPref(p === '' ? 'video' : p === 'video' ? 'off' : ''); location.reload(); }
    if (e.key === 'l' || e.key === 'L' || e.key === 'ך') { setPref(pref() === 'live' ? '' : 'live'); location.reload(); }
  });

  if (REC || pref() === 'live') { import('./stage3d.js?v=17a'); return; }
  if (pref() === 'off' || /[?&]no3d/.test(location.search)) return;

  const app = document.getElementById('app'), bg = app.querySelector('.bg');
  const shade = document.createElement('div'); shade.className = 'st3d-shade';
  document.body.classList.add('has3d');

  // ---------- the filmed stadium (key 3 once) ----------
  if (pref() === 'video') {
    const box = document.createElement('div'); box.className = 'st3d st3v'; bg.after(box); box.after(shade);
    const V = {};
    Object.keys(SHOW).forEach((m) => {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = m === 'lobby' ? 'auto' : 'metadata';
      v.src = `media/stage/${m}.mp4`; v.onerror = () => { v.dataset.bad = 1; };
      box.appendChild(v); V[m] = v;
    });
    let cur = null;
    const sync = () => {
      const t = document.body.dataset.slide, on = !!SHOW[t] && V[t] && !V[t].dataset.bad;
      box.classList.toggle('on', on); shade.style.opacity = on ? 1 : 0;
      if (!on) { if (cur) setTimeout(() => { if (!box.classList.contains('on')) cur && cur.pause(); }, 700); return; }
      document.body.dataset.v3 = t; box.style.setProperty('--dim', DIM[t]);
      if (cur !== V[t]) { const was = cur; cur = V[t]; cur.classList.add('on'); cur.play().catch(() => {});
        if (was) { was.classList.remove('on'); setTimeout(() => was.pause(), 700); }
        Object.values(V).forEach((v) => { if (v.preload !== 'auto') v.preload = 'auto'; }); } else cur.play().catch(() => {});
    };
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-slide'] });
    sync(); window.STAGEVID = { sync }; return;
  }

  // ---------- the tactics board (default) ----------
  const box = document.createElement('div'); box.className = 'st3d sb'; bg.after(box); box.after(shade);
  // the pitch: painted once (stripes + chalk lines), never repainted
  box.innerHTML = `<div class="sb-pitch"><svg viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="rgba(255,255,255,.22)" stroke-width="4">
        <rect x="90" y="90" width="1740" height="900" rx="4"/><line x1="960" y1="90" x2="960" y2="990"/><circle cx="960" cy="540" r="130"/>
        <rect x="90" y="300" width="230" height="480"/><rect x="90" y="420" width="80" height="240"/>
        <rect x="1600" y="300" width="230" height="480"/><rect x="1750" y="420" width="80" height="240"/>
        <path d="M320 455 A120 120 0 0 1 320 625"/><path d="M1600 455 A120 120 0 0 0 1600 625"/></g>
      <rect x="60" y="470" width="30" height="140" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="4"/></svg></div>
    <svg class="sb-tri" viewBox="0 0 1920 1080" aria-hidden="true"><polygon points=""/></svg>
    <svg class="sb-lane" viewBox="0 0 1920 1080" aria-hidden="true"><line/></svg>
    ${['a', 'b', 'c'].map((k) => `<i class="sb-p us" data-k="${k}"></i>`).join('')}
    <i class="sb-p them" data-k="x"></i><i class="sb-p them" data-k="y"></i><i class="sb-ball"></i>
    <b class="sb-say"></b>`;
  const P = {}; box.querySelectorAll('.sb-p').forEach((e) => { P[e.dataset.k] = e; });
  const ball = box.querySelector('.sb-ball'), tri = box.querySelector('.sb-tri'), poly = tri.querySelector('polygon'),
    lane = box.querySelector('.sb-lane'), line = lane.querySelector('line'), say = box.querySelector('.sb-say');
  // the play, toward the goal on the left: who has the ball (h), where everyone stands
  const S = [
    { h: 'a', a: [1180, 560], b: [960, 370], c: [960, 760], x: [1040, 520], y: [700, 640] },
    { h: 'b', a: [720, 560], b: [960, 370], c: [960, 770], x: [900, 430], y: [690, 600], run: 'a' },
    { h: 'a', a: [720, 560], b: [500, 340], c: [780, 800], x: [770, 520], y: [560, 500], run: 'b' },
    { h: 'b', a: [330, 600], b: [500, 340], c: [560, 790], x: [560, 400], y: [380, 520], run: 'a' },
  ];
  const put = (e, p, ms) => { e.style.transitionDuration = ms + 'ms'; e.style.transform = `translate(${p[0]}px,${p[1]}px)`; };
  const pts = (s) => ['a', 'b', 'c'].map((k) => s[k].join(',')).join(' ');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k = 0, T = null, live = false;
  const later = (ms, f) => new Promise((r) => { T = setTimeout(() => { if (live) { f && f(); r(); } }, ms); });
  async function loop() {
    // reset: everyone back to the start, the triangle on
    const s0 = S[0]; ['a', 'b', 'c', 'x', 'y'].forEach((n) => put(P[n], s0[n], 0)); put(ball, s0.a, 0);
    poly.setAttribute('points', pts(s0)); box.classList.remove('fade'); tri.classList.add('on');
    for (k = 1; k < S.length && live; k++) {
      const a = S[k - 1], b = S[k];
      await later(1500);
      // the pass: a lane, then the ball travels
      tri.classList.remove('on'); line.setAttribute('x1', a[a.h][0]); line.setAttribute('y1', a[a.h][1]);
      line.setAttribute('x2', a[b.h][0]); line.setAttribute('y2', a[b.h][1]); lane.classList.add('on');
      await later(250); put(ball, a[b.h], 650);
      // pass and move: the passer runs into the space, the others shift, the defenders chase
      await later(500, () => { lane.classList.remove('on');
        ['a', 'b', 'c'].forEach((n) => put(P[n], b[n], 1100)); put(P.x, b.x, 1300); put(P.y, b.y, 1300);
        if (b.run) { say.textContent = 'מסרת? זוז!'; say.style.transform = `translate(${b[b.run][0]}px,${b[b.run][1] - 70}px)`; say.classList.add('on'); } });
      await later(1150, () => { say.classList.remove('on'); poly.setAttribute('points', pts(b)); tri.classList.add('on');
        say.textContent = 'שתי אפשרויות'; say.style.transform = `translate(${b[b.h][0]}px,${b[b.h][1] - 70}px)`; say.classList.add('on'); });
      await later(1100, () => say.classList.remove('on'));
    }
    if (!live) return;
    await later(1400, () => box.classList.add('fade'));
    await later(800); if (live) loop();
  }
  function start() { if (live || RM) return; live = true; loop(); }
  function stop() { live = false; clearTimeout(T); }
  ['a', 'b', 'c', 'x', 'y'].forEach((n) => put(P[n], S[0][n], 0)); put(ball, S[0].a, 0); poly.setAttribute('points', pts(S[0])); tri.classList.add('on');
  function sync() {
    const t = document.body.dataset.slide, on = !!SHOW[t];
    box.classList.toggle('on', on); shade.style.opacity = on ? 1 : 0;
    if (!on) return stop();
    document.body.dataset.v3 = t; box.style.setProperty('--dim', DIM[t]);
    if (!document.hidden) start();
  }
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-slide'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else sync(); });
  sync();
  window.STAGEVID = { sync };
})();
