// "Quyosh" ko'rinishi (2026-12-22): har o'yin bitta rangda, 3D buyumlar, aylanma menyu.
// Eski fayllarga tegmaydi: mavjud tugmalarni bosadi, ustidan qy.css kiyintiradi, i/*.webp rasmlarini qo'yadi.
const BASE = new URL('.', import.meta.url).href;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tg = window.Telegram?.WebApp;
// classList har chaqiriqda kuzatuvchini uyg'otadi, shuning uchun faqat o'zgarsa yozamiz
const flag = (el, c, on) => { if (el.classList.contains(c) !== on) el.classList.toggle(c, on); };
const WIDE = matchMedia('(min-width:820px) and (min-height:460px)'); // kompyuter ko'rinishi (qy.css bilan bir xil shart)
const pic = (n) => `${BASE}i/${n}.webp`;

const G = [
  { id: 'chess', n: 'Shaxmat', a: "1 ga 1, do'st bilan", pig: '#b81f18', deep: '#560a07' },
  { id: 'shashka', n: 'Shashka', a: "Do'st yoki bot bilan", pig: '#e8a016', deep: '#4f2705', lit: 1 },
  { id: 'bilyard', n: 'Bilyard', a: "8 talik, do'st yoki bot bilan", pig: '#0d7a58', deep: '#033324' },
  { id: 'bura', n: 'Bura', a: "36 karta, 31 ochko yig'ing", pig: '#d8301b', deep: '#3a2f28' },
  { id: 'dengiz', n: 'Dengiz jangi', a: '8 kema, kim birinchi cho\'ktiradi', pig: '#1484ba', deep: '#063a57' },
  { id: 'xo', n: 'X-O', a: '3 ta bir qatorda', pig: '#1434c4', deep: '#2b2520', lit: 1 },
  { id: 'bunker', n: 'Bunker', a: '4–12 kishi, joy hammaga yetmaydi', pig: '#c94a08', deep: '#2b2a25' },
  { id: 'kp', n: "Ko'rpacha", a: "Yolg'iz o'yin, bo'laklarni joylang", pig: '#b3304f', deep: '#641831', lit: 1 },
  { id: 'shahar', n: 'Shaharcha', a: 'Hammaga bitta xarita: yer oling, shahar quring', pig: '#0b7f86', deep: '#06383b' },
];
const N = G.length;
const OWN = { kp: () => segBtn('kp')?.click(), shahar: () => city() }; // o'z ekrani bor o'yinlar: oraliq oynasiz ochiladi
const byId = (id) => G.findIndex((g) => g.id === id);
let cur = Math.max(0, byId(localStorage.getItem('qgame') || localStorage.getItem('game') || 'chess'));

// ---------------------------------------------------------------- uslub va ranglar
for (const [href, id] of [
  ['https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Onest:wght@400;500;600;700;800&display=swap', 'font'],
  [BASE + 'ic.css', 'ic'],
  [BASE + 'qy.css', 'css'],
]) {
  if ($(`link[data-qy="${id}"]`)) continue;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.dataset.qy = id; l.href = href;
  document.head.append(l);
}
document.body.classList.add('qy');

const PAGE = { rating: '#12308c', shop: '#a8660a', profile: '#075239', admin: '#2b2520', loading: '#560a07' };
const SCR = { game: 'chess', xo: 'xo', bura: 'bura', bunker: 'bunker', dengiz: 'dengiz', shashka: 'shashka', bilyard: 'bilyard' };
let head = '';
function paint(force) {
  const kp = $('#kp');
  const s = ($('.screen.active')?.id || 'screen-loading').slice(7);
  if ($('#sh')) { if (head !== 'sh') { head = 'sh'; try { tg?.setHeaderColor('#17110e'); tg?.setBackgroundColor('#06383b'); tg?.setBottomBarColor?.('#17110e'); } catch {} } return; }
  const g = kp && !kp.classList.contains('hidden') ? G[byId('kp')] : SCR[s] ? G[byId(SCR[s])] : s === 'home' ? G[cur] : null;
  const top = !g ? PAGE[s] || '#17110e' : s === 'home' && g.id !== 'kp' ? g.pig : g.id === 'kp' ? (kp && !kp.classList.contains('hidden') ? g.deep : g.pig) : g.deep;
  const bot = g ? g.deep : PAGE[s] || '#17110e';
  const st = document.body.style;
  st.setProperty('--deep', g ? g.deep : bot);
  st.setProperty('--pig', g ? g.pig : bot);
  st.setProperty('--onpig', g?.id === 'shashka' ? '#17110e' : '#f7ecd6');
  document.body.dataset.scr = s;
  flag(document.body, 'qlit', s === 'home' && !!g?.lit);
  flag(document.documentElement, 'qboard', !!document.documentElement.style.getPropertyValue('--sq-light')); // do'kondan olingan taxta rangi
  if (!force && head === top + bot) return;
  head = top + bot;
  try { tg?.setHeaderColor(top); tg?.setBackgroundColor(bot); tg?.setBottomBarColor?.(bot); } catch {}
}

// ---------------------------------------------------------------- belgilar o'rniga so'z va chizma ikonka
const WORD = [['❌⭕', 'X-O'], ['♟️', 'Shaxmat'], ['♟', 'Shaxmat'], ['🃏', 'Bura'], ['☢️', 'Bunker'], ['🚢', 'Dengiz'], ['⛀', 'Shashka'], ['🎱', 'Bilyard'], ['🧠', 'Viktorina'], ['🔤', "So'z"], ['⚪️', 'Shaxmat'], ['⚫️', 'Shaxmat']];
const EMO = /(?![♠♥♣♦♛✖★✂])\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*\uFE0F?/gu;
function plain(t) {
  const v = t.replace(/❌/g, 'X').replace(/⭕/g, 'O')
    .replace(/🪙\s*(\d+)/gu, '$1 tanga').replace(/🪙\s*(?=tanga)/giu, '').replace(/^🪙\s*/u, '').replace(/\n🪙\s*/gu, '\n').replace(/🪙/gu, 'tanga')
    .replace(/[🥇🥈🥉]/gu, (m) => ({ '🥇': 1, '🥈': 2, '🥉': 3 })[m]).replace(EMO, '');
  if (v === t) return t;
  return v.replace(/\(\s*\)/g, '').replace(/«\s+/g, '«').replace(/^ +/, /^\s/.test(t) ? ' ' : '').replace(/ {2,}/g, ' ').replace(/ :/g, ':').replace(/^· /, '');
}
const CLEAN = '.btn,.xo-p small,.bk-my small,.bk-cat-t,.bk-ab b,.sh-status,.dz-status,.bl-status,.xo-status,.sh-sub,.dz-sub,.bl-sub,.status-line,.watch-banner,.bu-banner,.bu-hint,.tl-label,.pr-name small,.sec-title,.page-head,.seg button,.lvl-seg button,.dz-label,.modal h3,.modal p,.modal li,.card h2,.card p,.card.earn,.empty,.coin-pill,.bk-st,.bk-hint,.bk-my em,.bk-votes,.bk-ab small,.bk-ab-used,.bk-c,.bk-fact,.bk-log,.bk-res-list,.bk-phasebar,.bk-cat-m,.chip,.rk,.shop-item small,.table-hint,.oc-sub,.tag,.rem,#me-sub,.adm-stats b,.elo-big,#toast,#kp-coins,#shop-coins,.bl-left small,.bu-seats,.code-box,.ny-line,.profile-ny';
// Tugma -> ikonka (qy/ic.css, Phosphor Icons). Ikonkani CSS ::before chizadi, shuning uchun ilova matnni yangilasa ham yo'qolmaydi.
const ICON = {
  menu: 'btn-home xo-home bk-home bu-home sh-home dz-home bl-home',
  gift: 'btn-invite xo-invite bk-invite bu-invite sh-invite dz-invite bl-invite btn-share xo-share bk-share bu-share sh-share dz-share bl-share',
  flip: 'btn-flip', wand: 'btn-x bu-x bk-ab-btn', draw: 'sh-draw', exit: 'bk-lobby-leave',
  flag: 'btn-resign xo-resign bk-leave bu-resign sh-resign dz-resign bl-resign',
  book: 'bk-rules-btn2 bu-rules-btn2 bk-rules-btn bu-rules-btn sh-rules-btn dz-rules-btn bl-rules-btn',
  link: 'btn-copy xo-copy bk-copy bu-copy sh-copy dz-copy bl-copy',
  users: 'btn-xo-friend btn-sh-friend btn-dz-friend btn-bl-friend', robot: 'btn-xo-bot btn-sh-bot btn-dz-bot btn-bl-bot',
  plus: 'btn-create btn-bura-create btn-bunker-create', enter: 'btn-join',
  again: 'btn-rematch xo-rematch bk-res-again bk-again bu-rematch sh-rematch dz-rematch bl-rematch',
  left: 'bl-l', right: 'bl-r', shuffle: 'dz-shuffle', check: 'dz-ready bk-ready', play: 'bk-start qgo', vote: 'bk-vote',
  bell: 'bu-claim', crown: 'bu-combo', cards: 'bu-play', bonus: 'shop-daily', target: 'bl-shoot',
  eye: 'watchers xo-watchers bk-watchers bu-watchers sh-watchers dz-watchers bl-watchers',
};
const LABEL = { menu: 'Menyu', gift: 'Taklif', flip: 'Aylantirish', wand: 'Yordam', book: 'Qoidalar', left: '', right: '' };
const DOCK = 'btn-home xo-home bk-home bk-lobby-leave bu-home sh-home dz-home bl-home'.split(' ');
function icons() {
  for (const [n, ids] of Object.entries(ICON)) for (const id of ids.split(' ')) {
    const b = document.getElementById(id);
    if (!b || b.dataset.ic) continue;
    b.dataset.ic = n;
    if (b.classList.contains('icon')) { // faqat belgi bo'lgan tugmalarga nom beramiz
      b.dataset.qy = n; b.textContent = LABEL[n];
      b.setAttribute('aria-label', { left: "Chapga burish", right: "O'ngga burish" }[n] || LABEL[n]);
    }
  }
  for (const id of DOCK) { const p = document.getElementById(id)?.parentElement; if (p) flag(p, 'qdock', true); }
}
// matn ichidagi belgilar -> ikonka
const EM = { '🔒': 'lock', '✂️': 'cut', '✂': 'cut', '🔍': 'find', '🎒': 'bag' };
function glyphs(root) {
  for (const el of $$('.go,.badge-big,.scis,.scb,.node,.cvt,#kp-cv-go,#kp-play span,#kp-win div', root)) for (const n of [...el.childNodes]) {
    const m = n.nodeType === 3 && n.nodeValue.match(/🔒|✂️?|🔍|🎒/u);
    if (!m) continue;
    const i = document.createElement('i'); i.className = 'qi'; i.style.setProperty('--m', `var(--i-${EM[m[0]]})`);
    n.nodeValue = n.nodeValue.replace(m[0], ' ').trimEnd(); el.insertBefore(i, n);
  }
}
function cleanText(el) {
  if (el.dataset?.qy) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const p = n.parentElement;
    if (p.closest('.me-name,.p-name,.badge-big,.season-card,[data-el=name],.bk-pn>b,.who b')) continue;
    let v = plain(n.nodeValue);
    if (p.closest('.xo-p small') && /^\s*· /.test(v) && p.firstChild === n) v = v.replace(/^\s*· /, '');
    if (p.closest('.coin-pill')) v = v.replace(' tanga', '');
    if (v !== n.nodeValue) n.nodeValue = v;
  }
}
function groupRow(el) { // "♟ 3 · 🃏 0" -> "Shaxmat 3"
  if (el.dataset.q === el.textContent) return;
  const parts = el.textContent.split(' · ').map((x) => {
    const w = WORD.find(([e]) => x.startsWith(e));
    if (!w) return x;
    const n = x.slice(w[0].length).trim();
    return n === '0' ? '' : `${w[1]} ${n}`;
  });
  el.textContent = parts.filter(Boolean).join(' · ');
  el.dataset.q = el.textContent;
}
function recentRow(el) {
  const t = el.textContent, w = WORD.find(([e]) => t.startsWith(e));
  if (w) el.textContent = `${w[1]} · ${t.slice(w[0].length).trim()}`;
}
function tidy(root) {
  $$('#rating-groups .row-main small').forEach(groupRow);
  $$('#pf-recent .row-main b').forEach(recentRow);
  if (root.matches?.(CLEAN)) cleanText(root);
  $$(CLEAN, root).forEach(cleanText);
  [root, ...$$('.xo-p>b,.p-name>span', root)].forEach((b) => { if (b.matches?.('.xo-p>b,.p-name>span') && / 🤖$/u.test(b.textContent)) b.textContent = b.textContent.slice(0, -3); });
  glyphs(root); badges(root.parentElement || root);
}

// ---------------------------------------------------------------- dengiz: kemalar rasmi
function ships(grid) {
  const C = [...grid.children];
  if (C.length !== 64 || grid.querySelector('.sp')) return;
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8 && /\b(ship|hit|sunk)\b/.test(C[r * 8 + c].className);
  const real = (r, c) => /\b(ship|sunk)\b/.test(C[r * 8 + c].className);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (!on(r, c) || on(r - 1, c) || on(r, c - 1)) continue;
    const cells = [[r, c]];
    const v = on(r + 1, c);
    for (let k = 1; v ? on(r + k, c) : on(r, c + k); k++) cells.push(v ? [r + k, c] : [r, c + k]);
    if (!cells.some(([y, x]) => real(y, x))) continue; // raqib kemasi hali cho'kmagan
    const n = Math.min(4, cells.length), u = document.createElement('u');
    u.className = 'sp';
    u.style.cssText = v
      ? `width:140%;height:${((n - 1) * 0.866 + 1.1) / 0.866 * 100}%;background-image:url(${pic('g_v' + n)})`
      : `width:${(n + 0.4) * 100}%;height:127%;background-image:url(${pic('g_h' + n)})`;
    C[r * 8 + c].append(u);
  }
}

// ---------------------------------------------------------------- bilyard: dumalaydigan sharlar
function billiard() {
  const B = window.BilyardPhys, D = window.__bilyard?._D, base = $('#bl-canvas');
  if (!B || !D || !base || $('#qy-bl')) return !!$('#qy-bl');
  let sim = null, hit = null, pull = 0, grab = null, sent = 0; // hit: zarba animatsiyasi, pull: kiy necha birlik orqada
  const PULL = 330, now = () => performance.now();
  import(BASE + 'bilyard-phys.js').then(() => {
    const N = window.BilyardPhys; if (!N || N === B) return;
    window.BilyardPhys = B; make = N.createSim;
  }).catch(() => {});
  let make = B.createSim;
  // Zarba qayta ko'rsatilganda: avval kiy uradi, keyin sharlar yuradi; har urilishning o'z ovozi bor
  B.createSim = (balls, vx, vy) => {
    const S = make(balls, vx, vy), real = S.res, c = balls.find((b) => !b.n), v = Math.hypot(vx, vy) || 1, own = now() - sent < 9000;
    const p0 = own ? Math.max(pull, 40) : 40 + Math.min(1, v / B.VMAX) * PULL, wait = own ? 0.08 : 0.62;
    hit = { x: c.x, y: c.y, dx: vx / v, dy: vy / v, p0, own, t: now(), wait: wait * 1000 }; sent = 0; pull = 0;
    const hold = Math.round(wait * 750), old = balls.find((b) => !b.n).ph !== 2, res = Object.create(real);
    let n = 0, due = 0, last = S.balls.map((b) => [b.vx, b.vy]), struck = false, pots = 0;
    Object.defineProperty(res, 'steps', { get: () => n });
    const step = () => {
      n++;
      if (n <= hold) return false;
      if (!struck) { struck = true; knock('cue', v / B.VMAX); }
      if (old) { const m = Math.max(...S.balls.map((b) => Math.abs(b.vx) + Math.abs(b.vy))); due += Math.max(0.5, Math.min(1, m / 450)); if (due < 1) return false; due--; }
      const done = S.step();
      for (let i = 0; i < last.length; i++) {
        const b = S.balls[i], l = last[i], d = Math.hypot(b.vx - l[0], b.vy - l[1]);
        if (d > 45 && !b.in) knock(b.x <= B.R || b.y <= B.R || b.x >= B.W - B.R || b.y >= B.H - B.R ? 'rail' : 'ball', d / 2600);
        l[0] = b.vx; l[1] = b.vy;
      }
      while (pots < real.potted.length) { const q = real.potted[pots++], b = S.balls.find((e) => e.n === q.n), P = B.POCKETS[q.p]; falls.push({ n: q.n, x: b.x, y: b.y, px: P.x, py: P.y, t: now() }); knock('pocket', 0.7); }
      return done;
    };
    return (sim = { balls: S.balls, res, step, done: S.done });
  };
  // ovozlar: suyak shar, rezina bort, charm uchli kiy, teri xalta
  let ac = null, quiet = 0, noise = null;
  const falls = [];
  function knock(kind, f) {
    const t = now(); if (kind !== 'pocket' && kind !== 'cue' && t - quiet < 16) return; quiet = t;
    f = Math.min(1, Math.max(0.03, f));
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const play = (freq, q, len, vol, at = 0) => {
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), T = ac.currentTime + at;
        s.buffer = noise; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q;
        g.gain.setValueAtTime(vol, T); g.gain.exponentialRampToValueAtTime(0.0008, T + len);
        s.connect(b).connect(g).connect(ac.destination); s.start(T); s.stop(T + len + 0.02);
      };
      const v = f ** 0.7;
      if (kind === 'ball') { play(2500 + 500 * f, 9, 0.05, 2.4 * v); play(5200, 5, 0.018, 0.7 * v); }
      else if (kind === 'rail') play(170, 2.2, 0.12, 1.6 * v);
      else if (kind === 'cue') { play(900, 3, 0.05, 1.8 * v); play(260, 2, 0.08, 1.2 * v); }
      else { play(240, 2, 0.16, 1.5); play(1300, 7, 0.05, 0.8, 0.09); play(1100, 7, 0.05, 0.5, 0.17); }
    } catch {}
  }
  const app = window.__app, say = app.sound;
  app.sound = (k) => { if (!scr.classList.contains('active')) say(k); };
  const cv = document.createElement('canvas');
  cv.id = 'qy-bl';
  base.insertAdjacentHTML('beforebegin', '<div class="qbg" data-g="bilyard"></div>');
  base.after(cv);
  const cx = cv.getContext('2d'), RAIL = 72, TX = [], rot = [], at = [];
  const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o; };
  const tilt = (a, b) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [cb, 0, sb, sa * sb, ca, -sa * cb, -ca * sb, sa, ca * cb]; };
  for (let n = 0; n < 16; n++) {
    rot[n] = n ? tilt(((n * 37) % 90) / 100 - 0.45, ((n * 53) % 90) / 100 - 0.45) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0, 128, 64);
      try { TX[n] = q.getImageData(0, 0, 128, 64).data; key = ''; } catch {}
    };
    im.src = pic('n' + n);
  }
  function roll(n, dx, dy) {
    const d = Math.hypot(dx, dy); if (d < 1e-3 || d > 90) return;
    const t = d / B.R, ax = -dy / d, ay = dx / d, c = Math.cos(t), s = Math.sin(t), k = 1 - c;
    rot[n] = mul([c + ax * ax * k, ax * ay * k, ay * s, ax * ay * k, c + ay * ay * k, -ax * s, -ay * s, ax * s, c], rot[n]);
  }
  const tmp = document.createElement('canvas'), q = tmp.getContext('2d', { willReadFrequently: true });
  function sphere(n, x, y, r, dpr) {
    const T = TX[n]; if (!T) return;
    const N = Math.ceil(r * 2 * dpr); if (tmp.width !== N) tmp.width = tmp.height = N;
    const I = q.createImageData(N, N), o = I.data, m = rot[n];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N * 2 - 1, v = 1 - (j + 0.5) / N * 2, d = u * u + v * v; if (d > 1) continue;
      const z = Math.sqrt(1 - d), X = m[0] * u + m[3] * v + m[6] * z, Y = m[1] * u + m[4] * v + m[7] * z, Z = m[2] * u + m[5] * v + m[8] * z;
      const tu = ((Math.atan2(X, Z) / 6.2832 + 1.25) % 1 * 128) | 0, tv = Math.min(63, (Math.acos(Math.max(-1, Math.min(1, Y))) / 3.1416 * 64) | 0), p = (tv * 128 + tu) * 4;
      const l = 0.42 + 0.72 * Math.max(0, -0.45 * u + 0.4 * v + 0.8 * z), s = Math.max(0, -0.42 * u + 0.42 * v + 0.8 * z) ** 60 * 235, k = (j * N + i) * 4;
      o[k] = T[p] * l + s; o[k + 1] = T[p + 1] * l + s; o[k + 2] = T[p + 2] * l + s; o[k + 3] = Math.min(1, (1 - Math.sqrt(d)) * N / 2) * 255;
    }
    q.putImageData(I, 0, 0); cx.drawImage(tmp, x - r, y - r, 2 * r, 2 * r);
  }
  let key = '';
  const wrap = $('.bl-wrap'), tab = document.createElement('div'), scr = $('#screen-bilyard');
  tab.id = 'qtable'; wrap.before(tab); tab.append(wrap, $('#bl-ctrl'));
  // stol o'lchami: telefonda yonlarida kuch va mo'ljal, kompyuterda butun balandlik
  let fitted = '', mine = 0;
  function size() {
    const W = scr.clientWidth, H = window.innerHeight, w = WIDE.matches;
    const top = (parseFloat(getComputedStyle(scr).paddingTop) || 10) - 10;
    const other = w ? 0 : [...scr.children].reduce((a, e) => a + (e === tab || e.classList.contains('qdock') ? 0 : e.offsetHeight), 0);
    const k = [W, H, other, top, w].join(); if (k === fitted && D.cw === mine) return; fitted = k;
    const ah = w ? H - 54 - top : Math.max(280, (tg?.viewportStableHeight || H) - other - top - 104), aw = w ? W - 720 : W - 144;
    D.s = Math.min(ah / (B.W + 2 * RAIL), aw / (B.H + 2 * RAIL));
    D.cw = mine = Math.round((B.H + 2 * RAIL) * D.s); D.ch = Math.round((B.W + 2 * RAIL) * D.s);
    base.style.width = D.cw + 'px'; base.style.height = D.ch + 'px';
    tab.style.setProperty('--ch', D.ch + 'px');
  }
  addEventListener('resize', () => { fitted = ''; });

  // Kiy: chapdagi tayoqni yoki stol ustidagi kiyning o'zini orqaga torting, qo'yib yuborsangiz uradi
  const rod = document.createElement('div');
  rod.id = 'qrod'; rod.innerHTML = '<i></i><b></b><span>Torting</span>'; $('.bl-power').after(rod);
  const mineNow = () => { const r = D.room; return r && r.you.player && r.phase === 'play' && r.turn === r.you.seat && !D.anim && !D.pending; };
  const cueXY = () => (D.room.inHand && D.cue) || (D.balls || []).find((b) => !b.n && !b.in);
  const pwr = (d) => (d < 0.05 ? 0 : Math.max(0.04, ((d - 0.05) / 0.95) ** 1.35));
  function setPull(f) {
    pull = f * PULL; const k = Math.round(pwr(f) * 100);
    rod.style.setProperty('--f', f); rod.dataset.k = k || ''; rod.classList.toggle('on', f > 0.05);
    if (grab && Math.floor(f * 10) !== grab.tick) { grab.tick = Math.floor(f * 10); app.haptic('light'); }
    if (k) $('#bl-pw').value = k;
  }
  const start = (e, move) => { e.preventDefault(); e.stopImmediatePropagation(); grab = { id: e.pointerId, x: e.clientX, y: e.clientY, move, f: 0, tick: 0 }; try { e.target.setPointerCapture(e.pointerId); } catch {} };
  rod.addEventListener('pointerdown', (e) => { if (mineNow()) { const L = rod.clientHeight * 0.6; start(e, (q) => (q.clientY - grab.y) / L); } });
  wrap.addEventListener('pointerdown', (e) => {
    if (e.target !== base || !mineNow() || grab) return;
    const c = cueXY(); if (!c) return;
    const o = base.getBoundingClientRect(), k = o.width / D.cw, bx = -Math.sin(D.aim), by = Math.cos(D.aim); // kiy yo'nalishi ekranda
    const X = (e.clientX - o.left) / k - (RAIL + c.y) * D.s, Y = (e.clientY - o.top) / k - (RAIL + B.W - c.x) * D.s, along = X * bx + Y * by, off = Math.abs(X * by - Y * bx);
    if (along < Math.max(B.R * D.s + 8, D.room.inHand ? B.R * D.s * 2.4 : 0) || along > 1000 * D.s || off > 17) return;
    start(e, (q) => ((q.clientX - grab.x) * bx + (q.clientY - grab.y) * by) / k / Math.min(130, PULL * D.s * 1.5));
  }, true);
  addEventListener('pointermove', (e) => { if (grab && e.pointerId === grab.id) { e.stopImmediatePropagation(); setPull(grab.f = Math.min(1, Math.max(0, grab.move(e)))); } }, true);
  const drop = (e, ok) => {
    if (!grab || e.pointerId !== grab.id) return;
    e.stopImmediatePropagation(); const f = grab.f; grab = null;
    rod.style.setProperty('--f', 0); rod.classList.remove('on'); rod.dataset.k = '';
    if (!ok || !pwr(f) || !mineNow()) { pull = 0; return; }
    const seq = D.seenSeq; sent = now(); $('#bl-shoot').click();
    if (!D.pending) { sent = 0; pull = 0; return; }
    try { localStorage.setItem('qrod', '1'); } catch {}
    const wait = setInterval(() => { if (D.pending) return; clearInterval(wait); if (D.seenSeq === seq) sent = pull = 0; }, 100);
  };
  addEventListener('pointerup', (e) => drop(e, true), true); addEventListener('pointercancel', (e) => drop(e, false), true);
  rod.classList.toggle('new', !localStorage.getItem('qrod'));
  $$('#bl-rules li').forEach((li) => { if (/URISH/.test(li.textContent)) li.innerHTML = "<b>Zarba:</b> chapdagi kiyni (yoki stoldagi kiyning o'zini) <b>orqaga torting va qo'yib yuboring</b>. Qancha ko'p tortsangiz, shuncha kuchli uradi. Fikringizdan qaytsangiz, joyiga suring."; });

  function draw() {
    requestAnimationFrame(draw);
    if (D.room && D.cw && scr.classList.contains('active')) size();
    if (!D.room || !D.cw || !$('#screen-bilyard').classList.contains('active')) return;
    const r = D.room, s = D.s, me = r.you.player && r.phase === 'play' && r.turn === r.you.seat && !D.anim;
    const placing = r.inHand && me && D.cue;
    let list = (D.anim && sim ? sim.balls : D.balls) || [];
    if (placing) list = list.map((b) => (b.n ? b : { n: 0, x: D.cue.x, y: D.cue.y }));
    const pw = 0, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const t = now(); if (hit && t - hit.t > hit.wait + 420) hit = null;
    while (falls.length && t - falls[0].t > 260) falls.shift();
    rod.classList.toggle('off', !mineNow());
    const k = [hit || falls.length ? t : 0, pull, sent && 1, D.cw, D.ch, me, placing && 1, D.aim, r.breakShot, TX.filter(Boolean).length, ...list.map((b) => (b.in ? 0 : b.x * 3 + b.y))].join();
    if (k === key) return;
    key = k;
    if (cv.width !== Math.round(D.cw * dpr) || cv.height !== Math.round(D.ch * dpr)) { cv.width = Math.round(D.cw * dpr); cv.height = Math.round(D.ch * dpr); cv.style.width = D.cw + 'px'; cv.style.height = D.ch + 'px'; }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, D.cw, D.ch);
    const P = (x, y) => [(RAIL + y) * s, (RAIL + B.W - x) * s], R = B.R * s;
    for (const b of list) { const a = at[b.n]; if (a && !b.in) roll(b.n, b.y - a[1], b.x - a[0]); at[b.n] = [b.x, b.y]; }
    if (r.breakShot && me) { const [x0, y0] = P(B.HEAD_X, 0), [x1] = P(B.HEAD_X, B.H); cx.strokeStyle = '#f7ecd666'; cx.lineWidth = 1.5; cx.setLineDash([6, 6]); cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y0); cx.stroke(); cx.setLineDash([]); }
    for (const b of list) if (!b.in) { const [x, y] = P(b.x, b.y); cx.fillStyle = '#0006'; cx.beginPath(); cx.ellipse(x + R * 0.75, y + R * 0.5, R * 1.15, R * 0.95, 0.5, 0, 7); cx.fill(); }
    const c = me && (placing ? D.cue : list.find((b) => !b.n && !b.in));
    if (c) aimLine(list, c, P, R, placing);
    for (const f of falls) { const u = Math.min(1, (t - f.t) / 240), e = u * u, [x, y] = P(f.x + (f.px - f.x) * Math.min(1, u * 1.6), f.y + (f.py - f.y) * Math.min(1, u * 1.6)); cx.save(); cx.globalAlpha = 1 - e; sphere(f.n, x, y, R * (1 - 0.45 * e), dpr); cx.restore(); }
    for (const b of list) if (!b.in) { const [x, y] = P(b.x, b.y); sphere(b.n, x, y, R, dpr); }
    if (hit) { // tortish, zarba, sharning ortidan bir oz borish, keyin chetga olish
      const u = t - hit.t, w0 = hit.wait, pull1 = hit.own ? 0 : w0 - 90;
      const back = u < pull1 ? hit.p0 * (1 - (1 - u / pull1) ** 2) : u < w0 ? hit.p0 * (1 - ((u - pull1) / (w0 - pull1)) ** 2) : -46 * Math.min(1, (u - w0) / 70);
      cueStick(hit, hit.dx, hit.dy, back, P, R, u < w0 + 160 ? 1 : Math.max(0, 1 - (u - w0 - 160) / 240));
    }
  }
  function legal(n) {
    const r = D.room, p = r.players[r.you.seat], g = p?.group;
    if (g && p.left && !p.left.length) return n === 8;
    if (g) return g === 'solid' ? n >= 1 && n <= 7 : n >= 9;
    return n !== 8 || r.breakShot;
  }
  function cueStick(c, dx, dy, back, P, R, alpha) {
    cx.save(); cx.globalAlpha = alpha;
    const o = B.R + 9 + back, A = P(c.x - dx * o, c.y - dy * o), Z = P(c.x - dx * (o + 950), c.y - dy * (o + 950)), sx = -dy, sy = -dx; // ekranda: x=y_stol, y=-x_stol
    const vx = Z[0] - A[0], vy = Z[1] - A[1], vl = Math.hypot(vx, vy) || 1, px = -vy / vl, py = vx / vl, w0 = R * 0.17, w1 = R * 0.42;
    const stick = (ox, oy, f) => { cx.fillStyle = f; cx.beginPath(); cx.moveTo(A[0] + px * w0 + ox, A[1] + py * w0 + oy); cx.lineTo(Z[0] + px * w1 + ox, Z[1] + py * w1 + oy); cx.lineTo(Z[0] - px * w1 + ox, Z[1] - py * w1 + oy); cx.lineTo(A[0] - px * w0 + ox, A[1] - py * w0 + oy); cx.fill(); };
    stick(8, 6, '#0005');
    const g = cx.createLinearGradient(...A, ...Z);
    [[0, '#2f6fd0'], [0.018, '#2f6fd0'], [0.02, '#f7ecd6'], [0.05, '#f7ecd6'], [0.052, '#e3b26a'], [0.58, '#d09a4e'], [0.585, '#f7ecd6'], [0.6, '#5a150d'], [1, '#2a0906']].forEach((x) => g.addColorStop(...x));
    stick(0, 0, g);
    cx.restore();
  }
  function aimLine(list, c, P, R, placing) {
    const dx = Math.cos(D.aim), dy = Math.sin(D.aim); let t = Infinity, hit = null;
    for (const b of list) { if (b.in || !b.n) continue; const fx = c.x - b.x, fy = c.y - b.y, Q = fx * dx + fy * dy, e = Q * Q - (fx * fx + fy * fy - 4 * B.R * B.R); if (e < 0) continue; const k = -Q - Math.sqrt(e); if (k > 0 && k < t) { t = k; hit = b; } }
    const wall = Math.min(dx > 0 ? (B.W - B.R - c.x) / dx : dx < 0 ? (B.R - c.x) / dx : Infinity, dy > 0 ? (B.H - B.R - c.y) / dy : dy < 0 ? (B.R - c.y) / dy : Infinity);
    if (wall < t) { t = wall; hit = null; }
    const gx = c.x + dx * t, gy = c.y + dy * t, [ax, ay] = P(c.x, c.y), [ex, ey] = P(gx, gy);
    const line = (a, b, col, w) => { cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(...a); cx.lineTo(...b); cx.stroke(); };
    cx.setLineDash([5, 5]); line([ax, ay], [ex, ey], '#f7ecd6', 1.6); cx.setLineDash([]);
    cx.beginPath(); cx.arc(ex, ey, R, 0, 7); cx.stroke();
    if (hit) {
      const nx = (hit.x - gx) / (2 * B.R), ny = (hit.y - gy) / (2 * B.R), cos = nx * dx + ny * dy, bad = !legal(hit.n), H = P(hit.x, hit.y), L = 200 + 240 * cos;
      line(H, P(hit.x + nx * L, hit.y + ny * L), bad ? '#ff5a4a' : '#ffd23e', 2.5);
      const tx = dx - cos * nx, ty = dy - cos * ny, M = 286 * Math.hypot(tx, ty);
      line([ex, ey], P(gx + tx * M, gy + ty * M), '#f7ecd699', 1.5);
      if (bad) { cx.strokeStyle = '#ff5a4a'; cx.lineWidth = 2; cx.beginPath(); cx.arc(H[0], H[1], R + 3, 0, 7); cx.stroke(); }
    }
    cueStick(c, dx, dy, pull, P, R, 1);
    if (placing) { const ok = B.canPlace(D.balls.filter((b) => b.n), D.cue.x, D.cue.y, D.room.breakShot); cx.strokeStyle = ok ? '#f7ecd6' : '#ff5a4a'; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(ax, ay, R * 1.7, 0, 7); cx.stroke(); cx.setLineDash([]); }
  }
  requestAnimationFrame(draw);
  return true;
}

// ---------------------------------------------------------------- bosh sahifa: aylanma menyu
const segBtn = (g) => (g === 'kp' ? $('#game-seg [data-kp]') : $(`#game-seg [data-game="${g}"]`));
let spinTo = () => {}, dragging = false;
function mark(i, press = true) {
  cur = i;
  const g = G[i], h = $('#qh'), kind = WIDE.matches ? 'w_' : 'h_';
  h.classList.toggle('lit', !!g.lit);
  $('#screen-home').classList.toggle('lit', !!g.lit);
  $$('#qreel img').forEach((im, j) => {
    im.classList.toggle('on', j === i);
    const u = pic(kind + G[j].id);
    if (im.src !== u && (j === i || Math.abs(j - i) === 1 || Math.abs(j - i) === N - 1)) im.src = u;
  });
  $('#qgo').setAttribute('aria-label', `${g.n}: o'ynash`);
  $('#qname').textContent = g.n; $('#qdesc').textContent = g.a;
  $$('#qdial b').forEach((b, j) => b.classList.toggle('on', j === i));
  if (press && !OWN[g.id]) segBtn(g.id)?.click();
  if (g.id === 'shahar') try { localStorage.setItem('qgame', 'shahar'); } catch {} else try { localStorage.removeItem('qgame'); } catch {}
  paint();
  if (!dragging) spinTo(i);
}
function sheet(on) {
  const g = G[cur];
  if (on && OWN[g.id]) { OWN[g.id](); return; }
  if (on) { $('#qs-t').textContent = g.n; $('#qs-a').textContent = g.a; $('#qsheet').scrollTop = 0; }
  document.body.classList.toggle('qopen', on);
}
// ---------------------------------------------------------------- Shaharcha: umumiy xarita (alohida papkada, faqat ochilganda yuklanadi)
const CITY = window.QY_CITY || new URL('../../shaharcha/v6/', import.meta.url).href;
let cityOn = false;
async function city() {
  if (cityOn) return; cityOn = true;
  const A = window.__app, root = document.createElement('div');
  root.id = 'sh'; document.body.append(root); root.innerHTML = '<p class="sh-wait">Xarita ochilmoqda</p>';
  let app, gone = false;
  const exit = () => { if (gone) return; gone = true; cityOn = false; try { app?.stop(); } catch {} root.remove(); $('#sh')?.remove(); try { tg?.BackButton?.offClick(exit); tg?.BackButton?.hide(); } catch {} head = ''; paint(true); };
  try { tg?.BackButton?.onClick(exit); tg?.BackButton?.show(); } catch {}
  paint();
  try {
    const css = (f) => new Promise((ok) => { if ($(`link[data-sh="${f}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.sh = f; l.href = CITY + f; l.onload = l.onerror = ok; document.head.append(l); });
    const js = () => new Promise((ok, no) => { if (window.ShaharCore) return ok(); const x = document.createElement('script'); x.src = CITY + 'core.js'; x.onload = ok; x.onerror = () => no(new Error('Yuklanmadi')); document.head.append(x); });
    const [m] = await Promise.all([js().then(() => import(CITY + 'app.js')), css('ic.css'), css('app.css')]);
    if (gone) return;
    const api = { clock: () => Date.now(), day: () => (Date.now() / 1200e3) % 1, view: (since) => A.api('/api/shahar/view', { since, v: 6 }), act: (name, args) => A.api('/api/shahar/act', { name, args }) };
    app = await m.mount(root, api, { onExit: exit });
    if (gone) { try { app.stop(); } catch {} }
  } catch (e) {
    console.error('shaharcha', e); if (gone) return;
    exit(); A.toast?.(e?.status ? e.message : "Shaharcha ochilmadi. Internetni tekshirib, qayta urinib ko'ring.");
  }
}
// kompyuterdagi Telegram oynasi tor ochiladi: bir bosishda butun ekranga
function fullscreen() {
  if (!tg?.requestFullscreen || !tg.isVersionAtLeast?.('8.0') || !/desktop|macos|web/.test(tg.platform || '')) return;
  const b = document.createElement('button');
  b.id = 'qfull'; b.type = 'button';
  const show = () => { b.dataset.ic = tg.isFullscreen ? 'less' : 'full'; b.textContent = tg.isFullscreen ? 'Kichraytirish' : 'Katta ekran'; };
  b.onclick = () => { try { localStorage.setItem('qfull', tg.isFullscreen ? '' : '1'); tg.isFullscreen ? tg.exitFullscreen() : tg.requestFullscreen(); } catch {} };
  tg.onEvent?.('fullscreenChanged', show); show();
  $('#qtop').append(b);
  try { if (localStorage.getItem('qfull') && !tg.isFullscreen) tg.requestFullscreen(); } catch {}
}
function home() {
  const scr = $('#screen-home');
  if ($('#qh')) return true;
  if (!scr || !$('[data-for-game="bilyard"]')) return false;
  const h = document.createElement('div');
  h.id = 'qh';
  h.innerHTML = `<div id="qreel">${G.map((g) => `<img alt="" draggable="false" data-g="${g.id}">`).join('')}</div>
    <div id="qtop"></div>
    <div id="qdeck"><div id="qdial"><div id="qdisc"></div>${G.map((g) => `<img src="${pic('i_' + g.id)}" alt="" draggable="false"><b>${g.n}</b>`).join('')}</div></div><p id="qdesc"></p><button id="qgo" class="btn primary">O'ynash</button><span id="qname" role="status"></span>`;
  scr.prepend(h);
  $('#qtop').append($('#me-card'), $('#btn-snow'));
  fullscreen();
  document.body.insertAdjacentHTML('beforeend', `<div id="qveil"></div><div id="qsheet" role="dialog" aria-labelledby="qs-t"><h2 id="qs-t"></h2><p id="qs-a"></p><div id="qs-b"></div></div>`);
  $('#qs-b').append(...$$('#screen-home [data-for-game]'), $('#join-code').closest('.card'));

  const d = $('#qdial'), disc = $('#qdisc'), im = $$('img', d), lb = $$('b', d), S = 180 / N;
  let a = -cur * S, t = a, raf = 0, R = 0, F = 1, cy = 0, dr = null; // F: g'ildirak burchagi -> ekrandagi burchak
  const draw = () => {
    const w = h.clientWidth || 390, H = h.clientHeight || 700, wide = WIDE.matches;
    if (wide) { // g'ildirakning yuqori yoyi: hamma o'yin bir qatorda
      R = Math.max(3200, w * 4); F = Math.min(170, (w - 150) / N) / (R * S * Math.PI / 180); cy = R - Math.min(180, H * 0.235);
      const im0 = Math.max(w, H * 16 / 9), ih = im0 * 9 / 16; // surat devoridagi yozuv ostiga tugma
      h.style.setProperty('--tx', Math.max(28, im0 * 0.091 - (im0 - w) * 0.35) + 'px');
      h.style.setProperty('--ty', (ih * ({ dengiz: 0.44, xo: 0.36 }[G[cur].id] || 0.345) - (ih - H) * 0.4) + 'px');
      h.style.setProperty('--fs', ih / 720);
    } else { R = Math.max(250, w * 0.7); F = 1; cy = R - (H < 640 ? 232 : 256); }
    const r0 = wide ? R - 72 : R * 0.79;
    disc.style.cssText = `width:${2 * R}px;height:${2 * R}px;left:${-R}px;top:${cy - R}px;transform:rotate(${a * F}deg)`;
    im.forEach((e, i) => {
      const q = (((i * S + a) % 180) + 270) % 180 - 90, r = q * F * Math.PI / 180, k = Math.max(0, 1 - Math.abs(q) / S), x = Math.sin(r) * r0, y = cy - Math.cos(r) * r0;
      e.style.transform = `translate(${x - 40}px,${y - 40 - k * (wide ? 16 : 6)}px) scale(${wide ? 0.95 + 0.4 * k : 0.86 + (H < 640 ? 0.5 : 0.66) * k}) rotate(${wide ? 0 : q * 0.35}deg)`;
      const o = Math.max(0, Math.min(1, wide ? 1 : (58 - Math.abs(q)) / 10));
      e.style.opacity = o; e.style.zIndex = k > 0.5 ? 2 : 1;
      lb[i].style.transform = `translate(${x}px,${y + 44}px) translateX(-50%)`; lb[i].style.opacity = o;
    });
  };
  const spin = () => { cancelAnimationFrame(raf); const f = () => { a += (t - a) * 0.2; if (Math.abs(t - a) < 0.05) a = t; draw(); if (a !== t) raf = requestAnimationFrame(f); }; f(); };
  spinTo = (i) => { let q = -i * S; while (q - a > 90) q -= 180; while (q - a < -90) q += 180; t = q; spin(); };
  const ang = (e) => { const q = d.getBoundingClientRect(); return Math.atan2(e.clientX - q.left, -(e.clientY - (q.top + cy))) * 180 / Math.PI / F; };
  disc.onpointerdown = (e) => { disc.setPointerCapture(e.pointerId); cancelAnimationFrame(raf); dr = { p: ang(e), s: ang(e), m: 0, k: Math.round(-a / S) }; };
  disc.onpointermove = (e) => {
    if (!dr) return;
    const n = ang(e); let q = n - dr.p; if (q > 180) q -= 360; if (q < -180) q += 360;
    dr.p = n; dr.m += Math.abs(q); a += q; draw();
    const k = Math.round(-a / S);
    if (k !== dr.k) { dr.k = k; try { tg?.HapticFeedback?.selectionChanged(); } catch {} }
  };
  disc.onpointerup = disc.onpointercancel = () => {
    if (!dr) return;
    let k = Math.round(-a / S); if (dr.m < 2) k += Math.round(dr.s / S);
    dr = null; t = -k * S; spin();
    const i = ((k % N) + N) % N;
    if (i !== cur) { dragging = true; mark(i); dragging = false; }
  };
  // suratni surish yoki bosish
  let p0 = null;
  const reel = $('#qreel');
  reel.onpointerdown = (e) => { p0 = [e.clientX, e.clientY]; reel.setPointerCapture(e.pointerId); };
  reel.onpointerup = (e) => {
    if (!p0) return;
    const dx = e.clientX - p0[0], dy = e.clientY - p0[1]; p0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) mark((cur - Math.sign(dx) + N) % N);
    else if (Math.hypot(dx, dy) < 8) sheet(true);
  };
  reel.onpointercancel = () => { p0 = null; };
  $('#qgo').onclick = () => sheet(true);
  $('#qveil').onclick = () => sheet(false);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') sheet(false);
    if (!scr.classList.contains('active') || document.body.classList.contains('qopen') || e.target.matches('input') || $('.modal:not(.hidden)')) return;
    if (e.key === 'ArrowRight') mark((cur + 1) % N); else if (e.key === 'ArrowLeft') mark((cur + N - 1) % N);
  });
  new ResizeObserver(draw).observe(h); // uslub kech yuklansa ham g'ildirak to'g'ri turadi
  addEventListener('resize', draw);
  WIDE.addEventListener?.('change', () => mark(cur, false));
  draw();
  mark(cur, false);
  return true;
}

// ---------------------------------------------------------------- sahifalar, taxtalar
const RK = [['Piyoda', 0, 'wP'], ['Ot', 1200, 'wN'], ['Fil', 1400, 'wB'], ['Rux', 1600, 'wR'], ['Farzin', 1800, 'wQ'], ['Shoh', 2000, 'wK']];
function ladder() {
  const elo = Number($('#pf-elo').textContent) || 0, box = $('#qlad');
  if (!box || box.dataset.e === String(elo)) return;
  box.dataset.e = elo;
  const r = RK.findLastIndex ? RK.findLastIndex((x) => elo >= x[1]) : RK.filter((x) => elo >= x[1]).length - 1, nx = RK[r + 1];
  box.innerHTML = `<h3>Daraja: ${RK[r][0]}</h3><p>${nx ? `${nx[0]} bo'lishga ${nx[1] - elo} ELO qoldi` : 'Eng yuqori daraja'}</p><div class="lad">${RK.map((x, i) => `<div class="${i <= r ? 'ok' : ''} ${i === r ? 'now' : ''}"><img src="${pic('p_' + x[2])}" alt="">${x[0]}<small>${x[1] || 'boshi'}</small></div>`).join('')}</div>`;
}
// ---------------------------------------------------------------- profil
// Asl elementlar yashirin turadi, bu yerda ulardan o'qib qayta chizamiz. PROF: egasi tanlagan ko'rinish (2, zinapoya).
const PROF = '2';
function profile() {
  const scr = $('#screen-profile'); if (!PROF || $('#qprof')) return;
  scr.classList.add('qp');
  const el = document.createElement('div'); el.id = 'qprof'; el.className = 'v' + PROF; scr.prepend(el);
  const T = (id) => $(id).textContent.trim(), H = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  let sig = '', all = false;
  const draw = () => {
    const elo = +T('#pf-elo') || 0, n = +T('#pf-games') || 0, w = +T('#pf-wins') || 0, l = +T('#pf-losses') || 0, d = +T('#pf-draws') || 0;
    const rows = $$('#pf-recent .row').map((r) => ({ k: r.querySelector('.res').classList.contains('win') ? 'w' : r.querySelector('.res').classList.contains('loss') ? 'l' : 'd', t: plain(r.querySelector('.row-main b').textContent), s: r.querySelector('.row-main small').textContent, at: r.lastElementChild.textContent }));
    const av = $('#pf-avatar'), k = [elo, n, w, l, d, T('#pf-name'), $('#pf-name').innerHTML, T('#pf-rank'), T('#pf-best'), av.className, av.style.backgroundImage, av.textContent, all, JSON.stringify(rows)].join('|');
    if (k === sig) return; sig = k;
    const few = WIDE.matches ? 7 : 3;
    let r = 0; RK.forEach((x, i) => { if (elo >= x[1]) r = i; });
    const nx = RK[r + 1];
    const pct = n ? Math.round((w / n) * 100) : 0, left = nx ? `${nx[0]} bo'lishga ${nx[1] - elo} ELO qoldi` : 'Eng yuqori daraja';
    const face = `<span class="${H(av.className.replace(' xl', ''))} pv-av" style="${H(av.getAttribute('style') || '')}">${H(av.textContent)}</span>`;
    const who = `<div class="pv-who">${face}<div><h2>${$('#pf-name').innerHTML}</h2><small>${H(T('#pf-user')) || RK[r][0]}</small></div></div>`;
    const N = (v, t) => `<div><b>${v}</b><small>${t}</small></div>`;
    const wld = `<div class="pv-wld"><div class="bar">${n ? `<i style="flex:${w}"></i><i style="flex:${d}"></i><i style="flex:${l}"></i>` : ''}</div><p><span><b>${w}</b> g'alaba</span><span><b>${d}</b> durang</span><span><b>${l}</b> mag'lubiyat</span></p></div>`;
    const R = { w: "G'alaba", l: "Mag'lub", d: 'Durang' };
    const list = rows.length ? `<div class="pv-list">${rows.slice(0, all ? 15 : few).map((x) => `<div class="${x.k}"><i></i><b>${H(x.t)}</b><small>${R[x.k]}</small><em>${H(x.at.split(' ')[0])}</em></div>`).join('')}${rows.length > few ? `<button type="button" class="pv-all">${all ? 'Yopish' : `Yana ${rows.length - few} ta o'yin`}</button>` : ''}</div>` : `<p class="pv-none">Hali o'yin yo'q. Birinchi o'yiningizni boshlang!</p>`;
    const V = {
      2: () => `<div class="pv-hero">${who}<div class="pv-stairs">${RK.map((x, i) => `<div class="${i < r ? 'ok' : i === r ? 'now' : ''}" style="--i:${i}"><img src="${pic('p_' + x[2])}" alt=""><p><b>${x[0]}</b>${x[1] || ''}</p></div>`).join('')}</div></div><div class="pv-body"><div class="pv-line"><b>${elo}</b><p>ELO<br>${left}</p></div><div class="pv-nums">${N(T('#pf-rank'), "o'rin")}${N(T('#pf-best'), 'rekord')}${N(n, "o'yin")}${N(pct + '%', "g'alaba")}</div>${wld}${list}</div>`,
    };
    el.innerHTML = V[PROF]();
    const more = el.querySelector('.pv-all'); if (more) more.onclick = () => { all = !all; draw(); };
  };
  const src = $('.profile-hero'); for (const e of [src, $('.stats-grid'), $('#pf-recent')]) new MutationObserver(draw).observe(e, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] });
  draw();
}
// ---------------------------------------------------------------- do'kon: kiyib ko'rish xonasi
// Eski ro'yxat (#shop-list) yashirin turadi: undan o'qiymiz va xaridni o'shaning tugmasiga topshiramiz.
const WEAR = {
  frame: { t: 'Ramka', a: "Rasmingiz atrofida turadi", c: '#1a3fb0', d: '#0a1a52', none: 'Ramkasiz' },
  badge: { t: 'Nishon', a: "Ismingiz yonida turadi", c: '#b3264e', d: '#4e0c20', none: 'Nishonsiz' },
  board: { t: 'Taxta', a: "Shaxmat taxtangiz rangi", c: '#0d7468', d: '#04332d', none: 'Oddiy taxta' },
  cardback: { t: 'Karta', a: "Burada kartalaringiz orqasi", c: '#d9930f', d: '#4f2f05', none: 'Oddiy karta', lit: 1 },
  hint: { t: 'Maslahat', a: "So'z top o'yinida bosh va oxirgi harfni faqat sizga aytadi", c: '#1479ad', d: '#06364f' },
};
const BADGE = { '🌙': 'b_moon', '⚡': 'b_bolt', '🔥': 'b_fire', '🦁': 'b_lion', '💎': 'b_diamond', '👑': 'b_crown' };
const BACK = { c_blue: 'c_back_blue', c_green: 'c_back_green', c_gold: 'c_back_gold', '': 'c_back' };
function badges(root) { // ism yonidagi belgi -> do'kondagi buyumning o'zi
  for (const el of $$('#me-name,#pf-name,.p-name>span,[data-el=name],.xo-p>b,.row-main>b,.bk-pn>b,.who b,.qs-tag', root)) for (const n of [...el.childNodes]) {
    const m = n.nodeType === 3 && n.nodeValue.match(/ (🌙|⚡|🔥|🦁|💎|👑)(?=$| \()/u);
    if (!m) continue;
    const rest = n.splitText(m.index), i = document.createElement('i');
    i.className = 'qb'; i.style.backgroundImage = `url(${pic('s_' + BADGE[m[1]])})`; i.setAttribute('role', 'img'); i.setAttribute('aria-label', 'nishon');
    rest.nodeValue = rest.nodeValue.slice(m[0].length); el.insertBefore(i, rest);
  }
}
function shop() {
  const list = $('#shop-list'), daily = $('#shop-daily'), scr = $('#screen-shop');
  if (!list || $('#qshop')) return;
  const el = document.createElement('div'); el.id = 'qshop';
  el.innerHTML = `<div id="qs-top"><h1>Do'kon</h1><button type="button" id="qs-day"></button><b id="qs-coin"></b></div>
    <div id="qs-cat" role="tablist">${Object.entries(WEAR).map(([k, v]) => `<button type="button" role="tab" data-k="${k}">${v.t}</button>`).join('')}</div>
    <div id="qs-stage"><div id="qs-obj"></div><button type="button" id="qs-prev" aria-label="Oldingi"></button><button type="button" id="qs-next" aria-label="Keyingi"></button></div>
    <div id="qs-low"><h2 id="qs-n"></h2><p id="qs-d"></p><div id="qs-rail"></div><button type="button" id="qs-go" class="btn primary"></button></div>
    <details id="qs-earn"><summary>Tanga qanday yig'iladi?</summary><ul><li><b>+25</b> har kungi bonus</li><li><b>+20</b> g'alaba</li><li><b>+10</b> durang</li><li><b>+5</b> o'yin uchun, viktorinada to'g'ri javob yoki X-O da botni yengish</li></ul></details>`;
  scr.prepend(el);
  let kind = 'frame', at = {}, items = {}, coins = 0, bag = '0';
  const read = () => {
    items = {};
    for (const e of $$('.shop-item[data-type]', list)) {
      const k = e.dataset.type, id = e.dataset.id, w = e.querySelector('small').textContent;
      (items[k] ||= []).push({ e, id, n: id ? e.querySelector('b').textContent : WEAR[k].none, on: e.classList.contains('on'), own: !id || (k !== 'hint' && e.classList.contains('own')) || e.classList.contains('on'), price: +(w.match(/\d+/) || [0])[0], ico: e.querySelector('.badge-big')?.textContent.trim() });
    }
    coins = parseInt($('#shop-coins').textContent, 10) || 0;
    bag = (list.querySelector('.hint-info b')?.textContent.match(/\d+/) || ['0'])[0];
  };
  const art = (k, it, big) => {
    if (k === 'frame') return `<span class="qs-av avatar${it.id ? ' fr-' + it.id : ''}"></span>`;
    if (k === 'badge') return it.id ? `<img src="${pic('s_' + it.id)}" alt="">` : big ? '' : '<i class="qs-no"></i>';
    if (k === 'board') return `<img src="${pic('s_' + (it.id || 't_plain'))}" alt="">`;
    if (k === 'cardback') return `<span class="qs-fan">${`<i style="background-image:url(${pic(BACK[it.id])})"></i>`.repeat(big ? 5 : 1)}</span>`;
    return `<img src="${pic('s_h_word')}" alt="">`;
  };
  const face = (root) => { const me = $('#me-avatar'); for (const a of $$('.qs-av', root)) { a.style.backgroundImage = me.style.backgroundImage; a.textContent = me.textContent.trim(); } };
  const pick = () => { const L = items[kind] || []; let i = at[kind]; if (i == null) i = Math.max(0, L.findIndex((x) => x.on)); return Math.min(i, L.length - 1); };
  function draw() {
    const L = items[kind]; if (!L?.length) return;
    const i = pick(), it = L[i], w = WEAR[kind], name = $('#me-name').textContent.trim();
    el.dataset.k = kind; el.classList.toggle('lit', !!w.lit); scr.style.setProperty('--c', w.c); scr.style.setProperty('--d2', w.d);
    $('#qs-coin').textContent = coins;
    const day = $('#qs-day'); day.hidden = daily.disabled; day.textContent = `+${(daily.textContent.match(/\d+/) || [25])[0]} olish`;
    $$('#qs-cat button').forEach((b) => { b.classList.toggle('on', b.dataset.k === kind); b.setAttribute('aria-selected', b.dataset.k === kind); b.hidden = !items[b.dataset.k]; });
    const o = $('#qs-obj'), sig = kind + it.id + name;
    if (o.dataset.s !== sig) {
      o.dataset.s = sig; o.innerHTML = art(kind, it, 1);
      if (kind === 'badge') { const t = document.createElement('span'); t.className = 'qs-tag'; t.textContent = name.replace(/ (🌙|⚡|🔥|🦁|💎|👑)$/u, '') + (it.id ? ' ' + it.ico : ''); o.append(t); badges(o); }
      face(o);
      if (!matchMedia('(prefers-reduced-motion:reduce)').matches) o.animate([{ transform: 'translateY(14px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    }
    $('#qs-n').textContent = it.n; $('#qs-d').textContent = w.a + (kind === 'hint' ? `. Sizda ${bag} ta bor` : '');
    const r = $('#qs-rail'); r.hidden = L.length < 2;
    r.innerHTML = L.map((x, j) => `<button type="button" data-i="${j}" class="${j === i ? 'on' : ''}${x.on ? ' worn' : ''}" aria-label="${x.n}"><span>${art(kind, x)}</span><small>${x.on ? 'Kiyilgan' : x.own ? 'Sizniki' : x.price}</small></button>`).join('');
    face(r);
    const b = $$('button', r)[i]; if (b) r.scrollLeft = b.offsetLeft - r.offsetLeft - r.clientWidth / 2 + b.clientWidth / 2;
    const go = $('#qs-go'), lack = it.price - coins;
    go.disabled = it.on; go.classList.toggle('poor', !it.own && lack > 0);
    go.textContent = it.on ? 'Hozir shu kiyilgan' : it.own ? (it.id ? 'Kiyish' : 'Shunisini tanlash') : lack > 0 ? `${it.price} tanga. Yana ${lack} ta kerak` : `${it.price} tangaga olish`;
  }
  const step = (d) => { const L = items[kind] || []; if (L.length < 2) return; at[kind] = (pick() + d + L.length) % L.length; window.__app.haptic?.('light'); draw(); };
  $('#qs-cat').onclick = (e) => { const b = e.target.closest('button'); if (b) { kind = b.dataset.k; draw(); } };
  $('#qs-rail').onclick = (e) => { const b = e.target.closest('button'); if (b) { at[kind] = +b.dataset.i; draw(); } };
  $('#qs-prev').onclick = () => step(-1); $('#qs-next').onclick = () => step(1);
  $('#qs-go').onclick = () => items[kind]?.[pick()]?.e.click();
  $('#qs-day').onclick = () => daily.click();
  let x0 = null; const st = $('#qs-stage');
  st.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); addEventListener('pointerup', (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) step(d < 0 ? 1 : -1); });
  addEventListener('keydown', (e) => { if (scr.classList.contains('active') && /^Arrow(Left|Right)$/.test(e.key)) step(e.key === 'ArrowLeft' ? -1 : 1); });
  const again = () => { read(); draw(); };
  new MutationObserver(again).observe(list, { childList: true }); new MutationObserver(again).observe(daily, { attributes: true, attributeFilter: ['disabled'] });
  new MutationObserver(again).observe($('#shop-coins'), { childList: true });
  read(); draw();
}
function pages() {
  if ($('.qfig')) return;
  const fig = (scr, img, oy) => $(scr).insertAdjacentHTML('afterbegin', `<div class="qfig" style="background-image:url(${pic(img)});background-position:50% ${oy}"></div>`);
  fig('#screen-rating', 'p_podium', '52%'); fig('#screen-profile', 'p_prof', '45%');
  $('.profile-hero').insertAdjacentHTML('afterend', '<div id="qlad"></div>');
  $('#pf-recent').insertAdjacentHTML('afterend', '<p class="qcredit">Shaxmat donalari: "A Beautiful Game" (ASWF, CC BY 4.0). Materiallar: Poly Haven (CC0). Kartalar: Vector Playing Cards (ochiq mulk). Shaharcha: KayKit (CC0), three.js (MIT). Ikonkalar: Phosphor Icons (MIT). Sher belgisi: Lorc, game-icons.net (CC BY 3.0).</p>');
  const ny = $('.ny-line'); if (ny) { ny.classList.add('profile-ny'); $('.profile-hero').append(ny); }
  const side = document.createElement('div'); side.id = 'bk-side'; // kompyuterda o'ng ustun
  $('#bk-game').prepend(side); side.append($('#bk-game .bk-cat'), $('#bk-mine-wrap'));
  $('#board').insertAdjacentHTML('beforebegin', '<div class="qbg" data-g="chess"></div>');
  $('#xo-board').insertAdjacentHTML('beforebegin', '<div class="qbg" data-g="xo"></div>');
  $('#sh-board').insertAdjacentHTML('beforebegin', '<div class="qbg" data-g="shashka"></div>');
  $('#dz-big').insertAdjacentHTML('beforebegin', '<div class="qbg" data-g="dengiz"></div>');
  for (const [k, n] of [['home', 'game'], ['rating', 'cup'], ['shop', 'shop'], ['profile', 'user'], ['admin', 'gear']]) {
    const t = $(`#tabbar [data-go="${k}"]`); if (!t) continue;
    t.firstElementChild.textContent = ''; t.firstElementChild.dataset.ic = n;
    if (k === 'home') t.lastChild.textContent = "O'yinlar";
  }
  $$('.loader-wrap .logo-mark, .pulse-ring').forEach((e) => { e.innerHTML = `<img src="${pic('i_chess')}" alt="">`; });
  // baland donaning boshi bosilsa ham dona tanlansin
  $('#board').addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    const el = e.target.closest('.sq');
    if (!el || el.classList.contains('hint') || el.querySelector('.pc')) return;
    const below = el.parentNode.children[[...el.parentNode.children].indexOf(el) + 8], pc = below?.querySelector('.pc');
    const mine = $('#board').dataset.orient;
    if (pc && pc.classList.contains(mine + pc.className.match(/[wb]([KQRB])/)?.[1])) { e.stopPropagation(); below.click(); }
  }, true);
}
function results() {
  for (const id of ['result', 'xo-result', 'bu-result', 'sh-result', 'dz-result', 'bl-result', 'bk-result']) {
    const m = document.getElementById(id); if (!m) continue;
    const t = m.querySelector('h2')?.textContent || '', lose = /Mag'lub|tashqarida/.test(t);
    flag(m, 'qres', true); flag(m, 'lose', lose);
  }
}

function sweep(list) {
  const S = new Set();
  for (const m of list) {
    const n = m.target.nodeType === 3 ? m.target.parentElement : m.target;
    if (n?.closest('#sh')) continue; // Shaharcha o'zini o'zi chizadi
    if (n?.isConnected) S.add(n.closest(CLEAN) || n);
  }
  if (!S.size) return;
  icons();
  S.forEach(tidy);
  for (const id of ['dz-big', 'dz-small']) { const g = document.getElementById(id); if (g) ships(g); }
  ladder(); results(); paint();
  if (!$('#screen-home').classList.contains('active')) flag(document.body, 'qopen', false);
}

function start() {
  let n = 0;
  const go = () => {
    if (!home()) { if (++n < 200) setTimeout(go, 50); return; }
    pages(); shop(); profile(); billiard(); icons(); tidy(document.body); paint(true);
    new MutationObserver(sweep).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    document.body.classList.add('qready');
    [600, 1800, 4000].forEach((t) => setTimeout(() => paint(true), t));
    const want = new URLSearchParams(location.search).get('game'); // botdagi tugmalar: ?game=shashka
    if (want && byId(want) >= 0) {
      let k = 0;
      const w = setInterval(() => {
        if ($('#screen-home').classList.contains('active') && (want === 'shahar' || segBtn(want))) { clearInterval(w); mark(byId(want)); sheet(true); } else if (++k > 60) clearInterval(w);
      }, 200);
    }
  };
  go();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
