/* Atelier — make a garment from a hand-drawn outline.
   The outline (front view, drawn with the pen, brush or any closed shape) is matched to the landmarks of
   a base pattern of the chosen kind (neck point, sleeve ends, underarm, hem corners, waist, crotch…).
   The base pattern's outline is then bent onto the drawing exactly, so the drawn garment gets real
   measurements, every size, the 3D viewer and reshaping, like any garment from the library. */
(() => {
  'use strict';
  const F = (window.Freeform = {});
  const M = A.M;

  /* kind of garment → base pattern, and the width used to set its real size */
  F.TYPES = [
    ['top', 'Top with sleeves', 'tshirt', 'chest'],
    ['tank', 'Sleeveless top', 'tank', 'chest'],
    ['dress', 'Dress with sleeves', 'teedress', 'chest'],
    ['sdress', 'Sleeveless dress', 'shiftdress', 'chest'],
    ['coat', 'Jacket or coat', 'overcoat', 'chest'],
    ['skirt', 'Skirt', 'aline-skirt', 'waist'],
    ['trousers', 'Trousers or shorts', 'trousers', 'waist'],
    ['jumpsuit', 'Jumpsuit', 'jumpsuit', 'chest'],
  ];
  const WIDTH_AT = { chest: 'UA', waist: 'WT' };

  /* ---------- geometry of the drawing ---------- */
  function sampleWorld(o) {
    const W = App.worldOf(o.id);
    const nodes = o.nodes.map((n) => ({ p: M.apply(W, n), hi: n.hi && M.apply(W, n.hi), ho: n.ho && M.apply(W, n.ho) }));
    const pts = [];
    const N = nodes.length;
    for (let k = 0; k < N; k++) {
      const a = nodes[k], b = nodes[(k + 1) % N];
      const ctl = [a.p, a.ho || a.p, b.hi || b.p, b.p];
      for (let s = 0; s < 24; s++) pts.push(A.bez(ctl, s / 24));
    }
    return pts;
  }
  /* any closed shape on the page as a polygon in page coordinates */
  F.worldPolygon = (o) => {
    const W = App.worldOf(o.id);
    if (o.type === 'path') return sampleWorld(o);
    if (o.type === 'ellipse') return Array.from({ length: 72 }, (_, i) => M.apply(W, { x: o.cx + o.rx * Math.cos((i / 72) * Math.PI * 2), y: o.cy + o.ry * Math.sin((i / 72) * Math.PI * 2) }));
    if (o.type === 'rect') return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => M.apply(W, { x: o.x + o.w * a, y: o.y + o.h * b }));
    return null;
  };
  const arcLen = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)); return L; };
  function resample(pts, K) {
    const L = arcLen(pts), tot = L[L.length - 1] || 1, out = [];
    let j = 0;
    for (let k = 0; k < K; k++) {
      const s = (k / (K - 1)) * tot;
      while (j < L.length - 2 && L[j + 1] < s) j++;
      const t = (s - L[j]) / (L[j + 1] - L[j] || 1);
      out.push({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * t, y: pts[j].y + (pts[j + 1].y - pts[j].y) * t });
    }
    return out;
  }
  /* where the closed polygon crosses the vertical line x = ax: [{i, t, y}] (edge i from pts[i] to pts[i+1]) */
  function crossings(pts, ax) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a.x - ax) * (b.x - ax) < 0 || (a.x === ax && b.x !== ax)) {
        const t = (ax - a.x) / (b.x - a.x);
        out.push({ i, t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  }
  /* the outline split at the centre line into a right and a left half, each from top centre to bottom centre */
  function halves(pts, ax) {
    const cr = crossings(pts, ax);
    if (cr.length < 2) return null;
    const top = cr.reduce((m, c) => (c.y < m.y ? c : m)), bot = cr.reduce((m, c) => (c.y > m.y ? c : m));
    const P = (c) => ({ x: ax, y: c.y });
    const walk = (from, to, dir) => {
      const out = [P(from)], n = pts.length;
      let i = dir > 0 ? (from.i + 1) % n : from.i;
      for (let guard = 0; guard <= n; guard++) {
        out.push(pts[i]);
        if (i === (dir > 0 ? to.i : (to.i + 1) % n)) break;
        i = (i + dir + n) % n;
      }
      out.push(P(to));
      return out;
    };
    const a = walk(top, bot, 1), b = walk(top, bot, -1);
    const mean = (h) => h.reduce((s, q) => s + q.x, 0) / h.length;
    return mean(a) >= mean(b) ? { right: a, left: b, topY: top.y, botY: bot.y } : { right: b, left: a, topY: top.y, botY: bot.y };
  }

  /* ---------- landmarks ---------- */
  const K = 400;
  function turning(H) {
    const w = 6, tu = new Float32Array(H.length);
    for (let i = w; i < H.length - w; i++) {
      const d1 = { x: H[i].x - H[i - w].x, y: H[i].y - H[i - w].y }, d2 = { x: H[i + w].x - H[i].x, y: H[i + w].y - H[i].y };
      tu[i] = Math.atan2(d1.x * d2.y - d1.y * d2.x, d1.x * d2.x + d1.y * d2.y); // > 0 outer corner, < 0 inner corner
    }
    return tu;
  }
  /* find landmark positions (0..1 along the half) for the base pattern's named points; null = place by length */
  function detect(H, names) {
    const tu = turning(H), n = H.length;
    const ix = (s) => Math.max(0, Math.min(n - 1, Math.round(s * (n - 1))));
    const argBy = (s0, s1, f) => { let b = -1, bv = -Infinity; for (let i = ix(s0); i <= ix(s1); i++) { const v = f(i); if (v > bv) { bv = v; b = i; } } return b < 0 ? null : b / (n - 1); };
    const outer = (s0, s1) => argBy(s0, s1, (i) => tu[i]);
    const inner = (s0, s1) => argBy(s0, s1, (i) => -tu[i]);
    const has = (k) => names.includes(k);
    const at = {};
    at[names[0]] = 0;
    at[names[names.length - 1]] = 1;
    const bottoms = has('WT');
    if (has('NP')) at.NP = argBy(0, 0.42, (i) => -H[i].y + 0.02 * H[i].x);
    if (bottoms) at.WT = outer(0.01, 0.45);
    let after = at.NP ?? at.WT ?? 0;
    if (has('SO')) {
      const m = argBy(after + 0.03, has('HO') ? 0.55 : 0.8, (i) => H[i].x);
      if (m != null) {
        at.SO = outer(Math.max(after + 0.02, m - 0.14), m - 0.004);
        at.SI = outer(m + 0.004, Math.min(0.95, m + 0.14));
        after = at.SI ?? m;
      }
    } else if (has('SP') && at.NP != null) {
      at.UA = inner(at.NP + 0.08, 0.7);
      if (at.UA != null) at.SP = outer(at.NP + 0.01, at.UA - 0.04);
      after = at.UA ?? after;
    }
    if (has('UA') && at.UA == null) at.UA = inner(after + 0.01, has('HO') ? 0.65 : 0.85);
    after = Math.max(after, at.UA ?? 0);
    if (has('HO')) {
      const m = argBy(after + 0.05, 0.97, (i) => H[i].y);
      if (m != null) { at.HO = outer(Math.max(after + 0.03, m - 0.14), m); at.HI = outer(m, Math.min(0.985, m + 0.14)); }
    } else if (has('HE')) at.HE = outer(after + 0.04, 0.985);
    // keep only landmarks that come in the base pattern's order
    let last = -1;
    return names.map((k) => {
      const v = at[k];
      if (v == null || v <= last || (v >= 1 && k !== names[names.length - 1])) return null;
      last = v;
      return v;
    });
  }

  /* fit a cubic through the drawn points between two landmarks: returns the two inner control points */
  function fitBezier(Q) {
    const P0 = Q[0], P3 = Q[Q.length - 1];
    const L = arcLen(Q), tot = L[L.length - 1] || 1;
    let a11 = 0, a12 = 0, a22 = 0, bx1 = 0, bx2 = 0, by1 = 0, by2 = 0;
    for (let k = 0; k < Q.length; k++) {
      const t = L[k] / tot, u = 1 - t;
      const b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
      const rx = Q[k].x - b0 * P0.x - b3 * P3.x, ry = Q[k].y - b0 * P0.y - b3 * P3.y;
      a11 += b1 * b1; a12 += b1 * b2; a22 += b2 * b2;
      bx1 += b1 * rx; bx2 += b2 * rx; by1 += b1 * ry; by2 += b2 * ry;
    }
    const det = a11 * a22 - a12 * a12;
    if (Math.abs(det) < 1e-9) return [{ x: P0.x + (P3.x - P0.x) / 3, y: P0.y + (P3.y - P0.y) / 3 }, { x: P0.x + ((P3.x - P0.x) * 2) / 3, y: P0.y + ((P3.y - P0.y) * 2) / 3 }];
    return [
      { x: (a22 * bx1 - a12 * bx2) / det, y: (a22 * by1 - a12 * by2) / det },
      { x: (a11 * bx2 - a12 * bx1) / det, y: (a11 * by2 - a12 * by1) / det },
    ];
  }

  /* ---------- analyse a selection ---------- */
  F.analyse = (objs) => {
    const paths = objs.filter((o) => o.type === 'path' && o.nodes && o.nodes.length >= 3);
    if (!paths.length) return { error: 'Select a closed outline you have drawn (pen, brush or shape) first.' };
    const area = (o) => { const b = App.worldBox ? App.worldBox(o.id) : null; return b ? b.w * b.h : 0; };
    const outline = paths.slice().sort((a, b) => area(b) - area(a))[0];
    const raw = sampleWorld(outline);
    const ends = Math.hypot(raw[0].x - raw[raw.length - 1].x, raw[0].y - raw[raw.length - 1].y);
    const bb = A.aabb(raw);
    if (!outline.closed && ends > Math.max(bb.w, bb.h) * 0.08) return { error: 'The outline needs to be closed: finish it back at its starting point.' };
    const ax = bb.x + bb.w / 2;
    const hv = halves(raw, ax);
    if (!hv) return { error: 'Could not find the centre of the outline. Draw the whole front of the garment, both sides.' };
    // average the right half with the mirrored left half, so a slightly uneven drawing comes out even
    const R = resample(hv.right, K), Lh = resample(hv.left, K);
    const H = R.map((q, k) => ({ x: (q.x - ax + (ax - Lh[k].x)) / 2, y: (q.y + Lh[k].y) / 2 }));
    H[0].x = 0; H[K - 1].x = 0;
    const legs = bb.y + bb.h - hv.botY > bb.h * 0.15;
    // sleeves: an outermost point early on, then the outline comes well back in (the underarm)
    let mi = 0;
    for (let i = 0; i < K * 0.7; i++) if (H[i].x > H[mi].x) mi = i;
    let back = Infinity;
    for (let i = mi; i < K * 0.85; i++) back = Math.min(back, H[i].x);
    const sleeves = back < H[mi].x * 0.78 && H[mi].y - H[0].y < bb.h * 0.55;
    const neck = hv.topY - bb.y > bb.h * 0.025; // the centre front dips below the shoulders
    const bodyW = sleeves ? back * 2 : bb.w;
    const guess = legs ? (neck ? 'jumpsuit' : 'trousers') : !neck ? 'skirt' : bb.h > bodyW * 1.7 ? (sleeves ? 'dress' : 'sdress') : sleeves ? 'top' : 'tank';
    return { outline, extras: paths.filter((p) => p !== outline).concat(objs.filter((o) => o.type === 'ellipse')), H, ax, topY: bb.y, bb, guess };
  };

  /* build the morph (frame units) and the scale for a kind of garment */
  F.plan = (an, type, fit, size, widthCm) => {
    const T = F.TYPES.find((t) => t[0] === type);
    const tpl = Templates.get(T[2]);
    const base = Templates.build(tpl, fit, size, {}, { plain: true });
    const F0 = Templates.frame(base.kids);
    const n = base.meta.n, names = [];
    for (const k in base.meta.idx) names[base.meta.idx[k]] = k;
    const nm = Array.from({ length: n }, (_, i) => names[i] || '');
    const H = an.H;
    // landmarks found on the drawing, the rest placed in proportion to the base pattern
    const det = detect(H, nm);
    const bd = base.kids.find((c) => c.role === 'body');
    const tL = arcLen(bd.nodes.slice(0, n)), tTot = tL[n - 1] || 1;
    const sAt = det.slice();
    for (let i = 0; i < n; i++) {
      if (sAt[i] != null) continue;
      let a = i - 1; while (a > 0 && sAt[a] == null) a--;
      let b = i + 1; while (b < n - 1 && sAt[b] == null) b++;
      const sa = sAt[a] ?? 0, sb = sAt[b] ?? 1;
      const f = (tL[i] - tL[a]) / (tL[b] - tL[a] || tTot);
      sAt[i] = sa + (sb - sa) * f;
    }
    // real size: the drawing's width at the chest (or waist) becomes this many cm
    const wl = WIDTH_AT[T[3]], wi = base.meta.idx[wl];
    const drawnHalf = wi != null ? H[Math.round(sAt[wi] * (K - 1))].x : Math.max(...H.map((q) => q.x));
    const tplHalf = wi != null ? bd.nodes[wi].x : F0.hx;
    const cmW = widthCm || tplHalf * 2;
    const ppc = Math.max(1e-6, drawnHalf / (cmW / 2)); // page px per cm
    const toCm = (q) => ({ x: q.x / ppc, y: (q.y - an.topY) / ppc + F0.y0 });
    const idxs = sAt.map((s) => Math.round(s * (K - 1)));
    const nodes = idxs.map((k) => toCm(H[k]));
    const hand = [];
    for (let i = 0; i < n - 1; i++) {
      const seg = H.slice(idxs[i], idxs[i + 1] + 1).map(toCm);
      hand.push(seg.length >= 4 ? fitBezier(seg) : [nodes[i], nodes[i + 1]]);
    }
    // stored as offsets from the base pattern's own points (cm), so its measurements still drive the shape
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const morph = {
      ref: { hx: r3(F0.hx), h: r3(F0.h) },
      nodes: nodes.map((q, i) => {
        const t = bd.nodes[i], hi = i > 0 ? hand[i - 1][1] : null, ho = i < n - 1 ? hand[i][0] : null;
        return [r3(q.x - t.x), r3(q.y - t.y), hi ? r3(hi.x - q.x) : null, hi ? r3(hi.y - q.y) : null, ho ? r3(ho.x - q.x) : null, ho ? r3(ho.y - q.y) : null];
      }),
    };
    const lengthCm = (an.bb.h) / ppc;
    return { tpl, morph, ppc, F0, cmW, lengthCm, found: det.filter((v) => v != null).length, of: n, wl };
  };

  /* lines drawn inside the outline travel with the garment, stored in frame units */
  function extrasOf(an, plan) {
    const out = [];
    const toN = (q) => ({ x: q.x / plan.ppc / plan.F0.hx, y: ((q.y - an.topY) / plan.ppc) / plan.F0.h });
    for (const o of an.extras) {
      const W = App.worldOf(o.id), c = A.clone(o);
      delete c.id;
      c.id = A.uid();
      c.m = [1, 0, 0, 1, 0, 0];
      c.role = 'extra';
      const rel = (q) => { const w = M.apply(W, q); return toN({ x: w.x - an.ax, y: w.y }); };
      if (o.type === 'path') c.nodes = o.nodes.map((nd) => ({ ...rel(nd), hi: nd.hi && rel(nd.hi), ho: nd.ho && rel(nd.ho) }));
      else if (o.type === 'ellipse') {
        const ctr = rel({ x: o.cx, y: o.cy });
        Object.assign(c, { cx: ctr.x, cy: ctr.y, rx: o.rx / plan.ppc / plan.F0.hx, ry: o.ry / plan.ppc / plan.F0.h });
      } else continue;
      out.push(c);
    }
    return out;
  }

  /* replace the drawing with a real garment */
  F.make = (an, type, fit, size, widthCm, name) => {
    const plan = F.plan(an, type, fit, size, widthCm);
    const extras = extrasOf(an, plan);
    const shape = { plain: true, morph: plan.morph, extras };
    const { kids, meta } = Templates.build(plan.tpl, fit, size, {}, shape);
    const body = kids.find((c) => c.role === 'body');
    const src = an.outline;
    if (src.fill && src.fill.type && src.fill.type !== 'none') body.fill = A.clone(src.fill);
    if (src.stroke && src.stroke.color && src.stroke.color !== 'none') body.stroke = { ...A.clone(src.stroke), width: Math.max(1.2, src.stroke.width || 2) };
    const s = plan.ppc;
    Templates.scaleObjs(kids, s);
    const T = F.TYPES.find((t) => t[0] === type);
    const title = name || `My ${T[1].toLowerCase().replace(/ or .*/, '').replace('with sleeves', '').trim()}`;
    const g = A.newObj('group', { name: title, children: kids, fill: undefined, stroke: undefined });
    g.m = M.translate(an.ax, an.topY - plan.F0.y0 * s);
    g.garment = { ...meta, cm: 1 / s, plain: true, morph: plan.morph, extras, title, drawn: true, back: true };
    const pg = App.page();
    // take the drawing off the page (top-level pieces) and put the garment in its place
    const ids = new Set([an.outline.id, ...an.extras.map((o) => o.id)]);
    const at = pg.objects.findIndex((o) => ids.has(o.id));
    pg.objects = pg.objects.filter((o) => !ids.has(o.id));
    if (!pg.pxPerCm) pg.pxPerCm = s;
    App.add(g, true, at >= 0 ? at : undefined);
    App.regenGarment(g);
    App.commit();
    return { g, plan };
  };

  /* ---------- the dialog ---------- */
  F.dialog = async () => {
    const objs = App.selObjs();
    const leaf = [];
    const walk = (o) => (o.type === 'group' && !o.garment ? o.children.forEach(walk) : leaf.push(o));
    objs.forEach(walk);
    if (leaf.some((o) => o.garment)) return UI.toast('That is already a garment. Use Reshape (W) to change its shape.');
    const an = F.analyse(leaf);
    if (an.error) return UI.toast(an.error);
    const u = S.doc.units || 'cm';
    let type = an.guess, fit = 'women', size = 'M';
    const widthLabel = () => (F.TYPES.find((t) => t[0] === type)[3] === 'waist' ? 'Waist width' : 'Chest width');
    const preview = (w) => {
      const p = F.plan(an, type, fit, size, null);
      return p;
    };
    const p0 = preview();
    const body = `<div class="ffd">
      <p class="muted">Your drawing becomes a real garment: measured, graded into every size, viewable in 3D and reshapable. Interior lines you selected with it (pockets, seams) travel with it.</p>
      <label>What is it?<select data-ff="type">${F.TYPES.map(([k, n]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="row"><div class="seg" data-ffseg="fit">${Templates.FITS.map(([k, n]) => `<button data-v="${k}" class="${k === fit ? 'on' : ''}">${n}</button>`).join('')}</div>
        <label>Size <select data-ff="size">${Templates.SIZES.map((z) => `<option ${z === size ? 'selected' : ''}>${z}</option>`).join('')}</select></label></div>
      <label><span data-ffw>${widthLabel()}</span> (flat, ${u})<input type="number" step="0.5" data-ff="width" value="${Templates.toUnits(p0.cmW, u)}"></label>
      <label>Name<input type="text" data-ff="name" placeholder="e.g. Peplum top"></label>
      <p class="ffinfo muted" data-ffinfo></p>
    </div>`;
    const info = (w) => {
      const wv = +w.querySelector('[data-ff=width]').value;
      const p = F.plan(an, type, fit, size, wv > 0 ? Templates.fromUnits(wv, u) : null);
      w.querySelector('[data-ffinfo]').textContent = `Length about ${Templates.fmt(p.lengthCm, u)} · matched ${p.found} of ${p.of} points of the ${p.tpl.name.toLowerCase()} pattern.`;
      w.querySelector('[data-ffw]').textContent = widthLabel();
    };
    UI._onModal = (w) => {
      UI._onModal = null;
      info(w);
      w.addEventListener('change', (e) => {
        const t = e.target.dataset.ff;
        if (t === 'type' || t === 'size') {
          if (t === 'type') type = e.target.value; else size = e.target.value;
          w.querySelector('[data-ff=width]').value = Templates.toUnits(F.plan(an, type, fit, size, null).cmW, u);
        }
        info(w);
      });
      w.addEventListener('input', (e) => { if (e.target.dataset.ff === 'width') info(w); });
      w.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ffseg] button');
        if (!b) return;
        fit = b.dataset.v;
        b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        w.querySelector('[data-ff=width]').value = Templates.toUnits(F.plan(an, type, fit, size, null).cmW, u);
        info(w);
      });
    };
    const res = await UI.modal('Make into garment', body, [
      { label: 'Cancel', value: null },
      {
        label: 'Make garment', primary: true,
        onClick: (w) => ({ width: +w.querySelector('[data-ff=width]').value, name: w.querySelector('[data-ff=name]').value.trim() }),
      },
    ]);
    if (!res) return;
    const { g } = F.make(an, type, fit, size, res.width > 0 ? Templates.fromUnits(res.width, u) : null, res.name);
    UI.toast(`${g.garment.title} is now a garment: measurements on the page, View in 3D, and Reshape (W).`);
    UI.refresh();
  };
})();
