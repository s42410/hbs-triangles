/* v19 · the coach's video tools on an edited clip: pause, step back/forward, scrub, slow motion, sound on/off,
   and draw on the frozen picture (pen, arrow, circle, colours, undo, clear). Drawing pauses the clip; play wipes the drawing.
   TELE.attach(filmEl, video, { sound(on) }) – filmEl is the positioned box around the video. */
(function (root) {
  const COLORS = ['#ffcf33', '#ff3b47', '#ffffff', '#5ad1ff'];
  const TOOLS = [['pen', 'עט', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>'], ['arrow', 'חץ', '<path d="M4 20L18 6M10 6h8v8"/>'], ['ring', 'עיגול', '<ellipse cx="12" cy="13" rx="9" ry="5"/>']];
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  function attach(film, v, opt = {}) {
    film.classList.add('tele');
    const cv = document.createElement('canvas'); cv.className = 'tcanvas'; film.appendChild(cv);
    const bar = document.createElement('div'); bar.className = 'tbar';
    bar.innerHTML = `
      <button class="tb tplay" title="עצירה / המשך (P)">${ic('<path class="i-pause" d="M7 5h3v14H7zM14 5h3v14h-3z"/><path class="i-play" d="M7 5l12 7-12 7z"/>')}</button>
      <button class="tb tback" title="3 שניות אחורה">${ic('<path d="M11 6L5 12l6 6M19 6l-6 6 6 6"/>')}</button>
      <button class="tb tfwd" title="3 שניות קדימה">${ic('<path d="M13 6l6 6-6 6M5 6l6 6-6 6"/>')}</button>
      <div class="tseek"><i></i><b></b></div>
      <button class="tb tslow" title="הילוך איטי">½×</button>
      <button class="tb tsnd" title="קול הקריין (S)">${ic('<path d="M4 9h4l5-4v14l-5-4H4z"/><path class="i-on" d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/><path class="i-off" d="M16 9l5 6M21 9l-5 6"/>')}</button>
      <span class="tsep"></span>
      ${TOOLS.map(([k, t, d]) => `<button class="tb ttool" data-t="${k}" title="${t}">${ic(d)}</button>`).join('')}
      ${COLORS.map((c, i) => `<button class="tcol${i ? '' : ' on'}" data-c="${c}" style="--c:${c}" title="צבע"></button>`).join('')}
      <button class="tb tundo" title="בטל סימון">${ic('<path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-3"/>')}</button>
      <button class="tb tclear" title="נקה הכל">${ic('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>')}</button>`;
    film.appendChild(bar);
    const $ = (s) => bar.querySelector(s), ctx = cv.getContext('2d');
    let tool = null, color = COLORS[0], shapes = [], cur = null;
    // canvas follows the box size (the stage is scaled, so draw in the box's own pixels)
    const fit = () => { cv.width = film.clientWidth * 2; cv.height = film.clientHeight * 2; paint(); };
    new ResizeObserver(fit).observe(film);
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    function paint() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      const W = cv.width / 400;   // line width in proportion to the box
      for (const s of [...shapes, ...(cur ? [cur] : [])]) {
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
        }
      }
    }
    const sync = () => { film.classList.toggle('paused', v.paused); film.classList.toggle('drawing', !!tool); film.classList.toggle('muted', v.muted); };
    const play = () => { shapes = []; cur = null; paint(); setTool(null); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); sync(); }); };
    const toggle = () => (v.paused ? play() : v.pause());
    function setTool(t) { tool = t; bar.querySelectorAll('.ttool').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); if (t) v.pause(); sync(); }
    // drawing
    cv.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!tool) return toggle();   // no tool: a click on the picture pauses / plays
      cv.setPointerCapture(e.pointerId); cur = { t: tool, c: color, p: [pt(e)] };
    });
    cv.addEventListener('pointermove', (e) => { if (!cur) return; if (cur.t === 'pen') cur.p.push(pt(e)); else cur.p[1] = pt(e); paint(); });
    const end = () => { if (!cur) return; if (cur.p.length > 1) shapes.push(cur); cur = null; paint(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    // buttons
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.addEventListener('click', (e) => e.stopPropagation());
    $('.tplay').onclick = toggle;
    $('.tback').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 3); };
    $('.tfwd').onclick = () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 3); };
    $('.tslow').onclick = () => { v.playbackRate = v.playbackRate === 1 ? .5 : 1; $('.tslow').classList.toggle('on', v.playbackRate !== 1); };
    $('.tsnd').onclick = () => { v.muted = !v.muted; if (opt.sound) opt.sound(!v.muted); sync(); };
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
    ['play', 'pause', 'volumechange'].forEach((ev) => v.addEventListener(ev, sync));
    v.addEventListener('play', () => { if (shapes.length) { shapes = []; paint(); } });
    sync();
    return { toggle, play };
  }
  root.TELE = { attach };
})(window);
