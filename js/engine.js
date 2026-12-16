/* Triangle rules, from youth-coaching sources (Coach OS, Spanish Football Desk, GameReps):
   the player with the ball needs TWO options AT THE SAME MOMENT, that ONE defender cannot block together:
   - each lane open: no opponent in it, and the teammate is not in a defender's "shadow" (behind him, seen from the ball)
   - not in a straight line: the two lanes at least 45 degrees apart (both on the same side, one behind the other,
     lets ONE defender cover both; one on each side of the ball is NOT a straight-line problem)
   - depth: not all three at the same height (a flat row across the pitch has no forward pass and no cover)
   - a defender right on the teammate = "marked" (not the same as hiding in a shadow)
   - distance: not on top of each other, not too far (about 5-16 m; kids: 8-10 steps)
   Units: metres. Pitch 60 x 40, we attack to the right (+x). */
(function (root) {
  const R = {
    LANE: 2.0,      // an opponent this close to the passing line cuts it (kids: a step and a half)
    MARK: 1.6,      // an opponent this close to the teammate marks him — not a free option
    APART: 3,       // two teammates closer than this to each other are one option, not two
    MIN_D: 5, MAX_D: 16,
    MIN_ANG: 45,
    FLAT: 3,        // all three within this many metres of the same height = a flat row
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (v) => Math.hypot(v[0], v[1]);
  function laneCut(a, b, opp) {
    const d = sub(b, a), L2 = d[0] * d[0] + d[1] * d[1];
    for (const o of opp) {
      const t = ((o[0] - a[0]) * d[0] + (o[1] - a[1]) * d[1]) / L2;
      if (t < 0.1 || t > 1.0) continue;
      const p = [a[0] + t * d[0], a[1] + t * d[1]];
      if (len(sub(o, p)) < R.LANE) return o;
    }
    return null;
  }
  function option(car, m, opp) {
    const d = len(sub(m, car));
    if (d < R.MIN_D) return { ok: false, why: 'close', d };
    if (d > R.MAX_D) return { ok: false, why: 'far', d };
    const o = laneCut(car, m, opp);
    if (o) return { ok: false, why: 'shadow', d, by: o };
    const mk = opp.find((q) => len(sub(q, m)) < R.MARK);
    if (mk) return { ok: false, why: 'marked', d, by: mk };
    return { ok: true, why: '', d };
  }
  function angleAt(c, a, b) {
    const u = sub(a, c), v = sub(b, c);
    const k = (u[0] * v[0] + u[1] * v[1]) / (len(u) * len(v) || 1);
    return Math.acos(Math.max(-1, Math.min(1, k))) * 180 / Math.PI;
  }
  // judge one moment: carrier + list of teammates near the ball + opponents
  function judge(s) {
    const opts = s.mates.map((m) => option(s.car, m.p, s.opp));
    const open = s.mates.map((m, i) => ({ m, i, o: opts[i] })).filter((x) => x.o.ok);
    let best = null;
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) {
      const a = open[i].m.p, b = open[j].m.p, ang = angleAt(s.car, a, b), stag = Math.abs(a[0] - b[0]);
      const flat = Math.max(Math.abs(a[0] - s.car[0]), Math.abs(b[0] - s.car[0]), stag) < R.FLAT;
      const good = ang >= R.MIN_ANG && !flat && len(sub(a, b)) >= R.APART;
      const cand = { pair: [open[i].i, open[j].i], ang, stag, flat, good };
      if (!best || (good && !best.good)) best = cand;
    }
    const tri = !!(best && best.good);
    let why = '';
    if (!tri) {
      if (open.length < 2) why = ['shadow', 'marked', 'close', 'far'].find((w) => opts.some((o) => o.why === w)) || 'alone';
      else why = best.ang < R.MIN_ANG ? 'line' : best.flat ? 'flat' : 'close';
    }
    return { tri, open: open.length, opts, best, why };
  }
  const WHY = {
    shadow: 'חבר מסתתר מאחורי יריב – המסירה חסומה',
    close: 'החברים צמודים מדי – יריב אחד סוגר את כולם',
    far: 'החבר רחוק מדי – המסירה לא תגיע',
    marked: 'יריב צמוד עליו – המסירה אליו מסוכנת',
    line: 'שניהם באותו כיוון, אחד מאחורי השני – יריב אחד סוגר את שתי המסירות',
    flat: 'שלושתם באותו קו רוחב – אין מסירה קדימה ואין מי שמכסה מאחור',
    alone: 'אין לו מספיק חברים קרובים',
  };
  // the rule each problem breaks (number + short name, shown as a badge)
  const RULE = { line: [1, 'לא בקו ישר'], flat: [2, 'לא כולם בשורה'], shadow: [3, 'צא מהצל'], marked: [3, 'תשתחרר מהשומר'], close: [4, 'לא צמוד, לא רחוק'], far: [4, 'לא צמוד, לא רחוק'] };
  root.TRI = { R, judge, option, laneCut, angleAt, WHY, RULE };
  if (typeof module !== 'undefined') module.exports = root.TRI;
})(typeof window !== 'undefined' ? window : globalThis);
