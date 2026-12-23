// models.txt / people.txt ni o'qib, three.js geometriyasiga aylantiradi
import * as T from './three.module.min.js';
const at = (u) => new URL(u, import.meta.url).href;
const j = (u) => fetch(at(u)).then((r) => r.json());
// ikkilik ma'lumot matn (base64) ko'rinishida: .bin faylni ba'zi joylar yuklab olishga beradi
const b = (u) => fetch(at(u)).then((r) => r.text()).then((t) => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; });

export async function loadModels(onStep) {
  let n = 0;
  const step = (p) => p.then((v) => { onStep?.(++n / 5); return v; });
  const [meta, bin, pmeta, pbin, atlas] = await Promise.all([
    step(j('models.json')), step(b('models.txt')), step(j('people.json')), step(b('people.txt')),
    step(new T.TextureLoader().loadAsync(at('atlas.png'))),
  ]);
  atlas.colorSpace = T.SRGBColorSpace; atlas.flipY = false; atlas.generateMipmaps = false;
  atlas.minFilter = atlas.magFilter = T.LinearFilter;
  const geo = {};
  for (const [k, m] of Object.entries(meta)) {
    const g = new T.BufferGeometry();
    const p = new Float32Array(new Int16Array(bin, m.p, m.v * 3)); for (let i = 0; i < p.length; i++) p[i] /= 7000;
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    // Int8x3 iOS'da to'g'ri tekislanishi uchun 4 baytga to'ldiriladi
    const s = new Int8Array(bin, m.n, m.v * 3), nn = new Int8Array(m.v * 4);
    for (let i = 0; i < m.v; i++) { nn[i * 4] = s[i * 3]; nn[i * 4 + 1] = s[i * 3 + 1]; nn[i * 4 + 2] = s[i * 3 + 2]; }
    g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(nn, 4), 3, 0, true));
    g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bin, m.u, m.v * 2), 2, true));
    const a = new Uint8Array(bin, m.a, m.v * 2), aa = new Uint8Array(m.v * 4);
    for (let i = 0; i < m.v; i++) { aa[i * 4] = a[i * 2]; aa[i * 4 + 1] = a[i * 2 + 1]; }
    g.setAttribute('am', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(aa, 4), 2, 0, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bin, m.x, m.i), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    if (m.li) g.userData.lod = new T.BufferAttribute(new Uint16Array(bin, m.lx, m.li), 1);
    if (m.t) g.userData.pivot = m.t;
    geo[k] = g;
  }
  const people = {};
  for (const [k, m] of Object.entries(pmeta)) {
    const c = new Uint8Array(pbin, m.c, m.v * 3), col = new Float32Array(m.v * 3), t = new T.Color();
    for (let i = 0; i < m.v; i++) { t.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, T.SRGBColorSpace); t.toArray(col, i * 3); }
    const ca = new T.BufferAttribute(col, 3), idx = new T.BufferAttribute(new Uint16Array(pbin, m.x, m.i), 1);
    people[k] = m.f.map(([po, no]) => {
      const g = new T.BufferGeometry();
      const p = new Float32Array(new Int16Array(pbin, po, m.v * 3)); for (let i = 0; i < p.length; i++) p[i] /= 7000;
      const q = new Float32Array(new Int8Array(pbin, no, m.v * 3)); for (let i = 0; i < q.length; i++) q[i] /= 127;
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3));
      g.setAttribute('color', ca); g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2);
      return g;
    });
  }
  return { geo, people, atlas };
}

// Mo'jizalar, port va kema: o'yin ochilgandan keyin orqada yuklanadi. Rang va soya uchlarda
export async function loadMon() {
  const [meta, bin] = await Promise.all([j('mon.json'), b('mon.txt')]), out = {}, c = new T.Color();
  for (const [k, m] of Object.entries(meta)) {
    const g = new T.BufferGeometry(), p = new Float32Array(new Int16Array(bin, m.p, m.v * 3)), q = new Float32Array(new Int8Array(bin, m.n, m.v * 3)), s = new Uint8Array(bin, m.c, m.v * 3), col = new Float32Array(m.v * 3);
    for (let i = 0; i < p.length; i++) { p[i] /= 4000; q[i] /= 127; }
    for (let i = 0; i < m.v; i++) { c.setRGB(s[i * 3] / 255, s[i * 3 + 1] / 255, s[i * 3 + 2] / 255, T.SRGBColorSpace); c.toArray(col, i * 3); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(bin, m.x, m.i), 1)); g.computeBoundingSphere(); g.userData.h = m.h; out[k] = g;
  }
  return out;
}
