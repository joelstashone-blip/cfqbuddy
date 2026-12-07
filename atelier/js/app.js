/* Atelier — document model, rendering, tools and commands. */
(function () {
  const { M } = A;
  const $ = (s) => document.querySelector(s);

  const S = (window.S = {
    doc: null,
    sel: [],
    tool: 'select',
    zoom: 1,
    panX: 0,
    panY: 0,
    style: {
      fill: { type: 'solid', color: '#ffffff' },
      stroke: { color: '#1a1a1a', width: 2, dash: 'solid' },
    },
    target: 'fill', // which colour the swatches paint: fill | stroke
    brush: { preset: 'ink', size: 3, smoothing: 3, opacity: 1, fill: false },
    textStyle: { font: "'Didot', 'Bodoni 72', Georgia, serif", size: 36, weight: 400 },
    symmetry: false,
    reshape: { r: 8, sym: true }, // garment reshape brush: radius (cm), mirrored
    pieceOpt: { mat: 'lace', color: '#f4efe6', mode: 'over', both: false, sym: false }, // material piece tool
    cutOpt: { sym: true }, // cut-away tool: mirror the cut to both sides
    wearOpt: { kind: 'fade', s: 0.7, sym: false, sizes: {} }, // distress tool: effect, strength, mirror, brush size per effect (cm)
    showDims: true,
    lib: { fit: 'women', size: 'M', q: '' },
    ruler: null,
    grid: false,
    snap: false,
    gridSize: 20,
    nodeSel: -1,
    hover: null,
    drag: null,
    pen: null,
    space: false,
    editingId: null,
    clipboard: null,
    filePath: null,
    dirty: false,
  });
  const App = (window.App = {});

  /* ================= document ================= */
  const SWATCHES = ['#ffffff', '#f4efe6', '#d9cbb6', '#b08d68', '#6b4a32', '#1a1a1a', '#5c5f66', '#a3a7ad', '#26385e', '#4a78b5', '#9cc3e4', '#2f5d50', '#7aa37a', '#c9d8a4', '#e8c547', '#f29b38', '#d9542b', '#b3202a', '#8c2752', '#e88aa8', '#f6c9d3', '#7d5ba6', '#c6b4e0', '#e7dccd'];

  App.newPage = (name, w = 850, h = 1100) => ({ id: A.uid(), name, width: w, height: h, background: '#ffffff', objects: [], techpack: null });
  App.newDoc = () => ({
    version: 1,
    name: 'Untitled Collection',
    pages: [App.newPage('Page 1')],
    active: 0,
    swatches: SWATCHES.slice(),
    fabrics: Fabrics.defaults(),
    assets: {},
    units: 'cm',
  });
  const page = (App.page = () => S.doc.pages[S.doc.active]);

  function walk(list, fn, parent = null) {
    for (const o of list) {
      if (fn(o, parent, list) === false) return false;
      if (o.type === 'group' && walk(o.children, fn, o) === false) return false;
    }
  }
  App.walk = walk;
  const find = (App.find = (id, pg = page()) => {
    let r = null;
    walk(pg.objects, (o, p, list) => {
      if (o.id === id) {
        r = { o, parent: p, list };
        return false;
      }
    });
    return r;
  });
  const obj = (App.obj = (id) => (find(id) || {}).o);
  const worldOf = (App.worldOf = (id, pg = page()) => {
    const chain = [];
    let f = find(id, pg);
    while (f) {
      chain.unshift(f.o);
      f = f.parent ? find(f.parent.id, pg) : null;
    }
    return chain.reduce((m, o) => M.mul(m, o.m), M.id());
  });
  const parentWorld = (id) => {
    const f = find(id);
    return f && f.parent ? worldOf(f.parent.id) : M.id();
  };
  const topLevel = (id) => {
    let f = find(id);
    while (f && f.parent) f = find(f.parent.id);
    return f ? f.o.id : null;
  };
  const isLocked = (id) => {
    let f = find(id);
    while (f) {
      if (f.o.locked) return true;
      f = f.parent ? find(f.parent.id) : null;
    }
    return false;
  };
  /* apply a page-space transform T to object o whose matrix started as m0 */
  const applyT = (o, T, m0, P) => (o.m = M.mul(M.mul(M.mul(M.inv(P), T), P), m0));

  /* ================= history ================= */
  const H = { stack: [], idx: -1 };
  const snap = () => JSON.stringify({ pages: S.doc.pages, fabrics: S.doc.fabrics, swatches: S.doc.swatches, active: S.doc.active, name: S.doc.name, units: S.doc.units });
  App.resetHistory = () => {
    H.stack = [snap()];
    H.idx = 0;
  };
  App.commit = () => {
    for (const o of page().objects) if (o.type === 'group' && o.garment && o.garment.back) App.syncBack(o);
    H.stack = H.stack.slice(0, H.idx + 1);
    H.stack.push(snap());
    if (H.stack.length > 200) H.stack.shift();
    H.idx = H.stack.length - 1;
    S.dirty = true;
    App.render();
    UI.refresh();
    autosave();
  };
  const restore = (s) => {
    Object.assign(S.doc, JSON.parse(s));
    S.sel = S.sel.filter((id) => find(id));
    S.nodeSel = -1;
    App.render();
    UI.refresh();
    autosave();
  };
  App.undo = () => H.idx > 0 && restore(H.stack[--H.idx]);
  App.redo = () => H.idx < H.stack.length - 1 && restore(H.stack[++H.idx]);
  App.canUndo = () => H.idx > 0;
  App.canRedo = () => H.idx < H.stack.length - 1;

  const autosave = A.debounce(async () => {
    const ok = await Store.kvSet('autosave', App.serialize(false));
    UI.status(ok ? 'Autosaved' : '');
  }, 900);

  App.serialize = (prune = true) => {
    const d = A.clone({ ...S.doc, assets: {} });
    const used = new Set();
    d.pages.forEach((p) => walk(p.objects, (o) => o.asset && used.add(o.asset)));
    d.fabrics.forEach((f) => f.asset && used.add(f.asset));
    for (const [k, v] of Object.entries(S.doc.assets)) if (!prune || used.has(k)) d.assets[k] = v;
    return JSON.stringify({ app: 'atelier', ...d });
  };
  App.load = (json, filePath = null) => {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    if (!d || !Array.isArray(d.pages)) throw new Error('This is not an Atelier file.');
    delete d.app;
    d.assets = d.assets || {};
    d.fabrics = d.fabrics || Fabrics.defaults();
    d.swatches = d.swatches || SWATCHES.slice();
    d.active = A.clamp(d.active || 0, 0, d.pages.length - 1);
    d.units = d.units || 'cm';
    S.doc = d;
    S.sel = [];
    S.filePath = filePath;
    S.dirty = false;
    App.resetHistory();
    App.fit();
    UI.refresh();
    autosave();
  };

  /* ================= rendering ================= */
  let stage, vp, content, overlay, pageBg, gridR, guides;

  const dashArr = (s) => Stitches.dash(s);
  const gradDef = (id, g) => {
    const a = ((g.angle || 0) * Math.PI) / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2;
    return `<linearGradient id="${id}" x1="${0.5 - c}" y1="${0.5 - s}" x2="${0.5 + c}" y2="${0.5 + s}"><stop offset="0" stop-color="${g.c1}"/><stop offset="1" stop-color="${g.c2}"/></linearGradient>`;
  };
  const paint = (fill, o, defs, pre) => {
    if (!fill || fill.type === 'none') return 'none';
    if (fill.type === 'solid') return fill.color;
    if (fill.type === 'fabric') {
      if (!S.doc.fabrics.find((f) => f.id === fill.fabric)) return '#cccccc';
      defs.fab.add(fill.fabric);
      return `url(#${pre}fab-${fill.fabric})`;
    }
    if (fill.type === 'gradient') {
      const id = `${pre}gr-${o.id}`;
      defs.list.push(gradDef(id, fill));
      return `url(#${id})`;
    }
    return 'none';
  };

  function objSVG(o, defs, opt) {
    if (!o.visible) return '';
    if (o.id === S.editingId && !opt.exp) return '';
    const pre = opt.pre || '';
    let common = `${opt.exp ? '' : `data-oid="${o.id}" `}transform="${M.str(o.m)}"`;
    if (o.opacity < 1) common += ` opacity="${o.opacity}"`;
    if (o.blend && o.blend !== 'normal') common += ` style="mix-blend-mode:${o.blend}"`;
    if (o.fx && (o.fx.shadow || o.fx.blur)) {
      const id = `${pre}fx-${o.id}`;
      let f = '';
      if (o.fx.blur) f += `<feGaussianBlur stdDeviation="${o.fx.blur}"/>`;
      if (o.fx.shadow) f += `<feDropShadow dx="${o.fx.dx ?? 4}" dy="${o.fx.dy ?? 6}" stdDeviation="${o.fx.soft ?? 6}" flood-color="${o.fx.color || '#000'}" flood-opacity="${o.fx.alpha ?? 0.3}"/>`;
      defs.list.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%">${f}</filter>`);
      common += ` filter="url(#${id})"`;
    }
    const st = o.stroke;
    const strokeAttrs = () => {
      if (!st || st.color === 'none' || !(st.width > 0)) return ' stroke="none"';
      const cap = st.dash === 'dotted' ? 'round' : st.cap || 'round';
      let s = ` stroke="${st.color}" stroke-width="${st.width}" stroke-linecap="${cap}" stroke-linejoin="${st.join || 'round'}"`;
      const da = dashArr(st);
      if (da) s += ` stroke-dasharray="${da}"`;
      return s;
    };
    const fs = () => ` fill="${paint(o.fill, o, defs, pre)}"` + strokeAttrs();
    /* stitches drawn as geometry (zigzag, overlock, twin needle…) */
    if (st && Stitches.isGeo(st.dash) && st.color !== 'none' && st.width > 0 && ['path', 'rect', 'ellipse'].includes(o.type)) {
      const d =
        o.type === 'path' ? A.nodesToD(o.nodes, o.closed) :
        o.type === 'rect' ? `M${o.x} ${o.y}h${o.w}v${o.h}h${-o.w}Z` :
        `M${o.cx - o.rx} ${o.cy}a${o.rx} ${o.ry} 0 1 0 ${2 * o.rx} 0a${o.rx} ${o.ry} 0 1 0 ${-2 * o.rx} 0Z`;
      const closed = o.type !== 'path' || o.closed;
      const oid = opt.exp ? '' : `data-oid="${o.id}" `;
      let s2 = `<g ${common}>`;
      if (closed && o.fill && o.fill.type !== 'none') s2 += `<path ${oid}d="${d}" fill="${paint(o.fill, o, defs, pre)}" stroke="none"/>`;
      s2 += Stitches.geometry(d, st.dash, st.width)
        .map((g) => `<path ${oid}d="${g.d}" fill="none" stroke="${st.color}" stroke-width="${g.width}" stroke-linecap="round" stroke-linejoin="round"${g.dash ? ` stroke-dasharray="${g.dash}"` : ''}${g.opacity ? ` stroke-opacity="${g.opacity}"` : ''}/>`)
        .join('');
      if (!opt.exp) s2 += `<path ${oid}d="${d}" fill="none" stroke="transparent" stroke-width="${10 / S.zoom}"/>`;
      return s2 + '</g>';
    }
    if (o.role === 'wear' && o.wear && window.Distress) return Distress.svg(o, defs, pre, M);
    switch (o.type) {
      case 'path': {
        const d = A.nodesToD(o.nodes, o.closed);
        let s = `<path ${common} d="${d}"${fs()}/>`;
        if (!opt.exp && (!o.fill || o.fill.type === 'none' || !o.closed))
          s += `<path data-oid="${o.id}" transform="${M.str(o.m)}" d="${d}" fill="none" stroke="transparent" stroke-width="${10 / S.zoom}"/>`;
        return s;
      }
      case 'rect':
        return `<rect ${common} x="${o.x}" y="${o.y}" width="${Math.max(0, o.w)}" height="${Math.max(0, o.h)}" rx="${o.r || 0}"${fs()}/>`;
      case 'ellipse':
        return `<ellipse ${common} cx="${o.cx}" cy="${o.cy}" rx="${Math.max(0, o.rx)}" ry="${Math.max(0, o.ry)}"${fs()}/>` +
          (o.btn ? `<g transform="${M.str(o.m)}" pointer-events="none">${Templates.buttonDetail(o)}</g>` : '');
      case 'text': {
        const lines = String(o.text).split('\n');
        const anchor = { left: 'start', center: 'middle', right: 'end' }[o.align || 'left'];
        const lh = o.size * (o.lh || 1.2);
        return `<text ${common} font-family="${A.esc(o.font)}" font-size="${o.size}" font-weight="${o.weight || 400}" font-style="${o.italic ? 'italic' : 'normal'}" letter-spacing="${o.tracking || 0}" text-anchor="${anchor}" xml:space="preserve"${fs()}>${lines
          .map((l, i) => `<tspan x="0" dy="${i ? lh : 0}">${A.esc(l) || ' '}</tspan>`)
          .join('')}</text>`;
      }
      case 'image': {
        const src = S.doc.assets[o.asset] || '';
        const filt = o.adjust ? ` style="filter:${imgFilter(o.adjust)}"` : '';
        return `<image ${common} x="0" y="0" width="${o.w}" height="${o.h}" href="${src}" xlink:href="${src}" preserveAspectRatio="none"${filt}/>`;
      }
      case 'group': {
        // effects and pieces that are only on the back (painted in 3D or on the back view) are not on the front
        const backOnly = (c) => (c.role === 'wear' && c.wear && c.wear.side === 'back') || (c.role === 'piece' && c.piece && c.piece.side === 'back');
        const kids = o.children.filter((c) => !backOnly(c));
        const cuts = kids.filter((c) => c.role === 'cut' && c.visible !== false);
        const wears = kids.filter((c) => c.role === 'wear' && c.visible !== false);
        const inserts = kids.filter((c) => c.role === 'piece' && c.visible !== false && c.piece && c.piece.mode === 'insert');
        if (!cuts.length && !wears.length && !inserts.length) return `<g ${common}>${kids.map((c) => objSVG(c, defs, opt)).join('')}</g>`;
        // a garment with cut-outs: everything is masked where it is cut away, and the new edge is
        // drawn only where it runs across the cloth
        const mid = `${pre}cut-${o.id}`, cid = `${pre}cutc-${o.id}`, B = 1e5;
        defs.list.push(`<mask id="${mid}" maskUnits="userSpaceOnUse" x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}"><rect x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}" fill="#fff"/>${cuts.map((c) => `<path transform="${M.str(c.m)}" d="${A.nodesToD(c.nodes, true)}" fill="#000"/>`).join('')}</mask>`);
        const bd = o.children.find((c) => c.role === 'body');
        defs.list.push(`<clipPath id="${cid}">${bd ? `<path transform="${M.str(bd.m)}" d="${A.nodesToD(bd.nodes, true)}"/>` : ''}</clipPath>`);
        // set-in pieces: the cloth under them is taken away (a sheer lace insert shows through)
        const iid = `${pre}ins-${o.id}`;
        if (inserts.length) defs.list.push(`<mask id="${iid}" maskUnits="userSpaceOnUse" x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}"><rect x="${-B}" y="${-B}" width="${2 * B}" height="${2 * B}" fill="#fff"/>${cuts.concat(inserts).map((c) => `<path transform="${M.str(c.m)}" d="${A.nodesToD(c.nodes, true)}" fill="#000"/>`).join('')}</mask>`);
        const rest = kids.filter((c) => !['cut', 'wear', 'back', 'piece'].includes(c.role)).map((c) => objSVG(c, defs, opt)).join('');
        const pieces = kids.filter((c) => c.role === 'piece').map((c) => objSVG(c, defs, opt)).join('');
        const backs = kids.filter((c) => c.role === 'back').map((c) => objSVG(c, defs, opt)).join('');
        const edges = cuts.map((c) => objSVG(c, defs, opt)).join('');
        // distressing sits on the cloth, so it is clipped to the garment and cut where the garment is cut
        const wear = wears.map((c) => objSVG(c, defs, opt)).join('');
        const mk = cuts.length ? ` mask="url(#${mid})"` : '';
        const mkRest = inserts.length ? ` mask="url(#${iid})"` : mk;
        return `<g ${common}><g${mkRest}>${rest}</g>${pieces ? `<g${mk}>${pieces}</g>` : ''}${wear ? `<g clip-path="url(#${cid})"${mk}>${wear}</g>` : ''}${edges ? `<g clip-path="url(#${cid})"${mk}>${edges}</g>` : ''}${backs}</g>`;
      }
    }
    return '';
  }
  const imgFilter = (a) =>
    `brightness(${a.brightness ?? 100}%) contrast(${a.contrast ?? 100}%) saturate(${a.saturate ?? 100}%) grayscale(${a.gray ?? 0}%) sepia(${a.sepia ?? 0}%)`;

  const defsSVG = (defs, pre) =>
    [...defs.fab].map((id) => Fabrics.patternDef(S.doc.fabrics.find((f) => f.id === id), S.doc.assets, pre + 'fab-')).join('') + defs.list.join('');

  App.objectsSVG = (objs, opt = {}) => {
    const defs = { fab: new Set(), list: [] };
    const pre = opt.pre || '';
    const body = objs.map((o) => objSVG(o, defs, { ...opt, pre })).join('');
    return { defs: defsSVG(defs, pre), body };
  };

  App.pageSVG = (pg = page(), { background = true, dims = false } = {}) => {
    const { defs, body } = App.objectsSVG(pg.objects, { exp: true, pre: 'x' });
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${pg.width}" height="${pg.height}" viewBox="0 0 ${pg.width} ${pg.height}">` +
      `<defs>${defs}</defs>` +
      (background ? `<rect width="${pg.width}" height="${pg.height}" fill="${pg.background}"/>` : '') +
      body +
      (dims ? App.dimsSVG(pg, 1) : '') +
      '</svg>'
    );
  };

  App.render = () => {
    const pg = page();
    vp.setAttribute('transform', `translate(${S.panX} ${S.panY}) scale(${S.zoom})`);
    const zp = document.getElementById('zoomPct');
    if (zp) zp.textContent = Math.round(S.zoom * 100) + '%';
    pageBg.setAttribute('width', pg.width);
    pageBg.setAttribute('height', pg.height);
    pageBg.setAttribute('fill', pg.background);
    const { defs, body } = App.objectsSVG(pg.objects, {});
    content.innerHTML = `<defs>${defs}</defs>${body}`;
    gridR.setAttribute('width', S.grid ? pg.width : 0);
    gridR.setAttribute('height', S.grid ? pg.height : 0);
    const gp = $('#gridPat'), gs = S.gridSize;
    gp.setAttribute('width', gs);
    gp.setAttribute('height', gs);
    $('#gridPath').setAttribute('d', `M${gs} 0H0V${gs}`);
    $('#gridPath').setAttribute('stroke-width', 1 / S.zoom);
    guides.innerHTML = S.symmetry
      ? `<line x1="${pg.width / 2}" y1="-20" x2="${pg.width / 2}" y2="${pg.height + 20}" stroke="#e0457b" stroke-width="${1 / S.zoom}" stroke-dasharray="${6 / S.zoom} ${4 / S.zoom}"/>`
      : '';
    $('#dims').innerHTML = S.showDims ? App.dimsSVG(pg, 1 / S.zoom) : '';
    renderOverlay();
    UI.statusZoom();
  };

  /* ================= coordinates & selection frame ================= */
  const toScreen = (p) => ({ x: p.x * S.zoom + S.panX, y: p.y * S.zoom + S.panY });
  App.toScreen = toScreen;
  const toPage = (e) => {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left - S.panX) / S.zoom, y: (e.clientY - r.top - S.panY) / S.zoom };
  };
  const elOf = (id) => content.querySelector(`[data-oid="${id}"]`);
  const localBox = (id) => {
    const el = elOf(id);
    if (!el) return null;
    try {
      const b = el.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    } catch (e) {
      return null;
    }
  };
  const worldBox = (App.worldBox = (id) => {
    const b = localBox(id);
    if (!b) return null;
    const W = worldOf(id);
    return A.aabb(A.rectCorners(b).map((p) => M.apply(W, p)));
  });
  const selFrame = (App.selFrame = (ids = S.sel) => {
    ids = ids.filter((id) => find(id) && elOf(id));
    if (!ids.length) return null;
    if (ids.length === 1) {
      const b = localBox(ids[0]);
      if (!b) return null;
      return { F: worldOf(ids[0]), b, ids };
    }
    const boxes = ids.map(worldBox).filter(Boolean);
    return { F: M.id(), b: A.aabb(boxes.flatMap(A.rectCorners)), ids };
  });

  const HANDLES = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };
  const CURS = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' };

  function renderOverlay() {
    let h = '';
    const d = S.drag;
    if (S.hover && !S.sel.includes(S.hover) && !d && ['select', 'direct', 'bucket', 'eyedropper'].includes(S.tool)) {
      const b = localBox(S.hover);
      if (b) {
        const W = worldOf(S.hover);
        const pts = A.rectCorners(b).map((p) => toScreen(M.apply(W, p)));
        h += `<polygon class="ov-hover" points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}"/>`;
      }
    }
    const fr = selFrame();
    if (fr && !(d && d.kind === 'brush')) {
      const pts = A.rectCorners(fr.b).map((p) => toScreen(M.apply(fr.F, p)));
      h += `<polygon class="ov-frame" points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}"/>`;
      if (S.tool === 'select' && !(d && d.kind === 'move')) {
        const top = toScreen(M.apply(fr.F, { x: fr.b.x + fr.b.w / 2, y: fr.b.y }));
        const bot = toScreen(M.apply(fr.F, { x: fr.b.x + fr.b.w / 2, y: fr.b.y + fr.b.h }));
        let ux = top.x - bot.x, uy = top.y - bot.y;
        const L = Math.hypot(ux, uy) || 1;
        ux /= L;
        uy /= L;
        if (!fr.b.h) { ux = 0; uy = -1; }
        h += `<line class="ov-frame" x1="${top.x}" y1="${top.y}" x2="${top.x + ux * 24}" y2="${top.y + uy * 24}"/>`;
        h += `<circle class="ov-rot" data-h="rot" cx="${top.x + ux * 24}" cy="${top.y + uy * 24}" r="5"/>`;
        for (const [k, [fx, fy]] of Object.entries(HANDLES)) {
          const p = toScreen(M.apply(fr.F, { x: fr.b.x + fr.b.w * fx, y: fr.b.y + fr.b.h * fy }));
          h += `<rect class="ov-h" data-h="${k}" style="cursor:${CURS[k]}" x="${p.x - 4}" y="${p.y - 4}" width="8" height="8"/>`;
        }
      }
    }
    // direct-select node editing
    if (S.tool === 'direct' && S.sel.length === 1) {
      const o = obj(S.sel[0]);
      if (o && o.type === 'path') {
        const W = worldOf(o.id);
        const sp = (p) => toScreen(M.apply(W, p));
        const sel = S.nodeSel;
        o.nodes.forEach((n, i) => {
          const a = sp(n);
          const show = i === sel || i === sel - 1 || i === sel + 1 || o.nodes.length < 40;
          if (show) {
            if (n.hi) { const q = sp(n.hi); h += `<line class="ov-hl" x1="${a.x}" y1="${a.y}" x2="${q.x}" y2="${q.y}"/><circle class="ov-hd" data-h="hi:${i}" cx="${q.x}" cy="${q.y}" r="3.5"/>`; }
            if (n.ho) { const q = sp(n.ho); h += `<line class="ov-hl" x1="${a.x}" y1="${a.y}" x2="${q.x}" y2="${q.y}"/><circle class="ov-hd" data-h="ho:${i}" cx="${q.x}" cy="${q.y}" r="3.5"/>`; }
          }
          h += `<rect class="ov-node${i === sel ? ' on' : ''}" data-h="node:${i}" x="${a.x - 4}" y="${a.y - 4}" width="8" height="8"/>`;
        });
      }
    }
    // pen preview
    if (S.pen && S.pen.nodes.length) {
      const pts = S.pen.nodes.map((n) => ({ x: n.x, y: n.y, hi: n.hi, ho: n.ho }));
      const scr = pts.map((n) => ({ x: toScreen(n).x, y: toScreen(n).y, hi: n.hi && toScreen(n.hi), ho: n.ho && toScreen(n.ho) }));
      if (S.pen.hover && !S.pen.down) scr.push(toScreen(S.pen.hover));
      h += `<path class="ov-pen" d="${A.nodesToD(scr, false)}"/>`;
      scr.slice(0, S.pen.nodes.length).forEach((n, i) => {
        if (n.ho) h += `<line class="ov-hl" x1="${n.x}" y1="${n.y}" x2="${n.ho.x}" y2="${n.ho.y}"/><circle class="ov-hd" cx="${n.ho.x}" cy="${n.ho.y}" r="3"/>`;
        if (n.hi) h += `<line class="ov-hl" x1="${n.x}" y1="${n.y}" x2="${n.hi.x}" y2="${n.hi.y}"/><circle class="ov-hd" cx="${n.hi.x}" cy="${n.hi.y}" r="3"/>`;
        h += `<rect class="ov-node${i === 0 ? ' first' : ''}" x="${n.x - 4}" y="${n.y - 4}" width="8" height="8"/>`;
      });
    }
    if (d && d.kind === 'brush' && d.pts.length > 1) {
      const pts = d.pts.map(toScreen);
      const w = S.brush.size * S.zoom;
      h += `<polyline points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${S.style.stroke.color}" stroke-opacity="${S.brush.opacity}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (S.symmetry) {
        const W = page().width;
        const mp = d.pts.map((p) => toScreen({ x: W - p.x, y: p.y }));
        h += `<polyline points="${mp.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${S.style.stroke.color}" stroke-opacity="${S.brush.opacity * 0.6}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
    }
    if (d && d.kind === 'lasso' && d.pts.length > 1) {
      const pts = d.pts.map(toScreen);
      h += `<path class="ov-lasso" d="M${pts.map((q) => `${q.x} ${q.y}`).join('L')}Z"/>`;
    }
    if (S.tool === 'distress' && S.rsCursor) {
      const c = toScreen(S.rsCursor), ppc = page().pxPerCm || 6;
      h += `<circle class="ov-brush" cx="${c.x}" cy="${c.y}" r="${App.wearSize(S.wearOpt.kind) * ppc * S.zoom}"/>`;
      if (d && d.kind === 'wear' && d.pts.length > 1) { const q = d.pts.map(toScreen); h += `<polyline class="ov-ruler" points="${q.map((v) => `${v.x},${v.y}`).join(' ')}"/>`; }
    }
    if (S.tool === 'reshape' && S.rsCursor) {
      const c = toScreen(S.rsCursor), ppc = page().pxPerCm || 6;
      h += `<circle class="ov-brush" cx="${c.x}" cy="${c.y}" r="${S.reshape.r * ppc * S.zoom}"/>`;
      if (d && d.kind === 'reshape' && d.moved) {
        const a = toScreen(d.p0);
        h += `<path class="ov-ruler" d="M${a.x} ${a.y}L${c.x} ${c.y}"/><circle class="ov-dot" cx="${a.x}" cy="${a.y}" r="3"/>`;
        const f = App.flatOf(d.g, d.p), cm = Math.hypot(f.x - d.f0.x, f.y - d.f0.y), txt = `Reshape ${Templates.fmt(cm, S.doc.units)}${S.reshape.sym ? ' · mirrored' : ''}`;
        h += `<rect class="ov-rlab" x="${c.x + 14}" y="${c.y - 12}" width="${txt.length * 6.6 + 14}" height="22" rx="6"/><text class="ov-rtxt" x="${c.x + 21}" y="${c.y + 3}">${A.esc(txt)}</text>`;
      }
    }
    if (S.ruler && S.tool === 'ruler') {
      const a = toScreen(S.ruler.a), b = toScreen(S.ruler.b);
      const r = App.realDist(S.ruler.a, S.ruler.b);
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L * 6, ny = (b.x - a.x) / L * 6;
      const txt = S.calib ? 'Release, then type how long this is' : r ? `${Templates.fmt(r.cm, S.doc.units)}  ·  ${r.src}` : `${Math.round(L / S.zoom)} px — add a garment or croquis to set a real scale`;
      h += `<path class="ov-ruler" d="M${a.x} ${a.y}L${b.x} ${b.y}M${a.x - nx} ${a.y - ny}L${a.x + nx} ${a.y + ny}M${b.x - nx} ${b.y - ny}L${b.x + nx} ${b.y + ny}"/>`;
      const tw = txt.length * 6.6 + 14;
      h += `<rect class="ov-rlab" x="${b.x + 10}" y="${b.y - 12}" width="${tw}" height="22" rx="6"/><text class="ov-rtxt" x="${b.x + 17}" y="${b.y + 3}">${A.esc(txt)}</text>`;
    }
    if (d && d.kind === 'marquee') {
      const a = toScreen(d.p0), b = toScreen(d.p);
      h += `<rect class="ov-marquee" x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(b.x - a.x)}" height="${Math.abs(b.y - a.y)}"/>`;
    }
    overlay.innerHTML = h;
  }
  App.renderOverlay = renderOverlay;

  /* ================= view ================= */
  App.fit = () => {
    const r = stage.getBoundingClientRect(), pg = page();
    const z = Math.min((r.width - 80) / pg.width, (r.height - 80) / pg.height);
    S.zoom = A.clamp(z, 0.05, 32);
    S.panX = (r.width - pg.width * S.zoom) / 2;
    S.panY = (r.height - pg.height * S.zoom) / 2;
    App.render();
  };
  App.zoomAt = (factor, sx, sy) => {
    const r = stage.getBoundingClientRect();
    if (sx == null) { sx = r.width / 2; sy = r.height / 2; }
    const nz = A.clamp(S.zoom * factor, 0.05, 32);
    const px = (sx - S.panX) / S.zoom, py = (sy - S.panY) / S.zoom;
    S.zoom = nz;
    S.panX = sx - px * nz;
    S.panY = sy - py * nz;
    App.render();
  };
  App.setZoom = (z) => App.zoomAt(z / S.zoom);

  /* ================= hit testing ================= */
  const hit = (e, deep) => {
    const t = e.target && e.target.closest && e.target.closest('[data-oid]');
    if (!t) return null;
    let id = t.getAttribute('data-oid');
    if (!deep) id = topLevel(id);
    if (!id || isLocked(id)) return null;
    return id;
  };

  /* ================= object helpers ================= */
  const styleFor = (closed = true) => ({
    fill: closed ? A.clone(S.style.fill) : { type: 'none' },
    stroke: A.clone(S.style.stroke),
  });
  App.add = (o, select = true, index) => {
    const objs = page().objects;
    if (index == null) objs.push(o);
    else objs.splice(index, 0, o);
    if (select) S.sel = [o.id];
    return o;
  };
  const nameCount = {};
  const autoName = (base) => {
    nameCount[base] = (nameCount[base] || 0) + 1;
    return `${base} ${nameCount[base]}`;
  };

  /* bake the linear part of the matrix into geometry so strokes & fabrics keep their scale */
  const bake = (o) => {
    const [a, b, c, d, e, f] = o.m;
    if (o.type === 'path') {
      const L = [a, b, c, d, 0, 0], tp = (p) => p && M.apply(L, p);
      o.nodes = o.nodes.map((n) => ({ ...tp(n), hi: tp(n.hi), ho: tp(n.ho) }));
      o.m = [1, 0, 0, 1, e, f];
    } else if ((o.type === 'rect' || o.type === 'ellipse') && Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9) {
      if (o.type === 'rect') {
        const x1 = a * o.x, x2 = a * (o.x + o.w), y1 = d * o.y, y2 = d * (o.y + o.h);
        Object.assign(o, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) });
      } else Object.assign(o, { cx: o.cx * a, cy: o.cy * d, rx: Math.abs(o.rx * a), ry: Math.abs(o.ry * d) });
      o.m = [1, 0, 0, 1, e, f];
    }
  };

  const freshIds = (o) => {
    o.id = A.uid();
    if (o.children) o.children.forEach(freshIds);
    return o;
  };

  /* fill/stroke application that descends into groups */
  App.applyPaint = (o, which, val) => {
    if (o.type === 'group') return o.children.forEach((c) => App.applyPaint(c, which, val));
    if (which === 'fill') {
      if (o.type === 'path' && !o.closed && val.type !== 'none') return; // open lines take no fill
      if (o.type === 'image') return;
      o.fill = A.clone(val);
    } else if (o.type !== 'image') {
      o.stroke = { ...(o.stroke || { width: 1, dash: 'solid' }), color: val };
      if (!(o.stroke.width > 0)) o.stroke.width = 1;
    }
  };
  /* when a group is targeted, only re-fill shapes that already had a fill */
  App.applyFill = (o, val) => {
    if (o.type === 'group') return o.children.forEach((c) => App.applyFill(c, val));
    if (o.type === 'text' || ((o.fill && o.fill.type !== 'none') || o.type !== 'path' || o.closed)) {
      if (o.type === 'path' && !o.closed) return;
      if (o.type === 'image') return;
      o.fill = A.clone(val);
    }
  };

  /* ================= pointer handling ================= */
  App.initStage = () => {
    stage = $('#stage');
    stage.innerHTML =
      '<defs><pattern id="gridPat" patternUnits="userSpaceOnUse" width="20" height="20"><path id="gridPath" fill="none" stroke="#000" stroke-opacity=".09"/></pattern>' +
      '<filter id="pgShadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="3" stdDeviation="8" flood-opacity=".35"/></filter></defs>' +
      '<g id="vp"><rect id="pageBg" filter="url(#pgShadow)"/><g id="content"></g><rect id="gridR" fill="url(#gridPat)" pointer-events="none"/><g id="guides" pointer-events="none"></g><g id="dims" pointer-events="none"></g></g><g id="overlay"></g>';
    vp = $('#vp');
    content = $('#content');
    overlay = $('#overlay');
    pageBg = $('#pageBg');
    gridR = $('#gridR');
    guides = $('#guides');

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('dblclick', onDbl);
    stage.addEventListener('pointerleave', () => {
      if (S.hover) { S.hover = null; renderOverlay(); }
    });
    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          const r = stage.getBoundingClientRect();
          App.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey && !e.metaKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top);
        } else {
          S.panX -= e.deltaX;
          S.panY -= e.deltaY;
          App.render();
        }
      },
      { passive: false }
    );
    new ResizeObserver(A.debounce(() => renderOverlay(), 50)).observe(stage);
  };

  const snapV = (v) => (S.snap ? Math.round(v / S.gridSize) * S.gridSize : v);
  const snapP = (p) => ({ x: snapV(p.x), y: snapV(p.y) });

  function onDown(e) {
    if (e.button === 2) return;
    e.preventDefault();
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.id !== 'textEditor') document.activeElement.blur();
    if (S.editingId) UI.endTextEdit();
    stage.setPointerCapture(e.pointerId);
    const p = toPage(e);
    const tool = S.space || e.button === 1 ? 'hand' : S.tool;
    const h = e.target.getAttribute && e.target.getAttribute('data-h');

    if (tool === 'hand') {
      S.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, px: S.panX, py: S.panY };
      stage.classList.add('panning');
      return;
    }
    if (tool === 'zoom') {
      const r = stage.getBoundingClientRect();
      App.zoomAt(e.altKey ? 1 / 1.5 : 1.5, e.clientX - r.left, e.clientY - r.top);
      return;
    }
    if (tool === 'reshape') {
      const id = hit(e, true), g = id && App.garmentOf(id);
      if (!g || isLocked(g.id)) { UI.toast('Drag on a garment to reshape it.'); return; }
      S.drag = { kind: 'reshape', g, f0: App.flatOf(g, p), p0: p, p, w0: g.garment.warp ? A.clone(g.garment.warp) : null, moved: false };
      return;
    }
    if (tool === 'distress') {
      const id = hit(e, true), g = id && App.garmentOf(id);
      if (!g || isLocked(g.id)) { UI.toast('Paint on a garment to distress it.'); return; }
      S.drag = { kind: 'wear', g, pts: [p] };
      return;
    }
    if (tool === 'scissors' || tool === 'piece') {
      S.drag = { kind: 'lasso', pts: [p] };
      return;
    }
    if (tool === 'select') return downSelect(e, p, h);
    if (tool === 'direct') return downDirect(e, p, h);
    if (tool === 'pen') return downPen(e, p);
    if (tool === 'brush') {
      S.drag = { kind: 'brush', pts: [p] };
      return;
    }
    if (tool === 'ruler') {
      S.ruler = { a: p, b: p };
      S.drag = { kind: 'ruler' };
      renderOverlay();
      return;
    }
    if (tool === 'rect' || tool === 'ellipse' || tool === 'line') {
      const sp = snapP(p);
      let o;
      if (tool === 'rect') o = A.newObj('rect', { name: autoName('Rectangle'), x: 0, y: 0, w: 0, h: 0, r: 0, ...styleFor() });
      else if (tool === 'ellipse') o = A.newObj('ellipse', { name: autoName('Ellipse'), cx: 0, cy: 0, rx: 0, ry: 0, ...styleFor() });
      else o = A.newObj('path', { name: autoName('Line'), closed: false, nodes: [{ x: 0, y: 0 }, { x: 0, y: 0 }], ...styleFor(false) });
      o.m = M.translate(sp.x, sp.y);
      App.add(o);
      S.drag = { kind: 'create', o, p0: sp };
      App.render();
      return;
    }
    if (tool === 'text') {
      const id = hit(e, true);
      if (id && obj(id).type === 'text') return UI.beginTextEdit(id);
      const o = A.newObj('text', {
        name: autoName('Text'),
        text: '',
        font: S.textStyle.font,
        size: S.textStyle.size,
        weight: S.textStyle.weight,
        align: 'left',
        fill: { type: 'solid', color: S.style.fill.type === 'solid' && S.style.fill.color !== '#ffffff' ? S.style.fill.color : '#1a1a1a' },
        stroke: { color: 'none', width: 0, dash: 'solid' },
        m: M.translate(p.x, p.y),
      });
      App.add(o);
      App.render();
      UI.beginTextEdit(o.id, true);
      return;
    }
    if (tool === 'bucket') {
      const id = hit(e, true);
      if (id) {
        App.applyPaint(obj(id), 'fill', S.style.fill.type === 'none' ? { type: 'none' } : S.style.fill);
        if (obj(id).type === 'path' && !obj(id).closed) App.applyPaint(obj(id), 'stroke', S.style.stroke.color);
        App.commit();
      }
      return;
    }
    if (tool === 'eyedropper') {
      const id = hit(e, true);
      if (!id) return;
      const src = obj(id);
      if (S.sel.length && !S.sel.includes(id)) {
        S.sel.forEach((sid) => {
          const o = obj(sid);
          if (src.fill) App.applyFill(o, src.fill);
          if (src.stroke) walk([o], (c) => { if (c.type !== 'group' && c.type !== 'image') c.stroke = A.clone(src.stroke); });
        });
        App.commit();
      }
      if (src.fill) S.style.fill = A.clone(src.fill);
      if (src.stroke && src.stroke.color !== 'none') S.style.stroke = A.clone(src.stroke);
      UI.refresh();
      return;
    }
  }

  function downSelect(e, p, h) {
    if (h && h !== 'rot' && HANDLES[h]) return startScale(e, p, h);
    if (h === 'rot') return startRotate(e, p);
    const id = hit(e, false);
    if (id) {
      if (e.shiftKey) {
        S.sel = S.sel.includes(id) ? S.sel.filter((x) => x !== id) : [...S.sel, id];
        UI.refresh();
        App.render();
        return;
      }
      const wasSel = S.sel.includes(id);
      if (!wasSel) S.sel = [id];
      if (e.altKey) App.duplicate(0);
      startMove(p, { clickId: wasSel && S.sel.length > 1 ? id : null });
      UI.refresh();
      return;
    }
    if (!e.shiftKey) S.sel = [];
    S.drag = { kind: 'marquee', p0: p, p, add: e.shiftKey ? S.sel.slice() : [] };
    UI.refresh();
    App.render();
  }

  function startMove(p, extra = {}) {
    const fr = selFrame();
    S.drag = {
      kind: 'move',
      p0: p,
      moved: false,
      box: fr ? A.aabb(A.rectCorners(fr.b).map((q) => M.apply(fr.F, q))) : null,
      items: S.sel.map((id) => ({ o: obj(id), m0: obj(id).m.slice(), P: parentWorld(id) })),
      ...extra,
    };
  }
  function startScale(e, p, h) {
    const fr = selFrame();
    if (!fr) return;
    const [hx, hy] = HANDLES[h];
    S.drag = {
      kind: 'scale',
      h,
      fr,
      hx,
      hy,
      handle: { x: fr.b.x + fr.b.w * hx, y: fr.b.y + fr.b.h * hy },
      anchor: { x: fr.b.x + fr.b.w * (1 - hx), y: fr.b.y + fr.b.h * (1 - hy) },
      center: { x: fr.b.x + fr.b.w / 2, y: fr.b.y + fr.b.h / 2 },
      items: S.sel.map((id) => ({ o: obj(id), m0: obj(id).m.slice(), P: parentWorld(id) })),
    };
  }
  function startRotate(e, p) {
    const fr = selFrame();
    if (!fr) return;
    const c = M.apply(fr.F, { x: fr.b.x + fr.b.w / 2, y: fr.b.y + fr.b.h / 2 });
    S.drag = {
      kind: 'rotate',
      c,
      a0: Math.atan2(p.y - c.y, p.x - c.x),
      items: S.sel.map((id) => ({ o: obj(id), m0: obj(id).m.slice(), P: parentWorld(id) })),
    };
  }

  function downDirect(e, p, h) {
    const o = S.sel.length === 1 ? obj(S.sel[0]) : null;
    if (h && o && o.type === 'path') {
      const [kind, idx] = h.split(':');
      const i = +idx;
      if (kind === 'node' && e.altKey && o.nodes.length > 2) {
        o.nodes.splice(i, 1);
        S.nodeSel = -1;
        App.commit();
        return;
      }
      S.nodeSel = i;
      S.drag = { kind: 'node', part: kind, i, o, inv: M.inv(worldOf(o.id)), start: A.clone(o.nodes[i]), p0: p, moved: false };
      renderOverlay();
      return;
    }
    const id = hit(e, true);
    if (id) {
      if (!S.sel.includes(id)) {
        S.sel = [id];
        S.nodeSel = -1;
      }
      startMove(p);
      UI.refresh();
      App.render();
      return;
    }
    S.sel = [];
    S.nodeSel = -1;
    S.drag = { kind: 'marquee', p0: p, p, add: [], deep: true };
    UI.refresh();
    App.render();
  }

  function downPen(e, p) {
    p = snapP(p);
    if (!S.pen) S.pen = { nodes: [] };
    const n = S.pen.nodes;
    if (n.length > 2) {
      const f = toScreen(n[0]), q = toScreen(p);
      if (Math.hypot(f.x - q.x, f.y - q.y) < 9) return App.finishPen(true);
    }
    n.push({ x: p.x, y: p.y });
    S.pen.down = true;
    S.pen.dragIdx = n.length - 1;
    renderOverlay();
  }

  /* ---------- live sizes while dragging ----------
     A label by the pointer shows the garment's measurements that are changing (with the change),
     or the real width × height of whatever is being dragged. */
  const cmPerWorld = (id) => {
    const g = App.garmentOf(id);
    if (g) { const W = worldOf(g.id); return g.garment.cm / (Math.hypot(W[0], W[1]) || 1); }
    const pg = page();
    return pg.pxPerCm ? 1 / pg.pxPerCm : 0;
  };
  function liveTarget(d) {
    if (d.kind === 'reshape') return { g: d.g };
    if (d.kind === 'node') return { g: App.garmentOf(d.o.id), o: d.o };
    if (d.kind === 'scale') {
      const gs = d.items.map((it) => it.o).filter((o) => o.garment);
      if (d.items.length === 1 && gs.length === 1) return { g: gs[0], scaled: d.items[0] };
      return { box: true };
    }
    return null;
  }
  function liveSize(d, e) {
    if (!d.live) {
      const t = liveTarget(d);
      if (!t) return;
      d.live = { ...t, m0: t.g ? App.measure(t.g) : null };
    }
    const L = d.live, u = S.doc.units || 'cm';
    let rows = [];
    if (L.g && L.m0 && L.m0.length) {
      let ms;
      if (L.scaled) {
        // a garment being scaled: its group is not baked yet, so scale the starting measurements
        const a = L.scaled.o.m, a0 = L.scaled.m0;
        const sx = Math.hypot(a[0], a[1]) / (Math.hypot(a0[0], a0[1]) || 1), sy = Math.hypot(a[2], a[3]) / (Math.hypot(a0[2], a0[3]) || 1);
        ms = L.m0.map((pm) => ({ ...pm, value: pm.value * (pm.axis === 'x' ? sx : pm.axis === 'y' ? sy : Math.sqrt(sx * sy)) }));
      } else ms = App.measure(L.g);
      rows = ms.map((pm, i) => ({ label: pm.label, v: pm.value, dv: pm.value - (L.m0[i] ? L.m0[i].value : pm.value) }))
        .filter((r) => Math.abs(r.dv) >= 0.05)
        .sort((x, y) => Math.abs(y.dv) - Math.abs(x.dv))
        .slice(0, 4);
    }
    if (!rows.length) {
      // not a garment measurement: show the size of what is being dragged
      const ids = L.o ? [L.o.id] : L.box ? S.sel : L.g ? [L.g.id] : [];
      const boxes = ids.map((id) => worldBox(id)).filter(Boolean);
      const k = ids.length ? cmPerWorld(ids[0]) : 0;
      if (boxes.length && k) {
        const b = A.aabb(boxes.flatMap((q) => [{ x: q.x, y: q.y }, { x: q.x + q.w, y: q.y + q.h }]));
        rows = [{ label: 'Width', v: b.w * k }, { label: 'Height', v: b.h * k }];
      }
    }
    let el = document.getElementById('liveSize');
    if (!el) { el = document.createElement('div'); el.id = 'liveSize'; el.className = 'live-size'; document.body.appendChild(el); }
    if (!rows.length) { el.hidden = true; return; }
    el.innerHTML = rows.map((r) => `<div><span>${A.esc(r.label)}</span><b>${Templates.fmt(r.v, u)}</b>${r.dv != null ? `<em class="${r.dv > 0 ? 'up' : 'down'}">${r.dv > 0 ? '+' : '−'}${Templates.fmt(Math.abs(r.dv), u)}</em>` : ''}</div>`).join('');
    el.hidden = false;
    const x = Math.min(e.clientX + 18, window.innerWidth - el.offsetWidth - 8), y = Math.min(e.clientY + 18, window.innerHeight - el.offsetHeight - 8);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }
  function liveSizeEnd() { const el = document.getElementById('liveSize'); if (el) el.hidden = true; }

  function onMove(e) {
    if (penDrag(e)) return;
    moveCore(e);
  }
  function moveCore(e) {
    const p = toPage(e);
    const d = S.drag;
    if (!d) {
      if (S.tool === 'reshape' || S.tool === 'distress') { S.rsCursor = p; renderOverlay(); return; }
      if (S.pen) {
        S.pen.hover = snapP(p);
        renderOverlay();
        return;
      }
      if (['select', 'direct', 'bucket', 'eyedropper'].includes(S.tool) && !S.space) {
        const id = hit(e, S.tool !== 'select');
        if (id !== S.hover) {
          S.hover = id;
          renderOverlay();
        }
      }
      return;
    }
    if (d.kind === 'wear') {
      S.rsCursor = p;
      const l = d.pts[d.pts.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) * S.zoom > 3) d.pts.push(p);
      renderOverlay();
      return;
    }
    if (d.kind === 'lasso') {
      const l = d.pts[d.pts.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) * S.zoom > 3) { d.pts.push(p); renderOverlay(); }
      return;
    }
    if (d.kind === 'reshape') {
      if (!d.moved && Math.hypot(p.x - d.p0.x, p.y - d.p0.y) * S.zoom < 2) return;
      d.moved = true;
      d.p = p;
      S.rsCursor = p;
      const f = App.flatOf(d.g, p), R = S.reshape;
      const pull = App.makePull(d.g, d.f0.x, d.f0.y, f.x - d.f0.x, f.y - d.f0.y, R.r, R.sym);
      d.g.garment.warp = [...(d.w0 || []), pull];
      App.regenGarment(d.g);
      App.render();
      liveSize(d, e);
      return;
    }
    if (d.kind === 'pan') {
      S.panX = d.px + e.clientX - d.sx;
      S.panY = d.py + e.clientY - d.sy;
      App.render();
      return;
    }
    if (d.kind === 'move') {
      let dx = p.x - d.p0.x, dy = p.y - d.p0.y;
      if (!d.moved && Math.hypot(dx, dy) * S.zoom < 3) return;
      d.moved = true;
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      if (S.snap && d.box) {
        dx = snapV(d.box.x + dx) - d.box.x;
        dy = snapV(d.box.y + dy) - d.box.y;
      }
      const T = M.translate(dx, dy);
      d.items.forEach((it) => applyT(it.o, T, it.m0, it.P));
      App.render();
      return;
    }
    if (d.kind === 'scale') {
      const { fr } = d;
      const lp = M.apply(M.inv(fr.F), p);
      const anchor = e.altKey ? d.center : d.anchor;
      const dxh = d.handle.x - anchor.x, dyh = d.handle.y - anchor.y;
      let sx = d.hx === 0.5 || Math.abs(dxh) < 1e-6 ? 1 : (lp.x - anchor.x) / dxh;
      let sy = d.hy === 0.5 || Math.abs(dyh) < 1e-6 ? 1 : (lp.y - anchor.y) / dyh;
      const keep = e.shiftKey !== !!d.items.find((it) => it.o.type === 'image' || it.o.type === 'text');
      if (keep) {
        if (d.hx === 0.5) sx = Math.abs(sy) * Math.sign(sx || 1);
        else if (d.hy === 0.5) sy = Math.abs(sx) * Math.sign(sy || 1);
        else {
          const s = Math.max(Math.abs(sx), Math.abs(sy));
          sx = s * Math.sign(sx || 1);
          sy = s * Math.sign(sy || 1);
        }
      }
      if (Math.abs(sx) < 0.001) sx = 0.001;
      if (Math.abs(sy) < 0.001) sy = 0.001;
      const T = M.mul(M.mul(fr.F, M.scale(sx, sy, anchor.x, anchor.y)), M.inv(fr.F));
      d.items.forEach((it) => applyT(it.o, T, it.m0, it.P));
      d.moved = true;
      App.render();
      liveSize(d, e);
      return;
    }
    if (d.kind === 'rotate') {
      let deg = ((Math.atan2(p.y - d.c.y, p.x - d.c.x) - d.a0) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      const T = M.rotate(deg, d.c.x, d.c.y);
      d.items.forEach((it) => applyT(it.o, T, it.m0, it.P));
      d.moved = true;
      UI.status(`Rotate ${Math.round(deg)}°`);
      App.render();
      return;
    }
    if (d.kind === 'marquee') {
      d.p = p;
      renderOverlay();
      return;
    }
    if (d.kind === 'node') {
      const lp = M.apply(d.inv, snapP(p));
      const n = d.o.nodes[d.i], s = d.start;
      d.moved = true;
      if (d.part === 'node') {
        const dx = lp.x - s.x, dy = lp.y - s.y;
        n.x = s.x + dx;
        n.y = s.y + dy;
        if (s.hi) n.hi = { x: s.hi.x + dx, y: s.hi.y + dy };
        if (s.ho) n.ho = { x: s.ho.x + dx, y: s.ho.y + dy };
      } else {
        const me = d.part, other = me === 'hi' ? 'ho' : 'hi';
        n[me] = lp;
        if (!e.altKey && s[other]) {
          const len = Math.hypot(s[other].x - s.x, s[other].y - s.y);
          const vx = n.x - lp.x, vy = n.y - lp.y, vl = Math.hypot(vx, vy) || 1;
          n[other] = { x: n.x + (vx / vl) * len, y: n.y + (vy / vl) * len };
        }
      }
      // the back view follows the front as the point moves
      const gd = App.garmentOf(d.o.id);
      if (gd && gd.garment.back) App.syncBack(gd);
      App.render();
      liveSize(d, e);
      return;
    }
    if (d.kind === 'ruler') {
      let q = p;
      if (e.shiftKey) {
        const a = S.ruler.a, ang = Math.round(Math.atan2(p.y - a.y, p.x - a.x) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(p.x - a.x, p.y - a.y);
        q = { x: a.x + Math.cos(ang) * L, y: a.y + Math.sin(ang) * L };
      }
      S.ruler.b = q;
      renderOverlay();
      return;
    }
    if (d.kind === 'brush') {
      const last = d.pts[d.pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) * S.zoom > 1.5) d.pts.push(p);
      renderOverlay();
      return;
    }
    if (d.kind === 'create') {
      const o = d.o;
      let q = snapP(p);
      let w = q.x - d.p0.x, h = q.y - d.p0.y;
      if (o.type === 'path') {
        if (e.shiftKey) {
          const ang = Math.round(Math.atan2(h, w) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(w, h);
          w = Math.cos(ang) * L;
          h = Math.sin(ang) * L;
        }
        o.nodes[1] = { x: w, y: h };
      } else {
        if (e.shiftKey) {
          const s = Math.max(Math.abs(w), Math.abs(h));
          w = s * Math.sign(w || 1);
          h = s * Math.sign(h || 1);
        }
        let x0 = d.p0.x, y0 = d.p0.y;
        if (e.altKey) { x0 -= w; y0 -= h; w *= 2; h *= 2; }
        const bx = Math.min(x0, x0 + w), by = Math.min(y0, y0 + h);
        o.m = M.translate(bx, by);
        if (o.type === 'rect') Object.assign(o, { x: 0, y: 0, w: Math.abs(w), h: Math.abs(h) });
        else Object.assign(o, { cx: Math.abs(w) / 2, cy: Math.abs(h) / 2, rx: Math.abs(w) / 2, ry: Math.abs(h) / 2 });
      }
      d.moved = true;
      App.render();
      return;
    }
  }
  function penDrag(e) {
    if (!S.pen || !S.pen.down) return false;
    const p = snapP(toPage(e));
    const n = S.pen.nodes[S.pen.dragIdx];
    if (Math.hypot(p.x - n.x, p.y - n.y) * S.zoom > 3) {
      n.ho = { x: p.x, y: p.y };
      n.hi = { x: 2 * n.x - p.x, y: 2 * n.y - p.y };
    }
    renderOverlay();
    return true;
  }

  function onUp(e) {
    liveSizeEnd();
    try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
    stage.classList.remove('panning');
    if (S.pen && S.pen.down) {
      S.pen.down = false;
      return;
    }
    const d = S.drag;
    S.drag = null;
    if (!d) return;
    if (d.kind === 'pan') return;
    if (d.kind === 'move') {
      if (d.moved) App.commit();
      else if (d.clickId) { S.sel = [d.clickId]; UI.refresh(); App.render(); }
      else App.render();
      return;
    }
    if (d.kind === 'scale') {
      if (d.moved) {
        d.items.forEach((it) => bake(it.o));
        App.commit();
      }
      return;
    }
    if (d.kind === 'rotate') {
      if (d.moved) App.commit();
      return;
    }
    if (d.kind === 'reshape') {
      if (d.moved) App.commit();
      renderOverlay();
      return;
    }
    if (d.kind === 'lasso') {
      renderOverlay();
      return finishLasso(d.pts);
    }
    if (d.kind === 'wear') {
      renderOverlay();
      return finishWear(d);
    }
    if (d.kind === 'node') {
      if (d.moved) App.commit();
      else renderOverlay();
      return;
    }
    if (d.kind === 'marquee') {
      const box = A.aabb([d.p0, d.p]);
      if (box.w * S.zoom > 2 || box.h * S.zoom > 2) {
        const ids = [];
        const list = d.deep ? [] : page().objects;
        if (d.deep) walk(page().objects, (o) => { if (o.type !== 'group') list.push(o); });
        for (const o of list) {
          if (!o.visible || isLocked(o.id)) continue;
          const wb = worldBox(o.id);
          if (wb && A.intersects(wb, box)) ids.push(o.id);
        }
        S.sel = [...new Set([...d.add, ...ids])];
      }
      UI.refresh();
      App.render();
      return;
    }
    if (d.kind === 'brush') return finishBrush(d.pts);
    if (d.kind === 'ruler') {
      renderOverlay();
      if (S.calib && Math.hypot(S.ruler.b.x - S.ruler.a.x, S.ruler.b.y - S.ruler.a.y) * S.zoom > 8) UI.calibrateDialog(S.calib.id, S.ruler.a, S.ruler.b);
      return;
    }
    if (d.kind === 'create') {
      const o = d.o;
      if (!d.moved || (o.type === 'rect' && o.w < 2 && o.h < 2) || (o.type === 'ellipse' && o.rx < 1 && o.ry < 1) || (o.type === 'path' && Math.hypot(o.nodes[1].x, o.nodes[1].y) < 2)) {
        // a click: drop a default-sized shape
        if (o.type === 'rect') Object.assign(o, { w: 120, h: 120 });
        else if (o.type === 'ellipse') Object.assign(o, { cx: 60, cy: 60, rx: 60, ry: 60 });
        else { page().objects.pop(); S.sel = []; App.render(); return; }
      }
      if (S.symmetry) mirrorCopy(o);
      App.commit();
      return;
    }
  }

  function onDbl(e) {
    const id = hit(e, true);
    if (!id) return;
    const o = obj(id);
    if (o.type === 'text') return UI.beginTextEdit(id);
    if (S.tool === 'select') {
      const top = topLevel(id);
      if (obj(top).type === 'group' && top !== id) {
        S.sel = [id];
        UI.refresh();
        App.render();
        return;
      }
      if (o.type === 'path') {
        S.sel = [id];
        UI.setTool('direct');
        return;
      }
    }
    if (S.tool === 'direct' && o.type === 'path' && S.sel[0] === id) {
      const lp = M.apply(M.inv(worldOf(id)), toPage(e));
      const h = e.target.getAttribute && e.target.getAttribute('data-h');
      if (h && h.startsWith('node:')) {
        const i = +h.split(':')[1], n = o.nodes[i];
        if (n.hi || n.ho) { delete n.hi; delete n.ho; }
        else {
          const N = o.nodes.length;
          const prev = o.nodes[i - 1] || (o.closed ? o.nodes[N - 1] : null);
          const next = o.nodes[i + 1] || (o.closed ? o.nodes[0] : null);
          if (prev && next) {
            const dx = (next.x - prev.x) / 6, dy = (next.y - prev.y) / 6;
            n.hi = { x: n.x - dx, y: n.y - dy };
            n.ho = { x: n.x + dx, y: n.y + dy };
          }
        }
        App.commit();
        return;
      }
      const near = A.nearestOnPath(o.nodes, o.closed, lp);
      if (near.i >= 0 && near.d * S.zoom < 14) {
        A.splitSegment(o.nodes, near.i, o.closed, near.t);
        S.nodeSel = near.i + 1;
        App.commit();
      }
    }
  }

  /* ================= pen / brush finishing & symmetry ================= */
  const reverseNodes = (nodes) => nodes.slice().reverse().map((n) => ({ x: n.x, y: n.y, hi: n.ho, ho: n.hi }));

  /* create a mirrored twin across the page centre (or join an open path into a symmetric closed shape) */
  function mirrorCopy(o) {
    const W = page().width;
    if (o.type === 'path') {
      const nodes = o.nodes.map((n) => {
        const t = (p) => p && M.apply(o.m, p);
        return { ...t(n), hi: t(n.hi), ho: t(n.ho) };
      });
      const tol = 10 / S.zoom, cx = W / 2;
      const a = nodes[0], b = nodes[nodes.length - 1];
      const mirrored = nodes.map((n) => {
        const mx = (p) => p && { x: 2 * cx - p.x, y: p.y };
        return { ...mx(n), hi: mx(n.hi), ho: mx(n.ho) };
      });
      if (!o.closed && Math.abs(a.x - cx) < tol && Math.abs(b.x - cx) < tol && nodes.length > 1) {
        // mirror & join into one closed, symmetric shape
        a.x = cx;
        b.x = cx;
        const back = reverseNodes(mirrored).slice(1, -1);
        o.nodes = nodes.concat(back);
        o.closed = true;
        o.fill = S.style.fill.type === 'none' ? { type: 'solid', color: '#ffffff' } : A.clone(S.style.fill);
        o.m = M.id();
        return;
      }
      const twin = freshIds(A.clone(o));
      twin.nodes = mirrored;
      twin.m = M.id();
      twin.name = o.name + ' (mirror)';
      page().objects.push(twin);
      S.sel = [o.id, twin.id];
      return;
    }
    const twin = freshIds(A.clone(o));
    const T = M.scale(-1, 1, W / 2, 0);
    twin.m = M.mul(T, o.m);
    twin.name = o.name + ' (mirror)';
    page().objects.push(twin);
    S.sel = [o.id, twin.id];
  }

  App.finishPen = (closed = false) => {
    const pen = S.pen;
    S.pen = null;
    if (!pen || pen.nodes.length < 2) {
      renderOverlay();
      return;
    }
    const nodes = pen.nodes.map((n) => ({ x: n.x, y: n.y, hi: n.hi, ho: n.ho }));
    const o = A.newObj('path', { name: autoName('Path'), closed, nodes, ...styleFor(closed) });
    App.add(o);
    if (S.symmetry) mirrorCopy(o);
    App.commit();
  };
  App.cancelPen = () => {
    S.pen = null;
    renderOverlay();
  };

  function finishBrush(pts) {
    if (pts.length < 2) {
      renderOverlay();
      return;
    }
    const tol = Math.max(0.3, S.brush.smoothing) / S.zoom;
    let simp = A.simplify(pts, tol);
    const closedNear = S.brush.fill && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) * S.zoom < 30;
    if (closedNear && simp.length > 3) simp = simp.slice(0, -1);
    const nodes = A.smoothNodes(simp.map((p) => ({ x: p.x, y: p.y })), closedNear);
    const preset = UI.BRUSHES[S.brush.preset] || {};
    const o = A.newObj('path', {
      name: autoName(preset.label || 'Brush'),
      closed: !!closedNear,
      nodes,
      fill: closedNear ? { type: 'solid', color: S.style.stroke.color } : { type: 'none' },
      stroke: closedNear ? { color: 'none', width: 0, dash: 'solid' } : { color: S.style.stroke.color, width: S.brush.size, dash: 'solid', cap: 'round' },
      opacity: S.brush.opacity,
      blend: preset.blend || 'normal',
    });
    if (preset.fx) o.fx = A.clone(preset.fx);
    App.add(o, false);
    if (S.symmetry) {
      const twin = freshIds(A.clone(o));
      const W = page().width;
      const mx = (p) => p && { x: W - p.x, y: p.y };
      twin.nodes = o.nodes.map((n) => ({ ...mx(n), hi: mx(n.hi), ho: mx(n.ho) }));
      twin.name = o.name + ' (mirror)';
      page().objects.push(twin);
    }
    App.commit();
  }

  /* ================= commands ================= */
  const selObjs = () => S.sel.map(obj).filter(Boolean);
  App.selObjs = selObjs;

  App.deleteSel = () => {
    if (S.tool === 'direct' && S.nodeSel >= 0 && S.sel.length === 1) {
      const o = obj(S.sel[0]);
      if (o && o.type === 'path' && o.nodes.length > 2) {
        o.nodes.splice(S.nodeSel, 1);
        S.nodeSel = -1;
        return App.commit();
      }
    }
    if (!S.sel.length) return;
    for (const id of S.sel) {
      const f = find(id);
      if (f) f.list.splice(f.list.indexOf(f.o), 1);
    }
    S.sel = [];
    App.commit();
  };

  App.duplicate = (offset = 12) => {
    const ids = [];
    for (const id of S.sel) {
      const f = find(id);
      if (!f) continue;
      const c = freshIds(A.clone(f.o));
      c.m = M.mul(M.translate(offset, offset), c.m);
      if (offset) c.name = f.o.name + ' copy';
      f.list.splice(f.list.indexOf(f.o) + 1, 0, c);
      ids.push(c.id);
    }
    S.sel = ids;
    if (offset) App.commit();
  };

  App.copy = () => {
    if (!S.sel.length) return null;
    const objs = S.sel.map((id) => {
      const c = A.clone(obj(id));
      c.m = worldOf(id);
      return c;
    });
    const assets = {};
    walk(objs, (o) => { if (o.asset) assets[o.asset] = S.doc.assets[o.asset]; });
    const fabrics = [];
    walk(objs, (o) => {
      if (o.fill && o.fill.type === 'fabric') {
        const f = S.doc.fabrics.find((x) => x.id === o.fill.fabric);
        if (f && !fabrics.includes(f)) {
          fabrics.push(f);
          if (f.asset) assets[f.asset] = S.doc.assets[f.asset];
        }
      }
    });
    S.clipboard = { objs, assets, fabrics, page: page().id };
    return 'ATELIER-CLIP:' + JSON.stringify(S.clipboard);
  };
  App.cut = () => {
    const c = App.copy();
    App.deleteSel();
    return c;
  };
  App.paste = (clip = S.clipboard) => {
    if (!clip) return;
    Object.assign(S.doc.assets, clip.assets || {});
    for (const f of clip.fabrics || []) if (!S.doc.fabrics.find((x) => x.id === f.id)) S.doc.fabrics.push(A.clone(f));
    const off = clip.page === page().id ? 16 : 0;
    clip.page = page().id;
    const ids = clip.objs.map((o) => {
      const c = freshIds(A.clone(o));
      c.m = M.mul(M.translate(off, off), c.m);
      page().objects.push(c);
      return c.id;
    });
    clip.objs.forEach((o) => (o.m = M.mul(M.translate(off, off), o.m)));
    S.sel = ids;
    App.commit();
  };

  App.selectAll = () => {
    S.sel = page().objects.filter((o) => o.visible && !o.locked).map((o) => o.id);
    UI.refresh();
    App.render();
  };
  App.deselect = () => {
    S.sel = [];
    S.nodeSel = -1;
    UI.refresh();
    App.render();
  };

  App.group = () => {
    const ids = [...new Set(S.sel.map(topLevel))];
    if (ids.length < 2) return;
    const objs = page().objects;
    const idxs = ids.map((id) => objs.findIndex((o) => o.id === id)).sort((a, b) => a - b);
    const children = idxs.map((i) => objs[i]);
    const g = A.newObj('group', { name: autoName('Group'), children, fill: undefined, stroke: undefined });
    for (let k = idxs.length - 1; k >= 0; k--) objs.splice(idxs[k], 1);
    objs.splice(idxs[idxs.length - 1] - idxs.length + 1, 0, g);
    S.sel = [g.id];
    App.commit();
  };
  App.ungroup = () => {
    const out = [];
    for (const id of S.sel) {
      const f = find(id);
      if (!f || f.o.type !== 'group') { out.push(id); continue; }
      const g = f.o;
      const i = f.list.indexOf(g);
      const kids = g.children.map((c) => {
        c.m = M.mul(g.m, c.m);
        if (g.opacity < 1) c.opacity = (c.opacity ?? 1) * g.opacity;
        out.push(c.id);
        return c;
      });
      f.list.splice(i, 1, ...kids);
    }
    S.sel = out;
    App.commit();
  };

  App.arrange = (how) => {
    const items = S.sel.map((id) => find(id)).filter(Boolean);
    const order = how === 'front' || how === 'forward' ? items.slice().reverse() : items;
    for (const f of order) {
      const L = f.list, i = L.indexOf(f.o);
      L.splice(i, 1);
      const j = how === 'front' ? L.length : how === 'back' ? 0 : how === 'forward' ? Math.min(L.length, i + 1) : Math.max(0, i - 1);
      L.splice(j, 0, f.o);
    }
    App.commit();
  };

  const transformSel = (T) => {
    S.sel.forEach((id) => {
      const o = obj(id);
      applyT(o, T, o.m.slice(), parentWorld(id));
    });
  };
  App.transformSel = transformSel;
  App.flip = (axis) => {
    const fr = selFrame();
    if (!fr) return;
    const c = M.apply(fr.F, { x: fr.b.x + fr.b.w / 2, y: fr.b.y + fr.b.h / 2 });
    transformSel(axis === 'h' ? M.scale(-1, 1, c.x, c.y) : M.scale(1, -1, c.x, c.y));
    App.commit();
  };
  App.rotateBy = (deg) => {
    const fr = selFrame();
    if (!fr) return;
    const c = M.apply(fr.F, { x: fr.b.x + fr.b.w / 2, y: fr.b.y + fr.b.h / 2 });
    transformSel(M.rotate(deg, c.x, c.y));
    App.commit();
  };
  App.nudge = (dx, dy) => {
    if (!S.sel.length) return;
    transformSel(M.translate(dx, dy));
    App.render();
    nudgeCommit();
  };
  const nudgeCommit = A.debounce(() => App.commit(), 400);

  App.align = (how) => {
    const boxes = S.sel.map((id) => ({ id, b: worldBox(id) })).filter((x) => x.b);
    if (!boxes.length) return;
    const pg = page();
    const ref = boxes.length === 1 ? { x: 0, y: 0, w: pg.width, h: pg.height } : A.aabb(boxes.flatMap((x) => A.rectCorners(x.b)));
    if (how === 'distH' || how === 'distV') {
      if (boxes.length < 3) return;
      const k = how === 'distH' ? 'x' : 'y', s = how === 'distH' ? 'w' : 'h';
      boxes.sort((a, b) => a.b[k] - b.b[k]);
      const total = boxes.reduce((t, x) => t + x.b[s], 0);
      const gap = (ref[s] - total) / (boxes.length - 1);
      let cur = ref[k];
      for (const x of boxes) {
        const o = obj(x.id);
        const d = cur - x.b[k];
        applyT(o, k === 'x' ? M.translate(d, 0) : M.translate(0, d), o.m.slice(), parentWorld(x.id));
        cur += x.b[s] + gap;
      }
      return App.commit();
    }
    for (const { id, b } of boxes) {
      let dx = 0, dy = 0;
      if (how === 'left') dx = ref.x - b.x;
      if (how === 'hcenter') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
      if (how === 'right') dx = ref.x + ref.w - (b.x + b.w);
      if (how === 'top') dy = ref.y - b.y;
      if (how === 'vcenter') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
      if (how === 'bottom') dy = ref.y + ref.h - (b.y + b.h);
      const o = obj(id);
      applyT(o, M.translate(dx, dy), o.m.slice(), parentWorld(id));
    }
    App.commit();
  };

  App.setFlag = (flag, val) => {
    selObjs().forEach((o) => (o[flag] = val));
    if (flag === 'locked' && val) S.sel = [];
    if (flag === 'visible' && !val) S.sel = [];
    App.commit();
  };
  App.unlockAll = () => {
    walk(page().objects, (o) => { o.locked = false; });
    App.commit();
  };
  App.showAll = () => {
    walk(page().objects, (o) => { o.visible = true; });
    App.commit();
  };

  /* boolean-free "outline stroke" substitute: convert rect/ellipse to editable path */
  App.toPath = () => {
    let changed = false;
    selObjs().forEach((o) => {
      if (o.type === 'rect') {
        const { x, y, w, h } = o;
        o.nodes = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
      } else if (o.type === 'ellipse') {
        const k = 0.5523, { cx, cy, rx, ry } = o;
        o.nodes = [
          { x: cx, y: cy - ry, hi: { x: cx - rx * k, y: cy - ry }, ho: { x: cx + rx * k, y: cy - ry } },
          { x: cx + rx, y: cy, hi: { x: cx + rx, y: cy - ry * k }, ho: { x: cx + rx, y: cy + ry * k } },
          { x: cx, y: cy + ry, hi: { x: cx + rx * k, y: cy + ry }, ho: { x: cx - rx * k, y: cy + ry } },
          { x: cx - rx, y: cy, hi: { x: cx - rx, y: cy + ry * k }, ho: { x: cx - rx, y: cy - ry * k } },
        ];
      } else return;
      o.type = 'path';
      o.closed = true;
      changed = true;
    });
    if (changed) App.commit();
  };

  /* ================= templates & images ================= */
  const FIT_LABEL = { women: 'womenswear', men: 'menswear', unisex: 'unisex' };
  App.insertTemplate = (tid, fit = 'unisex', size = 'M') => {
    const t = Templates.get(tid);
    if (!t) return;
    const pg = page();
    const { kids, meta } = Templates.build(t, fit, size);
    const b0 = Templates.bounds(kids);
    // garments are laid out front and back, side by side
    const b = t.croquis ? b0 : { ...b0, w: b0.w * 2 + BACK_GAP_CM };
    const fitS = t.croquis ? (pg.height * 0.9) / b.h : Math.min((pg.width * 0.86) / b.w, (pg.height * 0.66) / b.h);
    let s = pg.pxPerCm || fitS;
    let note = '';
    if (pg.pxPerCm && (b.w * s > pg.width * 1.05 || b.h * s > pg.height * 1.02)) {
      s = fitS;
      note = ' It was too big for this page at the page scale, so it is drawn smaller — its measurements are still exact.';
    }
    if (!pg.pxPerCm) pg.pxPerCm = s;
    Templates.scaleObjs(kids, s);
    const g = A.newObj('group', { name: t.name, children: kids, fill: undefined, stroke: undefined });
    g.m = M.translate(pg.width / 2 - (b.x + b.w / 2) * s, pg.height / 2 - (b.y + b.h / 2) * s);
    if (t.croquis) {
      g.locked = true;
      g.opacity = 0.75;
      g.name = t.name + ' (locked guide)';
      g.figure = { heightCm: b.h, cm: 1 / s };
      App.add(g, false, 0);
      S.sel = [];
      UI.toast('Croquis added to scale as a locked guide layer — draw on top. Unlock it in Layers.' + note);
    } else {
      g.garment = { ...meta, cm: 1 / s, back: true };
      g.name = `${t.name} — ${FIT_LABEL[fit]} ${size}`;
      App.syncBack(g);
      App.add(g);
      if (note) UI.toast(t.name + ' added.' + note);
    }
    App.commit();
  };

  /* rebuild a garment from its measurements, keeping colours, fabrics and ids of matching pieces */
  App.regenGarment = (g) => {
    const G = g.garment, t = G && Templates.get(G.tpl);
    if (!t) return;
    const r = Templates.build(t, G.fit, G.size, G.adj || {}, G);
    Templates.scaleObjs(r.kids, 1 / G.cm);
    const old = {}, c1 = {}, c2 = {};
    g.children.forEach((c) => (old[c.name + '#' + (c1[c.name] = (c1[c.name] ?? -1) + 1)] = c));
    r.kids.forEach((c) => {
      const o = old[c.name + '#' + (c2[c.name] = (c2[c.name] ?? -1) + 1)];
      if (!o) return;
      if (c.role !== 'piece' && !c.btn) for (const f of ['fill', 'stroke', 'opacity', 'blend', 'fx', 'visible', 'locked']) if (o[f] !== undefined) c[f] = A.clone(o[f]);
      c.id = o.id;
    });
    const oldBack = g.children.find((c) => c.role === 'back');
    g.children = oldBack ? r.kids.concat(oldBack) : r.kids;
    Object.assign(G, { n: r.meta.n, idx: r.meta.idx, poms: r.meta.poms, params: r.meta.params });
    g.name = `${G.title || t.name} — ${FIT_LABEL[G.fit]} ${G.size}`;
    App.syncBack(g);
  };
  /* the back view: part of the garment, drawn from the front as seen from behind, to its right */
  const BACK_GAP_CM = 8;
  App.syncBack = (g) => {
    const G = g.garment;
    if (!G || !Templates.get(G.tpl)) return;
    const i = g.children.findIndex((c) => c.role === 'back');
    if (!G.back) { if (i >= 0) g.children.splice(i, 1); return; }
    const front = g.children.filter((c) => c.role !== 'back');
    const kids = Templates.mirrorObjs(Templates.backKids(front, G));
    const old = i >= 0 ? g.children[i] : null;
    // stable ids, so a selection inside the back view survives a redraw
    kids.forEach((c, k) => (c.id = `${g.id}-b${k}`));
    const fb = Templates.bounds(front.filter((c) => c.role !== 'wear' && c.visible !== false));
    const bb = Templates.bounds(kids.filter((c) => c.role !== 'wear'));
    const bg = old || A.newObj('group', { name: 'Back view', role: 'back', children: [], fill: undefined, stroke: undefined });
    bg.children = kids;
    bg.m = M.translate(fb.x + fb.w + BACK_GAP_CM / G.cm - bb.x, 0);
    if (!old) g.children.push(bg);
  };
  App.garmentOf = (id) => {
    let f = find(id);
    while (f) {
      if (f.o.garment) return f.o;
      f = f.parent ? find(f.parent.id) : null;
    }
    return null;
  };
  /* free-form reshaping: a soft pull at a point of the flat (template cm), mirrored if sym */
  App.flatFrame = (g) => {
    const G = g.garment, t = Templates.get(G.tpl);
    return Templates.frame(Templates.build(t, G.fit, G.size, G.adj || {}, { ...G, warp: null }).kids);
  };
  App.makePull = (g, x, y, dx, dy, r, sym) => {
    const F = App.flatFrame(g);
    const r2 = (v) => Math.round(v * 1000) / 1000;
    return { u: r2(x / F.hx), v: r2((y - F.y0) / F.h), dx: r2(dx), dy: r2(dy), r: r2(r), sym: !!sym };
  };
  App.reshape = (g, pull) => {
    if (!pull || Math.hypot(pull.dx, pull.dy) < 0.05) return false;
    g.garment.warp = [...(g.garment.warp || []), pull];
    App.regenGarment(g);
    return true;
  };
  /* cut a polygon (page points) out of a garment; sym mirrors it across the centre front */
  App.cutGarment = (g, pagePts, sym) => {
    const G = g.garment, Fm = App.flatFrame(g);
    const pts = [];
    for (const p of pagePts) {
      const f = App.flatOf(g, p);
      const last = pts[pts.length - 1];
      if (last && Math.hypot(f.x - last.x, f.y - last.y) < 0.5) continue;
      pts.push(f);
    }
    if (pts.length < 3) return false;
    const r4 = (v) => Math.round(v * 1e4) / 1e4;
    G.cuts = [...(G.cuts || []), { pts: pts.map((q) => [r4(q.x / Fm.hx), r4((q.y - Fm.y0) / Fm.h)]), after: (G.warp || []).length, sym: !!sym }];
    App.regenGarment(g);
    return true;
  };
  /* the garment a shape drawn over the page cuts into: the one it overlaps most */
  App.garmentUnder = (pts) => {
    const bb = A.aabb(pts);
    let best = null, bestA = 0;
    for (const o of page().objects) {
      if (!o.garment || !o.visible || o.locked) continue;
      const wb = worldBox(o.id);
      if (!wb) continue;
      const w = Math.min(bb.x + bb.w, wb.x + wb.w) - Math.max(bb.x, wb.x), h = Math.min(bb.y + bb.h, wb.y + wb.h) - Math.max(bb.y, wb.y);
      if (w > 0 && h > 0 && w * h > bestA) { bestA = w * h; best = o; }
    }
    return best;
  };
  function finishLasso(pts) {
    if (S.tool === 'piece') {
      if (pts.length < 6) return UI.toast('Draw all the way around the piece you want to add.');
      const g = App.garmentUnder(pts);
      if (!g) return UI.toast('Draw the piece over a garment.');
      if (!App.addPiece(g, pts)) return;
      S.sel = [g.id];
      App.commit();
      return UI.toast('Piece added. Change its material, colour or how it is set in under Material pieces in the panel.');
    }
    if (pts.length < 6) return UI.toast('Draw all the way around the part you want to cut away.');
    const g = App.garmentUnder(pts);
    if (!g) return UI.toast('Draw over a garment to cut part of it away.');
    if (!App.cutGarment(g, pts, S.cutOpt.sym)) return;
    S.sel = [g.id];
    App.commit();
    UI.toast(`Cut away${S.cutOpt.sym ? ' on both sides' : ''}. ⌘Z undoes it; Remove cut-outs brings the whole garment back.`);
  }
  /* ---------- editing the pattern's points (the 2D pattern window in 3D) ----------
     A point moved by (dx, dy) cm is kept as an offset from the pattern's own point (the same "morph"
     a hand-drawn garment uses), so it follows the garment through sizes and measurement changes.
     i is the point's index on the right half; both halves move together. */
  App.movePatternPoint = (g, i, dx, dy) => {
    const G = g.garment, t = G && Templates.get(G.tpl);
    if (!t || i == null) return false;
    const n = G.n;
    if (!G.morph) {
      const base = Templates.build(t, G.fit, G.size, G.adj || {}, { ...G, morph: null, warp: [], wear: [], cuts: [], pieces: [], extras: G.extras, wash: null });
      const bd = base.kids.find((c) => c.role === 'body');
      if (!bd || bd.nodes.length !== n * 2 - 2) return false;
      const F0 = Templates.frame(base.kids);
      const r3 = (v) => Math.round(v * 1000) / 1000;
      G.morph = {
        ref: { hx: r3(F0.hx), h: r3(F0.h) },
        nodes: bd.nodes.slice(0, n).map((q) => [0, 0, q.hi ? r3(q.hi.x - q.x) : null, q.hi ? r3(q.hi.y - q.y) : null, q.ho ? r3(q.ho.x - q.x) : null, q.ho ? r3(q.ho.y - q.y) : null]),
      };
    }
    const mo = G.morph, nd = mo.nodes[i];
    if (!nd) return false;
    // offsets are stored at the reference size: undo the current size's scale
    const cur = Templates.build(t, G.fit, G.size, G.adj || {}, { ...G, morph: null, warp: [], wear: [], cuts: [], pieces: [] });
    const F = Templates.frame(cur.kids);
    const kx = mo.ref ? F.hx / mo.ref.hx : 1, ky = mo.ref ? F.h / mo.ref.h : 1;
    const centre = i === 0 || i === n - 1;
    nd[0] = Math.round((nd[0] + (centre ? 0 : dx / kx)) * 1000) / 1000;
    nd[1] = Math.round((nd[1] + dy / ky) * 1000) / 1000;
    App.regenGarment(g);
    return true;
  };
  App.clearPatternEdits = (g) => {
    const G = g.garment;
    if (!G || !G.morph || G.drawn) return false;
    delete G.morph;
    App.regenGarment(g);
    return true;
  };

  /* ---------- buttons ---------- */
  App.setButtons = (g, patch) => {
    const G = g.garment;
    const cur = G.buttons || {};
    if (!G.buttons) {
      // first change: start from what the garment has now
      const cols = Templates.buttonColumns(g.children), btns = Templates.buttonsOf(g.children);
      const main = cols[0] ? cols[0][0] : btns[0];
      cur.size = main ? Math.round(Math.min(main.rx, main.ry) * G.cm * 20) : 14;
      if (cols[0]) cur.count = cols[0].length;
      cur.type = 'four';
      cur.finish = 'plastic';
      cur.color = '#ffffff';
    }
    G.buttons = { ...cur, ...patch };
    App.regenGarment(g);
    return true;
  };

  /* ---------- material pieces ---------- */
  App.pieceFill = (matId, color) => {
    const f = Fabrics.forMaterial(S.doc, matId, color, 'none');
    return { type: 'fabric', fabric: f.id };
  };
  /* add a piece of material drawn over the garment (page points); look = {fill, stroke} or the piece tool's settings */
  App.addPiece = (g, pagePts, look = null, opt = S.pieceOpt) => {
    const G = g.garment, Fm = App.flatFrame(g);
    const onBack = App.backAt(g, pagePts[0]);
    const pts = [];
    for (const p of pagePts) {
      const f = onBack ? App.flatOfBack(g, p) : App.flatOf(g, p);
      const last = pts[pts.length - 1];
      if (last && Math.hypot(f.x - last.x, f.y - last.y) < 0.3) continue;
      pts.push(f);
    }
    if (pts.length < 3) return false;
    const r4 = (v) => Math.round(v * 1e4) / 1e4;
    const mat = Fabrics.material(opt.mat);
    const n = (G.pieces || []).length + 1;
    G.pieces = [...(G.pieces || []), {
      name: `${mat && !look ? mat.name : 'Material'} piece ${n}`,
      pts: pts.map((q) => [r4(q.x / Fm.hx), r4((q.y - Fm.y0) / Fm.h)]),
      after: (G.warp || []).length,
      sym: !!opt.sym,
      side: opt.both ? 'both' : onBack ? 'back' : 'front',
      mode: opt.mode === 'insert' ? 'insert' : 'over',
      fill: look && look.fill ? A.clone(look.fill) : App.pieceFill(opt.mat, opt.color),
      stroke: look && look.stroke && look.stroke.color !== 'none' ? A.clone(look.stroke) : { color: '#1a1a1a', width: 1, dash: 'solid' },
      ...(look ? {} : { mat: opt.mat, color: opt.color }),
    }];
    App.regenGarment(g);
    return true;
  };
  App.setPiece = (g, i, patch) => {
    const pc = g.garment.pieces && g.garment.pieces[i];
    if (!pc) return false;
    Object.assign(pc, patch);
    if (patch.mat || patch.color) { pc.mat = patch.mat || pc.mat || 'lace'; pc.color = patch.color || pc.color || '#f4efe6'; pc.fill = App.pieceFill(pc.mat, pc.color); }
    App.regenGarment(g);
    return true;
  };
  App.removePiece = (g, i) => {
    const P = g.garment.pieces || [];
    if (!P[i]) return false;
    g.garment.pieces = P.filter((_, k) => k !== i);
    if (!g.garment.pieces.length) delete g.garment.pieces;
    App.regenGarment(g);
    return true;
  };

  /* ---------- distressing ---------- */
  const flatNorm = (g, flatPts) => {
    const Fm = App.flatFrame(g), r4 = (v) => Math.round(v * 1e4) / 1e4;
    return flatPts.map((q) => [r4(q.x / Fm.hx), r4((q.y - Fm.y0) / Fm.h)]);
  };
  /* add an effect: flat points (cm), brush radius (cm), strength 0..1 */
  App.addWear = (g, kind, flatPts, rcm, s, sym, side) => {
    if (!flatPts.length) return false;
    const G = g.garment;
    G.wear = [...(G.wear || []), { kind, pts: flatNorm(g, flatPts), r: Math.round(rcm * 100) / 100, s: Math.round(s * 100) / 100, seed: 1 + Math.floor(Math.random() * 9999), after: (G.warp || []).length, sym: !!sym, ...(side === 'back' ? { side } : {}) }];
    App.regenGarment(g);
    return true;
  };
  /* a real hole: cut through the cloth, with frayed threads round it */
  App.makeHole = (g, flatC, rcm, s, sym) => {
    const poly = Distress.holePolygon(flatC, rcm, 1 + Math.floor(Math.random() * 9999));
    const G = g.garment, norm = flatNorm(g, poly);
    G.cuts = [...(G.cuts || []), { pts: norm, after: (G.warp || []).length, sym: !!sym }];
    G.wear = [...(G.wear || []), { kind: 'holering', pts: norm, r: Math.round(rcm * 100) / 100, s, seed: 1 + Math.floor(Math.random() * 9999), after: (G.warp || []).length, sym: !!sym }];
    App.regenGarment(g);
    return true;
  };
  App.setWash = (g, key, v) => {
    const G = g.garment;
    G.wash = { fade: 0, acid: 0, grime: 0, seed: 1 + Math.floor(Math.random() * 999), ...(G.wash || {}), [key]: v };
    if (!(G.wash.fade > 0 || G.wash.acid > 0 || G.wash.grime > 0)) delete G.wash;
    App.regenGarment(g);
  };
  App.clearWear = (g) => {
    const G = g.garment;
    if (!(G.wear && G.wear.length) && !G.wash) return false;
    // holes are cuts too: take those away with their frayed edges
    if (G.wear && G.cuts) { const holes = new Set(G.wear.filter((w) => w.kind === 'holering').map((w) => JSON.stringify(w.pts))); G.cuts = G.cuts.filter((c) => !holes.has(JSON.stringify(c.pts))); if (!G.cuts.length) delete G.cuts; }
    delete G.wear; delete G.wash;
    App.regenGarment(g);
    return true;
  };
  App.wearSize = (k) => S.wearOpt.sizes[k] || (Distress.KINDS.find((x) => x[0] === k) || [0, 0, 5])[2];
  function finishWear(d) {
    // painted on the back view: it goes on the back of the garment
    const onBack = App.backAt(d.g, d.pts[0]);
    App.wearStroke(d.g, d.pts.map((p) => (onBack ? App.flatOfBack(d.g, p) : App.flatOf(d.g, p))), onBack ? 'back' : undefined);
    S.sel = [d.g.id];
    App.commit();
  }
  /* apply the distress tool's current effect along flat points (cm); returns 'hole' if cloth was cut */
  App.wearStroke = (g, flat, side) => {
    const o = S.wearOpt, k = o.kind, rcm = App.wearSize(k);
    let len = 0;
    for (let i = 1; i < flat.length; i++) len += Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y);
    let pts = flat;
    if (Distress.STAMP.has(k)) {
      // a click stamps once; a drag stamps along the way
      pts = [flat[0]];
      let acc = 0;
      for (let i = 1; i < flat.length; i++) { acc += Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y); if (acc > rcm * 2.2) { pts.push(flat[i]); acc = 0; } }
    } else if (len < rcm * 0.3) pts = [flat[0]];
    if (k === 'hole') {
      if (side === 'back') { UI.toast('A hole goes through the front and back pieces together: add it from the front.'); return 'none'; }
      pts.forEach((c) => App.makeHole(g, c, rcm, o.s, o.sym));
      return 'hole';
    }
    App.addWear(g, k, pts, rcm, o.s, o.sym, side);
    return 'paint';
  };
  App.clearCuts = (g) => {
    if (!g.garment.cuts || !g.garment.cuts.length) return false;
    delete g.garment.cuts;
    App.regenGarment(g);
    return true;
  };
  App.clearReshape = (g) => {
    if (!g.garment.warp || !g.garment.warp.length) return false;
    delete g.garment.warp;
    App.regenGarment(g);
    return true;
  };
  /* page point → flat (template cm) of a garment */
  App.flatOf = (g, p) => {
    const q = M.apply(M.inv(worldOf(g.id)), p);
    return { x: q.x * g.garment.cm, y: q.y * g.garment.cm };
  };
  /* the back view is drawn mirrored to the right of the front: page point → flat point (cm) */
  const backLocal = (g, p) => {
    const bg = g.children.find((c) => c.role === 'back');
    if (!bg) return null;
    const q = M.apply(M.inv(M.mul(worldOf(g.id), bg.m)), p);
    return { bg, q };
  };
  App.backAt = (g, p) => {
    const r = backLocal(g, p);
    if (!r) return false;
    const b = Templates.bounds(r.bg.children.filter((c) => c.role !== 'wear'));
    return r.q.x >= b.x && r.q.x <= b.x + b.w && r.q.y >= b.y && r.q.y <= b.y + b.h;
  };
  App.flatOfBack = (g, p) => {
    const { q } = backLocal(g, p);
    return { x: -q.x * g.garment.cm, y: q.y * g.garment.cm };
  };
  App.measure = (g) => Templates.measure(g.children, g.garment, g.garment.cm);

  /* set one measurement (cm) by solving for the garment parameter that produces it */
  App.setMeasure = (g, i, target) => {
    const G = g.garment, t = Templates.get(G.tpl);
    const m0 = App.measure(g)[i];
    if (!t || !m0 || !m0.param || !(target > 0)) return false;
    const key = m0.param;
    const val = (x) => {
      const r = Templates.build(t, G.fit, G.size, { ...(G.adj || {}), [key]: x }, G);
      const m = Templates.measure(r.kids, r.meta, 1)[i];
      return m ? m.value : NaN;
    };
    let x0 = (G.adj || {})[key] || 0, f0 = val(x0) - target;
    let x1 = x0 - f0, f1 = val(x1) - target;
    for (let k = 0; k < 6 && Math.abs(f1) > 0.02; k++) {
      const d = f1 - f0;
      const x2 = Math.abs(d) < 1e-9 ? x1 - f1 : x1 - (f1 * (x1 - x0)) / d;
      x0 = x1; f0 = f1; x1 = x2; f1 = val(x1) - target;
    }
    if (!isFinite(f1)) return false;
    G.adj = { ...(G.adj || {}), [key]: Math.round(x1 * 100) / 100 };
    App.regenGarment(g);
    return true;
  };

  /* fill a selection with a material fabric: only cloth pieces, never buttons, eyelets or dark trims */
  App.applyMaterial = (objs, fill) => {
    const go = (o) => {
      if (o.type === 'group') return o.children.forEach(go);
      if (o.role === 'piece') return;
      if (o.type === 'image' || o.type === 'text' || (o.type === 'path' && !o.closed)) return;
      if (/^(Button|Eyelet|Aglet|Zip pull|Snap)/.test(o.name || '')) return;
      const f = o.fill;
      if (!f || f.type === 'none') return;
      if (f.type === 'solid' && f.color.toLowerCase() === '#1a1a1a' && o.type === 'ellipse') return;
      o.fill = A.clone(fill);
    };
    objs.forEach((o) => (o.type === 'group' ? go(o) : o.type === 'image' || o.type === 'text' ? null : (o.fill = A.clone(fill))));
  };

  /* ---------- dimension lines ---------- */
  App.dimsSVG = (pg = page(), k = 1) => {
    let out = '';
    const units = S.doc.units || 'cm';
    const C = '#e0457b';
    walk(pg.objects, (o) => {
      if (o.type !== 'group' || !o.garment || !o.visible) return;
      const W = worldOf(o.id, pg);
      const ms = Templates.measure(o.children, o.garment, o.garment.cm);
      const placed = [];
      ms.forEach((m) => {
        let p1, p2;
        if (m.axis === 'x') { p1 = { x: m.a.x, y: m.a.y }; p2 = { x: m.b.x, y: m.a.y }; }
        else if (m.axis === 'y') { p1 = { x: m.a.x, y: m.a.y }; p2 = { x: m.a.x, y: m.b.y }; }
        else { p1 = m.a; p2 = m.b; }
        const a = M.apply(W, p1), b = M.apply(W, p2);
        const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L, t = 4 * k;
        out += `<path d="M${a.x} ${a.y}L${b.x} ${b.y}M${a.x - nx * t} ${a.y - ny * t}L${a.x + nx * t} ${a.y + ny * t}M${b.x - nx * t} ${b.y - ny * t}L${b.x + nx * t} ${b.y + ny * t}" stroke="${C}" stroke-width="${1.2 * k}" fill="none"/>`;
        const txt = `${m.label.replace(/ \(.*\)$/, '')} ${Templates.fmt(m.value, units)}`;
        const fs = 10 * k, tw = txt.length * fs * 0.54 + 6 * k, th = fs * 1.5;
        let cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        if (m.axis === 'y') cx += tw / 2 + 3 * k;
        else cy -= fs * 0.9;
        // nudge the label until it clears the ones already placed
        const hit = (x, y) => placed.some((r) => Math.abs(r.x - x) < (r.w + tw) / 2 + 2 * k && Math.abs(r.y - y) < (r.h + th) / 2 + 1 * k);
        const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, 6];
        for (const s of steps) {
          const x = m.axis === 'y' ? cx : cx, y = cy + s * (th + 2 * k);
          if (!hit(x, y)) { cy = y; break; }
        }
        placed.push({ x: cx, y: cy, w: tw, h: th });
        out += `<rect x="${cx - tw / 2}" y="${cy - fs * 0.75}" width="${tw}" height="${fs * 1.5}" rx="${3 * k}" fill="#fff" fill-opacity=".92" stroke="${C}" stroke-width="${0.6 * k}"/>`;
        out += `<text x="${cx}" y="${cy + fs * 0.36}" font-family="-apple-system, 'Helvetica Neue', Arial, sans-serif" font-size="${fs}" font-weight="600" fill="${C}" text-anchor="middle">${A.esc(txt)}</text>`;
      });
    });
    return out;
  };

  /* ---------- real-world distance between two page points ---------- */
  App.realDist = (a, b) => {
    const pg = page();
    let g = null;
    walk(pg.objects, (o) => {
      if (((o.type === 'group' && (o.garment || o.figure)) || photoCm(o)) && o.visible) {
        const wb = worldBox(o.id);
        if (wb && a.x >= wb.x && a.x <= wb.x + wb.w && a.y >= wb.y && a.y <= wb.y + wb.h) g = o;
      }
    });
    if (g) {
      const inv = M.inv(worldOf(g.id));
      const la = M.apply(inv, a), lb = M.apply(inv, b);
      const cm = g.type === 'image' ? photoCm(g) : (g.garment || g.figure).cm;
      return { cm: Math.hypot(lb.x - la.x, lb.y - la.y) * cm, src: g.name.split(' — ')[0] };
    }
    if (pg.pxPerCm) return { cm: Math.hypot(b.x - a.x, b.y - a.y) / pg.pxPerCm, src: 'page scale' };
    return null;
  };

  App.placeImage = async (dataURL, at) => {
    const img = await A.loadImage(dataURL);
    const pg = page();
    const aid = 'a' + A.uid();
    S.doc.assets[aid] = dataURL;
    let w = img.naturalWidth || 400, h = img.naturalHeight || 400;
    const s = Math.min(1, (pg.width * 0.6) / w, (pg.height * 0.6) / h);
    w *= s;
    h *= s;
    const c = at || { x: pg.width / 2, y: pg.height / 2 };
    const o = A.newObj('image', { name: autoName('Image'), asset: aid, w, h, fill: { type: 'none' }, stroke: { color: 'none', width: 0, dash: 'solid' } });
    o.m = M.translate(c.x - w / 2, c.y - h / 2);
    App.add(o);
    App.commit();
    return o;
  };

  /* ---------- garment photos with a real-world scale ---------- */
  App.importPhoto = async (dataURL, name = 'Garment photo') => {
    const o = await App.placeImage(dataURL);
    o.name = 'Photo — ' + name;
    o.photo = true;
    App.startCalibration(o.id);
    App.commit();
    return o;
  };
  App.startCalibration = (id) => {
    S.calib = { id };
    S.sel = [id];
    UI.setTool('ruler');
    if (UI._calibToast) UI._calibToast.remove();
    UI._calibToast = UI.toast('Set the scale: drag along the ruler or tape measure in the photo, over a length you know (e.g. 0 to 10 cm).', 7000);
  };
  /* cm per local unit of a calibrated image */
  const photoCm = (o) => (o.type === 'image' && o.realW > 0 ? o.realW / o.w : 0);
  App.photoCm = photoCm;
  /* the scale bar has been dragged: a, b in page space, len in cm */
  App.calibrate = (id, a, b, cm, { matchPage = true } = {}) => {
    const o = obj(id), pg = page();
    if (!o || !(cm > 0)) return false;
    const inv = M.inv(worldOf(id));
    const la = M.apply(inv, a), lb = M.apply(inv, b);
    const dl = Math.hypot(lb.x - la.x, lb.y - la.y);
    if (!(dl > 0.5)) return false;
    o.realW = (cm * o.w) / dl;
    const worldPerCm = Math.hypot(b.x - a.x, b.y - a.y) / cm;
    if (!pg.pxPerCm) pg.pxPerCm = worldPerCm;
    else if (matchPage) App.matchPageScale(id);
    return true;
  };
  /* resize a calibrated photo so 1 cm in it equals 1 cm on the page (lines up with Library garments) */
  App.matchPageScale = (id) => {
    const o = obj(id), pg = page();
    if (!o || !photoCm(o) || !pg.pxPerCm) return;
    const W = worldOf(id);
    const worldPerCm = Math.hypot(W[0], W[1]) / photoCm(o);
    const f = pg.pxPerCm / worldPerCm;
    const c = M.apply(W, { x: o.w / 2, y: o.h / 2 });
    applyT(o, M.scale(f, f, c.x, c.y), o.m.slice(), parentWorld(id));
  };
  /* a vector ruler drawn at the page scale */
  App.addScaleBar = (cm = 10) => {
    const pg = page();
    const k = pg.pxPerCm || 10;
    const kids = [];
    const H = 1.2 * k;
    kids.push(A.newObj('rect', { name: 'Ruler body', x: 0, y: 0, w: cm * k, h: H, fill: { type: 'solid', color: '#f6e7a8' }, stroke: { color: '#1a1a1a', width: 1, dash: 'solid' } }));
    const nodes = [];
    let d = [];
    for (let i = 0; i <= cm * 2; i++) {
      const x = (i / 2) * k, len = i % 10 === 0 ? H * 0.6 : i % 2 === 0 ? H * 0.4 : H * 0.22;
      d.push(A.newObj('path', { name: 'Tick', nodes: [{ x, y: 0 }, { x, y: len }], closed: false, fill: { type: 'none' }, stroke: { color: '#1a1a1a', width: 0.8, dash: 'solid' } }));
    }
    void nodes;
    kids.push(A.newObj('group', { name: 'Ticks', children: d }));
    const step = cm <= 10 ? 1 : cm <= 30 ? 5 : 10;
    for (let i = 0; i <= cm; i += step) {
      const t = A.newObj('text', { name: 'Label', text: String(i), font: "-apple-system, 'Helvetica Neue', Arial, sans-serif", size: Math.max(6, H * 0.32), weight: 600, align: 'center', fill: { type: 'solid', color: '#1a1a1a' }, stroke: { color: 'none', width: 0, dash: 'solid' } });
      t.m = M.translate(i * k, H * 0.92);
      kids.push(t);
    }
    const g = A.newObj('group', { name: `Scale bar ${cm} cm`, children: kids, fill: undefined, stroke: undefined });
    g.m = M.translate(pg.width / 2 - (cm * k) / 2, pg.height - H - 30);
    App.add(g);
    App.commit();
    return g;
  };
  App.pagePoint = (e) => toPage(e);

  /* ================= pages ================= */
  App.addPage = (dup = false) => {
    const cur = page();
    const p = dup ? freshPage(cur) : App.newPage('Page ' + (S.doc.pages.length + 1), cur.width, cur.height);
    S.doc.pages.splice(S.doc.active + 1, 0, p);
    S.doc.active++;
    S.sel = [];
    App.commit();
    App.fit();
  };
  const freshPage = (p) => {
    const c = A.clone(p);
    c.id = A.uid();
    c.name = p.name + ' — colourway';
    c.objects.forEach(freshIds);
    return c;
  };
  App.goPage = (i) => {
    if (S.pen) App.finishPen();
    S.doc.active = A.clamp(i, 0, S.doc.pages.length - 1);
    S.sel = [];
    App.fit();
    UI.refresh();
  };
  App.deletePage = (i = S.doc.active) => {
    if (S.doc.pages.length < 2) return UI.toast('A collection needs at least one page.');
    S.doc.pages.splice(i, 1);
    S.doc.active = A.clamp(S.doc.active - (i <= S.doc.active ? 1 : 0), 0, S.doc.pages.length - 1);
    S.sel = [];
    App.commit();
    App.fit();
  };

  /* ================= colours in use (for colourways) ================= */
  App.usedColors = (skipLocked = false) => {
    const set = new Map();
    const list = skipLocked ? page().objects.filter((o) => !o.locked) : page().objects;
    walk(list, (o) => {
      if (o.fill && o.fill.type === 'solid') set.set(o.fill.color.toLowerCase(), 1);
      if (o.fill && o.fill.type === 'gradient') { set.set(o.fill.c1.toLowerCase(), 1); set.set(o.fill.c2.toLowerCase(), 1); }
      if (o.stroke && o.stroke.color && o.stroke.color !== 'none' && o.stroke.width > 0) set.set(o.stroke.color.toLowerCase(), 1);
    });
    return [...set.keys()];
  };
  App.replaceColor = (from, to) => {
    from = from.toLowerCase();
    walk(page().objects, (o) => {
      if (o.fill && o.fill.type === 'solid' && o.fill.color.toLowerCase() === from) o.fill.color = to;
      if (o.fill && o.fill.type === 'gradient') {
        if (o.fill.c1.toLowerCase() === from) o.fill.c1 = to;
        if (o.fill.c2.toLowerCase() === from) o.fill.c2 = to;
      }
      if (o.stroke && (o.stroke.color || '').toLowerCase() === from) o.stroke.color = to;
    });
  };
  App.usedFabrics = (pg = page()) => {
    const ids = new Set();
    walk(pg.objects, (o) => { if (o.fill && o.fill.type === 'fabric') ids.add(o.fill.fabric); });
    return S.doc.fabrics.filter((f) => ids.has(f.id));
  };

  /* ================= raster export ================= */
  App.rasterize = async (pg, scale = 2, { transparent = false, bg, dims = false } = {}) => {
    const svg = App.pageSVG(pg, { background: !transparent, dims });
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = await A.loadImage(url);
      const c = document.createElement('canvas');
      c.width = Math.round(pg.width * scale);
      c.height = Math.round(pg.height * scale);
      const ctx = c.getContext('2d');
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  App.canvasToPDF = async (canvases, pxToPt = 0.72) => {
    const pages = [];
    for (const { canvas, w, h } of canvases) {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.93));
      pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), iw: canvas.width, ih: canvas.height, pw: w * pxToPt, ph: h * pxToPt });
    }
    return Store.makePDF(pages);
  };

  /* ================= boot ================= */
  App.start = async () => {
    App.initStage();
    let loaded = false;
    try {
      const saved = await Store.kvGet('autosave');
      if (saved) {
        App.load(saved);
        loaded = true;
        S.dirty = false;
      }
    } catch (e) {
      console.warn('autosave unreadable', e);
    }
    if (!loaded) {
      S.doc = App.newDoc();
      App.resetHistory();
      App.fit();
    }
    UI.init();
    App.fit();
  };
})();
