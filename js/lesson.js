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
    scan:    { ok: (M) => clear(M, 'open', has(M, 'open')), q: () => ({ mode: 'pick', want: 'open', h: pickH(['הוא הסתכל לפני שקיבל. למי מוסרים? געו בחבר הפתוח', 'מסתכלים כמו שהוא הסתכל: מי פתוח? געו בו']), opts: [] }) },
    touch:   { ok: (M) => clear(M, 'touch', !!M.slow), q: () => ({ mode: 'touch', h: 'היה לו חבר פתוח. מה היה הכי נכון?', opts: ['למסור מהר – 1–2 נגיעות', 'לכדרר לתוך היריבים', 'לעצור ולחכות'] }) },
    rule:    { ok: (M) => clear(M, 'rule', !!M.rule), q: (m) => { const keys = ruleOpts(root.MOMENTS[m]); return { mode: 'rule', keys, h: pickH(['מה הבעיה כאן?', 'יש משולש? ואם לא – למה?', 'מה קורה כאן?']), opts: keys.map((k) => RULE_OPT[k]) }; } },
  };
  const CYCLE = ['open', 'predict', 'hide', 'predict'];   // coach 16.12: 'rule' / 'count' / 'fix' on video were tricky (several right answers) – not used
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
  const pickM = (ids) => ids.filter((m) => root.MOMENTS[m] && MM.includes(m)).map(oneQ);
  let fk = 0;
  const film = (n) => MM.slice(fk, fk += n).map(oneQ);
  // the lesson's film slots use the first 8 moments; two short rounds take up to 4 more each; everything else waits on the game map
  const FILM_N = 8, ROUND = 4;
  const rulesRound = (part) => MM.slice(FILM_N + part * ROUND, FILM_N + (part + 1) * ROUND).map(oneQ);
  const film1 = (m, k) => (root.MOMENTS[m] && MODES[k].ok(root.MOMENTS[m]) ? [{ t: 'q', kind: 'film', m, ...MODES[k].q(m) }] : []);
  const CHAIN = [
    { h: 'המשולש', s: 'שתי אפשרויות מסירה באותו רגע' },
    { h: 'תנועה בלי כדור', s: 'ככה יוצרים את שתי האפשרויות' },
    { h: 'מסתכלים', s: 'ככה יודעים איפה הן – לפני שהכדור מגיע' },
    { h: 'כמה שפחות נגיעות', s: 'ככה משתמשים בהן – לפני שהיריב סוגר' },
  ];
  const L_KIDS = [
    { t: 'lobby' },
    { t: 'title', kick: 'שיעור 1', h: 'המשולש', s: 'איך נותנים לחבר עם הכדור שתי אפשרויות' },
    { t: 'chain', on: -1, kick: 'מה לומדים היום', h: 'ארבעה דברים – וכל אחד צריך את הבא', s: 'רוצים משולש? צריך לזוז. רוצים לדעת לאן לזוז ולמסור? צריך להסתכל. ואז – מוסרים מהר, לפני שהיריב סוגר.' },

    // ---- 1 · the triangle ----
    { t: 'chapter', n: 1, kick: 'שלב 1 מתוך 4', h: 'המשולש', s: 'שתי מסירות פתוחות באותו רגע – והיריב לא יכול לסגור את שתיהן.' },
    { t: 'idea', kick: 'מה זה משולש?', steps: [
      { sc: 'alone', mode: 'plain', h: 'לחבר שלנו יש כדור. מולו יריב.', s: 'למי הוא יכול למסור?' },
      { sc: 'hidden', mode: 'answer', h: 'הקשר 8 עומד מאחורי היריב', s: 'היריב מסתיר אותו. המסירה חסומה.', tag: 'הצל של היריב' },
      { sc: 'out', mode: 'answer', h: 'הקשר 8 זז הצידה – יוצא מהצל', s: 'עכשיו יש מסירה פתוחה. אבל רק אחת – והיריב יכול לסגור אותה.' },
      { sc: 'line', mode: 'answer', h: 'הקשר האחורי 6 בא לעזור… אבל בקו ישר', s: 'יריב אחד יכול לסגור את שניהם.' },
      { sc: 'good', mode: 'answer', h: 'זה משולש', s: 'שתי מסירות פתוחות, בזווית, באותו רגע. היריב סוגר אחת – השנייה נשארת.', win: true },
      { sc: 'a_dia1', mode: 'answer', h: 'ועכשיו – שלב מתקדם: יהלום', s: 'הקשר ההתקפי 10 עומד בצל של יריב. יש רק שתי מסירות פתוחות.' },
      { sc: 'a_dia2', mode: 'answer', h: 'שני צעדים – ויש שלוש אפשרויות', s: 'קדימה, לצד ואחורה. עכשיו גם שני יריבים לא יכולים לסגור את כולן.', win: true, tag: 'יהלום' },
    ] },
    { t: 'q', kind: 'yn', sc: 'q_flat', h: 'יש לו משולש?', opts: yn },
    { t: 'q', kind: 'yn', sc: 'line', h: 'כמה מסירות פתוחות יש לו באמת?', opts: ['אחת', 'שתיים'], ans: 0, ex: { h: 'רק אחת!', s: 'שני החברים באותו קו. יריב אחד שנכנס לקו סוגר את שניהם – זה נראה כמו שתיים, אבל זו אחת.' } },
    { t: 'rules', kick: 'איך בונים משולש', items: [
      { k: '1', h: 'לא בקו ישר', s: 'לא אחד מאחורי השני באותו כיוון. זווית בין המסירות – יריב אחד לא סוגר את שתיהן.', ic: 'angle' },
      { k: '2', h: 'לא כולם בשורה', s: 'לא שלושתכם באותו קו רוחב. הכי טוב: אחד קדימה, אחד מאחור.', ic: 'depth' },
      { k: '3', h: 'צא מהצל', s: 'אל תעמוד מאחורי יריב, ואל תיתן לשומר להיצמד אליך. זוז עד שבעל הכדור רואה אותך.', ic: 'shadow' },
      { k: '4', h: 'לא צמוד, לא רחוק', s: 'בערך 8–15 צעדים. צמוד – אותו יריב סוגר את שניכם. רחוק – המסירה לא מגיעה.', ic: 'dist' },
    ], note: 'הבדיקה: אם היריב הכי קרוב יזוז עכשיו – עדיין תישאר לבעל הכדור מסירה?' },
    { t: 'clip', yt: '-YHbGjCNobQ', start: 0, end: 81, kick: 'המקצוענים · ארגנטינה 2006', h: '24 מסירות – גול', s: 'הווידאו עוצר בכל רגע חשוב ומראה את המשולש.', watch: ['כל מי שמקבל – יש לו שתי מסירות פתוחות', 'אף אחד לא עומד בקו ישר', '1–2 נגיעות לכל שחקן'], src: 'FIFA · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: '_YHbGjCNobQ', h: 'כמה מסירות ארגנטינה מסרה לפני הגול?', opts: ['5', '12', '24'], ans: 2, ex: { h: '24 מסירות!', s: 'כל שחקן שקיבל – היו לו שתי מסירות פתוחות. ככה שומרים על הכדור כל כך הרבה זמן.' } },
    { t: 'clip', yt: 'city_46passes', kick: 'המקצוענים · מנצ׳סטר סיטי', h: '46 מסירות – גול', s: 'הווידאו עוצר ומראה: למי שמקבל יש שתי אפשרויות – ומוסרים בנגיעה אחת.', watch: ['איפה המשולש?', 'כמה נגיעות לפני כל מסירה?'], src: 'Man City · ערוך לשיעור' },
    { t: 'clip', yt: 'city_bernardo26', kick: 'המקצוענים · מנצ׳סטר סיטי', h: '26 מסירות – כל השחקנים נגעו', s: 'לרודרי יש שתי מסירות פתוחות בבת אחת – ויריב אחד לא יכול לסגור את שתיהן.', watch: ['איפה המשולש סביב רודרי (16)?', 'איפה קנסלו (27) מחכה לכדור?'], src: 'Man City · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'city_bernardo26', h: 'איפה קנסלו חיכה לכדור?', opts: ['במקום ריק, רחוק מהיריבים', 'באמצע הצפוף, ליד הכדור'], ans: 0, ex: { h: 'במקום ריק!', s: 'מי שעומד רחוק מהיריבים – הכדור מגיע אליו חופשי. לא נדחפים לאמצע הצפוף.' } },
    { t: 'clip', yt: 'city_gundogan44', kick: 'המקצוענים · מנצ׳סטר סיטי', h: 'מי בצל? איפה המשולש?', s: 'רגע אחד חבר מתחבא מאחורי יריב. רגע אחרי – לגונדואן יש שתי מסירות פתוחות. והוא ממשיך לזוז עד הגול.', watch: ['מי עומד בצל של יריב?', 'למי יש שתי מסירות פתוחות?', 'מה גונדואן עושה אחרי שהוא מוסר?'], src: 'Man City · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'city_gundogan44', h: 'מה גונדואן עשה אחרי שמסר?', opts: ['המשיך לזוז – עד הרחבה', 'עמד במקום וחיכה'], ans: 0, ex: { h: 'המשיך לזוז!', s: 'מסר – וזז. ככה הוא הגיע לרחבה פנוי, ובעט לגול.' } },
    { t: 'q', kind: 'pick', sc: 'q_pick1', h: 'מי מתחבא בצל של יריב?', s: 'לוחצים בטלפון על השחקן', opts: [] },
    ...film1('m03', 'open'),
    ...film1('s01', 'hide'),

    // ---- 2 · movement without the ball ----
    { t: 'chain', on: 1, kick: 'שלב 2 מתוך 4', h: 'משולש לא קורה לבד', s: 'אחרי כל מסירה המשולש נעלם – ומישהו צריך לזוז כדי לבנות אותו מחדש.' },
    { t: 'chapter', n: 2, kick: 'שלב 2 מתוך 4', h: 'תנועה בלי כדור', s: 'מסרת? זוז! יוצאים מהצל, רצים לקיר, בונים משולש חדש.' },
    { t: 'idea', kick: 'תנועה בלי כדור · קיר', steps: [
      { sc: 'w1', mode: 'answer', h: 'הקשר 8 עם הכדור, יריב מולו', s: 'הקשר האחורי 6 פתוח בצד. במקום לכדרר לתוך היריב…', tag: 'קיר (1–2)' },
      { sc: 'w2', mode: 'answer', h: 'הקשר 8 מוסר לקשר האחורי 6 – ורץ מאחורי היריב', s: 'מסרת? זוז! הריצה פותחת מסירה חדשה.' },
      { sc: 'w3', mode: 'answer', h: 'הקשר האחורי 6 מחזיר בנגיעה אחת', s: 'עברנו את היריב בלי כדרור. שתי נגיעות – ויצאנו מהלחץ.', win: true },
    ] },
    { t: 'idea', kick: 'תנועה בלי כדור · השחקן השלישי', steps: [
      { sc: 'tm1', mode: 'answer', h: 'הקשר האחורי 6 רוצה למסור לקשר 8', s: 'אבל יריב עומד באמצע. מסירה ישירה – נחתכת.', tag: 'השחקן השלישי' },
      { sc: 'tm2', mode: 'answer', h: 'מוסרים לחלוץ 9 – והוא מניח לקשר 8 שרץ', s: 'היריבים מסתכלים על הכדור. הקשר 8 מגיע מאחוריהם.' },
      { sc: 'tm3', mode: 'answer', h: 'הקשר 8 מקבל – עם הפנים קדימה', s: 'לא מסרנו לו ישר – הגענו אליו דרך חבר שלישי. ככה עוברים את הלחץ.', win: true },
    ] },
    { t: 'q', kind: 'yn', sc: 'tm1', nofix: 1, h: 'הקשר 8 חסום. איך הקשר האחורי 6 מגיע אליו?', opts: ['דרך החלוץ 9 – הוא מניח לקשר 8', 'מסירה ישירה מעל היריב'], ans: 0, ex: { h: 'דרך השחקן השלישי!', s: 'מסירה ישירה נחתכת. דרך החלוץ 9 – הקשר 8 מקבל בריצה, עם הפנים קדימה.' } },
    { t: 'clip', yt: '01FnjjddySU', start: 0, end: 39, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מסירת קיר – גול', s: 'מוסר, רץ קדימה – ומקבל בחזרה.', watch: ['מי מסר – וישר רץ?', 'כמה נגיעות לפני המסירה?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: '01FnjjddySU', h: 'מה מליקסון עשה מיד אחרי שמסר?', opts: ['רץ קדימה', 'עמד וחיכה'], ans: 0, ex: { h: 'רץ קדימה!', s: 'מסרת? זוז! וואקסו החזיר בנגיעה אחת למקום שאליו מליקסון רץ.' } },
    { t: 'clip', yt: 'arg_cambiasso', kick: 'המקצוענים · ארגנטינה 2006', h: 'מוסר, רץ – ומקבל בחזרה', s: 'קמביאסו מוסר לקרספו ולא נשאר לעמוד – רץ קדימה, ומקבל את הקיר.', watch: ['מי מסר – ומיד רץ?', 'לאן הוא רץ – לשטח ריק או ליריב?'], src: 'FIFA · ערוך לשיעור' },
    { t: 'clip', yt: 'barca_villagoal', kick: 'המקצוענים · ברצלונה', h: 'רץ מאחורי השומר שלו', s: 'מסי מושך אליו שני שחקנים – ויאה רץ לשטח שנפתח מאחוריהם, ומקבל.', watch: ['מי רץ בלי כדור?', 'למה היה לו מקום?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_villagoal', h: 'למה לוויה היה מקום לקבל?', opts: ['רץ מאחורי המגן לפני שהכדור הגיע', 'עמד ליד המגן וחיכה', 'כדרר את כולם'], ans: 0, ex: { h: 'רץ לפני שהכדור הגיע!', s: 'ויה לא חיכה ליד המגן. הוא רץ לשטח הריק מאחוריו – ומסי מסר בדיוק לשם.' } },
    { t: 'clip', yt: 'barca_xavigoal', kick: 'המקצוענים · ברצלונה', h: 'צ׳אבי רץ לשטח הריק', s: 'צ׳אבי לא עומד ומחכה. הוא רץ מאחורי המגנים – ואינייסטה מוסר לשם.', watch: ['מתי צ׳אבי התחיל לרוץ – לפני או אחרי המסירה?', 'כמה נגיעות עד הגול?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_xavigoal', h: 'כמה נגיעות לקח צ׳אבי עד הגול?', opts: ['1', '2', '5'], ans: 1, ex: { h: 'שתי נגיעות!', s: 'נגיעה אחת לשלוט, נגיעה שנייה מעל השוער. כי הוא רץ בזמן – לא היה צריך יותר.' } },
    { t: 'clip', yt: '9iBTHM5JaMw', kick: 'המקצוענים · ארסנל', h: 'קיר אחרי קיר – גול', s: 'מוסרים בנגיעה אחת ורצים קדימה. שוב ושוב – עד השער.', watch: ['מי מסר – ומיד רץ?', 'כמה פעמים עצרו את הכדור?'], src: 'Arsenal · ערוך לשיעור' },
    { t: 'clip', yt: '_kQJuXktHWY', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'ברדה: קיר – ואז אחד על אחד', s: 'מוסר לבן סהר, רץ, מקבל בחזרה. ומול המגן – כשהוא לבד – עובר אותו.', watch: ['מה ברדה עשה מיד אחרי שמסר?', 'מתי הוא כן כדרר?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'where', sc: 'q_move', h: 'מסרת לכנף 11. לאן הקשר 8 רץ עכשיו?', opts: ['א', 'ב', 'ג', 'ד'] },
    ...film1('m01', 'fix'),
    { t: 'q', kind: 'drag', sc: 'q_drag1', h: 'תזיזו את הקשר 8 והקשר האחורי 6 – תבנו משולש!', opts: [] },
    ...film1('h33', 'fix'),

    // ---- 3 · scanning ----
    { t: 'chain', on: 2, kick: 'שלב 3 מתוך 4', h: 'לאן לזוז? למי למסור?', s: 'את זה יודעים רק אם מסתכלים – לפני שהכדור מגיע.' },
    { t: 'chapter', n: 3, kick: 'שלב 3 מתוך 4', h: 'מסתכלים לפני שמקבלים', s: 'מבט מעל הכתף, עוד לפני שהכדור מגיע: איפה היריב? מי פתוח?' },
    { t: 'idea', kick: 'מסתכלים · מעל הכתף', steps: [
      { sc: 'scan0', mode: 'plain', h: 'הבלם 4 מוסר לקשר האחורי 6', s: 'הכדור בדרך. מה הקשר האחורי 6 עושה עכשיו?' },
      { sc: 'scan0', mode: 'plain', h: 'מסתכל מעל הכתף – לפני שהכדור מגיע', s: 'איפה היריב? מי מהחברים פתוח?', tag: 'מבט מעל הכתף', look: [[24, 20], [33, 20]] },
      { sc: 'scan2', mode: 'answer', h: 'הוא כבר יודע: הקשר 8 פתוח', s: 'הכנף 7 מוסתר מאחורי יריב. אז מקבלים ברגל הרחוקה, עם הגוף פתוח – ומוסרים לקשר 8 בנגיעה אחת.', win: true },
    ] },
    { t: 'rules', kick: 'מסתכלים', title: '3 הרגלים', items: [
      { k: '1', h: 'מסתכלים פעמיים', s: 'פעם כשהמסירה יוצאת, ועוד פעם רגע לפני שהכדור מגיע. המצב משתנה בדרך.', ic: 'look' },
      { k: '2', h: 'גוף פתוח', s: 'עומדים בחצי סיבוב – רואים גם את הכדור וגם את המגרש.', ic: 'body' },
      { k: '3', h: 'רגל רחוקה', s: 'מקבלים ברגל הרחוקה מהמוסר. הנגיעה הראשונה כבר מכוונת לאן שרוצים.', ic: 'first' },
    ], note: 'מחקר בפרמייר ליג (יורדט ושותפים, 2020): שחקנים שהסתכלו יותר לפני שקיבלו – מסרו מהר יותר.' },
    { t: 'q', kind: 'yn', sc: 'scan0', h: 'הכדור בדרך אל הקשר האחורי 6. מתי הוא צריך להסתכל מסביב?', opts: ['לפני שהכדור מגיע אליו', 'אחרי שהוא עוצר את הכדור'], ans: 0, ex: { h: 'לפני שהכדור מגיע!', s: 'מי שמסתכל לפני – כבר יודע למי למסור, ומוסר בנגיעה אחת. מי שמסתכל אחרי – היריב כבר עליו.' } },
    { t: 'q', kind: 'yn', sc: 'scan2', h: 'הקשר 8 פתוח קדימה. איך הקשר האחורי 6 מקבל?', opts: ['ברגל הרחוקה, גוף פתוח למגרש', 'ברגל הקרובה, גב למגרש'], ans: 0, ex: { h: 'רגל רחוקה, גוף פתוח!', s: 'ככה הנגיעה הראשונה כבר הולכת קדימה – ולא צריך עוד נגיעה כדי להסתובב.' } },
    ...film1('m04', 'scan'),
    ...film1('h11', 'scan'),
    { t: 'clip', yt: '0c53c6F7TBo', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מרים את הראש – ומוסר', s: 'בוזגלו רץ עם הכדור באגף, מרים את הראש, רואה את בן סהר ברחבה – ומוסר. גול.', watch: ['מתי הוא הרים את הראש?', 'את מי הוא ראה פתוח?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: '0c53c6F7TBo', h: 'מה בוזגלו עשה רגע לפני המסירה?', opts: ['הרים את הראש והסתכל', 'הסתכל רק על הכדור'], ans: 0, ex: { h: 'הרים את הראש!', s: 'רק מי שמסתכל רואה את החבר הפתוח. בוזגלו ראה את בן סהר ברחבה – ומסר בדיוק אליו.' } },

    // ---- 4 · fewest touches ----
    { t: 'chain', on: 3, kick: 'שלב 4 מתוך 4', h: 'יש משולש, ואתה יודע למי למסור', s: 'אז למה לחכות? כל נגיעה מיותרת – עוד שנייה ליריב לסגור.' },
    { t: 'chapter', n: 4, kick: 'שלב 4 מתוך 4', h: 'כמה שפחות נגיעות', s: 'כשיש משולש – 1–2 נגיעות ומוסרים. מכדררים רק לשטח ריק.' },
    { t: 'story', kick: 'שידור חוזר · 5 נגיעות', beats: [
      { sc: 'k0', h: 'הקשר האחורי 6 מקבל את הכדור', s: 'יש לו משולש: הקשר 8 והבלם 4 פתוחים.', hud: { touch: 0 }, dur: 2200 },
      { sc: 'k1', h: 'נגיעה 1', s: 'עדיין 2 מסירות פתוחות…', hud: { touch: 1 }, dur: 1300 },
      { sc: 'k2', h: 'נגיעה 2', s: 'היריב נכנס לקו של הקשר 8.', hud: { touch: 2 }, dur: 1300, slow: 1 },
      { sc: 'k3', h: 'נגיעה 3', s: 'גם הבלם 4 נסגר.', hud: { touch: 3 }, dur: 1300, slow: 1 },
      { sc: 'k4', h: 'נגיעה 4', s: 'שלושה יריבים סביבו.', hud: { touch: 4 }, dur: 1300, slow: 1 },
      { sc: 'k5', h: 'נגיעה 5…', s: 'אין לאן למסור. הכדור אבד.', hud: { touch: 5 }, stamp: 'איבדנו!', bad: 1, hold: 1 },
    ] },
    { t: 'rules', kick: 'למסור או לכדרר?', title: '4 שאלות בראש', items: [
      { k: '1', h: 'יש חבר פתוח?', s: 'כן – מסירה ב-1–2 נגיעות. זה כמעט תמיד הכי טוב.', ic: 'look' },
      { k: '2', h: 'יש שטח ריק לפניי?', s: 'כן, ואין מסירה – מובילים קדימה, ראש למעלה, עד שיריב יוצא אליך. ואז מוסרים לחבר שהשתחרר.', ic: 'first' },
      { k: '3', h: 'אני לבד מול אחד, באגף, ליד השער שלהם?', s: 'כאן מותר לעבור אותו! גם אם לא הצליח – זו החלטה טובה.', ic: 'body' },
      { k: '4', h: 'שניים עליי? בחצי שלנו?', s: 'לא נכנסים. מסירה פשוטה, או גוף על הכדור עד שחבר מגיע.', ic: 'two' },
    ], note: 'השאלה של המאמן: הנגיעות שלך שינו משהו? אם לא – היה צריך למסור.' },
    { t: 'clip', yt: 'u_tgTPmKIKI', start: 0, end: 67, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מתקפה מהירה – גול', s: 'מסירות מהירות, כמעט בלי לעצור את הכדור.', watch: ['כמה נגיעות לכל שחקן?', 'מי רץ קדימה אחרי שמסר?'], src: 'ONE · ערוך לשיעור' },
    { t: 'clip', yt: 'barca_onetwo', kick: 'המקצוענים · ברצלונה', h: 'שלושה יריבים סביבו – נגיעה אחת', s: 'במרכז הצפוף הוא לא עוצר את הכדור: מקבל ומחזיר מיד. ככה יוצאים מלחץ.', watch: ['כמה יריבים סביבו?', 'כמה נגיעות הוא לקח?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_onetwo', h: 'שלושה יריבים סביב 16. מה הוא עשה?', opts: ['החזיר מהר בנגיעה אחת', 'ניסה לכדרר את שלושתם'], ans: 0, ex: { h: 'החזיר בנגיעה אחת!', s: 'כשצפוף – לא מכדררים. מקבלים ומחזירים מיד לחבר הפנוי, לפני שהיריבים סוגרים.' } },
    { t: 'clip', yt: 'hbs_melikson_beitar', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'נגיעה, נגיעה – גול', s: 'מסירה, החזרה בנגיעה אחת, ובעיטה בלי לעצור. שלוש נגיעות – גול.', watch: ['כמה נגיעות עד הבעיטה?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'hbs_melikson_beitar', h: 'השחקן לחוץ ליד הקו. מה הוא עשה?', opts: ['מסר אחורה לחבר הפנוי', 'כדרר לבד בין היריבים'], ans: 0, ex: { h: 'מסר אחורה!', s: 'לחוץ? מוסרים לחבר הפנוי – גם אחורה זה בסדר. החבר החזיר בנגיעה אחת, ובעיטה – גול.' } },
    { t: 'q', kind: 'yn', sc: 'd2', h: 'הקשר 8 עם הכדור. מה עושים?', opts: ['למסור', 'לכדרר'], ans: 0, ex: { h: 'למסור!', s: 'שני יריבים מולו, והקשר האחורי 6 פתוח. מוסרים ב-1–2 נגיעות – לא נכנסים לשניים.' } },
    { t: 'q', kind: 'yn', sc: 'd3', h: 'הכנף 7 באגף, ליד הרחבה שלהם. מה עושים?', opts: ['למסור אחורה', 'לעבור אותו'], ans: 1, ex: { h: 'לעבור אותו!', s: 'לבד מול יריב אחד, באגף, ליד השער שלהם – זה המקום לכדרר! גם אם לא הצליח, החלטה טובה.' } },
    ...SLOW.filter((m) => root.MOMENTS[m].slow && MODES.touch.ok(root.MOMENTS[m])).slice(0, 4).map((m) => ({ t: 'q', kind: 'film', m, ...MODES.touch.q(m) })),

    { t: 'chain', on: 4, kick: 'סיכום', h: 'הכל מתחבר', s: 'מסתכלים → זזים → בונים משולש → מוסרים ב-1–2 נגיעות. ואז שוב, מההתחלה.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה. רמה מתקדמת: 4+3 נגד 4 – נקודה כפולה על מסירה דרך שחקן שלישי.', cue: ['הסתכלת פעמיים לפני שקיבלת?', 'צא מהצל', 'אחד קדימה, אחד מאחור', 'מסרת? זוז!', 'גוף פתוח, רגל רחוקה', '1–2 נגיעות'] },
    // extra: every other moment of ours, on the pitch map (only if there is time)
    { t: 'map', h: 'הרגעים שלנו מהמשחקים', s: 'כל נקודה = רגע אמיתי ממשחק שלנו, במקום שבו הוא קרה על המגרש. ירוק – יצרנו משולש. אדום – לא יצרנו. צהוב – היה משולש, אבל כדררנו ולקחנו יותר מדי נגיעות. לוחצים על נקודה – והרגע מתנגן כשאלה.' },
    { t: 'end' },
  ];
  // v19: one lesson for kids and adults (coach 18.12) – simple words, with the advanced ideas inside (diamond, third man,
  // scan twice / open body / far foot, carry into space). The separate adult lesson of v18 is in git (commit 9dccae8).
  const LEVEL = 'one', ADULT = false;
  const L = L_KIDS;
  root.CHAIN = CHAIN;
  try { localStorage.removeItem('tri-level'); } catch (e) {}
  root.MOMENT_EXTRA = [...MM, ...SLOW].filter((m) => !L.some((x) => x.m === m));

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
  // v17: every question belongs to one of the four steps (the chapter it is in) – for the per-step scores at the end
  { let ch = 0; L.forEach((x) => { if (x.t === 'chapter') ch = x.n; if (x.t === 'q') x.link = ch || 1; }); }
  root.LESSON = { LEVEL, ADULT, L, answer, answers, explain, oneQ, realRules, RULE_OPT, ROLE, R, POS };
})(window);
