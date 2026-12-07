/* Atelier — a parametric human body built from real measurements (cm).
   One model drives the cloth collision surface of the 3D viewer (the body itself is never drawn) and the 2D croquis.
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
      mode: 'human',
      skin: preset === 'men' ? B.SKIN[2] : B.SKIN[1],
      hair: preset === 'men' ? 'short' : preset === 'child' ? 'ponytail' : 'long',
      hairColor: B.HAIR_COLORS[1],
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

  /* ---------- 3D avatar: a smooth dress-form figure built from the same body the cloth drapes on ---------- */
  B.avatar = (THREE, M, look = 'mannequin') => {
    const grp = new THREE.Group();
    const color = look === 'skin' ? M.m.skin || '#d8a582' : '#dcd6cf';
    const mat = new THREE.MeshStandardMaterial({ color, roughness: look === 'skin' ? 0.62 : 0.5, metalness: 0 });
    const SEG = 40;
    // a tube from a list of rings: each ring is { c: {x,y,z}, rx, rz } lying in the horizontal plane
    // (or across an axis, for arms), closed with caps at both ends
    const tube = (rings, frame) => {
      const pos = [], idx = [];
      rings.forEach((r) => {
        for (let k = 0; k <= SEG; k++) {
          const th = (k / SEG) * 2 * PI;
          const p = frame(r, th);
          pos.push(p.x, p.y, p.z);
        }
      });
      for (let i = 0; i < rings.length - 1; i++)
        for (let k = 0; k < SEG; k++) {
          const a = i * (SEG + 1) + k, b = a + 1, c = a + SEG + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      // caps
      for (const [ri, flip] of [[0, true], [rings.length - 1, false]]) {
        const ctr = frame({ ...rings[ri], rx: 0, rz: 0, r0: true }, 0);
        const ci = pos.length / 3;
        pos.push(ctr.x, ctr.y, ctr.z);
        for (let k = 0; k < SEG; k++) {
          const a = ri * (SEG + 1) + k, b = a + 1;
          flip ? idx.push(ci, a, b) : idx.push(ci, b, a);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      grp.add(mesh);
      return mesh;
    };
    // torso: the body's own rings (radius at each angle), every 1 cm
    const tr = [];
    for (let i = 0; i < M.N; i += 2) tr.push({ i, y: M.y0 + i * M.dy, cz: M.ring[i * 5 + 2] });
    if (tr[tr.length - 1].i !== M.N - 1) tr.push({ i: M.N - 1, y: M.y0 + (M.N - 1) * M.dy, cz: M.ring[(M.N - 1) * 5 + 2] });
    tube(tr, (r, th) => {
      if (r.r0) return { x: 0, y: r.y, z: r.cz };
      const rr = M.torsoR(r.i, th);
      return { x: Math.cos(th) * rr, y: r.y, z: r.cz + Math.sin(th) * rr };
    });
    // legs: from the ankle up into the hips; feet as soft wedges
    const ly0 = M.legKeys[0].y, ly1 = M.legKeys[M.legKeys.length - 1].y;
    for (const sd of [-1, 1]) {
      const rings = [];
      for (let yy = ly0; yy <= ly1 + 0.01; yy += 1.5) rings.push({ y: yy, ...M.legAt(yy) });
      tube(rings, (r, th) => (r.r0 ? { x: sd * r.cx, y: r.y, z: r.cz } : { x: sd * r.cx + Math.cos(th) * r.r, y: r.y, z: r.cz + Math.sin(th) * r.r * r.d }));
      const L = M.legAt(ly0);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), mat);
      foot.scale.set(L.r * 1.05, Math.max(2.2, ly0 * 1.1), M.H * 0.07);
      foot.position.set(sd * L.cx, ly0 * 0.55, L.cz + M.H * 0.035);
      grp.add(foot);
    }
    // arms: along shoulder → elbow → wrist, as thick as the body's arm profile; hands at the end
    for (const Ar of M.arms) {
      const [u, f] = Ar.segs;
      const Lu = Math.hypot(u.b.x - u.a.x, u.b.y - u.a.y), Lf = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
      const rings = [];
      for (let sa = -M.uaR * 0.6; sa <= Lu + Lf + 0.01; sa += 1) {
        const seg = sa <= Lu ? u : f, t = sa <= Lu ? sa / Lu : (sa - Lu) / Lf;
        const c = { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t };
        const pr = M.armProfile(Math.max(0, sa));
        rings.push({ c, r: pr.r * (sa < 0 ? Math.sqrt(Math.max(0.2, 1 - (sa / (M.uaR * 0.6)) ** 2)) : 1), f: pr.f, dir: { x: (seg.b.x - seg.a.x) / (sa <= Lu ? Lu : Lf), y: (seg.b.y - seg.a.y) / (sa <= Lu ? Lu : Lf) } });
      }
      tube(rings, (r, th) => {
        if (r.r0) return { x: r.c.x, y: r.c.y, z: 0 };
        const nx = -r.dir.y, ny = r.dir.x; // across the arm, in the front plane
        const a = Math.cos(th) * r.r, b = Math.sin(th) * r.r * r.f;
        return { x: r.c.x + nx * a, y: r.c.y + ny * a, z: b };
      });
      const h = Ar.hand, hl = Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
      hand.scale.set(h.r * 1.05, hl * 0.55, h.r * 0.55);
      hand.position.set((h.a.x + h.b.x) / 2, (h.a.y + h.b.y) / 2, 0.3);
      hand.rotation.z = Math.atan2(-(h.b.x - h.a.x), h.b.y - h.a.y);
      grp.add(hand);
    }
    // neck and head
    const nk = M.neck;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(nk.r * 0.92, nk.r, nk.y1 - nk.y0, 32, 1, true), mat);
    neck.position.set(0, (nk.y0 + nk.y1) / 2, nk.cz);
    grp.add(neck);
    const hd = M.head;
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mat);
    head.scale.set(hd.rx, hd.ry, hd.rz);
    head.position.set(0, hd.cy, hd.cz);
    grp.add(head);
    grp.userData.avatar = true;
    return grp;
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
    // the torso is filled without an outline (so no line runs across the hips), and outlined down its sides only
    kids.push(path('Torso', torso, { fill: skin.fill, stroke: { color: 'none', width: 0, dash: 'solid' } }));
    kids.push(path('Torso outline', [...side.slice().reverse().map(([x, y]) => [-x, y]), ...side], { fill: { type: 'none' }, stroke: skin.stroke }, false));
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
