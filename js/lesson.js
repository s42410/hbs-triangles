/* The lesson, one screen at a time. Questions take their right answer from TRI.judge. */
(function (root) {
  const yn = ['יש משולש', 'אין משולש'];
  // real moments from our games (js/moments.js). Every other one: "predict what happens", or "is there a triangle?"
  const ALLM = root.MOMENTS ? Object.keys(root.MOMENTS) : [];
  // "too many touches" moments get their own round in the touches chapter; the rest feed the other film slots
  const SLOW = ALLM.filter((m) => root.MOMENTS[m].slow || root.MOMENTS[m].rule === 'dribble');
  const MM = ALLM.filter((m) => !SLOW.includes(m));
  // roles on a real moment: open · shadow (behind an opponent) · marked (opponent on him) · far · close · line · run (moving: overlap / run – good)
  const RULE_OPT = { tri: 'יש משולש!', shadow: 'מתחבא בצל של יריב', marked: 'יריב צמוד עליו', line: 'בקו ישר', flat: 'כולם בשורה', close: 'צמודים מדי', far: 'רחוק מדי', dribble: 'כדרר במקום למסור' };
  const ORDER = ['tri', 'dribble', 'shadow', 'marked', 'line', 'flat', 'close', 'far'];
  // every problem that is really there in this moment (all of them count as right)
  const realRules = (M) => {
    const r = new Set([M.rule, ...(M.also || [])]);
    M.mates.forEach((x) => { if (!['open', 'run'].includes(x.role) && M.rule !== 'tri') r.add(x.role); });
    if (M.slow) r.add('dribble');
    return [...r].filter((k) => RULE_OPT[k]);
  };
  // 4 options: the real ones first (up to 3), then wrong ones that are clearly not in the picture
  const ruleOpts = (M) => { const real = realRules(M).slice(0, 3), wrong = ORDER.filter((k) => !realRules(M).includes(k) && !(k === 'tri' && M.tri) && !(k === 'dribble' && M.slow));
    const pick = [...real, ...wrong].slice(0, 4); return ORDER.filter((k) => pick.includes(k)); };
  // every game moment gets ONE question; the kind rotates so it never feels the same, and only kinds the moment answers clearly
  const has = (M, r) => M.mates.some((x) => x.role === r);
  const clear = (M, k, dflt) => (M.ok_modes ? M.ok_modes.includes(k) : dflt);
  const hc = {}; const pickH = (arr) => { const k = arr[0]; hc[k] = (hc[k] || 0) + 1; return arr[(hc[k] - 1) % arr.length]; };
  const MODES = {
    open:    { ok: (M) => clear(M, 'open', has(M, 'open')), q: () => ({ mode: 'pick', want: 'open', h: pickH(['געו בחבר שאפשר למסור לו', 'למי המסירה הפתוחה? געו בו', 'מצאו חבר פתוח']), opts: [] }) },
    hide:    { ok: (M) => clear(M, 'hide', has(M, 'shadow')), q: () => ({ mode: 'pick', want: 'hide', h: pickH(['געו בחבר שמתחבא מאחורי יריב', 'מי עומד בצל של יריב? געו בו']), opts: [] }) },
    fix:     { ok: (M) => clear(M, 'fix', !M.tri && !!M.fix_to), q: () => ({ mode: 'pick', want: 'fix', h: pickH(['מי צריך לזוז כדי שיהיה משולש? געו בו', 'געו בשחקן שצריך לזוז']), opts: [] }) },
    count:   { ok: (M) => clear(M, 'count', false), q: () => ({ mode: 'count', h: pickH(['כמה מסירות פתוחות יש לו?', 'כמה אפשרויות יש לבעל הכדור?']), opts: ['0', '1', '2 או יותר'] }) },
    predict: { ok: (M) => clear(M, 'predict', M.outcome === 'keep' || M.outcome === 'lose'), q: () => ({ mode: 'predict', h: pickH(['מה יקרה עכשיו?', 'נשמור או נאבד?']), opts: ['נשמור על הכדור', 'נאבד את הכדור'] }) },
    touch:   { ok: (M) => clear(M, 'touch', !!M.slow), q: () => ({ mode: 'touch', h: 'היה לו חבר פתוח. מה היה הכי נכון?', opts: ['למסור מהר – 1–2 נגיעות', 'לכדרר לתוך היריבים', 'לעצור ולחכות'] }) },
    rule:    { ok: (M) => clear(M, 'rule', !!M.rule), q: (m) => { const keys = ruleOpts(root.MOMENTS[m]); return { mode: 'rule', keys, h: pickH(['מה הבעיה כאן?', 'יש משולש? ואם לא – למה?', 'מה קורה כאן?']), opts: keys.map((k) => RULE_OPT[k]) }; } },
  };
  const CYCLE = ['open', 'rule', 'predict', 'touch', 'hide', 'count', 'fix', 'rule', 'open', 'predict'];
  let ci = 0, last = [];
  function oneQ(m) {
    const M = root.MOMENTS[m];
    for (const strict of [true, false]) for (let t = 0; t < CYCLE.length; t++) {
      const k = CYCLE[(ci + t) % CYCLE.length];
      if (!MODES[k].ok(M) || (strict && last.includes(k))) continue;
      ci = (ci + t + 1) % CYCLE.length; last = [k, ...last].slice(0, 2);
      return { t: 'q', kind: 'film', m, ...MODES[k].q(m) };
    }
    return { t: 'q', kind: 'film', m, ...MODES.open.q(m) };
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
    { t: 'chapter', n: 1, h: 'המשולש', s: 'שתי מסירות פתוחות – והיריב לא יכול לסגור את שתיהן.' },

    // the idea, built step by step on one picture
    { t: 'idea', kick: 'מה זה משולש?', steps: [
      { sc: 'alone', mode: 'plain', h: 'לחבר שלנו יש כדור. מולו יריב.', s: 'למי הוא יכול למסור?' },
      { sc: 'hidden', mode: 'answer', h: 'הקשר 8 עומד מאחורי היריב', s: 'היריב מסתיר אותו. המסירה חסומה.', tag: 'הצל של היריב' },
      { sc: 'out', mode: 'answer', h: 'הקשר 8 זז הצידה – יוצא מהצל', s: 'עכשיו יש מסירה פתוחה. אבל רק אחת.' },
      { sc: 'line', mode: 'answer', h: 'הקשר האחורי 6 בא לעזור… אבל בקו ישר', s: 'יריב אחד יכול לסגור את שניהם.' },
      { sc: 'good', mode: 'answer', h: 'זה משולש', s: 'שתי מסירות פתוחות, בזווית, באותו רגע. היריב סוגר אחת – השנייה נשארת.', win: true },
    ] },

    { t: 'q', kind: 'yn', sc: 'q_flat', h: 'יש לו משולש?', opts: yn },
    { t: 'q', kind: 'count', sc: 'q_shadow', h: 'כמה מסירות פתוחות יש לו?', opts: ['0', '1', '2'] },

    { t: 'rules', kick: 'איך בונים משולש', items: [
      { k: '1', h: 'לא בקו ישר', s: 'לא אחד מאחורי השני באותו כיוון. זווית בין המסירות – יריב אחד לא סוגר את שתיהן.', ic: 'angle' },
      { k: '2', h: 'לא כולם בשורה', s: 'לא שלושתכם באותו קו רוחב. הכי טוב: אחד קדימה, אחד מאחור.', ic: 'depth' },
      { k: '3', h: 'צא מהצל', s: 'אל תעמוד מאחורי יריב, ואל תיתן לשומר להיצמד אליך. זוז עד שבעל הכדור רואה אותך.', ic: 'shadow' },
      { k: '4', h: 'לא צמוד, לא רחוק', s: 'בערך 8–15 צעדים. צמוד – אותו יריב סוגר את שניכם. רחוק – המסירה לא מגיעה.', ic: 'dist' },
    ] },

    { t: 'idea', kick: 'כלל אחרי כלל · בעיה ← תיקון', steps: [
      { sc: 'r1a', mode: 'answer', h: '1 · בקו ישר', s: 'הקשר האחורי 6 עומד מאחורי הקשר 8, באותו כיוון. היריב צועד צעד אחד – וסוגר את שתי המסירות.', tag: 'בעיה' },
      { sc: 'r1b', mode: 'answer', h: 'הקשר האחורי 6 יורד לצד השני – יש זווית', s: 'עכשיו היריב יכול לסגור רק מסירה אחת.', win: true },
      { sc: 'r2a', mode: 'answer', h: '2 · כולם בשורה', s: 'הקשר 8, הקשר האחורי 6 ובעל הכדור באותו קו רוחב. אין מסירה קדימה, ואם מאבדים – אין מי שמכסה.', tag: 'בעיה' },
      { sc: 'r2b', mode: 'answer', h: 'הקשר 8 עולה קדימה, הקשר האחורי 6 נשאר מאחור', s: 'אחד קדימה לתקוף, אחד מאחור לתמוך. זה המשולש הכי טוב.', win: true },
      { sc: 'r3a', mode: 'answer', h: '3 · הקשר 8 מתחבא בצל', s: 'היריב עומד בין הכדור לקשר 8. המסירה חסומה.', tag: 'בעיה' },
      { sc: 'r3b', mode: 'answer', h: 'הקשר 8 יוצא מהצל', s: 'כמה צעדים הצידה – ועכשיו בעל הכדור רואה אותו.', win: true },
      { sc: 'r4a', mode: 'answer', h: '4 · הקשר 8 צמוד מדי', s: 'כשאתה צמוד – היריב שסוגר את בעל הכדור סוגר גם אותך.', tag: 'בעיה' },
      { sc: 'r4b', mode: 'answer', h: 'הקשר 8 מתרחק לכ-10 צעדים', s: 'מרחק של מסירה חזקה על הקרקע.', win: true },
    ] },
    { t: 'clip', yt: '-YHbGjCNobQ', start: 0, end: 81, kick: 'המקצוענים · ארגנטינה 2006', h: '24 מסירות – גול', s: 'כל שחקן שמקבל – יש לו שתי מסירות פתוחות.', watch: ["תספרו מסירות", "מי עומד בקו ישר? אף אחד!", "1–2 נגיעות לכל שחקן"], src: 'וידאו רשמי של FIFA ביוטיוב' },
    { t: 'q', kind: 'pick', sc: 'q_pick1', h: 'מי מתחבא בצל של יריב?', s: 'לוחצים בטלפון על השחקן', opts: [] },
    { t: 'lab', kick: 'מעבדה', h: 'תעזרו למאמן לבנות משולש', s: 'תגידו לאן להזיז את הקשר 8 ואת הקשר האחורי 6. המסך בודק את 4 הכללים.', sc: 'lab' },
    { t: 'q', kind: 'tap', sc: 'q_tap1', h: 'איפה הקשר 8 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    ...film(2),
    { t: 'q', kind: 'drag', sc: 'q_drag1', h: 'תזיזו את הקשר 8 והקשר האחורי 6 – תבנו משולש!', opts: [] },
    { t: 'act', kick: 'קמים!', h: 'משולש אנושי', s: 'בשלישיות. אחד מחזיק "כדור" (בקבוק / נייר). המאמן הוא היריב.',
      steps: ['המאמן זז – שני האחרים זזים כך שבעל הכדור רואה את שניהם', 'לא בקו ישר, אחד קדימה ואחד מאחור', 'מסרתם (נגעתם בחבר)? עכשיו הוא בעל הכדור – בונים משולש חדש'], secs: 90 },
    { t: 'q', kind: 'who', sc: 'q_who', h: 'מי צריך לזוז כדי שיהיה משולש?', opts: ['המגן 2', 'הקשר האחורי 6', 'בעל הכדור'] },
    ...film(2),

    { t: 'chapter', n: 2, h: 'תנועה בלי כדור', s: 'מסרת? זוז! המשולש נבנה מחדש אחרי כל מסירה.' },
    { t: 'move', kick: 'מסרת? זוז!', h: 'המשולש לא עומד במקום', s: 'אחרי כל מסירה – בונים משולש חדש מסביב לכדור.' },
    // movement without the ball: three ways to make a new option by running
    { t: 'idea', kick: 'תנועה בלי כדור · 1 · קיר', steps: [
      { sc: 'w1', mode: 'answer', h: 'הקשר 8 עם הכדור, יריב מולו', s: 'הקשר האחורי 6 פתוח בצד. במקום לכדרר לתוך היריב…', tag: 'קיר (1–2)' },
      { sc: 'w2', mode: 'answer', h: 'הקשר 8 מוסר לקשר האחורי 6 – ורץ מאחורי היריב', s: 'מסרת? זוז! הריצה פותחת מסירה חדשה.' },
      { sc: 'w3', mode: 'answer', h: 'הקשר האחורי 6 מחזיר בנגיעה אחת', s: 'עברנו את היריב בלי כדרור. שתי נגיעות – ויצאנו מהלחץ.', win: true },
    ] },
    { t: 'clip', yt: '01FnjjddySU', start: 0, end: 39, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מסירת קיר – גול', s: 'מוסר, רץ קדימה – ומקבל בחזרה.', watch: ["מי מסר – וישר רץ?", "כמה נגיעות לפני המסירה?"], src: 'וידאו רשמי של ONE ביוטיוב' },
    { t: 'clip', yt: '9iBTHM5JaMw', start: 307, end: 367, kick: 'המקצוענים · ארסנל 2013', h: 'קיר, קיר, קיר – גול', s: 'רצף של מסירות קיר בתוך הרחבה.', watch: ["כל מסירה – נגיעה אחת", "מוסרים ורצים מיד"], src: 'וידאו רשמי של ארסנל ביוטיוב' },
    { t: 'idea', kick: 'תנועה בלי כדור · 2 · עקיפה', steps: [
      { sc: 'v1', mode: 'answer', h: 'הכנף 7 באגף, יריב מולו', s: 'החלוץ 9 חסום. לכנף 7 יש רק מסירה אחורה, למגן 3.', tag: 'עקיפה' },
      { sc: 'v2', mode: 'answer', h: 'המגן 3 עוקף מבחוץ, מאחורי הגב של הכנף 7', s: 'עכשיו היריב צריך לבחור: לסגור את הכנף 7 – או לרוץ אחרי המגן 3?' },
      { sc: 'v3', mode: 'answer', h: 'מסירה למגן 3 – והכנף 7 נכנס פנימה', s: 'משולש חדש: המגן 3 עם הכדור, הכנף 7 והחלוץ 9 פתוחים.', win: true },
    ] },
    { t: 'idea', kick: 'תנועה בלי כדור · 3 · השחקן השלישי', steps: [
      { sc: 't1', mode: 'answer', h: 'הבלם 5 רוצה להגיע לכנף 11', s: 'הכנף 11 רחוק מדי ויש יריב בדרך. הקשר האחורי 6 פתוח, אבל יריב צמוד לגב שלו.', tag: 'השחקן השלישי' },
      { sc: 't2', mode: 'answer', h: 'הבלם 5 מוסר לקשר האחורי 6, והכנף 11 כבר רץ', s: 'הקשר האחורי 6 לא מסתובב עם הכדור. הוא הסתכל לפני – והוא יודע שהכנף 11 שם.' },
      { sc: 't3', mode: 'answer', h: 'הקשר האחורי 6 מוסר מיד לכנף 11', s: 'שתי מסירות, נגיעה אחת כל אחת – ועברנו את כל הקו של היריב.', win: true },
    ] },
    { t: 'clip', yt: '2RIuzgf9X_8', start: 0, end: 151, kick: 'המקצוענים · ברזיל 1970', h: 'השחקן השלישי', s: 'המגן רץ מאחור לשטח ריק – והכדור מגיע אליו.', watch: ["מי רץ בלי כדור?", "מאיפה הוא מגיע?"], src: 'וידאו רשמי של FIFA ביוטיוב' },
    { t: 'q', kind: 'where', sc: 'q_move', h: 'מסרת לכנף 11. לאן הקשר 8 רץ עכשיו?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'chapter', n: 3, h: 'כמה שפחות נגיעות', s: 'כל נגיעה מיותרת – עוד שנייה ליריב לסגור.' },
    { t: 'story', kick: 'שידור חוזר · 5 נגיעות', beats: [
      { sc: 'k0', h: 'הקשר האחורי 6 מקבל את הכדור', s: 'יש לו משולש: הקשר 8 והבלם 4 פתוחים.', hud: { touch: 0 }, dur: 2200 },
      { sc: 'k1', h: 'נגיעה 1', s: 'עדיין 2 מסירות פתוחות…', hud: { touch: 1 }, dur: 1300 },
      { sc: 'k2', h: 'נגיעה 2', s: 'היריב נכנס לקו של הקשר 8.', hud: { touch: 2 }, dur: 1300, slow: 1 },
      { sc: 'k3', h: 'נגיעה 3', s: 'גם הבלם 4 נסגר.', hud: { touch: 3 }, dur: 1300, slow: 1 },
      { sc: 'k4', h: 'נגיעה 4', s: 'שלושה יריבים סביבו.', hud: { touch: 4 }, dur: 1300, slow: 1 },
      { sc: 'k5', h: 'נגיעה 5…', s: 'אין לאן למסור. הכדור אבד.', hud: { touch: 5 }, stamp: 'איבדנו!', bad: 1, hold: 1 },
    ] },
    { t: 'story', kick: 'אותו רגע · 2 נגיעות', beats: [
      { sc: 'k0', h: 'הקשר האחורי 6 מקבל – ומרים ראש', s: 'רואה את הקשר 8 פתוח.', hud: { touch: 0 }, dur: 2000 },
      { sc: 'k1', h: 'נגיעה 1: שליטה לכיוון', s: 'הגוף פתוח למגרש.', hud: { touch: 1 }, dur: 1500 },
      { sc: 'g2', h: 'נגיעה 2: מסירה!', s: 'הכדור אצל הקשר 8 – ושני היריבים מאחור.', hud: { touch: 2 }, dur: 1900 },
      { sc: 'g3', h: 'מסר – וזז', s: 'הקשר האחורי 6 רץ קדימה, הכנף 11 נפתח: משולש חדש.', hud: { touch: 2 }, stamp: 'משולש!', good: 1, hold: 1 },
    ] },
    { t: 'clip', yt: 'u_tgTPmKIKI', start: 0, end: 67, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מתקפה מהירה – גול', s: 'מסירות מהירות, כמעט בלי לעצור את הכדור.', watch: ["כמה נגיעות לכל שחקן?", "מי רץ קדימה אחרי שמסר?"], src: 'וידאו רשמי של ONE' },
    { t: 'clip', yt: 'gjYI_ntJ6o0', start: 0, end: 114, kick: 'המקצוענים · מנצ׳סטר סיטי', h: '26 מסירות – גול', s: 'משולשים בכל המגרש, כמעט בלי כדרורים.', watch: ["כמה נגיעות כל שחקן לוקח?", "מסר – זז – מקבל שוב"], src: 'וידאו רשמי של מנצ׳סטר סיטי ביוטיוב' },
    { t: 'rules', kick: 'כמה שפחות נגיעות', title: 'לשחק מהר', items: [
      { k: '1', h: 'להסתכל לפני', s: 'לפני שהכדור מגיע – מרימים ראש: איפה היריב? איפה החברים?', ic: 'look' },
      { k: '2', h: 'גוף פתוח', s: 'מקבלים עם הרגל הרחוקה, כשהגוף פונה למגרש – רואים את שתי המסירות.', ic: 'body' },
      { k: '3', h: 'נגיעה ראשונה לכיוון', s: 'הנגיעה הראשונה מכינה את המסירה. לא עוצרים את הכדור מתחת לרגליים.', ic: 'first' },
      { k: '4', h: '1–2 נגיעות', s: 'יש משולש? אחת לשליטה, אחת למסירה. כל נגיעה נוספת – היריב מתקרב.', ic: 'two' },
    ], note: 'מתי כן לכדרר? כשיש שטח ריק לפניך, או כשאין אף מסירה פתוחה.' },
    { t: 'rules', kick: 'למסור או לכדרר?', title: '4 שאלות בראש', items: [
      { k: '1', h: 'יש חבר פתוח?', s: 'כן – מסירה ב-1–2 נגיעות. זה כמעט תמיד הכי טוב.', ic: 'look' },
      { k: '2', h: 'יש שטח ריק לפניי?', s: 'כן, ואין מסירה – מובילים קדימה, ראש למעלה.', ic: 'first' },
      { k: '3', h: 'אני לבד מול אחד, באגף, ליד השער שלהם?', s: 'כאן מותר לעבור אותו! גם אם לא הצליח – זו החלטה טובה.', ic: 'body' },
      { k: '4', h: 'שניים עליי? בחצי שלנו?', s: 'לא נכנסים. מסירה פשוטה, או גוף על הכדור עד שחבר מגיע.', ic: 'two' },
    ], note: 'השאלה של המאמן: הנגיעות שלך שינו משהו? אם לא – היה צריך למסור.' },
    { t: 'clip', yt: '_kQJuXktHWY', start: 0, end: 52, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'קיר – ואז לעבור אותו', s: 'מסירת קיר, ואז לבד מול אחד ליד השער – עכשיו מותר לכדרר!', watch: ["קודם מסירה מהירה", "מתי הוא בוחר לכדרר? ליד השער, מול אחד"], src: 'וידאו רשמי של ONE ביוטיוב' },
    { t: 'clip', yt: '0c53c6F7TBo', start: 0, end: 64, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'הובלה באגף – ומסירה', s: 'שטח ריק באגף? מובילים קדימה. יריב יוצא? מוסרים.', watch: ["למה מותר לו להוביל כאן?", "מתי הוא משחרר את המסירה?"], src: 'וידאו רשמי של ONE' },
    { t: 'q', kind: 'yn', sc: 'd2', h: 'הקשר 8 עם הכדור. מה עושים?', opts: ['למסור', 'לכדרר'], ans: 0, ex: { h: 'למסור!', s: 'שני יריבים מולו, והקשר האחורי 6 פתוח. מוסרים ב-1–2 נגיעות – לא נכנסים לשניים.' } },
    { t: 'q', kind: 'yn', sc: 'd1', h: 'הבלם 4 עם הכדור. מה עושים?', opts: ['למסור', 'להוביל קדימה'], ans: 1, ex: { h: 'להוביל קדימה!', s: 'שני החברים שמורים, ולפניו שטח ריק ענק. מובילים קדימה – עד שיריב יוצא, ואז מוסרים.' } },
    { t: 'q', kind: 'yn', sc: 'd3', h: 'הכנף 7 באגף, ליד הרחבה שלהם. מה עושים?', opts: ['למסור אחורה', 'לעבור אותו'], ans: 1, ex: { h: 'לעבור אותו!', s: 'לבד מול יריב אחד, באגף, ליד השער שלהם – זה המקום לכדרר! גם אם לא הצליח, החלטה טובה.' } },
    { t: 'q', kind: 'yn', sc: 'd4', h: 'המגן 2 בחצי שלנו, יריב לוחץ. מה עושים?', opts: ['למסור', 'לעבור אותו'], ans: 0, ex: { h: 'למסור!', s: 'בחצי שלנו לא מסתכנים. הבלם 4 פתוח – מסירה פשוטה. איבוד כאן = גול ליריב.' } },
    { t: 'chapter', n: '!', kick: 'מהמשחקים שלנו', h: 'כמה נגיעות הוא לקח?', s: 'היה חבר פתוח? כמה נגיעות הוא לקח? מה היה קורה עם מסירה מהירה?' },
    ...SLOW.map((m) => { const M = root.MOMENTS[m]; return MODES.touch.ok(M) ? { t: 'q', kind: 'film', m, ...MODES.touch.q(m) } : oneQ(m); }),
    ...rulesRound(0),
    { t: 'q', kind: 'where', sc: 'q_where', h: 'לאן הקשר 8 צריך לרוץ?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'q', kind: 'drag', sc: 'q_drag2', h: 'החלוץ 9 צמוד מדי. תזיזו את החלוץ 9 והכנף 11 – תבנו משולש!', opts: [] },
    ...film(2),
    { t: 'q', kind: 'tap', sc: 'q_tap2', h: 'מסרנו לחלוץ 9 ברחבה. איפה הקשר האחורי 6 צריך לעמוד?', s: 'לוחצים בטלפון על המקום', opts: [] },
    ...film(2),
    ...rulesRound(1),
    { t: 'chapter', n: 4, h: 'הרגעים שלנו', s: 'רגעים אמיתיים מהמשחקים שלנו. אתם השופטים.' },
    { t: 'map', h: 'הרגעים שלנו מהמשחקים', s: 'כל נקודה = רגע אמיתי ממשחק שלנו, במקום שבו הוא קרה על המגרש. ירוק – יצרנו משולש. אדום – לא יצרנו. צהוב – היה משולש, אבל כדררנו ולקחנו יותר מדי נגיעות. לוחצים על נקודה – והרגע מתנגן כשאלה.' },
    { t: 'shape', kick: 'אצלנו: 3-2-3', h: 'המשולשים במבנה שלנו', s: 'כל שחקן הוא חלק מכמה משולשים. כשהכדור זז – כולם זזים.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה.', cue: ['כמה אפשרויות יש לך?', 'צא מהצל', 'אחד קדימה, אחד מאחור', 'מסרת? זוז!'] },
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
    if (q.kind === 'who') return q.opts.map((o, i) => canFix(s, o === 'בעל הכדור' ? 'car' : NUM(o), o === 'בעל הכדור' ? 4 : 6) ? i : -1).filter((i) => i >= 0);
    if (q.kind === 'where') return Object.keys(s.spots).map((k, i) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri ? i : -1).filter((i) => i >= 0);
    if (q.kind === 'film' && q.mode === 'rule') { const M = root.MOMENTS[q.m]; return [...realRules(M), ...(M.tri ? ['tri'] : [])].map((r) => q.keys.indexOf(r)).filter((i) => i >= 0); }
    const a = answer(q); return a >= 0 ? [a] : [];
  }
  // the right answer, from the rules
  function answer(q) {
    if (q.ans != null) return q.ans;
    const s = SCENES[q.sc];
    if (!s && q.kind !== 'film') return -1;
    if (q.kind === 'yn') return TRI.judge(s).tri ? 0 : 1;
    if (q.kind === 'count') return TRI.judge(s).open;
    if (q.kind === 'who') { const j = TRI.judge(s); const bad = s.mates.filter((m, i) => !j.opts[i].ok); return bad.length === 1 ? q.opts.findIndex((o) => NUM(o) === String(bad[0].n)) : 2; }
    if (q.kind === 'tap' || q.kind === 'drag' || q.kind === 'pick') return -1;
    if (q.kind === 'film' && q.mode === 'pick') return -1;
    if (q.kind === 'film' && q.mode === 'rule') return q.keys.indexOf(root.MOMENTS[q.m].rule);
    if (q.kind === 'film' && q.mode === 'count') return Math.min(2, root.MOMENTS[q.m].mates.filter((x) => x.role === 'open').length);
    if (q.kind === 'film' && q.mode === 'touch') return 0;
    if (q.kind === 'film') { const M = root.MOMENTS[q.m]; return q.mode === 'predict' ? (M.outcome === 'keep' ? 0 : 1) : (M.tri ? 0 : 1); }
    if (q.kind === 'where') { const keys = Object.keys(s.spots); return keys.findIndex((k) => TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p: s.spots[k] }], opp: s.opp }).tri); }
    return -1;
  }
  // shirt number -> position (9v9, 3-2-3): the coach wants positions, not bare numbers
  const ROLE = { 1: 'השוער', 2: 'המגן', 3: 'המגן', 4: 'הבלם', 5: 'הבלם', 6: 'הקשר האחורי', 8: 'הקשר', 10: 'הקשר ההתקפי', 7: 'הכנף', 11: 'הכנף', 9: 'החלוץ' };
  const R = (n) => (ROLE[n] ? ROLE[n] + ' ' + n : String(n));
  const L_ = (n) => (ROLE[n] ? 'ל' + ROLE[n].slice(1) + ' ' + n : 'ל-' + n);   // "to the ..."
  const POS = (n) => (ROLE[n] || '').replace(/^ה/, '').replace(/ ה/g, ' ');     // bare name for the pitch label
  function NUM(o) { const m = String(o).match(/\d+/); return m ? m[0] : o; }
  function explain(q) {
    if (q.ex) return q.ex;
    const s = SCENES[q.sc];
    if (q.kind === 'pick') { const n = s.pick.slice(1); return { h: `${R(n)} מתחבא מאחורי היריב`, s: `היריב עומד בדיוק בין הכדור ${L_(n)}. אם ${R(n)} יזוז שני צעדים הצידה – הוא פתוח.` }; }
    if (q.kind === 'tap') return { h: `הירוק: מקומות שבהם ${R(s.mover)} בונה משולש`, s: 'לא מאחורי יריב, לא בקו ישר עם החבר, לא כולם בשורה, לא צמוד ולא רחוק.' };
    if (q.kind === 'where') {
      const ok = answers(q).map((i) => Object.keys(s.spots)[i]);
      if (ok.length > 1) return { h: `${ok.join(' וגם ')} – שתיהן נכונות`, s: 'יש יותר ממקום אחד טוב. העיקר: שתי מסירות פתוחות, בזווית, ולא כולם בשורה.' };
      const k = Object.keys(s.spots)[answer(q)], why = Object.entries(s.spots).filter(([kk]) => kk !== k).map(([kk, p]) => `${kk}: ${TRI.WHY[TRI.judge({ car: s.car, mates: [...s.mates, { n: s.mover, p }], opp: s.opp }).why]}`);
      return { h: `ב-${k}: שתי מסירות פתוחות, בזווית`, s: why.join(' · ') };
    }
    const j = TRI.judge(s);
    const blocked = s.mates.filter((m, i) => !j.opts[i].ok), open = s.mates.filter((m, i) => j.opts[i].ok);
    const whyOne = (m) => TRI.WHY[j.opts[s.mates.indexOf(m)].why].replace('חבר ', '');
    if (q.kind === 'count') return { h: j.open === 1 ? `מסירה פתוחה אחת: ${L_(open[0].n)}` : `${j.open} מסירות פתוחות`, s: blocked.map((m) => `${R(m.n)}: ${whyOne(m)}`).join(' · ') || 'שתיהן פתוחות.' };
    if (q.kind === 'who') { const ok = answers(q).map((i) => q.opts[i]);
      if (ok.length > 1) return { h: `${ok.join(' או ')} – כל אחד מהם יכול לתקן`, s: 'בכדורגל יש כמה פתרונות. מספיק שאחד יזוז נכון – ויש משולש.' }; }
    if (q.kind === 'who' && blocked.length === 1) return { h: `${R(blocked[0].n)} צריך לזוז`, s: `${whyOne(blocked[0])}. צעד הצידה – ויש משולש.` };
    return j.tri ? { h: 'יש משולש', s: 'שתי מסירות פתוחות באותו רגע, בזווית, ולא כולם בשורה.' } : { h: 'אין משולש', s: TRI.WHY[j.why] };
  }
  root.LESSON = { L, answer, answers, explain, oneQ, realRules, RULE_OPT, ROLE, R, POS };
})(window);
