/* Visual layer: motion and polish on top of app.js (no game logic here). */
(() => {
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 1. living background: a slow network of red triangles behind everything
  const cv = document.createElement('canvas'); cv.id = 'bgnet'; document.body.prepend(cv);
  const ctx = cv.getContext('2d'); let W, H, P = [];
  const size = () => { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const n = Math.round(Math.min(46, innerWidth * innerHeight / 32000)); P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .18 * devicePixelRatio, vy: (Math.random() - .5) * .18 * devicePixelRatio })); };
  size(); addEventListener('resize', size);
  let last = 0;
  const tick = (t) => {
    requestAnimationFrame(tick); if (t - last < 33 || document.hidden) return; last = t;
    ctx.clearRect(0, 0, W, H); const R = 170 * devicePixelRatio;
    for (const p of P) { p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y); if (d > R) continue;
      ctx.strokeStyle = `rgba(230,40,55,${0.16 * (1 - d / R)})`; ctx.lineWidth = devicePixelRatio; ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke();
    }
    for (const p of P) { ctx.fillStyle = 'rgba(255,70,80,.35)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 * devicePixelRatio, 0, 7); ctx.fill(); }
  };
  if (!reduce) requestAnimationFrame(tick);

  // 2. kinetic titles: every new title rises in word by word
  const title = $('title');
  new MutationObserver(() => {
    if (reduce) return;
    const txt = title.textContent;
    if (title.dataset.k === txt && title.querySelector('.kw')) return;   // our own change: stop here
    title.dataset.k = txt;
    title.innerHTML = txt.split(' ').map((w, i) => `<span class="kw" style="animation-delay:${i * 55}ms">${w}</span>`).join(' ');
  }).observe(title, { childList: true, characterData: true, subtree: true });

  // 3. 3D tilt + light on cards
  if (fine) {
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest?.('.mcard, .rule'); document.querySelectorAll('.tilting').forEach((x) => x !== el && (x.classList.remove('tilting'), x.style.removeProperty('--rx'), x.style.removeProperty('--ry')));
      if (!el) return; const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add('tilting'); el.style.setProperty('--ry', ((px - .5) * 10).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((.5 - py) * 8).toFixed(2) + 'deg');
      el.style.setProperty('--lx', (px * 100).toFixed(1) + '%'); el.style.setProperty('--ly', (py * 100).toFixed(1) + '%');
    }, { passive: true });
  }

  // 4. library cards: hover plays the real clip, muted
  if (fine) {
    document.addEventListener('mouseover', (e) => {
      const card = e.target.closest?.('.mcard'); if (!card || card.querySelector('video')) return;
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
      v.src = `media/lib/m${card.dataset.id}.mp4`; v.className = 'mprev'; card.appendChild(v);
      v.play().then(() => v.classList.add('on')).catch(() => {});
      card.addEventListener('mouseleave', () => v.remove(), { once: true });
    });
  }

  // 5. a star flies to the team score whenever it grows
  const score = $('score'); let prev = +score.textContent || 0;
  new MutationObserver(() => {
    const now = +score.textContent || 0; if (now <= prev) { prev = now; return; }
    const n = now - prev; prev = now; if (reduce) return;
    const st = $('stage').getBoundingClientRect(), to = score.getBoundingClientRect();
    for (let i = 0; i < Math.min(n, 3); i++) {
      const s = document.createElement('div'); s.className = 'flystar'; s.textContent = '★'; document.body.appendChild(s);
      const x0 = st.left + st.width / 2, y0 = st.top + st.height * .6, x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
      s.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 120}px) scale(1.6) rotate(180deg)`, opacity: 1, offset: .45 },
        { transform: `translate(${x1}px,${y1}px) scale(.6) rotate(360deg)`, opacity: .9 }], { duration: 950, delay: i * 140, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).onfinish = () => { s.remove(); score.closest('.score')?.classList.remove('hit'); void score.offsetWidth; score.closest('.score')?.classList.add('hit'); };
    }
  }).observe(score, { childList: true, characterData: true, subtree: true });

  // 6. stage reacts to station change: a quick lift
  const stage = $('stage');
  new MutationObserver(() => { if (reduce) return; stage.classList.remove('enter'); void stage.offsetWidth; stage.classList.add('enter'); }).observe($('kicker'), { childList: true, characterData: true, subtree: true });

  // 7. sound: whistle when the play freezes, a chime for every star, a big cheer on "תיקנתם"/new record. Off = remembered.
  let AC = null, on = localStorage.getItem('tri_snd') !== '0';
  const ac = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
  const tone = (f, t0, d, type = 'sine', g = .18, f2) => { const a = ac(), o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime + t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, a.currentTime + t0 + d); v.gain.setValueAtTime(0, a.currentTime + t0); v.gain.linearRampToValueAtTime(g, a.currentTime + t0 + .015);
    v.gain.exponentialRampToValueAtTime(.001, a.currentTime + t0 + d); o.connect(v).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + .05); };
  const SND = {
    whistle() { const a = ac(), o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), v = a.createGain(); o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 160;
      l.connect(lg).connect(o.frequency); v.gain.setValueAtTime(0, a.currentTime); v.gain.linearRampToValueAtTime(.07, a.currentTime + .03); v.gain.setValueAtTime(.07, a.currentTime + .38); v.gain.exponentialRampToValueAtTime(.001, a.currentTime + .5);
      o.connect(v).connect(a.destination); o.start(); l.start(); o.stop(a.currentTime + .55); l.stop(a.currentTime + .55); },
    star() { [880, 1175, 1568].forEach((f, i) => tone(f, i * .07, .35, 'triangle', .14)); },
    cheer() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .5, 'triangle', .15)); const a = ac(), n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * 1.2, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length) * .5; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; const v = a.createGain(); v.gain.value = .12;
      n.buffer = b; n.connect(f).connect(v).connect(a.destination); n.start(a.currentTime + .1); },
    no() { tone(220, 0, .28, 'sawtooth', .07, 150); },
    tick() { tone(1500, 0, .05, 'square', .03); },
  };
  const play = (k) => { if (!on) return; try { SND[k](); } catch (e) {} };
  const mute = document.createElement('button'); mute.id = 'snd'; mute.className = 'fs'; const lab = () => (mute.textContent = on ? '🔊 צלילים' : '🔇 שקט'); lab();
  mute.onclick = () => { on = !on; localStorage.setItem('tri_snd', on ? '1' : '0'); lab(); play('tick'); }; $('fs')?.before(mute);
  new MutationObserver(() => { const n = +score.textContent || 0; if (n > (mute._s || 0)) play('star'); mute._s = n; }).observe(score, { childList: true, characterData: true, subtree: true });
  const q = $('quiz'); let qs = false; new MutationObserver(() => { const s = q.classList.contains('show'); if (s && !qs) play('whistle'); qs = s; }).observe(q, { attributes: true, attributeFilter: ['class'] });
  const vd = $('verdict'); new MutationObserver(() => { if (!vd.classList.contains('show')) return; const t = vd.textContent; if (t.includes('תיקנתם')) play('cheer'); }).observe(vd, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver((ms) => { if (ms.some((m) => m.target.classList?.contains('wrong') && !(m.oldValue || '').includes('wrong'))) play('no'); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  addEventListener('tri-sound', (e) => play(e.detail));
})();
