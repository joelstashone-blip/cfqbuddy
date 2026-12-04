/* Atelier — tech pack: a one-sheet spec with the design, fabrics, colours and a size chart. */
(function () {
  const TP = (window.TechPack = {});
  const $ = (s, r = document) => r.querySelector(s);
  const esc = A.esc;
  const W = 1100, H = 850;

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const defaults = (pg) => ({
    style: pg.name,
    number: '',
    season: '',
    designer: '',
    category: '',
    date: today(),
    description: '',
    trims: '',
    notes: '',
    sizes: 'XS, S, M, L, XL',
    unit: 'cm',
    rows: [
      ['Body length (HPS)', '', '', '', '', '', '1'],
      ['Chest width', '', '', '', '', '', '1'],
      ['Waist width', '', '', '', '', '', '1'],
      ['Sleeve length', '', '', '', '', '', '0.5'],
      ['Hem width', '', '', '', '', '', '1'],
    ],
  });

  const sizesOf = (t) => t.sizes.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8);

  /* garments drawn from the Library on a page (they carry real measurements) */
  const garmentsOn = (pg) => pg.objects.filter((o) => o.type === 'group' && o.garment && Templates.get(o.garment.tpl));

  /* fill the points-of-measure table from a garment, graded across the chosen sizes */
  function fillFromGarment(t, g) {
    const G = g.garment;
    let sizes = sizesOf(t).filter((z) => Templates.SIZES.includes(z.toUpperCase())).map((z) => z.toUpperCase());
    if (!sizes.length) {
      const i = Templates.SIZES.indexOf(G.size);
      sizes = Templates.SIZES.slice(Math.max(0, i - 2), Math.max(0, i - 2) + 5);
    }
    t.sizes = sizes.join(', ');
    const rows = Templates.chart(G, sizes) || [];
    const inch = t.unit === 'in';
    t.rows = rows.map((r) => [r.label, ...r.values.map((v) => (v == null ? '' : String(Templates.toUnits(v, t.unit)))), inch ? '0.5' : '1']);
    const tpl = Templates.get(G.tpl);
    if (!t.category && tpl) t.category = `${{ women: 'Womenswear', men: 'Menswear', unisex: 'Unisex' }[G.fit]} · ${tpl.cat}`;
    const mats = [...new Set(App.usedFabrics(App.page()).filter((f) => f.material).map((f) => Fabrics.material(f.material)).filter(Boolean))];
    if (!t.description && tpl) t.description = `${tpl.name}${mats.length ? ' in ' + mats.map((m) => m.name.toLowerCase()).join(' and ') : ''}. Base size ${G.size}.`;
    const stitches = new Set();
    const walkSt = (o) => (o.children ? o.children.forEach(walkSt) : o.stroke && Stitches.get(o.stroke.dash) && Stitches.get(o.stroke.dash)[2] !== 'Lines' && o.stroke.color !== 'none' && stitches.add(Stitches.name(o.stroke.dash)));
    App.page().objects.forEach(walkSt);
    if (!t.notes && (mats.length || stitches.size))
      t.notes = [...mats.map((m) => `${m.name}: ${m.fibre}, ${m.weight}. Care: ${m.care}.`), stitches.size ? `Stitching: ${[...stitches].join(', ')}.` : ''].filter(Boolean).join('\n');
  }

  function formHTML(t) {
    const gs = garmentsOn(App.page());
    const sizes = sizesOf(t);
    const f = (k, label, ph = '') => `<label>${label}<input data-tp="${k}" value="${esc(t[k] || '')}" placeholder="${esc(ph)}"></label>`;
    const ta = (k, label, ph = '') => `<label class="full">${label}<textarea data-tp="${k}" rows="3" placeholder="${esc(ph)}">${esc(t[k] || '')}</textarea></label>`;
    return `<div class="tp-form">
      <div class="grid2">${f('style', 'Style name')}${f('number', 'Style #', 'e.g. SS27-014')}${f('season', 'Season', 'e.g. Spring/Summer 2027')}${f('designer', 'Designer')}${f('category', 'Category', 'e.g. Womenswear · Tops')}${f('date', 'Date')}</div>
      ${ta('description', 'Description', 'Relaxed boxy tee with dropped shoulder, ribbed crew neck…')}
      ${ta('trims', 'Trims & details', 'Woven main label at CB neck, 2× 11mm horn buttons…')}
      ${ta('notes', 'Construction notes', 'Twin-needle topstitch at hem and sleeve 2cm…')}
      <div class="grid2">${f('sizes', 'Sizes (comma separated)')}<label>Unit<select data-tp="unit">${['cm', 'in'].map((u) => `<option ${t.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label></div>
      <h5>Points of measure</h5>
      ${gs.length ? `<div class="row tp-fill"><select id="tpGarment">${gs.map((g, i) => `<option value="${i}">${esc(g.name)}</option>`).join('')}</select><button class="mini accent" data-fillg>Fill from garment</button></div>` : '<p class="muted">Tip: add a garment from the Library and its real measurements can fill this table for every size.</p>'}
      <div class="tp-table-wrap"><table class="tp-table"><thead><tr><th>Point of measure</th>${sizes.map((s) => `<th>${esc(s)}</th>`).join('')}<th>Tol ±</th><th></th></tr></thead><tbody>
      ${t.rows
        .map(
          (r, i) =>
            `<tr><td><input data-row="${i}" data-col="0" value="${esc(r[0] || '')}"></td>${sizes.map((_, j) => `<td><input data-row="${i}" data-col="${j + 1}" value="${esc(r[j + 1] || '')}"></td>`).join('')}<td><input data-row="${i}" data-col="tol" value="${esc(r[r.length - 1] || '')}"></td><td><button class="mini" data-delrow="${i}">✕</button></td></tr>`
        )
        .join('')}
      </tbody></table></div><button class="mini" data-addrow>+ Add measurement</button></div>`;
  }

  /* ---------- canvas drawing ---------- */
  function wrap(ctx, text, x, y, maxW, lh, maxLines = 99) {
    const paras = String(text || '').split('\n');
    let lines = 0;
    for (const para of paras) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) {
          if (lines >= maxLines) return y;
          ctx.fillText(line, x, y);
          y += lh;
          lines++;
          line = w;
        } else line = test;
      }
      if (lines >= maxLines) return y;
      ctx.fillText(line, x, y);
      y += lh;
      lines++;
    }
    return y;
  }
  const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
  const SERIF = "Didot, 'Bodoni 72', Georgia, serif";

  TP.draw = async (pg, t, scale = 2) => {
    const c = document.createElement('canvas');
    c.width = W * scale;
    c.height = H * scale;
    const x = c.getContext('2d');
    x.scale(scale, scale);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, W, H);
    // header
    x.fillStyle = '#16161a';
    x.fillRect(0, 0, W, 76);
    x.fillStyle = '#e0457b';
    x.fillRect(0, 76, W, 3);
    x.fillStyle = '#bdbdc6';
    x.font = `600 11px ${SANS}`;
    x.fillText('TECH PACK', 30, 26);
    x.fillStyle = '#fff';
    x.font = `400 30px ${SERIF}`;
    x.fillText(t.style || pg.name, 30, 60, 620);
    x.textAlign = 'right';
    x.font = `500 13px ${SANS}`;
    x.fillStyle = '#fff';
    x.fillText(t.number ? 'Style # ' + t.number : '', W - 30, 32);
    x.fillStyle = '#bdbdc6';
    x.fillText([t.season, t.date].filter(Boolean).join('  ·  '), W - 30, 56);
    x.textAlign = 'left';

    // artwork
    const box = { x: 30, y: 100, w: 520, h: 470 };
    x.strokeStyle = '#e3e3e8';
    x.lineWidth = 1;
    x.strokeRect(box.x + 0.5, box.y + 0.5, box.w, box.h);
    try {
      const art = await App.rasterize(pg, 2, { bg: '#ffffff' });
      const s = Math.min((box.w - 30) / pg.width, (box.h - 40) / pg.height);
      const dw = pg.width * s, dh = pg.height * s;
      x.drawImage(art, box.x + (box.w - dw) / 2, box.y + 10 + (box.h - 40 - dh) / 2, dw, dh);
    } catch (e) {
      /* leave blank */
    }
    x.fillStyle = '#7a7a86';
    x.font = `500 11px ${SANS}`;
    x.fillText('ARTWORK — ' + pg.name.toUpperCase(), box.x + 12, box.y + box.h - 12);

    // right column
    let y = 110;
    const RX = 580, RW = W - 30 - RX;
    const label = (s) => {
      x.fillStyle = '#e0457b';
      x.font = `700 10.5px ${SANS}`;
      x.fillText(s.toUpperCase(), RX, y);
      y += 16;
    };
    x.font = `400 13px ${SANS}`;
    const info = [['Designer', t.designer], ['Category', t.category], ['Season', t.season]].filter(([, v]) => v);
    if (info.length) {
      for (const [k, v] of info) {
        x.fillStyle = '#7a7a86';
        x.font = `500 12px ${SANS}`;
        x.fillText(k, RX, y);
        x.fillStyle = '#16161a';
        x.font = `400 13px ${SANS}`;
        x.fillText(v, RX + 90, y, RW - 90);
        y += 19;
      }
      y += 10;
    }
    const fabrics = App.usedFabrics(pg).slice(0, 4);
    if (fabrics.length) {
      label('Fabrics');
      for (const f of fabrics) {
        try {
          const img = await A.loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Fabrics.swatchSVG(f, S.doc.assets, 80)));
          x.drawImage(img, RX, y - 4, 34, 34);
        } catch (e) { /* skip */ }
        x.strokeStyle = '#d8d8de';
        x.strokeRect(RX + 0.5, y - 3.5, 33, 33);
        x.fillStyle = '#16161a';
        x.font = `500 13px ${SANS}`;
        x.fillText(f.name, RX + 46, y + 10, RW - 46);
        x.fillStyle = '#7a7a86';
        x.font = `400 11px ${SANS}`;
        const mat = f.material && Fabrics.material(f.material);
        x.fillText(mat ? `${mat.fibre} · ${mat.weight}` : (Fabrics.kinds[f.kind] || {}).label || '', RX + 46, y + 25, RW - 46);
        y += 42;
      }
      y += 4;
    }
    const pageCols = (() => {
      const cur = S.doc.active;
      const i = S.doc.pages.indexOf(pg);
      S.doc.active = i;
      const cs = App.usedColors(true).filter((c) => c !== '#1a1a1a' && c !== '#ffffff');
      S.doc.active = cur;
      return cs.slice(0, 8);
    })();
    if (pageCols.length) {
      label('Colours');
      pageCols.forEach((col, i) => {
        const cx = RX + (i % 4) * (RW / 4), cy = y + Math.floor(i / 4) * 40;
        x.fillStyle = col;
        x.fillRect(cx, cy - 4, 26, 26);
        x.strokeStyle = '#d8d8de';
        x.strokeRect(cx + 0.5, cy - 3.5, 25, 25);
        x.fillStyle = '#16161a';
        x.font = `500 11px ${SANS}`;
        x.fillText(col.toUpperCase(), cx + 32, cy + 13);
      });
      y += Math.ceil(pageCols.length / 4) * 40 + 4;
    }
    if (t.description) {
      label('Description');
      x.fillStyle = '#16161a';
      x.font = `400 13px ${SANS}`;
      y = wrap(x, t.description, RX, y, RW, 18, 5) + 8;
    }
    if (t.trims && y < 540) {
      label('Trims & details');
      x.fillStyle = '#16161a';
      x.font = `400 13px ${SANS}`;
      y = wrap(x, t.trims, RX, y, RW, 18, Math.max(1, Math.floor((570 - y) / 18))) + 8;
    }

    // measurement table
    const sizes = sizesOf(t);
    const TX = 30, TY = 600, TW = 680;
    x.fillStyle = '#e0457b';
    x.font = `700 10.5px ${SANS}`;
    x.fillText(`POINTS OF MEASURE (${t.unit || 'cm'})`, TX, TY - 10);
    const cols = sizes.length + 2;
    const firstW = 210, colW = (TW - firstW) / (cols - 1);
    const rowH = 24;
    const rows = t.rows.filter((r) => r.some((v) => v)).slice(0, 8);
    x.fillStyle = '#16161a';
    x.fillRect(TX, TY, TW, rowH);
    x.fillStyle = '#fff';
    x.font = `600 11.5px ${SANS}`;
    x.fillText('Point of measure', TX + 8, TY + 16);
    x.textAlign = 'center';
    sizes.forEach((s, i) => x.fillText(s, TX + firstW + colW * i + colW / 2, TY + 16));
    x.fillText('Tol ±', TX + firstW + colW * sizes.length + colW / 2, TY + 16);
    rows.forEach((r, ri) => {
      const ry = TY + rowH * (ri + 1);
      x.fillStyle = ri % 2 ? '#f6f6f8' : '#ffffff';
      x.fillRect(TX, ry, TW, rowH);
      x.fillStyle = '#16161a';
      x.font = `400 12px ${SANS}`;
      x.textAlign = 'left';
      x.fillText(r[0] || '', TX + 8, ry + 16, firstW - 14);
      x.textAlign = 'center';
      sizes.forEach((_, i) => x.fillText(r[i + 1] || '', TX + firstW + colW * i + colW / 2, ry + 16, colW - 6));
      x.fillText(r[r.length - 1] || '', TX + firstW + colW * sizes.length + colW / 2, ry + 16, colW - 6);
    });
    x.textAlign = 'left';
    x.strokeStyle = '#d8d8de';
    x.strokeRect(TX + 0.5, TY + 0.5, TW, rowH * (rows.length + 1));

    // notes
    const NX = 740, NW = W - 30 - NX;
    x.fillStyle = '#e0457b';
    x.font = `700 10.5px ${SANS}`;
    x.fillText('CONSTRUCTION NOTES', NX, TY - 10);
    x.fillStyle = '#16161a';
    x.font = `400 12.5px ${SANS}`;
    wrap(x, t.notes || '—', NX, TY + 14, NW, 17, 11);

    // footer
    x.fillStyle = '#a0a0aa';
    x.font = `400 10px ${SANS}`;
    x.fillText(`${S.doc.name}  ·  made with Atelier`, 30, H - 16);
    return c;
  };

  TP.open = async () => {
    const pg = App.page();
    const t = (pg.techpack = Object.assign(defaults(pg), pg.techpack || {}));
    let preview;
    const body = `<div class="tp"><div class="tp-left" id="tpForm">${formHTML(t)}</div><div class="tp-right"><div class="tp-prev"><canvas id="tpCanvas"></canvas></div><p class="muted">The preview updates as you type. The artwork is the current page, ${esc(pg.name)}.</p></div></div>`;
    UI._onModal = (w) => {
      UI._onModal = null;
      preview = w;
      const redraw = A.debounce(async () => {
        const c = await TP.draw(pg, t, 1);
        const cv = $('#tpCanvas', w);
        if (!cv) return;
        cv.width = c.width;
        cv.height = c.height;
        cv.getContext('2d').drawImage(c, 0, 0);
      }, 250);
      const form = $('#tpForm', w);
      form.addEventListener('input', (e) => {
        const el = e.target;
        if (el.dataset.tp) {
          t[el.dataset.tp] = el.value;
          if (el.dataset.tp === 'sizes') { /* rebuild table on change */ }
        }
        if (el.dataset.row != null) {
          const r = t.rows[+el.dataset.row];
          const col = el.dataset.col;
          if (col === 'tol') r[r.length - 1] = el.value;
          else r[+col] = el.value;
        }
        S.dirty = true;
        redraw();
      });
      form.addEventListener('change', (e) => {
        if (e.target.dataset.tp === 'sizes') {
          const n = sizesOf(t).length;
          t.rows = t.rows.map((r) => {
            const tol = r[r.length - 1];
            const vals = r.slice(1, -1);
            while (vals.length < n) vals.push('');
            return [r[0], ...vals.slice(0, n), tol];
          });
          form.innerHTML = formHTML(t);
        }
      });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-fillg')) {
          const g = garmentsOn(pg)[+$('#tpGarment', w).value];
          if (g) fillFromGarment(t, g);
        }
        if (b.hasAttribute('data-addrow')) t.rows.push(['', ...sizesOf(t).map(() => ''), '1']);
        if (b.dataset.delrow != null) t.rows.splice(+b.dataset.delrow, 1);
        form.innerHTML = formHTML(t);
        redraw();
      });
      redraw();
    };
    const exportAs = async (fmt) => {
      try {
        const c = await TP.draw(pg, t, 2);
        const name = `${A.safeName(t.style || pg.name)} - Tech Pack`;
        let r;
        if (fmt === 'pdf') r = await Store.save({ name: name + '.pdf', data: await App.canvasToPDF([{ canvas: c, w: W, h: H }]), ext: 'pdf' });
        else r = await Store.save({ name: name + '.png', data: await new Promise((res) => c.toBlob(res, 'image/png')), ext: 'png' });
        if (r && r.ok) UI.toast('Tech pack exported');
      } catch (e) {
        UI.toast('Export failed: ' + (e.message || e.code || e));
      }
      return false;
    };
    await UI.modal('Tech pack', body, [
      { label: 'Download PNG', onClick: () => exportAs('png') },
      { label: 'Download PDF', primary: true, onClick: () => exportAs('pdf') },
      { label: 'Done', value: true },
    ], 'xl');
    void preview;
    App.commit();
  };
})();
