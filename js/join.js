/* Phone: join with a name and shirt number. If they match a player of the squad, his card (photo, name,
   position) opens on this phone only, and goes to the projector. Then everyone answers on his own phone.
   The projector is the boss: it sends this phone its screen every 2 s (with a screen id), and confirms every answer. */
(() => {
  const $ = (s) => document.querySelector(s);
  const scr = $('#screen'), SH = ['tri', 'dia', 'cir', 'sq'];
  const qs = new URLSearchParams(location.search);
  const me = JSON.parse(localStorage.getItem('tri_me') || '{}');
  if (!me.pid) { me.pid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('tri_me', JSON.stringify(me)); }
  let g = null, last = null, sid = '', card = null, cardKey = null, pending = null, team = null;
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const save = () => localStorage.setItem('tri_me', JSON.stringify(me));
  const TEAM = { r: 'האדומים', w: 'הלבנים' };

  // ---------- the player's card: locked with shirt number + one of his names (same rule as players_private/lock.mjs) ----------
  const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const canon = (w) => [...w].filter((c) => c >= 'א' && c <= 'ת').map((c) => FIN[c] || c).filter((c) => c !== 'ו' && c !== 'י').join('');
  const ub = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
  async function unlock(num, name) {
    try {
      const r = await fetch(`p/${+num}.json`, { cache: 'force-cache' }); if (!r.ok) return null;
      const f = await r.json(), S = crypto.subtle, salt = ub(f.salt);
      const words = [...new Set([name, ...name.split(/[\s-]+/)].map(canon).filter(Boolean))];
      for (const w of words) {
        const base = await S.importKey('raw', new TextEncoder().encode(+num + '|' + w), 'PBKDF2', false, ['deriveKey']);
        const k = await S.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        for (const kk of f.keys) {
          try {
            const raw = await S.decrypt({ name: 'AES-GCM', iv: ub(kk.iv) }, k, ub(kk.ct));
            const ck = await S.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
            const c = JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: ub(f.iv) }, ck, ub(f.data))));
            return { card: c, key: b64(raw) };
          } catch (e) { /* not this one */ }
        }
      }
    } catch (e) {}
    return null;
  }

  function joinForm(err) {
    scr.className = 'ph-join';
    scr.innerHTML = `<h1>נכנסים לשיעור</h1>
      <label>קוד מהמסך<input id="c" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"></label>
      <label>השם שלי<input id="n" maxlength="14" autocomplete="given-name" placeholder="למשל: הלל"></label>
      <label>מספר חולצה<input id="u" inputmode="numeric" maxlength="2" placeholder="10"></label>
      <button id="go" class="big">יאללה ←</button><p class="err" id="err"></p>`;
    $('#c').value = qs.get('c') || me.code || ''; $('#n').value = me.name || ''; $('#u').value = me.num || '';
    if (err) $('#err').textContent = err;
    if (!$('#c').value) $('#c').focus(); else if (!$('#n').value) $('#n').focus();
    $('#go').onclick = async () => {
      const code = $('#c').value.replace(/\D/g, ''), name = $('#n').value.trim(), num = $('#u').value.replace(/\D/g, '');
      if (code.length !== 4) return ($('#err').textContent = 'הקוד הוא 4 ספרות – הוא כתוב על המסך');
      if (!name) return ($('#err').textContent = 'כתבו את השם');
      if (!num) return ($('#err').textContent = 'כתבו את מספר החולצה');
      Object.assign(me, { code, name, num }); save();
      await identify();
      start();
    };
  }

  async function identify() {
    scr.className = 'ph-scan';
    scr.innerHTML = `<div class="scanbox"><i></i></div><h2>מזהה שחקן…</h2><p></p>`;
    scr.querySelector('p').textContent = `#${me.num} · ${me.name}`;
    const [u] = await Promise.all([unlock(me.num, me.name), new Promise((r) => setTimeout(r, 1400))]);
    if (u) { card = u.card; cardKey = u.key; vib([30, 50, 30]); }
  }

  // home screen on the phone: my character (or my shirt), until the coach starts
  function home(h) {
    scr.className = 'ph-home' + (card ? '' : ' nocard');
    scr.innerHTML = card
      ? `<div class="hc"><span class="hc-num"></span><img alt=""><div class="hc-txt"><h2></h2><div class="hc-meta"><b></b><span></span></div></div></div>`
      : `<div class="badge"><b></b></div><h2></h2>`;
    scr.insertAdjacentHTML('beforeend', `${team ? `<div class="tm tm-${team}">קבוצת ${TEAM[team]}</div>` : ''}<p class="hc-wait"></p>`);
    if (card) {
      scr.querySelector('.hc-num').textContent = card.n; scr.querySelector('img').src = card.img;
      scr.querySelector('h2').textContent = card.name; scr.querySelector('.hc-meta b').textContent = '#' + card.n;
      scr.querySelector('.hc-meta span').textContent = 'הפועל באר שבע';   // no positions
    } else { scr.querySelector('.badge b').textContent = me.num || '★'; scr.querySelector('h2').textContent = me.name; }
    scr.querySelector('.hc-wait').textContent = h;
  }

  function start() {
    wait('מתחבר למסך…', 'רגע אחד');
    let tries = 0;
    g = window.__g = new NET.Guest(me.code, onMsg, (s, why) => {
      $('#dot').className = 'dot ' + (s === 'open' ? 'on' : 'off');
      if (s === 'open') { tries = 0; g.send({ t: 'join', pid: me.pid, name: me.name, num: me.num }); if (card) g.send({ t: 'card', n: card.n, key: cardKey }); if (pending) g.send(pending.msg); }
      if (s === 'error' && why === 'peer-unavailable' && !last && ++tries > 2) wait('לא מוצא את המסך', 'בדקו את הקוד – ממשיך לנסות…', true);
    });
  }
  function wait(h, s, back) {
    scr.className = 'ph-wait'; sid = '';
    scr.innerHTML = `<div class="pulse"></div><h2></h2><p></p>${back ? '<button class="ghost" id="bk">שינוי קוד / שם</button>' : ''}`;
    scr.querySelector('h2').textContent = h; scr.querySelector('p').textContent = s;
    if (back) $('#bk').onclick = () => { delete me.code; save(); location.href = location.pathname; };
  }

  // ---------- answers: sent until the projector confirms ----------
  function answer(q, payload) {
    pending = { q, msg: { t: 'ans', q, ...payload } };
    g.send(pending.msg); status('שולח…', 'send');
    clearInterval(answer.t);
    answer.t = setInterval(() => { if (!pending) return clearInterval(answer.t); g.send(pending.msg); }, 1500);
  }
  function status(text, cls) { const e = $('#st'); if (e) { e.textContent = text; e.className = 'pst ' + cls; } }

  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ack') {
      if (pending && pending.q === m.q) { pending = null; clearInterval(answer.t); }
      if (m.late) status('הזמן נגמר – התשובה לא נספרה', 'late'); else { status('התשובה נקלטה ✓', 'ok'); vib(25); }
      return;
    }
    last = m; if (m.team === 'r' || m.team === 'w') team = m.team;
    const same = m.sid === sid; sid = m.sid;
    if (m.ph === 'ask') { if (!same) ask(m); else { if (m.mine != null && !scr.classList.contains('locked')) lockFromHost(m); if (m.hold !== hold) setBar(m); } hold = !!m.hold; return; }
    if (same) return;
    pending = null; clearInterval(answer.t);
    if (m.ph === 'lobby') { home(card ? 'אתה על המסך! מחכים שהמאמן יתחיל' : 'אתם בפנים! מחכים שהמאמן יתחיל'); vib(30); return; }
    if (m.ph === 'watch' || m.ph === 'show') return home('מסתכלים על המסך');
    if (m.ph === 'rev') return rev(m);
    if (m.ph === 'take') { vib([20, 40, 20]);
      scr.className = 'ph-take';
      if (m.lvl === 'adult') { scr.innerHTML = `<div class="tk-h"><small>סיכום המפגש</small><h2>ארבע שכבות – כל אחת נשענת על הקודמת</h2></div><ol class="tk">
        <li><b>תפיסה</b><span>סריקה כשהמסירה יוצאת ורגע לפני הקבלה. גוף פתוח, רגל רחוקה.</span></li>
        <li><b>תנועה</b><span>זזים כשהכדור בדרך. יציאה מהצל, קיר, שחקן שלישי.</span></li>
        <li><b>מבנה</b><span>שתי אפשרויות לפחות, בזווית ובגבהים שונים. לא על אותו קו.</span></li>
        <li><b>קצב</b><span>בלחץ 1–2 נגיעות. עם שטח – נושאים עד שיריב יוצא.</span></li></ol>
        <div class="tk-m"><b>באימון:</b> משחק עמדות 4+3 נגד 4 – נקודה כפולה על מסירה דרך שחקן שלישי.</div><p class="tk-s">צברת <b></b> נקודות</p>`; } else
      scr.innerHTML = `<div class="tk-h"><small>מה למדנו היום</small><h2>ארבעה דברים – וכל אחד צריך את הבא</h2></div><ol class="tk">
        <li><b>מסתכלים</b><span>לפני שהכדור מגיע – מי פתוח? איפה היריב?</span></li>
        <li><b>זזים</b><span>מסרת? זוז! צא מהצל של היריב.</span></li>
        <li><b>בונים משולש</b><span>שתי מסירות פתוחות – אחד קדימה, אחד מאחור.</span></li>
        <li><b>1–2 נגיעות</b><span>יש משולש? מוסרים מהר. מכדררים רק לשטח ריק.</span></li></ol>
        <div class="tk-m"><b>באימון:</b> המאמן שורק "קפוא!" – כולם עוצרים. יש לך משולש?</div><p class="tk-s">צברת <b></b> נקודות היום</p>`;
      scr.querySelector('.tk-s b').textContent = +m.score || 0;
      // v17: my own score on each of the four (from my answers) – what I already know, and what to practise
      if (Array.isArray(m.links)) { const LK = [3, 2, 1, 4], pc = LK.map((l) => { const r = m.links[l - 1] || [0, 0]; return r[1] ? (+r[0]) / (+r[1]) : null; });
        const known = pc.filter((x) => x != null);
        if (known.length) { const lo = pc.indexOf(Math.min(...known)), hi = pc.indexOf(Math.max(...known));
          scr.querySelectorAll('.tk li').forEach((li, k) => { if (pc[k] == null) return;
            const t = document.createElement('em'); t.className = 'tk-me' + (k === lo && lo !== hi ? ' lo' : k === hi ? ' hi' : '');
            t.textContent = k === lo && lo !== hi ? 'לתרגל באימון' : k === hi ? 'הכי חזק שלך' : Math.round(100 * pc[k]) + '%'; li.appendChild(t); }); } }
      return; }
    if (m.ph === 'rank') { scr.className = 'ph-rank'; scr.innerHTML = `${card ? '<img class="me-av" alt="">' : ''}<div class="place">מקום <b>${+m.rank || '-'}</b><small> מתוך ${+m.n}</small></div><div class="pts">${+m.score} נקודות</div>${team ? `<div class="tm tm-${team}">קבוצת ${TEAM[team]}</div>` : ''}`;
      if (card) scr.querySelector('.me-av').src = card.img; }
  }
  // the projector already has my answer (e.g. after reconnecting): show it as sent
  function lockFromHost(m) { scr.classList.add('locked'); if (Array.isArray(m.mine) || typeof m.mine === 'object') status('התשובה נקלטה ✓', 'ok'); else { $('#pa')?.children[m.mine]?.classList.add('sel'); status('התשובה נקלטה ✓', 'ok'); } }

  let hold = false;
  function ask(m) {
    pending = null; clearInterval(answer.t);
    scr.className = 'ph-ask k-' + m.kind + (m.mode ? ' m-' + m.mode : '');
    scr.innerHTML = `<div class="pq"><span>שאלה ${+m.q}/${+m.n}</span><h2></h2></div>${m.img ? '<div class="mini still"><div class="zw"><img alt=""></div></div>' : '<div class="mini" id="mini"></div>'}
      <div class="pans" id="pa"></div><p class="pst" id="st"></p><div class="tbar"><i id="tb"></i></div>`;
    scr.querySelector('h2').textContent = m.h;
    if (m.img) { scr.querySelector('.still img').src = m.img;
      const zw = scr.querySelector('.zw');
      if (m.zoom) { zw.style.transformOrigin = `${100 * +m.zoom.ox}% ${100 * +m.zoom.oy}%`; zw.style.transform = `scale(${+m.zoom.z})`; }
      if (Array.isArray(m.car)) { const r = document.createElement('i'); r.className = 'carring'; r.style.left = (100 * +m.car[0]) + '%'; r.style.top = (100 * +m.car[1]) + '%'; zw.appendChild(r); } }
    const P = !m.img && window.SCENES && SCENES[m.sc] ? new Pitch($('#mini')) : null;
    if (P) P.show(SCENES[m.sc], 'plain', { pad: m.kind === 'tap' || m.kind === 'drag' ? 9 : m.kind === 'pick' ? 6 : 3 });
    if (m.kind === 'film' && m.mode === 'pick') imgPick(m);
    else if (m.kind === 'pick' && P) pickAsk(m, P);
    else if (m.kind === 'tap' && P) tapAsk(m, P);
    else if (m.kind === 'drag' && P) dragAsk(m, P);
    else if (m.write) writeAsk(m);
    else m.opts.forEach((o, k) => { const b = document.createElement('button'); b.className = 'pa ' + SH[k]; b.innerHTML = '<i class="sh"></i><span></span>'; b.querySelector('span').textContent = o;
      b.onclick = () => { if (scr.classList.contains('locked')) return; b.classList.add('sel'); scr.classList.add('locked'); vib(15); answer(m.q, { o: k }); };
      $('#pa').appendChild(b); });
    if (m.mine != null) lockFromHost(m);
    setBar(m);
  }
  // the time bar; hold = the coach stopped the clock to explain (it freezes, then runs on)
  function setBar(m) {
    const tb = $('#tb'); if (!tb) return; const T = Math.max(0, m.left); tb.style.transition = 'none'; tb.style.width = (100 * T / (m.total || 20000)) + '%';
    if (!m.hold) requestAnimationFrame(() => requestAnimationFrame(() => { tb.style.transition = `width ${T}ms linear`; tb.style.width = '0%'; }));
  }
  // v21: write your answer (one sentence) – the projector shows everyone's answers
  function writeAsk(m) {
    const w = document.createElement('div'); w.className = 'pwrite';
    w.innerHTML = '<textarea maxlength="80" rows="3" dir="rtl" placeholder="מה הכי נכון לעשות? כותבים כאן…"></textarea><button class="psend" type="button">שליחה</button>';
    $('#pa').appendChild(w); const ta = w.querySelector('textarea'), b = w.querySelector('button');
    b.onclick = () => { const x = ta.value.trim(); if (!x || scr.classList.contains('locked')) return; scr.classList.add('locked'); ta.disabled = true; b.disabled = true; vib(15); answer(m.q, { txt: x }); };
  }
  const svgPt = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()); return [+q.x.toFixed(1), +q.y.toFixed(1)]; };

  // tap station: touch the pitch where the player should stand, then confirm
  function tapAsk(m, P) {
    const NS = 'http://www.w3.org/2000/svg';
    const mk = document.createElementNS(NS, 'g'); mk.setAttribute('class', 'pl mate mark'); mk.style.display = 'none';
    mk.innerHTML = `<circle class="body" r="1.15"/><text class="num" y=".42">${+m.mover || ''}</text>`; P.top.appendChild(mk);
    const btn = document.createElement('button'); btn.className = 'big tapgo'; btn.disabled = true; btn.textContent = 'לוחצים על המגרש';
    $('#pa').appendChild(btn);
    let at = null;
    P.svg.addEventListener('pointerdown', (e) => {
      if (scr.classList.contains('locked')) return;
      at = svgPt(P.svg, e); mk.style.display = ''; mk.style.transform = `translate(${at[0]}px,${at[1]}px)`;
      btn.disabled = false; btn.textContent = `זה המקום של ${({1:'השוער',2:'המגן',3:'המגן',4:'הבלם',5:'הבלם',6:'הקשר האחורי',8:'הקשר',10:'הקשר ההתקפי',7:'הכנף',11:'הכנף',9:'החלוץ'})[+m.mover] || ''} ${+m.mover} ✓`; vib(8);
    });
    btn.onclick = () => { if (!at || scr.classList.contains('locked')) return; scr.classList.add('locked'); btn.disabled = true; btn.textContent = 'נשלח'; answer(m.q, { x: at[0], y: at[1] }); };
  }

  // tap the player on the pitch: the nearest one lights up, then confirm
  function pickAsk(m, P) {
    const btn = document.createElement('button'); btn.className = 'big tapgo'; btn.disabled = true; btn.textContent = 'נוגעים בשחקן';
    $('#pa').appendChild(btn);
    const s = SCENES[m.sc], all = [...s.mates.map((x) => ['m' + x.n, x.p]), ...s.opp.map((o, i) => ['o' + i, o])];
    let at = null;
    P.svg.addEventListener('pointerdown', (e) => {
      if (scr.classList.contains('locked')) return;
      const p = svgPt(P.svg, e); let k = null, bd = 4;
      all.forEach(([key, q]) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; k = [key, q]; } });
      if (!k) return;
      Object.values(P.nodes).forEach((n) => n.classList.remove('picked')); P.nodes[k[0]].classList.add('picked');
      at = k[1]; btn.disabled = false; btn.textContent = 'זה הוא ✓'; vib(8);
    });
    btn.onclick = () => { if (!at || scr.classList.contains('locked')) return; scr.classList.add('locked'); btn.disabled = true; btn.textContent = 'נשלח'; answer(m.q, { x: at[0], y: at[1] }); };
  }
  // tap the player on the real frame from our game
  function imgPick(m) {
    const box = scr.querySelector('.still'), zw = box.querySelector('.zw'); box.classList.add('pickable');
    const ring = document.createElement('i'); ring.className = 'tapring'; ring.hidden = true; zw.appendChild(ring);
    const btn = document.createElement('button'); btn.className = 'big tapgo'; btn.disabled = true; btn.textContent = 'נוגעים בשחקן בתמונה';
    $('#pa').appendChild(btn);
    let at = null;
    box.addEventListener('pointerdown', (e) => {
      if (scr.classList.contains('locked')) return;
      const r = zw.getBoundingClientRect(); at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      ring.hidden = false; ring.style.left = (at[0] * 100) + '%'; ring.style.top = (at[1] * 100) + '%';
      btn.disabled = false; btn.textContent = 'זה הוא ✓'; vib(8);
    });
    btn.onclick = () => { if (!at || scr.classList.contains('locked')) return; scr.classList.add('locked'); btn.disabled = true; btn.textContent = 'נשלח'; answer(m.q, { x: +at[0].toFixed(4), y: +at[1].toFixed(4) }); };
  }
  // drag station: move your teammates with a finger; the phone shows live when it becomes a triangle
  function dragAsk(m, P) {
    const s = SCENES[m.sc], pos = {}; s.mates.forEach((x) => (pos[x.n] = x.p.slice()));
    const movable = s.drag || s.mates.map((x) => x.n);
    const cur = () => ({ car: s.car, opp: s.opp, mates: s.mates.map((x) => ({ n: x.n, p: pos[x.n] })) });
    const btn = document.createElement('button'); btn.className = 'big tapgo'; btn.textContent = 'גוררים את השחקנים המהבהבים';
    btn.disabled = true; $('#pa').appendChild(btn);
    const flag = document.createElement('div'); flag.className = 'dflag'; $('#mini').appendChild(flag);
    movable.forEach((n) => P.nodes['m' + n]?.classList.add('drag'));
    const redraw = () => {
      const j = P.show(cur(), 'answer', { pad: 9, frameScene: { car: s.car, opp: s.opp, mates: s.mates }, keepGhost: true });
      movable.forEach((n) => P.nodes['m' + n]?.classList.add('drag'));
      flag.textContent = j && j.tri ? 'יש משולש! ✓' : j ? (TRI.WHY[j.why] || '') : '';
      flag.className = 'dflag ' + (j && j.tri ? 'ok' : 'no');
      btn.disabled = false; btn.textContent = 'שולחים ✓';
    };
    let hold = null;
    P.svg.addEventListener('pointerdown', (e) => {
      if (scr.classList.contains('locked')) return;
      const p = svgPt(P.svg, e); let best = null, bd = 4;
      movable.forEach((n) => { const d = Math.hypot(pos[n][0] - p[0], pos[n][1] - p[1]); if (d < bd) { bd = d; best = n; } });
      if (best == null) return; hold = best; P.svg.setPointerCapture(e.pointerId); vib(8);
      P.nodes['m' + hold]?.classList.add('held');
    });
    P.svg.addEventListener('pointermove', (e) => {
      if (hold == null) return; const p = svgPt(P.svg, e);
      pos[hold] = [Math.max(1, Math.min(59, p[0])), Math.max(1, Math.min(39, p[1]))];
      const node = P.nodes['m' + hold]; if (node) { node.style.transition = 'none'; node.style.transform = `translate(${pos[hold][0]}px,${pos[hold][1]}px)`; }
    });
    const up = () => { if (hold == null) return; const node = P.nodes['m' + hold]; if (node) { node.style.transition = ''; node.classList.remove('held'); } hold = null; redraw(); };
    P.svg.addEventListener('pointerup', up); P.svg.addEventListener('pointercancel', up);
    btn.onclick = () => { if (scr.classList.contains('locked')) return; scr.classList.add('locked'); btn.disabled = true; btn.textContent = 'נשלח'; answer(m.q, { mates: movable.map((n) => ({ n, p: pos[n] })) }); };
  }

  function rev(m) {
    scr.className = 'ph-rev ' + (m.ok === true ? 'ok' : m.ok === false ? 'no' : 'none');
    scr.innerHTML = `<div class="rme">${card ? '<img class="rme-av" alt="">' : ''}<div class="big-ic">${m.ok === true ? '✓' : m.ok === false ? '✕' : '…'}</div></div><h2>${m.ok === true ? 'נכון!' : m.ok === false ? 'לא הפעם' : 'לא ענית'}</h2>
      ${m.ok ? `<div class="gain" dir="ltr">+${+m.pts}</div>` : ''}<p class="rt"></p><div class="me">מקום ${+m.rank} · ${+m.score} נקודות</div>${team ? `<div class="tm tm-${team}">קבוצת ${TEAM[team]}</div>` : ''}`;
    scr.querySelector('.rt').textContent = m.right;
    if (card) scr.querySelector('.rme-av').src = card.img; else scr.classList.add('noav');
    const g = scr.querySelector('.gain'); if (g && +m.pts > 0) { const to = +m.pts, t0 = performance.now();   // the points count up
      const step = (t) => { const k = Math.min(1, (t - t0) / 700); g.textContent = '+' + Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    vib(m.ok ? [40, 60, 40] : 120);
  }

  if (qs.get('c') && me.name && me.num && me.code === qs.get('c')) identify().then(start); else joinForm();
})();
