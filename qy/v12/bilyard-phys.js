// Bilyard fizikasi — server (Node) va Mini App (brauzer) uchun bitta fayl.
// Faqat + - * / va Math.sqrt ishlatiladi, shuning uchun natija har joyda bir xil chiqadi
// (server zarbani hisoblaydi, mijoz o'sha zarbani shu kod bilan qayta "o'ynab" ko'rsatadi).
(function (root) {
  const W = 2000, H = 1000, R = 27;
  const DT = 1 / 600; // bitta qadam (s)
  const MU1 = 900; // eski model (1): bitta doimiy ishqalanish
  // Yangi model (2): shar avval sirpanadi, keyin dumalaydi; to'qnashuvda faqat harakat uzatiladi,
  // aylanish o'zida qoladi. Zarba qaysi modelda hisoblangani oq shardagi ph belgisida yoziladi.
  const MUS = 2300; // sirpanish ishqalanishi
  const MUR = 280; // dumalash qarshiligi
  const MU = MUR * 1.96; // bot rejasi uchun: sirpanishdagi yo'qotish bilan birga
  const VMAX = 5000; // eng kuchli zarba tezligi
  const E_BALL = 0.95, E_RAIL = 0.78;
  const POCKETS = [
    { x: 0, y: 0, r: 2.1 * R }, { x: W / 2, y: -6, r: 1.75 * R }, { x: W, y: 0, r: 2.1 * R },
    { x: 0, y: H, r: 2.1 * R }, { x: W / 2, y: H + 6, r: 1.75 * R }, { x: W, y: H, r: 2.1 * R },
  ];
  const HEAD_X = W * 0.25, FOOT_X = W * 0.73;
  const MAX_STEPS = 600 * 25;

  function clone(balls) { return balls.map((b) => ({ n: b.n, x: b.x, y: b.y, vx: 0, vy: 0, in: !!b.in })); }

  // Simulyatsiya obyekti: step() har chaqiruvda DT ga suradi, tugasa true qaytaradi
  function createSim(balls, vx, vy) {
    const bs = clone(balls);
    const cue = bs.find((b) => b.n === 0);
    if (balls.find((b) => b.n === 0).ph === 2) return createSim2(bs, cue, vx, vy);
    cue.vx = vx; cue.vy = vy;
    const res = { first: -1, potted: [], rails: 0, railAfter: false, steps: 0 };
    let moving = true;
    function step() {
      if (!moving) return true;
      res.steps++;
      const n = bs.length;
      // harakat + ishqalanish
      for (let i = 0; i < n; i++) {
        const b = bs[i];
        if (b.in || (b.vx === 0 && b.vy === 0)) continue;
        b.x += b.vx * DT; b.y += b.vy * DT;
        const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        const ns = sp - MU1 * DT;
        if (ns <= 4) { b.vx = 0; b.vy = 0; } else { const k = ns / sp; b.vx *= k; b.vy *= k; }
      }
      // to'qnashuvlar
      for (let i = 0; i < n; i++) {
        const a = bs[i];
        if (a.in) continue;
        for (let j = i + 1; j < n; j++) {
          const b = bs[j];
          if (b.in) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 4 * R * R || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d, ny = dy / d;
          const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          const over = (2 * R - d) / 2;
          a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
          if (vn <= 0) continue;
          const J = vn * (1 + E_BALL) / 2;
          a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
          if (res.first === -1) { if (a.n === 0) res.first = b.n; else if (b.n === 0) res.first = a.n; }
        }
      }
      // tuynuklar va bortlar
      moving = false;
      for (let i = 0; i < n; i++) {
        const b = bs[i];
        if (b.in) continue;
        for (let p = 0; p < 6; p++) {
          const P = POCKETS[p];
          const dx = b.x - P.x, dy = b.y - P.y;
          if (dx * dx + dy * dy < P.r * P.r) { b.in = true; b.vx = 0; b.vy = 0; res.potted.push({ n: b.n, p }); break; }
        }
        if (b.in) continue;
        let hit = false;
        if (b.x < R) { b.x = R; if (b.vx < 0) b.vx = -b.vx * E_RAIL; b.vy *= 0.97; hit = true; }
        else if (b.x > W - R) { b.x = W - R; if (b.vx > 0) b.vx = -b.vx * E_RAIL; b.vy *= 0.97; hit = true; }
        if (b.y < R) { b.y = R; if (b.vy < 0) b.vy = -b.vy * E_RAIL; b.vx *= 0.97; hit = true; }
        else if (b.y > H - R) { b.y = H - R; if (b.vy > 0) b.vy = -b.vy * E_RAIL; b.vx *= 0.97; hit = true; }
        if (hit) { res.rails++; if (res.first !== -1) res.railAfter = true; }
        if (b.vx !== 0 || b.vy !== 0) moving = true;
      }
      if (res.steps >= MAX_STEPS) {
        for (const b of bs) { b.vx = 0; b.vy = 0; }
        moving = false;
      }
      return !moving;
    }
    return { balls: bs, res, step, done: () => !moving };
  }

  function createSim2(bs, cue, vx, vy) {
    for (const b of bs) { b.wx = 0; b.wy = 0; } // w: aylanishning stolga tegish nuqtasidagi tezligi
    cue.vx = vx; cue.vy = vy;
    const res = { first: -1, potted: [], rails: 0, railAfter: false, steps: 0 };
    const n = bs.length, SL = MUS * DT, RO = MUR * DT;
    let moving = true;
    // bortdan qaytish: qattiq urilsa ko'proq kuch yo'qoladi, aylanish qisman so'nadi
    const bounce = (v) => -v * (0.84 - 0.16 * Math.min(1, Math.abs(v) / 4000));
    function step() {
      if (!moving) return true;
      res.steps++;
      for (let i = 0; i < n; i++) {
        const b = bs[i];
        if (b.in || (b.vx === 0 && b.vy === 0 && b.wx === 0 && b.wy === 0)) continue;
        b.x += b.vx * DT; b.y += b.vy * DT;
        const sx = b.vx - b.wx, sy = b.vy - b.wy, sl = Math.sqrt(sx * sx + sy * sy);
        if (sl > 3.5 * SL) { // sirpanish
          const k = SL / sl;
          b.vx -= sx * k; b.vy -= sy * k; b.wx += sx * k * 2.5; b.wy += sy * k * 2.5;
        } else { // dumalash
          let x = b.vx - sx * 2 / 7, y = b.vy - sy * 2 / 7;
          const sp = Math.sqrt(x * x + y * y);
          if (sp <= 3) { x = 0; y = 0; } else { const k = (sp - RO) / sp; x *= k; y *= k; }
          b.vx = b.wx = x; b.vy = b.wy = y;
        }
      }
      for (let i = 0; i < n; i++) {
        const a = bs[i];
        if (a.in) continue;
        for (let j = i + 1; j < n; j++) {
          const b = bs[j];
          if (b.in) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 >= 4 * R * R || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (2 * R - d) / 2;
          a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
          const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (vn <= 0) continue;
          const J = vn * (vn < 40 ? 1 : 1.96) / 2; // juda sekin tegishda sakramaydi
          a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
          if (res.first === -1) { if (a.n === 0) res.first = b.n; else if (b.n === 0) res.first = a.n; }
        }
      }
      moving = false;
      for (let i = 0; i < n; i++) {
        const b = bs[i];
        if (b.in) continue;
        for (let p = 0; p < 6; p++) {
          const P = POCKETS[p], dx = b.x - P.x, dy = b.y - P.y;
          if (dx * dx + dy * dy < P.r * P.r) { b.in = true; b.vx = b.vy = b.wx = b.wy = 0; res.potted.push({ n: b.n, p }); break; }
        }
        if (b.in) continue;
        let hit = false;
        if ((b.x < R && b.vx < 0) || (b.x > W - R && b.vx > 0)) { b.vx = bounce(b.vx); b.wx *= 0.3; b.vy *= 0.96; b.wy *= 0.96; hit = true; }
        if ((b.y < R && b.vy < 0) || (b.y > H - R && b.vy > 0)) { b.vy = bounce(b.vy); b.wy *= 0.3; b.vx *= 0.96; b.wx *= 0.96; hit = true; }
        b.x = Math.min(W - R, Math.max(R, b.x)); b.y = Math.min(H - R, Math.max(R, b.y));
        if (hit) { res.rails++; if (res.first !== -1) res.railAfter = true; }
        if (b.vx !== 0 || b.vy !== 0 || b.wx !== 0 || b.wy !== 0) moving = true;
      }
      if (res.steps >= MAX_STEPS) { for (const b of bs) b.vx = b.vy = b.wx = b.wy = 0; moving = false; }
      return !moving;
    }
    return { balls: bs, res, step, done: () => !moving };
  }

  // Server hisobi har doim yangi modelda; belgi zarbaning boshlang'ich holatida mijozga boradi
  function simulate(balls, vx, vy) {
    balls.find((b) => b.n === 0).ph = 2;
    const s = createSim(balls, vx, vy);
    while (!s.step()) {}
    return { balls: s.balls.map((b) => ({ n: b.n, x: b.x, y: b.y, in: b.in })), ...s.res };
  }

  // Uchburchak (8 — o'rtada, orqa burchaklarda bitta to'liq va bitta yo'l-yo'l)
  function rack(rand = Math.random) {
    const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
    const sh = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    sh(solids); sh(stripes);
    const corner = rand() < 0.5;
    const order = [];
    // pozitsiyalar: qator k (0..4), i (0..k)
    const pos = [];
    for (let k = 0; k < 5; k++) for (let i = 0; i <= k; i++) pos.push([k, i]);
    const rest = sh([...solids.slice(1), ...stripes.slice(1)]);
    for (const [k, i] of pos) {
      if (k === 2 && i === 1) order.push(8);
      else if (k === 4 && i === 0) order.push(corner ? solids[0] : stripes[0]);
      else if (k === 4 && i === 4) order.push(corner ? stripes[0] : solids[0]);
      else order.push(rest.pop());
    }
    const gap = 0.6;
    const balls = [{ n: 0, x: HEAD_X - 60, y: H / 2, in: false }];
    pos.forEach(([k, i], idx) => {
      balls.push({ n: order[idx], x: FOOT_X + k * (2 * R + gap) * 0.8660254, y: H / 2 + (i - k / 2) * (2 * R + gap), in: false });
    });
    return balls;
  }

  // Oq sharni qo'yish mumkinmi
  function canPlace(balls, x, y, headOnly) {
    if (!(x >= R && x <= W - R && y >= R && y <= H - R)) return false;
    if (headOnly && x > HEAD_X) return false;
    for (const P of POCKETS) { const dx = x - P.x, dy = y - P.y; if (dx * dx + dy * dy < (P.r + R) * (P.r + R)) return false; }
    for (const b of balls) { if (b.in || b.n === 0) continue; const dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < 4 * R * R + 1) return false; }
    return true;
  }

  const P = { W, H, R, DT, MU, VMAX, POCKETS, HEAD_X, FOOT_X, createSim, simulate, rack, canPlace, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  else root.BilyardPhys = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);
