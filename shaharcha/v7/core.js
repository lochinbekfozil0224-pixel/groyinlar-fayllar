// Shaharcha: o'yin qoidalari. Bitta fayl serverda ham (require), brauzerdagi sinov versiyasida ham (<script>) ishlaydi.
// Vaqt doim tashqaridan `now` (ms) bo'lib keladi, shuning uchun sinovda tezlashtirsa bo'ladi.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.ShaharCore = make();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MIN = 60e3, HOUR = 3600e3, OFFLINE = 8 * HOUR, HERE = 45e3, DAY = 24 * HOUR; // HERE: shuncha vaqt ichida so'rov kelgan bo'lsa o'yinchi ichkarida

  // ------------------------------------------------------------ xarita geometriyasi
  // Olti burchak, o'qlar: q -> +x, r -> pastga-o'ngga. Yo'nalishlar soat miliga teskari: 0 = sharq.
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const dist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
  const PLOT = [[0, 0]]; // 19 katak: markaz, 1-halqa, 2-halqa
  for (let R = 1; R <= 2; R++) { let q = -R, r = R; for (let d = 0; d < 6; d++) for (let i = 0; i < R; i++) { PLOT.push([q, r]); q += DIRS[d][0]; r += DIRS[d][1]; } }
  const pIdx = {}; PLOT.forEach(([q, r], i) => { pIdx[q + ',' + r] = i; });
  const NEAR = PLOT.map(([q, r]) => DIRS.map(([a, b]) => pIdx[(q + a) + ',' + (r + b)]).filter((x) => x !== undefined));
  // Yangi yer sotib olinsa kataklar davom etadi: 0..18 birinchi yer, 19..37 ikkinchi, 38..56 uchinchi
  const near = (i) => NEAR[i % 19].map((j) => j + i - i % 19);
  // Yer uchastkalari katta olti burchak panjarada, orasida bir katakli ko'cha
  const CB = [[6, -3], [3, -6]]; // CB: qo'shni uchastkalar markazlari orasidagi masofa
  const cellQR = (a, b) => [a * 6 + b * 3, -a * 3 + b * 3];
  const CD = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const cells = [[0, 0]];
  const cellAt = (i) => { while (cells.length <= i) { const R = Math.round((Math.sqrt(12 * cells.length - 3) + 3) / 6 + 0.499); let a = -R, b = R; for (let d = 0; d < 6; d++) for (let k = 0; k < R; k++) { cells.push([a, b]); a += CD[d][0]; b += CD[d][1]; } } return cells[i]; };
  const ringEnd = (n) => { let R = 0; while (3 * R * (R + 1) + 1 < n) R++; return 3 * R * (R + 1) + 1; };
  // 0 = markaziy maydon; ba'zi uchastkalar tabiat (tog', ko'l)
  const cellKind = (i) => (i === 0 ? 'plaza' : i % 9 === 5 ? 'lake' : i % 9 === 8 ? 'mount' : 'plot');

  // ------------------------------------------------------------ binolar
  // c: so'm, w: yog'och, s: tosh, t: qurilish soniyasi, L: qaysi darajada ochiladi, j: ishchi o'rni
  const B = {
    uy: { n: 'Uy', c: 50, w: 18, s: 0, t: 12, L: 1, j: 0, cap: [4, 9, 16], d: 'Aholi yashaydi. Aholi soliq to’laydi va ishchi bo’ladi.' },
    dala: { n: 'Dala', c: 40, w: 8, s: 0, t: 10, L: 1, j: 2, d: 'Non beradi. Tegirmon yonida ko’proq.' },
    yogoch: { n: 'Yog’ochxona', c: 80, w: 12, s: 0, t: 20, L: 1, j: 3, d: 'Ishchilar o’zi yog’och tayyorlaydi. Yonida o’rmon bo’lsa tezroq.' },
    quduq: { n: 'Quduq', c: 60, w: 0, s: 10, t: 20, L: 1, j: 0, d: 'Suv beradi. Uylar yonida aholini xursand ham qiladi.' },
    bozor: { n: 'Bozor', c: 220, w: 40, s: 20, t: 60, L: 2, j: 2, d: 'Pul keltiradi. Har yondosh uy savdoni oshiradi.' },
    qovoq: { n: 'Qovoqxona', c: 350, w: 60, s: 30, t: 120, L: 2, j: 2, x: 1, d: 'Noqonuniy joy. Choyxonadan ancha ko’p pul beradi, lekin mirshab bosib qolishi mumkin.' },
    karyer: { n: 'Tosh koni', c: 180, w: 40, s: 0, t: 60, L: 2, j: 3, d: 'Tosh qazadi. Qoya yonida tezroq.' },
    tegirmon: { n: 'Tegirmon', c: 260, w: 50, s: 25, t: 90, L: 3, j: 1, d: 'Yonidagi dalalar 50% ko’p non beradi.' },
    choyxona: { n: 'Choyxona', c: 420, w: 70, s: 40, t: 180, L: 3, j: 2, d: 'Pul ham, xursandchilik ham beradi.' },
    temirchi: { n: 'Temirchi', c: 500, w: 60, s: 70, t: 240, L: 3, j: 2, d: 'Hamma ishchilar 12% tez ishlaydi.' },
    kazarma: { n: 'Kazarma', c: 600, w: 80, s: 80, t: 240, L: 3, j: 0, x: 1, d: 'Askarlar shu yerda yashaydi. Har daraja 8 ta askarga joy beradi.' },
    mirshab: { n: 'Mirshabxona', c: 700, w: 60, s: 110, t: 300, L: 4, j: 2, d: 'Jarima ishlarida maslahat beradi, o’g’rini ushlaydi.' },
    minora: { n: 'Minora', c: 600, w: 40, s: 140, t: 300, L: 4, j: 0, d: 'Kayfiyatni oshiradi va hujumdan himoya qiladi.' },
    kazino: { n: 'Kazino', c: 1800, w: 150, s: 200, t: 900, L: 4, j: 3, x: 1, d: 'Boshqalar kelib shahar puliga o’ynaydi. Har tikilgan puldan 4% sizga.' },
    ferma: { n: 'Molxona', c: 300, w: 80, s: 30, t: 120, L: 2, j: 2, x: 1, d: 'Qo’y, sigir va ot boqiladi. Sut va go’shtni sotasiz.' },
    maktab: { n: 'Maktab', c: 700, w: 100, s: 80, t: 300, L: 3, j: 2, x: 1, d: 'Ilm yig’adi, ilmga yangi texnologiya ochasiz. Hamma ishchilar tezroq ishlaydi.' },
    shifoxona: { n: 'Shifoxona', c: 900, w: 80, s: 120, t: 360, L: 3, j: 2, x: 1, d: 'Aholi kam kasal bo’ladi va tez tuzaladi.' },
    qasr: { n: 'Qasr', c: 5000, w: 400, s: 600, t: 3600, L: 5, j: 4, cap: [10, 20, 35], d: 'Eng katta bino. Daromad, joy va shon-shuhrat.' },
  };
  const MUL = [0, 1, 2.2, 4.6], TMUL = [0, 1, 4, 12], MAXL = 3;
  const BASE = { wood: 5, stone: 8, food: 3, water: 1, tool: 40, milk: 4, meat: 12 };
  const RN = { wood: 'yog’och', stone: 'tosh', food: 'non', water: 'suv', tool: 'asbob', milk: 'sut', meat: 'go’sht' };
  // To'siqlar: butun yer atrofiga. d: qo'shimcha kuch, m: himoya ko'paytmasi
  const WALL = [null, { n: 'Yog’och to’siq', coin: 150, wood: 80, stone: 0, d: 4, m: 1.15, L: 2 }, { n: 'Tosh devor', coin: 700, wood: 40, stone: 250, d: 10, m: 1.35, L: 3 }, { n: 'Qal’a devori', coin: 2600, wood: 200, stone: 800, d: 20, m: 1.6, L: 4 }];
  const LAND = [null, { coin: 1500, L: 3 }, { coin: 6000, L: 5 }]; // ikkinchi va uchinchi yer
  const SOLD = { coin: 60, food: 10 }, MARCH = 90e3, SLAVEMAX = 12;
  const LV = [0, 0, 70, 280, 900, 2400, 6500];
  const LN = ['', 'Ovul', 'Qishloq', 'Mahalla', 'Shaharcha', 'Shahar', 'Poytaxt'];
  const COLORS = ['#c8321f', '#1f6fc4', '#e0a013', '#1d8a4e', '#7a3fb0', '#d9641a', '#0f8f94', '#b52a68', '#5b6b1e', '#3b46b8', '#8a4a22', '#2b2b30'];
  // Kasb: har kim bitta kasb tanlaydi, qolganini boshqalardan oladi
  const JOB = {
    dehqon: { n: 'Dehqon', d: 'Dalalar 60%, quduq va molxonalar 30% ko’p beradi.' },
    ormonchi: { n: 'O’rmonchi', d: 'Yog’ochxonalar 50% ko’p beradi, qo’lda kesganda 2 baravar.' },
    konchi: { n: 'Konchi', d: 'Tosh konlari 50% ko’p beradi, qo’lda qazganda 2 baravar.' },
    temirchi: { n: 'Temirchi', d: 'Faqat siz asbob yasaysiz. Uni hamma 3-darajali bino uchun sotib oladi.' },
    savdogar: { n: 'Savdogar', d: 'Bozorda 12% qimmat sotasiz, hokim solig’ini to’lamaysiz, bozorlaringiz 20% ko’p beradi.' },
    sarkarda: { n: 'Sarkarda', d: 'Askar 30% arzon, hujum va himoya 12% kuchli.' },
  };
  const JOBC = 500, JOBT = 3 * DAY; // kasb almashtirish
  // Klan
  const CLAN = { coin: 500, L: 2, max: 10, stake: 500, xp: [0, 0, 1500, 5000, 14000, 35000], war: DAY, guests: 16 };
  const clanLvl = (c) => { let l = 1; while (l < 5 && c.xp >= CLAN.xp[l + 1]) l++; return l; };
  // Voqealar
  const EV = { qurg: { n: 'Qurg’oqchilik', m: 30 }, karvon: { n: 'Karvon keldi', m: 10 }, bayram: { n: 'Bayram', m: 20 }, xazina: { n: 'Xazina topildi', m: 10 }, savdo: { n: 'Savdo kuni', m: 30 } };
  const FIRE = 3 * MIN, FIREW = 15;
  const MAYOR = { coin: 200, L: 3, tax: 10 }, PRIZE = [100, 60, 30];
  // Port: har kim o’z kemasini oladi. Bitta kemaga taxminan 600 so’mlik mol sig’adi
  const SHIP = [{ coin: 600, wood: 100, stone: 0 }, { coin: 1800, wood: 200, stone: 0 }, { coin: 4500, wood: 400, stone: 0 }], SHIPL = 3, CREW = 6;
  const HOLD = { wood: 120, stone: 75, food: 200, water: 600, tool: 15, milk: 150, meat: 50 };
  const PORT = [{ n: 'Qo’shni orol', x: 1.25, m: 10, r: 0.05 }, { n: 'Uzoq shahar', x: 1.6, m: 30, r: 0.12 }, { n: 'Chet el', x: 2.2, m: 120, r: 0.22 }];
  // Klan mo’jizalari: butun klan yig’adi, foydasi hamma a’zoga
  const MO = {
    registon: { n: 'Registon', c: { coin: 5000, wood: 600, stone: 1500, tool: 25 }, d: 'Klandagi bozor, choyxona va qovoqxonalar 10% ko’p pul beradi.' },
    eyfel: { n: 'Eyfel minorasi', c: { coin: 8000, wood: 400, stone: 400, tool: 120 }, d: 'Klandagi hamma aholining kayfiyati +8.' },
    piramida: { n: 'Piramida', c: { coin: 3000, stone: 2500, food: 1500 }, d: 'Klandagi hamma bino 20% tez quriladi.' },
    mayoq: { n: 'Mayoq', c: { coin: 4000, wood: 800, stone: 800, tool: 20 }, d: 'Klandagi kemalarga qaroqchilar 2 baravar kam uchraydi.' },
  };
  const MOBUILD = 30 * MIN, SPYT = 30 * MIN;
  const hasMo = (c, k) => !!c && !!c.mo && c.mo.some((m) => m.k === k && m.done);
  const moPart = (m) => { let a = 0, b = 0; for (const k in MO[m.k].c) { const v = k === 'coin' ? 1 : BASE[k]; a += Math.min(m.g[k] || 0, MO[m.k].c[k]) * v; b += MO[m.k].c[k] * v; } return a / b; };
  // Kazino va poyga: faqat shahar so’mi. Yutuqni kazino emas, shahar to’laydi, egasiga har tikishdan ulush tegadi
  const DICE = [{ n: '2 dan 6 gacha', x: 2.3 }, { n: 'Roppa-rosa 7', x: 5.6 }, { n: '8 dan 12 gacha', x: 2.3 }];
  const BET = { L: 3, min: 10, per: 200, day: 40, cut: 0.04 }, RACE = 10 * MIN, RACELOCK = 15e3;
  const HORSES = ['Bo’ron', 'Qorabayir', 'Shamol', 'To’riq', 'Chaqmoq', 'Oqyol', 'Sarkash', 'Lochin', 'Yulduz', 'Jiyron', 'Alpomish', 'Boychibor'];
  // Bank
  const BANK = { rate: 0.01, idle: DAY, cap: 2000, fee: 0.1, term: DAY, grace: 12 * HOUR, max: 500, L: 2 };
  // Sud: 0 kechirish, 1 jarima, 2 qamoq
  const COURT = { ms: 10 * MIN, jail: 20 * MIN, pay: 10 };
  // Bezaklar: umumiy tangaga sotiladi (tangani server yechadi). tile = katak egallaydi
  const DEC = {
    flag: { n: 'Bayroq', t: 80, max: 1, d: 'Shahringiz rangidagi katta bayroq.' },
    lamp: { n: 'Tungi chiroqlar', t: 150, max: 1, d: 'Yeringiz atrofida, tunda yonadi.' },
    fount: { n: 'Favvora', t: 250, max: 3, tile: 1, d: 'Kayfiyat +3.' },
    stat: { n: 'Haykal', t: 400, max: 3, tile: 1, d: 'Kayfiyat +3.' },
  };
  // Fasllar: har biri 5 soat, bahordan boshlanadi. Yil 20 soat, shuning uchun har kuni bir vaqtda kirgan odam ham hamma faslni ko’radi
  const SEA = 5 * HOUR, SEAS = [
    { n: 'Bahor', d: 'Ekilgan daraxtlar 2 baravar tez o’sadi.' },
    { n: 'Yoz', d: 'Dalalar 50% ko’p hosil beradi.' },
    { n: 'Kuz', d: 'Dalalar va bozorlar 20% ko’p beradi.' },
    { n: 'Qish', d: 'Uylarga o’tin kerak. Dalalar 40% kam hosil beradi.' },
  ], SFOOD = [1, 1.5, 1.2, 0.6];
  const season = (w, at) => Math.max(0, Math.floor((at - w.y0) / SEA)) % 4, seaEnd = (w, at) => w.y0 + (Math.floor((at - w.y0) / SEA) + 1) * SEA;
  // Tun: o’yindagi bir kun 20 daqiqa, shundan taxminan 4,5 daqiqasi tun
  const DAYT = 20 * MIN, night = (at) => { const d = (at % DAYT) / DAYT; return d < 0.08 || d > 0.86; };
  // Hayvonlar: f = daqiqasiga yeydigan non
  const ANI = { qoy: { n: 'Qo’y', c: 90, f: 0.15, g: 'meat', v: 0.12, d: 'Go’sht beradi.' }, sigir: { n: 'Sigir', c: 240, f: 0.25, g: 'milk', v: 0.9, d: 'Sut beradi.' }, ot: { n: 'Ot', c: 500, f: 0.3, d: 'Askarlar otda 2 baravar tez yetib boradi.' } }, HERD = 6;
  // Ilm: har texnologiya 3 bosqich
  const TECH = {
    dala: { n: 'Dehqonchilik', d: 'Dalalar va molxonalar', p: 10 }, usta: { n: 'Hunarmandlik', d: 'Yog’och, tosh va asbob', p: 10 }, savdo: { n: 'Savdo', d: 'Pul keltiradigan binolar', p: 6 },
    qurish: { n: 'Muhandislik', d: 'Qurilish vaqti', p: -8 }, tib: { n: 'Tibbiyot', d: 'Kasallik xavfi', p: -25 }, harb: { n: 'Harbiy ilm', d: 'Hujum va himoya kuchi', p: 5 },
  };
  const techCost = (l) => [null, { sci: 60, coin: 300 }, { sci: 200, coin: 1000 }, { sci: 500, coin: 3000 }][l], tl = (p, k) => p.tech?.[k] || 0;
  const CHATN = 60, PILL = 6;
  const TAXMAX = 50, SALEMAX = 5, OFFERMAX = 4;

  const cost = (b, l) => ({ coin: Math.round(B[b].c * MUL[l]), wood: Math.round(B[b].w * MUL[l]), stone: Math.round(B[b].s * MUL[l]), ...(l >= 3 ? { tool: Math.max(1, Math.min(12, Math.round(B[b].c / 100))) } : {}) });
  const value = (b, l) => { let v = 0; for (let i = 1; i <= l; i++) { const c = cost(b, i); v += c.coin + c.wood * BASE.wood + c.stone * BASE.stone; } return v; };
  const buildMs = (b, l) => B[b].t * TMUL[l] * 1000;
  const E = (m) => { const e = new Error(m); e.game = true; return e; };
  const need = (ok, m) => { if (!ok) throw E(m); };
  const rnd = (w) => { w.rs = (Math.imul(w.rs, 1664525) + 1013904223) >>> 0; return w.rs / 4294967296; };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

  // ------------------------------------------------------------ jarima ishlari: dalilga qarab hukm qilinadi. g=1 aybdor
  const WHO = ['Alisher aka', 'Dilnoza opa', 'Botir', 'Sardor', 'Gulbahor xola', 'Jasur', 'Nodira', 'Karim ota', 'Shahnoza', 'Ulug’bek', 'Zafar aka', 'Malika', 'Otabek', 'Feruza opa', 'Rustam', 'Hojiakbar'];
  const CASES = [
    { t: 'Ko’chaga axlat tashlagan', p: ['Qo’shnilar ko’chada axlat topdi.', 'Xaltada uning nomiga yozilgan xat bor.'], g: 1 },
    { t: 'Ko’chaga axlat tashlagan', p: ['Ko’chada axlat yotibdi.', 'Kecha kuchli shamol bo’lib, hammaning chelagi ag’darilgan.'], g: 0 },
    { t: 'Ruxsatsiz savdo', p: ['Ko’cha burchagida somsa sotyapti.', 'Ruxsatnomasi o’tgan yili tugagan.'], g: 1 },
    { t: 'Ruxsatsiz savdo', p: ['Ko’chada meva tarqatyapti.', 'Pul olmayapti: nevarasining to’yi uchun ulashyapti.'], g: 0 },
    { t: 'Daraxt kesgan', p: ['Ko’cha bo’yidagi yosh nihol kesilgan.', 'Hovlisida yangi kesilgan o’sha nihol turibdi.'], g: 1 },
    { t: 'Daraxt kesgan', p: ['Bir daraxt yiqilgan.', 'Ildizi chirigan, kesilgan izi yo’q.'], g: 0 },
    { t: 'Tunda shovqin qilgan', p: ['Yarim tunda karnay chalingan.', 'Uch qo’shni bir ovozdan uning hovlisini ko’rsatdi.'], g: 1 },
    { t: 'Tunda shovqin qilgan', p: ['Tunda baland ovoz eshitilgan.', 'U o’sha kuni qo’shni shaharda bo’lgan, guvohi bor.'], g: 0 },
    { t: 'Soliqdan yashirgan', p: ['Daftariga 2 ta qo’y yozgan.', 'Mirza borib sanasa, 14 ta qo’y chiqdi.'], g: 1 },
    { t: 'Soliqdan yashirgan', p: ['Soliq kam tushgan.', 'Mirza o’zi hisobda adashganini tan oldi.'], g: 0 },
    { t: 'Aravasini yo’lda qoldirgan', p: ['Arava yo’lni to’sib turibdi.', 'Egasi choyxonada uch soatdan beri o’tiribdi.'], g: 1 },
    { t: 'Aravasini yo’lda qoldirgan', p: ['Arava yo’l o’rtasida.', 'G’ildiragi singan, egasi usta chaqirgani ketgan.'], g: 0 },
    { t: 'Quduqni iflos qilgan', p: ['Quduq suvi loyqa.', 'Bolalar uni quduq boshida gilam yuvayotganda ko’rgan.'], g: 1 },
    { t: 'Quduqni iflos qilgan', p: ['Quduq suvi loyqa.', 'Kecha jala quygan, hamma quduqlar shunday.'], g: 0 },
    { t: 'Tarozidan urgan', p: ['Xaridor go’sht kam chiqqanini aytdi.', 'Tarozi toshi 1 kilo emas, 800 gramm ekan.'], g: 1 },
    { t: 'Tarozidan urgan', p: ['Xaridor un kam deb janjal qildi.', 'Qayta tortilganda og’irligi to’g’ri chiqdi.'], g: 0 },
    { t: 'Qo’shni devorini buzgan', p: ['Devorning bir burchagi qulagan.', 'Uning yangi oshxonasi o’sha g’ishtdan qurilgan.'], g: 1 },
    { t: 'Qo’shni devorini buzgan', p: ['Devor qulagan.', 'Devor 60 yillik, o’tgan hafta ham bir bo’lagi tushgan.'], g: 0 },
    { t: 'Molini dalaga qo’yib yuborgan', p: ['Sigir bug’doyni yeb qo’ygan.', 'Arqon yechilgan emas, umuman bog’lanmagan.'], g: 1 },
    { t: 'Molini dalaga qo’yib yuborgan', p: ['Dalada echki izi bor.', 'Uning echkisi yo’q, faqat tovuq boqadi.'], g: 0 },
  ];

  // ------------------------------------------------------------ vazifalar: yangi o’yinchini yetaklaydi
  const Q = [
    { t: 'Daraxtga bosing va 3 marta kesing', a: 'chop', n: 3, v: (p) => p.st.chop, r: 30 },
    { t: 'Bozorda 15 yog’och soting', a: 'trade', n: 15, v: (p) => p.st.sold, r: 30 },
    { t: 'Bo’sh yerga uy quring', a: 'build:uy', n: 1, v: (p) => has(p, 'uy'), r: 40 },
    { t: '2 ta aholi ko’chib kelsin', a: 'wait', n: 2, v: (p) => p.st.maxpop, r: 40 },
    { t: 'Dala quring, aholiga non kerak', a: 'build:dala', n: 1, v: (p) => has(p, 'dala'), r: 40 },
    { t: 'Dalaga ishchi yollang', a: 'hire', n: 1, v: (p) => p.st.hired, r: 50 },
    { t: 'Yig’ilgan pulni oling', a: 'collect', n: 1, v: (p) => p.st.collect, r: 30 },
    { t: 'Yog’ochxona quring', a: 'build:yogoch', n: 1, v: (p) => has(p, 'yogoch'), r: 60 },
    { t: 'Quduq quring, aholiga suv kerak', a: 'build:quduq', n: 1, v: (p) => has(p, 'quduq'), r: 60, v2: 1 },
    { t: 'Aholiga soliq belgilang', a: 'tax', n: 1, v: (p) => p.st.tax, r: 50 },
    { t: 'Qishloq darajasiga chiqing', a: 'level', n: 2, v: (p) => p.lvl, r: 100 },
    { t: 'Bitta jarima ishini ko’rib chiqing', a: 'case', n: 1, v: (p) => p.st.judged, r: 80 },
    { t: 'Bozor quring', a: 'build:bozor', n: 1, v: (p) => has(p, 'bozor'), r: 120 },
    { t: 'Qo’shninikiga borib yordam bering', a: 'visit', n: 1, v: (p) => p.st.helped, r: 80 },
    { t: 'Yangi daraxt eking', a: 'plant', n: 1, v: (p) => p.st.planted, r: 60 },
    { t: 'Mahalla darajasiga chiqing', a: 'level', n: 3, v: (p) => p.lvl, r: 250 },
    { t: 'Yeringizni to’siq bilan o’rang', a: 'army', n: 1, v: (p) => p.wall, r: 150, v2: 1 },
    { t: 'Molxona qurib, bitta hayvon oling', a: 'farm', n: 1, v: (p) => (herd(p) ? 1 : 0), r: 200, v6: 1 },
    { t: 'Shahar chatiga yozing', a: 'chat', n: 1, v: (p) => p.st.msg || 0, r: 60, v6: 1 },
    { t: 'Kasb tanlang', a: 'job', n: 1, v: (p) => (p.job ? 1 : 0), r: 100, v3: 1 },
    { t: 'Boshqa o’yinchi bilan mol ayirboshlang', a: 'swap', n: 1, v: (p) => p.st.swaps, r: 150, v2: 1 },
    { t: 'Bino soting yoki sotib oling', a: 'estate', n: 1, v: (p) => p.st.deals, r: 250 },
    { t: 'Choyxona quring', a: 'build:choyxona', n: 1, v: (p) => has(p, 'choyxona'), r: 200 },
    { t: 'Kema sotib olib, mol jo’nating', a: 'port', n: 1, v: (p) => p.st.sail || 0, r: 300, v4: 1 },
    { t: 'Shifoxona quring', a: 'build:shifoxona', n: 1, v: (p) => has(p, 'shifoxona'), r: 300, v6: 1 },
    { t: 'Kazarma quring', a: 'build:kazarma', n: 1, v: (p) => has(p, 'kazarma'), r: 250, v2: 1 },
    { t: '5 ta askar tayyorlang', a: 'army', n: 5, v: (p) => p.st.trained, r: 250, v2: 1 },
    { t: 'Qo’shniga josus yuboring', a: 'spy', n: 1, v: (p) => p.st.spy || 0, r: 200, v4: 1 },
    { t: 'Klanga kiring yoki o’zingiz oching', a: 'clan', n: 1, v: (p) => (p.clan ? 1 : 0), r: 200, v3: 1 },
    { t: 'Bankka pul qo’ying', a: 'bank', n: 1, v: (p) => p.st.bank || 0, r: 150, v5: 1 },
    { t: 'Maktab qurib, bitta ilm oching', a: 'school', n: 1, v: (p) => (Object.keys(p.tech).length ? 1 : 0), r: 400, v6: 1 },
    { t: 'Aholini 30 taga yetkazing', a: 'wait', n: 30, v: (p) => p.st.maxpop, r: 400 },
    { t: 'Ikkinchi yerni sotib oling', a: 'land', n: 2, v: (p) => p.cells.length, r: 500, v2: 1 },
    { t: 'Shahar darajasiga chiqing', a: 'level', n: 5, v: (p) => p.lvl, r: 800 },
    { t: 'Qasr quring', a: 'build:qasr', n: 1, v: (p) => has(p, 'qasr'), r: 2000 },
    { t: 'Poytaxt darajasiga chiqing', a: 'level', n: 6, v: (p) => p.lvl, r: 3000 },
    { t: 'Jangda bir marta yuting', a: 'army', n: 1, v: (p) => p.st.wins, r: 1000, v2: 1 },
  ];
  const done = (t) => t.k === 'b' && !(t.u && t.l === 1);
  const lvlOf = (t) => (t.u ? t.l - 1 : t.l); // yangilanayotgan bino eski darajasida ishlab turadi
  const herd = (p) => { let n = 0; for (const k in p.an) n += p.an[k]; return n; };
  const herdCap = (p) => p.tiles.reduce((a, t) => a + (t.b === 'ferma' && done(t) ? HERD * lvlOf(t) : 0), 0);
  const has = (p, b) => p.tiles.some((t) => t.k === 'b' && t.b === b && lvlOf(t) > 0) ? 1 : 0;

  // ------------------------------------------------------------ dunyo va uchastka
  function create(seed, now) {
    return { ...world3(now), v: 6, y0: now, sea: 0, chat: [], ships: [], court: [], race: null, raced: null, rs: seed >>> 0 || 7, rev: 1, ids: 1, market: { wood: 1, stone: 1, food: 1, water: 1, tool: 1, milk: 1, meat: 1, t: now }, plots: {}, used: 0, far: 0, feed: [], offers: [], raids: [], black: { n: 8, t: now } };
  }
  // Eski saqlangan dunyoni yangi qoidalarga o'tkazadi: hech kimning binosi, puli va aholisi o'zgarmaydi
  const monday = (now) => { const d = Math.floor((now + 5 * HOUR) / DAY); return (d - (d + 3) % 7 + 7) * DAY - 5 * HOUR; }; // keyingi dushanba 00:00, Toshkent
  const dayNo = (now) => Math.floor((now + 5 * HOUR) / DAY);
  const world3 = (now) => ({ clans: {}, wars: [], ev: null, evAt: now + 20 * MIN, city: { id: 0, tax: 0, fund: 0, at: 0, el: { end: now + DAY, c: {}, v: {} } }, week: { end: monday(now) }, champ: null, pay: [] });
  function migrate(w, now) {
    if (!(w.v >= 2)) to2(w, now);
    if (!(w.v >= 3)) to3(w, now);
    if (!(w.v >= 4)) to4(w, now);
    if (!(w.v >= 5)) to5(w, now);
    if (!(w.v >= 6)) to6(w, now);
    return w;
  }
  // vazifalar ro'yxati har versiyada uzaygan: o'yinchi o'z vazifasida qolsin
  const qv = (n) => Q.filter((q) => (q.v6 ? 6 : q.v5 ? 5 : q.v4 ? 4 : q.v3 ? 3 : q.v2 ? 2 : 1) <= n), qmove = (i, a, b, end = 0) => { const A = qv(a), Z = qv(b); return i < A.length ? Z.indexOf(A[i]) : Z.length - end; };
  const fresh4 = () => ({ ship: 0, spy: {} });
  const fresh5 = (now) => ({ bank: { d: 0, t: now, l: null }, jail: 0, dec: {}, bet: { d: 0, n: 0 } });
  const fresh6 = () => ({ an: {}, milk: 0, meat: 0, sci: 0, tech: {}, sick: 0, mute: [], mt: [] });
  function to6(w, now) {
    w.y0 = now; w.sea = 0; w.chat = []; w.market.milk = 1; w.market.meat = 1;
    for (const k in w.plots) { const p = w.plots[k], n = fresh6(); for (const x in n) if (!(x in p)) p[x] = n[x]; p.q = qmove(p.q, 5, 6); p.rev = ++w.rev; }
    w.v = 6; return w;
  }
  function to5(w, now) {
    w.court = []; w.race = null; w.raced = null;
    for (const k in w.plots) { const p = w.plots[k], n = fresh5(now); for (const x in n) if (!(x in p)) p[x] = n[x]; p.q = qmove(p.q, 4, 5); p.rev = ++w.rev; }
    w.v = 5; return w;
  }
  function to4(w, now) {
    w.ships = []; for (const k in w.clans) w.clans[k].mo ||= [];
    for (const k in w.plots) { const p = w.plots[k], n = fresh4(); for (const x in n) if (!(x in p)) p[x] = n[x]; p.q = qmove(p.q, 3, 4); p.rev = ++w.rev; }
    w.v = 4; return w;
  }
  function to3(w, now) {
    w.market.tool = 1; Object.assign(w, world3(now));
    for (const k in w.plots) {
      const p = w.plots[k], n = fresh3(now); for (const x in n) if (!(x in p)) p[x] = n[x];
      p.q = qmove(p.q, 2, 3); p.rev = ++w.rev;
    }
    w.v = 3; return w;
  }
  const fresh3 = (now) => ({ job: '', jobAt: 0, tool: 0, clan: 0, g: {}, inv: {}, fire: null, note: 1, wk: { e: 0, d: [] }, gv: { d: 0, s: 0, r: 0 } });
  function to2(w, now) {
    w.market.water = 1; w.offers = []; w.raids = []; w.black = { n: 8, t: now }; w.far = w.used;
    for (const k in w.plots) {
      const p = w.plots[k];
      Object.assign(p, fresh(p.cell), { water: Math.round(80 + p.pop * 12), wg: 0, wall: p.lvl >= 5 ? 2 : p.lvl >= 3 ? 1 : 0 }); // avval bezak bo'lib turgan panjara endi haqiqiy to'siq
      p.q = qmove(p.q, 1, 2, 1); Object.assign(p.st, { swaps: 0, trained: 0, wins: 0 }); p.rev = ++w.rev;
    }
    w.v = 2; return w;
  }
  const fresh = (cell) => ({ cells: [cell], water: 40, wg: 0, wall: 0, arm: 0, z: 0, heat: 0, br: 0, sh: 0, ra: 0 }); // wg: shu vaqtdan keyin aholi suv ichadi (0 = hali kirmagan)
  // Hammaga bir xil yer: 11 o'rmon, 3 qoya, 5 ochiq katak. Faqat joylashuvi aylantirilgan
  function ground(w) {
    const lay = 'gffgfgfffrffgffrfgrf'.slice(0, 19).split('');
    const rot = Math.floor(rnd(w) * 6), at = PLOT.map(([q, r]) => { for (let k = 0; k < rot; k++) [q, r] = [-r, q + r]; return pIdx[q + ',' + r]; });
    const tiles = [];
    PLOT.forEach((_, k) => { const c = lay[k]; tiles[at[k]] = c === 'f' ? { k: 'f', n: 3 } : c === 'r' ? { k: 'r', n: 4 } : { k: 'g' }; });
    return tiles;
  }
  const taken = (w, i) => { for (const k in w.plots) if (w.plots[k].cells.includes(i)) return true; return false; };
  function join(w, u, now) {
    let p = w.plots[u.id];
    if (p) { p.name = u.name || p.name; if (u.photo) p.photo = u.photo; return p; }
    let i = w.used + 1; while (cellKind(i) !== 'plot' || taken(w, i)) i++;
    w.used = i;
    w.far = Math.max(w.far, i); const tiles = ground(w);
    p = w.plots[u.id] = {
      id: u.id, name: u.name || 'O’yinchi', photo: u.photo || '', cell: i, color: Object.keys(w.plots).length % COLORS.length, joined: now, seen: now, t: now, col: now,
      coin: 120, wood: 0, stone: 0, food: 30, chest: 0, pop: 0, pf: 0, tax: 10, mood: 0, tiles, lvl: 1, q: 0,
      cases: [], ct: 0, off: [], vis: {}, news: [], st: { chop: 0, sold: 0, hired: 0, collect: 0, tax: 0, judged: 0, helped: 0, planted: 0, deals: 0, maxpop: 0, swaps: 0, trained: 0, wins: 0 }, ...fresh(i), ...fresh3(now), ...fresh4(), ...fresh5(now), ...fresh6(), wg: now + 15 * MIN, rev: ++w.rev, chopAt: 0,
    };
    say(w, now, p, 'yangi yer oldi');
    return p;
  }
  const say = (w, now, p, t) => { w.feed.unshift({ at: now, id: p.id, n: p.name, t }); w.feed.length = Math.min(w.feed.length, 40); };
  const news = (p, now, t, k) => { p.news.unshift({ at: now, t, k }); p.news.length = Math.min(p.news.length, 30); };

  // ------------------------------------------------------------ hisob-kitob: bir daqiqadagi tezliklar
  const homeAdj = (p, i) => near(i).filter((j) => done(p.tiles[j]) && (p.tiles[j].b === 'uy' || p.tiles[j].b === 'qasr')).length;
  const adjOf = (p, i, b) => near(i).filter((j) => done(p.tiles[j]) && p.tiles[j].b === b && !p.tiles[j].o).length;
  const adjKind = (p, i, k) => near(i).filter((j) => p.tiles[j].k === k && p.tiles[j].n > 0).length;
  const crew = (t, on = true) => (t.x ? 0 : !B[t.b].j ? 1 : t.b === 'qovoq' && !on ? 0 : (t.w || 0) + (on ? t.z || 0 : 0));
  const slots = (t) => (done(t) && !t.o ? B[t.b].j * lvlOf(t) : 0);
  const armCap = (p) => p.tiles.reduce((a, t) => a + (t.b === 'kazarma' && done(t) ? 8 * lvlOf(t) : 0), 0);
  const guests = (p) => { if (!p.g) return p.ga || 0; let n = 0; for (const k in p.g) n += p.g[k]; return n; }; // klandoshlardan kelgan askarlar
  const evOn = (w, k, at) => !!w.ev && w.ev.k === k && at >= w.ev.t && at < w.ev.end;
  // Himoya kuchi: askarlar, minora, mirshab, keyin to'siq ko'paytmasi
  function defence(p) { let d = 3 + (p.arm + guests(p)) * 1.1 * (p.job === 'sarkarda' ? 1.12 : 1) * (1 + 0.05 * tl(p, 'harb')); for (const t of p.tiles) if (done(t) && !t.o) d += t.b === 'minora' ? 4 * lvlOf(t) : t.b === 'mirshab' ? 2 * lvlOf(t) : 0; const W = WALL[p.wall]; return W ? (d + W.d) * W.m : d; }
  const smith = (p) => (p.job === 'sarkarda' ? 1.12 : 1) * (1 + 0.05 * tl(p, 'harb')) * (1 + 0.08 * Math.max(0, ...p.tiles.map((t) => (t.b === 'temirchi' && done(t) && !t.o ? lvlOf(t) : 0))));
  // on = false: egasi yo'q payt. Noqonuniy ishlar to'xtab turadi
  function stats(w, p, on = true, at = p.t) {
    const J = p.job, fest = evOn(w, 'bayram', at), fair = (fest ? 1.5 : 1) * (evOn(w, 'savdo', at) ? 1.3 : 1) * (hasMo(w.clans[p.clan], 'registon') ? 1.1 : 1), cl = w.clans[p.clan], se = season(w, at), dark = night(at), up = (k) => 1 + TECH[k].p / 100 * tl(p, k);
    const R = { wood: 0, stone: 0, food: 0, water: 0, tool: 0, coin: 0, tax: 0, wage: 0, cap: 0, jobs: 0, busy: 0, hap: [], per: {}, foreign: 0, pts: 0, police: 0, milk: 0, meat: 0, sci: 0, heal: 0, med: 0, burn: 0, herd: 0 };
    let tool = 1, school = 0, keep = 0, parks = 0, hw = 0, ht = 0, hv = 0, hq = 0, castle = 0;
    p.tiles.forEach((t, i) => {
      if (!done(t)) return;
      const l = lvlOf(t), d = B[t.b];
      R.pts += value(t.b, l) / 10;
      if (d.cap) R.cap += d.cap[l - 1];
      if (t.b === 'uy') parks += Math.min(2, adjKind(p, i, 'f'));
      if (t.o) return;
      R.jobs += slots(t); R.busy += t.w || 0;
      const f = crew(t, on) / (slots(t) || 1);
      if (t.b === 'temirchi') tool += 0.12 * l * f;
      if (t.b === 'maktab') { school += 0.03 * l * f; R.sci += l * f; R.per[i] = { sci: l * f }; }
      if (t.b === 'shifoxona') { R.heal += 1.5 * l * f; R.med = Math.max(R.med, l * f); }
      if (t.b === 'ferma') { keep += HERD * l * f; R.herd += HERD * l; }
      if (t.b === 'qovoq') hq += 4 * l * f;
      if (t.b === 'quduq' && !t.x) hw = Math.min(16, hw + 3 * l + 2 * homeAdj(p, i));
      if (t.b === 'choyxona') ht += 6 * l * f;
      if (t.b === 'minora') hv += 4 * l;
      if (t.b === 'mirshab' && f > 0) { R.police = Math.max(R.police, l); hv += 3 * l * f; }
      if (t.b === 'qasr') castle += 8 * l;
    });
    parks = Math.min(14, parks * 2);
    const H = R.hap;
    H.push(['Boshlanish', 50]);
    H.push(['Soliq ' + p.tax + '%', p.tax <= 10 ? Math.round((10 - p.tax) * 0.8) : -Math.round((p.tax - 10) * 1.5)]);
    if (p.pop) H.push(p.food > 0 ? ['Non yetarli', 8] : ['Non yo’q', -30]);
    if (p.pop && p.wg && p.t >= p.wg) H.push(p.water > 0 ? ['Suv yetarli', 4] : ['Suv yo’q', -25]);
    if (parks) H.push(['Uy yonidagi daraxtlar', parks]);
    if (hw) H.push(['Quduq', hw]);
    if (ht) H.push(['Choyxona', Math.round(ht)]);
    if (hq) H.push(['Qovoqxona', Math.round(hq)]);
    if (p.z) H.push(['Qullar mehnati', -Math.min(24, p.z * 3)]);
    if (hv) H.push(['Minora va mirshab', Math.round(hv)]);
    if (castle) H.push(['Qasr', castle]);
    if (fest) H.push(['Bayram', 10]);
    for (const k of ['fount', 'stat']) if (p.tiles.some((t) => t.d === k)) H.push([DEC[k].n, 3]);
    if (se === 3 && on && p.pop) { R.burn = p.pop * 0.05; H.push(p.wood > 0 ? ['Uylar issiq', 3] : ['O’tin yo’q, uylar sovuq', -20]); }
    const ill = p.pop ? Math.min(1, p.sick / p.pop) : 0; if (ill) H.push(['Kasallar', -Math.max(1, Math.min(20, Math.round(ill * 50)))]);
    if (hasMo(cl, 'eyfel')) H.push(['Eyfel minorasi', 8]);
    if (Math.round(p.mood)) H.push(['Hukmlaringiz', Math.round(p.mood)]);
    R.happy = Math.max(0, Math.min(100, H.reduce((a, h) => a + h[1], 0)));
    const eff = (0.6 + 0.6 * R.happy / 100) * tool * (1 + school) * (1 - 0.6 * ill) * (cl ? 1 + 0.02 * clanLvl(cl) : 1);
    R.eff = eff;
    p.tiles.forEach((t, i) => {
      if (!done(t)) return;
      const l = lvlOf(t);
      if (t.o) { const c = foreignRate(t); R.foreign += c * 0.2; R.per[i] = { coin: c }; return; }
      const n = crew(t, on), f = B[t.b].j ? n / slots(t) : 1;
      let o = null;
      if (t.b === 'yogoch') o = { wood: n * 1.2 * (1 + 0.15 * adjKind(p, i, 'f')) * eff * (J === 'ormonchi' ? 1.5 : 1) * up('usta') };
      if (t.b === 'karyer') o = { stone: n * 0.8 * (1 + 0.2 * adjKind(p, i, 'r')) * eff * (J === 'konchi' ? 1.5 : 1) * up('usta') };
      if (t.b === 'dala') o = { food: n * 4 * (1 + 0.5 * Math.min(1, adjOf(p, i, 'tegirmon'))) * eff * (J === 'dehqon' ? 1.6 : 1) * SFOOD[se] * up('dala') };
      if (t.b === 'quduq') o = { water: t.x ? 0 : 6 * l * (J === 'dehqon' ? 1.3 : 1) * (on && evOn(w, 'qurg', at) ? 0.5 : 1) };
      if (t.b === 'temirchi' && J === 'temirchi') o = { tool: 0.25 * l * f * eff * up('usta') };
      if (t.b === 'qovoq') o = { coin: (15 + 3 * homeAdj(p, i)) * l * f * eff * fair * (dark ? 1.3 : 1) };
      if (t.b === 'tegirmon') o = { coin: 3 * l * f * eff };
      if (t.b === 'bozor') o = { coin: (5 + 2.5 * homeAdj(p, i)) * l * f * eff * fair * (J === 'savdogar' ? 1.2 : 1) * (se === 2 ? 1.2 : 1) };
      if (t.b === 'choyxona') o = { coin: (6 + 2 * homeAdj(p, i)) * l * f * eff * fair * (dark ? 1.3 : 1) };
      if (t.b === 'kazino') o = { coin: (14 + 2 * homeAdj(p, i)) * l * f * eff * fair * (dark ? 1.3 : 1) };
      if (t.b === 'qasr') o = { coin: 30 * l * f * eff };
      if (o?.coin) o.coin *= up('savdo');
      if (o) { R.per[i] = o; for (const k in o) R[k] += o[k]; }
    });
    if (J === 'temirchi') R.tool += 0.06; // ustaxonasi yo’q temirchi ham sekin yasaydi
    const hd = herd(p); R.feed = 0; if (hd) { const ok = p.food > 0 ? Math.min(1, keep / hd) * eff * (J === 'dehqon' ? 1.3 : 1) * up('dala') : 0; for (const k in p.an) { const a = ANI[k]; R.feed += p.an[k] * a.f; if (a.g) R[a.g] += p.an[k] * a.v * ok; } }
    R.tax = p.pop * p.tax / 100 * 8;
    R.wage = R.busy * 0.4;
    const eat = p.pop + p.arm + p.z + guests(p); R.eat = eat * 0.5 + R.feed; R.drink = eat * 0.4; R.pay = p.arm * 0.5;
    R.arm = armCap(p); R.def = defence(p); R.risk = p.z * 0.8 + p.tiles.reduce((a, t) => a + (t.b === 'qovoq' && done(t) && !t.x ? 3 * lvlOf(t) * crew(t) / slots(t) : 0), 0);
    R.net = Math.max(0, R.coin + R.tax + R.foreign - R.wage - R.pay);
    R.pts = Math.round(R.pts + p.pop * 5 + (p.arm + lent(w, p)) * 6 + [0, 30, 130, 420][p.wall] + (p.cells.length - 1) * 60 + (p.ship || 0) * 15 + (cl?.mo ? cl.mo.filter((m) => m.done).length * 40 : 0) + (R.happy > 70 ? 20 : 0));
    R.store = 300 * p.lvl + 200; R.cold = 100 + 100 * p.lvl;
    return R;
  }
  const foreignRate = (t) => value(t.b, lvlOf(t)) * 0.0032; // sotilgan bino egasiga daqiqasiga
  function outside(w, id) { // boshqa odamlar yeridagi binolarim
    const L = [];
    for (const k in w.plots) { const q = w.plots[k]; if (q.id === id) continue; q.tiles.forEach((t, i) => { if (t.o === id) L.push({ p: q.id, n: q.name, i, b: t.b, l: lvlOf(t), rate: foreignRate(t) * 0.8, s: t.s || 0 }); }); }
    return L;
  }
  function grow(p, now) {
    for (const t of p.tiles) {
      if (t.k === 'f' && t.at) { const m = (now - t.at) / MIN, n = m < 4 ? 0 : m < 12 ? 1 : m < 25 ? 2 : 3; if (n > t.n) t.n = n; if (n === 3) delete t.at; }
    }
  }
  function settle(w, p, now) {
    if (now <= p.t) return;
    const end = Math.min(now, p.t + OFFLINE);
    let t = p.t, guard = 0, dirty = false;
    let out = null;
    while (t < end && guard++ < 700) {
      let step = Math.min(end - t, 60e3);
      for (const x of p.tiles) if (x.u && x.u > t) step = Math.min(step, x.u - t);
      t += step; const m = step / MIN;
      for (const x of p.tiles) if (x.u && x.u <= t) { delete x.u; dirty = true; if (x.l === 1 && B[x.b].j) x.w = x.w || 0; news(p, t, B[x.b].n + (x.l > 1 ? ' ' + x.l + '-darajaga chiqdi' : ' bitdi'), 'ok'); }
      grow(p, t); const on = t - p.seen < 2 * MIN; for (const x of p.tiles) if (x.x && x.x <= t) { delete x.x; dirty = true; }
      const s = stats(w, p, on, t);
      out ??= outside(w, p.id).reduce((a, o) => a + o.rate, 0);
      p.wood = Math.max(p.wood, Math.min(s.store, p.wood + s.wood * m)); p.stone = Math.max(p.stone, Math.min(s.store, p.stone + s.stone * m));
      p.food = Math.max(0, Math.max(Math.min(p.food, s.store), Math.min(s.store, p.food + (s.food) * m)) - s.eat * m);
      p.water = Math.max(0, Math.max(Math.min(p.water, s.store), Math.min(s.store, p.water + s.water * m)) - (p.wg && t > p.wg ? s.drink * m : 0));
      p.tool = Math.min(Math.max(p.tool, 60), p.tool + s.tool * m); p.sci += s.sci * m;
      for (const k of ['milk', 'meat']) if (s[k]) p[k] = Math.min(Math.max(p[k], s.cold), p[k] + s[k] * m);
      if (s.burn) p.wood = Math.max(0, p.wood - s.burn * m);
      if (season(w, t) === 0) for (const x of p.tiles) if (x.k === 'f' && x.at) x.at -= step; // bahorda nihollar 2 baravar tez
      // kasallik: faqat egasi ichkarida bo'lsa boshlanadi, tuzalish doim davom etadi
      if (p.sick > 0) { p.sick = Math.min(p.pop, p.sick - (0.4 + s.heal) * m); if (p.sick <= 0) { p.sick = 0; dirty = true; news(p, t, 'Hamma kasallar sog’aydi', 'ok'); } }
      else if (on && p.lvl >= 3 && p.pop >= 15 && now - t < MIN && rnd(w) < m / 60 * (season(w, t) === 3 ? 1.5 : 1) * (p.water > 0 ? 1 : 2) * (1 - 0.25 * tl(p, 'tib')) * (1 - 0.28 * s.med)) { p.sick = Math.ceil(p.pop * (0.1 + 0.15 * rnd(w))); dirty = true; news(p, t, `${p.sick} aholi kasal bo’ldi. Dori tarqating${s.med ? '' : ' yoki shifoxona quring'}`, 'bad'); }
      if (t - p.col < OFFLINE) p.chest += (s.net + out) * m;
      p.mood *= Math.pow(0.5, m / 30);
      // aholi: kayfiyat yaxshi bo'lsa keladi, juda yomon bo'lsa (faqat o'yinchi ichkarida bo'lsa) ketadi
      if (s.happy >= 45 && p.pop < s.cap) { p.pf += m * (s.happy / 60) * (1 + s.cap / 25) * 2.4; while (p.pf >= 1) { p.pf--; if (p.pop < s.cap) { p.pop++; dirty = true; } } }
      else if (s.happy < 30 && p.pop > 0 && on) { p.pf -= m; if (p.pf <= -1) { p.pf = 0; p.pop--; dirty = true; trimJobs(p); news(p, t, 'Bir aholi ko’chib ketdi: kayfiyat past', 'bad'); } }
      if (p.pop > p.st.maxpop) p.st.maxpop = p.pop;
      // noqonuniy ishlar: xavf yig'iladi, mirshab bosib qolishi mumkin (faqat egasi ichkarida bo'lsa)
      p.heat = Math.max(0, Math.min(100, p.heat + ((on ? s.risk : 0) - 2) * m));
      if (on && s.risk > 0 && rnd(w) < Math.pow(p.heat / 100, 2) * 0.15 * m) { bust(w, p, t); dirty = true; }
      // yong'in: faqat egasi ichkarida bo'lsa chiqadi, chiqib ketsa o'zi o'chadi
      if (p.fire) { if (!on) { p.fire = null; dirty = true; } else if (t >= p.fire.at + FIRE) { const x = p.tiles[p.fire.i]; if (x.k === 'b') { x.x = t + 10 * MIN; news(p, t, `${B[x.b].n} yondi: 10 daqiqa ishlamaydi`, 'bad'); } p.fire = null; dirty = true; } }
      else if (on && p.lvl >= 2 && now - t < MIN && rnd(w) < m / 80) { const L = burn(p); if (L.length >= 3) { p.fire = { i: L[Math.floor(rnd(w) * L.length)], at: t }; dirty = true; news(p, t, `Yong’in! ${B[p.tiles[p.fire.i].b].n} yonyapti, 3 daqiqada o’chiring`, 'bad'); } }
      // jarima ishlari
      if (p.pop >= 3 && p.cases.length < 3) { p.ct += m; if (p.ct >= 5) { p.ct = 0; newCase(w, p, t); } }
      const lv = levelOf(s.pts);
      if (lv > p.lvl) { p.lvl = lv; dirty = true; p.coin += lv * 60; news(p, t, `Endi siz ${LN[lv]}! +${lv * 60} so’m`, 'level'); say(w, t, p, `${LN[lv]} darajasiga chiqdi`); }
    }
    p.pts = stats(w, p).pts;
    p.t = now;
    if (dirty) p.rev = ++w.rev;
  }
  const burn = (p) => p.tiles.map((t, i) => (done(t) && !t.o && !t.x && (B[t.b].j || t.b === 'quduq') ? i : -1)).filter((i) => i >= 0);
  function bust(w, p, now) {
    const f = Math.floor(Math.max(0, Math.min(100 + 80 * p.lvl, p.coin * 0.2))), z = Math.ceil(p.z / 2), room = Math.max(0, stats(w, p).cap - p.pop); p.coin -= f; p.z -= z; p.pop += Math.min(z, room); trimZ(p); p.heat = 10; let shut = 0;
    for (const t of p.tiles) if (t.b === 'qovoq' && done(t) && !t.x) { t.x = now + 20 * MIN; shut = 1; }
    news(p, now, `Mirshab bosdi! ${fmt(f)} so’m jarima${z ? `, ${z} ta qul ozod qilindi` : ''}${shut ? ', qovoqxona 20 daqiqaga yopildi' : ''}`, 'bad'); say(w, now, p, 'noqonuniy ish ustida qo’lga tushdi'); if (z) sue(w, p, 'slave', 0, now, z);
  }
  const zBusy = (p) => p.tiles.reduce((a, t) => a + (t.z || 0), 0);
  function trimZ(p) { let b = zBusy(p); for (const t of p.tiles) while (b > p.z && t.z > 0) { t.z--; b--; } }
  // qora bozor: hamma uchun bitta zaxira, har 4 daqiqada bittaga to'ladi
  function black(w, now) { const b = w.black, k = Math.floor((now - b.t) / (4 * MIN)); if (k > 0) { b.n = Math.min(Math.max(b.n, 12), b.n + k); b.t += k * 4 * MIN; } return b; }
  const zPrice = (b) => Math.round(110 + 14 * Math.max(0, 12 - b.n));

  // ------------------------------------------------------------ dunyo soati: yurishlar va muddati o'tgan takliflar
  function tick(w, now) {
    world(w, now);
    if (w.offers.length) w.offers = w.offers.filter((o) => { if (now - o.at < 24 * HOUR) return true; const p = w.plots[o.by]; if (p) { p[o.g] += o.gn; news(p, now, 'Taklifingiz muddati tugadi, molingiz qaytdi', ''); } return false; });
    if (w.raids.length) { const L = w.raids.filter((r) => r.at <= now); if (L.length) { w.raids = w.raids.filter((r) => r.at > now); L.forEach((r) => battle(w, r, now)); } }
    if (w.ships.length) { const L = w.ships.filter((s) => s.at <= now); if (L.length) { w.ships = w.ships.filter((s) => s.at > now); L.forEach((s) => dock(w, s, now)); } }
  }
  const risk = (w, p, to) => PORT[to].r * (hasMo(w.clans[p.clan], 'mayoq') ? 0.5 : 1);
  const repel = (g) => Math.min(0.9, g * 0.15); // kemadagi askarlar qaroqchini shu ehtimol bilan qaytaradi
  const freight = (p, g, n, to) => Math.floor(n * BASE[g] * PORT[to].x * (p.job === 'savdogar' ? 1.12 : 1));
  function dock(w, s, now) { // kema qaytdi
    const p = w.plots[s.by]; if (!p) return; settle(w, p, now); let v = freight(p, s.g, s.n, s.to), left = s.c, t = '', k = 'coin'; const what = `${fmt(s.n)} ${RN[s.g]}`;
    if (s.hit === 2) { const b = 60 + 20 * p.lvl; v += b; t = `Kemangiz qaroqchilarni yengib qaytdi! ${what} sotildi, o’lja bilan +${fmt(v)} so’m`; k = 'level'; }
    else if (s.hit) { v = Math.floor(v * 0.4); left -= Math.ceil(s.c / 2); t = `Qaroqchilar kemangizni taladi: mol 60% kam yetib bordi. +${fmt(v)} so’m${s.c ? `, ${s.c - left} askar halok bo’ldi` : ''}`; k = 'bad'; }
    else t = `Kemangiz qaytdi: ${what} sotildi, +${fmt(v)} so’m`;
    p.coin += v; p.wk.e += v; p.arm += left; p.rev = ++w.rev; news(p, now, t, k); if (s.hit) say(w, now, p, s.hit === 2 ? 'kemasi qaroqchilarni yengdi' : 'kemasini qaroqchilar taladi');
  }
  function battle(w, r, now) {
    const p = w.plots[r.by], q = w.plots[r.to]; if (!p || !q) return; settle(w, p, now); settle(w, q, now); p.rev = ++w.rev; q.rev = ++w.rev;
    if (r.at - q.seen > HERE) { p.arm += r.n; news(p, now, `${q.name} o’yindan chiqib ketdi, askarlar jangsiz qaytdi`, ''); return; }
    const A = r.n * smith(p) * (0.9 + 0.2 * rnd(w)), D = defence(q), win = A > D, k = Math.min(1, win ? D / A : A / D);
    const la = Math.min(r.n, Math.round(r.n * (win ? 0.1 + 0.35 * k : 0.55 + 0.25 * (1 - k)))), lk = win ? 0.45 : 0.3 * k, ld = Math.min(q.arm, Math.round(q.arm * lk)), W = warOf(w, p, q);
    for (const u in q.g) { const x = Math.min(q.g[u], Math.round(q.g[u] * lk)); if (x) { q.g[u] -= x; const f = w.plots[u]; if (f) { f.rev = ++w.rev; news(f, now, `${q.name}ni himoya qilib ${x} askaringiz halok bo’ldi`, 'bad'); } } if (!q.g[u]) delete q.g[u]; }
    p.arm += r.n - la; q.arm -= ld; q.sh = now + (W ? 20 * MIN : HOUR); if (W) W.s[win ? p.clan : q.clan] += win ? 3 : 2;
    if (win) {
      const G = { coin: Math.floor(Math.max(0, Math.min(q.coin * 0.12, r.n * 35))) }; for (const x of ['wood', 'stone', 'food']) G[x] = Math.floor(Math.min(q[x] * 0.12, r.n * 5));
      for (const x in G) { q[x] -= G[x]; p[x] += G[x]; } p.st.wins++; const t = Object.entries(G).filter(([, v]) => v > 0).map(([x, v]) => `${fmt(v)} ${x === 'coin' ? 'so’m' : RN[x]}`).join(', ') || 'hech narsa';
      news(p, now, `G’alaba! ${q.name}dan o’lja: ${t}. ${la} askar halok bo’ldi`, 'level'); news(q, now, `${p.name} bostirib kirdi: ${t} olib ketdi. ${ld} askar halok bo’ldi`, 'bad'); say(w, now, p, `${q.name} bilan jangda yutdi`);
    } else {
      const c = la * 25; q.coin += c; q.st.wins++; news(p, now, `Mag’lubiyat: ${q.name} himoyasi kuchli ekan. ${la} askar halok bo’ldi`, 'bad'); news(q, now, `${p.name} hujumi qaytarildi! +${fmt(c)} so’m o’lja. ${ld} askar halok bo’ldi`, 'level'); say(w, now, q, `${p.name} hujumini qaytardi`);
    }
    w.last = { id: r.id, to: r.to, by: r.by, win, at: now };
  }
  const levelOf = (pts) => { let l = 1; while (l < 6 && pts >= LV[l + 1]) l++; return l; };
  function trimJobs(p) { let busy = p.tiles.reduce((a, t) => a + (t.w || 0), 0); for (const t of p.tiles) while (busy > p.pop && t.w > 0) { t.w--; busy--; } }
  function trimHerd(p) { let n = herd(p) - herdCap(p); for (const k of ['qoy', 'sigir', 'ot']) while (n > 0 && p.an[k] > 0) { p.an[k]--; n--; p.coin += ANI[k].c * 0.5; } } // joysiz qolgan hayvon yarim narxga sotiladi
  function newCase(w, p, now) {
    const homes = p.tiles.map((t, i) => (done(t) ? i : -1)).filter((i) => i >= 0);
    if (!homes.length) return;
    let c; do c = Math.floor(rnd(w) * CASES.length); while (p.cases.some((x) => x.c === c));
    p.cases.push({ id: w.ids++, c, who: WHO[Math.floor(rnd(w) * WHO.length)], i: homes[Math.floor(rnd(w) * homes.length)], at: now });
  }
  function questCheck(p, now) {
    const q = Q[p.q]; if (!q || q.v(p) < q.n) return null;
    p.coin += q.r; p.q++;
    return { t: q.t, r: q.r };
  }

  // ------------------------------------------------------------ bozor narxi: hamma uchun bitta, ko'p sotilsa tushadi
  const WAVE = { wood: 0, stone: 2.1, food: 4.2, water: 1, tool: 3, milk: 5, meat: 0.8 }, deep = (k) => (k === 'tool' ? 80 : k === 'meat' ? 400 : k === 'milk' ? 1000 : 1500);
  function market(w, now) {
    const m = w.market, dt = Math.max(0, now - m.t) / MIN; m.t = now;
    for (const k in BASE) { const aim = 1 + 0.22 * Math.sin(now / (2.2 * HOUR) + WAVE[k]); m[k] = aim + (m[k] - aim) * Math.pow(0.5, dt / 20); }
    return m;
  }
  const sellSum = (m, k, n) => BASE[k] * m[k] * deep(k) * (1 - Math.exp(-n / deep(k)));
  const buySum = (m, k, n) => 1.25 * BASE[k] * m[k] * deep(k) * (Math.exp(n / deep(k)) - 1);

  // ------------------------------------------------------------ harakatlar
  const int = (x, a, b) => { x = Math.floor(+x); need(Number.isFinite(x) && x >= a && x <= b, 'Noto’g’ri son'); return x; };
  const pay = (p, c) => {
    need(p.coin >= c.coin, `Pul yetmaydi: yana ${fmt(c.coin - p.coin)} so’m kerak`);
    need(p.wood >= (c.wood || 0), `Yog’och yetmaydi: yana ${Math.ceil(c.wood - p.wood)} ta kerak`);
    need(p.stone >= (c.stone || 0), `Tosh yetmaydi: yana ${Math.ceil(c.stone - p.stone)} ta kerak`);
    need(p.food >= (c.food || 0), `Non yetmaydi: yana ${Math.ceil(c.food - p.food)} ta kerak`);
    need(p.tool >= (c.tool || 0), `Asbob yetmaydi: yana ${Math.ceil(c.tool - p.tool)} ta kerak. Bozordan yoki temirchidan oling`);
    p.coin -= c.coin; p.tool -= c.tool || 0; p.wood -= c.wood || 0; p.stone -= c.stone || 0; p.food -= c.food || 0;
  };
  const tileOf = (p, i) => p.tiles[int(i, 0, p.tiles.length - 1)];
  const freePop = (p) => p.pop - p.tiles.reduce((a, t) => a + (t.w || 0), 0);
  const plotOf = (w, id) => (Object.hasOwn(w.plots, String(id)) ? w.plots[id] : null);
  const other = (w, me, id) => { const q = plotOf(w, id); need(q, 'Bunday o’yinchi yo’q'); need(q.id !== me.id, 'Bu sizning yeringiz'); return q; };

  const speed = (w, p) => (hasMo(w.clans[p.clan], 'piramida') ? 0.8 : 1) * (1 - 0.08 * tl(p, 'qurish'));
  const ACT = {
    chop(w, p, a, now) {
      const t = tileOf(p, a.i); need(t.k === 'f' || t.k === 'r', 'Bu yerda kesadigan narsa yo’q');
      need(t.n > 0, 'Nihol hali kichkina'); need(now - p.chopAt >= 900, 'Biroz kuting'); p.chopAt = now;
      const res = t.k === 'f' ? 'wood' : 'stone', got = p.job === (t.k === 'f' ? 'ormonchi' : 'konchi') ? 12 : 6; t.n--; delete t.at; p[res] += got; p.st.chop++;
      if (t.n <= 0) p.tiles[a.i] = { k: 'g', c: t.k };
      return { got: { [res]: got }, cleared: t.n <= 0 };
    },
    plant(w, p, a, now) {
      const t = tileOf(p, a.i); need(t.k === 'g', 'Faqat ochiq yerga ekiladi'); pay(p, { coin: 20 });
      p.tiles[a.i] = { k: 'f', n: 0, at: now }; p.st.planted++; return {};
    },
    build(w, p, a, now) {
      const t = tileOf(p, a.i), b = String(a.b); need(Object.hasOwn(B, b), 'Bunday bino yo’q');
      need(t.k === 'g', 'Avval yerni tozalang'); need(p.lvl >= B[b].L, `Bu bino "${LN[B[b].L]}" darajasida ochiladi`);
      if (b === 'qasr') need(!p.tiles.some((x) => x.b === 'qasr'), 'Bitta yerga bitta qasr quriladi');
      pay(p, cost(b, 1)); p.tiles[a.i] = { k: 'b', b, l: 1, u: now + speed(w, p) * buildMs(b, 1), ...(B[b].j ? { w: 0 } : {}) };
      return { until: p.tiles[a.i].u };
    },
    upgrade(w, p, a, now) {
      const q = a.p && a.p !== p.id ? other(w, p, a.p) : p, t = tileOf(q, a.i);
      need(t.k === 'b', 'Bu yerda bino yo’q'); need((t.o || q.id) === p.id, 'Bu bino sizniki emas'); need(!t.u, 'Bino qurilyapti');
      need(t.l < MAXL, 'Bu eng yuqori daraja'); if (q === p) need(p.lvl >= Math.min(6, B[t.b].L + t.l - 1), `Avval "${LN[Math.min(6, B[t.b].L + t.l - 1)]}" bo’ling`);
      pay(p, cost(t.b, t.l + 1)); t.l++; t.u = now + speed(w, p) * buildMs(t.b, t.l); t.s = 0; q.rev = ++w.rev; return { until: t.u };
    },
    raze(w, p, a) {
      const t = tileOf(p, a.i); need(t.k === 'b', 'Bu yerda bino yo’q'); need(!t.o, 'Bu bino boshqa odamniki');
      const back = Math.round(value(t.b, lvlOf(t) || 1) * 0.35); p.coin += back; p.tiles[a.i] = { k: 'g' };
      p.pop = Math.min(p.pop, Math.max(0, stats(w, p).cap)); trimJobs(p); trimZ(p); p.arm = Math.min(p.arm, armCap(p)); trimHerd(p); return { got: { coin: back } };
    },
    hire(w, p, a) {
      const t = tileOf(p, a.i); need(done(t) && !t.o && B[t.b].j, 'Bu yerga ishchi kerak emas');
      const d = a.d < 0 ? -1 : 1;
      if (d > 0) { need((t.w || 0) + (t.z || 0) < slots(t), 'Ish o’rni to’ldi'); need(freePop(p) > 0, 'Bo’sh aholi yo’q. Uy quring yoki kuting'); pay(p, { coin: 10 }); t.w = (t.w || 0) + 1; p.st.hired++; }
      else { need(t.w > 0, 'Ishchi yo’q'); t.w--; }
      return {};
    },
    tax(w, p, a) { p.tax = int(a.v, 0, TAXMAX); p.st.tax++; return {}; },
    collect(w, p, a, now) { const n = Math.floor(p.chest); need(n > 0, 'Hali pul yig’ilmadi'); p.coin += n; p.chest -= n; p.col = now; p.wk.e += n; p.st.collect++; return { got: { coin: n } }; },
    trade(w, p, a, now) {
      const k = String(a.r); need(Object.hasOwn(BASE, k), 'Bunday mol yo’q'); const n = int(a.n, 1, 2000), m = market(w, now);
      if (a.buy) {
        need(k === 'tool' || p[k] + n <= stats(w, p).store, 'Omborga sig’maydi'); const s = Math.ceil(buySum(m, k, n)); need(p.coin >= s, 'Pul yetmaydi');
        p.coin -= s; p.wk.e -= s; p[k] += n; m[k] = Math.min(2.2, m[k] * Math.exp(n / deep(k))); return { got: { [k]: n }, paid: s };
      }
      need(Math.floor(p[k]) >= n, `Sizda ${Math.floor(p[k])} ta ${RN[k]} bor`); const g = Math.floor(sellSum(m, k, n) * (p.job === 'savdogar' ? 1.12 : 1)), x = cityTax(w, p, g), s = g - x;
      p[k] -= n; p.coin += s; p.wk.e += s; m[k] = Math.max(0.35, m[k] * Math.exp(-n / deep(k))); p.st.sold += n; return { got: { coin: s }, ...(x ? { txt: `Hokim solig’i: ${fmt(x)} so’m` } : {}) };
    },
    judge(w, p, a, now) {
      const j = p.cases.findIndex((c) => c.id === a.id); need(j >= 0, 'Bu ish yopilgan'); const c = p.cases[j], g = CASES[c.c].g, v = int(a.v, 0, 2);
      p.cases.splice(j, 1); p.st.judged++;
      const small = 8 + p.lvl * 7, big = small * 3; let coin = 0, mood = 0;
      if (v === 0) mood = g ? -2 : 3; else { coin = g ? (v === 1 ? small : big) : 0; mood = g ? (v === 1 ? 2 : -2) : v === 1 ? -6 : -11; }
      p.coin += coin; p.mood = Math.max(-30, Math.min(15, p.mood + mood));
      const txt = g ? (v ? 'To’g’ri: u aybdor edi.' : 'U aybdor edi, jazosiz qoldi.') : v ? 'U aybsiz edi! Aholi norozi, jarima qaytarildi.' : 'To’g’ri: u aybsiz edi.';
      return { got: coin ? { coin } : {}, mood, right: g ? v > 0 : v === 0, txt };
    },
    sale(w, p, a, now) {
      const q = a.p && a.p !== p.id ? other(w, p, a.p) : p, t = tileOf(q, a.i); need(done(t) && !t.u, 'Bino hali bitmagan'); need((t.o || q.id) === p.id, 'Bu bino sizniki emas');
      need(!B[t.b].x, 'Bu bino sotilmaydi'); const s = int(a.s || 0, 0, 1e7);
      if (s) {
        const v = value(t.b, t.l); need(s >= v * 0.5 && s <= v * 3, `Narx ${fmt(Math.ceil(v * 0.5))} dan ${fmt(v * 3)} gacha bo’lsin`);
        if (q === p) need(p.tiles.filter((x) => x.o || x.s).length < SALEMAX * p.cells.length, `Yeringizdan ko’pi bilan ${SALEMAX} ta bino sotiladi`);
      }
      t.s = s; q.rev = ++w.rev; return {};
    },
    buy(w, p, a, now) {
      const q = plotOf(w, a.p); need(q, 'Bunday o’yinchi yo’q'); const t = tileOf(q, a.i); need(t.k === 'b' && t.s > 0, 'Bu bino sotuvda emas');
      const sid = t.o || q.id; need(sid !== p.id, 'Bu bino o’zingizniki'); need(!a.s || a.s === t.s, 'Narx o’zgardi, qaytadan ko’ring'); need(p.coin >= t.s, `Pul yetmaydi: yana ${fmt(t.s - p.coin)} so’m kerak`);
      const s = t.s, seller = w.plots[sid]; p.coin -= s; if (seller) { settle(w, seller, now); seller.coin += s; seller.st.deals++; seller.rev = ++w.rev; news(seller, now, `${p.name} "${B[t.b].n}"ni ${fmt(s)} so’mga oldi`, 'coin'); }
      t.s = 0; if (q.id === p.id) { delete t.o; if (B[t.b].j) t.w = 0; } else { t.o = p.id; delete t.w; } delete t.z;
      p.st.deals++; q.rev = ++w.rev; say(w, now, p, `${seller ? seller.name + 'dan ' : ''}${B[t.b].n} sotib oldi: ${fmt(s)} so’m`); return { paid: s };
    },
    help(w, p, a, now) {
      const q = other(w, p, a.p), key = 'h' + q.id; need(!(now - (p.vis[key] || 0) < 4 * HOUR), 'Bu qo’shniga yaqinda yordam bergansiz'); p.vis[key] = now; settle(w, q, now);
      const t = q.tiles.filter((x) => x.u && x.u > now).sort((x, y) => y.u - x.u)[0]; let txt;
      if (t) { t.u = now + (t.u - now) / 2; txt = `${B[t.b].n} ikki baravar tez bitadi`; news(q, now, `${p.name} qurilishga yordam berdi`, 'ok'); } else { q.food += 10; txt = '10 ta non sovg’a qildingiz'; news(q, now, `${p.name} 10 ta non olib keldi`, 'ok'); }
      p.coin += 15; p.st.helped++; q.rev = ++w.rev; return { got: { coin: 15 }, txt };
    },
    steal(w, p, a, now) {
      const q = other(w, p, a.p), key = 's' + q.id; settle(w, q, now); need(!p.clan || p.clan !== q.clan, 'U klandoshingiz');
      need(q.lvl >= 2, 'Bu yangi o’yinchi, unga tegib bo’lmaydi'); need(now - q.seen < HERE, 'Egasi o’yinda emas. Yo’q odamning yeriga tegib bo’lmaydi'); need(!(now - (p.vis[key] || 0) < 6 * HOUR), 'Bu yerga yaqinda kirgansiz, qorovul hushyor');
      q.off = q.off.filter((o) => now - o.at < 24 * HOUR); need(q.off.length < 3, 'Bugun bu yer qo’riqda'); p.vis[key] = now;
      const n = Math.min(12, Math.floor(q.wood * 0.1)); need(n > 0, 'Omborida yog’och yo’q ekan');
      const s = stats(w, q), caught = rnd(w) < 0.15 + s.police * 0.22 - (night(now) && !q.dec.lamp ? 0.08 : 0); const o = { id: w.ids++, by: p.id, n: p.name, k: n, at: now, f: 0 };
      if (caught && sue(w, p, 'steal', q.id, now, n)) { o.c = 1; o.j = 1; q.off.unshift(o); q.rev = ++w.rev; news(q, now, `Qorovul ${p.name}ni ushladi. Jazosini odamlar sudda hal qiladi`, 'coin'); return { caught: true, paid: 0, txt: 'Ushlandingiz! Jazongizni odamlar sudda hal qiladi' }; }
      if (caught) { const f = fineSum(p); p.coin -= f; q.coin += f; o.f = f; o.c = 1; q.off.unshift(o); q.rev = ++w.rev; news(q, now, `Qorovul ${p.name}ni ushladi, ${fmt(f)} so’m jarima`, 'coin'); return { caught: true, paid: f, txt: `Ushlandingiz! ${fmt(f)} so’m jarima to’ladingiz` }; }
      q.wood -= n; p.wood += n; q.off.unshift(o); q.rev = ++w.rev; news(q, now, `${p.name} ${n} ta yog’ochni o’g’irladi`, 'bad'); return { got: { wood: n }, txt: `${n} ta yog’och oldingiz. Egasi jarima yozishi mumkin` };
    },
    fine(w, p, a, now) {
      const o = p.off.find((x) => x.id === a.id); need(o && !o.f && !o.j, 'Bu ish yopilgan'); need(now - o.at < 24 * HOUR, 'Muddati o’tgan'); const q = w.plots[o.by]; need(q, 'O’yinchi topilmadi');
      if (a.court) { need(sue(w, q, 'steal', p.id, now, o.k), 'U hozir boshqa ish bo’yicha sudda'); o.j = 1; news(q, now, `${p.name} sizni sudga berdi: o’g’irlik uchun`, 'bad'); q.rev = ++w.rev; return { txt: 'Ish sudga topshirildi. 10 daqiqa ovoz beriladi' }; }
      const f = fineSum(q); o.f = f || 1; q.coin -= f; p.coin += f; news(q, now, `${p.name} sizga ${fmt(f)} so’m jarima yozdi: o’g’irlik uchun`, 'bad'); q.rev = ++w.rev; say(w, now, p, `${q.name}ga jarima yozdi`); return { got: { coin: f }, txt: `${q.name} ${fmt(f)} so’m to’ladi` };
    },
    // ---- josus: hech narsa olib ketmaydi, faqat bilib keladi
    spy(w, p, a, now) {
      const q = other(w, p, a.p), key = 'j' + q.id; need(p.lvl >= 2, 'Josus "Qishloq" darajasidan yuboriladi'); need(!p.clan || p.clan !== q.clan, 'U klandoshingiz'); need(q.lvl >= 2, 'Bu yangi o’yinchi, unga tegib bo’lmaydi');
      need(now - (p.vis[key] || 0) >= SPYT, `Bu yerga yana ${Math.ceil((p.vis[key] + SPYT - now) / MIN)} daqiqadan keyin josus yuborasiz`); pay(p, { coin: spyCost(q) }); p.vis[key] = now; p.st.spy = (p.st.spy || 0) + 1; settle(w, q, now); q.rev = ++w.rev;
      if (rnd(w) >= spyOdds(w, q)) { const f = fineSum(p); p.coin -= f; q.coin += f; news(q, now, `${p.name}ning josusini ushladingiz: +${fmt(f)} so’m jarima`, 'coin'); return { caught: true, paid: f, txt: `Josusingiz ushlandi! ${q.name}ga ${fmt(f)} so’m jarima to’ladingiz` }; }
      for (const k in p.spy) if (now - p.spy[k].at > SPYT || !w.plots[k]) delete p.spy[k];
      p.spy[q.id] = { at: now, coin: Math.floor(q.coin), chest: Math.floor(q.chest), wood: Math.floor(q.wood), stone: Math.floor(q.stone), food: Math.floor(q.food), water: Math.floor(q.water), z: q.z }; return { txt: 'Josusingiz hammasini bilib keldi' };
    },
    // ---- kazino va poyga
    dice(w, p, a, now) {
      const k = int(a.k, 0, 2), s = stake(w, p, a, now), x = 1 + Math.floor(rnd(w) * 6), y = 1 + Math.floor(rnd(w) * 6), n = x + y, win = k === (n < 7 ? 0 : n === 7 ? 1 : 2), g = win ? Math.floor(s * DICE[k].x) : 0; p.coin += g;
      return { dice: [x, y], win: g, paid: s };
    },
    rbet(w, p, a, now) {
      const R = w.race, h = int(a.h, 0, 5); need(R && now < R.at - RACELOCK, 'Bu poygaga tikish tugadi, keyingisini kuting'); need(!R.bets[p.id], 'Bu poygaga tikkansiz'); need(!a.r || a.r === R.id, 'Bu poyga boshlanib ketdi');
      const s = stake(w, p, a, now); R.bets[p.id] = { h, s }; return { txt: `${R.h[h].n}ga ${fmt(s)} so’m tikdingiz` };
    },
    // ---- bank
    bput(w, p, a, now) { const n = int(a.n, 1, 1e7), k = p.bank; accrue(p, now); need(p.coin >= n, 'Pul yetmaydi'); need(k.d + n <= BANK.cap * p.lvl, `Bankka ko’pi bilan ${fmt(BANK.cap * p.lvl)} so’m qo’yiladi`); p.coin -= n; k.d += n; k.s = now; p.st.bank = 1; return { txt: `Bankda ${fmt(k.d)} so’m` }; },
    bget(w, p, a, now) { const k = p.bank; accrue(p, now); const n = Math.min(int(a.n, 1, 1e7), Math.floor(k.d)); need(n > 0, 'Bankda pulingiz yo’q'); k.d -= n; p.coin += n; return { got: { coin: n } }; },
    loan(w, p, a, now) {
      const m = loanMax(p), n = int(a.n, 100, 1e6); need(p.lvl >= BANK.L, 'Qarz "Qishloq" darajasidan beriladi'); need(!p.bank.l, 'Avval eski qarzni uzing'); need(n <= m, `Sizga ko’pi bilan ${fmt(m)} so’m qarz beriladi`);
      p.bank.l = { s: Math.ceil(n * (1 + BANK.fee)), at: now, due: now + BANK.term }; p.coin += n; return { got: { coin: n } };
    },
    repay(w, p, a) { const l = p.bank.l; need(l, 'Qarzingiz yo’q'); const n = Math.min(int(a.n, 1, 1e7), l.s); need(p.coin >= n, `Pul yetmaydi: yana ${fmt(n - p.coin)} so’m kerak`); p.coin -= n; l.s -= n; if (l.s <= 0) p.bank.l = null; return { txt: p.bank.l ? `Yana ${fmt(l.s)} so’m qoldi` : 'Qarzingiz uzildi. Rahmat!' }; },
    // ---- sud va qamoq
    verdict(w, p, a) {
      const c = w.court.find((x) => x.id === a.id), v = int(a.v, 0, 2); need(c, 'Bu ish yopilgan'); need(c.who !== p.id, 'O’z ishingizga ovoz bera olmaysiz'); need(p.lvl >= 2, 'Ovoz "Qishloq" darajasidan beriladi');
      const first = c.v[p.id] === undefined; c.v[p.id] = v; if (first) p.coin += COURT.pay; return { ...(first ? { got: { coin: COURT.pay } } : {}), txt: 'Ovozingiz qabul qilindi' };
    },
    bail(w, p, a, now) { need(p.jail > now, 'Siz ozodsiz'); const c = bailSum(p); pay(p, { coin: c }); w.city.fund += c; p.jail = 0; return { paid: c, txt: 'Garov to’landi, ozodsiz' }; },
    // ---- bezaklar (tangani server oldindan tekshiradi va yechadi)
    dbuy(w, p, a) { const k = String(a.k); need(Object.hasOwn(DEC, k), 'Bunday bezak yo’q'); need((p.dec[k] || 0) < DEC[k].max, DEC[k].max > 1 ? `Ko’pi bilan ${DEC[k].max} ta olinadi` : 'Bu bezak sizda bor'); p.dec[k] = (p.dec[k] || 0) + 1; return { txt: DEC[k].tile ? `${DEC[k].n} olindi. Endi bo’sh katakka qo’ying` : `${DEC[k].n} o’rnatildi` }; },
    dput(w, p, a) { const k = String(a.k), t = tileOf(p, a.i); need(Object.hasOwn(DEC, k) && DEC[k].tile, 'Bunday bezak yo’q'); need(t.k === 'g', 'Avval yerni tozalang'); need(decFree(p, k) > 0, 'Avval bezakni sotib oling'); p.tiles[a.i] = { k: 'd', d: k }; return {}; },
    dtake(w, p, a) { const t = tileOf(p, a.i); need(t.k === 'd', 'Bu yerda bezak yo’q'); p.tiles[a.i] = { k: 'g' }; return { txt: 'Bezak omborga olindi' }; },
    // ---- port
    shipbuy(w, p) { const c = SHIP[p.ship]; need(c, `Ko’pi bilan ${SHIP.length} ta kema`); need(p.lvl >= SHIPL, `Port "${LN[SHIPL]}" darajasida ochiladi`); pay(p, c); p.ship++; say(w, p.t, p, p.ship > 1 ? `${p.ship}-kemasini oldi` : 'kema sotib oldi'); return { txt: 'Kema tayyor!' }; },
    sail(w, p, a, now) {
      const g = String(a.g), to = int(a.to, 0, PORT.length - 1), c = int(a.c || 0, 0, CREW); need(Object.hasOwn(HOLD, g), 'Bunday mol yo’q'); const n = int(a.n, 1, 2000); need(p.ship > 0, 'Avval kema sotib oling'); need(w.ships.filter((s) => s.by === p.id).length < p.ship, 'Hamma kemangiz dengizda');
      need(n <= HOLD[g], `Kemaga ${HOLD[g]} ta ${RN[g]} sig’adi`); need(p[g] >= n, `Sizda ${Math.max(0, Math.floor(p[g]))} ta ${RN[g]} bor`); need(p.arm >= c, 'Buncha askar yo’q'); p[g] -= n; p.arm -= c; p.st.sail = (p.st.sail || 0) + 1;
      const hit = rnd(w) < risk(w, p, to) ? (rnd(w) < repel(c) ? 2 : 1) : 0; w.ships.push({ id: w.ids++, by: p.id, g, n, to, c, t: now, at: now + PORT[to].m * MIN, hit }); return { txt: `Kema yo’lga chiqdi: ${PORT[to].n}` };
    },
    // ---- klan mo'jizasi
    monew(w, p, a, now) {
      const c = lead(w, p), k = String(a.k); need(Object.hasOwn(MO, k), 'Bunday mo’jiza yo’q'); need(c.m.length >= 2, 'Mo’jiza uchun klanda kamida 2 kishi bo’lsin'); need(!c.mo.some((m) => m.k === k), 'Bu mo’jiza klaningizda bor'); need(c.mo.every((m) => m.done), 'Avval boshlagan mo’jizangizni bitiring'); need(c.mo.length < clanLvl(c), `Yana qurish uchun klan ${c.mo.length + 1}-darajaga chiqsin`);
      const used = new Set(); for (const u in w.clans) for (const m of w.clans[u].mo) used.add(m.cell); let i = 1; while (cellKind(i) !== 'mount' || used.has(i)) i++; w.far = Math.max(w.far, i); c.mo.push({ k, cell: i, g: {}, by: {}, at: now });
      for (const u of c.m) if (u !== p.id) { const q = w.plots[u]; if (q) { news(q, now, `Klan ${MO[k].n} qurishni boshladi, siz ham mol keltiring`, 'level'); q.rev = ++w.rev; } } say(w, now, p, `"${c.n}" klani bilan ${MO[k].n} qurishni boshladi`); return {};
    },
    mogive(w, p, a, now) {
      const c = clanOf(w, p.clan), m = c.mo.find((x) => !x.done && !x.u), g = String(a.g); need(m, 'Hozir qurilayotgan mo’jiza yo’q'); const M = MO[m.k].c; need(Object.hasOwn(M, g), 'Bu mol kerak emas'); const lack = M[g] - (m.g[g] || 0); need(lack > 0, 'Bu moldan yetarli yig’ildi');
      const n = Math.min(int(a.n, 1, 1e6), lack), v = n * (g === 'coin' ? 1 : BASE[g]); need(p[g] >= n, `Sizda ${g === 'coin' ? 'pul' : RN[g]} yetmaydi`); p[g] -= n; m.g[g] = (m.g[g] || 0) + n; m.by[p.id] = (m.by[p.id] || 0) + v; c.xp += v;
      if (Object.keys(M).every((k) => m.g[k] >= M[k])) { m.u = now + MOBUILD; for (const u of c.m) { const q = w.plots[u]; if (q) { news(q, now, `${MO[m.k].n} uchun hammasi yig’ildi! 30 daqiqada bitadi`, 'level'); q.rev = ++w.rev; } } } return { txt: `+${fmt(n)} ${g === 'coin' ? 'so’m' : RN[g]}: rahmat!` };
    },
    // ---- hayvonlar, ilm, dori
    abuy(w, p, a) { const k = String(a.k), n = int(a.n || 1, 1, 18); need(Object.hasOwn(ANI, k), 'Bunday hayvon yo’q'); need(herdCap(p) > 0, 'Avval molxona quring'); need(herd(p) + n <= herdCap(p), 'Molxonada joy yo’q'); pay(p, { coin: ANI[k].c * n }); p.an[k] = (p.an[k] || 0) + n; return {}; },
    asell(w, p, a) { const k = String(a.k); need(Object.hasOwn(ANI, k) && p.an[k] > 0, 'Bunday hayvoningiz yo’q'); const c = ANI[k].c * 0.5; p.an[k]--; p.coin += c; return { got: { coin: c } }; },
    tech(w, p, a) { const k = String(a.k); need(Object.hasOwn(TECH, k), 'Bunday ilm yo’q'); need(has(p, 'maktab'), 'Avval maktab quring'); const l = tl(p, k) + 1, c = techCost(l); need(c, 'Bu ilm to’liq o’rganilgan'); need(p.sci >= c.sci, `Ilm yetmaydi: yana ${Math.ceil(c.sci - p.sci)} ta kerak`); pay(p, { coin: c.coin }); p.sci -= c.sci; p.tech[k] = l; return { txt: `${TECH[k].n}: ${l}-bosqich ochildi` }; },
    heal(w, p) { const n = Math.ceil(p.sick); need(n > 0, 'Hamma sog’'); pay(p, { coin: n * PILL }); p.sick = 0; p.mood = Math.min(15, p.mood + 2); return { paid: n * PILL, txt: `${n} aholi tuzaldi` }; },
    // ---- shahar chati
    msg(w, p, a, now) {
      const t = typeof a.t === 'string' ? clean(a.t, 140) : ''; need(t, 'Xabar yozing'); need(!LINK.test(t), 'Chatga havola va @nom yozib bo’lmaydi'); p.mt = p.mt.filter((x) => now - x < 5 * MIN); need(!p.mt.length || now - p.mt[p.mt.length - 1] >= 2500, 'Sekinroq yozing'); need(p.mt.length < 15, 'Ko’p yozdingiz, biroz dam oling');
      p.mt.push(now); p.st.msg = 1; w.chat.push({ id: w.ids++, r: ++w.rev, by: p.id, at: now, t: t.replace(BAD, (x, a, b) => a + '*'.repeat(b.length)) }); if (w.chat.length > CHATN) w.chat.splice(0, w.chat.length - CHATN); return {};
    },
    mute(w, p, a) { const q = other(w, p, a.p); p.mute = p.mute.filter((x) => x !== q.id); if (a.v) { need(p.mute.length < 50, 'Ro’yxat to’la'); p.mute.push(q.id); } return { txt: a.v ? `${q.name} xabarlari endi ko’rinmaydi` : `${q.name} xabarlari yana ko’rinadi` }; },
    // ---- to'siq, yangi yer, askar
    wall(w, p) { const c = WALL[p.wall + 1]; need(c, 'Eng kuchli devor qurilgan'); need(p.lvl >= c.L, `Bu "${LN[c.L]}" darajasida ochiladi`); pay(p, c); p.wall++; say(w, p.t, p, `${c.n.toLowerCase()} qurdi`); return {}; },
    land(w, p, a, now) {
      const c = LAND[p.cells.length]; need(c, 'Bitta o’yinchida ko’pi bilan 3 ta yer bo’ladi'); need(p.lvl >= c.L, `Yangi yer "${LN[c.L]}" darajasida ochiladi`);
      const i = int(a.c, 1, ringEnd(Math.max(19, w.far + 2)) - 1); need(cellKind(i) === 'plot', 'Bu yer sotilmaydi'); need(!taken(w, i), 'Bu yer band'); pay(p, c);
      p.cells.push(i); p.tiles.push(...ground(w)); w.far = Math.max(w.far, i); say(w, now, p, 'yangi yer sotib oldi'); return { at: p.tiles.length - 19 };
    },
    train(w, p, a) {
      const n = int(a.n || 1, 1, 24), cap = armCap(p); need(cap > 0, 'Avval kazarma quring'); need(p.arm + away(w, p) + lent(w, p) + n <= cap, `Kazarmada joy yo’q: ${cap} ta askar sig’adi`); need(freePop(p) >= n, 'Bo’sh aholi yetmaydi');
      pay(p, { coin: Math.round(SOLD.coin * (p.job === 'sarkarda' ? 0.7 : 1)) * n, food: SOLD.food * n }); p.pop -= n; p.arm += n; p.st.trained += n; return {};
    },
    disband(w, p, a) { const n = int(a.n || 1, 1, 24); need(p.arm >= n, 'Buncha askar yo’q'); need(p.pop + n <= stats(w, p).cap, 'Uylarda joy yo’q'); p.arm -= n; p.pop += n; return {}; },
    attack(w, p, a, now) {
      const q = other(w, p, a.p), n = int(a.n, 1, 99); need(p.arm >= n, 'Buncha askar yo’q'); need(n >= 3, 'Kamida 3 ta askar kerak'); const why = noAttack(w, p, q, now); need(!why, why);
      p.arm -= n; p.ra = now + 10 * MIN; p.vis['a' + q.id] = now; const r = { id: w.ids++, by: p.id, to: q.id, n, t: now, at: now + march(p, n) }; w.raids.push(r);
      news(q, now, `${p.name} ${n} ta askar bilan kelyapti! ${Math.round(march(p, n) / 1000)} soniya vaqtingiz bor`, 'bad'); q.rev = ++w.rev; return { at: r.at, txt: `${n} ta askar yo’lga chiqdi` };
    },
    // ---- o'yinchilar o'rtasida mol ayirboshlash: beriladigan mol darrov ajratib qo'yiladi
    offer(w, p, a, now) {
      const ok = (x) => x === 'coin' || Object.hasOwn(BASE, x), g = String(a.g), t = String(a.t); need(ok(g) && ok(t) && g !== t, 'Ikki xil mol tanlang'); const gn = int(a.gn, 1, 5000), tn = int(a.tn, 1, 5000), pr = (x) => (x === 'coin' ? 1 : BASE[x]);
      const k = gn * pr(g) / (tn * pr(t)); need(k >= 0.2 && k <= 5, 'Narx juda adolatsiz: mollar qiymati 5 baravardan ko’p farq qilmasin'); need(w.offers.filter((o) => o.by === p.id).length < OFFERMAX + (p.job === 'savdogar' ? 3 : 0), `Ko’pi bilan ${OFFERMAX + (p.job === 'savdogar' ? 3 : 0)} ta taklif`);
      need(Math.floor(p[g]) >= gn, `Sizda ${fmt(Math.max(0, Math.floor(p[g])))} ${g === 'coin' ? 'so’m' : RN[g]} bor`); const o = { id: w.ids++, by: p.id, at: now, g, gn, t, tn };
      if (a.to) { const q = other(w, p, a.to); o.to = q.id; news(q, now, `${p.name} sizga ayirboshlash taklif qildi`, 'coin'); q.rev = ++w.rev; }
      p[g] -= gn; w.offers.unshift(o); return {};
    },
    unoffer(w, p, a) { const i = w.offers.findIndex((o) => o.id === a.id && o.by === p.id); need(i >= 0, 'Taklif yopilgan'); const [o] = w.offers.splice(i, 1); p[o.g] += o.gn; return {}; },
    accept(w, p, a, now) {
      const i = w.offers.findIndex((o) => o.id === a.id); need(i >= 0, 'Bu taklif yopilgan'); const o = w.offers[i]; need(o.by !== p.id, 'Bu o’zingizning taklifingiz'); need(!o.to || o.to === p.id, 'Bu taklif boshqa odamga');
      need(Math.floor(p[o.t]) >= o.tn, `Sizda ${o.t === 'coin' ? 'pul' : RN[o.t]} yetmaydi`); if (o.g !== 'coin' && o.g !== 'tool') need(p[o.g] + o.gn <= stats(w, p).store, 'Omborga sig’maydi');
      const q = w.plots[o.by]; w.offers.splice(i, 1); p[o.t] -= o.tn; p[o.g] += o.gn; p.st.swaps++; const gv = o.g === 'coin' ? 0 : o.gn * BASE[o.g], tv = o.t === 'coin' ? 0 : o.tn * BASE[o.t]; p.wk.e += tv - gv; if (q) q.wk.e += gv - tv; // haftalik hisob: do'stdan arzon olingan mol daromad bo'lib ko'rinmasin
      if (q) { settle(w, q, now); q[o.t] += o.tn; q.st.swaps++; q.rev = ++w.rev; news(q, now, `${p.name} taklifingizni oldi: +${fmt(o.tn)} ${o.t === 'coin' ? 'so’m' : RN[o.t]}`, 'coin'); } return { got: { [o.g]: o.gn } };
    },
    // ---- qora bozor
    zbuy(w, p, a, now) { need(p.lvl >= 2, 'Qora bozor "Qishloq" darajasida ochiladi'); const b = black(w, now), c = zPrice(b); need(b.n > 0, 'Hozir hech kim yo’q, keyinroq keling'); need(p.z < SLAVEMAX, `Ko’pi bilan ${SLAVEMAX} ta`); pay(p, { coin: c }); b.n--; p.z++; p.heat = Math.min(100, p.heat + 4); return { paid: c }; },
    zsell(w, p, a, now) { need(p.z > 0, 'Sizda qul yo’q'); const b = black(w, now), c = Math.round(zPrice(b) * 0.6); b.n = Math.min(20, b.n + 1); p.z--; trimZ(p); p.coin += c; p.heat = Math.min(100, p.heat + 4); return { got: { coin: c } }; },
    zfree(w, p) { need(p.z > 0, 'Sizda qul yo’q'); need(p.pop < stats(w, p).cap, 'Unga uy kerak: uylarda joy yo’q'); p.z--; trimZ(p); p.pop++; p.mood = Math.min(15, p.mood + 4); return { txt: 'Ozod qilindi. Endi u erkin aholi' }; },
    zput(w, p, a) {
      const t = tileOf(p, a.i); need(done(t) && !t.o && B[t.b].j, 'Bu yerga ishchi kerak emas');
      if (a.d < 0) { need(t.z > 0, 'Bu yerda qul yo’q'); t.z--; } else { need((t.w || 0) + (t.z || 0) < slots(t), 'Ish o’rni to’ldi'); need(p.z > zBusy(p), 'Bo’sh qul yo’q'); t.z = (t.z || 0) + 1; } return {};
    },
    bribe(w, p, a, now) { need(p.heat >= 10, 'Hozir xavf yo’q'); need(now >= p.br, 'Mirshab hozir pul olmaydi, birozdan keyin urining'); const c = 60 * p.lvl; pay(p, { coin: c }); p.heat = Math.max(0, p.heat - 50); p.br = now + 5 * MIN; return { paid: c, txt: 'Mirshab ko’z yumdi. Xavf kamaydi' }; },
    // ---- kasb
    job(w, p, a, now) {
      const k = String(a.k); need(Object.hasOwn(JOB, k), 'Bunday kasb yo’q'); need(p.lvl >= 2, 'Kasb "Qishloq" darajasida tanlanadi'); need(p.job !== k, 'Bu allaqachon sizning kasbingiz');
      if (p.job) { need(now >= p.jobAt + JOBT, `Kasbni 3 kunda bir marta almashtirsa bo’ladi: yana ${Math.ceil((p.jobAt + JOBT - now) / HOUR)} soat`); pay(p, { coin: JOBC }); }
      p.job = k; p.jobAt = now; say(w, now, p, `${JOB[k].n.toLowerCase()} bo’ldi`); return {};
    },
    note(w, p, a) { p.note = a.v ? 1 : 0; return {}; },
    // ---- voqealar
    douse(w, p, a, now) {
      const q = a.p && a.p !== p.id ? other(w, p, a.p) : p; need(q.fire, 'Yong’in o’chirilgan'); need(p.water >= FIREW, `Suv yetmaydi: ${FIREW} ta kerak`);
      const b = B[q.tiles[q.fire.i].b].n; p.water -= FIREW; q.fire = null; q.rev = ++w.rev; if (q === p) return { txt: `${b} qutqarildi!` };
      p.coin += 40; p.st.helped++; news(q, now, `${p.name} yong’inni o’chirib berdi`, 'ok'); return { got: { coin: 40 }, txt: `${q.name}ning binosini qutqardingiz` };
    },
    caravan(w, p, a, now) {
      need(evOn(w, 'karvon', now), 'Karvon ketib bo’lgan'); const e = w.ev, k = e.g, mine = e.by[p.id] || 0, n = int(a.n, 1, 2000); need(e.left > 0, 'Karvon yuki to’ldi'); need(n <= e.left, `Karvonga yana ${e.left} ta sig’adi`);
      need(mine + n <= e.max, `Bitta odamdan ko’pi bilan ${e.max} ta oladi`); need(p[k] >= n, `Sizda ${Math.floor(p[k])} ta ${RN[k]} bor`); const s = n * e.price; p[k] -= n; e.left -= n; e.by[p.id] = mine + n; p.coin += s; p.wk.e += s; return { got: { coin: s } };
    },
    treasure(w, p, a, now) { need(evOn(w, 'xazina', now), 'Xazinani boshqa odam oldi'); const s = 100 + 60 * p.lvl; w.ev.end = now; p.coin += s; say(w, now, p, `xazinani birinchi topdi: ${fmt(s)} so’m`); return { got: { coin: s } }; },
    // ---- klan
    cnew(w, p, a, now) {
      need(!p.clan, 'Siz klandasiz'); need(p.lvl >= CLAN.L, 'Klan "Qishloq" darajasida ochiladi'); const n = clean(a.n, 18); need(n.length >= 3, 'Nom kamida 3 harf bo’lsin'); need(!Object.values(w.clans).some((c) => c.n.toLowerCase() === n.toLowerCase()), 'Bunday klan bor');
      pay(p, { coin: CLAN.coin }); const id = w.ids++; w.clans[id] = { id, n, by: p.id, m: [p.id], req: [], box: 0, xp: 0, at: now, won: 0, mo: [] }; enterClan(w, p, w.clans[id]); say(w, now, p, `"${n}" klanini ochdi`); return {};
    },
    cask(w, p, a, now) {
      const c = clanOf(w, a.c); need(!p.clan, 'Avval o’z klaningizdan chiqing'); need(p.lvl >= CLAN.L, 'Klanga "Qishloq" darajasida kiriladi'); need(c.m.length < CLAN.max, 'Klan to’la');
      if (p.inv[c.id]) { c.m.push(p.id); enterClan(w, p, c); say(w, now, p, `"${c.n}" klaniga kirdi`); return { txt: 'Klanga kirdingiz' }; }
      need(!c.req.includes(p.id), 'So’rovingiz yuborilgan'); need(c.req.length < 20, 'So’rovlar ko’p, keyinroq urining'); c.req.push(p.id); const b = w.plots[c.by]; if (b) { news(b, now, `${p.name} klanga kirmoqchi`, 'coin'); b.rev = ++w.rev; } return { txt: 'So’rov yuborildi' };
    },
    cok(w, p, a, now) {
      const c = lead(w, p), id = String(a.p), i = c.req.findIndex((x) => String(x) === id); need(i >= 0, 'So’rov yopilgan'); c.req.splice(i, 1); const q = w.plots[id]; if (!a.v) return {};
      need(q && !q.clan, 'U boshqa klanga kirgan'); need(c.m.length < CLAN.max, 'Klan to’la'); c.m.push(q.id); enterClan(w, q, c); q.rev = ++w.rev; news(q, now, `Sizni "${c.n}" klaniga qabul qilishdi`, 'level'); return {};
    },
    cinv(w, p, a, now) { const c = lead(w, p), q = other(w, p, a.p); need(!q.clan, 'U boshqa klanda'); need(q.lvl >= CLAN.L, 'U hali "Qishloq" emas'); need(c.m.length < CLAN.max, 'Klan to’la'); need(!q.inv[c.id], 'Taklif yuborilgan'); q.inv[c.id] = now; news(q, now, `${p.name} sizni "${c.n}" klaniga chaqiryapti`, 'coin'); q.rev = ++w.rev; return { txt: 'Taklif yuborildi' }; },
    cout(w, p, a, now) {
      let q = p; const c = clanOf(w, p.clan); if (a.p && String(a.p) !== String(p.id)) { lead(w, p); q = other(w, p, a.p); need(q.clan === c.id, 'U klaningizda emas'); news(q, now, `Sizni "${c.n}" klanidan chiqarishdi`, 'bad'); }
      need(!w.wars.some((x) => x.on && x.s[c.id] !== undefined), 'Urush tugaguncha klan tarkibi o’zgarmaydi'); leaveClan(w, q, c, now); q.rev = ++w.rev; return {};
    },
    cgive(w, p, a) { const c = clanOf(w, p.clan), n = int(a.n, 10, 1e6); need(p.coin >= n, 'Pul yetmaydi'); const l = clanLvl(c); p.coin -= n; c.box += n; c.xp += n; return { txt: clanLvl(c) > l ? `Klan ${clanLvl(c)}-darajaga chiqdi!` : 'Rahmat! Klan xazinasi to’ldi' }; },
    gift(w, p, a, now) {
      const q = other(w, p, a.p), k = String(a.k), n = int(a.n, 1, 5000); need(p.clan && p.clan === q.clan, 'Faqat klandoshga yuboriladi'); need(k === 'coin' || Object.hasOwn(BASE, k), 'Bunday mol yo’q'); need(p[k] >= n, 'Sizda buncha yo’q');
      const v = n * (k === 'coin' ? 1 : BASE[k]), G = giftDay(p, now), H = giftDay(q, now); need(G.s + v <= giftMax(p), `Bugun yana ${fmt(Math.max(0, giftMax(p) - G.s))} so’mlik yubora olasiz`); need(H.r + v <= giftMax(q) * 2, 'U bugun yetarli yordam oldi');
      if (k !== 'coin' && k !== 'tool') { settle(w, q, now); need(q[k] + n <= stats(w, q).store, 'Uning omboriga sig’maydi'); } p[k] -= n; q[k] += n; G.s += v; H.r += v; if (k !== 'coin') q.wk.e -= v; q.rev = ++w.rev; news(q, now, `${p.name} sizga ${fmt(n)} ${k === 'coin' ? 'so’m' : RN[k]} yubordi`, 'coin'); return { txt: 'Yuborildi' };
    },
    lend(w, p, a, now) {
      const q = other(w, p, a.p), n = int(a.n, 1, 99); need(p.clan && p.clan === q.clan, 'Faqat klandoshga yuboriladi'); need(p.arm >= n, 'Buncha askar yo’q'); need(guests(q) + n <= CLAN.guests, `Unga ko’pi bilan ${CLAN.guests} ta mehmon askar sig’adi`);
      p.arm -= n; q.g[p.id] = (q.g[p.id] || 0) + n; q.rev = ++w.rev; news(q, now, `${p.name} himoyangizga ${n} ta askar yubordi`, 'ok'); return { txt: `${n} ta askar ${q.name}ni qo’riqlaydi` };
    },
    recall(w, p, a) { const q = other(w, p, a.p); need(q.g[p.id], 'U yerda askaringiz yo’q'); need(!w.raids.some((r) => r.to === q.id), 'Hozir u yerga hujum ketyapti'); p.arm += q.g[p.id]; delete q.g[p.id]; q.rev = ++w.rev; return {}; },
    war(w, p, a, now) {
      const c = lead(w, p), d = clanOf(w, a.c); need(c !== d, 'Bu o’z klaningiz'); need(c.m.length >= 2 && d.m.length >= 2, 'Ikkala klanda kamida 2 kishi bo’lsin'); need(!w.wars.some((x) => x.s[c.id] !== undefined || (x.on && x.s[d.id] !== undefined)), 'Klanlardan biri band');
      need(c.box >= CLAN.stake, `Klan xazinasida ${CLAN.stake} so’m bo’lsin`); c.box -= CLAN.stake; w.wars.push({ id: w.ids++, a: c.id, b: d.id, s: { [c.id]: 0, [d.id]: 0 }, end: now + DAY, on: 0 }); const b = w.plots[d.by]; if (b) { news(b, now, `"${c.n}" klani urushga chaqiryapti`, 'bad'); b.rev = ++w.rev; } return { txt: 'Chaqiruv yuborildi' };
    },
    warok(w, p, a, now) {
      const c = lead(w, p), i = w.wars.findIndex((x) => x.id === a.id && !x.on && (x.b === c.id || x.a === c.id)); need(i >= 0, 'Chaqiruv yopilgan'); const x = w.wars[i], d = w.clans[x.a];
      if (!a.v || x.a === c.id) { w.wars.splice(i, 1); if (d) d.box += CLAN.stake; const b = d && w.plots[d.by]; if (b && b !== p) { news(b, now, `"${c.n}" klani urushni rad etdi`, ''); b.rev = ++w.rev; } return {}; }
      need(!w.wars.some((y) => y.on && (y.s[x.a] !== undefined || y.s[x.b] !== undefined)), 'Klanlardan biri urushda'); need(c.m.length >= 2 && d.m.length >= 2, 'Ikkala klanda kamida 2 kishi bo’lsin'); need(c.box >= CLAN.stake, `Klan xazinasida ${CLAN.stake} so’m bo’lsin`); c.box -= CLAN.stake; x.on = 1; x.t = now; x.end = now + CLAN.war;
      for (const u of [...c.m, ...d.m]) { const q = w.plots[u]; if (q) { news(q, now, `"${d.n}" va "${c.n}" klanlari urushi boshlandi: 24 soat`, 'bad'); q.rev = ++w.rev; } } say(w, now, p, `"${d.n}" bilan klan urushini boshladi`); return {};
    },
    // ---- hokim
    run(w, p) { const e = w.city.el; need(p.lvl >= MAYOR.L, 'Nomzod "Mahalla" darajasida bo’lsin'); need(!e.c[p.id], 'Siz nomzodsiz'); need(Object.keys(e.c).length < 12, 'Nomzodlar ko’p'); pay(p, { coin: MAYOR.coin }); e.c[p.id] = 1; say(w, p.t, p, 'hokimlikka nomzod bo’ldi'); return {}; },
    vote(w, p, a, now) { const e = w.city.el, k = String(a.p); need(Object.hasOwn(e.c, k), 'U nomzod emas'); need(p.lvl >= 2, 'Ovoz "Qishloq" darajasidan beriladi'); need(now - p.joined >= DAY, 'Yer olganingizga 1 kun bo’lgach ovoz berasiz'); e.v[p.id] = w.plots[k].id; return { txt: 'Ovozingiz qabul qilindi' }; },
    ctax(w, p, a, now) { const c = w.city; need(c.id === p.id, 'Siz hokim emassiz'); const v = int(a.v, 0, MAYOR.tax); need(now >= (c.at || 0), 'Soliqni 3 soatda bir marta o’zgartirsa bo’ladi'); if (v !== c.tax) { c.tax = v; c.at = now + 3 * HOUR; say(w, now, p, `bozor solig’ini ${v}% qildi`); } return {}; },
    cfest(w, p, a, now) {
      const c = w.city, k = a.k === 'savdo' ? 'savdo' : 'bayram'; need(c.id === p.id, 'Siz hokim emassiz'); need(!w.ev, 'Hozir boshqa voqea bor'); const s = festCost(w); need(c.fund >= s, `Shahar xazinasida ${fmt(s)} so’m kerak`);
      c.fund -= s; w.ev = { k, t: now, end: now + EV[k].m * MIN, by: {} }; say(w, now, p, k === 'savdo' ? 'savdo kunini e’lon qildi' : 'shahar bayramini e’lon qildi'); return {};
    },
    rename(w, p, a) { const s = String(a.v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20); need(s.length >= 2, 'Nom juda qisqa'); p.city = s; return {}; },
  };
  const march = (p, n) => MARCH * (1 - 0.5 * Math.min(1, (p.an?.ot || 0) / n)); // otliq askar 2 baravar tez
  const LINK = /https?:|www\.|t\.me|@\w{4,}|\w\.(uz|com|ru|net|org|me)\b/i, BAD = /(^|[^a-zа-яё’'])((?:jalab|q[o’']{1,2}toq|gandon|dalbay|dalba[ey]|blya|suka|xu[yi]|pizd|yeba|ebal|ebat|fuck|shlyux|onangni|skay|sikay|sikish|sikti|сука|бля|ху[йяе]|пизд|еба|гандон|жалаб|кутак|сикай)[a-zа-яё’']*)/gi;
  const LOCKED = new Set(['steal', 'spy', 'attack', 'zbuy', 'zsell', 'dice', 'rbet', 'sail', 'help']);
  const decFree = (p, k) => (p.dec[k] || 0) - p.tiles.filter((t) => t.d === k).length;
  const bailSum = (p) => 80 * p.lvl;
  const betMax = (t) => BET.per * lvlOf(t);
  // Tikish: pulni oladi, kazino egasiga ulushini beradi
  function stake(w, p, a, now) {
    const q = other(w, p, a.p), t = tileOf(q, a.i), s = int(a.s, BET.min, 1e6); need(p.lvl >= BET.L, `O’yin "${LN[BET.L]}" darajasidan ochiladi`); need(t.b === 'kazino' && done(t), 'Bu yerda kazino yo’q'); need(!t.x, 'Kazino hozir yopiq'); need(s <= betMax(t), `Bu kazinoda ko’pi bilan ${betMax(t)} so’m tikiladi`);
    const d = dayNo(now); if (p.bet.d !== d) p.bet = { d, n: 0 }; need(p.bet.n < BET.day, 'Bugunga yetar. Ertaga yana keling'); need(p.coin >= s, 'Pul yetmaydi'); p.bet.n++; p.coin -= s;
    const c = s * BET.cut; settle(w, q, now); q.coin += c; t.e = (t.e || 0) + c; q.rev = ++w.rev; return s;
  }
  // Bank foizi: omonat egasi oxirgi kirganidan keyin bir kungacha o’sadi
  function accrue(p, now) { const k = p.bank, end = Math.min(now, p.seen + BANK.idle); if (k.d > 0 && end > k.t) k.d = Math.min(Math.max(k.d, BANK.cap * p.lvl), k.d * (1 + BANK.rate * (end - k.t) / HOUR)); k.t = Math.max(k.t, now); }
  const own = (p) => p.tiles.map((t, i) => ({ t, i, v: t.k === 'b' && !t.o && lvlOf(t) > 0 ? value(t.b, lvlOf(t)) : 0 })).filter((x) => x.v > 0);
  const loanMax = (p) => Math.floor(Math.min(BANK.max * p.lvl, own(p).reduce((a, x) => a + x.v, 0) * 0.5) / 50) * 50;
  function collectLoan(w, p, now) {
    const l = p.bank.l; settle(w, p, now); accrue(p, now); const take = (o, k) => { const x = Math.min(l.s, Math.max(0, Math.floor(o[k]))); o[k] -= x; l.s -= x; }; take(p.bank, 'd'); take(p, 'coin'); take(p, 'chest'); p.rev = ++w.rev;
    if (l.s <= 0) { p.bank.l = null; news(p, now, 'Qarz muddati keldi: bank pulini hisobingizdan oldi, qarz yopildi', ''); return; }
    if (now < l.due + BANK.grace) { if (!l.w) { l.w = 1; news(p, now, `Qarz muddati o’tdi! 12 soat ichida ${fmt(l.s)} so’m to’lang, bo’lmasa bank binongizni oladi`, 'bad'); } return; }
    const L = own(p).sort((a, b) => a.v - b.v), x = L.find((y) => y.v * 0.6 >= l.s) || L[L.length - 1]; let b = 0;
    if (x) { b = Math.max(0, Math.floor(x.v * 0.6 - l.s)); p.tiles[x.i] = { k: 'g' }; p.coin += b; if (p.fire?.i === x.i) p.fire = null; p.pop = Math.min(p.pop, Math.max(0, stats(w, p).cap)); trimJobs(p); trimZ(p); p.arm = Math.min(p.arm, armCap(p)); trimHerd(p); }
    p.bank.l = null; news(p, now, x ? `Qarz to’lanmadi: bank "${B[x.t.b].n}"ni olib qo’ydi${b ? `, ortgan ${fmt(b)} so’m qaytdi` : ''}` : 'Bank qarzingizdan kechdi', 'bad'); if (x) say(w, now, p, `qarzini to’lamadi, bank ${B[x.t.b].n}ni oldi`);
  }
  // Sud: har odamga bir vaqtda bitta ish
  function sue(w, p, k, by, now, n) { if (w.court.some((c) => c.who === p.id)) return false; w.court.push({ id: w.ids++, who: p.id, k, by, n, at: now, end: now + COURT.ms, v: {} }); say(w, now, p, k === 'slave' ? 'qul savdosi uchun sudga tushdi' : 'o’g’irlik uchun sudga tushdi'); return true; }
  function judgement(w, c, now) {
    const p = w.plots[c.who], q = c.by ? w.plots[c.by] : null, n = [0, 0, 0]; if (!p) return; for (const u in c.v) n[c.v[u]]++;
    const m = Math.max(...n), v = !m || n[1] === m ? 1 : n[0] === m ? 0 : 2; let t; // teng bo’lsa jarima, keyin kechirish
    settle(w, p, now); if (v === 1) { const f = fineSum(p); p.coin -= f; if (q) { settle(w, q, now); q.coin += f; q.rev = ++w.rev; news(q, now, `Sud ${p.name}dan sizga ${fmt(f)} so’m undirdi`, 'coin'); } else w.city.fund += f; t = `Sud hukmi: ${fmt(f)} so’m jarima`; } else if (v === 2) { p.jail = now + COURT.jail; t = 'Sud hukmi: 20 daqiqa qamoq'; } else t = 'Sud sizni kechirdi';
    p.rev = ++w.rev; news(p, now, t, v ? 'bad' : 'ok'); if (q && v !== 1) { news(q, now, `Sud hukmi: ${p.name} ${v ? 'qamoqqa tushdi' : 'kechirildi'}`, ''); q.rev = ++w.rev; } say(w, now, p, ['sudda kechirildi', 'sudda jarimaga tortildi', 'sud hukmi bilan qamoqqa tushdi'][v]);
  }
  // Poyga: har 10 daqiqada 6 ta ot. Kuchlisining koeffitsiyenti kichik
  function newRace(w, now) {
    const N = [...HORSES]; for (let i = N.length - 1; i > 0; i--) { const j = Math.floor(rnd(w) * (i + 1)); [N[i], N[j]] = [N[j], N[i]]; } const k = Array.from({ length: 6 }, () => 0.35 + rnd(w)), S = k.reduce((a, b) => a + b, 0);
    w.race = { id: w.ids++, at: now + RACE, h: k.map((x, i) => ({ n: N[i], p: x / S, x: Math.floor(0.93 * S / x * 10) / 10 })), bets: {} };
  }
  function runRace(w, now) {
    const R = w.race, left = R.h.map((x, i) => i), o = []; while (left.length) { let s = rnd(w) * left.reduce((a, i) => a + R.h[i].p, 0), j = 0; while (j < left.length - 1 && (s -= R.h[left[j]].p) > 0) j++; o.push(left.splice(j, 1)[0]); }
    const won = {}; for (const u in R.bets) { const b = R.bets[u], p = w.plots[u]; if (!p) continue; const g = b.h === o[0] ? Math.floor(b.s * R.h[b.h].x) : 0; won[u] = { h: b.h, s: b.s, g }; settle(w, p, now); p.coin += g; p.rev = ++w.rev; news(p, now, g ? `Poygada ${R.h[b.h].n} birinchi keldi! +${fmt(g)} so’m` : `Poygada ${R.h[o[0]].n} yutdi, tikkan pulingiz ketdi`, ''); }
    w.raced = { id: R.id, at: now, h: R.h.map((x) => ({ n: x.n, x: x.x })), o, won }; newRace(w, now);
  }
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const clanOf = (w, id) => { need(Object.hasOwn(w.clans, String(id)), 'Klan topilmadi'); return w.clans[id]; };
  const lead = (w, p) => { const c = clanOf(w, p.clan); need(c.by === p.id, 'Buni faqat klan boshlig’i qiladi'); return c; };
  function enterClan(w, p, c) { p.clan = c.id; p.inv = {}; for (const k in w.clans) w.clans[k].req = w.clans[k].req.filter((x) => x !== p.id); }
  function leaveClan(w, p, c, now) {
    for (const u in p.g) { const f = w.plots[u]; if (f) { f.arm += p.g[u]; f.rev = ++w.rev; } } p.g = {}; // mehmon askarlar uyiga qaytadi
    for (const u of c.m) { const q = w.plots[u]; if (q?.g[p.id]) { p.arm += q.g[p.id]; delete q.g[p.id]; q.rev = ++w.rev; } }
    c.m = c.m.filter((x) => x !== p.id); p.clan = 0;
    if (!c.m.length) { p.coin += c.box; for (const x of w.wars.filter((x) => x.b === c.id)) if (w.clans[x.a]) w.clans[x.a].box += CLAN.stake; if (w.wars.some((x) => x.a === c.id)) p.coin += CLAN.stake; w.wars = w.wars.filter((x) => x.a !== c.id && x.b !== c.id); delete w.clans[c.id]; }
    else if (c.by === p.id) { c.by = c.m[0]; const q = w.plots[c.by]; if (q) { news(q, now, `Endi siz "${c.n}" klani boshlig’isiz`, 'level'); q.rev = ++w.rev; } }
  }
  const lent = (w, p) => { if (!p.clan) return 0; const c = w.clans[p.clan]; let n = 0; if (c) for (const u of c.m) n += w.plots[u]?.g[p.id] || 0; return n; }; // klandoshlardagi askarlarim
  const warOf = (w, p, q) => (p.clan && q.clan ? w.wars.find((x) => x.on && x.s[p.clan] !== undefined && x.s[q.clan] !== undefined && p.clan !== q.clan) : null);
  const giftMax = (p) => 300 * p.lvl;
  const giftDay = (p, now) => { const d = dayNo(now); if (p.gv.d !== d) p.gv = { d, s: 0, r: 0 }; return p.gv; };
  const festCost = (w) => 300 + 40 * Object.keys(w.plots).length;
  // Hokim solig'i: bozordagi savdodan. 10% hokimga maosh, qolgani shahar xazinasiga
  function cityTax(w, p, s) { const c = w.city; if (!c.tax || !c.id || p.job === 'savdogar') return 0; const x = Math.floor(s * c.tax / 100), m = w.plots[c.id], k = m && m !== p ? Math.floor(x * 0.1) : 0; if (k) m.coin += k; c.fund += x - k; return x; }
  const spyCost = (q) => 40 + 30 * q.lvl;
  const spyOdds = (w, q) => Math.max(0.2, 0.85 - 0.12 * q.tiles.reduce((a, t) => Math.max(a, t.b === 'mirshab' && done(t) && !t.o ? lvlOf(t) : 0), 0) - 0.05 * Math.min(3, q.tiles.filter((t) => t.b === 'minora' && done(t) && !t.o).length));
  const CITY = { id: 0, name: 'Shahar' };
  // Umumiy ishlar: voqealar, klan urushi, saylov, haftalik natija
  function world(w, now) {
    const se = season(w, now); if (se !== w.sea) { w.sea = se; say(w, now, CITY, ['bahor keldi: nihollar tez o’sadi', 'yoz keldi: dalalar 50% ko’p hosil beradi', 'kuz keldi: dalalar va bozorlar 20% ko’p beradi', 'qish keldi: uylarni isitishga o’tin kerak'][se]); }
    if (w.ev && now >= w.ev.end) { w.ev = null; w.evAt = now + (35 + 25 * rnd(w)) * MIN; }
    if (!w.ev && now >= w.evAt) {
      const k = ['qurg', 'karvon', 'karvon', 'bayram', 'xazina', 'xazina'][Math.floor(rnd(w) * 6)], e = w.ev = { k, t: now, end: now + EV[k].m * MIN, by: {} };
      if (k === 'karvon') { const g = ['wood', 'stone', 'food', 'water'][Math.floor(rnd(w) * 4)], n = Math.max(1, Object.values(w.plots).filter((p) => now - p.seen < 10 * MIN).length); Object.assign(e, { g, price: BASE[g] * 2, max: Math.round(700 / BASE[g] / 10) * 10 }); e.left = Math.round(e.max * (0.5 + n / 2)); }
      say(w, now, CITY, { qurg: 'qurg’oqchilik boshlandi: quduqlar 2 baravar kam suv beradi', karvon: `karvon keldi: ${RN[e.g]} 2 baravar qimmat olinadi`, bayram: 'bayram! Bozor va choyxonalar 1,5 baravar ko’p pul beradi', xazina: 'markaziy maydonda xazina topildi, kim birinchi olsa o’shaniki' }[k]);
    }
    if (w.wars.length) for (const x of w.wars.filter((x) => x.end <= now)) {
      w.wars.splice(w.wars.indexOf(x), 1); const a = w.clans[x.a], b = w.clans[x.b]; if (!x.on) { if (a) a.box += CLAN.stake; continue; } if (!a || !b) continue;
      const sa = x.s[a.id], sb = x.s[b.id], tie = sa === sb, win = sa > sb ? a : b; if (tie) { a.box += CLAN.stake; b.box += CLAN.stake; } else { win.box += 2 * CLAN.stake; win.xp += 1000; win.won++; }
      const t = tie ? `"${a.n}" va "${b.n}" urushi durang: ${sa}:${sb}` : `"${win.n}" klani urushda yutdi: ${Math.max(sa, sb)}:${Math.min(sa, sb)}`; for (const u of [...a.m, ...b.m]) { const q = w.plots[u]; if (q) { news(q, now, t, !tie && win.m.includes(u) ? 'level' : ''); q.rev = ++w.rev; } } say(w, now, CITY, t);
    }
    for (const id in w.clans) for (const m of w.clans[id].mo) if (m.u && !m.done && now >= m.u) {
      m.done = m.u; const c = w.clans[id]; for (const u of c.m) { const q = w.plots[u]; if (q) { news(q, now, `${MO[m.k].n} bitdi! ${MO[m.k].d}`, 'level'); q.rev = ++w.rev; } } say(w, now, CITY, `"${c.n}" klani ${MO[m.k].n}ni qurib bitirdi`);
      if (!w.ev) { w.ev = { k: 'bayram', t: now, end: now + EV.bayram.m * MIN, by: {} }; }
    }
    if (!w.race) newRace(w, now); else if (now >= w.race.at) { if (Object.keys(w.race.bets).length || now - w.race.at < MIN) runRace(w, now); else newRace(w, now); }
    if (w.court.length) { const L = w.court.filter((c) => c.end <= now); if (L.length) { w.court = w.court.filter((c) => c.end > now); L.forEach((c) => judgement(w, c, now)); } }
    for (const k in w.plots) { const p = w.plots[k], l = p.bank.l; if (l && now >= l.due && (!l.w || now >= l.due + BANK.grace)) collectLoan(w, p, now); }
    const c = w.city; if (now >= c.el.end) {
      const n = {}; for (const u in c.el.v) if (c.el.c[c.el.v[u]] && w.plots[c.el.v[u]]) n[c.el.v[u]] = (n[c.el.v[u]] || 0) + 1;
      const top = Object.keys(n).sort((a, b) => n[b] - n[a] || w.plots[b].pts - w.plots[a].pts)[0], q = top && w.plots[top];
      if (q) { if (c.id !== q.id) { c.tax = Math.min(c.tax, 5); c.at = 0; } c.id = q.id; news(q, now, `Tabriklaymiz! Siz shahar hokimisiz: ${n[top]} ta ovoz`, 'level'); q.rev = ++w.rev; say(w, now, q, 'shahar hokimi etib saylandi'); } else if (!c.id || !w.plots[c.id]) { c.id = 0; c.tax = 0; }
      c.el = { end: monday(now) - now < 3 * DAY ? monday(monday(now) + 1) : monday(now), c: {}, v: {} };
    }
    if (now >= w.week.end) {
      const L = Object.values(w.plots), B2 = boards(w, now), ok = L.filter((p) => fit(p, now)), k = ok.length < 3 ? 0 : ok.length < 6 ? 1 : 3, got = new Set(), out = [];
      for (const b of ['rich', 'big']) { let i = 0; for (const p of B2[b]) { if (i >= k) break; if (got.has(p.id) || !fit(p, now)) continue; got.add(p.id); out.push({ id: p.id, n: p.name, b, i, c: PRIZE[i] }); w.pay.push({ id: p.id, c: PRIZE[i], k: w.ids++ }); news(p, now, `Haftalik reyting: ${b === 'rich' ? 'eng boy' : 'eng katta'} shahar, ${i + 1}-o’rin! +${PRIZE[i]} tanga`, 'level'); p.rev = ++w.rev; i++; } }
      w.champ = { at: now, l: out }; if (out.length) say(w, now, CITY, `hafta g’oliblari: ${out.filter((x) => !x.i).map((x) => x.n).join(', ')}`); for (const p of L) p.wk = { e: 0, d: [] }; w.week = { end: monday(now) };
    }
  }
  const boards = (w) => { const L = Object.values(w.plots); return { rich: [...L].sort((a, b) => b.wk.e - a.wk.e), big: [...L].sort((a, b) => b.pts - a.pts) }; };
  // Sovg'a olish sharti: soxta hisoblar uchun befoyda bo'lsin
  const fit = (p, now) => p.lvl >= 4 && now - p.joined >= 3 * DAY && p.wk.d.length >= 3 && p.wk.e > 0;
  // Bot xabari uchun: egasi yo'q shahar hozir qanday ahvolda (asl holat o'zgarmaydi)
  function peek(w, id, now) {
    const p = JSON.parse(JSON.stringify(w.plots[id])), W = { ...w, feed: [], city: w.city }; const f0 = p.food, w0 = p.water, n0 = p.news.length ? p.news[0].at : 0; settle(W, p, now); const s = stats(W, p, false);
    const left = (v, inc, dec) => (dec > inc ? v / (dec - inc) : 1e9);
    return { chest: Math.floor(p.chest), full: now - p.col >= OFFLINE, water: p.pop ? left(p.water, s.water, p.wg && now > p.wg ? s.drink : 0) : 1e9, food: p.pop ? left(p.food, s.food, s.eat) : 1e9, built: p.news.filter((x) => x.k === 'ok' && x.at > n0).map((x) => x.t) };
  }
  const away = (w, p) => w.raids.reduce((a, r) => a + (r.by === p.id ? r.n : 0), 0) + w.ships.reduce((a, s) => a + (s.by === p.id ? s.c : 0), 0);
  // Nega hujum qilib bo'lmaydi ('' = mumkin). Egasi o'yinda bo'lmasa hech qachon mumkin emas
  function noAttack(w, p, q, now) {
    const m = (t) => Math.ceil((t - now) / MIN) + ' daqiqadan keyin';
    return now - q.seen >= HERE ? 'Egasi o’yinda emas. Yo’q odamga hujum qilib bo’lmaydi' : p.clan && p.clan === q.clan ? 'U klandoshingiz' : q.lvl < 3 ? 'Bu hali yangi o’yinchi, unga hujum qilib bo’lmaydi' : q.lvl < p.lvl - 2 ? 'U sizdan ancha kuchsiz, bu adolatsiz' : q.sh > now ? `Bu yer himoyada: ${m(q.sh)} mumkin`
      : p.ra > now ? `Askarlar dam olyapti: ${m(p.ra)} mumkin` : now - (p.vis['a' + q.id] || 0) < (warOf(w, p, q) ? 1 : 3) * HOUR ? 'Unga yaqinda hujum qilgansiz, boshqasini tanlang' : w.raids.some((r) => r.to === q.id) ? 'U yerga boshqa qo’shin ketyapti' : '';
  }
  // Jarima: o'g'rilangan yog'ochning 3 baravari atrofida, lekin pulining 15% idan oshmaydi
  const fineSum = (q) => Math.max(0, Math.floor(Math.min(150, q.coin * 0.15)));

  function here(p, now) { accrue(p, now); p.seen = now; const d = dayNo(now); if (p.wk.d[p.wk.d.length - 1] !== d) p.wk.d.push(d); }
  function hello(p, now) { p.wg = now + 60 * MIN; if (p.pop) news(p, now, 'Yangilik: aholiga endi suv ham kerak. 1 soat ichida quduq quring', ''); }
  function act(w, id, name, args, now) {
    const p = w.plots[id]; need(p, 'Avval yer oling'); need(Object.hasOwn(ACT, name), 'Noma’lum amal');
    tick(w, now); settle(w, p, now); here(p, now); if (!p.wg) hello(p, now);
    if (p.jail > now) need(!LOCKED.has(name), `Siz qamoqdasiz: yana ${Math.ceil((p.jail - now) / MIN)} daqiqa. Garov to’lab chiqsangiz bo’ladi`);
    const out = ACT[name](w, p, args || {}, now) || {};
    settle(w, p, now); p.pts = stats(w, p).pts;
    const lv = levelOf(p.pts); if (lv > p.lvl) { p.lvl = lv; p.coin += lv * 60; news(p, now, `Endi siz ${LN[lv]}! +${lv * 60} so’m`, 'level'); say(w, now, p, `${LN[lv]} darajasiga chiqdi`); }
    const q = questCheck(p, now); if (q) out.quest = q;
    p.rev = ++w.rev;
    return out;
  }

  // ------------------------------------------------------------ ko'rinish (mijozga ketadigan ma'lumot)
  const knows = (p, q, now) => p.id === q.id || (p.clan && p.clan === q.clan) || (p.spy[q.id] && now - p.spy[q.id].at < SPYT);
  const veil = (o) => { const n = o.arm + o.ga; return { ...o, arm: Math.ceil(n / 5) * 5, ga: 0, ab: 1 }; };
  const pub = (p) => ({ id: p.id, name: p.name, city: p.city || '', photo: p.photo, cell: p.cell, cells: p.cells, wall: p.wall, ship: p.ship, arm: p.arm, sh: p.sh, job: p.job, clan: p.clan, ga: guests(p), fire: p.fire, jail: p.jail, dec: p.dec, an: p.an, tech: p.tech, color: p.color, lvl: p.lvl, pts: p.pts || 0, pop: p.pop, seen: p.seen, rev: p.rev,
    tiles: p.tiles.map((t) => (t.k === 'b' ? { k: 'b', b: t.b, l: t.l, ...(t.u ? { u: t.u } : {}), ...(t.o ? { o: t.o } : {}), ...(t.s ? { s: t.s } : {}), ...(t.x ? { x: t.x } : {}) } : t.k === 'd' ? { k: 'd', d: t.d } : { k: t.k, n: t.n, ...(t.at ? { at: t.at } : {}), ...(t.c ? { c: t.c } : {}) })) });
  function civic(w, p, now) {
    const c = w.city, e = c.el, nm = (id) => w.plots[id]?.name || '', n = {}; for (const u in e.v) n[e.v[u]] = (n[e.v[u]] || 0) + 1;
    const mine = w.clans[p.clan], bo = boards(w), row = (b, v) => { const L = bo[b].map((x, i) => ({ i: i + 1, id: x.id, n: x.city || x.name, v: Math.round(v(x)) })); const me = L.find((x) => x.id === p.id); return [...L.slice(0, 10), ...(me && me.i > 10 ? [me] : [])]; };
    return {
      ev: w.ev ? { ...w.ev, by: undefined, mine: w.ev.by?.[p.id] || 0 } : null,
      city: { id: c.id, n: c.id ? nm(c.id) : '', tax: c.tax, fund: Math.floor(c.fund), at: c.at, fest: festCost(w), end: e.end, my: e.v[p.id] || 0, c: Object.keys(e.c).map((k) => ({ id: w.plots[k]?.id, n: nm(k), v: n[k] || 0 })).sort((a, b) => b.v - a.v) },
      week: { end: w.week.end, e: Math.round(p.wk.e), days: p.wk.d.length, rich: row('rich', (x) => x.wk.e), big: row('big', (x) => x.pts || 0), champ: w.champ?.l || [], ok: Object.values(w.plots).filter((x) => fit(x, now)).length },
      clans: Object.values(w.clans).sort((a, b) => b.xp - a.xp).slice(0, 40).map((x) => ({ id: x.id, n: x.n, by: x.by, c: x.m.length, l: clanLvl(x), won: x.won, ask: x.req.includes(p.id) })),
      wars: w.wars.filter((x) => x.on || (mine && x.s[mine.id] !== undefined)),
      mons: Object.values(w.clans).flatMap((x) => x.mo.map((m) => ({ k: m.k, cell: m.cell, c: x.id, n: x.n, col: w.plots[x.by]?.color || 0, f: m.done || m.u ? 1 : Math.round(moPart(m) * 1000) / 1000, u: m.u, done: m.done || 0 }))),
      court: w.court.map((x) => ({ id: x.id, who: x.who, n: nm(x.who), k: x.k, by: x.by, bn: x.by ? nm(x.by) : '', z: x.n, end: x.end, c: Object.values(x.v).reduce((a, v) => (a[v]++, a), [0, 0, 0]), my: x.v[p.id] })),
      race: w.race ? { id: w.race.id, at: w.race.at, h: w.race.h.map((x) => ({ n: x.n, x: x.x })), my: w.race.bets[p.id] || null, c: Object.keys(w.race.bets).length } : null,
      raced: w.raced ? { id: w.raced.id, at: w.raced.at, h: w.raced.h, o: w.raced.o, my: w.raced.won[p.id] || null } : null,
      ships: w.ships.map((x) => ({ id: x.id, by: x.by, t: x.t, at: x.at, to: x.to, ...(x.by === p.id ? { g: x.g, n: x.n, c: x.c } : {}) })),
      clan: mine ? { mo: mine.mo.map((m) => ({ k: m.k, cell: m.cell, g: m.g, u: m.u, done: m.done, my: m.by[p.id] || 0, top: Object.entries(m.by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([u, v]) => ({ n: nm(u), v })) })), id: mine.id, n: mine.n, by: mine.by, box: mine.box, xp: mine.xp, l: clanLvl(mine), next: CLAN.xp[clanLvl(mine) + 1] || 0, won: mine.won, m: mine.m.map((u) => { const q = w.plots[u]; return { id: u, n: q?.name || '', lvl: q?.lvl || 1, arm: q?.arm || 0, mine: q?.g[p.id] || 0, ga: q ? guests(q) : 0 }; }), req: mine.by === p.id ? mine.req.map((u) => ({ id: u, n: nm(u), lvl: w.plots[u]?.lvl || 1 })) : [] } : null,
    };
  }
  function view(w, id, now, since) {
    const p = w.plots[id]; need(p, 'Avval yer oling'); tick(w, now); settle(w, p, now); here(p, now); if (!p.wg) hello(p, now); const q = questCheck(p, now); if (q) p.rev = ++w.rev;
    accrue(p, now); const m = market(w, now), s = stats(w, p), out = outside(w, id), cu = Q[p.q];
    const plots = []; for (const k in w.plots) if (!(w.plots[k].rev <= since)) { grow(w.plots[k], now); const o = pub(w.plots[k]); plots.push(knows(p, w.plots[k], now) ? o : veil(o)); }
    return {
      now, rev: w.rev, used: w.far, plots, on: Object.values(w.plots).filter((x) => now - x.seen < HERE).map((x) => x.id), offers: w.offers.filter((o) => !o.to || o.to === id || o.by === id).slice(0, 40).map((o) => ({ ...o, n: w.plots[o.by]?.name || '' })), raids: w.raids, last: w.last && now - w.last.at < 20e3 ? w.last : undefined, black: { n: black(w, now).n, c: zPrice(w.black) }, feed: w.feed.slice(0, 20), market: { wood: m.wood, stone: m.stone, food: m.food, water: m.water, tool: m.tool, milk: m.milk, meat: m.meat }, sea: { k: season(w, now), end: seaEnd(w, now) }, chat: w.chat.filter((x) => x.r > since && !p.mute.includes(x.by)).map((x) => ({ id: x.id, by: x.by, n: w.plots[x.by]?.name || '', at: x.at, t: x.t })), ...civic(w, p, now), quest: q || undefined,
      me: { ...pub(p), coin: p.coin, wood: p.wood, stone: p.stone, food: p.food, water: p.water, tool: p.tool, milk: p.milk, meat: p.meat, sci: p.sci, sick: Math.ceil(p.sick), mute: p.mute.map((u) => ({ id: u, n: w.plots[u]?.name || '' })), cap: herdCap(p), jobAt: p.jobAt, note: p.note, jail: p.jail, bail: bailSum(p), dec: p.dec, bank: { d: Math.floor(p.bank.d), l: p.bank.l, max: loanMax(p), cap: BANK.cap * p.lvl }, bet: p.bet.d === dayNo(now) ? BET.day - p.bet.n : BET.day, ship: p.ship, spy: Object.fromEntries(Object.entries(p.spy).filter(([, x]) => now - x.at < SPYT)), spied: Object.fromEntries(Object.entries(p.vis).filter(([k, v]) => k[0] === 'j' && now - v < SPYT).map(([k, v]) => [k.slice(1), v])), inv: Object.keys(p.inv).filter((k) => w.clans[k]).map((k) => ({ id: +k, n: w.clans[k].n })), g: p.g, gift: { left: Math.max(0, giftMax(p) - giftDay(p, now).s), max: giftMax(p) }, wg: p.wg, z: p.z, zfree: p.z - zBusy(p), heat: p.heat, br: p.br, sh: p.sh, ra: p.ra, atk: Object.fromEntries(Object.entries(p.vis).filter(([k, v]) => k[0] === 'a' && now - v < 3 * HOUR).map(([k, v]) => [k.slice(1), v])), chest: p.chest, tax: p.tax, free: freePop(p), tiles: p.tiles, news: p.news, joined: p.joined,
        q: cu ? { i: p.q, t: cu.t, a: cu.a, n: cu.n, v: Math.min(cu.n, cu.v(p)), r: cu.r } : null, s, out,
        cases: p.cases.map((c) => ({ id: c.id, who: c.who, i: c.i, at: c.at, t: CASES[c.c].t, p: CASES[c.c].p, ...(s.police ? { tip: CASES[c.c].g } : {}) })), small: 8 + p.lvl * 7,
        off: p.off.map((o) => ({ ...o, sum: w.plots[o.by] && !o.f ? fineSum(w.plots[o.by]) : o.f })) },
    };
  }
  return { V: 6, SEA, SEAS, season, seaEnd, night, DAYT, ANI, HERD, herd, herdCap, TECH, techCost, tl, PILL, march, DICE, BET, RACE, RACELOCK, BANK, COURT, DEC, decFree, betMax, loanMax, bailSum, speed, SHIP, SHIPL, CREW, HOLD, PORT, MO, SPYT, hasMo, moPart, risk, repel, freight, spyCost, spyOdds, MIN, JOB, JOBC, JOBT, CLAN, clanLvl, EV, FIRE, FIREW, MAYOR, PRIZE, guests, warOf, peek, tick, DAY, dayNo, monday, migrate, noAttack, defence, smith, armCap, near, taken, WALL, LAND, SOLD, MARCH, SLAVEMAX, OFFERMAX, HERE, create, join, act, view, settle, stats, cost, value, buildMs, foreignRate, sellSum, buySum, market, levelOf, B, LV, LN, BASE, RN, COLORS, MAXL, Q, CASES, DIRS, PLOT, NEAR, cellAt, cellQR, cellKind, ringEnd, dist, done, lvlOf, slots, homeAdj, adjKind, adjOf, fmt, SALEMAX, HOUR };
});
