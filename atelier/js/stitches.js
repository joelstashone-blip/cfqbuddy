/* Atelier — stitch types. Simple ones are dash patterns; the rest are drawn as real
   geometry along the line (zigzag, overlock, twin needle, chain, cross, blanket…). */
(() => {
  'use strict';
  const St = (window.Stitches = {});

  /* [id, name, group, description] */
  St.list = [
    ['solid', 'Solid line', 'Lines', 'A plain line for outlines and seams'],
    ['dashed', 'Dashed', 'Lines', 'For fold lines and hidden edges'],
    ['long', 'Long dash', 'Lines', 'For centre lines and grain lines'],
    ['dotted', 'Dotted', 'Lines', 'For guides and placement marks'],
    ['stitch', 'Topstitch (single needle)', 'Machine stitches', 'A lockstitch row along an edge or seam. Common on shirts, jeans and bags'],
    ['twin', 'Twin-needle topstitch', 'Machine stitches', 'Two parallel rows. Used on jeans seams, hems and yokes'],
    ['triple', 'Triple-needle', 'Machine stitches', 'Three rows. Used on workwear and denim waistbands'],
    ['cover', 'Coverstitch', 'Machine stitches', 'Twin rows with a looper underneath. The usual hem on T-shirts and knits'],
    ['zigzag', 'Zigzag', 'Machine stitches', 'A stretchy stitch for knits, elastic and lingerie'],
    ['satin', 'Satin stitch / bartack', 'Machine stitches', 'A dense zigzag for buttonholes, bartacks and appliqué'],
    ['overlock', 'Overlock (serged edge)', 'Machine stitches', 'Wraps and trims a raw edge. Used on seam allowances and knit seams'],
    ['flatlock', 'Flatlock', 'Machine stitches', 'A flat, ladder-like seam for activewear and base layers'],
    ['chain', 'Chain stitch', 'Machine stitches', 'Looped stitch used on jean hems and for embroidery'],
    ['blind', 'Blind hem', 'Machine stitches', 'Almost invisible from the right side. Used on trousers and skirts'],
    ['saddle', 'Saddle stitch', 'Hand stitches', 'A heavy, slanted stitch for leather and bold decorative topstitching'],
    ['running', 'Running stitch (sashiko)', 'Hand stitches', 'Even hand stitches for sashiko and visible mending'],
    ['backstitch', 'Backstitch', 'Hand stitches', 'A strong hand stitch for outlines'],
    ['cross', 'Cross stitch', 'Hand stitches', 'Decorative X stitches for embroidery and folk details'],
    ['blanket', 'Blanket stitch', 'Hand stitches', 'Finishes a raw edge on blankets, felt and wool'],
    ['herringbone', 'Herringbone (catch stitch)', 'Hand stitches', 'Crossed stitches for hems in heavy or stretchy fabric'],
    ['feather', 'Feather stitch', 'Hand stitches', 'A branching decorative embroidery stitch'],
  ];
  St.GROUPS = ['Lines', 'Machine stitches', 'Hand stitches'];
  St.get = (id) => St.list.find((s) => s[0] === id);
  St.name = (id) => (St.get(id) || [id, id])[1];

  /* dash-array-only kinds */
  St.dash = (s) => {
    const w = s.width || 1;
    switch (s.dash) {
      case 'dashed': return `${w * 4} ${w * 3}`;
      case 'dotted': return `0.01 ${w * 2.4}`;
      case 'stitch': return `${Math.max(3, w * 3)} ${Math.max(2.5, w * 2.2)}`;
      case 'long': return `${w * 10} ${w * 4}`;
      case 'saddle': return `${Math.max(4, w * 3.5)} ${Math.max(2, w * 1.6)}`;
      case 'running': return `${Math.max(3, w * 3.2)} ${Math.max(3, w * 3.2)}`;
      case 'backstitch': return `${Math.max(3, w * 3)} ${Math.max(0.6, w * 0.5)}`;
      default: return null;
    }
  };
  /* kinds drawn as geometry */
  const GEO = new Set(['twin', 'triple', 'cover', 'zigzag', 'satin', 'overlock', 'flatlock', 'chain', 'blind', 'cross', 'blanket', 'herringbone', 'feather', 'saddle']);
  St.isGeo = (dash) => GEO.has(dash);

  /* ---- sampling a path with the browser's own geometry ---- */
  let meas = null;
  const measurer = () => {
    if (meas) return meas;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;left:-9999px;top:-9999px;visibility:hidden';
    meas = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.appendChild(meas);
    document.body.appendChild(svg);
    return meas;
  };
  const cache = new Map();
  const f = (n) => Math.round(n * 100) / 100;

  /* returns [{d, dash, width, cap}] — strokes to draw in the shape's local space */
  St.geometry = (d, dash, w) => {
    const key = dash + '|' + w + '|' + d;
    if (cache.has(key)) return cache.get(key);
    const r = build(d, dash, Math.max(0.5, w));
    if (cache.size > 400) cache.delete(cache.keys().next().value);
    cache.set(key, r);
    return r;
  };

  function build(d, kind, w) {
    const el = measurer();
    el.setAttribute('d', d);
    let L = 0;
    try { L = el.getTotalLength(); } catch (e) { return []; }
    if (!(L > 0)) return [];
    const at = (s) => {
      s = Math.max(0, Math.min(L, s));
      const p = el.getPointAtLength(s);
      const q = el.getPointAtLength(Math.min(L, s + 0.5));
      const o = el.getPointAtLength(Math.max(0, s - 0.5));
      let tx = q.x - o.x, ty = q.y - o.y;
      const n = Math.hypot(tx, ty) || 1;
      tx /= n; ty /= n;
      return { x: p.x, y: p.y, tx, ty, nx: -ty, ny: tx };
    };
    const off = (p, k, t = 0) => `${f(p.x + p.nx * k + p.tx * t)} ${f(p.y + p.ny * k + p.ty * t)}`;
    const N = (step) => Math.max(2, Math.round(L / step));
    const parallel = (k, step = Math.max(1.5, w)) => {
      const n = N(step);
      let s = '';
      for (let i = 0; i <= n; i++) s += (i ? 'L' : 'M') + off(at((i / n) * L), k);
      return s;
    };
    const stitchDash = `${Math.max(3, w * 3)} ${Math.max(2.5, w * 2.2)}`;
    const thin = w * 0.75;
    const out = [];
    const g = Math.max(1.6, w * 1.8); // gauge between needles
    switch (kind) {
      case 'twin':
        out.push({ d: parallel(-g / 2), dash: stitchDash, width: w }, { d: parallel(g / 2), dash: stitchDash, width: w });
        break;
      case 'triple':
        [-g, 0, g].forEach((k) => out.push({ d: parallel(k), dash: stitchDash, width: w * 0.9 }));
        break;
      case 'cover': {
        out.push({ d: parallel(-g / 2), dash: stitchDash, width: w }, { d: parallel(g / 2), dash: stitchDash, width: w });
        const p = g * 1.4, n = N(p);
        let s = '';
        for (let i = 0; i <= n; i++) s += (i ? 'L' : 'M') + off(at((i / n) * L), i % 2 ? g / 2 : -g / 2);
        out.push({ d: s, width: thin * 0.6, opacity: 0.45 });
        break;
      }
      case 'zigzag':
      case 'satin': {
        const amp = kind === 'satin' ? Math.max(1.6, w * 2) : Math.max(1.4, w * 1.6);
        const p = kind === 'satin' ? Math.max(0.6, w * 0.55) : Math.max(2.2, w * 2.4);
        const n = N(p);
        let s = '';
        for (let i = 0; i <= n; i++) s += (i ? 'L' : 'M') + off(at((i / n) * L), i % 2 ? amp : -amp);
        out.push({ d: s, width: kind === 'satin' ? thin * 0.8 : w * 0.85 });
        break;
      }
      case 'overlock': {
        const wd = Math.max(2.5, w * 3), p = Math.max(1.6, w * 1.6), n = N(p);
        let s = '';
        for (let i = 0; i <= n; i++) s += (i ? 'L' : 'M') + off(at((i / n) * L), i % 2 ? wd : 0);
        out.push({ d: parallel(0), width: w }, { d: s, width: thin * 0.7 }, { d: parallel(wd), width: thin * 0.7 });
        break;
      }
      case 'flatlock': {
        const wd = Math.max(2.5, w * 2.6), p = Math.max(2, w * 2), n = N(p);
        let s = '';
        for (let i = 0; i <= n; i++) {
          const q = at((i / n) * L);
          s += `M${off(q, -wd / 2)}L${off(q, wd / 2)}`;
        }
        out.push({ d: parallel(-wd / 2), width: thin }, { d: parallel(wd / 2), width: thin }, { d: s, width: thin * 0.8 });
        break;
      }
      case 'chain': {
        const p = Math.max(3, w * 3.2), n = N(p), rx = p * 0.62, ry = Math.max(0.9, w * 1.05);
        let s = '';
        for (let i = 0; i < n; i++) {
          const a = at((i / n) * L), b = at(((i + 1) / n) * L * 1 + 0);
          const rot = (Math.atan2(a.ty, a.tx) * 180) / Math.PI;
          s += `M${f(a.x)} ${f(a.y)}A${f(rx)} ${f(ry)} ${f(rot)} 1 1 ${f(b.x)} ${f(b.y)}A${f(rx)} ${f(ry)} ${f(rot)} 1 1 ${f(a.x)} ${f(a.y)}`;
        }
        out.push({ d: s, width: thin });
        break;
      }
      case 'blind': {
        const p = Math.max(10, w * 9), n = N(p), bite = Math.max(1.8, w * 2);
        let s = '';
        for (let i = 0; i < n; i++) {
          const a = at((i / n) * L), m = at(((i + 0.9) / n) * L), b = at(((i + 1) / n) * L);
          s += `${i ? 'L' : 'M'}${off(a, 0)}L${off(m, 0)}L${off(at(((i + 0.95) / n) * L), bite)}L${off(b, 0)}`;
        }
        out.push({ d: s, width: thin });
        break;
      }
      case 'cross': {
        const p = Math.max(3.5, w * 3.6), n = N(p), h = p * 0.4;
        let s = '';
        for (let i = 0; i < n; i++) {
          const c = at(((i + 0.5) / n) * L);
          s += `M${off(c, -h, -h)}L${off(c, h, h)}M${off(c, h, -h)}L${off(c, -h, h)}`;
        }
        out.push({ d: s, width: w * 0.8 });
        break;
      }
      case 'blanket': {
        const p = Math.max(4, w * 4), n = N(p), h = Math.max(2.5, w * 3);
        let s = '';
        for (let i = 0; i <= n; i++) {
          const c = at((i / n) * L);
          s += `M${off(c, 0)}L${off(c, h)}`;
        }
        out.push({ d: parallel(0), width: w * 0.8 }, { d: s, width: w * 0.8 });
        break;
      }
      case 'herringbone': {
        const p = Math.max(3, w * 3), n = N(p), h = Math.max(1.6, w * 1.8);
        let s = '';
        for (let i = 0; i <= n; i++) s += (i ? 'L' : 'M') + off(at((i / n) * L), i % 2 ? h : -h);
        let s2 = '';
        for (let i = 0; i <= n; i++) s2 += (i ? 'L' : 'M') + off(at(Math.min(L, ((i + 0.5) / n) * L)), i % 2 ? -h : h);
        out.push({ d: s, width: w * 0.75 }, { d: s2, width: w * 0.75 });
        break;
      }
      case 'feather': {
        const p = Math.max(5, w * 5), n = N(p), h = Math.max(2.5, w * 3);
        let s = parallel(0);
        for (let i = 0; i <= n; i++) {
          const c = at((i / n) * L), side = i % 2 ? h : -h;
          s += `M${off(c, 0)}L${off(c, side, p * 0.6)}`;
        }
        out.push({ d: s, width: w * 0.75 });
        break;
      }
      case 'saddle': {
        const p = Math.max(5, w * 5), n = N(p), h = Math.max(0.6, w * 0.5);
        let s = '';
        for (let i = 0; i < n; i++) {
          const a = at((i / n) * L), b = at(((i + 0.68) / n) * L);
          s += `M${off(a, h)}L${off(b, -h)}`;
        }
        out.push({ d: s, width: w * 1.25 });
        break;
      }
    }
    return out;
  }

  /* simple preview swatch for menus and pickers */
  St.preview = (id, color = '#1a1a1a') => {
    const d = 'M4 10 L96 10';
    const st = { dash: id, width: 1.6 };
    if (!GEO.has(id)) {
      const da = St.dash(st);
      return `<svg viewBox="0 0 100 20" width="100" height="20"><path d="${d}" stroke="${color}" stroke-width="1.6" fill="none" stroke-linecap="round"${da ? ` stroke-dasharray="${da}"` : ''}/></svg>`;
    }
    return `<svg viewBox="0 0 100 20" width="100" height="20">${St.geometry(d, id, 1.6)
      .map((g) => `<path d="${g.d}" stroke="${color}" stroke-width="${g.width}" fill="none" stroke-linecap="round"${g.dash ? ` stroke-dasharray="${g.dash}"` : ''}${g.opacity ? ` opacity="${g.opacity}"` : ''}/>`)
      .join('')}</svg>`;
  };
})();
