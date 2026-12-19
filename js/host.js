/* Projector: runs the lesson, the live questions and the scores. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const { L, answer, explain } = LESSON;
  const SH = ['tri', 'dia', 'cir', 'sq'];             // answer shapes, same on the phones
  const QTIME = 20000;
  const view = $('#view');
  const st = { clipSound: true, sess: Math.random().toString(36).slice(2, 7), i: 0, step: 0, phase: '', players: new Map(), byConn: new Map(), q: null, qNo: 0 };
  const QN = L.filter((x) => x.t === 'q').length;

  // ---------- fit the 1920x1080 stage to any screen ----------
  const fit = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); $('#app').style.transform = `translate(-50%,-50%) scale(${k})`; };
  addEventListener('resize', fit); fit();

  // ---------- sound (made in the browser) ----------
  let AC; const tone = (f, d = .25, type = 'triangle', g = .12, t0 = 0) => { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), v = AC.createGain(); o.type = type; o.frequency.value = f;
    v.gain.setValueAtTime(0, AC.currentTime + t0); v.gain.linearRampToValueAtTime(g, AC.currentTime + t0 + .02); v.gain.exponentialRampToValueAtTime(.001, AC.currentTime + t0 + d);
    o.connect(v).connect(AC.destination); o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + d + .05); } catch (e) {} };
  const SND = { whoosh: () => { try { AC = AC || new AudioContext(); const n = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
      const b = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); b.buffer = n; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(400, AC.currentTime); f.frequency.exponentialRampToValueAtTime(3000, AC.currentTime + .45); g.gain.value = .25; b.connect(f); f.connect(g); g.connect(AC.destination); b.start(); } catch (e) {} },
    scan: () => [220, 330, 440, 660].forEach((f, i) => tone(f, .18, 'sawtooth', .03, i * .09)), lock: () => [784, 1175].forEach((f, i) => tone(f, .35, 'triangle', .1, i * .07)), tick: () => tone(1400, .06, 'square', .04), reveal: () => [523, 659, 784].forEach((f, i) => tone(f, .4, 'triangle', .12, i * .08)), join: () => tone(880, .15, 'sine', .08), go: () => [392, 523].forEach((f, i) => tone(f, .3, 'triangle', .1, i * .1)) };

  // ---------- live link ----------
  const net = new NET.Host(onMsg, (code, err) => {
    if (!code) { $('#joinchip').classList.add('off'); $('#joinchip b').textContent = 'בלי טלפונים'; render(); return; }
    st.code = code; st.url = new URL('join.html?c=' + code, /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) || location.protocol === 'file:' ? 'https://s42410.github.io/hbs-triangles/' : location.href).href;   // phones can't open the coach's localhost: send them to the public join page (same PeerJS code)
    $('#joinchip b').textContent = code; render();
  }, () => updateCount());
  function onMsg(cid, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'join') {
      const pid = String(d.pid || cid).slice(0, 40), name = String(d.name || '').trim().slice(0, 14) || 'שחקן', num = String(d.num || '').replace(/\D/g, '').slice(0, 2);
      let p = st.players.get(pid);
      if (!p) { const nr = [...st.players.values()].filter((x) => x.team === 'r').length;
        p = { pid, name, num, score: 0, streak: 0, ans: {}, team: nr <= st.players.size - nr ? 'r' : 'w' }; st.players.set(pid, p); SND.join(); if (st.phase === 'lobby') placeChar(p); }
      else { p.name = name; p.num = num; }
      p.cid = cid; st.byConn.set(cid, pid); updateCount(); sync(pid);
    }
    if (d.t === 'card') {
      const p = st.players.get(st.byConn.get(cid)); if (!p || p.card || p.cardLoading) return;
      p.cardLoading = true;
      openCard(d.n, d.key).then((c) => {
        p.cardLoading = false; if (!c) return;
        p.card = { n: String(c.n), name: String(c.name || '').slice(0, 30), pos: String(c.pos || '').slice(0, 20), img: c.img };
        p.name = p.card.name; p.num = p.card.n;
        if (st.phase === 'lobby') queueReveal(p); else placeChar(p);
      });
    }
    if (d.t === 'ans') {
      const p = st.players.get(st.byConn.get(cid)); if (!p) return;
      const ack = (extra) => net.send(cid, { t: 'ack', q: d.q, ...extra });
      if (d.q !== st.qNo || !st.q || p.ans[st.qNo] != null || st.phase !== 'ask') return ack({ late: st.phase !== 'ask' && p.ans[d.q] == null });
      const left = Math.max(0, st.deadline - Date.now());
      if ((st.q.kind === 'tap' || st.q.kind === 'pick' || (st.q.kind === 'film' && st.q.mode === 'pick'))) { const x = +d.x, y = +d.y; if (!isFinite(x) || !isFinite(y)) return; p.ans[st.qNo] = { p: [x, y], left }; }
      else if (st.q.kind === 'drag') { if (!Array.isArray(d.mates)) return; p.ans[st.qNo] = { mates: d.mates.slice(0, 3).map((m) => ({ n: String(m.n).slice(0, 3), p: [+m.p[0] || 0, +m.p[1] || 0] })), left }; }
      else if (st.q.write) { const x = String(d.txt || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (!x) return; p.ans[st.qNo] = { txt: x, left }; }
      else p.ans[st.qNo] = { o: +d.o, left };
      ack({});
      updateAnswered();
      if (!st.tpause && [...st.players.values()].every((x) => x.ans[st.qNo] != null)) setTimeout(reveal, 600);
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
      else if (st.phase === 'ask') { const a = p.ans[st.qNo];
        m = { ph: 'ask', q: st.qNo, n: QN, h: st.q.h, opts: st.q.opts, sc: st.q.sc, kind: st.q.kind, write: !!st.q.write, mover: st.q.sc ? SCENES[st.q.sc].mover : null, left: st.deadline - (st.tpause || Date.now()), hold: !!st.tpause, total: st.qtime, mine: a ? (a.p ?? a.mates ?? a.o) : null };
        m.mode = st.q.mode;
        if (st.q.kind === 'seen') m.img = `media/pro/edit/${st.q.clip}_q.jpg`;
        if (st.q.kind === 'film') { m.img = MOMENTS[st.q.m].img; m.zoom = zoomOf(MOMENTS[st.q.m]); m.car = [MOMENTS[st.q.m].carrier.x, MOMENTS[st.q.m].carrier.y]; } }
      else if (st.phase === 'film') m = { ph: 'watch', h: 'מסתכלים על המסך' };
      else if (st.phase === 'rev') { const a = p.ans[st.qNo]; m = { ph: 'rev', q: st.qNo, ok: a ? a.ok : null, pts: a ? a.pts : 0, right: rightText(a), score: p.score, rank, n: st.players.size }; }
      else if (st.phase === 'rank' || s.t === 'podium') m = { ph: 'rank', score: p.score, rank, n: st.players.size };
      else if (s.t === 'mission' || s.t === 'end' || s.t === 'map') m = { ph: 'take', score: p.score, links: linkScore([p]), lvl: LESSON.LEVEL };   // v16: the four ideas, to take home on the phone
      else m = { ph: 'watch', h: s.h || s.kick || 'מסתכלים על המסך' };
      m.t = 'v'; m.sid = `${st.sess}:${st.i}:${st.phase === 'rank' ? 'rank' : st.phase}:${st.qNo}`; m.team = p.team;
      net.send(p.cid, m);
    };
    if (pid) send(st.players.get(pid)); else st.players.forEach(send);
  }
  setInterval(() => sync(), 2000);
  function rightText(a) {
    const k = st.q.kind;
    if (st.q.write) return a ? (a.ok ? 'כתבת נכון: ' : 'כתבת: ') + a.txt + (a.ok ? '' : ' · הנכון: ' + explain(st.q).h) : 'הנכון: ' + explain(st.q).h;
    if (k === 'tap') return a ? (a.ok ? 'מהמקום שלך יש משולש' : 'מהמקום שלך: ' + a.why) : 'הירוק על המסך – שם יש משולש';
    if (k === 'drag') return a ? (a.ok ? 'בנית משולש!' : 'אצלך: ' + a.why) : 'תסתכלו על המסך – ככה בונים';
    if (k === 'pick') return a ? (a.ok ? 'מצאת אותו!' : 'זה לא הוא – תסתכל על המסך') : 'תסתכל על המסך';
    if (k === 'film' && st.q.mode === 'pick') return a ? (a.ok ? 'מצאת אותו!' : 'תסתכל על המסך – הסימונים מראים') : 'תסתכל על המסך';
    if (k === 'film') return MOMENTS[st.q.m].why;
    return 'התשובה: ' + (st.rights.length > 1 ? st.rights.map((i) => st.q.opts[i]).join(' / ') : st.q.opts[st.right]);
  }
  // the card file is locked; the phone that opened it sends only the key (small message), the projector opens it here
  async function openCard(n, key) {
    try {
      const ub = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
      const f = await (await fetch(`p/${+n}.json`, { cache: 'force-cache' })).json();
      const ck = await crypto.subtle.importKey('raw', ub(key), 'AES-GCM', false, ['decrypt']);
      const c = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub(f.iv) }, ck, ub(f.data))));
      return c && typeof c.img === 'string' && c.img.startsWith('data:image/webp;base64,') ? c : null;
    } catch (e) { return null; }
  }
  const ranked = () => [...st.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // ---------- slides ----------
  // broadcast sweep between sections (not between one question and the next)
  const SECTION = (t) => (t === 'q' ? 'q' : t);
  function sting(swap) {
    let s = $('#sting');
    if (!s) { s = document.createElement('div'); s.id = 'sting'; s.className = 'sting'; s.innerHTML = '<i></i><i></i><i><img src="media/LOGO.png" alt=""></i>'; $('#app').appendChild(s); }
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); SND.whoosh(); setTimeout(swap, 380);
  }
  const TILT = { idea: 1, move: 1, pro: 1, shape: 1, mission: 1 };
  function go(i, step = 0) {
    const was = L[st.i], to = L[Math.max(0, Math.min(L.length - 1, i))];
    if (st.booted && was !== to && SECTION(was.t) !== SECTION(to.t) && !st.stinging) { st.stinging = true; return sting(() => { st.stinging = false; goNow(i, step); }); }
    goNow(i, step);
  }
  function goNow(i, step = 0) {
    st.booted = true;
    st.i = Math.max(0, Math.min(L.length - 1, i)); st.step = step; clearInterval(st.timer);
    const s = L[st.i];
    st.phase = s.t === 'lobby' ? 'lobby' : s.t === 'q' ? 'ask' : 'show';
    document.body.dataset.slide = s.t;
    document.body.classList.toggle('paper', !{ lobby: 1, title: 1, chapter: 1, podium: 1, end: 1 }[s.t]);   // v15: teaching slides on light paper
    $('#prog').innerHTML = L.map((x, k) => `<i class="${k < st.i ? 'd' : k === st.i ? 'on' : ''}${x.t === 'q' ? ' q' : ''}"></i>`).join('');
    render(); sync();
    if (TILT[s.t]) requestAnimationFrame(() => requestAnimationFrame(() => view.querySelectorAll('.board').forEach((b) => b.classList.add('tilt'))));
  }
  function next() {
    const s = L[st.i];
    if (s.t === 'idea' && st.step < s.steps.length - 1) { st.step++; return renderIdeaStep(); }
    if (s.t === 'story' && st.step < s.beats.length - 1) { st.step++; return storyBeat(); }
    if (s.t === 'q' && st.phase === 'ask') return reveal();
    if (s.t === 'q' && st.phase === 'film') { const v = $('#film video'); if (v) { v.pause(); v.onended && v.onended(); } return; }
    if (s.t === 'q' && st.phase === 'rev' && st.players.size) { st.phase = 'rank'; renderRank(); sync(); return; }
    if (s.fromMap && (st.phase === 'rev' || st.phase === 'rank')) { const b = s.back; L.splice(st.i, 1); return go(b); }
    if (st.i === 0) SND.go();
    go(st.i + 1);
  }
  function prev() { const s = L[st.i]; if (s.t === 'idea' && st.step > 0) { st.step--; return renderIdeaStep(); } if (s.t === 'story' && st.step > 0) { st.step--; return storyBeat(); } go(st.i - 1); }

  function render() {
    const s = L[st.i]; view.className = 'view v-' + s.t; view.innerHTML = '';
    ({ chain: renderChain, story: renderStory, chapter: renderChapter, clip: renderClip, lab: renderLab, act: renderAct, lobby: renderLobby, title: renderTitle, idea: renderIdea, q: renderQ, rules: renderRules, move: renderMove, pro: renderPro, shape: renderShape, podium: renderPodium, mission: renderMission, end: renderEnd, map: renderMap })[s.t](s);
  }

  // lobby = the home screen: how to join + the squad, each player appears as his character
  function renderLobby() {
    view.innerHTML = `
      <div class="lob-head"><img class="crest" src="media/LOGO.png" alt=""><h1 class="mega">המשולשים <span>שלנו</span></h1>
        <p class="lead">הפועל באר שבע · שיעור וידאו</p></div>
      <aside class="lob-join"><div class="qrcard"><div id="qr"></div><div class="code"><small>קוד כניסה</small><b>${st.code || '····'}</b></div></div>
        <ol class="howto"><li>סורקים את הקוד</li><li>שם + מספר חולצה</li><li>מחכים לדמות שלכם על המסך</li></ol>
        <div class="url">${st.url ? st.url.replace(/^https?:\/\//, '').replace(/\?.*/, '') : 'מתחבר…'}</div></aside>
      <section class="squad" id="squad"><svg class="chalk" viewBox="0 0 1000 400" aria-hidden="true"><path class="chalk-l" d="M500 36 L905 362 L95 362 Z"/><circle class="chalk-n" cx="500" cy="36" r="9"/><circle class="chalk-n" cx="905" cy="362" r="9"/><circle class="chalk-n" cx="95" cy="362" r="9"/>${matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : '<circle class="chalk-b" r="11"><animateMotion dur="5.4s" begin="1.6s" repeatCount="indefinite" path="M500 36 L905 362 L95 362 Z" keyPoints="0;.36;.36;.71;.71;1;1" keyTimes="0;.2;.33;.53;.66;.86;1" calcMode="linear"/></circle>'}</svg><div class="floor"></div><div class="srow" id="srow"></div>
        <p class="sempty" id="sempty">כאן יעמוד הסגל של היום</p><div class="scount"><b id="lcount">${st.players.size}</b> בפנים</div></section>`;
    if (st.url && window.qrcode) { const q = qrcode(0, 'M'); q.addData(st.url); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); }
    st.players.forEach((p) => placeChar(p));
  }
  const shirt = (n) => `<svg viewBox="0 0 120 120" class="shirt"><path d="M38 14 L22 20 L4 40 L18 56 L28 48 L28 112 L92 112 L92 48 L102 56 L116 40 L98 20 L82 14 Q60 30 38 14Z"/><text x="60" y="86" text-anchor="middle">${n || ''}</text></svg>`;
  // one standing character in the squad row (or update it)
  function placeChar(p, hidden) {
    const row = $('#srow'); if (!row) return null;
    let f = row.querySelector(`[data-pid="${CSS.escape(p.pid)}"]`);
    if (!f) { f = document.createElement('figure'); f.className = 'ch'; f.dataset.pid = p.pid; row.appendChild(f); }
    f.classList.toggle('nocard', !p.card); f.classList.toggle('hid', !!hidden);
    f.dataset.team = p.team || "";
    f.innerHTML = `<span class="cnum">${p.card ? p.card.n : p.num || ''}</span>${p.card ? '<img alt="">' : shirt(p.num)}<figcaption><b></b><small></small></figcaption>`;
    if (p.card) f.querySelector('img').src = p.card.img;
    f.querySelector('b').textContent = p.card ? p.card.name.split(' ')[0] : p.name;
    f.querySelector('small').textContent = '';   // no positions
    const n = row.children.length; $('#squad').style.setProperty('--n', n); $('#squad').classList.toggle('has', n > 0);
    if ($('#lcount')) $('#lcount').textContent = st.players.size;
    return f;
  }
  // the reveal: the player is "identified", his photo scans in, his name appears, then he walks into the squad
  const RQ = []; let revealing = false;
  function queueReveal(p) { RQ.push(p); if (!revealing) nextReveal(); }
  async function nextReveal() {
    const p = RQ.shift(); if (!p) { revealing = false; return; }
    revealing = true;
    // a crowd arriving at once (more than 3 waiting): they step straight into the squad, no big show – keeps the projector smooth
    if (st.phase !== 'lobby' || RQ.length > 3) { const f = placeChar(p); if (f) f.classList.add('land'); return nextReveal(); }
    const fast = RQ.length > 0, slot = placeChar(p, true);
    const o = document.createElement('div'); o.className = 'rv';
    o.innerHTML = `<div class="rv-spot"></div><div class="rv-num"></div><div class="rv-fig"><img alt=""><i class="scan"></i></div>
      <div class="rv-txt"><h2 class="rv-name"></h2><div class="rv-meta"><b></b><span></span></div><div class="rv-ok">נכנס לשיעור</div></div>`;
    o.querySelector('.rv-num').textContent = p.card.n; o.querySelector('img').src = p.card.img;
    o.querySelector('.rv-meta b').textContent = '#' + p.card.n; o.querySelector('.rv-meta span').textContent = 'הפועל באר שבע';   // coach 16.12: never show a position
    $('#app').appendChild(o); SND.scan();
    requestAnimationFrame(() => o.classList.add('on'));
    await wait(650); decode(o.querySelector('.rv-name'), p.card.name, 700); SND.lock();
    await wait(fast ? 1300 : 2300);
    if (st.phase === 'lobby' && slot.isConnected) {
      const from = o.querySelector('.rv-fig').getBoundingClientRect(), to = slot.querySelector('img').getBoundingClientRect();
      const k = to.height / from.height, dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
      o.classList.add('out');
      await o.querySelector('.rv-fig').animate([{ transform: 'none' }, { transform: `translate(${dx / scale()}px,${dy / scale()}px) scale(${k})` }],
        { duration: 650, easing: 'cubic-bezier(0.77,0,0.175,1)', fill: 'forwards' }).finished.catch(() => {});
      slot.classList.remove('hid'); slot.classList.add('land');
    }
    o.remove(); nextReveal();
  }
  const scale = () => { const m = /scale\(([\d.]+)\)/.exec($('#app').style.transform); return m ? +m[1] : 1; };
  // letters settle one by one, like a scoreboard
  function decode(el, text, ms) {
    const A = 'אבגדהוזחטיכלמנסעפצקרשת', t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms), n = Math.floor(k * text.length);
      el.textContent = text.slice(0, n) + [...text.slice(n)].map((c) => (c === ' ' ? ' ' : A[Math.floor(Math.random() * A.length)])).join('');
      if (k < 1) requestAnimationFrame(step); else el.textContent = text; };
    requestAnimationFrame(step);
  }
  const avatar = (p) => (p.card ? `<img class="av" src="${p.card.img}" alt="">` : `<span class="av none">${p.num || '★'}</span>`);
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
    // v16: a look over the shoulder, drawn as a cone of sight from the player
    st.pitch.svg.querySelector('.lookc')?.remove();
    if (k.look) { const [a, b] = k.look, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = Math.hypot(b[0] - a[0], b[1] - a[1]), w = .42, NS = 'http://www.w3.org/2000/svg';
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'lookc');
      const P = (t) => [a[0] + r * Math.cos(ang + t), a[1] + r * Math.sin(ang + t)];
      const p1 = P(-w), p2 = P(w);
      g.innerHTML = `<defs><radialGradient id="lkg" cx="${a[0]}" cy="${a[1]}" r="${r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5ad1ff" stop-opacity=".55"/><stop offset="1" stop-color="#5ad1ff" stop-opacity=".04"/></radialGradient></defs>
        <path d="M${a[0]} ${a[1]} L${p1[0]} ${p1[1]} A${r} ${r} 0 0 1 ${p2[0]} ${p2[1]} Z" fill="url(#lkg)" stroke="#5ad1ff" stroke-width=".12" stroke-opacity=".7"/>`;
      st.pitch.svg.insertBefore(g, st.pitch.top); }
  }

  // ---------- story: a short animated scene, like a TV tactics replay. Beats play on their own; → jumps ahead ----------
  function renderStory(s) {
    view.innerHTML = `<div class="cine"><div class="board cineb"><div class="pwrap" id="pw"></div>
        <div class="cbar"><div class="ckick">${s.kick}</div><div class="ccap"><b id="ch"></b><span id="cs"></span></div></div>
        <div class="hudc" id="hud"></div><div class="stamp" id="stamp"></div><div class="cdots" id="sd"></div>
        <button class="replay" id="rp" title="שוב">↻</button></div></div>`;
    st.pitch = new Pitch($('#pw')); $('#rp').onclick = (e) => { e.stopPropagation(); st.step = 0; storyBeat(); };
    requestAnimationFrame(() => requestAnimationFrame(() => view.querySelector('.board')?.classList.add('tilt')));
    storyBeat();
  }
  function storyBeat() {
    const s = L[st.i], b = s.beats[st.step], me = st.i, k = st.step; clearTimeout(st.storyT);
    const all = s.beats.map((x) => SCENES[x.sc]), U = { car: all[0].car, mates: all.flatMap((x) => [...x.mates, { p: x.car }]), opp: all.flatMap((x) => x.opp) };
    st.pitch.show(SCENES[b.sc], b.mode || 'answer', { pad: 4, frameScene: U });
    const h = $('#ch'), c = $('#cs'); h.textContent = b.h; c.textContent = b.s || '';
    $('.ccap').classList.remove('in'); void $('.ccap').offsetWidth; $('.ccap').classList.add('in');
    $('#hud').innerHTML = b.hud ? Object.entries(b.hud).map(([n, v]) => `<div class="${n}"><b>${v}</b><span>${{ touch: 'נגיעות', sec: 'שניות', pass: 'מסירות' }[n] || n}</span></div>`).join('') : '';
    $('#hud').classList.toggle('on', !!b.hud);
    const sp = $('#stamp'); sp.className = 'stamp'; sp.textContent = '';
    if (b.stamp) setTimeout(() => { if (st.i !== me || st.step !== k) return; sp.textContent = b.stamp; sp.className = 'stamp on ' + (b.good ? 'good' : b.bad ? 'bad' : ''); (b.bad ? SND.tick : SND.reveal)(); }, b.stampAt ?? 650);
    $('#pw').classList.toggle('win', !!b.good);
    view.querySelector('.cineb').classList.toggle('slowmo', !!b.slow);
    $('#sd').innerHTML = s.beats.map((_, x) => `<i class="${x < st.step ? 'd' : x === st.step ? 'on' : ''}"></i>`).join('');
    if (st.step < s.beats.length - 1 && !b.hold) st.storyT = setTimeout(() => { if (st.i === me && st.step === k) { st.step++; storyBeat(); } }, b.dur || 1800);
  }
  // ---------- chapter card between parts of the lesson ----------
  function renderChapter(s) {
    view.innerHTML = `<div class="chap"><div class="cnum">${s.n}</div><svg class="ctri" viewBox="0 0 400 360"><polygon points="200,24 376,336 24,336"/></svg>
      <div class="ctxt"><div class="kick">${s.kick || 'פרק ' + s.n}</div><h1 class="mega">${s.h}</h1><p class="lead">${s.s || ''}</p></div></div>`;
  }
  // ---------- real footage of pro teams: the official video, embedded (not downloaded) ----------
  function renderClip(s) {
    view.innerHTML = `<div class="clipw"><div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s || ''}</p>
        <ul class="watch">${(s.watch || []).map((w, k) => `<li style="--d:${300 + k * 140}ms"><b>${k + 1}</b>${w}</li>`).join('')}</ul><p class="pronote">${s.src || ''}</p></div>
      <div class="board clipb" id="cb"></div></div>`;
    const box = $('#cb'), me = st.i, id = s.yt.replace(/^-/, '_'), edit = `media/pro/edit/${s.seg || id}.mp4`, local = `media/pro/${id}.mp4`;
    // v16 (coach): the clip is a video on this computer, edited for the lesson with the marks burned in – no YouTube
    const ok = (u) => fetch(u, { method: 'HEAD' }).then((r) => r.ok, () => false);
    ok(edit).then((e) => {
      if (st.i !== me) return;
      if (e) return editPlayer(box, edit);
      return ok(local).then((l) => { if (st.i !== me) return;
        if (l) return proPlayer(box, local, s);
        box.innerHTML = `<div class="noclip"><b>הסרטון לא נטען</b><span>בודקים שיש אינטרנט ומרעננים את הדף (F5).</span></div>`; });
    });
  }
  // the edited clip: plays (it already stops and draws on its own); ↻ plays it again.
  // v19: the coach's tools on top – pause, scrub, slow motion, commentary on/off, draw on the picture (js/tele.js)
  function editPlayer(box, src) {
    box.innerHTML = `<div class="film pro edit" id="film"><video playsinline preload="auto" src="${src}"></video><button class="replay" id="prp" title="שוב">↻</button></div>`;
    const v = box.querySelector('video'); v.muted = !st.clipSound; v.volume = .8;
    const id = src.split('/').pop().replace(/\.mp4$/, '');
    const T = window.TELE ? TELE.attach(box.querySelector('.film'), v, { sound: (on) => { st.clipSound = on; }, marks: (window.EDIT_MARKS || {})[id] }) : null;
    st.tele = T;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    box.querySelector('#prp').onclick = (e) => { e.stopPropagation(); v.currentTime = 0; T ? T.play() : v.play().catch(() => {}); };
  }
  // the pro clip: plays, freezes on each key moment, draws rings / lanes / the triangle / pass path, counts passes, plays on
  function proPlayer(box, src, s) {
    const K = (window.PRO_MARKS || {})[s.yt] || [];
    box.innerHTML = `<div class="film pro" id="film"><div class="fzoom"><video muted playsinline preload="auto" src="${src}"></video><svg class="pmk" viewBox="0 0 1600 900" preserveAspectRatio="none"></svg></div>
      <div class="pcount"><b id="pcn">0</b><span>מסירות</span></div><div class="pcap" id="pcap"></div><button class="replay" id="prp" title="שוב">↻</button></div>`;
    const v = box.querySelector('video'), svg = box.querySelector('.pmk'), cap = $('#pcap'), cn = $('#pcn'), me = st.i;
    v.muted = !st.clipSound; v.volume = .6;   // coach 16.12: no commentator during the lesson (S turns the clip's sound on/off)
    const X = (p) => p[0] * 1600, Y = (p) => p[1] * 900;
    let k = 0, frozen = false, passes = 0;
    const NS = 'http://www.w3.org/2000/svg', mk = (t, a, par = svg) => { const e = document.createElementNS(NS, t); for (const n in a) e.setAttribute(n, a[n]); par.appendChild(e); return e; };
    function draw(m) {
      svg.innerHTML = '';
      const L = (a, b, cls, d) => { const l = mk('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: cls }); const len = Math.hypot(X(b) - X(a), Y(b) - Y(a)); l.style.setProperty('--L', len); l.style.animationDelay = d + 's'; return l; };
      if (m.tri) { const pts = m.tri.map((p) => X(p) + ',' + Y(p)).join(' '); mk('polygon', { points: pts, class: 'ptri' }); }
      (m.lanes || []).forEach((q, i) => L(m.car, q, 'plane', .15 + i * .12));
      (m.pass || []).forEach((pp, i) => { const l = L(pp[0], pp[1], 'ppass', .2 + i * .35); mk('circle', { cx: X(pp[1]), cy: Y(pp[1]), r: 10, class: 'pdot', style: `animation-delay:${.55 + i * .35}s` }); });
      (m.run || []).forEach((pp, i) => L(pp[0], pp[1], 'prun', .3 + i * .2));
      (m.rings || []).forEach((q, i) => { const g = mk('g', { class: 'pring', style: `animation-delay:${i * .08}s` }); mk('ellipse', { cx: X(q), cy: Y(q) + 6, rx: 34, ry: 13 }, g); });
      if (m.car) { const g = mk('g', { class: 'pring car' }); mk('ellipse', { cx: X(m.car), cy: Y(m.car) + 6, rx: 40, ry: 15 }, g); }
      (m.labels || []).forEach(([q, t]) => { const e = mk('text', { x: X(q), y: Y(q) - 46, class: 'plab' }); e.textContent = t; });
    }
    function step() {
      if (st.i !== me) return; if (frozen) return requestAnimationFrame(step);
      const m = K[k];
      if (m && v.currentTime >= m.t) {
        frozen = true; v.pause(); v.currentTime = m.t; k++;
        if (m.passes != null) { passes = m.passes; cn.textContent = passes; cn.parentNode.classList.add('on', 'bump'); setTimeout(() => cn.parentNode.classList.remove('bump'), 400); }
        draw(m); box.querySelector('.film').classList.add('marked');
        cap.innerHTML = `<b>${m.h}</b>${m.s ? `<span>${m.s}</span>` : ''}`; cap.classList.add('on'); (m.tri ? SND.lock : SND.reveal)();
        setTimeout(() => { if (st.i !== me) return; box.querySelector('.film').classList.remove('marked'); cap.classList.remove('on'); frozen = false; v.play().catch(() => {}); }, (m.hold || 3.2) * 1000);
      }
      requestAnimationFrame(step);
    }
    v.addEventListener('seeked', () => { if (!frozen) { k = K.findIndex((m) => m.t >= v.currentTime - .05); if (k < 0) k = K.length; } });
    $('#prp').onclick = (e) => { e.stopPropagation(); k = 0; passes = 0; cn.textContent = 0; frozen = false; v.currentTime = 0; v.play().catch(() => {}); };
    v.addEventListener('loadedmetadata', () => { v.play().catch(() => {}); requestAnimationFrame(step); }, { once: true });
  }

  // a live question
  // GSAP (if it loaded): words of the question rise one by one, the right answer kicks, scores count up. Without it, CSS does the job.
  const GS = () => window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function motionQ() {
    if (!GS()) return; const h = $('.qh'); if (!h) return; view.classList.add('gs');
    if (window.SplitText) { gsap.registerPlugin(SplitText); const sp = new SplitText(h, { type: 'words', wordsClass: 'w' }); gsap.from(sp.words, { y: 30, opacity: 0, duration: .55, stagger: .06, ease: 'power3.out' }); }
  }
  function renderQ(s) {
    st.qNo = s.fromMap ? s.uid : L.slice(0, st.i + 1).filter((x) => x.t === 'q' && !x.fromMap).length; st.q = s; st.rights = LESSON.answers(s); st.right = st.rights.length ? st.rights[0] : answer(s);
    view.innerHTML = `<div class="qtop"><div class="qn">${s.fromMap ? 'מהמפה' : `שאלה ${st.qNo}<small>/${QN}</small>`}</div><h2 class="qh">${s.h}</h2>
        <div class="timer" title="עצירת הזמן (T) – כדי להסביר"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="tb"/><circle cx="60" cy="60" r="52" class="tf" id="tf"/></svg><b id="tt">20</b></div></div>
      <div class="qbody"><div class="board">${s.kind === 'decide' ? `<div class="film pro edit decide" id="film"><video playsinline preload="auto" src="media/pro/edit/${s.clip}.mp4"></video><div class="fbadge">${s.kick || ''}</div><div class="fcap"></div><button class="replay" id="prp" title="מה קרה באמת – שוב" hidden>↻</button></div>` : s.kind === 'seen' ? `<div class="film seen"><img alt="" src="media/pro/edit/${s.clip}_q.jpg"><div class="fbadge">מה ראיתם בסרטון?</div></div>` : s.kind === 'film' ? `<div class="film" id="film"><div class="fzoom"><video muted playsinline preload="auto"></video><img class="fz" alt=""><svg class="fmk" viewBox="0 0 1600 900" preserveAspectRatio="none"></svg></div><div class="fbadge"></div><div class="fcap"></div></div>` : '<div class="pwrap" id="pw"></div>'}</div>
        ${s.kind === 'drag' ? `<div class="tapside" id="opts"><svg viewBox="0 0 60 100" class="phn"><rect x="6" y="4" width="48" height="92" rx="9"/><circle cx="22" cy="60" r="6"/><circle cx="38" cy="44" r="6"/><path d="M22 60 L36 46" class="drg"/></svg>
          <b>גוררים בטלפון</b><p>מזיזים את ${SCENES[s.sc].drag.join(' ו-')} עד שיש משולש</p><div class="tapres" id="tapres"></div></div>` : s.kind === 'pick' || (s.kind === 'film' && s.mode === 'pick') ? `<div class="tapside" id="opts"><svg viewBox="0 0 60 100" class="phn"><rect x="6" y="4" width="48" height="92" rx="9"/><circle cx="30" cy="54" r="7"/><circle cx="30" cy="54" r="13" class="ring"/></svg>
          <b>נוגעים בטלפון</b><p>${s.kind === 'pick' ? 'על השחקן הנכון' : 'על השחקן בתמונה מהמשחק'}</p><div class="tapres" id="tapres"></div></div>` : s.kind === 'tap' ? `<div class="tapside" id="opts"><svg viewBox="0 0 60 100" class="phn"><rect x="6" y="4" width="48" height="92" rx="9"/><circle cx="30" cy="54" r="7"/><circle cx="30" cy="54" r="13" class="ring"/></svg>
          <b>לוחצים בטלפון</b><p>על המקום שבו ${LESSON.R(SCENES[s.sc].mover)} צריך לעמוד</p><div class="tapres" id="tapres"></div></div>` : `<div class="opts" id="opts">${s.opts.map((o, k) => `<div class="opt ${SH[k]}" style="--d:${k * 80}ms"><i class="sh"></i><span class="ol">${o}</span><span class="bar"><em></em></span><b class="cnt">0</b></div>`).join('')}</div>`}</div>
      <div class="explain" id="ex"><b></b><span></span></div>
      <div class="answered" id="ans"></div>`;
    motionQ();
    if (s.kind === 'film') return playFilm(s);
    if (s.kind === 'seen') return startAsk();   // v17: a question about the clip they just watched
    if (s.kind === 'decide') { if (s.write) $('#opts').innerHTML = '<div class="wside"><b>כותבים בטלפון</b><p>מה הכי נכון לעשות עכשיו? משפט אחד</p></div>'; return playDecide(s); }
    st.pitch = new Pitch($('#pw')); st.pitch.show(SCENES[s.sc], 'plain', { pad: s.kind === 'tap' || s.kind === 'drag' ? 11 : s.kind === 'pick' ? 8 : 5 });
    if (s.kind === 'tap' || s.kind === 'drag') st.pitch.caption([SCENES[s.sc].car[0], SCENES[s.sc].car[1] - 2.6], 'הכדור כאן', 'hint');
    startAsk();
  }
  // a real moment from our games: play up to the freeze, then everyone answers on the freeze frame
  // on the freeze, the camera zooms in on the ball, the teammates and the opponents
  function zoomOf(M) {
    const ps = [M.carrier, ...M.mates, ...M.opps];
    const x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y)), y1 = Math.max(...ps.map((p) => p.y));
    // zoom z around origin o maps p → o + (p − o)·z. Pick o so the action sits in the middle, keep the image covering
    // the frame (0 ≤ o ≤ 1), and back off the zoom until every marked player is inside with a margin.
    const fit = (z) => { const org = (c, t) => Math.max(0, Math.min(1, (c * z - t) / (z - 1)));
      const ox = org((x0 + x1) / 2, .5), oy = org((y0 + y1) / 2, .5), map = (v, o) => o + (v - o) * z;
      return ps.every((p) => map(p.x, ox) > .13 && map(p.x, ox) < .87 && map(p.y, oy) > .16 && map(p.y, oy) < .9) ? { z, ox, oy } : null; };
    for (let z = 2.2; z > 1.05; z -= .05) { const f = fit(z); if (f) return { z: +f.z.toFixed(2), ox: +f.ox.toFixed(3), oy: +f.oy.toFixed(3) }; }
    return { z: 1, ox: .5, oy: .5 };
  }
  function playFilm(s) {
    const M = MOMENTS[s.m], f = $('#film'), v = f.querySelector('video'), me = st.i, Z = zoomOf(M);
    // v20 (coach): the same tools on our own games – pause, draw, spotlight, zoom. Playing by hand shows the video again.
    if (window.TELE && !f.classList.contains('tele')) st.tele = TELE.attach(f, v, { zoomEl: f.querySelector('.fzoom'), onPlay: () => {
      const had = [...f.classList].filter((c) => c === 'frozen' || c === 'marked'); f.classList.remove('frozen', 'marked');
      v.addEventListener('ended', () => f.classList.add(...had), { once: true }); } });
    f.style.setProperty('--z', Z.z); f.style.setProperty('--ox', Z.ox * 100 + '%'); f.style.setProperty('--oy', Z.oy * 100 + '%');
    f.querySelector('.fz').src = M.img;
    if (s.mode === 'predict' && L[st.i - 1] && L[st.i - 1].m === s.m) {
      f.querySelector('.fbadge').textContent = M.game; f.classList.add('frozen', 'marked'); f.querySelector('.fmk').innerHTML = marks(M); return startAsk();
    } f.querySelector(".fbadge").textContent = M.game + (M.min ? ` · דקה ${M.min}` : "");
    st.phase = 'film'; sync(); $('#opts').classList.add('wait'); $('.timer').classList.add('idle');
    const freeze = () => { if (st.i !== me || st.phase !== 'film') return; f.classList.add('frozen', 'marked'); SND.lock();
      const c = [M.carrier.x * 1600, M.carrier.y * 900];
      f.querySelector('.fmk').innerHTML = `<g class="tring car pulse" transform="translate(${c[0]},${c[1]})"><ellipse class="tr-glow" rx="78" ry="26"/><ellipse class="tr-base" rx="62" ry="21"/><ellipse class="tr-spin" rx="73" ry="25"/><g class="tchip" transform="translate(0,-113)"><line y1="40" y2="105"/><rect x="-92" y="-6" width="184" height="50" rx="25"/><text y="29">הכדור כאן</text></g></g>`; setTimeout(() => { if (st.i === me) { $('#opts').classList.remove('wait'); $('.timer').classList.remove('idle'); startAsk(); } }, 700); };
    v.src = M.before; v.onended = freeze; v.onerror = freeze;
    v.play().catch(freeze);
  }
  // v21 (coach): stop the question clock to explain, and let it run again – phones freeze their bar too
  function holdTime() {
    if (st.phase !== 'ask') return;
    if (!st.tpause) st.tpause = Date.now();
    else { st.deadline += Date.now() - st.tpause; st.tpause = 0;
      if (st.players.size && [...st.players.values()].every((x) => x.ans[st.qNo] != null)) setTimeout(reveal, 600); }
    $('.timer')?.classList.toggle('held', !!st.tpause); sync();
  }
  // v21 (coach): stop BEFORE the moment – "what is right here?" – and only then watch what really happened
  function playDecide(s) {
    const f = $('#film'), v = f.querySelector('video'), me = st.i; let asked = false;
    v.muted = !st.clipSound; v.volume = .8;
    if (window.TELE) st.tele = TELE.attach(f, v, { sound: (on) => { st.clipSound = on; }, marks: (window.EDIT_MARKS || {})[s.clip] });
    st.phase = 'film'; sync(); $('#opts').classList.add('wait'); $('.timer').classList.add('idle');
    const ask = () => { if (asked || st.i !== me) return; asked = true; v.pause(); try { v.currentTime = s.stop; } catch (e) {}
      f.classList.add('stopq'); f.querySelector('.fcap').textContent = 'עוצרים! מה הכי נכון עכשיו?'; SND.lock();
      setTimeout(() => { if (st.i !== me) return; $('#opts').classList.remove('wait'); $('.timer').classList.remove('idle'); startAsk(); }, 500); };
    const watch = () => { if (asked || st.i !== me) return; if (v.currentTime >= s.stop) return ask(); requestAnimationFrame(watch); };
    const go = () => { try { v.currentTime = s.from || 0; } catch (e) {} v.play().catch(() => { v.muted = true; v.play().catch(ask); }); requestAnimationFrame(watch); };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    v.onerror = ask;
  }
  async function revealDecide(s) {
    const f = $('#film'), v = f.querySelector('video'), me = st.i, ex = explain(s);
    $('#ex b').textContent = ex.h; $('#ex span').textContent = ex.s; $('#ex').classList.add('on', 'g');
    if (s.write) wall(s);
    sync(); await wait(s.write ? 6500 : 3800); if (st.i !== me || st.phase !== 'rev') return;
    f.classList.remove('stopq'); f.querySelector('.fcap').textContent = 'מה קרה באמת';
    const rp = f.querySelector('#prp'); rp.hidden = false; rp.onclick = (e) => { e.stopPropagation(); v.currentTime = s.from || 0; v.play().catch(() => {}); };
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  }
  // v21 (coach): written answers. A simple "smart" check marks each one; the coach taps a card to change it (points follow).
  const HEB_END = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const norm = (x) => String(x).replace(/[\u0591-\u05C7]/g, '').replace(/[ךםןףץ]/g, (c) => HEB_END[c]).replace(/[^\u05D0-\u05EA0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  function gradeText(s, txt) {
    const w = norm(txt).split(' '), NEG = ['לא', 'בלי', 'אל', 'ולא', 'במקומ', 'אסור'];
    const hit = (stems, neg) => stems.some((k) => { const kk = norm(k); if (kk.includes(' ')) return (' ' + w.join(' ') + ' ').includes(' ' + kk) || w.join(' ').includes(kk);
      return w.some((x, i) => x.includes(kk) && !(neg && i && NEG.includes(w[i - 1]))); });
    return hit(s.write.ok, false) && !hit(s.write.bad, true);
  }
  function wall(s) {
    const box = $('#opts'); const ps = [...st.players.values()].filter((p) => p.ans[st.qNo] && p.ans[st.qNo].txt != null);
    const head = () => { const n = ps.filter((p) => p.ans[st.qNo].ok).length; return ps.length ? `<b>${n}</b> מתוך ${ps.length} הבינו` : 'אף אחד לא כתב'; };
    box.innerHTML = `<div class="wwall"><div class="whead">${head()}</div><div class="wlist">${ps.map((p, k) => `<button class="wcard ${p.ans[st.qNo].ok ? 'ok' : 'no'}" data-k="${k}"><i>${avatar(p)}</i><span><small></small><q></q></span><em>${p.ans[st.qNo].ok ? '✓' : '✕'}</em></button>`).join('')}</div><p class="whelp">המערכת בודקת לבד – לחיצה על כרטיס משנה נכון/לא נכון</p></div>`;
    box.querySelectorAll('.wcard').forEach((b) => { const p = ps[+b.dataset.k], a = p.ans[st.qNo];
      b.querySelector('small').textContent = p.name || ''; b.querySelector('q').textContent = a.txt;
      b.onclick = () => { a.ok = !a.ok;
        if (a.ok) { a.pts = Math.round(500 + 500 * a.left / st.qtime); p.score += a.pts; } else { p.score -= a.pts || 0; a.pts = 0; }
        b.className = 'wcard ' + (a.ok ? 'ok' : 'no'); b.querySelector('em').textContent = a.ok ? '✓' : '✕'; box.querySelector('.whead').innerHTML = head(); sync(p.pid); }; });
  }
  function startAsk() {
    st.qtime = st.q.write ? 45000 : st.q.kind === 'drag' ? 35000 : st.q.kind === 'tap' || st.q.kind === 'pick' || st.q.mode === 'pick' ? 30000 : QTIME;
    st.deadline = Date.now() + st.qtime; st.phase = 'ask'; st.lastTick = null; st.tpause = 0; $('.timer')?.classList.remove('held'); $('.timer') && ($('.timer').onclick = holdTime); updateAnswered(); sync();
    const tf = $('#tf'), C = 2 * Math.PI * 52; tf.style.strokeDasharray = C;
    st.timer = setInterval(() => {
      if (!$('#tt')) return clearInterval(st.timer);
      if (st.tpause) return;   // v21: the coach stopped the clock to explain
      const left = Math.max(0, st.deadline - Date.now()); $('#tt').textContent = Math.ceil(left / 1000); tf.style.strokeDashoffset = C * (1 - left / st.qtime);
      if (left < 5500 && left > 0 && Math.ceil(left / 1000) !== st.lastTick) { st.lastTick = Math.ceil(left / 1000); SND.tick(); $('.timer').classList.add('hot'); }
      if (!left) reveal();
    }, 100);
  }
  // who already answered: every player's face, lit when his answer is in
  function updateAnswered() {
    const e = $('#ans'); if (!e) return; const ps = [...st.players.values()], n = ps.filter((p) => p.ans[st.qNo] != null).length;
    e.innerHTML = ps.length ? `<span class="afaces">${ps.slice(0, 24).map((p) => `<i class="af${p.ans[st.qNo] != null ? ' in' : ''}">${avatar(p)}</i>`).join('')}</span><span class="acount"><b>${n}</b>/${ps.length} ענו</span>` : '';
  }
  function reveal() {
    if (st.phase !== 'ask') return; clearInterval(st.timer); st.phase = 'rev'; SND.reveal(); view.classList.add('revealed');
    { const o = $('#opts'), ex = $('#ex'); if (o && ex && o.querySelector('.opt')) o.appendChild(ex); }   // the explanation sits under the answers, never on them
    const s = st.q, cnt = s.opts.map(() => 0), sc = s.sc ? SCENES[s.sc] : null;
    st.players.forEach((p) => {
      const a = p.ans[st.qNo]; if (!a) { p.streak = 0; return; }
      if (s.kind === 'pick') { let k = null, bd = 3.5; const all = [...sc.mates.map((m) => ['m' + m.n, m.p]), ...sc.opp.map((o, i) => ['o' + i, o])];
        all.forEach(([key, q]) => { const d = Math.hypot(q[0] - a.p[0], q[1] - a.p[1]); if (d < bd) { bd = d; k = key; } });
        // every teammate who is really hidden counts, not only the one the scene names
        const jj = TRI.judge(sc), hid = sc.mates.filter((m, i) => jj.opts[i].why === 'shadow').map((m) => 'm' + m.n);
        a.ok = k === sc.pick || hid.includes(k); }
      else if (s.kind === 'film' && s.mode === 'pick') a.ok = filmTapOk(s, MOMENTS[s.m], a.p);
      else if (s.kind === 'tap') { a.ok = FIX.tapOk(sc, sc.mover, a.p);
        if (!a.ok) { const j = TRI.judge({ car: sc.car, opp: sc.opp, mates: [...sc.mates, { n: sc.mover, p: a.p }] }); a.why = TRI.WHY[j.why] || 'אין משולש'; } }
      else if (s.kind === 'drag') { const moved = { car: sc.car, opp: sc.opp, mates: sc.mates.map((m) => { const x = a.mates.find((y) => String(y.n) === String(m.n)); return x ? { n: m.n, p: x.p } : m; }) };
        const j = TRI.judge(moved); a.ok = j.tri; a.scene = moved; if (!a.ok) a.why = TRI.WHY[j.why] || 'אין משולש'; }
      else if (s.write) a.ok = gradeText(s, a.txt);
      else { cnt[a.o] = (cnt[a.o] || 0) + 1; a.ok = st.rights.length ? st.rights.includes(a.o) : a.o === st.right; }
      if (a.ok) { p.streak++; a.pts = Math.round(500 + 500 * a.left / st.qtime) + Math.min(p.streak - 1, 3) * 100; p.score += a.pts; } else { p.streak = 0; a.pts = 0; }
    });
    if (s.kind === 'tap') return revealTap(s, sc);
    if (s.kind === 'drag') return revealDrag(s, sc);
    if (s.kind === 'pick') { $('.timer').classList.add('done'); return revealPick(s, sc); }
    if (s.kind === 'decide' && s.write) { $('.timer').classList.add('done'); return revealDecide(s); }
    const tot = Math.max(1, cnt.reduce((a, b) => a + b, 0));
    view.querySelectorAll('.opt').forEach((o, k) => { o.classList.add((st.rights.length ? st.rights.includes(k) : k === st.right) ? 'right' : 'wrong'); o.querySelector('.cnt').textContent = cnt[k]; o.querySelector('em').style.width = (100 * cnt[k] / tot) + '%'; });
    { const got = [...st.players.values()].filter((p) => p.ans[st.qNo] && p.ans[st.qNo].ok);   // only the ones who got it right, never who was wrong
      if (GS()) gsap.fromTo('.opt.right', { scale: 1 }, { scale: 1.07, duration: .18, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
      if (got.length) view.querySelectorAll('.opt.right').forEach((o) => o.insertAdjacentHTML('beforeend', `<span class="ofaces">${got.slice(0, 9).map((p, k) => `<i style="--k:${k}">${avatar(p)}</i>`).join('')}${got.length > 9 ? `<i class="more">+${got.length - 9}</i>` : ''}</span>`)); }
    $('.timer').classList.add('done');
    if (s.kind === 'film') return revealFilm(s);
    if (s.kind === 'decide') return revealDecide(s);
    if (s.kind === 'seen') { const ex = explain(s); $('#ex b').textContent = ex.h; $('#ex span').textContent = ex.s; $('#ex').classList.add('on', 'g'); return sync(); }
    st.pitch.show(SCENES[s.sc], 'answer', { pad: 5 });
    if (s.kind === 'where') { const k = Object.keys(SCENES[s.sc].spots)[st.right], sc = SCENES[s.sc];
      st.pitch.show({ cn: sc.cn, car: sc.car, mates: [...sc.mates, { n: sc.mover, p: sc.spots[k] }], opp: sc.opp }, 'answer', { pad: 5 }); }
    if (s.ans == null) ruleChip(s.kind === 'where' ? { car: sc.car, mates: [...sc.mates, { n: sc.mover, p: sc.spots[Object.keys(sc.spots)[st.right]] }], opp: sc.opp } : sc);
    const ex = explain(s); $('#ex b').textContent = ex.h; $('#ex span').textContent = ex.s; $('#ex').classList.add('on', s.ans != null || TRI.judge(SCENES[s.sc]).tri || s.kind === 'where' ? 'g' : 'r');
    sync();
    if (s.kind !== 'where' && !s.nofix) showFix(s);
  }
  // the rule that decided it, as a big badge on the pitch
  const RULE = TRI.RULE;
  function ruleChip(sc) {
    const j = TRI.judge(sc), r = RULE[j.why], b = $('.board'); if (!b) return;
    b.insertAdjacentHTML('beforeend', j.tri ? '<div class="rulechip ok"><b>✓</b>כל 4 הכללים</div>' : r ? `<div class="rulechip"><b>${r[0]}</b>${r[1]}</div>` : '');
  }
  // no triangle? show the smallest move that makes one, on the same picture
  async function showFix(q) {
    const sc = SCENES[q.sc], f = FIX.fix(sc), me = st.i; if (!f) return;
    await wait(2600); if (st.i !== me || st.phase !== 'rev' || st.pitch.orig) return;
    const steps = f.first ? [f.first, f] : [f]; let cur = sc;
    for (const m of steps) {
      cur = { car: cur.car, opp: cur.opp, mates: cur.mates.map((x) => (x.n === m.n ? { n: x.n, p: m.to } : x)) };
      st.pitch.ghost(m.from, m.to);
      st.pitch.show(cur, m === f ? 'answer' : 'shadows', { pad: 5, frameScene: { car: sc.car, opp: sc.opp, mates: [...sc.mates, ...cur.mates] }, keepGhost: true });
      await wait(900); if (st.i !== me) return;
    }
    $('#pw').classList.add('win'); SND.reveal();
    const e = $('#ex'); e.classList.remove('r'); e.classList.add('g', 'fix');
    $('#ex b').textContent = 'ככה זה הופך למשולש';
    $('#ex span').textContent = steps.map((m) => `${LESSON.R(m.n)} זז ${m.say}`).join(', ') + ' – עכשיו יש שתי מסירות פתוחות, בזווית.';
  }
  // tap station: everyone's spot on the pitch, the green area where it works, and the best spot
  function revealTap(q, sc) {
    const pts = [...st.players.values()].map((p) => ({ p, a: p.ans[st.qNo] })).filter((x) => x.a);
    const good = pts.filter((x) => x.a.ok).length;
    st.pitch.show(sc, 'shadows', { pad: 11 });
    st.pitch.zone((p) => FIX.tapOk(sc, sc.mover, p));
    pts.forEach(({ p, a }, k) => st.pitch.dot(a.p, a.ok, p.card ? p.card.n : p.num, k * 70));
    const b = FIX.bestSpot(sc, sc.mover);
    setTimeout(() => { if (st.phase !== 'rev') return; st.pitch.show({ car: sc.car, opp: sc.opp, mates: [...sc.mates, { n: sc.mover, p: b }] }, 'answer', { pad: 11, keepGhost: true }); }, 1400 + pts.length * 70);
    $('#tapres').innerHTML = pts.length ? `<b>${good}</b> מתוך ${pts.length} מצאו מקום טוב` : '';
    const ex = explain(q); $('#ex b').textContent = ex.h; $('#ex span').textContent = ex.s; $('#ex').classList.add('on', 'g');
    sync();
  }
  // drag station: every kid's solution on one pitch, then the fastest right one, with his face
  function revealDrag(q, sc) {
    const pts = [...st.players.values()].map((p) => ({ p, a: p.ans[st.qNo] })).filter((x) => x.a);
    const good = pts.filter((x) => x.a.ok);
    st.pitch.show(sc, 'shadows', { pad: 11 });
    pts.forEach(({ p, a }, k) => a.mates.forEach((m) => st.pitch.dot(m.p, a.ok, String(m.n), k * 60)));
    $('#tapres').innerHTML = pts.length ? `<b>${good.length}</b> מתוך ${pts.length} בנו משולש` : '';
    const best = good.sort((x, y) => y.a.left - x.a.left)[0], me = st.i;
    const ex = $('#ex'); ex.classList.add('on', 'g');
    $('#ex b').textContent = 'ירוק = בנו משולש · אדום = עוד לא'; $('#ex span').textContent = 'כל עיגול הוא מקום שמישהו בכיתה בחר.';
    sync();
    setTimeout(() => {
      if (st.i !== me || st.phase !== 'rev') return;
      const sol = best ? best.a.scene : (FIX.fix(sc) || {}).scene; if (!sol) return;
      sc.mates.forEach((m) => { const to = sol.mates.find((x) => x.n === m.n).p; if (Math.hypot(to[0] - m.p[0], to[1] - m.p[1]) > .5) st.pitch.ghost(m.p, to); });
      st.pitch.show(sol, 'answer', { pad: 11, frameScene: { car: sc.car, opp: sc.opp, mates: [...sc.mates, ...sol.mates] }, keepGhost: true });
      $('#pw').classList.add('win'); SND.reveal();
      if (best) { ex.classList.add('who'); ex.insertAdjacentHTML('afterbegin', `<div class="exav">${avatar(best.p)}</div>`); $('#ex b').textContent = `הכי מהר: ${best.p.name}`; $('#ex > span').textContent = 'שתי מסירות פתוחות, בזווית, ולא כולם בשורה.'; }
      else { $('#ex b').textContent = 'ככה בונים את המשולש'; $('#ex span').textContent = 'שתי מסירות פתוחות, בזווית, ולא כולם בשורה.'; }
    }, 1600 + pts.length * 60);
  }
  // a real moment: the marks on the freeze frame, why, then what really happened
  // broadcast-style telestration on our real frame: spotlight on the action, glowing floor rings, flowing pass lanes,
  // the opponent's "shadow" drawn as a dark cone, the triangle lit up, and the fix as an arrow to a ghost ring
  function marks(M) {
    const P = (o) => [o.x * 1600, o.y * 900], c = P(M.carrier), open = M.mates.filter((m) => m.role === 'open');
    const f = (v) => v.toFixed(1), d2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    // rings now; labels are collected and placed last, at constant size (the clip zooms by z) and never on top of each other
    const LB = [], Z = M._z || 1, k = 1.5 / Z;
    // the part of the 1600x900 frame that is on screen after the zoom
    const V = { x0: (Number.isFinite(M._ox) ? M._ox : .5) * 1600 * (1 - 1 / Z), y0: (Number.isFinite(M._oy) ? M._oy : .5) * 900 * (1 - 1 / Z) }; V.x1 = V.x0 + 1600 / Z; V.y1 = V.y0 + 900 / Z;
    const ring = (p, cls, r, delay, label) => { if (label) LB.push({ p, cls, r, delay, label });
      return `<g class="tring ${cls}" transform="translate(${f(p[0])},${f(p[1])})" style="--dl:${delay}ms">
        <ellipse class="tr-glow" rx="${r * 1.25}" ry="${r * .42}"/><ellipse class="tr-base" rx="${r}" ry="${r * .34}"/><ellipse class="tr-spin" rx="${r * 1.18}" ry="${r * .4}"/></g>`; };
    const labels = () => { const placed = [];
      return LB.sort((a, b) => a.p[1] - b.p[1]).map((L) => {
        const w = (L.label.length * 20 + 56) * k, hh = 52 * k, ghost = L.cls === 'ghost', base = L.p[1] + (ghost ? 1 : -1) * (L.r * .34 + 10);
        let cy = ghost ? base + 50 * k : base - 76 * k;
        const hit = (y) => placed.find((q) => Math.abs(q.x - L.p[0]) < (q.w + w) / 2 + 8 * k && Math.abs(q.y - y) < (q.h + hh) / 2 + 6 * k);
        let flip = ghost; if (!ghost && cy - hh / 2 < V.y0 + 8 * k) { flip = true; cy = L.p[1] + L.r * .34 + 10 + 50 * k; }
        for (let n = 0; n < 8 && hit(cy); n++) cy += (flip ? 1 : -1) * (hh + 8 * k);
        const lx = Math.min(V.x1 - w / 2 - 8 * k, Math.max(V.x0 + w / 2 + 8 * k, L.p[0]));
        placed.push({ x: lx, y: cy, w, h: hh });
        const tip = flip ? cy - hh / 2 : cy + hh / 2, base2 = flip ? L.p[1] + L.r * .34 + 10 : base;
        return `<g class="tring ${L.cls} lbl" style="--dl:${L.delay + 150}ms"><line class="tlead" x1="${f(L.p[0])}" y1="${f(base2)}" x2="${f(lx)}" y2="${f(tip)}" style="stroke-width:${f(3 * k)}"/>
          <g class="tchip" transform="translate(${f(lx)},${f(cy)}) scale(${k.toFixed(3)})"><rect x="${-(L.label.length * 10 + 28)}" y="-26" width="${L.label.length * 20 + 56}" height="52" rx="26"/><text y="10">${L.label}</text></g></g>`; }).join(''); };
    let defs = `<defs>
      <filter id="tglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
      <radialGradient id="tspot"><stop offset=".55" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <linearGradient id="ttri" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcf33" stop-opacity=".42"/><stop offset="1" stop-color="#ff7a1a" stop-opacity=".18"/></linearGradient>
      <marker id="tarrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#2fd27a"/></marker>
      <marker id="tarrowW" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker>
      <mask id="tmask"><rect width="1600" height="900" fill="#fff"/>${[M.carrier, ...M.mates, ...M.opps].map((o) => { const p = P(o); return `<ellipse cx="${f(p[0])}" cy="${f(p[1] - 40)}" rx="150" ry="130" fill="url(#tspot)"/>`; }).join('')}</mask></defs>`;
    let h = `<rect class="tdim" width="1600" height="900" mask="url(#tmask)"/>`;
    // the opponent's shadow: a dark cone behind him, as seen from the ball
    M.opps.forEach((o, i) => { const p = P(o), dx = p[0] - c[0], dy = p[1] - c[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, w = 34, far = 380;
      const a = [p[0] - uy * w * .6, p[1] + ux * w * .6], b = [p[0] + uy * w * .6, p[1] - ux * w * .6];
      const a2 = [p[0] + ux * far - uy * w * 2.6, p[1] + uy * far + ux * w * 2.6], b2 = [p[0] + ux * far + uy * w * 2.6, p[1] + uy * far - ux * w * 2.6];
      h += `<polygon class="tshadow" style="--dl:${200 + i * 150}ms" points="${[a, a2, b2, b].map((q) => q.map(f).join(',')).join(' ')}"/>`; });
    // the triangle
    if (M.tri && open.length >= 2) { const pts = [c, P(open[0]), P(open[1])], per = d2(pts[0], pts[1]) + d2(pts[1], pts[2]) + d2(pts[2], pts[0]);
      h += `<polygon class="ttri" points="${pts.map((q) => q.map(f).join(',')).join(' ')}" style="--L:${f(per)}"/>`; }
    // pass lanes: open ones flow toward the teammate, blocked ones stop with a big ✕
    M.mates.forEach((m, i) => { if (m.role === 'run') return; const p = P(m), L = d2(c, p), ok = m.role === 'open';
      const e = [c[0] + (p[0] - c[0]) * (1 - 50 / L), c[1] + (p[1] - c[1]) * (1 - 50 / L)];
      h += `<line class="tlane-glow ${ok ? 'ok' : 'no'}" x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(e[0])}" y2="${f(e[1])}" style="--dl:${500 + i * 350}ms"/>`;
      h += `<line class="tlane ${ok ? 'ok' : 'no'}" x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(e[0])}" y2="${f(e[1])}" style="--L:${f(L)};--dl:${500 + i * 350}ms" ${ok ? 'marker-end="url(#tarrow)"' : ''}/>`;
      if (!ok) { // the ✕ goes where the nearest opponent cuts this pass
        let mid = [(c[0] + p[0]) / 2, (c[1] + p[1]) / 2], best = 1e9;
        M.opps.forEach((o) => { const q = P(o), t = Math.max(.15, Math.min(.85, ((q[0] - c[0]) * (p[0] - c[0]) + (q[1] - c[1]) * (p[1] - c[1])) / (L * L))),
          on = [c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t], dd = d2(on, q); if (dd < best) { best = dd; mid = on; } });
        h += `<g class="tx" transform="translate(${f(mid[0])},${f(mid[1])})" style="--dl:${900 + i * 350}ms"><circle r="30"/><path d="M-12,-12L12,12M12,-12L-12,12"/></g>`; } });
    M.opps.forEach((o, i) => { h += ring(P(o), 'opp', 46, 300 + i * 120, ''); });
    const ROLE = { open: 'פתוח', shadow: 'בצל', marked: 'שמור', far: 'רחוק', close: 'צמוד', line: 'בקו', run: 'רץ – טוב!' };
    M.mates.forEach((m, i) => { const ok = m.role === 'open';
      h += ring(P(m), ok ? 'ok' : m.role === 'run' ? 'car' : 'no', 54, 700 + i * 350, (m.num ? m.num + ' · ' : '') + (ROLE[m.role] || 'חסום')); });
    h += ring(c, 'car', 62, 0, (M.carrier.num ? M.carrier.num + ' · ' : '') + 'הכדור');
    if (M.tri && open.length >= 2) { const q = P(open[0]), r = P(open[1]), cx = (c[0] + 2 * q[0] + 2 * r[0]) / 5, cy = (c[1] + 2 * q[1] + 2 * r[1]) / 5;
      h += `<g class="tbadge" transform="translate(${f(cx)},${f(cy)})"><rect x="-92" y="-30" width="184" height="60" rx="30"/><text y="13">משולש!</text></g>`; }
    if (!M.tri && M.fix_to) { const mv = M.mates.reduce((b, m) => (m.role === 'open' || m.role === 'run' ? b : !b || Math.hypot(m.x - M.fix_to.x, m.y - M.fix_to.y) < Math.hypot(b.x - M.fix_to.x, b.y - M.fix_to.y) ? m : b), null) || M.mates[0], a = P(mv), b = P(M.fix_to);
      const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * .25, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * .25;
      h += `<g class="tfix"><path d="M${f(a[0])},${f(a[1])} Q${f(mx)},${f(my)} ${f(b[0])},${f(b[1])}" marker-end="url(#tarrowW)"/>${ring(b, 'ghost', 54, 1800, 'לכאן!')}</g>`; }
    return defs + h + labels();
  }
  // v21 (coach): see "what really happened" again – one tap
  function againBtn(f, v, M) {
    if (f.querySelector('.again')) return;
    f.insertAdjacentHTML('beforeend', '<button class="again" type="button">↻ מה קרה באמת – שוב</button>');
    f.querySelector('.again').onclick = (e) => { e.stopPropagation(); f.classList.remove('frozen', 'marked'); f.classList.add('after');
      if (!v.src.endsWith(M.after)) v.src = M.after; v.currentTime = 0; v.play().catch(() => {}); };
  }
  async function revealFilm(q) {
    const M = MOMENTS[q.m], f = $('#film'), svg = f.querySelector('.fmk'), me = st.i;
    if (q.mode === 'pick') return revealFilmPick(q, M, f, svg);
    svg.innerHTML = marks({ ...M, _z: +f.style.getPropertyValue('--z') || 1, _ox: parseFloat(f.style.getPropertyValue('--ox')) / 100, _oy: parseFloat(f.style.getPropertyValue('--oy')) / 100 }); f.classList.add('marked');
    const RN = M.slow || M.rule === 'dribble' ? [4, '1–2 נגיעות'] : TRI.RULE[M.rule];
    f.querySelector('.rulechip')?.remove();
    if (M.rule) f.insertAdjacentHTML('beforeend', M.tri && !M.slow ? '<div class="rulechip ok"><b>✓</b>כל 4 הכללים</div>' : RN ? `<div class="rulechip"><b>${M.slow ? '!' : RN[0]}</b>${RN[1]}</div>` : '');
    const ex = $('#ex'); ex.classList.add('on', M.tri ? 'g' : 'r');
    $('#ex b').textContent = M.slow ? 'היה חבר פתוח – והוא כדרר' : M.tri ? 'יש משולש' : 'אין משולש'; $('#ex span').textContent = M.why + (M.fix ? ' ' + M.fix : '');
    sync();
    await wait(4200); if (st.i !== me || st.phase !== 'rev') return;
    // what really happened
    const v = f.querySelector('video'); f.classList.remove('marked', 'frozen'); f.classList.add('after');
    f.querySelector('.fcap').textContent = 'מה קרה באמת';
    v.src = M.after; v.onended = () => { if (st.i !== me) return; f.classList.add('frozen', 'marked'); $('#ex b').textContent = M.outcome === 'keep' ? 'שמרנו על הכדור' : 'איבדנו את הכדור'; $('#ex span').textContent = M.next; againBtn(f, v, M); };
    v.play().catch(() => {});
  }
  // taps on our real frame: right = close to a teammate of the asked kind
  // fix = the teammate who should move (the one the coach's fix arrow starts from)
  const fixMate = (M) => (M.fix_to ? M.mates.find((m) => m.role !== 'open') || null : null);
  const isWant = (q, m) => (q.want === 'hide' ? m.role === 'shadow' : q.want === 'fix' ? !['open', 'run'].includes(m.role) : m.role === 'open' || m.role === 'run');   // a teammate on an overlap run is a pass too
  function filmTapOk(q, M, p) {
    let best = null, bd = 1e9;
    M.mates.forEach((m) => { const d = Math.hypot((m.x - p[0]) * 16 / 9, m.y - p[1]); if (d < bd) { bd = d; best = m; } });
    return !!best && bd < .09 && isWant(q, best);
  }
  function revealFilmPick(q, M, f, svg) {
    const pts = [...st.players.values()].map((p) => ({ p, a: p.ans[st.qNo] })).filter((x) => x.a);
    const good = pts.filter((x) => x.a.ok).length;
    const dots = pts.map(({ p, a }, k) => `<g class="fdot ${a.ok ? 'ok' : 'no'}" transform="translate(${a.p[0] * 1600},${a.p[1] * 900})" style="--dl:${k * 60}ms"><circle r="16"/><text y="7">${(p.card ? p.card.n : p.num) || ''}</text></g>`).join('');
    svg.innerHTML = `<g class="fdots">${dots}</g>`; f.classList.add('marked');
    $('#tapres').innerHTML = pts.length ? `<b>${good}</b> מתוך ${pts.length} מצאו` : '';
    const me = st.i;
    setTimeout(() => { if (st.i !== me || st.phase !== 'rev') return; svg.innerHTML = marks(M) + `<g class="fdots dim">${dots}</g>`; SND.reveal();
      const ex = $('#ex'); ex.classList.add('on', 'g');
      const w = M.mates.filter((m) => isWant(q, m)), n = w.map((m) => m.num).filter(Boolean);
      $('#ex b').textContent = q.want === 'hide' ? `הנה הוא${n.length ? ' – ' + n.join(', ') : ''}: מאחורי היריב` : q.want === 'fix' ? `${n.length ? n[0] : 'הוא'} צריך לזוז – לאן שהחץ מראה` : `ירוק = פתוח${n.length ? ' (' + n.join(', ') + ')' : ''}`;
      $('#ex > span').textContent = q.want === 'fix' ? (M.fix || M.why) : M.why; }, 1500 + pts.length * 60);
    sync();
  }
  // tap the player on the drawn pitch
  function revealPick(q, sc) {
    const pts = [...st.players.values()].map((p) => ({ p, a: p.ans[st.qNo] })).filter((x) => x.a);
    const good = pts.filter((x) => x.a.ok).length;
    st.pitch.show(sc, 'plain', { pad: 8 });
    pts.forEach(({ p, a }, k) => st.pitch.dot(a.p, a.ok, (p.card ? p.card.n : p.num) || '', k * 60));
    $('#tapres').innerHTML = pts.length ? `<b>${good}</b> מתוך ${pts.length} מצאו` : '';
    const me = st.i;
    setTimeout(() => { if (st.i !== me || st.phase !== 'rev') return; st.pitch.show(sc, 'answer', { pad: 8, keepGhost: true }); SND.reveal();
      const ex = explain(q); $('#ex b').textContent = ex.h; $('#ex > span').textContent = ex.s; $('#ex').classList.add('on', 'r'); }, 1400 + pts.length * 60);
    sync();
  }
  // the lab: the coach drags players on the projector, the 4 rules light up live
  function renderLab(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s}</p></div>
      <div class="labwrap"><div class="board"><div class="pwrap" id="pw"></div></div>
      <aside class="labside"><div class="verdict" id="lv"></div><ul class="checks" id="lc"></ul><button class="ghostbtn" id="lr">מתחילים מחדש</button></aside></div>`;
    const base = SCENES[s.sc], pos = {}; const reset = () => base.mates.forEach((m) => (pos[m.n] = m.p.slice())); reset();
    const P = st.pitch = new Pitch($('#pw'), { noEdit: true });
    const cur = () => ({ car: base.car, opp: base.opp, mates: base.mates.map((m) => ({ n: m.n, p: pos[m.n] })) });
    const frame = { car: base.car, opp: base.opp, mates: [...base.mates, { p: [base.car[0] - 10, base.car[1] - 12] }, { p: [base.car[0] + 14, base.car[1] + 12] }] };
    const draw = () => {
      const sc = cur(), j = P.show(sc, 'answer', { pad: 2, frameScene: frame });
      base.mates.forEach((m) => P.nodes['m' + m.n]?.classList.add('drag'));
      const o = j.opts, ang = j.best ? j.best.ang : 0;
      const checks = [
        ['צא מהצל ומהשומר', o.every((x) => x.why !== 'shadow' && x.why !== 'marked')],
        ['לא צמוד, לא רחוק', o.every((x) => x.why !== 'close' && x.why !== 'far')],
        ['לא בקו ישר', !!j.best && ang >= TRI.R.MIN_ANG],
        ['לא כולם בשורה', !!j.best && !j.best.flat],
      ];
      $('#lc').innerHTML = checks.map(([t, ok]) => `<li class="${ok ? 'ok' : 'no'}"><i></i>${t}</li>`).join('');
      $('#lv').textContent = j.tri ? 'יש משולש!' : 'עוד לא משולש'; $('#lv').className = 'verdict ' + (j.tri ? 'ok' : 'no');
      if (j.tri && !st.labWon) { st.labWon = true; SND.reveal(); }
      if (!j.tri) st.labWon = false;
    };
    let hold = null;
    const pt = (e) => { const q = P.svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; const r = q.matrixTransform(P.svg.getScreenCTM().inverse()); return [r.x, r.y]; };
    P.svg.addEventListener('pointerdown', (e) => { const p = pt(e); let bd = 3.5; hold = null;
      base.mates.forEach((m) => { const d = Math.hypot(pos[m.n][0] - p[0], pos[m.n][1] - p[1]); if (d < bd) { bd = d; hold = m.n; } });
      if (hold != null) { P.svg.setPointerCapture(e.pointerId); P.nodes['m' + hold].classList.add('held'); } });
    P.svg.addEventListener('pointermove', (e) => { if (hold == null) return; const p = pt(e); pos[hold] = [Math.max(1, Math.min(59, p[0])), Math.max(1, Math.min(39, p[1]))];
      const n = P.nodes['m' + hold]; n.style.transition = 'none'; n.style.transform = `translate(${pos[hold][0]}px,${pos[hold][1]}px)`; });
    const up = () => { if (hold == null) return; const n = P.nodes['m' + hold]; n.style.transition = ''; n.classList.remove('held'); hold = null; draw(); };
    P.svg.addEventListener('pointerup', up); P.svg.addEventListener('pointercancel', up);
    $('#lr').onclick = () => { reset(); st.labWon = false; draw(); };
    draw();
  }
  // get up: a short activity in the room, with a big timer
  function renderAct(s) {
    view.innerHTML = `<div class="actwrap"><div class="acttxt"><div class="kick">${s.kick}</div><h1 class="mega">${s.h}</h1><p class="lead">${s.s}</p>
      <ol class="actsteps">${s.steps.map((x, k) => `<li style="--d:${300 + k * 160}ms"><b>${k + 1}</b><span>${x}</span></li>`).join('')}</ol></div>
      <div class="acttimer"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="tb"/><circle cx="100" cy="100" r="88" class="tf" id="atf"/></svg><b id="att">${s.secs}</b><button class="ghostbtn" id="ago">מתחילים ▶</button></div></div>`;
    const C = 2 * Math.PI * 88, tf = $('#atf'); tf.style.strokeDasharray = C; tf.style.strokeDashoffset = 0;
    $('#ago').onclick = () => { const t0 = Date.now(), T = s.secs * 1000; $('#ago').remove(); SND.go(); clearInterval(st.timer);
      st.timer = setInterval(() => { const left = Math.max(0, T - (Date.now() - t0)); $('#att').textContent = Math.ceil(left / 1000); tf.style.strokeDashoffset = C * (1 - left / T);
        if (!left) { clearInterval(st.timer); SND.reveal(); $('#att').textContent = '✓'; } }, 200); };
  }
  function renderRank() {
    const top = ranked().slice(0, 5);
    view.className = 'view v-rank';
    view.innerHTML = `<div class="kick">אחרי שאלה ${st.qNo}</div><h2>הטבלה</h2>${battle()}<ol class="rank" id="rk"></ol>`;
    const ol = $('#rk');
    top.forEach((p, k) => { const li = document.createElement('li'); li.style.setProperty('--d', k * 90 + 'ms');
      const a = p.ans[st.qNo];
      li.innerHTML = `<span class="pos">${k + 1}</span>${avatar(p)}<span class="pn"></span><span class="gain" dir="ltr">${a && a.ok ? '+' + a.pts : ''}</span><b class="ps">${p.score}</b>`;
      li.querySelector('.pn').textContent = (p.num ? p.num + ' · ' : '') + p.name; ol.appendChild(li);
      if (GS() && a && a.ok) { const b = li.querySelector('.ps'), o = { v: p.score - a.pts }; b.textContent = o.v; gsap.to(o, { v: p.score, duration: 1.1, delay: .4 + k * .09, ease: 'power2.out', onUpdate: () => (b.textContent = Math.round(o.v)) }); } });
  }

  // red team vs white team: average points, so a team with one kid more isn't ahead just for that
  function teams() {
    const t = { r: [], w: [] }; st.players.forEach((p) => t[p.team] && t[p.team].push(p.score));
    const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
    return { r: avg(t.r), w: avg(t.w), nr: t.r.length, nw: t.w.length };
  }
  function battle() {
    const t = teams(); if (!t.nr || !t.nw) return '';
    const k = t.r + t.w ? t.r / (t.r + t.w) : .5;
    return `<div class="battle" style="--k:${k.toFixed(3)}"><div class="bt r"><b>האדומים</b><span>${t.r}</span></div><div class="bbar"><i></i></div><div class="bt w"><span>${t.w}</span><b>הלבנים</b></div></div>`;
  }
  function renderRules(s) {
    const ic = {
      angle: '<line x1="20" y1="70" x2="62" y2="22"/><line x1="20" y1="70" x2="90" y2="62"/><path d="M38 50 A26 26 0 0 1 46 67" class="arc"/><circle cx="20" cy="70" r="7" class="b"/><circle cx="62" cy="22" r="7"/><circle cx="90" cy="62" r="7"/>',
      depth: '<line x1="10" y1="20" x2="100" y2="20" class="g"/><line x1="10" y1="70" x2="100" y2="70" class="g"/><circle cx="30" cy="45" r="7" class="b"/><circle cx="75" cy="20" r="7"/><circle cx="55" cy="70" r="7"/>',
      shadow: '<polygon points="55,40 100,22 100,58" class="s"/><circle cx="15" cy="40" r="7" class="b"/><circle cx="55" cy="40" r="7" class="o"/><circle cx="85" cy="40" r="7" class="dim"/><path d="M85 40 L85 14" class="mv"/><circle cx="85" cy="12" r="7"/>',
      dist: '<circle cx="18" cy="45" r="7" class="b"/><circle cx="92" cy="45" r="7"/><line x1="28" y1="45" x2="82" y2="45" class="g"/><text x="55" y="34">8–15 צעדים</text>',
      look: '<circle cx="30" cy="50" r="9" class="b"/><path d="M38 44 Q60 20 92 26" class="mv"/><path d="M38 52 Q62 70 92 66" class="mv"/><circle cx="92" cy="26" r="7"/><circle cx="92" cy="66" r="7" class="o"/>',
      body: '<circle cx="40" cy="45" r="9" class="b"/><path d="M40 45 L84 22 M40 45 L84 68" class="g"/><path d="M14 45 L30 45" class="mv"/><circle cx="84" cy="22" r="7"/><circle cx="84" cy="68" r="7"/>',
      first: '<circle cx="22" cy="58" r="8" class="b"/><path d="M30 56 Q55 40 70 40" class="mv"/><circle cx="74" cy="40" r="5"/><path d="M80 38 L100 22" class="g"/>',
      two: '<text x="55" y="58" style="font-size:44px">1·2</text>',
    };
    view.innerHTML = `<div class="kick">${s.kick}</div><h2>${s.title || '4 כללים'}</h2><div class="rgrid">${s.items.map((r, k) => `<div class="rc" style="--d:${k * 120}ms"><div class="rk">${r.k}</div><svg viewBox="0 0 110 90" class="ri">${ic[r.ic]}</svg><h3>${r.h}</h3><p>${r.s}</p></div>`).join('')}</div>${s.note ? `<p class="rnote">${s.note}</p>` : ''}`;
  }

  // after the pass the triangle moves with the ball
  function renderMove(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s}</p></div><div class="board"><div class="pwrap" id="pw"></div><div class="tagx on" id="mt"></div></div>`;
    const P = st.pitch = new Pitch($('#pw'), { full: false, noEdit: true });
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
  // "like the big teams": the same triangle, played slow (4 touches) and fast (1–2 touches). An illustration, not real footage.
  const PRO = {
    fast: [
      { pos: { 4: [12, 20], 6: [20, 13], 8: [17, 28], 11: [31, 8], 9: [39, 25] }, opp: [[17, 20], [27, 16], [33, 27]], b: 4, s: [6, 8] },
      { pos: { 4: [15, 23], 6: [20, 13], 8: [26, 22], 11: [29, 7], 9: [39, 23] }, opp: [[18, 17], [27, 17], [35, 26]], b: 6, s: [11, 8] },
      { pos: { 4: [17, 25], 6: [22, 12], 8: [26, 22], 11: [33, 12], 9: [37, 29] }, opp: [[22, 16], [31, 21], [37, 24]], b: 8, s: [11, 9] },
      { pos: { 4: [20, 26], 6: [26, 10], 8: [29, 21], 11: [33, 12], 9: [43, 21] }, opp: [[29, 15], [31, 19], [39, 23]], b: 11, s: [9, 6] },
    ],
    slowOpp: [[[17, 20], [27, 16], [33, 27]], [[15, 20], [22, 16], [28, 25]], [[14, 20.5], [18, 16.5], [18, 25]], [[13.4, 20.4], [16, 16.6], [14.6, 24]]],
  };
  function renderPro(s) {
    view.innerHTML = `<div class="prowrap"><div class="head"><h2>${s.h}</h2><p class="lead">${s.s}</p>
        <div class="probtns"><button class="ghostbtn" id="pslow">▶ לאט: 4 נגיעות</button><button class="ghostbtn hot" id="pfast">▶ מהר: 1–2 נגיעות</button></div>
        <div class="prostats"><div><b id="ptouch">0</b><span>נגיעות</span></div><div><b id="ppass">0</b><span>מסירות</span></div><div><b id="psec">0.0</b><span>שניות</span></div></div>
        <p class="pronote">המחשה של סגנון המשחק – לא צילום אמיתי</p></div>
      <div class="board"><div class="pwrap" id="pw"></div><div class="tagx on" id="ptag"></div></div></div>`;
    const P = st.pitch = new Pitch($('#pw'), { full: false, noEdit: true }), NS = 'http://www.w3.org/2000/svg', me = st.i;
    let run = 0, t0 = 0, clock;
    const mk = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent.appendChild(e); return e; };
    const ball = mk('circle', { class: 'proball', r: .55 }, P.svg);
    const put = (p) => { ball.setAttribute('cx', p[0] + .9); ball.setAttribute('cy', p[1] + .8); };
    const tag = (t, cls = '') => { const e = $('#ptag'); if (e) { e.textContent = t; e.className = 'tagx on ' + cls; } };
    const stat = (k, v) => { const e = $('#' + k); if (e) e.textContent = v; };
    // draw: players, the ball carrier's two lanes and the triangle (judged by the same rules as everything else)
    function draw(pos, opp, b, sup, judge = true) {
      P.show({ car: [-60, -60], mates: [], opp, extra: Object.entries(pos).map(([n, p]) => ({ n, p })) }, 'plain', { frameScene: { car: [9, 5], mates: [{ p: [61, 35] }], opp: [] }, pad: 0 });
      const sc = { car: pos[b], mates: sup.map((n) => ({ n, p: pos[n] })), opp }, j = TRI.judge(sc);
      if (!judge) return j;
      if (j.tri) mk('polygon', { class: 'tri', points: [pos[b], pos[sup[0]], pos[sup[1]]].map((p) => p.join(',')).join(' ') }, P.under);
      sc.mates.forEach((m, i) => { const d = Math.hypot(m.p[0] - pos[b][0], m.p[1] - pos[b][1]);
        mk('line', { class: 'lane ' + (j.opts[i].ok ? 'ok' : 'no'), x1: pos[b][0], y1: pos[b][1], x2: m.p[0], y2: m.p[1], style: `--L:${d.toFixed(2)}` }, P.mid); });
      return j;
    }
    const alive = (r) => st.i === me && run === r;
    const tickClock = () => { clearInterval(clock); t0 = performance.now(); clock = setInterval(() => { if (st.i !== me) return clearInterval(clock); stat('psec', ((performance.now() - t0) / 1000).toFixed(1)); }, 100); };
    async function fast() {
      const r = ++run; let touches = 0, passes = 0; stat('ptouch', 0); stat('ppass', 0); tickClock(); tag('1–2 נגיעות: מקבל – מוסר – זז', 'g');
      for (let k = 0; k < PRO.fast.length; k++) {
        const f = PRO.fast[k]; draw(f.pos, f.opp, f.b, f.s); put(f.pos[f.b]);
        stat('ptouch', touches += k ? 2 : 1); await wait(k ? 1100 : 1500); if (!alive(r)) return;
        const nx = PRO.fast[k + 1], to = nx ? f.pos[nx.b] : [60, 20];
        ball.style.opacity = 0; await P.pass(f.pos[f.b], to, nx ? 520 : 650); ball.style.opacity = 1; if (!alive(r)) return;
        stat('ppass', ++passes); if (nx) put(to);
      }
      clearInterval(clock); put([59.3, 19.2]); tag('⚽ עברנו את כל הלחץ – משולש אחרי משולש', 'g'); SND.reveal();
    }
    async function slow() {
      const r = ++run, f = PRO.fast[0]; stat('ptouch', 0); stat('ppass', 0); tickClock(); tag('יש משולש… אבל הוא מחזיק את הכדור');
      for (let k = 0; k < PRO.slowOpp.length; k++) {
        const p4 = [12 + k * .5, 20 + (k % 2 ? .6 : 0)], pos = { ...f.pos, 4: p4 };
        const j = draw(pos, PRO.slowOpp[k], 4, [6, 8]); put(p4); stat('ptouch', k + 1); SND.tick();
        if (k === 2) tag(j.open ? 'עוד נגיעה… המסירות נסגרות' : 'שתי המסירות נסגרו', 'r');
        await wait(1100); if (!alive(r)) return;
      }
      clearInterval(clock); await P.pass([13.5, 20.6], [13.4, 20.4], 300); put([13.6, 19.8]); ball.classList.add('lost');
      tag('איבדנו את הכדור – הוא חיכה יותר מדי', 'r');
    }
    $('#pfast').onclick = () => { ball.classList.remove('lost'); fast(); };
    $('#pslow').onclick = () => { ball.classList.remove('lost'); slow(); };
    // first time on the slide: slow, then fast
    (async () => { draw(PRO.fast[0].pos, PRO.fast[0].opp, 4, [6, 8]); put(PRO.fast[0].pos[4]); await wait(1200); if (st.i !== me) return;
      await slow(); await wait(1800); if (st.i !== me || run !== 1) return; ball.classList.remove('lost'); fast(); })();
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // our 3-2-3
  function renderShape(s) {
    view.innerHTML = `<div class="head"><div class="kick">${s.kick}</div><h2>${s.h}</h2><p class="lead">${s.s}</p></div><div class="board"><div class="pwrap" id="pw"></div></div>`;
    const P = new Pitch($('#pw'), { full: true, noEdit: true });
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
    const t = teams(), tw = t.nr && t.nw ? (t.r === t.w ? 'תיקו בין הקבוצות!' : `הקבוצה המנצחת: ${t.r > t.w ? 'האדומים' : 'הלבנים'}`) : '';
    view.innerHTML = `<div class="kick">סיום</div><h2>המנצחים</h2>${tw ? `<div class="tw ${t.r > t.w ? 'r' : 'w'}">${tw}<small>${t.r} · ${t.w}</small></div>` : ''}<div class="pod" id="pod"></div><div class="rest" id="rest"></div>`;
    const order = [1, 0, 2];
    order.forEach((k) => { const p = r[k]; if (!p) return; const c = document.createElement('div'); c.className = 'pc p' + (k + 1); c.style.setProperty('--d', (k === 0 ? 1600 : k === 1 ? 900 : 300) + 'ms');
      c.innerHTML = `${p.card ? `<img class="hero" src="${p.card.img}" alt="">` : ''}<div class="who"><b class="pn"></b><span>${p.score}</span></div><div class="stand">${k + 1}</div>`; c.querySelector('.pn').textContent = p.name; $('#pod').appendChild(c); });
    r.slice(3, 12).forEach((p, k) => { const e = document.createElement('span'); e.textContent = `${k + 4}. ${p.name} · ${p.score}`; $('#rest').appendChild(e); });
    setTimeout(() => SND.reveal(), 1700);
  }

  // the triangle map: every real moment where it happened on the pitch; tap a dot to play it as a question
  const ZONES = { buildup: 'בילדאפ מהשוער', defense: 'הגנה', middle: 'מרכז', wing: 'אגף', attack: 'התקפה' };
  // v16: the four ideas as one chain – each one needs the next. on = the step this part of the lesson is about (-1 = all, 4 = recap)
  // v17: how many answers were right, per step of the chain (1–4), for these players
  function linkScore(ps) {
    const R = [[0, 0], [0, 0], [0, 0], [0, 0]]; let n = 0;
    L.forEach((x) => { if (x.t !== 'q' || x.fromMap) return; n++;
      ps.forEach((p) => { const a = p.ans[n]; if (!a) return; const r = R[(x.link || 1) - 1]; r[1]++; if (a.ok) r[0]++; }); });
    return R;
  }
  function renderChain(s) {
    const C = window.CHAIN || [];
    view.innerHTML = `<div class="chw"><div class="head"><div class="kick"></div><h2></h2><p class="lead"></p></div>
      <ol class="chain">${C.map((c, k) => `<li class="${s.on === k ? 'on' : s.on === 4 || s.on === -1 ? 'all' : k < s.on ? 'past' : 'next'}" style="--d:${250 + k * 260}ms"><span class="cn2">${k + 1}</span><b></b><small></small></li>${k < C.length - 1 ? `<li class="arr" style="--d:${380 + k * 260}ms" aria-hidden="true"><svg viewBox="0 0 60 24"><path d="M58 12H6M16 3L5 12l11 9"/></svg><em>${k === 0 ? 'צריך' : k === 1 ? 'צריך' : 'ואז'}</em></li>` : ''}`).join('')}</ol></div>`;
    view.querySelector('.kick').textContent = s.kick || ''; view.querySelector('h2').textContent = s.h || ''; view.querySelector('.lead').textContent = s.s || '';
    view.querySelectorAll('.chain li:not(.arr)').forEach((li, k) => { li.querySelector('b').textContent = C[k].h; li.querySelector('small').textContent = C[k].s; });
    if (s.on >= 0 && s.on < 4) SND.lock();
    // the end of the lesson: how the team did on each step – what we already know, and what to train next
    if (s.on === 4 && st.players.size) {
      const R = linkScore([...st.players.values()]), pc = R.map(([a, b]) => (b ? Math.round(100 * a / b) : null));
      const known = pc.filter((x) => x != null); if (!known.length) return;
      const low = pc.indexOf(Math.min(...known));
      view.querySelectorAll('.chain li:not(.arr)').forEach((li, k) => { if (pc[k] == null) return;
        li.insertAdjacentHTML('beforeend', `<span class="lpct${k === low ? ' low' : ''}"><i style="--w:${pc[k]}%"></i><em>${pc[k]}%</em></span>`); });
      view.querySelector('.chw').insertAdjacentHTML('beforeend', `<p class="lnext">באימון הבא מתרכזים ב: <b>${(window.CHAIN || [])[low]?.h || ''}</b></p>`);
    }
  }
  function renderMap(s) {
    const all = Object.entries(MOMENTS).filter(([, M]) => M.pos), games = [...new Set(all.map(([, M]) => M.game))];
    const main = games.includes('חולון') ? 'חולון' : games[0];
    st.mapGame = st.mapGame || main;
    view.innerHTML = `<div class="mapw"><div class="head"><h2>${s.h}</h2><p class="lead">${s.s}</p>
        <div class="mchips">${[...games, 'הכל'].map((g) => `<button class="ghostbtn${g === st.mapGame ? ' on' : ''}" data-g="${g}">${g}</button>`).join('')}</div>
        <div class="mscore" id="msc"></div><div class="mzones" id="mz"></div><p class="pronote">נוגעים בנקודה כדי לראות את הרגע</p></div>
      <div class="board"><div class="pwrap" id="pw"></div><div class="mdir">→ אנחנו תוקפים</div></div></div>`;
    const P = new Pitch($('#pw'), { full: true, noEdit: true }); P.show({ car: [-60, -60], mates: [], opp: [] }, 'plain'); P.frame(null);
    const NS = 'http://www.w3.org/2000/svg', layer = document.createElementNS(NS, 'g'); layer.setAttribute('class', 'mdots'); P.svg.appendChild(layer);
    const draw = () => {
      const ms = all.filter(([, M]) => st.mapGame === 'הכל' || M.game === st.mapGame);
      layer.innerHTML = '';
      ms.forEach(([id, M], k) => {
        // pos.x: 0 = our goal line → 1 = theirs (we attack to the right on this pitch); pos.y: left → right touchline
        const x = 2 + M.pos.x * 56, y = 2 + M.pos.y * 36, cls = M.slow ? 'slow' : M.tri ? 'ok' : 'no';
        const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'md ' + cls); g.style.transform = `translate(${x}px,${y}px)`; g.style.setProperty('--dl', k * 70 + 'ms');
        g.innerHTML = `<circle r="3.2" class="halo"/><circle r="2"/><text y=".75">${M.slow ? '!' : M.tri ? '✓' : '✕'}</text>`;
        g.onclick = () => playMoment(id); layer.appendChild(g);
      });
      const made = ms.filter(([, M]) => M.tri).length;
      $('#msc').innerHTML = `<b>${made}</b><span>מתוך ${ms.length} רגעים יצרנו משולש</span>`;
      $('#mz').innerHTML = Object.entries(ZONES).map(([z, name]) => { const zs = ms.filter(([, M]) => M.zone === z); if (!zs.length) return '';
        const ok = zs.filter(([, M]) => M.tri && !M.slow).length, sl = zs.filter(([, M]) => M.slow).length;
        return `<div><span>${name}</span><i><em class="ok" style="width:${100 * ok / zs.length}%"></em><em class="slow" style="width:${100 * sl / zs.length}%"></em></i><b>${ok + sl}/${zs.length}</b></div>`; }).join('');
    };
    view.querySelectorAll('.mchips button').forEach((b) => (b.onclick = () => { st.mapGame = b.dataset.g; view.querySelectorAll('.mchips button').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    draw();
  }
  // play one moment from the map as a question, then come back to the map
  function playMoment(id) {
    // map questions get their own numbers (1000+), so the lesson's question numbers and the kids' answers never clash
    const q = LESSON.oneQ(id); q.fromMap = true; q.uid = 1000 + (st.mapN = (st.mapN || 0) + 1); q.back = st.i;
    L.splice(st.i + 1, 0, q); go(st.i + 1);
  }
  // the end: a "full time" card, so everyone knows the lesson is over
  function renderEnd() {
    const ps = [...st.players.values()], qs = L.filter((x) => x.t === 'q').length;
    let right = 0, tri = 0; ps.forEach((p) => Object.values(p.ans).forEach((a) => { if (a && a.ok) right++; if (a && a.ok && a.scene) tri++; }));
    const t = teams(), r = ranked().slice(0, 3);
    view.innerHTML = `<div class="endw">
      <div class="endtop"><img src="media/LOGO.png" alt=""><div><small>הפועל באר שבע · שיעור וידאו</small><b>${LESSON.ADULT ? 'סיום המפגש' : 'סיום השיעור'}</b></div><span class="ft">FULL TIME</span></div>
      <h1 class="endh">המשולשים שלנו</h1>
      <div class="endstats">
        <div style="--d:500ms"><b>${qs}</b><span>שאלות</span></div>
        <div style="--d:650ms"><b>${ps.length ? right : '–'}</b><span>תשובות נכונות</span></div>
        <div style="--d:800ms"><b>${ps.length || '–'}</b><span>שחקנים</span></div>
        ${t.nr && t.nw ? `<div style="--d:950ms" class="${t.r >= t.w ? 'r' : 'w'}"><b>${t.r === t.w ? 'תיקו' : t.r > t.w ? 'האדומים' : 'הלבנים'}</b><span>הקבוצה המנצחת</span></div>` : ''}
      </div>
      ${r.length ? `<div class="endtop3">${r.map((p, k) => `<div style="--d:${1100 + k * 150}ms">${p.card ? `<img src="${p.card.img}" alt="">` : `<i>${p.num || ''}</i>`}<b></b><span>${k + 1}</span></div>`).join('')}</div>` : ''}
      <p class="endmsg">נתראה באימון: <em>1–2 נגיעות, מסירה, וזזים לבנות משולש חדש</em></p>
      <canvas class="confetti" id="conf"></canvas></div>`;
    view.querySelectorAll('.endtop3 b').forEach((b, k) => { b.textContent = r[k].name; });
    SND.reveal(); confetti($('#conf'));
  }
  function confetti(cv) {
    const W = cv.width = 1920, H = cv.height = 1080, c = cv.getContext('2d'), me = st.i, t0 = performance.now();
    const P = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: -Math.random() * H * .6, v: 3 + Math.random() * 4, w: 8 + Math.random() * 10, r: Math.random() * 6, s: (Math.random() - .5) * .2, c: ['#e3202c', '#ffffff', '#ff5a63', '#ffcf33'][Math.random() * 4 | 0] }));
    const step = (now) => { if (st.i !== me) return; c.clearRect(0, 0, W, H);
      P.forEach((p) => { p.y += p.v; p.x += Math.sin((now + p.r * 400) / 500) * 1.2; p.r += p.s; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); c.restore(); });
      if (now - t0 < 5000) requestAnimationFrame(step); else c.clearRect(0, 0, W, H); };
    requestAnimationFrame(step);
  }
  function renderMission(s) {
    view.innerHTML = `<div class="msn"><div class="ttl"><h1 class="mega">${s.h}</h1><p class="lead">${s.s}</p>
      <div class="cues">${s.cue.map((c, k) => `<span style="--d:${300 + k * 150}ms">${c}</span>`).join('')}</div></div><div class="board"><div class="pwrap" id="pw"></div></div></div>`;
    const P = new Pitch($('#pw')); P.show(SCENES[s.sc || 'good'], 'answer', { pad: 6 });
  }

  // ---------- the coach moves players on any drawn pitch (not while the kids are answering) ----------
  Pitch.canEdit = () => st.phase !== 'ask' && st.phase !== 'film';
  Pitch.onEdit = (P, sc) => {
    const j = P.show(sc, 'answer', { noFrame: true, edit: true }); P.svg.classList.add('edited');
    const b = P.host.closest('.board'); if (!b) return;
    let c = b.querySelector('.livechip'); if (!c) { c = document.createElement('div'); c.className = 'livechip'; b.appendChild(c); }
    const r = TRI.RULE[j.why];
    c.className = 'livechip on ' + (j.tri ? 'ok' : 'no');
    c.innerHTML = `<b>${j.tri ? 'יש משולש!' : 'אין משולש'}</b><span>${j.tri ? 'שתי מסירות פתוחות, בזווית' : (r ? r[1] + ' · ' : '') + (TRI.WHY[j.why] || '')}</span><button title="חזרה לתמונה המקורית">↺</button>`;
    c.querySelector('button').onclick = (e) => { e.stopPropagation(); const o = P.resetEdit(); c.remove(); if (o) { P.show(o, 'answer', { noFrame: true }); } };
    if (j.tri) SND.lock();
  };

  // ---------- keys (also a presentation clicker) ----------
  addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowRight', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 's' || e.key === 'S' || e.key === 'ד') { st.clipSound = !st.clipSound; const v = $('.clipb video'); if (v) v.muted = !st.clipSound; }
    else if ((e.key === 'p' || e.key === 'P' || e.key === 'פ') && $('#film.tele') && st.tele) st.tele.toggle();
    else if ((e.key === 't' || e.key === 'T' || e.key === 'א') && st.phase === 'ask') holdTime();
    else if (e.key === 'f' || e.key === 'כ') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  });
  $('#nav-next').onclick = next; $('#nav-prev').onclick = prev;
  $('#nav-fs').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  $('#joinchip').onclick = () => { $('#qrpop').classList.toggle('on'); if (st.url && window.qrcode) { const q = qrcode(0, 'M'); q.addData(st.url); q.make(); $('#qrpop .q').innerHTML = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); $('#qrpop b').textContent = st.code; } };
  view.addEventListener('click', (e) => { if (e.target.closest('.opt,.qrcard')) return; });
  go(0);
  window.__st = st; window.__go = goNow; window.__goSting = go;
})();
