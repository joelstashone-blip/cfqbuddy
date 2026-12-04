/* Atelier — croquis figures and garment flat templates. Coordinates are drawn
   around a centre axis x = 0 and mirrored, so every flat is symmetrical. */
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

  const INK = '#1a1a1a';
  const sOutline = { fill: { type: 'solid', color: '#ffffff' }, stroke: { color: INK, width: 2, dash: 'solid' } };
  const sDetail = { fill: { type: 'none' }, stroke: { color: INK, width: 1.3, dash: 'solid' } };
  const sStitch = { fill: { type: 'none' }, stroke: { color: INK, width: 1, dash: 'stitch' } };

  const path = (name, pts, closed, style, smooth = true) =>
    A.newObj('path', {
      name,
      closed,
      nodes: smooth ? A.smoothNodes(pts, closed) : pts.map((p) => ({ x: p.x, y: p.y })),
      fill: A.clone(style.fill),
      stroke: A.clone(style.stroke),
    });
  const sym = (name, half, style) => path(name, A.mirrorClosed(half), true, style);
  /* open line drawn on the right, plus its mirror on the left */
  const pair = (name, pts, style, smooth = true) => {
    const p = A.P(pts);
    return [path(name + ' R', p, false, style, smooth), path(name + ' L', A.mirrorPts(p), false, style, smooth)];
  };
  const open = (name, pts, style, smooth = true) => path(name, A.P(pts), false, style, smooth);
  const closed = (name, pts, style, smooth = false) => path(name, A.P(pts), true, style, smooth);
  const ell = (name, cx, cy, rx, ry, style) =>
    A.newObj('ellipse', { name, cx, cy, rx, ry, fill: A.clone(style.fill), stroke: A.clone(style.stroke) });
  const button = (x, y, r = 4) => ell('Button', x, y, r, r, { fill: { type: 'solid', color: '#ffffff' }, stroke: { color: INK, width: 1, dash: 'solid' } });

  /* ---------------- Croquis ---------------- */
  const skin = { fill: { type: 'solid', color: '#efe5dc' }, stroke: { color: '#a3968b', width: 1.2, dash: 'solid' } };
  const guide = { fill: { type: 'none' }, stroke: { color: '#b9aca1', width: 0.8, dash: 'dashed' } };

  const croquisWomen = () => [
    sym('Body', [
      [0, 96], [13, 98, 'c'], [15, 124], [38, 138], [66, 146], [80, 166], [86, 220], [88, 280], [94, 340], [100, 392],
      [106, 420], [108, 450], [100, 462], [92, 450], [88, 418], [78, 350], [68, 292], [62, 236], [58, 198, 'c'],
      [56, 232], [46, 296], [56, 360], [64, 410], [62, 470], [56, 550], [49, 640], [47, 720], [38, 800], [33, 846],
      [38, 880], [42, 902, 'c'], [16, 902, 'c'], [18, 860], [20, 820], [17, 720], [18, 650], [14, 580], [8, 500], [0, 470],
    ], skin),
    ell('Head', 0, 50, 34, 48, skin),
    open('Centre front', [[0, 140], [0, 470]], guide, false),
    open('Bust line', [[-50, 232], [50, 232]], guide, false),
    open('Waist line', [[-46, 296], [46, 296]], guide, false),
    open('Hip line', [[-64, 410], [64, 410]], guide, false),
  ];
  const croquisMen = () => [
    sym('Body', [
      [0, 96], [16, 98, 'c'], [18, 126], [48, 140], [84, 152], [96, 174], [100, 230], [100, 290], [104, 350], [108, 400],
      [112, 430], [112, 462], [104, 472], [96, 460], [94, 420], [88, 356], [80, 296], [74, 240], [70, 206, 'c'],
      [66, 250], [56, 300], [58, 360], [62, 410], [64, 470], [58, 560], [52, 640], [52, 720], [42, 810], [38, 850],
      [42, 882], [46, 904, 'c'], [16, 904, 'c'], [20, 860], [22, 820], [19, 720], [20, 650], [16, 580], [10, 500], [0, 474],
    ], skin),
    ell('Head', 0, 48, 36, 50, skin),
    open('Centre front', [[0, 140], [0, 474]], guide, false),
    open('Chest line', [[-66, 240], [66, 240]], guide, false),
    open('Waist line', [[-56, 300], [56, 300]], guide, false),
    open('Hip line', [[-62, 410], [62, 410]], guide, false),
  ];

  /* ---------------- Flats ---------------- */
  const tshirt = () => [
    sym('Body', [[0, 34], [26, 26], [48, 4, 'c'], [128, 26, 'c'], [184, 118, 'c'], [146, 144, 'c'], [122, 106, 'c'], [126, 392, 'c'], [0, 396]], sOutline),
    open('Neckband', [[-56, 8], [-30, 40], [0, 50], [30, 40], [56, 8]], sDetail),
    open('Hem stitch', [[-125, 380], [125, 380]], sStitch, false),
    ...pair('Sleeve stitch', [[177, 108], [140, 133]], sStitch, false),
    open('Neck stitch', [[-52, 14], [-28, 44], [0, 54], [28, 44], [52, 14]], sStitch),
  ];

  const shirt = () => [
    sym('Body', [[0, 26, 'c'], [50, 0, 'c'], [130, 22, 'c'], [192, 280, 'c'], [198, 330, 'c'], [158, 336, 'c'], [154, 286, 'c'], [124, 120, 'c'], [128, 400, 'c'], [96, 428], [0, 438]], sOutline),
    ...pair('Cuff', [[192, 280], [154, 286]], sDetail, false),
    closed('Collar R', [[2, 34], [50, -4], [60, 10], [44, 62]], sOutline),
    closed('Collar L', [[-2, 34], [-50, -4], [-60, 10], [-44, 62]], sOutline),
    open('Placket L', [[-11, 40], [-11, 436]], sDetail, false),
    open('Placket R', [[11, 40], [11, 436]], sDetail, false),
    closed('Pocket', [[34, 110], [84, 110], [84, 166], [59, 176], [34, 166]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.3, dash: 'solid' } }),
    ...[80, 140, 200, 260, 320, 380].map((y) => button(0, y, 4)),
    ...pair('Yoke', [[50, 0], [132, 40]], sStitch, false),
  ];

  const dress = () => [
    sym('Body', [[0, 60], [30, 46], [52, 0, 'c'], [80, 2, 'c'], [80, 60], [94, 112, 'c'], [80, 196, 'c'], [176, 480, 'c'], [90, 488], [0, 490]], sOutline),
    open('Waist seam', [[-80, 196], [0, 200], [80, 196]], sDetail),
    ...pair('Bust dart', [[40, 196], [44, 140]], sDetail, false),
    ...pair('Skirt fold', [[52, 260], [84, 470]], { fill: { type: 'none' }, stroke: { color: INK, width: 0.8, dash: 'solid' } }, false),
    open('Hem stitch', [[-172, 470], [0, 478], [172, 470]], sStitch),
    open('Neck facing', [[-48, 8], [-28, 52], [0, 66], [28, 52], [48, 8]], sStitch),
  ];

  const skirtA = () => [
    closed('Waistband', [[-110, 0], [110, 0], [110, 26], [-110, 26]], sOutline),
    sym('Skirt', [[0, 26, 'c'], [110, 26, 'c'], [180, 330, 'c'], [90, 338], [0, 340]], sOutline),
    open('Hem stitch', [[-176, 318], [0, 326], [176, 318]], sStitch),
    ...pair('Fold', [[60, 60], [100, 320]], { fill: { type: 'none' }, stroke: { color: INK, width: 0.8, dash: 'solid' } }, false),
    button(-96, 13, 5),
  ];

  const skirtPencil = () => [
    closed('Waistband', [[-100, 0], [100, 0], [100, 24], [-100, 24]], sOutline),
    sym('Skirt', [[0, 24, 'c'], [100, 24, 'c'], [114, 110], [104, 300, 'c'], [0, 302]], sOutline),
    ...pair('Dart', [[50, 24], [47, 92]], sDetail, false),
    open('Hem stitch', [[-104, 288], [104, 288]], sStitch, false),
    open('Vent', [[0, 302], [0, 240]], sDetail, false),
  ];

  const trousers = () => [
    closed('Waistband', [[-120, 0], [120, 0], [120, 26], [-120, 26]], sOutline),
    sym('Trousers', [[0, 26, 'c'], [120, 26, 'c'], [130, 140], [118, 520, 'c'], [26, 520, 'c'], [10, 180], [0, 150, 'c']], sOutline),
    open('Fly', [[-2, 26], [-20, 30], [-20, 112], [-2, 130]], sStitch, false),
    ...pair('Pocket', [[82, 26], [126, 92]], sDetail, false),
    ...pair('Crease', [[72, 140], [72, 520]], { fill: { type: 'none' }, stroke: { color: INK, width: 0.8, dash: 'dashed' } }, false),
    ...pair('Hem stitch', [[118, 506], [27, 506]], sStitch, false),
    ...[-90, -30, 30, 90].map((x) => closed('Belt loop', [[x - 4, -4], [x + 4, -4], [x + 4, 30], [x - 4, 30]], sOutline)),
    button(0, 13, 5),
  ];

  const jeans = () => [
    closed('Waistband', [[-118, 0], [118, 0], [118, 28], [-118, 28]], sOutline),
    sym('Jeans', [[0, 28, 'c'], [118, 28, 'c'], [126, 150], [112, 520, 'c'], [30, 520, 'c'], [12, 180], [0, 152, 'c']], sOutline),
    open('Fly', [[-2, 28], [-24, 32], [-24, 110], [-2, 132]], sStitch, false),
    ...pair('Front pocket', [[50, 28], [62, 70], [122, 84]], sDetail),
    ...pair('Pocket stitch', [[56, 28], [67, 66], [123, 77]], sStitch),
    ...pair('Coin pocket', [[84, 40], [86, 64], [106, 64], [108, 40]], sStitch, false),
    ...pair('Outseam', [[125, 160], [114, 516]], sStitch, false),
    ...pair('Hem stitch', [[112, 506], [31, 506]], sStitch, false),
    ...[-96, -40, 40, 96].map((x) => closed('Belt loop', [[x - 4, -4], [x + 4, -4], [x + 4, 32], [x - 4, 32]], sOutline)),
    button(0, 14, 6),
  ];

  const blazer = () => [
    sym('Body', [[0, 14], [50, 0, 'c'], [136, 22, 'c'], [204, 320, 'c'], [166, 330, 'c'], [130, 124, 'c'], [138, 420, 'c'], [60, 432], [0, 436]], sOutline),
    ...pair('Lapel', [[48, 2], [72, 72], [58, 82], [84, 100], [8, 236]], sDetail, false),
    ...pair('Collar stand', [[48, 2], [30, 46], [8, 236]], sDetail, false),
    open('Front edge', [[0, 236], [0, 436]], sDetail, false),
    ...pair('Flap pocket', [[56, 302], [120, 300], [122, 320], [58, 322]], sDetail, false),
    open('Chest welt', [[-112, 160], [-62, 156]], sDetail, false),
    ...pair('Cuff buttons', [[178, 300], [188, 296]], sDetail, false),
    button(-6, 260, 6),
    button(-6, 320, 6),
  ];

  const hoodie = () => [
    sym('Body', [[0, 56], [40, 40], [56, 10, 'c'], [134, 34, 'c'], [196, 300, 'c'], [198, 344, 'c'], [158, 348, 'c'], [154, 300, 'c'], [126, 124, 'c'], [130, 384, 'c'], [134, 420, 'c'], [0, 424]], sOutline),
    sym('Hood', [[0, -10], [40, -44], [64, -40], [72, 0], [58, 10, 'c'], [40, 40], [0, 56]], sOutline),
    open('Hood opening', [[-40, 30], [-44, -16], [0, -34], [44, -16], [40, 30]], sDetail),
    open('Rib hem', [[-130, 384], [130, 384]], sDetail, false),
    ...pair('Cuff rib', [[196, 300], [154, 300]], sDetail, false),
    closed('Kangaroo pocket', [[-74, 260], [74, 260], [100, 370], [-100, 370]], { fill: { type: 'none' }, stroke: { color: INK, width: 1.3, dash: 'solid' } }),
    ...pair('Drawcord', [[12, 46], [14, 120]], sDetail, false),
  ];

  T.list = [
    { id: 'croquis-w', name: 'Croquis — women', cat: 'Figures', build: croquisWomen, croquis: true },
    { id: 'croquis-m', name: 'Croquis — men', cat: 'Figures', build: croquisMen, croquis: true },
    { id: 'tshirt', name: 'T-shirt', cat: 'Tops', build: tshirt },
    { id: 'shirt', name: 'Button-up shirt', cat: 'Tops', build: shirt },
    { id: 'hoodie', name: 'Hoodie', cat: 'Tops', build: hoodie },
    { id: 'blazer', name: 'Blazer', cat: 'Outerwear', build: blazer },
    { id: 'dress', name: 'Sleeveless dress', cat: 'Dresses', build: dress },
    { id: 'skirt-a', name: 'A-line skirt', cat: 'Bottoms', build: skirtA },
    { id: 'skirt-pencil', name: 'Pencil skirt', cat: 'Bottoms', build: skirtPencil },
    { id: 'trousers', name: 'Tailored trousers', cat: 'Bottoms', build: trousers },
    { id: 'jeans', name: '5-pocket jeans', cat: 'Bottoms', build: jeans },
  ];

  /* bounding box of template objects (node + ellipse extents) */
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
})();
