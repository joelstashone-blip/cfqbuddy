/* Atelier — a parametric human body built from real measurements (cm).
   One model drives the 3D mannequin/human, the cloth collision surface and the 2D croquis.
   Axes: y up from the floor, x to the figure's left (viewer's right), z forward. */
(() => {
  'use strict';
  const B = (window.BodyModel = {});
  const PI = Math.PI;

  /* standard size-M bodies; graded per size step */
  B.PRESETS = {
    women: { label: 'Woman', height: 168, bust: 92, underbust: 77, waist: 74, hip: 100, shoulder: 39, neck: 34, inseam: 77, upperArm: 28, thigh: 57, build: 0, bustShape: 1 },
    men: { label: 'Man', height: 180, bust: 100, underbust: 94, waist: 86, hip: 100, shoulder: 46, neck: 39, inseam: 82, upperArm: 32, thigh: 57, build: 0, bustShape: 0 },
    nonbinary: { label: 'Non-binary', height: 174, bust: 94, underbust: 85, waist: 80, hip: 98, shoulder: 42, neck: 36, inseam: 79, upperArm: 29, thigh: 55, build: 0, bustShape: 0.4 },
    child: { label: 'Child (8 yrs)', height: 128, bust: 64, underbust: 62, waist: 58, hip: 68, shoulder: 29, neck: 28, inseam: 56, upperArm: 19, thigh: 38, build: 0, bustShape: 0 },
  };
  B.SIZE_STEP = { bust: 4, underbust: 4, waist: 4, hip: 4, shoulder: 1.2, neck: 1, upperArm: 1.5, thigh: 2.5 };
  B.FIELDS = [
    ['height', 'Height'], ['bust', 'Bust / chest'], ['underbust', 'Under-bust'], ['waist', 'Waist'], ['hip', 'Hips'],
    ['shoulder', 'Shoulder width'], ['neck', 'Neck'], ['inseam', 'Inside leg'], ['upperArm', 'Upper arm'], ['thigh', 'Thigh'],
  ];
  B.SKIN = ['#f6dccb', '#eac3a6', '#d8a582', '#c08a63', '#9c6b48', '#7a4e33', '#5b3824', '#3e2618'];
  B.HAIR = [['none', 'None'], ['short', 'Short'], ['crop', 'Buzz cut'], ['bob', 'Bob'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['bun', 'Bun'], ['curly', 'Curly / afro'], ['braids', 'Braids']];
  B.HAIR_COLORS = ['#1b1512', '#3b2a20', '#6a4a32', '#a27a4e', '#d8b47a', '#b4542f', '#8d8d8d', '#e9e4dc'];

  B.defaults = (preset = 'women', size = 'M') => {
    const p = Object.assign({}, B.PRESETS[preset] || B.PRESETS.women);
    const k = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].indexOf(size) - 3;
    if (preset !== 'child') for (const key in B.SIZE_STEP) p[key] += B.SIZE_STEP[key] * k;
    return {
      preset, size, ...p,
      mode: 'human', // human | mannequin | form
      skin: preset === 'men' ? B.SKIN[2] : B.SKIN[1],
      hair: preset === 'men' ? 'short' : preset === 'child' ? 'ponytail' : 'long',
      hairColor: B.HAIR_COLORS[1],
      arms: 26, // degrees from vertical (A-pose)
      fashion: false,
    };
  };

  /* ellipse semi-axis a for circumference C and depth ratio k = b/a */
  const semiA = (C, k) => C / (PI * (3 * (1 + k) - Math.sqrt((3 + k) * (1 + 3 * k))));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (t) => t * t * (3 - 2 * t);

  B.build = (m) => {
    const H = m.height;
    const child = m.preset === 'child';
    const y = {
      floor: 0,
      ankle: 0.045 * H,
      calf: 0.2 * H,
      knee: 0.285 * H,
      crotch: Math.min(m.inseam, 0.5 * H),
      hip: 0, waist: 0, underbust: 0, bust: 0, armpit: 0, shoulder: 0.8 * H, neckBase: 0.826 * H, chin: 0.872 * H,
    };
    y.waist = (child ? 0.6 : m.preset === 'men' ? 0.6 : 0.625) * H;
    y.hip = Math.max(y.crotch + 6, lerp(y.crotch, y.waist, 0.42));
    y.bust = 0.722 * H;
    y.underbust = lerp(y.waist, y.bust, 0.62);
    y.armpit = 0.748 * H;
    y.shoulder = 0.8 * H;
    const headH = H / (child ? 6.3 : 7.6);
    const head = { cy: H - headH / 2, ry: headH / 2, rx: headH * 0.36, rz: headH * 0.43, cz: 0.6 };
    y.chin = H - headH;

    const bustX = Math.max(0, (m.bust - m.underbust - 3) * (m.bustShape || 0));
    const buildK = 1 + (m.build || 0) * 0.04;
    /* torso keyframes: [y, circumference, depth ratio, centre z, bust amount, seat amount, fixed width?] */
    const K = [
      { y: y.crotch - 1, C: m.hip * 0.9, k: 0.78, cz: -0.6, bu: 0, se: 0.6 },
      { y: y.hip, C: m.hip, k: 0.74, cz: -0.6, bu: 0, se: 1 },
      { y: lerp(y.hip, y.waist, 0.5), C: (m.hip + m.waist) / 2, k: 0.72, cz: -0.2, bu: 0, se: 0.4 },
      { y: y.waist, C: m.waist, k: 0.74, cz: 0, bu: 0, se: 0 },
      { y: y.underbust, C: m.underbust, k: 0.72, cz: 0.3, bu: 0.15, se: 0 },
      { y: y.bust, C: m.bust - bustX * 0.9, k: 0.66, cz: 0.4, bu: 1, se: 0 },
      { y: y.armpit, C: m.bust * 0.97 - bustX * 0.6, k: 0.6, cz: 0.2, bu: 0.45, se: 0 },
      { y: lerp(y.armpit, y.shoulder, 0.55), W: m.shoulder * 0.98, D: m.bust * 0.16, cz: 0, bu: 0, se: 0 },
      { y: y.shoulder, W: m.shoulder * 0.9, D: m.bust * 0.135, cz: -0.4, bu: 0, se: 0 },
      { y: lerp(y.shoulder, y.neckBase, 0.6), W: m.shoulder * 0.5, D: m.bust * 0.125, cz: -0.6, bu: 0, se: 0 },
      { y: y.neckBase, W: (m.neck / PI) * 1.12, D: (m.neck / PI) * 1.05, cz: -0.6, bu: 0, se: 0 },
    ].map((q) => {
      let a, b;
      if (q.W) { a = q.W / 2; b = q.D / 2; }
      else { a = semiA(q.C * buildK ** 0.3, q.k); b = a * q.k; }
      return { ...q, a, b };
    });
    const bustAmp = bustX * 0.36;
    const seatAmp = (m.preset === 'men' ? 1.6 : 2.6) + (m.hip - m.waist - 20) * 0.08;

    /* ring table every 0.5 cm */
    const y0 = K[0].y, y1 = K[K.length - 1].y, dy = 0.5;
    const N = Math.ceil((y1 - y0) / dy) + 1;
    const ring = new Float32Array(N * 5); // a, b, cz, bust, seat
    for (let i = 0; i < N; i++) {
      const yy = y0 + i * dy;
      let j = 0;
      while (j < K.length - 2 && K[j + 1].y < yy) j++;
      const A0 = K[j], A1 = K[j + 1];
      const t = sm(Math.max(0, Math.min(1, (yy - A0.y) / (A1.y - A0.y || 1))));
      ring[i * 5] = lerp(A0.a, A1.a, t);
      ring[i * 5 + 1] = lerp(A0.b, A1.b, t);
      ring[i * 5 + 2] = lerp(A0.cz, A1.cz, t);
      // bust bump bell-shaped around bust level
      const bd = (yy - y.bust) / (yy < y.bust ? (y.bust - y.underbust) * 1.15 : (y.armpit - y.bust) * 1.9);
      ring[i * 5 + 3] = bustAmp * Math.exp(-bd * bd * 2.2);
      const sd = (yy - (y.hip - 1)) / ((y.waist - y.hip) * 0.85);
      ring[i * 5 + 4] = seatAmp * Math.exp(-sd * sd * 2.4) * (yy < y.crotch + 2 ? 0.6 : 1);
    }
    const bustCx = m.bust / (2 * PI) * 0.62;
    /* radius of the torso ring at angle th (0 = +x, PI/2 = front) */
    const torsoR = (i, th) => {
      const a = ring[i * 5], b = ring[i * 5 + 1];
      const c = Math.cos(th), s = Math.sin(th);
      const n = 2.25; // slightly squarer than an ellipse
      let r = 1 / Math.pow(Math.pow(Math.abs(c) / a, n) + Math.pow(Math.abs(s) / b, n), 1 / n);
      const bu = ring[i * 5 + 3];
      if (bu > 0.01 && s > 0) {
        // two bumps either side of centre front
        const px = r * c;
        const g = Math.exp(-((Math.abs(px) - bustCx) ** 2) / (2 * (bustCx * 0.55) ** 2));
        r += bu * g * s;
      }
      const se = ring[i * 5 + 4];
      if (se > 0.01 && s < 0) {
        const px = r * c;
        const g = Math.exp(-((Math.abs(px) - a * 0.42) ** 2) / (2 * (a * 0.38) ** 2));
        r += se * g * -s;
      }
      return r;
    };
    const ringAt = (yy) => {
      const f = (yy - y0) / dy;
      return Math.max(0, Math.min(N - 1, Math.round(f)));
    };

    /* legs */
    const thighR = m.thigh / (2 * PI);
    const legKeys = [
      { y: y.ankle * 0.5, r: thighR * 0.36, cx: thighR * 1.0 },
      { y: y.ankle, r: thighR * 0.37, cx: thighR * 1.0 },
      { y: y.calf, r: thighR * 0.6, cx: thighR * 0.92 },
      { y: y.knee, r: thighR * 0.62, cx: thighR * 0.86 },
      { y: lerp(y.knee, y.crotch, 0.55), r: thighR * 0.82, cx: thighR * 0.86 },
      { y: y.crotch + 2, r: thighR * 0.9, cx: thighR * 0.86 },
      { y: y.crotch + 7, r: thighR * 0.92, cx: thighR * 0.86 },
    ];
    const legAt = (yy) => {
      let j = 0;
      while (j < legKeys.length - 2 && legKeys[j + 1].y < yy) j++;
      const a = legKeys[j], b = legKeys[j + 1];
      const t = sm(Math.max(0, Math.min(1, (yy - a.y) / (b.y - a.y))));
      return { r: lerp(a.r, b.r, t), cx: lerp(a.cx, b.cx, t) };
    };

    /* arms: shoulder → elbow → wrist → hand tip */
    const al = (m.arms || 26) * PI / 180;
    const armLen = { upper: 0.186 * H, fore: 0.146 * H, hand: 0.1 * H };
    const uaR = m.upperArm / (2 * PI);
    const arms = [-1, 1].map((sd) => {
      const sx = sd * (m.shoulder / 2 - uaR * 0.75), sy = y.shoulder - uaR * 0.6;
      const dir = { x: sd * Math.sin(al), y: -Math.cos(al) };
      const P = (L) => ({ x: sx + dir.x * L, y: sy + dir.y * L, z: 0 });
      const e = P(armLen.upper), w = P(armLen.upper + armLen.fore), h = P(armLen.upper + armLen.fore + armLen.hand);
      return {
        side: sd,
        segs: [
          { a: { x: sx, y: sy, z: 0 }, b: e, ra: uaR * 1.12, rb: uaR * 0.72 },
          { a: e, b: w, ra: uaR * 0.74, rb: uaR * 0.5 },
        ],
        hand: { a: w, b: h, r: uaR * 0.48 },
      };
    });
    const neck = { r: m.neck / (2 * PI), y0: y.neckBase - 3, y1: y.chin + headH * 0.18, cz: -0.4 };

    return { m, H, y, K, ring, N, y0, dy, torsoR, ringAt, legAt, legKeys, arms, neck, head, headH, thighR, uaR };
  };

  /* ---------- collision: push a point out of the body (cm), returns true if moved ---------- */
  B.collider = (M, opts = {}) => {
    const { y, torsoR, ringAt, ring, neck, head, arms } = M;
    const withArms = opts.arms !== false, withLegs = opts.legs !== false, withHead = opts.head !== false;
    const yTop = M.y0 + (M.N - 1) * M.dy;
    const fn = (p, off) => {
      let hit = false;
      // torso
      if (p.y >= M.y0 - 0.5 && p.y <= yTop + off) {
        const i = ringAt(Math.min(p.y, yTop));
        const cz = ring[i * 5 + 2];
        const x = p.x, z = p.z - cz;
        const d = Math.hypot(x, z) || 1e-6;
        const th = Math.atan2(z, x);
        const rs = torsoR(i, th) + off;
        if (d < rs) {
          const i0 = Math.max(0, i - 2), i1 = Math.min(M.N - 1, i + 2);
          const drdy = (torsoR(i1, th) - torsoR(i0, th)) / ((i1 - i0) * M.dy || 1);
          const pen = rs - d, s = 1 / (1 + drdy * drdy);
          p.x += (x / d) * pen * s;
          p.z += (z / d) * pen * s;
          p.y += -drdy * pen * s;
          hit = true;
        }
      }
      // neck
      if (p.y > neck.y0 && p.y < neck.y1) {
        const x = p.x, z = p.z - neck.cz, d = Math.hypot(x, z) || 1e-6, r = neck.r + off;
        if (d < r) { p.x = (x / d) * r; p.z = neck.cz + (z / d) * r; hit = true; }
      }
      // head (ellipsoid)
      if (withHead && p.y > y.chin - off) {
        const ex = p.x / (head.rx + off), ey = (p.y - head.cy) / (head.ry + off), ez = (p.z - head.cz) / (head.rz + off);
        const q = Math.hypot(ex, ey, ez);
        if (q < 1 && q > 1e-6) { p.x /= q; p.y = head.cy + (p.y - head.cy) / q; p.z = head.cz + (p.z - head.cz) / q; hit = true; }
      }
      // legs
      if (withLegs && p.y < y.crotch + 7) {
        const L = M.legAt(p.y);
        for (const sd of [-1, 1]) {
          const x = p.x - sd * L.cx, z = p.z, d = Math.hypot(x, z) || 1e-6, r = L.r + off;
          if (d < r) { p.x = sd * L.cx + (x / d) * r; p.z = (z / d) * r; hit = true; }
        }
      }
      // arms (capsules)
      if (withArms)
        for (const A of arms)
          for (const s of [...A.segs, { a: A.hand.a, b: A.hand.b, ra: A.hand.r, rb: A.hand.r * 0.7 }]) {
            const vx = s.b.x - s.a.x, vy = s.b.y - s.a.y, vz = s.b.z - s.a.z;
            const L2 = vx * vx + vy * vy + vz * vz;
            let t = ((p.x - s.a.x) * vx + (p.y - s.a.y) * vy + (p.z - s.a.z) * vz) / L2;
            t = Math.max(0, Math.min(1, t));
            const cx = s.a.x + vx * t, cy = s.a.y + vy * t, cz = s.a.z + vz * t;
            const dx = p.x - cx, dy2 = p.y - cy, dz = p.z - cz;
            const d = Math.hypot(dx, dy2, dz) || 1e-6, r = lerp(s.ra, s.rb, t) + off + 1.4;
            if (d < r) { p.x = cx + (dx / d) * r; p.y = cy + (dy2 / d) * r; p.z = cz + (dz / d) * r; hit = true; }
          }
      return hit;
    };
    fn.arms = withArms;
    return fn;
  };

  /* half-width of the body (torso, or both legs) at a height */
  B.halfWidthAt = (M, yy) => {
    if (yy > M.y.crotch && yy <= M.y0 + (M.N - 1) * M.dy) return M.ring[M.ringAt(yy) * 5];
    if (yy <= M.y.crotch) { const L = M.legAt(yy); return L.cx + L.r; }
    return M.neck.r;
  };

  /* front-view half-depth of the body at a height (used to place garment panels) */
  B.depthAt = (M, yy) => {
    if (yy > M.y.crotch && yy <= M.y0 + (M.N - 1) * M.dy) {
      const i = M.ringAt(yy);
      return { front: M.torsoR(i, PI / 2) + M.ring[i * 5 + 2], back: M.torsoR(i, -PI / 2) - M.ring[i * 5 + 2] };
    }
    if (yy <= M.y.crotch) { const L = M.legAt(yy); return { front: L.r, back: L.r }; }
    return { front: M.neck.r + 1, back: M.neck.r + 1 };
  };

  /* ---------- 2D front-view croquis (cm, y down from the top of the head) as Atelier objects ---------- */
  B.croquis = (m) => {
    const M = B.build(m);
    const H = M.H;
    const legStretch = m.fashion ? 1.22 : 1;
    const Y = (yy) => (yy >= M.y.hip ? H - yy : H - M.y.hip + (M.y.hip - yy) * legStretch);
    const skin = { fill: { type: 'solid', color: m.skin }, stroke: { color: shade(m.skin, -0.28), width: 0.25, dash: 'solid' } };
    const hairSt = { fill: { type: 'solid', color: m.hairColor }, stroke: { color: shade(m.hairColor, -0.3), width: 0.2, dash: 'solid' } };
    const guide = { fill: { type: 'none' }, stroke: { color: shade(m.skin, -0.35), width: 0.12, dash: 'dashed' } };
    const P = (x, y) => ({ x, y });
    const path = (name, pts, st, closed = true) => {
      const nodes = A.smoothNodes ? A.smoothNodes(pts.map(([x, y]) => P(x, y)), closed) : pts.map(([x, y]) => P(x, y));
      return A.newObj('path', { name, nodes, closed, ...A.clone(st) });
    };
    const kids = [];
    // torso half-width profile (front view)
    const side = [];
    for (let yy = M.y.neckBase; yy >= M.y.crotch + 2; yy -= 1.5) {
      const i = M.ringAt(yy);
      let w = 0;
      for (let k = 0; k <= 12; k++) w = Math.max(w, M.torsoR(i, (k / 12) * (PI / 2)) * Math.cos((k / 12) * (PI / 2)));
      side.push([w, Y(yy)]);
    }
    const crotchY = Y(M.y.crotch + 0.5);
    const sw = side[side.length - 1][0];
    const torso = [...side, [sw * 0.55, crotchY - 0.6], [0, crotchY + 0.8], [-sw * 0.55, crotchY - 0.6], ...side.slice().reverse().map(([x, y]) => [-x, y])];
    // legs
    for (const sd of [-1, 1]) {
      const outer = [], inner = [];
      for (let yy = M.y.crotch + 4; yy >= M.y.ankle * 0.6; yy -= 2) {
        const L = M.legAt(yy);
        outer.push([sd * (L.cx + L.r), Y(yy)]);
        inner.push([sd * Math.max(0.3, L.cx - L.r), Y(yy)]);
      }
      const L0 = M.legAt(M.y.ankle * 0.6), fy = Y(M.y.ankle * 0.6), footY = Y(0);
      const foot = [[sd * (L0.cx + L0.r * 1.05), fy], [sd * (L0.cx + L0.r * 1.3), footY - 1], [sd * (L0.cx + L0.r * 0.5), footY], [sd * (L0.cx - L0.r * 1.05), footY - 0.6], [sd * (L0.cx - L0.r * 0.95), fy]];
      kids.push(path(sd < 0 ? 'Right leg' : 'Left leg', [...outer, ...foot, ...inner.reverse()], skin));
    }
    // arms
    for (const Ar of M.arms) {
      const pts = [...Ar.segs.map((s) => [s.a, s.ra]), [Ar.segs[1].b, Ar.segs[1].rb], [Ar.hand.b, Ar.hand.r * 0.45]];
      const dir = { x: Ar.hand.b.x - Ar.segs[0].a.x, y: Ar.hand.b.y - Ar.segs[0].a.y };
      const L = Math.hypot(dir.x, dir.y);
      const nx = -dir.y / L, ny = dir.x / L;
      const o = pts.map(([q, r]) => [q.x + nx * r, Y(q.y) - ny * r]);
      const i = pts.map(([q, r]) => [q.x - nx * r, Y(q.y) + ny * r]);
      const hand = Ar.hand.b;
      kids.push(path(Ar.side < 0 ? 'Right arm' : 'Left arm', [...o, [hand.x + dir.x / L * 1.2, Y(hand.y) - dir.y / L * 1.2], ...i.reverse()], skin));
    }
    kids.push(path('Torso', torso, skin));
    // neck & head
    const nr = M.neck.r;
    kids.push(path('Neck', [[nr, Y(M.y.neckBase) + 1.5], [nr * 0.95, Y(M.neck.y1)], [-nr * 0.95, Y(M.neck.y1)], [-nr, Y(M.y.neckBase) + 1.5]], skin));
    const hcy = H - M.head.cy, hrx = M.head.rx, hry = M.head.ry;
    const hairBack = hairShape(m.hair, hrx, hry, hcy, true);
    if (hairBack) kids.unshift(path('Hair (back)', hairBack, hairSt));
    kids.push(A.newObj('ellipse', { name: 'Head', cx: 0, cy: hcy, rx: hrx, ry: hry, ...A.clone(skin) }));
    const hairFront = hairShape(m.hair, hrx, hry, hcy, false);
    if (hairFront) kids.push(path('Hair', hairFront, hairSt));
    // guides
    const gl = (name, yy, w) => kids.push(A.newObj('path', { name, nodes: [P(-w, Y(yy)), P(w, Y(yy))], closed: false, ...A.clone(guide) }));
    gl('Bust line', M.y.bust, M.ring[M.ringAt(M.y.bust) * 5] + 1);
    gl('Waist line', M.y.waist, M.ring[M.ringAt(M.y.waist) * 5] + 1);
    gl('Hip line', M.y.hip, M.ring[M.ringAt(M.y.hip) * 5] + 1);
    kids.push(A.newObj('path', { name: 'Centre front', nodes: [P(0, Y(M.y.neckBase)), P(0, crotchY)], closed: false, ...A.clone(guide) }));
    return { kids, heightCm: Y(0) };
  };

  function hairShape(style, rx, ry, cy, back) {
    const top = cy - ry;
    const E = (t, sx = 1, sy = 1, ox = 0, oy = 0) => [Math.cos(t) * rx * sx + ox, cy + Math.sin(t) * ry * sy + oy];
    const arc = (a0, a1, n, sx, sy, oy = 0) => Array.from({ length: n + 1 }, (_, i) => E(a0 + ((a1 - a0) * i) / n, sx, sy, 0, oy));
    switch (style) {
      case 'short': return back ? null : [...arc(PI * 1.02, PI * 1.98, 10, 1.1, 1.08), [rx * 0.95, cy - ry * 0.2], [rx * 0.4, top + ry * 0.35], [-rx * 0.5, top + ry * 0.4], [-rx * 0.95, cy - ry * 0.2]];
      case 'crop': return back ? null : [...arc(PI * 1.05, PI * 1.95, 10, 1.04, 1.03), [rx * 0.9, cy - ry * 0.35], [0, top + ry * 0.22], [-rx * 0.9, cy - ry * 0.35]];
      case 'bob': return back ? [...arc(PI * 0.98, PI * 2.02, 12, 1.2, 1.12), [rx * 1.25, cy + ry * 0.75], [-rx * 1.25, cy + ry * 0.75]] : [...arc(PI * 1.02, PI * 1.98, 10, 1.1, 1.08), [rx * 0.9, cy - ry * 0.1], [0, top + ry * 0.45], [-rx * 0.9, cy - ry * 0.1]];
      case 'long': return back ? [...arc(PI * 0.98, PI * 2.02, 12, 1.18, 1.1), [rx * 1.35, cy + ry * 2.4], [rx * 0.6, cy + ry * 2.7], [-rx * 0.6, cy + ry * 2.7], [-rx * 1.35, cy + ry * 2.4]] : [...arc(PI * 1.02, PI * 1.98, 10, 1.1, 1.08), [rx * 0.95, cy + ry * 0.2], [rx * 0.2, top + ry * 0.3], [-rx * 0.95, cy + ry * 0.2]];
      case 'ponytail': return back ? [[rx * 0.2, top + ry * 0.2], [rx * 1.4, cy - ry * 0.4], [rx * 1.6, cy + ry * 1.2], [rx * 1.0, cy + ry * 0.2], [rx * 0.6, cy - ry * 0.5]] : [...arc(PI * 1.02, PI * 1.98, 10, 1.08, 1.06), [rx * 0.95, cy - ry * 0.15], [0, top + ry * 0.3], [-rx * 0.95, cy - ry * 0.15]];
      case 'bun': return back ? arc(0, PI * 2, 16, 0.55, 0.42, -ry * 1.05) : [...arc(PI * 1.02, PI * 1.98, 10, 1.07, 1.05), [rx * 0.95, cy - ry * 0.2], [0, top + ry * 0.28], [-rx * 0.95, cy - ry * 0.2]];
      case 'curly': return back ? arc(0, PI * 2, 24, 1.75, 1.45, -ry * 0.2) : null;
      case 'braids': return back ? [...arc(PI * 0.98, PI * 2.02, 12, 1.12, 1.08), [rx * 1.2, cy + ry * 2.6], [rx * 0.7, cy + ry * 2.7], [rx * 0.8, cy + ry * 0.7], [-rx * 0.8, cy + ry * 0.7], [-rx * 0.7, cy + ry * 2.7], [-rx * 1.2, cy + ry * 2.6]] : [...arc(PI * 1.02, PI * 1.98, 10, 1.08, 1.06), [rx * 0.95, cy - ry * 0.1], [0, top + ry * 0.2], [-rx * 0.95, cy - ry * 0.1]];
      default: return null;
    }
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
    r = f(r); g = f(g); b = f(b);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  B.shade = shade;
})();
