/* ILLUMÉNOCTIS 1.2.316 - the KakaoTalk vote link page (user, 2 Dec 2026, approved demo "Vote Link Demo").
   The link: <app>/v/#<id>.<key> - a view-only Dropbox link to the small list file the program made (main.js vlinkMake).
   Looking: the list file and every photo / video come straight from Dropbox (dl.dropboxusercontent.com) and the agency's
   site - nothing is read from Supabase. Voting: name + PIN once on this phone (the program's own sign-in, kept like the
   /vote/ page), then each Go / Pass is saved with one small call (illu_vote_state to find her round, illu_vote_put to
   save) a couple of seconds after the last tap, so voting on several models is one save. */
(function () {
  'use strict';
  const CFG = window.ILLU_CONFIG;
  const app = document.getElementById('app');
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  /* 1.2.329 (user, 7 Dec 2026: "when sending the link, allow Korean translation"): a link sent in Korean ends in .ko and opens in
     Korean; anyone can switch EN / 한국어 at the top (remembered on that phone) */
  const LH = (location.hash || '').split('.')[2] || '';
  let KO = LS.get('illum.lang') ? LS.get('illum.lang') === 'ko' : (LH === 'ko' || (LH !== 'en' && /^ko/i.test(navigator.language || '')));
  const L = (en, ko) => KO ? ko : en;
  document.documentElement.lang = KO ? 'ko' : 'en';
  /* her details in Korean where the words are known: countries, months, "N days", guarantee types; anything else stays as typed */
  const CK = (() => { const o = {}; try { const en = new Intl.DisplayNames(['en'], {type: 'region'}), ko = new Intl.DisplayNames(['ko'], {type: 'region'});
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) { const c = String.fromCharCode(a, b); let n = ''; try { n = en.of(c); } catch (e) {} if (n && n !== c) o[n.toLowerCase()] = ko.of(c); }
    Object.assign(o, {'usa': '미국', 'uk': '영국', 'korea': '한국', 'south korea': '한국', 'russia': '러시아', 'czech republic': '체코'}); } catch (e) {} return o; })();
  const MK = {january: '1월', february: '2월', march: '3월', april: '4월', may: '5월', june: '6월', july: '7월', august: '8월', september: '9월', october: '10월', november: '11월', december: '12월',
    jan: '1월', feb: '2월', mar: '3월', apr: '4월', jun: '6월', jul: '7월', aug: '8월', sep: '9월', sept: '9월', oct: '10월', nov: '11월', dec: '12월'};
  const TK = {'net guarantee': '넷 개런티', 'condition guarantee': '컨디션 개런티', 'no guarantee': '개런티 없음', 'now': '지금', 'asap': '즉시', 'early': '초', 'mid': '중순', 'late': '말', 'end of': '말',
    'years': '년', 'year': '년', 'yrs': '년', 'yr': '년', 'months': '개월', 'month': '개월', 'weeks': '주', 'week': '주', 'days': '일', 'day': '일', 'full term': '전체 기간'};
  const tr = v => { if (!KO || v == null) return v; let t = String(v);
    t = t.replace(/\/mo\b/gi, '/월').replace(/\bper month\b/gi, '/월');
    t = t.replace(/[A-Za-z][A-Za-z .'-]*[A-Za-z]|[A-Za-z]/g, w => { const k = w.toLowerCase().trim(); return CK[k] || MK[k] || TK[k] || w.split(/\s+/).map(x => CK[x.toLowerCase()] || MK[x.toLowerCase()] || TK[x.toLowerCase()] || x).join(' '); });
    return t.replace(/(\d)\s+(일|년|개월|주)/g, '$1$2'); };
  window.__tr = tr;
  const langSw = () => '<span class="lgsw" role="group" aria-label="Language"><button type="button" data-lang="en" aria-pressed="' + !KO + '">EN</button><button type="button" data-lang="ko" aria-pressed="' + KO + '">한국어</button></span>';
  const SIGNEDID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const du = (i, r) => 'https://dl.dropboxusercontent.com/scl/fi/' + encodeURIComponent(i) + '/p?rlkey=' + encodeURIComponent(r);
  /* 1.2.319: the sign-in library (110 KB) is only fetched when someone votes - a person who only looks never downloads it */
  let sb = null, SBL = null;
  const loadSb = () => SBL || (SBL = new Promise((ok, no) => { if (window.supabase) return ok(); const sc = document.createElement('script'); sc.src = '../vendor/supabase.js?v=1.2.305'; sc.onload = () => ok(); sc.onerror = () => { SBL = null; no(new Error('Failed to fetch')); }; document.head.appendChild(sc); }));
  const clientNow = () => sb || (sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'illu.auth' } }));
  const client = async () => { await loadSb(); return clientNow(); };
  /* who is signed in on this phone, read from the saved sign-in without loading the library */
  const savedUser = () => { try { const j = JSON.parse(LS.get('illu.auth') || 'null'); const u = j && (j.user || (j.currentSession && j.currentSession.user)); return u && u.id ? u.id : ''; } catch (e) { return ''; } };

  let D = null, ME = '', MYNAME = '';
  const S = { view: 'list', cur: 0, tab: 'b', i: 0, sheet: false, who: LS.get('illum.vname') || '', err: '', busy: false };
  /* my votes as last saved from this phone: {h: {v, r}}; cards found closed: {h: text} */
  let MINE = {}; try { MINE = JSON.parse(LS.get('illu.vl.v') || '{}') || {}; } catch (e) { MINE = {}; }
  const keepMine = () => LS.set('illu.vl.v', JSON.stringify(MINE));
  const CLOSED = {};
  const PEND = new Map(); let PT = 0;

  const TABS = [['b', L('Book', '북')], ['s', L('Snaps', '스냅')], ['v', L('Videos', '영상')], ['a', L('Agency', '에이전시')]];
  /* 1.2.319: photos carry a 300 px copy for the list and the strip ([id, key, thumb id, thumb key]) */
  /* 1.2.320 (user, 2 Dec 2026: "if the dropbox images/videos aren't available, the agency site photos are still available
     correct?"): a photo or video that cannot be loaded drops out instead of showing a broken picture; when Dropbox
     cannot be reached at all (two of its files fail before any loads), Book / Snaps / Videos are hidden and the agency's
     photos show. An agency photo that fails drops out the same way. */
  const BAD = new Set(); let DBX_OK = false, DBX_DOWN = false, dbxFails = 0;
  const raw = (m, t) => t === 'a' ? (m.a || []).map(u => ({ u, t: u })) : t === 'v' ? (m.v || []).map(x => ({ u: du(x[0], x[1]), vid: true, n: x[2] || '' })) : (m[t] || []).map(x => ({ u: du(x[0], x[1]), t: x.length >= 4 ? du(x[2], x[3]) : du(x[0], x[1]) }));
  const items = (m, t) => (t !== 'a' && DBX_DOWN) ? [] : raw(m, t).filter(x => !BAD.has(x.u)).map(x => (x.t && BAD.has(x.t)) ? Object.assign({}, x, { t: x.u }) : x);
  const tabsOf = m => TABS.filter(([t]) => items(m, t).length);
  const cover = m => { for (const t of ['b', 's', 'a']) { const x = items(m, t); if (x.length) return x[0].t || x[0].u; } return ''; };

  /* ---------- open the link ---------- */
  async function boot() {
    const h = (location.hash || '').replace(/^#/, '');
    const m = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9]+)/.exec(h);
    if (!m) { app.innerHTML = '<p class="msg err">' + H(L('This link is not complete. Ask for it to be sent again.', '링크가 완전하지 않습니다. 다시 보내 달라고 하세요.')) + '</p>'; return; }
    try {
      const r = await fetch(du(m[1], m[2]), { cache: 'no-cache' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      D = await r.json();
      if (!D || !Array.isArray(D.m) || !D.m.length) throw new Error('empty');
    } catch (e) {
      app.innerHTML = '<p class="msg err">' + H(L('This link could not be opened. It may have been removed, or there is no connection.', '링크를 열 수 없습니다. 삭제되었거나 인터넷 연결이 없습니다.')) + '</p>';
      return;
    }
    { const u = savedUser(); if (u && SIGNEDID.test(u)) { ME = u; MYNAME = ((D.people || []).find(p => p[0] === ME) || [])[1] || LS.get('illum.vname') || ''; } }
    S.view = D.m.length > 1 ? 'list' : 'model';
    render();
  }

  /* ---------- screens ---------- */
  function tagOf(m) {
    if (CLOSED[m.h]) return '<em class="tag w">' + H(CLOSED[m.h]) + '</em>';
    const v = MINE[m.h] && MINE[m.h].v;
    if (PEND.has(m.h)) { const p = PEND.get(m.h); return p ? '<em class="tag ' + p + '">' + (p === 'g' ? '✓ Go' : '✕ Pass') + '</em>' : '<em class="tag w">' + H(L('Not yet', '아직')) + '</em>'; }
    return v ? '<em class="tag ' + v + '">' + (v === 'g' ? '✓ Go' : '✕ Pass') + '</em>' : '<em class="tag w">' + H(m.vote === false ? L('Look only', '보기만') : L('Not yet', '아직')) + '</em>';
  }
  const votedOf = m => (PEND.has(m.h) ? PEND.get(m.h) : (MINE[m.h] && MINE[m.h].v)) || '';
  function list() {
    const n = D.m.filter(votedOf).length;
    /* 1.2.320: a view-only link (for people outside the program) - her photos and details, nothing about the Team Vote */
    if (D.view) return '<header class="lsh"><div class="br">ILLUMÉNOCTIS</div><h1>' + H(D.m.length + L(' models', '명')) + '</h1></header>' +
      '<div class="lsb">' + D.m.map((m, i) => { const c = cover(m);
        return '<button type="button" class="row" data-row="' + i + '">' + (c ? '<img class="im" src="' + H(c) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="im"></span>') +
          '<span class="tx"><b>' + H(m.nm) + '</b><span>' + H([m.ag, m.pl].filter(Boolean).join(' · ')) + '</span></span><em class="tag w">›</em></button>'; }).join('') + '</div>';
    return '<header class="lsh"><div class="br">ILLUMÉNOCTIS</div><h1>' + H(L('Team Vote · ' + D.m.length + ' models', '팀 투표 · ' + D.m.length + '명')) + '</h1>' +
      '<p>' + H((ME && MYNAME ? L('Voting as ' + MYNAME + ' · ', MYNAME + '(으)로 투표 · ') : '') + L(n + ' of ' + D.m.length + ' voted', D.m.length + '명 중 ' + n + '명 투표')) + (D.byn ? H(L(' · sent by ' + D.byn, ' · 보낸 사람 ' + D.byn)) : '') + '</p>' +
      '<div class="prog"><i style="width:' + (100 * n / D.m.length) + '%"></i></div></header>' +
      '<div class="lsb">' + D.m.map((m, i) => { const c = cover(m);
        return '<button type="button" class="row' + (CLOSED[m.h] ? ' closed' : '') + '" data-row="' + i + '">' + (c ? '<img class="im" src="' + H(c) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="im"></span>') +
          '<span class="tx"><b>' + H(m.nm) + '</b><span>' + H([m.ag, m.pl].filter(Boolean).join(' · ')) + '</span></span>' + tagOf(m) + '</button>'; }).join('') +
      '<p class="foot">' + H(L('Votes stay hidden until everyone has voted.', '모두 투표할 때까지 결과는 보이지 않습니다.')) + '</p></div>';
  }
  /* 1.2.329 (user, 7 Dec 2026: "have links available directly to the model on the agency site and also a direct link to be able
     to visit the agency site"): two buttons under her name - her own page on the agency's site, and the agency's home page */
  const siteOf = m => { const u = m.as || m.pg || ''; try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin + '/' : ''; } catch (e) { return ''; } };
  const safeU = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
  /* her name opens her page on the agency's site, the agency's name opens the agency's home page */
  const ext = (u, t, lab) => u ? '<a class="xl" href="' + H(u) + '" target="_blank" rel="noopener noreferrer" title="' + H(lab) + '">' + H(t) + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></a>' : H(t);
  const nmLink = m => ext(safeU(m.pg || ''), m.nm, L('Open her page on the agency site', '에이전시 사이트의 모델 페이지 열기'));
  const agLink = m => m.ag ? ext(siteOf(m), m.ag, L('Open the agency site', '에이전시 사이트 열기')) : '';
  function model() {
    const many = D.m.length > 1, m = D.m[S.cur];
    const tabs = tabsOf(m);
    if (!tabs.some(([t]) => t === S.tab)) { S.tab = tabs.length ? tabs[0][0] : 'b'; S.i = 0; }
    const it = items(m, S.tab), cur = it[Math.min(S.i, Math.max(0, it.length - 1))];
    const tot = (m.n || {})[S.tab] || it.length;
    const f = m.f || [];
    const cell = (l, v) => '<div><small>' + H(l) + '</small>' + H(v === '' || v == null ? '–' : v) + '</div>';
    const pic = !cur ? '<div class="pic"><p class="none">' + H(L('No photos yet', '아직 사진이 없습니다')) + '</p></div>'
      : '<div class="pic" id="pic"><span class="n">' + (S.i + 1) + ' / ' + it.length + '</span><button type="button" class="fsb" data-fs aria-label="' + H(L('Full screen', '전체 화면')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
        (cur.vid ? '<video controls playsinline preload="metadata" src="' + H(cur.u) + '"></video>' : '<img src="' + H(cur.u) + '" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer"' + (cur.t && cur.t !== cur.u ? ' style="background:#000 url(&quot;' + H(cur.t) + '&quot;) center/contain no-repeat"' : '') + '>') +
        (it.length > 1 ? '<button type="button" class="ar l" data-ar="-1" aria-label="' + H(L('Previous', '이전')) + '">‹</button><button type="button" class="ar r" data-ar="1" aria-label="' + H(L('Next', '다음')) + '">›</button>' : '') + '</div>';
    const strip = it.length > 1 ? '<div class="strip" id="strip">' + it.map((x, j) => '<button type="button" class="' + (j === S.i ? 'on' : '') + (x.vid ? ' vd' : '') + '" data-th="' + j + '">' + (x.vid ? '▶' : '<img src="' + H(x.t || x.u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">') + '</button>').join('') + '</div>' : '';
    const more = tot > it.length ? '<p class="more">' + H(L('The first ' + it.length + ' of ' + tot, '전체 ' + tot + '개 중 처음 ' + it.length + '개')) + '</p>' : '';
    /* 1.2.321 (user, 3 Dec 2026: "it's missing ... date of availability, guarantee amount (type of Guarantee), years of experience,
       experience in other countries"): every detail has its box, "Not set" when the card has nothing yet. A view link (for people
       outside the team) leaves the guarantee out. */
    const NS = L('Not set', '미입력');
    const box = (l, v, sub, wide) => '<div class="' + (wide ? 'w' : '') + (v ? '' : ' no') + '"><small>' + H(l) + '</small><b>' + H(tr(v) || NS) + '</b>' + (sub ? '<i>' + H(tr(sub)) + '</i>' : '') + '</div>';
    const gAmt = m.ga || (m.gt ? '' : String(m.gty || '').split(' · ')[0]), gTyp = m.gt || (String(m.gty || '').split(' · ')[1] || '');
    const dt = '<div class="dt">' + box(L('Available from', '가능 시작'), m.av) + box(L('Stay', '체류'), m.stay) +
      (D.view ? '' : box(L('Guarantee', '개런티'), gAmt || gTyp, gAmt ? gTyp : '')) + box(L('Experience', '경력'), m.exp, '', D.view) +
      box(L('Countries worked in', '활동 국가'), m.ctry, '', true) + '</div>';
    return '<div class="vw' + (D.view && !many ? ' novote' : '') + '"><div class="vwtop">' + (many ? '<button type="button" data-go="list">‹ ' + H(L('List', '목록')) + '</button><span class="pos">' + (S.cur + 1) + ' / ' + D.m.length + '</span><button type="button" data-nx="1">' + H(L('Next', '다음')) + ' ›</button>' : '<span class="br">ILLUMÉNOCTIS</span>') + langSw() + '</div>' +
      '<div class="tabs">' + tabs.map(([t, l]) => '<button type="button" data-tab="' + t + '" aria-pressed="' + (S.tab === t) + '">' + H(l) + '<s>' + ((m.n || {})[t] || items(m, t).length) + '</s></button>').join('') + '</div>' +
      pic + more + strip +
      '<div class="info"><span class="ag">' + agLink(m) + (m.ag && m.pl ? ' · ' : '') + H(tr(m.pl) || '') + '</span><div class="nmrow"><h2>' + nmLink(m) + '</h2>' + (m.ig ? '<a class="igc" href="https://www.instagram.com/' + H(m.ig) + '/" target="_blank" rel="noopener" aria-label="Instagram @' + H(m.ig) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg><span>@' + H(m.ig) + '</span></a>' : '') + '</div>' + (m.nat ? '<p class="nat">' + H(tr(m.nat)) + '</p>' : '') +
      '<div class="meas">' + cell(L('HEIGHT', '신장'), f[0]) + cell(L('BUST', '가슴'), f[1]) + cell(L('WAIST', '허리'), f[2]) + cell(L('HIPS', '엉덩이'), f[3]) + cell(L('SHOE', '신발'), f[4]) + cell(L('AGE', '나이'), m.age) + '</div>' +
      dt +
      (m.sent ? '<p class="kv">' + H(L('Sent to the Team Vote by ', '팀 투표에 올린 사람: ')) + '<b>' + H(m.sent) + '</b></p>' : '') +
      '</div>' +
      voteBar(m, many) + '</div>';
  }
  function voteBar(m, many) {
    if (D.view) return many ? '<div class="vote"><div class="in">' + (S.cur < D.m.length - 1 ? '<button type="button" class="nx" data-nx="1">' + H(L('Next model · ', '다음 모델 · ') + D.m[S.cur + 1].nm) + ' ›</button>' : '<button type="button" class="nx" data-go="list">' + H(L('Back to the list', '목록으로')) + ' ›</button>') + '</div></div>' : '';
    const nx = many ? (S.cur < D.m.length - 1 ? '<button type="button" class="nx" data-nx="1">' + H(L('Next model · ', '다음 모델 · ') + D.m[S.cur + 1].nm) + ' ›</button>' : '<button type="button" class="nx" data-go="list">' + H(L('Back to the list', '목록으로')) + ' ›</button>') : '';
    let inner;
    if (CLOSED[m.h]) inner = '<div class="done x">' + H(CLOSED[m.h]) + '</div>' + nx;
    else if (m.vote === false) inner = '<div class="done x">' + H(L('She is not on the Team Vote - this link is to look only.', '팀 투표에 올라와 있지 않습니다 - 보기 전용 링크입니다.')) + '</div>' + nx;
    else {
      const v = votedOf(m);
      inner = v ? '<div class="done ' + v + '">' + (v === 'g' ? H(L('✓ You voted Go', '✓ 찬성 투표함')) : H(L('✕ You voted Pass', '✕ 반대 투표함'))) + ' <button type="button" data-undo>' + H(L('change', '바꾸기')) + '</button></div>' + (nx || '<div class="who">' + H(L('Saved for everyone · hidden until all have voted', '모두에게 저장됨 · 모두 투표할 때까지 비공개')) + '</div>')
        : '<button type="button" class="g" data-v="g">✓ ' + H(L('Go', '찬성')) + '</button><button type="button" class="r" data-v="r">✕ ' + H(L('Pass', '반대')) + '</button><div class="who">' + H(ME && MYNAME ? L('Voting as ' + MYNAME, MYNAME + '(으)로 투표') : L('Your name and PIN are asked once on this phone', '이 기기에서 이름과 PIN을 한 번만 입력합니다')) + '</div>';
    }
    return '<div class="vote"><div class="in">' + inner + '</div></div>';
  }
  function sheet() {
    const ppl = (D.people || []).filter(p => SIGNEDID.test(p[0]));
    const ok = S.who && !S.busy;
    return '<div class="sh" data-shbg><form class="shb" id="sf"><h3>' + H(L('Who is voting?', '누가 투표하나요?')) + '</h3><p>' + H(L('Asked once on this phone. Your PIN is the one you sign in to the program with.', '이 기기에서 한 번만 묻습니다. PIN은 프로그램 로그인 비밀번호입니다.')) + '</p>' +
      '<div class="ppl">' + ppl.map(p => '<button type="button" data-who="' + H(p[1]) + '" aria-pressed="' + (S.who === p[1]) + '">' + H(p[1]) + '</button>').join('') + '</div>' +
      '<input id="pin" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="' + H(L('PIN', 'PIN')) + '">' +
      (S.err ? '<p class="err">' + H(S.err) + '</p>' : '') +
      '<button type="submit" class="go"' + (ok ? '' : ' disabled') + '>' + H(S.busy ? L('Signing in…', '로그인 중…') : L('Sign in and vote', '로그인하고 투표')) + '</button>' +
      '<button type="button" class="x" data-shx>' + H(L('Not now', '나중에')) + '</button></form></div>';
  }
  function render() {
    const sy = S.view === 'list' ? window.scrollY : 0;
    const pin = document.getElementById('pin'); const pv = pin ? pin.value : '';
    app.innerHTML = (S.view === 'list' ? list() : model()) + (S.sheet ? sheet() : '') + (S.toast ? '<div class="saving ' + (S.toastK || '') + '">' + H(S.toast) + '</div>' : '');
    const p2 = document.getElementById('pin'); if (p2) { p2.value = pv; }
    const st = document.getElementById('strip'); if (st) { const on = st.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    if (S.view === 'list') window.scrollTo(0, sy);
    preload();
  }
  function preload() {
    if (S.view !== 'model') return;
    const it = items(D.m[S.cur], S.tab);
    for (const j of [S.i + 1, S.i - 1]) { const x = it[j]; if (x && !x.vid) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = x.u; } }
  }
  function toast(t, k, ms) { S.toast = t; S.toastK = k || ''; render(); clearTimeout(toast.t); if (ms !== 0) toast.t = setTimeout(() => { S.toast = ''; render(); }, ms || 2500); }

  /* ---------- voting ---------- */
  function stateOf(o, v, people) {
    const live = new Set(people);
    const vs = [...new Set((o.voters && o.voters.length ? o.voters : [...live]))].filter(p => live.has(p));
    const voteOf = (p, r) => { const x = v[p]; return x ? x[String(r)] || '' : ''; };
    let r = o.base || 1;
    for (let g = 0; g < 50; g++) {
      const go = vs.filter(p => voteOf(p, r) === 'g').length, no = vs.filter(p => voteOf(p, r) === 'r').length;
      if (!vs.length || go + no < vs.length) return { open: true, round: r, voters: vs, mine: voteOf(ME, r) };
      if (go === no) { r++; continue; }
      return { open: false, round: r, voters: vs, res: go > no ? 'appr' : 'cxl' };
    }
    return null;
  }
  function cast(v) {
    const m = D.m[S.cur];
    if (!ME) { S.pend = v; S.sheet = true; S.err = ''; render(); setTimeout(() => { const p = document.getElementById('pin'); if (p && S.who) p.focus(); }, 30); return; }
    PEND.set(m.h, v); render();
    clearTimeout(PT); PT = setTimeout(flush, 2000);
  }
  let FLUSHING = false;
  async function flush() {
    if (FLUSHING || !PEND.size) return;
    FLUSHING = true;
    const want = new Map(PEND);
    try {
      const cards = [...want.keys()].map(h => { const m = D.m.find(x => x.h === h); return { k: m.k, h }; });
      const { data: st, error: e1 } = await (await client()).rpc('illu_vote_state', { p_cards: cards });
      if (e1) throw e1;
      if (!st) { ME = ''; S.sheet = true; render(); FLUSHING = false; return; }
      const people = (st.people || []).map(p => p[0]).filter(id => SIGNEDID.test(id));
      const put = [], after = [];
      for (const [h, v] of want) {
        const c = (st.cards || {})[h] || {}, o = c.o;
        if (!o) { CLOSED[h] = L('Not on the Team Vote', '팀 투표에 없음'); continue; }
        if (o.off) { CLOSED[h] = L('Her vote has closed', '투표가 끝났습니다'); continue; }
        const s = stateOf(o, c.v || {}, people);
        if (!s || !s.open) { CLOSED[h] = s && s.res === 'appr' ? L('Vote closed · approved', '투표 종료 · 승인') : L('Vote closed', '투표 종료'); continue; }
        if (!s.voters.includes(ME)) { CLOSED[h] = L('You are not one of her voters', '이 모델의 투표 대상이 아닙니다'); continue; }
        if ((s.mine || '') === v) { after.push([h, v, s.round]); continue; }
        put.push({ k: o.k, r: String(s.round), v }); after.push([h, v, s.round]);
      }
      if (put.length) { const { error: e2 } = await (await client()).rpc('illu_vote_put', { p_items: put }); if (e2) throw e2; }
      for (const [h, v, r] of after) { if (v) MINE[h] = { v, r }; else delete MINE[h]; }
      keepMine();
      for (const h of want.keys()) if (PEND.get(h) === want.get(h)) PEND.delete(h);
      toast(put.length ? L('✓ Saved', '✓ 저장됨') : L('Up to date', '최신 상태'), 'ok', 1800);
    } catch (e) {
      const msg = String((e && (e.message || e.error_description)) || e || '');
      if (/not signed in|JWT|jwt|401/i.test(msg)) { ME = ''; S.sheet = true; S.err = L('Please sign in again.', '다시 로그인하세요.'); render(); }
      else toast(L('Not saved - no connection. Tap again in a moment.', '저장 안 됨 - 연결이 없습니다. 잠시 후 다시 누르세요.'), 'bad', 5000);
    } finally { FLUSHING = false; if (PEND.size && [...PEND].some(([h, v]) => want.get(h) !== v)) { clearTimeout(PT); PT = setTimeout(flush, 800); } }
  }
  async function signIn() {
    const pw = (document.getElementById('pin') || {}).value || '';
    if (!S.who || !pw) return;
    S.busy = true; S.err = ''; render(); document.getElementById('pin').value = pw;
    try {
      const { data: em, error: e1 } = await (await client()).rpc('login_email', { p_name: S.who });
      if (e1 || !em) throw e1 || new Error('Invalid login');
      const { data, error: e2 } = await (await client()).auth.signInWithPassword({ email: em, password: pw });
      if (e2) throw e2;
      ME = data.session.user.id; MYNAME = S.who; LS.set('illum.vname', S.who);
      S.sheet = false; S.busy = false;
      if (S.pend != null) { const v = S.pend; S.pend = null; cast(v); } else render();
    } catch (e) {
      const m = String((e && (e.message || e.error_description)) || e || '');
      S.busy = false; S.err = /Invalid login|invalid_grant|credentials/i.test(m) ? L('Wrong PIN. Try again.', 'PIN이 틀렸습니다. 다시 입력하세요.') : /fetch|network|Failed/i.test(m) ? L('No connection. Try again.', '연결할 수 없습니다. 다시 해 보세요.') : m;
      render();
    }
  }

  let RT = 0;
  const later = () => { clearTimeout(RT); RT = setTimeout(() => { const m = D && D.m[S.cur]; if (S.view === 'model' && m) { const n = items(m, S.tab).length; if (S.i >= n) S.i = Math.max(0, n - 1); } render(); }, 120); };
  const isDbx = u => /^https:\/\/dl\.dropboxusercontent\.com\//.test(u || '');
  app.addEventListener('error', e => {
    const el = e.target; if (!el || !/^(IMG|VIDEO)$/.test(el.tagName)) return;
    const u = el.getAttribute('src') || ''; if (!u || BAD.has(u)) return;
    BAD.add(u);
    if (isDbx(u) && !DBX_OK && ++dbxFails >= 2) DBX_DOWN = true;
    later();
  }, true);
  app.addEventListener('load', e => { const el = e.target; if (el && el.tagName === 'IMG' && isDbx(el.getAttribute('src'))) DBX_OK = true; }, true);
  app.addEventListener('loadeddata', e => { const el = e.target; if (el && el.tagName === 'VIDEO' && isDbx(el.getAttribute('src'))) DBX_OK = true; }, true);

  /* ---------- taps ---------- */
  function go(i) { S.cur = (i + D.m.length) % D.m.length; S.view = 'model'; S.tab = 'b'; S.i = 0; render(); window.scrollTo(0, 0); }
  function step(d) { const n = items(D.m[S.cur], S.tab).length; if (n < 2) return; S.i = (S.i + d + n) % n; render(); }
  app.addEventListener('click', e => {
    const t = e.target, c = s => t.closest(s);
    if (c('[data-row]')) return go(+c('[data-row]').dataset.row);
    if (c('[data-go]')) { S.view = 'list'; render(); window.scrollTo(0, 0); return; }
    if (c('[data-nx]')) return go(S.cur + 1);
    if (c('[data-tab]')) { S.tab = c('[data-tab]').dataset.tab; S.i = 0; return render(); }
    if (c('[data-lang]')) { KO = c('[data-lang]').dataset.lang === 'ko'; LS.set('illum.lang', KO ? 'ko' : 'en'); document.documentElement.lang = KO ? 'ko' : 'en'; return render(); }
    if (c('[data-ar]')) return step(+c('[data-ar]').dataset.ar);
    if (c('[data-fs]') || (c('#pic img') && !c('.ar'))) return fsOpen();
    if (c('[data-th]')) { S.i = +c('[data-th]').dataset.th; return render(); }
    if (c('[data-v]')) return cast(c('[data-v]').dataset.v);
    if (c('[data-undo]')) return cast('');
    if (c('[data-who]')) { S.who = c('[data-who]').dataset.who; S.err = ''; render(); const p = document.getElementById('pin'); if (p) p.focus(); return; }
    if (c('[data-shx]') || (t.matches && t.matches('[data-shbg]'))) { S.sheet = false; S.pend = null; return render(); }
  });
  app.addEventListener('submit', e => { e.preventDefault(); signIn(); });
  app.addEventListener('input', e => { if (e.target.id === 'pin') { const b = app.querySelector('.shb .go'); if (b) b.disabled = !(S.who && e.target.value) || S.busy; } });
  let tx = null;
  app.addEventListener('touchstart', e => { if (e.target.closest('#pic') && e.touches.length === 1) tx = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  app.addEventListener('touchend', e => { if (!tx) return; const d = e.changedTouches[0].clientX - tx[0], dy = e.changedTouches[0].clientY - tx[1]; tx = null; if (Math.abs(d) > 45 && Math.abs(d) > Math.abs(dy)) step(d < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('keydown', e => { if (FS || S.view !== 'model' || S.sheet) return; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); });
  /* a vote waiting to be saved goes out when the page is left */
  document.addEventListener('visibilitychange', () => { if (document.hidden && PEND.size) { clearTimeout(PT); flush(); } });
  window.addEventListener('hashchange', () => location.reload());
  /* ---------- 1.2.322 full screen (user, 3 Dec 2026: "fully expand on the slideshow to view the images/videos better") ----------
     Tap the photo or ⤢: her photos and videos fill the screen on black. Swipe or ‹ › to move, pinch or double-tap to zoom a photo
     (drag to look around), swipe down or ✕ to close. A layer over the page, so it works on iPhones too. */
  let FS = null;
  function fsOpen() {
    const m = D && D.m[S.cur]; if (!m) return; const it = items(m, S.tab); if (!it.length) return;
    try { const v = app.querySelector('.pic video'); if (v) v.pause(); } catch (e) {}
    FS = document.createElement('div'); FS.className = 'fs'; FS.setAttribute('role', 'dialog'); FS.setAttribute('aria-label', L('Full screen', '전체 화면'));
    document.body.appendChild(FS); document.documentElement.classList.add('fson'); fsPaint();
  }
  function fsClose() { if (!FS) return; FS.remove(); FS = null; document.documentElement.classList.remove('fson'); render(); }
  let Z = { s: 1, x: 0, y: 0 };
  function fsPaint() {
    const m = D.m[S.cur], it = items(m, S.tab), n = it.length; if (S.i >= n) S.i = 0; const x = it[S.i]; Z = { s: 1, x: 0, y: 0 };
    FS.innerHTML = '<div class="fst"><span>' + H(m.nm) + ' · ' + (S.i + 1) + ' / ' + n + '</span><button type="button" data-fsx aria-label="' + H(L('Close', '닫기')) + '">✕</button></div>' +
      '<div class="fsm" id="fsm">' + (x.vid ? '<video controls playsinline autoplay src="' + H(x.u) + '"></video>' : '<img id="fsi" src="' + H(x.u) + '" alt="" draggable="false" referrerpolicy="no-referrer"' + (x.t && x.t !== x.u ? ' style="background:url(&quot;' + H(x.t) + '&quot;) center/contain no-repeat"' : '') + '>') + '</div>' +
      (n > 1 ? '<button type="button" class="fsa l" data-fsd="-1" aria-label="' + H(L('Previous', '이전')) + '">‹</button><button type="button" class="fsa r" data-fsd="1" aria-label="' + H(L('Next', '다음')) + '">›</button>' : '');
    for (const j of [S.i + 1, S.i - 1]) { const y = it[(j + n) % n]; if (y && !y.vid) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = y.u; } }
  }
  function fsStep(d) { const n = items(D.m[S.cur], S.tab).length; if (n < 2) return; S.i = (S.i + d + n) % n; fsPaint(); }
  function zApply(anim) { const im = FS && FS.querySelector('#fsi'); if (!im) return; im.style.transition = anim ? 'transform .2s' : 'none'; im.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')'; }
  function zClamp() { const im = FS && FS.querySelector('#fsi'); if (!im) return; if (Z.s <= 1.02) { Z = { s: 1, x: 0, y: 0 }; return; } const w = im.clientWidth * (Z.s - 1) / 2, h = im.clientHeight * (Z.s - 1) / 2; Z.x = Math.max(-w, Math.min(w, Z.x)); Z.y = Math.max(-h, Math.min(h, Z.y)); }
  document.addEventListener('click', e => {
    if (!FS || !FS.contains(e.target)) return; const c = s => e.target.closest(s);
    if (c('[data-fsx]')) return fsClose();
    if (c('[data-fsd]')) return fsStep(+c('[data-fsd]').dataset.fsd);
  });
  let lastTap = 0, g = null, lastTouch = 0;
  document.addEventListener('touchstart', e => {
    if (FS) lastTouch = Date.now();
    if (FS && e.touches.length === 1 && e.target.closest('[data-fsd],[data-fsx]')) { g = { k: 'btn', b: e.target.closest('[data-fsd],[data-fsx]'), x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() }; return; }
    if (!FS || !e.target.closest('#fsm')) return; const t = e.touches;
    if (t.length === 2) { g = { k: 'pinch', d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), s: Z.s }; return; }
    if (t.length === 1) g = { k: Z.s > 1 ? 'pan' : 'swipe', x: t[0].clientX, y: t[0].clientY, zx: Z.x, zy: Z.y, at: Date.now() };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!FS || !g) return; const t = e.touches;
    if (g.k === 'pinch' && t.length === 2) { e.preventDefault(); Z.s = Math.max(1, Math.min(5, g.s * Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) / g.d)); zApply(); }
    else if (g.k === 'pan' && t.length === 1) { e.preventDefault(); Z.x = g.zx + t[0].clientX - g.x; Z.y = g.zy + t[0].clientY - g.y; zClamp(); zApply(); }
    else if (g.k === 'swipe' && t.length === 1) { const dy = t[0].clientY - g.y; const m = FS.querySelector('#fsm'); if (dy > 0 && Math.abs(dy) > Math.abs(t[0].clientX - g.x) && m) { e.preventDefault(); m.style.transform = 'translateY(' + dy + 'px)'; FS.style.background = 'rgba(0,0,0,' + Math.max(.35, 1 - dy / 500) + ')'; } }
  }, { passive: false });
  document.addEventListener('touchend', e => {
    if (!FS || !g) return; const k = g.k, c = e.changedTouches[0];
    if (k === 'pinch') { if (e.touches.length === 0) { zClamp(); zApply(true); g = null; } return; }
    /* the buttons act on the touch itself, so a tap right after a swipe is never lost */
    if (k === 'btn') { const bt = g.b, g0x = g.x, g0y = g.y; g = null; if (Math.hypot(c.clientX - g0x, c.clientY - g0y) < 20) { e.preventDefault(); if (bt.matches('[data-fsx]')) fsClose(); else fsStep(+bt.dataset.fsd); } return; }
    const dx = c.clientX - g.x, dy = c.clientY - g.y, quick = Date.now() - g.at < 300; g = null;
    const m = FS.querySelector('#fsm'); if (m) m.style.transform = ''; FS.style.background = '';
    if (k === 'swipe') {
      if (dy > 110 && Math.abs(dy) > Math.abs(dx)) return fsClose();
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return fsStep(dx < 0 ? 1 : -1);
    }
    if (quick && Math.abs(dx) < 10 && Math.abs(dy) < 10 && FS.querySelector('#fsi')) {
      const now = Date.now();
      if (now - lastTap < 300) { lastTap = 0; if (Z.s > 1) Z = { s: 1, x: 0, y: 0 }; else { const im = FS.querySelector('#fsi'), r = im.getBoundingClientRect(); Z.s = 2.5; Z.x = (r.left + r.width / 2 - c.clientX) * 1.5; Z.y = (r.top + r.height / 2 - c.clientY) * 1.5; zClamp(); } zApply(true); }
      else lastTap = now;
    }
  }, { passive: false });
  /* a computer: wheel to zoom, keys to move */
  document.addEventListener('wheel', e => { if (!FS || !e.target.closest('#fsi')) return; e.preventDefault(); Z.s = Math.max(1, Math.min(5, Z.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); zClamp(); zApply(); }, { passive: false });
  document.addEventListener('dblclick', e => { if (!FS || !e.target.closest('#fsi') || Date.now() - lastTouch < 1000) return; Z = Z.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 }; zApply(true); });
  document.addEventListener('keydown', e => { if (!FS) return; if (e.key === 'Escape') fsClose(); else if (e.key === 'ArrowRight') fsStep(1); else if (e.key === 'ArrowLeft') fsStep(-1); });
  boot();
})();
