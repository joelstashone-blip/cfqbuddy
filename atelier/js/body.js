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
  B.MANNEQUIN = [['Gloss white', '#f3f2ef'], ['Ivory', '#eae2d3'], ['Flesh', '#e4c09c'], ['Silver', '#c9ccd1'], ['Black', '#2a2a2d']];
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
      manColor: B.MANNEQUIN[0][1],
      manHead: 'abstract', // abstract | sculpted
      wig: 'none',
      arms: 18, // degrees from vertical
      fashion: false,
    };
  };

  /* ellipse semi-axis a for circumference C and depth ratio k = b/a */
  const semiA = (C, k) => C / (PI * (3 * (1 + k) - Math.sqrt((3 + k) * (1 + 3 * k))));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (t) => t * t * (3 - 2 * t);
  /* smooth monotone curve through key points (no flat spots or overshoot between keys) */
  const pchip = (xs, ys) => {
    const n = xs.length, d = [], t = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    t[0] = d[0]; t[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { t[i] = 0; continue; }
      const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      t[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (i < n - 2 && xs[i + 1] < x) i++;
      const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * t[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * t[i + 1];
    };
  };
  const gauss = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  B.pchip = pchip;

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
    const male = m.preset === 'men';
    const buildK = 1 + (m.build || 0) * 0.04;
    /* torso keyframes: [y, circumference, depth ratio, centre z, bust amount, seat amount, fixed width?] */
    const K = [
      { y: y.crotch - 3.5, W: (m.thigh / PI) * 0.95, D: (m.thigh / PI) * 0.5, cz: -0.4, bu: 0, se: 0 },
      { y: y.crotch + 1.5, C: m.hip * 0.86, k: 0.55, cz: -0.8, bu: 0, se: 0.6 },
      { y: lerp(y.crotch, y.hip, 0.5), C: m.hip * 0.97, k: 0.66, cz: -0.7, bu: 0, se: 0.9 },
      { y: y.hip, C: m.hip, k: male ? 0.8 : 0.74, cz: -0.6, bu: 0, se: 1 },
      { y: lerp(y.hip, y.waist, 0.5), C: (m.hip + m.waist) / 2, k: 0.72, cz: -0.2, bu: 0, se: 0.4 },
      { y: y.waist, C: m.waist, k: male ? 0.78 : 0.74, cz: 0, bu: 0, se: 0 },
      { y: y.underbust, C: m.underbust, k: 0.72, cz: 0.3, bu: 0.15, se: 0 },
      { y: y.bust, C: m.bust - bustX * 0.9, k: male ? 0.62 : 0.66, cz: 0.4, bu: 1, se: 0 },
      { y: y.armpit, C: m.bust * 0.97 - bustX * 0.6, k: male ? 0.56 : 0.6, cz: 0.2, bu: 0.45, se: 0 },
      { y: lerp(y.armpit, y.shoulder, 0.55), W: m.shoulder * 0.9, D: m.bust * 0.165, cz: -0.1, bu: 0, se: 0 },
      { y: y.shoulder, W: m.shoulder * 0.8, D: m.bust * 0.138, cz: -0.5, bu: 0, se: 0 },
      { y: lerp(y.shoulder, y.neckBase, 0.6), W: m.shoulder * 0.5, D: m.bust * 0.122, cz: -0.7, bu: 0, se: 0 },
      { y: y.neckBase, W: (m.neck / PI) * 1.12, D: (m.neck / PI) * 1.05, cz: -0.6, bu: 0, se: 0 },
    ].map((q) => {
      let a, b;
      if (q.W) { a = q.W / 2; b = q.D / 2; }
      else { a = semiA(q.C * buildK ** 0.3, q.k); b = a * q.k; }
      return { ...q, a, b };
    });
    const bustAmp = bustX * 0.46;
    const seatAmp = (m.preset === 'men' ? 1.3 : 2.6) + (m.hip - m.waist - 20) * 0.08;
    const pecAmp = child ? 0.2 : Math.max(0, 1 - (m.bustShape || 0)) * (m.preset === 'men' ? 1.4 : 0.7);
    const abAmp = child ? 0.9 : m.preset === 'men' ? 0.25 : 0.8;
    const KY = K.map((q) => q.y), fa = pchip(KY, K.map((q) => q.a)), fb = pchip(KY, K.map((q) => q.b)), fz = pchip(KY, K.map((q) => q.cz));

    /* ring table every 0.5 cm */
    const y0 = K[0].y, y1 = K[K.length - 1].y, dy = 0.5;
    const N = Math.ceil((y1 - y0) / dy) + 1;
    const ring = new Float32Array(N * 5); // a, b, cz, bust, seat
    const ring2 = new Float32Array(N * 4); // pecs, shoulder blades, tummy, spine (vertical weights)
    const yPec = lerp(y.bust, y.armpit, 0.35), yBlade = lerp(y.bust, y.shoulder, 0.55), yAb = lerp(y.hip, y.waist, 0.4);
    for (let i = 0; i < N; i++) {
      const yy = y0 + i * dy;
      ring[i * 5] = fa(yy);
      ring[i * 5 + 1] = fb(yy);
      ring[i * 5 + 2] = fz(yy);
      ring2[i * 4] = gauss(yy - yPec, yy < yPec ? Math.max(2, (y.bust - y.underbust) * 0.55) : Math.max(3, (y.shoulder - yPec) * 0.6));
      ring2[i * 4 + 1] = gauss(yy - yBlade, 5.5);
      ring2[i * 4 + 2] = gauss(yy - yAb, Math.max(3, (y.waist - y.hip) * 0.5));
      ring2[i * 4 + 3] = yy > y.hip && yy < y.shoulder ? Math.min(1, (yy - y.hip) / 8, (y.shoulder - yy) / 6) : 0;
      // bust bump bell-shaped around bust level
      const bd = (yy - y.bust) / (yy < y.bust ? (y.bust - y.underbust) * 1.15 : (y.armpit - y.bust) * 1.9);
      ring[i * 5 + 3] = bustAmp * Math.exp(-bd * bd * 2.2);
      const sd = (yy - (y.hip - 1)) / ((y.waist - y.hip) * 0.85);
      ring[i * 5 + 4] = seatAmp * Math.exp(-sd * sd * 2.4) * sm(Math.max(0, Math.min(1, (yy - (y.crotch - 2)) / 7)));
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
        const g = Math.exp(-((Math.abs(px) - bustCx) ** 2) / (2 * (bustCx * 0.48) ** 2));
        r += bu * g * s;
      }
      const se = ring[i * 5 + 4];
      if (se > 0.01 && s < 0) {
        const px = r * c;
        const g = Math.exp(-((Math.abs(px) - a * 0.42) ** 2) / (2 * (a * 0.38) ** 2));
        r += se * g * -s;
      }
      // pecs, tummy, shoulder blades and the groove of the spine
      const px = r * c, w = ring2;
      if (s > 0) r += (pecAmp * w[i * 4] * gauss(Math.abs(px) - a * 0.42, a * 0.3) + abAmp * w[i * 4 + 2] * gauss(px, a * 0.5)) * s;
      else r += (0.75 * w[i * 4 + 1] * gauss(Math.abs(px) - a * 0.45, a * 0.26) - 0.5 * w[i * 4 + 3] * gauss(px, 1.4)) * -s;
      return r;
    };
    const ringAt = (yy) => {
      const f = (yy - y0) / dy;
      return Math.max(0, Math.min(N - 1, Math.round(f)));
    };

    /* legs */
    const thighR = m.thigh / (2 * PI);
    const hipA = fa(y.hip);
    /* r = half-width, d = depth / width, cz = forward offset (calf sits back, knee forward) */
    const legKeys = [
      { y: y.ankle * 0.5, r: thighR * 0.34, d: 1.08, cz: 0.4, cx: thighR * 1.0 },
      { y: y.ankle, r: thighR * 0.33, d: 1.12, cz: 0.1, cx: thighR * 1.0 },
      { y: lerp(y.ankle, y.calf, 0.45), r: thighR * 0.43, d: 1.06, cz: -0.5, cx: thighR * 0.97 },
      { y: y.calf, r: thighR * 0.58, d: 1.08, cz: -1.3, cx: thighR * 0.93 },
      { y: lerp(y.calf, y.knee, 0.62), r: thighR * 0.55, d: 1.0, cz: -0.6, cx: thighR * 0.89 },
      { y: y.knee, r: thighR * 0.56, d: 0.98, cz: 0.15, cx: thighR * 0.86 },
      { y: lerp(y.knee, y.crotch, 0.25), r: thighR * 0.66, d: 0.96, cz: 0.25, cx: thighR * 0.86 },
      { y: lerp(y.knee, y.crotch, 0.6), r: thighR * 0.84, d: 0.97, cz: 0.1, cx: thighR * 0.88 },
      { y: y.crotch + 2, r: thighR * 0.98, d: 1.16, cz: -0.3, cx: Math.max(thighR * 0.88, hipA * 0.92 - thighR * 0.98) },
      { y: y.crotch + 7, r: thighR * 1.0, d: 1.24, cz: -0.6, cx: Math.max(thighR * 0.88, hipA * 0.93 - thighR) },
      // above this the legs only exist inside the hips, tapering away so the drawn skin has no edge
      { y: y.crotch + 13, r: thighR * 0.72, d: 1.1, cz: -0.6, cx: thighR * 0.75 },
    ];
    const LY = legKeys.map((q) => q.y), lf = {};
    for (const k of ['r', 'd', 'cz', 'cx']) lf[k] = pchip(LY, legKeys.map((q) => q[k]));
    const legAt = (yy) => ({ r: lf.r(yy), d: lf.d(yy), cz: lf.cz(yy), cx: lf.cx(yy) });

    /* arms: shoulder → elbow → wrist → hand tip */
    const al = (m.arms || 18) * PI / 180;
    const armLen = { upper: 0.186 * H, fore: 0.146 * H, hand: 0.1 * H };
    const uaR = m.upperArm / (2 * PI);
    const arms = [-1, 1].map((sd) => {
      const sx = sd * (m.shoulder / 2 - uaR * 0.85), sy = y.shoulder - uaR * 0.6;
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

    /* the drawn arm's thickness along its length (sa cm from the shoulder joint), in cm; f = front-back flattening */
    const upK = pchip([0, 0.15, 0.35, 0.6, 0.85, 1], [1.12, 1.1, 0.96, 0.93, 0.8, 0.7]);
    const foK = pchip([0, 0.15, 0.4, 0.75, 1], [0.72, 0.8, 0.72, 0.57, 0.48]);
    const armProfile = (sa) => {
      if (sa <= armLen.upper) return { r: upK(sa / armLen.upper) * uaR, f: 1 };
      const t = Math.min(1, (sa - armLen.upper) / armLen.fore);
      return { r: foK(t) * uaR, f: 1 - 0.28 * t };
    };

    return { m, H, y, K, ring, ring2, N, y0, dy, torsoR, ringAt, legAt, legKeys, arms, armLen, armProfile, neck, head, headH, thighR, uaR };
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
          const x = p.x - sd * L.cx, z = p.z - L.cz, rx = L.r + off, rz = L.r * L.d + off;
          const q = Math.hypot(x / rx, z / rz);
          if (q < 1 && q > 1e-6) { p.x = sd * L.cx + x / q; p.z = L.cz + z / q; hit = true; }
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

  /* ---------- one smooth skin over torso, neck, legs and arms ----------
     Each part is a distance field; they are blended where they meet (shoulders, armpits, hips, neck)
     and the result is meshed with surface nets. Returns flat arrays (cm). */
  const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  B.surface = (M, h = 0.85, opts = {}) => {
    const form = !!opts.form;
    const { y, ring } = M;
    const BIG = 1e4;
    const yTop = M.y0 + (M.N - 1) * M.dy;
    let maxR = 0;
    for (let i = 0; i < M.N; i++) maxR = Math.max(maxR, ring[i * 5], ring[i * 5 + 1] + Math.abs(ring[i * 5 + 2]) + ring[i * 5 + 3] + ring[i * 5 + 4]);
    maxR += 3;
    const torso = (px, py, pz) => {
      const f = (py - M.y0) / M.dy, fc = Math.max(0, Math.min(M.N - 1, f));
      const i0 = Math.floor(fc), i1 = Math.min(M.N - 1, i0 + 1), t = fc - i0;
      const cz = ring[i0 * 5 + 2] + (ring[i1 * 5 + 2] - ring[i0 * 5 + 2]) * t;
      const z = pz - cz, rho = Math.hypot(px, z), th = Math.atan2(z, px);
      const R = M.torsoR(i0, th) * (1 - t) + M.torsoR(i1, th) * t;
      let d = (rho - R) * 0.9;
      const out = py < M.y0 ? M.y0 - py : py > yTop ? py - yTop : 0;
      if (out > 0) d = d > 0 ? Math.hypot(d, out) : out;
      if (opts.torsoBottom != null) d = Math.max(d, opts.torsoBottom - py);
      return d;
    };
    const withLegs = opts.legs !== false;
    const legB = opts.legBottom != null ? opts.legBottom : y.ankle * 0.45, legT = y.crotch + 13;
    const leg = (px, py, pz, sd) => {
      const yc = Math.max(legB, Math.min(legT, py));
      const L = M.legAt(yc);
      const rz = L.r * L.d;
      const q = Math.hypot((px - sd * L.cx) / L.r, (pz - L.cz) / rz);
      let d = (q - 1) * Math.min(L.r, rz);
      const out = py < legB ? legB - py : py > legT ? py - legT : 0;
      if (out > 0) d = d > 0 ? Math.hypot(d, out) : out;
      if (opts.legBottom != null) d = Math.max(d, legB - py); // cut flat, like a dress form
      return d;
    };
    // a dress form ends each shoulder in a rounded cap instead of an arm
    const caps = form
      ? M.arms.map((A) => {
          const J = A.segs[0].a;
          return { x: J.x - A.side * M.uaR * 0.45, y: J.y - M.uaR * 0.35, z: -0.3 };
        })
      : [];
    const cap = (px, py, pz, c) => (Math.hypot((px - c.x) / (M.uaR * 0.85), (py - c.y) / (M.uaR * 1.35), (pz - c.z) / (M.uaR * 1.2)) - 1) * M.uaR * 0.85;
    const arms = (form || opts.arms === false ? [] : M.arms).map((A) => {
      const J = A.segs[0].a, W = A.segs[1].b;
      const L = Math.hypot(W.x - J.x, W.y - J.y), ax = (W.x - J.x) / L, ay = (W.y - J.y) / L;
      const ux = -ay * A.side, uy = ax * A.side;
      const r0 = M.armProfile(0).r;
      const del = { x: J.x + ax * M.uaR * 0.75 - ux * M.uaR * 0.12, y: J.y + ay * M.uaR * 0.75 - uy * M.uaR * 0.12, z: -0.2 };
      const box = { x0: Math.min(J.x, W.x) - r0 - 4, x1: Math.max(J.x, W.x) + r0 + 4, y0: Math.min(J.y, W.y) - r0 - 4, y1: Math.max(J.y, W.y) + r0 + 4 };
      const fn = (px, py, pz) => {
        const vx = px - J.x, vy = py - J.y;
        const s = vx * ax + vy * ay, sc = Math.max(0, Math.min(L, s));
        const pr = M.armProfile(sc), r = pr.r * 0.92;
        const dx = px - (J.x + ax * sc), dy = py - (J.y + ay * sc);
        const lat = dx * ux + dy * uy, along = s - sc;
        let d = (Math.hypot(lat / pr.f, pz, along) - r) * pr.f;
        // deltoid: a soft ellipsoid over the shoulder joint
        const ex = px - del.x, ey = py - del.y, ez = pz - del.z;
        const el = ex * ux + ey * uy, ea = ex * ax + ey * ay;
        const qd = Math.hypot(el / (M.uaR * 0.95), ea / (M.uaR * 1.5), ez / M.uaR);
        return smin(d, (qd - 1) * M.uaR * 0.95, 1.5);
      };
      return { fn, box };
    });
    const nk = M.neck, nA = { y: y.neckBase - 4, z: nk.cz - (form ? 0 : 0.9) }, nB = { y: form ? y.neckBase + 4.5 : nk.y1 + 1.5, z: nk.cz + (form ? 0 : 0.6) };
    const neck = (px, py, pz) => {
      const vy = nB.y - nA.y, vz = nB.z - nA.z, L2 = vy * vy + vz * vz;
      const t = Math.max(0, Math.min(1, ((py - nA.y) * vy + (pz - nA.z) * vz) / L2));
      const d = Math.hypot(px, py - (nA.y + vy * t), pz - (nA.z + vz * t)) - nk.r * (1 - 0.04 * t);
      return form ? Math.max(d, py - nB.y) : d;
    };
    const field = (px, py, pz) => {
      let d = BIG;
      if (py > M.y0 - 4 && py < yTop + 4 && Math.abs(px) < maxR && Math.abs(pz) < maxR) d = torso(px, py, pz);
      if (py > nA.y - 4 && py < nB.y + nk.r + 2 && Math.abs(px) < nk.r + 5) d = smin(d, neck(px, py, pz), 3);
      if (withLegs && py < legT + 5) {
        const dl = Math.min(leg(px, py, pz, -1), leg(px, py, pz, 1));
        d = smin(d, dl, 2.5);
      }
      for (const c of caps) if (Math.abs(py - c.y) < M.uaR * 2 + 3) d = smin(d, cap(px, py, pz, c), 2.5);
      for (const A of arms)
        if (px > A.box.x0 && px < A.box.x1 && py > A.box.y0 && py < A.box.y1 && Math.abs(pz) < 12) d = smin(d, A.fn(px, py, pz), 2.2);
      return d;
    };
    // grid
    let gx0 = -maxR, gx1 = maxR;
    for (const A of arms) { gx0 = Math.min(gx0, A.box.x0); gx1 = Math.max(gx1, A.box.x1); }
    const gy0 = (withLegs ? legB : opts.torsoBottom != null ? opts.torsoBottom : M.y0) - 2, gy1 = nB.y + nk.r + 2, gz0 = -maxR, gz1 = maxR;
    const nx = Math.ceil((gx1 - gx0) / h) + 1, ny = Math.ceil((gy1 - gy0) / h) + 1, nz = Math.ceil((gz1 - gz0) / h) + 1;
    const F = new Float32Array(nx * ny * nz);
    // coarse pass: skip blocks that are clearly far from the surface
    const C = 4, cx = Math.ceil(nx / C) + 1, cy = Math.ceil(ny / C) + 1, cz = Math.ceil(nz / C) + 1;
    const coarse = new Float32Array(cx * cy * cz);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) coarse[i + cx * (j + cy * k)] = field(gx0 + i * C * h, gy0 + j * C * h, gz0 + k * C * h);
    const reach = C * h * 1.8;
    for (let k = 0; k < nz; k++) {
      const pz = gz0 + k * h, kc = Math.round(k / C);
      for (let j = 0; j < ny; j++) {
        const py = gy0 + j * h, jc = Math.round(j / C);
        for (let i = 0; i < nx; i++) {
          const v = coarse[Math.round(i / C) + cx * (jc + cy * kc)];
          F[i + nx * (j + ny * k)] = Math.abs(v) > reach ? v : field(gx0 + i * h, py, pz);
        }
      }
    }
    // surface nets
    const pos = [], idx = [];
    const cell = new Int32Array(nx * ny * nz).fill(-1);
    const offs = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    const cxyz = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          const b = i + nx * (j + ny * k);
          let mask = 0;
          for (let c = 0; c < 8; c++) { v[c] = F[b + offs[c]]; if (v[c] < 0) mask |= 1 << c; }
          if (mask === 0 || mask === 255) continue;
          let sx = 0, sy = 0, sz = 0, n = 0;
          for (const [a, c] of E) {
            if ((v[a] < 0) === (v[c] < 0)) continue;
            const t = v[a] / (v[a] - v[c]);
            sx += cxyz[a][0] + (cxyz[c][0] - cxyz[a][0]) * t;
            sy += cxyz[a][1] + (cxyz[c][1] - cxyz[a][1]) * t;
            sz += cxyz[a][2] + (cxyz[c][2] - cxyz[a][2]) * t;
            n++;
          }
          cell[b] = pos.length / 3;
          pos.push(gx0 + (i + sx / n) * h, gy0 + (j + sy / n) * h, gz0 + (k + sz / n) * h);
        }
    const quad = (a, b2, c, d, flip) => {
      if (a < 0 || b2 < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, b2, c, a, c, d); else idx.push(a, d, c, a, c, b2);
    };
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const p = i + nx * (j + ny * k), f0 = F[p] < 0;
          if (f0 !== F[p + 1] < 0) quad(cell[p - nx - nx * ny], cell[p - nx * ny], cell[p], cell[p - nx], f0);
          if (f0 !== F[p + nx] < 0) quad(cell[p - 1 - nx * ny], cell[p - 1], cell[p], cell[p - nx * ny], f0);
          if (f0 !== F[p + nx * ny] < 0) quad(cell[p - 1 - nx], cell[p - nx], cell[p], cell[p - 1], f0);
        }
    return { pos: new Float32Array(pos), idx: new Uint32Array(idx), field };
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
    if (yy <= M.y.crotch) { const L = M.legAt(yy); return { front: L.r * L.d + L.cz, back: L.r * L.d - L.cz }; }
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
    const legOut = (yy) => { const L = M.legAt(yy); return L.cx + L.r; };
    const yLow = M.y.crotch - 3;
    for (let yy = M.y.neckBase; yy >= yLow; yy -= 1.5) {
      const i = M.ringAt(Math.max(yy, M.y.crotch + 2));
      let w = 0;
      for (let k = 0; k <= 12; k++) w = Math.max(w, M.torsoR(i, (k / 12) * (PI / 2)) * Math.cos((k / 12) * (PI / 2)));
      // below the hip line, ease the outline into the outer thigh so there is no ledge
      if (yy < M.y.hip) {
        const t = Math.min(1, Math.max(0, (yy - yLow) / (M.y.hip - yLow)));
        const s = t * t * (3 - 2 * t);
        w = legOut(yy) + (w - legOut(yy)) * s;
      }
      side.push([w, Y(yy)]);
    }
    const crotchY = Y(M.y.crotch + 0.5);
    const sw = side[side.length - 1][0];
    const torso = [...side, [sw * 0.45, crotchY - 0.2], [0, crotchY + 0.8], [-sw * 0.45, crotchY - 0.2], ...side.slice().reverse().map(([x, y]) => [-x, y])];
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
