/* Atelier — sewing patterns.
   Every garment is cut in 3D from a front and a back piece (see fitting.js). This turns those pieces
   into a real sewing pattern: stitching line, seam allowance, notches, grainline, centre / fold line,
   and each seam numbered and coloured so you can see which edges are sewn together (the same colour
   and number on the front and the back). Patterns print at real size, tiled over A4 or Letter pages,
   or as one full-size SVG for a print shop. */
(() => {
  'use strict';
  const P = (window.Pattern = {});
  const esc = A.esc;

  /* what each edge of the outline is, from the named points at its two ends */
  P.seamName = (cur, next, sewn) => {
    switch (cur) {
      case 'CF': case 'SQ': return 'Neckline';
      case 'NP': return next === 'SP' ? 'Shoulder' : sewn ? 'Shoulder' : 'Armhole and strap';
      case 'SP': return next === 'SO' ? 'Top of sleeve' : 'Armhole';
      case 'SO': return 'Sleeve hem';
      case 'SI': return 'Underarm';
      case 'UA': case 'WA': case 'HIP': case 'KN': case 'WT': return 'Side seam';
      case 'HE': case 'CH': return 'Hem';
      case 'HO': return 'Leg hem';
      case 'HI': return 'Inside leg';
      case 'CRI': case 'CR': return 'Crotch';
      case 'WC': return 'Waist';
      case 'BB': return 'Bib';
      default: return sewn ? 'Seam' : 'Edge';
    }
  };
  P.POINT_NAMES = { CF: 'Centre front neck', NP: 'Neck point', SP: 'Shoulder point', SO: 'Sleeve hem, top', SI: 'Sleeve hem, underarm', UA: 'Underarm', WA: 'Waist', HIP: 'Hip', HE: 'Hem, side', CH: 'Centre hem', WC: 'Centre waist', WT: 'Waist, side', HO: 'Leg hem, outside', HI: 'Leg hem, inside', CRI: 'Crotch, inside leg', CR: 'Crotch', KN: 'Knee', SQ: 'Neckline corner', BB: 'Bib' };
  const HEMS = new Set(['Hem', 'Sleeve hem', 'Leg hem']);
  const NOTCH = new Set(['NP', 'SP', 'UA', 'WA', 'HIP', 'KN', 'CRI', 'SI']);
  P.COLORS = ['#e0457b', '#2f7de1', '#16a37f', '#f0a020', '#8b5cf6', '#e2622b', '#0ea5b7', '#b0306a', '#5b8f22', '#c2410c', '#4f46e5', '#0f766e'];

  const len = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; };

  /* the garment's pieces and seams; null if it cannot be cut (not a Library or own-design garment) */
  P.pieces = (g) => {
    if (!g || !g.garment || !window.Fitting) return null;
    const pan = Fitting.panel(g);
    if (!pan || !pan.outline) return null;
    const G = g.garment;
    const t = Templates.get(G.tpl);
    const beh = Fitting.behaviour(g, S.doc);
    const kinds = pan.kinds || [];
    const front = pan.outline.map((q) => ({ ...q }));
    // the back: the same piece with a higher neckline. Only the neckline moves, so the shoulder
    // seams stay the same length on the front and the back
    const neckSids = new Set(kinds.map((k, i) => (k && (k.cur === 'CF' || k.cur === 'SQ') ? i : -1)).filter((i) => i >= 0));
    const np = pan.named && pan.named.NP, cf = front.find((q) => q.named === 'CF');
    const drop = np && cf ? cf.y - np.y : 0;
    const k = t && t.block === 'top' && !(t.o && t.o.bib) && drop > 3.5 ? 2.2 / drop : 1;
    const back = front.map((q) => (k < 1 && neckSids.has(q.sid) ? { ...q, y: np.y + (q.y - np.y) * k } : { ...q }));
    // the pattern's own points (the garment outline's nodes), which can be dragged to change the shape
    const G2 = g.garment, iCF = G2.idx && G2.idx.CF, iNP = G2.idx && G2.idx.NP;
    const nodesF = (pan.nodes || []).map((q) => ({ ...q }));
    const nodesB = nodesF.map((q) => (k < 1 && iCF != null && iNP != null && q.i >= Math.min(iCF, iNP) && q.i <= Math.max(iCF, iNP) ? { ...q, y: np.y + (q.y - np.y) * k } : { ...q }));
    const holesF = (pan.holes || []).map((h) => h.map((q) => ({ x: q.x, y: q.y })));
    const holesB = holesF.map((h) => h.map((q) => ({ ...q })));
    // seams: numbered in the order they come round the outline, both sides of the body share one
    const seams = new Map();
    let n = 0, prev = null;
    for (const q of front) {
      if (seams.has(q.sid)) { prev = seams.get(q.sid); continue; }
      const kd = kinds[q.sid] || {};
      const name = P.seamName(kd.cur, kd.next, kd.sewn);
      // a seam that carries on under the same name (side seam: underarm → waist → hem) is one seam
      if (kd.sewn && prev && prev.sewn && prev.name === name && Math.abs(prev.sid - q.sid) === 1) {
        seams.set(q.sid, { sid: q.sid, sewn: true, pin: !!kd.pin, name, hem: false, n: prev.n, part: true });
        prev = seams.get(q.sid);
        continue;
      }
      seams.set(q.sid, { sid: q.sid, sewn: !!kd.sewn, pin: !!kd.pin, name, hem: HEMS.has(name), n: kd.sewn ? ++n : 0 });
      prev = seams.get(q.sid);
    }
    for (const sm of seams.values()) sm.color = sm.sewn ? P.COLORS[(sm.n - 1) % P.COLORS.length] : '#3a3a3a';
    // lengths of each seam on each piece (one side), to check the two edges that are sewn together match
    const runs = (pts, sid) => {
      const out = [];
      let cur = null;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (a.sid === sid && a.side === 1) { if (!cur) { cur = [a]; out.push(cur); } cur.push(b); } else cur = null;
      }
      return out;
    };
    for (const sm of seams.values()) {
      sm.lenF = runs(front, sm.sid).reduce((s, r) => s + len(r), 0);
      sm.lenB = runs(back, sm.sid).reduce((s, r) => s + len(r), 0);
    }
    // parts of one seam add up on its first part
    for (const sm of seams.values()) {
      if (!sm.part) continue;
      const head = [...seams.values()].find((x) => x.n === sm.n && !x.part);
      if (head) { head.lenF += sm.lenF; head.lenB += sm.lenB; }
    }
    // the centre line: cut on the fold, or a centre seam / opening
    const legs = !!(t && t.o && t.o.legs) || /trouser|jean|short|legging|jogger|pant|chino|cargo/.test(G.tpl);
    const opening = Templates.buttonsOf(g.children).length > 1 || /shirt|blazer|jacket|coat|cardigan|trench|parka|bomber|waistcoat|gilet|kimono|robe/.test(G.tpl) && !/t-?shirt|sweatshirt/.test(G.tpl);
    const centre = {
      front: legs ? 'seam' : opening ? 'opening' : 'fold',
      back: legs ? 'seam' : 'fold',
    };
    return {
      g, name: g.name.split(' — ')[0], size: G.size, fit: G.fit, mat: beh.mat, legs, centre, fabricColor: beh.fab ? beh.fab.colors[0] : (() => { const bd = g.children.find((c) => c.role === 'body'); return bd && bd.fill && bd.fill.type === 'solid' ? bd.fill.color : '#f2efe8'; })(),
      pieces: [
        { id: 'front', side: 0, label: 'Front', pts: front, holes: holesF, nodes: nodesF },
        { id: 'back', side: 1, label: 'Back', pts: back, holes: holesB, nodes: nodesB },
      ],
      seams,
    };
  };

  /* keep the part of a closed outline with x ≥ 0; the new edge along x = 0 is the fold / centre */
  function clipHalf(pts) {
    const out = [];
    const N = pts.length;
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[(i + 1) % N];
      const ain = a.x >= -1e-6, bin = b.x >= -1e-6;
      const cross = () => { const t = a.x / (a.x - b.x); return { x: 0, y: a.y + (b.y - a.y) * t }; };
      if (ain && bin) out.push(b);
      else if (ain && !bin) out.push({ ...cross(), sid: -2, centre: true });
      else if (!ain && bin) { out.push({ ...a, ...cross() }); out.push(b); }
    }
    // rotate so the list starts just after a centre point (keeps runs contiguous)
    return out;
  }

  /* move every point of a closed outline outwards by its own distance */
  function offset(pts, dist) {
    const N = pts.length;
    let A2 = 0;
    for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N]; A2 += a.x * b.y - b.x * a.y; }
    const sg = A2 > 0 ? 1 : -1;
    return pts.map((p, i) => {
      const d = dist(i);
      if (!d) return { x: p.x, y: p.y };
      const a = pts[(i - 2 + N) % N], b = pts[(i + 2) % N];
      let tx = b.x - a.x, ty = b.y - a.y;
      const L = Math.hypot(tx, ty) || 1;
      tx /= L; ty /= L;
      return { x: p.x + ty * d * sg, y: p.y - tx * d * sg };
    });
  }
  const pathOf = (pts, close = true) => pts.length ? 'M' + pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join('L') + (close ? 'Z' : '') : '';

  /* lay the pieces out and draw them; sizes in cm.
     opts: sa (seam allowance cm, 0 for none), hem (hem allowance cm), half (fold in half), units */
  P.layout = (data, opts = {}) => {
    const sa = opts.sa == null ? 1 : opts.sa, hemA = opts.hem == null ? 2.5 : opts.hem, half = !!opts.half;
    const un = opts.units || (S.doc && S.doc.units) || 'cm';
    const fmt = (cm) => Templates.fmt(cm, un);
    const gap = 6;
    let x = 0, H = 0;
    const out = [];
    for (const pc of data.pieces) {
      const centreKind = data.centre[pc.id];
      let pts = half ? clipHalf(pc.pts) : pc.pts;
      if (pts.length < 3) continue;
      const allow = (q) => {
        if (q.centre) return centreKind === 'fold' ? 0 : centreKind === 'opening' ? 2 : 1.5;
        const sm = data.seams.get(q.sid);
        return !sa ? 0 : sm && sm.hem ? hemA : sa;
      };
      const cut = sa || half ? offset(pts, (i) => (sa || pts[i].centre ? (pts[i].centre && !sa ? 0 : allow(pts[i])) : 0)) : pts;
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (const q of cut.concat(pts)) { minx = Math.min(minx, q.x); miny = Math.min(miny, q.y); maxx = Math.max(maxx, q.x); maxy = Math.max(maxy, q.y); }
      const pad = 1;
      const dx = x - minx + pad, dy = -miny + pad + 3; // room for the title above
      const w = maxx - minx + pad * 2, h = maxy - miny + pad * 2 + 3;
      out.push({ pc, pts, cut, dx, dy, w, h, minx, miny, maxx, maxy, half, centreKind, allow });
      x += w + gap;
      H = Math.max(H, h);
    }
    return { items: out, W: Math.max(10, x - gap), H: Math.max(10, H), sa, hemA, half, fmt, data };
  };

  /* SVG of the laid-out pattern. opts.print: black lines on white, for paper */
  P.svg = (L, opts = {}) => {
    const data = L.data;
    const sw = (k) => (k * (opts.scale || 1)).toFixed(3);
    const dark = !!opts.dark;
    const fab = data.fabricColor || '#f2efe8';
    const lum = (() => { const m = /^#?([0-9a-f]{6})$/i.exec(fab); if (!m) return 1; const v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; })();
    const lightInk = dark && lum < 0.5;
    const ink = lightInk ? '#f2f2f4' : '#1a1a1a', ink2 = lightInk ? '#d0d0d6' : '#3a3a3a', ink3 = lightInk ? '#a8a8b0' : '#6b6b6b';
    let body = '', top = '';
    const runsOf = [];
    for (const it of L.items) {
      const { pc, pts, cut, dx, dy } = it;
      let g = `<g class="pp" data-piece="${pc.id}" transform="translate(${dx.toFixed(2)},${dy.toFixed(2)})">`;
      const holes = (pc.holes || []).map((h) => (L.half ? clipHalf(h.map((q) => ({ ...q, sid: -1 }))) : h)).filter((h) => h.length > 2);
      // the cloth: cutting line with any cut-outs
      g += `<path class="pp-cloth" d="${pathOf(cut)}${holes.map((h) => pathOf(h)).join('')}" fill-rule="evenodd" fill="${opts.print ? '#ffffff' : dark ? fab : '#fbf8f3'}" fill-opacity="${dark ? 0.92 : 1}" stroke="${dark ? '#f4f4f6' : ink}" stroke-width="${sw(dark ? 0.16 : 0.12)}"/>`;
      // stitching line (dashed) when there is a seam allowance
      if (L.sa) g += `<path d="${pathOf(pts)}" fill="none" stroke="${dark ? (lightInk ? '#d0d0d6' : '#55555c') : ink3}" stroke-width="${sw(0.07)}" stroke-dasharray="${sw(0.5)} ${sw(0.3)}"/>`;
      // seams in colour, numbered
      const seen = new Set();
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const sm = data.seams.get(a.sid);
        if (!sm || !sm.sewn) continue;
        // one run of this seam
        if (seen.has(i)) continue;
        const run = [a];
        let j = i;
        while (true) {
          seen.add(j);
          const b = pts[(j + 1) % pts.length];
          run.push(b);
          j = (j + 1) % pts.length;
          const sj = data.seams.get(pts[j].sid);
          if (j === i || !sj || sj.n !== sm.n || seen.has(j)) break;
        }
        g += `<path d="${pathOf(run, false)}" fill="none" stroke="${sm.color}" stroke-width="${sw(0.35)}" stroke-linecap="round" class="pp-seam" data-seam="${sm.n}"/>`;
        runsOf.push({ piece: pc.id, n: sm.n, a: { x: run[0].x + dx, y: run[0].y + dy }, b: { x: run[run.length - 1].x + dx, y: run[run.length - 1].y + dy }, right: run[Math.floor(run.length / 2)].x >= 0, color: sm.color });
        const m = run[Math.floor(run.length / 2)];
        if (len(run) > 3) g += `<g class="pp-num"><circle cx="${m.x.toFixed(2)}" cy="${m.y.toFixed(2)}" r="1.25" fill="${sm.color}"/><text x="${m.x.toFixed(2)}" y="${(m.y + 0.45).toFixed(2)}" font-size="1.3" text-anchor="middle" fill="#fff" font-weight="700" font-family="Inter, Helvetica, Arial, sans-serif">${sm.n}</text></g>`;
      }
      // notches across the seam allowance (two on the back, as patterns do)
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i];
        if (!q.named || !NOTCH.has(q.named)) continue;
        const a = pts[(i - 2 + pts.length) % pts.length], b = pts[(i + 2) % pts.length];
        let tx = b.x - a.x, ty = b.y - a.y; const Lt = Math.hypot(tx, ty) || 1; tx /= Lt; ty /= Lt;
        const o = cut[i] || q, nl = Math.max(0.6, Math.hypot(o.x - q.x, o.y - q.y));
        let nx = o.x - q.x, ny = o.y - q.y; const Ln = Math.hypot(nx, ny);
        if (Ln < 0.01) { nx = ty; ny = -tx; } else { nx /= Ln; ny /= Ln; }
        for (const k of pc.id === 'back' ? [-0.3, 0.3] : [0]) {
          const sx = q.x + tx * k, sy = q.y + ty * k;
          g += `<line x1="${sx.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${(sx + nx * nl).toFixed(2)}" y2="${(sy + ny * nl).toFixed(2)}" stroke="${ink}" stroke-width="${sw(0.12)}"/>`;
        }
      }
      // centre line / fold
      const cy0 = it.miny + (it.maxy - it.miny) * 0.04, cy1 = it.maxy - (it.maxy - it.miny) * 0.04;
      const cLabel = it.centreKind === 'fold' ? (L.half ? 'PLACE ON FOLD' : `CENTRE ${pc.id === 'front' ? 'FRONT' : 'BACK'}`) : it.centreKind === 'opening' ? 'CENTRE FRONT · OPENING' : `CENTRE ${pc.id === 'front' ? 'FRONT' : 'BACK'} SEAM`;
      g += `<line x1="0" y1="${cy0.toFixed(2)}" x2="0" y2="${cy1.toFixed(2)}" stroke="${ink3}" stroke-width="${sw(0.06)}" stroke-dasharray="${sw(1.2)} ${sw(0.4)} ${sw(0.2)} ${sw(0.4)}"/>`;
      g += `<text transform="translate(${L.half ? 0.9 : -0.5},${((cy0 + cy1) / 2).toFixed(2)}) rotate(-90)" font-size="0.9" text-anchor="middle" fill="${ink3}" font-family="Inter, Helvetica, Arial, sans-serif" letter-spacing="0.08">${cLabel}</text>`;
      if (L.half && it.centreKind === 'fold') {
        // the fold arrow ⟵ bracket
        const fy0 = cy0 + (cy1 - cy0) * 0.25, fy1 = cy1 - (cy1 - cy0) * 0.25;
        g += `<path d="M0.4,${fy0.toFixed(2)}H2.4V${fy1.toFixed(2)}H0.4" fill="none" stroke="${ink}" stroke-width="${sw(0.1)}"/><path d="M0.4,${fy0.toFixed(2)}l0.8,-0.4v0.8zM0.4,${fy1.toFixed(2)}l0.8,-0.4v0.8z" fill="${ink}"/>`;
      }
      // how wide the body is at a height: the outline's first crossing right of the centre
      const halfAt = (yy) => {
        let best = Infinity;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a.y - yy) * (b.y - yy) > 0 || a.y === b.y) continue;
          const xx = a.x + ((yy - a.y) / (b.y - a.y)) * (b.x - a.x);
          if (xx > 0.5 && xx < best) best = xx;
        }
        return best === Infinity ? it.maxx * 0.5 : best;
      };
      const ly = it.miny + (it.maxy - it.miny) * 0.45;
      const bw = Math.min(halfAt(ly), halfAt(it.miny + (it.maxy - it.miny) * 0.3), halfAt(it.miny + (it.maxy - it.miny) * 0.7));
      // grainline, parallel to the centre
      const gx = L.half ? Math.max(4, bw * 0.22) : bw * 0.55, gy0 = it.miny + (it.maxy - it.miny) * 0.22, gy1 = it.maxy - (it.maxy - it.miny) * 0.22;
      g += `<g class="pp-grain"><line x1="${gx.toFixed(2)}" y1="${gy0.toFixed(2)}" x2="${gx.toFixed(2)}" y2="${gy1.toFixed(2)}" stroke="${ink}" stroke-width="${sw(0.1)}"/><path d="M${gx.toFixed(2)},${gy0.toFixed(2)}l-0.5,1.2h1zM${gx.toFixed(2)},${gy1.toFixed(2)}l-0.5,-1.2h1z" fill="${ink}"/><text transform="translate(${(gx - 0.35).toFixed(2)},${((gy0 + gy1) / 2).toFixed(2)}) rotate(-90)" font-size="0.8" text-anchor="middle" fill="${ink}" font-family="Inter, Helvetica, Arial, sans-serif">GRAINLINE</text></g>`;
      // label in the middle of the piece
      const lx = L.half ? Math.max(5.5, bw * 0.62) : -bw * 0.45;
      const fs = A.clamp(bw * 0.16, 1.6, 3.4);
      const cutN = it.centreKind === 'fold' && L.half ? 'Cut 1 on the fold' : L.half ? 'Cut 2 (a pair)' : 'Cut 1';
      const lines = [`${data.name}`, `Size ${data.size}`, `${cutN}${data.mat ? ' · ' + data.mat.name : ''}`];
      g += `<text x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" font-size="${fs.toFixed(2)}" font-weight="700" text-anchor="middle" fill="${ink}" font-family="Inter, Helvetica, Arial, sans-serif" letter-spacing="0.1">${pc.label.toUpperCase()}</text>`;
      lines.forEach((t, k) => { g += `<text x="${lx.toFixed(2)}" y="${(ly + fs * 0.75 + (k + 0.4) * fs * 0.5).toFixed(2)}" font-size="${(fs * 0.38).toFixed(2)}" text-anchor="middle" fill="${ink2}" font-family="Inter, Helvetica, Arial, sans-serif">${esc(t)}</text>`; });
      // the pattern's points: drag them to change the shape (front and back move together)
      if (opts.points && pc.nodes && !L.half) {
        for (const q of pc.nodes) {
          const named = !!q.name;
          // zero-length strokes that don't scale: the points stay the same size on screen at any zoom
          const d = `M${q.x.toFixed(2)} ${q.y.toFixed(2)}h0`, cap = named ? 'square' : 'round';
          g += `<g class="pp-pt${named ? ' named' : ''}" data-node="${q.k}" data-piece="${pc.id}"${named ? ` data-name="${q.name}"` : ''}><title>${named ? esc(P.POINT_NAMES[q.name] || q.name) : 'Curve point'} · drag to change the shape</title>`
            + `<path class="hit" d="${d}" stroke-width="18" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
            + `<path class="o" d="${d}" stroke-width="${named ? 9 : 7}" stroke-linecap="${cap}" vector-effect="non-scaling-stroke"/>`
            + `<path class="i" d="${d}" stroke-width="${named ? 6 : 4}" stroke-linecap="${cap}" vector-effect="non-scaling-stroke"/></g>`;
        }
      }
      g += '</g>';
      body += g;
    }
    // sewing lines: each seam on the front joined to its partner on the back, as a 3D program shows them
    if (opts.sewlines) {
      for (const f of runsOf.filter((r) => r.piece === 'front')) {
        const bk = runsOf.find((r) => r.piece === 'back' && r.n === f.n && r.right === f.right);
        if (!bk) continue;
        for (const [p1, p2] of [[f.a, bk.a], [f.b, bk.b]])
          top += `<line class="pp-sew" x1="${p1.x.toFixed(2)}" y1="${p1.y.toFixed(2)}" x2="${p2.x.toFixed(2)}" y2="${p2.y.toFixed(2)}" stroke="${f.color}" stroke-width="${sw(0.12)}" stroke-dasharray="${sw(0.6)} ${sw(0.45)}" opacity="0.75"/>`;
      }
    }
    return body + top;
  };

  /* seam check: the edges sewn together and their lengths on each piece */
  P.seamTable = (data, un) => {
    const rows = [...data.seams.values()].filter((s) => s.sewn && !s.part).sort((a, b) => a.n - b.n);
    const f = (cm) => Templates.fmt(cm, un || S.doc.units);
    return rows
      .map((s) => {
        const d = s.lenB - s.lenF;
        const ok = Math.abs(d) < 0.3;
        return `<div class="pt-row" data-seam="${s.n}"><span class="pt-n" style="background:${s.color}">${s.n}</span><span>${esc(s.name)}</span><span class="muted">${f(s.lenF)} · ${f(s.lenB)}</span><em class="${ok ? 'ok' : 'ease'}" title="${ok ? 'The front and back edges are the same length' : 'The back edge is ' + (d > 0 ? 'longer' : 'shorter') + ': ease it in as you sew'}">${ok ? '✓' : (d > 0 ? '+' : '') + f(d)}</em></div>`;
      })
      .join('');
  };

  /* ---------- printing ---------- */
  const PAPER = { a4: { w: 21, h: 29.7, name: 'A4' }, letter: { w: 21.59, h: 27.94, name: 'US Letter' } };

  async function svgToImage(svg, W, H) {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try { return await A.loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
  }

  /* full-size SVG: 1 unit = 1 cm, sized in cm so it prints at real size */
  P.fullSVG = (L) => `<svg xmlns="http://www.w3.org/2000/svg" width="${L.W.toFixed(2)}cm" height="${L.H.toFixed(2)}cm" viewBox="0 0 ${L.W.toFixed(2)} ${L.H.toFixed(2)}"><rect width="100%" height="100%" fill="#fff"/>${P.svg(L, { print: true })}</svg>`;

  /* tiled PDF: the pattern split over pages, each with a frame to line up, a grid key and a test square */
  P.tiledPDF = async (L, paperKey = 'a4') => {
    const pp = PAPER[paperKey] || PAPER.a4;
    const m = 1.0; // margin, cm
    const tw = pp.w - m * 2, th = pp.h - m * 2;
    const cols = Math.ceil(L.W / tw), rows = Math.ceil(L.H / th);
    const pxcm = 150 / 2.54; // 150 dpi
    const PW = Math.round(pp.w * pxcm), PH = Math.round(pp.h * pxcm);
    const art = P.svg(L, { print: true });
    const pages = [];
    // cover page: what to print, how to check the scale, how the pages fit together
    {
      const c = document.createElement('canvas');
      c.width = PW; c.height = PH;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
      x.fillStyle = '#1a1a1a';
      x.font = `700 ${0.9 * pxcm}px Inter, Helvetica, Arial, sans-serif`;
      x.fillText(`${L.data.name} — sewing pattern`, m * pxcm, (m + 1) * pxcm);
      x.font = `${0.42 * pxcm}px Inter, Helvetica, Arial, sans-serif`;
      const lines = [
        `Size ${L.data.size}${L.data.mat ? ' · ' + L.data.mat.name : ''} · ${pp.name} paper · ${cols * rows} pattern pages`,
        `Seam allowance ${L.sa ? L.fmt(L.sa) + ' (hems ' + L.fmt(L.hemA) + ')' : 'not included'}${L.half ? ' · pieces folded in half' : ''}`,
        '',
        '1. Print at 100% / "Actual size". Do not "Fit to page".',
        '2. Measure the test square: it must be exactly 5 cm (or 2 in) on each side.',
        '3. Trim each page along its frame, then tape them together using the grid',
        '    letters and numbers in the corners (A1 next to A2, A1 above B1).',
        '4. Cut along the solid outer line. The dashed line is where you sew.',
        '5. Sew edges with the same colour and number together, notches matching.',
      ];
      lines.forEach((t, i) => x.fillText(t, m * pxcm, (m + 2 + i * 0.75) * pxcm));
      // test squares
      const ty = (m + 10) * pxcm;
      x.strokeStyle = '#1a1a1a'; x.lineWidth = 2;
      x.strokeRect(m * pxcm, ty, 5 * pxcm, 5 * pxcm);
      x.strokeRect((m + 7) * pxcm, ty, 5.08 * pxcm, 5.08 * pxcm);
      x.font = `${0.4 * pxcm}px Inter, Helvetica, Arial, sans-serif`;
      x.fillText('5 cm', (m + 1.9) * pxcm, ty + 2.7 * pxcm);
      x.fillText('2 in', (m + 9.1) * pxcm, ty + 2.7 * pxcm);
      // page map
      const my = ty + 7 * pxcm, sc = Math.min((pp.w - m * 2) / L.W, (pp.h - m - 18.5) / L.H) * pxcm;
      const img = await svgToImage(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(L.W * sc)}" height="${Math.round(L.H * sc)}" viewBox="0 0 ${L.W} ${L.H}"><rect width="100%" height="100%" fill="#fff"/>${art}</svg>`);
      x.drawImage(img, m * pxcm, my, L.W * sc, L.H * sc);
      x.strokeStyle = '#e0457b'; x.lineWidth = 1.5; x.fillStyle = '#e0457b';
      x.font = `700 ${Math.max(10, Math.min(tw, th) * sc * 0.18)}px Inter, Helvetica, Arial, sans-serif`;
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < cols; k++) {
          x.strokeRect(m * pxcm + k * tw * sc, my + r * th * sc, tw * sc, th * sc);
          x.fillText(`${String.fromCharCode(65 + r)}${k + 1}`, m * pxcm + k * tw * sc + 4, my + r * th * sc + Math.min(tw, th) * sc * 0.2);
        }
      pages.push({ canvas: c, w: pp.w / 2.54 * 72, h: pp.h / 2.54 * 72 });
    }
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const vx = k * tw, vy = r * th;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(tw * pxcm)}" height="${Math.round(th * pxcm)}" viewBox="${vx} ${vy} ${tw} ${th}"><rect x="${vx}" y="${vy}" width="${tw}" height="${th}" fill="#fff"/>${art}</svg>`;
        const img = await svgToImage(svg);
        const c = document.createElement('canvas');
        c.width = PW; c.height = PH;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
        x.drawImage(img, m * pxcm, m * pxcm, tw * pxcm, th * pxcm);
        // frame and grid key
        x.strokeStyle = '#9a9a9a'; x.lineWidth = 1;
        x.setLineDash([8, 6]);
        x.strokeRect(m * pxcm, m * pxcm, tw * pxcm, th * pxcm);
        x.setLineDash([]);
        x.fillStyle = '#9a9a9a';
        x.font = `${0.32 * pxcm}px Inter, Helvetica, Arial, sans-serif`;
        const id = `${String.fromCharCode(65 + r)}${k + 1}`;
        x.fillText(id, m * pxcm + 6, m * pxcm - 8);
        x.fillText(`${L.data.name} · size ${L.data.size} · page ${id} of ${String.fromCharCode(64 + rows)}${cols}`, (m + 1.5) * pxcm, (pp.h - 0.4) * pxcm);
        // the neighbouring page ids on each edge
        const nb = (rr, kk) => (rr >= 0 && rr < rows && kk >= 0 && kk < cols ? `${String.fromCharCode(65 + rr)}${kk + 1}` : '');
        x.textAlign = 'center';
        if (nb(r - 1, k)) x.fillText(`▲ ${nb(r - 1, k)}`, (pp.w / 2) * pxcm, m * pxcm - 8);
        if (nb(r + 1, k)) x.fillText(`▼ ${nb(r + 1, k)}`, (pp.w / 2) * pxcm, (pp.h - m) * pxcm + 0.45 * pxcm);
        x.textAlign = 'left';
        if (nb(r, k - 1)) { x.save(); x.translate(m * pxcm - 8, (pp.h / 2) * pxcm); x.rotate(-Math.PI / 2); x.fillText(`◀ ${nb(r, k - 1)}`, 0, 0); x.restore(); }
        if (nb(r, k + 1)) { x.save(); x.translate((pp.w - m) * pxcm + 18, (pp.h / 2) * pxcm); x.rotate(-Math.PI / 2); x.fillText(`${nb(r, k + 1)} ▶`, 0, 0); x.restore(); }
        pages.push({ canvas: c, w: pp.w / 2.54 * 72, h: pp.h / 2.54 * 72 });
      }
    return { blob: await App.canvasToPDF(pages, 1), pages: pages.length, cols, rows };
  };

  /* the print dialog */
  P.dialog = async (g) => {
    const data = P.pieces(g);
    if (!data) return UI.toast('This garment can’t be made into a pattern. Choose a garment from the Library or one you made with Make into garment.');
    const un = S.doc.units || 'cm';
    const st = { paper: un === 'in' ? 'letter' : 'a4', sa: true, half: true };
    const view = () => {
      const L = P.layout(data, { sa: st.sa ? 1 : 0, half: st.half });
      const pp = PAPER[st.paper];
      const pages = Math.ceil(L.W / (pp.w - 2)) * Math.ceil(L.H / (pp.h - 2));
      return `<div class="patprev"><svg viewBox="0 0 ${L.W.toFixed(2)} ${L.H.toFixed(2)}">${P.svg(L)}</svg></div>
        <p class="muted">Real size: ${L.fmt(L.W)} × ${L.fmt(L.H)} · ${pages} ${pp.name} pages to tape together, plus an instruction page.</p>`;
    };
    const body = `<div class="patdlg">
      <div class="row wrap">
        <label>Paper <select data-pp="paper"><option value="a4" ${st.paper === 'a4' ? 'selected' : ''}>A4</option><option value="letter" ${st.paper === 'letter' ? 'selected' : ''}>US Letter</option></select></label>
        <label class="chk"><input type="checkbox" data-pp="sa" checked> Add seam allowance (${Templates.fmt(1, un)}, hems ${Templates.fmt(2.5, un)})</label>
        <label class="chk" title="Pieces that are the same on both sides are drawn as a half, to place on the fold of the fabric"><input type="checkbox" data-pp="half" checked> Half pieces, cut on the fold</label>
      </div>
      <div id="patView">${view()}</div>
      <div class="pt-table">${P.seamTable(data, un)}</div>
    </div>`;
    const exp = async (fmt) => {
      const L = P.layout(data, { sa: st.sa ? 1 : 0, half: st.half });
      const base = `${A.safeName(data.name)} - size ${data.size} - pattern`;
      if (fmt === 'svg') {
        const r = await Store.save({ name: base + '.svg', data: new Blob([P.fullSVG(L)], { type: 'image/svg+xml' }), ext: 'svg' });
        if (r && r.ok) UI.toast('Full-size pattern saved');
        return;
      }
      UI.toast('Making the pages…');
      const out = await P.tiledPDF(L, st.paper);
      const r = await Store.save({ name: base + '.pdf', data: out.blob, ext: 'pdf' });
      if (r && r.ok) UI.toast(`Pattern saved: ${out.pages} pages`);
      P._last = out;
    };
    UI._onModal = (w) => {
      UI._onModal = null;
      w.addEventListener('change', (e) => {
        const k = e.target.dataset.pp;
        if (!k) return;
        st[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        w.querySelector('#patView').innerHTML = view();
      });
    };
    await UI.modal(`Sewing pattern — ${data.name}`, body, [
      { label: 'Cancel' },
      { label: 'Full-size SVG', title: 'One sheet at real size, for a print shop or a plotter', onClick: () => exp('svg') },
      { label: 'Print at home (PDF)', primary: true, onClick: () => exp('pdf') },
    ], 'lg');
  };
})();
