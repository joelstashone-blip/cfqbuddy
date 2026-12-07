/* Atelier — procedural fabric & print library (SVG patterns). */
(function () {
  const F = (window.Fabrics = {});

  const rect = (x, y, w, h, c, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`;
  const circ = (x, y, r, c, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`;
  const line = (d, c, w, o = 1) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"${o < 1 ? ` stroke-opacity="${o}"` : ''} stroke-linecap="square"/>`;

  /* Each kind: (bg, c1, c2) => {w, h, body} */
  F.kinds = {
    stripes: { label: 'Stripes', gen: (b, c1) => ({ w: 20, h: 20, body: rect(0, 0, 20, 20, b) + rect(0, 0, 10, 20, c1) }) },
    breton: { label: 'Breton stripe', gen: (b, c1) => ({ w: 24, h: 24, body: rect(0, 0, 24, 24, b) + rect(0, 0, 24, 7, c1) }) },
    pinstripe: { label: 'Pinstripe', gen: (b, c1) => ({ w: 14, h: 14, body: rect(0, 0, 14, 14, b) + rect(0, 0, 1.1, 14, c1) }) },
    gingham: {
      label: 'Gingham',
      gen: (b, c1) => ({ w: 20, h: 20, body: rect(0, 0, 20, 20, b) + rect(0, 0, 10, 20, c1, 0.5) + rect(0, 0, 20, 10, c1, 0.5) }),
    },
    tartan: {
      label: 'Tartan plaid',
      gen: (b, c1, c2) => ({
        w: 48,
        h: 48,
        body:
          rect(0, 0, 48, 48, b) +
          rect(0, 0, 16, 48, c1, 0.55) + rect(0, 0, 48, 16, c1, 0.55) +
          rect(24, 0, 3, 48, c2, 0.8) + rect(0, 24, 48, 3, c2, 0.8) +
          rect(36, 0, 1.2, 48, c1, 0.9) + rect(0, 36, 48, 1.2, c1, 0.9) +
          rect(6, 0, 1, 48, b, 0.7) + rect(0, 6, 48, 1, b, 0.7),
      }),
    },
    windowpane: {
      label: 'Windowpane check',
      gen: (b, c1) => ({ w: 40, h: 40, body: rect(0, 0, 40, 40, b) + rect(0, 0, 1.6, 40, c1) + rect(0, 0, 40, 1.6, c1) }),
    },
    checker: { label: 'Checkerboard', gen: (b, c1) => ({ w: 20, h: 20, body: rect(0, 0, 20, 20, b) + rect(0, 0, 10, 10, c1) + rect(10, 10, 10, 10, c1) }) },
    polka: { label: 'Polka dot', gen: (b, c1) => ({ w: 20, h: 20, body: rect(0, 0, 20, 20, b) + circ(5, 5, 3, c1) + circ(15, 15, 3, c1) }) },
    microdot: { label: 'Micro dot', gen: (b, c1) => ({ w: 10, h: 10, body: rect(0, 0, 10, 10, b) + circ(2.5, 2.5, 0.9, c1) + circ(7.5, 7.5, 0.9, c1) }) },
    houndstooth: {
      label: 'Houndstooth',
      gen: (b, c1) => {
        const rows = ['11110001', '11110011', '11110111', '11111111', '11100000', '11000000', '10000000', '00000000'];
        let s = rect(0, 0, 16, 16, b);
        rows.forEach((r, y) => [...r].forEach((v, x) => { if (v === '1') s += rect(x * 2, y * 2, 2.05, 2.05, c1); }));
        return { w: 16, h: 16, body: s };
      },
    },
    herringbone: {
      label: 'Herringbone',
      gen: (b, c1) => {
        let d = '';
        for (let y = -20; y <= 40; y += 5) d += `M0 ${y + 10}L10 ${y}M10 ${y}L20 ${y + 10}`;
        return { w: 20, h: 20, body: rect(0, 0, 20, 20, b) + line(d, c1, 1.6, 0.85) };
      },
    },
    chevron: {
      label: 'Chevron',
      gen: (b, c1) => ({ w: 24, h: 14, body: rect(0, 0, 24, 14, b) + line('M-6 13L6 1L18 13L30 1', c1, 4) }),
    },
    denim: {
      label: 'Denim twill',
      gen: (b, c1) => ({
        w: 6,
        h: 6,
        body: rect(0, 0, 6, 6, b) + line('M-3 3L3 -3M0 6L6 0M3 9L9 3', c1, 1.1, 0.35),
      }),
    },
    knit: {
      label: 'Knit / jersey',
      gen: (b, c1) => ({ w: 10, h: 10, body: rect(0, 0, 10, 10, b) + line('M0.5 0L5 5L9.5 0M0.5 5L5 10L9.5 5', c1, 1.2, 0.55) }),
    },
    rib: { label: 'Rib knit', gen: (b, c1) => ({ w: 8, h: 8, body: rect(0, 0, 8, 8, b) + rect(0, 0, 3, 8, c1, 0.35) }) },
    corduroy: {
      label: 'Corduroy',
      gen: (b, c1) => ({ w: 8, h: 8, body: rect(0, 0, 8, 8, b) + rect(0, 0, 4, 8, c1, 0.25) + rect(3.2, 0, 0.8, 8, c1, 0.6) }),
    },
    quilted: {
      label: 'Quilted diamond',
      gen: (b, c1) => ({ w: 30, h: 30, body: rect(0, 0, 30, 30, b) + line('M0 0L30 30M30 0L0 30', c1, 1, 0.6) }),
    },
    argyle: {
      label: 'Argyle',
      gen: (b, c1, c2) => ({
        w: 40,
        h: 60,
        body:
          rect(0, 0, 40, 60, b) +
          `<path d="M20 0L40 30L20 60L0 30Z" fill="${c1}"/>` +
          `<path d="M0 0L20 30L0 60M40 0L20 30L40 60" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="3 2"/>`,
      }),
    },
    leopard: {
      label: 'Leopard',
      gen: (b, c1, c2) => {
        const spots = [[10, 12, 7, 5, 20], [36, 8, 6, 4, -30], [52, 30, 7, 5, 60], [24, 36, 6, 5, 10], [8, 52, 6, 4, -20], [44, 54, 5, 4, 40], [58, 6, 4, 3, 0]];
        let s = rect(0, 0, 64, 64, b);
        for (const [x, y, rx, ry, a] of spots) {
          s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" fill="${c2}" fill-opacity=".55"/>`;
          s += `<ellipse cx="${x}" cy="${y}" rx="${rx + 1.5}" ry="${ry + 1.5}" transform="rotate(${a} ${x} ${y})" fill="none" stroke="${c1}" stroke-width="2.2" stroke-dasharray="7 4"/>`;
        }
        return { w: 64, h: 64, body: s };
      },
    },
    camo: {
      label: 'Camouflage',
      gen: (b, c1, c2) => {
        const blobs = [[10, 10, 16, 9, c1], [50, 20, 18, 10, c2], [30, 48, 20, 11, c1], [70, 60, 16, 9, c2], [6, 70, 14, 10, c2], [64, 0, 12, 8, c1], [64, 80, 12, 8, c1]];
        let s = rect(0, 0, 80, 80, b);
        for (const [x, y, rx, ry, c] of blobs) s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${(x * 7) % 60 - 30} ${x} ${y})" fill="${c}"/>`;
        return { w: 80, h: 80, body: s };
      },
    },
    floral: {
      label: 'Ditsy floral',
      gen: (b, c1, c2) => {
        const flower = (x, y, r) => {
          let s = '';
          for (let i = 0; i < 5; i++) {
            const a = (i * 72 * Math.PI) / 180;
            s += circ(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, c1);
          }
          return s + circ(x, y, r * 0.55, c2);
        };
        const leaf = (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="1.8" transform="rotate(${a} ${x} ${y})" fill="${c2}" fill-opacity=".7"/>`;
        return { w: 40, h: 40, body: rect(0, 0, 40, 40, b) + flower(10, 10, 3.6) + flower(30, 30, 2.6) + leaf(22, 12, 30) + leaf(10, 28, -40) + leaf(36, 4, 70) };
      },
    },
    paisley: {
      label: 'Paisley',
      gen: (b, c1, c2) => {
        const drop = (x, y, a, s) =>
          `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0C10 -2 14 10 6 16C0 20 -8 16 -8 8C-8 2 -4 0 0 0C-3 -6 -2 -12 4 -16C0 -10 -1 -5 0 0Z" fill="${c1}"/><circle cx="0" cy="9" r="3" fill="${c2}"/><circle cx="0" cy="9" r="5.5" fill="none" stroke="${c2}" stroke-width=".8" stroke-dasharray="1.5 1.5"/></g>`;
        return { w: 50, h: 50, body: rect(0, 0, 50, 50, b) + drop(14, 16, 20, 0.9) + drop(38, 38, 200, 0.75) + circ(40, 10, 1.6, c2) + circ(10, 42, 1.6, c2) };
      },
    },
    geometric: {
      label: 'Geo triangles',
      gen: (b, c1, c2) => ({
        w: 30,
        h: 26,
        body: rect(0, 0, 30, 26, b) + `<path d="M0 26L15 0L30 26Z" fill="${c1}"/><path d="M15 26L22.5 13L30 26Z" fill="${c2}"/>`,
      }),
    },
    waves: {
      label: 'Waves',
      gen: (b, c1) => ({ w: 30, h: 12, body: rect(0, 0, 30, 12, b) + line('M0 6C7.5 0 7.5 0 15 6S22.5 12 30 6', c1, 2.2) }),
    },
    leather: {
      label: 'Leather grain',
      gen: (b, c1) => {
        let s = rect(0, 0, 40, 40, b);
        const pts = [[4, 6], [14, 3], [27, 8], [36, 4], [8, 18], [20, 15], [31, 20], [3, 30], [15, 28], [26, 33], [37, 31], [12, 38]];
        for (const [x, y] of pts) s += `<path d="M${x - 3} ${y}q3 -2 6 0" stroke="${c1}" stroke-width=".7" fill="none" stroke-opacity=".5"/>`;
        return { w: 40, h: 40, body: s };
      },
    },
    sequin: {
      label: 'Sequins',
      gen: (b, c1, c2) => {
        let s = rect(0, 0, 16, 14, b);
        for (const [x, y] of [[0, 0], [8, 7], [16, 0], [0, 14], [16, 14]]) s += circ(x, y, 3.6, c1) + circ(x - 1, y - 1, 1.2, c2, 0.8);
        return { w: 16, h: 14, body: s };
      },
    },
    image: { label: 'Custom image', gen: () => ({ w: 100, h: 100, body: '' }) },
  };

  /* ---------------- material textures (one colour in, shading derived) ---------------- */
  const shade = (hex, dl) => {
    const [h, s, l] = A.hexToHsl(hex);
    return A.hslToHex(h, s, A.clamp(l + dl, 0, 100));
  };
  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const noise = (w, h, n, col, rmax, op, seed) => {
    const r = rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(0.3 + r() * rmax).toFixed(2)}" fill="${col}" fill-opacity="${(op * (0.4 + r() * 0.6)).toFixed(2)}"/>`;
    return s;
  };
  const tex = (label, gen) => ({ label, gen, texture: true });
  Object.assign(F.kinds, {
    plain: tex('Plain weave', (c) => ({ w: 4, h: 4, body: rect(0, 0, 4, 4, c) + rect(0, 0, 2, 2, shade(c, 5), 0.6) + rect(2, 2, 2, 2, shade(c, -5), 0.6) })),
    jersey: tex('Jersey knit', (c) => ({ w: 6, h: 6, body: rect(0, 0, 6, 6, c) + line('M0.3 0L3 3L5.7 0M0.3 3L3 6L5.7 3', shade(c, -9), 0.8, 0.7) })),
    twill: tex('Twill', (c) => ({ w: 5, h: 5, body: rect(0, 0, 5, 5, c) + line('M-2.5 2.5L2.5 -2.5M0 5L5 0M2.5 7.5L7.5 2.5', shade(c, -10), 1, 0.6) })),
    denimtex: tex('Denim', (c) => ({ w: 6, h: 6, body: rect(0, 0, 6, 6, c) + line('M-3 3L3 -3M0 6L6 0M3 9L9 3', shade(c, 28), 1, 0.45) + noise(6, 6, 3, shade(c, 35), 0.4, 0.5, 7) })),
    linen: tex('Linen slub', (c) => {
      const r = rng(3);
      let s = rect(0, 0, 30, 30, c);
      for (let i = 0; i < 14; i++) {
        const y = (r() * 30).toFixed(1), x = (r() * 30).toFixed(1);
        s += `<rect x="${x}" y="${y}" width="${(4 + r() * 12).toFixed(1)}" height=".7" fill="${r() > 0.5 ? shade(c, 8) : shade(c, -8)}" fill-opacity=".7"/>`;
        s += `<rect x="${(r() * 30).toFixed(1)}" y="${(r() * 30).toFixed(1)}" width=".7" height="${(4 + r() * 12).toFixed(1)}" fill="${shade(c, -6)}" fill-opacity=".5"/>`;
      }
      return { w: 30, h: 30, body: s };
    }),
    canvas: tex('Canvas', (c) => ({ w: 6, h: 6, body: rect(0, 0, 6, 6, c) + rect(0, 0, 3, 3, shade(c, 7)) + rect(3, 3, 3, 3, shade(c, 7)) + rect(0, 2.6, 6, 0.5, shade(c, -10), 0.5) + rect(2.6, 0, 0.5, 6, shade(c, -10), 0.5) })),
    satin: tex('Satin sheen', (c) => {
      let s = rect(0, 0, 120, 120, c);
      [[10, 14, 0.18], [30, 6, 0.3], [40, 22, 0.12], [75, 10, 0.25], [92, 18, 0.1]].forEach(([x, w, o]) => (s += `<path d="M${x} 0h${w}l-${60} 120h-${w}z" fill="${shade(c, 30)}" fill-opacity="${o}"/><path d="M${x + 120} 0h${w}l-60 120h-${w}z" fill="${shade(c, 30)}" fill-opacity="${o}"/>`));
      return { w: 120, h: 120, body: s };
    }),
    lame: tex('Metallic lamé', (c) => {
      let s = rect(0, 0, 60, 60, c);
      for (let i = 0; i < 6; i++) s += `<path d="M${i * 10} 0h4l-30 60h-4z" fill="${i % 2 ? shade(c, 40) : shade(c, -15)}" fill-opacity=".45"/><path d="M${i * 10 + 60} 0h4l-30 60h-4z" fill="${i % 2 ? shade(c, 40) : shade(c, -15)}" fill-opacity=".45"/>`;
      return { w: 60, h: 60, body: s + noise(60, 60, 30, '#ffffff', 0.5, 0.6, 11) };
    }),
    sheer: tex('Sheer chiffon', (c) => ({ w: 8, h: 8, body: rect(0, 0, 8, 8, c, 0.45) + rect(0, 0, 8, 0.4, shade(c, -10), 0.35) + rect(0, 0, 0.4, 8, shade(c, -10), 0.35) })),
    organza: tex('Organza', (c) => ({ w: 40, h: 40, body: rect(0, 0, 40, 40, c, 0.5) + `<path d="M0 30L30 0h8L0 38z" fill="#fff" fill-opacity=".18"/>` })),
    meshfine: tex('Tulle net', (c) => ({ w: 6, h: 5.2, body: rect(0, 0, 6, 5.2, c, 0.18) + `<path d="M0 0L3 5.2L6 0M0 5.2h6" fill="none" stroke="${c}" stroke-width=".5" stroke-opacity=".9"/>` })),
    mesh: tex('Sports mesh', (c) => ({ w: 8, h: 8, body: `<path fill-rule="evenodd" fill="${c}" d="M0 0h8v8H0zM2 2.5a1.6 1.6 0 1 0 0.01 0zM6 6.5a1.6 1.6 0 1 0 0.01 0z"/>` })),
    crepe: tex('Crepe', (c) => ({ w: 24, h: 24, body: rect(0, 0, 24, 24, c) + noise(24, 24, 60, shade(c, -12), 0.6, 0.55, 5) + noise(24, 24, 40, shade(c, 10), 0.5, 0.5, 9) })),
    velvet: tex('Velvet pile', (c) => ({ w: 40, h: 40, body: rect(0, 0, 40, 40, c) + `<path d="M0 10Q20 0 40 12V26Q20 16 0 30Z" fill="${shade(c, 12)}" fill-opacity=".35"/>` + noise(40, 40, 70, shade(c, -15), 0.7, 0.5, 21) })),
    cordtex: tex('Corduroy wale', (c) => ({ w: 6, h: 6, body: rect(0, 0, 6, 6, c) + rect(0, 0, 3, 6, shade(c, 9)) + rect(2.6, 0, 0.8, 6, shade(c, -14), 0.8) })),
    flannel: tex('Brushed flannel', (c) => ({ w: 20, h: 20, body: rect(0, 0, 20, 20, c) + noise(20, 20, 45, shade(c, 10), 0.8, 0.45, 2) + noise(20, 20, 30, shade(c, -10), 0.8, 0.4, 4) })),
    worsted: tex('Worsted suiting', (c) => ({ w: 4, h: 4, body: rect(0, 0, 4, 4, c) + line('M-2 2L2 -2M0 4L4 0M2 6L6 2', shade(c, 8), 0.6, 0.5) })),
    tweedtex: tex('Tweed', (c) => {
      const r = rng(8);
      let s = rect(0, 0, 24, 24, c) + line('M-12 12L12 -12M0 24L24 0M12 36L36 12M-6 6L6 -6M6 30L30 6', shade(c, -14), 1.2, 0.5);
      for (let i = 0; i < 26; i++) s += `<rect x="${(r() * 24).toFixed(1)}" y="${(r() * 24).toFixed(1)}" width="${(0.8 + r() * 2).toFixed(1)}" height=".8" fill="${['#e9dfc9', '#2b2b2b', shade(c, 25), '#a84b3c', '#5c7a96'][i % 5]}" fill-opacity=".8"/>`;
      return { w: 24, h: 24, body: s };
    }),
    knitbig: tex('Chunky knit', (c) => ({ w: 14, h: 14, body: rect(0, 0, 14, 14, shade(c, -12)) + `<path d="M0.8 0Q3.5 3.5 6.6 7Q3.5 7 0.8 0ZM13.2 0Q10.5 3.5 7.4 7Q10.5 7 13.2 0ZM0.8 7Q3.5 10.5 6.6 14Q3.5 14 0.8 7ZM13.2 7Q10.5 10.5 7.4 14Q10.5 14 13.2 7Z" fill="${c}"/>` })),
    ribtex: tex('Rib knit', (c) => ({ w: 5, h: 5, body: rect(0, 0, 5, 5, c) + rect(0, 0, 2, 5, shade(c, -12), 0.8) + rect(3, 0, 0.6, 5, shade(c, 10), 0.6) })),
    fleece: tex('Fleece / terry', (c) => ({ w: 16, h: 16, body: rect(0, 0, 16, 16, c) + noise(16, 16, 40, shade(c, 12), 1.1, 0.5, 13) + noise(16, 16, 25, shade(c, -8), 1, 0.35, 17) })),
    spandex: tex('Performance knit', (c) => ({ w: 80, h: 80, body: rect(0, 0, 80, 80, c) + `<path d="M0 50Q40 20 80 46V60Q40 34 0 64Z" fill="#fff" fill-opacity=".12"/>` + line('M0 2H80M0 6H80', shade(c, -6), 0.4, 0.3) })),
    ripstop: tex('Ripstop nylon', (c) => ({ w: 10, h: 10, body: rect(0, 0, 10, 10, c) + rect(0, 0, 10, 0.7, shade(c, -12), 0.7) + rect(0, 0, 0.7, 10, shade(c, -12), 0.7) + `<rect width="10" height="10" fill="#fff" fill-opacity=".05"/>` })),
    quilt: tex('Quilted puffer', (c) => ({ w: 40, h: 22, body: rect(0, 0, 40, 22, c) + `<rect y="2" width="40" height="8" fill="#fff" fill-opacity=".16"/><rect y="16" width="40" height="6" fill="#000" fill-opacity=".14"/>` + line('M0 21.5H40', shade(c, -30), 0.9, 0.8) })),
    leathertex: tex('Leather grain', (c) => {
      let s = rect(0, 0, 40, 40, c) + `<path d="M0 15Q20 5 40 18V24Q20 12 0 26Z" fill="#fff" fill-opacity=".08"/>`;
      const r = rng(4);
      for (let i = 0; i < 22; i++) {
        const x = r() * 40, y = r() * 40;
        s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q2 -1.2 4 0" stroke="${shade(c, -15)}" stroke-width=".6" fill="none" stroke-opacity=".55"/>`;
      }
      return { w: 40, h: 40, body: s };
    }),
    suede: tex('Suede nap', (c) => ({ w: 30, h: 30, body: rect(0, 0, 30, 30, c) + noise(30, 30, 90, shade(c, -10), 0.6, 0.45, 23) + `<path d="M0 8Q15 0 30 10V18Q15 8 0 20Z" fill="#fff" fill-opacity=".07"/>` })),
    fur: tex('Faux fur', (c) => {
      const r = rng(31);
      let s = rect(0, 0, 30, 30, shade(c, -10));
      for (let i = 0; i < 60; i++) {
        const x = r() * 30, y = r() * 30, a = r() * 0.8 - 0.4;
        s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.sin(a) * 6).toFixed(1)} ${(Math.cos(a) * 6).toFixed(1)}" stroke="${r() > 0.4 ? shade(c, 10) : c}" stroke-width="1.1" stroke-linecap="round"/>`;
      }
      return { w: 30, h: 30, body: s };
    }),
    lacetex: tex('Lace', (c) => ({
      w: 30,
      h: 30,
      body:
        rect(0, 0, 30, 30, c, 0.18) +
        `<g fill="none" stroke="${c}" stroke-width=".9"><circle cx="15" cy="15" r="6"/><circle cx="15" cy="15" r="2.5"/><path d="M15 9v-4M15 21v4M9 15h-4M21 15h4M10.8 10.8l-3-3M19.2 19.2l3 3M19.2 10.8l3-3M10.8 19.2l-3 3"/><circle cx="0" cy="0" r="4"/><circle cx="30" cy="0" r="4"/><circle cx="0" cy="30" r="4"/><circle cx="30" cy="30" r="4"/></g><path d="M0 7.5L7.5 0M22.5 0L30 7.5M0 22.5L7.5 30M22.5 30L30 22.5" stroke="${c}" stroke-width=".4"/>`,
    })),
    sequintex: tex('Sequins', (c) => {
      let s = rect(0, 0, 12, 10, shade(c, -20));
      for (const [x, y] of [[0, 0], [6, 5], [12, 0], [0, 10], [12, 10]]) s += circ(x, y, 3, c) + circ(x - 0.8, y - 0.8, 1, '#fff', 0.55);
      return { w: 12, h: 10, body: s };
    }),
  });

  /* Real-world materials: what the designer picks. tex = texture kind used to draw it. */
  F.materials = [
    ['cotton-poplin', 'Cotton poplin', 'Wovens', '100% cotton', '110–130 g/m²', 'None', 'Crisp', 'Matte', 'Machine wash 40°C, iron hot', 'Shirts, blouses, shirt dresses', 'plain'],
    ['cotton-twill', 'Cotton twill (chino)', 'Wovens', '98% cotton, 2% elastane', '220–280 g/m²', 'Slight', 'Structured', 'Matte', 'Machine wash 30°C', 'Chinos, jackets, skirts', 'twill'],
    ['denim', 'Denim', 'Wovens', '99% cotton, 1% elastane', '340–410 g/m² (12–14 oz)', 'Slight', 'Structured', 'Matte', 'Wash cold inside out', 'Jeans, jackets, overalls', 'denimtex'],
    ['linen', 'Linen', 'Wovens', '100% linen', '150–190 g/m²', 'None', 'Relaxed, crisp', 'Matte', 'Machine wash 40°C, iron damp', 'Summer shirts, trousers, dresses', 'linen'],
    ['canvas', 'Canvas', 'Wovens', '100% cotton', '300–400 g/m²', 'None', 'Stiff', 'Matte', 'Machine wash 30°C', 'Workwear, bags, chore jackets', 'canvas'],
    ['crepe', 'Crepe', 'Wovens', '100% polyester', '140–200 g/m²', 'Slight', 'Fluid', 'Soft', 'Machine wash 30°C gentle', 'Dresses, blouses, tailored trousers', 'crepe'],
    ['wool-suiting', 'Wool suiting', 'Wovens', '100% worsted wool', '220–260 g/m²', 'None', 'Smooth, tailored', 'Subtle', 'Dry clean', 'Suits, trousers, blazers', 'worsted'],
    ['wool-flannel', 'Wool flannel', 'Wovens', '100% wool', '260–320 g/m²', 'None', 'Soft, structured', 'Matte', 'Dry clean', 'Coats, trousers, skirts', 'flannel'],
    ['tweed', 'Tweed', 'Wovens', '100% wool', '350–450 g/m²', 'None', 'Stiff, textured', 'Matte', 'Dry clean', 'Jackets, coats, skirts', 'tweedtex'],
    ['silk-charmeuse', 'Silk charmeuse', 'Silks & satins', '100% silk', '70–90 g/m²', 'None', 'Very fluid', 'High lustre', 'Dry clean or hand wash cold', 'Slip dresses, blouses, lingerie', 'satin'],
    ['satin', 'Satin', 'Silks & satins', '100% polyester', '90–120 g/m²', 'None', 'Fluid', 'High lustre', 'Hand wash cold', 'Eveningwear, linings, bomber jackets', 'satin'],
    ['lame', 'Metallic lamé', 'Silks & satins', '70% polyester, 30% metallic', '90–140 g/m²', 'None', 'Fluid', 'Metallic', 'Hand wash cold, do not iron', 'Party and stage wear', 'lame'],
    ['chiffon', 'Chiffon', 'Sheers', '100% polyester', '40–60 g/m²', 'None', 'Floaty, sheer', 'Soft', 'Hand wash cold', 'Overlays, blouses, scarves', 'sheer'],
    ['organza', 'Organza', 'Sheers', '100% silk', '30–50 g/m²', 'None', 'Crisp, sheer', 'Slight sheen', 'Dry clean', 'Overlays, bridal, sculptural sleeves', 'organza'],
    ['tulle', 'Tulle', 'Sheers', '100% nylon', '15–25 g/m²', 'Slight', 'Airy netting', 'Matte', 'Hand wash cold', 'Petticoats, skirts, veils', 'meshfine'],
    ['lace', 'Lace', 'Sheers', '100% nylon', '60–120 g/m²', 'Slight', 'Soft, open', 'Matte', 'Hand wash cold', 'Dresses, lingerie, trims', 'lacetex'],
    ['cotton-jersey', 'Cotton jersey', 'Knits', '95% cotton, 5% elastane', '150–180 g/m²', '2-way', 'Soft, fluid', 'Matte', 'Machine wash 30°C', 'T-shirts, dresses, leggings', 'jersey'],
    ['rib-knit', 'Rib knit', 'Knits', '95% cotton, 5% elastane', '200–260 g/m²', '4-way', 'Body-hugging', 'Matte', 'Machine wash 30°C', 'Cuffs, collars, fitted tops', 'ribtex'],
    ['fleece', 'Fleece / French terry', 'Knits', '80% cotton, 20% polyester', '280–340 g/m²', '2-way', 'Soft, lofty', 'Matte', 'Machine wash 30°C', 'Hoodies, sweatshirts, joggers', 'fleece'],
    ['knitwear', 'Wool knit', 'Knits', '100% merino wool', '7–12 gauge', '4-way', 'Soft', 'Matte', 'Hand wash cold, dry flat', 'Jumpers, cardigans, beanies', 'knitbig'],
    ['spandex', 'Performance spandex', 'Knits', '78% nylon, 22% elastane', '200–260 g/m²', '4-way', 'Compressive', 'Slight sheen', 'Machine wash cold, no softener', 'Activewear, swimwear, leggings', 'spandex'],
    ['mesh', 'Sports mesh', 'Knits', '100% polyester', '100–140 g/m²', '2-way', 'Light, breathable', 'Matte', 'Machine wash 30°C', 'Jerseys, linings, panels', 'mesh'],
    ['velvet', 'Velvet', 'Piles', '90% polyester, 10% elastane', '250–300 g/m²', '2-way', 'Heavy, fluid', 'Rich', 'Dry clean', 'Eveningwear, blazers, dresses', 'velvet'],
    ['corduroy', 'Corduroy', 'Piles', '100% cotton', '280–330 g/m²', 'None', 'Structured', 'Soft', 'Machine wash 30°C inside out', 'Trousers, jackets, skirts', 'cordtex'],
    ['faux-fur', 'Faux fur', 'Piles', '100% acrylic', '400–600 g/m²', 'None', 'Bulky', 'Soft', 'Dry clean', 'Coats, collars, trims', 'fur'],
    ['nylon-ripstop', 'Ripstop nylon', 'Technical', '100% nylon, DWR finish', '40–80 g/m²', 'None', 'Light, crisp', 'Slight sheen', 'Machine wash cold', 'Windbreakers, parkas, shells', 'ripstop'],
    ['puffer', 'Quilted puffer', 'Technical', 'Nylon shell, recycled down fill', '600–800 fill power', 'None', 'Lofty', 'Slight sheen', 'Machine wash cold, tumble dry low', 'Puffer jackets, gilets', 'quilt'],
    ['leather', 'Leather', 'Leathers', 'Lambskin leather', '0.6–0.9 mm', 'None', 'Supple', 'Satin', 'Specialist leather clean', 'Jackets, trousers, skirts', 'leathertex'],
    ['suede', 'Suede', 'Leathers', 'Goat suede', '0.7–1.0 mm', 'None', 'Soft', 'Matte nap', 'Specialist suede clean', 'Jackets, skirts, trims', 'suede'],
    ['sequin', 'Sequin', 'Embellished', 'Sequins on polyester mesh', '180–250 g/m²', 'Slight', 'Heavy, fluid', 'Sparkle', 'Hand wash cold, dry flat', 'Party dresses, tops', 'sequintex'],
  ].map(([id, name, cat, fibre, weight, stretch, drape, sheen, care, uses, texk]) => ({ id, name, cat, fibre, weight, stretch, drape, sheen, care, uses, tex: texk }));
  F.material = (id) => F.materials.find((m) => m.id === id);

  /* friendly colour names for tech packs */
  const NAMES = [
    ['Black', '#111111'], ['Charcoal', '#3a3a3c'], ['Grey', '#8a8d93'], ['Silver', '#c9ccd3'], ['White', '#ffffff'], ['Ivory', '#f6f1e6'],
    ['Cream', '#efe4cc'], ['Beige', '#d9c7a7'], ['Camel', '#b58a5a'], ['Tan', '#a97b4f'], ['Brown', '#6b4a32'], ['Chocolate', '#3d2b1f'],
    ['Navy', '#1c2a4a'], ['Indigo', '#26385e'], ['Denim blue', '#4a6b9a'], ['Sky blue', '#9cc3e4'], ['Cobalt', '#2a52be'], ['Teal', '#2f7f7a'],
    ['Forest green', '#2f5d50'], ['Olive', '#6b7046'], ['Sage', '#a3b18a'], ['Mint', '#bfe3cf'], ['Lime', '#b5d33d'], ['Mustard', '#d4a72c'],
    ['Yellow', '#f2d23a'], ['Orange', '#f29b38'], ['Rust', '#b5502b'], ['Red', '#c8202f'], ['Burgundy', '#7a1f2b'], ['Berry', '#8c2752'],
    ['Pink', '#e88aa8'], ['Blush', '#f6c9d3'], ['Lilac', '#c6b4e0'], ['Purple', '#6a3d9a'], ['Coral', '#f07c6a'], ['Gold', '#c9a34a'],
  ].map(([n, h]) => [n, A.hexToRgb(h)]);
  F.colorName = (hex) => {
    const [r, g, b] = A.hexToRgb(hex);
    let best = NAMES[0], bd = Infinity;
    for (const nm of NAMES) {
      const d = (nm[1][0] - r) ** 2 * 0.3 + (nm[1][1] - g) ** 2 * 0.59 + (nm[1][2] - b) ** 2 * 0.11;
      if (d < bd) { bd = d; best = nm; }
    }
    return best[0];
  };

  /* find or make the fabric for a material + colour (+ optional print) */
  F.forMaterial = (doc, matId, color, print, printColor) => {
    const m = F.material(matId);
    const kind = print && print !== 'none' ? print : m.tex;
    const colors = print && print !== 'none' ? [color, printColor || '#1a1a1a', A.isDark(color) ? '#f4efe6' : '#1a1a1a'] : [color, color, color];
    let f = doc.fabrics.find((x) => x.material === matId && x.kind === kind && x.colors[0].toLowerCase() === color.toLowerCase() && (!print || print === 'none' || (x.colors[1] || '').toLowerCase() === (printColor || '#1a1a1a').toLowerCase()));
    if (!f) {
      const pname = print && print !== 'none' ? ' ' + (F.kinds[print] || { label: print }).label.toLowerCase() : '';
      f = { id: 'f' + A.uid(), name: `${F.colorName(color)}${pname} ${m.name.toLowerCase()}`.replace(/^./, (c) => c.toUpperCase()), kind, colors, scale: 1, angle: 0, material: matId };
      doc.fabrics.push(f);
    }
    return f;
  };

  F.defaults = () =>
    [
      ['Indigo Denim', 'denim', ['#26385e', '#c9d4ea', '#ffffff']],
      ['Black Watch Tartan', 'tartan', ['#16302b', '#1d2f5a', '#0b0b0b']],
      ['Red Gingham', 'gingham', ['#ffffff', '#c8202f', '#000000']],
      ['Navy Breton', 'breton', ['#fbf8f1', '#1c2a4a', '#000000']],
      ['Classic Houndstooth', 'houndstooth', ['#f4f1ea', '#1b1b1b', '#000000']],
      ['Charcoal Pinstripe', 'pinstripe', ['#34363b', '#d7d7d7', '#000000']],
      ['Polka Noir', 'polka', ['#111111', '#f6f2ea', '#000000']],
      ['Camel Herringbone', 'herringbone', ['#b58a5a', '#5c4127', '#000000']],
      ['Heather Jersey', 'knit', ['#9b9fa6', '#6e737b', '#000000']],
      ['Olive Camo', 'camo', ['#6b7046', '#3f4428', '#a59c74']],
      ['Leopard', 'leopard', ['#d9a95b', '#2a1a0e', '#8a5a26']],
      ['Spring Ditsy', 'floral', ['#fff6ef', '#f08aa3', '#4f8a5b']],
      ['Paisley Bandana', 'paisley', ['#b3202a', '#ffffff', '#111111']],
      ['Tan Corduroy', 'corduroy', ['#a97b4f', '#5d3f22', '#000000']],
      ['Quilted Black', 'quilted', ['#1d1d1f', '#5d5d63', '#000000']],
      ['Preppy Argyle', 'argyle', ['#23395b', '#a7c4a0', '#f1e3c6']],
      ['Silver Sequin', 'sequin', ['#5a5e66', '#c9ccd3', '#ffffff']],
      ['Cognac Leather', 'leather', ['#8a4b22', '#2b160a', '#000000']],
    ].map(([name, kind, colors]) => ({ id: 'f' + Math.random().toString(36).slice(2, 8), name, kind, colors, scale: 1, angle: 0 }));

  /* Returns <pattern> markup for a fabric. assets: map id->dataURL */
  F.patternDef = (fab, assets, idPrefix = 'fab-') => {
    const id = idPrefix + fab.id;
    const s = fab.scale || 1, a = fab.angle || 0;
    const tf = `patternTransform="rotate(${a}) scale(${s})"`;
    if (fab.kind === 'image') {
      const src = assets && assets[fab.asset];
      const w = fab.w || 100, h = fab.h || 100;
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}" ${tf}>${src ? `<image href="${src}" xlink:href="${src}" width="${w}" height="${h}" preserveAspectRatio="none"/>` : rect(0, 0, w, h, '#ccc')}</pattern>`;
    }
    const k = F.kinds[fab.kind] || F.kinds.stripes;
    const [b, c1, c2] = fab.colors;
    const g = k.gen(b, c1, c2 || '#000');
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${g.w}" height="${g.h}" ${tf}>${g.body}</pattern>`;
  };

  F.swatchSVG = (fab, assets, size = 56) => {
    const pid = 'sw' + fab.id + Math.random().toString(36).slice(2, 5);
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><defs>${F.patternDef(fab, assets, pid)}</defs><rect width="${size}" height="${size}" fill="url(#${pid}${fab.id})"/></svg>`;
  };
})();
