/* Atelier — shared helpers: ids, matrices, geometry, colour, paths. */
(function () {
  const A = (window.A = {});

  A.uid = () => Math.random().toString(36).slice(2, 10);
  A.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  A.round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;
  A.esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.clone = (o) => JSON.parse(JSON.stringify(o));
  A.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };

  /* ---------- 2D affine matrices [a b c d e f] (SVG order) ---------- */
  const M = (A.M = {
    id: () => [1, 0, 0, 1, 0, 0],
    mul(m, n) {
      return [
        m[0] * n[0] + m[2] * n[1],
        m[1] * n[0] + m[3] * n[1],
        m[0] * n[2] + m[2] * n[3],
        m[1] * n[2] + m[3] * n[3],
        m[0] * n[4] + m[2] * n[5] + m[4],
        m[1] * n[4] + m[3] * n[5] + m[5],
      ];
    },
    inv(m) {
      const det = m[0] * m[3] - m[1] * m[2] || 1e-12;
      return [
        m[3] / det,
        -m[1] / det,
        -m[2] / det,
        m[0] / det,
        (m[2] * m[5] - m[3] * m[4]) / det,
        (m[1] * m[4] - m[0] * m[5]) / det,
      ];
    },
    apply(m, p) {
      return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
    },
    translate: (x, y) => [1, 0, 0, 1, x, y],
    scale: (sx, sy, cx = 0, cy = 0) => [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy],
    rotate(deg, cx = 0, cy = 0) {
      const r = (deg * Math.PI) / 180,
        c = Math.cos(r),
        s = Math.sin(r);
      return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
    },
    angle: (m) => (Math.atan2(m[1], m[0]) * 180) / Math.PI,
    str: (m) => 'matrix(' + m.map((v) => +v.toFixed(4)).join(' ') + ')',
    isId: (m) => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0,
  });

  /* ---------- rectangles ---------- */
  A.rectCorners = (b) => [
    { x: b.x, y: b.y },
    { x: b.x + b.w, y: b.y },
    { x: b.x + b.w, y: b.y + b.h },
    { x: b.x, y: b.y + b.h },
  ];
  A.aabb = (pts) => {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of pts) {
      if (p.x < x1) x1 = p.x;
      if (p.y < y1) y1 = p.y;
      if (p.x > x2) x2 = p.x;
      if (p.y > y2) y2 = p.y;
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  };
  A.intersects = (a, b) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

  /* ---------- paths: nodes {x,y,hi?,ho?} ---------- */
  const f = (v) => +v.toFixed(2);
  A.nodesToD = (nodes, closed) => {
    if (!nodes || !nodes.length) return '';
    const seg = (a, b) => {
      if (!a.ho && !b.hi) return `L${f(b.x)} ${f(b.y)}`;
      const c1 = a.ho || a, c2 = b.hi || b;
      return `C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(b.x)} ${f(b.y)}`;
    };
    let d = `M${f(nodes[0].x)} ${f(nodes[0].y)}`;
    for (let i = 1; i < nodes.length; i++) d += seg(nodes[i - 1], nodes[i]);
    if (closed && nodes.length > 1) d += seg(nodes[nodes.length - 1], nodes[0]) + 'Z';
    return d;
  };

  /* Catmull-Rom style auto-smoothing. pts: [{x,y,corner}] */
  A.smoothNodes = (pts, closed, k = 1 / 6) => {
    const n = pts.length;
    return pts.map((p, i) => {
      const node = { x: p.x, y: p.y };
      if (p.corner) return node;
      const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 1] : null;
      const next = i < n - 1 ? pts[i + 1] : closed ? pts[0] : null;
      if (!prev || !next) return node;
      const dx = (next.x - prev.x) * k, dy = (next.y - prev.y) * k;
      node.hi = { x: p.x - dx, y: p.y - dy };
      node.ho = { x: p.x + dx, y: p.y + dy };
      return node;
    });
  };

  /* [[x,y,'c'?],...] -> [{x,y,corner}] */
  A.P = (arr) => arr.map(([x, y, c]) => ({ x, y, corner: c === 'c' }));

  /* Half outline from the centre axis (x=0) round the right side back to the axis -> full closed outline. */
  A.mirrorClosed = (half) => {
    const right = A.P(half);
    const left = right.slice(1, -1).reverse().map((p) => ({ x: -p.x, y: p.y, corner: p.corner }));
    return right.concat(left);
  };
  A.mirrorPts = (pts) => pts.map((p) => ({ x: -p.x, y: p.y, corner: p.corner }));

  /* Ramer–Douglas–Peucker */
  A.simplify = (pts, tol) => {
    if (pts.length < 3) return pts.slice();
    const sq = tol * tol;
    const d2 = (p, a, b) => {
      let x = a.x, y = a.y, dx = b.x - x, dy = b.y - y;
      if (dx || dy) {
        const t = A.clamp(((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy), 0, 1);
        x += dx * t;
        y += dy * t;
      }
      return (p.x - x) ** 2 + (p.y - y) ** 2;
    };
    const out = [pts[0]];
    (function rdp(s, e) {
      let max = 0, idx = -1;
      for (let i = s + 1; i < e; i++) {
        const d = d2(pts[i], pts[s], pts[e]);
        if (d > max) { max = d; idx = i; }
      }
      if (max > sq) { rdp(s, idx); out.push(pts[idx]); rdp(idx, e); }
    })(0, pts.length - 1);
    out.push(pts[pts.length - 1]);
    return out;
  };

  /* Cubic segment helpers for node editing */
  A.segPts = (a, b) => [a, a.ho || a, b.hi || b, b];
  A.bez = (p, t) => {
    const u = 1 - t;
    return {
      x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
      y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y,
    };
  };
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  /* split nodes[i] -> nodes[i+1] at t, inserting a node */
  A.splitSegment = (nodes, i, closed, t) => {
    const j = (i + 1) % nodes.length;
    const a = nodes[i], b = nodes[j];
    const straight = !a.ho && !b.hi;
    const p = A.segPts(a, b);
    const p01 = lerp(p[0], p[1], t), p12 = lerp(p[1], p[2], t), p23 = lerp(p[2], p[3], t);
    const p012 = lerp(p01, p12, t), p123 = lerp(p12, p23, t), m = lerp(p012, p123, t);
    const nn = { x: m.x, y: m.y };
    if (!straight) {
      a.ho = p01;
      b.hi = p23;
      nn.hi = p012;
      nn.ho = p123;
    }
    nodes.splice(i + 1, 0, nn);
  };
  A.nearestOnPath = (nodes, closed, pt) => {
    let best = { d: Infinity, i: -1, t: 0 };
    const segs = closed ? nodes.length : nodes.length - 1;
    for (let i = 0; i < segs; i++) {
      const p = A.segPts(nodes[i], nodes[(i + 1) % nodes.length]);
      for (let s = 1; s < 40; s++) {
        const t = s / 40, q = A.bez(p, t);
        const d = Math.hypot(q.x - pt.x, q.y - pt.y);
        if (d < best.d) best = { d, i, t };
      }
    }
    return best;
  };

  /* ---------- colour ---------- */
  A.hexToRgb = (h) => {
    h = (h || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  A.rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => A.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  A.hexToHsl = (hex) => {
    let [r, g, b] = A.hexToRgb(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  };
  A.hslToHex = (h, s, l) => {
    h = ((h % 360) + 360) % 360;
    s = A.clamp(s, 0, 100) / 100;
    l = A.clamp(l, 0, 100) / 100;
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const fn = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return A.rgbToHex(fn(0) * 255, fn(8) * 255, fn(4) * 255);
  };
  A.harmony = (hex, kind) => {
    const [h, s, l] = A.hexToHsl(hex);
    const map = {
      complementary: [[0, 0, 0], [180, 0, 0], [0, -10, 25], [180, -10, 25], [0, -20, -25]],
      analogous: [[-40, 0, 0], [-20, 0, 0], [0, 0, 0], [20, 0, 0], [40, 0, 0]],
      triadic: [[0, 0, 0], [120, 0, 0], [240, 0, 0], [0, -20, 30], [120, -20, 30]],
      split: [[0, 0, 0], [150, 0, 0], [210, 0, 0], [0, -15, 30], [0, 0, -25]],
      monochrome: [[0, 0, -30], [0, 0, -15], [0, 0, 0], [0, -10, 18], [0, -20, 34]],
    };
    return (map[kind] || map.analogous).map(([dh, ds, dl]) => A.hslToHex(h + dh, s + ds, l + dl));
  };
  A.isDark = (hex) => {
    const [r, g, b] = A.hexToRgb(hex);
    return r * 0.299 + g * 0.587 + b * 0.114 < 140;
  };

  /* ---------- files ---------- */
  A.readAsDataURL = (file) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  A.readAsText = (file) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsText(file);
    });
  A.loadImage = (src) =>
    new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
  A.safeName = (s) => (s || 'Untitled').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Untitled';
})();
