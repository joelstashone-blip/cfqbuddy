/* Atelier — distressing, fading and washes.
   An effect is stored on the garment (garment.wear: brush strokes and stamps in the garment's own frame,
   garment.wash: whole-garment fade / acid wash / grime) and rebuilt into the flat as a "wear" piece:
   an open path whose first n nodes are the stroke and whose last node marks 1 brush radius, so it scales,
   moves and reshapes with the garment. Its look is drawn here as SVG, from a fixed seed, so a rip or a
   bleach spot keeps its shape. The 3D viewer paints the same drawing onto the cloth. */
(() => {
  'use strict';
  const D = (window.Distress = {});
  const PI = Math.PI;

  D.KINDS = [
    ['fade', 'Fade', 6, 'Soft washed-out area, like faded denim on the thighs'],
    ['sand', 'Sand', 5, 'Grainy abrasion, as if sanded or worn on the knees'],
    ['bleach', 'Bleach', 4, 'Irregular bleach spots and splashes'],
    ['grime', 'Grime', 6, 'Dirty, worn-in tint at hems, cuffs and seams'],
    ['acid', 'Acid', 7, 'Marbled acid-wash veins, just where you paint'],
    ['whiskers', 'Whiskers', 8, 'Faded crease lines, as at the hips of worn jeans'],
    ['rip', 'Rip', 4, 'A ripped area with white threads across it'],
    ['hole', 'Hole', 2.5, 'A real hole cut through the cloth, with a frayed edge'],
    ['fray', 'Fray', 3, 'Frayed threads along an edge or hem: drag along it'],
  ];
  D.STAMP = new Set(['whiskers', 'rip', 'hole']);
  D.label = (k) => (D.KINDS.find((x) => x[0] === k) || [0, k])[1];

  /* tiny seeded random */
  const rng = (seed) => {
    let a = (seed * 2654435761) >>> 0 || 1;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const f1 = (v) => Math.round(v * 100) / 100;
  /* points every `step` along a polyline */
  function along(P, step) {
    if (P.length < 2) return P.slice();
    const out = [P[0]];
    let carry = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = Math.hypot(b.x - a.x, b.y - a.y);
      let d = step - carry;
      while (d <= L) { out.push({ x: a.x + ((b.x - a.x) * d) / L, y: a.y + ((b.y - a.y) * d) / L, dx: (b.x - a.x) / L, dy: (b.y - a.y) / L }); d += step; }
      carry = L - (d - step);
    }
    return out;
  }
  const blob = (R, cx, cy, r, k = 10, rough = 0.45) => {
    const pts = Array.from({ length: k }, (_, i) => { const a = (i / k) * PI * 2, rr = r * (1 - rough + rough * R()); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
    // smooth closed curve through the points
    let d = '';
    for (let i = 0; i < k; i++) {
      const p0 = pts[(i - 1 + k) % k], p1 = pts[i], p2 = pts[(i + 1) % k], p3 = pts[(i + 2) % k];
      if (!i) d += `M${f1(p1[0])} ${f1(p1[1])}`;
      d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d + 'Z';
  };

  /* SVG for one wear piece (nodes in its own coordinates) */
  D.svg = (o, defs, pre, M) => {
    const w = o.wear, n = w.n;
    const P = o.nodes.slice(0, n);
    const mk = o.nodes[n] || P[0];
    const r = Math.hypot(mk.x - P[0].x, mk.y - P[0].y) || 1; // one brush radius (for a wash: 1 cm)
    const R = rng(w.seed || 1), s = Math.max(0.05, Math.min(1, w.s ?? 0.7));
    const id = `${pre}w${o.id}`;
    const tf = `transform="${M.str(o.m)}"`;
    const grain = (freq, lo, gain, seed) => {
      defs.list.push(`<filter id="${id}g" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${f1(freq * 1000) / 1000}" numOctaves="3" seed="${seed}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${gain} 0 0 0 ${-lo * gain}" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`);
      return `filter="url(#${id}g)"`;
    };
    const blur = (sd) => { defs.list.push(`<filter id="${id}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(sd)}"/></filter>`); return `filter="url(#${id}b)"`; };
    const soft = () => {
      defs.list.push(`<radialGradient id="${id}r"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
      return `url(#${id}r)`;
    };
    switch (w.kind) {
      case 'wash': {
        const [a, b] = P, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), W = Math.abs(b.x - a.x), H = Math.abs(b.y - a.y);
        const rect = (fill, extra) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(W)}" height="${f1(H)}" fill="${fill}" ${extra}/>`;
        let h = '';
        if (w.fade > 0) h += rect('#f6f3ec', `opacity="${f1(w.fade * 0.62)}"`);
        if (w.acid > 0) {
          // marbled veins: turbulence is darkest along thin lines; those become the bleached veins
          defs.list.push(`<filter id="${id}a" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency="${f1(1000 / (7 * r)) / 1000}" numOctaves="4" seed="${(w.seed || 1) % 97}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -5 0 0 0 1.55" result="m"/><feGaussianBlur in="m" stdDeviation="${f1(r * 0.12)}" result="b"/><feComposite in="SourceGraphic" in2="b" operator="in"/></filter>`);
          h += `<g opacity="${f1(Math.min(1, w.acid * 1.1))}">${rect('#fbfaf6', `filter="url(#${id}a)"`)}</g>`;
        }
        if (w.grime > 0) {
          defs.list.push(`<filter id="${id}m" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${f1(1000 / (5 * r)) / 1000}" numOctaves="4" seed="${((w.seed || 1) * 7) % 97}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.2 0 0 0 -0.55" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`);
          h += `<g opacity="${f1(w.grime * 0.55)}">${rect('#57452d', `filter="url(#${id}m)"`)}</g>`;
        }
        return `<g ${tf}>${h}</g>`;
      }
      case 'fade':
      case 'sand': {
        const fill = soft();
        const dabs = along(P, r * 0.4).map((q) => `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r * (0.9 + 0.2 * R()))}" fill="${fill}"/>`).join('');
        const g = w.kind === 'sand' ? grain(1 / (0.09 * r), 0.42, 4, (w.seed || 1) % 97) : '';
        return `<g ${tf} opacity="${f1(s * (w.kind === 'sand' ? 0.95 : 0.6))}"><g ${g}>${dabs}</g></g>`;
      }
      case 'acid': {
        // soft painted area, filled with marbled veins
        const fill = soft();
        const dabs = along(P, r * 0.4).map((q) => `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r)}" fill="${fill}"/>`).join('');
        defs.list.push(`<filter id="${id}a" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency="${f1(1000 / (1.1 * r)) / 1000}" numOctaves="4" seed="${(w.seed || 1) % 97}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -5 0 0 0 1.55" result="m"/><feGaussianBlur in="m" stdDeviation="${f1(r * 0.02)}" result="b"/><feComposite in="SourceGraphic" in2="b" operator="in"/></filter>`);
        return `<g ${tf} opacity="${f1(Math.min(1, s * 1.15))}"><g filter="url(#${id}a)">${dabs}</g></g>`;
      }
      case 'bleach':
      case 'grime': {
        const bleach = w.kind === 'bleach';
        const pts = along(P, r * (bleach ? 0.9 : 0.5));
        const shapes = pts.map((q) => {
          let h = `<path d="${blob(R, q.x + (R() - 0.5) * r * 0.6, q.y + (R() - 0.5) * r * 0.6, r * (0.55 + 0.5 * R()), 9, 0.5)}"/>`;
          if (bleach && R() < 0.8) for (let k = 0; k < 3; k++) { const a = R() * PI * 2, d = r * (1 + R() * 0.9); h += `<path d="${blob(R, q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, r * (0.1 + 0.18 * R()), 7, 0.4)}"/>`; }
          return h;
        }).join('');
        return `<g ${tf} opacity="${f1(s * (bleach ? 0.82 : 0.42))}"><g fill="${bleach ? '#fbfaf4' : '#4b3b26'}" ${blur(r * (bleach ? 0.1 : 0.35))}>${shapes}</g></g>`;
      }
      case 'whiskers': {
        let h = '';
        for (const c of P) {
          const k = 5 + Math.floor(R() * 3);
          for (let i = 0; i < k; i++) {
            const yo = ((i + 0.5) / k - 0.5) * r * 1.1 + (R() - 0.5) * r * 0.12;
            const L = r * (1.1 + R() * 0.9) * (1 - Math.abs(yo) / r * 0.35);
            const x0 = c.x - L * (0.35 + R() * 0.2), x1 = x0 + L, sag = r * (0.06 + R() * 0.1);
            h += `<path d="M${f1(x0)} ${f1(c.y + yo)}Q${f1((x0 + x1) / 2)} ${f1(c.y + yo + sag)} ${f1(x1)} ${f1(c.y + yo - r * 0.18)}" stroke-width="${f1(r * (0.05 + R() * 0.05))}"/>`;
          }
        }
        return `<g ${tf} opacity="${f1(s * 0.8)}"><g fill="none" stroke="#f4f1e9" stroke-linecap="round" ${blur(r * 0.035)}>${h}</g></g>`;
      }
      case 'rip': {
        let h = '';
        for (const c of P) {
          const wd = r * (1.6 + R() * 0.6), ht = r * (0.42 + R() * 0.2), K = 9;
          const top = [], bot = [];
          for (let i = 0; i <= K; i++) {
            const t = i / K, x = c.x - wd / 2 + wd * t, e = Math.sin(PI * t);
            top.push([x, c.y - (ht / 2) * e - (R() - 0.5) * ht * 0.25 * e]);
            bot.push([x, c.y + (ht / 2) * e + (R() - 0.5) * ht * 0.25 * e]);
          }
          const d = `M${top.map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L')}L${bot.reverse().map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L')}Z`;
          // worn halo, the dark opening, white weft threads across it, and loose fibres at the edges
          h += `<path d="${blob(R, c.x, c.y, wd * 0.62, 10, 0.25)}" fill="#f5f2ea" opacity=".35" ${blur(r * 0.25)}/>`;
          h += `<path d="${d}" fill="#20242c" opacity=".9"/>`;
          const nt = 5 + Math.floor(R() * 4);
          for (let i = 0; i < nt; i++) {
            const y = c.y + ((i + 0.5) / nt - 0.5) * ht * 0.9, x0 = c.x - wd / 2 + R() * wd * 0.12, x1 = c.x + wd / 2 - R() * wd * 0.12;
            h += `<path d="M${f1(x0)} ${f1(y)}Q${f1((x0 + x1) / 2)} ${f1(y + (R() - 0.3) * ht * 0.35)} ${f1(x1)} ${f1(y + (R() - 0.5) * ht * 0.15)}" fill="none" stroke="#f1ede3" stroke-width="${f1(r * (0.05 + R() * 0.03))}" stroke-linecap="round"/>`;
          }
          for (let i = 0; i < 22; i++) {
            const t = R(), x = c.x - wd / 2 + wd * t, e = Math.sin(PI * t), up = R() < 0.5, y = c.y + (up ? -1 : 1) * (ht / 2) * e, len = r * (0.08 + R() * 0.18);
            h += `<path d="M${f1(x)} ${f1(y)}l${f1((R() - 0.5) * len)} ${f1((up ? 1 : -1) * len)}" stroke="#e9e3d5" stroke-width="${f1(r * 0.025)}" fill="none"/>`;
          }
        }
        return `<g ${tf} opacity="${f1(0.55 + s * 0.45)}">${h}</g>`;
      }
      case 'holering':
      case 'fray': {
        // loose threads along a line (a hem, or the edge of a hole)
        const ring = w.kind === 'holering';
        const pts = along(ring ? [...P, P[0]] : P, r * 0.09);
        let h = '';
        if (!ring) h += along(P, r * 0.5).map((q) => `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r * 0.7)}" fill="${soft()}" opacity=".45"/>`).join('');
        for (const q of pts) {
          const dx = q.dx ?? 1, dy = q.dy ?? 0, sgn = ring ? 1 : R() < 0.5 ? 1 : -1;
          const nx = -dy * sgn, ny = dx * sgn, len = r * (ring ? 0.15 + R() * 0.35 : 0.25 + R() * 0.7);
          h += `<path d="M${f1(q.x - nx * len * 0.3)} ${f1(q.y - ny * len * 0.3)}q${f1(nx * len * 0.5 + (R() - 0.5) * len * 0.4)} ${f1(ny * len * 0.5 + (R() - 0.5) * len * 0.4)} ${f1(nx * len)} ${f1(ny * len)}" fill="none" stroke="#ece7db" stroke-width="${f1(r * (0.02 + R() * 0.025))}" stroke-linecap="round"/>`;
        }
        return `<g ${tf} opacity="${f1(0.5 + s * 0.5)}">${h}</g>`;
      }
    }
    return '';
  };

  /* an irregular hole outline (page points) around p, radius r (page px) */
  D.holePolygon = (p, r, seed) => {
    const R = rng(seed), k = 14;
    const rot = R() * PI;
    return Array.from({ length: k }, (_, i) => {
      const a = (i / k) * PI * 2, rr = r * (0.7 + 0.3 * R());
      return { x: p.x + Math.cos(a + rot) * rr * 1.25, y: p.y + Math.sin(a + rot) * rr * 0.8 };
    });
  };
})();
