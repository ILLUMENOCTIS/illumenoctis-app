/* 1.2.344 (user, 17 Dec 2026 - Look Models: "there are actually 54 models on this board, I asked to crawl all of it but you weren't
   able to catch all of them"): the Development board was re-read to 53 (crawlb/1707, 09:04), but the program on the other computer
   had been open since before that (its sign-in was two days earlier, the computer asleep in between), and the crawled boards were
   only merged into the Directory at sign-in - so it kept showing the old 24 until it was restarted.

   Now an open program takes in every crawled board (docs crawlb/<agency id>) changed after its sign-in:
     - at once, when the live connection says one changed (doc_events, through the shim's note hook);
     - and every 10 minutes, after waking from sleep and when the network comes back, by asking the database which crawlb documents
       changed since the last check (the live connection misses what happens while the computer sleeps).
   A board is merged the way the sign-in screen does it (gate.js buildAG): a re-read board takes the place of the one with the same
   address, a new one is added. The Directory redraws from it (__illuAGv), and the copy in the main process (used by the program's
   other windows) is updated too. Only the documents that changed are read. */
(function () {
  'use strict';
  const sb = window.__illuSb, KC = window.IlluCache || null;
  if (!sb || typeof AG === 'undefined' || !Array.isArray(AG)) return;
  const later = (a, b) => (!a ? b : !b ? a : (Date.parse(b) > Date.parse(a) ? b : a));
  let SYNC = null, busy = null;
  const queue = new Set(); let qT = 0;
  const STAT = window.__illuCrawlbLive = { merged: 0, checks: 0, last: '', err: '' };

  const byId = id => { const k = String(id); for (const a of AG) if (a && String(a.id) === k) return a; return null; };
  function merge(path, data) {
    const id = String(path).replace(/^crawlb\//, ''), a = byId(id);
    if (!a || !data || !Array.isArray(data.boards)) return false;
    if (!Array.isArray(a.boards)) a.boards = [];
    let changed = false;
    for (const nb of data.boards) {
      if (!nb || !nb.u || !Array.isArray(nb.m)) continue;
      const b = { d: String(nb.d || ''), t: String(nb.t || 'unlabelled'), g: String(nb.g || '?'), p: '', u: String(nb.u), m: nb.m.filter(m => Array.isArray(m)).map(m => [String(m[0] || ''), String(m[1] || '')]), crawled: true };
      if (nb.x === 'talent' || nb.x === 'model') b.x = nb.x;
      const i = a.boards.findIndex(o => String(o.u || '').replace(/\/$/, '') === b.u.replace(/\/$/, ''));
      if (i >= 0) {
        const o = a.boards[i];
        if (JSON.stringify([o.d, o.t, o.g, o.u, o.m, o.x || '']) === JSON.stringify([b.d, b.t, b.g, b.u, b.m, b.x || ''])) continue;
        /* what other parts of the program set on the board (sex filled in, mother-agency marks…) stays */
        for (const k of Object.keys(o)) if (!(k in b) && !/^(m|u|d|t|g|x|crawled)$/.test(k)) b[k] = o[k];
        a.boards[i] = b;
      } else a.boards.push(b);
      changed = true;
    }
    if (!changed) return false;
    a.n = a.boards.reduce((s, b) => s + (b.m || []).length, 0);
    a.tiers = [...new Set(a.boards.map(b => b.t))]; a.sexes = [...new Set(a.boards.map(b => b.g))];
    return true;
  }
  let dirT = 0;
  function told(n) {
    if (!n) return;
    STAT.merged += n; STAT.last = new Date().toISOString();
    window.__illuAGv = (window.__illuAGv || 0) + 1;          // the Directory rebuilds its lists from the new boards
    try { document.dispatchEvent(new CustomEvent('illu:boards-changed', { detail: { n } })); } catch (e) {}
    /* the Directory on screen is drawn again, unless a card is open or something is being typed (then the next redraw shows it) */
    try {
      const ae = document.activeElement, card = document.querySelector('.d2card.d2full, .d2sl');
      if (typeof VIEW !== 'undefined' && VIEW === 'dir' && typeof refresh === 'function' && !card && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) refresh();
    } catch (e) {}
    /* the main process' copy (the program's other windows read it when they open) */
    clearTimeout(dirT);
    dirT = setTimeout(() => {
      try { if (window.illu && window.illu.setDir && window.illu.dirSync) { const D = window.illu.dirSync() || {}; window.illu.setDir({ ag: AG, admin: D.admin || '', admins: D.admins || [], me: D.me || '' }); } } catch (e) {}
    }, 4000);
  }
  async function fetchMerge(paths) {
    let n = 0;
    for (let i = 0; i < paths.length; i += 50) {
      const g = await sb.from('docs').select('path,data,updated_at').in('path', paths.slice(i, i + 50));
      if (g.error) throw g.error;
      for (const r of g.data || []) { SYNC = later(SYNC, r.updated_at); if (merge(r.path, r.data)) n++; }
    }
    told(n);
    return n;
  }
  /* which crawlb documents changed since the last check (path and time only), then those */
  async function check(why) {
    if (busy) return busy;
    busy = (async () => {
      try {
        if (!SYNC) {
          let s = ''; try { s = KC ? await KC.getMeta('gate.sync') : ''; } catch (e) {}
          /* no sign-in time kept yet (the first start of 1.2.344): the last three days */
          SYNC = s && !isNaN(Date.parse(s)) ? s : new Date(Date.now() - 3 * 864e5).toISOString();
        }
        const since = new Date(Date.parse(SYNC) - 120e3).toISOString();
        const nowR = await sb.rpc('illu_now');
        const qnow = !nowR.error && nowR.data ? new Date(Date.parse(String(nowR.data).replace(' ', 'T').replace(/\+00$/, '+00:00')) - 60e3).toISOString() : null;
        const paths = [];
        for (let from = 0; from < 5000; from += 1000) {
          const r = await sb.from('docs').select('path,updated_at').eq('coll', 'crawlb').gt('updated_at', since).order('updated_at').range(from, from + 999);
          if (r.error) throw r.error;
          for (const x of r.data || []) paths.push(x.path);
          if ((r.data || []).length < 1000) break;
        }
        if (paths.length) await fetchMerge([...new Set(paths)]);
        if (qnow && Date.parse(qnow) > Date.parse(SYNC)) SYNC = qnow;
        STAT.checks++; STAT.err = '';
      } catch (e) { STAT.err = String(e && e.message || e).slice(0, 120); }
      finally { busy = null; }
    })();
    return busy;
  }
  /* the live note of one changed board list */
  (window.__illuNoteHooks = window.__illuNoteHooks || []).push(n => {
    if (!n || n.coll !== 'crawlb' || n.del || !n.path) return;
    queue.add(n.path);
    clearTimeout(qT);
    qT = setTimeout(() => { const p = [...queue]; queue.clear(); fetchMerge(p).catch(e => { STAT.err = String(e && e.message || e).slice(0, 120); }); }, 2500);
  });
  /* after sleep / a lost connection, and every 10 minutes */
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now(), slept = now - lastTick > 3 * 60e3; lastTick = now;
    if (slept) check('wake');
  }, 60e3);
  setInterval(() => check('timer'), 10 * 60e3);
  window.addEventListener('online', () => setTimeout(() => check('online'), 5000));
  setTimeout(() => check('start'), 20000);    // after the first screen is drawn
  window.__illuCrawlbCheck = check;
})();
