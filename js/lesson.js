/* The lesson, one screen at a time. Questions take their right answer from TRI.judge. */
(function (root) {
  const yn = ['יש משולש', 'אין משולש'];
  // real moments from our games (js/moments.js). Every other one: "predict what happens", or "is there a triangle?"
  const MM = root.MOMENTS ? Object.keys(root.MOMENTS) : [];
  const hide = (M) => M.mates.some((x) => x.role === 'shadow' || x.role === 'line');
  const RULE_OPT = { tri: 'יש משולש!', shadow: 'מתחבא בצל', line: 'בקו ישר', flat: 'שניהם באותו גובה', close: 'צמודים מדי', far: 'רחוק מדי' };
  const ORDER = ['tri', 'shadow', 'line', 'flat', 'close', 'far'];
  const ruleOpts = (r) => { const pick = [r, ...ORDER.filter((k) => k !== r && k !== 'far')].slice(0, 4); return ORDER.filter((k) => pick.includes(k)); };
  // every game moment gets ONE question, and the kind of question rotates so it never feels the same
  const opens = (M) => M.mates.filter((x) => x.role === 'open').length;
  const fixable = (M) => !M.tri && M.fix_to && M.mates.some((x) => x.role !== 'open');
  const hc = {}; const pickH = (arr) => { const k = arr[0]; hc[k] = (hc[k] || 0) + 1; return arr[(hc[k] - 1) % arr.length]; };
  const MODES = {
    open:    { ok: (M) => opens(M) >= 1, q: () => ({ mode: 'pick', want: 'open', h: pickH(['געו בחבר שאפשר למסור לו', 'למי המסירה הפתוחה? געו בו', 'מצאו את החבר הפתוח']), opts: [] }) },
    hide:    { ok: hide, q: () => ({ mode: 'pick', want: 'hide', h: pickH(['געו בחבר שמתחבא מאחורי יריב', 'מי עומד בצל של יריב? געו בו']), opts: [] }) },
    fix:     { ok: fixable, q: () => ({ mode: 'pick', want: 'fix', h: pickH(['מי צריך לזוז כדי שיהיה משולש? געו בו', 'געו בשחקן שצריך לזוז']), opts: [] }) },
    count:   { ok: () => true, q: () => ({ mode: 'count', h: pickH(['כמה מסירות פתוחות יש לו?', 'כמה אפשרויות יש לבעל הכדור?']), opts: ['0', '1', '2'] }) },
    predict: { ok: () => true, q: () => ({ mode: 'predict', h: pickH(['מה יקרה עכשיו?', 'נשמור או נאבד?']), opts: ['נשמור על הכדור', 'נאבד את הכדור'] }) },
    touch:   { ok: (M) => !!M.slow, q: () => ({ mode: 'touch', h: 'היה לו משולש. מה היה הכי נכון?', opts: ['למסור מהר – 1–2 נגיעות', 'לכדרר עוד קצת', 'לעצור ולחכות לעזרה'] }) },
    rule:    { ok: (M) => !!M.rule, q: (m) => { const keys = ruleOpts(root.MOMENTS[m].rule); return { mode: 'rule', keys, h: pickH(['מה הבעיה כאן?', 'יש משולש? ואם לא – למה?', 'איזה כלל חסר כאן?']), opts: keys.map((k) => RULE_OPT[k]) }; } },
  };
  const CYCLE = ['open', 'rule', 'predict', 'touch', 'hide', 'count', 'fix', 'rule', 'open', 'predict'];
  let ci = 0, last = [];
  function oneQ(m) {
    const M = root.MOMENTS[m];
    for (let t = 0; t < CYCLE.length; t++) {
      const k = CYCLE[(ci + t) % CYCLE.length];
      if (!MODES[k].ok(M) || last.includes(k)) continue;
      ci = (ci + t + 1) % CYCLE.length; last = [k, ...last].slice(0, 2);
      return { t: 'q', kind: 'film', m, ...MODES[k].q(m) };
    }
    return { t: 'q', kind: 'film', m, ...MODES.predict.q(m) };
  }
  let fk = 0;
  const film = (n) => MM.slice(fk, fk += n).map(oneQ);
  // the lesson's film slots use the first 8 moments; two short rounds take up to 4 more each; everything else waits on the game map
  const FILM_N = 8, ROUND = 4;
  const rulesRound = (part) => MM.slice(FILM_N + part * ROUND, FILM_N + (part + 1) * ROUND).map(oneQ);
  root.MOMENT_EXTRA = MM.slice(FILM_N + 2 * ROUND);
  const L = [
    { t: 'lobby' },
    { t: 'title', kick: 'שיעור 1', h: 'המשולש', s: 'איך נותנים לחבר עם הכדור שתי אפשרויות' },

    // the idea, built step by step on one picture
    { t: 'idea', kick: 'מה זה משולש?', steps: [
      { sc: 'alone', mode: 'plain', h: 'לחבר שלנו יש כדור. מולו יריב.', s: 'למי הוא יכול למסור?' },
      { sc: 'hidden', mode: 'answer', h: '8 עומד מאחורי היריב', s: 'היריב מסתיר אותו. המסירה חסומה.', tag: 'הצל של היריב' },
      { sc: 'out', mode: 'answer', h: '8 זז הצידה – יוצא מהצל', s: 'עכשיו יש מסירה פתוחה. אבל רק אחת.' },
      { sc: 'line', mode: 'answer', h: '6 בא לעזור… אבל בקו ישר', s: 'יריב אחד יכול לסגור את שניהם.' },
      { sc: 'good', mode: 'answer', h: 'זה משולש', s: 'שתי מסירות פתוחות, בזווית, באותו רגע. היריב סוגר אחת – השנייה נשארת.', win: true },
    ] },

    { t: 'q', kind: 'yn', sc: 'q_flat', h: 'יש לו משולש?', opts: yn },
    { t: 'q', kind: 'count', sc: 'q_shadow', h: 'כמה מסירות פתוחות יש לו?', opts: ['0', '1', '2'] },

    { t: 'rules', kick: 'איך בונים משולש', items: [
      { k: '1', h: 'לא בקו ישר', s: 'זווית בין שתי המסירות. יריב אחד לא יכול לסגור את שתיהן.', ic: 'angle' },
      { k: '2', h: 'אחד גבוה, אחד נמוך', s: 'אחד קדימה, אחד מאחור. לא שניכם באותו גובה.', ic: 'depth' },
      { k: '3', h: 'צא מהצל', s: 'אל תעמוד מאחורי יריב. זוז עד שבעל הכדור רואה אותך.', ic: 'shadow' },
      { k: '4', h: '8–10 צעדים', s: 'לא צמוד, לא רחוק. מסירה חזקה על הקרקע מגיעה.', ic: 'dist' },
    ] },

    { t: 'idea', kick: 'כלל אחרי כלל · בעיה ← תיקון', steps: [
      { sc: 'r1a', mode: 'answer', h: '1 · בקו ישר', s: '6 עומד בקו אחד עם 8. יריב אחד בתוך הקו סוגר את שניהם.', tag: 'בעיה' },
      { sc: 'r1b', mode: 'answer', h: '6 זז הצידה – יש זווית', s: 'עכשיו היריב יכול לסגור רק מסירה אחת.', win: true },
      { sc: 'r2a', mode: 'answer', h: '2 · שניהם באותו גובה', s: '8 ו-6 עומדים באותו קו רוחב. אין מי שתומך מאחור.', tag: 'בעיה' },
      { sc: 'r2b', mode: 'answer', h: '6 יורד אחורה – אחד גבוה, אחד נמוך', s: 'אחד קדימה לתקוף, אחד מאחור לתמוך.', win: true },
      { sc: 'r3a', mode: 'answer', h: '3 · 8 מתחבא בצל', s: 'היריב עומד בין הכדור ל-8. המסירה חסומה.', tag: 'בעיה' },
      { sc: 'r3b', mode: 'answer', h: '8 יוצא מהצל', s: 'כמה צעדים הצידה – ועכשיו בעל הכדור רואה אותו.', win: true },
      { sc: 'r4a', mode: 'answer', h: '4 · 8 צמוד מדי', s: 'כשאתה צמוד – היריב שסוגר את בעל הכדור סוגר גם אותך.', tag: 'בעיה' },
      { sc: 'r4b', mode: 'answer', h: '8 מתרחק ל-8–10 צעדים', s: 'מרחק של מסירה חזקה על הקרקע.', win: true },
    ] },
    { t: 'q', kind: 'pick', sc: 'q_pick1', h: 'מי מתחבא בצל של יריב?', s: 'לוחצים בטלפון על השחקן', opts: [] },
    { t: 'lab', kick: 'מעבדה', h: 'תעזרו למאמן לבנות משולש', s: 'תגידו לאן להזיז את 8 ואת 6. המסך בודק את 4 הכללים.', sc: 'lab' },
    { t: 'q', kind: 'tap', sc: 'q_tap1', h: 'איפה 8 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    ...film(2),
    { t: 'q', kind: 'drag', sc: 'q_drag1', h: 'תזיזו את 8 ו-6 – תבנו משולש!', opts: [] },
    { t: 'act', kick: 'קמים!', h: 'משולש אנושי', s: 'בשלישיות. אחד מחזיק "כדור" (בקבוק / נייר). המאמן הוא היריב.',
      steps: ['המאמן זז – שני האחרים זזים כך שבעל הכדור רואה את שניהם', 'לא בקו ישר, אחד קדימה ואחד מאחור', 'מסרתם (נגעתם בחבר)? עכשיו הוא בעל הכדור – בונים משולש חדש'], secs: 90 },
    { t: 'q', kind: 'who', sc: 'q_who', h: 'מי צריך לזוז כדי שיהיה משולש?', opts: ['2', '6', 'בעל הכדור'] },
    ...film(2),

    { t: 'move', kick: 'מסרת? זוז!', h: 'המשולש לא עומד במקום', s: 'אחרי כל מסירה – בונים משולש חדש מסביב לכדור.' },
    { t: 'pro', h: 'ככה משחקות ברצלונה ומנצ׳סטר סיטי', s: 'הסוד שלהן: 1–2 נגיעות, מסירה, וזזים לבנות משולש חדש. כל נגיעה מיותרת נותנת ליריב זמן לסגור.' },
    { t: 'q', kind: 'yn', sc: 'pro0', h: 'לבעל הכדור יש משולש. כמה נגיעות כדאי לו?', opts: ['1–2 נגיעות ולמסור', '4 נגיעות ואז למסור', 'לכדרר לבד עד השער'], ans: 0,
      ex: { h: '1–2 נגיעות!', s: 'המשולש פתוח עכשיו. כל נגיעה נוספת נותנת ליריב זמן לסגור אותו.' } },

    ...rulesRound(0),
    { t: 'q', kind: 'where', sc: 'q_where', h: 'לאן 8 צריך לרוץ?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'q', kind: 'drag', sc: 'q_drag2', h: '9 צמוד מדי. תזיזו את 9 ו-11 – תבנו משולש!', opts: [] },
    ...film(2),
    { t: 'q', kind: 'tap', sc: 'q_tap2', h: 'מסרנו ל-9 ברחבה. איפה 6 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    ...film(2),
    ...rulesRound(1),
    { t: 'map', h: 'מפת המשולשים', s: 'כל נקודה היא רגע אמיתי מהמשחק. ירוק – יצרנו משולש. אדום – לא יצרנו. צהוב – היה משולש, אבל לקחנו יותר מדי נגיעות.' },
    { t: 'shape', kick: 'אצלנו: 3-2-3', h: 'המשולשים במבנה שלנו', s: 'כל שחקן הוא חלק מכמה משולשים. כשהכדור זז – כולם זזים.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה.', cue: ['כמה אפשרויות יש לך?', 'צא מהצל', 'אחד גבוה, אחד נמוך', 'מסרת? זוז!'] },
    { t: 'end' },
  ];

  // can this player alone make a triangle by moving a few steps? (checks every spot within reach)
  function canFix(s, who, reach) {
    const base = who === 'car' ? s.car : s.mates.find((m) => String(m.n) === String(who)).p;
    for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) {
      if (Math.hypot(dx, dy) > reach || (!dx && !dy)) continue;
      const p = [base[0] + dx, base[1] + dy]; if (p[0] < 1 || p[0] > 59 || p[1] < 1 || p[1] > 39) continue;
      if (s.opp.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 1.5)) continue;
      const sc = who === 'car' ? { car: p, mates: s.mates, opp: s.opp } : { car: s.car, opp: s.opp, mates: s.mates.map((m) => String(m.n) === String(who) ? { n: m.n, p } : m) };
      if (TRI.judge(sc).tri) return true;
    }
    return false;
  }
  // every right answer (some questions have more than one)
  function answers(q) {
    const s = SCENES[q.sc];
    if (q.kind === 'who') return q.opts.map((o, i) => canFix(s, o === 'בעל הכדור' ? 'car' : o, o === 'בעל הכדור' ? 4 : 6) ? i : -1).filter((i) => i >= 0);
    if (q.kind === 'where') return Object.keys(s.spots).map((k, i) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri ? i : -1).filter((i) => i >= 0);
    if (q.kind === 'film' && q.mode === 'rule') { const M = root.MOMENTS[q.m]; return [M.rule, ...(M.also || [])].map((r) => q.keys.indexOf(r)).filter((i) => i >= 0); }
    const a = answer(q); return a >= 0 ? [a] : [];
  }
  // the right answer, from the rules
  function answer(q) {
    if (q.ans != null) return q.ans;
    const s = SCENES[q.sc];
    if (!s && q.kind !== 'film') return -1;
    if (q.kind === 'yn') return TRI.judge(s).tri ? 0 : 1;
    if (q.kind === 'count') return TRI.judge(s).open;
    if (q.kind === 'who') { const j = TRI.judge(s); const bad = s.mates.filter((m, i) => !j.opts[i].ok); return bad.length === 1 ? q.opts.indexOf(String(bad[0].n)) : 2; }
    if (q.kind === 'tap' || q.kind === 'drag' || q.kind === 'pick') return -1;
    if (q.kind === 'film' && q.mode === 'pick') return -1;
    if (q.kind === 'film' && q.mode === 'rule') return q.keys.indexOf(root.MOMENTS[q.m].rule);
    if (q.kind === 'film' && q.mode === 'count') return Math.min(2, root.MOMENTS[q.m].mates.filter((x) => x.role === 'open').length);
    if (q.kind === 'film' && q.mode === 'touch') return 0;
    if (q.kind === 'film') { const M = root.MOMENTS[q.m]; return q.mode === 'predict' ? (M.outcome === 'keep' ? 0 : 1) : (M.tri ? 0 : 1); }
    if (q.kind === 'where') { const keys = Object.keys(s.spots); return keys.findIndex((k) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri); }
    return -1;
  }
  function explain(q) {
    if (q.ex) return q.ex;
    const s = SCENES[q.sc];
    if (q.kind === 'pick') { const n = s.pick.slice(1); return { h: `${n} מתחבא מאחורי היריב`, s: `היריב עומד בדיוק בין הכדור ל-${n}. אם ${n} יזוז שני צעדים הצידה – הוא פתוח.` }; }
    if (q.kind === 'tap') return { h: `הירוק: מקומות שבהם ${s.mover} בונה משולש`, s: 'לא מאחורי יריב, לא בקו ישר עם החבר, אחד גבוה ואחד נמוך, 8–10 צעדים.' };
    if (q.kind === 'where') {
      const ok = answers(q).map((i) => Object.keys(s.spots)[i]);
      if (ok.length > 1) return { h: `${ok.join(' וגם ')} – שתיהן נכונות`, s: 'יש יותר ממקום אחד טוב. העיקר: שתי מסירות פתוחות, בזווית, אחד גבוה ואחד נמוך.' };
      const k = Object.keys(s.spots)[answer(q)], why = Object.entries(s.spots).filter(([kk]) => kk !== k).map(([kk, p]) => `${kk}: ${TRI.WHY[TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p }], opp: s.opp }).why]}`);
      return { h: `ב-${k}: שתי מסירות פתוחות, בזווית`, s: why.join(' · ') };
    }
    const j = TRI.judge(s);
    const blocked = s.mates.filter((m, i) => !j.opts[i].ok), open = s.mates.filter((m, i) => j.opts[i].ok);
    const whyOne = (m) => TRI.WHY[j.opts[s.mates.indexOf(m)].why].replace('חבר ', '');
    if (q.kind === 'count') return { h: j.open === 1 ? `מסירה פתוחה אחת: ל-${open[0].n}` : `${j.open} מסירות פתוחות`, s: blocked.map((m) => `${m.n}: ${whyOne(m)}`).join(' · ') || 'שתיהן פתוחות.' };
    if (q.kind === 'who') { const ok = answers(q).map((i) => q.opts[i]);
      if (ok.length > 1) return { h: `${ok.join(' או ')} – כל אחד מהם יכול לתקן`, s: 'בכדורגל יש כמה פתרונות. מספיק שאחד יזוז נכון – ויש משולש.' }; }
    if (q.kind === 'who' && blocked.length === 1) return { h: `${blocked[0].n} צריך לזוז`, s: `${whyOne(blocked[0])}. צעד הצידה – ויש משולש.` };
    return j.tri ? { h: 'יש משולש', s: 'שתי מסירות פתוחות באותו רגע, בזווית, אחד גבוה ואחד נמוך.' } : { h: 'אין משולש', s: TRI.WHY[j.why] };
  }
  root.LESSON = { L, answer, answers, explain, oneQ };
})(window);
