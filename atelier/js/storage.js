/* Atelier — saving, opening, autosave and PDF writing.
   Works in three homes: the Electron Mac app, a Claude artifact, or any browser. */
(function () {
  const N = window.atelierNative || null; // provided by electron/preload.js
  const St = (window.Store = { platform: N ? 'mac' : 'web', downloads: null });

  /* Claude artifact capabilities light up later, if present */
  St.ready = (async () => {
    try {
      if (!N && window.claude && typeof window.claude.use === 'function') {
        St.downloads = await window.claude.use('downloads');
        St.desktop = await window.claude.use('desktop');
      }
    } catch (e) {
      /* not in an artifact */
    }
  })();

  const toBase64 = async (blob) => {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  };

  /* Save a file. data: string | Blob. opts.path reuses a known location (Mac app "Save"). */
  St.save = async ({ name, data, ext, path }) => {
    if (N) {
      const isText = typeof data === 'string';
      const res = await N.saveFile({
        path,
        defaultPath: name,
        ext,
        encoding: isText ? 'utf8' : 'base64',
        data: isText ? data : await toBase64(data),
      });
      return res ? { ok: true, path: res.path, name: res.name } : { ok: false };
    }
    if (St.downloads) {
      try {
        await St.downloads.save({ filename: name, data });
        return { ok: true, name };
      } catch (e) {
        if (e && e.code === 'declined') return { ok: false };
        if (!['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e && e.code)) throw e;
      }
    }
    const blob = typeof data === 'string' ? new Blob([data], { type: 'application/octet-stream' }) : data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true, name };
  };

  /* Pick a file. Returns {name, text|dataURL, path?} or null */
  St.pick = (accept, as = 'text') =>
    new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = accept;
      inp.style.display = 'none';
      document.body.appendChild(inp);
      inp.onchange = async () => {
        const f = inp.files[0];
        inp.remove();
        if (!f) return resolve(null);
        const out = { name: f.name, file: f };
        if (as === 'text') out.text = await A.readAsText(f);
        else out.dataURL = await A.readAsDataURL(f);
        if (N && N.pathFor) out.path = N.pathFor(f);
        resolve(out);
      };
      inp.click();
    });

  /* ---------- IndexedDB autosave ---------- */
  let dbp = null;
  const db = () =>
    (dbp =
      dbp ||
      new Promise((res, rej) => {
        try {
          const r = indexedDB.open('atelier', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('kv');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        } catch (e) {
          rej(e);
        }
      }));
  St.kvSet = async (k, v) => {
    try {
      const d = await db();
      await new Promise((res, rej) => {
        const tx = d.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(v, k);
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
      return true;
    } catch (e) {
      try {
        localStorage.setItem('atelier.' + k, typeof v === 'string' ? v : JSON.stringify(v));
        return true;
      } catch (e2) {
        return false;
      }
    }
  };
  St.kvGet = async (k) => {
    try {
      const d = await db();
      return await new Promise((res, rej) => {
        const r = d.transaction('kv').objectStore('kv').get(k);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    } catch (e) {
      try {
        return localStorage.getItem('atelier.' + k);
      } catch (e2) {
        return null;
      }
    }
  };

  /* ---------- tiny PDF writer: one JPEG per page ---------- */
  St.makePDF = (pages) => {
    const enc = new TextEncoder();
    const parts = [];
    let len = 0;
    const offsets = [];
    const push = (x) => {
      const b = typeof x === 'string' ? enc.encode(x) : x;
      parts.push(b);
      len += b.length;
    };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = pages.length;
    // object numbering: 1 catalog, 2 pages, then 3 per page (page, content, image)
    const obj = (num, body) => {
      offsets[num] = len;
      push(`${num} 0 obj\n`);
      body();
      push('\nendobj\n');
    };
    const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
    pages.forEach((p, i) => {
      const pn = 3 + i * 3, cn = pn + 1, im = pn + 2;
      const W = +p.pw.toFixed(2), H = +p.ph.toFixed(2);
      obj(pn, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${cn} 0 R >>`));
      const cs = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
      obj(cn, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
      obj(im, () => {
        push(`<< /Type /XObject /Subtype /Image /Width ${p.iw} /Height ${p.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
        push(p.jpeg);
        push('\nendstream');
      });
    });
    const xref = len;
    const total = 3 + n * 3;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  };
})();
