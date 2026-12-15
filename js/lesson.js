/* The lesson, one screen at a time. Questions take their right answer from TRI.judge. */
(function (root) {
  const yn = ['יש משולש', 'אין משולש'];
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

    { t: 'q', kind: 'tap', sc: 'q_tap1', h: 'איפה 8 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    { t: 'q', kind: 'yn', sc: 'q_good', h: 'יש לו משולש?', opts: yn },
    { t: 'q', kind: 'who', sc: 'q_who', h: 'מי צריך לזוז כדי שיהיה משולש?', opts: ['2', '6', 'בעל הכדור'] },
    { t: 'q', kind: 'yn', sc: 'q_close', h: 'יש לו משולש?', opts: yn },

    { t: 'move', kick: 'מסרת? זוז!', h: 'המשולש לא עומד במקום', s: 'אחרי כל מסירה – בונים משולש חדש מסביב לכדור.' },

    { t: 'q', kind: 'where', sc: 'q_where', h: 'לאן 8 צריך לרוץ?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'q', kind: 'yn', sc: 'q_far', h: 'יש לו משולש?', opts: yn },
    { t: 'q', kind: 'yn', sc: 'q_good2', h: 'יש לו משולש?', opts: yn },

    { t: 'q', kind: 'tap', sc: 'q_tap2', h: 'מסרנו ל-9 ברחבה. איפה 6 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    { t: 'shape', kick: 'אצלנו: 3-2-3', h: 'המשולשים במבנה שלנו', s: 'כל שחקן הוא חלק מכמה משולשים. כשהכדור זז – כולם זזים.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה.', cue: ['כמה אפשרויות יש לך?', 'צא מהצל', 'אחד גבוה, אחד נמוך', 'מסרת? זוז!'] },
  ];

  // the right answer, from the rules
  function answer(q) {
    const s = SCENES[q.sc];
    if (q.kind === 'yn') return TRI.judge(s).tri ? 0 : 1;
    if (q.kind === 'count') return TRI.judge(s).open;
    if (q.kind === 'who') { const j = TRI.judge(s); const bad = s.mates.filter((m, i) => !j.opts[i].ok); return bad.length === 1 ? q.opts.indexOf(String(bad[0].n)) : 2; }
    if (q.kind === 'tap') return -1;
    if (q.kind === 'where') { const keys = Object.keys(s.spots); return keys.findIndex((k) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri); }
    return -1;
  }
  function explain(q) {
    const s = SCENES[q.sc];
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
