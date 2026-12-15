/* An error from the network or a busy server (offline, timed out, 5xx, too many requests) says
   nothing about the site: such a result is never kept as "failed", so it is tried again later. */
window.illuTransient = msg => /net::|ERR_[A-Z_]+|timed? ?out|timeout|ECONN|ENOTFOUND|EAI_AGAIN|socket|network|offline|abort|page -\d+|\b(429|5\d\d)\b|stopped:/i.test(String(msg || ''));
/* ILLUMÉNOCTIS — what the program adds to the dashboard, loaded after its own code.
   The dashboard's ID panel keeps its look; underneath, its password, sign-out and the
   owner's reset now act on the program's real sign-in. */
(function () {
'use strict';
const sb = window.__illuSb;
const $ = s => document.querySelector(s);
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* a new password typed into "You" goes to the sign-in, never onto a document */
try {
  window.pwHash = async function (pw, salt) {
    if (salt !== undefined) return { h: 'program', s: salt };   // nothing in the program checks a password this way
    const { error } = await sb.auth.updateUser({ password: String(pw) });
    if (error) throw error;
    return { h: 'program', s: '' };
  };
} catch (e) { console.error(e); }

/* "Sign out" (the dashboard calls it Forget) ends the program's session */
document.addEventListener('click', e => {
  const f = e.target.closest && e.target.closest('#idforget');
  if (f) { e.preventDefault(); e.stopImmediatePropagation(); window.__illuSignOut(); }
}, true);

/* the owner's "Reset password": type the new one here and it is set at once */
document.addEventListener('click', e => {
  const r = e.target.closest && e.target.closest('[data-reset]');
  if (!r) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const row = r.closest('.idperson');
  if (!row || row.nextElementSibling && row.nextElementSibling.classList.contains('illupw')) return;
  const pid = r.dataset.reset;
  const nmEl = row.querySelector('.idpn');
  const name = nmEl ? nmEl.textContent.trim() : '';
  if (!name) return;
  row.insertAdjacentHTML('afterend', '<div class="illupw"><input type="password" maxlength="64" placeholder="New password for ' + escH(name) +
    ' (4 or more)"><button type="button" class="idbtn">Set</button><s></s></div>');
  const box = row.nextElementSibling, inp = box.querySelector('input'), msg = box.querySelector('s');
  inp.focus();
  const go = async () => {
    if (inp.value.length < 4) { msg.textContent = 'At least 4 characters.'; return; }
    msg.textContent = 'Setting…';
    const { error } = await sb.rpc('admin_reset_password', { p_name: name, p_password: inp.value });
    if (error) { msg.textContent = 'Could not set it: ' + error.message; return; }
    msg.textContent = 'Done — ' + name + ' signs in with the new password.';
    inp.value = ''; inp.disabled = true;
  };
  box.querySelector('button').addEventListener('click', go);
  inp.addEventListener('keydown', k => { if (k.key === 'Enter') go(); });
}, true);

/* deleting your own ID is the owner's job in the program (it also closes the sign-in) */
const st = document.createElement('style');
st.textContent = '#iddelwrap{display:none!important}' +
  /* the top bar's main buttons (Download this list, + Create a new card, Contact sheet...) a size smaller */
  '#abtools button.abnew{padding:5px 10px;border-radius:7px;font-size:10.5px;letter-spacing:.05em}' +
  /* Agency type chips on Directory rows */
  '.atchips{display:inline-flex;gap:4px;margin-left:8px;flex-wrap:wrap;vertical-align:middle}' +
  '.atchip{font-family:var(--mono);font-size:9px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;padding:2px 8px;border-radius:20px;border:1px solid var(--line2);background:linear-gradient(180deg,rgba(255,255,255,.72),rgba(255,255,255,0)),#EDEAF1;color:var(--mut)}' +
  '.atchip[data-at="modeling"]{background:linear-gradient(180deg,rgba(255,255,255,.72),rgba(255,255,255,0)),#E3E7F4;color:#33407A}' +
  '.atchip[data-at="mother"]{background:linear-gradient(180deg,rgba(255,255,255,.72),rgba(255,255,255,0)),#F3E4EA;color:#7A3350}' +
  '.atchip[data-at="talent"]{background:linear-gradient(180deg,rgba(255,255,255,.72),rgba(255,255,255,0)),#DFEDE4;color:#2E6845}' +
  '.illupw{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 10px 34px}' +
  '.illupw input{flex:1;min-width:160px;padding:6px 9px;border:1px solid var(--line);border-radius:7px;background:var(--surf2);color:var(--ink);font:13px var(--sans)}' +
  '.illupw s{text-decoration:none;flex-basis:100%;font-size:11.5px;color:var(--mut)}';
document.head.appendChild(st);
})();

/* ==================== Booking folders on this computer ====================
   A card in progress on the Booking tab gets its folder - BOOKING/<Model - Agency>/ with
   the eight numbered folders, on this computer and in Dropbox - as soon as its name and agency are filled in and have
   stopped changing for a few seconds. One folder per card on each computer: renaming a
   card later does not make a second folder. Cancelled cards get none. */
(function () {
  if (!window.illu || !window.illu.bookingFolder) return;
  const KEY = 'illu.bkfolders';
  const done = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
  const timers = new Map();
  const toast = msg => {
    let t = document.getElementById('illutoast');
    if (!t) { t = document.createElement('div'); t.id = 'illutoast'; document.body.appendChild(t); }
    t.textContent = msg; t.dataset.on = '1'; clearTimeout(t.__t); t.__t = setTimeout(() => { t.dataset.on = '0'; }, 4200);
  };
  window.__illuToast = toast;
  /* the Dropbox copy: kept apart, so cards whose computer folder was made before the Dropbox
     part existed get theirs too, under the very same folder name */
  const KEY2 = 'illu.bkdrop';
  const drop = (() => { try { return JSON.parse(localStorage.getItem(KEY2) || '{}') || {}; } catch (e) { return {}; } })();
  const save2 = () => { try { localStorage.setItem(KEY2, JSON.stringify(drop)); } catch (e) {} };
  const base = p => String(p || '').split(/[\\/]/).pop();
  let dropWarned = false, dropBusy = Promise.resolve();
  function dropResult(bid, d, quiet) {
    if (d && d.ok) { drop[bid] = d.path; save2(); return !d.existed; }
    if (!dropWarned) { dropWarned = true; console.warn('[booking] Dropbox folder not made:', d && d.why);
      if (!quiet) toast('Dropbox folder could not be made (' + ((d && d.why) || 'unknown') + ')'); }
    return false;
  }
  /* 1.2.339: the folder name is HER own - when another card (another girl of the same name at the same agency) already uses
     "Name - Agency", hers gets the end of her own page address: "SABINA (sabina-2) - NN Models". Saved on her card (c.fd). */
  function freeFolderName(bid, c) {
    const base = String(c.nm).trim(), ag = String(c.ag).trim();
    const used = new Set(); try { for (const o of BOOK.values()) if (o && o.id !== bid) used.add(bvFolderName(o).toLowerCase()); } catch (e) {}
    let nm = base + ' - ' + ag; if (!used.has(nm.toLowerCase())) return nm;
    let tag = ''; try { tag = decodeURIComponent(new URL(c.k).pathname).split('/').filter(Boolean).pop() || ''; } catch (e) {}
    tag = tag.replace(/\.(html?|php|web)$/i, '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 40) || bid.slice(-5);
    nm = base + ' (' + tag + ') - ' + ag; if (!used.has(nm.toLowerCase())) return nm;
    return base + ' (' + bid.slice(-5) + ') - ' + ag;
  }
  async function make(bid, c) {
    if (done[bid]) return;
    const card = (typeof BOOK !== 'undefined' && BOOK.get(bid)) || null;
    let fd = card && card.fd ? String(card.fd) : '';
    if (!fd && card) { fd = freeFolderName(bid, card); card.fd = fd; try { saveBook(bid, true); } catch (e) {} }
    const i = fd.lastIndexOf(' - ');
    const r = await window.illu.bookingFolder(i > 0 ? fd.slice(0, i) : c.nm, i > 0 ? fd.slice(i + 3) : c.ag);
    if (r && r.ok) {
      done[bid] = r.path; save();
      const newDrop = dropResult(bid, r.drop, true);
      if (!drop[bid]) toast('Folder made on this computer only: BOOKING › ' + base(r.path) + ' - Dropbox: ' + ((r.drop && r.drop.why) || 'not found'));
      else if (!r.existed || newDrop) toast('Folder made: BOOKING › ' + base(r.path) + ' (this computer + Dropbox)');
    }
  }
  function makeDrop(bid) {
    if (drop[bid] || !done[bid] || !window.illu.bookingDropbox) return;
    dropBusy = dropBusy.then(async () => {
      if (drop[bid] || dropWarned) return;
      const d = await window.illu.bookingDropbox(base(done[bid]));
      if (dropResult(bid, d)) toast('Folder made in Dropbox: BOOKING › ' + base(d.path));
    }).catch(() => {});
  }
  claude.use('db').then(db => {
    if (!db) return;
    db.collection('book').onSnapshot(snap => {
      for (const d of snap.docs) {
        const c = d.data(); if (!c) continue;
        const bid = d.id;
        const nm = String(c.nm || '').trim(), ag = String(c.ag || '').trim();
        if (done[bid] && c.st === 'proc') makeDrop(bid);
        if (done[bid] || c.st !== 'proc' || !nm || !ag) { clearTimeout(timers.get(bid)); continue; }
        clearTimeout(timers.get(bid));
        timers.set(bid, setTimeout(() => make(bid, { nm, ag, k: c.k }), 6000));
      }
    }, () => {});
  });
})();

/* ==================== Contact agency (Hiworks) ====================
   Email is written from the agency's contact list. A model card's ✉ chip opens her
   agency's contacts; the ✉ beside a contact opens Hiworks addressed to that person, the
   letter written about the model whose card it was opened from. Opened from the Directory
   (no model card), the email is addressed but has no letter. A model anyone has ruled out
   (red) is never put in an email. Nothing is ever sent: Hiworks opens filled in and the
   person presses Send. */
(function () {
  let IDX = null;
  function index() {
    if (IDX) return IDX;
    IDX = new Map();
    try {
      for (const a of AG) for (const b of a.boards || []) for (const m of b.m || []) {
        const raw = String(m[1] || ''); const href = raw.charAt(0) === '|' ? raw.slice(1) : (b.p || '') + raw;
        IDX.set(normKey(href), { nm: m[0] || '', url: href, dom: a.domain, ag: a.name, g: b.g || '?' });
      }
    } catch (e) { console.error(e); }
    return IDX;
  }
  function infoOf(mk) {
    const key = mk.dataset.mk;
    const hit = index().get(key);
    if (hit) return Object.assign({ key }, hit);
    const url = mk.dataset.url || '';
    let dom = ''; try { dom = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}
    const a = (typeof AG !== 'undefined' ? AG : []).find(x => x.domain && dom && (dom === x.domain || dom.endsWith('.' + x.domain)));
    return { key, nm: mk.dataset.nm || '', url, dom: a ? a.domain : dom, ag: a ? a.name : (String(mk.dataset.meta || '').split(' · ')[0] || dom), g: '?' };
  }
  const anyRed = key => { try { if (window.__illuVoteState) return window.__illuVoteState(key) === 'cxl'; return lampAny(key, 'r'); } catch (e) { return false; } };

  /* the words */
  const SUBJECT = 'MDI MODEL MANAGEMENT - Model Inquiry (Seoul, South Korea)';
  const escT = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function letter(agName, models) {
    const me = (typeof meRec === 'function' && meRec()) || {};
    const one = models.length === 1;
    const g = one ? models[0].g : '';
    const [sub, pos] = g === 'F' ? ['she', 'her'] : g === 'M' ? ['he', 'his'] : ['they', 'their'];
    const L = [
      'Dear ' + agName + ' Team,', '',
      'I hope you are doing well.', '',
      'My name is ' + (me.n || '') + ', and I am an international booker at MDI Model Management in Seoul, South Korea.', '',
      'I came across your website and am interested in the following ' + (one ? 'model' : 'models') + ':', ''
    ];
    for (const m of models) { L.push(String(m.nm || '').toUpperCase()); L.push('\u0000' + m.url); L.push(''); }
    if (one) {
      L.push('Could you kindly let me know if ' + sub + ' ' + (sub === 'they' ? 'are' : 'is') + ' available for placement in South Korea?', '');
      L.push('If so, I would appreciate it if you could share ' + pos + ' full book, recent snaps, and videos.', '');
    } else {
      L.push('Could you kindly let me know if they are available for placement in South Korea?', '');
      L.push('If so, I would appreciate it if you could share their full books, recent snaps, and videos.', '');
    }
    L.push('Looking forward to hearing from you.', '', 'Thank you!', '');
    const html = L.map(l => l === '' ? '<p><br></p>' : l.charAt(0) === '\u0000'
      ? '<p><a href="' + escT(l.slice(1)) + '">' + escT(l.slice(1)) + '</a></p>' : '<p>' + escT(l) + '</p>').join('');
    const text = L.map(l => l.replace('\u0000', '')).join('\n');
    return { html, text };
  }
  window.__illuLetter = letter;

  function compose(job) {
    if (window.illu && window.illu.hiworks) window.illu.hiworks(job);
    else if (window.illu && window.illu.web) phoneCompose(job);
    else (window.__illuComposed = window.__illuComposed || []).push(job);
  }
  /* 1.2.282 (user, 24 Nov 2026: "Unable to navigate to Hiworks to send email via mobile. I can't continue on to actually
     signing in to Hiworks"): on the phone nothing happened after the template was picked - only the computer program can
     fill Hiworks' compose page. Hiworks' page takes no To / Subject / text in its address (tried 24 Nov), so the phone shows
     the email ready to copy, piece by piece, and opens Hiworks' own compose page in the browser, where the person signs in
     themselves and pastes. The program never sends anything. */
  function phoneCompose(job) {
    const ko = typeof LANG !== 'undefined' && LANG === 'ko', T = (en, k) => ko ? k : en;
    let box = document.getElementById('illuhwph'); if (box) box.remove();
    box = document.createElement('div'); box.id = 'illuhwph'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const to = (job.to || []).join(', '), cc = (job.cc || []).join(', ');
    const row = (k, lab, val, big) => !val ? '' : '<div class="hwpr"><div class="hwph"><b>' + lab + '</b><button type="button" class="hwpc" data-hwpc="' + k + '">' + T('Copy', '복사') + '</button></div>' +
      (big ? '<pre class="hwpv">' + escT(val) + '</pre>' : '<div class="hwpv">' + escT(val) + '</div>') + '</div>';
    box.innerHTML = '<div class="hwpveil" data-hwpx></div><div class="hwpbox">' +
      '<div class="hwptop"><h3>' + T('Email in Hiworks', 'Hiworks에서 이메일') + '</h3><button type="button" class="hwpx" data-hwpx aria-label="' + T('Close', '닫기') + '">✕</button></div>' +
      '<p class="hwphelp">' + T('Hiworks opens in your browser — sign in there if it asks. Copy each part below and paste it into Hiworks. Nothing is sent until you press Send in Hiworks yourself.',
        'Hiworks가 브라우저에서 열립니다 — 요청하면 로그인하세요. 아래 항목을 복사해 Hiworks에 붙여넣으세요. Hiworks에서 직접 보내기를 누르기 전에는 아무것도 보내지지 않습니다.') + '</p>' +
      row('to', T('To', '받는 사람'), to) + row('cc', T('CC', '참조'), cc) + row('subject', T('Subject', '제목'), job.subject || '') + row('text', T('Text', '본문'), job.text || '', true) +
      '<div class="hwpacts"><a class="hwpgo" href="https://mails.office.hiworks.com/write?mode=normal" target="_blank" rel="noopener" data-hwpgo>' + T('Copy text & open Hiworks', '본문 복사 후 Hiworks 열기') + ' ↗</a></div>' +
      '<p class="hwpmsg" role="status"></p></div>';
    const val = { to, cc, subject: job.subject || '', text: job.text || '' };
    const say = s => { const m = box.querySelector('.hwpmsg'); if (m) m.textContent = s; };
    const copy = async (k, btn) => {
      let ok = false; try { await navigator.clipboard.writeText(val[k]); ok = true; } catch (e) {}
      if (!ok) { try { const t = document.createElement('textarea'); t.value = val[k]; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (e) {} }
      if (btn) { btn.textContent = ok ? T('Copied', '복사됨') : T('Select & copy', '직접 복사'); btn.classList.toggle('on', ok); }
      if (!ok) say(T('Copying is blocked here - press and hold the text to copy it.', '복사가 막혀 있습니다 - 글자를 길게 눌러 복사하세요.'));
      return ok;
    };
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-hwpx],[data-hwpc],[data-hwpgo]'); if (!b) return;
      if (b.hasAttribute('data-hwpx')) { box.remove(); return; }
      if (b.dataset.hwpc) { copy(b.dataset.hwpc, b); return; }
      if (b.hasAttribute('data-hwpgo')) { copy('text', box.querySelector('[data-hwpc="text"]')); say(T('Text copied. In Hiworks: paste it into the message, then copy To and Subject from here.', '본문을 복사했습니다. Hiworks에서 본문에 붙여넣고, 받는 사람과 제목은 여기서 복사하세요.')); }
    });
    document.body.appendChild(box);
  }
  window.__illuPhoneCompose = phoneCompose;
  window.__illuCompose = compose;
  /* 1.2.171 (user: "When an email gets sent out via Hiworks regarding a model, I want the Email Stage to automatically
     change the status of the Email to Processing"): the program confirms the email in Hiworks' Sent side (main.js);
     each model in it that has a booking card gets Email = In process, unless it is already In process or Done */
  function emailSent(d) {
    const done = [];
    for (const k of (d && d.about) || []) {
      let c = null; try { c = /^bid:/.test(k) ? BOOK.get(k.slice(4)) : (typeof bkForKey === 'function' ? bkForKey(k) : null); } catch (e) {}
      /* 1.2.198 (user: "automatically change the status of the model to booking"): not on the Booking board yet -> she is put there */
      if (!c && !/^bid:/.test(k)) { try { c = window.__illuAutoBook && window.__illuAutoBook(k, {}); } catch (e) {} }
      if (!c || !c.id) continue;
      /* 1.2.204: who sent it, for the agency's "Emailed before" (Hiworks shows only booking1@) */
      if (d.no && window.__illuEmBy) { window.__illuEmBy(c, d.no); try { saveBook(c.id, true); } catch (e) {} }
      const st = (c.s && c.s.email) || {}, now = (st.p === 'g' || st.p === 'y') ? st.p : (st.d ? 'g' : '');
      if (now) continue;
      try { window.__illuSetStage && window.__illuSetStage(c.id, 'email', 'y'); done.push(c.nm || ''); } catch (e) {}
    }
    if (done.length) { try { const t = document.createElement('div'); t.className = 'illusenttoast'; t.setAttribute('role', 'status'); t.textContent = 'Email sent · ' + done.join(', ') + ' — Email stage is now In process'; document.body.appendChild(t); setTimeout(() => t.remove(), 6000); } catch (e) {} }
    return done;
  }
  window.__illuEmailSentOnly = emailSent;
  window.__illuEmailSent = d => { const r = emailSent(d); setTimeout(() => { try { window.__illuCheckMine && window.__illuCheckMine(); } catch (e) {} }, 2000); return r; };
  try { if (window.illu && window.illu.onHiworksSent) window.illu.onHiworksSent(d => window.__illuEmailSent(d)); } catch (e) {}

  /* 1.2.197 (user, 15 Nov 2026: "Once an email is sent through Hiworks, I want you to automatically change the status of the model
     to booking ... I sent an email regarding the model to the agent, but I had to change the status manually"): the emails I
     sent are checked in Hiworks every few minutes (read only, also the ones written in Hiworks itself, not only through the
     program). Each model whose page link is in the email - above any quoted earlier email - gets:
       - her card on the Booking board (Send to Booking, no questions; a card already there is used as it is),
       - Email = In process, when the Email stage has not been started,
       - the email itself in her Email tab.
     Only emails to someone outside MDI count, and an email linking more than 8 models is left alone (a forwarded list). */
  /* 1.2.198 (user, 15 Nov 2026: "aren't you capable of retrieving the material/email history when I select 'collect from hiworks',
     without having you check every 3 minutes"): no repeated checking. The sent emails are looked at once when the program
     starts, right after an email is sent from the program's Hiworks window, and Collect from Hiworks brings them in for her. */
  const MINE_MAX_LINKS = 8;
  const mineKey = () => { try { return 'illu.hwmine.' + (ME || ''); } catch (e) { return 'illu.hwmine.'; } };
  const mineState = () => { try { const v = JSON.parse(localStorage.getItem(mineKey()) || 'null'); if (v && v.since) return { since: v.since, done: Array.isArray(v.done) ? v.done : [], nm: v.nm || 0 }; } catch (e) {} return { since: new Date(Date.now() - 3 * 864e5).toISOString(), done: [], nm: 1 }; };
  const mineSave = st => { try { localStorage.setItem(mineKey(), JSON.stringify({ since: st.since, done: st.done.slice(-500), nm: st.nm || 0 })); } catch (e) {} };
  /* the text I wrote, without the earlier email quoted under it */
  function ownPart(body) {
    const t = '\n' + String(body || '');
    const m = t.search(/\n\s*(-{2,}\s*Original Message\s*-{2,}|-{2,}\s*원본 메일\s*-{2,}|On .{4,120}wrote:|From:\s.+\n|보낸 사람\s*:|>\s)/i);
    return m >= 0 ? t.slice(0, m) : t;
  }
  /* 1.2.253 (user, 18 Nov 2026 - a reply to United for Models' own email: "Gosia Z" / "Kinga S", each over a mediaslide
     package link, models the user had liked): a model is also found by the name written right above a link (or before it
     on the same line) in my own part of the email - "First L" / "First Lastname" against the models of the agency the
     email went to. Accents count as plain letters (Ż = Z, Ł = L). More than one model fits -> the one I liked; still more
     than one, or none -> left out (never a guess). The email quoted under mine (e.g. the agency's list) does not count. */
  const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/[đĐ]/g, 'd').replace(/ß/g, 'ss').replace(/[æÆ]/g, 'ae').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const liked = m => { try { return !!(window.__illuFavHas && (window.__illuFavHas(m.key) || window.__illuFavHas(m.url))); } catch (e) { return false; } };
  function nameLinks(text, doms, own) {
    const D = [...new Set((doms || []).map(d => String(d || '').toLowerCase().replace(/^www\./, '')).filter(d => d && !/(^|\.)mdient\.com$/.test(d)))];
    if (!D.length) return [];
    let ms = []; for (const d of D) { try { ms = ms.concat(agModels(d)); } catch (e) {} }
    if (!ms.length) return [];
    const lines = (own === false ? String(text || '') : ownPart(text)).replace(/\r/g, '').split('\n').map(l => l.trim());
    const out = new Map();
    const tryName = nm => {
      if (!nm || nm.length > 40 || /https?:|@/.test(nm)) return;
      const tk = fold(nm).split(' ').filter(Boolean); if (tk.length < 2 || tk.length > 4) return;
      const rest = tk.slice(1).join(' ');
      const cand = ms.filter(m => { const mt = fold(m.nm).split(' ').filter(Boolean); return mt.length >= 2 && mt[0] === tk[0] && mt.slice(1).join(' ').startsWith(rest); });
      const uniq = [...new Map(cand.map(m => [m.key, m])).values()];
      let pick = uniq.length === 1 ? uniq[0] : null;
      /* 1.2.339: two girls fit the name - neither is picked (it used to take the one in Favorites) */
      if (pick) out.set(pick.key, pick);
    };
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; if (!/https?:\/\//i.test(l)) continue;
      const same = l.match(/^(.{3,40}?)\s*[-–:|]?\s*https?:\/\/\S+\s*$/i);
      if (same) { tryName(same[1].trim()); continue; }
      if (!/^https?:\/\/\S+$/i.test(l)) continue;
      let j = i - 1; while (j >= 0 && !lines[j]) j--;
      if (j >= 0) tryName(lines[j]);
    }
    return [...out.values()].map(m => ({ key: m.key, nm: m.nm, url: m.url }));
  }
  window.__illuNameLinks = nameLinks;
  const domsOf = e => [].concat(e.to || [], e.cc || []).map(a => { const s = String(a || ''); const at = s.lastIndexOf('@'); return at >= 0 ? s.slice(at + 1).replace(/[>\s].*$/, '').toLowerCase() : ''; }).filter(Boolean);
  function modelsIn(e, namesOnly) {
    const urls = namesOnly ? [] : [...new Set((ownPart(e.body).match(/https?:\/\/[^\s<>"')\]]+/g) || []).map(u => u.replace(/[.,;:!?]+$/, '')))];
    const out = [], seen = new Set();
    for (const u of urls) {
      let k = ''; try { k = normKey(u); } catch (er) {}
      if (!k || seen.has(k)) continue;
      const hit = index().get(k);
      let c = null; try { c = typeof bkForKey === 'function' ? bkForKey(k) : null; } catch (er) {}
      if (!hit && !c) continue;
      try { if (window.__illuHidK && window.__illuHidK(k)) continue; } catch (er) {}
      seen.add(k); out.push({ k, nm: (hit && hit.nm) || (c && c.nm) || '', ag: (hit && hit.ag) || (c && c.ag) || '' });
    }
    for (const m of nameLinks(e.body, domsOf(e))) {
      if (seen.has(m.key)) continue;
      try { if (window.__illuHidK && window.__illuHidK(m.key)) continue; } catch (er) {}
      const hit = index().get(m.key);
      seen.add(m.key); out.push({ k: m.key, nm: (hit && hit.nm) || m.nm || '', ag: (hit && hit.ag) || '', byName: true });
    }
    if (namesOnly) return out.filter(m => m.byName);
    return out;
  }
  let MINEBUSY = false;
  async function checkMine() {
    if (MINEBUSY || !(window.illu && window.illu.hiworksMine)) return null;
    try { if (typeof SIGNED === 'function' && !SIGNED()) return null; if (!ME) return null; } catch (e) { return null; }
    MINEBUSY = true;
    const st = mineState(), res = { read: 0, booked: [], stage: [], added: 0 };
    try {
      const r = await window.illu.hiworksMine(ME, st.since, { skip: st.done, max: 40 });
      if (!r || !r.ok) return Object.assign(res, { why: r && (r.need || r.why) });
      const emails = (r.emails || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));   // oldest first
      /* 1.2.253: once, the emails of the last 7 days that were already looked at are read again for models named over a
         link (the new rule above) - only those models are added */
      let again = [];
      if (!st.nm) { try { const r2 = await window.illu.hiworksMine(ME, new Date(Date.now() - 7 * 864e5).toISOString(), { skip: [], max: 40 }); if (r2 && r2.ok) again = (r2.emails || []).filter(x => st.done.includes(String(x.no))).sort((a, b) => String(a.date).localeCompare(String(b.date))); if (r2 && r2.ok) st.nm = 1; } catch (e) {} }
      const work = again.map(x => [x, true]).concat(emails.map(x => [x, false]));
      for (const [raw, namesOnly] of work) {
        res.read++;
        if (!namesOnly) st.done.push(String(raw.no));
        const outside = [].concat(raw.to || [], raw.cc || []).some(a => /@/.test(a) && !/@mdient\.com$/i.test(a));
        if (!outside) continue;
        const ms = modelsIn(raw, namesOnly);
        if (!ms.length || ms.length > MINE_MAX_LINKS) continue;
        for (const m of ms) {
          let c = null; try { c = bkForKey(m.k); } catch (e) {}
          if (!c) { try { c = window.__illuAutoBook && window.__illuAutoBook(m.k, { nm: m.nm, ag: m.ag }); } catch (e) { console.error(e); } if (c) res.booked.push(c.nm || m.nm); }
          if (!c || !c.id || c.st === 'canc') continue;
          const s0 = (c.s && c.s.email) || {}, now = (s0.p === 'g' || s0.p === 'y') ? s0.p : (s0.d ? 'g' : '');
          if (!now && (!c.by || c.by === ME)) { try { window.__illuSetStage && window.__illuSetStage(c.id, 'email', 'y'); res.stage.push(c.nm || m.nm); } catch (e) {} }
          try { if (window.__illuEmail && window.__illuEmail.addMine && await window.__illuEmail.addMine(c, raw)) res.added++; } catch (e) { console.error(e); }
        }
      }
      if (emails.length) { const last = emails[emails.length - 1].date; const m = String(last || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);
        if (m) { const t = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() - 60 * 60 * 1000; if (t > Date.parse(st.since)) st.since = new Date(t).toISOString(); } }
      mineSave(st);
      const names = [...new Set(res.booked.concat(res.stage))];
      if (names.length) {
        const t = document.createElement('div'); t.className = 'illusenttoast'; t.setAttribute('role', 'status');
        t.textContent = 'Email sent · ' + names.join(', ') + ' — ' + (res.booked.length ? 'on the Booking board, ' : '') + 'Email stage In process';
        document.body.appendChild(t); setTimeout(() => t.remove(), 7000);
      }
    } catch (e) { console.error('hiworks mine', e); }
    finally { MINEBUSY = false; }
    return res;
  }
  window.__illuCheckMine = checkMine;
  if (window.illu && window.illu.hiworksMine && !window.illu.web) {
    setTimeout(checkMine, 20000);
    /* 1.2.252: the Hiworks window closed (or left the writing page): read my Sent mail - a little later, and once more,
       because Hiworks lists a sent email after a few seconds. A sent inquiry -> her booking card, Email = In process. */
    try { if (window.illu.onHiworksClosed) window.illu.onHiworksClosed(() => { setTimeout(checkMine, 6000); setTimeout(checkMine, 40000); }); } catch (e) {}
  }

  /* ---------- email templates (docs mailtpl/<id>: {name, subject, body, kind, by, at, o}) ---------- */
  const TPL = new Map();
  const BUILTIN = { id: 'model-inquiry', name: 'Model inquiry (Seoul)', subject: SUBJECT, kind: 'inquiry', o: 0, note: 'Lists the models you picked; says she / he / they by itself' };
  (function listen() {
    if (typeof DB === 'undefined' || !DB) { setTimeout(listen, 800); return; }
    try { DB.collection('mailtpl').onSnapshot(sn => { TPL.clear(); for (const x of (sn.docs || [])) { const v = typeof docOf === 'function' ? docOf(x) : x.data(); if (v && !v.off) TPL.set(x.id, Object.assign({ id: x.id }, v)); } paintPick(); }, () => {}); } catch (e) {}
    /* the template the user had saved becomes the first entry, for everyone */
    setTimeout(async () => { try { if (!TPL.has(BUILTIN.id) && typeof SIGNED === 'function' && SIGNED()) { const snap = await DB.doc('mailtpl/' + BUILTIN.id).get(); const v = typeof docOf === 'function' ? docOf(snap) : null; if (!v) await DB.doc('mailtpl/' + BUILTIN.id).set({ name: BUILTIN.name, subject: BUILTIN.subject, kind: 'inquiry', body: '', o: 0, by: (typeof ME !== 'undefined' && ME) || '', at: new Date().toISOString() }); } } catch (e) {} }, 6000);
  })();
  const list = () => { const l = [...TPL.values()]; if (!l.some(t => t.id === BUILTIN.id)) l.push(BUILTIN); return l.sort((p, q) => (p.o || 0) - (q.o || 0) || String(p.name).localeCompare(String(q.name))); };
  function fill(t, agName, ms) {
    if (t.kind === 'inquiry' && !String(t.body || '').trim()) return Object.assign({ subject: t.subject || SUBJECT }, ms.length ? letter(agName, ms) : letter(agName, []));
    const me = (typeof meRec === 'function' && meRec()) || {};
    /* the sex set on her card wins over the board's label (illu-sex.js) */
    const sexOfM = m => { let x = ''; try { x = window.__illuSexOf ? (window.__illuSexOf(m.key) || window.__illuSexOf(m.url)) : ''; } catch (e) {} return x || m.g || '?'; };
    const one = ms.length === 1, g = one ? sexOfM(ms[0]) : '';
    const [sub, pos] = g === 'F' ? ['she', 'her'] : g === 'M' ? ['he', 'his'] : ['they', 'their'];
    /* 1.2.162: grammar that follows how many models (one: "Is she", "model"; more: "Are they", "models") - {Is} {She} {Her} capitalised at a sentence start */
    const isW = sub === 'they' ? 'are' : 'is', cap = w => w.charAt(0).toUpperCase() + w.slice(1);
    const rep = x => String(x || '').replace(/\{agency\}/gi, agName || '').replace(/\{my name\}/gi, me.n || '').replace(/\{model\(s\)\}/gi, one ? 'model' : 'models').replace(/\{model\}/g, one ? String(ms[0].nm || '') : 'the models')
      .replace(/\{Is\}/g, cap(isW)).replace(/\{is\}/g, isW).replace(/\{She\}/g, cap(sub)).replace(/\{she\}/g, sub).replace(/\{Her\}/g, cap(pos)).replace(/\{her\}/g, pos)
      .replace(/\{date\}/gi, new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
    const lines = [];
    /* 1.2.287: {Model Name} / {Model Link} (as written in "Model Inquiry v.2") are the same list as {models}: the line with
       the name becomes the list (names with their links), a line with only the link is then not needed */
    let body = String(t.body || '');
    if (/\{model name\}/i.test(body)) body = body.split('\n').filter(l => !/^\s*\{model link\}\s*$/i.test(l)).map(l => /\{model name\}/i.test(l) ? '{models}' : l).join('\n');
    else body = body.replace(/^\s*\{model link\}\s*$/gim, '{models}');
    body = agree(body, ms.length, g);
    /* {models}: each name as the agency writes it, its link under it, a blank line between */
    for (const l of rep(body).split('\n')) { if (/\{models\}/i.test(l)) { ms.forEach((m, i) => { lines.push(String(m.nm || '')); lines.push('\u0000' + m.url); if (i < ms.length - 1) lines.push(''); }); } else lines.push(l); }
    const html = lines.map(l => l === '' ? '<p><br></p>' : l.charAt(0) === '\u0000' ? '<p><a href="' + escT(l.slice(1)) + '">' + escT(l.slice(1)) + '</a></p>' : '<p>' + escT(l) + '</p>').join('');
    return { subject: rep(agree(t.subject, ms.length, g)), html, text: lines.map(l => l.replace('\u0000', '')).join('\n') };
  }
  /* 1.2.287 (user, 24 Nov 2026: "regarding the following templates when sending out emails, depending on the model(s), I want
     you to grammatically fix the pronouns and all other wordings also depending on singular/plural"): the template's own
     words follow the models picked - one woman: she / her / is / model / book; one man: he / him / his; more than one, or one
     whose sex is not known: they / them / their / are / models / books. Generic wording about other models ("if you have
     other suitable models ... their details") is left as written. */
  function agree(text, n, g) {
    if (!n) return String(text || '');
    const one = n === 1, sg = one && (g === 'F' || g === 'M');          // a singular pronoun ("she is"); one model of unknown sex: "they are"
    const S = !sg ? 'they' : g === 'F' ? 'she' : 'he', O = !sg ? 'them' : g === 'F' ? 'her' : 'him', P = !sg ? 'their' : g === 'F' ? 'her' : 'his';
    const PP = !sg ? 'theirs' : g === 'F' ? 'hers' : 'his', X = !sg ? 'themselves' : g === 'F' ? 'herself' : 'himself';
    const like = (w, src) => src === src.toUpperCase() && src.length > 1 ? w.toUpperCase() : src.charAt(0) === src.charAt(0).toUpperCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    const AFTER_OBJ = /^(and|or|but|to|for|with|at|in|on|by|about|from|as|if|so|that|know|please|too|again|now|soon|back|up|off|out|over|into|onto|away|down|through|when|once|after|before|until|while|because|since|is|was|will|would|can|could|has|have|had|the|a|an|this|that|these|those|our|my|your|any|some|all|directly|via|through|here|there)$/i;
    /* a sentence-by-sentence pass; within a sentence, nothing after a generic plural ("other suitable models") is changed */
    const GENERIC = /\b(other|suitable|available|new|more|any|similar)\s+(\w+\s+)?models\b/i;
    const fix = seg => {
      let s = seg;
      /* "any of them are" / "all of them" -> she / they */
      s = s.replace(/\b(any|each|all|either|both|one|some) of them\b/gi, (m, a) => one ? like(S, a) : m);
      /* counted nouns: the following model(s), this/these model(s), her/their (full) book(s) */
      s = s.replace(/\b(following|above|listed|mentioned) (models?)\b/gi, (m, a, w) => a + ' ' + like(one ? 'model' : 'models', w));
      s = s.replace(/\b(this|these|that|those) (models?)\b/gi, (m, d, w) => { const dd = d.toLowerCase(); const nd = one ? (dd === 'these' ? 'this' : dd === 'those' ? 'that' : dd) : (dd === 'this' ? 'these' : dd === 'that' ? 'those' : dd); return like(nd, d) + ' ' + like(one ? 'model' : 'models', w); });
      /* pronouns */
      s = s.replace(/\b(she's|he's|they're|she'd|he'd|they'd|she'll|he'll|they'll|herself|himself|themselves|theirs|hers|she|he|they|him|them|his|their|her)\b('?)/gi, (m, w, q, off, all) => {
        const lw = w.toLowerCase();
        const c = { "she's": S + "'s", "he's": S + "'s", "they're": S + "'re", "she'd": S + "'d", "he'd": S + "'d", "they'd": S + "'d", "she'll": S + "'ll", "he'll": S + "'ll", "they'll": S + "'ll" }[lw];
        if (c) { const r = sg ? c.replace(/'re$/, "'s") : c.replace(/'s$/, "'re"); return like(r, w) + q; }
        if (lw === 'she' || lw === 'he' || lw === 'they') return like(S, w) + q;
        if (lw === 'him' || lw === 'them') return like(O, w) + q;
        if (lw === 'his' || lw === 'their') return like(P, w) + q;
        if (lw === 'theirs' || lw === 'hers') return like(PP, w) + q;
        if (/self|selves/.test(lw)) return like(X, w) + q;
        /* her: "her full book" (possessive) or "contact her and" (object) */
        const next = (all.slice(off + m.length).match(/^\s+([A-Za-z][\w-]*)/) || [])[1];
        return like(next && !AFTER_OBJ.test(next) ? P : O, w) + q;
      });
      /* her/their (full) book(s), portfolio(s) */
      s = s.replace(/\b(her|his|their)((?:\s+(?:full|latest|recent|updated|complete))*)\s+(books?|portfolios?|comp cards?)\b/gi, (m, p, adj, nn) => { const base = nn.replace(/s$/i, ''); return p + adj + ' ' + (one ? base : base + 's'); });
      /* the verb that goes with the pronoun */
      const SG = { are: 'is', were: 'was', have: 'has', do: 'does', "don't": "doesn't", "aren't": "isn't", "weren't": "wasn't", "haven't": "hasn't" };
      const PL = { is: 'are', was: 'were', has: 'have', does: 'do', "doesn't": "don't", "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't" };
      const V = sg ? SG : PL, vre = Object.keys(V).map(k => k.replace("'", "'")).join('|');
      /* not after a helper verb: "does she have", "can she do" stay as they are */
      s = s.replace(new RegExp("(^|[^\\w'])((?:(?:do|does|did|can|could|will|would|should|may|might|must|don't|doesn't|didn't|can't|won't)\\s+)?)(" + S + ')(\\s+(?:also\\s+|still\\s+|currently\\s+)?)(' + vre + ")(?![\\w'])", 'gi'), (m, pre, aux, p, sp, v) => aux ? m : pre + p + sp + like(V[v.toLowerCase()], v));
      /* the model / these models + is / are */
      const NV = one ? { are: 'is', were: 'was', have: 'has' } : { is: 'are', was: 'were', has: 'have' };
      s = s.replace(new RegExp('\\b((?:this|that|these|those|the following|the above|the) models?)(\\s+)(' + Object.keys(NV).join('|') + ')\\b', 'gi'), (m, np, sp, v) => np + sp + like(NV[v.toLowerCase()], v));
      s = s.replace(new RegExp("(^|[^\\w'])(" + vre + ')(\\s+)(' + S + ')\\b', 'gi'), (m, pre, v, sp, p) => pre + like(V[v.toLowerCase()], v) + sp + p);
      return s;
    };
    /* {she}, {Is}, {models} ... are filled in later as they are written - kept out of this pass */
    const PH = []; text = String(text || '').replace(/\{[^{}\n]*\}/g, m => { PH.push(m); return '\u0001' + (PH.length - 1) + '\u0001'; });
    return text.split('\n').map(line => line.split(/(?<=[.!?])(\s+)/).map(seg => {
      if (/^\s*$/.test(seg)) return seg;
      const gm = seg.match(GENERIC);
      if (!gm) return fix(seg);
      const cut = gm.index + gm[0].length;            /* the words before "other suitable models" follow the picked models */
      return fix(seg.slice(0, cut)) + seg.slice(cut);
    }).join('')).join('\n').replace(/\u0001(\d+)\u0001/g, (m, i) => PH[+i]);
  }
  window.__illuAgree = agree;
  /* 1.2.287 (user, 24 Nov 2026: "When I selected 'Confirm' for Illia, it mentioned that I was responsible for 'her card'. Illia is
     a male model. Make sure that the pronouns are correct when you mention it"): the program's own messages about one model
     follow that model's sex - set on the card (Gender), else her booking card, else the agency board's label. Not known yet:
     they / their (set Male or Female on the card and it says he / she). */
  function sexFor(k, c) {
    try {
      if (!c && /^bid:/.test(String(k || ''))) c = BOOK.get(String(k).slice(4));
      const key = (c && c.k) || (/^bid:/.test(String(k || '')) ? '' : k) || '';
      let g = key && window.__illuSexOf ? window.__illuSexOf(key) : '';
      if (!g && c && (c.g === 'F' || c.g === 'M')) g = c.g;
      if (!g && key && typeof keyInfo === 'function') { const i = keyInfo(key); if (i && (i.g === 'F' || i.g === 'M')) g = i.g; }
      return g === 'F' || g === 'M' ? g : '?';
    } catch (e) { return '?'; }
  }
  window.__illuSexFor = sexFor;
  window.__illuLH = function (k, en, ko) {
    let kor = false; try { kor = typeof LANG !== 'undefined' && LANG === 'ko'; } catch (e) {}
    const t = kor && ko != null ? ko : en;
    if (t !== en || typeof en !== 'string') return t;          /* Korean has no he / she here */
    const g = sexFor(k);
    return g === 'F' ? t : agree(t, 1, g);
  };
  let PK = null;   /* {addr, agName, ms, el, edit} */
  /* 1.2.160 (user: "allow me to also select multiple models from that agency ... to add onto the email"): the agency's
     models, ticked in the same box; the one the email was opened for is ticked already */
  function agModels(dom) {
    const D = window.__illuAgDoms ? window.__illuAgDoms(dom) : [dom];
    const As = (typeof AG !== 'undefined' ? AG : []).filter(x => D.includes(String(x.domain || '').toLowerCase()) || x.domain === dom); if (!As.length) return [];
    const out = new Map();
    /* 1.2.211: a model whose mother agency is another agency in the Directory belongs to that agency's list, not this one */
    let MV = null; try { MV = window.__illuMomMoves ? window.__illuMomMoves() : null; } catch (e) { MV = null; }
    const Dl = D.map(x => String(x || '').toLowerCase().replace(/^www\./, ''));
    const mine = d => Dl.includes(d);
    for (const a of As) for (const b of a.boards || []) for (const m of b.m || []) { const raw = String(m[1] || ''); const url = raw.charAt(0) === '|' ? raw.slice(1) : (b.p || '') + raw; let key = url; try { key = normKey(url); } catch (e) {} if (!String(m[0] || '').trim()) continue; /* 1.2.210 (user): a model with no name is an empty card - left out */ if (MV && MV.get(key) && !mine(MV.get(key))) continue; if (!out.has(key)) out.set(key, { key, nm: m[0] || '', url, g: b.g || '?', ag: a.name, bd: b.d || '' }); }
    if (MV) { const want = [...MV.entries()].filter(([k, d]) => mine(d) && !out.has(k)).map(([k]) => k);
      if (want.length) { const W = new Set(want); const myName = As[0].name;
        for (const a of (typeof AG !== 'undefined' ? AG : [])) for (const b of a.boards || []) for (const m of b.m || []) { const raw = String(m[1] || ''); const url = raw.charAt(0) === '|' ? raw.slice(1) : (b.p || '') + raw; let key = url; try { key = normKey(url); } catch (e) {} if (!W.has(key) || out.has(key) || !String(m[0] || '').trim()) continue; out.set(key, { key, nm: m[0] || '', url, g: b.g || '?', ag: myName, bd: 'Mother agency', from: a.name }); } } }
    return [...out.values()].sort((p, q) => String(p.nm).localeCompare(String(q.nm), undefined, { sensitivity: 'base', numeric: true }));
  }
  window.__illuAgModels = agModels;
  /* a model photo that can't load leaves an empty box (the program does not run inline handlers) */
  window.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest && t.closest('#illutpl .tplth')) t.remove(); }, true);
  function tplPick(anchor, addr, agName, ms, dom) { PK = { addr, agName, ms: (ms || []).slice(), dom: dom || '', edit: null, open: true, q: '', cc: [], full: PKWIN.full, min: false, f: { bd: [], g: '', st: '', ht: ['', ''], bu: ['', ''], wa: ['', ''], hp: ['', ''] } }; try { if (typeof measState !== 'undefined' && measState === 'idle' && typeof loadMeas === 'function') loadMeas(); } catch (e) {} let box = document.getElementById('illutpl'); if (!box) { box = document.createElement('div'); box.id = 'illutpl'; document.body.appendChild(box); } box.hidden = false; paintPick(); }
  /* 1.2.213 (user, 16 Nov 2026: "allow me to go full screen, minimize/maximize, include all filters within this window so I
     can look up the model quicker"): ⛶ fills the screen (remembered), – folds the window into a small bar at the bottom so the
     program behind can be used, and the model list has its own filters: board, women/men, emailed or not, measurements. */
  const PKWIN = { full: (() => { try { return localStorage.getItem('illu.tpl.full') === '1'; } catch (e) { return false; } })() };
  function paintPick() {
    const box = document.getElementById('illutpl'); if (!box || box.hidden || !PK) return;
    box.classList.toggle('min', !!PK.min);
    if (PK.min && !PK.edit) {
      box.innerHTML = '<div class="tplmini" role="dialog" aria-label="Which email? (folded)"><span class="tplminit"><b>Which email?</b><small>To ' + escT(PK.addr) + ' · ' + PK.ms.length + (PK.ms.length === 1 ? ' model' : ' models') + '</small></span>' +
        '<button type="button" class="tplwb" data-tplmin title="Open the window again" aria-label="Open the window again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>' +
        '<button type="button" class="tplwb" data-tplx title="Close" aria-label="Close">✕</button></div>';
      return;
    }
    const me = (typeof ME !== 'undefined' && ME) || '';
    let last = ''; try { last = localStorage.getItem('illu.tpl.last.' + me) || ''; } catch (e) {}
    const L = list(); if (last) L.sort((p, q) => (q.id === last) - (p.id === last));
    if (PK.edit) {
      const t = PK.edit;
      box.innerHTML = '<div class="tplveil" data-tplx></div><div class="tplbox" role="dialog" aria-modal="true"><h3>' + (t.id ? 'Edit template' : 'New template') + '</h3>' +
        '<label>Name<input id="tplnm" maxlength="60" value="' + escT(t.name || '') + '" placeholder="e.g. Follow-up after no reply"></label>' +
        '<label>Subject<input id="tplsub" maxlength="200" value="' + escT(t.subject || '') + '"></label>' +
        '<label>Email<textarea id="tplbody" rows="12" placeholder="Dear {agency} Team,&#10;&#10;…&#10;&#10;{models}&#10;&#10;Thank you!">' + escT(t.body || (t.kind === 'inquiry' ? fill(t, '{agency}', []).text.replace(/following models:\n\n/, 'following models:\n\n{models}\n').replace(/My name is [^,]*,/, 'My name is {my name},') : '')) + '</textarea></label>' +
        '<p class="tplhelp">Filled in for you: <b>{agency}</b> the agency · <b>{my name}</b> your name · <b>{models}</b> the model names with their links · <b>{model}</b> one model\'s name · <b>{model(s)}</b> model or models · <b>{she}</b> / <b>{her}</b> / <b>{is}</b> she·he·they, her·his·their, is·are (write <b>{She}</b> <b>{Is}</b> at the start of a sentence) · <b>{date}</b> today. You can also just write she / her / is / model - it changes by itself to he / his or they / their / are / models for the models you pick. Your Hiworks signature is added by Hiworks.</p>' +
        '<div class="tplacts">' + (t.id && t.id !== BUILTIN.id ? '<button type="button" class="tpldel" data-tpldel="' + escT(t.id) + '">Delete</button>' : '') + '<span></span><button type="button" data-tplback>Back</button><button type="button" class="tplgo" data-tplsave>Save</button></div></div>';
      setTimeout(() => { const i = box.querySelector('#tplnm'); if (i) i.focus(); }, 30);
      return;
    }
    const winB = '<span class="tplwin"><button type="button" class="tplwb" data-tplmin title="Fold the window to a small bar" aria-label="Minimise">–</button>' +
      '<button type="button" class="tplwb" data-tplfull aria-pressed="' + !!PK.full + '" title="' + (PK.full ? 'Back to the normal size' : 'Full screen') + '" aria-label="' + (PK.full ? 'Back to the normal size' : 'Full screen') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (PK.full ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>') + '</svg></button>' +
      '<button type="button" class="tplwb" data-tplx title="Close" aria-label="Close">✕</button></span>';
    box.innerHTML = '<div class="tplveil" data-tplx></div><div class="tplbox' + (PK.open && PK.dom ? ' wide' : '') + (PK.full ? ' full' : '') + '" role="dialog" aria-modal="true"><div class="tplhd"><h3>Which email?</h3>' + winB + '</div><p class="tplto">To <b>' + escT(PK.addr) + '</b>' + (PK.ms.length ? ' · about <b>' + escT(PK.ms.map(m => String(m.nm || '').toUpperCase()).join(', ')) + '</b>' : '') + '</p>' +
      '<div class="tpllist">' + L.map(t => '<div class="tplrow"><button type="button" class="tpluse" data-tpluse="' + escT(t.id) + '"><b>' + escT(t.name) + '</b><small>' + escT(t.subject || '') + (t.id === last ? ' · last used' : '') + '</small></button><button type="button" class="tpled" data-tpled="' + escT(t.id) + '" title="Edit">Edit</button>' + (t.id !== BUILTIN.id ? '<button type="button" class="tpled tpldx' + (PK.arm === t.id ? ' on' : '') + '" data-tpldel="' + escT(t.id) + '" title="Delete this template">' + (PK.arm === t.id ? 'Delete?' : 'Delete') + '</button>' : '') + '</div>').join('') +
      '<div class="tplrow"><button type="button" class="tpluse blank" data-tpluse=""><b>Blank email</b><small>Only the address — write it yourself</small></button></div></div>' +
      '<div class="tplacts"><button type="button" data-tplnew>+ New template</button><span></span><button type="button" data-tplx>Cancel</button></div></div>';
    /* the models in this email */
    /* 1.2.204 (user, 16 Nov 2026, approved demo "Agency Email History"): the agency's models are open right away; the ones
       the team already emailed about or worked on come first, each marked (when it was emailed, replied, on the Booking
       board, on the Team Vote); anyone ruled out stays greyed out. Both web addresses of an agency are listed together. */
    const all = PK.dom ? agModels(PK.dom) : [];
    if (all.length) {
      const on = new Set(PK.ms.map(m => m.key)), q = PK.q.toLowerCase();
      let H = null; try { H = window.__illuAgHist ? window.__illuAgHist(PK.dom) : null; } catch (e) {}
      const day = window.__illuAgDay || (x => x);
      const tagsOf = m => {
        const t = [];
        let c = null; try { c = (H && H.cardOf.get(m.key)) || (typeof bkForKey === 'function' ? bkForKey(m.key) : null); } catch (e) {}
        let vs = ''; try { vs = window.__illuVoteState ? window.__illuVoteState(m.key) : ''; } catch (e) {}
        if (c && c.id) t.push(['wk', c.st === 'done' ? 'Booked' : c.st === 'canc' ? 'Booking cancelled' : 'Booking']);
        else if (vs === 'open' || vs === 'tie') t.push(['wk', 'Team Vote']);
        else if (vs === 'appr') t.push(['wk', 'Approved']);
        try { const x = window.__illuCardMarks ? window.__illuCardMarks(m.key) : null; if (x && x.fav) t.push(['lk', '♥ Liked']); if (x && x.note) t.push(['nt', 'Notes']); } catch (e) {}
        const r = H && H.byModel.get(m.key);
        if (r) t.push(['em', 'Emailed ' + day(r.dt) + (r.rep ? ' · replied' : '')]);
        return t;
      };
      const wkT = m => tagsOf(m).filter(([k]) => k === 'wk' || k === 'em');
      /* 1.2.205 (user, 16 Nov 2026: "from the previous design, there was a window that showed the model cards"): each model
         with her card photo, her name and board under it, as in the approved demo - the same photo her card shows */
      const thumb = m => {
        let src = '';
        try {
          if (!(typeof isMinor === 'function' && isMinor(m.key))) {
            const f = typeof litFacts === 'function' ? litFacts({ key: m.key, nm: m.nm, href: m.url }) : null;
            const h = typeof picCell === 'function' ? picCell(m.key, m.nm, f && f.photo) : '';
            const mm = h.match(/<img[^>]*?\ssrc="([^"]+)"/); if (mm) src = mm[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
            if (/^https?:/i.test(src) && window.illu && window.illu.modelPhotos && !window.illu.web && !window.__noVia) src = 'illuimg://p/' + encodeURIComponent(src) + (/^https?:/i.test(m.url || '') ? '?r=' + encodeURIComponent(m.url) : '');
          }
        } catch (e) { src = ''; }
        /* 1.2.235 (user, 18 Nov 2026: "I also want to be able to like a model card from the email selection page"): a heart on her photo */
        let lk = false; try { lk = !!(window.__illuFavHas && window.__illuFavHas(m.key)); } catch (e) {}
        const hrt = window.__illuFavToggle ? '<button type="button" class="tplhrt' + (lk ? ' on' : '') + '" data-tplfav="' + escT(m.key) + '" aria-pressed="' + lk + '" title="' + (lk ? 'In My Favorites — click to remove' : 'Add to My Favorites') + '" aria-label="' + (lk ? 'Remove from My Favorites' : 'Add to My Favorites') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.3A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.8c0 5.7-7.5 10.3-7.5 10.3z"/></svg></button>' : '';
        return '<span class="tplth">' + (src ? '<img alt="" loading="lazy" decoding="async" src="' + escT(src) + '">' : '') + hrt + '</span>';
      };
      const row = m => { const red = anyRed(m.key), tg = tagsOf(m);
        return '<label class="tplm' + (red ? ' red' : '') + (on.has(m.key) ? ' on' : '') + '" title="' + escT(m.nm + (m.bd ? ' · ' + m.bd : '')) + '"><input type="checkbox" data-tplm="' + escT(m.key) + '"' + (on.has(m.key) ? ' checked' : '') + (red ? ' disabled' : '') + ' aria-label="' + escT(m.nm) + '">' + thumb(m) + '<span class="tplmn"><b>' + escT(m.nm) + '</b><small>' + escT(m.bd) + '</small></span>' +
          '<span class="tpltags">' + (red ? '<i class="tpltag red">Ruled out</i>' : tg.map(([k, v]) => '<i class="tpltag ' + k + '">' + escT(v) + '</i>').join('')) + '</span></label>'; };
      const F = PK.f, FC = new Map();
      const fx = m => { let f = FC.get(m.key); if (!f) { try { f = typeof litFacts === 'function' ? litFacts({ key: m.key, nm: m.nm, href: m.url, g: m.g }) : {}; } catch (e) { f = {}; } FC.set(m.key, f); } return f; };
      const sexOf = m => { let g = ''; try { g = (window.__illuSexOf && window.__illuSexOf(m.key)) || ''; } catch (e) {} return g || (m.g && m.g !== '?' ? m.g : (fx(m).g || '?')); };
      const rng = (v, r) => { const lo = parseFloat(r[0]), hi = parseFloat(r[1]); if (isNaN(lo) && isNaN(hi)) return true; if (v == null || isNaN(v)) return false; return (isNaN(lo) || v >= lo) && (isNaN(hi) || v <= hi); };
      const passF = m => {
        if (F.bd.length && !F.bd.includes(m.bd || '')) return false;
        if (F.g && sexOf(m) !== F.g) return false;
        if (F.st === 'done' && !wkT(m).length) return false;
        if (F.st === 'new' && wkT(m).length) return false;
        const f = fx(m); return rng(f.ht, F.ht) && rng(f.bu, F.bu) && rng(f.wa, F.wa) && rng(f.hp, F.hp);
      };
      const fOn = F.bd.length || F.g || F.st || [F.ht, F.bu, F.wa, F.hp].some(r => r[0] !== '' || r[1] !== '');
      const shown = all.filter(m => (!q || String(m.nm).toLowerCase().includes(q)) && passF(m));
      const bds = new Map(); for (const m of all) bds.set(m.bd || '', (bds.get(m.bd || '') || 0) + 1);
      const chip = (attr, v, lab, on, n) => '<button type="button" class="tplfc' + (on ? ' on' : '') + '" ' + attr + '="' + escT(v) + '" aria-pressed="' + !!on + '">' + escT(lab) + (n != null ? ' <s>' + n + '</s>' : '') + '</button>';
      const box2 = (k, lab) => '<span class="tplfm"><b>' + lab + '</b><input inputmode="decimal" data-tplf="' + k + '.0" placeholder="from" value="' + escT(F[k][0]) + '" aria-label="' + lab + ' from"><i>–</i><input inputmode="decimal" data-tplf="' + k + '.1" placeholder="to" value="' + escT(F[k][1]) + '" aria-label="' + lab + ' to"></span>';
      /* on a phone the filters fold under one button, so the photos stay in view */
      const narrow = (() => { try { return matchMedia('(max-width:560px)').matches; } catch (e) { return false; } })();
      const nOn = F.bd.length + (F.g ? 1 : 0) + (F.st ? 1 : 0) + [F.ht, F.bu, F.wa, F.hp].filter(r => r[0] !== '' || r[1] !== '').length;
      const fOpen = !narrow || PK.fopen;
      const filt = (narrow ? '<button type="button" class="tplftog" data-tplftog aria-expanded="' + !!fOpen + '">Filters' + (nOn ? ' · ' + nOn : '') + ' <span aria-hidden="true">' + (fOpen ? '▴' : '▾') + '</span></button>' : '') +
        (!fOpen ? '<div class="tplfn">' + (fOn || q ? 'Showing <b>' + shown.length + '</b> of ' + all.length : all.length + ' models') + '</div>' : '') +
        (!fOpen ? '' : '<div class="tplfilt" role="group" aria-label="Filter the models">' +
        (bds.size > 1 ? '<div class="tplfr"><span class="tplfl">Board</span>' + [...bds.entries()].sort((a, b) => b[1] - a[1]).map(([b, n]) => chip('data-tplfbd', b, b || 'No board', F.bd.includes(b), n)).join('') + '</div>' : '') +
        '<div class="tplfr"><span class="tplfl">Show</span>' + chip('data-tplfg', '', 'Everyone', !F.g) + chip('data-tplfg', 'F', 'Women', F.g === 'F') + chip('data-tplfg', 'M', 'Men', F.g === 'M') +
          '<span class="tplfsep"></span>' + chip('data-tplfst', '', 'All', !F.st) + chip('data-tplfst', 'done', 'Emailed or worked on', F.st === 'done') + chip('data-tplfst', 'new', 'Not contacted yet', F.st === 'new') + '</div>' +
        '<div class="tplfr"><span class="tplfl">cm</span>' + box2('ht', 'Height') + box2('bu', 'Bust') + box2('wa', 'Waist') + box2('hp', 'Hips') +
          (fOn ? '<button type="button" class="tplfclr" data-tplfclr>Clear filters</button>' : '') + '</div>' +
        '<div class="tplfn">' + (fOn || q ? 'Showing <b>' + shown.length + '</b> of ' + all.length : all.length + ' models') + '</div></div>');
      const dk = m => { const r = H && H.byModel.get(m.key); return r ? r.d : ''; };
      /* 1.2.219 (user, 17 Nov 2026: "liked models + any indication markers (such as sent to vote) = to show up on top of the list"):
         first the models that are liked (in My Favorites), on a Team Vote, approved, in booking or with team notes; then the ones
         already emailed; then everyone else */
      const MK = new Map(); const mkOf = m => { let x = MK.get(m.key); if (!x) { try { x = window.__illuCardMarks ? window.__illuCardMarks(m.key) : {}; } catch (e) { x = {}; } MK.set(m.key, x); } return x; };
      const marked = m => { const x = mkOf(m); if (x.fav || x.note || x.vote === 'open' || x.vote === 'tie' || x.vote === 'appr') return true; return tagsOf(m).some(([k, v]) => k === 'wk' && !/cancel/i.test(v)); };
      const mrank = m => { const x = mkOf(m); return (x.vote === 'open' || x.vote === 'tie' || x.vote === 'appr' || tagsOf(m).some(([k, v]) => k === 'wk' && !/cancel/i.test(v))) ? 0 : x.fav ? 1 : 2; };
      const top = shown.filter(marked).sort((a, b) => mrank(a) - mrank(b) || String(a.nm).localeCompare(String(b.nm), undefined, { sensitivity: 'base' }));
      const worked = shown.filter(m => !marked(m) && wkT(m).length).sort((a, b) => dk(b).localeCompare(dk(a))), rest = shown.filter(m => !marked(m) && !wkT(m).length);
      const sec = '<div class="tplms"><div class="tplmsh"><b>Models in this email · ' + PK.ms.length + '</b><button type="button" data-tplmore>' + (PK.open ? 'Hide the list' : '+ Add models from ' + escT(PK.agName)) + '</button></div>' +
        (PK.ms.length ? '<div class="tplchips">' + PK.ms.map(m => '<span class="tplchip">' + escT(String(m.nm).toUpperCase()) + '<button type="button" data-tploff="' + escT(m.key) + '" aria-label="Remove">✕</button></span>').join('') + '</div>' : '<p class="tplnone">No model — the email goes without a model list.</p>') +
        (PK.open ? '<input class="tplq" data-tplq placeholder="Find one of their ' + all.length + ' models…" value="' + escT(PK.q) + '">' + filt + '<div class="tplml">' +
          (top.length ? '<div class="tplgrp">♥ Liked · on a vote or in booking · with notes</div>' + top.map(row).join('') : '') +
          (worked.length ? '<div class="tplgrp">Already emailed or worked on</div>' + worked.map(row).join('') : '') +
          (rest.length ? (worked.length || top.length ? '<div class="tplgrp">Everyone else</div>' : '') + rest.slice(0, 400).map(row).join('') : '') +
          (!shown.length ? '<p class="tplnone">' + (q && !fOn ? 'No model called "' + escT(PK.q) + '".' : 'No model matches these filters.') + '</p>' : '') + '</div>' : '') + '</div>';
      const to = box.querySelector('.tplto'); if (to) to.insertAdjacentHTML('afterend', sec);
      if (PK.open && PK.focusQ) { const i = box.querySelector('[data-tplq]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    }
    /* 1.2.164 (user: "the option to see a list of the contacts from that agency I can CC to"): the agency's other
       contacts with an email, ticked ones go in CC */
    let cts = []; try { cts = ((typeof CONTACTS !== 'undefined' && CONTACTS.get(PK.dom)) || []).filter(c => c && c.e && /@/.test(c.e)); } catch (e) {}
    const seen = new Set([String(PK.addr).toLowerCase()]); cts = cts.filter(c => { const e = String(c.e).trim().toLowerCase(); if (seen.has(e)) return false; seen.add(e); return true; });
    cts = cts.map((c, i) => [c, i]).sort((x, y) => (+!!y[0].s) - (+!!x[0].s) || x[1] - y[1]).map(x => x[0]);   /* 1.2.226: ★ main contacts first */
    if (cts.length) {
      const on = new Set(PK.cc.map(x => x.toLowerCase()));
      const cc = '<div class="tplcc"><div class="tplmsh"><b>CC · ' + PK.cc.length + '</b>' + (cts.length > 1 ? '<button type="button" data-tplccall>' + (PK.cc.length === cts.length ? 'Clear' : 'Tick all') + '</button>' : '') + '</div><div class="tplccl">' +
        cts.map(c => '<label class="tplm"><input type="checkbox" data-tplcc="' + escT(String(c.e).trim()) + '"' + (on.has(String(c.e).trim().toLowerCase()) ? ' checked' : '') + '><span>' + (c.s ? '<b class="tplstar" title="Main point of contact">★</b> ' : '') + escT(c.n || String(c.e).split('@')[0]) + '</span><small>' + escT(String(c.e).trim()) + (c.r ? ' · ' + escT(c.r) : '') + '</small></label>').join('') + '</div></div>';
      const anchor = box.querySelector('.tplms') || box.querySelector('.tplto'); if (anchor) anchor.insertAdjacentHTML('afterend', cc);
    }
  }
  document.addEventListener('change', e => { const c = e.target.closest && e.target.closest('#illutpl [data-tplcc]'); if (!c || !PK) return; const v = c.dataset.tplcc; PK.cc = PK.cc.filter(x => x.toLowerCase() !== v.toLowerCase()); if (c.checked) PK.cc.push(v); stayPaint(); }, true);
  /* 1.2.296 (user, 26 Nov 2026: "everytime I select a CC, it brings me back to the top of the screen"): ticking a CC (or Tick all)
     redraws the window - every scrolled part of it is put back where it was */
  function stayPaint() { const box = document.getElementById('illutpl'); const keep = []; if (box) box.querySelectorAll('*').forEach((el, i) => { if (el.scrollTop > 0) keep.push([el.className, i, el.scrollTop]); }); const ws = window.scrollY; paintPick(); const b2 = document.getElementById('illutpl'); if (b2) { const all = b2.querySelectorAll('*'); for (const [cls, i, st] of keep) { let el = all[i]; if (!el || el.className !== cls) el = [...all].find(x => x.className === cls && x.scrollHeight > x.clientHeight); if (el) el.scrollTop = st; } } if (window.scrollY !== ws) window.scrollTo(0, ws); }
  function keepPaint() { const l0 = document.querySelector('#illutpl .tplml'); const st = l0 ? l0.scrollTop : 0; paintPick(); const l = document.querySelector('#illutpl .tplml'); if (l) l.scrollTop = Math.min(st, l.scrollHeight); }
  /* the measurement boxes: the list follows as you type, the cursor stays in the box */
  document.addEventListener('input', e => { const i = e.target.closest && e.target.closest('#illutpl [data-tplf]'); if (!i || !PK) return;
    const [k, j] = i.dataset.tplf.split('.'); if (!PK.f[k]) return; PK.f[k][+j] = i.value.replace(/[^\d.,]/g, '').replace(',', '.'); const c = i.selectionStart, sel = i.dataset.tplf;
    clearTimeout(keepPaint.t); keepPaint.t = setTimeout(() => { keepPaint(); const n = document.querySelector('#illutpl [data-tplf="' + sel + '"]'); if (n) { n.focus(); try { n.setSelectionRange(c, c); } catch (er) {} } }, 250); }, true);
  /* Esc folds back from full screen first */
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !PK || PK.edit) return; const box = document.getElementById('illutpl'); if (!box || box.hidden) return; if (PK.full) { e.preventDefault(); e.stopPropagation(); PK.full = PKWIN.full = false; try { localStorage.setItem('illu.tpl.full', '0'); } catch (er) {} paintPick(); } }, true);
  document.addEventListener('input', e => { const i = e.target.closest && e.target.closest('#illutpl [data-tplq]'); if (!i || !PK) return; PK.q = i.value; PK.focusQ = true; paintPick(); PK.focusQ = false; }, true);
  document.addEventListener('change', e => { const c = e.target.closest && e.target.closest('#illutpl [data-tplm]'); if (!c || !PK) return;
    const m = agModels(PK.dom).find(x => x.key === c.dataset.tplm); if (!m) return;
    if (c.checked) { if (!PK.ms.some(x => x.key === m.key)) PK.ms.push(m); } else PK.ms = PK.ms.filter(x => x.key !== m.key);
    const keepScroll = (document.querySelector('#illutpl .tplml') || {}).scrollTop || 0; paintPick(); const l = document.querySelector('#illutpl .tplml'); if (l) l.scrollTop = keepScroll; }, true);
  /* 1.2.235: the heart likes / unlikes her without ticking her card (the card is a label) */
  document.addEventListener('click', e => {
    const h = e.target.closest && e.target.closest('#illutpl [data-tplfav]'); if (!h || !PK) return;
    e.preventDefault(); e.stopPropagation();
    const k = h.dataset.tplfav; const m = agModels(PK.dom).find(x => x.key === k) || { nm: '' };
    let on = false; try { on = window.__illuFavToggle(k, { nm: m.nm, ag: PK.agName }); } catch (er) { return; }
    h.classList.toggle('on', on); h.setAttribute('aria-pressed', on);
    h.title = on ? 'In My Favorites — click to remove' : 'Add to My Favorites'; h.setAttribute('aria-label', on ? 'Remove from My Favorites' : 'Add to My Favorites');
    const card = h.closest('.tplm'), tg = card && card.querySelector('.tpltags');
    if (tg && !card.classList.contains('red')) { const x = tg.querySelector('.tpltag.lk'); if (on && !x) tg.insertAdjacentHTML('beforeend', '<i class="tpltag lk">♥ Liked</i>'); else if (!on && x) x.remove(); }
  }, true);
  document.addEventListener('click', async e => {
    const box = document.getElementById('illutpl'); if (!box || box.hidden || !box.contains(e.target) || !PK) return;
    const b = e.target.closest('[data-tplftog],[data-tplmin],[data-tplfull],[data-tplfbd],[data-tplfg],[data-tplfst],[data-tplfclr],[data-tplx],[data-tpluse],[data-tpled],[data-tplnew],[data-tplback],[data-tplsave],[data-tpldel],[data-tplmore],[data-tploff],[data-tplccall]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const me = (typeof ME !== 'undefined' && ME) || '';
    if (b.hasAttribute('data-tplx')) { box.hidden = true; box.classList.remove('min'); PK = null; return; }
    if (b.hasAttribute('data-tplmin')) { PK.min = !PK.min; paintPick(); return; }
    if (b.hasAttribute('data-tplfull')) { PK.full = PKWIN.full = !PK.full; try { localStorage.setItem('illu.tpl.full', PK.full ? '1' : '0'); } catch (er) {} paintPick(); return; }
    if (b.dataset.tplfbd != null) { const v = b.dataset.tplfbd; PK.f.bd = PK.f.bd.includes(v) ? PK.f.bd.filter(x => x !== v) : PK.f.bd.concat([v]); keepPaint(); return; }
    if (b.dataset.tplfg != null) { PK.f.g = b.dataset.tplfg; keepPaint(); return; }
    if (b.dataset.tplfst != null) { PK.f.st = b.dataset.tplfst; keepPaint(); return; }
    if (b.hasAttribute('data-tplftog')) { PK.fopen = !PK.fopen; keepPaint(); return; }
    if (b.hasAttribute('data-tplfclr')) { PK.f = { bd: [], g: '', st: '', ht: ['', ''], bu: ['', ''], wa: ['', ''], hp: ['', ''] }; keepPaint(); return; }
    if (b.hasAttribute('data-tplmore')) { PK.open = !PK.open; PK.focusQ = PK.open; paintPick(); PK.focusQ = false; return; }
    if (b.hasAttribute('data-tplccall')) { const all = [...box.querySelectorAll('[data-tplcc]')].map(x => x.dataset.tplcc); PK.cc = PK.cc.length === all.length ? [] : all; stayPaint(); return; }
    if (b.dataset.tploff) { PK.ms = PK.ms.filter(x => x.key !== b.dataset.tploff); paintPick(); return; }
    if (b.hasAttribute('data-tpluse')) {
      const id = b.dataset.tpluse, t = id ? list().find(x => x.id === id) : null;
      const f = t ? fill(t, PK.agName, PK.ms) : { subject: '', html: '', text: '' };
      compose({ to: [PK.addr], cc: PK.cc.slice(), subject: f.subject, html: f.html, text: f.text, about: PK.ms.map(m => m.key).filter(Boolean) });
      try { localStorage.setItem('illu.tpl.last.' + me, id); } catch (er) {}
      box.hidden = true; PK = null; return;
    }
    if (b.dataset.tpled) { PK.edit = Object.assign({}, list().find(x => x.id === b.dataset.tpled)); paintPick(); return; }
    if (b.hasAttribute('data-tplnew')) { PK.edit = { name: '', subject: SUBJECT, body: 'Dear {agency} Team,\n\n\n\nThank you!' }; paintPick(); return; }
    if (b.hasAttribute('data-tplback')) { PK.edit = null; paintPick(); return; }
    /* 1.2.171 (user: "I also want to be able to Delete the Templates"): Delete on every row of the list too (not only
       inside Edit). First press asks ("Delete?"), second press deletes; Undo brings it back. The standard inquiry stays. */
    if (b.dataset.tpldel) {
      const id = b.dataset.tpldel;
      if (PK.edit) { if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Delete — press again'; return; } }
      else if (PK.arm !== id) { PK.arm = id; clearTimeout(PK.armT); PK.armT = setTimeout(() => { if (PK && PK.arm === id) { PK.arm = null; paintPick(); } }, 4000); paintPick(); return; }
      const keep = Object.assign({}, TPL.get(id) || {}); delete keep.id; delete keep.off;
      try { await DB.doc('mailtpl/' + id).set(Object.assign({}, keep, { off: { by: me, at: new Date().toISOString() } })); } catch (er) {}
      TPL.delete(id); PK.arm = null; PK.edit = null; paintPick();
      try { window.__illuUndo && window.__illuUndo.push('Template "' + (keep.name || '') + '" deleted', async () => { TPL.set(id, Object.assign({ id }, keep)); try { await DB.doc('mailtpl/' + id).set(keep); } catch (er) {} paintPick(); }); } catch (er) {}
      return;
    }
    if (b.hasAttribute('data-tplsave')) {
      if (typeof SIGNED === 'function' && !SIGNED()) { if (typeof nudgeSignIn === 'function') nudgeSignIn(); return; }
      const nm = box.querySelector('#tplnm').value.trim(), sub = box.querySelector('#tplsub').value.trim(), body = box.querySelector('#tplbody').value.replace(/\r/g, '');
      if (!nm) { box.querySelector('#tplnm').focus(); return; }
      const t = PK.edit, id = t.id || ('t' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      const doc = { name: nm, subject: sub, body, kind: t.kind || '', o: t.o != null ? t.o : list().length, by: t.by || me, at: t.at || new Date().toISOString(), ed: { by: me, at: new Date().toISOString() } };
      TPL.set(id, Object.assign({ id }, doc)); try { await DB.doc('mailtpl/' + id).set(doc); } catch (er) {}
      PK.edit = null; paintPick(); return;
    }
  }, true);
  document.addEventListener('keydown', e => { const box = document.getElementById('illutpl'); if (e.key === 'Escape' && box && !box.hidden) { e.stopPropagation(); if (PK && PK.edit) { PK.edit = null; paintPick(); } else { box.hidden = true; PK = null; } } }, true);
  window.__illuTplPick = tplPick; window.__illuTplList = list; window.__illuTplFill = fill;

  /* which model a contact list was opened for: the one model card the chip sits in */
  let FOR = null;
  function modelAround(el) {
    for (let n = el && el.parentElement, i = 0; n && n !== document.body && i < 12; n = n.parentElement, i++) {
      const mks = n.querySelectorAll('.mk[data-mk], .vmk[data-mk]');
      if (mks.length === 1) return infoOf(mks[0]);
      if (mks.length > 1) return null;                 // an agency row with several models: no single model
    }
    return null;
  }
  // window capture runs before the dashboard's own document listener that opens the panel
  window.addEventListener('click', e => {
    const chip = e.target.closest && e.target.closest('[data-ctopen]');
    if (!chip) return;
    FOR = modelAround(chip);
    /* 1.2.168: from a booking card's Email stage, the email is about that card's model */
    if (!FOR) { const w = chip.closest('[data-emfor]'); const c = w && typeof BOOK !== 'undefined' ? BOOK.get(w.dataset.emfor) : null;
      if (c && c.k) { const hit = index().get(c.k); FOR = hit ? Object.assign({ key: c.k }, hit) : { key: c.k, nm: c.nm || '', url: /^https?:/i.test(c.k) ? c.k : '', dom: c.agd || '', ag: c.ag || '', g: '?' }; }
      else if (c && c.id) FOR = { key: 'bid:' + c.id, nm: c.nm || '', url: '', dom: c.agd || '', ag: c.ag || '', g: '?' }; }
    /* 1.2.160: from her photo view / panel, the email is about her */
    if (!FOR && chip.closest('#illufv') && window.__illuFvNow) { const v = window.__illuFvNow(); if (v && v.key && !/^bid:/.test(v.key)) { const hit = index().get(v.key); FOR = hit ? Object.assign({ key: v.key }, hit) : { key: v.key, nm: v.nm, url: v.url || v.key, dom: chip.dataset.dom || '', ag: '', g: '?' }; } }
    setTimeout(() => {
      const hd = document.querySelector('.ctbox .ctbhd'); if (!hd || hd.querySelector('.illufor')) return;
      const p = document.createElement('p'); p.className = 'illufor';
      p.innerHTML = FOR
        ? (anyRed(FOR.key) ? (window.__illuVoteState ? 'The team voted this model out (Cancelled) — ✉ opens an email without the model. Reopen the vote to include them.' : 'This model is ruled out (red) by someone — ✉ opens an email without the model. Take the red lamp off to include them.') :
           'Click ✉ beside a contact to email about <b>' + escT(FOR.nm.toUpperCase()) + '</b>.')
        : 'Click ✉ beside a contact to write to them.';
      hd.appendChild(p);
    }, 0);
  }, true);
  /* a contact's ✉: Hiworks to that address, about the model (if any) */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.ctmail[href^="mailto:"]');
    if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const addr = decodeURIComponent(a.getAttribute('href').slice(7)).trim();
    const box = a.closest('.cts[data-dom]'); const dom = box ? box.dataset.dom : '';
    const agName = ((typeof AG !== 'undefined' ? AG : []).find(x => x.domain === dom) || {}).name || (FOR && FOR.ag) || dom;
    const ms = FOR && !anyRed(FOR.key) ? [FOR] : [];
    /* 1.2.160 (user, 12 Nov 2026: "several templates saved to select from when sending an email ... Save that template.
       I will add more eventually"): ✉ first asks which template; the Model inquiry is saved as the first one */
    tplPick(a, addr, agName, ms, dom);
    a.classList.add('illusent'); a.title = 'Opened in Hiworks';
    /* kept for Data Analytics: who wrote to which agency, when, about whom (docs hwlog/<id>-<YYYY-MM>) */
    try{
      if(typeof DB !== 'undefined' && DB && typeof ME !== 'undefined' && ME){
        const d = new Date(), mo = d.toISOString().slice(0, 7), id = 'hwlog/' + String(ME).replace(/[^A-Za-z0-9_-]/g, '') + '-' + mo;
        const row = [d.toISOString(), dom, agName, ms.length ? ms[0].key : '', ms.length ? (ms[0].g || '?') : ''];
        DB.doc(id).get().then(snap => { const v = (typeof docOf === 'function' ? docOf(snap) : null) || {}; const e = Array.isArray(v.e) ? v.e.slice(-1500) : []; e.push(row);
          return DB.doc(id).set({p: ME, m: mo, e}); }).catch(() => {});
      }
    }catch(err){}
  }, true);
  // a contact list opened some other way (Directory row, Booking card) is about no model
  document.addEventListener('keydown', e => { if (e.key === 'Escape') FOR = null; }, true);

  const st = document.createElement('style');
  st.textContent =
    '.illutick{appearance:none;flex:none;width:17px;height:17px;margin:0 6px 0 0;padding:0;border:1.5px solid var(--faint);border-radius:4px;background:var(--surf);cursor:pointer;vertical-align:middle;position:relative;z-index:3}' +
    '.illutick:hover{border-color:var(--acc)}' +
    '.illutick[aria-pressed="true"]{background:var(--acc);border-color:var(--acc)}' +
    '.illutick[aria-pressed="true"]::after{content:"";position:absolute;left:4.5px;top:1px;width:4px;height:8px;border:solid var(--on-acc,#fff);border-width:0 2px 2px 0;transform:rotate(45deg)}' +
    '#illucbar{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:80;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 18px;border-radius:30px;background:var(--surf);border:1px solid var(--line);box-shadow:0 14px 34px -12px rgba(27,23,36,.45);font:13px var(--sans);color:var(--ink)}' +
    '#illucbar b{font-weight:500}' +
    '#illucbar button{border:1px solid var(--line);background:var(--surf2);color:var(--ink);border-radius:20px;padding:7px 16px;font:500 13px var(--sans);cursor:pointer}' +
    '#illucbar #illucgo{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}' +
    '#illucm{position:fixed;inset:0;z-index:90;background:rgba(26,19,44,.45);display:grid;place-items:start center;overflow:auto;padding:40px 16px}' +
    '#illucm[hidden]{display:none}' +
    '.illucbox{width:min(640px,100%);background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:20px 22px;box-shadow:0 26px 70px rgba(20,14,38,.3);color:var(--ink);font:14px var(--sans)}' +
    '.illucbox h3{margin:0 0 10px;font:400 22px var(--disp,serif)}' +
    '.illucbox section{border:1px solid var(--line);border-radius:11px;background:var(--surf);padding:12px 14px;margin:10px 0}' +
    '.illucbox h4{margin:0 0 4px;font-size:15px}.illucbox h4 s{text-decoration:none;font:11px var(--mono);color:var(--mut);margin-left:6px}' +
    '.illums{margin:0 0 8px;color:var(--ink2);font-size:13px}' +
    '.illuct label{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line2,var(--line))}' +
    '.illuct s{text-decoration:none;font:12px var(--mono);color:var(--mut)}' +
    '.illurole{display:flex;gap:4px}.illurole button{border:1px solid var(--line);background:var(--surf2);color:var(--mut);border-radius:20px;padding:4px 12px;font:12px var(--sans);cursor:pointer}' +
    '.illurole button[aria-pressed="true"]{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}' +
    '.illuopen{margin-top:10px;border:1px solid var(--acc);background:var(--acc);color:var(--on-acc,#fff);border-radius:20px;padding:7px 18px;font:500 13px var(--sans);cursor:pointer}' +
    '.illuwarn{margin:6px 0;padding:8px 10px;border-radius:8px;background:var(--holdbg,#F4EBD5);color:var(--hold,#84610F);font-size:12.5px}' +
    '.illuacts{display:flex;justify-content:flex-end;margin-top:12px}.illuacts button{border:1px solid var(--line);background:var(--surf);border-radius:20px;padding:7px 18px;cursor:pointer;color:var(--ink)}' +
    '#illutoast{position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:95;padding:9px 16px;border-radius:22px;background:var(--surf);border:1px solid var(--line);font:500 12.5px var(--sans);color:var(--ink);box-shadow:0 10px 30px -12px rgba(0,0,0,.4);opacity:0;transition:opacity .2s;pointer-events:none}' +
    '#illutoast[data-on="1"]{opacity:1}' +
    '.ctbhd .illufor{flex-basis:100%;margin:6px 0 0;font-size:12.5px;color:var(--mut)}.ctbhd .illufor b{color:var(--ink);font-weight:600}' +
    'a.ctmail.illusent{color:var(--acc)}' +
    '#illuhwph{position:fixed;inset:0;z-index:9300;display:grid;place-items:end center}#illuhwph .hwpveil{position:absolute;inset:0;background:rgba(20,12,24,.45)}' +
    '#illuhwph .hwpbox{position:relative;width:min(560px,100vw);max-height:calc(100dvh - 40px);overflow:auto;background:var(--paper,#fff);color:var(--ink,#211C26);border-radius:16px 16px 0 0;padding:16px max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));display:flex;flex-direction:column;gap:10px;font:14px var(--sans);box-shadow:0 -10px 40px rgba(20,14,38,.3)}' +
    '@media (min-width:761px){#illuhwph{place-items:center}#illuhwph .hwpbox{border-radius:14px}}' +
    '#illuhwph .hwptop{display:flex;align-items:center;gap:8px}#illuhwph h3{flex:1;margin:0;font-size:17px}#illuhwph .hwpx{width:36px;height:36px;border:1px solid var(--line);border-radius:50%;background:var(--surf,#fff);color:var(--ink);font-size:15px;cursor:pointer}' +
    '#illuhwph .hwphelp{margin:0;font-size:12.5px;line-height:1.5;color:var(--mut)}' +
    '#illuhwph .hwpr{border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--surf,#fff);min-width:0}#illuhwph .hwph{display:flex;align-items:center;gap:8px;margin-bottom:4px}#illuhwph .hwph b{flex:1;font:600 10px var(--mono,ui-monospace,monospace);letter-spacing:.12em;text-transform:uppercase;color:var(--faint)}' +
    '#illuhwph .hwpc{border:1px solid var(--line);background:var(--surf2,#f6f3f8);color:var(--acc);border-radius:999px;padding:5px 12px;font:600 12px var(--sans);cursor:pointer}#illuhwph .hwpc.on{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}' +
    '#illuhwph .hwpv{font-size:13.5px;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}#illuhwph pre.hwpv{margin:0;white-space:pre-wrap;font:13px/1.5 var(--sans);max-height:30vh;overflow:auto}' +
    '#illuhwph .hwpacts{display:flex}#illuhwph .hwpgo{flex:1;text-align:center;text-decoration:none;background:var(--acc);color:var(--on-acc,#fff);border-radius:999px;padding:12px 16px;font:600 14px var(--sans)}#illuhwph .hwpmsg{margin:0;font-size:12.5px;color:var(--acc)}#illuhwph .hwpmsg:empty{display:none}' +
    '#illutpl{position:fixed;inset:0;z-index:9200;display:grid;place-items:center}#illutpl[hidden]{display:none}' +
    '#illutpl .tplveil{position:absolute;inset:0;background:rgba(20,12,24,.4)}' +
    '#illutpl .tplbox{position:relative;width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 60px);overflow:auto;background:var(--paper,#fff);color:var(--ink,#211C26);border:1px solid var(--line);border-radius:14px;box-shadow:0 26px 70px rgba(20,14,38,.35);padding:18px 20px;display:flex;flex-direction:column;gap:10px;font:14px var(--sans)}' +
    '#illutpl h3{margin:0;font-size:17px}#illutpl .tplto{margin:0;color:var(--mut);font-size:12.5px}#illutpl .tplto b{color:var(--ink)}' +
    '#illutpl .tpllist{display:flex;flex-direction:column;gap:6px}#illutpl .tplrow{display:flex;gap:6px;align-items:stretch}' +
    '#illutpl .tpluse{flex:1;text-align:left;border:1px solid var(--line);background:var(--surf,#fff);border-radius:10px;padding:9px 12px;cursor:pointer;color:inherit;font:inherit;display:flex;flex-direction:column;gap:2px}#illutpl .tpluse:hover{border-color:var(--acc)}#illutpl .tpluse small{color:var(--mut);font-size:11.5px}#illutpl .tpluse.blank{border-style:dashed}' +
    '#illutpl .tpled{border:1px solid var(--line);background:var(--surf2,#f6f3f8);border-radius:10px;padding:0 12px;cursor:pointer;color:var(--mut);font:600 12px var(--sans)}' +
    '.illusenttoast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#2A1F2E;color:#fff;font:500 13px var(--sans);padding:10px 16px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:calc(100vw - 32px)}' +
    '#illutpl .tpldx{color:#A3283F}#illutpl .tpldx.on{background:#A3283F;border-color:#A3283F;color:#fff}' +
    '#illutpl label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--mut)}#illutpl input,#illutpl textarea{border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:14px var(--sans);color:var(--ink);background:var(--surf,#fff)}#illutpl textarea{resize:vertical;line-height:1.5}' +
    '#illutpl .tplms{border:1px solid var(--line);border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:7px;background:var(--surf2,#faf8fb)}#illutpl .tplmsh{display:flex;align-items:center;gap:8px}#illutpl .tplmsh b{flex:1;font-size:12.5px}#illutpl .tplmsh button{border:0;background:none;color:var(--acc);font:600 12.5px var(--sans);cursor:pointer}' +
    '#illutpl .tplchips{display:flex;flex-wrap:wrap;gap:5px}#illutpl .tplchip{display:inline-flex;align-items:center;gap:4px;background:var(--surf,#fff);border:1px solid var(--line);border-radius:999px;padding:3px 4px 3px 10px;font-size:12px;font-weight:600}#illutpl .tplchip button{border:0;background:none;cursor:pointer;color:var(--mut);font-size:11px}#illutpl .tplnone{margin:0;font-size:12px;color:var(--mut)}' +
    '#illutpl .tplcc{border:1px solid var(--line);border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:6px}#illutpl .tplccl{display:flex;flex-direction:column;max-height:180px;overflow:auto}#illutpl .tplcc .tplm small{margin-left:auto;text-align:right}' +
    '#illutpl .tplq{border:1px solid var(--line);border-radius:8px;padding:7px 10px;font:13px var(--sans)}#illutpl .tplml{max-height:240px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 10px}#illutpl .tplm{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;color:var(--ink);flex-direction:row;padding:3px 0;cursor:pointer}#illutpl .tplm small{color:var(--mut);font-size:10.5px;font-weight:400;margin-left:auto}#illutpl .tplm.red{opacity:.5}' +
    '#illutpl .tplgrp{grid-column:1/-1;font:600 9px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--faint);padding:8px 2px 3px}#illutpl .tplgrp:first-child{padding-top:2px}' +
    /* 1.2.207 (user, 16 Nov 2026: "the cards are too small for me to look through" - demo "Which Email Model View" A): the
       window widens while the agency's models are open and shows them as photo cards, like the agency's board */
    '#illutpl .tplbox.wide{width:min(940px,calc(100vw - 32px))}' +
    '#illutpl .tplml{max-height:min(560px,calc(100vh - 360px));min-height:240px}' +
    '#illutpl .tplml{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px;align-content:start;padding:2px}' +
    '#illutpl .tplml .tplm{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:5px;border-radius:10px;border:2px solid transparent;cursor:pointer;min-width:0}' +
    '#illutpl .tplml .tplm:hover{background:var(--paper,#fff)}#illutpl .tplml .tplm.on{border-color:var(--acc);background:var(--accl,#F3ECF3)}' +
    '#illutpl .tplml .tplm input{position:absolute;top:11px;left:11px;z-index:2;width:19px;height:19px;margin:0;accent-color:var(--acc)}' +
    '#illutpl .tplth{position:relative}#illutpl .tplhrt{position:absolute;top:6px;right:6px;z-index:3;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 1px 4px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;cursor:pointer;color:#8a8a8a}#illutpl .tplhrt svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.9}#illutpl .tplhrt:hover{color:#B4235A}#illutpl .tplhrt.on{color:#D2306B}#illutpl .tplhrt.on svg{fill:currentColor}' +
    '#illutpl .tplth{width:100%;aspect-ratio:3/4;height:auto;border-radius:8px;background:var(--surf2,#eee);overflow:hidden;display:block}#illutpl .tplth img{width:100%;height:100%;object-fit:cover;display:block}' +
    '#illutpl .tplmn{min-width:0;display:flex;flex-direction:column;gap:1px}#illutpl .tplmn b{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#illutpl .tplmn small{font-size:11px;color:var(--mut);margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#illutpl .tpltags{display:flex;flex-wrap:wrap;gap:3px}#illutpl .tpltags:empty{display:none}' +
    '#illutpl .tplm .tpltag{font-style:normal;font-size:10px;font-weight:600;border-radius:999px;padding:1px 7px;white-space:nowrap;margin:0}' +
    '#illutpl .tplm.red{cursor:not-allowed}#illutpl .tplm.red .tplth{opacity:.45}' +
    '@media (max-width:560px){#illutpl .tplml{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
    '#illutpl .tpltag.wk{background:var(--accl,#F3ECF3);color:var(--acc)}#illutpl .tpltag.em{background:#E3F4E8;color:#23794A}#illutpl .tplstar{color:#c9a24a}#illutpl .tpltag.lk{background:#FCE8EE;color:#B4235A}#illutpl .tpltag.nt{background:#FFF6D6;color:#8A6A00}#illutpl .tpltag.red{background:var(--surf2,#eee);color:var(--faint)}#illutpl .tplm.red span{opacity:.55}' +
    '#illutpl .tplhelp{margin:0;font-size:12px;color:var(--mut);line-height:1.5}#illutpl .tplhelp b{color:var(--ink)}' +
    '#illutpl .tplacts{display:flex;gap:8px;align-items:center}#illutpl .tplacts span{flex:1}#illutpl .tplacts button{border:1px solid var(--line);background:var(--surf,#fff);border-radius:20px;padding:7px 16px;cursor:pointer;color:var(--ink);font:500 13px var(--sans)}#illutpl .tplacts .tplgo{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}#illutpl .tplacts .tpldel{color:#A3283F}' +
    /* 1.2.213: window buttons, full screen, folded bar, filters */
    '#illutpl .tplhd{display:flex;align-items:center;gap:8px}#illutpl .tplhd h3{flex:1}' +
    '#illutpl .tplwin{display:flex;gap:4px;flex:none}#illutpl .tplwb{width:32px;height:32px;border:1px solid var(--line);border-radius:9px;background:var(--surf,#fff);color:var(--ink);display:grid;place-items:center;cursor:pointer;font:600 15px/1 var(--sans);padding:0}' +
    '#illutpl .tplwb:hover{border-color:var(--acc);color:var(--acc)}#illutpl .tplwb svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#illutpl .tplwb[aria-pressed="true"]{background:var(--accl,#F3ECF3);border-color:var(--acc);color:var(--acc)}' +
    '#illutpl .tplbox.full{width:calc(100vw - 24px);max-width:none;height:calc(100vh - 24px);max-height:none}' +
    '#illutpl .tplbox.full .tplms{flex:1 0 auto}#illutpl .tplbox.full .tplml{max-height:calc(100vh - 330px);min-height:320px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}' +
    '#illutpl.min{position:fixed;inset:auto 0 0 auto;width:auto;height:auto;background:none;display:block;z-index:9000;padding:0 max(16px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) 0}' +
    '#illutpl .tplmini{display:flex;align-items:center;gap:8px;background:var(--paper,#fff);color:var(--ink);border:1px solid var(--line);border-radius:14px;box-shadow:0 14px 40px rgba(20,14,38,.28);padding:8px 8px 8px 14px;font:14px var(--sans);max-width:calc(100vw - 32px)}' +
    '#illutpl .tplminit{display:flex;flex-direction:column;min-width:0}#illutpl .tplminit small{font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#illutpl .tplfilt{display:flex;flex-direction:column;gap:6px;padding:2px 0 4px;border-bottom:1px solid var(--line)}' +
    '#illutpl .tplfr{display:flex;flex-wrap:wrap;align-items:center;gap:5px}#illutpl .tplfl{font:600 9.5px var(--mono,ui-monospace,monospace);letter-spacing:.12em;text-transform:uppercase;color:var(--faint);width:46px;flex:none}' +
    '#illutpl .tplfc{border:1px solid var(--line);background:var(--surf,#fff);color:var(--ink);border-radius:999px;padding:4px 10px;font:500 12px var(--sans);cursor:pointer;white-space:nowrap}#illutpl .tplfc s{text-decoration:none;color:var(--faint);font-size:11px}' +
    '#illutpl .tplfc.on{background:var(--acc);border-color:var(--acc);color:var(--on-acc,#fff)}#illutpl .tplfc.on s{color:inherit;opacity:.8}#illutpl .tplfsep{width:1px;height:18px;background:var(--line);margin:0 3px}' +
    '#illutpl .tplfm{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--line);border-radius:999px;padding:2px 4px 2px 10px;background:var(--surf,#fff)}#illutpl .tplfm b{font-size:12px;font-weight:600;margin-right:3px}#illutpl .tplfm i{font-style:normal;color:var(--faint)}' +
    '#illutpl .tplfm input{width:46px;border:0;border-radius:999px;padding:3px 6px;font:13px var(--sans);background:var(--surf2,#f6f3f8);text-align:center;font-variant-numeric:tabular-nums}' +
    '#illutpl .tplfclr{border:0;background:none;color:var(--acc);font:600 12px var(--sans);cursor:pointer;text-decoration:underline;text-underline-offset:2px}' +
    '#illutpl .tplftog{align-self:flex-start;border:1px solid var(--line);background:var(--surf,#fff);color:var(--acc);border-radius:999px;padding:6px 14px;font:600 13px var(--sans);cursor:pointer}#illutpl .tplfn{font-size:11.5px;color:var(--mut)}#illutpl .tplfn b{color:var(--ink)}' +
    '@media (max-width:560px){#illutpl .tplfl{width:100%}#illutpl .tplfm input{width:40px}}';
  document.head.appendChild(st);
})();

/* ==================== Bring the dashboard's data over (owner only) ====================
   In "Who is using this": choose the import file and everything from the dashboard comes
   in — the directory, booking cards with their files, lamps, photos, measurements,
   contacts, chat and history. Nothing already in the program is overwritten. */
(function () {
'use strict';
if (!window.illu || !window.illu.importPick) return;
const D = (window.illu.dirSync && window.illu.dirSync()) || {};
if (!D.me || D.me !== D.admin) return;
const st = document.createElement('style');
st.textContent = '#illuimp .idnote{margin:4px 0 8px}#illuimp .bar{height:6px;border-radius:3px;background:var(--surf2);overflow:hidden;margin:8px 0}' +
  '#illuimp .bar i{display:block;height:100%;width:0;background:var(--ink);transition:width .2s}#illuimp .sum{font-size:12px;color:var(--mut);white-space:pre-line}';
document.head.appendChild(st);
function mount() {
  const body = document.querySelector('#idmodal .idbody');
  if (!body || document.getElementById('illuimp')) return;
  body.insertAdjacentHTML('beforeend', '<section class="idsec" id="illuimp"><span class="flabel">Bring over from the dashboard</span>' +
    '<p class="idnote">Choose the import file (any of its parts — keep them all in one folder). The directory, booking cards and their files, everyone’s lamps, photos, measurements, contacts, chat and history come in. Anything already in the program is kept as it is.</p>' +
    '<div class="idacts"><button class="idbtn" id="illuimpgo" type="button">Choose the import file…</button></div>' +
    '<div class="bar" hidden><i></i></div><p class="sum" id="illuimpsum"></p></section>');
  const go = document.getElementById('illuimpgo'), sum = document.getElementById('illuimpsum');
  const bar = document.querySelector('#illuimp .bar'), fill = bar.querySelector('i');
  let picked = null, running = false;
  go.addEventListener('click', async () => {
    if (running) return;
    if (!picked) {
      const r = await window.illu.importPick();
      if (!r || r.canceled) return;
      if (!r.ok) { sum.textContent = r.why; return; }
      picked = r;
      sum.textContent = 'Found: ' + r.agencies + ' agencies, ' + r.models.toLocaleString() + ' models, ' + r.booking + ' booking cards, ' +
        r.docs + ' notes and ' + r.files + ' photos and files (' + r.mb + ' MB in ' + r.parts + ' parts).\nThe directory in the program is replaced by this one.';
      go.textContent = 'Bring it over';
      return;
    }
    running = true; go.disabled = true; bar.hidden = false;
    const W = { check: [0, 2], dir: [2, 10], docs: [10, 20], link: [20, 22], files: [22, 99], done: [100, 100] };
    window.illu.onImportProgress(p => {
      const w = W[p.step] || [0, 0];
      fill.style.width = (w[0] + (p.of ? (w[1] - w[0]) * p.done / p.of : 0)) + '%';
      sum.textContent = p.text;
    });
    let r;
    try{ r = await window.illu.importRun(picked.file); }
    catch(e){ r = {ok: false, why: String(e && e.message || e)}; }     // the file moved or went missing: never stuck on "running"
    running = false; go.disabled = false;
    if (!r.ok) { sum.textContent = 'Stopped: ' + r.why + '\nRun it again — what came in already is kept.'; go.textContent = 'Try again'; return; }
    fill.style.width = '100%';
    const linked = (r.linked || []).length;
    sum.textContent = 'Done. ' + r.agencies + ' agencies and ' + r.models.toLocaleString() + ' models in the directory; ' + r.docsSent + ' notes and cards; ' +
      (r.filesAdded + r.filesThere) + ' photos and files' + (linked ? '; ' + linked + ' old ID' + (linked > 1 ? 's' : '') + ' handed over' : '') + '.' +
      (r.failed.length ? '\n' + r.failed.length + ' file(s) could not be sent — run it again to retry them.' : '') + '\nReloading…';
    if (!r.failed.length) setTimeout(() => location.replace('../index.html'), 2500);
    else { go.textContent = 'Run it again'; }
  });
}
mount();
new MutationObserver(mount).observe(document.body, { childList: true, subtree: false });
})();

/* ==================== Program updates ====================
   Every copy checks for a newer program when it opens and every few hours; when one has
   been fetched and checked, a note offers a restart. The owner publishes updates from
   "Who is using this". */
(function () {
'use strict';
if (!window.illu || !window.illu.updateState) return;
const D = (window.illu.dirSync && window.illu.dirSync()) || {};
const owner = !!(D.me && D.me === D.admin);
const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = document.createElement('style');
st.textContent = '#illuupd{position:fixed;right:18px;bottom:18px;z-index:99999;max-width:360px;background:var(--surf,#fff);color:var(--ink,#222);border:1px solid var(--line,#ccc);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.18);padding:12px 14px;font:13px/1.4 var(--sans,sans-serif)}' +
  '#illuupd b{display:block;margin-bottom:3px}#illuupd p{margin:0 0 9px;color:var(--mut,#666);font-size:12px;white-space:pre-line}#illuupd .r{display:flex;gap:8px;justify-content:flex-end}' +
  '#illuver .idnote{margin:4px 0 8px}#illuver .sum{font-size:12px;color:var(--mut);white-space:pre-line;margin:6px 0 0}';
document.head.appendChild(st);
let shown = null;
/* 1.2.206 (user, 16 Nov 2026: "the program isn't restarting with the update on its own"): once an update is in, the
   program restarts by itself after a 30-second countdown. It waits while someone is typing (a field with text in it, or
   a key pressed in the last 20 s) or has a window open, so nothing being written is lost. "Not now" waits 30 minutes. */
let lastKey = 0, TIMER = 0;
window.addEventListener('keydown', () => { lastKey = Date.now(); }, true);
const busy = () => {
  if (Date.now() - lastKey < 20000) return 'typing';
  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !/^(checkbox|radio|button|submit|range|color|file)$/i.test(a.type || '') && String(a.value || a.textContent || '').trim()) return 'typing';
  const open = ['#illutpl', '#illucm', '#ctmodal[data-on="1"]', '#illucomp:not([hidden])', '#bvmodal:not([hidden])'].some(q => { const e = document.querySelector(q); return e && e.offsetParent !== null; });
  return open ? 'window' : '';
};
function toast(u) {
  if (!u || u.state !== 'ready' || shown === u.v) return;
  shown = u.v;
  const old = document.getElementById('illuupd'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', '<div id="illuupd" role="status"><b>ILLUMÉNOCTIS ' + escH(u.v) + ' is ready</b>' +
    (u.notes ? '<p>' + escH(u.notes) + '</p>' : '') + '<p class="cd" aria-live="polite"></p>' +
    '<div class="r"><button type="button" class="idbtn alt" data-x="later">Not now</button><button type="button" class="idbtn" data-x="go">Restart now</button></div></div>');
  const box = document.getElementById('illuupd'), cd = box.querySelector('.cd');
  let left = 30;
  const tick = () => {
    if (!box.isConnected) return;
    if (left > 0) { cd.textContent = 'Restarting by itself in ' + left + ' s…'; left--; TIMER = setTimeout(tick, 1000); return; }
    const b = busy();
    if (b) { cd.textContent = b === 'typing' ? 'Restarting as soon as you finish typing…' : 'Restarting when you close the open window…'; TIMER = setTimeout(tick, 3000); return; }
    cd.textContent = 'Restarting…'; window.illu.restart();
  };
  tick();
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    clearTimeout(TIMER);
    if (b.dataset.x === 'go') { window.illu.restart(); return; }
    box.remove(); setTimeout(() => { shown = null; toast(u); }, 30 * 60e3);
  });
}
window.illu.onUpdateReady(toast);
window.illu.updateState().then(toast).catch(() => {});

// "Who is using this": the version, a check, and (owner) publishing
function mount() {
  const body = document.querySelector('#idmodal .idbody');
  if (!body || document.getElementById('illuver')) return;
  body.insertAdjacentHTML('beforeend', '<section class="idsec" id="illuver"><span class="flabel">Program</span>' +
    '<p class="idnote" id="illuvern">…</p><div class="idacts"><button class="idbtn alt" id="illuchk" type="button">Check for updates</button>' +
    (owner ? '<button class="idbtn" id="illupub" type="button">Publish an update to everyone…</button>' : '') + '</div><p class="sum" id="illuversum"></p></section>');
  const vn = document.getElementById('illuvern'), sum = document.getElementById('illuversum');
  window.illu.info().then(i => { vn.textContent = 'This computer runs ILLUMÉNOCTIS ' + i.version + (i.updated ? ' (updated without reinstalling; installed ' + i.shell + ')' : '') + '. Updates arrive by themselves.'; });
  document.getElementById('illuchk').addEventListener('click', async () => {
    sum.textContent = 'Checking…';
    const u = await window.illu.updateCheck();
    if (u && u.state === 'ready') { sum.textContent = 'Update ' + u.v + ' is ready.'; shown = null; toast(u); }
    else sum.textContent = 'This is the newest version.' + (u && u.why ? ' (' + u.why + ')' : '');
  });
  if (!owner) return;
  let picked = null;
  const pub = document.getElementById('illupub');
  pub.addEventListener('click', async () => {
    if (!picked) {
      const r = await window.illu.updatePick();
      if (!r || r.canceled) return;
      if (!r.ok) { sum.textContent = r.why; return; }
      picked = r;
      sum.textContent = 'Update ' + r.v + ' (' + r.files + ' files)' + (r.notes ? ': ' + r.notes : '') + '\nThis computer runs ' + r.running + '.';
      pub.textContent = 'Send ' + r.v + ' to everyone';
      return;
    }
    pub.disabled = true; sum.textContent = 'Sending…';
    const r = await window.illu.updatePublish(picked.file);
    pub.disabled = false;
    if (!r.ok) { sum.textContent = 'Not sent: ' + r.why; return; }
    sum.textContent = 'Sent. Every computer picks up ' + r.v + ' when the program opens or within 3 hours.';
    picked = null; pub.textContent = 'Publish an update to everyone…';
    shown = null; toast({ state: 'ready', v: r.v, notes: r.notes });
  });
}
mount();
new MutationObserver(mount).observe(document.body, { childList: true });
})();
