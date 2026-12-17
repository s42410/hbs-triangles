/* Draws one moment on a 9v9 pitch (60 x 40 m) as SVG. Players keep their element between pictures,
   so moving from one picture to the next animates them. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const PW = 60, PH = 40;
  const JERSEY = 'M-.75,-1.15 L-1.45,-.85 L-1.8,.1 L-1.15,.35 L-1.05,-.15 L-1.05,1.25 L1.05,1.25 L1.05,-.15 L1.15,.35 L1.8,.1 L1.45,-.85 L.75,-1.15 Q0,-.55 -.75,-1.15Z';
  // a real-looking football: white with black patches
  function ballEl(g, x, y) { g.setAttribute('transform', `translate(${x},${y})`); const b = el('g', { class: 'bspin' }, g);
    el('circle', { class: 'bw', r: .55 }, b); el('path', { class: 'bp', d: 'M0,-.2 L.19,-.06 L.12,.16 L-.12,.16 L-.19,-.06Z M0,-.55 L0,-.2 M.52,-.17 L.19,-.06 M.32,.45 L.12,.16 M-.32,.45 L-.12,.16 M-.52,-.17 L-.19,-.06' }, b); return g; }
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  function Pitch(host, opts = {}) {
    this.host = host; this.full = !!opts.full;
    const svg = this.svg = el('svg', { class: 'pitch', viewBox: `0 0 ${PW} ${PH}`, preserveAspectRatio: 'xMidYMid meet' }, host);
    const defs = el('defs', {}, svg);
    defs.innerHTML = `
      <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a9150"/><stop offset=".55" stop-color="#1f7a42"/><stop offset="1" stop-color="#14592f"/></linearGradient>
      <radialGradient id="light" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
      <filter id="turf" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <radialGradient id="shadowG" cx="0" cy="0.5" r="1"><stop offset="0" stop-color="#05070c" stop-opacity=".72"/><stop offset="1" stop-color="#05070c" stop-opacity="0"/></radialGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".35" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="drop" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy=".25" stdDeviation=".3" flood-color="#000" flood-opacity=".55"/></filter>`;
    const field = el('g', { class: 'field' }, svg);
    el('rect', { x: -20, y: -20, width: PW + 40, height: PH + 40, fill: '#0f4a28' }, field);
    el('rect', { x: 0, y: 0, width: PW, height: PH, fill: 'url(#grass)' }, field);
    for (let i = 0; i < 12; i += 2) el('rect', { x: i * 5, y: 0, width: 5, height: PH, fill: 'rgba(255,255,255,.045)' }, field);
    // v17: the noise-turf filter was re-drawn on every move – the pitch stripes are enough
    //     el('rect', { x: -20, y: -20, width: PW + 40, height: PH + 40, filter: 'url(#turf)', opacity: .5 }, field);
    el('rect', { x: -20, y: -20, width: PW + 40, height: PH + 40, fill: 'url(#light)' }, field);
    const L = el('g', { class: 'lines', fill: 'none', stroke: 'rgba(255,255,255,.75)', 'stroke-width': .22 }, field);
    el('rect', { x: 0, y: 0, width: PW, height: PH }, L);
    el('line', { x1: PW / 2, y1: 0, x2: PW / 2, y2: PH }, L);
    el('circle', { cx: PW / 2, cy: PH / 2, r: 6 }, L);
    el('circle', { cx: PW / 2, cy: PH / 2, r: .3, fill: 'rgba(255,255,255,.75)' }, L);
    [0, PW].forEach((x) => { const s = x ? -1 : 1;
      el('rect', { x: x ? PW - 13 : 0, y: PH / 2 - 10, width: 13, height: 20 }, L);
      el('rect', { x: x ? PW - 5 : 0, y: PH / 2 - 5, width: 5, height: 10 }, L);
      el('rect', { x: x ? PW : -1.2, y: PH / 2 - 3, width: 1.2, height: 6, stroke: 'rgba(255,255,255,.9)' }, L);
      el('circle', { cx: x + s * 9, cy: PH / 2, r: .25, fill: 'rgba(255,255,255,.75)' }, L); });
    this.arrow = el('g', { class: 'atk' }, svg);
    this.arrow.innerHTML = `<text x="${PW - 1.2}" y="${PH - 1.2}" text-anchor="end">ההתקפה שלנו →</text>`;
    this.zn = el('g', { class: 'zone' }, svg);       // tap answers: the green area + everyone's spot
    this.under = el('g', { class: 'under' }, svg);   // shadows, lanes, triangle
    this.mid = el('g', { class: 'mid' }, svg);
    this.gh = el('g', { class: 'ghosts' }, svg);     // where a player moved from
    this.top = el('g', { class: 'top' }, svg);       // players
    this.over = el('g', { class: 'over' }, svg);     // labels
    this.nodes = {};
    if (!opts.noEdit && root.Pitch.onEdit) this.editable();
  }

  // the coach can grab any player (ball, teammate, opponent) and move him; the rules are checked again on drop
  Pitch.prototype.editable = function () {
    const svg = this.svg; let hold = null, moved = false;
    const pt = (e) => { const q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const r = q.matrixTransform(svg.getScreenCTM().inverse()); return [r.x, r.y]; };
    const list = () => { const c = this.cur; if (!c) return []; return [[c.cn != null ? 'm' + c.cn : 'c', c.car], ...c.mates.map((m) => ['m' + m.n, m.p]), ...c.opp.map((o, i) => ['o' + i, o])]; };
    svg.addEventListener('pointerdown', (e) => {
      if (!this.cur || (Pitch.canEdit && !Pitch.canEdit())) return;
      // the browser knows which player is under the finger, even on the tilted 3D board
      const hit = e.target.closest && e.target.closest('.pl'), keys = list().map(([k]) => k);
      hold = hit ? keys.find((k) => this.nodes[k] === hit) || null : null;
      if (!hold) { const p = pt(e); let bd = 2.6; list().forEach(([k, q]) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd && this.nodes[k]) { bd = d; hold = k; } }); }
      if (!hold) return;
      const bd = svg.closest('.board'); if (bd && bd.classList.contains('tilt')) { bd.classList.add('flatnow'); bd.classList.remove('tilt'); }
      e.preventDefault(); e.stopPropagation(); moved = false;
      if (!this.orig) this.orig = JSON.parse(JSON.stringify(this.cur));
      svg.setPointerCapture(e.pointerId); this.nodes[hold].classList.add('held');
    });
    svg.addEventListener('pointermove', (e) => {
      if (!hold) return; const p = pt(e), c = this.cur, q = [Math.max(.5, Math.min(59.5, +p[0].toFixed(1))), Math.max(.5, Math.min(39.5, +p[1].toFixed(1)))];
      if (hold === 'c' || hold === 'm' + c.cn) { c.car = q; if (this.ballG) { this.ballG.style.transition = 'none'; this.ballG.style.transform = `translate(${q[0] + 1.25}px,${q[1] + 1.2}px)`; } } else if (hold[0] === 'm') c.mates.find((m) => 'm' + m.n === hold).p = q; else c.opp[+hold.slice(1)] = q;
      const n = this.nodes[hold]; n.style.transition = 'none'; n.style.transform = `translate(${q[0]}px,${q[1]}px)`; moved = true;
    });
    const up = () => { if (!hold) return; const n = this.nodes[hold]; n.style.transition = ''; if (this.ballG) this.ballG.style.transition = ''; n.classList.remove('held'); hold = null;
      if (moved) Pitch.onEdit(this, this.cur); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.classList.add('editable');
  };
  // back to the picture as it was before the coach moved anyone
  Pitch.prototype.resetEdit = function () { const o = this.orig; this.orig = null; return o; };

  Pitch.prototype.frame = function (s, pad = 9) {
    if (this.full) return this.svg.setAttribute('viewBox', `-1.5 -1.5 ${PW + 3} ${PH + 3}`);
    const pts = [s.car, ...s.mates.map((m) => m.p), ...s.opp, ...Object.values(s.spots || {})];
    let x0 = Math.min(...pts.map((p) => p[0])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad;
    let y0 = Math.min(...pts.map((p) => p[1])) - pad, y1 = Math.max(...pts.map((p) => p[1])) + pad;
    let w = x1 - x0, h = y1 - y0; const ar = (this.host.clientWidth / this.host.clientHeight) || 16 / 9;
    if (w / h < ar) { const nw = h * ar; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y0 -= (nh - h) / 2; h = nh; }
    this.camera([x0, y0, w, h]);
  };
  // the camera glides to a new framing (like a TV tactics camera), instead of jumping
  Pitch.prototype.camera = function (to, ms = 900) {
    const vb = this.svg.viewBox.baseVal;
    if (!vb || !vb.width || this._fresh !== false) { this._fresh = false; this.svg.setAttribute('viewBox', to.map((v) => v.toFixed(2)).join(' ')); return; }
    const from = [vb.x, vb.y, vb.width, vb.height], t0 = performance.now();
    if (from.every((v, i) => Math.abs(v - to[i]) < .05)) return;
    cancelAnimationFrame(this._cam);
    const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.svg.setAttribute('viewBox', from.map((v, i) => (v + (to[i] - v) * e).toFixed(2)).join(' '));
      if (k < 1) this._cam = requestAnimationFrame(step); };
    this._cam = requestAnimationFrame(step);
  };

  // players: c = carrier, m<n> = teammate, o<i> = opponent, extra = more of our players (full pitch)
  Pitch.prototype.player = function (key, p, kind, label) {
    let g = this.nodes[key];
    if (!g) {
      g = this.nodes[key] = el('g', { class: `pl ${kind}` }, this.top);
      el('ellipse', { class: 'foot', cx: 0, cy: 1.35, rx: 1.7, ry: .6 }, g);
      el('ellipse', { class: 'ring', cx: 0, cy: 1.35, rx: 1.55, ry: .55 }, g);
      const t = el('g', { class: 'tok' }, g), f = el('g', { class: 'fig', style: `animation-delay:-${(Math.random() * 2.4).toFixed(2)}s` }, t);
      // a kid in a kit, seen from the TV camera: jersey with number, head, hair
      el('path', { class: 'body', d: JERSEY }, f);
      el('path', { class: 'trim', d: 'M-.75,-1.15 Q0,-.5 .75,-1.15 M-1.05,1.2 L1.05,1.2' }, f);
      el('circle', { class: 'head', cy: -1.62, r: .56 }, f);
      el('path', { class: 'hair', d: 'M-.56,-1.7 A.56,.56 0 0 1 .56,-1.7 Q0,-1.95 -.56,-1.7Z' }, f);
      el('text', { class: 'num', y: .62 }, f).textContent = label ?? '';
      if (kind === 'car') ballEl(el('g', { class: 'ball' }, t), 1.25, 1.2);
      if (kind !== 'opp' && label != null && root.LESSON && LESSON.POS(label)) el('text', { class: 'role', y: 2.75 }, g).textContent = LESSON.POS(label);   // position, not just a number
      g.style.transform = `translate(${p[0]}px,${p[1]}px) scale(.01)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${p[0]}px,${p[1]}px)`; }));
    } else {
      // he runs when he moves: faster stride + lean, for as long as the move takes
      const was = g._p; if (was && Math.hypot(was[0] - p[0], was[1] - p[1]) > .4) { g.classList.add('run'); clearTimeout(g._rt); g._rt = setTimeout(() => g.classList.remove('run'), 950); }
      g.style.transform = `translate(${p[0]}px,${p[1]}px)`;
    }
    g._p = p.slice();
    g.classList.remove('gone'); g.dataset.keep = '1';
    return g;
  };

  // mode: 'plain' (no hints) | 'answer' (lanes, shadows, triangle) | 'lanes' (lanes only)
  Pitch.prototype.show = function (s, mode = 'plain', opt = {}) {
    for (const k in this.nodes) delete this.nodes[k].dataset.keep;
    if (!opt.edit) { this.orig = null; this.svg.classList.remove('edited'); }
    this.cur = { cn: s.cn, car: s.car.slice(), mates: s.mates.filter((m) => m.n != null).map((m) => ({ n: m.n, p: m.p.slice() })), opp: s.opp.map((o) => o.slice()) };
    if (!opt.noFrame) this.frame(opt.frameScene || s, opt.pad);
    // s.cn: the carrier is a numbered player (he keeps his token when the ball moves on), the ball travels on its own
    if (s.cn != null) {
      this.player('m' + s.cn, s.car, 'mate', s.cn).classList.add('hasball');
      if (!this.ballG) { this.ballG = el('g', { class: 'pball' }, this.top); ballEl(el('g', {}, this.ballG), 0, 0); }
      const bp = this.ballG._p; if (bp && Math.hypot(bp[0] - s.car[0], bp[1] - s.car[1]) > .5) { this.ballG.classList.add('roll'); clearTimeout(this.ballG._rt); this.ballG._rt = setTimeout(() => this.ballG.classList.remove('roll'), 750); } this.ballG._p = s.car.slice();
      this.ballG.style.transform = `translate(${s.car[0] + 1.25}px,${s.car[1] + 1.2}px)`; this.ballG.classList.remove('gone');
    } else { this.player('c', s.car, 'car', opt.carLabel ?? ''); if (this.ballG) this.ballG.classList.add('gone'); }
    s.mates.forEach((m) => this.player('m' + m.n, m.p, 'mate', m.n));
    s.opp.forEach((o, i) => this.player('o' + i, o, 'opp', ''));
    (s.extra || []).forEach((m) => this.player('x' + m.n, m.p, 'mate', m.n));
    for (const k in this.nodes) { if (!this.nodes[k].dataset.keep) this.nodes[k].classList.add('gone'); if (k !== 'm' + s.cn) this.nodes[k].classList.remove('hasball'); }
    this.under.innerHTML = ''; this.mid.innerHTML = ''; this.over.innerHTML = '';
    if (!opt.keepGhost) { this.gh.innerHTML = ''; this.zn.innerHTML = ''; }
    (s.runs || []).forEach(([a, b]) => el('path', { class: 'runpath', d: `M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2 + (b[1] - a[1]) * .3},${(a[1] + b[1]) / 2 - (b[0] - a[0]) * .3} ${b[0]},${b[1]}` }, this.gh));
    if (s.spots) for (const [k, p] of Object.entries(s.spots)) {
      const g = el('g', { class: 'spot', style: `transform:translate(${p[0]}px,${p[1]}px)` }, this.mid);
      el('circle', { r: 1.5 }, g); el('text', { y: .55 }, g).textContent = k;
    }
    if (mode === 'plain') return null;
    const j = TRI.judge(s);
    if (mode === 'answer' || mode === 'shadows') s.opp.forEach((o) => this.shadow(s.car, o));
    // show the problem itself: the straight line, or the two at the same height
    if (mode === 'answer' && !j.tri && j.best && (j.why === 'line' || j.why === 'flat')) {
      const a = s.mates[j.best.pair[0]].p, b = s.mates[j.best.pair[1]].p;
      if (j.why === 'line') { const ext = (p, q, k) => [p[0] + (p[0] - q[0]) * k, p[1] + (p[1] - q[1]) * k];
        el('line', { class: 'probline', x1: ext(a, b, .25)[0], y1: ext(a, b, .25)[1], x2: ext(b, a, .25)[0], y2: ext(b, a, .25)[1] }, this.under); }
      else { const x = (a[0] + b[0]) / 2; el('line', { class: 'probline', x1: x, y1: Math.min(a[1], b[1]) - 3, x2: x, y2: Math.max(a[1], b[1]) + 3 }, this.under); }
    }
    if (mode === 'answer' && j.tri) {
      const a = s.mates[j.best.pair[0]].p, b = s.mates[j.best.pair[1]].p;
      el('polygon', { class: 'tri', points: [s.car, a, b].map((p) => p.join(',')).join(' ') }, this.under);
    }
    if (mode !== 'shadows') s.mates.forEach((m, i) => {
      const o = j.opts[i], d = Math.hypot(m.p[0] - s.car[0], m.p[1] - s.car[1]);
      el('line', { class: `lane ${o.ok ? 'ok' : 'no'}`, x1: s.car[0], y1: s.car[1], x2: m.p[0], y2: m.p[1], style: `--L:${d.toFixed(2)};animation-delay:${i * 260}ms` }, this.mid);
      if (!o.ok) { const t = o.by ? o.by : [(s.car[0] + m.p[0]) / 2, (s.car[1] + m.p[1]) / 2];
        const x = el('g', { class: 'xm', style: `transform:translate(${t[0]}px,${t[1] - 2.4}px);animation-delay:${500 + i * 260}ms` }, this.over);
        el('circle', { r: 1 }, x); el('path', { d: 'M-.45,-.45L.45,.45M.45,-.45L-.45,.45' }, x); }
    });
    return j;
  };

  // the area a defender hides from the ball
  Pitch.prototype.shadow = function (c, o) {
    const dx = o[0] - c[0], dy = o[1] - c[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const half = Math.atan2(TRI.R.LANE, d), L = 13, a = Math.atan2(uy, ux);
    const p1 = [o[0] + Math.cos(a + half) * L, o[1] + Math.sin(a + half) * L], p2 = [o[0] + Math.cos(a - half) * L, o[1] + Math.sin(a - half) * L];
    const w = TRI.R.LANE;
    const s1 = [o[0] - uy * w * .7, o[1] + ux * w * .7], s2 = [o[0] + uy * w * .7, o[1] - ux * w * .7];
    el('polygon', { class: 'shadow', points: [s1, p1, p2, s2].map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ') }, this.under);
  };

  // where a player stood before he moved: a faint ring + a dashed path
  Pitch.prototype.ghost = function (a, b) {
    el('circle', { class: 'ghost', cx: a[0], cy: a[1], r: 1.15 }, this.gh);
    el('line', { class: 'gpath', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, this.gh);
  };
  // the area where a rule holds, drawn as soft 1 m cells
  Pitch.prototype.zone = function (ok) {
    const g = el('g', { class: 'zcells' }, this.zn);
    for (let x = 2.5; x < 58; x += 1) for (let y = 2.5; y < 38; y += 1) if (ok([x, y])) el('rect', { x: x - .5, y: y - .5, width: 1.02, height: 1.02 }, g);
  };
  // one player's tap answer
  Pitch.prototype.dot = function (p, ok, label, delay = 0) {
    const g = el('g', { class: 'tdot ' + (ok ? 'ok' : 'no'), style: `transform:translate(${p[0]}px,${p[1]}px);--dl:${delay}ms` }, this.zn);
    el('circle', { r: .95 }, g); el('text', { y: .36 }, g).textContent = label || '';
  };

  Pitch.prototype.caption = function (p, text, cls = '') {
    const g = el('g', { class: 'cap ' + cls, style: `transform:translate(${p[0]}px,${p[1]}px)` }, this.over);
    el('text', {}, g).textContent = text; return g;
  };

  // a pass travels along a line
  Pitch.prototype.pass = function (a, b, ms = 700) {
    return new Promise((res) => {
      const g = el('circle', { class: 'ballrun', r: .5 }, this.over), t0 = performance.now();
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), u = 1 - Math.pow(1 - k, 3);
        g.setAttribute('cx', a[0] + (b[0] - a[0]) * u); g.setAttribute('cy', a[1] + (b[1] - a[1]) * u);
        if (k < 1) requestAnimationFrame(step); else { g.remove(); res(); } };
      requestAnimationFrame(step);
    });
  };

  root.Pitch = Pitch;
})(window);
