/* Atelier — croquis figures and parametric garment flats.
   Every flat is generated from real measurements in centimetres (1 template unit = 1 cm),
   for a womenswear, menswear or unisex fit block, in sizes XXS–3XL. Outlines are drawn
   on the right of a centre axis x = 0 and mirrored, so garments are symmetrical. */
(function () {
  const T = (window.Templates = {});

  A.newObj = (type, extra) =>
    Object.assign(
      {
        id: A.uid(),
        type,
        name: type[0].toUpperCase() + type.slice(1),
        visible: true,
        locked: false,
        m: [1, 0, 0, 1, 0, 0],
        opacity: 1,
        blend: 'normal',
        fill: { type: 'none' },
        stroke: { color: '#1a1a1a', width: 2, dash: 'solid' },
      },
      extra
    );

  /* ---------------- styles & drawing helpers ---------------- */
  const INK = '#1a1a1a';
  const sOutline = { fill: { type: 'solid', color: '#ffffff' }, stroke: { color: INK, width: 2, dash: 'solid' } };
  const sPiece = { fill: { type: 'solid', color: '#ffffff' }, stroke: { color: INK, width: 1.5, dash: 'solid' } };
  const sDetail = { fill: { type: 'none' }, stroke: { color: INK, width: 1.3, dash: 'solid' } };
  const sFine = { fill: { type: 'none' }, stroke: { color: INK, width: 0.8, dash: 'solid' } };
  const sStitch = { fill: { type: 'none' }, stroke: { color: INK, width: 1, dash: 'stitch' } };
  const sDark = { fill: { type: 'solid', color: INK }, stroke: { color: INK, width: 1, dash: 'solid' } };

  const path = (name, pts, closed, style, smooth = true) =>
    A.newObj('path', {
      name,
      closed,
      nodes: smooth ? A.smoothNodes(pts, closed) : pts.map((p) => ({ x: p.x, y: p.y })),
      fill: A.clone(style.fill),
      stroke: A.clone(style.stroke),
    });
  const sym = (name, half, style) => path(name, A.mirrorClosed(half), true, style);
  const mir = (pts) => pts.map(([x, y, c]) => [-x, y, c]);
  const pair = (name, pts, style, smooth = true) => [path(name + ' R', A.P(pts), false, style, smooth), path(name + ' L', A.P(mir(pts)), false, style, smooth)];
  const pairC = (name, pts, style, smooth = false) => [path(name + ' R', A.P(pts), true, style, smooth), path(name + ' L', A.P(mir(pts)), true, style, smooth)];
  const open = (name, pts, style, smooth = true) => path(name, A.P(pts), false, style, smooth);
  const closed = (name, pts, style, smooth = false) => path(name, A.P(pts), true, style, smooth);
  /* an open line across the axis: give the right half, it is mirrored and joined */
  const across = (name, half, style, smooth = true) => open(name, mir(half.slice(1).reverse()).concat(half), style, smooth);
  const ell = (name, cx, cy, rx, ry, style) => A.newObj('ellipse', { name, cx, cy, rx, ry, fill: A.clone(style.fill), stroke: A.clone(style.stroke) });
  const button = (x, y, r = 0.7) => ell('Button', x, y, r, r, { fill: { type: 'solid', color: '#ffffff' }, stroke: { color: INK, width: 1, dash: 'solid' } });
  const hline = (name, y, x1, x2, style) => open(name, [[x1, y], [x2, y]], style, false);

  class Half {
    constructor() {
      this.p = [];
      this.i = {};
    }
    add(name, x, y, c) {
      if (name) this.i[name] = this.p.length;
      this.p.push([x, y, c ? 'c' : 0]);
      return this;
    }
    pt(name) {
      const q = this.p[this.i[name]];
      return q && { x: q[0], y: q[1] };
    }
  }
  const pom = (label, a, am, b, bm, axis, param) => ({ label, a, am: !!am, b, bm: !!bm, axis, param: param || null });
  const body = (H, style = sOutline) => Object.assign(sym('Body', H.p, style), { role: 'body' });

  /* ---------------- fit blocks (size M, flat measurements in cm) ---------------- */
  const BASE = {
    women: {
      top: { neck: 17, neckDrop: 8.5, shoulder: 38, slope: 4, chest: 48, armhole: 21, waist: 42, waistY: 38, hip: 50, hipY: 58, hem: 49, length: 63, sleeve: 19, sleeveOpen: 15, sleeveAngle: 36 },
      bottom: { waist: 37, hip: 50, hipY: 19, rise: 26, inseam: 78, legOpen: 19, knee: 22, wb: 4 },
      skirt: { waist: 37, hip: 50, hipY: 19, length: 56, hem: 52, wb: 4 },
      height: 175,
    },
    men: {
      top: { neck: 19, neckDrop: 9, shoulder: 46, slope: 4.5, chest: 54, armhole: 25, waist: 51, waistY: 44, hip: 53, hipY: 64, hem: 53, length: 72, sleeve: 22, sleeveOpen: 17.5, sleeveAngle: 36 },
      bottom: { waist: 42, hip: 53, hipY: 20, rise: 28, inseam: 81, legOpen: 21, knee: 24, wb: 4 },
      skirt: { waist: 42, hip: 53, hipY: 20, length: 56, hem: 56, wb: 4 },
      height: 183,
    },
    unisex: {
      top: { neck: 18, neckDrop: 9, shoulder: 43, slope: 4.2, chest: 52, armhole: 23.5, waist: 48, waistY: 41, hip: 52, hipY: 61, hem: 51, length: 69, sleeve: 21, sleeveOpen: 16.5, sleeveAngle: 36 },
      bottom: { waist: 40, hip: 52, hipY: 20, rise: 27, inseam: 80, legOpen: 20, knee: 23, wb: 4 },
      skirt: { waist: 40, hip: 52, hipY: 20, length: 56, hem: 54, wb: 4 },
      height: 179,
    },
  };
  T.FITS = [['women', 'Womenswear'], ['men', 'Menswear'], ['unisex', 'Unisex']];
  T.SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
  /* grade per size step away from M */
  const GRADE = { neck: 0.5, neckDrop: 0.3, shoulder: 1.2, chest: 2, armhole: 0.7, waist: 2, waistY: 0.6, hip: 2, hipY: 0.5, hem: 2, length: 1.5, sleeve: 0.8, sleeveOpen: 0.5, rise: 0.6, inseam: 0.3, legOpen: 0.6, knee: 0.8, underbust: 2 };

  /* the measurement a POM edits, with a friendly name */
  T.PARAM_LABEL = {
    chest: 'Chest width', length: 'Length', shoulder: 'Across shoulder', neck: 'Neck width', neckDrop: 'Front neck drop',
    sleeve: 'Sleeve length', sleeveOpen: 'Sleeve opening', armhole: 'Armhole depth', waist: 'Waist width', hip: 'Hip width',
    hem: 'Hem width', rise: 'Front rise', inseam: 'Inseam', legOpen: 'Leg opening', knee: 'Knee width', underbust: 'Under-bust band',
  };

  /* ================= TOPS, DRESSES, OUTERWEAR, ONE-PIECES ================= */
  function genTop(p, o) {
    const H = new Half(), kids = [];
    const nh = p.neck / 2, sh = p.shoulder / 2, ch = p.chest / 2, drop = p.neckDrop;
    const nl = o.neck || 'crew';
    let sleeveGeo = null;

    if (o.bib) {
      // overalls bib
      H.add('CF', 0, 0, 'c').add('NP', p.bib / 2, 0, 'c').add('BB', p.bib / 2 + 1, p.waistY - 4, 'c');
    } else if (nl === 'cami' || nl === 'sport') {
      const strap = nl === 'sport' ? 3.2 : 1.2;
      H.add('CF', 0, drop, nl === 'cami' ? 'c' : 0).add('NP', nh + strap, drop - 4, 'c').add('UA', ch, p.armhole, 'c');
      kids.push(...pairC('Strap', [[nh, 0], [nh + strap, 0], [nh + strap + 0.8, drop - 4], [nh + 0.8, drop - 4]], sPiece));
    } else {
      if (nl === 'v' || nl === 'square' || nl === 'lapel' || nl === 'wrap') H.add('CF', 0, drop, 'c');
      else H.add('CF', 0, drop);
      if (nl === 'square') H.add('SQ', nh, drop, 'c');
      else if (!['v', 'lapel', 'wrap'].includes(nl)) H.add(null, nh * 0.62, drop * 0.8);
      H.add('NP', nh, 0, 'c');
      H.add('SP', sh, p.slope, 'c');
      if (o.sleeve === 'none') {
        H.add(null, sh + (ch - sh) * 0.18, p.slope + (p.armhole - p.slope) * 0.72);
        H.add('UA', ch, p.armhole, 'c');
      } else {
        const th = (p.sleeveAngle * Math.PI) / 180, dx = Math.cos(th), dy = Math.sin(th);
        const SP = { x: sh, y: p.slope };
        const O = { x: SP.x + dx * p.sleeve, y: SP.y + dy * p.sleeve };
        const I = { x: O.x - dy * p.sleeveOpen, y: O.y + dx * p.sleeveOpen };
        H.add('SO', O.x, O.y, 'c').add('SI', I.x, I.y, 'c').add('UA', ch, p.armhole, 'c');
        sleeveGeo = { SP, O, I, dx, dy, UA: { x: ch, y: p.armhole } };
      }
    }

    // side seam and bottom
    let hemY = p.length;
    if (o.legs) {
      H.add('WA', p.waist / 2, p.waistY);
      H.add('HIP', p.hip / 2, p.waistY + 18);
      const crotch = p.waistY + p.rise;
      hemY = crotch + p.inseam;
      const lc = p.hip / 4 + 1;
      const hi = Math.max(1.6, lc - p.legOpen / 2);
      H.add('HO', hi + p.legOpen, hemY, 'c').add('HI', hi, hemY, 'c');
      H.add('CRI', 1.4, crotch + 2).add('CR', 0, crotch, 'c');
    } else {
      if (o.fitted) {
        H.add('WA', p.waist / 2, p.waistY, o.flare ? 'c' : 0);
        if (!o.flare && p.length > p.hipY + 4) H.add('HIP', p.hip / 2, p.hipY);
      }
      if (o.hem === 'curved') {
        H.add('HE', p.hem / 2, hemY - 7, 'c').add(null, (p.hem / 2) * 0.55, hemY - 1.2).add('CH', 0, hemY);
      } else if (o.flare) {
        H.add('HE', p.hem / 2, hemY, 'c').add(null, (p.hem / 2) * 0.5, hemY + 1.4).add('CH', 0, hemY + 1.8);
      } else if (o.hem === 'cutaway') {
        H.add('HE', p.hem / 2, hemY, 'c').add('CH', 0, hemY - 4, 'c');
      } else H.add('HE', p.hem / 2, hemY, 'c').add('CH', 0, hemY, 'c');
    }
    kids.unshift(body(H, o.bodyStyle));

    /* ----- neckline details ----- */
    if (nl === 'crew') kids.push(across('Neckband', [[0, drop + 2.2], [nh * 0.62 + 0.6, drop * 0.8 + 1.9], [nh + 1.6, 0.8]], sDetail));
    if (nl === 'v') kids.push(across('V band', [[0, drop + 3], [nh + 1.6, 0.6]], sDetail, false));
    if (nl === 'scoop' || nl === 'boat' || nl === 'square') kids.push(across('Neck stitch', nl === 'square' ? [[0, drop + 1.4, 'c'], [nh + 1.3, drop + 1.4, 'c'], [nh + 1.3, 0.6]] : [[0, drop + 1.5], [nh * 0.62 + 0.6, drop * 0.8 + 1.3], [nh + 1.3, 0.7]], sStitch, nl !== 'square'));
    if (nl === 'turtle' || nl === 'mock') {
      const h = nl === 'turtle' ? 13 : 5;
      kids.push(sym('Collar', [[0, -h], [nh + 0.6, -h, 'c'], [nh + 1.2, 0.6, 'c'], [nh * 0.62, drop * 0.8 + 0.8], [0, drop + 1]], sPiece));
      if (nl === 'turtle') kids.push(hline('Collar fold', -6, -(nh + 0.85), nh + 0.85, sDetail));
      for (let x = -nh + 1.5; x < nh; x += 2.2) kids.push(open('Rib', [[x, -h + 1], [x, (nl === 'turtle' ? -6.5 : drop * 0.6)]], sFine, false));
    }
    if (nl === 'collar' || nl === 'polo') {
      const r = nl === 'polo' ? 0 : 1;
      kids.push(...pairC('Collar', [[0.4, drop + 0.6], [nh + 0.6, -1.6], [nh + 2.8, 1.4], [nh * 0.95 + (r ? 0 : 1), drop + 6.5]], sPiece, !r));
      kids.push(across('Collar stand', [[0, drop - 2.2], [nh - 0.2, -1.2]], sFine));
    }
    if (nl === 'rib') {
      kids.push(sym('Rib collar', [[0, -2.5], [nh + 0.6, -3, 'c'], [nh + 2.2, 0.8, 'c'], [nh * 0.62, drop * 0.8 + 1.8], [0, drop + 2.4]], sPiece));
    }
    if (nl === 'lapel') {
      const by = o.lapelY || drop;
      kids.push(...pair('Lapel', [[nh, 0, 'c'], [nh + 4, 9, 'c'], [nh + 2.6, 10.6, 'c'], [nh + 6.4, 13.5, 'c'], [o.double ? 6 : 1.2, by, 'c']], sDetail, false));
      kids.push(...pair('Collar edge', [[nh, 0], [nh * 0.55, 6], [o.double ? 4 : 0.6, by]], sFine, false));
    }
    if (nl === 'wrap') {
      kids.push(open('Wrap edge', [[nh, 0], [nh * 0.2, drop * 0.75], [-(p.waist / 2) + 1.2, p.waistY]], sDetail));
      kids.push(ell('Tie knot', -(p.waist / 2) + 2, p.waistY + 1, 1.6, 1.2, sPiece), open('Tie', [[-(p.waist / 2) + 2, p.waistY + 2], [-(p.waist / 2) + 0.5, p.waistY + 18]], sDetail), open('Tie', [[-(p.waist / 2) + 2.5, p.waistY + 2], [-(p.waist / 2) + 5, p.waistY + 16]], sDetail));
    }
    if (nl === 'hood') {
      kids.push(sym('Hood', [[0, -35.5], [nh * 0.55, -35], [nh + 5, -30], [nh + 7.2, -17], [nh + 3.4, -2.5], [nh * 0.55, drop - 2.5], [0, drop]], sPiece));
      kids.push(across('Hood opening', [[0, -29], [nh + 2, -16], [nh - 0.6, drop - 3.5]], sDetail));
      kids.push(...pair('Drawcord', [[2.5, drop - 1.5], [2.8, drop + 13]], sDetail, false));
      kids.push(ell('Aglet', 2.8, drop + 13.6, 0.5, 0.9, sDark), ell('Aglet', -2.8, drop + 13.6, 0.5, 0.9, sDark));
    }
    if (o.bow) {
      kids.push(ell('Bow loop', -3.2, drop + 1.5, 3.4, 1.8, sPiece), ell('Bow loop', 3.2, drop + 1.5, 3.4, 1.8, sPiece), ell('Bow knot', 0, drop + 1.5, 1.2, 1.4, sPiece));
      kids.push(open('Bow tail', [[-0.6, drop + 2.6], [-2.5, drop + 12]], sDetail), open('Bow tail', [[0.6, drop + 2.6], [2.8, drop + 11]], sDetail));
    }
    if (o.bib) {
      kids.push(...pairC('Strap', [[p.bib / 2 - 3.6, 0], [p.bib / 2 - 0.4, 0], [p.bib / 2 + 0.8, -26], [p.bib / 2 - 2.4, -26]], sPiece));
      kids.push(...pairC('Buckle', [[p.bib / 2 - 3.8, -1.2], [p.bib / 2 - 0.2, -1.2], [p.bib / 2 - 0.2, 2.2], [p.bib / 2 - 3.8, 2.2]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.4, dash: 'solid' } }));
      kids.push(closed('Bib pocket', [[-8, 6], [8, 6], [8, 18], [-8, 18]], sDetail));
      kids.push(across('Bib stitch', [[0, 1.2], [p.bib / 2 - 1.2, 1.2, 'c'], [p.bib / 2 - 0.4, p.waistY - 4.5]], sStitch, false));
    }
    if (o.underband) kids.push(across('Underband', [[0, hemY - 6], [ch - 0.4, hemY - 6]], sDetail, false));

    /* ----- sleeves ----- */
    if (sleeveGeo) {
      const { O, I, dx, dy, SP, UA } = sleeveGeo;
      const at = (d) => [[O.x - dx * d, O.y - dy * d], [I.x - dx * d, I.y - dy * d]];
      if (o.cuff) kids.push(...pair('Cuff', at(o.cuff), sDetail, false));
      else if (o.sleeveStitch !== false) kids.push(...pair('Sleeve stitch', at(2), sStitch, false));
      if (o.cuffButton) kids.push(button(I.x - dx * (o.cuff / 2) + dy * 1.6, I.y - dy * (o.cuff / 2) - dx * 1.6, 0.6), button(-(I.x - dx * (o.cuff / 2) + dy * 1.6), I.y - dy * (o.cuff / 2) - dx * 1.6, 0.6));
      if (o.quilt) {
        const len = Math.hypot(O.x - SP.x, O.y - SP.y), w0 = Math.hypot(UA.x - SP.x, UA.y - SP.y);
        for (let d = 12; d < len - 6; d += 12) {
          const t = d / len, w = w0 + (p.sleeveOpen - w0) * t;
          const a = { x: SP.x + dx * d, y: SP.y + dy * d };
          kids.push(...pair('Sleeve quilting', [[a.x, a.y], [a.x - dy * w * 0.98, a.y + dx * w * 0.98]], sFine, false));
        }
      }
      if (o.sleevePocket) kids.push(closed('Sleeve pocket', [[SP.x + dx * 14 - dy * 3, SP.y + dy * 14 + dx * 3], [SP.x + dx * 22 - dy * 3, SP.y + dy * 22 + dx * 3], [SP.x + dx * 22 - dy * 9, SP.y + dy * 22 + dx * 9], [SP.x + dx * 14 - dy * 9, SP.y + dy * 14 + dx * 9]], sStitch));
    }

    /* ----- body details ----- */
    const fy = nl === 'lapel' ? o.lapelY || drop : drop;
    if (o.front === 'buttons' || o.front === 'open') {
      const w = o.front === 'open' ? 1.8 : 1.6;
      const bottom = o.hem === 'curved' ? hemY : hemY - (o.hem === 'cutaway' ? 4 : 0);
      kids.push(open('Placket L', [[-w, fy], [-w, bottom]], sDetail, false), open('Placket R', [[w, fy], [w, bottom]], sDetail, false));
      const end = o.buttonsTo || bottom - 8;
      for (let y = fy + 4; y <= end; y += o.buttonGap || 9) kids.push(button(0, y));
    }
    if (o.front === 'double') for (let y = fy + 2; y <= fy + 22; y += 10) kids.push(button(-6, y, 1), button(6, y, 1));
    if (o.front === 'single') for (let y = fy + 3; y <= fy + 3 + (o.buttons - 1) * 10; y += 10) kids.push(button(-0.6, y, 1));
    if (o.front === 'zip' || o.front === 'halfzip') {
      const zEnd = o.front === 'halfzip' ? drop + 16 : hemY;
      kids.push(open('Zip', [[0, nl === 'hood' ? drop : nl === 'turtle' || nl === 'mock' ? (nl === 'turtle' ? -13 : -5) : drop], [0, zEnd]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.6, dash: 'dotted' } }, false));
      kids.push(...pair('Zip stitch', [[1, drop], [1, zEnd]], sStitch, false));
      kids.push(closed('Zip pull', [[-0.8, drop + 0.5], [0.8, drop + 0.5], [0.8, drop + 4], [-0.8, drop + 4]], sDark));
    }
    if (o.front === 'polo') {
      kids.push(closed('Placket', [[-1.6, drop], [1.6, drop], [1.6, drop + 12], [-1.6, drop + 12]], sDetail));
      kids.push(button(0, drop + 3.5), button(0, drop + 8.5));
    }
    const ribH = o.ribHem;
    if (ribH) {
      kids.push(hline('Rib band', hemY - ribH, -(p.hem / 2) + 0.2, p.hem / 2 - 0.2, sDetail));
      for (let x = -(p.hem / 2) + 2; x < p.hem / 2 - 1; x += 2.4) kids.push(open('Rib', [[x, hemY - ribH + 0.6], [x, hemY - 0.6]], sFine, false));
    } else if (o.hemStitch !== false && !o.legs && !o.flare && o.hem !== 'curved' && o.hem !== 'cutaway') kids.push(hline('Hem stitch', hemY - 2, -(p.hem / 2) + 0.3, p.hem / 2 - 0.3, sStitch));
    if (o.flare && !o.legs) kids.push(across('Hem stitch', [[0, hemY + 0.2], [(p.hem / 2) * 0.5, hemY - 0.2], [p.hem / 2 - 0.5, hemY - 1.6]], sStitch));
    if (o.waistSeam) kids.push(across('Waist seam', [[0, p.waistY + 0.4], [p.waist / 2, p.waistY, 'c']], sDetail, false));
    if (o.darts) kids.push(...pair('Dart', [[p.waist / 4 + 1, p.waistY], [p.waist / 4 + 1.8, p.waistY - 12]], sDetail, false));
    if (o.folds && o.flare) kids.push(...pair('Fold', [[p.waist / 4, p.waistY + 8], [p.hem / 4 + 2, hemY - 3]], sFine, false), ...pair('Fold', [[p.waist / 3 + 3, p.waistY + 14], [p.hem / 2.6, hemY - 6]], sFine, false));
    if (o.belt) {
      const y = p.waistY;
      kids.push(closed('Belt', [[-(p.waist / 2) - 0.6, y - 2], [p.waist / 2 + 0.6, y - 2], [p.waist / 2 + 0.6, y + 2], [-(p.waist / 2) - 0.6, y + 2]], sPiece));
      kids.push(closed('Buckle', [[-3, y - 2.8], [3, y - 2.8], [3, y + 2.8], [-3, y + 2.8]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.6, dash: 'solid' } }));
    }
    if (o.yoke) kids.push(...pair('Yoke', [[sh - 0.5, p.slope + 7], [6, p.armhole * 0.6 + 2], [1.6, p.armhole * 0.6 + 4]], sDetail, false));
    if (o.waistband) {
      kids.push(hline('Waistband', hemY - 5, -(p.hem / 2) + 0.2, p.hem / 2 - 0.2, sDetail));
      kids.push(...pair('Waistband tab', [[p.hem / 2 - 7, hemY - 5], [p.hem / 2 - 7, hemY]], sDetail, false), button(-(p.hem / 2) + 5, hemY - 2.5), button(p.hem / 2 - 5, hemY - 2.5));
    }
    if (o.quilt) for (let y = p.armhole + 2; y < hemY - 3; y += 11) kids.push(hline('Quilting', y, -ch + 0.3, ch - 0.3, sFine));
    const pk = o.pockets || [];
    if (pk.includes('chest')) kids.push(closed('Chest pocket', [[ch * 0.28, p.armhole + 2], [ch * 0.28 + 11, p.armhole + 2], [ch * 0.28 + 11, p.armhole + 14], [ch * 0.28 + 5.5, p.armhole + 15.5], [ch * 0.28, p.armhole + 14]], sDetail));
    if (pk.includes('chestWelt')) kids.push(open('Chest welt', [[-(ch * 0.25) - 11, p.armhole + 4], [-(ch * 0.25), p.armhole + 3.2]], sDetail, false));
    if (pk.includes('chestFlap')) {
      kids.push(...pairC('Chest pocket', [[5, p.armhole + 2], [15, p.armhole + 2], [15, p.armhole + 15], [5, p.armhole + 15]], sDetail));
      kids.push(...pairC('Chest flap', [[4.5, p.armhole + 1], [15.5, p.armhole + 1], [15.5, p.armhole + 5], [10, p.armhole + 6.5], [4.5, p.armhole + 5]], sPiece));
      kids.push(button(10, p.armhole + 4.6, 0.6), button(-10, p.armhole + 4.6, 0.6));
    }
    if (pk.includes('kangaroo')) kids.push(closed('Kangaroo pocket', [[-ch * 0.55, hemY - 26], [ch * 0.55, hemY - 26], [ch * 0.75, hemY - (ribH || 0) - 2], [-ch * 0.75, hemY - (ribH || 0) - 2]], sDetail));
    if (pk.includes('welt')) kids.push(...pair('Welt pocket', [[ch * 0.45, hemY - 22], [ch * 0.7, hemY - 12]], sDetail, false));
    if (pk.includes('flap')) kids.push(...pairC('Flap pocket', [[ch * 0.32, hemY - 20], [ch * 0.32 + 15, hemY - 20.5], [ch * 0.32 + 15.2, hemY - 15.8], [ch * 0.32 + 0.2, hemY - 15.4]], sPiece));
    if (pk.includes('patch')) kids.push(...pairC('Patch pocket', [[ch * 0.3, hemY - 24], [ch * 0.3 + 16, hemY - 24], [ch * 0.3 + 16, hemY - 8], [ch * 0.3, hemY - 8]], sDetail));
    if (o.legs) addLegDetails(kids, { ...p, wb: 0, wbY: p.waistY, crotch: p.waistY + p.rise, hemY }, { fly: o.fly, pockets: o.legPockets, crease: o.crease });

    /* ----- points of measure ----- */
    const poms = [];
    const lenTo = o.legs ? 'HO' : o.flare ? 'HE' : 'CH';
    if (o.bib) poms.push(pom('Bib width', 'NP', 0, 'NP', 1, 'x', 'bib'));
    else if (nl === 'cami' || nl === 'sport') poms.push(pom('Chest width', 'UA', 0, 'UA', 1, 'x', 'chest'));
    else {
      poms.push(pom('Chest width', 'UA', 0, 'UA', 1, 'x', 'chest'));
      poms.push(pom(o.legs ? 'Total length (HPS)' : 'Body length (HPS)', 'NP', 0, lenTo, 0, 'y', o.legs ? null : 'length'));
      poms.push(pom('Across shoulder', 'SP', 0, 'SP', 1, 'x', 'shoulder'));
      poms.push(pom('Neck width', 'NP', 0, 'NP', 1, 'x', 'neck'));
      poms.push(pom('Front neck drop', 'NP', 0, 'CF', 0, 'y', 'neckDrop'));
      poms.push(pom('Armhole depth (HPS)', 'NP', 0, 'UA', 0, 'y', 'armhole'));
      if (sleeveGeo) poms.push(pom('Sleeve length', 'SP', 0, 'SO', 0, 'd', 'sleeve'), pom('Sleeve opening', 'SO', 0, 'SI', 0, 'd', 'sleeveOpen'));
    }
    if (nl === 'cami' || nl === 'sport') poms.push(pom('Centre front length', 'CF', 0, lenTo, 0, 'y', 'length'));
    if (H.i.WA != null) poms.push(pom('Waist width', 'WA', 0, 'WA', 1, 'x', 'waist'));
    if (H.i.HIP != null) poms.push(pom('Hip width', 'HIP', 0, 'HIP', 1, 'x', 'hip'));
    if (H.i.HE != null) poms.push(pom(o.flare ? 'Hem sweep' : 'Hem width', 'HE', 0, 'HE', 1, 'x', 'hem'));
    if (o.legs) poms.push(pom('Front rise (from waist)', 'WA', 0, 'CR', 0, 'y', 'rise'), pom('Inseam', 'CR', 0, 'HI', 0, 'y', 'inseam'), pom('Leg opening', 'HO', 0, 'HI', 0, 'x', 'legOpen'));
    return { kids, H, poms };
  }

  /* ================= TROUSERS, SHORTS, UNDERWEAR ================= */
  function addLegDetails(kids, q, o) {
    const { waist, hip, legOpen } = q;
    const top = q.wbY != null ? q.wbY : 0;
    const crotch = q.crotch;
    const lc = hip / 4 + 1;
    const hi = Math.max(1.6, lc - legOpen / 2), ho = hi + legOpen;
    if (o.fly) {
      kids.push(open('Fly', [[-0.3, top + q.wb], [-3.6, top + q.wb + 0.3, 'c'], [-3.6, crotch - 9, 'c'], [-0.3, crotch - 4]], sStitch, false));
      kids.push(open('Fly edge', [[0, top + q.wb], [0, crotch - 3]], sFine, false));
    }
    if (o.pockets === 'slant') kids.push(...pair('Pocket', [[waist / 2 - 6, top + q.wb], [hip / 2 - 0.4, top + q.wb + 13]], sDetail, false));
    if (o.pockets === 'jeans') {
      kids.push(...pair('Front pocket', [[waist / 2 - 9, top + q.wb], [waist / 2 - 5, top + q.wb + 6], [hip / 2 - 0.3, top + q.wb + 8]], sDetail));
      kids.push(...pair('Pocket stitch', [[waist / 2 - 8.2, top + q.wb], [waist / 2 - 4.6, top + q.wb + 5.2], [hip / 2 - 0.3, top + q.wb + 7.2]], sStitch));
      kids.push(closed('Coin pocket', [[waist / 2 - 9.5, top + q.wb + 1.5], [waist / 2 - 4, top + q.wb + 1.5], [waist / 2 - 4, top + q.wb + 6.5], [waist / 2 - 9.5, top + q.wb + 6.5]], sStitch));
    }
    if (o.pockets === 'cargo') {
      const y = crotch + 6;
      kids.push(...pairC('Cargo pocket', [[ho - 2 - 15, y], [ho - 2.4, y], [ho - 3, y + 19], [ho - 2 - 15, y + 19]], sDetail));
      kids.push(...pairC('Cargo flap', [[ho - 2 - 15.5, y - 1], [ho - 2, y - 1], [ho - 2.2, y + 4], [ho - 2 - 15.5, y + 4]], sPiece));
      kids.push(...pair('Pocket', [[waist / 2 - 6, top + q.wb], [hip / 2 - 0.4, top + q.wb + 13]], sDetail, false));
    }
    if (o.loops) for (const x of [waist / 2 - 3, waist / 4 - 1]) kids.push(...pairC('Belt loop', [[x - 0.6, top - 0.6], [x + 0.6, top - 0.6], [x + 0.6, top + q.wb + 0.8], [x - 0.6, top + q.wb + 0.8]], sPiece));
    if (o.crease) kids.push(...pair('Crease', [[lc + (o.wide ? 2 : 0.5), crotch - 6], [(hi + ho) / 2, q.hemY]], { fill: { type: 'none' }, stroke: { color: INK, width: 0.8, dash: 'dashed' } }, false));
    if (o.cuff) kids.push(...pair('Cuff', [[ho, q.hemY - o.cuff], [hi, q.hemY - o.cuff]], sDetail, false));
    else if (o.legHemStitch !== false) kids.push(...pair('Hem stitch', [[ho - 0.2, q.hemY - 2], [hi + 0.2, q.hemY - 2]], sStitch, false));
    if (o.stripe) kids.push(...pairC('Side stripe', [[hip / 2 - 0.6, top + q.wb + 2], [hip / 2 - 3.6, top + q.wb + 2], [ho - 3.2, q.hemY - (o.cuff || 0)], [ho - 0.2, q.hemY - (o.cuff || 0)]], sDark));
    if (o.pouch) kids.push(across('Pouch seam', [[0, crotch - 2], [5, crotch - 6], [6, top + q.wb + 3]], sDetail));
  }

  function genBottom(p, o) {
    const H = new Half(), kids = [];
    const lc = p.hip / 4 + 1;
    const hemY = p.rise + p.inseam;
    const hi = Math.max(1.6, lc - p.legOpen / 2), ho = hi + p.legOpen;
    H.add('WC', 0, 0, 'c').add('WT', p.waist / 2, 0, 'c').add('HIP', p.hip / 2, p.hipY);
    if (o.flare) H.add('KN', Math.min(p.hip / 2 - 0.5, lc + p.knee / 2), p.rise + p.inseam * 0.42);
    H.add('HO', ho, hemY, 'c').add('HI', hi, hemY, 'c');
    if (o.flare) H.add(null, Math.max(1.8, lc - p.knee / 2), p.rise + p.inseam * 0.42);
    H.add('CRI', 1.4, p.rise + 2).add('CR', 0, p.rise, 'c');
    kids.push(body(H));
    if (o.elastic) {
      kids.push(hline('Waistband', p.wb, -(p.waist / 2), p.waist / 2, sDetail));
      for (let x = -(p.waist / 2) + 1.5; x < p.waist / 2 - 0.5; x += 1.6) kids.push(open('Shirring', [[x, 0.6], [x, p.wb - 0.6]], sFine, false));
      if (o.drawcord) kids.push(...pair('Drawcord', [[1.2, p.wb - 0.5], [2.4, p.wb + 9]], sDetail, false), ell('Eyelet', 1.2, p.wb - 1.2, 0.45, 0.45, sDark), ell('Eyelet', -1.2, p.wb - 1.2, 0.45, 0.45, sDark));
    } else {
      kids.push(hline('Waistband', p.wb, -(p.waist / 2) + 0.1, p.waist / 2 - 0.1, sDetail));
      if (!o.noButton) kids.push(button(0, p.wb / 2, 0.9));
    }
    addLegDetails(kids, { ...p, wbY: 0, crotch: p.rise, hemY }, o);
    const poms = [
      pom('Waist width (relaxed)', 'WT', 0, 'WT', 1, 'x', 'waist'),
      pom('Hip width', 'HIP', 0, 'HIP', 1, 'x', 'hip'),
      pom('Front rise', 'WC', 0, 'CR', 0, 'y', 'rise'),
      pom('Inseam', 'CR', 0, 'HI', 0, 'y', 'inseam'),
      pom('Outseam', 'WT', 0, 'HO', 0, 'y', null),
      pom('Leg opening', 'HO', 0, 'HI', 0, 'x', 'legOpen'),
    ];
    if (o.flare) poms.push(pom('Knee width', 'KN', 0, null, 0, 'kn', 'knee'));
    return { kids, H, poms: poms.filter((x) => x.axis !== 'kn') };
  }

  function genBrief(p, o) {
    const H = new Half(), kids = [];
    const w = p.hip / 2 - (o.thong ? 2 : 0);
    H.add('WC', 0, 0, 'c').add('WT', w, 0, 'c');
    if (o.highLeg) H.add(null, w - 2, 5).add(null, p.hip / 5, p.rise - 6);
    else H.add(null, w - 0.6, 6).add(null, p.hip / 4, p.rise - 3.5);
    H.add('CRI', p.gusset / 2, p.rise, 'c').add('CR', 0, p.rise, 'c');
    kids.push(body(H));
    kids.push(hline('Waistband', o.band || 3, -w + 0.1, w - 0.1, sDetail));
    kids.push(...pair('Leg stitch', o.highLeg ? [[w - 1, 1.6], [w - 2.6, 5.4], [p.hip / 5 - 0.6, p.rise - 6.6], [p.gusset / 2 - 0.2, p.rise - 1]] : [[w - 1.6, 4.4], [w - 1.6, 6.4], [p.hip / 4 - 0.8, p.rise - 4.2], [p.gusset / 2 - 0.2, p.rise - 1]], sStitch));
    if (o.pouch) kids.push(across('Pouch seam', [[0, p.rise - 3], [p.gusset / 2 + 2.5, p.rise - 8], [3.5, (o.band || 3) + 2]], sDetail));
    return { kids, H, poms: [pom('Waist width (relaxed)', 'WT', 0, 'WT', 1, 'x', 'hip'), pom('Rise', 'WC', 0, 'CR', 0, 'y', 'rise'), pom('Gusset width', 'CRI', 0, 'CRI', 1, 'x', 'gusset')] };
  }

  function genSwim(p, o) {
    const H = new Half(), kids = [];
    const ch = p.chest / 2;
    H.add('CF', 0, p.neckDrop).add('NP', 7, 0, 'c').add('SP', 10, 0, 'c').add(null, 12.5, p.armhole * 0.6).add('UA', ch, p.armhole, 'c');
    H.add('WA', p.waist / 2, p.waistY).add('HIP', p.hip / 2, p.hipY, 'c').add(null, p.hip / 4 + 1, p.length - 7).add('CRI', 4, p.length, 'c').add('CR', 0, p.length, 'c');
    kids.push(body(H));
    kids.push(across('Neck stitch', [[0, p.neckDrop + 1.4], [7.6, 1]], sStitch), ...pair('Leg stitch', [[p.hip / 2 - 0.6, p.hipY + 1], [p.hip / 4 + 0.6, p.length - 8], [4, p.length - 1]], sStitch));
    return { kids, H, poms: [pom('Chest width', 'UA', 0, 'UA', 1, 'x', 'chest'), pom('Waist width', 'WA', 0, 'WA', 1, 'x', 'waist'), pom('Hip width', 'HIP', 0, 'HIP', 1, 'x', 'hip'), pom('Torso length', 'NP', 0, 'CR', 0, 'y', 'length')] };
  }

  function genBikini(p) {
    const H = new Half(), kids = [];
    // bottom is the measured body; top sits above it
    const top = -28, w = p.hip / 2;
    H.add('WC', 0, 0, 'c').add('WT', w, 0, 'c').add(null, w - 2.5, 4).add(null, p.hip / 5, 11).add('CRI', 3.5, 16, 'c').add('CR', 0, 16, 'c');
    kids.push(body(H));
    kids.push(...pairC('Cup', [[1.2, top + 22], [p.underbust / 4 + 4, top + 22], [5.5, top + 6]], sOutline, false));
    kids.push(...pair('Strap', [[5.5, top + 6], [7.5, top - 2]], sDetail, false));
    kids.push(open('Band', [[-(p.underbust / 2), top + 22], [p.underbust / 2, top + 22]], { fill: { type: 'none' }, stroke: { color: INK, width: 2.2, dash: 'solid' } }, false));
    kids.push(across('Bottom stitch', [[0, 1.4], [w - 0.6, 1.4]], sStitch, false));
    return { kids, H, poms: [pom('Hip width (relaxed)', 'WT', 0, 'WT', 1, 'x', 'hip')] };
  }

  /* ================= SKIRTS ================= */
  function genSkirt(p, o) {
    const H = new Half(), kids = [];
    const flared = ['aline', 'circle', 'pleated', 'tiered', 'wrap'].includes(o.shape);
    H.add('WC', 0, 0, 'c').add('WT', p.waist / 2, 0, 'c');
    if (!flared) H.add('HIP', p.hip / 2, p.hipY);
    H.add('HE', p.hem / 2, p.length, 'c');
    if (flared) H.add(null, (p.hem / 2) * 0.5, p.length + 1.4).add('CH', 0, p.length + 1.8);
    else H.add('CH', 0, p.length, 'c');
    kids.push(body(H));
    kids.push(hline('Waistband', p.wb, -(p.waist / 2) + 0.1, p.waist / 2 - 0.1, sDetail));
    if (o.shape === 'pencil') {
      kids.push(...pair('Dart', [[p.waist / 4 + 0.5, p.wb], [p.waist / 4 + 1, p.wb + 10]], sDetail, false));
      kids.push(open('Vent', [[0, p.length], [0, p.length - 16]], sDetail, false));
    }
    if (o.shape === 'pleated') {
      const n = o.pleats || 7;
      for (let i = 1; i < n; i++) {
        const t = i / n - 0.5;
        kids.push(open('Pleat', [[t * p.waist, p.wb], [t * p.hem, p.length + 1.4 - Math.abs(t) * 1.4]], sDetail, false));
      }
    }
    if (o.shape === 'aline' || o.shape === 'circle') kids.push(...pair('Fold', [[p.waist / 4, p.wb + 6], [p.hem / 4, p.length - 1]], sFine, false), ...(o.shape === 'circle' ? pair('Fold', [[p.waist / 2.4, p.wb + 4], [p.hem / 2.4, p.length - 1]], sFine, false) : []));
    if (o.shape === 'tiered') for (const f of [0.36, 0.68]) {
      const y = p.length * f, wx = p.waist / 2 + (p.hem / 2 - p.waist / 2) * (y / p.length);
      kids.push(hline('Tier seam', y, -wx + 0.2, wx - 0.2, sDetail));
      for (let x = -wx + 2; x < wx - 1; x += 3) kids.push(open('Gather', [[x, y + 0.6], [x + 0.4, y + 3]], sFine, false));
    }
    if (o.shape === 'wrap') kids.push(open('Wrap edge', [[p.waist / 2 * 0.45, p.wb], [-(p.hem / 2) * 0.25, p.length + 1.2]], sDetail), ell('Tie', p.waist / 2 * 0.45, p.wb + 1, 1.2, 1.2, sPiece), open('Tie end', [[p.waist / 2 * 0.45, p.wb + 2], [p.waist / 2 * 0.45 + 2, p.wb + 16]], sDetail));
    if (o.shape === 'denim') {
      kids.push(open('Fly', [[-0.3, p.wb], [-3.2, p.wb + 0.3, 'c'], [-3.2, p.wb + 13, 'c'], [-0.3, p.wb + 16]], sStitch, false));
      kids.push(...pair('Front pocket', [[p.waist / 2 - 8, p.wb], [p.waist / 2 - 4.5, p.wb + 5.5], [p.hip / 2 - 0.3, p.wb + 7.5]], sDetail));
      kids.push(button(0, p.wb / 2, 0.9));
    }
    if (o.slit) kids.push(open('Slit', [[p.hem / 2 * 0.55, p.length + 1.2], [p.hem / 2 * 0.5, p.length - 22]], sDetail, false));
    kids.push(...(flared ? [across('Hem stitch', [[0, p.length - 0.2], [(p.hem / 2) * 0.5, p.length - 0.6], [p.hem / 2 - 0.5, p.length - 2]], sStitch)] : [hline('Hem stitch', p.length - 2, -(p.hem / 2) + 0.3, p.hem / 2 - 0.3, sStitch)]));
    if (o.shape !== 'denim') kids.push(button(-(p.waist / 2) + 2.4, p.wb / 2, 0.8));
    const poms = [pom('Waist width (relaxed)', 'WT', 0, 'WT', 1, 'x', 'waist')];
    if (!flared) poms.push(pom('Hip width', 'HIP', 0, 'HIP', 1, 'x', 'hip'));
    poms.push(pom('Length (CF)', 'WT', 0, 'HE', 0, 'y', 'length'), pom(flared ? 'Hem sweep' : 'Hem width', 'HE', 0, 'HE', 1, 'x', 'hem'));
    return { kids, H, poms };
  }

  /* ================= CROQUIS (drawn, then scaled to real height in cm) ================= */
  const skin = { fill: { type: 'solid', color: '#efe5dc' }, stroke: { color: '#a3968b', width: 1.2, dash: 'solid' } };
  const guide = { fill: { type: 'none' }, stroke: { color: '#b9aca1', width: 0.8, dash: 'dashed' } };
  const WOMAN = [[0, 96], [13, 98, 'c'], [15, 124], [38, 138], [66, 146], [80, 166], [86, 220], [88, 280], [94, 340], [100, 392], [106, 420], [108, 450], [100, 462], [92, 450], [88, 418], [78, 350], [68, 292], [62, 236], [58, 198, 'c'], [56, 232], [46, 296], [56, 360], [64, 410], [62, 470], [56, 550], [49, 640], [47, 720], [38, 800], [33, 846], [38, 880], [42, 902, 'c'], [16, 902, 'c'], [18, 860], [20, 820], [17, 720], [18, 650], [14, 580], [8, 500], [0, 470]];
  const MAN = [[0, 96], [16, 98, 'c'], [18, 126], [48, 140], [84, 152], [96, 174], [100, 230], [100, 290], [104, 350], [108, 400], [112, 430], [112, 462], [104, 472], [96, 460], [94, 420], [88, 356], [80, 296], [74, 240], [70, 206, 'c'], [66, 250], [56, 300], [58, 360], [62, 410], [64, 470], [58, 560], [52, 640], [52, 720], [42, 810], [38, 850], [42, 882], [46, 904, 'c'], [16, 904, 'c'], [20, 860], [22, 820], [19, 720], [20, 650], [16, 580], [10, 500], [0, 474]];
  const blend = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t, p[2]]);
  const croquis = (pts, head, lines, heightCm, child) => () => {
    let body = pts;
    let hd = head;
    if (child) {
      // a child of about 8: bigger head, shorter limbs, straighter body
      body = pts.map(([x, y, c]) => [x * 0.9, y <= 98 ? y * 1.3 : 127 + (y - 98) * 0.62, c]);
      hd = { cy: 62, rx: head.rx * 1.25, ry: head.ry * 1.3 };
    }
    const kids = [sym('Body', body, skin), ell('Head', 0, hd.cy, hd.rx, hd.ry, skin)];
    if (!child) for (const [n, y, w] of lines) kids.push(open(n, [[-w, y], [w, y]], guide, false));
    kids.push(open('Centre front', [[0, child ? 140 : 140], [0, body[body.length - 1][1]]], guide, false));
    const h = Math.max(...body.map((p) => p[1]));
    return T.scaleObjs(kids, heightCm / h);
  };
  const NB = blend(WOMAN, MAN, 0.5);

  /* ================= CATALOGUE ================= */
  // each: [id, name, category, generator, base block, options, measurement changes from the block]
  const L = [];
  const top = (id, name, cat, o, mod) => L.push({ id, name, cat, gen: genTop, block: 'top', o, mod });
  const bot = (id, name, cat, o, mod) => L.push({ id, name, cat, gen: genBottom, block: 'bottom', o, mod });
  const skirt = (id, name, o, mod) => L.push({ id, name, cat: 'Skirts', gen: genSkirt, block: 'skirt', o, mod });

  // Tops
  top('tshirt', 'Crew-neck T-shirt', 'Tops', { neck: 'crew', sleeve: 'short' });
  top('vtee', 'V-neck T-shirt', 'Tops', { neck: 'v', sleeve: 'short' }, (b) => ({ neckDrop: b.neckDrop + 8 }));
  top('longsleeve', 'Long-sleeve tee', 'Tops', { neck: 'crew', sleeve: 'long', cuff: 5 }, (b) => ({ sleeve: b.sleeve * 3.1, sleeveOpen: 9.5, sleeveAngle: 64 }));
  top('oversized', 'Oversized tee', 'Tops', { neck: 'crew', sleeve: 'short' }, (b) => ({ chest: b.chest + 8, hem: b.hem + 8, shoulder: b.shoulder + 10, length: b.length + 4, sleeve: b.sleeve + 2, sleeveOpen: b.sleeveOpen + 3, armhole: b.armhole + 3, sleeveAngle: 28 }));
  top('crop', 'Crop top', 'Tops', { neck: 'scoop', sleeve: 'short', fitted: true }, (b) => ({ length: b.length * 0.66, chest: b.chest - 2, waist: b.chest - 4, waistY: b.length * 0.62, hem: b.chest - 4, neckDrop: b.neckDrop + 3 }));
  top('tank', 'Tank top', 'Tops', { neck: 'scoop', sleeve: 'none' }, (b) => ({ neckDrop: b.neckDrop + 7, shoulder: b.neck + 9, armhole: b.armhole + 3 }));
  top('cami', 'Camisole', 'Tops', { neck: 'cami', sleeve: 'none', hemStitch: true }, (b) => ({ neck: 13, neckDrop: 16, armhole: 19, chest: b.chest - 2, hem: b.hem, length: b.length - 4 }));
  top('polo', 'Polo shirt', 'Tops', { neck: 'polo', sleeve: 'short', front: 'polo', cuff: 2.5, ribHem: 0 }, (b) => ({ neckDrop: 4 }));
  top('shirt', 'Button-up shirt', 'Tops', { neck: 'collar', sleeve: 'long', front: 'buttons', hem: 'curved', cuff: 6, cuffButton: true, pockets: ['chest'] }, (b) => ({ neckDrop: 5, sleeve: b.sleeve * 3, sleeveOpen: 11, sleeveAngle: 66, length: b.length + 6 }));
  top('shortshirt', 'Short-sleeve shirt', 'Tops', { neck: 'collar', sleeve: 'short', front: 'buttons', pockets: ['chest'] }, (b) => ({ neckDrop: 5, sleeve: b.sleeve + 4, sleeveOpen: b.sleeveOpen + 1 }));
  top('blouse', 'Pussy-bow blouse', 'Tops', { neck: 'crew', sleeve: 'long', front: 'buttons', bow: true, cuff: 6, cuffButton: true, hemStitch: false }, (b) => ({ sleeve: b.sleeve * 3, sleeveOpen: 10, sleeveAngle: 64, length: b.length + 2 }));
  top('sweatshirt', 'Sweatshirt', 'Tops', { neck: 'crew', sleeve: 'long', cuff: 6, ribHem: 6 }, (b) => ({ chest: b.chest + 4, hem: b.chest, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64, shoulder: b.shoulder + 4 }));
  top('hoodie', 'Hoodie', 'Tops', { neck: 'hood', sleeve: 'long', cuff: 6, ribHem: 6, pockets: ['kangaroo'] }, (b) => ({ chest: b.chest + 5, hem: b.chest + 1, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64, shoulder: b.shoulder + 5, neckDrop: b.neckDrop + 2 }));
  top('ziphoodie', 'Zip hoodie', 'Tops', { neck: 'hood', sleeve: 'long', cuff: 6, ribHem: 6, front: 'zip', pockets: ['kangaroo'] }, (b) => ({ chest: b.chest + 5, hem: b.chest + 1, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64, shoulder: b.shoulder + 5, neckDrop: b.neckDrop + 2 }));
  top('turtleneck', 'Turtleneck jumper', 'Knitwear', { neck: 'turtle', sleeve: 'long', cuff: 7, ribHem: 6 }, (b) => ({ neckDrop: 3, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 66 }));
  top('jumper', 'Crew-neck jumper', 'Knitwear', { neck: 'crew', sleeve: 'long', cuff: 7, ribHem: 6 }, (b) => ({ chest: b.chest + 2, hem: b.chest - 2, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64 }));
  top('quarterzip', 'Quarter-zip pullover', 'Knitwear', { neck: 'mock', sleeve: 'long', cuff: 6, ribHem: 6, front: 'halfzip' }, (b) => ({ chest: b.chest + 3, hem: b.chest, neckDrop: 3, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64 }));
  top('cardigan', 'Cardigan', 'Knitwear', { neck: 'v', sleeve: 'long', cuff: 6, ribHem: 6, front: 'open', pockets: ['patch'] }, (b) => ({ neckDrop: b.neckDrop + 18, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64, chest: b.chest + 3, hem: b.chest + 2, length: b.length + 2 }));
  top('vest', 'Tailored waistcoat', 'Tops', { neck: 'v', sleeve: 'none', front: 'buttons', hem: 'cutaway', pockets: ['welt'], buttonGap: 6.5 }, (b) => ({ neckDrop: b.neckDrop + 20, shoulder: b.shoulder - 8, armhole: b.armhole + 3, length: b.length - 6, buttonsTo: 0 }));
  top('sportsbra', 'Sports bra', 'Activewear', { neck: 'sport', sleeve: 'none', underband: true, hemStitch: false, bodyStyle: sOutline }, (b) => ({ neck: 14, neckDrop: 13, armhole: 17, chest: b.chest - 10, hem: b.chest - 12, length: 30 }));
  top('trainingtee', 'Training top', 'Activewear', { neck: 'crew', sleeve: 'short', fitted: true }, (b) => ({ chest: b.chest - 2, waist: b.waist - 2, hem: b.hip - 4 }));

  // Outerwear
  top('blazer', 'Blazer', 'Outerwear', { neck: 'lapel', sleeve: 'long', front: 'single', buttons: 2, cuff: 0.01, sleeveStitch: false, hem: 'cutaway', pockets: ['flap', 'chestWelt'], fitted: true }, (b) => ({ lapelY: 30, neckDrop: 30, sleeve: b.sleeve * 3, sleeveOpen: 13, sleeveAngle: 66, chest: b.chest + 3, waist: b.waist + 3, hip: b.hip + 4, hem: b.hip + 4, length: b.length + 6, shoulder: b.shoulder + 2 }));
  top('dbblazer', 'Double-breasted blazer', 'Outerwear', { neck: 'lapel', double: true, sleeve: 'long', front: 'double', sleeveStitch: false, pockets: ['flap', 'chestWelt'], fitted: true }, (b) => ({ lapelY: 26, neckDrop: 26, sleeve: b.sleeve * 3, sleeveOpen: 13, sleeveAngle: 66, chest: b.chest + 4, waist: b.waist + 4, hip: b.hip + 5, hem: b.hip + 5, length: b.length + 6, shoulder: b.shoulder + 2 }));
  top('bomber', 'Bomber jacket', 'Outerwear', { neck: 'rib', sleeve: 'long', cuff: 6, ribHem: 7, front: 'zip', pockets: ['welt'], sleevePocket: true }, (b) => ({ chest: b.chest + 6, hem: b.chest + 1, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 64, shoulder: b.shoulder + 4, neckDrop: 6 }));
  top('denimjacket', 'Denim jacket', 'Outerwear', { neck: 'collar', sleeve: 'long', front: 'buttons', cuff: 6, cuffButton: true, yoke: true, waistband: true, pockets: ['chestFlap'], hemStitch: false, buttonGap: 8.5 }, (b) => ({ neckDrop: 6, chest: b.chest + 5, hem: b.chest + 3, sleeve: b.sleeve * 3, sleeveOpen: 11, sleeveAngle: 64, length: b.length - 6, shoulder: b.shoulder + 3 }));
  top('trench', 'Trench coat', 'Outerwear', { neck: 'lapel', double: true, sleeve: 'long', front: 'double', cuff: 7, belt: true, fitted: true, flare: true, pockets: ['welt'], folds: true }, (b) => ({ lapelY: 24, neckDrop: 24, chest: b.chest + 8, waist: b.chest + 2, hem: b.chest + 22, waistY: b.waistY + 2, length: b.length + 42, sleeve: b.sleeve * 3.05, sleeveOpen: 14, sleeveAngle: 70, shoulder: b.shoulder + 3 }));
  top('overcoat', 'Single-breasted overcoat', 'Outerwear', { neck: 'lapel', sleeve: 'long', front: 'single', buttons: 3, sleeveStitch: false, pockets: ['flap', 'chestWelt'] }, (b) => ({ lapelY: 26, neckDrop: 26, chest: b.chest + 7, hem: b.chest + 10, length: b.length + 36, sleeve: b.sleeve * 3.05, sleeveOpen: 14, sleeveAngle: 70, shoulder: b.shoulder + 3 }));
  top('puffer', 'Puffer jacket', 'Outerwear', { neck: 'mock', sleeve: 'long', cuff: 4, front: 'zip', quilt: true, ribHem: 0, hemStitch: false, pockets: ['welt'] }, (b) => ({ chest: b.chest + 10, hem: b.chest + 8, neckDrop: 4, sleeve: b.sleeve * 3, sleeveOpen: 12, sleeveAngle: 62, shoulder: b.shoulder + 6, length: b.length + 2 }));
  top('parka', 'Hooded parka', 'Outerwear', { neck: 'hood', sleeve: 'long', cuff: 5, front: 'zip', pockets: ['patch', 'chestFlap'] }, (b) => ({ chest: b.chest + 10, hem: b.chest + 12, sleeve: b.sleeve * 3.1, sleeveOpen: 13, sleeveAngle: 68, shoulder: b.shoulder + 6, length: b.length + 18, neckDrop: b.neckDrop + 2 }));
  top('gilet', 'Gilet / puffer vest', 'Outerwear', { neck: 'mock', sleeve: 'none', front: 'zip', quilt: true, hemStitch: false, pockets: ['welt'] }, (b) => ({ chest: b.chest + 8, hem: b.chest + 6, neckDrop: 4, shoulder: b.shoulder - 2, armhole: b.armhole + 4 }));
  top('chore', 'Chore jacket', 'Outerwear', { neck: 'collar', sleeve: 'long', front: 'buttons', cuff: 0.01, sleeveStitch: false, pockets: ['chest', 'patch'], hemStitch: true, buttonGap: 11 }, (b) => ({ neckDrop: 6, chest: b.chest + 6, hem: b.chest + 6, sleeve: b.sleeve * 3, sleeveOpen: 13, sleeveAngle: 64, length: b.length + 2, shoulder: b.shoulder + 4 }));

  // Dresses
  top('shiftdress', 'Shift dress', 'Dresses', { neck: 'boat', sleeve: 'none', darts: true, fitted: true }, (b) => ({ neck: b.neck + 7, neckDrop: 4, shoulder: b.neck + 18, armhole: b.armhole + 1, length: b.length + 30, hip: b.hip + 2, hem: b.hip + 2 }));
  top('aline', 'A-line dress', 'Dresses', { neck: 'scoop', sleeve: 'none', fitted: true, flare: true, waistSeam: true, darts: true, folds: true }, (b) => ({ neckDrop: b.neckDrop + 5, shoulder: b.neck + 12, armhole: b.armhole + 2, waist: b.waist - 2, length: b.length + 32, hem: b.hip + 20 }));
  top('wrapdress', 'Wrap dress', 'Dresses', { neck: 'wrap', sleeve: 'short', fitted: true, flare: true, folds: true }, (b) => ({ neckDrop: b.neckDrop + 16, length: b.length + 40, hem: b.hip + 18 }));
  top('shirtdress', 'Shirt dress', 'Dresses', { neck: 'collar', sleeve: 'short', front: 'buttons', belt: true, fitted: true, flare: true, folds: true }, (b) => ({ neckDrop: 5, length: b.length + 40, hem: b.hip + 14, sleeve: b.sleeve + 3 }));
  top('slipdress', 'Slip dress', 'Dresses', { neck: 'cami', sleeve: 'none', fitted: true, flare: true }, (b) => ({ neck: 13, neckDrop: 16, armhole: 19, length: b.length + 54, waist: b.waist + 2, hem: b.hip + 10 }));
  top('maxidress', 'Maxi dress', 'Dresses', { neck: 'v', sleeve: 'none', fitted: true, flare: true, waistSeam: true, folds: true }, (b) => ({ neckDrop: b.neckDrop + 10, shoulder: b.neck + 12, armhole: b.armhole + 2, length: b.length + 78, hem: b.hip + 34 }));
  top('teedress', 'T-shirt dress', 'Dresses', { neck: 'crew', sleeve: 'short' }, (b) => ({ length: b.length + 30, hem: b.hip + 4 }));
  top('sweaterdress', 'Sweater dress', 'Dresses', { neck: 'turtle', sleeve: 'long', cuff: 7, ribHem: 5 }, (b) => ({ neckDrop: 3, sleeve: b.sleeve * 3, sleeveOpen: 9, sleeveAngle: 66, length: b.length + 34, hem: b.hip }));

  // Bottoms
  bot('trousers', 'Tailored trousers', 'Bottoms', { fly: true, pockets: 'slant', loops: true, crease: true });
  bot('jeans', 'Straight jeans', 'Bottoms', { fly: true, pockets: 'jeans', loops: true });
  bot('skinny', 'Skinny jeans', 'Bottoms', { fly: true, pockets: 'jeans', loops: true }, (b) => ({ legOpen: b.legOpen - 6, hip: b.hip - 2 }));
  bot('flare', 'Flared jeans', 'Bottoms', { fly: true, pockets: 'jeans', loops: true, flare: true }, (b) => ({ legOpen: b.legOpen + 9, knee: b.knee - 3 }));
  bot('wideleg', 'Wide-leg trousers', 'Bottoms', { fly: true, pockets: 'slant', crease: true, wide: true }, (b) => ({ legOpen: b.legOpen + 13, rise: b.rise + 2 }));
  bot('chinos', 'Chinos', 'Bottoms', { fly: true, pockets: 'slant', loops: true }, (b) => ({ legOpen: b.legOpen - 2 }));
  bot('cargo', 'Cargo trousers', 'Bottoms', { fly: true, pockets: 'cargo', loops: true }, (b) => ({ legOpen: b.legOpen + 2, hip: b.hip + 3 }));
  bot('joggers', 'Joggers', 'Activewear', { elastic: true, drawcord: true, cuff: 7, pockets: 'slant', noButton: true }, (b) => ({ legOpen: b.legOpen - 8, hip: b.hip + 2, wb: 5 }));
  bot('trackpants', 'Track pants', 'Activewear', { elastic: true, drawcord: true, stripe: true, noButton: true }, (b) => ({ legOpen: b.legOpen - 3, wb: 5 }));
  bot('leggings', 'Leggings', 'Activewear', { elastic: true, noButton: true }, (b) => ({ waist: b.waist - 6, hip: b.hip - 6, legOpen: 10, rise: b.rise - 1, inseam: b.inseam - 4, wb: 6 }));
  bot('bikeshorts', 'Bike shorts', 'Activewear', { elastic: true, noButton: true }, (b) => ({ waist: b.waist - 6, hip: b.hip - 6, legOpen: 22, inseam: 20, wb: 6 }));
  bot('shorts', 'Chino shorts', 'Bottoms', { fly: true, pockets: 'slant', loops: true }, (b) => ({ inseam: 18, legOpen: b.legOpen + 9 }));
  bot('denimshorts', 'Denim shorts', 'Bottoms', { fly: true, pockets: 'jeans', loops: true }, (b) => ({ inseam: 9, legOpen: b.legOpen + 9 }));
  bot('cargoshorts', 'Cargo shorts', 'Bottoms', { fly: true, pockets: 'cargo', loops: true }, (b) => ({ inseam: 24, legOpen: b.legOpen + 9, hip: b.hip + 3 }));
  bot('sweatshorts', 'Sweat shorts', 'Activewear', { elastic: true, drawcord: true, pockets: 'slant', noButton: true }, (b) => ({ inseam: 16, legOpen: b.legOpen + 10, hip: b.hip + 2, wb: 5 }));

  // Skirts
  skirt('aline-skirt', 'A-line skirt', { shape: 'aline' });
  skirt('pencil', 'Pencil skirt', { shape: 'pencil' }, (b) => ({ hem: b.hip - 4, length: b.length + 6 }));
  skirt('mini', 'Mini skirt', { shape: 'pencil' }, (b) => ({ length: 38, hem: b.hip + 1 }));
  skirt('denimskirt', 'Denim mini skirt', { shape: 'denim' }, (b) => ({ length: 40, hem: b.hip + 2 }));
  skirt('pleated', 'Pleated skirt', { shape: 'pleated', pleats: 9 }, (b) => ({ hem: b.hip + 24, length: b.length + 10 }));
  skirt('circle', 'Circle skirt', { shape: 'circle' }, (b) => ({ hem: b.hip + 46, length: b.length + 6 }));
  skirt('maxiskirt', 'Tiered maxi skirt', { shape: 'tiered' }, (b) => ({ hem: b.hip + 40, length: b.length + 38 }));
  skirt('wrapskirt', 'Wrap skirt', { shape: 'wrap' }, (b) => ({ hem: b.hip + 14, length: b.length + 10 }));
  skirt('kilt', 'Kilt', { shape: 'pleated', pleats: 12, slit: false }, (b) => ({ hem: b.hip + 10, length: b.length + 2 }));

  // One-pieces
  top('jumpsuit', 'Jumpsuit', 'One-pieces', { neck: 'collar', sleeve: 'short', front: 'buttons', legs: true, belt: true, fly: false, pockets: [], buttonsTo: 0 }, (b, all) => ({ neckDrop: 5, rise: all.bottom.rise + 4, inseam: all.bottom.inseam, legOpen: all.bottom.legOpen + 4, hip: all.bottom.hip + 4, buttonsTo: b.waistY - 2 }));
  top('boilersuit', 'Boiler suit', 'One-pieces', { neck: 'collar', sleeve: 'long', front: 'zip', legs: true, cuff: 5, pockets: ['chestFlap'], crease: false }, (b, all) => ({ neckDrop: 6, chest: b.chest + 6, waist: b.waist + 8, sleeve: b.sleeve * 3, sleeveOpen: 12, sleeveAngle: 64, rise: all.bottom.rise + 6, inseam: all.bottom.inseam, legOpen: all.bottom.legOpen + 4, hip: all.bottom.hip + 6, shoulder: b.shoulder + 3 }));
  top('romper', 'Playsuit / romper', 'One-pieces', { neck: 'v', sleeve: 'short', legs: true, fitted: true, belt: true }, (b, all) => ({ neckDrop: b.neckDrop + 10, rise: all.bottom.rise + 4, inseam: 10, legOpen: all.bottom.legOpen + 12, hip: all.bottom.hip + 4 }));
  top('overalls', 'Dungarees / overalls', 'One-pieces', { bib: true, legs: true, pockets: [], crease: false }, (b, all) => ({ bib: 28, waist: all.bottom.hip - 2, waistY: 30, rise: all.bottom.rise + 3, inseam: all.bottom.inseam, legOpen: all.bottom.legOpen + 3, hip: all.bottom.hip + 4 }));

  // Swim & underwear
  L.push({ id: 'swimsuit', name: 'One-piece swimsuit', cat: 'Swim & underwear', gen: genSwim, block: 'top', o: {}, mod: (b) => ({ chest: b.chest - 14, waist: b.waist - 12, hip: b.hip - 14, neckDrop: 14, armhole: 20, waistY: 36, hipY: 50, length: 66 }) });
  L.push({ id: 'bikini', name: 'Bikini', cat: 'Swim & underwear', gen: genBikini, block: 'bottom', o: {}, mod: (b) => ({ hip: b.hip - 18, underbust: b.waist - 2 }) });
  bot('swimtrunks', 'Swim trunks', 'Swim & underwear', { elastic: true, drawcord: true, noButton: true }, (b) => ({ inseam: 13, legOpen: b.legOpen + 10, hip: b.hip + 3, wb: 4 }));
  L.push({ id: 'briefs', name: 'Briefs', cat: 'Swim & underwear', gen: genBrief, block: 'bottom', o: { band: 3, pouch: false }, mod: (b) => ({ hip: b.hip - 16, rise: 24, gusset: 8 }) });
  L.push({ id: 'hipbriefs', name: 'High-leg briefs', cat: 'Swim & underwear', gen: genBrief, block: 'bottom', o: { band: 2, highLeg: true }, mod: (b) => ({ hip: b.hip - 18, rise: 24, gusset: 7 }) });
  L.push({ id: 'pouchbriefs', name: 'Pouch briefs', cat: 'Swim & underwear', gen: genBrief, block: 'bottom', o: { band: 3.5, pouch: true }, mod: (b) => ({ hip: b.hip - 16, rise: 26, gusset: 8 }) });
  bot('boxerbriefs', 'Boxer briefs', 'Swim & underwear', { elastic: true, noButton: true, pouch: true, legHemStitch: true }, (b) => ({ waist: b.waist - 8, hip: b.hip - 10, rise: 23, inseam: 8, legOpen: 22, wb: 4 }));
  bot('boxers', 'Boxer shorts', 'Swim & underwear', { elastic: true, noButton: true, fly: true }, (b) => ({ rise: 28, inseam: 9, legOpen: b.legOpen + 12, hip: b.hip + 4, wb: 4 }));

  T.list = [
    { id: 'croquis-w', name: 'Croquis — women', cat: 'Figures', croquis: croquis(WOMAN, { cy: 50, rx: 34, ry: 48 }, [['Bust line', 232, 50], ['Waist line', 296, 46], ['Hip line', 410, 64]], 175) },
    { id: 'croquis-m', name: 'Croquis — men', cat: 'Figures', croquis: croquis(MAN, { cy: 48, rx: 36, ry: 50 }, [['Chest line', 240, 66], ['Waist line', 300, 56], ['Hip line', 410, 62]], 183) },
    { id: 'croquis-nb', name: 'Croquis — non-binary', cat: 'Figures', croquis: croquis(NB, { cy: 49, rx: 35, ry: 49 }, [['Chest line', 236, 58], ['Waist line', 298, 51], ['Hip line', 410, 63]], 178) },
    { id: 'croquis-kid', name: 'Croquis — child', cat: 'Figures', croquis: croquis(NB, { cy: 49, rx: 35, ry: 49 }, [], 128, true) },
    ...L,
  ];
  T.CATS = ['Figures', 'Tops', 'Knitwear', 'Outerwear', 'Dresses', 'Bottoms', 'Skirts', 'One-pieces', 'Activewear', 'Swim & underwear'];
  T.get = (id) => T.list.find((t) => t.id === id);

  /* resolve measurements for a template, fit, size and the designer's adjustments */
  T.params = (tpl, fit, size, adj = {}) => {
    const all = A.clone(BASE[fit] || BASE.unisex);
    const b = all[tpl.block];
    const p = Object.assign({}, b, tpl.mod ? tpl.mod(b, all) : {});
    const k = T.SIZES.indexOf(size) - 3;
    for (const key in GRADE) if (typeof p[key] === 'number') p[key] += GRADE[key] * k * (key === 'sleeve' && p.sleeve < 30 ? 0.5 : 1);
    for (const key in adj) if (typeof p[key] === 'number') p[key] += adj[key];
    return p;
  };

  /* build a garment: children in cm plus measuring metadata */
  /* shape (optional): a garment's own changes on top of the template —
     morph (an outline drawn by hand, see Freeform), plain (body only), extras (lines drawn on it), warp (reshape pulls) */
  T.build = (tpl, fit = 'unisex', size = 'M', adj = {}, shape = null) => {
    if (tpl.croquis) return { kids: tpl.croquis(), meta: null };
    const p = T.params(tpl, fit, size, adj);
    const r = tpl.gen(p, A.clone(Object.assign({}, tpl.o, { buttonsTo: p.buttonsTo || tpl.o.buttonsTo, lapelY: p.lapelY })));
    if (shape) {
      if (shape.plain) r.kids = r.kids.filter((k) => k.role === 'body');
      if (shape.buttons) T.styleButtons(r.kids, shape.buttons);
      const F0 = T.frame(r.kids);
      if (shape.morph) T.morphKids(r.kids, shape.morph, F0);
      if (shape.extras) for (const x of shape.extras) r.kids.push(T.denorm(A.clone(x), F0));
      const Fm = T.frame(r.kids);
      if (shape.warp && shape.warp.length) T.warpKids(r.kids, shape.warp);
      if (shape.pieces && shape.pieces.length) r.kids.push(...T.pieceKids(shape.pieces, shape.warp || [], Fm));
      const wsh = shape.wash;
      if (wsh && (wsh.fade > 0 || wsh.acid > 0 || wsh.grime > 0)) r.kids.push(T.washKid(r.kids, wsh));
      if (shape.wear && shape.wear.length) r.kids.push(...T.wearKids(shape.wear, shape.warp || [], Fm));
      if (shape.cuts && shape.cuts.length) r.kids.push(...T.cutKids(shape.cuts, shape.warp || [], Fm));
    }
    return { kids: r.kids, meta: { tpl: tpl.id, fit, size, adj: { ...adj }, n: r.H.p.length, idx: r.H.i, poms: r.poms, params: p } };
  };

  /* measure a garment group (or raw kids with cm = 1) → [{label, value(cm), a, b, axis, param}] in group-local coords */
  T.measure = (kids, meta, cm = 1) => {
    if (!meta || !meta.poms) return [];
    const bd = kids.find((c) => c.role === 'body');
    if (!bd || bd.nodes.length !== meta.n * 2 - 2) return [];
    const pt = (name, m) => {
      const i = meta.idx[name];
      if (i == null) return null;
      const fi = !m || i === 0 || i === meta.n - 1 ? i : meta.n + (meta.n - 2 - i);
      const nd = bd.nodes[fi];
      return nd && A.M.apply(bd.m, nd);
    };
    return meta.poms
      .map((pm) => {
        const a = pt(pm.a, pm.am), b = pt(pm.b, pm.bm);
        if (!a || !b) return null;
        const dx = (b.x - a.x) * cm, dy = (b.y - a.y) * cm;
        const value = pm.axis === 'x' ? Math.abs(dx) : pm.axis === 'y' ? Math.abs(dy) : Math.hypot(dx, dy);
        return { ...pm, a, b, value };
      })
      .filter(Boolean);
  };

  /* ---------- free-form reshaping ----------
     A reshape is a list of soft brush pulls. Each pull is anchored relative to the garment's own frame
     (u across from the centre line, v down from the top, as fractions of half-width and height), so the
     same reshape follows the garment through every size. d is the pull in cm, r the brush radius in cm,
     sym mirrors it across the centre line. Everything (outline, seams, buttons, stitching) moves together. */
  T.frame = (kids) => {
    const bd = kids.find((c) => c.role === 'body');
    const pts = bd ? bd.nodes : [];
    if (!pts.length) return { hx: 1, y0: 0, h: 1 };
    let hx = 0, y0 = Infinity, y1 = -Infinity;
    for (const n of pts) { hx = Math.max(hx, Math.abs(n.x)); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
    return { hx: hx || 1, y0, h: y1 - y0 || 1 };
  };
  const brushW = (dx, dy, r) => { const t2 = (dx * dx + dy * dy) / (r * r); return t2 < 1 ? (1 - t2) * (1 - t2) : 0; };
  /* displacement of point (x, y) by one pull already placed in cm: {cx, cy, dx, dy, r, sym} */
  T.pullAt = (op, x, y) => {
    const r = Math.max(op.r, Math.hypot(op.dx, op.dy) / 0.55); // big pulls widen the brush so the cloth never folds over
    const w1 = brushW(x - op.cx, y - op.cy, r);
    if (!op.sym) return { x: w1 * op.dx, y: w1 * op.dy };
    const w2 = brushW(x + op.cx, y - op.cy, r), k = Math.max(1, w1 + w2);
    return { x: (w1 * op.dx - w2 * op.dx) / k, y: (w1 * op.dy + w2 * op.dy) / k };
  };
  /* a hand-drawn outline: the body's right-half nodes (with their curve handles) as offsets from the pattern's */
  const unF = (F, u, v) => ({ x: u * F.hx, y: F.y0 + v * F.h });
  T.morphKids = (kids, morph, F) => {
    const bd = kids.find((c) => c.role === 'body');
    const n = morph.nodes.length;
    if (!bd || bd.nodes.length !== n * 2 - 2) return kids;
    const mirror = (q) => q && { x: -q.x, y: q.y };
    // offsets (cm) from the pattern's own points, scaled with the size
    const kx = morph.ref ? F.hx / morph.ref.hx : 1, ky = morph.ref ? F.h / morph.ref.h : 1;
    const R = morph.nodes.map(([dx, dy, hx, hy, ox, oy], i) => {
      const t = bd.nodes[i], q = { x: t.x + dx * kx, y: t.y + dy * ky };
      return { ...q, hi: hx == null ? null : { x: q.x + hx * kx, y: q.y + hy * ky }, ho: ox == null ? null : { x: q.x + ox * kx, y: q.y + oy * ky } };
    });
    R[0].x = 0; R[n - 1].x = 0;
    if (R[0].ho) R[0].hi = mirror(R[0].ho);
    if (R[n - 1].hi) R[n - 1].ho = mirror(R[n - 1].hi);
    const out = R.slice();
    for (let i = n - 2; i >= 1; i--) out.push({ x: -R[i].x, y: R[i].y, hi: mirror(R[i].ho), ho: mirror(R[i].hi) });
    bd.nodes = out.map((q) => ({ x: q.x, y: q.y, hi: q.hi || undefined, ho: q.ho || undefined }));
    return kids;
  };
  /* lines drawn on a hand-made garment are stored in frame units too, so they scale with the size */
  T.denorm = (o, F) => {
    if (o.type === 'path') o.nodes = o.nodes.map((nd) => ({ ...unF(F, nd.x, nd.y), hi: nd.hi && unF(F, nd.hi.x, nd.hi.y), ho: nd.ho && unF(F, nd.ho.x, nd.ho.y) }));
    else if (o.type === 'ellipse') { const c = unF(F, o.cx, o.cy); Object.assign(o, { cx: c.x, cy: c.y, rx: o.rx * F.hx, ry: o.ry * F.h }); }
    return o;
  };
  /* cut-outs: polygons in frame units, drawn after `after` reshape pulls (later pulls move them too) */
  T.cutKids = (cuts, warp, F) => {
    const out = [];
    for (const c of cuts) {
      const later = warp.slice(c.after || 0).map((w) => T.placePull(w, F));
      const pts = c.pts.map(([u, v]) => {
        let q = unF(F, u, v);
        for (const op of later) { const d = T.pullAt(op, q.x, q.y); q = { x: q.x + d.x, y: q.y + d.y }; }
        return q;
      });
      const mk = (P) => A.newObj('path', { name: 'Cut-out', role: 'cut', closed: true, nodes: P, fill: { type: 'none' }, stroke: { color: '#1a1a1a', width: 3, dash: 'solid' } });
      out.push(mk(pts));
      if (c.sym) out.push(mk(pts.map((q) => ({ x: -q.x, y: q.y })).reverse()));
    }
    return out;
  };
  /* buttons: size (mm across), colour, type, finish, thread colour and how many down each fastening.
     Kids are in cm here; the template's main button is 14 mm, others scale with it. */
  T.BUTTON_TYPES = [['four', '4-hole'], ['two', '2-hole'], ['shank', 'Shank'], ['jeans', 'Jeans tack'], ['snap', 'Snap'], ['covered', 'Fabric-covered'], ['toggle', 'Toggle']];
  T.BUTTON_FINISHES = [['plastic', 'Plastic / resin'], ['metal', 'Metal'], ['pearl', 'Mother of pearl'], ['horn', 'Horn'], ['wood', 'Wood'], ['fabric', 'Fabric']];
  const shade = (hex, k) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return INK;
    const n = parseInt(m[1], 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  T.buttonsOf = (kids) => kids.filter((k) => k.type === 'ellipse' && k.name === 'Button');
  /* fastening columns: buttons sharing an x (centre front, double-breasted rows), top to bottom */
  T.buttonColumns = (kids) => {
    const cols = new Map();
    for (const b of T.buttonsOf(kids)) { const k = Math.round(b.cx * 2) / 2; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(b); }
    return [...cols.values()].filter((c) => c.length >= 2).map((c) => c.sort((a, b) => a.cy - b.cy));
  };
  T.styleButtons = (kids, B) => {
    if (B.count > 0) {
      for (const col of T.buttonColumns(kids)) {
        const y0 = col[0].cy, y1 = col[col.length - 1].cy, n = Math.round(B.count);
        const tmpl = col[0];
        col.forEach((b) => kids.splice(kids.indexOf(b), 1));
        for (let i = 0; i < n; i++) kids.push(Object.assign(A.clone(tmpl), { id: A.uid(), cy: n === 1 ? y0 : y0 + ((y1 - y0) * i) / (n - 1) }));
      }
    }
    const k = B.size ? B.size / 10 / 2 / 0.7 : 1;
    for (const b of T.buttonsOf(kids)) {
      const r = b.rx * k;
      const color = B.color || '#ffffff';
      b.rx = B.type === 'toggle' ? r * 2.3 : r;
      b.ry = B.type === 'toggle' ? r * 0.6 : r;
      b.fill = { type: 'solid', color };
      b.stroke = { color: shade(color, color.toLowerCase() === '#ffffff' ? 0.1 : 0.55), width: 1, dash: 'solid' };
      b.btn = { type: B.type || 'four', finish: B.finish || 'plastic', thread: B.thread || '' };
    }
  };
  /* the details drawn on a button (holes, thread, shank ring, sheen), in its own coordinates */
  T.buttonDetail = (o) => {
    const { cx, cy } = o, r = Math.min(o.rx, o.ry), R = Math.max(o.rx, o.ry), b = o.btn || {};
    const dark = shade((o.fill && o.fill.color) || '#ffffff', 0.35);
    const hole = (x, y) => `<circle cx="${x}" cy="${y}" r="${r * 0.13}" fill="${dark}"/>`;
    const th = b.thread ? ` stroke="${b.thread}" stroke-width="${r * 0.09}" stroke-linecap="round"` : '';
    let s = '';
    if (b.type === 'four') {
      const q = r * 0.28;
      s += hole(cx - q, cy - q) + hole(cx + q, cy - q) + hole(cx - q, cy + q) + hole(cx + q, cy + q);
      if (th) s += `<path d="M${cx - q} ${cy - q}L${cx + q} ${cy + q}M${cx + q} ${cy - q}L${cx - q} ${cy + q}"${th}/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.72}" fill="none" stroke="${dark}" stroke-opacity=".35" stroke-width="${r * 0.06}"/>`;
    } else if (b.type === 'two') {
      const q = r * 0.26;
      s += hole(cx - q, cy) + hole(cx + q, cy);
      if (th) s += `<path d="M${cx - q} ${cy}L${cx + q} ${cy}"${th}/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.72}" fill="none" stroke="${dark}" stroke-opacity=".35" stroke-width="${r * 0.06}"/>`;
    } else if (b.type === 'shank') {
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="none" stroke="${dark}" stroke-opacity=".5" stroke-width="${r * 0.08}"/>`;
    } else if (b.type === 'jeans') {
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.7}" fill="none" stroke="${dark}" stroke-opacity=".6" stroke-width="${r * 0.1}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.25}" fill="${dark}" fill-opacity=".55"/>`;
    } else if (b.type === 'snap') {
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="none" stroke="${dark}" stroke-opacity=".6" stroke-width="${r * 0.1}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.18}" fill="${dark}" fill-opacity=".6"/>`;
    } else if (b.type === 'covered') {
      s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="none" stroke="${dark}" stroke-opacity=".3" stroke-width="${r * 0.05}" stroke-dasharray="${r * 0.12} ${r * 0.1}"/>`;
    } else if (b.type === 'toggle') {
      // a wooden or horn toggle on a cord loop
      s += `<path d="M${cx - R * 0.15} ${cy - r}c${-R * 0.1} ${-r * 1.4} ${R * 0.4} ${-r * 1.4} ${R * 0.3} 0" fill="none" stroke="${b.thread || dark}" stroke-width="${r * 0.22}" stroke-linecap="round"/>`;
      s += `<path d="M${cx - R * 0.75} ${cy}h${R * 1.5}" stroke="${dark}" stroke-opacity=".3" stroke-width="${r * 0.12}"/>`;
    }
    if (b.finish === 'metal' || b.finish === 'pearl') s += `<ellipse cx="${cx - o.rx * 0.32}" cy="${cy - o.ry * 0.32}" rx="${o.rx * 0.42}" ry="${o.ry * 0.3}" fill="#fff" fill-opacity="${b.finish === 'metal' ? 0.45 : 0.35}" transform="rotate(-30 ${cx - o.rx * 0.32} ${cy - o.ry * 0.32})"/>`;
    if (b.finish === 'pearl') s += `<ellipse cx="${cx + o.rx * 0.25}" cy="${cy + o.ry * 0.3}" rx="${o.rx * 0.35}" ry="${o.ry * 0.22}" fill="#cfe9ff" fill-opacity=".25"/>`;
    if (b.finish === 'wood') s += `<path d="M${cx - o.rx * 0.8} ${cy - o.ry * 0.3}q${o.rx * 0.8} ${o.ry * 0.25} ${o.rx * 1.6} 0M${cx - o.rx * 0.75} ${cy + o.ry * 0.35}q${o.rx * 0.75} ${-o.ry * 0.2} ${o.rx * 1.5} 0" fill="none" stroke="${dark}" stroke-opacity=".3" stroke-width="${r * 0.05}"/>`;
    if (b.finish === 'horn') s += `<ellipse cx="${cx + o.rx * 0.2}" cy="${cy - o.ry * 0.1}" rx="${o.rx * 0.5}" ry="${o.ry * 0.35}" fill="${dark}" fill-opacity=".18"/>`;
    return s;
  };
  /* material pieces (lace on a sleeve, a leather yoke, a sheer insert…): closed shapes in frame
     units, with their own fill. "over" sits on the cloth; "insert" replaces the cloth under it.
     side: 'front', 'back' or 'both' (a sleeve is seen from both sides). */
  T.pieceKids = (pieces, warp, F) => {
    const out = [];
    pieces.forEach((pc, i) => {
      const later = warp.slice(pc.after || 0).map((w) => T.placePull(w, F));
      const pts = pc.pts.map(([u, v]) => {
        let q = unF(F, u, v);
        for (const op of later) { const d = T.pullAt(op, q.x, q.y); q = { x: q.x + d.x, y: q.y + d.y }; }
        return q;
      });
      const mk = (P) => A.newObj('path', { name: pc.name || 'Material piece', role: 'piece', closed: true, nodes: P, fill: A.clone(pc.fill), stroke: A.clone(pc.stroke || { color: INK, width: 1, dash: 'solid' }), piece: { i, mode: pc.mode || 'over', side: pc.side || 'front' } });
      out.push(mk(pts));
      if (pc.sym) out.push(mk(pts.map((q) => ({ x: -q.x, y: q.y })).reverse()));
    });
    return out;
  };
  /* distressing: strokes and stamps in frame units → "wear" pieces (see Distress). The first n nodes are
     the stroke, the last marks one brush radius, so the piece scales and moves like any other. */
  const wearPiece = (name, pts, rcm, wear) =>
    A.newObj('path', { name, role: 'wear', closed: false, nodes: [...pts, { x: pts[0].x + rcm, y: pts[0].y }], fill: { type: 'none' }, stroke: { color: 'none', width: 0, dash: 'solid' }, wear: { ...wear, n: pts.length } });
  T.wearKids = (items, warp, F) => {
    const out = [];
    for (const it of items) {
      const later = warp.slice(it.after || 0).map((w) => T.placePull(w, F));
      const pts = it.pts.map(([u, v]) => {
        let q = unF(F, u, v);
        for (const op of later) { const d = T.pullAt(op, q.x, q.y); q = { x: q.x + d.x, y: q.y + d.y }; }
        return q;
      });
      const name = it.kind[0].toUpperCase() + it.kind.slice(1);
      const side = it.side === 'back' ? 'back' : undefined, nm = side ? name + ' (back)' : name;
      out.push(wearPiece(nm, pts, it.r, { kind: it.kind, s: it.s, seed: it.seed, side }));
      if (it.sym) out.push(wearPiece(nm, pts.map((q) => ({ x: -q.x, y: q.y })), it.r, { kind: it.kind, s: it.s, seed: (it.seed || 1) + 11, side }));
    }
    return out;
  };
  T.washKid = (kids, wash) => {
    const bd = kids.find((c) => c.role === 'body'), b = T.bounds([bd]);
    return wearPiece('Wash', [{ x: b.x - 2, y: b.y - 2 }, { x: b.x + b.w + 2, y: b.y + b.h + 2 }], 1, { kind: 'wash', fade: wash.fade || 0, acid: wash.acid || 0, grime: wash.grime || 0, seed: wash.seed || 7 });
  };
  T.placePull = (op, F) => ({ cx: op.u * F.hx, cy: F.y0 + op.v * F.h, dx: op.dx, dy: op.dy, r: op.r, sym: op.sym });
  T.warpKids = (kids, warp) => {
    const F = T.frame(kids);
    for (const w of warp) {
      const op = T.placePull(w, F);
      const mv = (q) => { if (!q) return q; const d = T.pullAt(op, q.x, q.y); return { ...q, x: q.x + d.x, y: q.y + d.y }; };
      for (const o of kids) {
        if (o.type === 'path') o.nodes = o.nodes.map((n) => ({ ...mv(n), hi: n.hi && mv(n.hi), ho: n.ho && mv(n.ho) }));
        else if (o.type === 'ellipse') { const c = mv({ x: o.cx, y: o.cy }); o.cx = c.x; o.cy = c.y; }
      }
    }
    return kids;
  };

  /* size chart: every POM across a list of sizes (cm) */
  T.chart = (g, sizes) => {
    const tpl = T.get(g.tpl);
    if (!tpl) return null;
    const cols = sizes.map((s) => {
      const r = T.build(tpl, g.fit, s, g.adj || {}, g);
      return T.measure(r.kids, r.meta, 1);
    });
    return (cols[0] || []).map((pm, i) => ({ label: pm.label, values: cols.map((c) => (c[i] ? c[i].value : null)) }));
  };

  /* bounding box of objects (node + ellipse extents) */
  T.bounds = (objs) => {
    const pts = [];
    for (const o of objs) {
      if (o.type === 'path') o.nodes.forEach((n) => pts.push(n));
      if (o.type === 'ellipse') pts.push({ x: o.cx - o.rx, y: o.cy - o.ry }, { x: o.cx + o.rx, y: o.cy + o.ry });
    }
    return A.aabb(pts);
  };

  /* scale geometry (keeps stroke widths) */
  T.scaleObjs = (objs, s) => {
    const sc = (p) => p && { x: p.x * s, y: p.y * s };
    for (const o of objs) {
      if (o.type === 'path') o.nodes = o.nodes.map((n) => ({ x: n.x * s, y: n.y * s, hi: sc(n.hi), ho: sc(n.ho) }));
      if (o.type === 'ellipse') Object.assign(o, { cx: o.cx * s, cy: o.cy * s, rx: o.rx * s, ry: o.ry * s });
    }
    return objs;
  };

  /* ---------------- the back of a garment ----------------
     Built from the front flat as it stands (measurements, reshaping, cut-outs, colours): the
     neckline rises to a back neck, front-only details go, and the usual back details are added.
     Returned in the front's own coordinates, not mirrored: the 3D view uses it as the back panel,
     and the page shows it mirrored, as seen from behind. */
  const FRONT_ONLY = /button|placket|^fly|zip|lapel|collar edge|collar fold|^collar( [rl])?$|hood opening|pocket|flap|welt|pouch|kangaroo|^bib|^cup|^tie|^bow|wrap edge|v band|coin|buckle|aglet|drawcord|eyelet|waistband tab|^snap/i;
  const NO_CB_SEAM = /brief|bikini|boxer|swim|legging|bikeshort|circle|pleated|kilt|wrapskirt/;
  T.backKids = (kids, G) => {
    const k = 1 / G.cm; // group units per cm
    const tpl = T.get(G.tpl);
    const names = new Set(kids.map((c) => c.name || ''));
    const has = (re) => [...names].some((n) => re.test(n));
    const front = kids.filter((c) => c.role !== 'back');
    const keep = front.filter((c) => {
      if (c.role === 'body' || c.role === 'cut') return true;
      if (c.role === 'piece') return !!c.piece && (c.piece.side === 'back' || c.piece.side === 'both');
      if (c.role === 'wear') return !!c.wear && (c.wear.kind === 'wash' || c.wear.kind === 'holering' || c.wear.side === 'back');
      return !FRONT_ONLY.test(c.name || '');
    });
    const out = T.scaleObjs(A.clone(keep), G.cm); // to cm
    out.forEach((c) => { if (c.role === 'wear' && c.wear) delete c.wear.side; if (c.role === 'piece' && c.piece) c.piece.side = 'both'; });
    const bd = out.find((c) => c.role === 'body');
    if (!bd) return T.scaleObjs(out, k);
    const at = (name) => (G.idx && G.idx[name] != null && bd.nodes[G.idx[name]]) || null;
    const xAt = (y) => {
      let best = 0;
      const N = bd.nodes;
      for (let i = 0; i < N.length; i++) {
        const a = N[i], b = N[(i + 1) % N.length];
        if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) { const x = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x); if (x > best) best = x; }
      }
      return best;
    };
    const line = (name, pts, style) => path(name, A.P(pts), false, style, false);
    const curve = (name, pts, style) => path(name, A.P(pts), false, style, true);
    const shape = (name, pts, style) => path(name, A.P(pts), true, style, false);
    const mirrorPair = (name, pts, style, closedShape) => [(closedShape ? shape : line)(name + ' R', pts, style), (closedShape ? shape : line)(name + ' L', mir(pts), style)];
    const seamStyle = { fill: { type: 'none' }, stroke: { ...A.clone(bd.stroke || sDetail.stroke), width: Math.max(0.8, ((bd.stroke || {}).width || 2) * 0.6) } };
    // back-only stitching uses the garment's own thread and stitch (from the stitching panel)
    const st0 = front.find((c) => c.type === 'path' && /stitch/i.test(c.name || '') && c.stroke && c.stroke.color !== 'none');
    const stitch = st0 ? { fill: { type: 'none' }, stroke: A.clone(st0.stroke) } : A.clone(sStitch);
    const pocketStyle = { fill: A.clone(bd.fill || sPiece.fill), stroke: { ...A.clone(bd.stroke || sPiece.stroke), width: Math.max(1, ((bd.stroke || {}).width || 2) * 0.7) } };
    const add = [];
    const NP = at('NP'), CF = at('CF');
    let backNeckY = null;
    if (NP && CF && CF.y > NP.y + 0.5) {
      // raise the neckline: the back neck sits just below the neck point
      const D = CF.y - NP.y, Dk = Math.min(D, Math.max(1.5, Math.min(3.5, D * 0.25))), nx = Math.abs(NP.x);
      backNeckY = NP.y + Dk;
      // the neck curve is squashed up; bands just below it (neckbands, ribs) move up whole, keeping
      // their width; further down the shift fades out
      const sh = D - Dk, B1 = 3.5, B2 = Math.max(6, sh * 1.6);
      const f = (d) => (d <= 0 ? d : d <= D ? (d * Dk) / D : d <= D + B1 ? d - sh : d <= D + B1 + B2 ? d - sh * (1 - (d - D - B1) / B2) : d);
      const mapP = (p) => {
        if (!p) return p;
        const w = A.clamp((nx * 1.1 - Math.abs(p.x)) / (nx * 0.2), 0, 1);
        const d = p.y - NP.y;
        return { ...p, y: p.y + (f(d) - d) * w };
      };
      for (const c of out) {
        if (c.type === 'path') c.nodes = c.nodes.map((n) => ({ ...mapP(n), hi: mapP(n.hi), ho: mapP(n.ho) }));
        if (c.type === 'ellipse') c.cy = mapP({ x: c.cx, y: c.cy }).y;
      }
    }
    const HE = at('HE') || at('CH');
    const hemY = HE ? HE.y : Math.max(...bd.nodes.map((n) => n.y));
    if (tpl && tpl.block === 'top' && NP && backNeckY != null) {
      const nx = Math.abs(NP.x);
      // a collar seen from behind: a band standing up round the back neck
      if (has(/^collar|lapel/i)) {
        const N = 10, bot = [], top = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N, x = -nx * 1.15 + 2 * nx * 1.15 * t, sag = 1 - (2 * t - 1) ** 2;
          bot.push([x, NP.y + 0.8 + (backNeckY - NP.y + 0.8) * sag]);
          top.push([x * 0.96, NP.y - 3.2 + 0.6 * sag]);
        }
        add.push(shape('Back collar', bot.concat(top.reverse()), pocketStyle));
      }
      // shirts and shirt jackets: a back yoke; tailored coats: a centre back seam
      if (/shirt|blouse|chore|denimjacket/.test(G.tpl) && !/tshirt|sweatshirt|trainingtee/.test(G.tpl) && !has(/lapel/i)) {
        const y = NP.y + 9, x = xAt(y);
        if (x > 0) add.push(line('Back yoke', [[-x, y], [x, y]], seamStyle), line('Back yoke stitch', [[-x, y + 0.6], [x, y + 0.6]], stitch));
        add.push(line('Box pleat R', [[1.5, y], [1.5, y + 6]], seamStyle), line('Box pleat L', [[-1.5, y], [-1.5, y + 6]], seamStyle));
      } else if (has(/lapel/i) || /trench|overcoat|blazer|parka/.test(G.tpl)) {
        add.push(line('Centre back seam', [[0, backNeckY], [0, hemY]], seamStyle));
      }
    }
    const WT = at('WT'), CR = at('CR');
    if (tpl && (tpl.block === 'bottom' || tpl.block === 'skirt') && WT) {
      const wb = out.find((c) => /^waistband$/i.test(c.name || '') && c.type === 'path');
      const wbY = wb ? Math.max(...wb.nodes.map((n) => n.y)) : WT.y + 4;
      const denim = has(/coin pocket/i) || /jean|denim|skinny|flare/.test(G.tpl);
      if (tpl.block === 'bottom' && CR && !NO_CB_SEAM.test(G.tpl)) add.push(line('Centre back seam', [[0, wbY], [0, CR.y]], seamStyle));
      if (tpl.block === 'skirt' && !NO_CB_SEAM.test(G.tpl)) {
        add.push(line('Centre back seam', [[0, wbY], [0, hemY]], seamStyle), line('Centre back zip', [[0, wbY], [0, wbY + 18]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.4, dash: 'dotted' } }));
      }
      if (denim) {
        const yS = wbY + 4, yC = wbY + 7.5, xs = xAt(yS);
        if (xs > 0) add.push(curve('Back yoke', [[-xs, yS], [0, yC], [xs, yS]], seamStyle), curve('Back yoke stitch', [[-xs, yS + 0.6], [0, yC + 0.6], [xs, yS + 0.6]], stitch));
        const top = yC + 1.5, cx = Math.max(7, xAt(top + 7) * 0.48), hw = 6.5, h = 14;
        const pk = [[cx - hw, top], [cx + hw, top], [cx + hw * 0.92, top + h - 2], [cx, top + h], [cx - hw * 0.92, top + h - 2]];
        add.push(...mirrorPair('Back pocket', pk, pocketStyle, true));
        add.push(...mirrorPair('Back pocket stitch', [[cx - hw + 0.6, top + 1.2], [cx + hw - 0.6, top + 1.2]], stitch));
      } else if (tpl.block === 'bottom' && has(/pocket/i) && !/jogger|track|sweat|cargo/.test(G.tpl) && !NO_CB_SEAM.test(G.tpl)) {
        const y = wbY + 6.5, cx = Math.max(6, xAt(y + 4) * 0.48), hw = 6;
        add.push(...mirrorPair('Back welt', [[cx - hw, y], [cx + hw, y], [cx + hw, y + 1], [cx - hw, y + 1]], pocketStyle, true));
        add.push(...mirrorPair('Back welt button', [[cx - 0.6, y + 2.2], [cx + 0.6, y + 2.2]], seamStyle));
      }
    }
    // effects and cut edges stay on top of the new details
    const tail = out.filter((c) => c.role === 'wear' || c.role === 'cut');
    const res = out.filter((c) => c.role !== 'wear' && c.role !== 'cut').concat(add, tail);
    return T.scaleObjs(res, k);
  };
  /* the same, mirrored as seen from behind, for the page */
  T.mirrorObjs = (objs) => {
    const mx = (p) => p && { ...p, x: -p.x };
    for (const o of objs) {
      if (o.type === 'path') o.nodes = o.nodes.map((n) => ({ ...mx(n), hi: mx(n.hi), ho: mx(n.ho) }));
      if (o.type === 'ellipse') o.cx = -o.cx;
      if (o.type === 'group') T.mirrorObjs(o.children);
    }
    return objs;
  };

  /* unit display */
  T.fmt = (cm, units) => (units === 'in' ? `${(cm / 2.54).toFixed(cm / 2.54 < 10 ? 2 : 1)}″` : `${cm.toFixed(1)} cm`);
  T.toUnits = (cm, units) => (units === 'in' ? +(cm / 2.54).toFixed(2) : +cm.toFixed(1));
  T.fromUnits = (v, units) => (units === 'in' ? v * 2.54 : v);
})();
