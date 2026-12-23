// Shaharcha: 3D dunyo. Yer, binolar, daraxtlar, odamlar, kamera va barmoq harakatlari.
import * as T from '../v6/three.module.min.js';
const C = globalThis.ShaharCore;
const S3 = Math.sqrt(3), key = (q, r) => q + ',' + r, TAU = Math.PI * 2;
export const hexPos = (q, r) => [2 * q + r, S3 * r];
const hexAt = (x, z) => { const r = z / S3, q = (x - r) / 2; let a = Math.round(q), b = Math.round(r), c = Math.round(-q - r); const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a, b]; };
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const bits = (a) => a.reduce((m, d) => m | (1 << d), 0), rotM = (m, k) => { let o = 0; for (let d = 0; d < 6; d++) if (m & (1 << d)) o |= 1 << ((d + k) % 6); return o; };
const table = (o) => { const L = {}; for (const [n, a] of Object.entries(o)) for (let k = 0; k < 6; k++) L[rotM(bits(a), k)] ??= [n, k]; return L; };
const ROAD = table({ road_A: [0, 3], road_B: [3, 1], road_C: [3, 2], road_D: [3, 1, 5], road_E: [3, 0, 1], road_F: [3, 0, 5], road_G: [3, 2, 4], road_H: [3, 0, 2, 4], road_I: [2, 1, 4, 5], road_J: [3, 0, 4, 5], road_K: [1, 2, 3, 4, 5], road_L: [0, 1, 2, 3, 4, 5], road_M: [3], hex_grass: [] });
const COAST = table({ coast_A: [5], coast_B: [4, 5], coast_C: [4, 5, 0], coast_D: [4, 5, 0, 1] });

const PARS = /* glsl */`attribute vec2 am; attribute vec3 team; varying vec2 vAm; varying vec3 vTeam; varying vec3 vWp; varying float vUp; varying float vHs; uniform float uT;\n`;
const NOISE = /* glsl */`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float cloudSh(vec2 p,float t){float n=vn(p*.085+t*vec2(.03,.012))*.65+vn(p*.19+t*vec2(.045,.02)+7.)*.35;return smoothstep(.40,.62,n);}`;

export class World {
  constructor(canvas, assets, opt = {}) {
    this.c = canvas; this.A = assets; this.on = opt; this.u = { uT: { value: 0 }, uNight: { value: 0 }, uSea: { value: new T.Vector4(0, 1, 0, 0) } };
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: true, alpha: !!opt.fixed, preserveDrawingBuffer: !!opt.fixed, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.localClippingEnabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02;
    this.pr = Math.min(devicePixelRatio || 1, 2);
    const S = this.S = new T.Scene(); S.fog = new T.Fog('#9fd0d8', 90, 260); S.background = new T.Color('#9fd0d8');
    this.cam = new T.PerspectiveCamera(28, 1, 1, 600);
    this.sun = new T.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.025;
    this.hemi = new T.HemisphereLight('#cfe9ff', '#7d6a45', 1); S.add(this.sun, this.sun.target, this.hemi);
    this.v = { x: 0, z: 0, d: 60, a: 0.5 }; this.g = { ...this.v }; // v: hozirgi, g: borayotgan joy
    this.plots = new Map(); this.byCell = new Map(); this.cells = new Map(); this.batch = new Map(); this.used = 0; this.dirty = true;
    this.mats(); this.water(); this.people = new People(this); this.fx = []; this.dyn = [];
    this.ring = this.mkRing('#fff', 0.1); this.ring.visible = false; S.add(this.ring);
    this.gest(); this.size(); addEventListener('resize', () => this.size());
  }
  mats() {
    const mk = (sway, ground) => {
      const m = new T.MeshLambertMaterial({ map: this.A.atlas });
      m.customProgramCacheKey = () => 'k' + sway + ground;
      m.onBeforeCompile = (s) => {
        s.uniforms.uT = this.u.uT; s.uniforms.uSea = this.u.uSea;
        s.vertexShader = PARS + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vAm=am; vTeam=team; vUp=objectNormal.y; vHs=0.; vec4 wp=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          vHs=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.5);
          wp=instanceMatrix*wp;
          #endif
          wp=modelMatrix*wp; vWp=wp.xyz;
          ${sway ? 'float sw=position.y*position.y*.028; transformed.x+=sin(uT*1.7+wp.x*1.1+wp.z*.7)*sw; transformed.z+=cos(uT*1.3+wp.z*1.3)*sw*.7;' : ''}`);
        s.fragmentShader = `varying vec2 vAm; varying vec3 vTeam; varying vec3 vWp; varying float vUp; varying float vHs; uniform float uT; uniform vec4 uSea;${NOISE}\n` + s.fragmentShader
          .replace('#include <map_fragment>', `#include <map_fragment>
            float lu=dot(diffuseColor.rgb,vec3(.25,.55,.2)); diffuseColor.rgb=mix(diffuseColor.rgb,vTeam*clamp(lu*4.4,.35,1.5),vAm.y);
            ${ground ? `vec3 dc=diffuseColor.rgb; float gr=smoothstep(.86,.97,dc.g/max(dc.r,.001))*smoothstep(.35,.2,dc.b/max(dc.r,.001)); float gn=vn(vWp.xz*.35)*.55+vn(vWp.xz*1.7)*.25+vn(vWp.xz*7.)*.2;
              diffuseColor.rgb=mix(dc,dot(dc,vec3(.4,.6,0.))*mix(vec3(.23,.46,.11),vec3(.62,.80,.20),gn),gr);
              diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.),vec3(1.32,1.02,.62),gr),uSea.y*.75)*mix(vec3(1.),mix(vec3(1.),vec3(1.42,.86,.5),gr*(.45+.55*vn(vWp.xz*.8))),uSea.z);
              float fl=smoothstep(.88,.75,dc.g/max(dc.r,.001))*smoothstep(.22,.12,dc.b/max(dc.r,.001)); float rw=sin(vWp.x*13.+vn(vWp.xz*3.)*1.6); diffuseColor.rgb*=mix(1.,.82+.26*smoothstep(-.4,.7,rw)+.12*vn(vWp.xz*18.),fl);
              diffuseColor.rgb*=mix(1.,.86+.24*vn(vWp.xz*5.),(1.-gr)*(1.-fl));
              float sn=uSea.w*mix(.42+.3*vn(vWp.xz*2.2),smoothstep(.12,.42,vn(vWp.xz*.9)*.6+vn(vWp.xz*3.7)*.4+.12),gr)*mix(1.,.8,fl)*smoothstep(.1,.6,vUp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.81,.92),sn);` : ''}
            ${sway ? 'diffuseColor.rgb*=mix(vec3(.82,.95,.8),vec3(1.32,1.18,.85),vn(vWp.xz*.6+3.)); float lf=smoothstep(1.02,1.35,diffuseColor.g/max(diffuseColor.r,.001)); float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1)); vec3 au=vHs<.4?vec3(4.6,1.75,.16):vHs<.7?vec3(4.2,.8,.14):vHs<.88?vec3(4.4,2.9,.25):vec3(1.3,1.6,.3); diffuseColor.rgb=mix(diffuseColor.rgb,lm*au*(.8+.5*vn(vWp.xz*2.3)),lf*uSea.z*.92); diffuseColor.rgb=mix(diffuseColor.rgb,lm*vec3(6.4,3.3,4.3)*(.8+.3*vn(vWp.xz*5.)),lf*uSea.x*step(.8,vHs)*step(.28,vUp+vn(vWp.xz*3.)*.5)); diffuseColor.rgb*=mix(vec3(1.),vec3(1.08,1.,.8),uSea.y*lf);' : ''}
            ${ground ? '' : `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.95),uSea.w*${sway ? '.86*smoothstep(.12,.5,vUp+vn(vWp.xz*4.)*.35-.15)' : '.9*smoothstep(.45,.7,vUp)'});`}`)
          .replace('#include <aomap_fragment>', `float ao=mix(.22,1.,vAm.x); reflectedLight.indirectDiffuse*=ao*ao; reflectedLight.directDiffuse*=mix(.55,1.,ao)*mix(1.,.42,cloudSh(vWp.xz,uT));`);
      };
      return m;
    };
    this.m = mk(0, 0); this.mg = mk(0, 1); this.mt = mk(1, 0);
    this.mp = new T.MeshLambertMaterial({ vertexColors: true });
    // kazino va bezaklar: pushti qism egasining rangiga bo'yaladi
    this.mq = new T.MeshLambertMaterial({ vertexColors: true }); this.mq.onBeforeCompile = (s) => { s.uniforms.uSea = this.u.uSea; s.vertexShader = 'attribute vec3 team; varying vec3 vTeam; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeam=team; vUp=objectNormal.y;'); s.fragmentShader = 'varying vec3 vTeam; varying float vUp; uniform vec4 uSea;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vColor.g<.06*vColor.r&&abs(vColor.r-vColor.b)<.04*vColor.r+.002)diffuseColor.rgb=vTeam*vColor.r;\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.95),uSea.w*.9*smoothstep(.3,.6,vUp));'); };
    this.ma = new T.MeshLambertMaterial({ vertexColors: true });
  }
  mkRing(color, w) {
    const pts = (R) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return new T.Vector2(Math.cos(a) * R, Math.sin(a) * R); });
    const s = new T.Shape(pts(1.12)); s.holes.push(new T.Path(pts(1.12 - w).reverse()));
    const m = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false })); m.position.y = 0.04; m.renderOrder = 3; return m;
  }
  water() {
    this.shore = new T.DataTexture(new Uint8Array(4), 1, 1, T.RedFormat);
    const m = this.wm = new T.ShaderMaterial({
      uniforms: { uT: this.u.uT, shore: { value: this.shore }, ext: { value: 50 }, sun: { value: new T.Vector3(0, 1, 0) }, sc: { value: new T.Color(1, 1, 1) }, fogC: { value: this.S.fog.color }, sky: { value: new T.Color('#a8dbe6') }, lit: { value: 1 } },
      vertexShader: 'varying vec3 w; void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 w; uniform float uT,ext,lit; uniform sampler2D shore; uniform vec3 sun,sc,fogC,sky;${NOISE}
        float wave(vec2 p){return vn(p*.9+uT*vec2(.22,.13))*.5+vn(p*2.1-uT*vec2(.18,.26))*.3+vn(p*5.+uT*vec2(.3,-.2))*.2;}
        void main(){ vec2 p=w.xz; float e=.12; float h=wave(p); vec3 n=normalize(vec3(h-wave(p+vec2(e,0)),.42,h-wave(p+vec2(0,e))));
        vec3 V=normalize(cameraPosition-w); vec2 uv=p/(2.*ext)+.5; float d=texture2D(shore,uv).r; vec2 q=abs(uv-.5); d=mix(d,1.,smoothstep(.46,.5,max(q.x,q.y)));
        vec3 deep=vec3(.012,.13,.23), mid=vec3(.015,.33,.40), sh=vec3(.16,.62,.58);
        vec3 c=mix(sh,mid,smoothstep(.0,.35,d)); c=mix(c,deep,smoothstep(.25,.95,d)); c*=lit*mix(1.,.62,cloudSh(p,uT));
        float f=pow(1.-max(dot(n,V),0.),4.); c=mix(c,sky,.06+f*.6);
        c+=sc*pow(max(dot(reflect(-sun,n),V),0.),160.)*2.2;
        float band=sin(d*70.-uT*1.5+vn(p*1.6)*5.); float foam=(smoothstep(.55,.95,band)*smoothstep(.17,.03,d)*.7+smoothstep(.05,.015,d)*.7)*smoothstep(.3,.75,vn(p*3.+uT*.2)+.2); c=mix(c,vec3(.93,.97,.94)*lit,clamp(foam,0.,.85));
        float fg=smoothstep(110.,300.,length(cameraPosition-w)); c=mix(c,fogC,fg);
        gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`.replace('vec4(c,1.); #include', 'vec4(c,1.);\n#include'),
    });
    const o = this.wmesh = new T.Mesh(new T.CircleGeometry(420, 48).rotateX(-Math.PI / 2), m); o.position.y = -0.155; this.S.add(o);
  }

  // ---------------------------------------------------------------- yer
  terrain(used) {
    const n = C.ringEnd(Math.max(19, used + 2)); if (this.nCells === n) return; this.nCells = n;
    const land = new Map(); this.cells.clear(); this.monRev = -1;
    const cellOf = (i) => { const [a, b] = C.cellAt(i); return C.cellQR(a, b); };
    for (let i = 0; i < n; i++) {
      const [q0, r0] = cellOf(i), kind = C.cellKind(i), [x, z] = hexPos(q0, r0); this.cells.set(i, { i, kind, q: q0, r: r0, x, z, base: [], deco: [], rev: -1, items: [] });
      C.PLOT.forEach(([q, r], k) => land.set(key(q0 + q, r0 + r), { q: q0 + q, r: r0 + r, t: kind === 'lake' && k < 7 ? 'water' : 'plot', cell: i, k }));
    }
    const grow = (type, p) => { const add = []; for (const t of land.values()) for (const [a, b] of C.DIRS) { const k = key(t.q + a, t.r + b); if (!land.has(k) && (p >= 1 || hash(t.q + a, t.r + b) < p)) add.push([k, t.q + a, t.r + b, t.cell]); } for (const [k, q, r, c] of add) if (!land.has(k)) land.set(k, { q, r, t: type, cell: c }); };
    grow('road', 1); grow('wild', 1); grow('wild', 0.62); grow('wild', 0.4);
    const mask = (t, f) => C.DIRS.reduce((m, [a, b], d) => (f(land.get(key(t.q + a, t.r + b))) ? m | (1 << d) : m), 0), wet = (o) => !o || o.t === 'water';
    for (let pass = 0; pass < 12; pass++) { // qirg'oq shakllari to'plamdagi bo'laklarga mos kelsin
      let ch = false; for (const t of [...land.values()]) { if (t.t === 'water') continue; const m = mask(t, wet); if (m && !COAST[m]) { ch = true; C.DIRS.forEach(([a, b], d) => { const k = key(t.q + a, t.r + b); if ((m & (1 << d)) && !land.has(k)) land.set(k, { q: t.q + a, r: t.r + b, t: 'wild', cell: t.cell }); }); } }
      if (!ch) break;
    }
    this.land = land; let L = 0;
    // port: kameraga qaragan qirg'oqda, oldi ochiq dengiz bo'lgan joy
    let best = -1e9; for (const t of land.values()) {
      if (t.t !== 'wild') continue; let wx = 0, wz = 0, n = 0, bad = 0; C.DIRS.forEach(([a, b], d) => { const o = land.get(key(t.q + a, t.r + b)); if (!o) { n++; wx += Math.cos(d * Math.PI / 3); wz -= Math.sin(d * Math.PI / 3); } else if (o.t === 'water') bad = 1; }); if (bad || n < 2 || n > 3) continue;
      const l = Math.hypot(wx, wz) || 1, [x, z] = hexPos(t.q, t.r); wx /= l; wz /= l; for (let k = 2; k < 14 && !bad; k++) for (const s of [-2, 0, 2]) if (land.has(key(...hexAt(x + wx * k * 1.2 - wz * s, z + wz * k * 1.2 + wx * s)))) bad = 1; if (bad) continue;
      const v = x * 0.45 + z * 0.9 + (wx * 0.45 + wz * 0.9) * 4; if (v > best) { best = v; this.port = { x: x + wx * 0.25, z: z + wz * 0.25, wx, wz, a: Math.atan2(-wz, wx) }; }
    }
    const P0 = this.port, clear = (x, z) => P0 && (() => { const a = x - P0.x, b = z - P0.z, u = a * P0.wx + b * P0.wz, v = -a * P0.wz + b * P0.wx; return u > -3.4 && u < 6 && Math.abs(v) < 2.2; })();
    for (const t of land.values()) {
      const [x, z] = hexPos(t.q, t.r); L = Math.max(L, Math.abs(x), Math.abs(z)); if (t.t === 'water') continue;
      const m = mask(t, wet), base = this.cells.get(t.cell).base; let nm = 'hex_grass', k = 0;
      if (m) [nm, k] = COAST[m] || ['hex_grass', 0]; else if (t.t === 'road') { [nm, k] = ROAD[mask(t, (o) => o?.t === 'road')] || ['road_L', 0]; }
      t.coast = !!m; if (m) { let wx = 0, wz = 0; for (let d = 0; d < 6; d++) if (m & (1 << d)) { wx += Math.cos(d * Math.PI / 3); wz -= Math.sin(d * Math.PI / 3); } const l = Math.hypot(wx, wz) || 1; t.wx = wx / l; t.wz = wz / l; } base.push([nm, x, 0, z, k * Math.PI / 3, 1, 0]);
      const h = hash(t.q, t.r + 99);
      if (clear(x, z)) { /* port joyi */ } else if (t.t === 'wild' && !m) { const w = h < 0.45 ? 'trees_A_large' : h < 0.7 ? 'trees_B_large' : h < 0.8 ? 'hills_A_trees' : h < 0.88 ? 'hills_B_trees' : h < 0.93 ? 'mountain_A_grass_trees' : ''; if (w) base.push([w, x, 0, z, Math.floor(h * 60) * Math.PI / 3, 1, 0]); }
      else if (t.t === 'wild' && h < 0.5) base.push([h < 0.25 ? 'rock_single_E' : 'tree_single_A', x, 0, z, h * 60, 1.1, 0]);
      if (t.t === 'road' && !m && h < 0.1) base.push([h < 0.03 ? 'wheelbarrow' : h < 0.06 ? 'barrel' : 'crate_A_big', x + 0.62, 0, z + 0.42, h * 90, 1.3, 0]);
    }
    for (const c of this.cells.values()) {
      const put = (k, m, s = 1, a = 0, col = 0) => { const [x, z] = hexPos(c.q + C.PLOT[k][0], c.r + C.PLOT[k][1]); (c.kind === 'mount' && k < 7 ? c.deco : c.base).push([m, x, 0, z, a, s, col]); };
      if (c.kind === 'plaza') {
        put(0, 'b_castle', 0.92, 0, '#d9a516'); [1, 3, 5].forEach((k) => put(k, 'b_market', 0.95, 0, ['#c8321f', '#1f6fc4', '#1d8a4e'][(k - 1) / 2])); [2, 4, 6].forEach((k) => put(k, 'b_home_B', 1.2, 0, '#d9a516'));
        for (let k = 7; k < 19; k++) { const h = hash(k, 5); put(k, k % 3 === 0 ? 'b_well' : k % 3 === 1 ? 'trees_B_small' : 'tent', k % 3 === 2 ? 1.6 : 1, h * 6, '#d9a516'); }
      }
      if (c.kind === 'mount') C.PLOT.forEach((_, k) => { const h = hash(c.i, k); put(k, k < 7 ? ['mountain_A', 'mountain_B', 'mountain_C'][k % 3] + (h < 0.6 ? '_grass_trees' : '') : h < 0.3 ? 'hills_A_trees' : h < 0.45 ? 'hills_C_trees' : 'trees_A_large', k === 0 ? 1.12 : 1, Math.floor(h * 6) * Math.PI / 3); });
      if (c.kind === 'lake') for (let k = 0; k < 19; k++) { const h = hash(c.i, k), [x, z] = hexPos(c.q + C.PLOT[k][0], c.r + C.PLOT[k][1]); if (k < 7) { if (h < 0.7) c.base.push(['waterlily_A', x + h - 0.4, -0.15, z + 0.3, h * 9, 1.8, 0]); } else c.base.push([h < 0.4 ? 'tree_single_B' : h < 0.7 ? 'waterplant_C' : 'rock_single_C', x + (x - c.x) * 0.1, 0, z + (z - c.z) * 0.1, h * 9, 1.4, 0]); }
    }
    // qirg'oqgacha masofa (ko'pik va sayoz suv rangi uchun)
    const N = 400, ext = this.ext = L + 9, D = new Float32Array(N * N).fill(99), px = 2 * ext / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [q, r] = hexAt((i + 0.5) * px - ext, (j + 0.5) * px - ext), o = land.get(key(q, r)); if (o && o.t !== 'water') { if (o.coast) { const [x, z] = hexPos(o.q, o.r); if (((i + 0.5) * px - ext - x) * o.wx + ((j + 0.5) * px - ext - z) * o.wz > 0.3) continue; } D[j * N + i] = 0; } }
    const rl = (i, j, a, b, w) => { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) { const v = D[y * N + x] + w; if (v < D[j * N + i]) D[j * N + i] = v; } };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { rl(i, j, -1, 0, px); rl(i, j, 0, -1, px); rl(i, j, -1, -1, px * 1.41); rl(i, j, 1, -1, px * 1.41); }
    for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { rl(i, j, 1, 0, px); rl(i, j, 0, 1, px); rl(i, j, 1, 1, px * 1.41); rl(i, j, -1, 1, px * 1.41); }
    const U = new Uint8Array(N * N); for (let i = 0; i < U.length; i++) U[i] = Math.min(255, D[i] / 8 * 255);
    this.shore.dispose(); this.shore = new T.DataTexture(U, N, N, T.RedFormat); this.shore.minFilter = this.shore.magFilter = T.LinearFilter; this.shore.needsUpdate = true; this.wm.uniforms.shore.value = this.shore; this.wm.uniforms.ext.value = ext;
    this.dirty = true;
  }

  // ---------------------------------------------------------------- uchastkalar
  // Mo'jizalar va port: shakllari o'yin ochilgach yuklanadi (this.G)
  setCity(mons, ships) {
    this.ships = ships || []; this.mons = mons || []; if (!this.G) return; if (!this.gOn) { this.gOn = 1; for (const c of this.cells.values()) c.rev = -1; this.dirty = true; } const rev = JSON.stringify(this.mons) + this.nCells; if (rev === this.monRev) return; this.monRev = rev;
    for (const o of this.monO || []) { this.S.remove(o); o.material.dispose(); } this.monO = []; this.monAt = new Map(this.mons.map((m) => [m.cell, m])); for (const c of this.cells.values()) if (c.kind === 'mount') c.rev = -1; this.dirty = true;
    for (const m of this.mons) { const c = this.cells.get(m.cell), g = this.G[m.k]; if (!c || !g) continue; const f = m.done ? 1 : m.u ? 0.96 : m.f * 0.9; const mt = new T.MeshLambertMaterial({ vertexColors: true, side: f < 1 ? T.DoubleSide : T.FrontSide }); if (f < 1) { mt.clippingPlanes = [new T.Plane(new T.Vector3(0, -1, 0), 0.07 + g.userData.h * f)]; mt.clipShadows = true; } const o = new T.Mesh(g, mt); o.position.set(c.x, 0.01, c.z); o.rotation.y = 0.5; o.castShadow = o.receiveShadow = true; o.userData.r = 6; this.S.add(o); this.monO.push(o); }
    if (!this.dockO && this.port) { this.dockO = new T.Mesh(this.G.dock, this.mp); this.dockO.castShadow = this.dockO.receiveShadow = true; this.S.add(this.dockO); this.fleet = ['ship', 'ship_t'].map((k) => { const b = new T.InstancedMesh(this.G[k], this.mp, 48); b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; b.count = 0; for (let i = 0; i < 48; i++) b.setColorAt(i, TC.set('#fff')); this.S.add(b); return b; }); }
    if (this.dockO) { this.dockO.position.set(this.port.x, 0, this.port.z); this.dockO.rotation.y = this.port.a; }
  }
  // kemalar: safar boshida va oxirida ko'rinadi, qolgan vaqt ufqdan narida; bo'sh kemalar portda turadi
  sea(now) {
    if (!this.fleet) return; const o = this.port, T0 = this.u.uT.value, put = (u, v, a, id, s = 1) => { if (n >= 48) return; D.position.set(o.x + o.wx * u - o.wz * v, -0.17 + Math.sin(T0 * 1.3 + u + id) * 0.035, o.z + o.wz * u + o.wx * v); D.rotation.set(Math.sin(T0 * 1.1 + id) * 0.04, a + o.a, Math.sin(T0 * 0.9 + id * 2) * 0.03); D.scale.setScalar(1.2 * s); D.updateMatrix(); this.fleet[0].setMatrixAt(n, D.matrix); this.fleet[1].setMatrixAt(n, D.matrix); this.fleet[1].setColorAt(n, TC.set(this.colorOf(id))); n++; }; let n = 0; const out = {}; this.shipAt = new Map();
    for (const s of this.ships) {
      out[s.by] = (out[s.by] || 0) + 1; const L = Math.min(75e3, (s.at - s.t) / 2), go = now - s.t < L, k = go ? (now - s.t) / L : (s.at - now) / L; if (k > 1 || k < 0) continue; const e = k * k * (1.6 - 0.6 * k), side = s.id % 2 ? 1 : -1, W2 = (x) => [4.5 + x * 62, side * (1.4 + 13 * Math.sin(x * 2.2))], [u, v] = W2(e), [u2, v2] = W2(e + 0.01), a = Math.atan2(-(v2 - v), u2 - u); if (n < 48) this.shipAt.set(s.id, [o.x + o.wx * u - o.wz * v, o.z + o.wz * u + o.wx * v]); put(u, v, go ? a : a + Math.PI, s.by, Math.min(1, (1 - k) * 12));
    }
    const B = [[3.4, 3], [3.4, -3], [1.7, -1.5], [1.7, 1.5], [6.2, 1.2], [6.2, -1.2], [5.4, 3.2], [5.4, -3.2], [7.8, 0]]; let b = 0; for (const p of this.plots.values()) if ((p.ship || 0) > (out[p.id] || 0) && b < B.length) { put(B[b][0], B[b][1], b === 2 || b === 3 ? 0 : 0.15 * (b % 3 - 1), p.id); b++; }
    for (const m of this.fleet) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  setPlots(list, used, me) {
    if (used) this.terrain(used); if (me !== undefined) this.me = me;
    for (const p of list) { this.plots.set(p.id, p); p.cells ||= [p.cell]; for (const k of p.cells) { this.byCell.set(k, p); const c = this.cells.get(k); if (c) c.rev = -1; } }
    this.dirty = true;
  }
  tilePos(p, i) { const c = this.cells.get(p.cells[Math.floor(i / 19)]), o = C.PLOT[i % 19]; return hexPos(c.q + o[0], c.r + o[1]); } // yer bir nechta bo'lishi mumkin: har 19 katak bitta uchastka
  tilesIn(p, cell) { const k = p.cells.indexOf(cell) * 19; return p.tiles.slice(k, k + 19).map((t, j) => [t, j + k]); }
  colorOf(id) { const p = this.plots.get(id); return C.COLORS[p ? p.color : 11]; }
  compile(c, now) {
    const p = this.byCell.get(c.i), I = c.items = []; c.rev = 1; c.next = Infinity; c.dyn = []; if (!p) {
      const m = this.monAt?.get(c.i); if (m) { for (let k = 0; k < 6; k++) { const a = 0.5 + k * Math.PI / 3, x = c.x + Math.cos(a) * 3.15, z = c.z + Math.sin(a) * 3.15; I.push(['flag', x, 0, z, k, 2.4, C.COLORS[m.col]]); if (!m.done) I.push([['resource_stone', 'resource_lumber', 'crate_A_big'][k % 3], x * 0.94 + c.x * 0.06, 0, z * 0.94 + c.z * 0.06 + 0.35, k * 2, 1.5, 0]); } if (!m.done) for (let k = 0; k < 4; k++) { const a = 0.5 + Math.PI / 4 + k * Math.PI / 2; I.push(['scaffolding', c.x + Math.cos(a) * 2.5, 0, c.z - Math.sin(a) * 2.5, -k, 1.15, C.COLORS[m.col]]); } return; }
      if (c.kind === 'plot') C.PLOT.forEach((o, k) => { const h = hash(c.i * 7 + k, 3), [x, z] = hexPos(c.q + o[0], c.r + o[1]); if (h < 0.75) I.push([h < 0.4 ? 'trees_A_large' : 'trees_B_medium', x, 0, z, Math.floor(h * 50) * Math.PI / 3, 1, 0]); });
      return;
    }
    const mine = C.COLORS[p.color];
    this.tilesIn(p, c.i).forEach(([t, i]) => {
      const [x, z] = this.tilePos(p, i), h = hash(c.i, i % 19), rot = Math.floor(h * 6) * Math.PI / 3; if (this.hide?.p === p.id && this.hide.i === i) return;
      if (t.k === 'f') { const A = h < 0.62 ? 'A' : 'B'; if (t.n > 0) I.push([`trees_${A}_${['', 'small', 'medium', 'large'][t.n]}`, x, 0, z, rot, 1, 0]); if (t.n < 3 && !t.at) I.push([`trees_${A}_cut`, x, 0, z, rot, 1, 0]); if (t.at) { if (!t.n) for (let k = 0; k < 7; k++) I.push(['tree_single_A', x + Math.cos(k * 1.05) * (k ? 0.55 : 0), 0, z + Math.sin(k * 1.05) * (k ? 0.55 : 0), k, 0.35, 0]); c.next = Math.min(c.next, now + 30e3); } }
      else if (t.k === 'r') { const n = t.n; [[0, 0, 2.4], [0.5, 0.25, 1.8], [-0.45, 0.4, 1.9], [0.1, -0.55, 1.7]].slice(0, n).forEach(([a, b, s], k) => I.push([['rock_single_E', 'rock_single_C', 'rock_single_D', 'rock_single_E'][k], x + a, 0, z + b, k * 2 + rot, s * 1.35, 0])); }
      else if (t.k === 'g') { if (t.c === 'f') I.push([h < 0.62 ? 'tree_single_A_cut' : 'tree_single_A_cut', x + 0.5, 0, z - 0.4, h * 6, 1.1, 0]); if (h > 0.8) I.push(['rock_single_A', x - 0.6, 0, z + 0.3, h * 6, 1.2, 0]); }
      else if (t.k === 'd') { if (this.G) I.push([t.d === 'fount' ? '@fount' : '@stat', x, 0, z, t.d === 'fount' ? 0 : -0.6, 0.98, mine]); }
      else {
        const col = t.o ? this.colorOf(t.o) : mine, l = C.lvlOf(t), face = [0, 0, -Math.PI / 3, Math.PI / 3][Math.floor(h * 4)];
        if (t.u) { c.next = Math.min(c.next, t.u); const f = 1 - (t.u - now) / C.buildMs(t.b, t.l); if (l < 1) { I.push(['stage_' + (f < 0.34 ? 'A' : f < 0.67 ? 'B' : 'C'), x, 0, z, face, 1.35, col]); c.next = Math.min(c.next, now + C.buildMs(t.b, t.l) * 0.34); } I.push(['scaffolding', x, 0, z, 0, 1, col]); }
        if (l >= 1) this.house(I, c, t.b, l, x, z, face, col, h);
      }
    });
    if (this.G && p.dec) {
      if (p.dec.flag && c.i === p.cells[0]) { const o = C.PLOT[9], [x, z] = hexPos(c.q + o[0], c.r + o[1]), a = Math.atan2(z - c.z, x - c.x); I.push(['@bayroq', x + Math.cos(a) * 1.35, 0, z + Math.sin(a) * 1.35, 0, 1.15, mine]); }
      if (p.dec.lamp) for (let k = 0; k < 6; k++) { const o = C.PLOT[8 + k * 2], [x, z] = hexPos(c.q + o[0], c.r + o[1]), a = Math.atan2(z - c.z, x - c.x); I.push(['@chiroq', x + Math.cos(a) * 1.22 - Math.sin(a) * 0.55, 0, z + Math.sin(a) * 1.22 + Math.cos(a) * 0.55, -a + Math.PI / 2, 0.95, 0]); }
    }
    // yer chegarasi egasining rangida, ustida sotib olingan to'siq: yog'och, tosh yoki qal'a devori
    const w = p.wall || 0, gate = [8, 14];
    C.PLOT.forEach(([q, r], i) => { if (i < 7) return; let first = true; C.DIRS.forEach(([a, b], d) => { if (C.dist(q + a, r + b) <= 2) return; const [x, z] = hexPos(c.q + q, c.r + r), R = d * Math.PI / 3, g = first && gate.includes(i); first = false; I.push(['#edge', x, 0, z, R, 1, mine]);
      if (w === 1 && !g) I.push(['fence_wood_straight', x, 0, z, R + Math.PI, 0.97, 0, 0.7]);
      if (w === 2) I.push([g ? 'fence_stone_straight_gate' : 'fence_stone_straight', x, 0, z, R + Math.PI, 0.96, 0, 1.7]);
      if (w === 3) I.push([g ? 'wall_straight_gate' : 'wall_straight', x + Math.cos(R) * 0.93, 0, z - Math.sin(R) * 0.93, R + Math.PI / 2, 0.58, mine, 0.6]); }); });
    if (w === 3) for (let k = 0; k < 6; k++) { const o = C.PLOT[7 + k * 2], [x, z] = hexPos(c.q + o[0], c.r + o[1]), a = Math.atan2(z - c.z, x - c.x); I.push(['b_tower_A', x + Math.cos(a) * 0.98, 0, z + Math.sin(a) * 0.98, k, 0.5, mine]); }
  }
  face(c, i) { return [0, 0, -Math.PI / 3, Math.PI / 3][Math.floor(hash(c.i, i % 19) * 4)]; }
  house(I, c, b, l, x, z, a, col, h) {
    const P = (m, dx, dz, s, r = 0) => { const cs = Math.cos(a), sn = Math.sin(a); I.push([m, x + dx * cs + dz * sn, 0, z - dx * sn + dz * cs, a + r, s, col]); }, s = [0, 0.94, 1.02, 1.1][l];
    if (b === 'uy') { if (l === 1) P('b_home_A', 0, 0, 1.2); else if (l === 2) { P('b_home_B', 0, 0, 1.2); P('barrel', 0.62, 0.3, 1.4); } else { P('b_home_B', -0.32, -0.1, 1.15); P('b_home_A', 0.5, 0.12, 0.95, 0.3); P('flag', -0.75, 0.55, 1.5); } if (l === 1) P('sack', 0.55, 0.4, 1.4); return; }
    if (b === 'dala') { I.push(['grain', x, 0, z, 0, 0.97, 0]); if (l > 1) P('sack', 0.4, 0.5, 2.2); if (l > 1) P('wheelbarrow', -0.4, 0.45, 1.6, 1); if (l > 2) { P('b_home_A', 0, -0.35, 0.7); P('flag', 0.6, -0.4, 1.5); } return; }
    if (b === 'tegirmon') { P('b_windmill#1', 0, 0, s); P('b_windmill#2', 0, 0, s); c.dyn.push({ m: 'b_windmill', x, z, a, s, piv: true, sp: 0.9 }); }
    else if (b === 'yogoch') { P('b_lumbermill#1', 0, 0, s); P('b_lumbermill#2', 0, 0, s); P('resource_lumber', 0.7, 0.55, 1.2, 0.5); }
    else if (b === 'qasr') { P('b_castle', 0, 0, [0, 0.72, 0.88, 1.03][l]); return; }
    else if (b === 'choyxona') { P('b_home_B', -0.18, -0.3, 1.25 * s); P('tent', 0.55, 0.42, 1.05, 0.2); P('tent', -0.42, 0.62, 0.95, -0.15); P('barrel', 0.12, 0.62, 1.2); P('crate_open', 0.52, 0.42, 1); }
    else if (b === 'kazino') { if (this.G) P('@kazino', 0, 0, s * 1.02); else P('b_tavern', 0, 0, s); }
    else if (b === 'ferma' || b === 'maktab' || b === 'shifoxona') { if (this.G) P('@' + b, 0, 0, s); else P('b_home_B', 0, 0, s); if (b === 'ferma' || l < 2) return; P('flag', 0.8, 0.15, 1.6); if (l > 2) P('flag', -0.8, 0.15, 1.6); return; }
    else if (b === 'qovoq') { P('b_tavern', 0, -0.12, s * 1.12); P('barrel', 0.68, 0.45, 1.7); P('barrel', 0.5, 0.66, 1.4, 1); P('crate_long_A', -0.62, 0.62, 1.2, 0.3); }
    else if (b === 'kazarma') { P('b_archeryrange', 0, 0, s * 0.98); P('weaponrack', 0.74, 0.6, 2, 0.4); }
    else P({ quduq: 'b_well', bozor: 'b_market', karyer: 'b_mine', temirchi: 'b_blacksmith', mirshab: 'b_barracks', minora: l < 3 ? 'b_tower_A' : 'b_tower_B' }[b], 0, 0, b === 'quduq' ? s * 1.35 : b === 'karyer' ? s * 0.92 : s);
    if (l > 1) { P('flag', 0.82, 0.32, 1.6); P(b === 'karyer' ? 'resource_stone' : b === 'choyxona' ? 'barrel' : 'crate_A_big', -0.78, 0.42, 1.4, h); } if (l > 2) { P('flag', -0.82, 0.1, 1.6); P('crate_open', 0.6, 0.66, 1.3, 1); }
  }

  // ---------------------------------------------------------------- nusxalarni chizish
  slot(m, lod) {
    const k = m + (lod ? '~' : ''); let b = this.batch.get(k); if (b) return b;
    let g; if (m === '#edge') { g = new T.BoxGeometry(0.07, 0.07, 1.14).translate(0.965, 0.03, 0); const n = g.attributes.position.count, am = new Float32Array(n * 2); for (let i = 0; i < n; i++) { am[i * 2] = 1; am[i * 2 + 1] = 1; } g.setAttribute('am', new T.BufferAttribute(am, 2)); for (let i = 0; i < n; i++) g.attributes.uv.setXY(i, 0.44, 0.5); }
    else if (m[0] === '@') { const s = this.G[m.slice(1)]; g = new T.BufferGeometry(); for (const a of ['position', 'normal', 'color']) g.setAttribute(a, s.attributes[a]); g.setIndex(s.index); }
    else { const s = this.A.geo[m]; if (!s) throw new Error('model ' + m); g = new T.BufferGeometry(); for (const a of ['position', 'normal', 'uv', 'am']) g.setAttribute(a, s.attributes[a]); g.setIndex(lod && s.userData.lod ? s.userData.lod : s.index); }
    const mat = m[0] === '@' ? this.mq : /^(hex_|coast|road|grain|hill|mountain)/.test(m) ? this.mg : /^tree/.test(m) ? this.mt : this.m; b = { m, k, g, mat, n: 0, cap: 0, me: null }; this.batch.set(k, b); return b;
  }
  put(b, x, y, z, a, s, col, sy = s) {
    if (b.n >= b.cap) { const cap = Math.max(16, b.cap * 2), old = b.me; const me = new T.InstancedMesh(b.g, b.mat, cap); const tm = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); if (old) { me.instanceMatrix.array.set(old.instanceMatrix.array); tm.array.set(b.tm.array); this.S.remove(old); old.dispose(); } b.g.setAttribute('team', tm); b.tm = tm; me.frustumCulled = false; me.castShadow = !/^(hex|coast|road|#edge|water)/.test(b.m); me.receiveShadow = true; b.me = me; b.cap = cap; this.S.add(me); }
    const M = b.me.instanceMatrix.array, o = b.n * 16, cs = Math.cos(a) * s, sn = Math.sin(a) * s;
    M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    const t = lin(col); b.tm.array[b.n * 3] = t[0]; b.tm.array[b.n * 3 + 1] = t[1]; b.tm.array[b.n * 3 + 2] = t[2]; b.n++;
  }
  rebuild(now) {
    const F = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), sp = new T.Sphere(new T.Vector3(), 8.5);
    for (const b of this.batch.values()) b.n = 0; this.vis = []; this.dyn = [];
    const lod = this.v.d > 48, far = this.v.d > 80;
    for (const c of this.cells.values()) {
      sp.center.set(c.x, 0, c.z); if (!F.intersectsSphere(sp)) continue; this.vis.push(c);
      if (c.rev < 0 || c.next <= now) this.compile(c, now);
      for (const L of this.monAt?.has(c.i) ? [c.base, c.items] : [c.base, c.deco, c.items]) for (const o of L) { if (far && /^(crate|barrel|sack|wheel|flag|fence|resource|rock)/.test(o[0])) continue; this.put(this.slot(o[0], lod), o[1], o[2], o[3], o[4], o[5], o[6], o[7]); }
      this.dyn.push(...(c.dyn || []));
    }
    for (const b of this.batch.values()) if (b.me) { b.me.count = b.n; b.me.visible = b.n > 0; b.me.instanceMatrix.needsUpdate = true; b.tm.needsUpdate = true; }
    this.dirty = false; this.shadowDirty = true;
  }

  // ---------------------------------------------------------------- kamera va barmoqlar
  size() { const w = this.c.clientWidth || innerWidth, h = this.c.clientHeight || innerHeight; this.w = w; this.h = h; this.R.setPixelRatio(this.pr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 0.8 ? 34 : 26; this.cam.updateProjectionMatrix(); this.moved = true; }
  fly(x, z, d, a, up = 0) { const A = a ?? this.g.a; x += Math.sin(A) * up; z += Math.cos(A) * up; Object.assign(this.g, { x, z, ...(d ? { d } : {}), ...(a !== undefined ? { a } : {}) }); this.vel = null; }
  flyPlot(p, d = 25, k = 0) { const c = this.cells.get(p.cells?.[k] ?? p.cell); if (c) this.fly(c.x, c.z, d, undefined, d * 0.06); }
  ground(px, py) { const r = this.c.getBoundingClientRect(), v = new T.Vector3((px - r.left) / this.w * 2 - 1, -(py - r.top) / this.h * 2 + 1, 0.5).unproject(this.cam).sub(this.cam.position); const t = -this.cam.position.y / v.y; return [this.cam.position.x + v.x * t, this.cam.position.z + v.z * t]; }
  pick(px, py) { const [x, z] = this.ground(px, py), P0 = this.port; if (P0 && this.G) { const a = x - P0.x, b = z - P0.z, u = a * P0.wx + b * P0.wz, v = -a * P0.wz + b * P0.wx; if (u > -2.4 && u < 7 && Math.abs(v) < 2.6) return { port: 1 }; } const [q, r] = hexAt(x, z), o = this.land?.get(key(q, r)), p = o && o.k !== undefined ? this.byCell.get(o.cell) : null; return o ? { ...o, p, i: p ? p.cells.indexOf(o.cell) * 19 + o.k : o.k, kind: this.cells.get(o.cell)?.kind } : null; }
  gest() {
    const P = new Map(), el = this.c; let st = null, far = 0, t0 = 0; el.style.touchAction = 'none';
    const mid = () => { const a = [...P.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, s: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), r: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x) } : { x: a[0].x, y: a[0].y }; };
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => { try { el.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, { x: e.clientX, y: e.clientY }); st = mid(); if (P.size === 1) { far = 0; t0 = performance.now(); this.vel = null; Object.assign(this.g, this.v); } else far = 99; this.on.touch?.(); });
    el.addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(), dx = m.x - st.x, dy = m.y - st.y; far += Math.abs(dx) + Math.abs(dy); if (P.size === 1 && far < 9) { st = m; return; }
      if (e.buttons === 2) { this.g.a = this.v.a -= dx * 0.006; this.moved = true; st = m; return; }
      const k = this.v.d * 2 * Math.tan(this.cam.fov * Math.PI / 360) / this.h, cs = Math.cos(this.v.a), sn = Math.sin(this.v.a), mx = -dx * k, mz = -dy * k / Math.sin(this.pitch());
      const wx = mx * cs + mz * sn, wz = -mx * sn + mz * cs; this.v.x += wx; this.v.z += wz;
      if (m.s && st.s) { this.v.d = Math.max(9, Math.min(130, this.v.d * st.s / m.s)); let r = m.r - st.r; if (r > Math.PI) r -= TAU; if (r < -Math.PI) r += TAU; this.v.a += r; }
      const now = performance.now(); this.vel = { x: wx, z: wz, t: now }; this.clamp(this.v); Object.assign(this.g, this.v); this.moved = true; st = m;
    });
    const up = (e) => { if (!P.delete(e.pointerId)) return; if (P.size) { st = mid(); return; } if (far < 9 && performance.now() - t0 < 600 && e.type === 'pointerup') { this.vel = null; this.on.tap?.(this.pick(e.clientX, e.clientY)); } else if (this.vel && performance.now() - this.vel.t < 60 && far < 1e4) { this.g.x += this.vel.x * 9; this.g.z += this.vel.z * 9; this.clamp(this.g); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.g.d = Math.max(9, Math.min(130, this.g.d * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  }
  clamp(o) { const L = (this.ext || 60) - 6; o.x = Math.max(-L, Math.min(L, o.x)); o.z = Math.max(-L, Math.min(L, o.z)); }
  pitch(d = this.v.d) { return 0.66 + 0.34 * Math.min(1, Math.max(0, (d - 12) / 70)); }
  camera(dt) {
    const k = 1 - Math.exp(-dt * (this.slow ? 1.5 : 7)), v = this.v, g = this.g; let m = 0;
    for (const a of ['x', 'z', 'd', 'a']) { const d = g[a] - v[a]; if (Math.abs(d) > 1e-4) { v[a] += d * k; m += Math.abs(d); } }
    if (m > 0.002) this.moved = true;
    const p = this.pitch(), r = v.d * Math.cos(p); this.cam.position.set(v.x + Math.sin(v.a) * r, v.d * Math.sin(p), v.z + Math.cos(v.a) * r); this.cam.lookAt(v.x, 0, v.z); this.cam.updateMatrixWorld();
    this.S.fog.near = v.d + 70; this.S.fog.far = v.d + 260;
  }
  light(day) { // day: 0..1, 0.25 tong, 0.5 tush, 0.8 shom, 0.9-0.05 tun
    const wn = this.u.uSea.value.w; const K = [[0, '#8fa9ea', 1.7, '#7388cc', '#3d4766', 1.9, '#1d2f55', -0.7, 0.7], [0.12, '#ffb070', 1.9, '#a9b6e0', '#6b5140', 0.85, '#e8b79a', -1.1, 0.42], [0.25, '#ffe2b0', 3.0, '#c4e2ff', '#8a7448', 1.05, '#a5d6dc', -0.8, 0.8], [0.5, '#fff1d6', 3.3, '#cfe9ff', '#8a7a50', 1.1, '#9cd3dc', -0.45, 1.05], [0.7, '#ffd9a0', 3.1, '#c9defa', '#8a6b48', 1.0, '#b8d6cf', 0.5, 0.8], [0.82, '#ff9a55', 2.4, '#b3a9d8', '#70493c', 0.85, '#eaa583', 1.0, 0.4], [0.9, '#9aa9ea', 1.7, '#7a8acc', '#3f4866', 1.9, '#26365f', 0.7, 0.7], [1, '#8fa9ea', 1.7, '#7388cc', '#3d4766', 1.9, '#1d2f55', 0.7, 0.7]];
    let i = 0; while (K[i + 1][0] < day) i++; const a = K[i], b = K[i + 1], f = (day - a[0]) / (b[0] - a[0]), mc = (o, j) => o.set(a[j]).lerp(TC.set(b[j]), f), ml = (j) => a[j] + (b[j] - a[j]) * f;
    mc(this.sun.color, 1); this.sun.intensity = ml(2) * 1.25; mc(this.hemi.color, 3); mc(this.hemi.groundColor, 4); this.hemi.intensity = ml(5) * 0.95; mc(this.S.fog.color, 6); if (wn > 0.01) { const lum = this.S.fog.color.r * 0.3 + this.S.fog.color.g * 0.6 + this.S.fog.color.b * 0.1; this.S.fog.color.lerp(TC.setRGB(lum * 1.12, lum * 1.17, lum * 1.24), wn * 0.6); this.sun.intensity *= 1 - 0.16 * wn; } this.S.background.copy(this.S.fog.color);
    const az = ml(7), el = ml(8); this.sd = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.75).normalize();
    const u = this.wm.uniforms; u.sun.value.copy(this.sd); u.sc.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3); u.sky.value.copy(this.S.fog.color); u.lit.value = 0.3 + 0.7 * Math.min(1, this.sun.intensity / 3); this.night = this.sun.intensity < 2.35 ? Math.min(1, (2.35 - this.sun.intensity) * 4) : 0;
  }
  // fasl: 0 bahor, 1 yoz, 2 kuz, 3 qish. Rang sekin almashadi, birinchi ochilishda darrov
  season(k) { if (this.sk === k) return; const first = this.sk === undefined; this.sk = k; this.sT = [0, 0, 0, 0]; this.sT[k] = 1; if (first) this.u.uSea.value.fromArray(this.sT); }
  weather(dt) {
    const u = this.u.uSea.value; if (this.sT) { const e = 1 - Math.exp(-dt * 0.7); u.x += (this.sT[0] - u.x) * e; u.y += (this.sT[1] - u.y) * e; u.z += (this.sT[2] - u.z) * e; u.w += (this.sT[3] - u.w) * e; }
    const w = Math.max(u.w, u.z * 0.5), P = this.snow; if (w < 0.03) { if (P) P.visible = false; return; }
    if (!P) {
      const n = 520, a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = hash(i, 91); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: this.u.uT, uSea: this.u.uSea, c: { value: new T.Vector3() }, D: { value: 30 }, px: { value: 4 }, lit: { value: 1 } },
        vertexShader: `uniform float uT,D,px; uniform vec4 uSea; uniform vec3 c; varying float vK; varying float vA;
          void main(){ float lf=step(uSea.w,uSea.z); vec3 v=vec3(.035,-.12,.02)*mix(1.,.6,lf); vec3 q=fract(position+v*uT*(.7+.6*position.zxy)-c/D+.5)-.5; q.x+=sin(uT*(.8+position.y)+position.z*40.)*.012*(1.+lf); vec3 w=c+q*D; w.y=(q.y+.5)*D*.75; vK=position.x; vA=smoothstep(.5,.38,max(abs(q.x),abs(q.z)))*step(position.z,mix(1.,.16,lf)); vec4 e=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*e; gl_PointSize=clamp(px*(.55+position.y*.9)*mix(1.,.95,lf)*D*1.6/max(1.,-e.z),1.5,px*mix(3.2,1.9,lf)); }`,
        fragmentShader: `uniform vec4 uSea; uniform float lit; varying float vK; varying float vA; void main(){ vec2 p=gl_PointCoord-.5; float lf=step(uSea.w,uSea.z); p.y*=1.+lf*.9; float a=smoothstep(.5,mix(.1,.4,lf),length(p))*vA; if(a<.02)discard; vec3 k=mix(vec3(.96,.98,1.),vK<.5?vec3(.85,.42,.08):vec3(.75,.2,.06),lf); gl_FragColor=vec4(k*lit,a*mix(.9*uSea.w,uSea.z,lf)); }` });
      this.snow = new T.Points(g, m); this.snow.frustumCulled = false; this.snow.renderOrder = 5; this.S.add(this.snow);
    }
    const q = this.snow, U = q.material.uniforms; q.visible = true; U.c.value.set(this.v.x, 0, this.v.z); U.D.value = this.v.d * 1.15; U.px.value = 5 * this.pr * Math.min(1.5, this.h / 700); U.lit.value = 1 - 0.45 * (this.night || 0);
  }
  shadows() {
    const v = this.v, e = Math.min(70, Math.max(9, v.d * 0.62)), s = this.sun.shadow.camera, tx = 2 * e / 2048; if (Math.abs(s.right - e) > 0.01) { s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 1; s.far = 260; s.updateProjectionMatrix(); }
    const x = Math.round(v.x / tx / 8) * tx * 8, z = Math.round(v.z / tx / 8) * tx * 8; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.sd, 110); this.sun.target.updateMatrixWorld();
  }
  project(x, y, z) { const p = PV.set(x, y, z).project(this.cam); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h, p.z < 1]; }

  // ---------------------------------------------------------------- yurish: qo'shin ko'chalar bo'ylab boradi
  route(r) {
    const M = this.paths ||= new Map(); if (M.has(r.id)) return M.get(r.id); const a = this.plots.get(r.by), b = this.plots.get(r.to), A = a && this.cells.get(a.cell), Z = b && this.cells.get(b.cell); if (!A || !Z) return null;
    const road = [...this.land.values()].filter((t) => t.t === 'road'), by = (o, to) => road.filter((t) => C.dist(t.q - o.q, t.r - o.r) === 3).sort((x, y) => { const f = (t) => { const [u, v] = hexPos(t.q, t.r); return Math.hypot(u - to.x, v - to.z); }; return f(x) - f(y); })[0];
    const s = by(A, Z), e = by(Z, A), from = new Map([[key(s.q, s.r), null]]), Q = [s]; while (Q.length) { const t = Q.shift(); if (t === e) break; for (const [q, g] of C.DIRS) { const k = key(t.q + q, t.r + g), n = this.land.get(k); if (n?.t === 'road' && !from.has(k)) { from.set(k, t); Q.push(n); } } }
    const P = []; for (let t = e; t; t = from.get(key(t.q, t.r))) P.unshift(hexPos(t.q, t.r)); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const o = { P, L }; M.set(r.id, o); return o;
  }
  along(o, s) { const { P, L } = o; if (P.length < 2) return [...P[0], 0]; s = Math.max(0, Math.min(L.at(-1) - 0.001, s)); let i = 1; while (L[i] < s) i++; const f = (s - L[i - 1]) / (L[i] - L[i - 1]), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1])]; }
  marchPos(r, now) { const o = this.route(r); return o && this.along(o, o.L.at(-1) * Math.min(1, (now - r.t) / (r.at - r.t))); }
  march(r, now, pp) {
    const o = this.route(r); if (!o) return; const f = Math.min(1, (now - r.t) / (r.at - r.t)), head = f * o.L.at(-1), n = Math.min(14, r.n), hn = Math.ceil(n * Math.min(1, (this.plots.get(r.by)?.an?.ot || 0) / r.n));
    for (let k = 0; k < n; k++) { const [x, z, a] = this.along(o, head - Math.floor(k / 2) * 0.42), side = (k % 2 ? 1 : -1) * 0.17, b = pp.mesh('knight', f < 1 ? Math.floor(this.u.uT.value * 11 + k * 3) % 8 : 9 + Math.floor(this.u.uT.value * 8 + k) % 8); if (b.n >= 60) return; const ot = this.G && k < hn; D.position.set(x + Math.cos(a) * side, ot ? 0.19 + (f < 1 ? Math.abs(Math.sin(this.u.uT.value * 9 + k)) * 0.05 : 0) : 0, z - Math.sin(a) * side); D.rotation.set(0, a, 0); D.scale.setScalar(0.19); D.updateMatrix(); b.setMatrixAt(b.n++, D.matrix); if (ot) pp.beast('ot', D.position.x, D.position.y - 0.19, D.position.z, a - Math.PI / 2, 0.3); }
  }
  fight(id) { const p = this.plots.get(id), c = p && this.cells.get(p.cell); if (c) for (let k = 0; k < 7; k++) { const a = k * 0.9; setTimeout(() => this.puff(c.x + Math.cos(a) * 4.6, c.z + Math.sin(a) * 4.6, 8, 0.2, 0.3), k * 160); } }

  // ---------------------------------------------------------------- effektlar
  select(p, i) { if (!p) { this.ring.visible = false; return; } const [x, z] = this.tilePos(p, i); this.ring.position.set(x, 0.05, z); this.ring.visible = true; }
  pickFree(q, r) { const [x, z] = hexPos(q, r); this.ring.position.set(x, 0.05, z); this.ring.visible = true; }
  smoke(x, z) { for (let k = 0; k < 2; k++) { const a = Math.random() * TAU, r = 0.12 + Math.random() * 0.2; this.fx.push({ m: 'cloud_small', t: 0, L: 1.6, f: (o, t) => [x + Math.cos(a) * r + t * 0.5, 0.9 + t * 1.7, z + Math.sin(a) * r, a, 0.3 * (0.4 + t) * (1 - t) * 3] }); } }
  // yonayotgan binolar: uch til alanga
  flames(L) {
    const F = this.fl ||= []; while (F.length < L.length) { const g = new T.Group(); for (const [c, s, y] of [['#ff5a1a', 1, 0], ['#ffa51f', 0.66, 0.02], ['#ffe27a', 0.36, 0.04]]) for (let k = 0; k < 3; k++) { const m = new T.Mesh(this.flG ||= new T.ConeGeometry(0.2, 0.95, 7).translate(0, 0.47, 0), new T.MeshBasicMaterial({ color: c, toneMapped: false })); const a = k * 2.1; m.position.set(Math.cos(a) * 0.24 + (1 - s) * 0.03, 0.45 + y, Math.sin(a) * 0.24 + (1 - s) * 0.16); m.userData = { s: s * (k ? 0.8 : 1.15), k }; g.add(m); } this.S.add(g); F.push(g); }
    const t = performance.now() / 1000; F.forEach((g, i) => { const o = L[i]; g.visible = !!o; if (o) { g.position.set(o[0], 0, o[1]); g.children.forEach((m, j) => { const u = m.userData; m.scale.set(u.s, u.s * (0.85 + 0.3 * Math.sin(t * 11 + j * 1.7 + i)), u.s); }); } });
  }
  puff(x, z, n = 7, y = 0.1, s = 0.16) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, v = 0.6 + Math.random(); this.fx.push({ m: 'cloud_small', t: 0, L: 0.7 + Math.random() * 0.3, f: (o, t) => [x + Math.cos(a) * v * t * 0.8, y + t * 0.5, z + Math.sin(a) * v * t * 0.8, a, s * (0.3 + t) * (1 - t) * 3] }); } }
  chopFx(p, i, rock) {
    const [x, z] = this.tilePos(p, i); if (rock) { for (let k = 0; k < 6; k++) { const a = Math.random() * TAU; this.fx.push({ m: 'rock_single_A', t: 0, L: 0.7, f: (o, t) => [x + Math.cos(a) * t * 1.1, 0.3 + t * 1.6 - t * t * 2, z + Math.sin(a) * t * 1.1, a + t * 6, 1.3 * (1 - t * 0.6)] }); } this.puff(x, z, 5); return; }
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + Math.random(), px = x + Math.cos(a) * 0.45, pz = z + Math.sin(a) * 0.45, d = Math.random() * TAU; this.fx.push({ m: 'tree_single_A', t: -k * 0.07, L: 0.95, tilt: d, f: (o, t) => [px, 0, pz, d, t < 0.8 ? 0.95 : 0.95 * (1 - t) * 5, Math.min(1, t * t * 2.6) * 1.45] }); }
    setTimeout(() => this.puff(x, z, 6), 450); this.fx.push({ m: 'resource_lumber', t: -0.55, L: 0.9, f: (o, t) => [x, 0.1 + Math.sin(t * Math.PI) * 0.9, z, t * 3, 1.5 * Math.min(1, t * 5) * (t > 0.8 ? (1 - t) * 5 : 1)] });
  }
  dropFx(p, i) { const [x, z] = this.tilePos(p, i); this.puff(x, z, 12, 0.15, 0.24); this.pop = { p: p.id, i, t: 0 }; }
  effects(dt) {
    if (!this.fxm) { this.fxm = new Map(); this.sp = new T.InstancedMesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, map: glow() }), 260); this.sp.frustumCulled = false; this.sp.count = 0; this.S.add(this.sp); }
    const cnt = {}; this.fx = this.fx.filter((o) => { o.t += dt / o.L; if (o.t < 0) return true; if (o.t >= 1) return false; let b = this.fxm.get(o.m); if (!b) { const g = this.A.geo[o.m].clone(), tm = new T.InstancedBufferAttribute(new Float32Array(64 * 3), 3); g.setAttribute('team', tm); b = new T.InstancedMesh(g, this.m, 64); b.castShadow = o.m !== 'cloud_small'; b.frustumCulled = false; this.S.add(b); this.fxm.set(o.m, b); }
      const i = (cnt[o.m] = (cnt[o.m] || 0) + 1) - 1; if (i >= 64) return true; const [x, y, z, a, s, tl] = o.f(o, o.t); D.position.set(x, y, z); D.rotation.set(0, a, 0); if (tl) { AX.set(Math.cos(o.tilt), 0, Math.sin(o.tilt)); D.quaternion.setFromAxisAngle(AX, tl); } D.scale.setScalar(Math.max(0.001, s)); D.updateMatrix(); b.setMatrixAt(i, D.matrix); b.instanceMatrix.needsUpdate = true; return true; });
    for (const [k, b] of this.fxm) { b.count = cnt[k] || 0; b.visible = b.count > 0; }
    // tegirmon parraklari
    let n = 0; const w = this.dynM ||= (() => { const g = this.A.geo.b_windmill.clone(); g.setAttribute('team', new T.InstancedBufferAttribute(new Float32Array(120 * 3), 3)); const m = new T.InstancedMesh(g, this.m, 120); m.castShadow = true; m.frustumCulled = false; this.S.add(m); return m; })();
    if (!w.userData.p) { w.geometry.computeBoundingBox(); w.userData.p = w.geometry.boundingBox.getCenter(new T.Vector3()); }
    const c = w.userData.p; for (const d of this.dyn) { if (n >= 120) break; M1.makeRotationY(d.a).scale(V1.setScalar(d.s)); M1.setPosition(d.x, 0, d.z); M2.makeTranslation(c.x, c.y, c.z); M1.multiply(M2); M2.makeRotationZ(this.u.uT.value * d.sp + d.x); M1.multiply(M2); M2.makeTranslation(-c.x, -c.y, -c.z); M1.multiply(M2); w.setMatrixAt(n++, M1); } w.count = n; w.visible = n > 0; w.instanceMatrix.needsUpdate = true;
    // tunda derazalar nuri
    let g = 0; if (this.night > 0.02) for (const c2 of this.vis || []) { const p = this.byCell.get(c2.i); if (c2.kind === 'plaza') { g = this.lamp(g, c2.x, 1, c2.z + 1.2, 1.6); } if (!p) continue; this.tilesIn(p, c2.i).forEach(([t, i]) => { if (g < 258 && t.k === 'b' && C.lvlOf(t) && t.b !== 'dala' && t.b !== 'quduq' && !t.x) { const [x, z] = this.tilePos(p, i); g = this.lamp(g, x, 0.45, z + 0.35, t.b === 'qasr' || t.b === 'kazino' || t.b === 'maktab' || t.b === 'shifoxona' ? 1.7 : 0.95); } }); if (p.dec?.lamp) for (let k = 0; k < 6 && g < 250; k++) { const o = C.PLOT[8 + k * 2], [x, z] = hexPos(c2.q + o[0], c2.r + o[1]), a = Math.atan2(z - c2.z, x - c2.x); g = this.lamp(g, x + Math.cos(a) * 1.22 - Math.sin(a) * 0.55, 1.0, z + Math.sin(a) * 1.22 + Math.cos(a) * 0.55, 1.5); } }
    if (this.night > 0.02) for (const m of this.mons || []) if (m.k === 'mayoq' && m.done && g < 256) { const c2 = this.cells.get(m.cell); if (c2) g = this.lamp(g, c2.x, 4.65, c2.z, 3.4); }
    this.sp.count = g; this.sp.visible = g > 0; if (g) { this.sp.material.opacity = 0.75 * this.night; this.sp.instanceMatrix.needsUpdate = true; }
  }
  lamp(i, x, y, z, s) { D.position.set(x, y, z); D.quaternion.copy(this.cam.quaternion); D.scale.setScalar(s); D.updateMatrix(); this.sp.setMatrixAt(i, D.matrix); return i + 1; }

  frame(dt, now, day) {
    this.u.uT.value += dt; this.camera(dt); this.weather(dt); this.light(day); if (this.moved) { this.moved = false; this.tick = (this.tick || 0) + 1; this.need = true; }
    if (this.dirty || (this.need && this.tick % 4 === 0) || (this.need && !this.moved && Math.random() < 0.3) || this.vis?.some((c) => c.next <= now)) { this.rebuild(now); this.need = false; }
    if (this.ring.visible) { this.ring.material.opacity = 0.75 + Math.sin(this.u.uT.value * 5) * 0.25; }
    this.people.step(dt, now); this.sea(now); this.effects(dt); this.shadows(); this.R.render(this.S, this.cam);
    this.ft = (this.ft || 16) * 0.96 + dt * 1000 * 0.04; if (!this.on.fixed && this.ft > 34 && this.pr > 1.1 && this.u.uT.value > 6) { this.pr = Math.max(1, this.pr - 0.4); this.ft = 18; this.size(); }
  }
}
const D = new T.Object3D(), AX = new T.Vector3(), V1 = new T.Vector3(), PV = new T.Vector3(), M1 = new T.Matrix4(), M2 = new T.Matrix4(), TC = new T.Color(), LC = {};
const lin = (c) => { if (!c) return LC[0] ||= [0.5, 0.5, 0.5]; return LC[c] ||= new T.Color(c).toArray(); };
const glow = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#fff8'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };

// ------------------------------------------------------------------ odamlar: kamera yaqinida ko'chalarda yuradi, ish joyida ishlaydi
class People {
  constructor(w) { this.w = w; this.L = new Map(); this.B = {}; }
  mesh(k, f) { const n = k + f; let b = this.B[n]; if (!b) { b = this.B[n] = new T.InstancedMesh(this.w.A.people[k][f], this.w.mp, 60); b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false; b.n = 0; this.w.S.add(b); } return b; }
  beast(k, x, y, z, a, s) { const n = '@' + k; let b = this.B[n]; if (!b) { b = this.B[n] = new T.InstancedMesh(this.w.G[k], this.w.ma, 90); b.castShadow = true; b.frustumCulled = false; b.n = 0; this.w.S.add(b); } if (b.n >= 90) return; D.position.set(x, y, z); D.rotation.set(0, a, 0); D.scale.setScalar(s); D.updateMatrix(); b.setMatrixAt(b.n++, D.matrix); }
  vert(c, i, v) { const [x, z] = hexPos(c.q + C.PLOT[i][0], c.r + C.PLOT[i][1]), a = Math.PI / 6 + v * Math.PI / 3; return [x + Math.cos(a) * 1.1547, z + Math.sin(a) * 1.1547]; }
  spawn(c, p) {
    const L = [], home = p && p.cells[0] === c.i, n = p ? Math.min(home ? 9 : 5, Math.ceil(p.pop * 0.6 / p.cells.length)) : c.kind === 'plaza' ? 14 : 0;
    for (let k = 0; k < n; k++) { const i = Math.floor(Math.random() * 19), v = Math.floor(Math.random() * 6), [x, z] = this.vert(c, i, v); L.push({ c, i, v, x, z, tx: x, tz: z, k: ['rogue', 'mage', 'barb2', 'rogue', 'mage'][k % 5], s: 0.42 + Math.random() * 0.2, ph: Math.random() * 8, wait: Math.random() * 3 }); }
    if (home) for (let k = 0; k < Math.min(6, Math.ceil(p.arm / 2)); k++) { const i = 7 + k * 2, [x, z] = this.vert(c, i, k); L.push({ c, i, v: k, x, z, tx: x, tz: z, k: 'knight', s: 0.4, ph: k, wait: k * 0.4 }); } // qorovul askarlar
    if (p) this.w.tilesIn(p, c.i).forEach(([t, i]) => { if (t.k !== 'b') return; const [x, z] = this.w.tilePos(p, i), J = (k, a, dx, dz, r) => L.push({ c, x: x + dx, z: z + dz, k, act: a, a: r, ph: Math.random() * 8 });
      if (t.u) { J('barb', 'chop', 0.72, 0.5, -2.2); J('rogue', 'chop', -0.7, 0.55, 2.2); return; } if (t.o && t.b !== 'bozor') return;
      if (t.b === 'yogoch') J('barb', 'chop', 0.35, 0.82, 1.2); if (t.b === 'karyer') J('barb', 'chop', 0.3, 0.85, 3); if (t.b === 'dala') { J('rogue', 'chop', -0.3, 0.2, 0.6); if (t.l > 1) J('mage', 'chop', 0.4, -0.2, 2); }
      if (t.b === 'bozor') { J('mage', 'idle', 0, 0.86, 3.1); J('rogue', 'idle', 0.35, 0.95, 3.4); } if (t.b === 'mirshab') { J('knight', 'idle', 0.45, 0.8, 0); J('knight', 'idle', -0.45, 0.8, 0); } if (t.b === 'qasr') { J('knight', 'idle', 0.35, 1.05, 0); J('knight', 'idle', -0.35, 1.05, 0); } if (t.b === 'kazarma') { J('knight', 'chop', 0.3, 0.9, 0.4); J('knight', 'chop', -0.4, 0.85, -0.4); } if (t.b === 'kazino' && !t.x) { J('mage', 'idle', 0.42, 0.98, 2.6); J('rogue', 'idle', -0.45, 1, 3.6); J('knight', 'idle', 0.18, 1.08, 0.2); } if (t.b === 'qovoq' && !t.x) { J('barb', 'idle', 0.2, 0.92, 0.5); J('rogue', 'idle', -0.2, 0.95, 0.9); }
      if (t.b === 'ferma' && p.an) { const q = []; for (const k of ['ot', 'sigir', 'qoy']) for (let n = 0; n < (p.an[k] || 0); n++) q.push(k); let from = 0; for (let j = 0; j < i; j++) { const o = p.tiles[j]; if (o.b === 'ferma') from += C.HERD * C.lvlOf(o); } const a = this.w.face(c, i);
        q.slice(from, from + C.HERD * C.lvlOf(t)).slice(0, 9).forEach((k, n) => { const g = n * 2.4, R = 0.25 + 0.7 * ((n * 0.37) % 1); L.push({ an: k, ox: x, oz: z, fa: a, u: Math.cos(g) * R * 0.5, v: 0.36 + Math.sin(g) * R * 0.3, tu: 0, tv: 0.36, a: g, wait: Math.random() * 6, ph: g, s: k === 'qoy' ? 0.27 : 0.25 }); }); J('rogue', 'chop', -0.72, 0.5, 1.2); }
      if (t.b === 'maktab' && !t.x) { J('mage', 'idle', 0.3, 0.95, 2.6); J('rogue', 'idle', -0.05, 1.02, 3.4); } if (t.b === 'shifoxona' && !t.x) { J('mage', 'idle', -0.1, 0.95, 0.4); if (p.sick > 0) J('rogue', 'idle', 0.12, 1.02, 3.3); }
      if (t.b === 'temirchi') J('barb', 'chop', 0.2, 0.72, 2.6); });
    if (c.kind === 'plaza') for (const s of [-1, 1]) L.push({ c, x: c.x + s * 0.4, z: c.z + 1.1, k: 'knight', act: 'idle', a: 0, ph: 0 });
    return L;
  }
  step(dt, now) {
    const w = this.w, near = w.v.d < 44; for (const k in this.B) this.B[k].n = 0;
    if (near) for (const c of w.vis || []) {
      if (Math.hypot(c.x - w.v.x, c.z - w.v.z) > 20 || (c.kind !== 'plot' && c.kind !== 'plaza')) continue; const p = w.byCell.get(c.i), rev = p ? p.pop + ':' + p.arm + ':' + (w.G ? 1 : 0) + JSON.stringify(p.an || 0) + ':' + p.tiles.map((t) => (t.b || '') + (t.u ? 1 : 0) + (t.x ? 2 : 0)).join('') : 0; let e = this.L.get(c.i); if (!e || e.rev !== rev) { e = { rev, L: this.spawn(c, p) }; this.L.set(c.i, e); }
      for (const o of e.L) {
        if (o.an) { if (!w.G) continue; o.ph += dt; let bob = 0; if (o.wait > 0) o.wait -= dt; else { const du = o.tu - o.u, dv = o.tv - o.v, d = Math.hypot(du, dv); if (d < 0.02) { o.wait = 2 + Math.random() * 7; const g = Math.random() * TAU, R = Math.sqrt(Math.random()); o.tu = Math.cos(g) * R * 0.5; o.tv = 0.36 + Math.sin(g) * R * 0.3; } else { const m = Math.min(d, dt * 0.13), to = Math.atan2(-dv, du); let da = to - o.a; da = Math.atan2(Math.sin(da), Math.cos(da)); o.a += da * Math.min(1, dt * 4); o.u += du / d * m; o.v += dv / d * m; bob = Math.abs(Math.sin(o.ph * 7)) * 0.012; } }
          const cs = Math.cos(o.fa), sn = Math.sin(o.fa); this.beast(o.an, o.ox + o.u * cs + o.v * sn, bob, o.oz - o.u * sn + o.v * cs, o.a + o.fa, o.s); continue; }
        o.ph += dt; let f = 8;
        if (o.act === 'chop') f = 9 + Math.floor(o.ph * 8) % 8; else if (o.act === 'idle') f = 8;
        else if (o.wait > 0) o.wait -= dt; else {
          const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz);
          if (d < 0.05) { if (Math.random() < 0.18) o.wait = 1 + Math.random() * 3; const s = Math.random() < 0.5 ? 1 : 5; if (Math.random() < 0.35 && C.NEAR[o.i].length) { const [x, z] = [o.x, o.z]; const j = C.NEAR[o.i][Math.floor(Math.random() * C.NEAR[o.i].length)]; for (let v = 0; v < 6; v++) { const [a, b] = this.vert(c, j, v); if (Math.hypot(a - x, b - z) < 0.1) { o.i = j; o.v = v; break; } } } o.v = (o.v + s) % 6; [o.tx, o.tz] = this.vert(c, o.i, o.v); }
          else { const m = Math.min(d, o.s * dt); o.x += dx / d * m; o.z += dz / d * m; let t = Math.atan2(dx, dz) - (o.a || 0); t = Math.atan2(Math.sin(t), Math.cos(t)); o.a = (o.a || 0) + t * Math.min(1, dt * 8); f = Math.floor(o.ph * 11) % 8; }
        }
        const b = this.mesh(o.k === 'barb2' ? 'mage' : o.k, f); if (b.n >= 60) continue; D.position.set(o.x, 0, o.z); D.rotation.set(0, o.a || 0, 0); D.scale.setScalar(0.17); D.updateMatrix(); b.setMatrixAt(b.n++, D.matrix);
      }
    }
    if (w.v.d < 110) for (const r of w.raids || []) w.march(r, now, this);
    for (const k in this.B) { const b = this.B[k]; b.count = b.n; b.visible = b.n > 0; if (b.n) b.instanceMatrix.needsUpdate = true; }
  }
}
