/* v19–v20 · the coach's video tools on a clip: pause, step back/forward, scrub, slow motion, sound on/off,
   draw on the picture (pen, arrow, circle, colours, undo, clear), and focus: a spotlight on a player, zoom into an area,
   name buttons for the players the edit already found (EDIT_MARKS), and a big "what would you do?" card for the room.
   Drawing pauses the clip; play wipes the drawing.
   TELE.attach(filmEl, video, { sound(on), marks: [{a,b,who:[[name,x,y]]}], zoomEl, onPlay() }) – filmEl is the box around the video. */
(function (root) {
  const COLORS = ['#ffcf33', '#ff3b47', '#ffffff', '#5ad1ff'];
  const TOOLS = [['pen', 'עט', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>'], ['arrow', 'חץ', '<path d="M4 20L18 6M10 6h8v8"/>'], ['ring', 'עיגול', '<ellipse cx="12" cy="13" rx="9" ry="5"/>'],
    ['spot', 'זרקור על שחקן', '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'],
    ['zoom', 'זום – גוררים מלבן', '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6M7 10h6M10 7v6"/>']];
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function attach(film, v, opt = {}) {
    film.classList.add('tele');
    const cv = document.createElement('canvas'); cv.className = 'tcanvas'; film.appendChild(cv);
    const chips = document.createElement('div'); chips.className = 'tchips'; film.appendChild(chips);
    const ask = document.createElement('div'); ask.className = 'task'; ask.innerHTML = '<b>מה הייתם עושים עכשיו?</b><span>למי מוסרים? לאן זזים? חושבים 5 שניות…</span><i></i>'; film.appendChild(ask);
    const bar = document.createElement('div'); bar.className = 'tbar';
    bar.innerHTML = `
      <button class="tb tplay" title="עצירה / המשך (P)">${ic('<path class="i-pause" d="M7 5h3v14H7zM14 5h3v14h-3z"/><path class="i-play" d="M7 5l12 7-12 7z"/>')}</button>
      <button class="tb tback" title="3 שניות אחורה">${ic('<path d="M11 6L5 12l6 6M19 6l-6 6 6 6"/>')}</button>
      <button class="tb tfwd" title="3 שניות קדימה">${ic('<path d="M13 6l6 6-6 6M5 6l6 6-6 6"/>')}</button>
      <div class="tseek"><i></i><b></b></div>
      <button class="tb tslow" title="הילוך איטי">½×</button>
      <button class="tb tsnd" title="קול הקריין (S)">${ic('<path d="M4 9h4l5-4v14l-5-4H4z"/><path class="i-on" d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/><path class="i-off" d="M16 9l5 6M21 9l-5 6"/>')}</button>
      <button class="tb tq" title="מה הייתם עושים?">?</button>
      <span class="tsep"></span>
      ${TOOLS.map(([k, t, d]) => `<button class="tb ttool" data-t="${k}" title="${t}">${ic(d)}</button>`).join('')}
      <button class="tb tunzoom" title="בלי זום" hidden>1×</button>
      ${COLORS.map((c, i) => `<button class="tcol${i ? '' : ' on'}" data-c="${c}" style="--c:${c}" title="צבע"></button>`).join('')}
      <button class="tb tundo" title="בטל סימון">${ic('<path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-3"/>')}</button>
      <button class="tb tclear" title="נקה הכל">${ic('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>')}</button>`;
    film.appendChild(bar);
    const $ = (s) => bar.querySelector(s), ctx = cv.getContext('2d'), zEl = opt.zoomEl || v;
    let tool = null, color = COLORS[0], shapes = [], cur = null, zoom = null;
    const fit = () => { cv.width = film.clientWidth * 2; cv.height = film.clientHeight * 2; paint(); };
    new ResizeObserver(fit).observe(film);
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    // where the picture really is inside the box (object-fit: contain leaves bars), in canvas pixels
    const pic = () => { const W = cv.width, H = cv.height, va = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9;
      return W / H > va ? { x: (W - H * va) / 2, y: 0, w: H * va, h: H } : { x: 0, y: (H - W / va) / 2, w: W, h: W / va }; };
    // a point of the picture (0..1) -> canvas pixels, through the current zoom
    const P = (x, y) => { const r = pic(); let px = r.x + x * r.w, py = r.y + y * r.h; if (zoom) { px = zoom.k * (px - zoom.cx) + cv.width / 2; py = zoom.k * (py - zoom.cy) + cv.height / 2; } return [px, py]; };
    function paint() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      const W = cv.width / 400;
      const spots = shapes.filter((s) => s.t === 'spot').concat(cur && cur.t === 'spot' ? [cur] : []);
      if (spots.length) {   // the room goes dark, the player stays lit
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cv.width, cv.height);
        spots.forEach((s) => { const [a, b] = [s.p[0], s.p[s.p.length - 1]], r = Math.max(W * 30, Math.hypot(b[0] - a[0], b[1] - a[1])); ctx.moveTo(a[0] + r, a[1]); ctx.ellipse(a[0], a[1], r, r * 1.25, 0, 0, Math.PI * 2, true); });
        ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fill('evenodd');
        spots.forEach((s) => { const [a, b] = [s.p[0], s.p[s.p.length - 1]], r = Math.max(W * 30, Math.hypot(b[0] - a[0], b[1] - a[1])); ctx.beginPath(); ctx.ellipse(a[0], a[1], r, r * 1.25, 0, 0, Math.PI * 2); ctx.strokeStyle = s.c; ctx.lineWidth = W * 1.6; ctx.stroke(); });
        ctx.restore();
      }
      for (const s of [...shapes, ...(cur ? [cur] : [])]) {
        if (s.t === 'spot') continue;
        ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = W * 2.2; ctx.lineCap = ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = W * 3;
        const [a, b] = [s.p[0], s.p[s.p.length - 1]];
        ctx.beginPath();
        if (s.t === 'pen') { s.p.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke(); }
        else if (s.t === 'ring') { ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(4, Math.abs(b[0] - a[0]) / 2), Math.max(3, Math.abs(b[1] - a[1]) / 2), 0, 0, Math.PI * 2); ctx.stroke(); }
        else if (s.t === 'arrow') {
          ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = W * 11;
          ctx.beginPath(); ctx.moveTo(...b); ctx.lineTo(b[0] - h * Math.cos(ang - .45), b[1] - h * Math.sin(ang - .45)); ctx.lineTo(b[0] - h * Math.cos(ang + .45), b[1] - h * Math.sin(ang + .45)); ctx.closePath(); ctx.fill();
        } else if (s.t === 'zoom') { ctx.setLineDash([W * 6, W * 4]); ctx.lineWidth = W * 1.5; ctx.strokeStyle = '#fff'; ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.setLineDash([]); }
      }
      ctx.shadowBlur = 0;
    }
    // zoom: the picture is scaled so the chosen rectangle fills the box (works on top of the clip's own zoom)
    function applyZoom() {
      if (!zoom) { zEl.style.translate = ''; zEl.style.scale = ''; $('.tunzoom').hidden = true; return; }
      // all in the box's own CSS pixels (the stage itself is scaled to the screen, so no screen pixels here).
      // translate/scale (CSS properties) act around the element's transform-origin O, before its own transform:
      // new = O + t + k·(old − O); we want new = k·(old − c) + C  =>  t = (k−1)·O − k·c + C
      const s = film.offsetWidth / cv.width, [ox, oy] = getComputedStyle(zEl).transformOrigin.split(' ').map(parseFloat);
      const k = zoom.k, O = [zEl.offsetLeft + ox, zEl.offsetTop + oy], c = [zoom.cx * s, zoom.cy * s], C = [film.offsetWidth / 2, film.offsetHeight / 2];
      zEl.style.translate = `${(k - 1) * O[0] - k * c[0] + C[0]}px ${(k - 1) * O[1] - k * c[1] + C[1]}px`; zEl.style.scale = String(k);
      $('.tunzoom').hidden = false; film.classList.add('zoomed');
    }
    const unzoom = () => { zoom = null; applyZoom(); film.classList.remove('zoomed'); paint(); };
    const sync = () => { film.classList.toggle('paused', v.paused); film.classList.toggle('drawing', !!tool); film.classList.toggle('muted', v.muted); showChips(); };
    const play = () => { shapes = []; cur = null; paint(); setTool(null); hideAsk(); if (opt.onPlay) opt.onPlay(); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); sync(); }); };
    const toggle = () => (v.paused ? play() : v.pause());
    function setTool(t) { tool = t; bar.querySelectorAll('.ttool').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); if (t) v.pause(); sync(); }
    // the players this freeze names: one tap = spotlight on him
    function showChips() {
      const M = (opt.marks || []).find((m) => v.paused && v.currentTime >= m.a - .05 && v.currentTime <= m.b + .05);
      chips.innerHTML = M && M.who.length ? `<small>זרקור על:</small>${M.who.map(([n], i) => `<button data-i="${i}">${esc(/^\d+$/.test(n) ? '#' + n : n)}</button>`).join('')}` : '';
      chips.classList.toggle('on', !!chips.innerHTML);
      chips.querySelectorAll('button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [, x, y] = M.who[+b.dataset.i], [px, py] = P(x, y), r = cv.width * .07;
        shapes = shapes.filter((s) => s.t !== 'spot'); shapes.push({ t: 'spot', c: color, p: [[px, py], [px + r, py]] }); paint();
        chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
    }
    // the "what would you do?" card: pauses, shows for the room, a 5-second ring, then stays until the next click
    let askT = 0;
    const hideAsk = () => { clearTimeout(askT); ask.classList.remove('on', 'go'); };
    const showAsk = () => { v.pause(); ask.classList.remove('go'); void ask.offsetWidth; ask.classList.add('on', 'go'); clearTimeout(askT); };
    ask.addEventListener('pointerdown', (e) => { e.stopPropagation(); hideAsk(); });
    // drawing
    cv.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!tool) return toggle();   // no tool: a click on the picture pauses / plays
      cv.setPointerCapture(e.pointerId); cur = { t: tool, c: color, p: [pt(e)] };
    });
    cv.addEventListener('pointermove', (e) => { if (!cur) return; if (cur.t === 'pen') cur.p.push(pt(e)); else cur.p[1] = pt(e); paint(); });
    const end = () => {
      if (!cur) return; const c = cur; cur = null;
      if (c.t === 'zoom') { const [a, b] = [c.p[0], c.p[1] || c.p[0]], w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
        if (w > 20 && h > 12) { const k0 = zoom ? zoom.k : 1, k = Math.min(4, Math.max(1.2, Math.min(cv.width / w, cv.height / h)) * k0);
          // the rectangle's centre in picture-canvas pixels (undo the current zoom first)
          let cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (zoom) { cx = (cx - cv.width / 2) / zoom.k + zoom.cx; cy = (cy - cv.height / 2) / zoom.k + zoom.cy; }
          zoom = { k, cx, cy }; shapes = []; applyZoom(); }
        setTool(null); paint(); return; }
      if (c.t === 'spot' && c.p.length === 1) c.p.push([c.p[0][0] + cv.width * .07, c.p[0][1]]);
      if (c.p.length > 1) shapes.push(c); paint();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    // buttons
    [bar, chips].forEach((el) => { el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('click', (e) => e.stopPropagation()); });
    $('.tplay').onclick = toggle;
    $('.tback').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 3); };
    $('.tfwd').onclick = () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 3); };
    $('.tslow').onclick = () => { v.playbackRate = v.playbackRate === 1 ? .5 : 1; $('.tslow').classList.toggle('on', v.playbackRate !== 1); };
    $('.tsnd').onclick = () => { v.muted = !v.muted; if (opt.sound) opt.sound(!v.muted); sync(); };
    $('.tq').onclick = () => (ask.classList.contains('on') ? hideAsk() : showAsk());
    $('.tunzoom').onclick = unzoom;
    bar.querySelectorAll('.ttool').forEach((b) => (b.onclick = () => setTool(tool === b.dataset.t ? null : b.dataset.t)));
    bar.querySelectorAll('.tcol').forEach((b) => (b.onclick = () => { color = b.dataset.c; bar.querySelectorAll('.tcol').forEach((x) => x.classList.toggle('on', x === b)); if (!tool) setTool('pen'); }));
    $('.tundo').onclick = () => { shapes.pop(); paint(); };
    $('.tclear').onclick = () => { shapes = []; paint(); };
    // scrub bar
    const seek = $('.tseek'), fill = seek.querySelector('i'), knob = seek.querySelector('b');
    const at = (e) => { const r = seek.getBoundingClientRect(); return Math.min(1, Math.max(0, (r.right - e.clientX) / r.width)); };   // RTL: time runs right → left
    let drag = false;
    seek.addEventListener('pointerdown', (e) => { drag = true; seek.setPointerCapture(e.pointerId); v.pause(); v.currentTime = at(e) * (v.duration || 0); });
    seek.addEventListener('pointermove', (e) => { if (drag) v.currentTime = at(e) * (v.duration || 0); });
    seek.addEventListener('pointerup', () => { drag = false; });
    const tick = () => { const f = v.duration ? v.currentTime / v.duration : 0; fill.style.width = f * 100 + '%'; knob.style.insetInlineStart = f * 100 + '%'; };
    ['timeupdate', 'seeked', 'loadedmetadata'].forEach((ev) => v.addEventListener(ev, tick));
    ['play', 'pause', 'volumechange', 'seeked'].forEach((ev) => v.addEventListener(ev, sync));
    v.addEventListener('play', () => { hideAsk(); if (shapes.length) { shapes = []; paint(); } });
    v.addEventListener('loadstart', () => { if (zoom) unzoom(); });   // a new video (our game: before → after) starts unzoomed
    sync();
    return { toggle, play, ask: showAsk };
  }
  root.TELE = { attach };
})(window);
