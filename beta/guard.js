/* ILLUMÉNOCTIS Beta — read-only guard.
   The beta shows the team's real data (same Supabase database, same Dropbox) but must not change anything
   until a screen is checked and saving is turned on for it. Every request of the page goes through fetch,
   so this file wraps fetch before any other script runs (illu-net.js binds fetch when it loads):
   - Supabase: reads (GET / HEAD), sign-in and token refresh (/auth/v1/), signed links for photos, and the
     read-only functions below pass. Every other request (insert, upsert, update, delete, other functions,
     uploads) gets a 403 answer "read-only beta" and is never sent.
   - Dropbox: only the listed read calls pass; upload, delete, move, copy, new folder and share links are stopped.
   - navigator.sendBeacon to Supabase is stopped too.
   window.__betaBlocked holds what was stopped (for the test page and the "Saving is off" note). */
(function () {
  'use strict';
  if (window.__betaGuard) return; window.__betaGuard = true;
  const READ_RPC = new Set(['illu_now', 'list_people', 'login_email']);
  const DBX_READ = new Set(['users/get_current_account', 'files/get_metadata', 'files/list_folder', 'files/list_folder/continue',
    'files/search_v2', 'files/get_temporary_link', 'files/get_thumbnail_v2', 'files/get_thumbnail_batch', 'files/download',
    'sharing/list_shared_links', 'sharing/get_shared_link_metadata']);
  const blocked = window.__betaBlocked = [];
  const raw = window.fetch.bind(window);
  function verdict(url, method) {
    let u; try { u = new URL(url, location.href); } catch (e) { return 'ok'; }
    const m = String(method || 'GET').toUpperCase();
    if (/\.supabase\.co$/i.test(u.hostname)) {
      if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return 'ok';
      if (u.pathname.startsWith('/auth/v1/')) return 'ok';
      if (m === 'POST' && /^\/storage\/v1\/object\/sign\//.test(u.pathname)) return 'ok';
      const rpc = u.pathname.match(/^\/rest\/v1\/rpc\/([a-z_0-9]+)$/i);
      if (rpc && m === 'POST' && READ_RPC.has(rpc[1])) return 'ok';
      return 'supabase';
    }
    if (/^(api|content)\.dropboxapi\.com$/i.test(u.hostname)) {
      if (u.hostname.startsWith('api.') && u.pathname === '/oauth2/token') return 'ok';
      const ep = u.pathname.replace(/^\/2\//, '');
      return DBX_READ.has(ep) ? 'ok' : 'dropbox';
    }
    return 'ok';
  }
  function stop(kind, url, method) {
    blocked.push({ kind, url: String(url).replace(/[?#].*$/, ''), method: String(method || 'GET').toUpperCase(), at: new Date().toISOString() });
    try { window.dispatchEvent(new CustomEvent('beta-blocked', { detail: blocked[blocked.length - 1] })); } catch (e) {}
    const body = kind === 'dropbox' ? JSON.stringify({ error_summary: 'read_only_beta/', error: { '.tag': 'read_only_beta' } })
      : JSON.stringify({ code: 'read_only_beta', message: 'ILLUMENOCTIS Beta is read-only: nothing was saved.' });
    return new Response(body, { status: 403, statusText: 'Read-only beta', headers: { 'Content-Type': 'application/json' } });
  }
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    const method = (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET';
    const v = verdict(url, method);
    if (v !== 'ok') return Promise.resolve(stop(v, url, method));
    return raw(input, init);
  };
  window.__betaVerdict = verdict;
  /* XMLHttpRequest: the program does not use it, but nothing may get round the guard */
  const XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, url) { this.__betaV = verdict(url, m); this.__betaU = url; this.__betaM = m; return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () { if (this.__betaV && this.__betaV !== 'ok') { stop(this.__betaV, this.__betaU, this.__betaM); throw new Error('ILLUMENOCTIS Beta is read-only'); } return XS.apply(this, arguments); };
  if (navigator.sendBeacon) { const SB = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (url, data) { if (verdict(url, 'POST') !== 'ok') { stop('supabase', url, 'POST'); return false; } return SB(url, data); }; }
})();
