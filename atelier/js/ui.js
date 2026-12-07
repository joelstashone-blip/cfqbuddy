/* Atelier — interface: menus, tools, panels, dialogs, keyboard. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = A.esc;
  const UI = (window.UI = {});
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform) || Store.platform === 'mac';
  const CMD = isMac ? '⌘' : 'Ctrl+';
  const SH = isMac ? '⇧' : 'Shift+';
  const ALT = isMac ? '⌥' : 'Alt+';
  let ready = false;

  /* ---------------- icons ---------------- */
  const ic = (d, extra = '') => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const ICONS = {
    select: ic('<path d="M5 3l10 6.5-4.4 1.1L8.4 15z" fill="currentColor"/>'),
    direct: ic('<path d="M5 3l10 6.5-4.4 1.1L8.4 15z"/>'),
    distress: ic('<path d="M4 16c3-1 4-4 6-6s5-3 6-6"/><path d="M6 6l1.2 1.2M10 4.5l.4 1.6M13.5 13l1.6.4M12 16.5l1.2-1.2" stroke-width="1.2"/><circle cx="10" cy="10" r="1.2" fill="currentColor"/>'),
    scissors: ic('<circle cx="5.5" cy="14.5" r="2.3"/><circle cx="14.5" cy="14.5" r="2.3"/><path d="M7.2 12.8L15 3M12.8 12.8L5 3"/>'),
    piece: ic('<path d="M3.5 5.5h13v11h-13z"/><path d="M7 9.5c1-1.4 2.3-1.4 3 0s2 1.4 3 0M7 13c1-1.4 2.3-1.4 3 0s2 1.4 3 0" stroke-width="1.1"/>'),
    reshape: ic('<circle cx="8" cy="8" r="5" stroke-dasharray="2 1.6"/><path d="M8 8l7.5 7.5M12.5 15.5h3v-3"/>'),
    pen: ic('<path d="M10 2.5l5 8-5 7-5-7z"/><circle cx="10" cy="10" r="1.3" fill="currentColor"/><path d="M10 2.5v6.2"/>'),
    brush: ic('<path d="M16.5 3.5c-2 1-6.5 5.5-7.8 7.5l1.3 1.3c2-1.3 6.5-5.8 7.5-7.8z"/><path d="M8 11.8c-2 0-3.2 1.4-3.2 3 0 1-.8 1.7-1.8 1.7 3.6 1.5 7-.3 6.4-3.3z" fill="currentColor"/>'),
    rect: ic('<rect x="3.5" y="4.5" width="13" height="11" rx="1"/>'),
    ellipse: ic('<ellipse cx="10" cy="10" rx="7" ry="5.5"/>'),
    line: ic('<path d="M4 16L16 4"/>'),
    text: ic('<path d="M4.5 5V3.5h11V5M10 3.5v13M7.5 16.5h5"/>'),
    bucket: ic('<path d="M4 9l5-5 6 6-5 5z"/><path d="M4 9h11"/><path d="M16.5 12.5s1.5 1.8 1.5 2.8a1.5 1.5 0 01-3 0c0-1 1.5-2.8 1.5-2.8z" fill="currentColor"/>'),
    eyedropper: ic('<path d="M13 3.5l3.5 3.5-2 2-3.5-3.5z" fill="currentColor"/><path d="M11.5 7l-7 7-.8 2.3 2.3-.8 7-7"/>'),
    hand: ic('<path d="M6.5 10V5.5a1.2 1.2 0 012.4 0V9M8.9 9V4a1.2 1.2 0 012.4 0v5M11.3 9V4.8a1.2 1.2 0 012.4 0V10M13.7 10V7a1.2 1.2 0 012.3 0v5c0 3-2 5-5 5h-1c-2 0-3-1-4.3-2.8L3.6 11a1.2 1.2 0 011.9-1.4L6.5 11"/>'),
    zoom: ic('<circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17M6.5 8.5h4M8.5 6.5v4"/>'),
    mirror: ic('<path d="M10 2.5v15" stroke-dasharray="2 2"/><path d="M8 5L3 15h5zM12 5l5 10h-5z"/>'),
    eye: ic('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/>'),
    eyeOff: ic('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" opacity=".35"/><path d="M3 17L17 3"/>'),
    lock: ic('<rect x="5" y="9" width="10" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 016 0V9"/>'),
    unlock: ic('<rect x="5" y="9" width="10" height="8" rx="1.5" opacity=".5"/><path d="M7 9V6.5a3 3 0 015.8-1" opacity=".5"/>'),
    group: ic('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="9" y="9" width="8" height="8" rx="1"/>'),
    trash: ic('<path d="M4 6h12M8 6V4h4v2M5.5 6l1 11h7l1-11"/>'),
    up: ic('<path d="M10 15V5M6 9l4-4 4 4"/>'),
    down: ic('<path d="M10 5v10M6 11l4 4 4-4"/>'),
    plus: ic('<path d="M10 4v12M4 10h12"/>'),
    flipH: ic('<path d="M10 3v14" stroke-dasharray="2 2"/><path d="M8 6L3 14h5zM12 6v8h5z"/>'),
    flipV: ic('<path d="M3 10h14" stroke-dasharray="2 2"/><path d="M6 8l8-5v5zM6 12h8v5z"/>'),
    rot: ic('<path d="M15.5 10a5.5 5.5 0 11-1.8-4.1"/><path d="M14.5 2.5v3.6h-3.6"/>'),
    alignL: ic('<path d="M3 3v14M6 6h9M6 10h5M6 14h8" stroke-width="2.2"/>'),
    alignHC: ic('<path d="M10 3v14" /><path d="M5 6h10M7 10h6M5.5 14h9" stroke-width="2.2"/>'),
    alignR: ic('<path d="M17 3v14M5 6h9M9 10h5M6 14h8" stroke-width="2.2"/>'),
    alignT: ic('<path d="M3 3h14M6 6v9M10 6v5M14 6v8" stroke-width="2.2"/>'),
    alignVC: ic('<path d="M3 10h14"/><path d="M6 5v10M10 7v6M14 5.5v9" stroke-width="2.2"/>'),
    alignB: ic('<path d="M3 17h14M6 5v9M10 9v5M14 6v8" stroke-width="2.2"/>'),
    distH: ic('<path d="M3 3v14M17 3v14"/><rect x="8" y="6" width="4" height="8" rx="1"/>'),
    distV: ic('<path d="M3 3h14M3 17h14"/><rect x="6" y="8" width="8" height="4" rx="1"/>'),
    swap: ic('<path d="M6 4h7a3 3 0 013 3v4M14 9l2 2 2-2M4 14h0"/>'),
    ruler: ic('<path d="M2.5 13.5l11-11 4 4-11 11z"/><path d="M6 10l1.5 1.5M8.5 7.5l1.5 1.5M11 5l1.5 1.5"/>'),
    install: ic('<path d="M10 3v9M6 8l4 4 4-4M4 15h12"/>'),
  };

  UI.BRUSHES = {
    pencil: { label: 'Pencil', size: 1.5, opacity: 0.9, smoothing: 1.5 },
    ink: { label: 'Ink pen', size: 3, opacity: 1, smoothing: 3 },
    fineliner: { label: 'Fineliner', size: 1, opacity: 1, smoothing: 2 },
    marker: { label: 'Marker', size: 14, opacity: 0.45, smoothing: 3, blend: 'multiply' },
    wash: { label: 'Watercolour wash', size: 34, opacity: 0.22, smoothing: 4, blend: 'multiply', fx: { blur: 2.5 } },
    blob: { label: 'Fill blob', size: 2, opacity: 1, smoothing: 2.5, fill: true },
  };

  const TOOLS = [
    ['select', 'Selection', 'V'],
    ['direct', 'Direct selection (edit points)', 'A'],
    ['reshape', 'Reshape garment — drag to pull its shape', 'W'],
    ['scissors', 'Cut away — draw around the part of a garment to remove', 'C'],
    ['piece', 'Material piece — draw a piece of lace, leather or any material onto a garment', 'F'],
    ['distress', 'Distress — fade, sand, bleach, rip and fray garments', 'D'],
    ['pen', 'Pen', 'P'],
    ['brush', 'Brush', 'B'],
    ['rect', 'Rectangle', 'R'],
    ['ellipse', 'Ellipse', 'E'],
    ['line', 'Line', 'L'],
    ['text', 'Type', 'T'],
    ['bucket', 'Fill bucket — paint colour or fabric', 'K'],
    ['eyedropper', 'Eyedropper', 'I'],
    ['ruler', 'Measuring tape', 'U'],
    ['hand', 'Hand', 'H'],
    ['zoom', 'Zoom', 'Z'],
  ];
  const HINTS = {
    select: 'Click to select · Shift-click to add · Alt-drag duplicates · drag corners to scale (Shift keeps proportions) · round handle rotates',
    direct: 'Drag points and handles · double-click a point to switch smooth/corner · double-click the outline to add a point · Alt-click a point to delete it',
    distress: 'Paint on a garment to fade, sand, bleach or dirty it · click to stamp whiskers, a rip or a hole (drag to stamp several) · drag along a hem to fray it · whole-garment washes are in the panel',
    piece: 'Draw around a part of a garment to add a piece of material there: lace on a sleeve, a leather yoke, a sheer insert · pick the material, colour and how it is set in above · or draw any shape over a garment, select both and use Add to garment as material',
    scissors: 'Draw around the part of a garment to cut it away: a neckline, a cut-out, a crop, one shoulder, a slit · or select a garment and a shape and use Cut shape out of garment',
    reshape: 'Drag on a garment to pull its shape: out to widen or flare, in to nip, down to lengthen · [ and ] change the brush · the change follows the garment into every size',
    pen: 'Click for corners · drag for curves · click the first point to close · Enter to finish · Esc cancels',
    brush: 'Draw freehand · [ and ] change size · with Symmetry on, every stroke is mirrored',
    rect: 'Drag to draw · Shift for a square · Alt draws from the centre · click for 120×120',
    ellipse: 'Drag to draw · Shift for a circle · Alt draws from the centre',
    line: 'Drag to draw · Shift snaps to 45°',
    text: 'Click to type · click existing text to edit · Esc to finish',
    bucket: 'Click any shape to fill it with the current fill — pick a colour or a fabric first',
    eyedropper: 'Click a shape to copy its fill and stroke · with something selected, the selection takes the style',
    ruler: 'Drag to measure in real centimetres or inches — over a garment, croquis or scaled photo it uses that piece’s true scale · Shift snaps to 45°',
    hand: 'Drag to move around · hold Space with any tool',
    zoom: 'Click to zoom in · Alt-click to zoom out · pinch or ⌘-scroll anywhere',
  };

  const FONTS = [
    ["'Didot', 'Bodoni 72', Georgia, serif", 'Didot'],
    ["'Bodoni 72', 'Bodoni MT', Didot, serif", 'Bodoni 72'],
    ["'Baskerville', 'Libre Baskerville', Georgia, serif", 'Baskerville'],
    ["Georgia, serif", 'Georgia'],
    ["'Times New Roman', Times, serif", 'Times'],
    ["'Helvetica Neue', Helvetica, Arial, sans-serif", 'Helvetica Neue'],
    ["'Avenir Next', Avenir, 'Segoe UI', sans-serif", 'Avenir Next'],
    ["Futura, 'Century Gothic', sans-serif", 'Futura'],
    ["'Gill Sans', 'Gill Sans MT', sans-serif", 'Gill Sans'],
    ["Optima, Candara, sans-serif", 'Optima'],
    ["Copperplate, 'Copperplate Gothic Light', serif", 'Copperplate'],
    ["'Snell Roundhand', 'Brush Script MT', cursive", 'Snell Roundhand'],
    ["'Marker Felt', 'Comic Sans MS', cursive", 'Marker Felt'],
    ["'American Typewriter', 'Courier New', monospace", 'American Typewriter'],
    ["'Courier New', monospace", 'Courier New'],
  ];
  const PAGE_SIZES = [
    ['Letter portrait', 850, 1100],
    ['Letter landscape', 1100, 850],
    ['A4 portrait', 827, 1169],
    ['A4 landscape', 1169, 827],
    ['Tabloid / A3 landscape', 1654, 1169],
    ['Square post', 1080, 1080],
    ['Portrait post', 1080, 1350],
    ['Lookbook spread', 1600, 1000],
    ['Mood board', 1600, 1200],
  ];
  const PALETTES = {
    'Spring / Summer': ['#f6c9d3', '#f29b38', '#e8c547', '#9cc3e4', '#7aa37a', '#fff6ef', '#e88aa8', '#4a78b5'],
    'Autumn / Winter': ['#6b4a32', '#8c2752', '#2f5d50', '#b08d68', '#26385e', '#5c5f66', '#d9cbb6', '#1a1a1a'],
    Neutrals: ['#ffffff', '#f4efe6', '#e7dccd', '#d9cbb6', '#b9ab98', '#8d8172', '#5c5348', '#1a1a1a'],
    Denim: ['#1d2a44', '#26385e', '#3c5687', '#5a78a8', '#8aa2c8', '#c9d4ea', '#e9eef7', '#b0743c'],
    Pastels: ['#fbe3e8', '#fde9d2', '#fbf6d3', '#ddf2e3', '#d6ecf7', '#e3dcf5', '#f3dcf0', '#ffffff'],
    Streetwear: ['#111111', '#f2f2f2', '#ff5a1f', '#c8ff2e', '#3047ff', '#8a8f98', '#ffcc00', '#7a1f2b'],
    Earth: ['#3d2b1f', '#6f4e37', '#a0522d', '#c19a6b', '#d8c3a5', '#556b2f', '#8f9779', '#e9dfcf'],
  };

  /* ---------------- menus ---------------- */
  const MENUS = [
    ['File', [
      ['New collection…', 'new', CMD + 'N'],
      ['Open…', 'open', CMD + 'O'],
      ['Save', 'save', CMD + 'S'],
      ['Save as…', 'saveAs', SH + CMD + 'S'],
      '-',
      ['Place image…', 'place', SH + CMD + 'P'],
      ['Import garment photo (to scale)…', 'importPhoto', ''],
      ['Add ruler scale bar', 'scaleBar', ''],
      '-',
      ['Custom figure from measurements…', 'figure', ''],
      ['Switch 2D / 3D', 'fitting', SH + CMD + 'F'],
      ['Export…', 'export', CMD + 'E'],
      ['Tech pack…', 'techpack', SH + CMD + 'T'],
      ['Sewing pattern…', 'sewingPattern', ''],
    ]],
    ['Edit', [
      ['Undo', 'undo', CMD + 'Z'],
      ['Redo', 'redo', SH + CMD + 'Z'],
      '-',
      ['Cut', 'cut', CMD + 'X'],
      ['Copy', 'copy', CMD + 'C'],
      ['Paste', 'paste', CMD + 'V'],
      ['Duplicate', 'duplicate', CMD + 'D'],
      ['Delete', 'delete', '⌫'],
      '-',
      ['Select all', 'selectAll', CMD + 'A'],
      ['Deselect', 'deselect', SH + CMD + 'A'],
    ]],
    ['Object', [
      ['Group', 'group', CMD + 'G'],
      ['Ungroup', 'ungroup', SH + CMD + 'G'],
      '-',
      ['Bring to front', 'front', SH + CMD + ']'],
      ['Bring forward', 'forward', CMD + ']'],
      ['Send backward', 'backward', CMD + '['],
      ['Send to back', 'back', SH + CMD + '['],
      '-',
      ['Flip horizontal', 'flipH', SH + 'H'],
      ['Flip vertical', 'flipV', SH + 'V'],
      ['Rotate 90°', 'rot90', ''],
      ['Convert to editable path', 'toPath', ''],
      '-',
      ['Make into garment…', 'makeGarment', ''],
      ['Cut shape out of garment', 'cutShape', ''],
      ['Add shape to garment as material', 'pieceShape', ''],
      '-',
      ['Lock', 'lock', CMD + '2'],
      ['Unlock all', 'unlockAll', ALT + CMD + '2'],
      ['Hide', 'hide', CMD + '3'],
      ['Show all', 'showAll', ALT + CMD + '3'],
    ]],
    ['Page', [
      ['New page', 'addPage', ''],
      ['Duplicate page as colourway', 'dupPage', ''],
      ['Delete page', 'delPage', ''],
      '-',
      ['Previous page', 'prevPage', ALT + '←'],
      ['Next page', 'nextPage', ALT + '→'],
    ]],
    ['View', [
      ['Zoom in', 'zoomIn', CMD + '+'],
      ['Zoom out', 'zoomOut', CMD + '−'],
      ['Fit page', 'fit', CMD + '0'],
      ['Actual size', 'actual', CMD + '1'],
      '-',
      ['Show grid', 'grid', CMD + "'", () => S.grid],
      ['Snap to grid', 'snap', SH + CMD + "'", () => S.snap],
      ['Symmetry drawing', 'symmetry', 'M', () => S.symmetry],
      ['Show measurements', 'dims', SH + 'M', () => S.showDims],
      ['Inches', 'units', '', () => S.doc.units === 'in'],
    ]],
    ['Help', [
      ['Atelier tutorial', 'tutorial', ''],
      ['Keyboard shortcuts', 'shortcuts', '?'],
      ['Quick start', 'welcome', ''],
    ]],
  ];

  UI.cmd = (c) => {
    const C = {
      new: newDialog,
      open: openFile,
      save: () => save(false),
      saveAs: () => save(true),
      place: placeImageDialog,
      importPhoto: importPhotoDialog,
      fitting: () => Fitting.open(),
      figure: () => Fitting.figureDialog(),
      scaleBar: scaleBarDialog,
      export: exportDialog,
      techpack: () => TechPack.open(),
      sewingPattern: () => {
        const g = App.selObjs().map((o) => App.garmentOf(o.id)).find(Boolean) || App.page().objects.find((o) => o.garment);
        if (!g) return UI.toast('Select a garment first, or add one from the Library.');
        Pattern.dialog(g);
      },
      undo: App.undo,
      redo: App.redo,
      cut: () => App.cut(),
      copy: () => App.copy() && UI.toast('Copied'),
      paste: () => App.paste(),
      duplicate: () => App.duplicate(),
      delete: App.deleteSel,
      selectAll: App.selectAll,
      deselect: App.deselect,
      group: App.group,
      ungroup: App.ungroup,
      front: () => App.arrange('front'),
      forward: () => App.arrange('forward'),
      backward: () => App.arrange('backward'),
      back: () => App.arrange('back'),
      flipH: () => App.flip('h'),
      flipV: () => App.flip('v'),
      rot90: () => App.rotateBy(90),
      toPath: App.toPath,
      lock: () => App.setFlag('locked', true),
      unlockAll: App.unlockAll,
      hide: () => App.setFlag('visible', false),
      showAll: App.showAll,
      addPage: () => App.addPage(false),
      dupPage: () => App.addPage(true),
      delPage: () => App.deletePage(),
      prevPage: () => App.goPage(S.doc.active - 1),
      nextPage: () => App.goPage(S.doc.active + 1),
      zoomIn: () => App.zoomAt(1.25),
      zoomOut: () => App.zoomAt(0.8),
      fit: App.fit,
      actual: () => App.setZoom(1),
      grid: () => { S.grid = !S.grid; App.render(); buildOptions(); },
      snap: () => { S.snap = !S.snap; buildOptions(); UI.toast(S.snap ? 'Snap to grid on' : 'Snap to grid off'); },
      dims: () => { S.showDims = !S.showDims; App.render(); buildOptions(); },
      units: () => { S.doc.units = S.doc.units === 'in' ? 'cm' : 'in'; App.commit(); buildOptions(); },
      makeGarment: () => Freeform.dialog(),
      tutorial: () => UI.modal('Atelier tutorial', '<iframe class="tutorial" src="tutorial.html" title="Atelier tutorial"></iframe>', [{ label: 'Close', primary: true }], 'xl tut'),
      scissorsTool: () => UI.setTool('scissors'),
      distressTool: () => UI.setTool('distress'),
      reshapeTool: () => UI.setTool('reshape'),
      clearWear: () => {
        const gs = [...new Set(App.selObjs().map((o) => App.garmentOf(o.id)).filter(Boolean))];
        let n = 0;
        for (const g of gs) if (App.clearWear(g)) n++;
        if (n) { App.commit(); UI.toast('Distressing removed.'); }
      },
      clearCuts: () => {
        const gs = [...new Set(App.selObjs().map((o) => App.garmentOf(o.id)).filter(Boolean))];
        let n = 0;
        for (const g of gs) if (App.clearCuts(g)) n++;
        if (n) { App.commit(); UI.toast('Cut-outs removed: the garment is whole again.'); }
        buildOptions();
      },
      cutShape: () => {
        const sel = App.selObjs();
        const gs = [...new Set(sel.map((o) => App.garmentOf(o.id)).filter(Boolean))];
        const shapes = sel.filter((o) => !App.garmentOf(o.id) && ['path', 'ellipse', 'rect'].includes(o.type));
        if (!shapes.length) return UI.toast('Select a garment and one or more shapes drawn over it (Shift-click to add).');
        let n = 0;
        for (const sh of shapes) {
          const pts = Freeform.worldPolygon(sh);
          const g = gs.length === 1 ? gs[0] : App.garmentUnder(pts);
          if (g && App.cutGarment(g, pts, S.cutOpt.sym)) { n++; const pg = App.page(); pg.objects = pg.objects.filter((o) => o.id !== sh.id); }
        }
        if (!n) return UI.toast('Those shapes do not overlap a garment.');
        S.sel = gs.length ? [gs[0].id] : [];
        App.commit();
        UI.toast(`Cut ${n} shape${n > 1 ? 's' : ''} out of the garment${S.cutOpt.sym ? ', mirrored' : ''}.`);
      },
      pieceTool: () => UI.setTool('piece'),
      pieceShape: () => {
        const sel = App.selObjs();
        const gs = [...new Set(sel.map((o) => App.garmentOf(o.id)).filter(Boolean))];
        const shapes = sel.filter((o) => !App.garmentOf(o.id) && ['path', 'ellipse', 'rect'].includes(o.type));
        if (!shapes.length) return UI.toast('Select a garment and one or more shapes drawn over it (Shift-click to add).');
        let n = 0;
        for (const sh of shapes) {
          const pts = Freeform.worldPolygon(sh);
          const g = gs.length === 1 ? gs[0] : App.garmentUnder(pts);
          // the shape keeps its own fill (choose its material first), or gets the piece tool's material
          const own = sh.fill && sh.fill.type && sh.fill.type !== 'none';
          if (g && App.addPiece(g, pts, own ? { fill: sh.fill, stroke: sh.stroke } : null)) { n++; const pg = App.page(); pg.objects = pg.objects.filter((o) => o.id !== sh.id); }
        }
        if (!n) return UI.toast('Those shapes do not overlap a garment.');
        S.sel = gs.length ? [gs[0].id] : [];
        App.commit();
        UI.toast(`Added ${n} material piece${n > 1 ? 's' : ''} to the garment. Change them under Material pieces in the panel.`);
      },
      clearReshape: () => {
        const gs = [...new Set(App.selObjs().map((o) => App.garmentOf(o.id)).filter(Boolean))];
        let n = 0;
        for (const g of gs) if (App.clearReshape(g)) n++;
        if (n) { App.commit(); UI.toast('Reshaping cleared — back to the template shape (measurements kept).'); }
        buildOptions();
      },
      symmetry: () => { S.symmetry = !S.symmetry; App.render(); buildOptions(); buildToolbar(); UI.toast(S.symmetry ? 'Symmetry on — drawing is mirrored across the page centre' : 'Symmetry off'); },
      shortcuts: shortcutsDialog,
      welcome: welcomeDialog,
    };
    if (C[c]) C[c]();
  };

  function buildMenus() {
    const nav = $('#menus');
    nav.innerHTML = MENUS.map(
      ([label], i) => `<div class="menu" data-i="${i}"><button class="menu-btn">${label}</button><div class="menu-drop"></div></div>`
    ).join('');
    let open = null;
    const fill = (m) => {
      const i = +m.dataset.i;
      m.querySelector('.menu-drop').innerHTML = MENUS[i][1]
        .map((it) =>
          it === '-'
            ? '<hr>'
            : `<button data-cmd="${it[1]}"><span class="chk">${it[3] && it[3]() ? '✓' : ''}</span><span>${it[0]}</span><kbd>${it[2] || ''}</kbd></button>`
        )
        .join('');
    };
    const close = () => {
      if (open) open.classList.remove('open');
      open = null;
    };
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('menu-btn')) {
        const m = b.parentElement;
        if (open === m) return close();
        close();
        fill(m);
        m.classList.add('open');
        open = m;
        return;
      }
      if (b.dataset.cmd) {
        close();
        UI.cmd(b.dataset.cmd);
      }
    });
    nav.addEventListener('mouseover', (e) => {
      const m = e.target.closest('.menu');
      if (open && m && m !== open) {
        close();
        fill(m);
        m.classList.add('open');
        open = m;
      }
    });
    document.addEventListener('pointerdown', (e) => {
      if (open && !e.target.closest('#menus')) close();
    });
  }

  /* ---------------- toolbar ---------------- */
  function buildToolbar() {
    const tb = $('#toolbar');
    const st = currentStyle();
    const fillCss = paintCss(st.fill);
    const strokeCol = st.stroke && st.stroke.color !== 'none' && st.stroke.width > 0 ? st.stroke.color : null;
    tb.innerHTML =
      TOOLS.map(([id, name, key]) => `<button class="tool${S.tool === id ? ' on' : ''}" data-tool="${id}" title="${name} (${key})" aria-label="${name}">${ICONS[id]}</button>`).join('') +
      `<div class="tb-sep"></div><button class="tool${S.symmetry ? ' on accent' : ''}" data-cmd="symmetry" title="Symmetry drawing (M)" aria-label="Symmetry">${ICONS.mirror}</button>` +
      `<div class="fs-widget" title="Fill and stroke — click to choose which one the swatches change">
        <button class="fs-stroke${S.target === 'stroke' ? ' on' : ''}" data-target="stroke" style="--c:${strokeCol || 'transparent'}" aria-label="Stroke">${strokeCol ? '' : '<i class="none"></i>'}</button>
        <button class="fs-fill${S.target === 'fill' ? ' on' : ''}" data-target="fill" style="background:${fillCss}" aria-label="Fill">${st.fill.type === 'none' ? '<i class="none"></i>' : ''}</button>
        <button class="fs-swap" data-fs="swap" title="Swap fill and stroke">⇄</button>
        <button class="fs-none" data-fs="none" title="None">⦸</button>
      </div>`;
  }
  const paintCss = (f) => {
    if (!f || f.type === 'none') return '#fff';
    if (f.type === 'solid') return f.color;
    if (f.type === 'gradient') return `linear-gradient(${(f.angle || 0) + 90}deg, ${f.c1}, ${f.c2})`;
    if (f.type === 'fabric') {
      const fab = S.doc.fabrics.find((x) => x.id === f.fabric);
      return fab ? `url("data:image/svg+xml;utf8,${encodeURIComponent(Fabrics.swatchSVG(fab, S.doc.assets, 40))}") center/cover` : '#ccc';
    }
    return '#fff';
  };
  /* style shown in the widget: the first selected object's, else the defaults */
  const currentStyle = () => {
    const o = firstLeaf(App.selObjs()[0]);
    if (o && o.type !== 'image') return { fill: o.fill || { type: 'none' }, stroke: o.stroke || {} };
    return S.style;
  };
  const firstLeaf = (o) => {
    while (o && o.type === 'group') o = o.children.find((c) => c.fill && c.fill.type !== 'none') || o.children[0];
    return o;
  };

  UI.setTool = (t) => {
    if (S.pen && t !== 'pen') App.finishPen();
    if (t !== 'ruler') S.calib = null;
    S.tool = t;
    S.nodeSel = -1;
    S.hover = null;
    const b = UI.BRUSHES[S.brush.preset];
    document.body.dataset.tool = t;
    buildToolbar();
    buildOptions();
    UI.status();
    App.render();
  };

  /* paint the active target with a colour, on the selection and as the default */
  UI.applyColor = (hex, commit = true) => {
    const sel = App.selObjs();
    if (S.target === 'fill') {
      const f = { type: 'solid', color: hex };
      sel.forEach((o) => (o.type === 'group' ? App.applyFill(o, f) : App.applyPaint(o, 'fill', f)));
      S.style.fill = f;
    } else {
      sel.forEach((o) => App.applyPaint(o, 'stroke', hex));
      S.style.stroke = { ...S.style.stroke, color: hex, width: S.style.stroke.width || 2 };
    }
    if (sel.length && commit) App.commit();
    else {
      App.render();
      buildToolbar();
    }
  };
  UI.applyFabric = (fid) => {
    const f = { type: 'fabric', fabric: fid };
    const sel = App.selObjs();
    sel.forEach((o) => (o.type === 'group' ? App.applyFill(o, f) : App.applyPaint(o, 'fill', f)));
    S.style.fill = f;
    S.target = 'fill';
    if (sel.length) App.commit();
    else {
      buildToolbar();
      UI.toast('Fabric loaded — click shapes with the Fill bucket (K) to apply it');
      UI.setTool('bucket');
    }
  };

  /* ---------------- options bar ---------------- */
  function buildOptions() {
    const ob = $('#optionsbar');
    const t = S.tool;
    let h = `<span class="ob-title">${(TOOLS.find((x) => x[0] === t) || [0, ''])[1].split(' —')[0]}</span>`;
    if (t === 'brush') {
      h += `<div class="seg">${Object.entries(UI.BRUSHES).map(([k, b]) => `<button data-brush="${k}" class="${S.brush.preset === k ? 'on' : ''}">${b.label}</button>`).join('')}</div>`;
      h += `<label>Size <input type="range" min="0.5" max="80" step="0.5" value="${S.brush.size}" data-b="size"><output>${S.brush.size}</output></label>`;
      h += `<label>Smooth <input type="range" min="0.5" max="10" step="0.5" value="${S.brush.smoothing}" data-b="smoothing"></label>`;
      h += `<label>Opacity <input type="range" min="0.05" max="1" step="0.05" value="${S.brush.opacity}" data-b="opacity"></label>`;
      h += `<label class="chk"><input type="checkbox" data-b="fill" ${S.brush.fill ? 'checked' : ''}> Fill closed shapes</label>`;
    } else if (t === 'reshape') {
      h += `<label>Brush <input type="range" min="2" max="30" step="0.5" value="${S.reshape.r}" data-rs="r"><output>${Templates.fmt(S.reshape.r, S.doc.units)}</output></label>`;
      h += `<label class="chk" title="Mirror every pull across the centre front, so both sides stay the same"><input type="checkbox" data-rs="sym" ${S.reshape.sym ? 'checked' : ''}> Mirror both sides</label>`;
      const g = App.selObjs().map((o) => App.garmentOf(o.id)).find(Boolean);
      if (g && g.garment.warp && g.garment.warp.length) h += `<button class="mini" data-cmd="clearReshape">Clear reshaping</button>`;
    } else if (t === 'distress') {
      const o = S.wearOpt;
      h += `<div class="seg">${Distress.KINDS.map(([k, n, , tip]) => `<button data-wk="${k}" class="${o.kind === k ? 'on' : ''}" title="${esc(tip)}">${n}</button>`).join('')}</div>`;
      h += `<label>Size <input type="range" min="0.5" max="20" step="0.5" value="${App.wearSize(o.kind)}" data-wo="size"><output>${Templates.fmt(App.wearSize(o.kind), S.doc.units)}</output></label>`;
      h += `<label>Strength <input type="range" min="0.1" max="1" step="0.05" value="${o.s}" data-wo="s"></label>`;
      h += `<label class="chk" title="Repeat on the other side"><input type="checkbox" data-wo="sym" ${o.sym ? 'checked' : ''}> Mirror</label>`;
    } else if (t === 'piece') {
      const o = S.pieceOpt, cats = [...new Set(Fabrics.materials.map((x) => x.cat))];
      h += `<select data-po="mat" title="Material">${cats.map((c) => `<optgroup label="${c}">${Fabrics.materials.filter((x) => x.cat === c).map((x) => `<option value="${x.id}" ${x.id === o.mat ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
      h += `<input type="color" data-po="color" value="${o.color}" title="Colour">`;
      h += `<div class="seg"><button data-pomode="over" class="${o.mode !== 'insert' ? 'on' : ''}" title="Sits on top of the cloth, like an appliqué or overlay">On top</button><button data-pomode="insert" class="${o.mode === 'insert' ? 'on' : ''}" title="Replaces the cloth under it, like a lace or mesh insert: sheer materials show through">Set in</button></div>`;
      h += `<label class="chk" title="Put it on both the front and the back, for example all round a sleeve"><input type="checkbox" data-po="both" ${o.both ? 'checked' : ''}> Front and back</label>`;
      h += `<label class="chk" title="Repeat it on the other side (the other sleeve)"><input type="checkbox" data-po="sym" ${o.sym ? 'checked' : ''}> Mirror</label>`;
    } else if (t === 'scissors') {
      h += `<label class="chk" title="Mirror every cut across the centre front"><input type="checkbox" data-cs="sym" ${S.cutOpt.sym ? 'checked' : ''}> Mirror both sides</label>`;
      const g = App.selObjs().map((o) => App.garmentOf(o.id)).find(Boolean);
      if (g && g.garment.cuts && g.garment.cuts.length) h += `<button class="mini" data-cmd="clearCuts">Remove cut-outs (${g.garment.cuts.length})</button>`;
    } else if (t === 'text') {
      h += `<select data-ts="font">${FONTS.map(([v, n]) => `<option value="${esc(v)}" ${v === S.textStyle.font ? 'selected' : ''} style="font-family:${esc(v)}">${n}</option>`).join('')}</select>`;
      h += `<label>Size <input type="number" min="4" max="600" value="${S.textStyle.size}" data-ts="size"></label>`;
      h += `<select data-ts="weight">${[300, 400, 500, 600, 700, 800].map((w) => `<option ${+S.textStyle.weight === w ? 'selected' : ''}>${w}</option>`).join('')}</select>`;
    } else if (['rect', 'ellipse', 'line', 'pen'].includes(t)) {
      h += `<label>Stroke <input type="number" min="0" max="100" step="0.5" value="${S.style.stroke.width}" data-st="width"></label>`;
      h += `<select data-st="dash">${dashOptions(S.style.stroke.dash)}</select>`;
    }
    h += `<span class="hint">${HINTS[t] || ''}</span><span class="grow"></span>`;
    h += `<button class="pill${S.showDims ? ' on accent' : ''}" data-cmd="dims" title="Show real measurements on garments (${SH}M)">Measurements</button>`;
    h += `<div class="seg units" title="Units"><button data-units="cm" class="${S.doc.units !== 'in' ? 'on' : ''}">cm</button><button data-units="in" class="${S.doc.units === 'in' ? 'on' : ''}">in</button></div>`;
    h += `<button class="pill${S.grid ? ' on' : ''}" data-cmd="grid" title="Grid (${CMD}')">Grid</button>`;
    h += `<button class="pill${S.snap ? ' on' : ''}" data-cmd="snap" title="Snap to grid">Snap</button>`;
    h += `<button class="pill${S.symmetry ? ' on accent' : ''}" data-cmd="symmetry" title="Symmetry (M)">Symmetry</button>`;
    ob.innerHTML = h;
  }
  const dashOptions = (cur) =>
    Stitches.GROUPS.map((g) => `<optgroup label="${g}">${Stitches.list.filter((x) => x[2] === g).map(([v, n]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${n}</option>`).join('')}</optgroup>`).join('');

  function bindOptions() {
    const ob = $('#optionsbar');
    ob.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.brush) {
        const p = UI.BRUSHES[b.dataset.brush];
        Object.assign(S.brush, { preset: b.dataset.brush, size: p.size, opacity: p.opacity, smoothing: p.smoothing, fill: !!p.fill });
        buildOptions();
      }
      if (b.dataset.cmd) UI.cmd(b.dataset.cmd);
      if (b.dataset.wk) { S.wearOpt.kind = b.dataset.wk; buildOptions(); App.renderOverlay(); }
      if (b.dataset.pomode) { S.pieceOpt.mode = b.dataset.pomode; buildOptions(); }
      if (b.dataset.units) { S.doc.units = b.dataset.units; App.commit(); buildOptions(); }
    });
    ob.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.b) {
        S.brush[el.dataset.b] = el.type === 'checkbox' ? el.checked : +el.value;
        const out = el.parentElement.querySelector('output');
        if (out) out.textContent = el.value;
      }
      if (el.dataset.cs) S.cutOpt[el.dataset.cs] = el.checked;
      if (el.dataset.po) S.pieceOpt[el.dataset.po] = el.type === 'checkbox' ? el.checked : el.value;
      if (el.dataset.wo) {
        const k = el.dataset.wo;
        if (k === 'sym') S.wearOpt.sym = el.checked;
        else if (k === 's') S.wearOpt.s = +el.value;
        else { S.wearOpt.sizes[S.wearOpt.kind] = +el.value; const out = el.parentElement.querySelector('output'); if (out) out.textContent = Templates.fmt(+el.value, S.doc.units); App.renderOverlay(); }
      }
      if (el.dataset.rs) {
        S.reshape[el.dataset.rs] = el.type === 'checkbox' ? el.checked : +el.value;
        const out = el.parentElement.querySelector('output');
        if (out) out.textContent = Templates.fmt(+el.value, S.doc.units);
        App.renderOverlay();
      }
      if (el.dataset.ts) S.textStyle[el.dataset.ts] = el.dataset.ts === 'font' ? el.value : +el.value;
      if (el.dataset.st) S.style.stroke[el.dataset.st] = el.dataset.st === 'width' ? +el.value : el.value;
    });
  }

  /* ---------------- panels ---------------- */
  const panelState = { bottom: 'layers', fabric: null, collapsed: new Set(), palette: 'Spring / Summer', harmony: 'analogous' };

  UI.refresh = () => {
    if (!ready) return;
    buildToolbar();
    buildProps();
    buildBottom();
    buildPages();
    $('#docName').value = S.doc.name;
    document.title = `${S.doc.name}${S.dirty ? ' •' : ''} — Atelier`;
  };

  const num = (v) => A.round(v, 1);
  function propsSection(title, body) {
    return `<section class="ps"><h4>${title}</h4>${body}</section>`;
  }
  function fillEditor(f, prefix = 'fill') {
    f = f || { type: 'none' };
    const types = [['none', 'None'], ['solid', 'Colour'], ['fabric', 'Fabric'], ['gradient', 'Gradient']];
    let h = `<div class="seg full">${types.map(([v, n]) => `<button data-filltype="${v}" class="${f.type === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (f.type === 'solid') h += `<div class="row"><input type="color" data-p="fill.color" value="${f.color}"><input class="hex" data-p="fill.color" value="${f.color}" spellcheck="false"></div>`;
    if (f.type === 'fabric')
      h += `<div class="row"><select data-p="fill.fabric">${S.doc.fabrics.map((x) => `<option value="${x.id}" ${x.id === f.fabric ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><button class="mini" data-action="editFabric" data-id="${f.fabric}">Edit</button></div>`;
    if (f.type === 'gradient')
      h += `<div class="row"><input type="color" data-p="fill.c1" value="${f.c1}"><input type="color" data-p="fill.c2" value="${f.c2}"><label>Angle <input type="number" data-p="fill.angle" value="${f.angle || 0}" step="15"></label></div>`;
    return h;
  }

  /* ---------- garment measurements ---------- */
  function garmentSection(g) {
    const G = g.garment, u = S.doc.units || 'cm';
    const t = Templates.get(G.tpl);
    const ms = App.measure(g);
    const b = Templates.bounds(g.children);
    const rows = ms
      .map((m, i) => `<label class="pom${m.param ? '' : ' ro'}" title="${esc(m.label)}${m.param ? '' : ' (follows the other measurements)'}"><span>${esc(m.label)}</span><input type="number" step="${u === 'in' ? 0.25 : 0.5}" min="0" data-pom="${i}" value="${Templates.toUnits(m.value, u)}" ${m.param ? '' : 'readonly'}><em>${u}</em></label>`)
      .join('');
    return propsSection(
      'Garment & measurements',
      `<p class="muted gname">${G.drawn ? `Your own design · cut on the ${esc(t ? t.name.toLowerCase() : G.tpl)} pattern` : `${esc(t ? t.name : G.tpl)} · ${esc(t ? t.cat : '')}`}${G.warp && G.warp.length ? ' · reshaped' : ''}${G.cuts && G.cuts.length ? ` · ${G.cuts.length} cut-out${G.cuts.length > 1 ? 's' : ''}` : ''}</p>${G.cuts && G.cuts.length ? '<p class="muted">Measurements are of the pattern before cutting.</p>' : ''}
      <div class="seg full">${Templates.FITS.map(([k, n]) => `<button data-gfit="${k}" class="${G.fit === k ? 'on' : ''}" title="${n}">${n.replace('swear', '')}</button>`).join('')}</div>
      <div class="row"><label>Size <select data-gsize>${Templates.SIZES.map((z) => `<option ${z === G.size ? 'selected' : ''}>${z}</option>`).join('')}</select></label>
        <div class="seg units">${['cm', 'in'].map((k) => `<button data-units="${k}" class="${u === k ? 'on' : ''}">${k}</button>`).join('')}</div></div>
      <div class="poms">${rows || '<p class="muted">Measurements are unavailable because the outline was edited by hand. Press Reset to rebuild it.</p>'}</div>
      <p class="muted realsize">Real size: ${Templates.fmt(b.w * G.cm, u)} wide × ${Templates.fmt(b.h * G.cm, u)} long</p>
      <div class="row wrap"><label class="chk"><input type="checkbox" data-showdims ${S.showDims ? 'checked' : ''}> Show on canvas</label>
        <label class="chk" title="Draw the back of the garment next to the front. It follows every change to the front, and the 3D view uses it for the garment's back."><input type="checkbox" data-gback ${G.back ? 'checked' : ''}> Back view</label>
        <button class="mini accent" data-action="g3d">View in 3D</button><button class="mini" data-action="gReset" title="Back to the standard ${esc(G.size)} measurements">Reset</button><button class="mini" data-action="gChart">Size chart</button><button class="mini" data-cmd="sewingPattern" title="The garment as sewing pattern pieces, printed at real size">Sewing pattern</button>${G.cuts && G.cuts.length ? `<button class="mini" data-cmd="clearCuts" title="Put back everything that was cut away">Remove cut-outs (${G.cuts.length})</button>` : `<button class="mini" data-cmd="scissorsTool" title="Cut parts of the garment away (C)">Cut away</button>`}${G.warp && G.warp.length ? `<button class="mini" data-action="gUnwarp" title="Remove the free-form reshaping, keep the measurements">Clear reshaping</button>` : `<button class="mini" data-action="gWarp" title="Pull the garment's shape by hand (W)">Reshape</button>`}</div>`
    ) + buttonsSection(g) + piecesSection(g) + stitchSection(g) + washSection(g);
  }
  /* the garment's buttons: type, finish, size, colour, thread, how many */
  function buttonsSection(g) {
    const G = g.garment, B = G.buttons || {};
    const btns = Templates.buttonsOf(g.children);
    if (!btns.length && !G.buttons) return '';
    const cols = Templates.buttonColumns(g.children);
    const main = cols[0] ? cols[0][0] : btns[0];
    const size = B.size || Math.round(Math.min(main.rx, main.ry) * G.cm * 20 * (B.type === 'toggle' ? 1 / 0.6 : 1)) || 14;
    const count = B.count || (cols[0] ? cols[0].length : 0);
    const opt = (list, cur) => list.map(([v, n]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${n}</option>`).join('');
    return propsSection(
      'Buttons',
      `<div class="btngrid">
        <label>Type <select data-gb="type">${opt(Templates.BUTTON_TYPES, B.type || 'four')}</select></label>
        <label>Finish <select data-gb="finish">${opt(Templates.BUTTON_FINISHES, B.finish || 'plastic')}</select></label>
        <label>Size (mm) <span class="numstep"><button class="mini" data-gbstep="size:-1" title="Smaller">−</button><input type="number" min="6" max="40" step="1" data-gb="size" value="${size}"><button class="mini" data-gbstep="size:1" title="Bigger">+</button></span></label>
        ${cols.length ? `<label>How many <span class="numstep"><button class="mini" data-gbstep="count:-1" title="Fewer">−</button><input type="number" min="1" max="20" step="1" data-gb="count" value="${count}"><button class="mini" data-gbstep="count:1" title="More">+</button></span>${cols.length > 1 ? ' per row' : ''}</label>` : ''}
        <label>Colour <input type="color" data-gb="color" value="${B.color || '#ffffff'}"></label>
        <label>Thread <input type="color" data-gb="thread" value="${B.thread || '#1a1a1a'}" title="Thread colour through the holes"></label>
      </div>
      <div class="row wrap">${['#ffffff', '#1a1a1a', '#6b4a2b', '#c9a227', '#b8bcc2', '#f3eee2', '#7a1f2b', '#26385e'].map((c) => `<button class="sw" data-gbcol="${c}" style="background:${c}" title="${esc(Fabrics.colorName(c))}"></button>`).join('')}${G.buttons ? '<button class="mini" data-gbreset title="Back to the pattern\'s own buttons">Reset buttons</button>' : ''}</div>
      <p class="muted">Size is across the button. ${btns.length} on this garment; the back view has none, and 3D shows them.</p>`
    );
  }
  /* pieces of material set onto the garment */
  function piecesSection(g) {
    const P = g.garment.pieces || [];
    const cats = [...new Set(Fabrics.materials.map((x) => x.cat))];
    const matSel = (i, cur) => `<select data-pcm="${i}" title="Material">${cur ? '' : '<option value="" selected>Own fill</option>'}${cats.map((c) => `<optgroup label="${c}">${Fabrics.materials.filter((x) => x.cat === c).map((x) => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
    const rows = P.map((pc, i) => `<div class="pcrow">
        <div class="pchead"><b>${esc(pc.name)}</b><button class="mini" data-pcx="${i}" title="Remove this piece">Remove</button></div>
        <div class="pcctl">${matSel(i, pc.mat)}<input type="color" data-pcc="${i}" value="${pc.color || '#f4efe6'}" title="Colour"></div>
        <div class="pcctl"><div class="seg"><button data-pcmode="${i}:over" class="${pc.mode !== 'insert' ? 'on' : ''}" title="Sits on top of the cloth">On top</button><button data-pcmode="${i}:insert" class="${pc.mode === 'insert' ? 'on' : ''}" title="Replaces the cloth under it: sheer materials show through">Set in</button></div>
        <select data-pcs="${i}" title="Which side"><option value="front" ${pc.side === 'front' ? 'selected' : ''}>Front</option><option value="back" ${pc.side === 'back' ? 'selected' : ''}>Back</option><option value="both" ${pc.side === 'both' ? 'selected' : ''}>Front and back</option></select>
        <label class="chk" title="Repeat on the other side"><input type="checkbox" data-pcsym="${i}" ${pc.sym ? 'checked' : ''}> Mirror</label></div>
      </div>`).join('');
    return propsSection('Material pieces', `${rows || '<p class="muted">Add lace to a sleeve, a leather yoke, a sheer insert or any panel of another material.</p>'}
      <div class="row wrap"><button class="mini${P.length ? '' : ' accent'}" data-cmd="pieceTool" title="Draw the piece on the garment (F)">Add a piece…</button></div>
      ${P.length ? '' : '<p class="muted">Choose Add a piece, pick the material above the canvas, then draw around the area on the garment. Or draw any shape over it, select both and choose Add to garment as material.</p>'}`);
  }
  /* every stitch line on the garment, grouped by name ("Hem stitch", "Pocket stitch"…) */
  function stitchLines(g) {
    const out = new Map();
    const isStitch = (c) => c.type === 'path' && c.stroke && c.stroke.color !== 'none' && (/stitch/i.test(c.name || '') || ['Machine stitches', 'Hand stitches'].includes((Stitches.get(c.stroke.dash) || [])[2]));
    const walk = (list) => list.forEach((c) => {
      if (c.role === 'back' || c.role === 'wear' || c.role === 'cut') return;
      if (c.type === 'group') return walk(c.children);
      if (!isStitch(c)) return;
      const k = (c.name || 'Stitching').replace(/ [RL]$/, '');
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(c);
    });
    walk(g.children);
    return out;
  }
  function stitchSection(g) {
    const L = stitchLines(g);
    if (!L.size) return propsSection('Stitching', '<p class="muted">This garment has no stitch lines yet. To add one, draw a line on it with the Pen (P) or Pencil (N), then pick a stitch under Stroke.</p>');
    const all = [...L.values()].flat();
    const same = (f) => all.every((c) => c.stroke[f] === all[0].stroke[f]) ? all[0].stroke[f] : '';
    const row = (key, label, dash, color, n) => `<div class="strow"><span title="${esc(label)}">${esc(label)}${n > 1 ? ` <em>×${n}</em>` : ''}</span><select data-gst="${esc(key)}">${dash ? '' : '<option value="" selected>Mixed…</option>'}${dashOptions(dash)}</select><input type="color" data-gstc="${esc(key)}" value="${color || '#1a1a1a'}" title="Thread colour"></div>`;
    return propsSection(
      'Stitching',
      `${row('*', 'All stitching', same('dash'), same('color'), all.length)}
      ${[...L].map(([k, cs]) => row(k, k, cs.every((c) => c.stroke.dash === cs[0].stroke.dash) ? cs[0].stroke.dash : '', cs[0].stroke.color, cs.length)).join('')}
      <p class="muted">Pick a stitch and thread colour for each kind of stitching. The back view and 3D view follow. To change one single line, double-click into the garment, select the line and use Stroke below.</p>`
    );
  }
  function washSection(g) {
    const W = g.garment.wash || {}, n = (g.garment.wear || []).length;
    const sl = (k, label) => `<label class="wash"><span>${label}</span><input type="range" min="0" max="1" step="0.05" data-gwash="${k}" value="${W[k] || 0}"></label>`;
    return propsSection(
      'Wash & wear',
      `${sl('fade', 'Faded')}${sl('acid', 'Acid wash')}${sl('grime', 'Vintage grime')}
      <div class="row wrap"><button class="mini" data-cmd="distressTool" title="Paint fading, sanding, bleach, whiskers, rips, holes and fraying (D)">Distress…</button>${n || g.garment.wash ? `<button class="mini" data-cmd="clearWear">Remove distressing${n ? ` (${n})` : ''}</button>` : ''}</div>`
    );
  }

  /* ---------- material & colour ---------- */
  panelState.mat = { id: 'cotton-jersey', color: '#26385e', print: 'none', pc: '#f4efe6' };
  function materialSection(sel) {
    const leaf = firstLeaf(sel[0]) || sel[0];
    const fab = leaf.fill && leaf.fill.type === 'fabric' ? S.doc.fabrics.find((f) => f.id === leaf.fill.fabric) : null;
    const st = panelState.mat;
    if (fab && fab.material && Fabrics.material(fab.material)) {
      const m = Fabrics.material(fab.material);
      Object.assign(st, { id: m.id, color: fab.colors[0], print: fab.kind === m.tex ? 'none' : fab.kind, pc: fab.kind === m.tex ? st.pc : fab.colors[1] });
    } else if (leaf.fill && leaf.fill.type === 'solid') st.color = leaf.fill.color;
    if (!Fabrics.material(st.id)) st.id = Fabrics.materials[0].id;
    const m = Fabrics.material(st.id);
    const cats = [...new Set(Fabrics.materials.map((x) => x.cat))];
    const prints = Object.entries(Fabrics.kinds).filter(([k, v]) => !v.texture && k !== 'image');
    const on = !!(fab && fab.material);
    return propsSection(
      'Material & colour',
      `<select class="full" data-mat="id">${cats.map((c) => `<optgroup label="${c}">${Fabrics.materials.filter((x) => x.cat === c).map((x) => `<option value="${x.id}" ${x.id === st.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      <div class="row"><input type="color" data-mat="color" value="${st.color}"><span class="muted">${esc(Fabrics.colorName(st.color))}</span></div>
      <div class="swatches mini">${S.doc.swatches.map((c) => `<button class="sw" style="background:${c}" data-matsw="${c}" title="${c}"></button>`).join('')}</div>
      <div class="row"><label>Print <select data-mat="print"><option value="none">Plain (no print)</option>${prints.map(([k, v]) => `<option value="${k}" ${k === st.print ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
        ${st.print !== 'none' ? `<input type="color" data-mat="pc" value="${st.pc}" title="Print colour">` : ''}</div>
      ${on ? '' : '<button class="mini accent full" data-action="applyMat">Apply this material</button>'}
      <dl class="matinfo"><dt>Fibre</dt><dd>${esc(m.fibre)}</dd><dt>Weight</dt><dd>${esc(m.weight)}</dd><dt>Stretch</dt><dd>${esc(m.stretch)}</dd><dt>Drape</dt><dd>${esc(m.drape)}</dd><dt>Finish</dt><dd>${esc(m.sheen)}</dd><dt>Care</dt><dd>${esc(m.care)}</dd><dt>Used for</dt><dd>${esc(m.uses)}</dd></dl>`
    );
  }
  function applyMat() {
    const st = panelState.mat;
    const f = Fabrics.forMaterial(S.doc, st.id, st.color, st.print, st.pc);
    App.applyMaterial(App.selObjs(), { type: 'fabric', fabric: f.id });
    panelState.fabric = f.id;
    App.commit();
  }

  function buildProps() {
    const el = $('#props');
    const sel = App.selObjs();
    const pg = App.page();
    if (!sel.length) {
      const sizeIdx = PAGE_SIZES.findIndex(([, w, h]) => w === pg.width && h === pg.height);
      el.innerHTML =
        propsSection(
          'Page',
          `<label class="full">Name <input data-page="name" value="${esc(pg.name)}"></label>
          <label class="full">Size <select data-page="preset"><option value="-1">Custom</option>${PAGE_SIZES.map(([n, w, h], i) => `<option value="${i}" ${i === sizeIdx ? 'selected' : ''}>${n} (${w}×${h})</option>`).join('')}</select></label>
          <div class="row"><label>W <input type="number" data-page="width" value="${pg.width}"></label><label>H <input type="number" data-page="height" value="${pg.height}"></label></div>
          <div class="row"><label>Background</label><input type="color" data-page="background" value="${pg.background}"></div>`
        ) +
        propsSection(
          'Measurements',
          `<div class="row"><label>Units <select data-docunits><option value="cm" ${S.doc.units !== 'in' ? 'selected' : ''}>Centimetres</option><option value="in" ${S.doc.units === 'in' ? 'selected' : ''}>Inches</option></select></label></div>
          <div class="row"><label>Page scale: 1 cm = <input type="number" min="0.1" step="0.1" data-page="pxPerCm" value="${pg.pxPerCm ? num(pg.pxPerCm) : ''}" placeholder="auto"> px</label></div>
          <label class="chk"><input type="checkbox" data-showdims ${S.showDims ? 'checked' : ''}> Show measurements on garments</label>
          <p class="muted">The page scale is set by the first garment or croquis you add, so new garments arrive at matching real sizes. Use the Ruler (U) to measure anything.</p>`
        ) +
        propsSection(
          'New shapes use',
          `<p class="muted">Fill</p>${fillEditor(S.style.fill, 'default')}
           <p class="muted">Stroke</p><div class="row"><input type="color" data-def="stroke.color" value="${S.style.stroke.color === 'none' ? '#000000' : S.style.stroke.color}"><label>Width <input type="number" min="0" step="0.5" data-def="stroke.width" value="${S.style.stroke.width}"></label></div>
           <select class="full" data-def="stroke.dash">${dashOptions(S.style.stroke.dash)}</select>`
        ) +
        `<section class="ps tips"><h4>Getting started</h4><p>Open <b>Library</b> below and add a croquis or a garment flat, then pick a fabric and click shapes with the <b>Fill bucket</b> (K). Turn on <b>Symmetry</b> (M) to draw both sides of a garment at once.</p></section>`;
      el.dataset.mode = 'page';
      return;
    }
    el.dataset.mode = 'sel';
    const o = sel[0];
    const one = sel.length === 1;
    const fr = App.selFrame();
    const wb = fr ? A.aabb(A.rectCorners(fr.b).map((p) => A.M.apply(fr.F, p))) : { x: 0, y: 0, w: 0, h: 0 };
    const leaf = firstLeaf(o) || o;
    let h = '';
    h += `<section class="ps"><div class="row">${one ? `<input class="name" data-p="name" value="${esc(o.name)}">` : `<b>${sel.length} objects</b>`}<span class="tag">${one ? o.type : 'mixed'}</span></div></section>`;
    h += propsSection(
      'Transform',
      `<div class="grid4"><label>X <input type="number" data-tf="x" value="${num(wb.x)}"></label><label>Y <input type="number" data-tf="y" value="${num(wb.y)}"></label>
       <label>W <input type="number" data-tf="w" value="${num(wb.w)}"></label><label>H <input type="number" data-tf="h" value="${num(wb.h)}"></label></div>
       <div class="row">${one ? `<label>Rotate <input type="number" data-tf="rot" value="${num(A.M.angle(App.worldOf(o.id)))}" step="1"></label>` : ''}
       <button class="icon" data-cmd="flipH" title="Flip horizontal">${ICONS.flipH}</button><button class="icon" data-cmd="flipV" title="Flip vertical">${ICONS.flipV}</button><button class="icon" data-cmd="rot90" title="Rotate 90°">${ICONS.rot}</button></div>
       <div class="row aligns">${[['left', 'alignL'], ['hcenter', 'alignHC'], ['right', 'alignR'], ['top', 'alignT'], ['vcenter', 'alignVC'], ['bottom', 'alignB'], ['distH', 'distH'], ['distV', 'distV']]
         .map(([a, i]) => `<button class="icon" data-align="${a}" title="${one ? 'Align to page: ' : 'Align: '}${a}">${ICONS[i]}</button>`)
         .join('')}</div>`
    );
    const g = one ? App.garmentOf(o.id) : null;
    if (sel.length > 1 && sel.some((x) => App.garmentOf(x.id)) && sel.some((x) => !App.garmentOf(x.id) && ['path', 'ellipse', 'rect'].includes(x.type)))
      h += `<section class="ps"><button class="mini accent" data-cmd="pieceShape" title="Make the selected shapes part of the garment, as pieces of material (keeps their fill: choose its material first)">Add to garment as material</button><button class="mini accent" data-cmd="cutShape" title="Remove the area of the selected shapes from the garment">Cut shape out of garment</button><p class="muted">The shapes are cut out of the garment${S.cutOpt.sym ? ' and mirrored to the other side' : ''} (change Mirror in the Cut away tool, C).</p></section>`;
    if (!g && sel.some((x) => x.type === 'path' || x.type === 'group') && !sel.some((x) => App.garmentOf(x.id)))
      h += `<section class="ps"><button class="mini accent" data-cmd="makeGarment" title="Turn a drawn outline into a real garment: measured, graded, in 3D">Make into garment…</button><p class="muted">Drew your own design? Select its outline (and any lines inside it) to turn it into a garment.</p></section>`;
    if (g) h += garmentSection(g);
    else if (pg.pxPerCm && wb.w && !(o.type === 'image' && o.realW)) h += `<section class="ps"><p class="muted realsize">Real size ≈ ${Templates.fmt(wb.w / pg.pxPerCm, S.doc.units)} × ${Templates.fmt(wb.h / pg.pxPerCm, S.doc.units)} at page scale</p></section>`;
    if (o.type !== 'image' && o.type !== 'text') h += materialSection(sel);
    if (o.type !== 'image') {
      h += propsSection(o.type === 'group' ? 'Fill (shapes inside)' : 'Fill', fillEditor(leaf.fill));
      const st = leaf.stroke || { color: 'none', width: 0, dash: 'solid' };
      const on = st.color !== 'none' && st.width > 0;
      h += propsSection(
        'Stroke',
        `<div class="row"><label class="chk"><input type="checkbox" data-strokeon ${on ? 'checked' : ''}> On</label><input type="color" data-p="stroke.color" value="${on ? st.color : '#1a1a1a'}"><label>Width <input type="number" min="0" step="0.25" data-p="stroke.width" value="${st.width || 0}"></label></div>
         <select class="full" data-p="stroke.dash">${dashOptions(st.dash)}</select>
         ${st.dash && st.dash !== 'solid' ? `<div class="stitch-prev">${Stitches.preview(st.dash, on ? st.color : '#1a1a1a')}<p class="muted">${esc((Stitches.get(st.dash) || [])[3] || '')}</p></div>` : ''}`
      );
    }
    if (one && o.type === 'text')
      h += propsSection(
        'Type',
        `<textarea class="full" rows="3" data-p="text">${esc(o.text)}</textarea>
        <select class="full" data-p="font">${FONTS.map(([v, n]) => `<option value="${esc(v)}" ${v === o.font ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="grid4"><label>Size <input type="number" data-p="size" value="${o.size}"></label><label>Weight <select data-p="weight">${[300, 400, 500, 600, 700, 800].map((w) => `<option ${+o.weight === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
        <label>Tracking <input type="number" data-p="tracking" value="${o.tracking || 0}" step="0.5"></label><label>Leading <input type="number" data-p="lh" value="${o.lh || 1.2}" step="0.05"></label></div>
        <div class="row"><div class="seg">${['left', 'center', 'right'].map((a) => `<button data-talign="${a}" class="${(o.align || 'left') === a ? 'on' : ''}">${a}</button>`).join('')}</div><label class="chk"><input type="checkbox" data-p="italic" ${o.italic ? 'checked' : ''}> Italic</label></div>`
      );
    if (one && o.type === 'rect') h += propsSection('Corners', `<label class="full">Radius <input type="number" min="0" data-p="r" value="${o.r || 0}"></label>`);
    if (one && o.type === 'image') {
      const cmU = App.photoCm(o);
      h += propsSection(
        'Real-world scale',
        cmU
          ? `<p class="realsize">The whole photo is <b>${Templates.fmt(o.realW, S.doc.units)} × ${Templates.fmt((o.realW * o.h) / o.w, S.doc.units)}</b>. Use the Ruler (U) on it to measure in real units.</p>
             <div class="row wrap"><button class="mini" data-action="calib">Set scale again</button>${pg.pxPerCm ? '<button class="mini" data-action="matchScale">Match page scale</button>' : ''}<button class="mini" data-action="clearScale">Clear scale</button></div>`
          : `<p class="muted">Photographed next to a ruler or tape measure? Set the scale and you can measure the garment in centimetres or inches.</p>
             <button class="mini accent full" data-action="calib">Set scale with ruler…</button>`
      ) +
      propsSection(
        'Work from this photo',
        `<div class="row wrap"><button class="mini" data-action="trace">Trace over it</button><button class="mini" data-cmd="scaleBar">Add scale bar</button></div>
         <p class="muted">Trace over it locks the photo as a faded layer and switches to the Pen (P), so you can redraw the garment as an editable flat. Unlock it again in Layers.</p>`
      );
      const a = o.adjust || {};
      const sl = (k, n, min, max, def) => `<label class="full">${n} <input type="range" min="${min}" max="${max}" data-adj="${k}" value="${a[k] ?? def}"></label>`;
      h += propsSection('Image adjustments', sl('brightness', 'Brightness', 0, 200, 100) + sl('contrast', 'Contrast', 0, 200, 100) + sl('saturate', 'Saturation', 0, 300, 100) + sl('gray', 'Greyscale', 0, 100, 0) + sl('sepia', 'Sepia', 0, 100, 0));
    }
    const fx = o.fx || {};
    h += propsSection(
      'Appearance',
      `<label class="full">Opacity <input type="range" min="0" max="1" step="0.01" data-p="opacity" value="${o.opacity ?? 1}"></label>
       <label class="full">Blend <select data-p="blend">${['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-burn', 'soft-light', 'difference', 'luminosity'].map((b) => `<option ${o.blend === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
       <div class="row"><label class="chk"><input type="checkbox" data-fx="shadow" ${fx.shadow ? 'checked' : ''}> Drop shadow</label></div>
       <label class="full">Blur <input type="range" min="0" max="20" step="0.5" data-fx="blur" value="${fx.blur || 0}"></label>`
    );
    h += `<section class="ps"><div class="row wrap">
      <button class="mini" data-cmd="duplicate">Duplicate</button>
      ${sel.length > 1 ? '<button class="mini" data-cmd="group">Group</button>' : ''}
      ${o.type === 'group' ? '<button class="mini" data-cmd="ungroup">Ungroup</button>' : ''}
      ${['rect', 'ellipse'].includes(o.type) ? '<button class="mini" data-cmd="toPath">Make editable path</button>' : ''}
      <button class="mini" data-cmd="front">To front</button><button class="mini" data-cmd="back">To back</button>
      <button class="mini danger" data-cmd="delete">Delete</button></div></section>`;
    el.innerHTML = h;
  }

  /* set a dotted property on every selected (leaf) object */
  const setDeep = (o, path, val) => {
    const ks = path.split('.');
    let t = o;
    for (let i = 0; i < ks.length - 1; i++) t = t[ks[i]] = t[ks[i]] || {};
    t[ks[ks.length - 1]] = val;
  };
  const leaves = (o, fn) => (o.type === 'group' ? o.children.forEach((c) => leaves(c, fn)) : fn(o));

  function bindProps() {
    const el = $('#props');
    const handle = (e, commit) => {
      const t = e.target;
      const sel = App.selObjs();
      if (t.dataset.page) {
        const pg = App.page(), k = t.dataset.page;
        if (!commit && k !== 'background') return;
        if (k === 'preset') {
          const p = PAGE_SIZES[+t.value];
          if (p) { pg.width = p[1]; pg.height = p[2]; }
          App.commit();
          return App.fit();
        }
        if (k === 'pxPerCm') {
          if (!commit) return;
          if (+t.value > 0) pg.pxPerCm = +t.value; else delete pg.pxPerCm;
          return App.commit();
        }
        pg[k] = k === 'width' || k === 'height' ? Math.max(50, +t.value) : t.value;
        if (commit) { App.commit(); if (k === 'width' || k === 'height') App.fit(); }
        else App.render();
        return;
      }
      if (t.hasAttribute('data-docunits')) {
        if (commit) { S.doc.units = t.value; App.commit(); buildOptions(); }
        return;
      }
      if (t.hasAttribute('data-showdims')) {
        if (commit) { S.showDims = t.checked; App.render(); UI.refresh(); }
        return;
      }
      if (t.dataset.gst != null || t.dataset.gstc != null) {
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (!g) return;
        const key = t.dataset.gst ?? t.dataset.gstc, L = stitchLines(g);
        const lines = key === '*' ? [...L.values()].flat() : L.get(key) || [];
        if (t.dataset.gst != null) { if (!t.value) return; lines.forEach((c) => (c.stroke = { ...c.stroke, dash: t.value, width: c.stroke.width || 1 })); }
        else lines.forEach((c) => (c.stroke = { ...c.stroke, color: t.value }));
        if (commit) App.commit(); else App.render();
        return;
      }
      if (t.dataset.pcm != null || t.dataset.pcc != null || t.dataset.pcs != null || t.dataset.pcsym != null) {
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (!g || !commit) return;
        if (t.dataset.pcm != null) { if (t.value) App.setPiece(g, +t.dataset.pcm, { mat: t.value }); }
        else if (t.dataset.pcc != null) App.setPiece(g, +t.dataset.pcc, { color: t.value, mat: (g.garment.pieces[+t.dataset.pcc] || {}).mat || 'lace' });
        else if (t.dataset.pcs != null) App.setPiece(g, +t.dataset.pcs, { side: t.value });
        else App.setPiece(g, +t.dataset.pcsym, { sym: t.checked });
        App.commit();
        return;
      }
      if (t.dataset.gb) {
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (!g || !commit) return;
        const k = t.dataset.gb, v = ['size', 'count'].includes(k) ? Math.max(1, +t.value || 1) : t.value;
        App.setButtons(g, { [k]: v });
        return App.commit();
      }
      if (t.hasAttribute('data-gback')) {
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (g && commit) { g.garment.back = t.checked; App.syncBack(g); App.commit(); }
        return;
      }
      if (t.dataset.gwash) {
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (!g) return;
        App.setWash(g, t.dataset.gwash, +t.value);
        if (commit) App.commit(); else App.render();
        return;
      }
      if (t.dataset.gsize || t.hasAttribute('data-gsize')) {
        if (!commit) return;
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (g) { g.garment.size = t.value; App.regenGarment(g); App.commit(); }
        return;
      }
      if (t.dataset.pom) {
        if (!commit) return;
        const g = sel[0] && App.garmentOf(sel[0].id);
        if (!g) return;
        const v = Templates.fromUnits(+t.value, S.doc.units);
        if (!App.setMeasure(g, +t.dataset.pom, v)) { UI.toast('That measurement can’t be changed directly.'); return UI.refresh(); }
        const got = App.measure(g)[+t.dataset.pom];
        if (got && Math.abs(got.value - v) > 0.3) UI.toast(`Closest possible: ${Templates.fmt(got.value, S.doc.units)}`);
        return App.commit();
      }
      if (t.dataset.mat) {
        if (!commit) return;
        panelState.mat[t.dataset.mat] = t.value;
        return applyMat();
      }
      if (t.dataset.def) {
        const k = t.dataset.def;
        setDeep(S.style, k, k.endsWith('width') ? +t.value : t.value);
        buildToolbar();
        return;
      }
      if (t.dataset.p) {
        let k = t.dataset.p;
        let v = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? +t.value : t.value;
        if (t.classList.contains('hex')) {
          if (!/^#[0-9a-f]{6}$/i.test(v)) return;
        }
        if (!sel.length) {
          if (k.startsWith('fill.')) setDeep(S.style, k, v);
          return buildToolbar();
        }
        if (['name', 'text', 'font', 'size', 'weight', 'tracking', 'lh', 'italic', 'r', 'opacity', 'blend'].includes(k)) {
          if (k === 'name' && sel.length !== 1) return;
          sel.forEach((o) => (o[k] = k === 'weight' ? +v : v));
        } else if (k.startsWith('fill.')) {
          sel.forEach((o) => leaves(o, (l) => { if (l.fill && l.fill.type !== 'none') setDeep(l, k, v); }));
        } else if (k.startsWith('stroke.')) {
          sel.forEach((o) => leaves(o, (l) => { if (l.type !== 'image') { l.stroke = l.stroke || { color: '#1a1a1a', width: 1, dash: 'solid' }; setDeep(l, k, v); } }));
        }
        if (commit) App.commit();
        else App.render();
        return;
      }
      if (t.dataset.adj) {
        sel.forEach((o) => { o.adjust = o.adjust || {}; o.adjust[t.dataset.adj] = +t.value; });
        commit ? App.commit() : App.render();
        return;
      }
      if (t.dataset.fx) {
        sel.forEach((o) => { o.fx = o.fx || {}; o.fx[t.dataset.fx] = t.type === 'checkbox' ? t.checked : +t.value; });
        commit ? App.commit() : App.render();
        return;
      }
      if (t.hasAttribute('data-strokeon') && commit) {
        sel.forEach((o) => leaves(o, (l) => {
          if (l.type === 'image') return;
          l.stroke = l.stroke || { dash: 'solid' };
          if (t.checked) { if (l.stroke.color === 'none' || !l.stroke.color) l.stroke.color = '#1a1a1a'; if (!(l.stroke.width > 0)) l.stroke.width = 1.5; }
          else l.stroke.color = 'none';
        }));
        App.commit();
        return;
      }
      if (t.dataset.tf && commit) {
        const fr = App.selFrame();
        if (!fr) return;
        const wb = A.aabb(A.rectCorners(fr.b).map((p) => A.M.apply(fr.F, p)));
        const v = +t.value, k = t.dataset.tf;
        if (k === 'x') App.transformSel(A.M.translate(v - wb.x, 0));
        if (k === 'y') App.transformSel(A.M.translate(0, v - wb.y));
        if (k === 'w' && wb.w > 0 && v > 0) App.transformSel(A.M.scale(v / wb.w, 1, wb.x, wb.y));
        if (k === 'h' && wb.h > 0 && v > 0) App.transformSel(A.M.scale(1, v / wb.h, wb.x, wb.y));
        if (k === 'rot') {
          const cur = A.M.angle(App.worldOf(sel[0].id));
          return App.rotateBy(v - cur);
        }
        App.commit();
      }
    };
    el.addEventListener('input', (e) => handle(e, false));
    el.addEventListener('change', (e) => handle(e, true));
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.cmd) return UI.cmd(b.dataset.cmd);
      const g0 = App.selObjs()[0] && App.garmentOf(App.selObjs()[0].id);
      if (b.dataset.gfit && g0) { g0.garment.fit = b.dataset.gfit; App.regenGarment(g0); return App.commit(); }
      if (b.dataset.units) { S.doc.units = b.dataset.units; App.commit(); return buildOptions(); }
      if (b.dataset.action === 'gReset' && g0) { g0.garment.adj = {}; App.regenGarment(g0); return App.commit(); }
      if (b.dataset.action === 'gChart' && g0) return sizeChartDialog(g0);
      if (b.dataset.action === 'g3d' && g0) return Fitting.open(g0.id);
      if (b.dataset.action === 'gUnwarp' && g0) { App.clearReshape(g0); return App.commit(); }
      if (b.dataset.gbstep && g0) {
        const [k, d] = b.dataset.gbstep.split(':');
        const inp = b.parentElement.querySelector('input');
        App.setButtons(g0, { [k]: Math.max(1, (+inp.value || 1) + +d) });
        return App.commit();
      }
      if (b.dataset.gbcol && g0) { App.setButtons(g0, { color: b.dataset.gbcol }); return App.commit(); }
      if (b.dataset.gbreset != null && g0) { delete g0.garment.buttons; App.regenGarment(g0); return App.commit(); }
      if (b.dataset.pcx != null && g0) { App.removePiece(g0, +b.dataset.pcx); return App.commit(); }
      if (b.dataset.pcmode && g0) { const [i, m] = b.dataset.pcmode.split(':'); App.setPiece(g0, +i, { mode: m }); return App.commit(); }
      if (b.dataset.action === 'gWarp') return UI.setTool('reshape');
      if (b.dataset.matsw) { panelState.mat.color = b.dataset.matsw; return applyMat(); }
      if (b.dataset.action === 'applyMat') return applyMat();
      const im = App.selObjs()[0];
      if (b.dataset.action === 'calib' && im) return App.startCalibration(im.id);
      if (b.dataset.action === 'matchScale' && im) { App.matchPageScale(im.id); return App.commit(); }
      if (b.dataset.action === 'clearScale' && im) { delete im.realW; return App.commit(); }
      if (b.dataset.action === 'trace' && im) {
        im.locked = true;
        im.opacity = Math.min(im.opacity ?? 1, 0.5);
        S.sel = [];
        App.commit();
        UI.setTool('pen');
        return UI.toast('Photo locked and faded. Draw over it with the Pen; turn on Symmetry (M) for even garments.', 5000);
      }
      if (b.dataset.align) return App.align(b.dataset.align);
      if (b.dataset.talign) {
        App.selObjs().forEach((o) => (o.align = b.dataset.talign));
        return App.commit();
      }
      if (b.dataset.action === 'editFabric') {
        panelState.fabric = b.dataset.id;
        panelState.bottom = 'fabrics';
        return buildBottom();
      }
      if (b.dataset.filltype) {
        const ty = b.dataset.filltype;
        const sel = App.selObjs();
        const cur = sel.length ? (firstLeaf(sel[0]) || {}).fill || {} : S.style.fill;
        const base = cur.type === 'solid' ? cur.color : cur.c1 || '#e88aa8';
        const f =
          ty === 'none' ? { type: 'none' } :
          ty === 'solid' ? { type: 'solid', color: base || '#ffffff' } :
          ty === 'fabric' ? { type: 'fabric', fabric: panelState.fabric || S.doc.fabrics[0].id } :
          { type: 'gradient', c1: base || '#ffffff', c2: '#1a1a1a', angle: 90 };
        if (!sel.length) {
          S.style.fill = f;
          return UI.refresh();
        }
        sel.forEach((o) => (o.type === 'group' ? leaves(o, (l) => { if (l.type !== 'image' && !(l.type === 'path' && !l.closed)) l.fill = A.clone(f); }) : App.applyPaint(o, 'fill', f)));
        App.commit();
      }
    });
  }

  /* ---------- bottom panel: layers / swatches / fabrics / library ---------- */
  function buildBottom() {
    $$('#bottomTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === panelState.bottom));
    const el = $('#bottom');
    if (panelState.bottom === 'layers') el.innerHTML = layersHTML();
    if (panelState.bottom === 'swatches') el.innerHTML = swatchesHTML();
    if (panelState.bottom === 'fabrics') el.innerHTML = fabricsHTML();
    if (panelState.bottom === 'library') el.innerHTML = libraryHTML();
  }

  const typeGlyph = { path: '〰', rect: '▭', ellipse: '◯', text: 'T', image: '▧', group: '❐' };
  function layersHTML() {
    const rows = [];
    const sel = new Set(S.sel);
    const rec = (list, depth) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        const kids = o.type === 'group';
        const col = !panelState.collapsed.has(o.id) && kids && panelState.collapsed.has('open:' + o.id);
        rows.push(`<div class="layer${sel.has(o.id) ? ' on' : ''}${o.visible ? '' : ' hidden'}" draggable="true" data-id="${o.id}" style="--d:${depth}">
          ${kids ? `<button class="tw" data-twist="${o.id}">${col ? '▾' : '▸'}</button>` : '<span class="tw"></span>'}
          <span class="glyph">${typeGlyph[o.type] || '•'}</span>
          <span class="lname">${esc(o.name)}</span>
          <button class="icon sm" data-vis="${o.id}" title="Show/hide">${o.visible ? ICONS.eye : ICONS.eyeOff}</button>
          <button class="icon sm${o.locked ? ' lit' : ''}" data-lock="${o.id}" title="Lock/unlock">${o.locked ? ICONS.lock : ICONS.unlock}</button>
        </div>`);
        if (col) rec(o.children, depth + 1);
      }
    };
    rec(App.page().objects, 0);
    return `<div class="layer-tools"><button class="icon" data-cmd="group" title="Group">${ICONS.group}</button><button class="icon" data-cmd="forward" title="Bring forward">${ICONS.up}</button><button class="icon" data-cmd="backward" title="Send backward">${ICONS.down}</button><button class="icon" data-cmd="delete" title="Delete">${ICONS.trash}</button></div>
      <div class="layers">${rows.join('') || '<p class="empty">Nothing on this page yet. Add a template from the Library tab or start drawing.</p>'}</div>`;
  }

  function swatchesHTML() {
    const used = App.usedColors();
    const base = (S.style.fill.type === 'solid' && S.style.fill.color) || '#e88aa8';
    return `<div class="sw-head"><div class="seg"><button data-target="fill" class="${S.target === 'fill' ? 'on' : ''}">Fill</button><button data-target="stroke" class="${S.target === 'stroke' ? 'on' : ''}">Stroke</button></div>
        <label class="picker">Custom <input type="color" id="customColor" value="${S.target === 'fill' && S.style.fill.type === 'solid' ? S.style.fill.color : S.style.stroke.color === 'none' ? '#000000' : S.style.stroke.color}"></label></div>
      <h5>Collection swatches <button class="mini" data-swadd>+ Add current</button></h5>
      <div class="swatches">${S.doc.swatches.map((c, i) => `<button class="sw" style="background:${c}" data-sw="${c}" data-i="${i}" title="${c} — right-click to remove"></button>`).join('')}</div>
      <h5>Palettes</h5>
      <div class="row"><select id="palSel">${Object.keys(PALETTES).map((k) => `<option ${k === panelState.palette ? 'selected' : ''}>${k}</option>`).join('')}</select><button class="mini" data-paladd>Add all</button></div>
      <div class="swatches">${PALETTES[panelState.palette].map((c) => `<button class="sw" style="background:${c}" data-sw="${c}" title="${c}"></button>`).join('')}</div>
      <h5>Colour harmony from ${base}</h5>
      <div class="row"><select id="harmSel">${['analogous', 'complementary', 'triadic', 'split', 'monochrome'].map((k) => `<option ${k === panelState.harmony ? 'selected' : ''}>${k}</option>`).join('')}</select><button class="mini" data-harmadd>Add all</button></div>
      <div class="swatches">${A.harmony(base, panelState.harmony).map((c) => `<button class="sw" style="background:${c}" data-sw="${c}" title="${c}"></button>`).join('')}</div>
      <h5>Colourway — colours on this page</h5>
      <p class="muted">Click a colour to swap it everywhere on the page. Tip: Page › Duplicate page as colourway first.</p>
      <div class="swatches">${used.map((c) => `<label class="sw" style="background:${c}" title="Replace ${c}"><input type="color" value="${c}" data-replace="${c}"></label>`).join('') || '<span class="muted">No colours yet</span>'}</div>`;
  }

  function fabricsHTML() {
    const cur = S.doc.fabrics.find((f) => f.id === panelState.fabric);
    let h = `<div class="row wrap"><button class="mini" data-fab="new">+ New fabric</button><button class="mini" data-fab="material">+ From material</button><button class="mini" data-fab="image">+ From photo/scan</button></div>
      <div class="fabrics">${S.doc.fabrics
        .map((f) => `<button class="fab${f.id === panelState.fabric ? ' on' : ''}" data-fabid="${f.id}" title="${esc(f.name)} — click to apply, double-click to edit">${Fabrics.swatchSVG(f, S.doc.assets, 52)}<span>${esc(f.name)}</span></button>`)
        .join('')}</div>`;
    if (cur) {
      const k = Fabrics.kinds[cur.kind];
      h += `<div class="fab-edit"><h5>Edit fabric</h5>
        <div class="fab-big">${Fabrics.swatchSVG(cur, S.doc.assets, 120)}</div>
        <label class="full">Name <input data-fe="name" value="${esc(cur.name)}"></label>
        ${cur.kind === 'image' ? '' : `<label class="full">Weave / print <select data-fe="kind">${[['Material textures', true], ['Prints & patterns', false]].map(([lab, tx]) => `<optgroup label="${lab}">${Object.entries(Fabrics.kinds).filter(([key, v]) => key !== 'image' && !!v.texture === tx).map(([key, v]) => `<option value="${key}" ${key === cur.kind ? 'selected' : ''}>${v.label}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <div class="row"><label>Ground <input type="color" data-fe="c0" value="${cur.colors[0]}"></label><label>Colour 1 <input type="color" data-fe="c1" value="${cur.colors[1]}"></label><label>Colour 2 <input type="color" data-fe="c2" value="${cur.colors[2] || '#000000'}"></label></div>`}
        ${cur.material && Fabrics.material(cur.material) ? `<label class="full">Material <select data-fe="material">${Fabrics.materials.map((m) => `<option value="${m.id}" ${m.id === cur.material ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label><p class="muted">${esc(Fabrics.material(cur.material).fibre)} · ${esc(Fabrics.material(cur.material).weight)} · ${esc(Fabrics.material(cur.material).care)}</p>` : ''}
        <label class="full">Scale <input type="range" min="0.2" max="6" step="0.05" data-fe="scale" value="${cur.scale}"></label>
        <label class="full">Angle <input type="range" min="-90" max="90" step="1" data-fe="angle" value="${cur.angle}"></label>
        <div class="row wrap"><button class="mini" data-fab="apply">Apply to selection</button><button class="mini" data-fab="dup">Duplicate</button><button class="mini danger" data-fab="del">Delete</button></div></div>`;
      void k;
    } else h += '<p class="muted">Click a fabric to fill the selected shapes. Double-click to edit its colours, scale and angle.</p>';
    return h;
  }

  function libraryHTML() {
    const L = S.lib;
    return `<div class="lib-head">
        <div class="seg full">${Templates.FITS.map(([k, n]) => `<button data-libfit="${k}" class="${L.fit === k ? 'on' : ''}" title="${n}">${n.replace('swear', '')}</button>`).join('')}</div>
        <div class="row"><label>Size <select id="libSize">${Templates.SIZES.map((z) => `<option ${z === L.size ? 'selected' : ''}>${z}</option>`).join('')}</select></label>
        <input id="libSearch" type="search" placeholder="Search garments" value="${esc(L.q)}"></div>
        <div class="row"><button class="mini" data-cmd="figure" title="Build a figure from body measurements, skin tone and hair">+ Custom figure</button><button class="mini" data-cmd="fitting" title="See and edit garments in 3D">3D viewer</button></div>
        <button class="mini" data-cmd="importPhoto" title="Place a photo of a garment and set its real size from a ruler in the picture">+ Garment photo to scale</button>
      </div><div id="libList">${libraryList()}</div>`;
  }
  function libraryList() {
    const q = S.lib.q.trim().toLowerCase();
    const list = Templates.list.filter((t) => !q || (t.name + ' ' + t.cat).toLowerCase().includes(q));
    const html = Templates.CATS.map((c) => {
      const items = list.filter((t) => t.cat === c);
      if (!items.length) return '';
      return `<h5>${c} <span class="muted">${items.length}</span></h5><div class="lib">${items
        .map((t) => `<button class="tpl" data-tpl="${t.id}" title="Add ${esc(t.name)}${t.croquis ? '' : ' — ' + S.lib.fit + ' ' + S.lib.size}">${templateThumb(t)}<span>${esc(t.name)}</span></button>`)
        .join('')}</div>`;
    }).join('');
    return (html || '<p class="empty">No garments match.</p>') + '<p class="muted">Every garment can be made with a womenswear, menswear or unisex fit, in sizes XXS–3XL, and is drawn to real measurements. Croquis arrive to scale as locked guides.</p>';
  }
  const thumbCache = {};
  function templateThumb(t) {
    const key = t.id + (t.croquis ? '' : S.lib.fit);
    if (thumbCache[key]) return thumbCache[key];
    const objs = Templates.build(t, S.lib.fit, 'M').kids;
    let b = Templates.bounds(objs);
    Templates.scaleObjs(objs, 300 / Math.max(b.w, b.h));
    b = Templates.bounds(objs);
    const pad = 12;
    const { defs, body } = App.objectsSVG(objs, { exp: true, pre: 't' + key });
    return (thumbCache[key] = `<svg viewBox="${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}" width="100%" height="84"><defs>${defs}</defs>${body}</svg>`);
  }

  function bindBottom() {
    $('#bottomTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      panelState.bottom = b.dataset.tab;
      buildBottom();
    });
    const el = $('#bottom');
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button,[data-id]');
      if (!b) return;
      if (b.dataset.cmd) return UI.cmd(b.dataset.cmd);
      // layers
      if (b.dataset.vis) {
        const o = App.obj(b.dataset.vis);
        o.visible = !o.visible;
        if (!o.visible) S.sel = S.sel.filter((x) => x !== o.id);
        return App.commit();
      }
      if (b.dataset.lock) {
        const o = App.obj(b.dataset.lock);
        o.locked = !o.locked;
        if (o.locked) S.sel = S.sel.filter((x) => x !== o.id);
        return App.commit();
      }
      if (b.dataset.twist) {
        const k = 'open:' + b.dataset.twist;
        panelState.collapsed.has(k) ? panelState.collapsed.delete(k) : panelState.collapsed.add(k);
        return buildBottom();
      }
      if (b.dataset.cmd) return UI.cmd(b.dataset.cmd);
      if (b.classList.contains('layer')) {
        const id = b.dataset.id;
        const o = App.obj(id);
        if (o.locked) return UI.toast('This layer is locked — click the padlock to unlock it.');
        if (e.shiftKey || e.metaKey) S.sel = S.sel.includes(id) ? S.sel.filter((x) => x !== id) : [...S.sel, id];
        else S.sel = [id];
        UI.refresh();
        return App.render();
      }
      // swatches
      if (b.dataset.target) {
        S.target = b.dataset.target;
        return UI.refresh();
      }
      if (b.dataset.sw) return UI.applyColor(b.dataset.sw);
      if (b.hasAttribute('data-swadd')) {
        const c = S.target === 'fill' ? S.style.fill.color : S.style.stroke.color;
        if (c && c !== 'none' && !S.doc.swatches.includes(c)) S.doc.swatches.push(c);
        return App.commit();
      }
      if (b.hasAttribute('data-paladd')) {
        PALETTES[panelState.palette].forEach((c) => !S.doc.swatches.includes(c) && S.doc.swatches.push(c));
        return App.commit();
      }
      if (b.hasAttribute('data-harmadd')) {
        const base = (S.style.fill.type === 'solid' && S.style.fill.color) || '#e88aa8';
        A.harmony(base, panelState.harmony).forEach((c) => !S.doc.swatches.includes(c) && S.doc.swatches.push(c));
        return App.commit();
      }
      // fabrics
      if (b.dataset.fabid) {
        panelState.fabric = b.dataset.fabid;
        if (e.detail >= 2) return buildBottom();
        UI.applyFabric(b.dataset.fabid);
        return buildBottom();
      }
      if (b.dataset.fab) return fabricAction(b.dataset.fab);
      // library
      if (b.dataset.tpl) return App.insertTemplate(b.dataset.tpl, S.lib.fit, S.lib.size);
      if (b.dataset.libfit) { S.lib.fit = b.dataset.libfit; return buildBottom(); }
    });
    el.addEventListener('dblclick', (e) => {
      const l = e.target.closest('.layer .lname');
      if (!l) return;
      const row = l.closest('.layer');
      const o = App.obj(row.dataset.id);
      const inp = document.createElement('input');
      inp.value = o.name;
      inp.className = 'rename';
      l.replaceWith(inp);
      inp.focus();
      inp.select();
      const done = () => {
        o.name = inp.value.trim() || o.name;
        App.commit();
      };
      inp.addEventListener('blur', done, { once: true });
      inp.addEventListener('keydown', (k) => {
        if (k.key === 'Enter') inp.blur();
        if (k.key === 'Escape') { inp.value = o.name; inp.blur(); }
        k.stopPropagation();
      });
    });
    el.addEventListener('contextmenu', (e) => {
      const b = e.target.closest('[data-i]');
      if (b && b.classList.contains('sw')) {
        e.preventDefault();
        S.doc.swatches.splice(+b.dataset.i, 1);
        App.commit();
      }
    });
    el.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'customColor') return UI.applyColor(t.value, false);
      if (t.id === 'libSearch') { S.lib.q = t.value; $('#libList').innerHTML = libraryList(); return; }
      if (t.dataset.replace) {
        App.replaceColor(t.dataset.replace, t.value);
        t.dataset.replace = t.value;
        return App.render();
      }
      if (t.dataset.fe) {
        const f = S.doc.fabrics.find((x) => x.id === panelState.fabric);
        const k = t.dataset.fe;
        if (k.startsWith('c')) f.colors[+k[1]] = t.value;
        else f[k] = k === 'scale' || k === 'angle' ? +t.value : t.value;
        App.render();
        const big = $('.fab-big', el);
        if (big) big.innerHTML = Fabrics.swatchSVG(f, S.doc.assets, 120);
      }
    });
    el.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'palSel') { panelState.palette = t.value; return buildBottom(); }
      if (t.id === 'libSize') { S.lib.size = t.value; return; }
      if (t.id === 'harmSel') { panelState.harmony = t.value; return buildBottom(); }
      if (t.id === 'customColor') return UI.applyColor(t.value, true);
      if (t.dataset.replace || t.dataset.fe) return App.commit();
    });
    // layer drag & drop reordering
    let dragId = null;
    el.addEventListener('dragstart', (e) => {
      const r = e.target.closest('.layer');
      if (!r) return;
      dragId = r.dataset.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragId);
    });
    el.addEventListener('dragover', (e) => {
      const r = e.target.closest('.layer');
      if (!r || !dragId) return;
      e.preventDefault();
      $$('.layer', el).forEach((x) => x.classList.remove('drop-above', 'drop-below'));
      const rc = r.getBoundingClientRect();
      r.classList.add(e.clientY < rc.top + rc.height / 2 ? 'drop-above' : 'drop-below');
    });
    el.addEventListener('drop', (e) => {
      const r = e.target.closest('.layer');
      if (!r || !dragId || r.dataset.id === dragId) return;
      e.preventDefault();
      const above = r.classList.contains('drop-above');
      const src = App.find(dragId), dst = App.find(r.dataset.id);
      let cur = dst;
      while (cur) { if (cur.o.id === dragId) return; cur = cur.parent ? App.find(cur.parent.id) : null; }
      src.list.splice(src.list.indexOf(src.o), 1);
      // the panel lists top-most first, so "above" in the panel = later in the array
      const i = dst.list.indexOf(dst.o);
      dst.list.splice(above ? i + 1 : i, 0, src.o);
      dragId = null;
      App.commit();
    });
    el.addEventListener('dragend', () => { dragId = null; $$('.layer', el).forEach((x) => x.classList.remove('drop-above', 'drop-below')); });
  }

  async function fabricAction(a) {
    const cur = S.doc.fabrics.find((x) => x.id === panelState.fabric);
    if (a === 'new') {
      const f = { id: 'f' + A.uid(), name: 'New fabric', kind: 'stripes', colors: ['#ffffff', '#26385e', '#b3202a'], scale: 1, angle: 0 };
      S.doc.fabrics.push(f);
      panelState.fabric = f.id;
      return App.commit();
    }
    if (a === 'material') {
      const st = panelState.mat;
      const f = Fabrics.forMaterial(S.doc, st.id, st.color, 'none');
      panelState.fabric = f.id;
      App.commit();
      return UI.toast(`Added ${f.name}. Change its material and colour below.`);
    }
    if (a === 'image') {
      const r = await Store.pick('image/*', 'dataURL');
      if (!r) return;
      const img = await A.loadImage(r.dataURL);
      const aid = 'a' + A.uid();
      S.doc.assets[aid] = r.dataURL;
      const s = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight));
      const f = { id: 'f' + A.uid(), name: r.name.replace(/\.[^.]+$/, ''), kind: 'image', asset: aid, w: Math.round(img.naturalWidth * s), h: Math.round(img.naturalHeight * s), colors: ['#ffffff', '#000000', '#000000'], scale: 1, angle: 0 };
      S.doc.fabrics.push(f);
      panelState.fabric = f.id;
      App.commit();
      return UI.toast('Fabric added from image — it tiles seamlessly if the photo is a repeat');
    }
    if (!cur) return;
    if (a === 'apply') return UI.applyFabric(cur.id);
    if (a === 'dup') {
      const f = { ...A.clone(cur), id: 'f' + A.uid(), name: cur.name + ' copy' };
      S.doc.fabrics.push(f);
      panelState.fabric = f.id;
      return App.commit();
    }
    if (a === 'del') {
      if (!(await UI.confirm(`Delete “${cur.name}”? Shapes using it will turn grey.`))) return;
      S.doc.fabrics = S.doc.fabrics.filter((x) => x !== cur);
      panelState.fabric = null;
      return App.commit();
    }
  }

  /* ---------------- pages bar & status ---------------- */
  function buildPages() {
    $('#pagebar').innerHTML =
      S.doc.pages.map((p, i) => `<button class="pg${i === S.doc.active ? ' on' : ''}" data-pg="${i}" title="Double-click to rename">${esc(p.name)}</button>`).join('') +
      `<button class="pg add" data-pgadd title="New page">${ICONS.plus}</button>`;
  }
  function bindPages() {
    const pb = $('#pagebar');
    pb.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-pgadd')) return App.addPage(false);
      App.goPage(+b.dataset.pg);
    });
    pb.addEventListener('dblclick', (e) => {
      const b = e.target.closest('[data-pg]');
      if (!b) return;
      const p = S.doc.pages[+b.dataset.pg];
      const inp = document.createElement('input');
      inp.value = p.name;
      inp.className = 'rename';
      b.replaceWith(inp);
      inp.focus();
      inp.select();
      inp.addEventListener('blur', () => { p.name = inp.value.trim() || p.name; App.commit(); }, { once: true });
      inp.addEventListener('keydown', (k) => { if (k.key === 'Enter') inp.blur(); k.stopPropagation(); });
    });
    pb.addEventListener('contextmenu', (e) => {
      const b = e.target.closest('[data-pg]');
      if (!b) return;
      e.preventDefault();
      contextMenu(e.clientX, e.clientY, [
        ['Duplicate as colourway', () => { App.goPage(+b.dataset.pg); App.addPage(true); }],
        ['Delete page', async () => { if (await UI.confirm('Delete this page?')) App.deletePage(+b.dataset.pg); }],
      ]);
    });
  }

  UI.status = (msg) => {
    if (!ready) return;
    if (msg != null) {
      $('#stMsg').textContent = msg;
      clearTimeout(UI._st);
      UI._st = setTimeout(() => ($('#stMsg').textContent = ''), 2500);
    }
    $('#stTool').textContent = (TOOLS.find((t) => t[0] === S.tool) || [0, ''])[1];
    const pg = App.page();
    $('#stPage').textContent = `${pg.width} × ${pg.height}px · ${S.sel.length ? S.sel.length + ' selected' : 'nothing selected'}`;
  };
  UI.statusZoom = () => {
    const z = $('#stZoom');
    if (z) z.value = Math.round(S.zoom * 100) + '%';
    UI.status();
  };

  UI.toast = (msg, ms = 2600) => {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 500);
    return t;
  };

  function contextMenu(x, y, items) {
    const m = document.createElement('div');
    m.className = 'ctx';
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    m.innerHTML = items.map(([l], i) => (l === '-' ? '<hr>' : `<button data-i="${i}">${l}</button>`)).join('');
    document.body.appendChild(m);
    const r = m.getBoundingClientRect();
    if (r.bottom > innerHeight) m.style.top = y - r.height + 'px';
    if (r.right > innerWidth) m.style.left = x - r.width + 'px';
    const close = () => { m.remove(); document.removeEventListener('pointerdown', off, true); };
    const off = (e) => { if (!m.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('pointerdown', off, true));
    m.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      close();
      items[+b.dataset.i][1]();
    });
  }
  UI.contextMenu = contextMenu;

  /* ---------------- dialogs ---------------- */
  UI.modal = (title, body, buttons = [], cls = '') =>
    new Promise((res) => {
      let resolve = res;
      const root = $('#modalRoot');
      const w = document.createElement('div');
      w.className = 'modal-wrap';
      w.innerHTML = `<div class="modal ${cls}" role="dialog" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="x" data-close aria-label="Close">✕</button></header><div class="mbody">${body}</div>${
        buttons.length ? `<footer>${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-b="${i}">${b.label}</button>`).join('')}</footer>` : ''
      }</div>`;
      root.appendChild(w);
      const close = (v) => { w.remove(); document.removeEventListener('keydown', kd, true); resolve(v); };
      const kd = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); close(null); }
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && !cls.includes('xl')) {
          const p = buttons.findIndex((b) => b.primary);
          if (p >= 0) { e.preventDefault(); e.stopPropagation(); w.querySelector(`[data-b="${p}"]`).click(); }
        }
      };
      document.addEventListener('keydown', kd, true);
      w.addEventListener('click', async (e) => {
        if (e.target === w || e.target.closest('[data-close]')) return close(null);
        // a row of choices (e.g. the export format): the clicked one becomes the choice
        const choice = e.target.closest('.seg > button');
        if (choice) choice.parentElement.querySelectorAll(':scope > button').forEach((x) => x.classList.toggle('on', x === choice));
        const b = e.target.closest('[data-b]');
        if (!b) return;
        const def = buttons[+b.dataset.b];
        const v = def.onClick ? await def.onClick(w) : def.value;
        if (v !== false) close(v ?? def.value ?? true);
      });
      w._close = close;
      // show the same dialog again, exactly as it was left (the 3D view keeps its scene this way)
      w._reopen = () => new Promise((r) => { resolve = r; root.appendChild(w); document.addEventListener('keydown', kd, true); });
      const f = w.querySelector('input,select,textarea');
      if (f) setTimeout(() => f.focus(), 30);
      if (UI._onModal) UI._onModal(w);
    });
  function sizeChartDialog(g) {
    const G = g.garment, u = S.doc.units || 'cm';
    const rows = Templates.chart(G, Templates.SIZES) || [];
    const t = Templates.get(G.tpl);
    UI.modal(
      `Size chart — ${t ? t.name : ''} (${G.fit})`,
      `<p class="muted">Graded from size ${esc(G.size)} with your changes applied to every size. Values in ${u === 'in' ? 'inches' : 'centimetres'}.</p>
      <table class="chart"><tr><th>Measurement</th>${Templates.SIZES.map((z) => `<th class="${z === G.size ? 'cur' : ''}">${z}</th>`).join('')}</tr>
      ${rows.map((r) => `<tr><td>${esc(r.label)}</td>${r.values.map((v, i) => `<td class="${Templates.SIZES[i] === G.size ? 'cur' : ''}">${v == null ? '–' : Templates.toUnits(v, u)}</td>`).join('')}</tr>`).join('')}</table>`,
      [{ label: 'Close', primary: true }],
      'wide'
    );
  }
  UI.sizeChart = sizeChartDialog;

  UI.confirm = (msg, ok = 'OK') => UI.modal('Please confirm', `<p>${esc(msg)}</p>`, [{ label: 'Cancel', value: false }, { label: ok, value: true, primary: true }]).then((v) => !!v);

  async function newDialog() {
    if (S.dirty && !(await UI.confirm('Start a new collection? Unsaved changes in this one will be lost (save first with ⌘S).', 'Start new'))) return;
    const v = await UI.modal(
      'New collection',
      `<label class="full">Collection name <input id="nName" value="Untitled Collection"></label>
       <label class="full">First page <select id="nSize">${PAGE_SIZES.map(([n, w, h], i) => `<option value="${i}">${n} (${w}×${h})</option>`).join('')}</select></label>`,
      [{ label: 'Cancel', value: null }, { label: 'Create', primary: true, onClick: (w) => ({ name: $('#nName', w).value, size: +$('#nSize', w).value }) }]
    );
    if (!v) return;
    const d = App.newDoc();
    d.name = v.name.trim() || 'Untitled Collection';
    const [, w, h] = PAGE_SIZES[v.size];
    Object.assign(d.pages[0], { width: w, height: h });
    App.load(d);
  }

  async function openFile() {
    if (S.dirty && !(await UI.confirm('Open another collection? Unsaved changes will be lost.', 'Open'))) return;
    const r = await Store.pick('.json,.atelier,application/json', 'text');
    if (!r) return;
    try {
      App.load(r.text, r.path || null);
      UI.toast('Opened ' + r.name);
    } catch (e) {
      UI.modal('Could not open file', `<p>${esc(e.message)}</p>`, [{ label: 'OK', primary: true }]);
    }
  }

  async function save(saveAs) {
    try {
      const res = await Store.save({ name: A.safeName(S.doc.name) + (Store.platform === 'mac' ? '.atelier' : '.atelier.json'), data: App.serialize(true), ext: 'json', path: saveAs ? null : S.filePath });
      if (res.ok) {
        if (res.path) S.filePath = res.path;
        S.dirty = false;
        UI.refresh();
        UI.toast('Saved ' + (res.name || ''));
      }
    } catch (e) {
      UI.toast('Save failed: ' + (e.message || e.code || e));
    }
  }
  UI.save = save;

  async function importPhotoDialog() {
    const r = await Store.pick('image/*', 'dataURL');
    if (!r) return;
    await App.importPhoto(r.dataURL, (r.name || 'Garment photo').replace(/\.[^.]+$/, ''));
  }
  UI.importPhoto = importPhotoDialog;

  /* after dragging the ruler along a known length in a photo */
  UI.calibrateDialog = async (id, a, b) => {
    const pg = App.page();
    const u = S.doc.units || 'cm';
    const v = await UI.modal(
      'Set the photo’s real size',
      `<p>How long is the line you just drew? Read it off the ruler or tape measure in the photo.</p>
      <div class="row"><input type="number" id="calLen" min="0.1" step="0.1" value="${u === 'in' ? 4 : 10}" style="width:110px">
        <select id="calUnit"><option value="cm" ${u !== 'in' ? 'selected' : ''}>cm</option><option value="in" ${u === 'in' ? 'selected' : ''}>inches</option></select></div>
      ${pg.pxPerCm ? `<label class="chk"><input type="checkbox" id="calMatch" checked> Resize the photo to this page’s scale, so it lines up with garments from the Library</label>` : '<p class="muted">This will also set the scale for the page.</p>'}
      <p class="muted">Tip: measure along the longest stretch of ruler you can see. The longer the line, the more accurate the scale.</p>`,
      [{ label: 'Cancel', value: null }, { label: 'Set scale', primary: true, onClick: (w) => ({ len: +$('#calLen', w).value, unit: $('#calUnit', w).value, match: $('#calMatch', w) ? $('#calMatch', w).checked : false }) }]
    );
    if (!v || !(v.len > 0)) return;
    const cm = Templates.fromUnits(v.len, v.unit);
    if (!App.calibrate(id, a, b, cm, { matchPage: v.match })) return UI.toast('That line was too short — try again over a longer length.');
    S.calib = null;
    S.ruler = null;
    S.sel = [id];
    if (UI._calibToast) UI._calibToast.remove();
    App.commit();
    const o = App.obj(id);
    UI.toast(`Scale set — the whole photo is ${Templates.fmt(o.realW, S.doc.units)} × ${Templates.fmt((o.realW * o.h) / o.w, S.doc.units)}. Measure with the Ruler (U), or trace over it.`, 6000);
  };

  async function scaleBarDialog() {
    const pg = App.page();
    if (!pg.pxPerCm) return UI.toast('Add a garment, a croquis, or a photo with its scale set first, so the ruler knows how big a centimetre is.', 5000);
    const v = await UI.modal(
      'Ruler scale bar',
      `<p>Adds a ruler drawn at this page’s scale (1 cm = ${A.round(pg.pxPerCm, 2)} px). Put it next to your designs so printed sheets show their real size.</p>
      <label>Length <select id="sbLen">${[5, 10, 15, 20, 30, 50, 100].map((n) => `<option value="${n}" ${n === 10 ? 'selected' : ''}>${n} cm</option>`).join('')}</select></label>`,
      [{ label: 'Cancel', value: null }, { label: 'Add', primary: true, onClick: (w) => +$('#sbLen', w).value }]
    );
    if (v) App.addScaleBar(v);
  }

  async function placeImageDialog() {
    const r = await Store.pick('image/*', 'dataURL');
    if (r) App.placeImage(r.dataURL);
  }

  async function exportDialog() {
    const pg = App.page();
    const v = await UI.modal(
      'Export',
      `<div class="seg full" id="exFmt">${['PNG', 'JPG', 'PDF', 'SVG'].map((f, i) => `<button data-f="${f}" class="${i === 0 ? 'on' : ''}">${f}</button>`).join('')}</div>
       <label class="full">Resolution <select id="exScale"><option value="1">1× (${pg.width}×${pg.height})</option><option value="2" selected>2× — sharp on Retina</option><option value="3">3× — print quality</option><option value="4">4×</option></select></label>
       <label class="full">Pages <select id="exPages"><option value="cur">This page — ${esc(pg.name)}</option><option value="all">Whole collection (${S.doc.pages.length} pages)</option></select></label>
       <label class="chk"><input type="checkbox" id="exTrans"> Transparent background (PNG)</label>
       <label class="chk"><input type="checkbox" id="exDims" ${S.showDims ? 'checked' : ''}> Include measurements on garments</label>
       <p class="muted">PDF puts each page on its own sheet — perfect for a lookbook or a portfolio. SVG keeps everything as editable vectors for other apps.</p>`,
      [{ label: 'Cancel', value: null }, { label: 'Export', primary: true, onClick: (w) => ({ fmt: $('#exFmt .on', w).dataset.f, scale: +$('#exScale', w).value, pages: $('#exPages', w).value, trans: $('#exTrans', w).checked, dims: $('#exDims', w).checked }) }]
    );
    if (!v) return;
    const pages = v.pages === 'all' ? S.doc.pages : [pg];
    const base = A.safeName(S.doc.name);
    try {
      UI.status('Exporting…');
      if (v.fmt === 'PDF') {
        const cs = [];
        for (const p of pages) cs.push({ canvas: await App.rasterize(p, v.scale, { bg: '#ffffff', dims: v.dims }), w: p.width, h: p.height });
        const blob = await App.canvasToPDF(cs);
        return done(await Store.save({ name: `${base}${pages.length === 1 ? ' - ' + A.safeName(pg.name) : ''}.pdf`, data: blob, ext: 'pdf' }));
      }
      for (const p of pages) {
        const nm = `${base} - ${A.safeName(p.name)}`;
        if (v.fmt === 'SVG') { done(await Store.save({ name: nm + '.svg', data: App.pageSVG(p, { dims: v.dims }), ext: 'svg' })); continue; }
        const c = await App.rasterize(p, v.scale, { transparent: v.fmt === 'PNG' && v.trans, bg: v.fmt === 'JPG' ? '#ffffff' : null, dims: v.dims });
        const blob = await new Promise((r) => c.toBlob(r, v.fmt === 'PNG' ? 'image/png' : 'image/jpeg', 0.92));
        done(await Store.save({ name: nm + (v.fmt === 'PNG' ? '.png' : '.jpg'), data: blob, ext: v.fmt === 'PNG' ? 'png' : 'jpg' }));
      }
    } catch (e) {
      UI.toast('Export failed: ' + (e.message || e.code || e));
    }
    function done(r) { if (r && r.ok) UI.toast('Exported ' + (r.name || '')); }
  }

  function shortcutsDialog() {
    const rows = [
      ['Tools', 'V select · A direct select · W reshape · C cut away · D distress · P pen · B brush · R rectangle · E ellipse · L line · T type · K fill bucket · I eyedropper · U measuring tape · H hand · Z zoom'],
      ['Symmetry', 'M toggles mirrored drawing across the page centre. A pen path that starts and ends on the centre line joins into one symmetric shape.'],
      ['Move', 'Arrow keys nudge 1px · Shift+arrows 10px · Alt-drag duplicates · Space-drag pans'],
      ['Zoom', `${CMD}+ / ${CMD}− · ${CMD}0 fit · ${CMD}1 actual size · pinch or ${CMD}-scroll`],
      ['Edit', `${CMD}Z undo · ${SH}${CMD}Z redo · ${CMD}C/X/V · ${CMD}D duplicate · ⌫ delete`],
      ['Arrange', `${CMD}G group · ${SH}${CMD}G ungroup · ${CMD}] forward · ${CMD}[ backward · add ${SH} for front/back`],
      ['Brush', '[ and ] change the size of the brush, the reshape brush and the distress brush'],
      ['File', `${CMD}S save · ${SH}${CMD}S save as · ${CMD}O open · ${CMD}E export · ${SH}${CMD}T tech pack`],
    ];
    UI.modal('Keyboard shortcuts', `<table class="kbd">${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`, [{ label: 'Got it', primary: true }], 'wide');
  }

  function welcomeDialog() {
    UI.modal(
      'Welcome to Atelier',
      `<div class="welcome">
        <p class="lead">Your own studio for fashion design: sketch, build flats, choose fabrics and send out tech packs.</p>
        <ol>
          <li><b>Start from a figure or a flat.</b> In <b>Library</b> (bottom right), pick Womenswear, Menswear or Unisex and a size, then add a croquis or any of 90+ garments. Each is drawn to real measurements that you can edit in Properties.</li>
          <li><b>Draw with symmetry.</b> Press <b>M</b>. Pen (P) and brush (B) strokes are mirrored, so garments come out even.</li>
          <li><b>Choose material and colour.</b> Select a garment and pick a real material (denim, silk satin, jersey, leather…) and colour in <b>Properties › Material &amp; colour</b>. Or use <b>Fabrics</b> and the <b>Fill bucket (K)</b>.</li>
          <li><b>Make it yours.</b> Draw your own outline and choose <b>Make into garment</b>, pull any garment's shape with <b>Reshape (W)</b>, cut parts away with <b>Cut away (C)</b>, and fade, rip or fray it with <b>Distress (D)</b>.</li>
          <li><b>See it in 3D.</b> <b>View in 3D</b> (${SH}${CMD}F) drapes your garments in their real fabric; edit, reshape and distress them right there.</li>
          <li><b>Make colourways.</b> Duplicate a page (Page menu), then change colours in <b>Swatches › Colourway</b>.</li>
          <li><b>Share it.</b> Export to PNG, JPG, PDF or SVG, or make a <b>Tech pack</b> with measurements and notes.</li>
        </ol>
        <p>New here? <b>Help › Atelier tutorial</b> walks through every tool and button.</p>
        <p class="muted">Your work autosaves on this computer. Use ${CMD}S to keep a file you can back up or send to someone.</p>
      </div>`,
      [{ label: 'Start designing', primary: true }],
      'wide'
    );
  }

  /* ---------------- text editing ---------------- */
  UI.beginTextEdit = (id, isNew = false) => {
    const o = App.obj(id);
    if (!o) return;
    S.editingId = id;
    S.sel = [id];
    App.render();
    const ta = $('#textEditor');
    const W = App.worldOf(id);
    const sc = Math.hypot(W[0], W[1]) * S.zoom;
    const p = App.toScreen(A.M.apply(W, { x: 0, y: -o.size * 0.86 }));
    Object.assign(ta.style, {
      left: p.x + 'px',
      top: p.y + 'px',
      fontFamily: o.font,
      fontSize: o.size * sc + 'px',
      fontWeight: o.weight,
      fontStyle: o.italic ? 'italic' : 'normal',
      lineHeight: o.lh || 1.2,
      letterSpacing: (o.tracking || 0) * sc + 'px',
      color: o.fill.type === 'solid' ? o.fill.color : '#1a1a1a',
      textAlign: o.align || 'left',
      transform: `rotate(${A.M.angle(W)}deg)`,
      transformOrigin: '0 0',
    });
    ta.value = o.text;
    ta.hidden = false;
    const fitTa = () => {
      ta.style.width = '10px';
      ta.style.height = '10px';
      ta.style.width = Math.max(40, ta.scrollWidth + 8) + 'px';
      ta.style.height = ta.scrollHeight + 'px';
    };
    fitTa();
    ta.oninput = () => { o.text = ta.value; fitTa(); };
    ta.focus();
    if (!isNew) ta.select();
    setTimeout(() => {
      if (document.activeElement !== ta && S.editingId === id) ta.focus();
    }, 0);
    ta._isNew = isNew;
  };
  UI.endTextEdit = () => {
    const ta = $('#textEditor');
    const id = S.editingId;
    if (!id) return;
    S.editingId = null;
    ta.hidden = true;
    const o = App.obj(id);
    if (o && !o.text.trim()) {
      const f = App.find(id);
      f.list.splice(f.list.indexOf(o), 1);
      S.sel = [];
    }
    App.commit();
  };

  /* ---------------- keyboard ---------------- */
  const inField = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key;
      if (S.editingId) {
        if (k === 'Escape' || (k === 'Enter' && mod)) { e.preventDefault(); UI.endTextEdit(); }
        return;
      }
      if ($('.modal-wrap')) return;
      if (inField(e.target)) {
        if (k === 'Escape') e.target.blur();
        return;
      }
      const lower = k.toLowerCase();
      if (mod) {
        const map = {
          z: e.shiftKey ? 'redo' : 'undo', y: 'redo', d: 'duplicate', g: e.shiftKey ? 'ungroup' : 'group',
          a: e.shiftKey ? 'deselect' : 'selectAll', s: e.shiftKey ? 'saveAs' : 'save', o: 'open', n: 'new', e: 'export',
          ']': e.shiftKey ? 'front' : 'forward', '}': 'front', '[': e.shiftKey ? 'back' : 'backward', '{': 'back',
          '0': 'fit', '1': 'actual', '=': 'zoomIn', '+': 'zoomIn', '-': 'zoomOut', "'": e.shiftKey ? 'snap' : 'grid', '"': 'snap',
          '2': e.altKey ? 'unlockAll' : 'lock', '3': e.altKey ? 'showAll' : 'hide',
          p: e.shiftKey ? 'place' : null, t: e.shiftKey ? 'techpack' : null, f: e.shiftKey ? 'fitting' : null,
        };
        const c = map[lower] || map[k] || (e.code === 'Digit2' ? (e.altKey ? 'unlockAll' : 'lock') : e.code === 'Digit3' ? (e.altKey ? 'showAll' : 'hide') : null);
        if (c) { e.preventDefault(); UI.cmd(c); }
        return; // copy/cut/paste are handled by clipboard events
      }
      if (k === ' ') {
        if (!S.space) { S.space = true; document.body.classList.add('space'); }
        e.preventDefault();
        return;
      }
      if (k === 'Escape') {
        if (S.pen) return App.cancelPen();
        return App.deselect();
      }
      if (k === 'Enter' && S.pen) return App.finishPen(false);
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); return App.deleteSel(); }
      if (k.startsWith('Arrow')) {
        e.preventDefault();
        if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight')) return UI.cmd(k === 'ArrowLeft' ? 'prevPage' : 'nextPage');
        const s = e.shiftKey ? 10 : 1;
        return App.nudge(k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0);
      }
      if (S.tool === 'distress' && (k === '[' || k === ']')) {
        S.wearOpt.sizes[S.wearOpt.kind] = A.clamp(+(App.wearSize(S.wearOpt.kind) * (k === ']' ? 1.2 : 0.83)).toFixed(1), 0.5, 20);
        App.renderOverlay();
        return buildOptions();
      }
      if (S.tool === 'reshape' && (k === '[' || k === ']')) {
        S.reshape.r = A.clamp(+(S.reshape.r * (k === ']' ? 1.2 : 0.83)).toFixed(1), 2, 30);
        App.renderOverlay();
        return buildOptions();
      }
      if (S.tool === 'brush' && (k === '[' || k === ']')) {
        S.brush.size = A.clamp(+(S.brush.size * (k === ']' ? 1.25 : 0.8)).toFixed(1), 0.5, 120);
        return buildOptions();
      }
      if (e.shiftKey && lower === 'm') return UI.cmd('dims');
      if (e.shiftKey && lower === 'h') return UI.cmd('flipH');
      if (e.shiftKey && lower === 'v') return UI.cmd('flipV');
      if (k === '?') return shortcutsDialog();
      const toolKeys = { f: 'piece', u: 'ruler', v: 'select', a: 'direct', w: 'reshape', c: 'scissors', d: 'distress', p: 'pen', b: 'brush', r: 'rect', e: 'ellipse', l: 'line', t: 'text', k: 'bucket', i: 'eyedropper', h: 'hand', z: 'zoom' };
      if (toolKeys[lower] && !e.altKey) return UI.setTool(toolKeys[lower]);
      if (lower === 'm') return UI.cmd('symmetry');
      if (lower === 'x') {
        S.target = S.target === 'fill' ? 'stroke' : 'fill';
        return UI.refresh();
      }
    });
    document.addEventListener('keyup', (e) => {
      if (e.key === ' ') { S.space = false; document.body.classList.remove('space'); }
    });
    window.addEventListener('blur', () => { S.space = false; document.body.classList.remove('space'); });

    // clipboard
    document.addEventListener('copy', (e) => {
      if (inField(e.target) || S.editingId || !S.sel.length) return;
      const t = App.copy();
      if (t) { e.clipboardData.setData('text/plain', t); e.preventDefault(); }
    });
    document.addEventListener('cut', (e) => {
      if (inField(e.target) || S.editingId || !S.sel.length) return;
      const t = App.cut();
      if (t) { e.clipboardData.setData('text/plain', t); e.preventDefault(); }
    });
    document.addEventListener('paste', async (e) => {
      if (inField(e.target) || S.editingId) return;
      const items = [...(e.clipboardData ? e.clipboardData.items : [])];
      const img = items.find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (img) {
        e.preventDefault();
        return App.placeImage(await A.readAsDataURL(img.getAsFile()));
      }
      const txt = e.clipboardData && e.clipboardData.getData('text/plain');
      if (txt && txt.startsWith('ATELIER-CLIP:')) {
        e.preventDefault();
        try { return App.paste(JSON.parse(txt.slice(13))); } catch (_) {}
      }
      if (S.clipboard) { e.preventDefault(); App.paste(); }
    });
  }

  /* ---------------- drag & drop files ---------------- */
  function bindDrop() {
    const wrap = $('#canvasWrap');
    wrap.addEventListener('dragover', (e) => {
      if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); wrap.classList.add('dropping'); }
    });
    wrap.addEventListener('dragleave', () => wrap.classList.remove('dropping'));
    wrap.addEventListener('drop', async (e) => {
      wrap.classList.remove('dropping');
      const files = [...e.dataTransfer.files];
      if (!files.length) return;
      e.preventDefault();
      const at = App.pagePoint(e);
      for (const f of files) {
        if (f.type.startsWith('image/')) await App.placeImage(await A.readAsDataURL(f), at);
        else if (/\.(json|atelier)$/i.test(f.name)) {
          if (S.dirty && !(await UI.confirm('Open ' + f.name + '? Unsaved changes will be lost.', 'Open'))) return;
          try { App.load(await A.readAsText(f)); } catch (err) { UI.toast(err.message); }
        }
      }
    });
  }

  /* ---------------- init ---------------- */
  UI.init = () => {
    ready = true;
    buildMenus();
    bindOptions();
    bindProps();
    bindBottom();
    bindPages();
    bindKeys();
    $('#zoomctl').addEventListener('click', (e) => { const b = e.target.closest('[data-cmd]'); if (b) UI.cmd(b.dataset.cmd); });
    // keep pointer events on the zoom buttons from starting a drawing on the page underneath
    $('#zoomctl').addEventListener('pointerdown', (e) => e.stopPropagation());
    bindDrop();
    $('#toolbar').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) return UI.setTool(b.dataset.tool);
      if (b.dataset.cmd) return UI.cmd(b.dataset.cmd);
      if (b.dataset.target) {
        if (S.target === b.dataset.target) {
          // second click opens a colour picker for it
          const inp = $('#fsPicker');
          const st = currentStyle();
          inp.value = S.target === 'fill' ? (st.fill.type === 'solid' ? st.fill.color : '#ffffff') : st.stroke.color && st.stroke.color !== 'none' ? st.stroke.color : '#1a1a1a';
          inp.click();
        }
        S.target = b.dataset.target;
        return UI.refresh();
      }
      if (b.dataset.fs === 'swap') {
        const sel = App.selObjs();
        const swap = (o) => {
          const f = o.fill && o.fill.type === 'solid' ? o.fill.color : null;
          const s = o.stroke && o.stroke.color !== 'none' && o.stroke.width > 0 ? o.stroke.color : null;
          o.fill = s ? { type: 'solid', color: s } : { type: 'none' };
          o.stroke = { ...(o.stroke || { dash: 'solid' }), color: f || 'none', width: (o.stroke && o.stroke.width) || 2 };
        };
        if (sel.length) { sel.forEach((o) => leaves(o, (l) => l.type !== 'image' && swap(l))); return App.commit(); }
        swap(S.style);
        return UI.refresh();
      }
      if (b.dataset.fs === 'none') {
        const sel = App.selObjs();
        if (S.target === 'fill') {
          sel.forEach((o) => leaves(o, (l) => (l.fill = { type: 'none' })));
          S.style.fill = { type: 'none' };
        } else {
          sel.forEach((o) => leaves(o, (l) => l.stroke && (l.stroke.color = 'none')));
          S.style.stroke.color = 'none';
        }
        return sel.length ? App.commit() : UI.refresh();
      }
    });
    $('#fsPicker').addEventListener('input', (e) => UI.applyColor(e.target.value, false));
    $('#fsPicker').addEventListener('change', (e) => UI.applyColor(e.target.value, true));
    $('#docName').addEventListener('change', (e) => {
      S.doc.name = e.target.value.trim() || 'Untitled Collection';
      App.commit();
    });
    $('#docName').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('#stZoom').addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      if (v > 0) App.setZoom(v / 100);
    });
    $('#textEditor').addEventListener('blur', () => UI.endTextEdit());
    $('#stage').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const has = S.sel.length > 0;
      contextMenu(e.clientX, e.clientY, [
        ...(has
          ? [['Copy', () => App.copy()], ['Duplicate', () => App.duplicate()], ['Group', App.group], ['Ungroup', App.ungroup], ['Bring to front', () => App.arrange('front')], ['Send to back', () => App.arrange('back')], ['Flip horizontal', () => App.flip('h')], ['Lock', () => App.setFlag('locked', true)], ['Delete', App.deleteSel]]
          : []),
        ...(S.clipboard ? [['Paste', () => App.paste()]] : []),
        ['Select all', App.selectAll],
        ['Fit page', App.fit],
      ]);
    });
    window.addEventListener('beforeunload', (e) => {
      if (S.dirty && Store.platform === 'mac') { e.preventDefault(); e.returnValue = ''; }
    });
    // Claude desktop install button, when available
    Store.ready.then(async () => {
      const d = Store.desktop;
      try {
        if (d && d.install) {
          const st = await d.install.state();
          if (st === 'available') {
            const b = $('#installBtn');
            b.hidden = false;
            b.onclick = async () => { try { await d.install.request(); } catch (e) { UI.toast('Install was not completed'); } };
          }
        }
      } catch (e) { /* not available */ }
      if (Store.platform === 'web' && !Store.downloads && window.claude) UI.status('Saving files is not available in this view');
    });
    if (window.atelierNative) {
      window.atelierNative.onMenu((c) => UI.cmd(c));
      window.atelierNative.onOpenFile(async (f) => {
        if (S.dirty && !(await UI.confirm('Open ' + f.name + '? Unsaved changes will be lost.', 'Open'))) return;
        try { App.load(f.text, f.path); } catch (e) { UI.toast(e.message); }
      });
    }
    document.body.dataset.tool = S.tool;
    UI.refresh();
    buildOptions();
    UI.status();
    Store.kvGet('welcomed').then((v) => {
      if (!v) { welcomeDialog(); Store.kvSet('welcomed', '1'); }
    });
  };
})();
