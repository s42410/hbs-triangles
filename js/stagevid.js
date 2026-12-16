/* v16 · the night stadium behind the big moments, as video.
   The 3D stadium (js/stage3d.js) was too heavy for a laptop on a projector: it downloads three.js, a player model
   and a sky, then draws every frame live. So it was filmed once at full quality (tools/rec_stage.js) into short loops,
   and here they just play – like any clip, light and smooth.
   Keys: 3 = stadium off / on · L = the old live 3D (heavier) / back to video. */
(function () {
  const SHOW = { lobby: 1, title: 1, chapter: 1, podium: 1, end: 1 };
  const DIM = { lobby: 1, title: 1, chapter: 1, podium: .62, end: .66 };
  const pref = () => { try { return localStorage.getItem('tri-3d') || ''; } catch (e) { return ''; } };
  const setPref = (v) => { try { v ? localStorage.setItem('tri-3d', v) : localStorage.removeItem('tri-3d'); } catch (e) {} };
  const REC = /[?&]rec\b/.test(location.search);

  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === '3') { setPref(pref() === 'off' ? '' : 'off'); location.reload(); }
    if (e.key === 'l' || e.key === 'L' || e.key === 'ך') { setPref(pref() === 'live' ? '' : 'live'); location.reload(); }
  });

  if (REC || pref() === 'live') { import('./stage3d.js?v=16b'); return; }
  if (pref() === 'off' || /[?&]no3d/.test(location.search)) return;

  const app = document.getElementById('app'), bg = app.querySelector('.bg');
  const box = document.createElement('div'); box.className = 'st3d st3v'; bg.after(box);
  const shade = document.createElement('div'); shade.className = 'st3d-shade'; box.after(shade);
  const V = {};
  Object.keys(SHOW).forEach((m) => {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = m === 'lobby' ? 'auto' : 'metadata';
    v.src = `media/stage/${m}.mp4`; v.dataset.m = m;
    v.onerror = () => { v.dataset.bad = 1; };
    box.appendChild(v); V[m] = v;
  });
  let cur = null;
  document.body.classList.add('has3d');
  function sync() {
    const t = document.body.dataset.slide, on = !!SHOW[t] && V[t] && !V[t].dataset.bad;
    box.classList.toggle('on', on); shade.style.opacity = on ? 1 : 0;
    if (!on) { if (cur) setTimeout(() => { if (!box.classList.contains('on')) cur && cur.pause(); }, 700); return; }
    document.body.dataset.v3 = t; box.style.setProperty('--dim', DIM[t]);
    if (cur !== V[t]) {
      const was = cur; cur = V[t];
      cur.classList.add('on'); cur.play().catch(() => {});
      if (was) { was.classList.remove('on'); setTimeout(() => was.pause(), 700); }
      // the next big moment is usually the chapter or the podium: warm them up
      Object.values(V).forEach((v) => { if (v.preload !== 'auto') v.preload = 'auto'; });
    } else cur.play().catch(() => {});
  }
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-slide'] });
  document.addEventListener('visibilitychange', () => { if (cur && box.classList.contains('on')) document.hidden ? cur.pause() : cur.play().catch(() => {}); });
  sync();
  window.STAGEVID = { sync };
})();
