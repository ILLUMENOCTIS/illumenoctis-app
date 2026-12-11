/* ==================== 1.2.334: zoom in the slideshow ====================
   User, 11 Dec 2026 (full view of a model's photos): "i want to be able to zoom in and out of the photos/videos in the slideshow".
   - In a full view (a model's card full view, and the photo viewer #illufv) the photo or film shown can be zoomed:
     the mouse wheel over it (with or without Ctrl) zooms around the pointer, + / - / 0 on the keyboard, and the
     − 100% + ⤢ pill at the bottom right. Two fingers pinch on a touch screen.
   - Zoomed in, the picture is dragged to look around (it cannot be dragged out of its frame); a swipe or a drag no longer
     changes the photo while it is zoomed. Going to another photo starts again at 100%.
   - Uses the CSS scale / translate properties, so it adds to a photo turned with ⟲ ⟳ (that one uses transform). */
(function(){
  'use strict';
  if(window.__illuSlZoom) return; window.__illuSlZoom = true;
  const MAX = 6;
  let Z = {el: null, src: '', s: 1, x: 0, y: 0};
  /* the picture or film shown in a full view, if any */
  function media(){
    const fv = document.querySelector('#illufv');
    if(fv && fv.offsetParent !== null && !fv.hidden){ const im = fv.querySelector('.fvimg'); if(im && !im.hidden && im.offsetParent !== null) return im; }
    const pic = document.querySelector('.d2card.d2full .litpic'); if(!pic) return null;
    const el = pic.querySelector('.d2sl .d2sli') || pic.querySelector(':scope > img');
    return el && el.offsetParent !== null ? el : null;
  }
  const host = el => el && (el.closest('#illufv') || el.closest('.litpic'));
  const srcOf = el => el ? (el.getAttribute('src') || '') : '';
  function clear(el){ if(!el) return; el.style.removeProperty('scale'); el.style.removeProperty('translate'); el.classList.remove('slz-on'); }
  function clamp(){
    const el = Z.el; if(!el) return;
    const mx = el.offsetWidth * (Z.s - 1) / 2, my = el.offsetHeight * (Z.s - 1) / 2;
    Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
  }
  function paint(){
    const el = Z.el; if(!el) return;
    if(Z.s <= 1.001){ Z.s = 1; Z.x = 0; Z.y = 0; clear(el); }
    else{ clamp(); el.style.setProperty('scale', Z.s.toFixed(4), 'important'); el.style.setProperty('translate', Z.x.toFixed(1) + 'px ' + Z.y.toFixed(1) + 'px', 'important'); el.classList.add('slz-on'); }
    pill();
  }
  /* a new photo (or none): start again at 100% */
  function track(){
    const el = media();
    if(el !== Z.el || srcOf(el) !== Z.src){ if(Z.el && Z.el !== el) clear(Z.el); Z = {el, src: srcOf(el), s: 1, x: 0, y: 0}; if(el) clear(el); }
    pill();
    return el;
  }
  /* zoom by f around the screen point (cx, cy); the point under the pointer stays where it is */
  function zoomBy(f, cx, cy){
    const el = track(); if(!el) return;
    const s2 = Math.max(1, Math.min(MAX, Z.s * f)); if(Math.abs(s2 - Z.s) < 1e-4) return;
    const r = el.getBoundingClientRect(), c0x = r.left + r.width / 2 - Z.x, c0y = r.top + r.height / 2 - Z.y;
    if(cx == null){ cx = c0x + Z.x; cy = c0y + Z.y; }
    const k = s2 / Z.s, qx = cx - c0x, qy = cy - c0y;
    Z.x = qx - k * (qx - Z.x); Z.y = qy - k * (qy - Z.y); Z.s = s2;
    paint();
  }
  function reset(){ track(); Z.s = 1; paint(); }
  window.__illuSlZoomBy = zoomBy; window.__illuSlZoomReset = reset; window.__illuSlZoomState = () => ({s: Z.s, x: Z.x, y: Z.y});
  /* the pill */
  function pill(){
    const el = Z.el, h = host(el);
    let p = document.getElementById('slzpill');
    if(!el || !h){ if(p) p.remove(); return; }
    if(!p || p.parentNode !== h){
      if(p) p.remove();
      p = document.createElement('div'); p.id = 'slzpill'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Zoom');
      p.title = 'Mouse wheel to zoom · drag to look around · 0 for 100%';
      p.innerHTML = '<button type="button" data-slz="-" aria-label="Zoom out">−</button><b></b><button type="button" data-slz="+" aria-label="Zoom in">+</button><button type="button" data-slz="0" aria-label="Back to 100%" title="Back to 100% (0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
      h.appendChild(p);
    }
    p.querySelector('b').textContent = Math.round(Z.s * 100) + '%';
    p.querySelector('[data-slz="-"]').disabled = Z.s <= 1.001;
    p.querySelector('[data-slz="0"]').disabled = Z.s <= 1.001;
    p.querySelector('[data-slz="+"]').disabled = Z.s >= MAX - 1e-3;
    p.classList.toggle('on', Z.s > 1.001);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-slz]'); if(!b) return;
    e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation();
    const d = b.dataset.slz; if(d === '0') reset(); else zoomBy(d === '+' ? 1.25 : 1 / 1.25);
  }, true);
  /* the wheel over the picture (Ctrl + wheel too: the whole page does not zoom here) */
  const onPic = t => { const el = media(); if(!el) return false; const h = host(el); return !!(h && t && t.closest && h.contains(t) && !t.closest('button, a, input, select, textarea, .d2sltabs, #slzpill')); };
  window.addEventListener('wheel', e => {
    if(!onPic(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomBy(Math.exp(-Math.max(-300, Math.min(300, dy)) * (e.ctrlKey ? 0.004 : 0.0018)), e.clientX, e.clientY);
  }, {passive: false, capture: true});
  /* keyboard: + - 0 */
  window.addEventListener('keydown', e => {
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement; if(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if(!['+', '=', '-', '_', '0'].includes(e.key) || !track()) return;
    e.preventDefault(); e.stopPropagation();
    if(e.key === '0') reset(); else zoomBy(e.key === '-' || e.key === '_' ? 1 / 1.25 : 1.25);
  }, true);
  /* drag to look around while zoomed; two fingers pinch */
  const P = new Map(); let drag = null, pinch = null, eatClick = 0;
  window.addEventListener('pointerdown', e => {
    if(!onPic(e.target)) return;
    track();
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if(P.size === 2){
      const [a, b] = [...P.values()];
      pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s: Z.s}; drag = null;
      e.stopPropagation(); return;
    }
    if(Z.s > 1.001 && (e.button === 0 || e.pointerType === 'touch')){
      drag = {x: e.clientX, y: e.clientY, ox: Z.x, oy: Z.y, moved: false};
      e.stopPropagation();          // not a swipe to the next photo, not a card drag
      if(e.pointerType === 'mouse') e.preventDefault();   // no native picture drag, which stops the pointer moves
    }
  }, true);
  window.addEventListener('pointermove', e => {
    if(!P.has(e.pointerId)) return;
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if(pinch && P.size >= 2){
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      zoomBy((pinch.s * d / pinch.d) / Z.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      e.preventDefault(); return;
    }
    if(!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if(!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true; document.body.classList.add('slz-drag');
    Z.x = drag.ox + dx; Z.y = drag.oy + dy; paint();
    e.preventDefault();
  }, true);
  const up = e => {
    if(!P.has(e.pointerId)) return;
    P.delete(e.pointerId);
    if(pinch){ if(P.size < 2) pinch = null; e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); eatClick = Date.now(); return; }
    if(drag){
      if(drag.moved){ eatClick = Date.now(); }
      drag = null; document.body.classList.remove('slz-drag');
      e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  };
  window.addEventListener('dragstart', e => { if(Z.s > 1.001 && onPic(e.target)) e.preventDefault(); }, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  window.addEventListener('click', e => { if(eatClick && Date.now() - eatClick < 400){ eatClick = 0; e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); } }, true);
  /* the double-click that goes back to the card is not taken while zoomed in - it goes back to 100% first */
  window.addEventListener('dblclick', e => { if(Z.s > 1.001 && onPic(e.target)){ e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); reset(); } }, true);
  /* watch for another photo while a full view is open */
  setInterval(() => {
    if(document.hidden) return;
    if(!document.body.classList.contains('d2fullcard') && !document.querySelector('#illufv:not([hidden])')){ if(Z.el){ clear(Z.el); Z = {el: null, src: '', s: 1, x: 0, y: 0}; pill(); } return; }
    const el = Z.el; if(el !== media() || srcOf(el) !== Z.src) track();
  }, 250);
  addEventListener('resize', () => { if(Z.el) paint(); });
  const st = document.createElement('style');
  st.textContent = `
#slzpill{position:absolute;right:96px;bottom:20px;z-index:5;display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:rgba(20,14,22,.62);color:#fff;font:600 12px/1 Inter,system-ui,sans-serif;backdrop-filter:blur(6px);pointer-events:auto;user-select:none}
#slzpill button{width:28px;height:28px;border:0;border-radius:50%;background:transparent;color:#fff;font:500 18px/1 Inter,system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;padding:0}
#slzpill button:hover:not(:disabled){background:rgba(255,255,255,.16)}
#slzpill button:disabled{opacity:.35;cursor:default}
#slzpill button svg{width:15px;height:15px}
#slzpill b{min-width:44px;text-align:center;font-variant-numeric:tabular-nums;font-weight:600}
.d2card:not(.d2full) #slzpill{display:none}
#illufv #slzpill{bottom:16px;right:16px}
.slz-on{cursor:grab;transition:none!important}
body.slz-drag,body.slz-drag *{cursor:grabbing!important}
.d2card.d2full .litpic img,.d2card.d2full .d2sli,#illufv .fvimg{touch-action:pan-y}
@media (max-width:760px){#slzpill{right:12px;bottom:64px}}
`;
  document.head.appendChild(st);
})();
