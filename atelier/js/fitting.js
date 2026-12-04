/* Atelier — 3D fitting room.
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

  function segKind(names, i, n) {
    let cur = null, next = null;
    for (let k = i; k >= 0; k--) if (names[k]) { cur = names[k]; break; }
    for (let k = i + 1; k < n; k++) if (names[k]) { next = names[k]; break; }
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
    for (let i = 0; i < n - 1; i++) kinds.push(segKind(names, i, n));
    const half = (k) => (k <= n - 1 ? k : 2 * n - 2 - k);
    const NN = nodes.length;
    // sample the outline
    const poly = [];
    let area = 0;
    for (let k = 0; k < NN; k++) {
      const a = nodes[k], b = nodes[(k + 1) % NN];
      const kd = kinds[Math.min(half(k), half((k + 1) % NN))] || { sewn: false };
      const P0 = a.p, P1 = a.ho || a.p, P2 = b.hi || b.p, P3 = b.p;
      const L = Math.hypot(P3.x - P0.x, P3.y - P0.y) * cm + Math.hypot(P1.x - P0.x, P1.y - P0.y) * cm;
      const steps = Math.max(1, Math.ceil(L / 0.8));
      for (let s = 0; s < steps; s++) {
        const q = bez(P0, P1, P2, P3, s / steps);
        poly.push({ x: q.x * cm, y: q.y * cm, sewn: !!kd.sewn, pin: !!kd.pin });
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
    const inside = (x, y) => {
      let w = 0;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j], b = poly[i];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) w += b.y > a.y ? 1 : -1;
      }
      return w !== 0;
    };
    const nearest = (x, y) => {
      let best = null, bd2 = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / L2));
        const px = a.x + vx * t, py = a.y + vy * t, d2 = (px - x) ** 2 + (py - y) ** 2;
        if (d2 < bd2) { bd2 = d2; best = { x: px, y: py, d: Math.sqrt(d2), sewn: a.sewn, pin: a.pin }; }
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
        verts.push(boundary ? { x: boundary.x, y: boundary.y, b: true, sewn: boundary.sewn, pin: boundary.pin, i, j } : { x, y, b: false, i, j });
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
        Object.assign(q, { b: true, sewn: nb.sewn, pin: nb.pin });
      }
    }
    const named = {};
    for (const k in G.idx) { const q = nodes[G.idx[k]].p; named[k] = { x: Math.abs(q.x * cm), y: q.y * cm }; }
    return { verts, tris, edges, used, h, named, bounds: { minx, miny, maxx, maxy }, local: { cm, bd } };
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
    return { bend, stretch, thick, mat, fab };
  };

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
      const gp = g.garment.params || {};
      const nh = (gp.neck || 18) / 2, drop = gp.neckDrop || 0;
      const lift = t.block === 'top' && !t.o.bib && drop > 3.5 ? drop - 2.2 : 0;
      this.flat = [P.verts.map((q) => ({ x: q.x, y: q.y })), P.verts.map((q) => {
        if (!lift) return { x: q.x, y: q.y };
        const fx = Math.max(0, 1 - (q.x / (nh * 1.6)) ** 2);
        const fy = Math.max(0, 1 - Math.max(0, q.y - drop * 0.5) / 14);
        return { x: q.x, y: q.y - lift * fx * fy };
      })];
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
      this.ok = true;
    }
    get done() { return this.step >= Cloth.STEPS; }
    simulate(n = 1) {
      const p = this.pos, q = this.prev, dt = 1 / 60;
      for (let s = 0; s < n && this.step < Cloth.STEPS; s++, this.step++) {
        const sewing = this.step < Cloth.SEW;
        const gy = -981 * dt * dt * (sewing ? 0.15 : 1);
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
        }
      }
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
        if (this.collide(pt, this.off)) {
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
  /* ---------- the figure: a human, a display mannequin or a tailor's dress form ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const gs1 = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  function linenTexture(THREE, seams) {
    const W = 1024, H = 1024, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#ebe2cf'; x.fillRect(0, 0, W, H);
    // a fine plain weave
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < W; i += 2) { x.fillStyle = `rgba(120,100,70,${0.03 + rnd() * 0.05})`; x.fillRect(i, 0, 1, H); }
    for (let j = 0; j < H; j += 2) { x.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.06})`; x.fillRect(0, j, W, 1); }
    for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(110,90,60,${rnd() * 0.06})`; x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 10, 1); }
    if (seams) {
      // seams are vertical in this map: u = angle round the body (0 = the figure's left side, 0.25 = centre front)
      const us = [0, 0.25, 0.5, 0.75, 0.176, 0.324, 0.676, 0.824];
      for (const u of us) {
        const px = u * W;
        x.fillStyle = 'rgba(150,128,96,0.55)'; x.fillRect(px - 1.5, 0, 3, H);
        x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px + 1.5, 0, 1, H);
        if (u === 0) { x.fillStyle = 'rgba(150,128,96,0.55)'; x.fillRect(W - 1.5, 0, 3, H); }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  function bodyMaterial(THREE, m) {
    if (m.mode === 'human')
      return new THREE.MeshPhysicalMaterial({ color: m.skin, roughness: 0.6, sheen: 0.4, sheenRoughness: 0.55, sheenColor: new THREE.Color(BodyModel.shade(m.skin, 0.45)) });
    if (m.mode === 'mannequin') {
      const col = m.manColor || BodyModel.MANNEQUIN[0][1];
      return new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.16, metalness: col === '#c9ccd1' ? 0.55 : 0 });
    }
    return new THREE.MeshStandardMaterial({ color: '#ffffff', map: linenTexture(THREE, false), roughness: 0.96 });
  }

  /* the head, in units of its half-height (y), half-width (x) and half-depth (z). Eyes sit at y = 0.
     'abstract' is the smooth egg of a display mannequin; 'sculpted' has a face. */
  const HEADP = (() => {
    const P = BodyModel.pchip;
    const W = P([-1, -0.95, -0.85, -0.7, -0.55, -0.35, -0.1, 0.1, 0.4, 0.7, 0.9, 1], [0, 0.24, 0.43, 0.6, 0.76, 0.87, 0.96, 1, 0.97, 0.82, 0.5, 0]);
    const Df = P([-1, -0.92, -0.75, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 0.9, 1], [0, 0.6, 0.84, 0.88, 0.9, 0.88, 0.94, 0.92, 0.8, 0.45, 0]);
    const Db = P([-1, -0.8, -0.55, -0.3, 0, 0.3, 0.6, 0.85, 1], [0, 0.3, 0.46, 0.68, 0.95, 1.05, 0.95, 0.6, 0]);
    return { W, Df, Db };
  })();
  function faceRelief(x, y) {
    const ax = Math.abs(x);
    let dz = 0;
    dz += 0.04 * gs1(y - 0.2, 0.06) * gs1(x, 0.42); // brow ridge
    dz -= 0.07 * gs1(y - 0.01, 0.075) * gs1(ax - 0.38, 0.13); // eye sockets
    if (y < 0.16 && y > -0.4) {
      const t = Math.max(0, (0.12 - y) / 0.42);
      dz += (0.025 + 0.2 * t * t) * gs1(x, 0.06 + 0.07 * t) * (y < -0.3 ? gs1(y + 0.3, 0.035) : 1); // nose
    }
    dz += 0.05 * gs1(y + 0.31, 0.04) * gs1(ax - 0.13, 0.05); // nostril wings
    dz += 0.035 * gs1(y + 0.12, 0.1) * gs1(ax - 0.55, 0.14); // cheekbones
    const lip = gs1(y + 0.475, 0.024) * gs1(x, 0.16) + gs1(y + 0.555, 0.03) * gs1(x, 0.135);
    dz += 0.035 * lip;
    dz -= 0.02 * gs1(y + 0.51, 0.01) * gs1(x, 0.2); // the line of the mouth
    dz += 0.045 * gs1(y + 0.78, 0.08) * gs1(x, 0.22); // chin
    return { dz, lip };
  }
  /* point on the head surface for a direction (lon round from +x, y up), unit space */
  function headSurface(lon, y, style) {
    const c = Math.cos(lon), s2 = Math.sin(lon);
    const w = HEADP.W(y), d = s2 >= 0 ? HEADP.Df(y) : HEADP.Db(y);
    // the face is flatter than the back of the skull
    const n = s2 >= 0 && style !== 'abstract' ? 2.5 : 2;
    const k = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s2), n), 1 / n);
    let x = c * w * k, z = s2 * d * k, lip = 0;
    if (style !== 'abstract' && s2 > 0) {
      const f = faceRelief(x, y);
      z += f.dz * smooth(s2 * 1.6);
      lip = f.lip * smooth(s2 * 2);
    }
    return { x, y, z, lip };
  }
  function headGeometry(THREE, style) {
    const NL = 96, NY = 72, pos = [], col = [], idx = [];
    for (let j = 0; j <= NY; j++) {
      const y = -Math.cos((j / NY) * PI); // denser at the ends
      for (let i = 0; i < NL; i++) {
        const q = headSurface((i / NL) * PI * 2, y, style);
        pos.push(q.x, q.y, q.z);
        col.push(1 - 0.08 * q.lip, 1 - 0.3 * q.lip, 1 - 0.24 * q.lip);
      }
    }
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NL; i++) {
        const a = j * NL + i, b = j * NL + ((i + 1) % NL), c = a + NL, d = b + NL;
        idx.push(a, c, b, b, c, d);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function buildBodyMeshes(THREE, M, m) {
    const group = new THREE.Group();
    const mode = m.mode, form = mode === 'form';
    const mat = bodyMaterial(THREE, m);
    const loft = (rings, segs, closeBottom, closeTop, material = mat, uvs = null) => {
      const pos = [], idx = [], uv = [];
      rings.forEach((r, ri) => r.forEach((p, si) => { pos.push(p.x, p.y, p.z); if (uvs) uv.push(si / segs, ri / (rings.length - 1)); }));
      const R = rings.length;
      for (let i = 0; i < R - 1; i++)
        for (let q = 0; q < segs; q++) {
          const a = i * segs + q, b = i * segs + ((q + 1) % segs), c = (i + 1) * segs + q, d = (i + 1) * segs + ((q + 1) % segs);
          idx.push(a, b, c, b, d, c);
        }
      const cap = (ri, flip) => {
        const r = rings[ri];
        let cx = 0, cy = 0, cz = 0;
        r.forEach((p) => { cx += p.x; cy += p.y; cz += p.z; });
        const ci = pos.length / 3;
        pos.push(cx / segs, cy / segs, cz / segs);
        if (uvs) uv.push(0.5, ri ? 1 : 0);
        for (let q = 0; q < segs; q++) {
          const a = ri * segs + q, b = ri * segs + ((q + 1) % segs);
          flip ? idx.push(ci, a, b) : idx.push(ci, b, a);
        }
      };
      if (closeBottom) cap(0, true);
      if (closeTop) cap(R - 1, false);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, material);
    };
    const orient = (mesh, from, to) => {
      const d = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
      mesh.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      return d.length();
    };
    const capsule = (from, to, r, material = mat) => {
      const len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      const mm = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len), 6, 12), material);
      orient(mm, from, to);
      group.add(mm);
      return mm;
    };

    if (form) {
      /* ---- dress form: the same smooth body, no arms, cut at the thigh (or hip) and neck ---- */
      const men = m.preset === 'men';
      const legBottom = M.y.crotch - M.H * 0.12;
      const SF = BodyModel.surface(M, 0.85, { form: true, legs: !men, legBottom, torsoBottom: men ? M.y.hip - 6 : null });
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(SF.pos, 3));
      const uv = new Float32Array((SF.pos.length / 3) * 2);
      for (let i = 0; i < SF.pos.length / 3; i++) { uv[i * 2] = (SF.pos[i * 3] + SF.pos[i * 3 + 2] * 0.5) / 30; uv[i * 2 + 1] = SF.pos[i * 3 + 1] / 30; }
      fg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      fg.setIndex(new THREE.BufferAttribute(SF.idx, 1));
      fg.computeVertexNormals();
      const tex = linenTexture(THREE, false);
      tex.wrapT = THREE.RepeatWrapping;
      group.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.96 })));
      // piped seam lines: centre front and back, side seams, princess seams front and back
      const seamMat = new THREE.MeshStandardMaterial({ color: '#b5a383', roughness: 0.8 });
      const yLow = men ? M.y.hip - 5 : M.y.crotch + 5;
      const lines = [[PI / 2, M.y.neckBase - 1], [-PI / 2, M.y.neckBase - 1], [0, M.y.armpit - 1], [PI, M.y.armpit - 1], [0.47, M.y.shoulder - 0.5], [PI - 0.47, M.y.shoulder - 0.5], [-0.55, M.y.shoulder - 0.5], [-PI + 0.55, M.y.shoulder - 0.5]];
      for (const [th, yTop] of lines) {
        const pts = [];
        for (let yy = yLow; yy <= yTop; yy += 1.5) {
          const i = M.ringAt(yy), R = M.torsoR(i, th) + 0.08, cz = M.ring[i * 5 + 2];
          pts.push(new THREE.Vector3(Math.cos(th) * R, yy, cz + Math.sin(th) * R));
        }
        if (pts.length < 3) continue;
        group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.14, 6), seamMat));
      }
      buildFormExtras(THREE, group, M, m, loft, capsule);
      return group;
    }

    /* ---- one smooth skin for torso, neck, legs and arms ---- */
    const S1 = BodyModel.surface(M);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(S1.pos, 3));
    geo.setIndex(new THREE.BufferAttribute(S1.idx, 1));
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));
    for (const sd of [-1, 1]) group.add(footMesh(THREE, M, sd, mat, loft));
    for (const Ar of M.arms) handMesh(THREE, group, Ar, M, mat, capsule, loft);

    /* ---- head ---- */
    const style = mode === 'mannequin' ? m.manHead || 'abstract' : 'sculpted';
    const headMat = mat.clone();
    headMat.vertexColors = style !== 'abstract' && mode === 'human';
    const head = new THREE.Mesh(headGeometry(THREE, style), headMat);
    head.scale.set(M.head.rx, M.head.ry, M.head.rz);
    head.position.set(0, M.head.cy, M.head.cz);
    group.add(head);
    if (style !== 'abstract') {
      for (const sd of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
        ear.scale.set(M.head.rx * 0.1, M.head.ry * 0.25, M.head.rz * 0.17);
        ear.position.set(sd * M.head.rx * 0.93, M.head.cy - M.head.ry * 0.1, M.head.cz - M.head.rz * 0.12);
        ear.rotation.y = sd * 0.35;
        group.add(ear);
      }
      addFace(THREE, group, M, m);
    }
    if (mode === 'human') addHair(THREE, group, M, m);
    else if (m.wig && m.wig !== 'none') addHair(THREE, group, M, { ...m, hair: m.wig });
    if (mode === 'mannequin') mannequinStand(THREE, group, M);
    return group;
  }

  /* eyes, lashes and brows (painted on a mannequin) */
  function addFace(THREE, group, M, m) {
    const { rx, ry, rz, cy, cz } = M.head;
    const human = m.mode === 'human';
    const base = human ? m.skin : m.manColor || '#e4c09c';
    const white = new THREE.MeshStandardMaterial({ color: human ? '#f2eee8' : BodyModel.shade(base, 0.55), roughness: 0.2 });
    const iris = new THREE.MeshStandardMaterial({ color: human ? '#4a3426' : '#5a4636', roughness: 0.25 });
    const pupil = new THREE.MeshStandardMaterial({ color: '#0d0b0a', roughness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: human ? BodyModel.shade(m.hairColor, -0.2) : BodyModel.shade(base, -0.55), roughness: 0.7 });
    // world position of a point on the face, nudged out along the view direction
    const at = (xu, yu, out = 0) => {
      const lon = Math.atan2(1, xu * 1.15);
      let best = null;
      // find the surface point whose x matches xu (search the front half)
      for (let i = 0; i <= 60; i++) {
        const q = headSurface(0.05 + (i / 60) * (PI - 0.1), yu, 'sculpted');
        if (!best || Math.abs(q.x - xu) < Math.abs(best.x - xu)) best = q;
      }
      return new THREE.Vector3(best.x * rx, cy + yu * ry, cz + best.z * rz + out);
    };
    for (const sd of [-1, 1]) {
      const ex = sd * 0.38, ey = 0.0;
      const c = at(ex, ey, 0.05);
      const yaw = sd * 0.32;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), white);
      eye.scale.set(rx * 0.16, ry * 0.05, 0.35);
      eye.position.copy(c);
      eye.rotation.y = yaw;
      group.add(eye);
      const ir = new THREE.Mesh(new THREE.CircleGeometry(ry * 0.046, 24), iris);
      ir.position.copy(c).add(new THREE.Vector3(Math.sin(yaw) * 0.36, 0, Math.cos(yaw) * 0.36));
      ir.rotation.y = yaw;
      group.add(ir);
      const pu = new THREE.Mesh(new THREE.CircleGeometry(ry * 0.02, 16), pupil);
      pu.position.copy(ir.position).add(new THREE.Vector3(Math.sin(yaw) * 0.02, 0, Math.cos(yaw) * 0.02));
      pu.rotation.y = yaw;
      group.add(pu);
      // upper lash line
      const lash = new THREE.Mesh(new THREE.TorusGeometry(rx * 0.16, 0.09, 6, 24, PI * 0.9), dark);
      lash.scale.set(1, 0.42, 1);
      lash.position.copy(c).add(new THREE.Vector3(0, -ry * 0.004, 0));
      lash.rotation.set(0, yaw, PI * 0.05);
      group.add(lash);
      // brow: a soft dash following the brow ridge, outer end a little lower
      const bc = at(sd * 0.42, 0.2, 0.1);
      const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), dark);
      brow.scale.set(rx * 0.2, human ? 0.32 : 0.2, 0.3);
      brow.position.copy(bc);
      brow.rotation.set(0, yaw, -sd * 0.13);
      group.add(brow);
    }
  }

  function footMesh(THREE, M, sd, mat, loft) {
    const L = M.legAt(M.y.ankle * 0.5);
    const FL = M.H * 0.152;
    const keys = [
      [0, 0.1, 0.13], [0.08, 0.135, 0.22], [0.25, 0.15, 0.27], [0.45, 0.17, 0.2], [0.65, 0.19, 0.12], [0.82, 0.18, 0.08], [0.94, 0.13, 0.055], [1, 0.05, 0.03],
    ];
    const z0 = L.cz - FL * 0.24, segs = 28, rings = [];
    const turn = sd * 0.12; // toes turned out a little
    for (const [t, hw, ht] of keys) {
      const zc = z0 + t * FL, ring = [];
      const xOff = sd * FL * 0.02 * t;
      for (let q = 0; q < segs; q++) {
        const th = (q / segs) * PI * 2;
        const c = Math.cos(th), s2 = Math.sin(th);
        const yy = s2 > 0 ? s2 * ht * FL : s2 * 0.025 * FL;
        const x = c * hw * FL + xOff;
        // turn about the ankle
        const dz = zc - L.cz;
        ring.push({ x: sd * L.cx + x * Math.cos(turn) + dz * Math.sin(turn), y: Math.max(0.15, yy + 0.025 * FL), z: L.cz + dz * Math.cos(turn) - x * Math.sin(turn) });
      }
      rings.push(ring);
    }
    return loft(rings, segs, true, true, mat);
  }

  function handMesh(THREE, group, Ar, M, mat, capsule, loft) {
    const hd = Ar.hand, HL = Math.hypot(hd.b.x - hd.a.x, hd.b.y - hd.a.y);
    const ax = (hd.b.x - hd.a.x) / HL, ay = (hd.b.y - hd.a.y) / HL;
    const ux = -ay * Ar.side, uy = ax * Ar.side; // outwards; the palm faces the other way (towards the thigh)
    const P = (t, z, u = 0) => ({ x: hd.a.x + ax * t * HL + ux * u, y: hd.a.y + ay * t * HL + uy * u, z });
    // palm
    const keys = [[0, 0.17, 0.115], [0.12, 0.2, 0.12], [0.3, 0.25, 0.11], [0.47, 0.25, 0.09]];
    const rings = keys.map(([t, w, th]) => {
      const r = [];
      for (let q = 0; q < 24; q++) {
        const a = (q / 24) * PI * 2;
        const c = P(t, Math.sin(a) * w * HL, Math.cos(a) * th * HL - 0.01 * HL);
        r.push(c);
      }
      return r;
    });
    group.add(loft(rings, 24, false, true, mat));
    // fingers, curling slightly towards the palm
    const fingers = [[0.165, 0.42, 0.052], [0.055, 0.46, 0.053], [-0.055, 0.43, 0.05], [-0.16, 0.34, 0.045]];
    for (const [zf, len, r] of fingers) {
      const a = P(0.45, zf * HL), mid = P(0.45 + len * 0.55, zf * HL, -0.035 * HL), tip = P(0.45 + len * 0.95, zf * HL * 0.96, -0.1 * HL);
      capsule(a, mid, r * HL);
      capsule(mid, tip, r * HL * 0.9);
    }
    // thumb, along the front of the hand
    const t0 = P(0.1, 0.17 * HL, -0.03 * HL), t1 = P(0.33, 0.3 * HL, -0.07 * HL), t2 = P(0.5, 0.33 * HL, -0.1 * HL);
    capsule(t0, t1, 0.068 * HL);
    capsule(t1, t2, 0.058 * HL);
  }

  function mannequinStand(THREE, group, M) {
    const metal = new THREE.MeshPhysicalMaterial({ color: '#b9bcc0', metalness: 0.9, roughness: 0.25 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#dfe7e6', roughness: 0.08, transmission: 0.6, transparent: true, opacity: 0.55, thickness: 1 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(M.H * 0.27, 0.9, M.H * 0.2), glass);
    plate.position.set(0, 0.45, M.H * 0.02);
    group.add(plate);
    const L = M.legAt(M.y.calf);
    const a = new THREE.Vector3(L.cx * 0.6, 0.9, L.cz - L.r * L.d - 7), b = new THREE.Vector3(L.cx, M.y.calf - 4, L.cz - L.r * L.d * 0.8);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, a.distanceTo(b), 12), metal);
    rod.position.copy(a.clone().add(b).multiplyScalar(0.5));
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    group.add(rod);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 2.5, 16), metal);
    foot.position.set(a.x, 1.6, a.z);
    group.add(foot);
  }

  /* dress form: shoulder caps, waist tape, thigh-length legs (women), neck cap and stand */
  function buildFormExtras(THREE, group, M, m, loft, capsule) {
    const linen = new THREE.MeshStandardMaterial({ color: '#ffffff', map: linenTexture(THREE, false), roughness: 0.96 });
    const black = new THREE.MeshStandardMaterial({ color: '#1f1d1c', roughness: 0.35, metalness: 0.35 });
    const steel = new THREE.MeshPhysicalMaterial({ color: '#c8cbcf', metalness: 0.95, roughness: 0.22 });
    const tape = new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.6, side: THREE.DoubleSide });
    // waist tape
    const band = [];
    for (const dyy of [-0.8, 0.8]) {
      const yy = M.y.waist + dyy, i = M.ringAt(yy), cz = M.ring[i * 5 + 2], r = [];
      for (let q = 0; q < 64; q++) { const th = (q / 64) * PI * 2, R = M.torsoR(i, th) + 0.3; r.push({ x: Math.cos(th) * R, y: yy, z: cz + Math.sin(th) * R }); }
      band.push(r);
    }
    group.add(loft(band, 64, false, false, tape));
    // neck cap
    const nk = M.neck, top = M.y.neckBase + 4.5;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(nk.r * 1.02, nk.r * 1.02, 1.6, 32), steel);
    disc.position.set(0, top + 0.8, nk.cz);
    group.add(disc);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 14), steel);
    knob.position.set(0, top + 3.4, nk.cz);
    group.add(knob);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 12), steel);
    stem.position.set(0, top + 2, nk.cz);
    group.add(stem);
    const bottom = m.preset === 'men' ? M.y.hip - 6 : M.y.crotch - M.H * 0.12;
    // stand
    const poleTop = m.preset === 'men' ? bottom + 2 : M.y.crotch, poleH = poleTop - 3;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, poleH, 18), black);
    pole.position.set(0, 3 + poleH / 2, 0);
    group.add(pole);
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5, 18), black);
    clamp.position.set(0, poleTop - 20, 0);
    group.add(clamp);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4, 10), steel);
    screw.rotation.z = PI / 2;
    screw.position.set(3.5, poleTop - 20, 0);
    group.add(screw);
    if (m.preset === 'men') {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * PI * 2 + PI / 4;
        const end = { x: Math.cos(a) * 30, y: 5, z: Math.sin(a) * 30 };
        capsule({ x: 0, y: 7, z: 0 }, end, 1.5, black);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.8, 18), black);
        wheel.rotation.x = PI / 2;
        wheel.rotation.y = a;
        wheel.position.set(end.x, 2.4, end.z);
        group.add(wheel);
      }
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 2.6, 48), black);
      base.position.set(0, 1.3, 0);
      group.add(base);
    }
  }

  function addHair(THREE, group, M, m) {
    if (!m.hair || m.hair === 'none') return;
    const mat = new THREE.MeshStandardMaterial({ color: m.hairColor, roughness: 0.7, side: THREE.DoubleSide });
    const { rx, ry, rz, cy, cz } = M.head;
    const style = m.mode === 'mannequin' ? m.manHead || 'abstract' : 'sculpted';
    /* a shell that follows the head from the hairline (yf front, ys sides, yb back) to the crown */
    const shell = (yf, ys, yb, off, top = 0, flare = 0, bumps = 0) => {
      const NL = 96, NT = 30, pos = [], idx = [];
      for (let j = 0; j <= NT; j++)
        for (let i = 0; i < NL; i++) {
          const lon = (i / NL) * PI * 2, sn = Math.sin(lon);
          const yMin = Math.max(0, sn) * yf + Math.max(0, -sn) * yb + (1 - Math.abs(sn)) * ys;
          const t = j / NT, y = yMin + (0.999 - yMin) * (1 - (1 - t) * (1 - t));
          const q = headSurface(lon, y, style);
          const px = q.x * rx, py = y * ry, pz = q.z * rz, L = Math.hypot(px, py, pz) || 1;
          let o = off + top * smooth((y + 0.2) / 1.2) + flare * smooth((yMin + 0.25 - y) / 0.5);
          if (bumps) o += bumps * (0.5 + 0.5 * Math.sin(lon * 9 + y * 11) * Math.sin(lon * 5 - y * 13));
          const k = 1 + o / L;
          pos.push(px * k, cy + py * k, cz + pz * k);
        }
      for (let j = 0; j < NT; j++)
        for (let i = 0; i < NL; i++) {
          const a = j * NL + i, b = j * NL + ((i + 1) % NL);
          idx.push(a, b, a + NL, b, b + NL, a + NL);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mm = new THREE.Mesh(geo, mat);
      group.add(mm);
      return mm;
    };
    /* hair hanging down the back, from the nape to (drop) cm below the chin */
    const curtain = (drop, width) => {
      const NA = 40, NY = 24, pos = [], idx = [];
      const y0 = cy - ry * 0.2, y1 = M.y.chin - drop;
      for (let j = 0; j <= NY; j++) {
        const t = j / NY, yy = lerp(y0, y1, t);
        const R = lerp(rx * 1.05, width, smooth(t * 1.6));
        const zc = cz - rz * 0.1 - t * 2.5;
        for (let i = 0; i <= NA; i++) {
          const a = PI + 0.25 + (i / NA) * (PI - 0.5); // round the back
          pos.push(Math.cos(a) * R, yy, zc + Math.sin(a) * R * lerp(rz / rx, 0.75, t));
        }
      }
      for (let j = 0; j < NY; j++)
        for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i; idx.push(a, a + 1, a + NA + 1, a + 1, a + NA + 2, a + NA + 1); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, mat));
    };
    const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
      b.position.set(x, y, z);
      b.scale.set(sx, sy, sz);
      group.add(b);
      return b;
    };
    switch (m.hair) {
      case 'crop': shell(0.48, 0.12, -0.38, 0.3); break;
      case 'short': shell(0.44, 0.08, -0.42, 0.7, 1.0); break;
      case 'bob': shell(0.42, -0.62, -0.72, 0.9, 0.8, 1.2); break;
      case 'long':
        shell(0.44, -0.4, -0.6, 0.8, 0.8, 0.6);
        curtain(M.H * 0.14, M.neck.r + 7);
        break;
      case 'ponytail': {
        shell(0.46, 0.02, -0.5, 0.45, 0.3);
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(ry * 0.16, ry * 0.05, ry * 1.9, 20), mat);
        tail.position.set(0, cy - ry * 0.45, cz - rz * 1.2);
        tail.rotation.x = -0.3;
        group.add(tail);
        ball(ry * 0.17, 0, cy + ry * 0.35, cz - rz * 1.0);
        break;
      }
      case 'bun':
        shell(0.46, 0.02, -0.5, 0.45, 0.3);
        ball(ry * 0.36, 0, cy + ry * 0.5, cz - rz * 0.85, 1, 0.9, 0.9);
        break;
      case 'curly': shell(0.4, -0.3, -0.65, 2.6, 2.4, 0.8, 1.2); break;
      case 'braids':
        shell(0.46, 0.0, -0.5, 0.4, 0.3);
        for (const sd of [-1, 1])
          for (let k = 0; k < 11; k++) ball(ry * (0.12 - k * 0.004), sd * rx * 0.55, cy - ry * 0.55 - k * ry * 0.19, cz - rz * 0.75 + k * 0.4, 1, 1.25, 1);
        break;
    }
  }

  /* raster texture of the garment flat: details on the front, plain body on the back */
  async function panelTexture(THREE, g, P, front) {
    const cm = P.local.cm;
    const bx = P.bounds.minx / cm, by = P.bounds.miny / cm, bw = (P.bounds.maxx - P.bounds.minx) / cm, bh = (P.bounds.maxy - P.bounds.miny) / cm;
    const pxPerCm = Math.min(14, 2048 / ((P.bounds.maxx - P.bounds.minx) || 1), 2048 / ((P.bounds.maxy - P.bounds.miny) || 1));
    const W = Math.max(64, Math.round((P.bounds.maxx - P.bounds.minx) * pxPerCm)), H = Math.max(64, Math.round((P.bounds.maxy - P.bounds.miny) * pxPerCm));
    const kids = front ? g.children : [P.local.bd];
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

  /* ================= the fitting room dialog ================= */
  Fit.settings = () => {
    if (!S.doc.fit) S.doc.fit = BodyModel.defaults('women', 'M');
    const d = BodyModel.defaults(S.doc.fit.preset || 'women', S.doc.fit.size || 'M');
    for (const k in d) if (S.doc.fit[k] === undefined) S.doc.fit[k] = d[k];
    return S.doc.fit;
  };
  const garmentsOnPage = () => App.page().objects.filter((o) => o.type === 'group' && o.garment && Templates.get(o.garment.tpl));

  function bodyControls(m, opts = {}) {
    const u = S.doc.units || 'cm';
    const cmv = (v) => Templates.toUnits(v, u);
    return `
      ${opts.mode !== false ? `<div class="seg full">${[['human', 'Human'], ['mannequin', 'Mannequin'], ['form', 'Dress form']].map(([k, n]) => `<button data-bm="${k}" class="${m.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
      <div class="row"><select data-bp="preset">${Object.entries(BodyModel.PRESETS).map(([k, p]) => `<option value="${k}" ${m.preset === k ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
        ${m.preset !== 'child' ? `<select data-bp="size">${Templates.SIZES.map((z) => `<option ${z === m.size ? 'selected' : ''}>${z}</option>`).join('')}</select>` : ''}</div>
      <details class="bm" ${opts.open ? 'open' : ''}><summary>Body measurements (${u})</summary>
        <div class="bmgrid">${BodyModel.FIELDS.map(([k, n]) => `<label>${n}<input type="number" step="${u === 'in' ? 0.25 : 0.5}" data-bf="${k}" value="${cmv(m[k])}"></label>`).join('')}
        <label>Bust shape<input type="range" min="0" max="1.4" step="0.05" data-bf="bustShape" value="${m.bustShape}"></label>
        <label>Arms (°)<input type="range" min="8" max="50" step="1" data-bf="arms" value="${m.arms}"></label></div></details>
      ${m.mode === 'mannequin' && opts.mode !== false ? `<p class="muted mini-h">Finish</p><div class="swatches skin">${BodyModel.MANNEQUIN.map(([n, c]) => `<button class="sw${c === m.manColor ? ' on' : ''}" style="background:${c}" title="${n}" data-bman="${c}"></button>`).join('')}</div>
      <div class="seg full">${[['abstract', 'Abstract head'], ['sculpted', 'Sculpted face']].map(([k, n]) => `<button data-bhead="${k}" class="${(m.manHead || 'abstract') === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="row"><label>Wig <select data-bp="wig">${BodyModel.HAIR.map(([k, n]) => `<option value="${k}" ${(m.wig || 'none') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      ${m.wig && m.wig !== 'none' ? `<div class="swatches skin">${BodyModel.HAIR_COLORS.map((c) => `<button class="sw${c === m.hairColor ? ' on' : ''}" style="background:${c}" data-bhair="${c}"></button>`).join('')}</div>` : ''}` : ''}
      ${m.mode === 'human' || opts.mode === false ? `<p class="muted mini-h">Skin</p><div class="swatches skin">${BodyModel.SKIN.map((c) => `<button class="sw${c === m.skin ? ' on' : ''}" style="background:${c}" data-bskin="${c}"></button>`).join('')}<label class="sw" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"><input type="color" data-bf="skin" value="${m.skin}"></label></div>
      <div class="row"><label>Hair <select data-bp="hair">${BodyModel.HAIR.map(([k, n]) => `<option value="${k}" ${m.hair === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="swatches skin">${BodyModel.HAIR_COLORS.map((c) => `<button class="sw${c === m.hairColor ? ' on' : ''}" style="background:${c}" data-bhair="${c}"></button>`).join('')}</div>` : ''}`;
  }
  /* returns true if the body shape changed (vs. only looks) */
  function handleBodyInput(m, t, commit) {
    const u = S.doc.units || 'cm';
    if (t.dataset.bp === 'preset' && commit) { const keep = { mode: m.mode }; Object.assign(m, BodyModel.defaults(t.value, m.size || 'M'), keep); return 'shape'; }
    if (t.dataset.bp === 'size' && commit) { const keep = { mode: m.mode, skin: m.skin, hair: m.hair, hairColor: m.hairColor, arms: m.arms, fashion: m.fashion }; Object.assign(m, BodyModel.defaults(m.preset, t.value), keep); return 'shape'; }
    if (t.dataset.bp === 'hair' && commit) { m.hair = t.value; return 'look'; }
    if (t.dataset.bp === 'wig' && commit) { m.wig = t.value; return 'look'; }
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
    if (b.dataset.bm) { m.mode = b.dataset.bm; return 'shape'; }
    if (b.dataset.bskin) { m.skin = b.dataset.bskin; return 'look'; }
    if (b.dataset.bman) { m.manColor = b.dataset.bman; return 'look'; }
    if (b.dataset.bhead) { m.manHead = b.dataset.bhead; return 'look'; }
    if (b.dataset.bhair) { m.hairColor = b.dataset.bhair; return 'look'; }
    return null;
  }

  Fit.open = async (focusId) => {
    if (!window.THREE) return UI.toast('3D is not available in this window.');
    const THREE = window.THREE;
    const m = Fit.settings();
    let gs = garmentsOnPage();
    const sel = new Set();
    const picked = focusId ? App.garmentOf(focusId) : null;
    if (picked) sel.add(picked.id);
    else App.selObjs().forEach((o) => { const g = App.garmentOf(o.id); if (g) sel.add(g.id); });
    if (!sel.size) gs.slice(0, 2).forEach((g) => sel.add(g.id));
    const st = { fitmap: false, spin: false, sims: [], building: 0, active: picked ? picked.id : [...sel][0] || null, handles: [], drag: null, settled: false };
    let renderer, scene, camera, controls, bodyGroup, clothGroup, handleGroup, raf, M, floor, shadow, sideEl;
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
        <div class="row"><select class="full" data-emat><option value="">No material</option>${cats.map((c) => `<optgroup label="${c}">${Fabrics.materials.filter((x) => x.cat === c).map((x) => `<option value="${x.id}" ${x.id === matId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="row"><input type="color" data-ecol value="${col}"><span class="muted">${esc(Fabrics.colorName(col))}</span></div>
        <div class="row wrap"><button class="mini" data-eundo title="Undo (⌘Z)" ${App.canUndo() ? '' : 'disabled'}>Undo</button><button class="mini" data-eredo title="Redo (⇧⌘Z)" ${App.canRedo() ? '' : 'disabled'}>Redo</button><button class="mini" data-ereset title="Back to the standard ${esc(G.size)} measurements">Reset</button></div>
        <p class="muted fit-note">Changes are made to your design: the flat on the page redraws to match. Drag the pink handles on the figure to change length, sleeves and width.</p>`;
    }
    function refreshSide() {
      if (!sideEl) return;
      const open = sideEl.querySelector('details.bm') && sideEl.querySelector('details.bm').open;
      const scroll = sideEl.scrollTop;
      sideEl.innerHTML = side();
      if (open) sideEl.querySelector('details.bm').open = true;
      sideEl.scrollTop = scroll;
      report();
    }
    /* after any change to the design: record it (undo), redraw the page, re-drape */
    const redrape = A.debounce(() => rebuild(true), 350);
    function designChanged() {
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

    /* ---- handles on the figure ---- */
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
    function bindStage() {
      const cv = renderer.domElement;
      let down = null;
      cv.addEventListener('pointerdown', (e) => {
        down = { x: e.clientX, y: e.clientY };
        const h = e.button === 0 && hitHandle(e);
        if (!h) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        controls.enabled = false;
        cv.setPointerCapture(e.pointerId);
        const s0 = screenOf(h.home), s1 = screenOf(h.home.clone().addScaledVector(h.axis, 10));
        st.drag = { h, x: e.clientX, y: e.clientY, dir: { x: (s1.x - s0.x) / 10, y: (s1.y - s0.y) / 10 }, d: 0 };
      }, true);
      cv.addEventListener('pointermove', (e) => {
        const D = st.drag;
        if (!D) { cv.style.cursor = hitHandle(e) ? 'grab' : ''; return; }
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
        const hit = rc.intersectObjects(clothGroup.children, false)[0];
        if (!hit || !hit.object.userData.gid) return;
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

    const side = () => `
      <section><h5>Figure</h5>${bodyControls(m)}</section>
      <section><h5>Wear</h5>${gs.length ? gs.map((g) => `<label class="chk wear"><input type="checkbox" data-wear="${g.id}" ${sel.has(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('') : '<p class="muted">No garments on this page yet. Add one from the Library, choose its material, then come back.</p>'}
</section>
      <section><h5>Edit garment</h5><div id="fitEdit">${editPanel()}</div></section>
      <section><h5>Fit</h5><div id="fitReport"></div></section>
      <section><h5>View</h5>
        <div class="row wrap"><button class="mini" data-view="front">Front</button><button class="mini" data-view="three">¾</button><button class="mini" data-view="side">Side</button><button class="mini" data-view="back">Back</button></div>
        <div class="row wrap"><label class="chk"><input type="checkbox" data-opt="spin"> Turntable</label><label class="chk"><input type="checkbox" data-opt="fitmap"> Fit map</label></div>
        <p class="muted" id="fitLegend" hidden><span class="fm loose"></span> loose <span class="fm ok"></span> relaxed <span class="fm snug"></span> snug <span class="fm tight"></span> tight</p></section>
      <section><h5>Use it</h5><div class="row wrap"><button class="mini accent" data-act="redrape">Drape again</button><button class="mini" data-act="snap">Add image to page</button><button class="mini" data-act="croquis">Add 2D figure to page</button><button class="mini" data-act="png">Download image</button></div></section>`;

    const body = `<div class="fit3d-wrap"><aside class="fit-side" id="fitSide">${side()}</aside><div class="fit-stage"><div id="fitCanvas"></div><div class="fit-status" id="fitStatus">Building…</div><div class="fit-tip" id="fitTip" hidden></div><p class="fit-hint">Click a garment to edit it · drag the pink handles to change it · drag elsewhere to turn · scroll to zoom</p></div></div>`;

    UI._onModal = (w) => {
      UI._onModal = null;
      const host = $('#fitCanvas', w);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      host.appendChild(renderer.domElement);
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
      // floor with a soft contact shadow
      const fc = document.createElement('canvas');
      fc.width = fc.height = 256;
      const fx = fc.getContext('2d');
      const grd = fx.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, 'rgba(0,0,0,0.38)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      fx.fillStyle = grd; fx.fillRect(0, 0, 256, 256);
      shadow = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false }));
      shadow.rotation.x = -PI / 2;
      shadow.position.y = 0.2;
      scene.add(shadow);
      floor = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: '#cfc9c1', roughness: 1 }));
      floor.rotation.x = -PI / 2;
      scene.add(floor);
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
      st.cleanup = () => { ro.disconnect(); cancelAnimationFrame(raf); renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((mm) => { if (mm.map) mm.map.dispose(); mm.dispose(); }); }); };
      rebuild(true);
      setView('three');
      loop();
      bindSide(w);
      bindStage();
      // read-only peek used by automated checks
      Fit._live = { handles: () => { const r = renderer.domElement.getBoundingClientRect(); return st.handles.map((h) => { const p = screenOf(h.home); return { label: h.label, value: h.value, x: r.left + p.x, y: r.top + p.y }; }); }, active: () => st.active, settled: () => st.settled, look: (y, d, a = 0) => { controls.target.set(0, y, 0); camera.position.set(Math.sin(a) * d, y, Math.cos(a) * d); controls.update(); } };
      const keys = (e) => {
        if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        e.preventDefault(); e.stopPropagation();
        historyMove(e.shiftKey ? 1 : -1);
      };
      document.addEventListener('keydown', keys, true);
      const c0 = st.cleanup;
      st.cleanup = () => { document.removeEventListener('keydown', keys, true); c0(); };
    };

    const status = (t) => { const s = document.getElementById('fitStatus'); if (s) { s.textContent = t; s.hidden = !t; } };

    function setView(v) {
      const H = m.height;
      const tgt = new THREE.Vector3(0, H * 0.53, 0);
      const d = H * 3.1;
      const a = { front: 0, three: 0.6, side: PI / 2, back: PI }[v] ?? 0;
      camera.position.set(Math.sin(a) * d, H * 0.62, Math.cos(a) * d);
      controls.target.copy(tgt);
      controls.update();
    }

    async function rebuild(shape) {
      const token = ++st.building;
      gs = garmentsOnPage();
      hideHandles();
      M = BodyModel.build(m);
      if (bodyGroup) { scene.remove(bodyGroup); bodyGroup.traverse((o) => o.geometry && o.geometry.dispose()); }
      bodyGroup = buildBodyMeshes(THREE, M, m);
      scene.add(bodyGroup);
      if (!shape && st.sims.length) return;
      if (clothGroup) { scene.remove(clothGroup); clothGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
      clothGroup = new THREE.Group();
      scene.add(clothGroup);
      st.sims = [];
      const collide = BodyModel.collider(M, { arms: m.mode !== 'form', legs: m.mode !== 'form', head: m.mode !== 'form' });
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
        st.sims.push({ cloth, meshes });
        pushPositions({ cloth, meshes });
      }
      report();
      if (wear.length) status('Sewing…');
    }

    function pushPositions(sim) {
      const { cloth, meshes } = sim;
      const nv = cloth.nv;
      const strain = st.fitmap ? cloth.strain() : null;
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
            const c = fitColor(r);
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
    }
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
        if (!sim.cloth.done) {
          sim.cloth.simulate(2);
          pushPositions(sim);
          running = true;
        }
      }
      if (st.sims.length) {
        const first = st.sims[0].cloth;
        if (running) status(first.step < Fit.Cloth.SEW ? 'Sewing…' : 'Draping…');
        else if (document.getElementById('fitStatus') && !document.getElementById('fitStatus').hidden) status('');
        if (!running && !st.settled && !st.drag) placeHandles();
      }
      for (const h of st.handles) { const k = camera.position.distanceTo(h.mesh.position) * 0.0045; h.mesh.scale.setScalar(k); h.ring.scale.setScalar(k); }
      controls.autoRotate = st.spin;
      controls.autoRotateSpeed = 2.2;
      controls.update();
      renderer.render(scene, camera);
    }

    function snapshot() {
      floor.visible = false;
      shadow.visible = false;
      handleGroup.visible = false;
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      const c = renderer.domElement;
      // crop to the figure
      const t = document.createElement('canvas');
      t.width = c.width; t.height = c.height;
      const tx = t.getContext('2d');
      tx.drawImage(c, 0, 0);
      floor.visible = true;
      shadow.visible = true;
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
        if (g && t.dataset.emat != null) { if (commit) { setMaterial(g, t.value); designChanged(); } return; }
        if (g && t.dataset.ecol != null) { if (commit) { setMaterial(g, Fit.behaviour(g, S.doc).mat ? Fit.behaviour(g, S.doc).mat.id : '', t.value); designChanged(); } return; }
        if (t.dataset.opt) { st[t.dataset.opt] = t.checked; if (t.dataset.opt === 'fitmap') { st.sims.forEach(pushPositions); $('#fitLegend', w).hidden = !t.checked; } return; }
        const r = handleBodyInput(m, t, commit);
        if (!r) return;
        S.dirty = true;
        if (commit) refreshSide();
        reb(r === 'shape');
      };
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
        if (b.dataset.eundo != null) return historyMove(-1);
        if (b.dataset.eredo != null) return historyMove(1);
        const r = handleBodyClick(m, b);
        if (r) { S.dirty = true; refreshSide(); return rebuild(r === 'shape'); }
        if (b.dataset.view) return setView(b.dataset.view);
        if (b.dataset.act === 'redrape') return rebuild(true);
        if (b.dataset.act === 'snap') {
          const url = snapshot();
          await App.placeImage(url);
          const o = App.selObjs()[0];
          if (o) { o.name = '3D fitting — ' + BodyModel.PRESETS[m.preset].label; App.commit(); }
          return UI.toast('Added the 3D view to the page.');
        }
        if (b.dataset.act === 'png') {
          const url = snapshot();
          const blob = await (await fetch(url)).blob();
          const res = await Store.save({ name: `${A.safeName(S.doc.name)} - 3D fitting.png`, data: blob, ext: 'png' });
          if (res && res.ok) UI.toast('Image saved');
          return;
        }
        if (b.dataset.act === 'croquis') { Fit.addCroquis(m); return UI.toast('Added a 2D figure with these measurements to the page.'); }
      });
    }

    await UI.modal('3D fitting room', body, [], 'xl fit3d');
    st.building++;
    if (st.cleanup) st.cleanup();
    App.commit();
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
