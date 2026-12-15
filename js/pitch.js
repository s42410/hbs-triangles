/* Draws one moment on a 9v9 pitch (60 x 40 m) as SVG. Players keep their element between pictures,
   so moving from one picture to the next animates them. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const PW = 60, PH = 40;
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  function Pitch(host, opts = {}) {
    this.host = host; this.full = !!opts.full;
    const svg = this.svg = el('svg', { class: 'pitch', viewBox: `0 0 ${PW} ${PH}`, preserveAspectRatio: 'xMidYMid meet' }, host);
    const defs = el('defs', {}, svg);
    defs.innerHTML = `
      <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7a43"/><stop offset="1" stop-color="#145c31"/></linearGradient>
      <radialGradient id="shadowG" cx="0" cy="0.5" r="1"><stop offset="0" stop-color="#05070c" stop-opacity=".72"/><stop offset="1" stop-color="#05070c" stop-opacity="0"/></radialGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".35" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="drop" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy=".25" stdDeviation=".3" flood-color="#000" flood-opacity=".55"/></filter>`;
    const field = el('g', { class: 'field' }, svg);
    el('rect', { x: -20, y: -20, width: PW + 40, height: PH + 40, fill: '#0f4a28' }, field);
    el('rect', { x: 0, y: 0, width: PW, height: PH, fill: 'url(#grass)' }, field);
    for (let i = 0; i < 12; i += 2) el('rect', { x: i * 5, y: 0, width: 5, height: PH, fill: 'rgba(255,255,255,.035)' }, field);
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
  }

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
      el('ellipse', { class: 'foot', cx: 0, cy: .9, rx: 1.25, ry: .42 }, g);
      const t = el('g', { class: 'tok' }, g);
      el('circle', { class: 'body', r: 1.15 }, t);
      el('text', { class: 'num', y: .42 }, t).textContent = label ?? '';
      if (kind === 'car') el('circle', { class: 'ball', cx: 1.05, cy: .95, r: .42 }, t);
      g.style.transform = `translate(${p[0]}px,${p[1]}px) scale(.01)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${p[0]}px,${p[1]}px)`; }));
    } else g.style.transform = `translate(${p[0]}px,${p[1]}px)`;
    g.classList.remove('gone'); g.dataset.keep = '1';
    return g;
  };

  // mode: 'plain' (no hints) | 'answer' (lanes, shadows, triangle) | 'lanes' (lanes only)
  Pitch.prototype.show = function (s, mode = 'plain', opt = {}) {
    for (const k in this.nodes) delete this.nodes[k].dataset.keep;
    this.frame(opt.frameScene || s, opt.pad);
    this.player('c', s.car, 'car', opt.carLabel ?? '');
    s.mates.forEach((m) => this.player('m' + m.n, m.p, 'mate', m.n));
    s.opp.forEach((o, i) => this.player('o' + i, o, 'opp', ''));
    (s.extra || []).forEach((m) => this.player('x' + m.n, m.p, 'mate', m.n));
    for (const k in this.nodes) if (!this.nodes[k].dataset.keep) this.nodes[k].classList.add('gone');
    this.under.innerHTML = ''; this.mid.innerHTML = ''; this.over.innerHTML = '';
    if (!opt.keepGhost) { this.gh.innerHTML = ''; this.zn.innerHTML = ''; }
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
