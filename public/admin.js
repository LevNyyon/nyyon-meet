// The calls page: opens the call named in the address, and plays everybody's recording of one call together on one clock.
const open = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (open) { open.open = true; open.scrollIntoView(); }
const f = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
for (const box of document.querySelectorAll('.play')) {
  const list = JSON.parse(box.dataset.play), len = Math.max(...list.map(t => t.to)), [btn, bar, txt] = box.querySelector('.ctl').children, vids = box.querySelector('.vids');
  let at = 0, on = false, last = 0, made = false;
  bar.max = len;
  const make = () => { if (made) return; made = true; for (const t of list) { const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = `/admin/track/${t.id}`; const d = document.createElement('div'); d.className = 'tile'; const n = document.createElement('span'); n.className = 'who'; n.textContent = t.name + (t.kind === 'screen' ? ', screen' : ''); d.append(v, n); vids.append(d); t.v = v; t.box = d; } sync(true); };
  // every file is put where the clock says; a small drift is left alone, a big one is corrected
  const sync = hard => { for (const t of list) { const here = at >= t.from && at <= t.to, want = at - t.from; t.box.hidden = !here; if (!here) { t.v.pause(); continue; } if (hard || Math.abs(t.v.currentTime - want) > 0.4) t.v.currentTime = want; if (on && t.v.paused) t.v.play().catch(() => {}); if (!on) t.v.pause(); } draw(); };
  const draw = () => { bar.value = at; txt.textContent = `${f(at)} / ${f(len)}`; btn.textContent = on ? 'Pause' : 'Play'; };
  const tick = now => { if (!on) return; const busy = list.some(t => !t.box.hidden && t.v.readyState < 3 && !t.v.ended); if (!busy) at += (now - last) / 1000; last = now; if (at >= len) { at = len; on = false; } sync(); requestAnimationFrame(tick); };
  const play = () => { make(); on = true; if (at >= len) at = 0; last = performance.now(); sync(true); requestAnimationFrame(tick); };
  btn.onclick = () => { if (on) { on = false; sync(); } else play(); };
  bar.oninput = () => { make(); at = +bar.value; sync(true); };
  box.closest('.call').addEventListener('toggle', e => { if (e.target.open) make(); });
  if (box.closest('.call').open) make();
  box.parentElement.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { at = Math.max(0, +b.dataset.to); if (on) sync(true); else play(); });
  draw();
}
for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy link', 1500); };
