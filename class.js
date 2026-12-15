/* Classroom / projector mode: the coach runs the lesson on a big screen in front of the players. */
(() => {
  const $ = (id) => document.getElementById(id);
  const SQUAD = [[3, 'דויד'], [4, 'אל-רואי'], [7, 'אורי'], [8, 'לוי'], [10, 'הלל'], [11, 'שילו'], [14, 'גיא'], [16, 'איתי'], [17, 'איתן'], [19, 'מאור'], [24, 'בן'], [26, 'פרש']];
  const body = document.body, stage = $('stage');
  const T = { on: false, teams: JSON.parse(localStorage.getItem('tri_teams') || '[0,0]'), turn: 0, teamsOn: localStorage.getItem('tri_teamsOn') !== '0', picked: [] };

  // ---- UI: toolbar (projector only), scoreboard, help, picker, vote, pen ----
  const ui = document.createElement('div'); ui.id = 'cls'; ui.innerHTML = `
    <div class="ctool">
      <button data-a="prev" title="תחנה קודמת (→)">→</button>
      <button data-a="next" title="תחנה הבאה (←)">←</button>
      <span class="sep"></span>
      <button data-a="vote" title="הצבעה (V)">✋ הצבעה</button>
      <button data-a="pick" title="מי עונה? (R)">🎲 מי עונה?</button>
      <button data-a="pen" title="עט (P)">✏️ עט</button>
      <button data-a="clear" title="נקה ציור (C)">🧽</button>
      <button data-a="teams" title="קבוצות (T)">⚔️ קבוצות</button>
      <span class="sep"></span>
      <button data-a="help" title="קיצורים (H)">?</button>
      <button data-a="exit" class="x" title="יציאה (Esc)">✕ יציאה</button>
    </div>
    <div class="cboard"><div class="tm t0"><b>אדומים</b><span>0</span></div><div class="vs">נגד</div><div class="tm t1"><b>לבנים</b><span>0</span></div><button class="creset" title="איפוס">↺</button></div>
    <div class="chelp"><div class="hb"><h3>שליטה מהמקרן</h3>
      <p><kbd>←</kbd> / <kbd>PageDown</kbd> תחנה הבאה · <kbd>→</kbd> / <kbd>PageUp</kbd> הקודמת <small>(עובד גם עם שלט מצגות)</small></p>
      <p><kbd>רווח</kbd> נגן / הצג תשובה · <kbd>V</kbd> הצבעה בידיים · <kbd>R</kbd> מי עונה?</p>
      <p><kbd>P</kbd> עט לציור על המסך · <kbd>C</kbd> ניקוי · <kbd>T</kbd> קבוצות · <kbd>1</kbd>/<kbd>2</kbd> נקודה לאדומים/לבנים</p>
      <p><kbd>B</kbd> מסך שחור (כולם מסתכלים עליי) · <kbd>Esc</kbd> יציאה</p><button class="hclose">סגור</button></div></div>
    <div class="cpick"><div class="pk"><div class="pkq">מי עונה?</div><div class="pkn">?</div><div class="pkm"></div></div></div>
    <div class="cvote"><div class="vb"><div class="vt">הצביעו!</div><div class="vc">5</div><div class="vh"><span><i>✋</i>יד למעלה = משולש</span><span><i>👊</i>אגרוף = נשבר</span></div></div></div>
    <div class="cblack"><div><img src="media/LOGO.png" alt=""><b>עיניים אליי</b></div></div>`;
  document.body.appendChild(ui);
  const pen = document.createElement('canvas'); pen.id = 'cpen'; stage.appendChild(pen);
  const q = (s) => ui.querySelector(s);

  // ---- enter / leave ----
  function enter() {
    T.on = true; body.classList.add('proj'); sizePen(); score();
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    toast('מצב כיתה · H לקיצורים');
  }
  function leave() { T.on = false; body.classList.remove('proj', 'pen', 'black'); closeAll(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  const toast = (t) => { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2200); };
  const closeAll = () => ['chelp', 'cpick', 'cvote'].forEach((c) => q('.' + c).classList.remove('show'));

  // entry points: a button on the intro screen and one in the top bar
  const introBtn = () => { const box = document.querySelector('#intro .ibox'); if (box && !box.querySelector('.iclass')) { const b = document.createElement('button'); b.className = 'iclass'; b.textContent = '🎦 מצב כיתה – מקרן'; box.appendChild(b); } };
  introBtn(); new MutationObserver(introBtn).observe(body, { childList: true });
  document.addEventListener('click', (e) => { if (e.target.closest('.iclass')) { setTimeout(enter, 380); } }, true);
  const top = document.createElement('button'); top.className = 'fs cbtn'; top.textContent = '🎦 מצב כיתה'; top.onclick = () => (T.on ? leave() : enter()); $('fs').after(top);

  // ---- teams ----
  function score() {
    q('.cboard').classList.toggle('show', T.on && T.teamsOn);
    q('.t0 span').textContent = T.teams[0]; q('.t1 span').textContent = T.teams[1];
    q('.t0').classList.toggle('turn', T.turn === 0); q('.t1').classList.toggle('turn', T.turn === 1);
    localStorage.setItem('tri_teams', JSON.stringify(T.teams));
  }
  function give(t, n = 1) { T.teams[t] += n; score(); const el = q('.t' + t); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  q('.t0').onclick = () => give(0); q('.t1').onclick = () => give(1);
  q('.creset').onclick = () => { T.teams = [0, 0]; T.turn = 0; score(); };
  // stars earned in the lesson go to the team whose turn it is; after each answer the turn passes
  const sc = $('score'); let last = +sc.textContent || 0;
  new MutationObserver(() => { const n = +sc.textContent || 0; if (T.on && T.teamsOn && n > last) give(T.turn, n - last); last = n; }).observe(sc, { childList: true, characterData: true, subtree: true });
  new MutationObserver((ms) => {
    if (!T.on || !T.teamsOn) return;
    if (ms.some((m) => m.target.classList?.contains('opt') && /right|wrong/.test(m.target.className) && !/right|wrong/.test(m.oldValue || ''))) {
      clearTimeout(T.sw); T.sw = setTimeout(() => { T.turn = 1 - T.turn; score(); }, 1600);
    }
  }).observe(body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  // ---- who answers? (only numbers we read from the shirts) ----
  function pick() {
    closeAll(); const box = q('.cpick'); box.classList.add('show');
    if (T.picked.length >= SQUAD.length) T.picked = [];
    const left = SQUAD.filter((p) => !T.picked.includes(p[0])), win = left[Math.floor(Math.random() * left.length)];
    const n = q('.pkn'), m = q('.pkm'); m.textContent = ''; box.classList.remove('done'); let k = 0; const steps = 22;
    const spin = () => { const p = k < steps ? SQUAD[Math.floor(Math.random() * SQUAD.length)] : win; n.textContent = p[0];
      dispatchEvent(new CustomEvent('tri-sound', { detail: 'tick' }));
      if (k++ < steps) setTimeout(spin, 40 + k * k * 0.9); else { m.textContent = win[1]; box.classList.add('done'); T.picked.push(win[0]); dispatchEvent(new CustomEvent('tri-sound', { detail: 'star' })); } };
    spin();
  }
  q('.cpick').onclick = () => q('.cpick').classList.remove('show');

  // ---- hand vote with countdown, before the answer buttons ----
  function vote() {
    closeAll(); const v = q('.cvote'), c = q('.vc'); v.classList.add('show'); let s = 5; c.textContent = s;
    // show the real answer choices as fingers: 1 finger = first answer, 2 = second...
    const opts = [...document.querySelectorAll('#quiz.show .opt')].map((b) => b.textContent.trim()).filter(Boolean);
    const F = ['☝️', '✌️', '🤟', '🖐️'];
    q('.vh').innerHTML = opts.length ? opts.map((t, i) => `<span><i>${F[i] || i + 1}</i>${i + 1} = ${t}</span>`).join('') : '<span><i>🤔</i>חושבים לבד – בלי לצעוק</span>';
    q('.vt').textContent = opts.length ? 'הראו באצבעות!' : 'חושבים...';
    dispatchEvent(new CustomEvent('tri-sound', { detail: 'whistle' }));
    clearInterval(T.vi); T.vi = setInterval(() => { s--; if (s <= 0) { clearInterval(T.vi); c.textContent = '!'; setTimeout(() => v.classList.remove('show'), 900); return; }
      c.textContent = s; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); dispatchEvent(new CustomEvent('tri-sound', { detail: 'tick' })); }, 1000);
  }
  q('.cvote').onclick = () => { clearInterval(T.vi); q('.cvote').classList.remove('show'); };
  // in class, every new question opens with a hand vote
  const quiz = $('quiz'); let qs = false;
  new MutationObserver(() => { const s = quiz.classList.contains('show'); if (T.on && s && !qs && !document.querySelector('.bzhud')) setTimeout(vote, 200); qs = s; }).observe(quiz, { attributes: true, attributeFilter: ['class'] });

  // ---- pen: draw over the frame ----
  const ctx = pen.getContext('2d'); let drawing = false, lastP = null;
  function sizePen() { const r = stage.getBoundingClientRect(); pen.width = r.width * devicePixelRatio; pen.height = r.height * devicePixelRatio; }
  addEventListener('resize', () => { if (T.on) sizePen(); });
  document.addEventListener('fullscreenchange', () => setTimeout(sizePen, 200));
  const pt = (e) => { const r = pen.getBoundingClientRect(); return [(e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio]; };
  pen.addEventListener('pointerdown', (e) => { drawing = true; lastP = pt(e); pen.setPointerCapture(e.pointerId); });
  pen.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pt(e);
    ctx.strokeStyle = '#ffd528'; ctx.lineWidth = 7 * devicePixelRatio; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(255,213,40,.8)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(...lastP); ctx.lineTo(...p); ctx.stroke(); lastP = p; });
  pen.addEventListener('pointerup', () => (drawing = false));
  const clear = () => ctx.clearRect(0, 0, pen.width, pen.height);
  new MutationObserver(clear).observe($('kicker'), { childList: true, characterData: true, subtree: true });

  // ---- actions ----
  const stations = () => [...document.querySelectorAll('.st')], curI = () => stations().findIndex((b) => b.classList.contains('on'));
  const A = {
    next() { const b = $('bNext'); if (!b.hidden) b.click(); },
    prev() { const i = curI(); if (i > 0) stations()[i - 1].click(); },
    vote, pick,
    pen() { body.classList.toggle('pen'); if (body.classList.contains('pen')) { sizePen(); toast('עט פעיל – מציירים על המסך'); } },
    clear,
    teams() { T.teamsOn = !T.teamsOn; localStorage.setItem('tri_teamsOn', T.teamsOn ? '1' : '0'); score(); },
    help() { closeAll(); q('.chelp').classList.add('show'); },
    exit: leave,
  };
  ui.querySelectorAll('.ctool button').forEach((b) => (b.onclick = () => A[b.dataset.a]()));
  q('.hclose').onclick = () => q('.chelp').classList.remove('show');
  q('.cblack').onclick = () => body.classList.remove('black');

  document.addEventListener('keydown', (e) => {
    if (!T.on || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (e.key === 'PageDown') { e.preventDefault(); A.next(); }
    else if (e.key === 'PageUp') { e.preventDefault(); A.prev(); }
    else if (k === 'v' || k === 'ה') A.vote();
    else if (k === 'r' || k === 'ר') A.pick();
    else if (k === 'p' || k === 'פ') A.pen();
    else if (k === 'c' || k === 'ב') A.clear();
    else if (k === 't' || k === 'א') A.teams();
    else if (k === 'h' || k === 'י' || k === '?') A.help();
    else if (k === 'b' || k === 'נ' || k === '.') body.classList.toggle('black');
    else if (k === '1') give(0); else if (k === '2') give(1);
    else if (e.key === 'Escape') { if (body.classList.contains('pen')) body.classList.remove('pen'); else if (ui.querySelector('.show:not(.cboard)')) closeAll(); else leave(); }
  });
})();
