/* ILLUMÉNOCTIS service worker: shows the push alerts (votes, the 7:00 arrivals / departures) and opens
   the app where the alert points. Pages are never kept (always the newest); the app's versioned files are (see FILES). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
/* Android Chrome offers "Install app" only when the app can open without a connection, so the start
   page is kept and shown when there is no signal; everything else always comes fresh from the internet. */
const START = 'illu-start-v1';
/* stored photographs (/_blob/<id>): fetched from the shared database with the person's sign-in, kept on the phone */
self.window = self; try { importScripts('config.js'); } catch (e) {}
/* 1.2.140: a model's own folder in Dropbox (/_blob/bk.<id>, listed by web-dbx.js): a photo is Dropbox's preview in
   the size asked (?w=300 for the strip, larger for the big photo), a video goes to a short-lived Dropbox link */
const VIDX = /\.(mp4|mov|m4v|webm)$/i;
async function dbxKey() { try { const r = await (await caches.open('illu-auth')).match('/__illu_dbx'); const j = r ? await r.json() : null; return j && j.t && j.exp > Date.now() ? j.t : ''; } catch (e) { return ''; } }
async function dbxFile(id, w, req) {
  let map = {}; try { const r = await (await caches.open('illu-auth')).match('/__illu_bkmap'); map = r ? await r.json() : {}; } catch (e) {}
  const f = map[id]; if (!f) return new Response('', { status: 404 });
  const size = !w || w > 1100 ? 'w2048h1536' : w > 500 ? 'w1024h768' : w > 300 ? 'w640h480' : 'w256h256';
  const ck = '/_blob/' + id + '?s=' + (VIDX.test(f.n) ? 'v' : size);
  const kept = await caches.open('illu-blob');
  if (!VIDX.test(f.n)) { const hit = await kept.match(ck); if (hit) return hit; }
  const t = await dbxKey(); if (!t) return new Response('', { status: 401 });
  if (VIDX.test(f.n)) {
    const r = await fetch('https://api.dropboxapi.com/2/files/get_temporary_link', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: f.p }) });
    if (!r.ok) return new Response('', { status: r.status });
    return Response.redirect((await r.json()).link, 302);
  }
  const arg = JSON.stringify({ resource: { '.tag': 'path', path: f.p }, format: 'jpeg', size, mode: 'fitone_bestfit' }).replace(/[\u007f-\uffff]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
  const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Dropbox-API-Arg': arg } });
  if (!r.ok) return new Response('', { status: r.status });
  const out = new Response(await r.blob(), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=31536000' } });
  try { await kept.put(ck, out.clone()); } catch (e) {}
  return out;
}
/* 1.2.282 (user, 24 Nov 2026: photos blank on the phone): a photo saved onto a card (mp.<id>) or a booking-card file
   (bf.<id>) is kept in Dropbox MEDIA (computer, 1.2.216), never in the shared database - it is read from Dropbox with this
   phone's own Dropbox sign-in. Without the sign-in, or when the file is not in Dropbox, the answer is "not here" at once
   and the page shows the agency's photo instead (illu-photo.js). */
const MSUB = { mp: 'MODEL PHOTOS', bf: 'BOOKING FILES' }, NOFILE = new Set();
async function mediaFile(id, w) {
  if (NOFILE.has(id)) return new Response('', { status: 404 });
  let j = null; try { const r = await (await caches.open('illu-auth')).match('/__illu_dbx'); j = r ? await r.json() : null; } catch (e) {}
  const vid = VIDX.test(id), size = !w || w > 1100 ? 'w2048h1536' : w > 500 ? 'w1024h768' : w > 300 ? 'w640h480' : 'w256h256';
  const kept = await caches.open('illu-blob'), ck = '/_blob/' + id + '?s=' + size;
  if (!vid) { const hit = await kept.match(ck); if (hit) return hit; }
  if (!j || !j.t || !(j.exp > Date.now()) || !j.m) return new Response('', { status: 401 });
  const p = j.m + '/' + MSUB[id.slice(0, 2)] + '/' + id;
  if (vid) {
    const r = await fetch('https://api.dropboxapi.com/2/files/get_temporary_link', { method: 'POST', headers: { Authorization: 'Bearer ' + j.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: p }) });
    if (!r.ok) { if (r.status === 409) NOFILE.add(id); return new Response('', { status: r.status === 409 ? 404 : r.status }); }
    return Response.redirect((await r.json()).link, 302);
  }
  const arg = JSON.stringify({ resource: { '.tag': 'path', path: p }, format: 'jpeg', size, mode: 'fitone_bestfit' }).replace(/[\u007f-\uffff]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4));
  const r = await fetch('https://content.dropboxapi.com/2/files/get_thumbnail_v2', { method: 'POST', headers: { Authorization: 'Bearer ' + j.t, 'Dropbox-API-Arg': arg } });
  if (!r.ok) { if (r.status === 409) NOFILE.add(id); return new Response('', { status: r.status === 409 ? 404 : r.status }); }
  const out = new Response(await r.blob(), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=31536000' } });
  try { await kept.put(ck, out.clone()); } catch (e) {}
  return out;
}
const GONE = new Map();
async function blob(id, w, req) {
  if (id.startsWith('bk.')) return dbxFile(id, w, req);
  if (/^(mp|bf)\.[a-z0-9]{8,40}\.[a-z0-9]{2,5}$/.test(id)) return mediaFile(id, w);
  const kept = await caches.open('illu-blob'), hit = await kept.match('/_blob/' + id); if (hit) return hit;
  if (!/^[A-Za-z0-9._-]{4,120}$/.test(id)) return new Response('', { status: 404 });
  const t = await (await caches.open('illu-auth')).match('/__illu_token'); const tk = t ? await t.text() : '';
  const C = self.ILLU_CONFIG || {}; if (!tk || !C.url) return new Response('', { status: 401 });
  /* 1.2.309: a photo Supabase does not have is not asked for again for 6 hours (one computer asked 1,886 times in 90 minutes) */
  const ms = GONE.get(id); if (ms && Date.now() - ms < 6 * 3600e3) return new Response('', { status: 404 });
  const r = await fetch(C.url + '/storage/v1/object/authenticated/assets/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + tk, apikey: C.key } });
  if (!r.ok) { if (r.status === 400 || r.status === 404) GONE.set(id, Date.now()); return new Response('', { status: r.status }); }
  const out = new Response(await r.blob(), { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'cache-control': 'max-age=31536000' } });
  try { await kept.put('/_blob/' + id, out.clone()); } catch (e) {}
  return out;
}
/* 1.2.139 (user, 11 Nov 2026: "the app starts quickly"): every file of the app carries its version (?v=1.2.139), so a
   file with a version never changes - it is kept on the phone and opened from there next time instead of being
   downloaded again. A new version has new addresses, so it always comes fresh; copies of older versions are removed
   when the app tells which version it runs. */
const FILES = 'illu-files';
async function versioned(req) {
  const c = await caches.open(FILES), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && r.type === 'basic') { try { await c.put(req, r.clone()); } catch (e) {} }
  return r;
}
self.addEventListener('message', e => {
  const v = e.data && e.data.illuVer; if (!v || !/^[\d.]+$/.test(v)) return;
  e.waitUntil((async () => { const c = await caches.open(FILES); for (const k of await c.keys()) { const kv = new URL(k.url).searchParams.get('v'); if (kv && kv !== v) await c.delete(k); } })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin === self.location.origin && u.pathname.startsWith('/_blob/')) { e.respondWith(blob(decodeURIComponent(u.pathname.slice(7)), +(u.searchParams.get('w') || 0), e.request)); return; }
  if (e.request.method === 'GET' && u.origin === self.location.origin && /^[\d.]+$/.test(u.searchParams.get('v') || '') && /\.(js|css|json|webmanifest)$/.test(u.pathname)) { e.respondWith(versioned(e.request)); return; }
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).pathname.endsWith('/index.html')) { const c = r.clone(); caches.open(START).then(x => x.put(e.request, c)).catch(() => {}); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (await caches.match(new URL('./index.html', self.registration.scope).href)) ||
    new Response('<!doctype html><meta name=viewport content="width=device-width"><body style="font:16px system-ui;padding:40px;text-align:center">ILLUMÉNOCTIS needs an internet connection.</body>', { headers: { 'content-type': 'text/html; charset=utf-8' } })));
});
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (er) { m = { title: 'ILLUMÉNOCTIS', body: e.data ? e.data.text() : '' }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(m.title || 'ILLUMÉNOCTIS', {
    body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag,
    icon: base + 'icons/icon-192.png', badge: base + 'icons/badge-96.png',
    data: { url: new URL(m.url || './dash/index.html', base).href }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (c.url.startsWith(self.registration.scope)) { try { await c.navigate(url); } catch (er) {} return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
