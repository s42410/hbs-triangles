/* The lesson, one screen at a time. Questions take their right answer from TRI.judge. */
(function (root) {
  const yn = ['יש משולש', 'אין משולש'];
  // real moments from our games (js/moments.js). Every other one: "predict what happens", or "is there a triangle?"
  const MM = root.MOMENTS ? Object.keys(root.MOMENTS) : [];
  let fk = 0;
  const hide = (M) => M.mates.some((x) => x.role === 'shadow' || x.role === 'line');
  const film = (n) => MM.slice(fk, fk += n).flatMap((m, i) => {
    const M = root.MOMENTS[m], want = (fk - n + i) % 2 === 0 && hide(M) ? 'hide' : 'open';
    return [
      { t: 'q', kind: 'film', m, mode: 'pick', want, h: want === 'hide' ? 'געו בחבר שמתחבא מאחורי יריב' : 'געו בחבר שאפשר למסור לו', opts: [] },
      { t: 'q', kind: 'film', m, mode: 'predict', h: 'מה יקרה עכשיו?', opts: ['נשמור על הכדור', 'נאבד את הכדור'] },
    ];
  });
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

    { t: 'q', kind: 'where', sc: 'q_where', h: 'לאן 8 צריך לרוץ?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'q', kind: 'drag', sc: 'q_drag2', h: '9 צמוד מדי. תזיזו את 9 ו-11 – תבנו משולש!', opts: [] },
    ...film(2),
    { t: 'q', kind: 'tap', sc: 'q_tap2', h: 'מסרנו ל-9 ברחבה. איפה 6 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    ...film(2),
    { t: 'shape', kick: 'אצלנו: 3-2-3', h: 'המשולשים במבנה שלנו', s: 'כל שחקן הוא חלק מכמה משולשים. כשהכדור זז – כולם זזים.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה.', cue: ['כמה אפשרויות יש לך?', 'צא מהצל', 'אחד גבוה, אחד נמוך', 'מסרת? זוז!'] },
  ];

  // the right answer, from the rules
  function answer(q) {
    const s = SCENES[q.sc];
    if (!s && q.kind !== 'film') return -1;
    if (q.kind === 'yn') return TRI.judge(s).tri ? 0 : 1;
    if (q.kind === 'count') return TRI.judge(s).open;
    if (q.kind === 'who') { const j = TRI.judge(s); const bad = s.mates.filter((m, i) => !j.opts[i].ok); return bad.length === 1 ? q.opts.indexOf(String(bad[0].n)) : 2; }
    if (q.kind === 'tap' || q.kind === 'drag' || q.kind === 'pick') return -1;
    if (q.kind === 'film' && q.mode === 'pick') return -1;
    if (q.kind === 'film') { const M = root.MOMENTS[q.m]; return q.mode === 'predict' ? (M.outcome === 'keep' ? 0 : 1) : (M.tri ? 0 : 1); }
    if (q.kind === 'where') { const keys = Object.keys(s.spots); return keys.findIndex((k) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri); }
    return -1;
  }
  function explain(q) {
    const s = SCENES[q.sc];
    if (q.kind === 'pick') { const n = s.pick.slice(1); return { h: `${n} מתחבא מאחורי היריב`, s: `היריב עומד בדיוק בין הכדור ל-${n}. אם ${n} יזוז שני צעדים הצידה – הוא פתוח.` }; }
    if (q.kind === 'tap') return { h: `הירוק: מקומות שבהם ${s.mover} בונה משולש`, s: 'לא מאחורי יריב, לא בקו ישר עם החבר, אחד גבוה ואחד נמוך, 8–10 צעדים.' };
    if (q.kind === 'where') {
      const k = Object.keys(s.spots)[answer(q)], why = Object.entries(s.spots).filter(([kk]) => kk !== k).map(([kk, p]) => `${kk}: ${TRI.WHY[TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p }], opp: s.opp }).why]}`);
      return { h: `ב-${k}: שתי מסירות פתוחות, בזווית`, s: why.join(' · ') };
    }
    const j = TRI.judge(s);
    const blocked = s.mates.filter((m, i) => !j.opts[i].ok), open = s.mates.filter((m, i) => j.opts[i].ok);
    const whyOne = (m) => TRI.WHY[j.opts[s.mates.indexOf(m)].why].replace('חבר ', '');
    if (q.kind === 'count') return { h: j.open === 1 ? `מסירה פתוחה אחת: ל-${open[0].n}` : `${j.open} מסירות פתוחות`, s: blocked.map((m) => `${m.n}: ${whyOne(m)}`).join(' · ') || 'שתיהן פתוחות.' };
    if (q.kind === 'who' && blocked.length === 1) return { h: `${blocked[0].n} צריך לזוז`, s: `${whyOne(blocked[0])}. צעד הצידה – ויש משולש.` };
    return j.tri ? { h: 'יש משולש', s: 'שתי מסירות פתוחות באותו רגע, בזווית, אחד גבוה ואחד נמוך.' } : { h: 'אין משולש', s: TRI.WHY[j.why] };
  }
  root.LESSON = { L, answer, explain };
})(window);
