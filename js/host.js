/* Projector: runs the lesson, the live questions and the scores. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const { L, answer, explain } = LESSON;
  const SH = ['tri', 'dia', 'cir', 'sq'];             // answer shapes, same on the phones
  const QTIME = 20000;
  const view = $('#view');
  const st = { i: 0, step: 0, phase: '', players: new Map(), byConn: new Map(), q: null, qNo: 0 };
  const QN = L.filter((x) => x.t === 'q').length;

  // ---------- fit the 1920x1080 stage to any screen ----------
  const fit = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); $('#app').style.transform = `translate(-50%,-50%) scale(${k})`; };
  addEventListener('resize', fit); fit();

  // ---------- sound (made in the browser) ----------
  let AC; const tone = (f, d = .25, type = 'triangle', g = .12, t0 = 0) => { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type; o.frequency.value = f;
    v.gain.setValueAtTime(0, AC.currentTime + t0); v.gain.linearRampToValueAtTime(g, AC.currentTime + t0 + .02); v.gain.exponentialRampToValueAtTime(.001, AC.currentTime + t0 + d);
    o.connect(v).connect(AC.destination); o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + d + .05); } catch (e) {} };
  const SND = { tick: () => tone(1400, .06, 'square', .04), reveal: () => [523, 659, 784].forEach((f, i) => tone(f, .4, 'triangle', .12, i * .08)), join: () => tone(880, .15, 'sine', .08), go: () => [392, 523].forEach((f, i) => tone(f, .3, 'triangle', .1, i * .1)) };

  // ---------- live link ----------
  const net = new NET.Host(onMsg, (code, err) => {
    if (!code) { $('#joinchip').classList.add('off'); $('#joinchip b').textContent = 'בלי טלפונים'; render(); return; }
    st.code = code; st.url = new URL('join.html?c=' + code, location.href).href;
    $('#joinchip b').textContent = code; render();
  }, () => updateCount());
  function onMsg(cid, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'join') {
      const pid = String(d.pid || cid).slice(0, 40), name = String(d.name || '').trim().slice(0, 14) || 'שחקן', num = String(d.num || '').replace(/\D/g, '').slice(0, 2);
      let p = st.players.get(pid);
      if (!p) { p = { pid, name, num, score: 0, streak: 0, ans: {} }; st.players.set(pid, p); SND.join(); if (st.phase === 'lobby') addName(p); }
      else { p.name = name; p.num = num; }
      p.cid = cid; st.byConn.set(cid, pid); updateCount(); sync(pid);
    }
    if (d.t === 'ans' && st.phase === 'ask' && st.q) {
      const p = st.players.get(st.byConn.get(cid)); if (!p || p.ans[st.qNo] != null) return;
      const left = Math.max(0, st.deadline - Date.now()); p.ans[st.qNo] = { o: +d.o, left };
      updateAnswered();
      if ([...st.players.values()].every((x) => x.ans[st.qNo] != null)) setTimeout(reveal, 600);
      sync(p.pid);
    }
  }
  const online = () => [...st.players.values()].filter((p) => net.conns && net.conns.has(p.cid));
  function updateCount() { $('#joinchip i').textContent = `${online().length} מחוברים`; if (st.phase === 'lobby') $('#lcount') && ($('#lcount').textContent = st.players.size); }
  // what each phone shows
  function sync(pid) {
    const send = (p) => {
      if (!p.cid) return; const s = L[st.i]; let m;
      const rank = ranked().findIndex((x) => x === p) + 1;
      if (st.phase === 'lobby') m = { ph: 'lobby' };
      else if (st.phase === 'ask') m = { ph: 'ask', q: st.qNo, n: QN, h: st.q.h, opts: st.q.opts, sc: st.q.sc, kind: st.q.kind, left: st.deadline - Date.now(), mine: p.ans[st.qNo]?.o ?? null };
      else if (st.phase === 'rev') { const a = p.ans[st.qNo]; m = { ph: 'rev', q: st.qNo, ok: a ? a.ok : null, pts: a ? a.pts : 0, right: st.q.opts[st.right], score: p.score, rank, n: st.players.size }; }
      else if (st.phase === 'rank' || s.t === 'podium') m = { ph: 'rank', score: p.score, rank, n: st.players.size };
      else m = { ph: 'watch', h: s.h || s.kick || 'מסתכלים על המסך' };
      net.send(p.cid, m);
    };
    if (pid) send(st.players.get(pid)); else st.players.forEach(send);
  }
  const ranked = () => [...st.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // ---------- slides ----------
  function go(i, step = 0) {
    st.i = Math.max(0, Math.min(L.length - 1, i)); st.step = step; clearInterval(st.timer);
    const s = L[st.i];
    st.phase = s.t === 'lobby' ? 'lobby' : s.t === 'q' ? 'ask' : 'show';
    document.body.dataset.slide = s.t;
    $('#prog').innerHTML = L.map((x, k) => `<i class="${k < st.i ? 'd' : k === st.i ? 'on' : ''}${x.t === 'q' ? ' q' : ''}"></i>`).join('');
    render(); sync();
  }
  function next() {
    const s = L[st.i];
    if (s.t === 'idea' && st.step < s.steps.length - 1) { st.step++; return renderIdeaStep(); }
    if (s.t === 'q' && st.phase === 'ask') return reveal();
    if (s.t === 'q' && st.phase === 'rev' && st.players.size) { st.phase = 'rank'; renderRank(); sync(); return; }
    if (st.i === 0) SND.go();
    go(st.i + 1);
  }
  function prev() { const s = L[st.i]; if (s.t === 'idea' && st.step > 0) { st.step--; return renderIdeaStep(); } go(st.i - 1); }

  function render() {
    const s = L[st.i]; view.className = 'view v-' + s.t; view.innerHTML = '';
    ({ lobby: renderLobby, title: renderTitle, idea: renderIdea, q: renderQ, rules: renderRules, move: renderMove, shape: renderShape, podium: renderPodium, mission: renderMission })[s.t](s);
  }

  // lobby: how to join
  function renderLobby() {
    view.innerHTML = `
      <div class="lob-l">
        <img class="crest" src="media/LOGO.png" alt="">
        <div class="kick">הפועל באר שבע · ילדים ג׳ לבן</div>
        <h1 class="mega">המשולשים<br><span>שלנו</span></h1>
        <ol class="howto"><li>פותחים מצלמה בטלפון</li><li>סורקים את הקוד</li><li>כותבים שם ומספר חולצה</li></ol>
      </div>
      <div class="lob-r">
        <div class="qrcard"><div id="qr"></div><div class="code"><small>קוד כניסה</small><b>${st.code || '····'}</b></div>
          <div class="url">${st.url ? st.url.replace(/^https?:\/\//, '').replace(/\?.*/, '') : 'מתחבר…'}</div></div>
        <div class="joined"><div class="jh"><b id="lcount">${st.players.size}</b> שחקנים בפנים</div><div class="names" id="names"></div></div>
      </div>
      <div class="press">לחצו ← כדי להתחיל</div>`;
    if (st.url && window.qrcode) { const q = qrcode(0, 'M'); q.addData(st.url); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); }
    st.players.forEach(addName);
  }
  function addName(p) {
    const box = $('#names'); if (!box) return;
    const n = document.createElement('span'); n.className = 'nm';
    const b = document.createElement('b'); b.textContent = p.num || '★'; n.appendChild(b); n.appendChild(document.createTextNode(p.name));
    n.style.setProperty('--r', (Math.random() * 6 - 3).toFixed(1) + 'deg'); box.appendChild(n);
  }

  function renderTitle(s) {
    view.innerHTML = `<svg class="bigtri" viewBox="0 0 400 360"><polygon points="200,20 380,340 20,340"/><circle cx="200" cy="20" r="18"/><circle cx="380" cy="340" r="18"/><circle cx="20" cy="340" r="18"/></svg>
      <div class="ttl"><div class="kick">${s.kick}</div><h1 class="mega">${s.h}</h1><p class="lead">${s.s}</p></div>`;
  }

  // the idea, step by step
  function renderIdea(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2 id="ih"></h2><p class="lead" id="is"></p></div>
      <div class="board"><div class="pwrap" id="pw"></div><div class="tagx" id="itag"></div><div class="stepdots" id="sd"></div></div>`;
    st.pitch = new Pitch($('#pw')); renderIdeaStep();
  }
  function renderIdeaStep() {
    const s = L[st.i], k = s.steps[st.step];
    const h = $('#ih'), p = $('#is'); [h, p].forEach((e) => { e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); });
    h.textContent = k.h; p.textContent = k.s;
    const all = s.steps.map((x) => SCENES[x.sc]);
    const U = { car: all[0].car, mates: all.flatMap((x) => x.mates), opp: all.flatMap((x) => x.opp) };
    st.pitch.show(SCENES[k.sc], k.mode, { pad: 4.5, frameScene: U });
    $('#itag').textContent = k.tag || ''; $('#itag').className = 'tagx' + (k.tag ? ' on' : '');
    $('#pw').classList.toggle('win', !!k.win);
    $('#sd').innerHTML = s.steps.map((_, x) => `<i class="${x <= st.step ? 'on' : ''}"></i>`).join('');
    if (k.win) SND.reveal();
  }

  // a live question
  function renderQ(s) {
    st.qNo = L.slice(0, st.i + 1).filter((x) => x.t === 'q').length; st.q = s; st.right = answer(s);
    view.innerHTML = `<div class="qtop"><div class="qn">שאלה ${st.qNo}<small>/${QN}</small></div><h2 class="qh">${s.h}</h2>
        <div class="timer"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="tb"/><circle cx="60" cy="60" r="52" class="tf" id="tf"/></svg><b id="tt">20</b></div></div>
      <div class="qbody"><div class="board"><div class="pwrap" id="pw"></div></div>
        <div class="opts" id="opts">${s.opts.map((o, k) => `<div class="opt ${SH[k]}" style="--d:${k * 80}ms"><i class="sh"></i><span class="ol">${o}</span><span class="bar"><em></em></span><b class="cnt">0</b></div>`).join('')}</div></div>
      <div class="explain" id="ex"><b></b><span></span></div>
      <div class="answered" id="ans"></div>`;
    st.pitch = new Pitch($('#pw')); st.pitch.show(SCENES[s.sc], 'plain', { pad: 5 });
    st.deadline = Date.now() + QTIME; st.phase = 'ask'; updateAnswered();
    const tf = $('#tf'), C = 2 * Math.PI * 52; tf.style.strokeDasharray = C;
    st.timer = setInterval(() => {
      const left = Math.max(0, st.deadline - Date.now()); $('#tt').textContent = Math.ceil(left / 1000); tf.style.strokeDashoffset = C * (1 - left / QTIME);
      if (left < 5500 && left > 0 && Math.ceil(left / 1000) !== st.lastTick) { st.lastTick = Math.ceil(left / 1000); SND.tick(); $('.timer').classList.add('hot'); }
      if (!left) reveal();
    }, 100);
  }
  function updateAnswered() { const e = $('#ans'); if (!e) return; const n = [...st.players.values()].filter((p) => p.ans[st.qNo] != null).length; e.textContent = st.players.size ? `ענו ${n} מתוך ${st.players.size}` : ''; }
  function reveal() {
    if (st.phase !== 'ask') return; clearInterval(st.timer); st.phase = 'rev'; SND.reveal();
    const s = st.q, cnt = s.opts.map(() => 0);
    st.players.forEach((p) => {
      const a = p.ans[st.qNo]; if (!a) { p.streak = 0; return; }
      cnt[a.o] = (cnt[a.o] || 0) + 1; a.ok = a.o === st.right;
      if (a.ok) { p.streak++; a.pts = Math.round(500 + 500 * a.left / QTIME) + Math.min(p.streak - 1, 3) * 100; p.score += a.pts; } else { p.streak = 0; a.pts = 0; }
    });
    const tot = Math.max(1, cnt.reduce((a, b) => a + b, 0));
    view.querySelectorAll('.opt').forEach((o, k) => { o.classList.add(k === st.right ? 'right' : 'wrong'); o.querySelector('.cnt').textContent = cnt[k]; o.querySelector('em').style.width = (100 * cnt[k] / tot) + '%'; });
    $('.timer').classList.add('done');
    st.pitch.show(SCENES[s.sc], 'answer', { pad: 5 });
    if (s.kind === 'where') { const k = Object.keys(SCENES[s.sc].spots)[st.right], sc = SCENES[s.sc];
      st.pitch.show({ car: sc.car, mates: [...sc.mates, { n: sc.mover, p: sc.spots[k] }], opp: sc.opp }, 'answer', { pad: 5 }); }
    const ex = explain(s); $('#ex b').textContent = ex.h; $('#ex span').textContent = ex.s; $('#ex').classList.add('on', TRI.judge(SCENES[s.sc]).tri || s.kind === 'where' ? 'g' : 'r');
    sync();
  }
  function renderRank() {
    const top = ranked().slice(0, 5);
    view.className = 'view v-rank';
    view.innerHTML = `<div class="kick">אחרי שאלה ${st.qNo}</div><h2>הטבלה</h2><ol class="rank" id="rk"></ol>`;
    const ol = $('#rk');
    top.forEach((p, k) => { const li = document.createElement('li'); li.style.setProperty('--d', k * 90 + 'ms');
      const a = p.ans[st.qNo];
      li.innerHTML = `<span class="pos">${k + 1}</span><span class="pn"></span><span class="gain" dir="ltr">${a && a.ok ? '+' + a.pts : ''}</span><b class="ps">${p.score}</b>`;
      li.querySelector('.pn').textContent = (p.num ? p.num + ' · ' : '') + p.name; ol.appendChild(li); });
  }

  function renderRules(s) {
    const ic = {
      angle: '<line x1="20" y1="70" x2="62" y2="22"/><line x1="20" y1="70" x2="90" y2="62"/><path d="M38 50 A26 26 0 0 1 46 67" class="arc"/><circle cx="20" cy="70" r="7" class="b"/><circle cx="62" cy="22" r="7"/><circle cx="90" cy="62" r="7"/>',
      depth: '<line x1="10" y1="20" x2="100" y2="20" class="g"/><line x1="10" y1="70" x2="100" y2="70" class="g"/><circle cx="30" cy="45" r="7" class="b"/><circle cx="75" cy="20" r="7"/><circle cx="55" cy="70" r="7"/>',
      shadow: '<polygon points="55,40 100,22 100,58" class="s"/><circle cx="15" cy="40" r="7" class="b"/><circle cx="55" cy="40" r="7" class="o"/><circle cx="85" cy="40" r="7" class="dim"/><path d="M85 40 L85 14" class="mv"/><circle cx="85" cy="12" r="7"/>',
      dist: '<circle cx="18" cy="45" r="7" class="b"/><circle cx="92" cy="45" r="7"/><line x1="28" y1="45" x2="82" y2="45" class="g"/><text x="55" y="34">8–10 צעדים</text>',
    };
    view.innerHTML = `<div class="kick">${s.kick}</div><h2>4 כללים</h2><div class="rgrid">${s.items.map((r, k) => `<div class="rc" style="--d:${k * 120}ms"><div class="rk">${r.k}</div><svg viewBox="0 0 110 90" class="ri">${ic[r.ic]}</svg><h3>${r.h}</h3><p>${r.s}</p></div>`).join('')}</div>`;
  }

  // after the pass the triangle moves with the ball
  function renderMove(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s}</p></div><div class="board"><div class="pwrap" id="pw"></div><div class="tagx on" id="mt"></div></div>`;
    const P = st.pitch = new Pitch($('#pw'), { full: false });
    const A = { car: [18, 24], mates: [{ n: 8, p: [26, 17] }, { n: 6, p: [22, 32] }], opp: [[23, 23], [31, 20]] };
    const B = { car: [26, 17], mates: [{ n: 11, p: [34, 11] }, { n: 6, p: [22, 26] }], opp: [[29, 19], [31, 13]] };
    const C = { car: [34, 11], mates: [{ n: 8, p: [38, 18] }, { n: 6, p: [28, 9] }], opp: [[36, 14], [32, 17]] };
    const seq = [[A, 'משולש: 2 אפשרויות'], [B, 'מסרנו ל-8 → בונים משולש חדש סביבו'], [C, 'מסרנו ל-11 → שוב משולש חדש']];
    let k = 0; const me = st.i;
    const run = async () => {
      if (st.i !== me) return;
      const [sc, cap] = seq[k % seq.length], nxt = seq[(k + 1) % seq.length][0];
      const sc2 = { ...sc, extra: [] };
      P.show(sc2, 'answer', { pad: 10 }); P.frame({ car: [26, 17], mates: [{ p: [12, 6] }, { p: [42, 34] }], opp: [] }, 2);
      $('#mt').textContent = cap;
      await wait(2600); if (st.i !== me) return;
      const to = nxt.car; await P.pass(sc.car, to, 700); if (st.i !== me) return;
      k++; run();
    };
    run();
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // our 3-2-3
  function renderShape(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s}</p></div><div class="board"><div class="pwrap" id="pw"></div></div>`;
    const P = new Pitch($('#pw'), { full: true });
    const POS = { 1: [3, 20], 4: [14, 8], 5: [12, 20], 3: [14, 32], 6: [25, 14], 8: [25, 26], 11: [40, 7], 9: [42, 20], 7: [40, 33] };
    const extra = Object.entries(POS).map(([n, p]) => ({ n, p }));
    P.show({ car: [-50, -50], mates: [], opp: [], extra }, 'plain'); P.frame(null);
    const T = [[4, 5, 6], [5, 3, 8], [5, 6, 8], [6, 8, 9], [4, 6, 11], [3, 8, 7], [6, 11, 9], [8, 9, 7]];
    T.forEach((t, k) => { const pg = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      pg.setAttribute('points', t.map((n) => POS[n].join(',')).join(' ')); pg.setAttribute('class', 'tri seq'); pg.style.animationDelay = (400 + k * 380) + 'ms'; P.under.appendChild(pg); });
    P.nodes.c.style.display = 'none';
  }

  function renderPodium() {
    const r = ranked();
    if (!r.length) { view.innerHTML = `<div class="ttl"><div class="kick">סיימנו</div><h1 class="mega">כל הכבוד!</h1><p class="lead">עכשיו – לאימון.</p></div>`; return; }
    view.innerHTML = `<div class="kick">סיום</div><h2>המנצחים</h2><div class="pod" id="pod"></div><div class="rest" id="rest"></div>`;
    const order = [1, 0, 2];
    order.forEach((k) => { const p = r[k]; if (!p) return; const c = document.createElement('div'); c.className = 'pc p' + (k + 1); c.style.setProperty('--d', (k === 0 ? 1600 : k === 1 ? 900 : 300) + 'ms');
      c.innerHTML = `<div class="who"><b class="pn"></b><span>${p.score}</span></div><div class="stand">${k + 1}</div>`; c.querySelector('.pn').textContent = p.name; $('#pod').appendChild(c); });
    r.slice(3, 12).forEach((p, k) => { const e = document.createElement('span'); e.textContent = `${k + 4}. ${p.name} · ${p.score}`; $('#rest').appendChild(e); });
    setTimeout(() => SND.reveal(), 1700);
  }

  function renderMission(s) {
    view.innerHTML = `<div class="ttl"><div class="kick">${s.kick}</div><h1 class="mega">${s.h}</h1><p class="lead">${s.s}</p>
      <div class="cues">${s.cue.map((c, k) => `<span style="--d:${300 + k * 150}ms">${c}</span>`).join('')}</div></div>`;
  }

  // ---------- keys (also a presentation clicker) ----------
  addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowRight', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 'f' || e.key === 'כ') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  });
  $('#nav-next').onclick = next; $('#nav-prev').onclick = prev;
  $('#nav-fs').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  $('#joinchip').onclick = () => { $('#qrpop').classList.toggle('on'); if (st.url && window.qrcode) { const q = qrcode(0, 'M'); q.addData(st.url); q.make(); $('#qrpop .q').innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); $('#qrpop b').textContent = st.code; } };
  view.addEventListener('click', (e) => { if (e.target.closest('.opt,.qrcard')) return; });
  go(0);
  window.__st = st; window.__go = go;
})();
