/* Phone: join with a name and shirt number. If they match a player of the squad, his card (photo, name,
   position) opens on this phone only, and goes to the projector. Then everyone answers on his own phone. */
(() => {
  const $ = (s) => document.querySelector(s);
  const scr = $('#screen'), SH = ['tri', 'dia', 'cir', 'sq'];
  const qs = new URLSearchParams(location.search);
  const me = JSON.parse(localStorage.getItem('tri_me') || '{}');
  if (!me.pid) { me.pid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('tri_me', JSON.stringify(me)); }
  let g = null, last = null, myQ = null, card = null;
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const save = () => localStorage.setItem('tri_me', JSON.stringify(me));

  // ---------- the player's card: locked with shirt number + one of his names (same rule as players_private/lock.mjs) ----------
  const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const canon = (w) => [...w].filter((c) => c >= 'א' && c <= 'ת').map((c) => FIN[c] || c).filter((c) => c !== 'ו' && c !== 'י').join('');
  const ub = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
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
            return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: ub(f.iv) }, ck, ub(f.data))));
          } catch (e) { /* not this one */ }
        }
      }
    } catch (e) {}
    return null;
  }

  function joinForm() {
    scr.className = 'ph-join';
    scr.innerHTML = `<h1>נכנסים לשיעור</h1>
      <label>קוד מהמסך<input id="c" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"></label>
      <label>השם שלי<input id="n" maxlength="14" autocomplete="given-name" placeholder="למשל: הלל"></label>
      <label>מספר חולצה<input id="u" inputmode="numeric" maxlength="2" placeholder="10"></label>
      <button id="go" class="big">יאללה ←</button><p class="err" id="err"></p>`;
    $('#c').value = qs.get('c') || me.code || ''; $('#n').value = me.name || ''; $('#u').value = me.num || '';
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

  // "scanning…" while the card opens
  async function identify() {
    scr.className = 'ph-scan';
    scr.innerHTML = `<div class="scanbox"><i></i></div><h2>מזהה שחקן…</h2><p></p>`;
    scr.querySelector('p').textContent = `#${me.num} · ${me.name}`;
    const [c] = await Promise.all([unlock(me.num, me.name), new Promise((r) => setTimeout(r, 1400))]);
    card = c;
    if (card) vib([30, 50, 30]);
  }

  // the home screen on the phone: my character, until the coach starts
  function home(h) {
    scr.className = 'ph-home' + (card ? '' : ' nocard');
    scr.innerHTML = card
      ? `<div class="hc"><span class="hc-num"></span><img alt=""><div class="hc-txt"><h2></h2><div class="hc-meta"><b></b><span></span></div></div></div><p class="hc-wait"></p>`
      : `<div class="badge"><b></b></div><h2></h2><p class="hc-wait"></p>`;
    if (card) {
      scr.querySelector('.hc-num').textContent = card.n; scr.querySelector('img').src = card.img;
      scr.querySelector('h2').textContent = card.name; scr.querySelector('.hc-meta b').textContent = '#' + card.n;
      scr.querySelector('.hc-meta span').textContent = card.pos || 'הפועל באר שבע';
    } else { scr.querySelector('.badge b').textContent = me.num || '★'; scr.querySelector('h2').textContent = me.name; }
    scr.querySelector('.hc-wait').textContent = h;
  }

  function start() {
    wait('מתחבר למסך…', 'רגע אחד');
    g = new NET.Guest(me.code, onMsg, (s, why) => {
      $('#dot').className = 'dot ' + (s === 'open' ? 'on' : 'off');
      if (s === 'open') { g.send({ t: 'join', pid: me.pid, name: me.name, num: me.num }); if (card) g.send({ t: 'card', card }); }
      if (s === 'error' && why === 'peer-unavailable' && !last) wait('לא מוצא את המסך', 'בדקו את הקוד – ממשיך לנסות…', true);
    });
  }
  function wait(h, s, back) {
    scr.className = 'ph-wait';
    scr.innerHTML = `<div class="pulse"></div><h2></h2><p></p>${back ? '<button class="ghost" id="bk">שינוי קוד / שם</button>' : ''}`;
    scr.querySelector('h2').textContent = h; scr.querySelector('p').textContent = s;
    if (back) $('#bk').onclick = () => { delete me.code; save(); location.href = location.pathname; };
  }

  function onMsg(m) {
    last = m;
    if (m.ph === 'lobby') { if (!scr.className.startsWith('ph-home')) { home(card ? 'אתה על המסך! מחכים שהמאמן יתחיל' : 'אתם בפנים! מחכים שהמאמן יתחיל'); vib(30); } return; }
    if (m.ph === 'watch') return home('מסתכלים על המסך');
    if (m.ph === 'ask') return ask(m);
    if (m.ph === 'rev') return rev(m);
    if (m.ph === 'rank') { scr.className = 'ph-rank'; scr.innerHTML = `${card ? '<img class="me-av" alt="">' : ''}<div class="place">מקום <b>${+m.rank || '-'}</b><small> מתוך ${+m.n}</small></div><div class="pts">${+m.score} נקודות</div>`;
      if (card) scr.querySelector('.me-av').src = card.img; }
  }
  function ask(m) {
    if (myQ === m.q && scr.className.includes('ph-ask')) return;
    myQ = m.q;
    scr.className = 'ph-ask' + (m.kind === 'tap' ? ' tap' : '');
    scr.innerHTML = `<div class="pq"><span>שאלה ${+m.q}/${+m.n}</span><h2></h2></div><div class="mini" id="mini"></div><div class="pans" id="pa"></div><div class="tbar"><i id="tb"></i></div>`;
    scr.querySelector('h2').textContent = m.h;
    const P = window.SCENES && SCENES[m.sc] ? new Pitch($('#mini')) : null;
    if (P) P.show(SCENES[m.sc], 'plain', { pad: m.kind === 'tap' ? 9 : 3 });
    if (m.kind === 'tap' && P) tapAsk(m, P);
    else m.opts.forEach((o, k) => { const b = document.createElement('button'); b.className = 'pa ' + SH[k]; b.innerHTML = '<i class="sh"></i><span></span>'; b.querySelector('span').textContent = o;
      b.onclick = () => { if (scr.querySelector('.pa.sel')) return; b.classList.add('sel'); scr.classList.add('locked'); vib(25); g.send({ t: 'ans', o: k }); };
      $('#pa').appendChild(b); });
    if (m.mine != null && m.kind !== 'tap') { $('#pa').children[m.mine]?.classList.add('sel'); scr.classList.add('locked'); }
    const tb = $('#tb'), T = Math.max(0, m.left); tb.style.transition = 'none'; tb.style.width = (100 * T / 20000) + '%';
    requestAnimationFrame(() => requestAnimationFrame(() => { tb.style.transition = `width ${T}ms linear`; tb.style.width = '0%'; }));
  }
  // tap station: touch the pitch where the player should stand, then confirm
  function tapAsk(m, P) {
    const svg = P.svg, NS = 'http://www.w3.org/2000/svg';
    const mk = document.createElementNS(NS, 'g'); mk.setAttribute('class', 'pl mate mark'); mk.style.display = 'none';
    mk.innerHTML = `<circle class="body" r="1.15"/><text class="num" y=".42">${+m.mover || ''}</text>`; P.top.appendChild(mk);
    const btn = document.createElement('button'); btn.className = 'big tapgo'; btn.disabled = true; btn.textContent = 'לוחצים על המגרש';
    $('#pa').appendChild(btn);
    let at = Array.isArray(m.mine) ? m.mine : null;
    const put = (p) => { at = p; mk.style.display = ''; mk.style.transform = `translate(${p[0]}px,${p[1]}px)`; btn.disabled = false; btn.textContent = `זה המקום של ${+m.mover} ✓`; };
    if (at) { put(at); btn.disabled = true; btn.textContent = 'נשלח ✓'; scr.classList.add('locked'); return; }
    svg.addEventListener('pointerdown', (e) => {
      if (scr.classList.contains('locked')) return;
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const q = pt.matrixTransform(svg.getScreenCTM().inverse()); put([+q.x.toFixed(1), +q.y.toFixed(1)]); vib(10);
    });
    btn.onclick = () => { if (!at || scr.classList.contains('locked')) return; scr.classList.add('locked'); btn.disabled = true; btn.textContent = 'נשלח ✓'; vib(25); g.send({ t: 'ans', x: at[0], y: at[1] }); };
  }
  function rev(m) {
    scr.className = 'ph-rev ' + (m.ok === true ? 'ok' : m.ok === false ? 'no' : 'none');
    scr.innerHTML = `<div class="big-ic">${m.ok === true ? '✓' : m.ok === false ? '✕' : '…'}</div><h2>${m.ok === true ? 'נכון!' : m.ok === false ? 'לא הפעם' : 'לא ענית'}</h2>
      ${m.ok ? `<div class="gain" dir="ltr">+${+m.pts}</div>` : ''}<p class="rt"></p><div class="me">מקום ${+m.rank} · ${+m.score} נקודות</div>`;
    scr.querySelector('.rt').textContent = m.right;
    vib(m.ok ? [40, 60, 40] : 120);
  }

  if (qs.get('c') && me.name && me.num && me.code === qs.get('c')) identify().then(start); else joinForm();
})();
