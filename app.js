(() => {
  const $ = (id) => document.getElementById(id);
  const W = 1920, H = 1080;

  // ============ DATA ============
  // pins = head point of each of OUR players in the real frame (1920x1080), keyed by REAL shirt number.
  // Verified 15.12 by reading shirt/shorts numbers along the tracker (det_*.npz, match 28) + coach's own named clip (32:49).
  // '?' = our player whose number can't be read (far away / only front visible) – no guessing.
  const PINS = {
    A: { 8: [1068, 642, 'לוי'], 11: [947, 512, 'שילו'], 19: [527, 630, 'מאור'], 16: [236, 478, 'איתי'], '?a': [168, 428, ''], 4: [138, 905, 'אל-רואי'] },
    B: { GK: [1121, 455, 'שוער'], 24: [918, 465, 'בן'], '?b': [1647, 437, ''], 19: [680, 535, 'מאור'], 11: [1608, 602, 'שילו'], 26: [1715, 733, 'פרש'] },
    C: { 8: [898, 790, 'לוי'], 19: [412, 722, 'מאור'], 11: [862, 592, 'שילו'], 16: [90, 515, 'איתי'], '?c': [45, 442, ''] },
  };
  const pinLabel = (k) => (k === 'GK' ? '1' : String(k).startsWith('?') ? '?' : k);

  // tactical board, 160x90 units, we attack to the right (x grows). y small = our left side.
  const POS = {
    323: { 1: [8, 45], 4: [34, 20], 5: [30, 45], 3: [34, 70], 6: [62, 33], 8: [66, 58], 11: [104, 14], 9: [116, 45], 7: [104, 76] },
    332: { 1: [8, 45], 4: [34, 20], 5: [30, 45], 3: [34, 70], 11: [66, 16], 6: [62, 40], 8: [68, 62], 9: [108, 34], 7: [106, 70] },
    341: { 1: [8, 45], 4: [34, 20], 5: [30, 45], 3: [34, 70], 11: [68, 12], 6: [60, 35], 8: [60, 56], 7: [68, 78], 9: [108, 45] },
    431: { 1: [8, 45], 4: [38, 12], 5: [30, 35], 3: [30, 55], 7: [38, 78], 6: [68, 26], 11: [64, 45], 8: [68, 64], 9: [112, 45] },
    // measured: average shape of our 8 outfield players vs Gadna (system tracking), centred on the team's middle
    real: { 1: [10, 45], 4: [55, 21], 5: [55, 45], 3: [55, 71], 6: [74, 33], 8: [74, 55], 11: [85, 12], 7: [85, 78], 9: [92, 44] },
  };
  const TRI = {
    323: [[1, 4, 5], [1, 5, 3], [4, 5, 6], [5, 3, 8], [5, 6, 8], [6, 8, 9], [6, 11, 9], [8, 9, 7]],
    332: [[1, 4, 5], [1, 5, 3], [4, 11, 6], [4, 5, 6], [5, 3, 8], [6, 8, 9], [11, 6, 9], [8, 9, 7], [3, 8, 7]],
    341: [[1, 4, 5], [1, 5, 3], [4, 11, 6], [4, 5, 6], [5, 6, 8], [5, 3, 8], [3, 8, 7], [6, 8, 9], [6, 11, 9], [8, 7, 9]],
    431: [[1, 5, 3], [4, 5, 6], [3, 7, 8], [5, 6, 11], [3, 8, 11], [6, 11, 9], [11, 8, 9]],
    real: [[1, 4, 5], [1, 5, 3], [4, 5, 6], [5, 3, 8], [5, 6, 8], [6, 8, 9], [6, 11, 9], [8, 9, 7]],
  };
  const PASS = { 323: [[4, 11], [3, 7]], 332: [[3, 7], [11, 9]], 341: [[11, 9], [7, 9]], 431: [[4, 6], [7, 8]], real: [[4, 11], [3, 7]] };
  const FMTS = [
    ['323', '3-2-3', 'הבסיס'], ['332', '3-3-2', ''], ['341', '3-4-1', ''], ['431', '4-3-1', ''], ['real', '', 'ככה שיחקנו באמת'],
  ];
  const NOTE = {
    323: '<b>הבסיס שלנו.</b> (המספרים בלוח הם עמדות, לא מספרי חולצה.) 3 בלמים (4, 5, 3) · 2 קשרים (6, 8) · 3 למעלה (11, 9, 7). כל שחקן נמצא ב-2 משולשים לפחות.',
    332: '<b>כנף אחד יורד.</b> 11 יורד לעזור לקשר → 3 באמצע ו-2 למעלה. במשחק זה קורה הרבה!',
    341: '<b>שני הכנפיים יורדים.</b> 11 ו-7 באים לקו של 6 ו-8 → 4 באמצע, 9 לבד למעלה. ככה מגינים יחד.',
    431: '<b>מערך ב׳.</b> 7 יורד למגן ימני, 4 למגן שמאלי, 11 נכנס לאמצע. 6, 8 ו-9 נשארים.',
    real: '<b>ככה עמדנו בממוצע מול גדנ״א</b> (המערכת מדדה את המיקומים). יוצא 3-2-3 – אבל המבנה זז כל הזמן. <b>המשולשים נשארים!</b>',
  };
  // from the Gadna game: share of the moments with a clear shape (8 outfield players visible)
  const REAL_SHAPES = [['3-2-3', 33], ['3-3-2', 31], ['3-4-1', 26], ['4-3-1', 10]];
  const ROLE = { 1: 'שוער', 4: 'בלם שמאלי', 5: 'בלם אמצעי', 3: 'בלם ימני', 6: 'קשר', 8: 'קשר', 11: 'כנף שמאל', 9: 'חלוץ', 7: 'כנף ימין' };
  const ROLE_X = {
    332: { 11: 'כנף שמאל – יורד לקישור' },
    341: { 11: 'כנף שמאל – יורד', 7: 'כנף ימין – יורד' },
    431: { 4: 'מגן שמאלי', 7: 'מגן ימני', 5: 'בלם', 3: 'בלם', 11: 'קשר אמצעי' },
  };

  // triangle lab levels (160x90). car = has the ball. me = the two kids drag. opp = opponents.
  const LEVELS = [
    { name: 'יריב אחד', task: 'הזיזו את 8 ו-9 כך שיהיו ל-6 שתי מסירות פתוחות',
      car: ['6', 62, 46], me: [['8', 100, 46], ['9', 40, 46]], opp: [[82, 46]] },
    { name: 'בונים מאחור', task: '3 עם הכדור ליד השער שלנו. 2 יריבים לוחצים. איפה 5 ו-8 עומדים?',
      car: ['3', 30, 74], me: [['5', 50, 52], ['8', 70, 60]], opp: [[52, 64], [46, 48]] },
    { name: 'ליד הקו', task: '7 בכנף, צמוד לקו. איפה 8 ו-9 נותנים לו שתי אפשרויות?',
      car: ['7', 112, 82], me: [['8', 92, 82], ['9', 134, 82]], opp: [[102, 80], [122, 76]] },
  ];

  const ST = [
    { n: '1', t: 'למה משולש?', g: 'משחק: בונים משולש', type: 'lab', title: 'למה משולש? בואו נבנה אחד', tag: 'מגרש אימון' },
    { n: '2', t: 'המבנה שלנו', g: '3-2-3 · ומה קורה באמת', type: 'board', title: 'המבנה שלנו: 3-2-3', q: 'לחצו על המספר שלכם – איפה המשולשים שלכם?', tag: '9 נגד 9' },
    { n: '3', t: 'מהמשחק: משולש טוב', g: 'עוצרים וחושבים', type: 'clip', clip: 'clipA', clean: 'A_clean', marked: 'A_wing', pins: 'A',
      title: 'מהמשחק: הכדור בכנף', q: 'צפו בקטע. בסוף הוא נעצר.', tag: 'מזכרת בתיה · 19:42',
      quiz: { q: 'לכמה חברים לוי (8) יכול למסור עכשיו?', opts: ['אף אחד', 'אחד', 'שניים'], right: 2,
        wrong: ['תסתכלו שוב – מי פנוי ליד לוי?', 'יש עוד אחד! מי עומד באלכסון?'],
        good: 'נכון! למאור (19) מבפנים ולשילו (11) באלכסון. זה משולש!' },
      pre: 'צפו בקטע עד הסוף. <b>תסתכלו על לוי (8) עם הכדור</b> – מי עוזר לו?',
      note: 'הכדור אצל לוי (8) בכנף. <b>מאור (19) תומך מבפנים, שילו (11) באלכסון</b> – יש ללוי 2 אופציות. זה משולש!' },
    { n: '4', t: 'מהמשחק: איפה נשבר?', g: 'מוצאים את הטעות', type: 'clip', clip: 'clipB', clean: 'B_clean', marked: 'B_q_nb', answer: 'B_a_nb', pins: 'B',
      title: 'איפה המשולש נשבר?', q: 'צפו בקטע. מה לא עובד פה?', tag: 'מזכרת בתיה · 32:51',
      quiz: { q: 'מי היה צריך לזוז כדי לבנות משולש עם בן?', opts: ['בן (24)', 'שילו (11)', 'השוער'], right: 1,
        wrong: ['בן מחזיק בכדור. מי עומד רחוק ובקו ישר?', '', 'השוער נשאר בשער. תסתכלו על שילו ופרש – הם בקו ישר.'],
        good: 'נכון! שילו (11) מתקרב לבן בזווית – נפתח משולש, ופרש (26) פתוח למסירה.' },
      pre: 'צפו בקטע. <b>בן (24) מחזיק בכדור ליד השער שלנו</b> – יש לו למי למסור?',
      note: 'הכדור אצל בן (24) ליד השער. <b>שילו (11) ופרש (26) עומדים בקו ישר, רחוק מהכדור.</b>',
      ansNote: '<b>התשובה:</b> שילו (11) מתקרב לבן בזווית – עכשיו יש משולש, ופרש (26) פתוח למסירה.', ghost: { 11: [1290, 540, 'שילו'] } },
    { n: '5', t: 'איפה אני?', g: 'גוררים את המספר למקום', type: 'drag', clean: 'C_q_nb', answer: 'C_a_nb', pins: 'C',
      title: 'איפה אני? – מהמשחק', q: 'לוי (8) קיבל בכנף ימין. איפה עמדו מאור (19), שילו (11) ואיתי (16)?', tag: 'מזכרת בתיה · 19:45',
      note: 'השחקנים שלנו מוסתרים. כל ילד גורר את <b>המספר שעל החולצה שלו</b> למקום שבו הוא עמד, ואז לוחצים "בדקו!".',
      tokens: [19, 11, 16], given: 8 },
    { n: '6', t: '3 דברים לזכור', g: 'וגם משימה לאימון', type: 'rules', title: '3 דברים לזכור', tag: '' },
  ];

  // ============ STATE ============
  const vid = $('vid'), img0 = $('img0'), img1 = $('img1'), pins = $('pins'), tokens = $('tokens'), gl = $('gl');
  let cur = 0, fmt = '323', sel = null, answered = false, marksOn = true, stars = 0, lvl = 0;
  const done = new Set(), won = new Set(), quizDone = new Set();

  // ============ HELPERS ============
  const toast = (t) => { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); };
  const pct = (x, y) => `left:${(x / W) * 100}%;top:${(y / H) * 100}%`;
  const P16 = (x, y) => `left:${(x / 160) * 100}%;top:${(y / 90) * 100}%`;
  function addStar(n = 1, atPct) {
    stars += n; const s = $('score'); s.textContent = stars; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
    if (atPct) { const p = document.createElement('div'); p.className = 'plus'; p.style.left = atPct[0] + '%'; p.style.top = atPct[1] + '%'; p.textContent = `+${n}★`; $('fx').appendChild(p); setTimeout(() => p.remove(), 1300); }
  }
  function burst(xp, yp) {
    const b = document.createElement('div'); b.className = 'burst'; b.style.left = xp + '%'; b.style.top = yp + '%';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, r = 80 + Math.random() * 120, el = document.createElement('i');
      el.style.setProperty('--dx', Math.cos(a) * r + 'px'); el.style.setProperty('--dy', Math.sin(a) * r + 'px'); el.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      b.appendChild(el);
    }
    $('fx').appendChild(b); setTimeout(() => b.remove(), 1200);
  }
  function markDone(i) { done.add(i); renderList(); }
  const legend = (items) => { $('legend').innerHTML = items.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join(''); };

  // ============ STATION LIST ============
  function renderList() {
    $('list').innerHTML = '<h3>המסלול שלנו</h3>' + ST.map((s, i) =>
      `<button class="st${i === cur ? ' on' : ''}${done.has(i) ? ' done' : ''}" data-i="${i}"><div class="n">${s.n}</div><div><div class="tt">${s.t}</div><div class="tg">${s.g}</div></div><div class="ok">✓</div></button>`).join('');    $('prog').innerHTML = ST.map((s, i) => `<i class="${done.has(i) ? 'done' : i === cur ? 'on' : ''}"></i>`).join('');
  }
  $('list').addEventListener('click', (e) => { const b = e.target.closest('.st'); if (b) go(+b.dataset.i); });

  // ============ REAL FRAMES ============
  function showPins(key, ghost, given) {
    const P = PINS[key] || {};
    const lab = (k, nm) => k === 'GK' ? `<b class="gkp">שוער</b>` : `<b>${pinLabel(k)}${nm ? `<small>${nm}</small>` : ''}</b>`;
    let h = Object.entries(P).filter(([k]) => !given || +k === given).map(([k, [x, y, nm]]) =>
      `<div class="pin${given ? ' given' : ''}${String(k).startsWith('?') ? ' unk' : ''}" style="${pct(x, y - 8)}">${lab(k, nm)}</div>`).join('');
    if (ghost) h += Object.entries(ghost).map(([k, [x, y, nm]]) => `<div class="pin ghost" style="${pct(x, y)}">${lab(k, nm)}</div>`).join('');
    pins.innerHTML = h;
    [...pins.children].forEach((p, i) => setTimeout(() => p.classList.add('show'), 120 + i * 90));
  }
  const clearPins = () => { pins.innerHTML = ''; };
  function setImg(el, name) { if (!name) { el.classList.remove('show'); return; } el.src = `media/${name}.jpg`; requestAnimationFrame(() => el.classList.add('show')); }

  function hideAll() {
    vid.pause(); vid.onended = null; vid.removeAttribute('src'); vid.load(); vid.style.display = 'none';
    img0.classList.remove('show'); img1.classList.remove('show'); clearPins(); tokens.innerHTML = ''; gl.innerHTML = '';
    ['lab', 'board', 'rules', 'quiz', 'realbox'].forEach((id) => $(id).classList.remove('show'));
    $('live').style.display = 'none';
  }

  function showMarks(s) { if (!marksOn) return; setImg(img1, s.marked); showPins(s.pins); }
  function freeze(s) {
    setImg(img0, s.clean);
    setTimeout(() => {
      if (s.quiz && !quizDone.has(cur)) askQuiz(s);
      else if (answered && s.answer) { setImg(img1, s.answer); showPins(s.pins, s.ghost); }
      else showMarks(s);
    }, 450);
  }
  function playClip(s) {
    img1.classList.remove('show'); clearPins(); $('quiz').classList.remove('show');
    vid.style.display = 'block'; vid.src = `media/${s.clip}.mp4`; vid.currentTime = 0;
    img0.classList.remove('show'); $('live').style.display = 'block';
    vid.onended = () => freeze(s);
    vid.play().catch(() => freeze(s));
  }

  // ============ QUIZ ============
  function askQuiz(s) {
    const Q = s.quiz, el = $('quiz');
    el.innerHTML = `<div class="qq"><small>עצרו! תחשבו לבד, ואז תענו</small>${Q.q}</div><div class="opts">${Q.opts.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('')}</div><div class="fb" id="fb"></div>`;
    el.classList.add('show');
    el.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
      const i = +b.dataset.i;
      if (i === Q.right) {
        b.classList.add('right'); $('fb').className = 'fb good'; $('fb').textContent = Q.good;
        if (!quizDone.has(cur)) { quizDone.add(cur); addStar(1, [50, 70]); burst(50, 78); markDone(cur); }
        setTimeout(() => {
          el.classList.remove('show');
          if (s.answer) { answered = true; setImg(img1, s.answer); showPins(s.pins, s.ghost); $('note').innerHTML = s.ansNote; $('bAns').textContent = 'הסתר תשובה'; }
          else { showMarks(s); $('note').innerHTML = s.note; }
        }, 1700);
      } else {
        b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
        $('fb').className = 'fb'; $('fb').textContent = Q.wrong[i] || 'נסו שוב!';
      }
    });
  }

  // ============ GO TO STATION ============
  function go(i) {
    if (started) { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
    cur = i; answered = false; marksOn = true; sel = null; const s = ST[i];
    renderList();
    $('kicker').textContent = `תחנה ${s.n} מתוך ${ST.length}`;
    $('title').textContent = s.title; $('q').textContent = s.q || ''; $('tag').textContent = s.tag || ''; $('tag').style.display = s.tag ? '' : 'none';
    $('note').innerHTML = (s.quiz && !quizDone.has(i) ? s.pre : s.note) || '';
    $('bMarks').textContent = 'הסתר סימונים';
    hideAll();
    $('bPlay').hidden = s.type !== 'clip';
    $('bAns').hidden = !s.answer && s.type !== 'clip'; $('bAns').textContent = s.type === 'drag' ? 'בדקו!' : s.answer ? 'הצג תשובה' : 'הצג סימונים';
    $('bMarks').hidden = s.type !== 'clip';
    $('bReset').hidden = !(s.type === 'drag' || s.type === 'lab');
    $('bNext').hidden = i === ST.length - 1; $('bNext').textContent = 'הבא ←';
    if (s.type === 'lab') { $('lab').classList.add('show'); startLevel(lvl); legend([['', 'משולש'], ['d', 'מסירה פתוחה'], ['x', 'מסירה חסומה'], ['o', 'יריב']]); }
    if (s.type === 'board') { $('board').classList.add('show'); drawBoard(true); markDone(i); legend([['', 'משולש'], ['d', 'מסירה ארוכה אפשרית']]); }
    if (s.type === 'clip') { playClip(s); legend([['', 'משולש'], ['d', 'מסירה אפשרית']]); }
    if (s.type === 'drag') { $('live').style.display = 'block'; setImg(img0, s.clean); buildTokens(s); showPins(s.pins, null, s.given); legend([['', 'המספר שלך'], ['d', 'איפה עמדנו באמת']]); }
    if (s.type === 'rules') { drawRules(); requestAnimationFrame(() => $('rules').classList.add('show')); markDone(i); legend([]); $('note').innerHTML = ''; }
  }

  // ============ BUTTONS ============
  $('bPlay').onclick = () => playClip(ST[cur]);
  $('bAns').onclick = () => {
    const s = ST[cur];
    if (s.type === 'drag') return checkDrag(s);
    $('quiz').classList.remove('show');
    if (!s.answer) { showMarks(s); $('note').innerHTML = s.note; return; }
    answered = !answered;
    if (answered) { setImg(img0, s.clean); setImg(img1, s.answer); showPins(s.pins, s.ghost); $('note').innerHTML = s.ansNote; $('bAns').textContent = 'הסתר תשובה'; }
    else { setImg(img1, s.marked); showPins(s.pins); $('note').innerHTML = s.note; $('bAns').textContent = 'הצג תשובה'; }
  };
  $('bMarks').onclick = () => {
    const s = ST[cur]; marksOn = !marksOn; $('quiz').classList.remove('show');
    if (marksOn) { setImg(img0, s.clean); setImg(img1, answered ? s.answer : s.marked); showPins(s.pins, answered && s.ghost); }
    else { img1.classList.remove('show'); clearPins(); }
    $('bMarks').textContent = marksOn ? 'הסתר סימונים' : 'הצג סימונים';
  };
  $('bReset').onclick = () => { const s = ST[cur]; if (s.type === 'drag') { gl.innerHTML = ''; img1.classList.remove('show'); showPins(s.pins, null, s.given); buildTokens(s); } else startLevel(lvl); };
  $('bNext').onclick = () => {
    if (ST[cur].type === 'lab' && lvl < LEVELS.length - 1) { startLevel(lvl + 1); return; }
    go(Math.min(cur + 1, ST.length - 1));
  };
  $('fs').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };

  // ============ TRIANGLE LAB ============
  let L = null;
  const segDist = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    return [Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t];
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // the pitch is 160x90 units but the screen is 16:9, so units are square. good.

  function startLevel(k) {
    lvl = k; const v = LEVELS[k];
    L = { car: [v.car[1], v.car[2]], carN: v.car[0], me: v.me.map(([n, x, y]) => ({ n, p: [x, y] })), opp: v.opp.map((p) => [...p]) };
    $('q').textContent = v.task;
    $('lvl').innerHTML = LEVELS.map((x, i) => `<span class="${i === k ? 'on' : ''} ${won.has(i) ? 'won' : ''}">אתגר ${i + 1}${won.has(i) ? ' ✓' : ''}</span>`).join('');
    $('note').innerHTML = 'גררו את שני השחקנים הלבנים-אדומים. <b>הכלל:</b> לא בקו ישר, לא מאחורי יריב, לא צמוד ולא רחוק מדי.';
    $('bNext').textContent = k < LEVELS.length - 1 ? 'אתגר הבא ←' : 'לתחנה הבאה ←';
    const lab = $('lab'); lab.querySelectorAll('.dot').forEach((d) => d.remove());
    const mk = (cls, html, p) => { const d = document.createElement('div'); d.className = 'dot ' + cls; d.innerHTML = html; d.style.cssText = P16(...p); lab.appendChild(d); return d; };
    L.opp.forEach((p) => mk('opp', '<b>יריב</b>', p));
    mk('car', `<b>${L.carN}<span class="ballic"></span></b>`, L.car);
    L.me.forEach((m) => { m.el = mk('me', `<b>${m.n}</b>`, m.p); labDrag(m); });
    L.solved = won.has(k);
    labEval();
  }

  function labDrag(m) {
    m.el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); const r = $('lab').getBoundingClientRect();
      m.el.classList.add('drag');
      const mv = (ev) => {
        m.p = [Math.min(156, Math.max(4, ((ev.clientX - r.left) / r.width) * 160)), Math.min(86, Math.max(4, ((ev.clientY - r.top) / r.height) * 90))];
        m.el.style.cssText = P16(...m.p); labEval();
      };
      const up = () => { m.el.classList.remove('drag'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); labEval(true); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }

  function labEval(final) {
    const c = L.car, [a, b] = L.me;
    const lane = (m) => {
      let blocker = null;
      L.opp.forEach((o) => { const [d, t] = segDist(o, c, m.p); if (d < 6 && t > 0.06 && t < 0.97) blocker = o; });
      return blocker;
    };
    const bA = lane(a), bB = lane(b);
    const area2 = Math.abs((a.p[0] - c[0]) * (b.p[1] - c[1]) - (b.p[0] - c[0]) * (a.p[1] - c[1]));
    const longest = Math.max(dist(c, a.p), dist(c, b.p), dist(a.p, b.p));
    const flat = area2 / (longest * longest) < 0.2;
    const dOK = [a, b].every((m) => { const d = dist(c, m.p); return d >= 11 && d <= 50; }) && dist(a.p, b.p) >= 10;
    const ok = [!bA, !bB, !flat, dOK];
    const all = ok.every(Boolean);

    // draw
    let h = pitchLines();
    // opponent shadows: where a pass can't go
    L.opp.forEach((o) => {
      const d = dist(c, o), ang = Math.atan2(o[1] - c[1], o[0] - c[0]), half = Math.atan(6 / Math.max(d, 6));
      const far = 220, p1 = [o[0] + Math.cos(ang - half) * far, o[1] + Math.sin(ang - half) * far], p2 = [o[0] + Math.cos(ang + half) * far, o[1] + Math.sin(ang + half) * far];
      const s1 = [c[0] + Math.cos(ang - half) * d, c[1] + Math.sin(ang - half) * d], s2 = [c[0] + Math.cos(ang + half) * d, c[1] + Math.sin(ang + half) * d];
      h += `<polygon points="${s1} ${p1} ${p2} ${s2}" fill="rgba(10,20,60,.32)"/>`;
    });
    if (!flat) h += `<polygon points="${c} ${a.p} ${b.p}" fill="${all ? 'rgba(255,60,70,.28)' : 'rgba(255,255,255,.06)'}" stroke="${all ? '#ff2a35' : 'rgba(255,255,255,.35)'}" stroke-width="${all ? .8 : .35}" stroke-linejoin="round" ${all ? 'style="filter:drop-shadow(0 0 1.5px rgba(255,40,50,.9))"' : ''}/>`;
    else h += `<line x1="${a.p[0]}" y1="${a.p[1]}" x2="${b.p[0]}" y2="${b.p[1]}" stroke="rgba(255,255,255,.35)" stroke-width=".35" stroke-dasharray="1 1"/>`;
    [[a, bA], [b, bB]].forEach(([m, bl]) => {
      const col = bl ? '#ff3b47' : '#FFD528';
      h += `<line x1="${c[0]}" y1="${c[1]}" x2="${m.p[0]}" y2="${m.p[1]}" stroke="${col}" stroke-width=".6" stroke-dasharray="1.8 1.2" stroke-linecap="round"/>`;
      if (bl) h += `<g transform="translate(${bl[0]},${bl[1] - 6.5})"><circle r="2.4" fill="#ff3b47"/><path d="M-1 -1 L1 1 M1 -1 L-1 1" stroke="#fff" stroke-width=".55"/></g>`;
      else { const ang = Math.atan2(m.p[1] - c[1], m.p[0] - c[0]), tx = m.p[0] - Math.cos(ang) * 4.2, ty = m.p[1] - Math.sin(ang) * 4.2; h += `<polygon points="0,0 -2.4,-1.3 -2.4,1.3" fill="${col}" transform="translate(${tx},${ty}) rotate(${(ang * 180) / Math.PI})"/>`; }
    });
    $('labsvg').innerHTML = h;
    const lab = ['מסירה פתוחה ל-' + a.n, 'מסירה פתוחה ל-' + b.n, 'לא בקו ישר – יש משולש', 'מרחק טוב: לא צמוד, לא רחוק'];
    $('checks').innerHTML = `<h5>ל-${L.carN} יש משולש?</h5>` + lab.map((t, i) => `<div class="chk ${ok[i] ? 'ok' : 'bad'}"><i>${ok[i] ? '✓' : '✕'}</i>${t}</div>`).join('');
    if (all && final && !L.solved) {
      L.solved = true; won.add(lvl);
      const cx = (c[0] + a.p[0] + b.p[0]) / 3 / 1.6, cy = (c[1] + a.p[1] + b.p[1]) / 3 / 0.9;
      burst(cx, cy); addStar(1, [cx, cy]);
      $('lab').classList.add('win'); setTimeout(() => $('lab').classList.remove('win'), 1300);
      toast(`משולש! ל-${L.carN} יש 2 אופציות מסירה`);
      $('lvl').innerHTML = LEVELS.map((x, i) => `<span class="${i === lvl ? 'on' : ''} ${won.has(i) ? 'won' : ''}">אתגר ${i + 1}${won.has(i) ? ' ✓' : ''}</span>`).join('');
      $('note').innerHTML = lvl < LEVELS.length - 1 ? '<b>מעולה!</b> ראיתם? מאחורי היריב יש "צל" – שם המסירה לא עוברת. עוברים לאתגר הבא.' : '<b>אלופים!</b> 3 אתגרים, 3 משולשים. עכשיו נראה את זה במבנה שלנו.';
      if (won.size === LEVELS.length) markDone(0);
    }
  }

  function pitchLines() {
    return `<g fill="none" stroke="rgba(255,255,255,.7)" stroke-width=".35">
      <rect x="2" y="2" width="156" height="86"/><line x1="80" y1="2" x2="80" y2="88"/><circle cx="80" cy="45" r="9"/><circle cx="80" cy="45" r=".6" fill="rgba(255,255,255,.7)"/>
      <rect x="2" y="25" width="16" height="40"/><rect x="142" y="25" width="16" height="40"/>
      <rect x="0" y="39" width="2" height="12"/><rect x="158" y="39" width="2" height="12"/></g>`;
  }

  // ============ TACTICAL BOARD ============
  $('fmt').innerHTML = FMTS.map(([k, m, t]) => `<button data-f="${k}" class="${k === 'real' ? 'real' : ''}${k === fmt ? ' on' : ''}">${m ? `<span class="m">${m}</span>` : ''}${t ? (m ? ' · ' : '') + t : ''}</button>`).join('');
  $('fmt').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    fmt = b.dataset.f; sel = null; document.querySelectorAll('#fmt button').forEach((x) => x.classList.toggle('on', x === b)); drawBoard(true);
  });
  $('board').addEventListener('click', (e) => {
    const d = e.target.closest('.dot'); if (!d) { if (!e.target.closest('.fmt')) { sel = null; drawBoard(); } return; }
    sel = sel === d.dataset.k ? null : d.dataset.k; drawBoard();
  });

  function drawBoard(anim) {
    const P = POS[fmt], svg = $('boardsvg'), tris = TRI[fmt];
    const mine = sel ? tris.filter((t) => t.includes(+sel)) : [];
    let h = pitchLines() + `<g style="filter:drop-shadow(0 0 1.2px rgba(255,40,50,.9))">`;
    tris.forEach((t, ti) => {
      const on = !sel || t.includes(+sel);
      h += `<polygon ${anim ? `pathLength="1" class="draw fillin" style="animation-delay:${0.25 + ti * 0.09}s,${0.25 + ti * 0.09}s"` : ''} points="${t.map((k) => P[k].join(',')).join(' ')}" fill="${on ? (sel ? 'rgba(255,213,40,.2)' : 'rgba(255,60,70,.16)') : 'rgba(255,60,70,.04)'}" stroke="${on ? (sel ? '#FFD528' : '#ff2a35') : 'rgba(255,42,53,.25)'}" stroke-width="${on && sel ? .7 : .55}" stroke-linejoin="round"/>`;
    });
    h += `</g>`;
    if (!sel) PASS[fmt].forEach(([a, b]) => { h += `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}" stroke="#FFD528" stroke-width=".45" stroke-dasharray="1.6 1.1" stroke-linecap="round"/>`; });
    svg.innerHTML = h;
    const board = $('board'), mates = new Set(mine.flat().map(String));
    board.classList.toggle('picking', !!sel);
    Object.entries(P).forEach(([k, [x, y]]) => {
      let d = board.querySelector(`.dot[data-k="${k}"]`);
      if (!d) { d = document.createElement('div'); d.className = 'dot'; d.dataset.k = k; d.innerHTML = `<b>${k}</b>`; board.appendChild(d); }
      d.className = 'dot' + (k === '1' ? ' gk' : '') + (sel === k ? ' sel' : '') + (sel && sel !== k && mates.has(k) ? ' mate' : '') + (anim ? ' popin' : '');
      if (anim) d.querySelector('b').style.animationDelay = (+k === 1 ? 0 : 0.05 * Object.keys(P).indexOf(k)) + 's';
      d.style.left = (x / 160) * 100 + '%'; d.style.top = (y / 90) * 100 + '%';
    });
    const nm = FMTS.find((f) => f[0] === fmt);
    $('title').textContent = fmt === 'real' ? 'ככה עמדנו באמת – מול גדנ״א' : fmt === '323' ? 'המבנה שלנו: 3-2-3' : `כשהמבנה זז: ${nm[1]}`;
    if (sel) {
      const role = (ROLE_X[fmt] && ROLE_X[fmt][sel]) || ROLE[sel];
      const friends = [...mates].filter((k) => k !== sel).sort((a, b) => a - b);
      $('note').innerHTML = `<b>אתה ${sel} · ${role}.</b> אתה בתוך <b>${mine.length} משולשים</b>. החברים שלך למסירה: <b>${friends.join(', ')}</b>.`;
    } else $('note').innerHTML = NOTE[fmt];
    const rb = $('realbox');
    if (fmt === 'real') {
      rb.innerHTML = `<h5>מה המערכת ראתה במשחק</h5>` + REAL_SHAPES.map(([k, v]) => `<div class="r"><span>${k}</span><div class="rbar"><i data-w="${v}"></i></div><em>${v}%</em></div>`).join('') +
        `<p>מתוך הרגעים שבהם המבנה ברור. בשאר הזמן – כולם בתנועה. 4-3-1 כמעט לא היה.</p>`;
      rb.classList.add('show'); requestAnimationFrame(() => requestAnimationFrame(() => rb.querySelectorAll('i').forEach((i) => i.style.width = i.dataset.w * 2.6 + '%')));
    } else rb.classList.remove('show');
  }

  // ============ DRAG: WHERE AM I ============
  function buildTokens(s) {
    tokens.innerHTML = `<div class="tray" id="tray"><span>גררו את המספר שלכם למגרש</span></div>`;
    s.tokens.forEach((n) => {
      const t = document.createElement('div'); t.className = 'tok'; t.textContent = n; t.style.position = 'relative'; t.style.transform = 'none'; t.dataset.n = n;
      $('tray').appendChild(t); dragTok(t);
    });
    $('bAns').textContent = 'בדקו!';
  }
  function dragTok(t) {
    t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const st = $('stage').getBoundingClientRect();
      if (t.parentElement.id === 'tray') {
        const r = t.getBoundingClientRect();
        tokens.appendChild(t); t.style.position = 'absolute'; t.style.transform = '';
        t.style.left = ((r.left + r.width / 2 - st.left) / st.width) * 100 + '%';
        t.style.top = ((r.top + r.height / 2 - st.top) / st.height) * 100 + '%';
      }
      t.classList.add('drag');
      const move = (ev) => {
        const x = Math.min(Math.max(ev.clientX - st.left, 0), st.width), y = Math.min(Math.max(ev.clientY - st.top, 0), st.height);
        t.style.left = (x / st.width) * 100 + '%'; t.style.top = (y / st.height) * 100 + '%';
      };
      const up = () => { t.classList.remove('drag'); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }
  function checkDrag(s) {
    const placed = [...tokens.querySelectorAll('.tok')].filter((t) => t.parentElement === tokens);
    if (!placed.length) { toast('קודם גוררים את המספרים למגרש'); return; }
    setImg(img1, s.answer);
    let g = '', good = 0;
    placed.forEach((t) => {
      const n = t.dataset.n, real = PINS[s.pins][n]; if (!real) return;
      const x = (parseFloat(t.style.left) / 100) * W, y = (parseFloat(t.style.top) / 100) * H;
      const d = Math.hypot(x - real[0], y - real[1] - 30);
      const cls = d < 130 ? '' : d < 260 ? 'mid' : 'far', txt = d < 130 ? 'בול! ★' : d < 260 ? 'קרוב' : 'רחוק';
      if (d < 130) good++;
      t.querySelector('.grade')?.remove(); t.insertAdjacentHTML('beforeend', `<span class="grade ${cls}">${txt}</span>`);
      g += `<line x1="${x}" y1="${y}" x2="${real[0]}" y2="${real[1] + 30}" stroke="#FFD528" stroke-width="4" stroke-dasharray="14 10"/><circle cx="${real[0]}" cy="${real[1] + 30}" r="16" fill="none" stroke="#FFD528" stroke-width="4"/>`;
    });
    gl.innerHTML = g;
    showPins(s.pins);
    const key = 'drag' + cur;
    if (good && !quizDone.has(key)) { quizDone.add(key); addStar(good, [50, 40]); burst(50, 45); }
    markDone(cur);
    $('note').innerHTML = `<b>${good} מתוך ${placed.length} בול!</b> הקו הצהוב מראה איפה עמדתם באמת. כמה משולשים יצאו עם לוי (8)?`;
  }

  // ============ RULES ============
  function drawRules() {
    const dot = (x, y, c = '#D7141F', r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#fff" stroke-width="2"/>`;
    const opp = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#4F7DD1" stroke="#dfe9ff" stroke-width="2"/>`;
    const dash = (x1, y1, x2, y2, c = '#FFD528') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/>`;
    const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#fff" stroke="#14161C" stroke-width="1.4"/>`;
    const svgs = [
      // 1. not in a line
      `<svg viewBox="0 0 220 110"><g opacity=".9">${dash(20, 30, 95, 30, '#ff3b47')}${opp(58, 30)}${dot(20, 30)}${dot(95, 30)}${ball(27, 36)}
        <path d="M52 22 l12 16 M64 22 l-12 16" stroke="#ff3b47" stroke-width="3"/></g>
        <polygon points="130,80 200,80 165,28" fill="rgba(255,60,70,.18)" stroke="#ff2a35" stroke-width="3" stroke-linejoin="round"/>${opp(165,66)}${dot(130, 80)}${dot(200, 80)}${dot(165, 28)}${ball(137, 86)}
        <text x="58" y="70" fill="#ff8a92" font-size="13" text-anchor="middle" font-weight="700">קו = חסום</text><text x="165" y="104" fill="#9ff0c6" font-size="13" text-anchor="middle" font-weight="700">משולש = פתוח</text></svg>`,
      // 2. always 2 options
      `<svg viewBox="0 0 220 110"><polygon points="110,82 55,30 165,30" fill="rgba(255,60,70,.12)" stroke="#ff2a35" stroke-width="2.4" stroke-linejoin="round"/>
        ${dash(110, 82, 62, 37)}${dash(110, 82, 158, 37)}<polygon points="0,0 -9,-5 -9,5" fill="#FFD528" transform="translate(64,39) rotate(-133)"/><polygon points="0,0 -9,-5 -9,5" fill="#FFD528" transform="translate(156,39) rotate(-47)"/>
        ${dot(110, 82)}${ball(117, 90)}${dot(55, 30)}${dot(165, 30)}<text x="55" y="16" fill="#FFD528" font-size="14" text-anchor="middle" font-weight="900">1</text><text x="165" y="16" fill="#FFD528" font-size="14" text-anchor="middle" font-weight="900">2</text></svg>`,
      // 3. pass and move
      `<svg viewBox="0 0 220 110">${dash(40, 70, 130, 70)}<polygon points="0,0 -9,-5 -9,5" fill="#FFD528" transform="translate(122,70)"/>
        <path d="M40 70 C 50 30, 110 20, 175 32" fill="none" stroke="#ff2a35" stroke-width="3" stroke-linecap="round"/><polygon points="0,0 -10,-6 -10,6" fill="#ff2a35" transform="translate(175,32) rotate(8)"/>
        <polygon points="130,70 190,34 185,90" fill="rgba(255,60,70,.1)" stroke="rgba(255,42,53,.6)" stroke-width="2" stroke-dasharray="5 4"/>
        ${dot(40, 70, 'rgba(215,20,31,.45)')}${dot(130, 70)}${ball(137, 77)}${dot(190, 34)}${dot(185, 90)}<text x="70" y="100" fill="#ffb3b8" font-size="13" text-anchor="middle" font-weight="700">מסרתי – ורץ!</text></svg>`,
    ];
    const R = [['לא בקו ישר', 'עומדים בזווית לחבר עם הכדור – לא מאחורי יריב'], ['תמיד 2 אופציות', 'למי שמחזיק בכדור יש תמיד למי למסור'], ['מסרת? זוז!', 'רצים מיד למקום חדש ופותחים משולש חדש']];
    $('rules').innerHTML = `<div class="rgrid">${R.map(([h, p], i) => `<div class="rule"><div class="k">כלל ${i + 1}</div>${svgs[i]}<h4>${h}</h4><p>${p}</p></div>`).join('')}</div>
      <div class="mission"><div class="ic">המשימה לאימון</div><div><h4>"קפוא!" – המאמן שורק, כולם עוצרים במקום</h4><p>מי שעומד במשולש עם הכדור (2 אופציות, לא בקו ישר) = נקודה לקבוצה.</p></div>
      <div class="tot"><b>${stars}★</b><span>כוכבים שצברנו היום</span></div></div>`;
  }

  // ============ KEYS ============
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') $('bNext').hidden || $('bNext').click();
    if (e.key === 'ArrowRight') go(Math.max(cur - 1, 0));
    if (e.key === ' ') { e.preventDefault(); if (!$('bAns').hidden) $('bAns').click(); else if (!$('bPlay').hidden) $('bPlay').click(); }
  });
  // ============ INTRO ============
  let started = false;
  function buildIntro() {
    const P = POS['323'], S = (k) => [P[k][0] * 10, P[k][1] * 10 + 0];
    let lines = '', polys = '', nodes = '', seen = new Set(), n = 0;
    TRI['323'].forEach((t) => { polys += `<polygon points="${t.map((k) => S(k).join(',')).join(' ')}" style="animation-delay:${1.4 + n * 0.05}s"/>`; });
    TRI['323'].forEach((t) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, b]) => {
      const key = [a, b].sort().join('-'); if (seen.has(key)) return; seen.add(key);
      const [x1, y1] = S(a), [x2, y2] = S(b);
      lines += `<line pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="animation-delay:${0.3 + n++ * 0.08}s"/>`;
    }));
    Object.keys(P).forEach((k, i) => { const [x, y] = S(k); nodes += `<circle cx="${x}" cy="${y}" r="13" style="animation-delay:${0.15 + i * 0.07}s"/>`; });
    $('inet').innerHTML = `<g opacity=".55">${polys}${lines}${nodes}</g>`;
  }
  function startApp() {
    if ($('intro').classList.contains('out')) return;
    $('intro').classList.add('out'); setTimeout(() => { started = true; go(cur); }, 350);
  }
  buildIntro();
  $('intro').addEventListener('click', startApp);
  document.addEventListener('keydown', (e) => { if (!$('intro').classList.contains('out') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); startApp(); } }, true);
  $('replay').onclick = () => { const el = $('intro'); el.classList.remove('out'); const c = el.cloneNode(true); el.replaceWith(c); c.addEventListener('click', startApp); };
  go(0);
})();
