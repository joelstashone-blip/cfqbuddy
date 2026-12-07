/* Atelier — 3D garment viewer and editor.
   Garments drawn from the Library are cut into front and back panels from their real outline (cm),
   placed around a body built from measurements, sewn together along their seams and draped with a
   position-based cloth simulation. Fabric stiffness and stretch come from the chosen material. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = A.esc;
  const PI = Math.PI;
  const Fit = (window.Fitting = {});

  /* ================= cutting a garment into panels ================= */
  const OPEN = new Set(['CF', 'SQ', 'WC', 'SO', 'HE', 'CH', 'BB', 'HO']);
  const PIN = new Set(['CF', 'SQ', 'WC', 'BB']);

  function segEnds(names, i, n) {
    let cur = null, next = null;
    for (let k = i; k >= 0; k--) if (names[k]) { cur = names[k]; break; }
    for (let k = i + 1; k < n; k++) if (names[k]) { next = names[k]; break; }
    return { cur, next };
  }
  function segKind(names, i, n) {
    const { cur, next } = segEnds(names, i, n);
    if (!cur) return { sewn: false, pin: false };
    if (next === 'CRI' && cur !== 'HI' && cur !== 'CRI') return { sewn: false, pin: false };
    if (cur === 'NP') return next === 'SP' ? { sewn: true } : { sewn: false, pin: true };
    if (cur === 'SP') return { sewn: next === 'SO', pin: false };
    if (OPEN.has(cur)) return { sewn: false, pin: PIN.has(cur) };
    return { sewn: true, pin: false };
  }

  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return { x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y };
  };

  /* panel mesh in flat cm coordinates (x right, y down from the garment's top anchor) */
  Fit.panel = (g) => {
    const G = g.garment;
    const bd = g.children.find((c) => c.role === 'body');
    if (!bd || !G || bd.nodes.length !== G.n * 2 - 2) return null;
    const cm = G.cm, n = G.n;
    const tp = (q) => q && A.M.apply(bd.m, q);
    const nodes = bd.nodes.map((nd) => ({ p: tp(nd), hi: tp(nd.hi), ho: tp(nd.ho) }));
    const names = [];
    for (const k in G.idx) names[G.idx[k]] = k;
    const kinds = [];
    for (let i = 0; i < n - 1; i++) kinds.push({ ...segKind(names, i, n), ...segEnds(names, i, n) });
    const half = (k) => (k <= n - 1 ? k : 2 * n - 2 - k);
    const NN = nodes.length;
    // sample the outline
    const poly = [];
    let area = 0;
    for (let k = 0; k < NN; k++) {
      const a = nodes[k], b = nodes[(k + 1) % NN];
      const sid = Math.min(half(k), half((k + 1) % NN));
      const kd = kinds[sid] || { sewn: false };
      const P0 = a.p, P1 = a.ho || a.p, P2 = b.hi || b.p, P3 = b.p;
      const L = Math.hypot(P3.x - P0.x, P3.y - P0.y) * cm + Math.hypot(P1.x - P0.x, P1.y - P0.y) * cm;
      const steps = Math.max(1, Math.ceil(L / 0.8));
      for (let s = 0; s < steps; s++) {
        const q = bez(P0, P1, P2, P3, s / steps);
        poly.push({ x: q.x * cm, y: q.y * cm, sewn: !!kd.sewn, pin: !!kd.pin, sid, k, side: k < n - 1 ? 1 : -1, named: s === 0 ? names[half(k)] || null : null });
      }
    }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      area += a.x * b.y - b.x * a.y;
    }
    area = Math.abs(area / 2);
    const h = Math.max(1.5, Math.min(3, Math.sqrt(area / 650)));
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const q of poly) { minx = Math.min(minx, q.x); miny = Math.min(miny, q.y); maxx = Math.max(maxx, q.x); maxy = Math.max(maxy, q.y); }
    // non-zero winding: where the drawn sleeve overlaps the body it is still cloth
    // cut-outs: areas taken out of the cloth; their edges are open (not sewn, not hung)
    const cutPolys = g.children.filter((c) => c.role === 'cut' && c.nodes && c.nodes.length > 2).map((c) => c.nodes.map((nd) => { const q = A.M.apply(c.m, nd); return { x: q.x * cm, y: q.y * cm, sewn: false, pin: false }; }));
    const pip = (P, x, y) => {
      let w = 0;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const a = P[j], b = P[i];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) w += b.y > a.y ? 1 : -1;
      }
      return w !== 0;
    };
    const inside = (x, y) => pip(poly, x, y) && !cutPolys.some((P) => pip(P, x, y));
    const nearest = (x, y) => {
      let best = null, bd2 = Infinity;
      for (const P of [poly, ...cutPolys])
        for (let i = 0; i < P.length; i++) {
          const a = P[i], b = P[(i + 1) % P.length];
          const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1e-9;
          const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / L2));
          const px = a.x + vx * t, py = a.y + vy * t, d2 = (px - x) ** 2 + (py - y) ** 2;
          if (d2 < bd2) { bd2 = d2; best = { x: px, y: py, d: Math.sqrt(d2), sewn: a.sewn, pin: a.pin, sid: a.sid == null ? -1 : a.sid }; }
        }
      return best;
    };
    // grid, symmetric about x = 0
    const x0 = -Math.ceil(-minx / h) * h, y0 = miny - h * 0.5;
    const cols = Math.ceil((maxx - x0) / h) + 2, rows = Math.ceil((maxy - y0) / h) + 2;
    const inG = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) inG[j * cols + i] = inside(x0 + i * h, y0 + j * h) ? 1 : 0;
    const idx = new Int32Array(cols * rows).fill(-1);
    const verts = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        const x = x0 + i * h, y = y0 + j * h;
        let use = inG[k], boundary = null;
        if (!use) {
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => i + a >= 0 && i + a < cols && j + b >= 0 && j + b < rows && inG[(j + b) * cols + i + a]);
          if (nb) { boundary = nearest(x, y); use = 1; }
        } else {
          // only snap points that sit on the mesh's real edge: an outline segment that runs
          // through the inside of the flat (the sleeve underseam drawn over the body) is not an edge
          const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => i + a < 0 || i + a >= cols || j + b < 0 || j + b >= rows || !inG[(j + b) * cols + i + a]);
          const q = edge && nearest(x, y);
          if (q && q.d < h * 0.4) boundary = q;
        }
        if (!use) continue;
        idx[k] = verts.length;
        verts.push(boundary ? { x: boundary.x, y: boundary.y, b: true, sewn: boundary.sewn, pin: boundary.pin, sid: boundary.sid, i, j } : { x, y, b: false, i, j });
      }
    const tris = [];
    const ok = (a, b, c) => {
      const A1 = verts[a], B1 = verts[b], C1 = verts[c];
      return Math.abs((B1.x - A1.x) * (C1.y - A1.y) - (C1.x - A1.x) * (B1.y - A1.y)) > h * h * 0.04;
    };
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const a = idx[j * cols + i], b = idx[j * cols + i + 1], c = idx[(j + 1) * cols + i], d = idx[(j + 1) * cols + i + 1];
        const alt = (i + j) % 2 === 0;
        const add = (p, q, r) => { if (p >= 0 && q >= 0 && r >= 0 && ok(p, q, r)) tris.push(p, q, r); };
        if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
          if (alt) { add(a, c, b); add(b, c, d); } else { add(a, c, d); add(a, d, b); }
        } else { add(a, c, b); add(b, c, d); add(a, c, d); add(a, d, b); }
      }
    // edges (structural + shear) and bending
    const eset = new Set(), edges = [];
    const addE = (a, b, kind) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (eset.has(key)) return;
      eset.add(key);
      edges.push(a, b, Math.hypot(verts[a].x - verts[b].x, verts[a].y - verts[b].y), kind);
    };
    for (let t = 0; t < tris.length; t += 3) { addE(tris[t], tris[t + 1], 0); addE(tris[t + 1], tris[t + 2], 0); addE(tris[t + 2], tris[t], 0); }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = idx[j * cols + i];
        if (a < 0) continue;
        if (i + 2 < cols && idx[j * cols + i + 1] >= 0 && idx[j * cols + i + 2] >= 0) addE(a, idx[j * cols + i + 2], 1);
        if (j + 2 < rows && idx[(j + 1) * cols + i] >= 0 && idx[(j + 2) * cols + i] >= 0) addE(a, idx[(j + 2) * cols + i], 1);
      }
    // used vertices only
    const used = new Uint8Array(verts.length);
    for (const t of tris) used[t] = 1;
    // every vertex on the mesh's open edge belongs to the outline: give it that segment's seam / pin
    const ecount = new Map();
    for (let t = 0; t < tris.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = tris[t + k], b = tris[t + ((k + 1) % 3)];
        const key = a < b ? a * 1e6 + b : b * 1e6 + a;
        ecount.set(key, (ecount.get(key) || 0) + 1);
      }
    for (const [key, c] of ecount) {
      if (c !== 1) continue;
      for (const v of [Math.floor(key / 1e6), key % 1e6]) {
        const q = verts[v];
        if (q.b) continue;
        const nb = nearest(q.x, q.y);
        Object.assign(q, { b: true, sewn: nb.sewn, pin: nb.pin, sid: nb.sid });
      }
    }
    // if cutting took away every point the garment hangs from (a strapless top), it hangs from its new top edge
    if (cutPolys.length && !verts.some((q, i) => used[i] && q.b && q.pin)) {
      let top = Infinity;
      verts.forEach((q, i) => { if (used[i] && q.b) top = Math.min(top, q.y); });
      verts.forEach((q, i) => { if (used[i] && q.b && q.y < top + 2) q.pin = true; });
    }
    const named = {};
    for (const k in G.idx) { const q = nodes[G.idx[k]].p; named[k] = { x: Math.abs(q.x * cm), y: q.y * cm }; }
    const pnodes = nodes.map((nd, k) => ({ x: nd.p.x * cm, y: nd.p.y * cm, k, i: half(k), mirror: k > n - 1, name: names[half(k)] || null }));
    return { verts, tris, edges, used, h, named, bounds: { minx, miny, maxx, maxy }, local: { cm, bd }, outline: poly, holes: cutPolys, kinds, nodes: pnodes, n };
  };

  /* the back piece is the front with the neckline raised (flat cm in, flat cm out) */
  Fit.backMap = (g) => {
    const t = Templates.get(g.garment.tpl);
    const gp = g.garment.params || {};
    const nh = (gp.neck || 18) / 2, drop = gp.neckDrop || 0;
    const lift = t && t.block === 'top' && !t.o.bib && drop > 3.5 ? drop - 2.2 : 0;
    return (q) => {
      if (!lift) return { x: q.x, y: q.y };
      const fx = Math.max(0, 1 - (q.x / (nh * 1.6)) ** 2);
      const fy = Math.max(0, 1 - Math.max(0, q.y - drop * 0.5) / 14);
      return { x: q.x, y: q.y - lift * fx * fy };
    };
  };

  /* ---------- material → cloth behaviour ---------- */
  Fit.behaviour = (g, doc) => {
    const bd = g.children.find((c) => c.role === 'body');
    const fab = bd && bd.fill && bd.fill.type === 'fabric' ? doc.fabrics.find((f) => f.id === bd.fill.fabric) : null;
    const mat = fab && fab.material ? Fabrics.material(fab.material) : null;
    const drape = (mat ? mat.drape : 'Soft').toLowerCase(), st = (mat ? mat.stretch : 'Slight').toLowerCase();
    const table = [['very fluid', 0.04], ['floaty', 0.04], ['airy', 0.06], ['heavy, fluid', 0.1], ['fluid', 0.1], ['stiff', 0.9], ['bulky', 0.75], ['lofty', 0.7], ['structured', 0.7], ['crisp', 0.6], ['tailored', 0.6], ['relaxed', 0.4], ['supple', 0.32], ['body', 0.25], ['compressive', 0.25], ['soft', 0.28], ['light', 0.3]];
    let bend = 0.3;
    for (const [k, v] of table) if (drape.includes(k)) { bend = v; break; }
    const stretch = st.includes('4-way') ? 0.6 : st.includes('2-way') ? 0.75 : st.includes('slight') ? 0.92 : 1;
    const thick = mat && ['puffer', 'faux-fur', 'fleece'].includes(mat.id) ? 1.2 : mat && ['wool-knit', 'tweed', 'velvet', 'corduroy'].includes(mat.id) ? 0.5 : 0.25;
    const gsm = Fit.gsmOf(mat);
    const base = { bend, stretch, thick, gsm };
    // fabric physics set by hand (3D viewer › Fabric physics) override the material's own
    const ph = (g.garment && g.garment.phys) || null;
    const v = ph ? Fit.physToSim(ph) : base;
    const grav = Math.max(0.55, Math.min(1.7, Math.pow((v.gsm || 180) / 180, 0.35)));
    return { bend: v.bend, stretch: v.stretch, thick: v.thick, gsm: v.gsm, grav, mat, fab, base, custom: !!ph };
  };
  /* fabric weight in g/m² from a material's description ("340–410 g/m² (12–14 oz)") */
  Fit.gsmOf = (mat) => {
    const r = mat && /(\d+)(?:\s*[–-]\s*(\d+))?\s*g\/m/.exec(mat.weight || '');
    return r ? (+r[1] + +(r[2] || r[1])) / 2 : 160;
  };
  /* the four numbers people set (stretch %, stiffness %, weight g/m², thickness mm) ↔ the simulation's */
  Fit.simToPhys = (b) => ({ stretch: Math.round(A.clamp((1 - b.stretch) * 200, 0, 100)), bend: Math.round(A.clamp(((b.bend - 0.04) / 0.86) * 100, 0, 100)), weight: Math.round(b.gsm || 160), thick: Math.round(b.thick * 100) / 10 });
  Fit.physToSim = (p) => ({ stretch: 1 - A.clamp(p.stretch, 0, 100) / 200, bend: 0.04 + (A.clamp(p.bend, 0, 100) / 100) * 0.86, gsm: A.clamp(p.weight || 160, 20, 900), thick: A.clamp(p.thick || 2.5, 0.2, 15) / 10 });
  /* ready-made fabric physics, as in a 3D garment program's fabric library */
  Fit.PHYS_PRESETS = [
    ['chiffon', 'Chiffon / georgette', { stretch: 10, bend: 1, weight: 50, thick: 0.3 }],
    ['silk', 'Silk charmeuse', { stretch: 8, bend: 4, weight: 90, thick: 0.4 }],
    ['jersey', 'Cotton jersey (T-shirt)', { stretch: 50, bend: 20, weight: 170, thick: 1.2 }],
    ['rib', 'Rib knit', { stretch: 75, bend: 25, weight: 230, thick: 2 }],
    ['poplin', 'Cotton poplin (shirt)', { stretch: 6, bend: 35, weight: 120, thick: 0.8 }],
    ['linen', 'Linen', { stretch: 2, bend: 40, weight: 170, thick: 1 }],
    ['crepe', 'Crepe (dress)', { stretch: 12, bend: 10, weight: 160, thick: 0.8 }],
    ['denim', 'Denim', { stretch: 10, bend: 75, weight: 380, thick: 2.5 }],
    ['canvas', 'Canvas / twill', { stretch: 2, bend: 85, weight: 340, thick: 2.5 }],
    ['wool', 'Wool coating', { stretch: 4, bend: 70, weight: 450, thick: 4 }],
    ['leather', 'Leather', { stretch: 6, bend: 90, weight: 600, thick: 5 }],
    ['neoprene', 'Neoprene / scuba', { stretch: 40, bend: 80, weight: 300, thick: 6 }],
    ['puffer', 'Padded / puffer', { stretch: 4, bend: 95, weight: 280, thick: 12 }],
  ];

  /* sleeves: find each vertex's place along and across the sleeve, and how much room the arm needs */
  const collideArms = (c) => c && c.arms !== false;
  function armR(A, sa) {
    const [u, f] = A.segs;
    const Lu = Math.hypot(u.b.x - u.a.x, u.b.y - u.a.y), Lf = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
    if (sa <= Lu) return u.ra + (u.rb - u.ra) * (sa / Lu);
    if (sa <= Lu + Lf) return f.ra + (f.rb - f.ra) * ((sa - Lu) / Lf);
    return A.hand.r;
  }
  function sleeveFrame(P, M) {
    const N = P.named;
    if (!N.SP || !N.SO || !N.SI || !N.UA) return null;
    const ux0 = N.SO.x - N.SP.x, uy0 = N.SO.y - N.SP.y, L = Math.hypot(ux0, uy0);
    const u = { x: ux0 / L, y: uy0 / L }, n = { x: -u.y, y: u.x };
    const loc = (q) => { const rx = q.x - N.SP.x, ry = q.y - N.SP.y; return { s: rx * u.x + ry * u.y, v: rx * n.x + ry * n.y }; };
    const ua = loc(N.UA), si = loc(N.SI), so = loc(N.SO);
    if (!(ua.v > 0.5) || !(si.s > ua.s)) return null;
    const band = (s) => (s < ua.s ? (ua.v * Math.max(0, s)) / ua.s : ua.v + (si.v - ua.v) * Math.min(1, (s - ua.s) / (si.s - ua.s)));
    const A = M.arms[1];
    const map = [];
    P.verts.forEach((q, i) => {
      const l = loc({ x: Math.abs(q.x), y: q.y });
      if (l.s < -0.3 || l.s > Math.max(so.s, si.s) + 1) return;
      const b = band(l.s);
      if (l.v < -0.6 || l.v > b + 0.4 || b < 0.05) return;
      const f = Math.max(0, Math.min(1, l.v / Math.max(b, 0.3)));
      const sa = l.s + 2;
      const taper = l.s < ua.s ? Math.max(0.15, l.s / ua.s) : 1;
      const need = (PI * (armR(A, sa) + 1.4) * 1.15 + 2) * taper;
      const k = Math.max(1, Math.min(4, need / Math.max(b, 0.3)));
      map[i] = { s: l.s, f, virt: { x: l.s, y: l.v * k } };
    });
    return { map };
  }

  /* order garments are put on: underwear, bottoms, tops, outerwear */
  const LAYER = { 'Swim & underwear': 0, Bottoms: 1, Skirts: 1, Activewear: 2, Tops: 2, Knitwear: 3, Dresses: 2, 'One-pieces': 2, Outerwear: 4 };

  /* ================= cloth ================= */
  class Cloth {
    constructor(g, M, collide, layer, doc) {
      this.g = g;
      this.layer = layer;
      this.M = M;
      this.ok = false;
      const P = Fit.panel(g);
      if (!P) return;
      const t = Templates.get(g.garment.tpl);
      this.tpl = t;
      this.P = P;
      this.beh = Fit.behaviour(g, doc);
      this.collide = collide;
      this.off = 0.35 + layer * 1.1 + this.beh.thick;
      const nv = P.verts.length;
      this.nv = nv;
      const N2 = nv * 2;
      this.pos = new Float32Array(N2 * 3);
      this.prev = new Float32Array(N2 * 3);
      this.rest = new Float32Array(N2 * 3);
      const anchorY = t.block === 'top' ? M.y.neckBase + 1.2 : M.y.waist + 1;
      const gap = 2.5 + layer * 1.2;
      // the back neckline sits higher than the front one
      const toBack = Fit.backMap(g);
      this.flat = [P.verts.map((q) => ({ x: q.x, y: q.y })), P.verts.map(toBack)];
      const sl = M.arms.length && collideArms(collide) ? sleeveFrame(P, M) : null;
      this.sleeve = sl;
      for (let s = 0; s < 2; s++)
        for (let v = 0; v < nv; v++) {
          const q = this.flat[s][v];
          const k = (s * nv + v) * 3;
          const sv = sl && sl.map[v];
          if (sv) {
            // sleeves start wrapped around the arm, the way pieces are arranged before sewing
            const A = M.arms.find((a) => a.side === Math.sign(q.x || 1));
            const J = A.segs[0].a, e = A.segs[1].b;
            const L = Math.hypot(e.x - J.x, e.y - J.y), dx = (e.x - J.x) / L, dy = (e.y - J.y) / L;
            const ux = -dy * Math.sign(dx || 1), uy = dx * Math.sign(dx || 1); // perpendicular, pointing up/out
            const sa = Math.min(L + 6, sv.s + 2);
            const R = armR(A, sa) + this.off + 1.4;
            const th = sv.f * PI;
            this.pos[k] = J.x + dx * sa + Math.cos(th) * R * ux;
            this.pos[k + 1] = J.y + dy * sa + Math.cos(th) * R * uy;
            this.pos[k + 2] = (s === 0 ? 1 : -1) * Math.sin(th) * R;
            continue;
          }
          const yw = anchorY - q.y;
          const dp = BodyModel.depthAt(M, yw);
          const z = s === 0 ? dp.front + gap : -(dp.back + gap);
          // start wide panels gathered in towards the body; they relax back out as they drape
          const w = BodyModel.halfWidthAt(M, yw) + gap + 1.5;
          const ax = Math.abs(q.x), x = ax <= w || yw > M.y.armpit - 2 ? ax : w + (ax - w) * 0.35;
          this.pos[k] = Math.sign(q.x) * x; this.pos[k + 1] = yw; this.pos[k + 2] = z;
        }
      this.prev.set(this.pos);
      this.rest.set(this.pos);
      // constraints
      const E = P.edges;
      const ne = E.length / 4;
      this.ci = new Int32Array(ne * 2);
      this.cj = new Int32Array(ne * 2);
      this.cr = new Float32Array(ne * 2);
      this.ck = new Float32Array(ne * 2);
      this.ch = new Uint8Array(ne * 2);
      for (let s = 0; s < 2; s++)
        for (let e = 0; e < ne; e++) {
          const c = s * ne + e, a = E[e * 4], b = E[e * 4 + 1];
          this.ci[c] = s * nv + a;
          this.cj[c] = s * nv + b;
          let fa = this.flat[s][a], fb = this.flat[s][b];
          if (sl && sl.map[a] && sl.map[b]) { fa = sl.map[a].virt; fb = sl.map[b].virt; }
          this.cr[c] = Math.hypot(fa.x - fb.x, fa.y - fb.y);
          this.ck[c] = E[e * 4 + 3] === 1 ? this.beh.bend * 0.6 : this.beh.stretch;
          this.ch[c] = E[e * 4 + 3] === 0 && Math.abs(fa.x - fb.x) > Math.abs(fa.y - fb.y) * 2 ? 1 : 0;
        }
      const seams = [], pins = [];
      for (let v = 0; v < nv; v++) {
        if (!P.used[v]) continue;
        const q = P.verts[v];
        if (q.b && q.sewn) seams.push(v);
        if (q.b && q.pin) pins.push(v, nv + v);
      }
      this.seams = Int32Array.from(seams);
      this.seam0 = Float32Array.from(seams.map((v) => Math.abs(this.pos[v * 3 + 2] - this.pos[(nv + v) * 3 + 2])));
      this.pins = Int32Array.from(pins);
      this.pinY = Float32Array.from(pins.map((v) => this.pos[v * 3 + 1]));
      this.step = 0;
      this.touch = new Float32Array(N2);
      this.ok = true;
    }
    get done() { return this.step >= Cloth.STEPS; }
    simulate(n = 1) {
      const p = this.pos, q = this.prev, dt = 1 / 60;
      for (let s = 0; s < n && (this.step < Cloth.STEPS || this.live); s++, this.step = Math.min(this.step + 1, Cloth.STEPS)) {
        const sewing = this.step < Cloth.SEW;
        const gy = -981 * dt * dt * (sewing ? 0.15 : 1) * (this.beh.grav || 1);
        const damp = sewing ? 0.9 : 0.985;
        for (let i = 0; i < p.length; i += 3) {
          const vx = (p[i] - q[i]) * damp, vy = (p[i + 1] - q[i + 1]) * damp, vz = (p[i + 2] - q[i + 2]) * damp;
          q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
          p[i] += vx; p[i + 1] += vy + gy; p[i + 2] += vz;
        }
        const sf = sewing ? Math.max(0, 1 - this.step / (Cloth.SEW * 0.85)) : 0;
        for (let it = 0; it < 16; it++) {
          this.solve();
          for (let k = 0; k < this.seams.length; k++) {
            const a = this.seams[k] * 3, b = (this.seams[k] + this.nv) * 3;
            const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
            const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
            const r = this.seam0[k] * sf;
            if (L <= r) continue;
            const f = ((L - r) / L) * 0.5 * (sewing ? 0.6 : 1);
            p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f;
            p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
          }
          for (let k = 0; k < this.pins.length; k++) {
            const i = this.pins[k] * 3 + 1;
            p[i] += (this.pinY[k] - p[i]) * 0.35;
          }
          if (it % 3 === 2 || it === 15) this.collideAll();
          this.hold();
        }
      }
    }
    /* the cloth being pulled by the pointer, and pins that hold it in place */
    hold() {
      const p = this.pos;
      if (this.grab) {
        const G = this.grab;
        for (let k = 0; k < G.idx.length; k++) {
          const i = G.idx[k] * 3, w = G.w[k];
          p[i] += (G.start[k * 3] + G.d.x - p[i]) * w;
          p[i + 1] += (G.start[k * 3 + 1] + G.d.y - p[i + 1]) * w;
          p[i + 2] += (G.start[k * 3 + 2] + G.d.z - p[i + 2]) * w;
        }
      }
      if (this.userPins)
        for (const pn of this.userPins) { const i = pn.i * 3; p[i] = pn.x; p[i + 1] = pn.y; p[i + 2] = pn.z; }
    }
    /* cloth within r cm (on the flat) of vertex v, same side, with falloff weights */
    around(v, r) {
      const nv = this.nv, s = v >= nv ? 1 : 0, q = this.P.verts[v - s * nv];
      const idx = [], w = [];
      this.P.verts.forEach((o, i) => {
        if (!this.P.used[i]) return;
        const d = Math.hypot(o.x - q.x, o.y - q.y);
        if (d <= r) { idx.push(s * nv + i); w.push(Math.pow(1 - d / r, 1.5)); }
      });
      return { idx, w };
    }
    solve() {
      const p = this.pos, ci = this.ci, cj = this.cj, cr = this.cr, ck = this.ck;
      for (let c = 0; c < ci.length; c++) {
        const a = ci[c] * 3, b = cj[c] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        let diff = L - cr[c];
        const k = ck[c];
        if (diff < 0) diff *= k < 0.5 ? k * 0.6 : 0.5; // cloth buckles more easily than it stretches
        const f = (diff / L) * 0.5 * (diff > 0 ? k : 1);
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f;
        p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
    }
    /* garments do not collide with each other; instead an outer layer is kept outside a coarse
       envelope (height bands × angle sectors) of the torso part of the layers under it */
    envelope() {
      if (!this.under || !this.under.length) return null;
      const NA = 36, BY = 2, NY = Math.ceil(this.M.H / BY) + 1, env = new Float32Array(NA * NY);
      for (const c of this.under) {
        const p = c.pos;
        for (let i = 0; i < p.length; i += 3) {
          const y = p[i + 1], hw = BodyModel.halfWidthAt(this.M, y) + 3;
          if (Math.abs(p[i]) > hw) continue; // sleeves stay out of it
          const r = Math.hypot(p[i], p[i + 2]) + c.beh.thick;
          const a = Math.floor(((Math.atan2(p[i + 2], p[i]) / (2 * PI)) + 1) * NA) % NA, b = Math.min(NY - 1, Math.max(0, Math.floor(y / BY)));
          for (let d = -1; d <= 1; d++) { const k = b * NA + ((a + d + NA) % NA); if (r > env[k]) env[k] = r; }
        }
      }
      return { env, NA, BY, NY };
    }
    collideAll() {
      const p = this.pos, q = this.prev, pt = { x: 0, y: 0, z: 0 };
      const E = this.envelope();
      for (let i = 0; i < p.length; i += 3) {
        if (E && Math.abs(p[i]) < BodyModel.halfWidthAt(this.M, p[i + 1]) + 3) {
          const b = Math.min(E.NY - 1, Math.max(0, Math.floor(p[i + 1] / E.BY)));
          const a = Math.floor(((Math.atan2(p[i + 2], p[i]) / (2 * PI)) + 1) * E.NA) % E.NA;
          const R = E.env[b * E.NA + a] + 0.5, r = Math.hypot(p[i], p[i + 2]);
          if (R > 0.5 && r < R && r > 1e-3) { p[i] *= R / r; p[i + 2] *= R / r; q[i] += (p[i] - q[i]) * 0.35; q[i + 2] += (p[i + 2] - q[i + 2]) * 0.35; }
        }
        pt.x = p[i]; pt.y = p[i + 1]; pt.z = p[i + 2];
        const hit = this.collide(pt, this.off);
        this.touch[i / 3] = hit ? 1 : this.touch[i / 3] * 0.6;
        if (hit) {
          p[i] = pt.x; p[i + 1] = pt.y; p[i + 2] = pt.z;
          // friction
          q[i] += (p[i] - q[i]) * 0.35; q[i + 1] += (p[i + 1] - q[i + 1]) * 0.35; q[i + 2] += (p[i + 2] - q[i + 2]) * 0.35;
        }
        if (p[i + 1] < 0.3) p[i + 1] = 0.3; // floor
      }
    }
    /* stretch per vertex (1 = relaxed) for the fit map */
    strain() {
      const p = this.pos, out = new Float32Array(this.nv * 2), cnt = new Float32Array(this.nv * 2);
      for (let c = 0; c < this.ci.length; c++) {
        if (!this.ch[c]) continue;
        const a = this.ci[c], b = this.cj[c];
        const dx = p[b * 3] - p[a * 3], dy = p[b * 3 + 1] - p[a * 3 + 1], dz = p[b * 3 + 2] - p[a * 3 + 2];
        const r = Math.sqrt(dx * dx + dy * dy + dz * dz) / (this.cr[c] || 1);
        out[a] += r; out[b] += r; cnt[a]++; cnt[b]++;
      }
      for (let i = 0; i < out.length; i++) out[i] = cnt[i] ? out[i] / cnt[i] : 1;
      return out;
    }
  }
  Cloth.SEW = 70;
  Cloth.STEPS = 330;
  Fit.Cloth = Cloth;

  /* ================= fit report ================= */
  Fit.report = (g, m) => {
    const P = g.garment.params || {};
    const t = Templates.get(g.garment.tpl);
    const beh = Fit.behaviour(g, S.doc);
    const stretchy = beh.stretch < 0.95;
    const out = [];
    const line = (label, garment, body) => {
      const ease = garment - body;
      const pct = ease / body;
      let verdict;
      if (ease < 0) verdict = stretchy && pct > -0.12 ? 'stretch fit' : 'too tight';
      else if (pct < 0.04) verdict = 'close fit';
      else if (pct < 0.1) verdict = 'fitted';
      else if (pct < 0.18) verdict = 'regular';
      else if (pct < 0.3) verdict = 'relaxed';
      else verdict = 'oversized';
      out.push({ label, garment, body, ease, verdict });
    };
    if (t.block === 'top') {
      if (P.chest && !g.garment.tpl.includes('bikini')) line('Chest', P.chest * 2, m.bust);
      if (P.waist && (t.o.fitted || t.o.legs)) line('Waist', P.waist * 2, m.waist);
      if (P.hip && P.length > 55) line('Hips', P.hip * 2, m.hip);
    } else {
      if (P.waist) line('Waist', P.waist * 2, t.block === 'bottom' ? m.waist + 2 : m.waist);
      if (P.hip) line('Hips', P.hip * 2, m.hip);
    }
    return out;
  };

  /* ================= 3D scene ================= */
  /* raster texture of the garment flat: details on the front, plain body on the back */
  async function panelTexture(THREE, g, P, front) {
    const cm = P.local.cm;
    const bx = P.bounds.minx / cm, by = P.bounds.miny / cm, bw = (P.bounds.maxx - P.bounds.minx) / cm, bh = (P.bounds.maxy - P.bounds.miny) / cm;
    const pxPerCm = Math.min(14, 2048 / ((P.bounds.maxx - P.bounds.minx) || 1), 2048 / ((P.bounds.maxy - P.bounds.miny) || 1));
    const W = Math.max(64, Math.round((P.bounds.maxx - P.bounds.minx) * pxPerCm)), H = Math.max(64, Math.round((P.bounds.maxy - P.bounds.miny) * pxPerCm));
    // front: the flat and its front effects; back: the plain body, washes and effects painted on the back
    const back = (c) => (c.role === 'wear' && c.wear && c.wear.side === 'back') || (c.role === 'piece' && c.piece && c.piece.side === 'back');
    // front: the flat and its front effects; back: the garment's back view (back neck, back pockets,
    // yoke, effects painted on the back), so front and back are one garment in 3D
    const kids = front ? g.children.filter((c) => !back(c) && c.role !== 'back') : Templates.backKids(g.children, g.garment).filter((c) => c.role !== 'cut');
    const r = App.objectsSVG(kids.map((k) => (front ? k : { ...k, stroke: { ...(k.stroke || {}), width: (k.stroke || {}).width * 0.6 } })), { exp: true, pre: 'tx' + (front ? 'f' : 'b') });
    const pad = Math.max(bw, bh) * 0.01;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="${bx - pad} ${by - pad} ${bw + pad * 2} ${bh + pad * 2}" preserveAspectRatio="none"><defs>${r.defs}</defs>${r.body}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    try {
      const img = await A.loadImage(url);
      c.getContext('2d').drawImage(img, 0, 0, W, H);
    } catch (e) {
      const x = c.getContext('2d');
      x.fillStyle = '#ddd'; x.fillRect(0, 0, W, H);
    } finally { URL.revokeObjectURL(url); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { tex, pad: pad * cm };
  }

  function clothMesh(THREE, cloth, texF, texB) {
    const P = cloth.P, nv = cloth.nv;
    const b = P.bounds;
    const meshes = [];
    for (let s = 0; s < 2; s++) {
      const geo = new THREE.BufferGeometry();
      const pos = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
      pos.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', pos);
      const tx = s === 0 ? texF : texB;
      const pad = tx.pad;
      const uv = new Float32Array(nv * 2);
      for (let v = 0; v < nv; v++) {
        uv[v * 2] = (P.verts[v].x - b.minx + pad) / (b.maxx - b.minx + pad * 2);
        uv[v * 2 + 1] = 1 - (P.verts[v].y - b.miny + pad) / (b.maxy - b.miny + pad * 2);
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const col = new THREE.BufferAttribute(new Float32Array(nv * 3).fill(1), 3);
      geo.setAttribute('color', col);
      geo.setIndex(s === 0 ? Array.from(P.tris) : Array.from(P.tris).map((_, i, a) => a[i - (i % 3) + [0, 2, 1][i % 3]]));
      const matl = new THREE.MeshStandardMaterial({ map: tx.tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 - (cloth.layer || 0) * 2, polygonOffsetUnits: -8 - (cloth.layer || 0) * 10, roughness: cloth.beh.mat && /satin|charmeuse|lame|leather|sequin/.test(cloth.beh.mat.id) ? 0.38 : 0.85, metalness: cloth.beh.mat && /lame|sequin/.test(cloth.beh.mat.id) ? 0.35 : 0 });
      const mesh = new THREE.Mesh(geo, matl);
      mesh.userData = { s };
      meshes.push(mesh);
    }
    return meshes;
  }

  /* ================= the 3D viewer dialog ================= */
  Fit.settings = () => {
    if (!S.doc.fit) S.doc.fit = BodyModel.defaults('women', 'M');
    const d = BodyModel.defaults(S.doc.fit.preset || 'women', S.doc.fit.size || 'M');
    for (const k in d) if (S.doc.fit[k] === undefined) S.doc.fit[k] = d[k];
    return S.doc.fit;
  };
  const garmentsOnPage = () => App.page().objects.filter((o) => o.type === 'group' && o.garment && Templates.get(o.garment.tpl));

  /* body size controls; bare = size only (3D viewer), otherwise also arms, skin and hair (2D figure) */
  function bodyControls(m, opts = {}) {
    const u = S.doc.units || 'cm';
    const cmv = (v) => Templates.toUnits(v, u);
    return `
      <div class="row"><select data-bp="preset">${Object.entries(BodyModel.PRESETS).map(([k, p]) => `<option value="${k}" ${m.preset === k ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
        ${m.preset !== 'child' ? `<select data-bp="size">${Templates.SIZES.map((z) => `<option ${z === m.size ? 'selected' : ''}>${z}</option>`).join('')}</select>` : ''}</div>
      <details class="bm" ${opts.open ? 'open' : ''}><summary>Body measurements (${u})</summary>
        <div class="bmgrid">${BodyModel.FIELDS.map(([k, n]) => `<label>${n}<input type="number" step="${u === 'in' ? 0.25 : 0.5}" data-bf="${k}" value="${cmv(m[k])}"></label>`).join('')}
        <label>Bust shape<input type="range" min="0" max="1.4" step="0.05" data-bf="bustShape" value="${m.bustShape}"></label>
        ${opts.bare ? '' : `<label>Arms (°)<input type="range" min="8" max="50" step="1" data-bf="arms" value="${m.arms}"></label>`}</div></details>
      ${opts.bare ? '' : `<p class="muted mini-h">Skin</p><div class="swatches skin">${BodyModel.SKIN.map((c) => `<button class="sw${c === m.skin ? ' on' : ''}" style="background:${c}" data-bskin="${c}"></button>`).join('')}<label class="sw" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"><input type="color" data-bf="skin" value="${m.skin}"></label></div>
      <div class="row"><label>Hair <select data-bp="hair">${BodyModel.HAIR.map(([k, n]) => `<option value="${k}" ${m.hair === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="swatches skin">${BodyModel.HAIR_COLORS.map((c) => `<button class="sw${c === m.hairColor ? ' on' : ''}" style="background:${c}" data-bhair="${c}"></button>`).join('')}</div>`}`;
  }
  /* 'shape' if the body changed, 'look' for skin and hair only */
  function handleBodyInput(m, t, commit) {
    const u = S.doc.units || 'cm';
    if (t.dataset.bp === 'preset' && commit) { const keep = { mode: m.mode }; Object.assign(m, BodyModel.defaults(t.value, m.size || 'M'), keep); return 'shape'; }
    if (t.dataset.bp === 'size' && commit) { const keep = { mode: m.mode, skin: m.skin, hair: m.hair, hairColor: m.hairColor, arms: m.arms, fashion: m.fashion }; Object.assign(m, BodyModel.defaults(m.preset, t.value), keep); return 'shape'; }
    if (t.dataset.bp === 'hair' && commit) { m.hair = t.value; return 'look'; }
    if (t.dataset.bf) {
      const k = t.dataset.bf;
      if (k === 'skin') { m.skin = t.value; return 'look'; }
      if (!commit && t.type !== 'range') return null;
      const v = +t.value;
      if (!(v > 0) && k !== 'bustShape') return null;
      m[k] = k === 'bustShape' || k === 'arms' ? v : Templates.fromUnits(v, u);
      return 'shape';
    }
    return null;
  }
  function handleBodyClick(m, b) {
    if (b.dataset.bskin) { m.skin = b.dataset.bskin; return 'look'; }
    if (b.dataset.bhair) { m.hairColor = b.dataset.bhair; return 'look'; }
    return null;
  }

  Fit.open = async (focusId) => {
    if (!window.THREE) return UI.toast('3D is not available in this window.');
    // ⇧⌘F can arrive twice for one press (the Mac menu and the page both hear it): count it once
    const now = Date.now();
    if (now - (Fit._last || 0) < 150) return;
    Fit._last = now;
    // the 3D view is built once and kept: switching between 2D and 3D picks up where it was left
    if (Fit._sess) {
      if (Fit._sess.visible()) return Fit._sess.hide();
      if (Fit._sess.usable()) return Fit._sess.reopen(focusId);
      Fit._sess.destroy();
      Fit._sess = null;
    }
    const THREE = window.THREE;
    let m = Fit.settings();
    let gs = garmentsOnPage();
    const sel = new Set();
    const picked = focusId ? App.garmentOf(focusId) : null;
    if (picked) sel.add(picked.id);
    else App.selObjs().forEach((o) => { const g = App.garmentOf(o.id); if (g) sel.add(g.id); });
    if (!sel.size) gs.slice(0, 2).forEach((g) => sel.add(g.id));
    const st = { fitmap: false, fitmode: 'stretch', spin: false, reshape: false, distress: false, ghostOn: false, ghost: null, sims: [], building: 0, active: picked ? picked.id : [...sel][0] || null, handles: [], drag: null, settled: false, tool: 'orbit', pattern: true, points: true, sewlines: true, simOn: false, tab: 'garment', pv: null, seams: false, physOpen: false, rec: null, avatarObj: null, pinGroup: null };
    if (!m.avatar) m.avatar = 'mannequin';
    let renderer, scene, camera, controls, clothGroup, handleGroup, raf, M, sideEl;
    const POSES = [[8, 'Down', 'Arms hanging by the sides'], [18, 'Relaxed', 'Arms a little away from the body'], [32, 'A-pose', 'Arms out at an angle, as garment programs use for fitting'], [50, 'Out', 'Arms raised well away from the body']];
    const u = () => S.doc.units || 'cm';
    const gById = (id) => gs.find((g) => g.id === id);
    const activeG = () => (st.active && sel.has(st.active) && gById(st.active)) || gs.find((g) => sel.has(g.id)) || null;

    /* ---- editing the worn garment: every change goes to the design itself ---- */
    function editPanel() {
      const g = activeG();
      if (!g) return '<p class="muted">Put on a garment to edit it here.</p>';
      st.active = g.id;
      const G = g.garment, ms = App.measure(g), un = u();
      const beh = Fit.behaviour(g, S.doc), fab = beh.fab, matId = beh.mat ? beh.mat.id : '';
      const col = fab ? fab.colors[0] : '#9cc3e4';
      const cats = [...new Set(Fabrics.materials.map((x) => x.cat))];
      const worn = gs.filter((x) => sel.has(x.id));
      return `${worn.length > 1 ? `<div class="row"><select class="full" data-eact>${worn.map((x) => `<option value="${x.id}" ${x.id === g.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>` : `<p class="gname"><b>${esc(g.name)}</b></p>`}
        <div class="seg full">${Templates.FITS.map(([k, n]) => `<button data-efit="${k}" class="${G.fit === k ? 'on' : ''}" title="${n}">${n.replace('swear', '')}</button>`).join('')}</div>
        <div class="row"><label>Size <select data-esize>${Templates.SIZES.map((z) => `<option ${z === G.size ? 'selected' : ''}>${z}</option>`).join('')}</select></label></div>
        <div class="epoms">${ms
          .map((pm, i) => `<div class="epom${pm.param ? '' : ' ro'}"><span title="${esc(pm.label)}">${esc(pm.label)}</span>${pm.param ? `<button class="mini" data-estep="${i}" data-d="-1" title="Smaller">−</button>` : ''}<input type="number" step="${un === 'in' ? 0.25 : 0.5}" min="0" data-epom="${i}" value="${Templates.toUnits(pm.value, un)}" ${pm.param ? '' : 'readonly'}>${pm.param ? `<button class="mini" data-estep="${i}" data-d="1" title="Bigger">+</button>` : ''}<em>${un}</em></div>`)
          .join('')}</div>
        ${G.morph && !G.drawn ? '<div class="row wrap"><button class="mini" data-eunmorph title="Put the pattern points you moved back where the pattern has them">Reset pattern points</button></div>' : ''}
        <div class="rsbox${st.distress ? ' on' : ''}">
          <button class="mini${st.distress ? ' accent' : ''}" data-edis title="Paint fading, sanding, bleach, whiskers, rips, holes and fraying onto the garment">${st.distress ? '✓ Distress brush on' : 'Distress brush'}</button>
          ${st.distress ? `<select class="full" data-ewk>${Distress.KINDS.map(([k, n, , tip]) => `<option value="${k}" ${S.wearOpt.kind === k ? 'selected' : ''}>${n} — ${esc(tip)}</option>`).join('')}</select>
          <label class="rsl">Size <input type="range" min="0.5" max="20" step="0.5" data-ewr value="${App.wearSize(S.wearOpt.kind)}"><output>${Templates.fmt(App.wearSize(S.wearOpt.kind), un)}</output></label>
          <label class="rsl">Strength <input type="range" min="0.1" max="1" step="0.05" data-ews value="${S.wearOpt.s}"></label>
          <label class="chk"><input type="checkbox" data-ewsym ${S.wearOpt.sym ? 'checked' : ''}> Mirror</label>
          <p class="muted fit-note">Paint on the garment to fade, sand, bleach or dirty it; click to stamp whiskers, a rip or a hole; drag along a hem to fray it.</p>` : ''}
          ${['fade', 'acid', 'grime'].map((k) => `<label class="rsl wash"><span>${{ fade: 'Faded', acid: 'Acid wash', grime: 'Vintage grime' }[k]}</span><input type="range" min="0" max="1" step="0.05" data-ewash="${k}" value="${(G.wash || {})[k] || 0}"></label>`).join('')}
          ${(G.wear && G.wear.length) || G.wash ? `<button class="mini" data-eunwear>Remove distressing${G.wear && G.wear.length ? ` (${G.wear.length})` : ''}</button>` : ''}
        </div>
        <div class="rsbox${st.reshape ? ' on' : ''}">
          <button class="mini${st.reshape ? ' accent' : ''}" data-ersh title="Drag anywhere on the garment to pull its shape">${st.reshape ? '✓ Reshape brush on' : 'Reshape brush'}</button>
          ${st.reshape ? `<label class="rsl">Brush <input type="range" min="2" max="30" step="0.5" data-ersr value="${S.reshape.r}"><output>${Templates.fmt(S.reshape.r, un)}</output></label>
          <label class="chk"><input type="checkbox" data-ersym ${S.reshape.sym ? 'checked' : ''}> Mirror both sides</label>
          <p class="muted fit-note">Drag on the garment: outwards to widen or flare, inwards to nip in, along it to move an edge. Front and back are cut from the same flat, so both change.</p>` : ''}
          ${G.cuts && G.cuts.length ? `<button class="mini" data-ecuts title="Put back everything that was cut away">Remove cut-outs (${G.cuts.length})</button>` : ''}
          ${G.warp && G.warp.length ? `<button class="mini" data-eunwarp title="Remove the free-form reshaping, keep the measurements">Clear reshaping (${G.warp.length})</button>` : ''}
        </div>
        <div class="row wrap"><button class="mini" data-eundo title="Undo (⌘Z)" ${App.canUndo() ? '' : 'disabled'}>Undo</button><button class="mini" data-eredo title="Redo (⇧⌘Z)" ${App.canRedo() ? '' : 'disabled'}>Redo</button><button class="mini" data-ereset title="Back to the standard ${esc(G.size)} measurements">Reset</button></div>
        <p class="muted fit-note">Changes are made to your design: the flat on the page redraws to match. Drag the pink handles on the garment to change length, sleeves and width.</p>`;
    }
    /* the Fabric tab: material, colour and physics of the picked garment */
    function fabricPanel() {
      const g = activeG();
      if (!g) return '<p class="muted">Put on a garment to choose its fabric.</p>';
      const beh = Fit.behaviour(g, S.doc), fab = beh.fab, matId = beh.mat ? beh.mat.id : '';
      const col = fab ? fab.colors[0] : (() => { const bd = g.children.find((c) => c.role === 'body'); return bd && bd.fill && bd.fill.color ? bd.fill.color : '#9cc3e4'; })();
      const cats = [...new Set(Fabrics.materials.map((x) => x.cat))];
      const mat = beh.mat;
      return `<p class="gname"><b>${esc(g.name)}</b></p>
        <div class="fab-card"><span class="fab-sw" style="background:${col}"></span><div><b>${mat ? esc(mat.name) : 'No material'}</b><span class="muted">${mat ? esc(mat.fibre) + ' · ' + esc(mat.weight) : 'Pick a material so the cloth drapes like it'}</span></div></div>
        <label class="lbl">Material</label>
        <div class="row"><select class="full" data-emat><option value="">No material</option>${cats.map((c) => `<optgroup label="${c}">${Fabrics.materials.filter((x) => x.cat === c).map((x) => `<option value="${x.id}" ${x.id === matId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <label class="lbl">Colour</label>
        <div class="row"><input type="color" data-ecol value="${col}"><span class="muted">${esc(Fabrics.colorName(col))}</span></div>
        <h6>Physical property</h6>
        ${physPanel(g, beh, true)}`;
    }
    /* fabric physics: how the cloth stretches, bends, hangs and how thick it is */
    function physPanel(g, beh, flat) {
      const ph = g.garment.phys || Fit.simToPhys(beh.base);
      const sl = (k, label, min, max, step, unit, tip) => `<label class="rsl phy" title="${tip}"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" data-phys="${k}" value="${ph[k]}"><output>${ph[k]}${unit}</output></label>`;
      return `<details class="phys" ${st.physOpen || flat ? 'open' : ''}><summary>Fabric physics${beh.custom ? ' · <span class="accent-t">custom</span>' : ''}</summary>
        <div class="row"><select class="full" data-physpre><option value="">${beh.custom ? 'Custom' : 'From the material' + (beh.mat ? ' (' + esc(beh.mat.name) + ')' : '')}</option>${Fit.PHYS_PRESETS.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></div>
        ${sl('stretch', 'Stretch', 0, 100, 1, '%', 'How much the fabric gives when pulled: woven cotton barely stretches, jersey and rib a lot')}
        ${sl('bend', 'Stiffness', 0, 100, 1, '%', 'How much it resists folding: chiffon falls in soft folds, denim and leather stand away from the body')}
        ${sl('weight', 'Weight', 20, 800, 10, ' g/m²', 'Heavier fabric hangs straighter and pulls down more')}
        ${sl('thick', 'Thickness', 0.2, 15, 0.1, ' mm', 'Thick fabric (padding, wool coating) sits further from the body and from the layers under it')}
        ${beh.custom ? '<button class="mini" data-physreset title="Use the physics of the chosen material again">Use the material’s own</button>' : ''}
        <p class="muted fit-note">The garment drapes again as you change these. They’re kept with the design.</p></details>`;
    }
    function refreshSide() {
      if (!sideEl) return;
      const open = sideEl.querySelector('details.bm') && sideEl.querySelector('details.bm').open;
      const ob = sideEl.querySelector('.ob-body'), scroll = ob ? ob.scrollTop : 0;
      sideEl.innerHTML = side();
      if (open && sideEl.querySelector('details.bm')) sideEl.querySelector('details.bm').open = true;
      const ob2 = sideEl.querySelector('.ob-body');
      if (ob2) ob2.scrollTop = scroll;
      report();
      renderPattern();
    }
    /* after any change to the design: record it (undo), redraw the page, re-drape */
    const redrape = A.debounce(() => rebuild(true), 350);
    /* keep the drape from before a change as a faint ghost, to compare */
    function captureGhost() {
      if (!clothGroup || !clothGroup.children.length) return;
      if (st.ghost) { scene.remove(st.ghost); st.ghost.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
      st.ghost = new THREE.Group();
      for (const mm of clothGroup.children) {
        const gm = new THREE.Mesh(mm.geometry.clone(), new THREE.MeshBasicMaterial({ color: '#e0457b', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
        gm.renderOrder = 5;
        st.ghost.add(gm);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mm.geometry, 30), new THREE.LineBasicMaterial({ color: '#e0457b', transparent: true, opacity: 0.55 }));
        st.ghost.add(edges);
      }
      st.ghost.visible = st.ghostOn;
      scene.add(st.ghost);
    }
    function designChanged() {
      captureGhost();
      S.doc.fit = m;
      App.commit();
      gs = garmentsOnPage();
      refreshSide();
      hideHandles();
      status('Re-cutting…');
      redrape();
    }
    function historyMove(dir) {
      if (!(dir < 0 ? App.canUndo() : App.canRedo())) return UI.toast(dir < 0 ? 'Nothing to undo' : 'Nothing to redo');
      captureGhost();
      dir < 0 ? App.undo() : App.redo();
      S.doc.fit = m;
      gs = garmentsOnPage();
      for (const id of [...sel]) if (!gById(id)) sel.delete(id);
      refreshSide();
      hideHandles();
      status('Re-cutting…');
      redrape();
    }
    function setPom(g, i, cm) {
      if (!App.setMeasure(g, i, cm)) { UI.toast('That measurement follows the others and can’t be changed directly.'); return false; }
      const got = App.measure(g)[i];
      if (got && Math.abs(got.value - cm) > 0.3) UI.toast(`Closest possible: ${Templates.fmt(got.value, u())}`);
      return true;
    }
    function setMaterial(g, matId, color) {
      const beh = Fit.behaviour(g, S.doc), fab = beh.fab;
      if (!matId) { App.applyMaterial([g], { type: 'solid', color: color || (fab ? fab.colors[0] : '#9cc3e4') }); return; }
      const mat = Fabrics.material(matId);
      const print = fab && beh.mat && fab.kind !== beh.mat.tex ? fab.kind : 'none';
      const f = Fabrics.forMaterial(S.doc, matId, color || (fab ? fab.colors[0] : '#9cc3e4'), print, fab && fab.colors[1]);
      App.applyMaterial([g], { type: 'fabric', fabric: f.id });
      return mat;
    }

    /* ---- handles on the garment ---- */
    const HANDLE_KINDS = [
      { kind: 'len', params: ['length', 'inseam'], f: 1 },
      { kind: 'sleeve', params: ['sleeve'], f: 1 },
      { kind: 'width', params: ['chest', 'hip', 'waist'], f: 2 },
    ];
    function nearestVert(P, x, y) {
      let best = -1, bd = Infinity;
      P.verts.forEach((v, i) => { const d = (v.x - x) ** 2 + (v.y - y) ** 2; if (d < bd) { bd = d; best = i; } });
      return best;
    }
    function hideHandles() {
      st.handles = [];
      if (handleGroup) { handleGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); handleGroup.clear(); }
      st.settled = false;
    }
    function placeHandles() {
      hideHandles();
      st.settled = true;
      const sim = st.sims.find((s) => s.cloth.g.id === st.active);
      if (!sim || !handleGroup) return;
      const c = sim.cloth, P = c.P, N = P.named, g = c.g, ms = App.measure(g);
      const at = (v) => new THREE.Vector3(c.pos[v * 3], c.pos[v * 3 + 1], c.pos[v * 3 + 2]);
      for (const hk of HANDLE_KINDS) {
        let i = -1, key = null;
        for (const k of hk.params) { i = ms.findIndex((pm) => pm.param === k); if (i >= 0) { key = k; break; } }
        if (i < 0) continue;
        let v = -1, axis = null;
        if (hk.kind === 'len') {
          if (key === 'inseam') { if (!N.HI) continue; v = nearestVert(P, N.HI.x, N.HI.y); }
          else {
            const maxy = P.bounds.maxy;
            let bx = Infinity;
            P.verts.forEach((q, j) => { if (q.y > maxy - P.h * 0.7 && Math.abs(q.x) < bx) { bx = Math.abs(q.x); v = j; } });
          }
          axis = new THREE.Vector3(0, -1, 0);
        } else if (hk.kind === 'sleeve') {
          if (!N.SO || !N.SP) continue;
          v = nearestVert(P, N.SO.x, N.SO.y);
          const a = at(nearestVert(P, N.SP.x, N.SP.y));
          axis = at(v).sub(a).normalize();
        } else {
          const nm = key === 'chest' ? 'UA' : key === 'hip' ? 'HIP' : N.WA ? 'WA' : 'WT';
          if (!N[nm]) continue;
          v = nearestVert(P, N[nm].x, N[nm].y + (nm === 'UA' ? 2 : 0));
          axis = new THREE.Vector3(1, 0, 0);
        }
        if (v < 0) continue;
        const pos = at(v);
        const h = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshBasicMaterial({ color: '#e0457b', depthTest: false, transparent: true, opacity: 0.95 }));
        const ring = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.85 }));
        h.renderOrder = 1001; ring.renderOrder = 1000;
        h.position.copy(pos); ring.position.copy(pos);
        handleGroup.add(ring, h);
        st.handles.push({ mesh: h, ring, home: pos.clone(), axis, i, f: hk.f, label: ms[i].label, value: ms[i].value, g });
      }
    }
    function screenOf(p) {
      const r = renderer.domElement.getBoundingClientRect();
      const q = p.clone().project(camera);
      return { x: (q.x * 0.5 + 0.5) * r.width, y: (-q.y * 0.5 + 0.5) * r.height };
    }
    const ray = () => new THREE.Raycaster();
    function pointerNDC(e) {
      const r = renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    }
    function hitHandle(e) {
      if (!st.handles.length) return null;
      const rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const hit = rc.intersectObjects(st.handles.map((h) => h.ring), false)[0];
      return hit ? st.handles.find((h) => h.ring === hit.object) : null;
    }
    function tip(text, e) {
      const el = document.getElementById('fitTip');
      if (!el) return;
      el.hidden = !text;
      if (!text) return;
      el.textContent = text;
      const r = renderer.domElement.getBoundingClientRect();
      el.style.left = e.clientX - r.left + 16 + 'px';
      el.style.top = e.clientY - r.top - 10 + 'px';
    }
    /* ---- free-form reshaping on the garment ----
       The grabbed point is found on the flat (the 3D cloth is cut from it). A drag along the cloth maps
       back through the triangle under the cursor; a pull out of (or into) the cloth widens (or nips) the
       flat at the nearest edge. Previewed live, then written to the design as a soft brush pull. */
    function startReshape(e) {
      if (!clothGroup) return false;
      const rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const hit = rc.intersectObjects(clothGroup.children.filter((o) => o.isMesh), false)[0];
      if (!hit || !hit.face || !hit.object.userData.gid) return false;
      const sim = st.sims.find((x) => x.cloth.g.id === hit.object.userData.gid);
      if (!sim) return false;
      const c = sim.cloth, P = c.P, mesh = hit.object, pa = mesh.geometry.attributes.position;
      const V = (i) => new THREE.Vector3().fromBufferAttribute(pa, i);
      const { a, b, c: cc } = hit.face;
      const A3 = V(a), B3 = V(b), C3 = V(cc);
      const bary = new THREE.Triangle(A3, B3, C3).getBarycoord(hit.point, new THREE.Vector3());
      const fa = P.verts[a], fb = P.verts[b], fc = P.verts[cc];
      const fp = { x: fa.x * bary.x + fb.x * bary.y + fc.x * bary.z, y: fa.y * bary.x + fb.y * bary.y + fc.y * bary.z };
      // triangle frame: 3D edges and the matching flat edges
      const e1 = B3.clone().sub(A3), e2 = C3.clone().sub(A3);
      const f1 = { x: fb.x - fa.x, y: fb.y - fa.y }, f2 = { x: fc.x - fa.x, y: fc.y - fa.y };
      const n = e1.clone().cross(e2).normalize();
      // which way is "out" on this side of the garment: the majority of its faces point away from the body's axis
      const idx = mesh.geometry.index.array;
      let vote = 0;
      for (let t = 0; t < idx.length; t += 3 * 7) {
        const p0 = V(idx[t]), p1 = V(idx[t + 1]), p2 = V(idx[t + 2]);
        const nn = p1.clone().sub(p0).cross(p2.clone().sub(p0));
        vote += Math.sign(nn.x * p0.x + nn.z * p0.z);
      }
      if (vote < 0) n.negate();
      // outward direction on the flat: away from the mass of cloth around the point (zero deep inside)
      const R = 5;
      let mx = 0, my = 0, k = 0;
      for (const v of P.verts) { const dx = v.x - fp.x, dy = v.y - fp.y; if (dx * dx + dy * dy < R * R) { mx += dx; my += dy; k++; } }
      let ox = k ? -mx / k / (R * 0.45) : 0, oy = k ? -my / k / (R * 0.45) : 0;
      const ol = Math.hypot(ox, oy);
      if (ol > 1) { ox /= ol; oy /= ol; }
      // brush weights on the flat (shared by front and back), mirrored across the centre line if on
      const meshes = clothGroup.children.filter((o) => o.userData.gid === c.g.id);
      const base = meshes.map((o) => o.geometry.attributes.position.array.slice());
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), hit.point);
      st.rs = { c, g: c.g, fp, e1, e2, f1, f2, n, ox, oy, meshes, base, plane, p0: hit.point.clone(), fd: { x: 0, y: 0 } };
      const dot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: '#e0457b', depthTest: false }));
      dot.renderOrder = 1001;
      dot.position.copy(hit.point);
      handleGroup.add(dot);
      st.rs.dot = dot;
      return true;
    }
    function moveReshape(e) {
      const D = st.rs;
      const rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const q = rc.ray.intersectPlane(D.plane, new THREE.Vector3());
      if (!q) return;
      const w = q.clone().sub(D.p0);
      // along the cloth: solve w ≈ α·e1 + β·e2, then the flat moves by α·f1 + β·f2
      const wn = w.dot(D.n), wt = w.clone().addScaledVector(D.n, -wn);
      const a11 = D.e1.dot(D.e1), a12 = D.e1.dot(D.e2), a22 = D.e2.dot(D.e2), det = a11 * a22 - a12 * a12 || 1e-9;
      const b1 = wt.dot(D.e1), b2 = wt.dot(D.e2);
      const al = (a22 * b1 - a12 * b2) / det, be = (a11 * b2 - a12 * b1) / det;
      let fx = al * D.f1.x + be * D.f2.x, fy = al * D.f1.y + be * D.f2.y;
      // out of / into the cloth: widen or nip at the nearest edge
      fx += wn * D.ox; fy += wn * D.oy;
      const L = Math.hypot(fx, fy), cap = 40;
      if (L > cap) { fx *= cap / L; fy *= cap / L; }
      D.fd = { x: fx, y: fy };
      // live preview: move the cloth under the brush with the cursor (mirrored if on)
      const op = { cx: D.fp.x, cy: D.fp.y, dx: 1, dy: 0, r: Math.max(S.reshape.r, Math.hypot(fx, fy) / 0.55), sym: false };
      const verts = D.c.P.verts, nv = verts.length;
      const wts = new Float32Array(nv), wtm = new Float32Array(nv);
      for (let i = 0; i < nv; i++) {
        const v = verts[i];
        const t1 = ((v.x - op.cx) ** 2 + (v.y - op.cy) ** 2) / (op.r * op.r), t2 = ((v.x + op.cx) ** 2 + (v.y - op.cy) ** 2) / (op.r * op.r);
        let w1 = t1 < 1 ? (1 - t1) ** 2 : 0, w2 = S.reshape.sym && t2 < 1 ? (1 - t2) ** 2 : 0;
        const kk = Math.max(1, w1 + w2);
        wts[i] = w1 / kk; wtm[i] = w2 / kk;
      }
      D.meshes.forEach((mesh, mi) => {
        const arr = mesh.geometry.attributes.position.array, b0 = D.base[mi];
        for (let i = 0; i < nv; i++) {
          arr[i * 3] = b0[i * 3] + w.x * wts[i] - w.x * wtm[i];
          arr[i * 3 + 1] = b0[i * 3 + 1] + w.y * (wts[i] + wtm[i]);
          arr[i * 3 + 2] = b0[i * 3 + 2] + w.z * (wts[i] + wtm[i]);
        }
        mesh.geometry.attributes.position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      });
      D.dot.position.copy(q);
      tip(`Reshape ${Templates.fmt(Math.hypot(fx, fy), u())}${S.reshape.sym ? ' · mirrored' : ''}`, e);
    }
    function endReshape() {
      const D = st.rs;
      st.rs = null;
      controls.enabled = true;
      tip('');
      handleGroup.remove(D.dot);
      D.dot.geometry.dispose();
      if (Math.hypot(D.fd.x, D.fd.y) < 0.3) {
        D.meshes.forEach((mesh, mi) => { mesh.geometry.attributes.position.array.set(D.base[mi]); mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals(); });
        return;
      }
      st.active = D.g.id;
      if (App.reshape(D.g, App.makePull(D.g, D.fp.x, D.fp.y, D.fd.x, D.fd.y, S.reshape.r, S.reshape.sym))) designChanged();
    }
    /* ---- distress brush: paint effects onto the flat through the cloth under the cursor ---- */
    function flatHit(e, gid) {
      const rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const objs = clothGroup.children.filter((o) => o.isMesh && (!gid || o.userData.gid === gid));
      const hit = rc.intersectObjects(objs, false)[0];
      if (!hit || !hit.face || !hit.object.userData.gid) return null;
      const sim = st.sims.find((x) => x.cloth.g.id === hit.object.userData.gid);
      if (!sim) return null;
      const P = sim.cloth.P, pa = hit.object.geometry.attributes.position;
      const V = (i) => new THREE.Vector3().fromBufferAttribute(pa, i);
      const { a, b, c } = hit.face;
      const bary = new THREE.Triangle(V(a), V(b), V(c)).getBarycoord(hit.point, new THREE.Vector3());
      const fa = P.verts[a], fb = P.verts[b], fc = P.verts[c];
      return { sim, side: hit.object.userData.s === 1 ? 'back' : 'front', point: hit.point, fp: { x: fa.x * bary.x + fb.x * bary.y + fc.x * bary.z, y: fa.y * bary.x + fb.y * bary.y + fc.y * bary.z } };
    }
    function startPaint(e) {
      if (!clothGroup) return false;
      const h = flatHit(e);
      if (!h) return false;
      st.paint = { g: h.sim.cloth.g, side: h.side, pts: [h.fp], dots: [] };
      paintDot(h.point);
      return true;
    }
    function paintDot(p) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: '#e0457b', depthTest: false, transparent: true, opacity: 0.8 }));
      d.renderOrder = 1001;
      d.position.copy(p);
      handleGroup.add(d);
      st.paint.dots.push(d);
    }
    function movePaint(e) {
      const D = st.paint, h = flatHit(e, D.g.id);
      if (!h) return;
      const l = D.pts[D.pts.length - 1];
      if (Math.hypot(h.fp.x - l.x, h.fp.y - l.y) < 0.4) return;
      D.pts.push(h.fp);
      paintDot(h.point);
    }
    async function endPaint() {
      const D = st.paint;
      st.paint = null;
      controls.enabled = true;
      D.dots.forEach((d) => { handleGroup.remove(d); d.geometry.dispose(); d.material.dispose(); });
      st.active = D.g.id;
      const kind = App.wearStroke(D.g, D.pts, D.side);
      if (kind === 'none') return;
      if (kind === 'hole') return designChanged();
      App.commit();
      refreshSide();
      retexture(D.g);
    }
    /* repaint a garment's cloth from its flat without draping it again */
    async function retexture(g) {
      for (const sim of st.sims) {
        if (sim.cloth.g.id !== g.id) continue;
        const [tf, tb] = await Promise.all([panelTexture(THREE, g, sim.cloth.P, true), panelTexture(THREE, g, sim.cloth.P, false)]);
        sim.meshes.forEach((mesh) => {
          const tx = mesh.userData.s === 0 ? tf : tb, old = mesh.material.map;
          mesh.material.map = tx.tex;
          mesh.material.needsUpdate = true;
          if (old) old.dispose();
        });
      }
    }
    /* ---- pulling and pinning the cloth, as in a 3D garment program ---- */
    function clothHit(e) {
      if (!clothGroup) return null;
      const rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const hit = rc.intersectObjects(clothGroup.children.filter((o) => o.isMesh), false)[0];
      if (!hit || !hit.face || !hit.object.userData.gid) return null;
      const sim = st.sims.find((x) => x.cloth.g.id === hit.object.userData.gid);
      if (!sim) return null;
      const pa = hit.object.geometry.attributes.position, f = hit.face;
      let v = f.a, bd = Infinity;
      for (const k of [f.a, f.b, f.c]) { const d = new THREE.Vector3().fromBufferAttribute(pa, k).distanceTo(hit.point); if (d < bd) { bd = d; v = k; } }
      return { sim, hit, vi: hit.object.userData.s * sim.cloth.nv + v };
    }
    function settle(c, steps = 150) { c.step = Math.min(c.step, Fit.Cloth.STEPS - steps); hideHandles(); }
    function clearPins() {
      for (const sim of st.sims) sim.cloth.userPins = [];
      st.pins = [];
      if (st.pinGroup) { st.pinGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); st.pinGroup.clear(); }
      pinButton();
    }
    function pinButton() { const b = st.w && st.w.querySelector('[data-tool="clearpins"]'); if (b) { b.hidden = !(st.pins && st.pins.length); b.textContent = `Clear pins (${(st.pins || []).length})`; } }
    function addPin(sim, vi) {
      const c = sim.cloth, ring = c.around(vi, 2.2);
      const pin = { sim, ids: ring.idx, at: new THREE.Vector3(c.pos[vi * 3], c.pos[vi * 3 + 1], c.pos[vi * 3 + 2]) };
      c.userPins = (c.userPins || []).concat(ring.idx.map((i) => ({ i, x: c.pos[i * 3], y: c.pos[i * 3 + 1], z: c.pos[i * 3 + 2], pin })));
      if (!st.pinGroup) { st.pinGroup = new THREE.Group(); scene.add(st.pinGroup); }
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10), new THREE.MeshStandardMaterial({ color: '#e0457b', roughness: 0.35 }));
      head.position.copy(pin.at);
      head.renderOrder = 6;
      pin.mesh = head;
      st.pinGroup.add(head);
      st.pins = (st.pins || []).concat(pin);
      pinButton();
    }
    function removePin(pin) {
      const c = pin.sim.cloth;
      c.userPins = (c.userPins || []).filter((u) => u.pin !== pin);
      st.pinGroup.remove(pin.mesh); pin.mesh.geometry.dispose(); pin.mesh.material.dispose();
      st.pins = st.pins.filter((x) => x !== pin);
      settle(c, 120);
      pinButton();
    }
    function startPull(e) {
      const H = clothHit(e);
      if (!H) return false;
      const c = H.sim.cloth, ring = c.around(H.vi, 7);
      const start = new Float32Array(ring.idx.length * 3);
      ring.idx.forEach((i, k) => { start[k * 3] = c.pos[i * 3]; start[k * 3 + 1] = c.pos[i * 3 + 1]; start[k * 3 + 2] = c.pos[i * 3 + 2]; });
      const n = new THREE.Vector3();
      camera.getWorldDirection(n);
      st.pull = { sim: H.sim, vi: H.vi, origin: H.hit.point.clone(), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, H.hit.point) };
      c.grab = { idx: ring.idx, w: ring.w.map((w) => 0.25 + 0.6 * w), start, d: { x: 0, y: 0, z: 0 } };
      c.live = true;
      hideHandles();
      return true;
    }
    function movePull(e) {
      const P = st.pull, rc = ray();
      rc.setFromCamera(pointerNDC(e), camera);
      const q = new THREE.Vector3();
      if (!rc.ray.intersectPlane(P.plane, q)) return;
      const d = q.sub(P.origin);
      if (d.length() > 60) d.setLength(60);
      P.sim.cloth.grab.d = { x: d.x, y: d.y, z: d.z };
      tip(`Pulling ${Templates.fmt(d.length(), u())}${e.shiftKey ? ' · let go to pin it here' : ' · hold Shift as you let go to pin it'}`, e);
    }
    function endPull(e) {
      const P = st.pull, c = P.sim.cloth;
      st.pull = null;
      tip('');
      if (e && e.shiftKey) addPin(P.sim, P.vi);
      if (st.simOn) { c.grab = null; return; }
      c.grab = null;
      c.live = st.simOn;
      settle(c, 160);
    }

    /* ---- the 2D pattern window beside the 3D window ---- */
    let patL = null;
    function renderPattern() {
      const el = st.w && st.w.querySelector('#fitPattern');
      if (!el) return;
      el.hidden = !st.pattern;
      st.w.querySelector('.fit-stage').classList.toggle('split', st.pattern);
      syncTools();
      if (!st.pattern) return;
      const host = el.querySelector('#patHost');
      const g = activeG();
      const data = g && window.Pattern && Pattern.pieces(g);
      if (!data) { patL = null; host.innerHTML = '<p class="muted pat-empty">Put on a garment to see its pattern pieces.</p>'; return; }
      const L = Pattern.layout(data, { sa: 1 });
      patL = L;
      const key = g.id;
      if (!st.pv || st.pvFor !== key) { st.pv = { x: -4, y: -4, w: L.W + 8, h: L.H + 8 }; st.pvFor = key; }
      const v = st.pv;
      host.innerHTML = `<div class="pat-name"><b>${esc(data.name)}</b> <span>size ${esc(data.size)}${data.mat ? ' · ' + esc(data.mat.name) : ''}</span></div>
        <svg class="pat-svg" viewBox="${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.w.toFixed(2)} ${v.h.toFixed(2)}">${Pattern.svg(L, { dark: true, points: st.points, sewlines: st.sewlines })}</svg>
        <details class="pt-table" ${st.seamTab ? 'open' : ''}><summary>Seam lengths: front · back</summary>${Pattern.seamTable(data, u())}</details>`;
      if (st.pdrag) { const d = host.querySelector(`.pp-pt[data-node="${st.pdrag.k}"][data-piece="${st.pdrag.piece}"]`); if (d) d.classList.add('drag'); }
    }
    function syncTools() {
      if (!st.w) return;
      const on = { sim: st.simOn, fitmap: st.fitmap, avatar: m.avatar !== 'hidden', seams: st.seams, pattern: st.pattern, orbit: st.tool === 'orbit', pull: st.tool === 'pull', pin: st.tool === 'pin' };
      st.w.querySelectorAll('.fit-tools [data-tool]').forEach((b) => { if (b.dataset.tool in on) b.classList.toggle('on', !!on[b.dataset.tool]); });
      st.w.querySelectorAll('.fit-tools [data-p2]').forEach((b) => { if (b.dataset.p2 === 'points') b.classList.toggle('on', st.points); if (b.dataset.p2 === 'sew') b.classList.toggle('on', st.sewlines); });
      const sb = st.w.querySelector('[data-tool="sim"] span');
      if (sb) sb.textContent = st.simOn ? 'Simulating' : 'Simulate';
    }
    function setSim(on) {
      st.simOn = on;
      for (const sim of st.sims) {
        const c = sim.cloth;
        c.live = on;
        if (!on && c.step >= Fit.Cloth.SEW) c.step = Fit.Cloth.STEPS;
      }
      if (on) hideHandles();
      syncTools();
      status(on ? 'Simulation on' : '');
    }
    function markPiece(id) {
      const el = st.w && st.w.querySelector('#fitPattern');
      if (!el) return;
      el.querySelectorAll('.pp').forEach((p) => p.classList.toggle('on', p.dataset.piece === id));
    }
    function glowSide(s) {
      const g = activeG();
      if (!clothGroup || !g) return;
      clothGroup.children.forEach((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.set(o.userData.gid === g.id && o.userData.s === s ? '#4a1830' : '#000000'); });
    }
    function bindPattern() {
      const el = st.w.querySelector('#fitPattern'), host = el.querySelector('#patHost');
      const svgPt = (e) => { const sv = host.querySelector('svg'); if (!sv) return null; const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(sv.getScreenCTM().inverse()); };
      host.addEventListener('pointerover', (e) => {
        if (st.pdrag || st.ppan) return;
        const p = e.target.closest('.pp'); glowSide(p ? (p.dataset.piece === 'back' ? 1 : 0) : -1); markPiece(p ? p.dataset.piece : '');
        const r = e.target.closest('[data-seam]');
        host.querySelectorAll('.pp-seam').forEach((x) => x.classList.toggle('hl', !!r && x.dataset.seam === r.dataset.seam));
      });
      host.addEventListener('pointerleave', () => { if (!st.pdrag) { glowSide(-1); markPiece(''); } });
      host.addEventListener('toggle', (e) => { if (e.target.matches('details.pt-table')) st.seamTab = e.target.open; }, true);
      // zoom with the wheel, around the pointer
      host.addEventListener('wheel', (e) => {
        if (!st.pv) return;
        e.preventDefault();
        const q = svgPt(e); if (!q) return;
        const k = Math.exp(e.deltaY * 0.0015), v = st.pv;
        st.pv = { x: q.x - (q.x - v.x) * k, y: q.y - (q.y - v.y) * k, w: v.w * k, h: v.h * k };
        const sv = host.querySelector('svg'); if (sv) sv.setAttribute('viewBox', `${st.pv.x} ${st.pv.y} ${st.pv.w} ${st.pv.h}`);
      }, { passive: false });
      host.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !st.pv) return;
        const ptEl = e.target.closest('.pp-pt');
        const q = svgPt(e); if (!q) return;
        host.setPointerCapture(e.pointerId);
        const g = activeG();
        if (ptEl && g) {
          // drag a pattern point: the garment's outline moves, front and back together
          const k = +ptEl.dataset.node, n = g.garment.n;
          st.pdrag = { g, k, piece: ptEl.dataset.piece, i: k <= n - 1 ? k : 2 * n - 2 - k, mirror: k > n - 1, last: q, acc: { x: 0, y: 0 }, moved: false, m0: App.measure(g) };
          hideHandles();
          e.preventDefault();
          return;
        }
        if (e.target.closest('.pp')) { const p = e.target.closest('.pp'); markPiece(p.dataset.piece); flash(g && g.id); }
        st.ppan = { cx: e.clientX, cy: e.clientY, v: { ...st.pv }, sc: st.pv.w / host.getBoundingClientRect().width };
      });
      let raf2 = 0;
      host.addEventListener('pointermove', (e) => {
        const D = st.pdrag;
        if (D) {
          const q = svgPt(e); if (!q) return;
          D.acc.x += q.x - D.last.x; D.acc.y += q.y - D.last.y; D.last = q;
          if (raf2) return;
          raf2 = requestAnimationFrame(() => {
            raf2 = 0;
            const dx = D.acc.x, dy = D.acc.y;
            D.acc = { x: 0, y: 0 };
            if (Math.abs(dx) + Math.abs(dy) < 0.01) return;
            App.movePatternPoint(D.g, D.i, D.mirror ? -dx : dx, dy);
            D.moved = true;
            renderPattern();
            const ms = App.measure(D.g);
            const ch = ms.map((pm, j) => ({ l: pm.label, v: pm.value, d: pm.value - (D.m0[j] ? D.m0[j].value : pm.value) })).filter((r) => Math.abs(r.d) >= 0.05).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
            tip(ch.length ? ch.map((r) => `${r.l} ${Templates.fmt(r.v, u())} (${r.d > 0 ? '+' : '−'}${Templates.fmt(Math.abs(r.d), u())})`).join(' · ') : 'Moving the point…', e);
          });
          return;
        }
        const P = st.ppan;
        if (P) {
          st.pv = { ...P.v, x: P.v.x - (e.clientX - P.cx) * P.sc, y: P.v.y - (e.clientY - P.cy) * P.sc };
          const sv = host.querySelector('svg'); if (sv) sv.setAttribute('viewBox', `${st.pv.x} ${st.pv.y} ${st.pv.w} ${st.pv.h}`);
        }
      });
      const up = () => {
        const D = st.pdrag;
        st.ppan = null;
        if (!D) return;
        st.pdrag = null;
        tip('');
        if (D.moved) designChanged();
      };
      host.addEventListener('pointerup', up);
      host.addEventListener('pointercancel', up);
      el.querySelector('.p2').addEventListener('click', (e) => {
        const b = e.target.closest('[data-p2]');
        if (!b) return;
        const k = b.dataset.p2;
        if (k === 'points') { st.points = !st.points; renderPattern(); }
        if (k === 'sew') { st.sewlines = !st.sewlines; renderPattern(); }
        if (k === 'fit') { st.pv = null; renderPattern(); }
        if (k === 'print') { const g = activeG(); if (g) Pattern.dialog(g); else UI.toast('Put on a garment first.'); }
      });
      const tools = st.w.querySelector('.w3 .fit-tools');
      tools.addEventListener('pointerdown', (e) => e.stopPropagation());
      tools.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tool]');
        if (!b) return;
        const t = b.dataset.tool;
        if (t === 'pattern') { st.pattern = !st.pattern; renderPattern(); return; }
        if (t === 'sim') return setSim(!st.simOn);
        if (t === 'fitmap') { st.fitmap = !st.fitmap; st.sims.forEach(pushPositions); refreshSide(); syncTools(); return; }
        if (t === 'avatar') { m.avatar = m.avatar === 'hidden' ? 'mannequin' : 'hidden'; S.doc.fit = m; S.dirty = true; setAvatar(); refreshSide(); syncTools(); return; }
        if (t === 'seams') { st.seams = !st.seams; st.sims.forEach((x) => updateSeams(x)); refreshSide(); syncTools(); return; }
        if (t === 'clearpins') { const touched = new Set(st.pins.map((p) => p.sim.cloth)); clearPins(); touched.forEach((c) => settle(c, 120)); return; }
        st.tool = t;
        if (t !== 'orbit') { st.reshape = false; st.distress = false; refreshSide(); }
        syncTools();
        hint();
      });
      // Space switches the simulation on and off, as in a 3D garment program
      const sp = (e) => {
        if (e.code !== 'Space' || e.metaKey || e.ctrlKey || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) || !st.w.isConnected) return;
        e.preventDefault(); e.stopPropagation();
        setSim(!st.simOn);
      };
      document.addEventListener('keydown', sp, true);
      hint();
      const c0 = st.cleanup;
      st.cleanup = () => { document.removeEventListener('keydown', sp, true); if (c0) c0(); };
      renderPattern();
    }

    function bindStage() {
      const cv = renderer.domElement;
      let down = null;
      cv.addEventListener('pointerdown', (e) => {
        down = { x: e.clientX, y: e.clientY };
        const h = e.button === 0 && hitHandle(e);
        if (!h && e.button === 0 && st.tool === 'pull' && startPull(e)) {
          e.preventDefault(); e.stopImmediatePropagation();
          controls.enabled = false;
          cv.setPointerCapture(e.pointerId);
          return;
        }
        if (!h && e.button === 0 && st.tool === 'pin') {
          const near = (st.pins || []).find((p) => { const s0 = screenOf(p.at), r = cv.getBoundingClientRect(); return Math.hypot(r.left + s0.x - e.clientX, r.top + s0.y - e.clientY) < 14; });
          if (near) { e.preventDefault(); e.stopImmediatePropagation(); removePin(near); down = null; return; }
          const H = clothHit(e);
          if (H) { e.preventDefault(); e.stopImmediatePropagation(); addPin(H.sim, H.vi); settle(H.sim.cloth, 80); down = null; return; }
        }
        if (!h && e.button === 0 && st.distress && startPaint(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          controls.enabled = false;
          cv.setPointerCapture(e.pointerId);
          return;
        }
        if (!h && e.button === 0 && st.reshape && startReshape(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          controls.enabled = false;
          cv.setPointerCapture(e.pointerId);
          return;
        }
        if (!h) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        controls.enabled = false;
        cv.setPointerCapture(e.pointerId);
        const s0 = screenOf(h.home), s1 = screenOf(h.home.clone().addScaledVector(h.axis, 10));
        st.drag = { h, x: e.clientX, y: e.clientY, dir: { x: (s1.x - s0.x) / 10, y: (s1.y - s0.y) / 10 }, d: 0 };
      }, true);
      cv.addEventListener('pointermove', (e) => {
        if (st.pull) return movePull(e);
        if (st.rs) return moveReshape(e);
        if (st.paint) return movePaint(e);
        const D = st.drag;
        if (!D) { cv.style.cursor = hitHandle(e) ? 'grab' : st.reshape || st.distress || st.tool === 'pin' ? 'crosshair' : st.tool === 'pull' ? 'grab' : ''; return; }
        cv.style.cursor = 'grabbing';
        const L2 = D.dir.x ** 2 + D.dir.y ** 2 || 1;
        const d = ((e.clientX - D.x) * D.dir.x + (e.clientY - D.y) * D.dir.y) / L2;
        D.d = Math.max(-D.h.value / D.h.f + 2, d);
        const p = D.h.home.clone().addScaledVector(D.h.axis, D.d);
        D.h.mesh.position.copy(p); D.h.ring.position.copy(p);
        if (!D.line) {
          D.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([D.h.home, p]), new THREE.LineDashedMaterial({ color: '#e0457b', dashSize: 1.2, gapSize: 0.8, depthTest: false }));
          D.line.renderOrder = 999;
          handleGroup.add(D.line);
        }
        D.line.geometry.setFromPoints([D.h.home, p]);
        D.line.computeLineDistances();
        const nv = D.h.value + D.d * D.h.f;
        tip(`${D.h.label}: ${Templates.fmt(D.h.value, u())} → ${Templates.fmt(nv, u())}`, e);
      });
      const end = (e) => {
        if (st.pull) { controls.enabled = true; return endPull(e); }
        if (st.rs) return endReshape();
        if (st.paint) return endPaint();
        const D = st.drag;
        if (D) {
          st.drag = null;
          controls.enabled = true;
          tip('');
          cv.style.cursor = '';
          if (D.line) { handleGroup.remove(D.line); D.line.geometry.dispose(); }
          if (Math.abs(D.d) < 0.3) { D.h.mesh.position.copy(D.h.home); D.h.ring.position.copy(D.h.home); return; }
          if (setPom(D.h.g, D.h.i, D.h.value + D.d * D.h.f)) designChanged();
          return;
        }
        // a click (not an orbit drag) on a garment picks it for editing
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4 || !clothGroup) return;
        const rc = ray();
        rc.setFromCamera(pointerNDC(e), camera);
        const hit = rc.intersectObjects(clothGroup.children.filter((o) => o.isMesh), false)[0];
        if (!hit || !hit.object.userData.gid) return;
        if (st.pattern) markPiece(hit.object.userData.s === 1 ? 'back' : 'front');
        if (st.active !== hit.object.userData.gid) {
          st.active = hit.object.userData.gid;
          S.sel = [st.active];
          refreshSide();
          if (st.settled) placeHandles();
        }
        flash(st.active);
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
    }
    function flash(gid) {
      const ms = clothGroup ? clothGroup.children.filter((o) => o.userData.gid === gid) : [];
      ms.forEach((o) => { if (o.material.emissive) o.material.emissive.set('#5a2036'); });
      setTimeout(() => ms.forEach((o) => o.material.emissive && o.material.emissive.set('#000000')), 450);
    }

    const TABS = [['garment', 'Garment'], ['fabric', 'Fabric'], ['avatar', 'Avatar'], ['fit', 'Fit'], ['render', 'Render']];
    const side = () => {
      const T = st.tab || 'garment';
      const parts = sidePart();
      return `<div class="ob-head">Object browser</div><div class="ob-tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" class="${T === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="ob-body">${parts[T]}</div>`;
    };
    const sidePart = () => ({
      avatar: `<section><h5>Avatar</h5><div class="row"><select class="full" data-avatar><option value="mannequin" ${m.avatar === 'mannequin' ? 'selected' : ''}>Mannequin</option><option value="skin" ${m.avatar === 'skin' ? 'selected' : ''}>Skin tone</option><option value="hidden" ${m.avatar === 'hidden' ? 'selected' : ''}>Hidden (garment only)</option></select></div></section>
      <section><h5>Pose</h5><div class="seg full">${POSES.map(([a, n, tip]) => `<button data-pose="${a}" class="${Math.abs((m.arms || 18) - a) < 2 ? 'on' : ''}" title="${tip}">${n}</button>`).join('')}</div></section>
      <section><h5>Size</h5><p class="muted fit-note">The avatar is built from these measurements, and garments drape on it.</p>${bodyControls(m, { bare: true })}</section>`,
      fabric: `<section>${fabricPanel()}</section>`,
      fit: `<section><h5>Fit</h5><div id="fitReport"></div></section>
      <section><h5>Fit map</h5><div class="row wrap"><label class="chk"><input type="checkbox" data-opt="fitmap" ${st.fitmap ? 'checked' : ''}> Show fit map</label></div>
        <div class="row" id="fitModeRow" ${st.fitmap ? '' : 'hidden'}><div class="seg full"><button data-fitmode="stretch" class="${st.fitmode === 'stretch' ? 'on' : ''}" title="How much the fabric is stretched or loose">Strain</button><button data-fitmode="touch" class="${st.fitmode === 'touch' ? 'on' : ''}" title="Where the garment touches the body">Contact points</button></div></div>
        <p class="muted" id="fitLegend" ${st.fitmap ? '' : 'hidden'}>${legend()}</p>
        <label class="chk" title="After a change, show the shape from before as a pink outline"><input type="checkbox" data-opt="ghostOn" ${st.ghostOn ? 'checked' : ''}> Show previous shape</label></section>`,
      render: `<section><h5>Camera</h5><p class="muted small">Front, ¾, Side and Back are at the bottom of the 3D window.</p>
        <div class="row wrap"><label class="chk"><input type="checkbox" data-opt="spin" ${st.spin ? 'checked' : ''}> Turntable</label><label class="chk" title="Show the seams on the garment, in the same colours as the pattern"><input type="checkbox" data-opt="seams" ${st.seams ? 'checked' : ''}> Show seams</label></div></section>
      <section><h5>Render</h5><div class="row wrap"><button class="mini accent" data-act="png">Render image</button><button class="mini" data-act="snap">Add image to page</button><button class="mini" data-act="video" title="Record the garment turning all the way round, as a video">${st.rec ? 'Recording…' : 'Turntable video'}</button></div></section>
      <section><h5>Pattern</h5><div class="row wrap"><button class="mini" data-act="printpat" title="Print the pattern at real size">Print pattern…</button><button class="mini" data-act="redrape">Drape again</button></div></section>`,
      garment: `<section><h5>Wear</h5>${gs.length ? gs.map((g) => `<label class="chk wear"><input type="checkbox" data-wear="${g.id}" ${sel.has(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('') : '<p class="muted">No garments on this page yet. Add one from the Library, choose its material, then come back.</p>'}
</section>
      <section><h5>Property editor</h5><div id="fitEdit">${editPanel()}</div></section>`,

    });
    const legend = () => (st.fitmode === 'touch' ? '<span class="fm tight"></span> touching the body <span class="fm snug"></span> nearly <span class="fm air"></span> hangs free' : '<span class="fm loose"></span> loose <span class="fm ok"></span> relaxed <span class="fm snug"></span> snug <span class="fm tight"></span> tight');

    const body = `<div class="fit3d-wrap clo"><div class="fit-stage split"><div id="fitCanvas"></div><div class="win-bar w3"><button class="pill fit-back" data-back2d title="Back to the flat drawing (⇧⌘F). The 3D view stays as it is for next time.">← 2D</button><span class="win-title">3D Garment</span><div class="fit-tools" role="toolbar" aria-label="3D tools"><button data-tool="sim" class="simbtn" title="Simulation: the cloth keeps moving like real fabric while it's on (Space)"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5v9l7.5-4.5z" fill="currentColor" stroke="none"/></svg><span>Simulate</span></button><span class="sep"></span><button data-tool="orbit" class="on" title="Select / turn: drag to turn the view, scroll to zoom, click a garment to pick it"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6"/><path d="M13 2.5v3h-3"/></svg></button><button data-tool="pull" title="Pull the cloth: drag the garment and it moves like real fabric. Hold Shift as you let go to pin it there"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9V4.5a1.2 1.2 0 0 1 2.4 0V8"/><path d="M7.4 7.5V3.5a1.2 1.2 0 0 1 2.4 0v4"/><path d="M9.8 7.5V4.5a1.2 1.2 0 0 1 2.4 0V10a4 4 0 0 1-4 4H8a4 4 0 0 1-3.4-1.9L3 9.5a1.1 1.1 0 0 1 1.9-1.1L5 9"/></svg></button><button data-tool="pin" title="Pin: click the garment to hold the cloth there; click a pin to take it out"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="5" r="2.6"/><path d="M8 7.6V14"/></svg></button><button data-tool="clearpins" title="Take out every pin" hidden>Clear pins</button><span class="sep"></span><button data-tool="fitmap" title="Fit map: where the garment is tight or loose"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M2.5 7h11M2.5 10.5h11" /><path d="M6 2.5v11" /></svg></button><button data-tool="avatar" title="Show or hide the avatar"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="3.6" r="1.8"/><path d="M5 14l.6-5.5L3.5 7.5 4 6l4 .8 4-.8.5 1.5-2.1 1L11 14"/></svg></button><button data-tool="seams" title="Show the seams on the garment"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13 13 3" stroke-dasharray="1.6 1.6"/><path d="M2.5 9.5l4 4M9.5 2.5l4 4"/></svg></button><span class="sep"></span><button data-tool="pattern" class="on" title="Show or hide the 2D pattern window"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 5 2.5h2l1 1.2 1-1.2h2l2.5 2-1.6 2.2-1.2-.8v7.6H5.3V5.9l-1.2.8z"/></svg></button></div></div><div class="fit-pattern" id="fitPattern"><div class="win-bar w2"><span class="win-title">2D Pattern</span><div class="fit-tools p2" role="toolbar" aria-label="2D pattern tools"><button data-p2="points" class="on" title="Edit points: drag a pattern point to change the shape. The 3D garment drapes again when you let go"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12 7 4l6 6"/><rect x="1.8" y="10.8" width="2.4" height="2.4" fill="currentColor"/><rect x="5.8" y="2.8" width="2.4" height="2.4" fill="currentColor"/><rect x="11.8" y="8.8" width="2.4" height="2.4" fill="currentColor"/></svg></button><button data-p2="sew" class="on" title="Sewing lines: show which edges are sewn together"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v10M13 3v10"/><path d="M3 5h10M3 8h10M3 11h10" stroke-dasharray="1.4 1.4"/></svg></button><button data-p2="fit" title="Fit the pattern pieces in the window"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg></button><button data-p2="print" title="Print the pattern at real size"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6V2.5h7V6"/><rect x="2.5" y="6" width="11" height="5.5" rx="1"/><path d="M4.5 9.5h7v4h-7z"/></svg></button></div></div><div class="pat-host" id="patHost"></div></div><div class="zoomctl fit-zoom" role="group" aria-label="Camera and zoom"><button data-view="front" class="vw" title="Front view">Front</button><button data-view="three" class="vw" title="Three-quarter view">¾</button><button data-view="side" class="vw" title="Side view">Side</button><button data-view="back" class="vw" title="Back view">Back</button><span class="sep"></span><button data-z3="out" title="Zoom out (or scroll)" aria-label="Zoom out">−</button><button data-z3="in" title="Zoom in (or scroll)" aria-label="Zoom in">+</button><button data-z3="fit" class="fitbtn" title="Frame the garments again">Fit</button></div><div class="fit-status" id="fitStatus">Building…</div><div class="fit-tip" id="fitTip" hidden></div><p class="fit-hint" id="fitHint"></p></div><aside class="fit-side" id="fitSide">${side()}</aside></div>`;

    UI._onModal = (w) => {
      UI._onModal = null;
      const host = $('#fitCanvas', w);
      st.w = w;
      $('[data-back2d]', w).addEventListener('click', () => w._close(null));
      // zoom buttons: move the camera nearer or further, keeping what it looks at
      $('.fit-zoom', w).addEventListener('click', (e) => {
        const vb = e.target.closest('[data-view]');
        if (vb && renderer) return setView(vb.dataset.view);
        const z = e.target.closest('[data-z3]');
        if (!z || !renderer) return;
        if (z.dataset.z3 === 'fit') return setView(st.view || 'three');
        const k = z.dataset.z3 === 'in' ? 0.8 : 1.25;
        const off = camera.position.clone().sub(controls.target);
        const d = A.clamp(off.length() * k, controls.minDistance, controls.maxDistance);
        camera.position.copy(controls.target).add(off.setLength(d));
        controls.update();
      });
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      } catch (e) {
        // the graphics could not start (often after the graphics chip reset): say so and offer a fresh start
        st.lost = true;
        status('');
        host.innerHTML = `<div class="fit-fail"><p><b>The 3D view could not start the graphics.</b></p><p class="muted">This happens now and then after the Mac's graphics chip resets. Your design is safe.</p><button class="btn primary" data-retry3d>Try again</button></div>`;
        $('[data-retry3d]', w).addEventListener('click', () => { w._close(null); setTimeout(() => Fit.open(focusId), 60); });
        return;
      }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      host.appendChild(renderer.domElement);
      // if the graphics card resets, the next switch to 3D starts a fresh view
      renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); st.lost = true; status('The graphics were reset. Switch to 2D and back to see the garments again.'); });
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(28, 1, 5, 5000);
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.minDistance = 40;
      controls.maxDistance = 900;
      // a soft studio environment so gloss and sheen have something to reflect
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new THREE.Scene();
      env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: '#77726c' })));
      const box = (w, h, x, y, z, c) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p); };
      box(70, 90, 55, 35, 70, '#ffffff'); box(50, 90, -80, 20, 30, '#e6ded5'); box(140, 40, 0, 90, 0, '#ffffff'); box(60, 80, 10, 25, -85, '#cfd8e6');
      scene.environment = pm.fromScene(env, 0.03).texture;
      scene.environmentIntensity = 0.55;
      pm.dispose();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8178, 0.95));
      const key = new THREE.DirectionalLight(0xffffff, 1.5);
      key.position.set(140, 260, 240);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xffe8d8, 0.55);
      fill.position.set(-220, 120, 60);
      scene.add(fill);
      const rim = new THREE.DirectionalLight(0xdfe8ff, 0.8);
      rim.position.set(0, 220, -260);
      scene.add(rim);
      handleGroup = new THREE.Group();
      scene.add(handleGroup);
      const resize = () => {
        const r = host.getBoundingClientRect();
        renderer.setSize(r.width, r.height, false);
        renderer.domElement.style.width = r.width + 'px';
        renderer.domElement.style.height = r.height + 'px';
        camera.aspect = r.width / Math.max(1, r.height);
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      resize();
      st.cleanup = () => { ro.disconnect(); cancelAnimationFrame(raf); raf = 0; renderer.dispose(); renderer.forceContextLoss(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((mm) => { if (mm.map) mm.map.dispose(); mm.dispose(); }); }); };
      rebuild(true);
      setView('three');
      loop();
      bindSide(w);
      bindStage();
      bindPattern();
      // read-only peek used by automated checks
      Fit._live = { handles: () => { const r = renderer.domElement.getBoundingClientRect(); return st.handles.map((h) => { const p = screenOf(h.home); return { label: h.label, value: h.value, x: r.left + p.x, y: r.top + p.y }; }); }, active: () => st.active, settled: () => st.settled, flatPoint: (fx, fy, side = -1) => { const sim = st.sims.find((x) => x.cloth.g.id === st.active) || st.sims[0]; if (!sim) return null; const P = sim.cloth.P; let bi = 0, bd = Infinity; P.verts.forEach((v, i) => { const d = (v.x - fx) ** 2 + (v.y - fy) ** 2; if (d < bd) { bd = d; bi = i; } }); const at = (sd) => { const o = sd * P.verts.length * 3; return new THREE.Vector3(sim.cloth.pos[o + bi * 3], sim.cloth.pos[o + bi * 3 + 1], sim.cloth.pos[o + bi * 3 + 2]); }; const p3 = side >= 0 ? at(side) : [at(0), at(1)].sort((m, n) => m.distanceTo(camera.position) - n.distanceTo(camera.position))[0]; const r = renderer.domElement.getBoundingClientRect(), q = screenOf(p3); return { x: r.left + q.x, y: r.top + q.y, v: P.verts[bi] }; }, look: (y, d, a = 0) => { controls.target.set(0, y, 0); camera.position.set(Math.sin(a) * d, y, Math.cos(a) * d); controls.update(); } };
      const keys = (e) => {
        if (!(e.metaKey || e.ctrlKey)) return;
        // ⇧⌘F goes back to 2D, as it came
        if (e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); e.stopPropagation(); if (Date.now() - (Fit._last || 0) < 150) return; Fit._last = Date.now(); return w._close(null); }
        if (e.key.toLowerCase() !== 'z' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        e.preventDefault(); e.stopPropagation();
        historyMove(e.shiftKey ? 1 : -1);
      };
      st.keys = keys;
      document.addEventListener('keydown', keys, true);
      const c0 = st.cleanup;
      st.cleanup = () => { document.removeEventListener('keydown', keys, true); c0(); };
    };

    const hint = () => { const el = document.getElementById('fitHint'); if (el) el.textContent = st.distress ? 'Distress: paint on the garment · click to stamp · drag the background to turn · scroll to zoom' : st.reshape ? 'Reshape: drag on the garment to pull its shape · drag the background to turn · scroll to zoom' : st.tool === 'pull' ? 'Pull: drag the cloth and it moves like real fabric · hold Shift as you let go to pin it · drag the background to turn' : st.tool === 'pin' ? 'Pin: click the garment to pin it in place · click a pin to take it out · then pull the cloth around it' : 'Click a garment to pick it · drag the pink handles to change it · drag to turn · scroll to zoom · Space: simulation'; };
    const status = (t) => { const s = document.getElementById('fitStatus'); if (s) { s.textContent = t; s.hidden = !t; } };

    function setView(v) {
      st.view = v;
      const H = m.height;
      const tgt = new THREE.Vector3(0, H * 0.53, 0);
      let d = H * 3.1;
      // frame what is being worn
      let y0 = Infinity, y1 = -Infinity, xw = 0;
      for (const sim of st.sims) {
        const p = sim.cloth.pos;
        for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; xw = Math.max(xw, Math.abs(p[i]), Math.abs(p[i + 2])); }
      }
      if (y1 > y0) {
        tgt.set(0, (y0 + y1) / 2, 0);
        d = Math.max(y1 - y0, xw * 2, 40) * 2.6 + 30;
      }
      const a = { front: 0, three: 0.6, side: PI / 2, back: PI }[v] ?? 0;
      camera.position.set(Math.sin(a) * d, tgt.y + d * 0.04, Math.cos(a) * d);
      controls.target.copy(tgt);
      controls.update();
    }

    async function rebuild(shape) {
      const token = ++st.building;
      gs = garmentsOnPage();
      hideHandles();
      M = BodyModel.build(m);
      setAvatar();
      clearPins();
      if (!shape && st.sims.length) return;
      if (clothGroup) { scene.remove(clothGroup); clothGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
      clothGroup = new THREE.Group();
      scene.add(clothGroup);
      st.sims = [];
      // the body is never drawn: it only gives the garments their worn shape
      const collide = BodyModel.collider(M);
      const wear = gs.filter((g) => sel.has(g.id)).sort((a, b) => (LAYER[Templates.get(a.garment.tpl).cat] ?? 2) - (LAYER[Templates.get(b.garment.tpl).cat] ?? 2));
      status(wear.length ? 'Cutting panels…' : '');
      let layer = 0;
      for (const g of wear) {
        const cloth = new Cloth(g, M, collide, layer++, S.doc);
        if (!cloth.ok) continue;
        cloth.under = st.sims.map((s) => s.cloth);
        const [tf, tb] = await Promise.all([panelTexture(THREE, g, cloth.P, true), panelTexture(THREE, g, cloth.P, false)]);
        if (token !== st.building) return;
        const meshes = clothMesh(THREE, cloth, tf, tb);
        meshes.forEach((mm) => { mm.userData.gid = g.id; clothGroup.add(mm); });
        cloth.live = st.simOn;
        const sim = { cloth, meshes };
        sim.seamPts = seamPoints(sim);
        clothGroup.add(sim.seamPts);
        st.sims.push(sim);
        pushPositions(sim);
      }
      report();
      if (wear.length) status('Sewing…');
      // frame the garments whenever a different set is being viewed
      const key = wear.map((g) => g.id).join();
      if (key !== st.framed) { st.framed = key; setView(st.view || 'three'); }
    }

    /* the figure the garments are worn on */
    function setAvatar() {
      if (!scene || !M) return;
      if (st.avatarObj) { scene.remove(st.avatarObj); st.avatarObj.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); const mm = st.avatarObj.children[0] && st.avatarObj.children[0].material; if (mm) mm.dispose(); st.avatarObj = null; }
      if (m.avatar === 'hidden' || !BodyModel.avatar) return;
      st.avatarObj = BodyModel.avatar(THREE, M, m.avatar);
      scene.add(st.avatarObj);
    }
    /* seams drawn on the cloth, coloured like the pattern pieces */
    function seamPoints(sim) {
      const c = sim.cloth, P = c.P, data = window.Pattern && Pattern.pieces(c.g);
      const ids = [], cols = [];
      P.verts.forEach((q, v) => {
        if (!P.used[v] || !q.b || !q.sewn) return;
        const sm = data && data.seams.get(q.sid);
        ids.push(v);
        cols.push(...new THREE.Color(sm ? sm.color : '#e0457b').toArray());
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ids.length * 3), 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, sizeAttenuation: true }));
      pts.userData = { ids, seams: true };
      pts.renderOrder = 3;
      return pts;
    }
    function updateSeams(sim) {
      const pts = sim.seamPts;
      if (!pts) return;
      pts.visible = st.seams;
      if (!st.seams) return;
      const c = sim.cloth, nv = c.nv, p = c.pos, a = pts.geometry.attributes.position;
      const n0 = sim.meshes[0].geometry.attributes.normal, n1 = sim.meshes[1].geometry.attributes.normal;
      pts.userData.ids.forEach((v, k) => {
        // lift the stitches just off the cloth, outwards
        let nx = 0, ny = 0, nz = 0;
        if (n0 && n1) { nx = n0.getX(v) + n1.getX(v); ny = n0.getY(v) + n1.getY(v); nz = n0.getZ(v) + n1.getZ(v); }
        const L = Math.hypot(nx, ny, nz) || 1;
        a.array[k * 3] = (p[v * 3] + p[(nv + v) * 3]) / 2 + (nx / L) * 0.45;
        a.array[k * 3 + 1] = (p[v * 3 + 1] + p[(nv + v) * 3 + 1]) / 2 + (ny / L) * 0.45;
        a.array[k * 3 + 2] = (p[v * 3 + 2] + p[(nv + v) * 3 + 2]) / 2 + (nz / L) * 0.45;
      });
      a.needsUpdate = true;
      pts.geometry.computeBoundingSphere();
    }

    function pushPositions(sim) {
      const { cloth, meshes } = sim;
      const nv = cloth.nv;
      const strain = st.fitmap ? (st.fitmode === 'touch' ? cloth.touch : cloth.strain()) : null;
      meshes.forEach((mesh) => {
        const s = mesh.userData.s;
        const attr = mesh.geometry.attributes.position;
        attr.array.set(cloth.pos.subarray(s * nv * 3, (s + 1) * nv * 3));
        attr.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        const col = mesh.geometry.attributes.color;
        if (strain) {
          for (let v = 0; v < nv; v++) {
            const r = strain[s * nv + v];
            const c = st.fitmode === 'touch' ? touchColor(r) : fitColor(r);
            col.array[v * 3] = c[0]; col.array[v * 3 + 1] = c[1]; col.array[v * 3 + 2] = c[2];
          }
          col.needsUpdate = true;
        }
        if (mesh.userData.fm !== !!strain) {
          mesh.userData.fm = !!strain;
          mesh.material.vertexColors = !!strain;
          if (strain) { mesh.userData.map = mesh.material.map; mesh.material.map = null; }
          else if (mesh.userData.map) mesh.material.map = mesh.userData.map;
          mesh.material.needsUpdate = true;
        }
      });
      updateSeams(sim);
    }
    const touchColor = (t) => (t > 0.6 ? [0.93, 0.27, 0.42] : t > 0.12 ? [1, 0.72, 0.35] : [0.78, 0.84, 0.93]);
    const fitColor = (r) => {
      if (r < 0.97) return [0.35, 0.6, 1];
      if (r < 1.03) return [0.45, 0.85, 0.5];
      if (r < 1.08) return [1, 0.85, 0.3];
      return [1, 0.3, 0.3];
    };

    function report() {
      const el = document.getElementById('fitReport');
      if (!el) return;
      el.innerHTML = st.sims
        .map(({ cloth }) => {
          const g = cloth.g, rows = Fit.report(g, m), u = S.doc.units;
          const mat = cloth.beh.mat;
          return `<div class="fitcard"><b>${esc(g.name.split(' — ')[0])}</b> <span class="muted">${esc(g.garment.size)} · ${mat ? esc(mat.name) : 'no material set'}</span>
            ${rows.map((r) => `<div class="fitrow v-${r.verdict.replace(/ /g, '')}"><span>${r.label}</span><span>${Templates.fmt(r.garment, u)} vs ${Templates.fmt(r.body, u)}</span><em>${r.ease >= 0 ? '+' : ''}${Templates.fmt(r.ease, u)} · ${r.verdict}</em></div>`).join('')}</div>`;
        })
        .join('');
    }

    function loop() {
      raf = requestAnimationFrame(loop);
      let running = false;
      for (const sim of st.sims) {
        if (!sim.cloth.done || sim.cloth.live) {
          sim.cloth.simulate(2);
          pushPositions(sim);
          running = true;
        }
      }
      if (st.sims.length) {
        const first = st.sims[0].cloth;
        if (running) status(first.step < Fit.Cloth.SEW ? 'Sewing…' : first.step >= Fit.Cloth.STEPS && st.simOn ? 'Simulation on · Space to stop' : 'Draping…');
        else if (document.getElementById('fitStatus') && !document.getElementById('fitStatus').hidden) status('');
        if (!running && !st.settled && !st.drag) placeHandles();
      }
      for (const h of st.handles) { const k = camera.position.distanceTo(h.mesh.position) * 0.0045; h.mesh.scale.setScalar(k); h.ring.scale.setScalar(k); }
      controls.autoRotate = st.spin && !st.rec;
      controls.autoRotateSpeed = 2.2;
      if (st.rec) {
        // turntable recording: one full turn round the garments
        const R = st.rec, t = Math.min(1, (performance.now() - R.t0) / R.ms);
        const a = R.a0 + t * 2 * PI;
        camera.position.set(controls.target.x + Math.sin(a) * R.d, R.y, controls.target.z + Math.cos(a) * R.d);
        camera.lookAt(controls.target);
        if (t >= 1 && !R.stopping) { R.stopping = true; setTimeout(() => R.rec.state !== 'inactive' && R.rec.stop(), 120); }
      } else controls.update();
      renderer.render(scene, camera);
    }

    function snapshot() {
      handleGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      const c = renderer.domElement;
      // crop to the garments
      const t = document.createElement('canvas');
      t.width = c.width; t.height = c.height;
      const tx = t.getContext('2d');
      tx.drawImage(c, 0, 0);
      handleGroup.visible = true;
      const d = tx.getImageData(0, 0, t.width, t.height).data;
      let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0;
      for (let y = 0; y < t.height; y += 2) for (let x = 0; x < t.width; x += 2) if (d[(y * t.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0) return c.toDataURL('image/png');
      const o = document.createElement('canvas');
      o.width = x1 - x0 + 12; o.height = y1 - y0 + 12;
      o.getContext('2d').drawImage(t, x0 - 6, y0 - 6, o.width, o.height, 0, 0, o.width, o.height);
      return o.toDataURL('image/png');
    }

    /* a video of the garments turning round once, like a 3D program's turntable render */
    function recordTurntable() {
      if (st.rec) return;
      const cv = renderer.domElement;
      if (!window.MediaRecorder || !cv.captureStream) return UI.toast('Video recording isn’t available here. Try Download image.');
      const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) return UI.toast('Video recording isn’t available here.');
      const stream = cv.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
      const off = camera.position.clone().sub(controls.target);
      const bg = scene.background;
      scene.background = new THREE.Color('#e6e0d9');
      handleGroup.visible = false;
      if (st.pinGroup) st.pinGroup.visible = false;
      st.rec = { rec, t0: performance.now() + 150, ms: 6000, a0: Math.atan2(off.x, off.z), d: Math.hypot(off.x, off.z), y: camera.position.y };
      refreshSide();
      status('Recording the turntable…');
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        scene.background = bg;
        handleGroup.visible = true;
        if (st.pinGroup) st.pinGroup.visible = true;
        st.rec = null;
        status('');
        refreshSide();
        const ext = type.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type: type.split(';')[0] });
        Fit._lastVideo = { size: blob.size, ext };
        const res = await Store.save({ name: `${A.safeName(S.doc.name)} - turntable.${ext}`, data: blob, ext });
        if (res && res.ok) UI.toast('Turntable video saved');
      };
      rec.start(250);
    }

    function bindSide(w) {
      sideEl = $('#fitSide', w);
      const reb = A.debounce((shape) => { rebuild(shape); }, 250);
      const onInput = (e, commit) => {
        const t = e.target;
        if (t.dataset.wear && commit) { t.checked ? sel.add(t.dataset.wear) : sel.delete(t.dataset.wear); if (t.checked) st.active = t.dataset.wear; refreshSide(); return rebuild(true); }
        const g = activeG();
        if (t.dataset.eact != null) { if (commit) { st.active = t.value; S.sel = [t.value]; refreshSide(); placeHandles(); flash(t.value); } return; }
        if (g && t.dataset.epom != null) { if (commit && setPom(g, +t.dataset.epom, Templates.fromUnits(+t.value, u()))) designChanged(); return; }
        if (g && t.dataset.esize != null) { if (commit) { g.garment.size = t.value; App.regenGarment(g); designChanged(); } return; }
        if (t.dataset.ewr != null) { S.wearOpt.sizes[S.wearOpt.kind] = +t.value; const o = t.parentElement.querySelector('output'); if (o) o.textContent = Templates.fmt(+t.value, u()); return; }
        if (t.dataset.ews != null) { S.wearOpt.s = +t.value; return; }
        if (t.dataset.ewsym != null) { S.wearOpt.sym = t.checked; return; }
        if (t.dataset.ewk != null) { if (commit) { S.wearOpt.kind = t.value; refreshSide(); } return; }
        if (g && t.dataset.ewash != null) { App.setWash(g, t.dataset.ewash, +t.value); if (commit) { App.commit(); retexture(g); } return; }
        if (t.dataset.ersr != null) { S.reshape.r = +t.value; const o = t.parentElement.querySelector('output'); if (o) o.textContent = Templates.fmt(+t.value, u()); return; }
        if (t.dataset.ersym != null) { S.reshape.sym = t.checked; return; }
        if (g && t.dataset.emat != null) { if (commit) { setMaterial(g, t.value); designChanged(); } return; }
        if (g && t.dataset.ecol != null) { if (commit) { setMaterial(g, Fit.behaviour(g, S.doc).mat ? Fit.behaviour(g, S.doc).mat.id : '', t.value); designChanged(); } return; }
        if (t.dataset.avatar != null) { if (commit) { m.avatar = t.value; S.doc.fit = m; S.dirty = true; setAvatar(); syncTools(); } return; }
        if (g && t.dataset.phys) {
          const ph = { ...(g.garment.phys || Fit.simToPhys(Fit.behaviour(g, S.doc).base)) };
          ph[t.dataset.phys] = +t.value;
          const o = t.parentElement.querySelector('output');
          if (o) o.textContent = t.value + { stretch: '%', bend: '%', weight: ' g/m²', thick: ' mm' }[t.dataset.phys];
          st.physOpen = true;
          if (commit) { g.garment.phys = ph; designChanged(); }
          return;
        }
        if (g && t.dataset.physpre != null) {
          if (!commit || !t.value) return;
          const pr = Fit.PHYS_PRESETS.find((x) => x[0] === t.value);
          if (pr) { g.garment.phys = { ...pr[2] }; st.physOpen = true; designChanged(); }
          return;
        }
        if (t.dataset.opt === 'seams') { st.seams = t.checked; st.sims.forEach((x) => updateSeams(x)); syncTools(); return; }
        if (t.dataset.opt) { st[t.dataset.opt] = t.checked; if (t.dataset.opt === 'fitmap') { const r = $('#fitModeRow', w); if (r) r.hidden = !t.checked; } if (t.dataset.opt === 'ghostOn') { if (st.ghost) st.ghost.visible = t.checked; else if (t.checked) UI.toast('Make a change and the shape from before appears here to compare.'); return; } if (t.dataset.opt === 'fitmap') { st.sims.forEach(pushPositions); $('#fitLegend', w).hidden = !t.checked; syncTools(); } return; }
        const r = handleBodyInput(m, t, commit);
        if (!r) return;
        S.dirty = true;
        if (commit) refreshSide();
        reb(r === 'shape');
      };
      sideEl.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.phys')) st.physOpen = e.target.open; }, true);
      sideEl.addEventListener('input', (e) => onInput(e, false));
      sideEl.addEventListener('change', (e) => onInput(e, true));
      sideEl.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        const g = activeG();
        if (g && b.dataset.efit) { g.garment.fit = b.dataset.efit; App.regenGarment(g); return designChanged(); }
        if (g && b.dataset.estep != null) {
          const i = +b.dataset.estep, cur = App.measure(g)[i];
          if (cur && setPom(g, i, cur.value + +b.dataset.d * (u() === 'in' ? 1.27 : 1))) designChanged();
          return;
        }
        if (g && b.dataset.ereset != null) { g.garment.adj = {}; App.regenGarment(g); return designChanged(); }
        if (b.dataset.ersh != null) { st.reshape = !st.reshape; if (st.reshape) st.distress = false; refreshSide(); hint(); return; }
        if (b.dataset.edis != null) { st.distress = !st.distress; if (st.distress) st.reshape = false; refreshSide(); hint(); return; }
        if (g && b.dataset.eunwear != null) { const holes = (g.garment.wear || []).some((w) => w.kind === 'holering'); if (App.clearWear(g)) { if (holes) designChanged(); else { App.commit(); refreshSide(); retexture(g); } } return; }
        if (g && b.dataset.eunwarp != null) { if (App.clearReshape(g)) designChanged(); return; }
        if (g && b.dataset.ecuts != null) { if (App.clearCuts(g)) designChanged(); return; }
        if (b.dataset.eundo != null) return historyMove(-1);
        if (b.dataset.eredo != null) return historyMove(1);
        const r = handleBodyClick(m, b);
        if (r) { S.dirty = true; refreshSide(); return rebuild(r === 'shape'); }
        if (b.dataset.tab) { st.tab = b.dataset.tab; refreshSide(); const ob = sideEl.querySelector('.ob-body'); if (ob) ob.scrollTop = 0; return; }
        if (g && b.dataset.eunmorph != null) { if (App.clearPatternEdits(g)) designChanged(); return; }
        if (b.dataset.view) return setView(b.dataset.view);
        if (b.dataset.pose) { m.arms = +b.dataset.pose; S.doc.fit = m; S.dirty = true; refreshSide(); captureGhost(); return rebuild(true); }
        if (b.dataset.fitmode) { st.fitmode = b.dataset.fitmode; st.sims.forEach(pushPositions); refreshSide(); return; }
        if (g && b.dataset.physreset != null) { delete g.garment.phys; return designChanged(); }
        if (b.dataset.act === 'pattern') { st.pattern = !st.pattern; renderPattern(); refreshSide(); return; }
        if (b.dataset.act === 'printpat') { if (g) Pattern.dialog(g); else UI.toast('Put on a garment first.'); return; }
        if (b.dataset.act === 'video') return recordTurntable();
        if (b.dataset.act === 'redrape') return rebuild(true);
        if (b.dataset.act === 'snap') {
          const url = snapshot();
          await App.placeImage(url);
          const o = App.selObjs()[0];
          if (o) { o.name = '3D view'; App.commit(); }
          return UI.toast('Added the 3D view to the page.');
        }
        if (b.dataset.act === 'png') {
          const url = snapshot();
          const blob = await (await fetch(url)).blob();
          const res = await Store.save({ name: `${A.safeName(S.doc.name)} - 3D view.png`, data: blob, ext: 'png' });
          if (res && res.ok) UI.toast('Image saved');
          return;
        }
      });
    }

    /* ---- switching between 2D and 3D ---- */
    const doc0 = S.doc;
    // everything the drape depends on: when this is unchanged, the 3D view is still right
    const sigOf = () => {
      try {
        return JSON.stringify([m, [...sel].sort(), [...sel].sort().map((id) => { const g = gById(id); if (!g) return null; const b = Fit.behaviour(g, S.doc); return [g, b.fab || null, b.mat ? b.mat.id : null]; })]);
      } catch (e) { return String(Math.random()); }
    };
    function pause() {
      if (!renderer) return;
      cancelAnimationFrame(raf); raf = 0;
      if (st.keys) document.removeEventListener('keydown', st.keys, true);
      st.drag = null;
      gs = garmentsOnPage();
      st.sig = sigOf();
      App.commit();
    }
    function resume(focusId) {
      m = Fit.settings();
      gs = garmentsOnPage();
      for (const id of [...sel]) if (!gById(id)) sel.delete(id);
      // what was picked in 2D comes into view too
      const picked = focusId ? App.garmentOf(focusId) : null;
      const chosen = picked ? [picked] : App.selObjs().map((o) => App.garmentOf(o.id)).filter(Boolean);
      chosen.forEach((g) => sel.add(g.id));
      if (chosen.length) st.active = chosen[0].id;
      if (!sel.size) gs.slice(0, 2).forEach((g) => sel.add(g.id));
      if (sigOf() !== st.sig) {
        // changed in 2D: drape again, with the shape from before as the ghost
        captureGhost();
        rebuild(true);
      } else {
        // nothing changed: same drape, same camera; just point at the page's current objects
        for (const s2 of st.sims) { const g = gById(s2.cloth.g.id); if (g) s2.cloth.g = g; }
      }
      refreshSide();
      hint();
      if (st.keys) document.addEventListener('keydown', st.keys, true);
      if (!raf) loop();
    }
    Fit._sess = {
      visible: () => !!(st.w && st.w.isConnected),
      usable: () => !!st.w && !st.lost && S.doc === doc0,
      hide: () => st.w && st.w._close(null),
      reopen: async (fid) => { resume(fid); await st.w._reopen(); pause(); },
      destroy: () => { st.building++; if (st.cleanup) st.cleanup(); if (st.w) st.w.remove(); },
    };
    await UI.modal('3D viewer', body, [], 'xl fit3d');
    pause();
  };

  /* ================= 2D figure from measurements ================= */
  Fit.addCroquis = (m) => {
    const pg = App.page();
    const { kids, heightCm } = BodyModel.croquis(m);
    const b = Templates.bounds(kids);
    let s = pg.pxPerCm && !m.fashion ? pg.pxPerCm : (pg.height * 0.9) / b.h;
    if (b.h * s > pg.height * 1.02) s = (pg.height * 0.9) / b.h;
    if (!pg.pxPerCm && !m.fashion) pg.pxPerCm = s;
    Templates.scaleObjs(kids, s);
    const g = A.newObj('group', { name: `${BodyModel.PRESETS[m.preset].label} figure — ${m.preset === 'child' ? '' : m.size + ', '}${Math.round(m.height)} cm${m.fashion ? ' (fashion proportions)' : ''}`, children: kids, fill: undefined, stroke: undefined });
    g.m = A.M.translate(pg.width / 2 - (b.x + b.w / 2) * s, pg.height / 2 - (b.y + b.h / 2) * s);
    g.locked = true;
    if (!m.fashion) g.figure = { heightCm, cm: 1 / s };
    App.add(g, false, 0);
    S.sel = [];
    App.commit();
  };

  Fit.figureDialog = async () => {
    const m = A.clone(Fit.settings());
    const prev = () => {
      const { kids } = BodyModel.croquis(m);
      const b = Templates.bounds(kids);
      const r = App.objectsSVG(kids, { exp: true, pre: 'fp' });
      return `<svg viewBox="${b.x - 4} ${b.y - 4} ${b.w + 8} ${b.h + 8}" width="100%" height="100%"><defs>${r.defs}</defs>${r.body}</svg>`;
    };
    const ctl = () => `${bodyControls(m, { mode: false, open: true })}<label class="chk"><input type="checkbox" data-fashion ${m.fashion ? 'checked' : ''}> Fashion proportions (longer legs, for illustration)</label>`;
    UI._onModal = (w) => {
      UI._onModal = null;
      const c = $('#figCtl', w), p = $('#figPrev', w);
      const upd = (rebuildCtl) => { if (rebuildCtl) c.innerHTML = ctl(); p.innerHTML = prev(); };
      c.addEventListener('input', (e) => { if (handleBodyInput(m, e.target, false)) upd(false); });
      c.addEventListener('change', (e) => {
        if (e.target.hasAttribute('data-fashion')) { m.fashion = e.target.checked; return upd(false); }
        if (handleBodyInput(m, e.target, true)) upd(true);
      });
      c.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && handleBodyClick(m, b)) upd(true); });
    };
    const ok = await UI.modal(
      'Custom figure',
      `<div class="figdlg"><div id="figCtl" class="fit-side">${ctl()}</div><div id="figPrev" class="figprev">${prev()}</div></div>`,
      [{ label: 'Cancel', value: null }, { label: 'Add figure to page', primary: true, value: true }],
      'wide xl'
    );
    if (!ok) return;
    const keep = S.doc.fit && S.doc.fit.mode;
    S.doc.fit = Object.assign(m, { mode: keep || 'human' });
    Fit.addCroquis(m);
    UI.toast(m.fashion ? 'Figure added as a locked guide. Fashion proportions are for illustration, so the Ruler won’t use it.' : 'Figure added to scale as a locked guide layer. The Ruler measures it in real units.', 5000);
  };
})();
