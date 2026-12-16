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

  function help() {
    const K = [['← / רווח', 'הבא'], ['→', 'אחורה'], ['F', 'מסך מלא'], ['G', 'קפיצה לשקף'], ['R', 'איך הקבוצה הלכה'], ['M', 'מוזיקה פועלת/כבויה'], ['− / +', 'עוצמת המוזיקה'], ['N', 'שיר הבא'], ['S', 'קול של קטע וידאו'], ['3', 'תלת-ממד פועל/כבוי (למחשב איטי)'], ['?', 'המסך הזה']];
    open('chelp', `<h3>מקשים</h3><div class="ckeys">${K.map(([k, t]) => `<kbd>${esc(k)}</kbd><span>${esc(t)}</span>`).join('')}</div>`);
  }

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    const k = e.key;
    if (k === 'Escape' && ov) { e.preventDefault(); return close(); }
    if (k === 'g' || k === 'G' || k === 'ע') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('cmap') ? close() : slideMap(); }
    if (k === 'r' || k === 'R' || k === 'ר') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('csum') ? close() : summary(); }
    if (k === '?' || k === 'h' || k === 'H' || k === 'י') { e.preventDefault(); e.stopImmediatePropagation(); return ov && ov.classList.contains('chelp') ? close() : help(); }
    // while a coach panel is open, the slide keys don't move the lesson behind it
    if (ov && ['ArrowLeft', 'ArrowRight', ' ', 'Enter', 'PageDown', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); if (k === 'Enter') close(); }
  }, true);
  window.COACH = { slideMap, summary, help, close };
})();
