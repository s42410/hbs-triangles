/* How to fix a picture that has no triangle: the smallest move of ONE teammate that makes a triangle,
   found by trying spots around him with the same rules (TRI.judge). Also used for "tap where he should stand". */
(function (root) {
  const T = root.TRI;
  const inside = (p) => p[0] > 2 && p[0] < 58 && p[1] > 2 && p[1] < 38;
  const free = (p, s, skip) => [s.car, ...s.opp, ...s.mates.filter((m, i) => i !== skip).map((m) => m.p)].every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.6);
  const withMate = (s, i, p) => ({ car: s.car, opp: s.opp, mates: s.mates.map((m, k) => (k === i ? { n: m.n, p } : m)) });

  // a spot is "good" when the triangle holds with some room to spare (not on the edge of a rule)
  function margin(s) {
    const j = T.judge(s); if (!j.tri) return -1;
    const b = j.best, R = T.R;
    const pa = s.mates[b.pair[0]].p, pb = s.mates[b.pair[1]].p, depth = Math.max(Math.abs(pa[0] - s.car[0]), Math.abs(pb[0] - s.car[0]), b.stag) - R.FLAT;
    const dist = Math.min(...b.pair.map((i) => { const d = j.opts[i].d; return Math.min(d - R.MIN_D, R.MAX_D - d); }));
    return Math.min(b.ang - R.MIN_ANG, depth * 6, dist * 4);
  }

  function fix(s, deep) {
    if (T.judge(s).tri) return null;
    let best = null;
    s.mates.forEach((m, i) => {
      for (let r = 1; r <= 12; r += 0.5) for (let a = 0; a < 360; a += 10) {
        const p = [m.p[0] + r * Math.cos(a * Math.PI / 180), m.p[1] + r * Math.sin(a * Math.PI / 180)];
        if (!inside(p) || !free(p, s, i)) continue;
        const k = margin(withMate(s, i, p)); if (k < 14) continue;
        const cost = r - k * 0.02;
        if (!best || cost < best.cost) best = { i, n: m.n, from: m.p, to: p.map((v) => +v.toFixed(1)), cost, r };
      }
    });
    if (!best) return deep ? null : fix2(s);
    best.scene = withMate(s, best.i, best.to);
    best.say = say(best.from, best.to);
    return best;
  }
  // two teammates both badly placed (e.g. both on top of the ball): open the first one, then fix the second
  function fix2(s) {
    for (let i = 0; i < s.mates.length; i++) {
      const m = s.mates[i]; let open = null;
      for (let r = 4; r <= 12 && !open; r += 1) for (let a = 0; a < 360 && !open; a += 15) {
        const p = [m.p[0] + r * Math.cos(a * Math.PI / 180), m.p[1] + r * Math.sin(a * Math.PI / 180)];
        if (inside(p) && free(p, s, i) && T.option(s.car, p, s.opp).ok) open = p.map((v) => +v.toFixed(1));
      }
      if (!open) continue;
      const s1 = withMate(s, i, open), f = fix(s1, true);
      if (f && f.i !== i) return { ...f, first: { i, n: m.n, from: m.p, to: open, say: say(m.p, open) }, from: f.from };
    }
    return null;
  }
  // a simple direction for kids. On our pictures: right = forward, up = toward the top touchline.
  function say(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], w = [];
    if (Math.abs(dx) > 1.5) w.push(dx > 0 ? 'קדימה' : 'אחורה');
    if (Math.abs(dy) > 1.5) w.push(dy < 0 ? 'למעלה' : 'למטה');
    return w.join(' ו') || 'צעד קטן';
  }

  // best spot for the "mover" in a tap question (used to show the answer)
  function bestSpot(s, mover) {
    let best = null;
    for (let x = 4; x < 57; x += 1) for (let y = 3; y < 38; y += 1) {
      const p = [x, y], sc = { car: s.car, opp: s.opp, mates: [...s.mates, { n: mover, p }] };
      if (!free(p, sc, sc.mates.length - 1)) continue;
      const k = margin(sc); if (k < 0) continue;
      const d = Math.hypot(x - s.car[0], y - s.car[1]), score = Math.min(k, 20) - Math.abs(d - 9) * 2 + Math.max(-6, Math.min(x - s.car[0], 8)) * 1.5;
      if (!best || score > best.score) best = { p, score };
    }
    return best && best.p;
  }
  const tapOk = (s, mover, p) => inside(p) && T.judge({ car: s.car, opp: s.opp, mates: [...s.mates, { n: mover, p }] }).tri;

  root.FIX = { fix, bestSpot, tapOk, say };
  if (typeof module !== 'undefined') module.exports = root.FIX;
})(typeof window !== 'undefined' ? window : globalThis);
