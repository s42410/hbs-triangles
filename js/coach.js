// v15 · tools for the coach on the projector computer (keys only, nothing new for the kids to see unless pressed)
//   lesson clock in the top bar (counts from the first slide after the lobby; red after 35 minutes)
//   G — slide map: jump to any slide (when time is short)
//   R — team summary: how the team did on each question (no names – it is on the big screen)
//   ? — the keys
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const L = () => (window.LESSON ? LESSON.L : []);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

  // ---------- lesson clock ----------
  const clock = document.createElement('div'); clock.className = 'lclock'; clock.title = 'זמן השיעור (לחיצה מסתירה)';
  clock.innerHTML = '<i></i><b>0:00</b><small>/ 40</small>';
  let t0 = null, hidden = false;
  clock.onclick = (e) => { e.stopPropagation(); hidden = !hidden; clock.classList.toggle('dim', hidden); };
  const mmss = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  setInterval(() => {
    const st = window.__st; if (!st) return;
    if (t0 == null && st.i > 0) t0 = Date.now();
    if (!clock.isConnected) { const h = $('.hud'); if (h) h.insertBefore(clock, $('#joinchip')); }
    const ms = t0 == null ? 0 : Date.now() - t0;
    clock.querySelector('b').textContent = mmss(ms);
    clock.classList.toggle('late', ms > 35 * 60000);
    clock.classList.toggle('over', ms > 40 * 60000);
  }, 1000);

  // ---------- what happened in each question (recorded live) ----------
  const Q = new Map();   // qNo → { h, i }
  setInterval(() => { const st = window.__st; if (st && st.q && st.qNo && (st.phase === 'ask' || st.phase === 'rev' || st.phase === 'film')) Q.set(st.qNo, { h: strip(st.q.h), i: st.i }); }, 400);

  // ---------- overlay ----------
  let ov = null;
  function close() { if (ov) { ov.remove(); ov = null; } }
  function open(cls, html) {
    close(); ov = document.createElement('div'); ov.className = 'cov ' + cls; ov.innerHTML = `<div class="cbox">${html}<button class="cx" title="סגירה (Esc)">✕</button></div>`;
    ov.onclick = (e) => { if (e.target === ov || e.target.closest('.cx')) close(); };
    $('#app').appendChild(ov); return ov;
  }

  function label(s) {
    if (s.t === 'q') return strip(s.h) || 'שאלה';
    return strip(s.h || s.kick || s.title || '') || ({ lobby: 'מסך הכניסה', title: 'פתיחה', podium: 'הפודיום', end: 'סיום', map: 'מפת הרגעים', story: 'סיפור', rules: 'כללים' }[s.t] || s.t);
  }
  const KIND = { lobby: 'כניסה', title: 'פתיחה', chapter: 'פרק', idea: 'רעיון', rules: 'כללים', clip: 'וידאו', q: 'שאלה', story: 'סיפור', podium: 'פודיום', mission: 'משימה', map: 'מפה', end: 'סיום' };
  function slideMap() {
    const st = window.__st, cur = st ? st.i : 0;
    let qn = 0;
    const rows = L().map((s, i) => { if (s.t === 'q') qn++;
      const tag = s.t === 'q' ? `שאלה ${qn}` : KIND[s.t] || s.t;
      return `<button class="crow${s.t === 'chapter' ? ' ch' : ''}${i === cur ? ' on' : ''}${i < cur ? ' done' : ''}" data-i="${i}"><span class="ct">${esc(tag)}</span><span class="cl">${esc(label(s))}</span></button>`; }).join('');
    const o = open('cmap', `<h3>קפיצה לשקף</h3><p class="csub">לוחצים על שקף כדי לעבור אליו. G סוגר.</p><div class="cgrid">${rows}</div>`);
    o.querySelectorAll('.crow').forEach((b) => (b.onclick = () => { close(); (window.__goSting || window.__go)(+b.dataset.i, 0); }));
    o.querySelector('.crow.on')?.scrollIntoView({ block: 'center' });
  }

  function summary() {
    const st = window.__st; const ps = st ? [...st.players.values()] : [];
    const rows = [...Q.entries()].sort((a, b) => a[0] - b[0]).map(([n, q]) => {
      const ans = ps.filter((p) => p.ans && p.ans[n]); const ok = ans.filter((p) => p.ans[n].ok).length;
      const pct = ans.length ? Math.round(100 * ok / ans.length) : null;
      return { n, q, ans: ans.length, ok, pct };
    });
    const done = rows.filter((r) => r.pct != null);
    const avg = done.length ? Math.round(done.reduce((a, r) => a + r.pct, 0) / done.length) : null;
    const hard = [...done].sort((a, b) => a.pct - b.pct).slice(0, 3).filter((r) => r.pct < 60);
    const body = rows.length ? rows.map((r) => `<div class="srow2${r.pct != null && r.pct < 50 ? ' low' : ''}"><span class="sn">${r.n}</span><span class="sh2">${esc(r.q.h)}</span>
        <span class="sbar"><i style="width:${r.pct ?? 0}%"></i></span><span class="sp">${r.pct == null ? '—' : r.pct + '%'}</span><span class="sa">${r.ok}/${r.ans}</span></div>`).join('')
      : '<p class="csub">עוד לא היו שאלות.</p>';
    open('csum', `<h3>איך הקבוצה הלכה</h3><p class="csub">${ps.length} שחקנים · ${done.length} שאלות${avg != null ? ` · ממוצע <b>${avg}%</b> תשובות נכונות` : ''}</p>
      ${hard.length ? `<div class="shard"><b>כדאי לחזור על:</b> ${hard.map((r) => `שאלה ${r.n} (${r.pct}%)`).join(' · ')}</div>` : ''}
      <div class="slist">${body}</div>`);
  }

  // v16: video library – every edited clip (marks burned in), by the four ideas; plays here from this computer
  const LIB = [
    [1, 'המשולש', [['_YHbGjCNobQ', 'ארגנטינה 2006 · 24 מסירות'], ['city_46passes', 'מנצ׳סטר סיטי · 46 מסירות'], ['city_bernardo26', 'מנצ׳סטר סיטי · 26 מסירות'], ['gjYI_ntJ6o0', 'מנצ׳סטר סיטי · 26 מסירות (ארוך)'], ['city_gundogan44', 'מנצ׳סטר סיטי · בצל, משולש, גול של גונדואן']]],
    [2, 'תנועה בלי כדור', [['01FnjjddySU', 'הפועל באר שבע · קיר של מליקסון'], ['arg_cambiasso', 'ארגנטינה · קמביאסו וקרספו'], ['barca_villagoal', 'ברצלונה · ויאה רץ מאחור'], ['barca_xavigoal', 'ברצלונה · צ׳אבי רץ לשטח'], ['barca_pedrogoal', 'ברצלונה · פדרו לקורה הרחוקה'], ['9iBTHM5JaMw', 'ארסנל · הגול של וילשייר'], ['_kQJuXktHWY', 'הפועל באר שבע · הגול של ברדה']]],
    [3, 'מסתכלים לפני שמקבלים', [['0c53c6F7TBo', 'הפועל באר שבע · מרים את הראש – ומוסר']]],
    [4, 'כמה שפחות נגיעות', [['u_tgTPmKIKI', 'הפועל באר שבע · מתקפה מהירה'], ['barca_onetwo', 'ברצלונה · 1–2 במרכז הצפוף'], ['hbs_melikson_beitar', 'הפועל באר שבע · נגיעה, נגיעה, גול']]],
  ];
  function library() {
    open('cvid', `<h3>ספריית הסרטונים</h3><p class="csub">כל הסרטונים ערוכים עם הסימונים. לוחצים – והסרטון על המסך.</p>
      ${LIB.map(([n, h, list]) => `<div class="lgrp"><div class="lgh"><b>${n}</b>${esc(h)}</div><div class="lgrid">${list.map(([id, t]) =>
        `<button class="lcard" data-id="${id}"><img alt="" src="media/pro/edit/${id}.jpg"><span>${esc(t)}</span></button>`).join('')}</div></div>`).join('')}
      <div class="lplay" hidden><video playsinline controls></video><button class="lx" title="סגור">✕</button></div>`);
    const box = ov.querySelector('.cbox'), pl = box.querySelector('.lplay'), pv = pl.querySelector('video');
    box.querySelectorAll(".lcard img").forEach((v) => (v.onerror = () => v.closest('.lcard').remove()));
    box.querySelectorAll('.lcard').forEach((b) => (b.onclick = () => { pv.src = `media/pro/edit/${b.dataset.id}.mp4`; pv.muted = true; pl.hidden = false; pv.play().catch(() => {}); }));
    pl.querySelector('.lx').onclick = () => { pv.pause(); pl.hidden = true; };
  }
  function help() {
    const K = [['← / רווח', 'הבא'], ['→', 'אחורה'], ['F', 'מסך מלא'], ['G', 'קפיצה לשקף'], ['R', 'איך הקבוצה הלכה'], ['M', 'מוזיקה פועלת/כבויה'], ['− / +', 'עוצמת המוזיקה'], ['N', 'שיר הבא'], ['S', 'קול של קטע וידאו'], ['3', 'האצטדיון ברקע פועל/כבוי'], ['L', 'אצטדיון תלת-ממד חי (כבד יותר) / חזרה לסרטון'], ['V', 'ספריית הסרטונים'], ['A', 'ילדים ⇄ בוגרים (מתחיל מההתחלה)'], ['?', 'המסך הזה']];
    open('chelp', `<h3>מקשים</h3><div class="ckeys">${K.map(([k, t]) => `<kbd>${esc(k)}</kbd><span>${esc(t)}</span>`).join('')}</div>`);
  }

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    const k = e.key;
    if (k === 'Escape' && ov) { e.preventDefault(); return close(); }
    if (k === 'g' || k === 'G' || k === 'ע') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('cmap') ? close() : slideMap(); }
    if (k === 'r' || k === 'R' || k === 'ר') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('csum') ? close() : summary(); }
    if (k === 'v' || k === 'V' || k === 'ה') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('cvid') ? close() : library(); }
    // A = switch the lesson between kids and adults (reloads at the start; phones stay connected by rejoin)
    if (k === 'a' || k === 'A' || k === 'ש') { e.preventDefault(); e.stopImmediatePropagation();
      const nx = (window.LESSON && LESSON.ADULT) ? 'kids' : 'adult';
      if (!confirm(nx === 'adult' ? 'לעבור לגרסת הבוגרים? השיעור יתחיל מההתחלה.' : 'לחזור לגרסת הילדים? השיעור יתחיל מההתחלה.')) return;
      try { localStorage.setItem('tri-level', nx); } catch (er) {} return location.reload(); }
    if (k === '?' || k === 'h' || k === 'H' || k === 'י') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('chelp') ? close() : help(); }
    // while a coach panel is open, the slide keys don't move the lesson behind it
    if (ov && ['ArrowLeft', 'ArrowRight', ' ', 'Enter', 'PageDown', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); if (k === 'Enter') close(); }
  }, true);
  window.COACH = { slideMap, summary, help, library, close };
})();
