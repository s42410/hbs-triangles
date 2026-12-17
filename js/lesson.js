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
    ] },
    { t: 'q', kind: 'yn', sc: 'q_flat', h: 'יש לו משולש?', opts: yn },
    { t: 'rules', kick: 'איך בונים משולש', items: [
      { k: '1', h: 'לא בקו ישר', s: 'לא אחד מאחורי השני באותו כיוון. זווית בין המסירות – יריב אחד לא סוגר את שתיהן.', ic: 'angle' },
      { k: '2', h: 'לא כולם בשורה', s: 'לא שלושתכם באותו קו רוחב. הכי טוב: אחד קדימה, אחד מאחור.', ic: 'depth' },
      { k: '3', h: 'צא מהצל', s: 'אל תעמוד מאחורי יריב, ואל תיתן לשומר להיצמד אליך. זוז עד שבעל הכדור רואה אותך.', ic: 'shadow' },
      { k: '4', h: 'לא צמוד, לא רחוק', s: 'בערך 8–15 צעדים. צמוד – אותו יריב סוגר את שניכם. רחוק – המסירה לא מגיעה.', ic: 'dist' },
    ] },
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
    { t: 'clip', yt: '01FnjjddySU', start: 0, end: 39, kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מסירת קיר – גול', s: 'מוסר, רץ קדימה – ומקבל בחזרה.', watch: ['מי מסר – וישר רץ?', 'כמה נגיעות לפני המסירה?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: '01FnjjddySU', h: 'מה מליקסון עשה מיד אחרי שמסר?', opts: ['רץ קדימה', 'עמד וחיכה'], ans: 0, ex: { h: 'רץ קדימה!', s: 'מסרת? זוז! וואקסו החזיר בנגיעה אחת למקום שאליו מליקסון רץ.' } },
    { t: 'clip', yt: 'arg_cambiasso', kick: 'המקצוענים · ארגנטינה 2006', h: 'מוסר, רץ – ומקבל בחזרה', s: 'קמביאסו מוסר לקרספו ולא נשאר לעמוד – רץ קדימה, ומקבל את הקיר.', watch: ['מי מסר – ומיד רץ?', 'לאן הוא רץ – לשטח ריק או ליריב?'], src: 'FIFA · ערוך לשיעור' },
    { t: 'clip', yt: 'barca_villagoal', kick: 'המקצוענים · ברצלונה', h: 'רץ מאחורי השומר שלו', s: 'מסי מושך אליו שני שחקנים – ויאה רץ לשטח שנפתח מאחוריהם, ומקבל.', watch: ['מי רץ בלי כדור?', 'למה היה לו מקום?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_villagoal', h: 'למה לוויה היה מקום לקבל?', opts: ['רץ מאחורי המגן לפני שהכדור הגיע', 'עמד ליד המגן וחיכה', 'כדרר את כולם'], ans: 0, ex: { h: 'רץ לפני שהכדור הגיע!', s: 'ויה לא חיכה ליד המגן. הוא רץ לשטח הריק מאחוריו – ומסי מסר בדיוק לשם.' } },
    { t: 'clip', yt: 'barca_xavigoal', kick: 'המקצוענים · ברצלונה', h: 'צ׳אבי רץ לשטח הריק', s: 'צ׳אבי לא עומד ומחכה. הוא רץ מאחורי המגנים – ואינייסטה מוסר לשם.', watch: ['מתי צ׳אבי התחיל לרוץ – לפני או אחרי המסירה?', 'כמה נגיעות עד הגול?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_xavigoal', h: 'כמה נגיעות לקח צ׳אבי עד הגול?', opts: ['1', '2', '5'], ans: 1, ex: { h: 'שתי נגיעות!', s: 'נגיעה אחת לשלוט, נגיעה שנייה מעל השוער. כי הוא רץ בזמן – לא היה צריך יותר.' } },
    { t: 'clip', yt: 'barca_pedrogoal', kick: 'המקצוענים · ברצלונה', h: 'פדרו רץ לקורה הרחוקה', s: 'פדרו רחוק מהכדור – אבל כבר רץ למקום שאליו הכדור יגיע.', watch: ['איפה פדרו כשהכדור באגף?', 'כמה נגיעות הוא צריך?'], src: 'FC Barcelona · ערוך לשיעור' },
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
      { sc: 'scan2', mode: 'answer', h: 'הוא כבר יודע: הקשר 8 פתוח', s: 'הכנף 7 מוסתר מאחורי יריב. אז מקבלים – ומוסרים לקשר 8 בנגיעה אחת, לפני שהיריב מגיע.', win: true },
    ] },
    { t: 'q', kind: 'yn', sc: 'scan0', h: 'הכדור בדרך אל הקשר האחורי 6. מתי הוא צריך להסתכל מסביב?', opts: ['לפני שהכדור מגיע אליו', 'אחרי שהוא עוצר את הכדור'], ans: 0, ex: { h: 'לפני שהכדור מגיע!', s: 'מי שמסתכל לפני – כבר יודע למי למסור, ומוסר בנגיעה אחת. מי שמסתכל אחרי – היריב כבר עליו.' } },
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
      { k: '2', h: 'יש שטח ריק לפניי?', s: 'כן, ואין מסירה – מובילים קדימה, ראש למעלה.', ic: 'first' },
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
    { t: 'mission', kick: 'באימון', h: '"קפוא!"', s: 'המאמן שורק – כולם עוצרים. מי שבונה משולש עם בעל הכדור: נקודה לקבוצה.', cue: ['הסתכלת לפני שקיבלת?', 'צא מהצל', 'אחד קדימה, אחד מאחור', 'מסרת? זוז!', '1–2 נגיעות'] },
    // extra: every other moment of ours, on the pitch map (only if there is time)
    { t: 'map', h: 'הרגעים שלנו מהמשחקים', s: 'כל נקודה = רגע אמיתי ממשחק שלנו, במקום שבו הוא קרה על המגרש. ירוק – יצרנו משולש. אדום – לא יצרנו. צהוב – היה משולש, אבל כדררנו ולקחנו יותר מדי נגיעות. לוחצים על נקודה – והרגע מתנגן כשאלה.' },
    { t: 'end' },
  ];
  // ===================== v18 · adult level (בוגרים) =====================
  // The same topic – support play around the ball – in the language of a senior squad: shape, angles, the third man,
  // scanning and body orientation, tempo. Fewer "game" words, more "why". Every answer still comes from the same rules.
  const CHAIN_ADULT = [
    { h: 'מבנה', s: 'משולש ויהלום: לפחות שתי אפשרויות בזווית, בגבהים שונים' },
    { h: 'תנועה', s: 'יציאה מהצל, קיר, השחקן השלישי – בתזמון' },
    { h: 'תפיסה', s: 'סריקה לפני הקבלה וגוף פתוח' },
    { h: 'קצב', s: '1–2 נגיעות כשיש לחץ, נשיאת כדור כשיש שטח' },
  ];
  const L_ADULT = [
    { t: 'lobby' },
    { t: 'title', kick: 'מפגש וידאו · בוגרים', h: 'משחק התמיכה', s: 'איך המבנה סביב הכדור קובע אם נשמור עליו, נשבור קו – או נאבד אותו' },
    { t: 'chain', on: -1, kick: 'על מה עובדים היום', h: 'ארבע שכבות – כל אחת נשענת על הקודמת', s: 'מבנה נכון נותן אפשרויות. תנועה יוצרת אותן מחדש אחרי כל מסירה. תפיסה מגלה אותן לפני הקבלה. והקצב מנצל אותן לפני שהיריב סוגר.' },

    // ---- 1 · shape ----
    { t: 'chapter', n: 1, kick: 'שכבה 1 מתוך 4', h: 'מבנה', s: 'לבעל הכדור צריכות להיות לפחות שתי אפשרויות באותו רגע, בזווית, שיריב אחד לא יכול לסגור יחד.' },
    { t: 'idea', kick: 'מבנה · מהקו אל היהלום', steps: [
      { sc: 'hidden', mode: 'answer', h: 'אפשרות אחת, מאחורי היריב', s: 'הקשר בצל ההגנתי. מבחינת בעל הכדור – אין לו אף אפשרות.', tag: 'הצל ההגנתי' },
      { sc: 'line', mode: 'answer', h: 'שתי אפשרויות על אותו קו מסירה', s: 'נראה כמו תמיכה, אבל בפועל זו אפשרות אחת: יריב אחד סוגר את שתיהן.', tag: 'אותו קו' },
      { sc: 'good', mode: 'answer', h: 'משולש: זווית ועומק', s: 'אחד קדימה, אחד מאחור, והזווית ביניהם גדולה. היריב סוגר צד אחד – הצד השני פתוח.', win: true },
      { sc: 'a_dia1', mode: 'answer', h: 'יהלום: האפשרות השלישית', s: 'הקשר ההתקפי 10 עומד בצל של היריב – נותרו שתיים.' },
      { sc: 'a_dia2', mode: 'answer', h: 'שני צעדים – ויש יהלום', s: 'קדימה, לצד ואחורה: שלוש אפשרויות. עכשיו גם לחץ של שני יריבים לא סוגר את המבנה.', win: true, tag: 'יהלום' },
    ] },
    { t: 'rules', kick: 'עקרונות המבנה', title: '4 עקרונות', items: [
      { k: '1', h: 'זווית', s: 'שתי אפשרויות בזווית של 45° לפחות. פחות מזה – יריב אחד סוגר את שתיהן.', ic: 'angle' },
      { k: '2', h: 'גבהים שונים', s: 'לא שלושה באותו קו רוחב. אחד קדימה ואחד מאחור – כך יש גם מסירה קדימה וגם כיסוי.', ic: 'depth' },
      { k: '3', h: 'מחוץ לצל', s: 'צעד או שניים הצידה מספיקים. התמיכה נמדדת מנקודת המבט של בעל הכדור.', ic: 'shadow' },
      { k: '4', h: 'מרחק', s: 'קרוב מספיק למסירה בטוחה, רחוק מספיק כדי שיריב אחד לא יסגור שניים. בערך 8–15 מטר.', ic: 'dist' },
    ], note: 'השאלה הקבועה: אם היריב הכי קרוב יזוז עכשיו – עדיין תישאר לבעל הכדור מסירה?' },
    { t: 'q', kind: 'yn', sc: 'q_flat', h: 'מה הבעיה במבנה?', opts: ['שלושתם באותו גובה – אין עומק', 'המסירות חסומות', 'המרחקים גדולים מדי'], ans: 0, ex: { h: 'אין עומק', s: 'שלושה באותו קו רוחב: אין מסירה קדימה ואין כיסוי מאחור. אחד מהם צריך לרדת או לעלות.' } },
    { t: 'q', kind: 'yn', sc: 'line', h: 'כמה אפשרויות אמיתיות יש לבעל הכדור?', opts: ['אחת', 'שתיים'], ans: 0, ex: { h: 'אחת בלבד', s: 'שני החברים על אותו קו מסירה. יריב אחד שנכנס לקו סוגר את שניהם.' } },
    { t: 'clip', yt: '_YHbGjCNobQ', kick: 'ניתוח · ארגנטינה 2006', h: '24 מסירות – גול', s: 'כל שחקן שמקבל – יש לו שתי אפשרויות בזווית. המבנה נבנה מחדש אחרי כל מסירה.', watch: ['האם יש רגע שבו לבעל הכדור יש רק אפשרות אחת?', 'מי יוצר את הזווית השנייה – ואיך?'], src: 'FIFA · ערוך לשיעור' },
    { t: 'clip', yt: 'city_gundogan44', kick: 'ניתוח · מנצ׳סטר סיטי', h: 'צל, משולש, גול', s: 'רגע אחד שחקן בצל ההגנתי. רגע אחרי – לגונדואן שתי אפשרויות בזווית, והוא ממשיך לזוז עד הגול.', watch: ['מי עומד בצל?', 'איפה המשולש סביב 8?', 'מה 8 עושה אחרי המסירה?'], src: 'Man City · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'city_gundogan44', h: 'למה החבר באמצע לא היה אפשרות?', opts: ['עמד בצל של יריב – על קו המסירה', 'היה רחוק מדי', 'היה בנבדל'], ans: 0, ex: { h: 'בצל ההגנתי', s: 'יריב עמד בדיוק בין הכדור לבינו. צעד הצידה היה הופך אותו לאפשרות.' } },
    { t: 'clip', yt: 'city_bernardo26', kick: 'ניתוח · מנצ׳סטר סיטי', h: '26 מסירות', s: 'רודרי עם שתי אפשרויות בזווית, וקנסלו מחכה במקום ריק – רחוק מהלחץ.', watch: ['כמה אפשרויות לרודרי?', 'איפה קנסלו בוחר לעמוד?'], src: 'Man City · ערוך לשיעור' },
    { t: 'q', kind: 'pick', sc: 'q_pick1', h: 'מי בצל ההגנתי? סמנו אותו', s: 'לוחצים בטלפון על השחקן', opts: [] },
    ...film1('m03', 'open'),
    ...film1('s01', 'hide'),

    // ---- 2 · movement ----
    { t: 'chain', on: 1, kick: 'שכבה 2 מתוך 4', h: 'המבנה נשבר אחרי כל מסירה', s: 'הכדור זז – והזוויות משתנות. מי שלא זז אחרי המסירה מוריד אפשרות מהקבוצה.' },
    { t: 'chapter', n: 2, kick: 'שכבה 2 מתוך 4', h: 'תנועה', s: 'זזים כשהכדור בדרך, לא אחרי שהוא הגיע. יציאה מהצל, קיר, והשחקן השלישי.' },
    { t: 'idea', kick: 'תנועה · קיר (1–2)', steps: [
      { sc: 'w1', mode: 'answer', h: 'יריב סוגר את הקשר 8', s: 'במקום להתמודד אחד על אחד – משתמשים בחבר.', tag: 'קיר' },
      { sc: 'w2', mode: 'answer', h: 'מסירה – וריצה מאחורי היריב', s: 'היריב מסתכל על הכדור. הריצה נעשית בגב שלו.' },
      { sc: 'w3', mode: 'answer', h: 'החזרה בנגיעה אחת', s: 'היריב יצא מהמשחק בשתי מסירות.', win: true },
    ] },
    { t: 'idea', kick: 'תנועה · השחקן השלישי', steps: [
      { sc: 'tm1', mode: 'answer', h: 'הקשר 8 חסום מהקשר האחורי 6', s: 'יריב על קו המסירה. מסירה ישירה תיחתך.', tag: 'השחקן השלישי' },
      { sc: 'tm2', mode: 'answer', h: 'המסירה הולכת לחלוץ 9 – והוא מניח ל-8 שמגיע', s: 'המגנים מסתכלים על הכדור ועל המסירה הבאה. השחקן השלישי מגיע מאחוריהם.' },
      { sc: 'tm3', mode: 'answer', h: '8 מקבל עם הפנים קדימה', s: 'לא מסרנו לו ישירות – הגענו אליו דרך שחקן שלישי. ככה שוברים קו לחץ.', win: true },
    ] },
    { t: 'q', kind: 'yn', sc: 'tm1', nofix: 1, h: 'הקשר האחורי 6 רוצה להגיע לקשר 8. מה הפתרון?', opts: ['דרך החלוץ 9 – הוא מניח ל-8 שמגיע', 'מסירה ישירה ל-8 מעל היריב', 'להוביל את הכדור עד 8'], ans: 0, ex: { h: 'השחקן השלישי', s: 'מסירה ישירה נחתכת. דרך 9 – 8 מקבל בתנועה ועם הפנים קדימה.' } },
    { t: 'clip', yt: 'arg_cambiasso', kick: 'ניתוח · ארגנטינה 2006', h: 'מוסר, רץ, מקבל', s: 'קמביאסו מחכה במקום ריק, מוסר בנגיעה-שתיים וממשיך לרוץ – הקיר של קרספו מוצא אותו.', watch: ['איפה קמביאסו עומד לפני שהוא מקבל?', 'מתי הוא מתחיל לרוץ?'], src: 'FIFA · ערוך לשיעור' },
    { t: 'clip', yt: 'barca_villagoal', kick: 'ניתוח · ברצלונה', h: 'ריצה בגב של המגן', s: 'מסי מושך שניים. ויה רץ לשטח שנפתח מאחוריהם – לפני שהכדור יוצא.', watch: ['מתי ויה מתחיל את הריצה?', 'למה המגן לא רואה אותו?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_villagoal', h: 'מה עשה את הריצה של ויה ליעילה?', opts: ['התזמון – רץ לפני שהכדור יצא, בגב של המגן', 'המהירות בלבד', 'הוא ביקש את הכדור לרגליים'], ans: 0, ex: { h: 'תזמון', s: 'הריצה התחילה כשהמגן הסתכל על מסי. כשהמסירה יצאה – ויה כבר היה מאחוריו.' } },
    { t: 'clip', yt: '01FnjjddySU', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'קיר של מליקסון', s: 'מוסר לוואקסו ומיד רץ – החזרה בנגיעה אחת לשטח שאליו הוא רץ.', watch: ['כמה נגיעות לוואקסו?', 'לאן מליקסון רץ?'], src: 'ONE · ערוך לשיעור' },
    { t: 'clip', yt: '9iBTHM5JaMw', kick: 'ניתוח · ארסנל', h: 'קיר אחרי קיר', s: 'נגיעה אחת וריצה, שוב ושוב – ההגנה לא מספיקה להתארגן.', watch: ['כמה פעמים עצרו את הכדור?'], src: 'Arsenal · ערוך לשיעור' },
    { t: 'q', kind: 'where', sc: 'q_move', h: 'הכדור עבר לכנף 11. לאן הקשר 8 צריך לנוע?', opts: ['א', 'ב', 'ג', 'ד'] },
    { t: 'q', kind: 'drag', sc: 'q_drag1', h: 'הזיזו את 8 ו-6 – בנו משולש מול שני היריבים', opts: [] },
    ...film1('m01', 'fix'),
    ...film1('h33', 'fix'),

    // ---- 3 · perception ----
    { t: 'chain', on: 2, kick: 'שכבה 3 מתוך 4', h: 'האפשרויות קיימות – אבל רואים אותן?', s: 'מי שמגלה את המבנה רק אחרי הקבלה – מאחר בשנייה.' },
    { t: 'chapter', n: 3, kick: 'שכבה 3 מתוך 4', h: 'סריקה וגוף פתוח', s: 'סורקים בזמן שהכדור בדרך, ומקבלים ברגל הרחוקה – עם הגוף פתוח למגרש.' },
    { t: 'idea', kick: 'תפיסה · לפני הקבלה', steps: [
      { sc: 'scan0', mode: 'plain', h: 'הכדור בדרך לקשר האחורי 6', s: 'יש לו שנייה וחצי. מה הוא עושה בהן?' },
      { sc: 'scan0', mode: 'plain', h: 'סריקה מעל הכתף', s: 'איפה הלחץ? מי פתוח? איפה השטח? – עוד לפני שהכדור מגיע.', tag: 'סריקה', look: [[24, 20], [33, 20]] },
      { sc: 'scan2', mode: 'answer', h: 'מקבל ברגל הרחוקה – וממשיך קדימה', s: 'הוא כבר יודע ש-8 פתוח ו-7 בצל. גוף פתוח – ומסירה בנגיעה אחת.', win: true },
    ] },
    { t: 'rules', kick: 'תפיסה', title: '3 הרגלים', items: [
      { k: '1', h: 'סריקה כפולה', s: 'פעם כשהמסירה יוצאת, ופעם רגע לפני הקבלה. המצב משתנה בדרך.', ic: 'look' },
      { k: '2', h: 'גוף פתוח', s: 'עומדים בחצי סיבוב – רואים גם את הכדור וגם את המגרש.', ic: 'body' },
      { k: '3', h: 'רגל רחוקה', s: 'מקבלים ברגל הרחוקה מהמוסר. הנגיעה הראשונה כבר מכוונת למסירה הבאה.', ic: 'first' },
    ], note: 'מחקר בפרמייר ליג (יורדט ושותפים, 2020): שחקנים שסרקו יותר לפני הקבלה מסרו מהר יותר. ההשפעה קטנה – אבל עקבית.' },
    { t: 'q', kind: 'yn', sc: 'scan0', h: 'מתי הקשר האחורי 6 צריך לסרוק?', opts: ['כשהמסירה יוצאת, ושוב רגע לפני הקבלה', 'אחרי שהכדור אצלו', 'רק כשיש לחץ'], ans: 0, ex: { h: 'לפני הקבלה – פעמיים', s: 'סריקה ראשונה כשהמסירה יוצאת, שנייה רגע לפני הקבלה. ככה המידע עדכני.' } },
    { t: 'q', kind: 'yn', sc: 'scan2', h: '8 פתוח קדימה. איך 6 מקבל את הכדור?', opts: ['ברגל הרחוקה, גוף פתוח למגרש', 'ברגל הקרובה, גב לשער שלהם'], ans: 0, ex: { h: 'רגל רחוקה, גוף פתוח', s: 'הנגיעה הראשונה כבר מכוונת קדימה – ואין צורך בנגיעה נוספת כדי להסתובב.' } },
    ...film1('m04', 'scan'),
    ...film1('h11', 'scan'),
    { t: 'clip', yt: '0c53c6F7TBo', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'ראש למעלה – מסירה', s: 'בוזגלו מוביל באגף, מרים את הראש, מזהה את בן סהר ברחבה – ומוסר.', watch: ['מתי בוזגלו מרים את הראש?', 'כמה זמן הוא צריך להחלטה?'], src: 'ONE · ערוך לשיעור' },

    // ---- 4 · tempo ----
    { t: 'chain', on: 3, kick: 'שכבה 4 מתוך 4', h: 'יש מבנה, יש מידע', s: 'עכשיו כל נגיעה נוספת נותנת ליריב זמן לסגור את האפשרויות.' },
    { t: 'chapter', n: 4, kick: 'שכבה 4 מתוך 4', h: 'קצב והחלטה', s: 'בלחץ: 1–2 נגיעות. עם שטח: נושאים את הכדור עד שמישהו יוצא אליך.' },
    { t: 'story', kick: 'ניתוח · חמש נגיעות', beats: [
      { sc: 'k0', h: 'הקשר האחורי 6 מקבל', s: 'שתי אפשרויות: 8 ו-4.', hud: { touch: 0 }, dur: 2200 },
      { sc: 'k1', h: 'נגיעה 1', s: 'עדיין שתי אפשרויות.', hud: { touch: 1 }, dur: 1300 },
      { sc: 'k2', h: 'נגיעה 2', s: 'היריב נכנס לקו אל 8.', hud: { touch: 2 }, dur: 1300, slow: 1 },
      { sc: 'k3', h: 'נגיעה 3', s: 'גם 4 נסגר.', hud: { touch: 3 }, dur: 1300, slow: 1 },
      { sc: 'k4', h: 'נגיעה 4', s: 'שלושה יריבים סביבו.', hud: { touch: 4 }, dur: 1300, slow: 1 },
      { sc: 'k5', h: 'נגיעה 5', s: 'אין אפשרויות. איבוד כדור.', hud: { touch: 5 }, stamp: 'איבוד', bad: 1, hold: 1 },
    ] },
    { t: 'rules', kick: 'קצב', title: 'למסור, לשאת או לעבור?', items: [
      { k: '1', h: 'יש אפשרות פתוחה קדימה?', s: 'משחקים אותה – מהר, ב-1–2 נגיעות.', ic: 'look' },
      { k: '2', h: 'יש שטח ואין לחץ?', s: 'נושאים את הכדור קדימה עד שיריב יוצא – ואז מוסרים לחבר שהשתחרר.', ic: 'first' },
      { k: '3', h: 'אחד על אחד בשליש האחרון?', s: 'כאן מותר ורצוי לעבור. הסיכון שווה את זה.', ic: 'body' },
      { k: '4', h: 'שניים עליך בשליש שלנו?', s: 'מסירה פשוטה או שמירת כדור עם הגוף עד שמגיעה תמיכה.', ic: 'two' },
    ], note: 'הבדיקה: הנגיעות שלך שינו את התמונה – משכו יריב, פתחו קו? אם לא, היה צריך למסור.' },
    { t: 'clip', yt: 'barca_onetwo', kick: 'ניתוח · ברצלונה', h: 'שלושה סביבו – נגיעה אחת', s: 'במרכז הצפוף לא עוצרים את הכדור: מקבל ומחזיר, ושלושת שחקני ריאל נשארים מאחור.', watch: ['כמה יריבים נמשכו לכדור?', 'מי השתחרר בגלל זה?'], src: 'FC Barcelona · ערוך לשיעור' },
    { t: 'q', kind: 'seen', clip: 'barca_onetwo', h: 'מה הנגיעה האחת של 16 השיגה?', opts: ['משכה שלושה יריבים והשאירה חבר פנוי', 'האטה את המשחק', 'שמרה על הכדור אצלו'], ans: 0, ex: { h: 'משכה – ושחררה', s: 'שלושה יריבים הלכו על 16. הכדור כבר אצל החבר, עם שטח להתקדם.' } },
    { t: 'clip', yt: 'city_46passes', kick: 'ניתוח · מנצ׳סטר סיטי', h: '46 מסירות – וגול בנגיעה אחת', s: 'סבלנות בבנייה, ואז החלטה מהירה: פודן בועט בנגיעה הראשונה.', watch: ['מתי הקצב משתנה?', 'כמה נגיעות בסיום?'], src: 'Man City · ערוך לשיעור' },
    { t: 'clip', yt: 'u_tgTPmKIKI', kick: 'הבוגרים שלנו · הפועל באר שבע', h: 'מתקפה מהירה', s: 'זוכים בכדור, משחקים קדימה במעט נגיעות – ומסיימים בנגיעה אחת.', watch: ['כמה נגיעות לכל שחקן?', 'מי רץ קדימה אחרי שמסר?'], src: 'ONE · ערוך לשיעור' },
    { t: 'q', kind: 'yn', sc: 'd2', h: '8 עם הכדור, שני יריבים מולו. ההחלטה?', opts: ['למסור ל-6 ב-1–2 נגיעות', 'לנסות לעבור בין שניהם'], ans: 0, ex: { h: 'למסור', s: 'שניים מולו ו-6 פתוח. הכניסה בין שניים היא סיכון בלי תמורה.' } },
    { t: 'q', kind: 'yn', sc: 'd3', h: 'הכנף 7 לבד מול מגן, קרוב לרחבה. ההחלטה?', opts: ['למסור אחורה', 'לתקוף את המגן אחד על אחד'], ans: 1, ex: { h: 'לתקוף', s: 'אחד על אחד בשליש האחרון – זה בדיוק המקום לקחת סיכון.' } },
    ...SLOW.filter((m) => root.MOMENTS[m].slow && MODES.touch.ok(root.MOMENTS[m])).slice(0, 2).map((m) => ({ t: 'q', kind: 'film', m, ...MODES.touch.q(m) })),

    { t: 'chain', on: 4, kick: 'סיכום', h: 'ארבע שכבות, תמונה אחת', s: 'מבנה ← תנועה ← תפיסה ← קצב. וכל מסירה מתחילה את המחזור מחדש.' },
    { t: 'podium' },
    { t: 'mission', kick: 'באימון', h: 'משחק עמדות 4+3 נגד 4', s: 'נקודה על כל 6 מסירות ברצף, ונקודה כפולה על מסירה דרך שחקן שלישי. המאמן עוצר ושואל: כמה אפשרויות היו לבעל הכדור?', cue: ['סרקת לפני הקבלה?', 'אתה על אותו קו עם חבר?', 'מסרת – זזת?', 'גוף פתוח', '1–2 נגיעות בלחץ'], sc: 'a_dia2' },
    { t: 'map', h: 'הרגעים שלנו מהמשחקים', s: 'כל נקודה – רגע אמיתי ממשחק שלנו, במקום שבו הוא קרה. ירוק – יצרנו משולש. אדום – לא. צהוב – היה משולש, אבל החזקנו את הכדור יותר מדי. לוחצים על נקודה – והרגע עולה כשאלה.' },
    { t: 'end' },
  ];
  // adult wording for the questions on our own game footage
  const ADULT_H = { open: 'סמנו את האפשרות הפתוחה', hide: 'מי בצל ההגנתי? סמנו אותו', fix: 'מי צריך לזוז כדי לבנות משולש? סמנו אותו', scan: 'מי שסרק לפני הקבלה כבר יודע: איפה האפשרות הפתוחה?' };
  L_ADULT.forEach((x) => { if (x.kind === 'film' && x.mode === 'pick' && ADULT_H[x.want === 'open' && x.h.includes('הסתכל') ? 'scan' : x.want]) x.h = ADULT_H[x.want === 'open' && x.h.includes('הסתכל') ? 'scan' : x.want]; });

  // v18: which lesson – kids (default) or adults. ?lvl=adult / ?lvl=kids sets it; the coach toggles it with A.
  const LEVEL = (() => { try { const m = /[?&]lvl=(adult|kids)\b/.exec(location.search); if (m) localStorage.setItem('tri-level', m[1]); return localStorage.getItem('tri-level') === 'adult' ? 'adult' : 'kids'; } catch (e) { return 'kids'; } })();
  const ADULT = LEVEL === 'adult';
  const L = ADULT ? L_ADULT : L_KIDS;
  root.CHAIN = ADULT ? CHAIN_ADULT : CHAIN;
  if (typeof document !== 'undefined') { document.documentElement.dataset.lvl = LEVEL; if (ADULT) document.title = 'משחק התמיכה · הפועל באר שבע · מפגש וידאו'; }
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
