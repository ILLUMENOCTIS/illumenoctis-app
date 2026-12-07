/* ILLUMÉNOCTIS 1.2.316 (+1.2.317 one row, +1.2.319 prepared ahead) - the KakaoTalk vote link (user, 2 Dec 2026, approved demo "Vote Link Demo":
   "I want to send a link of a model card to show them the book/snaps/videos on the card ... and then make the vote",
   "the option to send either 1 model or multiple", "take out this explanation and place the 'Add to Link' in that space").

   One model:      the link button next to ♥ in her side panel copies "<name> (<agency>) - please vote" and the link.
   Several models: "Add to link" in each one's side panel (where the "agency page shows no more measurements" line was);
                   a bar at the bottom counts them - Copy link / Clear.
   The program makes the link (main.js vlinkMake): 1400 px copies of her Book and Snaps and links to her videos in
   Dropbox, and one small list file the phone page (illumenoctis-app/v/) reads. Looking uses no Supabase data; a vote is
   one small save through illu_vote_put. The list of models waiting is kept on this computer until copied or cleared. */
(function(){
  'use strict';
  const ko = () => { try{ return typeof LANG !== 'undefined' ? LANG === 'ko' : document.documentElement.lang === 'ko'; }catch(e){ return false; } };
  const L = (en, k) => ko() ? k : en;
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const LSK = 'illu.vlink.list';
  let SEL = [];
  try{ const v = JSON.parse(localStorage.getItem(LSK) || '[]'); if(Array.isArray(v)) SEL = v.filter(x => typeof x === 'string').slice(0, 20); }catch(e){}
  const keep = () => { try{ localStorage.setItem(LSK, JSON.stringify(SEL)); }catch(e){} };
  const canMake = () => !!(window.illu && window.illu.vlinkMake);
  const LINKI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  let BUSY = false;

  /* the button next to ♥ (replaces the switched-off "send her card" ✈, 1.2.271) */
  /* 1.2.317 (user, 2 Dec 2026: "can we combine the two to be on the same row to conserve space?"): the link button sits at the
     end of the "Add to link" row instead of under the heart */
  window.__illuSendBtn = () => '';
  const oneBtn = k => '<button type="button" class="vlone" data-vl1="' + E(k) + '" title="' + E(L('Copy a link for her alone', '이 모델만 링크 복사')) + '" aria-label="' + E(L('Copy a link for her alone', '이 모델만 링크 복사')) + '">' + LINKI + '</button>';
  const rowInner = k => { const on = SEL.includes(k);
    return '<button type="button" class="vladd' + (on ? ' on' : '') + '" data-vladd="' + E(k) + '" aria-pressed="' + on + '"><span class="vlbx">' + CHECK + '</span>' + E(on ? L('On the link', '링크에 담김') : L('Add to link', '링크에 담기')) + '</button>' + oneBtn(k); };
  window.__illuLinkRow = k => '<div class="vlrow" data-vlrow="' + E(k) + '">' + rowInner(k) + '</div>';
  window.__illuSendRow = () => '';

  function toast(msg, kind, ms, act){
    let t = document.getElementById('vltoast');
    if(!t){ t = document.createElement('div'); t.id = 'vltoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = kind || ''; t.textContent = msg; t.hidden = false;
    /* 1.2.320: a button inside the message (Reconnect Dropbox) */
    if(act){ const b = document.createElement('button'); b.type = 'button'; b.className = 'vlact'; b.textContent = act.label; b.addEventListener('click', ev => { ev.stopPropagation(); t.hidden = true; act.fn(); }); t.appendChild(document.createElement('br')); t.appendChild(b); }
    clearTimeout(t.__t); if(ms !== 0) t.__t = setTimeout(() => { t.hidden = true; }, ms || 4000);
  }
  const nameOf = k => { try{ const i = window.__illuKInfo ? window.__illuKInfo(k) : null; if(i && i.nm) return i.nm; }catch(e){} try{ const c = /^bid:/.test(k) ? BOOK.get(k.slice(4)) : bkForKey(k); if(c && c.nm) return c.nm; }catch(e){} return ''; };

  function paintBar(){
    let b = document.getElementById('vltray');
    if(!SEL.length){ if(b) b.hidden = true; return; }
    if(!b){ b = document.createElement('div'); b.id = 'vltray'; document.body.appendChild(b); }
    const names = SEL.map(nameOf).filter(Boolean);
    b.innerHTML = '<span class="vltx"><b>' + E(L(SEL.length + (SEL.length === 1 ? ' model' : ' models') + ' on the link', '링크에 ' + SEL.length + '명')) + '</b>' + (names.length ? ' · ' + E(names.join(', ')) : '') + '</span>' +
      '<button type="button" class="vlclr" data-vlclr>' + E(L('Clear', '비우기')) + '</button>' +
      langRow() + '<button type="button" class="vlcp vlview" data-vlcopy="view"' + (BUSY ? ' disabled' : '') + ' title="' + E(L('For anyone: photos and details only', '누구나: 사진과 정보만')) + '">' + EYE + E(L('View link', '보기 링크')) + '</button>' +
      '<button type="button" class="vlcp" data-vlcopy="vote"' + (BUSY ? ' disabled' : '') + ' title="' + E(L('For the team: with Go / Pass', '팀용: 찬성/반대 포함')) + '">' + LINKI + E(L('Vote link', '투표 링크')) + '</button>';
    b.hidden = false;
  }
  /* 1.2.320: the link button on her row asks which link - for the team (Go / Pass) or for anyone (photos only) */
  let MENU = null;
  function closeMenu(){ if(MENU){ MENU.remove(); MENU = null; } }
  function openMenu(btn){
    closeMenu();
    const k = btn.dataset.vl1, r = btn.getBoundingClientRect();
    MENU = document.createElement('div'); MENU.id = 'vlmenu'; MENU.setAttribute('role', 'menu');
    MENU.innerHTML = '<button type="button" role="menuitem" data-vlpick="vote" data-k="' + E(k) + '">' + LINKI + '<span><b>' + E(L('Vote link', '투표 링크')) + '</b><small>' + E(L('For the team - with Go / Pass', '팀용 - 찬성/반대 포함')) + '</small></span></button>' +
      '<button type="button" role="menuitem" data-vlpick="view" data-k="' + E(k) + '">' + EYE + '<span><b>' + E(L('View link', '보기 링크')) + '</b><small>' + E(L('For anyone - her photos and details only', '누구나 - 사진과 정보만')) + '</small></span></button>';
    MENU.insertAdjacentHTML('beforeend', langRow());
    document.body.appendChild(MENU);
    const w = MENU.offsetWidth, h = MENU.offsetHeight;
    MENU.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
    MENU.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  }
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && MENU){ closeMenu(); e.stopPropagation(); } }, true);
  function repaintRows(){ document.querySelectorAll('[data-vlrow]').forEach(r => { r.innerHTML = rowInner(r.dataset.vlrow); }); paintBar(); }

  async function copyText(t){
    try{ if(window.illu && window.illu.copyText){ await window.illu.copyText(t); return true; } }catch(e){}
    try{ await navigator.clipboard.writeText(t); return true; }catch(e){}
    try{ const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; }catch(e){ return false; }
  }
  /* 1.2.329 (user, 7 Dec 2026: "when sending the link, allow Korean translation"): the link and its KakaoTalk message in English or
     Korean - chosen in the link menu and on the bar, remembered on this computer. A Korean link ends in .ko and opens in Korean
     (anyone can still switch on the page). */
  let SLANG = 'en'; try{ SLANG = localStorage.getItem('illu.vlink.lang') === 'ko' ? 'ko' : 'en'; }catch(e){}
  const langRow = () => '<div class="vllang" role="group" aria-label="' + E(L('Language of the link', '링크 언어')) + '"><span>' + E(L('Send in', '보낼 언어')) + '</span>' +
    [['en', 'English'], ['ko', '한국어']].map(([v, t]) => '<button type="button" data-vllang="' + v + '" aria-pressed="' + (SLANG === v) + '">' + t + '</button>').join('') + '</div>';
  const M = (en, ko) => SLANG === 'ko' ? ko : en;
  async function make(keys, view){
    if(BUSY) return;
    if(!canMake()){ toast(L('Make the link on a computer with the program: it needs Dropbox.', '링크는 프로그램이 있는 컴퓨터에서 만드세요 (Dropbox가 필요합니다).'), 'warn', 6000); return; }
    BUSY = true; paintBar();
    toast(L('Making the link…', '링크를 만드는 중…'), '', 0);
    let off = null, keepOn = false;
    try{
      /* 1.2.318: the link is copied once each model's first photos are ready; the rest keep coming in the background */
      let copied = false;
      off = window.illu.onVlinkProgress && window.illu.onVlinkProgress(p => {
        if(!p || !p.all) return;
        if(p.end){ toast(L('✓ All photos are on the link', '✓ 모든 사진이 링크에 담겼습니다'), 'ok', 4000); try{ off && off(); }catch(e){} return; }
        if(p.bg){ if(copied) toast(L('✓ Copied - the rest of the photos are being added: ' + p.done + ' / ' + p.all, '✓ 복사됨 - 나머지 사진 추가 중: ' + p.done + ' / ' + p.all), 'ok', 0); return; }
        toast(L('Preparing the first photos ' + p.done + ' / ' + p.all + '…', '첫 사진 준비 중 ' + p.done + ' / ' + p.all + '…'), '', 0);
      });
      const models = [];
      for(const k of keys){ try{ const m = await window.__illuVLinkInfo(k); if(m && m.nm) models.push(m); }catch(e){} }
      if(!models.length){ toast(L('Could not read these cards.', '카드를 읽을 수 없습니다.'), 'warn'); return; }
      let me = ''; try{ me = ME || ''; }catch(e){}
      const people = window.__illuVLinkPeople ? window.__illuVLinkPeople() : [];
      const byn = (people.find(p => p[0] === me) || [])[1] || '';
      const r = await window.illu.vlinkMake(view ? {models, view: true} : {models, people, by: me, byn});
      if(!r || !r.ok){
        const why = r && r.scope ? L('Dropbox needs one more OK before this computer can make share links. Press Reconnect Dropbox, then Allow on the Dropbox page.', '이 컴퓨터가 공유 링크를 만들려면 Dropbox 승인이 한 번 더 필요합니다. Dropbox 다시 연결을 누른 뒤 Dropbox 페이지에서 허용을 누르세요.')
          : r && r.need ? L('Connect Dropbox on this computer first (Settings › Dropbox).', '먼저 이 컴퓨터에서 Dropbox를 연결하세요 (설정 › Dropbox).')
          : L('The link could not be made: ', '링크를 만들 수 없습니다: ') + ((r && r.why) || '?');
        /* 1.2.320: Dropbox keeps the permissions a sign-in had when it was made - after "sharing" is turned on, this computer
           signs in to Dropbox once more (a Dropbox page opens: Allow) */
        if(r && (r.scope || r.need) && window.illu.dropboxConnect){
          toast(why, 'warn', 0, {label: L('Reconnect Dropbox', 'Dropbox 다시 연결'), fn: async () => {
            toast(L('A Dropbox page has opened in your browser - press Allow there, then come back here.', '브라우저에 Dropbox 페이지가 열렸습니다 - 허용을 누른 뒤 이곳으로 돌아오세요.'), '', 0);
            let c = null; try{ c = await window.illu.dropboxConnect(); }catch(e){ c = {ok: false, why: String(e && e.message || e)}; }
            toast(c && c.ok !== false ? L('✓ Dropbox reconnected - press the link button again', '✓ Dropbox 다시 연결됨 - 링크 버튼을 다시 누르세요') : L('Dropbox was not reconnected: ', 'Dropbox 연결 안 됨: ') + ((c && c.why) || ''), c && c.ok !== false ? 'ok' : 'warn', 8000);
          }});
          return;
        }
        toast(why, 'warn', 12000); return;
      }
      const one = models.length === 1;
      const nmag = m => m.nm + (m.ag ? ' (' + m.ag + ')' : '');
      const url = r.url + (SLANG === 'ko' ? '.ko' : '');
      const msg = (view ? (one ? nmag(models[0]) : models.length + M(' models', '명') + '\n' + models.map(m => '· ' + nmag(m)).join('\n'))
        : one ? nmag(models[0]) + M(' - please vote 🙏', ' - 투표 부탁드려요 🙏')
        : M('Please vote on ' + models.length + ' models 🙏', models.length + '명 투표 부탁드려요 🙏') + '\n' + models.map(m => '· ' + nmag(m)).join('\n')) + '\n' + url;
      let shared = false;
      if(window.illu && window.illu.web && navigator.share){ try{ await navigator.share({text: msg}); shared = true; }catch(e){} }
      const ok = shared || await copyText(msg);
      if(keys === SEL){ SEL = []; keep(); repaintRows(); }
      copied = true;
      toast(ok ? (shared ? L('Shared.', '공유했습니다.') : L('✓ Copied - paste it in KakaoTalk', '✓ 복사됨 - 카카오톡에 붙여넣으세요') + (r.more ? L(' (more photos are still being added)', ' (사진을 계속 추가하는 중)') : '')) : r.url, ok ? 'ok' : 'warn', ok ? (r.more ? 0 : 5000) : 20000);
      if(r.more) keepOn = true;
    }catch(e){ toast(L('The link could not be made: ', '링크를 만들 수 없습니다: ') + (e && e.message || e), 'warn', 10000); }
    finally{ BUSY = false; if(!keepOn){ try{ off && off(); }catch(e){} } paintBar(); }
  }

  document.addEventListener('click', e => {
    const t = e.target;
    const lg = t.closest && t.closest('[data-vllang]');
    if(lg){ e.preventDefault(); e.stopPropagation(); SLANG = lg.dataset.vllang === 'ko' ? 'ko' : 'en'; try{ localStorage.setItem('illu.vlink.lang', SLANG); }catch(er){}
      document.querySelectorAll('[data-vllang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vllang === SLANG))); return; }
    const pick = t.closest && t.closest('[data-vlpick]');
    if(pick){ e.preventDefault(); e.stopPropagation(); const k = pick.dataset.k, v = pick.dataset.vlpick === 'view'; closeMenu(); make([k], v); return; }
    const one = t.closest && t.closest('[data-vl1]');
    if(one){ e.preventDefault(); e.stopPropagation(); openMenu(one); return; }
    if(MENU && !(t.closest && t.closest('#vlmenu'))) closeMenu();
    const add = t.closest && t.closest('[data-vladd]');
    if(add){ e.preventDefault(); e.stopPropagation(); const k = add.dataset.vladd; SEL = SEL.includes(k) ? SEL.filter(x => x !== k) : SEL.concat(k).slice(-20); keep(); repaintRows(); return; }
    if(t.closest && t.closest('[data-vlclr]')){ SEL = []; keep(); repaintRows(); return; }
    const cp = t.closest && t.closest('[data-vlcopy]'); if(cp){ make(SEL, cp.dataset.vlcopy === 'view'); }
  }, true);

  const st = document.createElement('style'); st.id = 'illu-vlink-css';
  st.textContent = `
.pnvlink svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vlrow{margin:10px 0 2px;display:flex;gap:6px;align-items:stretch}
.vlrow .vladd{flex:1;min-width:0}
.vlone{flex:none;width:36px;border:1px solid #e3d9e6;border-radius:10px;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.vlone:hover{border-color:#6d2561;color:#6d2561}
.vlone svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vladd{display:flex;align-items:center;gap:8px;width:100%;border:1px dashed #cdb7c8;border-radius:10px;padding:7px 10px;background:transparent;font:600 12.5px/1.2 inherit;font-family:inherit;color:inherit;cursor:pointer;text-align:left}
.vladd .vlbx{width:18px;height:18px;border-radius:5px;border:1.5px solid #b9a3b6;display:grid;place-items:center;flex:none}
.vladd .vlbx svg{width:12px;height:12px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:0}
.vladd.on{border-style:solid;border-color:#6d2561;background:rgba(109,37,97,.08)}
.vladd.on .vlbx{background:#6d2561;border-color:#6d2561}.vladd.on .vlbx svg{opacity:1}
#vltray{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:min(680px,calc(100vw - 24px));background:#2b2230;color:#fff;border-radius:12px;padding:8px 8px 8px 14px;display:flex;align-items:center;gap:8px;font:500 12.5px/1.3 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)}
#vltray .vltx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#vltray button{border:0;border-radius:8px;padding:7px 12px;font:700 12px system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
#vltray .vlcp{background:#fff;color:#2b2230}#vltray .vlcp:disabled{opacity:.5;cursor:default}#vltray .vlclr{background:transparent;color:#d9cfdd}
#vltray .vlview{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.35)}
#vlmenu{position:fixed;z-index:2147483002;background:#fff;color:#2b2230;border:1px solid #e6e0ea;border-radius:12px;box-shadow:0 12px 32px rgba(40,20,50,.22);padding:5px;display:flex;flex-direction:column;min-width:250px}
#vlmenu button{display:flex;gap:10px;align-items:center;border:0;background:none;border-radius:8px;padding:8px 10px;text-align:left;cursor:pointer;font:inherit;color:inherit}
#vlmenu button:hover,#vlmenu button:focus-visible{background:#f4e9f1}
#vlmenu svg{width:18px;height:18px;flex:none;fill:none;stroke:#6d2561;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vllang{display:flex;align-items:center;gap:4px;padding:6px 10px 4px;font:600 11.5px system-ui,sans-serif;color:#857d8c}
#vlmenu .vllang{border-top:1px solid #efe9f2;margin-top:3px}
.vllang span{margin-right:auto}
#vlmenu .vllang button,.vllang button{display:inline-block;padding:4px 10px;border:1px solid #e6e0ea;border-radius:999px;background:#fff;color:#2b2230;font:600 11.5px system-ui,sans-serif;cursor:pointer;flex:none}
#vlmenu .vllang button[aria-pressed="true"],.vllang button[aria-pressed="true"]{background:#6d2561;border-color:#6d2561;color:#fff}
#vlmenu b{display:block;font:700 13px system-ui,sans-serif}#vlmenu small{display:block;font:500 11.5px system-ui,sans-serif;color:#857d8c}
#vltray svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#vltoast{position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:2147483001;max-width:min(560px,calc(100vw - 24px));background:#2b2230;color:#fff;border-radius:999px;padding:9px 16px;font:600 12.5px/1.35 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);text-align:center}
#vltoast .vlact{margin-top:8px;border:0;border-radius:999px;background:#fff;color:#2b2230;font:700 12.5px system-ui,sans-serif;padding:6px 14px;cursor:pointer}
#vltoast.ok{background:#2f6b3f}#vltoast.warn{background:#9a3412;border-radius:14px}
`;
  document.head.appendChild(st);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintBar); else paintBar();

  /* 1.2.319 (user, 2 Dec 2026: "can we make it even faster?" - "as long as it doesn't affect the supabase data usage"):
     on the office computer (Paul's login, Dropbox connected), the photos of the models on the Booking board are prepared
     ahead in the background - 3 minutes after the program opens and then every 30 minutes, one model after another, two
     photos at a time - so pressing the link button is usually instant. It works from the booking cards already on this
     computer and talks only to Dropbox: nothing is read from or saved to Supabase. */
  let PREP = false;
  async function prepAhead(){
    if(PREP || BUSY || !canMake()) return;
    let admin = false; try{ admin = typeof isAdmin === 'function' && isAdmin(); }catch(e){}
    if(!admin) return;
    let cards = [];
    try{ cards = [...BOOK.values()].filter(c => c && (c.st === 'proc' || !c.st) && c.nm); }catch(e){ return; }
    if(!cards.length) return;
    PREP = true;
    try{
      for(const c of cards){
        if(BUSY) break;   /* a link being made goes first */
        let name = ''; try{ name = bvFolderName(c); }catch(e){}
        if(!name) continue;
        try{ const r = await window.illu.vlinkMake({prep: true, models: [{name, first: String(c.nm || '').trim(), k: c.k || 'bid:' + c.id, nm: c.nm}]}); if(r && r.scope) break; }catch(e){}
      }
    }finally{ PREP = false; }
  }
  setTimeout(prepAhead, 3 * 60 * 1000);
  setInterval(prepAhead, 30 * 60 * 1000);
  window.__illuVLinkPrepAhead = prepAhead;   /* tests */
})();
