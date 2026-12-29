/* ---------- چیدمان خروجی (مشترک بین PDF و تصویر) ----------
   «جعبه» = یک فلوچارت یا جدول: {w, h, parts:[{inner,w,top,part,x,y}], marks:[{x,y,text}]} در اندازه‌ی طبیعی.
   فلوچارتِ بلند می‌تواند در چند ستونِ کنار هم شکسته شود (فقط از فاصله‌ی بینِ شکل‌ها). ترتیب راست‌به‌چپ است. */
const XGAP = 32, MARK = 18, MAX_COLS = 6;
const plainBox = it => { const w = Math.ceil(it.w), h = Math.ceil(it.h); return { w, h, parts: [{ inner: it.inner, w, top: 0, part: h, x: 0, y: 0 }], marks: [] }; };
/* تکه‌های پشت‌سرهم با ارتفاع حداکثر room (برای تکه‌ی i: room(i))؛ hard: اگر جای امنی نبود، ناچار از وسط ببُر */
function cutPieces(h, cuts, room, hard) {
  const out = []; let top = 0;
  while (top < h) {
    const r = typeof room === "function" ? room(out.length) : room; let end = Math.min(h, top + r);
    if (end < h) {
      const ok = cuts.filter(v => v > top + 20 && v <= end);
      if (ok.length && (ok[ok.length - 1] > top + r * 0.25 || !hard)) end = ok[ok.length - 1];
      else if (!hard) return null;
    }
    out.push({ top, part: end - top }); top = end;
    if (out.length > 200) break;
  }
  return out;
}
/* تکه‌ها کنار هم، ستونِ اول سمتِ راست؛ slots = تعدادِ کلِ ستون‌های این فلوچارت برای نوشتنِ «ادامه» */
function columnBox(it, pieces, first, total) {
  const w = Math.ceil(it.w), n = pieces.length, H = Math.max(...pieces.map(p => p.part));
  const box = { w: n * w + (n - 1) * XGAP, h: H + 2 * MARK, parts: [], marks: [], lines: [] };
  pieces.forEach((p, k) => {
    const x = box.w - (k + 1) * w - k * XGAP, i = first + k;
    box.parts.push({ inner: it.inner, w, top: p.top, part: p.part, x, y: MARK });
    if (i > 0) box.marks.push({ x: x + w / 2, y: MARK - 6, text: "… ادامه" });
    if (i < total - 1) box.marks.push({ x: x + w / 2, y: MARK + p.part + 13, text: "ادامه دارد …" });
    if (k < n - 1) box.lines.push({ x: x - XGAP / 2, y1: 4, y2: box.h - 4 });
  });
  return box;
}
function wrapBox(it, k) { // فلوچارت در k ستونِ تا حد امکان هم‌قد؛ null اگر جای برشِ امن نباشد
  if (k === 1) return plainBox(it);
  const h = Math.ceil(it.h), cuts = it.cuts || [];
  let lo = h / k, hi = h, best = null;
  while (hi - lo > 4) { const mid = (lo + hi) / 2, p = cutPieces(h, cuts, mid); if (p && p.length <= k) { best = p; hi = mid; } else lo = mid; }
  return best && best.length === k ? columnBox(it, best, 0, k) : null;
}
/* چیدنِ جعبه‌ها: mode = row (یک ردیف) | col (یک ستون) | auto (چند ردیف یا چند ستون، هرکدام در قابِ aw×ah بزرگ‌تر شد) */
function arrange(boxes, aw, ah, mode) {
  const n = boxes.length, sum = a => a.reduce((s, v) => s + v, 0);
  const groupsFor = (size, limit) => { const g = [[]]; let acc = 0; boxes.forEach((b, i) => { const add = size(b); if (g[g.length - 1].length && acc + XGAP + add > limit + 0.01) { g.push([]); acc = 0; } acc += (g[g.length - 1].length ? XGAP : 0) + add; g[g.length - 1].push(i); }); return g; };
  const limits = size => { const s = new Set(); for (let i = 0; i < n; i++) { let acc = -XGAP; for (let j = i; j < n; j++) { acc += XGAP + size(boxes[j]); s.add(acc); } } return [...s]; };
  let best = null;
  const consider = (dir, groups) => {
    const rows = dir === "rows";
    const main = groups.map(g => sum(g.map(i => rows ? boxes[i].w : boxes[i].h)) + XGAP * (g.length - 1));
    const cross = groups.map(g => Math.max(...g.map(i => rows ? boxes[i].h : boxes[i].w)));
    const W = rows ? Math.max(...main) : sum(cross) + XGAP * (groups.length - 1);
    const H = rows ? sum(cross) + XGAP * (groups.length - 1) : Math.max(...main);
    const scale = Math.min(aw / W, ah / H), area = W * H;
    if (!best || scale > best.scale * 1.001 || (scale > best.scale * 0.999 && area < best.area)) best = { dir, groups, main, cross, W, H, scale, area };
  };
  if (mode === "row") consider("rows", [boxes.map((b, i) => i)]);
  else if (mode === "col") consider("cols", [boxes.map((b, i) => i)]);
  else { for (const L of limits(b => b.w)) consider("rows", groupsFor(b => b.w, L)); for (const L of limits(b => b.h)) consider("cols", groupsFor(b => b.h, L)); }
  /* اولی (فلوچارت اصلی) تمام‌قد سمتِ راست و بقیه در چند ردیف کنارش */
  if (mode !== "row" && mode !== "col" && n > 2) {
    const rest = boxes.slice(1);
    let acc = [];
    for (let i = 0; i < rest.length; i++) { let w = -XGAP; for (let j = i; j < rest.length; j++) { w += XGAP + rest[j].w; acc.push(w); } }
    for (const L of new Set(acc)) {
      const sub = arrangeRows(rest, L), W = boxes[0].w + XGAP + sub.W, H = Math.max(boxes[0].h, sub.H), scale = Math.min(aw / W, ah / H);
      if (scale > best.scale * 1.001 || (scale > best.scale * 0.999 && W * H < best.area)) best = { dir: "side", sub, W, H, scale, area: W * H };
    }
    if (best.dir === "side") return Object.assign(best, { pos: [{ x: best.sub.W + XGAP, y: 0 }, ...best.sub.pos], boxes });
  }
  const pos = []; let off = 0;
  best.groups.forEach((g, gi) => {
    if (best.dir === "rows") { let x = best.W - (best.W - best.main[gi]) / 2; for (const i of g) { x -= boxes[i].w; pos[i] = { x, y: off }; x -= XGAP; } }
    else { const right = best.W - off; let y = 0; for (const i of g) { pos[i] = { x: right - best.cross[gi] + (best.cross[gi] - boxes[i].w) / 2, y }; y += boxes[i].h + XGAP; } }
    off += best.cross[gi] + XGAP;
  });
  return Object.assign(best, { pos, boxes });
}
/* چیدنِ ردیفیِ راست‌به‌چپ با حداکثر عرضِ limit */
function arrangeRows(boxes, limit) {
  const rows = [[]]; let acc = -XGAP;
  boxes.forEach((b, i) => { if (rows[rows.length - 1].length && acc + XGAP + b.w > limit + 0.01) { rows.push([]); acc = -XGAP; } acc += XGAP + b.w; rows[rows.length - 1].push(i); });
  const widths = rows.map(r => r.reduce((s, i) => s + boxes[i].w, 0) + XGAP * (r.length - 1)), W = Math.max(...widths), pos = [];
  let y = 0;
  rows.forEach((r, k) => { let x = W - (W - widths[k]) / 2; for (const i of r) { x -= boxes[i].w; pos[i] = { x, y }; x -= XGAP; } y += Math.max(...r.map(i => boxes[i].h)) + XGAP; });
  return { pos, W, H: y - XGAP };
}
/* چیدمان با اجازه‌ی ستونی‌کردنِ فلوچارتِ بلند: فقط وقتی بزرگی را دست‌کم ۱۵٪ بهتر کند و زیرِ «خوبِ کافی» باشیم */
function arrangeCharts(items, aw, ah, mode, { wrap = true, enough = Infinity } = {}) {
  const boxes = items.map(plainBox), cols = items.map(() => 1);
  let best = arrange(boxes, aw, ah, mode);
  while (wrap && mode !== "col" && best.scale < enough) {
    let pick = null;
    items.forEach((it, i) => {
      if (it.kind !== "chart") return;
      for (let k = cols[i] + 1; k <= Math.min(MAX_COLS, cols[i] + 2); k++) {
        const b = wrapBox(it, k); if (!b) continue;
        const next = boxes.slice(); next[i] = b;
        const a = arrange(next, aw, ah, mode);
        if (a.scale > best.scale * 1.15 && (!pick || a.scale > pick.a.scale)) pick = { a, i, b, k };
      }
    });
    if (!pick) break;
    boxes[pick.i] = pick.b; cols[pick.i] = pick.k; best = pick.a;
  }
  return best;
}
const markSvg = (x, y, text, size) => `<text x="${x}" y="${y}" text-anchor="middle" direction="rtl" font-size="${size}" fill="#666" style="font-family:Vazirmatn,Tahoma,sans-serif">${text}</text>`;
/* جعبه در اندازه‌ی طبیعی به‌صورت SVG تودرتو */
function boxSvg(b) {
  return b.parts.map(p => `<svg x="${p.x}" y="${p.y}" width="${p.w}" height="${p.part}" viewBox="0 ${p.top} ${p.w} ${p.part}">${p.inner}</svg>`).join("")
    + b.marks.map(m => markSvg(m.x, m.y, m.text, 12)).join("")
    + (b.lines || []).map(l => `<line x1="${l.x}" y1="${l.y1}" x2="${l.x}" y2="${l.y2}" stroke="#b5bfd0" stroke-dasharray="5 5"/>`).join("");
}
/* جعبه روی صفحه‌ی PDF */
function placeBox(pg, b, x, y, sc) {
  for (const p of b.parts) pg.els.push({ inner: p.inner, w: p.w, top: p.top, part: p.part, sc, x: x + p.x * sc, y: y + p.y * sc });
  for (const m of b.marks) pg.marks.push({ x: x + m.x * sc, y: y + m.y * sc, text: m.text, size: Math.max(7, 12 * sc) });
  for (const l of b.lines || []) pg.lines.push({ x: x + l.x * sc, y1: y + l.y1 * sc, y2: y + l.y2 * sc });
}
/* ---------- چند فایل در یک ZIP (بدون فشرده‌سازی) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function buildZip(files) { // [{name, data: Uint8Array}]
  const enc = new TextEncoder(), chunks = [], central = []; let off = 0;
  const rec = (parts) => { const size = parts.reduce((s, p) => s + p[0], 0), v = new DataView(new ArrayBuffer(size)); let o = 0; for (const [n, val] of parts) { n === 4 ? v.setUint32(o, val, true) : v.setUint16(o, val, true); o += n; } return new Uint8Array(v.buffer); };
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = enc.encode(f.name), common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, crc32(f.data)], [4, f.data.length], [4, f.data.length], [2, name.length], [2, 0]];
    const local = rec([[4, 0x04034b50], ...common]);
    central.push(rec([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), name);
    chunks.push(local, name, f.data); off += local.length + name.length + f.data.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  return new Blob([...chunks, ...central, rec([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])], { type: "application/zip" });
}
