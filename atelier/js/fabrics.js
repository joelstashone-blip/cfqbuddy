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
