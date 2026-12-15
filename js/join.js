/* Phone: join with a name and shirt number, then answer on your own phone. */
(() => {
  const $ = (s) => document.querySelector(s);
  const scr = $('#screen'), SH = ['tri', 'dia', 'cir', 'sq'];
  const qs = new URLSearchParams(location.search);
  const me = JSON.parse(localStorage.getItem('tri_me') || '{}');
  if (!me.pid) { me.pid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('tri_me', JSON.stringify(me)); }
  let g = null, last = null, myQ = null;
  const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  function joinForm() {
    scr.className = 'ph-join';
    scr.innerHTML = `<h1>נכנסים לשיעור</h1>
      <label>קוד מהמסך<input id="c" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234"></label>
      <label>השם שלי<input id="n" maxlength="14" autocomplete="given-name" placeholder="למשל: הלל"></label>
      <label>מספר חולצה<input id="u" inputmode="numeric" maxlength="2" placeholder="10"></label>
      <button id="go" class="big">יאללה ←</button><p class="err" id="err"></p>`;
    $('#c').value = qs.get('c') || me.code || ''; $('#n').value = me.name || ''; $('#u').value = me.num || '';
    if (!$('#c').value) $('#c').focus(); else if (!$('#n').value) $('#n').focus();
    $('#go').onclick = () => {
      const code = $('#c').value.replace(/\D/g, ''), name = $('#n').value.trim(), num = $('#u').value.replace(/\D/g, '');
      if (code.length !== 4) return ($('#err').textContent = 'הקוד הוא 4 ספרות – הוא כתוב על המסך');
      if (!name) return ($('#err').textContent = 'כתבו את השם');
      Object.assign(me, { code, name, num }); localStorage.setItem('tri_me', JSON.stringify(me));
      start();
    };
  }
  function start() {
    wait('מתחבר למסך…', 'רגע אחד');
    g = new NET.Guest(me.code, onMsg, (s, why) => {
      $('#dot').className = 'dot ' + (s === 'open' ? 'on' : 'off');
      if (s === 'open') g.send({ t: 'join', pid: me.pid, name: me.name, num: me.num });
      if (s === 'error' && why === 'peer-unavailable' && !last) wait('לא מוצא את המסך', 'בדקו את הקוד – ממשיך לנסות…', true);
    });
  }
  function wait(h, s, back) {
    scr.className = 'ph-wait';
    scr.innerHTML = `<div class="pulse"></div><h2></h2><p></p>${back ? '<button class="ghost" id="bk">שינוי קוד / שם</button>' : ''}`;
    scr.querySelector('h2').textContent = h; scr.querySelector('p').textContent = s;
    if (back) $('#bk').onclick = () => location.reload();
  }

  function onMsg(m) {
    last = m;
    if (m.ph === 'lobby') { scr.className = 'ph-wait'; scr.innerHTML = `<div class="badge"><b></b></div><h2></h2><p>אתם בפנים! מסתכלים על המסך.</p>`;
      scr.querySelector('.badge b').textContent = me.num || '★'; scr.querySelector('h2').textContent = me.name; vib(30); return; }
    if (m.ph === 'watch') return wait(m.h, 'מסתכלים על המסך');
    if (m.ph === 'ask') return ask(m);
    if (m.ph === 'rev') return rev(m);
    if (m.ph === 'rank') { scr.className = 'ph-rank'; scr.innerHTML = `<div class="place">מקום <b>${+m.rank || '-'}</b><small> מתוך ${+m.n}</small></div><div class="pts">${+m.score} נקודות</div>`; }
  }
  function ask(m) {
    if (myQ === m.q && scr.className.includes('ph-ask') && m.mine == null) return;
    myQ = m.q;
    scr.className = 'ph-ask';
    scr.innerHTML = `<div class="pq"><span>שאלה ${+m.q}/${+m.n}</span><h2></h2></div><div class="mini" id="mini"></div><div class="pans" id="pa"></div><div class="tbar"><i id="tb"></i></div>`;
    scr.querySelector('h2').textContent = m.h;
    if (window.SCENES && SCENES[m.sc]) new Pitch($('#mini')).show(SCENES[m.sc], 'plain', { pad: 3 });
    m.opts.forEach((o, k) => { const b = document.createElement('button'); b.className = 'pa ' + SH[k]; b.innerHTML = '<i class="sh"></i><span></span>'; b.querySelector('span').textContent = o;
      b.onclick = () => { if (scr.querySelector('.pa.sel')) return; b.classList.add('sel'); scr.classList.add('locked'); vib(25); g.send({ t: 'ans', o: k }); };
      $('#pa').appendChild(b); });
    if (m.mine != null) { $('#pa').children[m.mine]?.classList.add('sel'); scr.classList.add('locked'); }
    const tb = $('#tb'), T = Math.max(0, m.left); tb.style.transition = 'none'; tb.style.width = (100 * T / 20000) + '%';
    requestAnimationFrame(() => requestAnimationFrame(() => { tb.style.transition = `width ${T}ms linear`; tb.style.width = '0%'; }));
  }
  function rev(m) {
    scr.className = 'ph-rev ' + (m.ok === true ? 'ok' : m.ok === false ? 'no' : 'none');
    scr.innerHTML = `<div class="big-ic">${m.ok === true ? '✓' : m.ok === false ? '✕' : '…'}</div><h2>${m.ok === true ? 'נכון!' : m.ok === false ? 'לא הפעם' : 'לא ענית'}</h2>
      ${m.ok ? `<div class="gain" dir="ltr">+${+m.pts}</div>` : ''}<p class="rt"></p><div class="me">מקום ${+m.rank} · ${+m.score} נקודות</div>`;
    scr.querySelector('.rt').textContent = 'התשובה: ' + m.right;
    vib(m.ok ? [40, 60, 40] : 120);
  }

  if (qs.get('c') && me.name && me.code === qs.get('c')) start(); else joinForm();
})();
