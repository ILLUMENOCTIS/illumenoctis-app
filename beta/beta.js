/* ILLUMÉNOCTIS Beta — stage 1: the new menu, top bar and Home (30 Dec 2026).
   Runs on top of the program's own engine (the same scripts as dash/, loaded through <base href="../dash/">), so every
   number comes from the same rules as the program: votes from illu-vote.js (__illuVoteData, the same "needs my vote"
   test), stays from __illuStayOf, booking cards from BOOK. guard.js keeps the beta read-only.
   Places not rebuilt yet open the program's current page inside the new frame. */
(function () {
  'use strict';
  if (window.__betaShell) return; window.__betaShell = true;
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const isKO = () => { try { return LANG === 'ko'; } catch (e) { return false; } };
  const L = (en, ko) => isKO() ? ko : en;
  const me = () => { try { return ME || localStorage.getItem('illum.me') || ''; } catch (e) { return ''; } };
  const pname = id => { try { const p = PEOPLE.get(id); return (p && p.n) || ''; } catch (e) { return ''; } };
  const book = () => { try { return [...BOOK.values()]; } catch (e) { return []; } };
  const go = v => { try { window.__illuGo(v); } catch (e) {} };
  const IC = {
    home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>',
    disc: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    pipe: '<rect x="3.5" y="5" width="4.5" height="14" rx="1.2"/><rect x="9.75" y="5" width="4.5" height="10" rx="1.2"/><rect x="16" y="5" width="4.5" height="6" rx="1.2"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    comp: '<rect x="4" y="4" width="7" height="9" rx="1.5"/><rect x="13" y="4" width="7" height="5" rx="1.5"/><rect x="13" y="11" width="7" height="9" rx="1.5"/><rect x="4" y="15" width="7" height="5" rx="1.5"/>',
    crawl: '<path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/><circle cx="12" cy="12" r="5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20.5h4"/>'
  };
  const icon = (k, s) => '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';

  /* ---------- places: each new place and the program's pages it holds for now ---------- */
  const PLACES = [
    { id: 'home', en: 'Home', ko: '홈', ic: 'home', pages: [] },
    { id: 'disc', en: 'Discover', ko: '찾기', ic: 'disc', pages: [['dir', 'Directory', '디렉터리'], ['atl', 'Map', '지도'], ['cmpb', 'Compare boards', '보드 비교'], ['ig', 'Instagram', '인스타그램'], ['favag', 'Favorite agencies', '즐겨찾는 에이전시']] },
    { id: 'pipe', en: 'Pipeline', ko: '파이프라인', ic: 'pipe', pages: [['fav', 'Shortlist', '즐겨찾기'], ['team', 'Team vote', '팀 투표'], ['bk', 'Booking', '부킹'], ['stay', 'On stay', '체류 중']] },
    { id: 'cal', en: 'Calendar', ko: '캘린더', ic: 'cal', pages: [['arr', 'Calendar', '캘린더']] },
    { id: 'comp', en: 'Comp cards', ko: '컴카드', ic: 'comp', pages: [['cmp', 'Comp cards', '컴카드']] }
  ];
  const HEALTH = { id: 'health', en: 'Crawl health', ko: '크롤 상태', ic: 'crawl', pages: [['bld', 'Blind spots', '크롤 불가'], ['404', 'Left their board', '보드에서 내려감'], ['bkl', 'Backlog', '백로그']] };
  const ALL = PLACES.concat([HEALTH]);
  let cur = 'home', curPage = '';
  try { const s = JSON.parse(localStorage.getItem('beta.place') || '{}'); if (s.p) { cur = s.p; curPage = s.g || ''; } } catch (e) {}

  /* ---------- the frame ---------- */
  const side = document.createElement('nav'); side.id = 'bside'; side.setAttribute('aria-label', 'Main');
  const top = document.createElement('header'); top.id = 'btop';
  const home = document.createElement('section'); home.id = 'bhome'; home.setAttribute('aria-label', 'Home');
  const tabs = document.createElement('div'); tabs.id = 'btabs'; tabs.setAttribute('role', 'tablist');
  const note = document.createElement('div'); note.id = 'bnote'; note.setAttribute('role', 'status'); note.hidden = true;
  document.body.append(side, top, tabs, home, note);
  document.body.classList.add('beta');

  function drawSide() {
    const item = p => '<a href="#" data-bp="' + p.id + '" class="' + (p.id === cur ? 'on' : '') + '"' + (p.id === cur ? ' aria-current="page"' : '') + '>' + icon(p.ic) + '<span>' + H(L(p.en, p.ko)) + '</span>' + (p.id === 'pipe' ? '<em>' + (pipeCount() || '') + '</em>' : '') + (p.id === 'health' ? '<b>!</b>' : '') + '</a>';
    side.innerHTML = '<div class="blogo">ILLUMÉNOCTIS<small>BETA</small></div>' + PLACES.map(item).join('') + '<hr>' + item(HEALTH) +
      '<div class="bfoot"><div class="bro">' + H(L('Read-only: nothing you do here is saved', '읽기 전용: 여기서 한 작업은 저장되지 않습니다')) + '</div>' +
      '<a class="bold" href="../dash/index.html">' + H(L('Back to the current program', '현재 프로그램으로 돌아가기')) + '</a>' +
      '<div class="bme"><span>' + H((pname(me()) || '?').slice(0, 1)) + '</span><div><b>' + H(pname(me()) || '') + '</b><small>' + H(L('Settings stay in the current program', '설정은 현재 프로그램에서')) + '</small></div></div></div>';
  }
  function drawTop() {
    const p = ALL.find(x => x.id === cur) || PLACES[0];
    top.innerHTML = '<h1>' + H(cur === 'home' ? L('Good ' + dayPart() + ', ', '안녕하세요, ') + (pname(me()) || '') : L(p.en, p.ko)) + '</h1>' +
      (cur === 'home' ? '<span class="bsub">' + H(todayStr()) + '</span>' : '') +
      '<button type="button" class="bsearch" data-bsearch>' + icon('search', 16) + '<span>' + H(L('Search agencies, models, cards', '에이전시, 모델, 카드 검색')) + '</span><kbd>Ctrl K</kbd></button>' +
      '<button type="button" class="bnew" data-bnew>' + icon('plus', 16) + H(L('New card', '새 카드')) + '</button>' +
      '<button type="button" class="bbell" data-bbell aria-label="' + H(L('Notifications', '알림')) + '">' + icon('bell') + '</button>';
  }
  function drawTabs() {
    const p = ALL.find(x => x.id === cur);
    if (!p || p.pages.length < 2) { tabs.hidden = true; tabs.innerHTML = ''; document.body.classList.remove('btabs'); return; }
    tabs.hidden = false; document.body.classList.add('btabs');
    tabs.innerHTML = p.pages.map(g => '<button type="button" role="tab" data-bg="' + g[0] + '" aria-selected="' + (g[0] === curPage) + '">' + H(L(g[1], g[2])) + '</button>').join('');
  }
  function show(id, page) {
    const p = ALL.find(x => x.id === id) || PLACES[0];
    cur = p.id; curPage = page || (p.pages[0] ? p.pages[0][0] : '');
    try { localStorage.setItem('beta.place', JSON.stringify({ p: cur, g: curPage })); } catch (e) {}
    document.body.classList.toggle('bonhome', cur === 'home');
    if (cur === 'home') { home.hidden = false; drawHome(); } else { home.hidden = true; go(curPage); }
    drawSide(); drawTop(); drawTabs(); window.scrollTo(0, 0);
  }
  side.addEventListener('click', e => { const a = e.target.closest('[data-bp]'); if (!a) return; e.preventDefault(); show(a.dataset.bp); });
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-bg]'); if (!b) return; curPage = b.dataset.bg; show(cur, curPage); });
  top.addEventListener('click', e => {
    if (e.target.closest('[data-bsearch]')) { const k = document.getElementById('shkbtn'); if (k) k.click(); return; }
    if (e.target.closest('[data-bnew]')) { const n = [...document.querySelectorAll('#appbar button')].find(b => /new card|새 카드/i.test(b.textContent || '')); if (n) n.click(); else flash(L('New card opens in the current program', '새 카드는 현재 프로그램에서')); return; }
    if (e.target.closest('[data-bbell]')) { const b = document.querySelector('#appbar [aria-label*="otif"], #appbar .bell, #appbar [data-bell]'); if (b) b.click(); }
  });

  /* ---------- Home ---------- */
  const dayPart = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; };
  const todayStr = () => new Date().toLocaleDateString(isKO() ? 'ko-KR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const DAY = 864e5;
  const fmt = ms => isNaN(ms) ? '–' : new Date(ms).toLocaleDateString(isKO() ? 'ko-KR' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  function votesWaiting() {
    try {
      const d = window.__illuVoteData(); const m = me();
      return d.states.filter(st => st && st.open && !st.mine && st.voters.includes(m)).map(st => ({ st, i: d.info(st.k) || {}, by: d.pname(st.o.by) }))
        .sort((a, b) => String(a.st.at || '').localeCompare(String(b.st.at || '')));
    } catch (e) { return []; }
  }
  const STG = [['email', 'Email', '이메일'], ['guar', 'Guarantee', '개런티'], ['contract', 'Contract', '계약'], ['visa', 'Visa', '비자'], ['flight', 'Flight', '항공권']];
  const stageOf = c => { const s = c.s || {}; for (let i = 0; i < STG.length; i++) if (!(s[STG[i][0]] && s[STG[i][0]].d)) return i; return STG.length; };
  function myCards() { return book().filter(c => c.st === 'proc' && c.by === me() && !c.del).map(c => ({ c, i: stageOf(c) })).sort((a, b) => b.i - a.i || String(b.c.at || '').localeCompare(String(a.c.at || ''))); }
  function pipeCount() { try { return book().filter(c => c.st === 'proc' && !c.del).length; } catch (e) { return 0; } }
  function stays() { const S = window.__illuStayOf; if (!S) return []; return book().map(c => ({ c, s: S(c) })).filter(x => x.s && (x.s.on || x.s.up)); }
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const TINT = ['#D9C3D2', '#C8D5E4', '#F2DFC4', '#CFE3D6', '#E6D3E8', '#DCD6CF'];
  const tint = s => TINT[[...String(s)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TINT.length];
  function drawHome() {
    const V = votesWaiting(), C = myCards(), ST = stays(), t = Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    const on = ST.filter(x => x.s.on), up30 = ST.filter(x => x.s.up && x.s.a - t <= 30 * DAY);
    const leaves = on.filter(x => x.s.left != null).sort((a, b) => a.s.left - b.s.left);
    const events = [];
    for (const x of ST) {
      if (x.s.up && x.s.a - t <= 45 * DAY) events.push({ at: x.s.a, txt: L(x.c.nm + ' arrives', x.c.nm + ' 입국'), sub: [x.c.inf, x.c.arrfl && x.c.arrfl.ap, x.c.arrfl && x.c.arrfl.t].filter(Boolean).join(' · ') });
      if (x.s.on && x.s.left != null && x.s.left <= 45) events.push({ at: x.s.end, txt: L(x.c.nm + ' leaves', x.c.nm + ' 출국'), sub: x.s.left === 0 ? L('today', '오늘') : L(x.s.left + ' days left', x.s.left + '일 남음') });
    }
    events.sort((a, b) => a.at - b.at);
    const kpi = (cls, label, n, sub, to) => '<a href="#" class="bk ' + cls + '" data-bto="' + to + '"><span>' + H(label) + '</span><b>' + n + '</b><small>' + H(sub) + '</small></a>';
    const voteRow = x => '<div class="brow"><span class="bav" style="background:' + tint(x.st.k) + '">' + H(ini(x.i.nm)) + '</span><div><b>' + H((x.i.nm || '') + (x.i.ag ? ' · ' + x.i.ag : '')) + '</b><small>' + H(L('Sent to Team vote by ', '팀 투표에 올린 사람: ') + (x.by || '?') + ' · ' + x.st.n + '/' + x.st.of + L(' voted', ' 투표')) + '</small></div>' +
      '<button type="button" class="bgo" data-bvote="g" data-k="' + H(x.st.k) + '">Go</button><button type="button" class="bpass" data-bvote="r" data-k="' + H(x.st.k) + '">Pass</button></div>';
    const cardRow = x => '<div class="brow"><span class="bav" style="background:' + tint(x.c.id) + '">' + H(ini(x.c.nm)) + '</span><div><b>' + H((x.c.nm || '') + (x.c.ag ? ' · ' + x.c.ag : '')) + '</b><small>' + H(x.i < STG.length ? L('Now at ', '현재 단계: ') + (x.i + 1) + ' · ' + L(STG[x.i][1], STG[x.i][2]) : L('All steps done', '모든 단계 완료')) + '</small></div>' +
      '<span class="bbar">' + STG.map((s, j) => '<i class="' + (j < x.i ? 'g' : j === x.i ? 'y' : '') + '"></i>').join('') + '</span><button type="button" class="bopen" data-bcard="' + H(x.c.id) + '">' + H(L('Open card', '카드 열기')) + '</button></div>';
    home.innerHTML = '<div class="bgrid4">' +
      kpi(V.length ? 'warm' : '', L('Waiting for your vote', '내 투표를 기다림'), V.length, V.length ? L('oldest first', '오래된 순') : L('all caught up', '모두 완료'), 'team') +
      kpi('', L('Booking cards you lead', '내가 맡은 부킹 카드'), C.length, L('of ' + pipeCount() + ' in progress', '진행 중 ' + pipeCount() + '개 중'), 'bk') +
      kpi('', L('In Korea now', '현재 한국 체류'), on.length, leaves[0] ? L(leaves[0].c.nm + ' leaves first · ' + fmt(leaves[0].s.end), leaves[0].c.nm + ' 먼저 출국 · ' + fmt(leaves[0].s.end)) : '', 'stay') +
      kpi('', L('Arriving in 30 days', '30일 내 입국'), up30.length, up30[0] ? up30[0].c.nm + ' · ' + fmt(up30[0].s.a) : '', 'arr') + '</div>' +
      '<div class="bcols"><section class="bbox"><div class="bhd"><h2>' + H(L('Your queue', '내 할 일')) + '</h2><small>' + H(L((V.length + C.length) + ' things', (V.length + C.length) + '건')) + '</small></div>' +
      (V.length + C.length ? V.map(voteRow).join('') + C.map(cardRow).join('') : '<p class="bempty">' + H(L('Nothing waits for you right now.', '지금 기다리는 일이 없습니다.')) + '</p>') + '</section>' +
      '<section class="bbox"><div class="bhd"><h2>' + H(L('Coming up', '다가오는 일정')) + '</h2><a href="#" data-bto="arr">' + H(L('Calendar', '캘린더')) + '</a></div>' +
      (events.length ? events.slice(0, 8).map(ev => { const d = new Date(ev.at); return '<div class="bev"><span><small>' + H(d.toLocaleDateString(isKO() ? 'ko-KR' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })) + '</small>' + d.getUTCDate() + '</span><div><b>' + H(ev.txt) + '</b><small>' + H(fmt(ev.at) + (ev.sub ? ' · ' + ev.sub : '')) + '</small></div></div>'; }).join('') : '<p class="bempty">' + H(L('No arrivals or departures in the next 45 days.', '45일 안에 입·출국이 없습니다.')) + '</p>') +
      '</section></div>';
  }
  home.addEventListener('click', e => {
    const t = e.target.closest('[data-bto]'); if (t) { e.preventDefault(); const to = t.dataset.bto; const p = ALL.find(x => x.pages.some(g => g[0] === to)); show(p ? p.id : 'home', to); return; }
    if (e.target.closest('[data-bvote]')) { flash(L('Voting is off in the read-only beta. Vote in the current program.', '읽기 전용 베타에서는 투표할 수 없습니다. 현재 프로그램에서 투표하세요.')); return; }
    const c = e.target.closest('[data-bcard]'); if (c) { show('pipe', 'bk'); try { window.__illuBkOpen && window.__illuBkOpen(c.dataset.bcard); } catch (er) {} }
  });

  /* ---------- the read-only note ---------- */
  let nt = 0;
  function flash(msg) { note.textContent = msg; note.hidden = false; clearTimeout(nt); nt = setTimeout(() => { note.hidden = true; }, 3600); }
  window.addEventListener('beta-blocked', () => flash(L('Not saved: the beta is read-only.', '저장되지 않음: 베타는 읽기 전용입니다.')));

  /* ---------- start when the program is ready, redraw when its data changes ---------- */
  let rt = 0;
  const later = () => { clearTimeout(rt); rt = setTimeout(() => { if (cur === 'home') drawHome(); drawSide(); drawTop(); }, 400); };
  try { window.__illuVoteOnChange && window.__illuVoteOnChange(later); } catch (e) {}
  (function wait(n) {
    if (!document.documentElement.classList.contains('shready') && n < 120) { setTimeout(() => wait(n + 1), 250); return; }
    show(cur, curPage);
    setInterval(later, 15000);
  })(0);
  window.__betaShow = show;
})();
