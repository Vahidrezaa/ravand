/* ---------- export ---------- */
const EXP = { comments: true, parts: { main: true, funcs: true, trace: false }, scale: 2, bg: "white", style: "color", layout: "auto", fit: "one", arr: "auto", wrap: true, split: "one", skip: new Set(), header: false, hsize: "auto", title: "", student: "", sid: "", date: "", svgfont: "embed", ops: "ascii", credit: false, creditSite: true, creditRepo: false, pv: "pages" };
function fontCss() {
  let out = "";
  for (const sheet of document.styleSheets) try { for (const r of sheet.cssRules) if (r instanceof CSSFontFaceRule) out += r.cssText; } catch (e) {}
  return out;
}
function flatTraces(t, list) {
  list = list || [];
  if (!t) return list;
  list.push(t);
  for (const r of t.rows) if (r.call) flatTraces(r.child, list);
  return list;
}
function traceItem(t, c, from, to) { const it = traceItem0(t, c, from, to); it.inner = fixOps(it.inner); return it; }
function traceItem0(t, c, from, to) {
  const allRows = t.rows.filter(r => r.cells || r.ret !== undefined).map(r => r.cells ? [String(r.n), ...r.cells.map(x => String(x.v).replace(/\n/g, " ↵ "))] : { span: "\u200f↩ مقدار برگشتی (return): \u200e" + r.ret + "\u200f" });
  const cellRows = allRows.filter(Array.isArray);
  const widths = t.head.map((h, i) => Math.max(48, textWidth(h) + 20, ...cellRows.map(r => textWidth(r[i]) + 20)));
  if (t.groups) { let gi = 1; for (const g of t.groups) { const end = gi + g.span - 1; let sum = 0; for (let k = gi; k <= end; k++) sum += widths[k]; const need = textWidth(g.label) + 24; if (need > sum) widths[end] += need - sum; gi = end + 1; } }
  for (const r of allRows) if (r.span) { const need = textWidth(r.span) + 30 - widths.reduce((a, b) => a + b, 0); if (need > 0) widths[widths.length - 1] += need; }
  const off = t.groups ? 30 : 0, part = from === undefined;
  const rows = part ? allRows : allRows.slice(from, to);
  const W = widths.reduce((a, b) => a + b, 0) + 40, H = 30 + off + 30 * (rows.length + 1) + 20;
  let s = svgText(W / 2, 14, t.title === "main" ? "Trace — main" : "Trace — " + t.title + "()", c.text);
  if (t.groups) {
    let x = 20 + widths[0], gi = 1;
    s += `<rect x="20" y="30" width="${widths[0]}" height="30" fill="#eef2f8" stroke="#9aa7bc"/>`;
    for (const g of t.groups) {
      let w = 0; for (let k = 0; k < g.span; k++) w += widths[gi++];
      s += `<rect x="${x}" y="30" width="${w}" height="30" fill="#eef2f8" stroke="#9aa7bc"/>` + svgText(x + w / 2, 45, g.label, "#1a2233", 12);
      x += w;
    }
  }
  [t.head, ...rows].forEach((row, ri) => {
    let x = 20;
    if (row.span) { const w = widths.reduce((a, b) => a + b, 0); s += `<rect x="20" y="${30 + off + ri * 30}" width="${w}" height="30" fill="#eef2f8" stroke="#9aa7bc"/>` + svgText(20 + w / 2, 45 + off + ri * 30, row.span, "#1a2233", 12); return; }
    row.forEach((v, i) => {
      s += `<rect x="${x}" y="${30 + off + ri * 30}" width="${widths[i]}" height="30" fill="${ri ? c.fill : "#eef2f8"}" stroke="#9aa7bc"/>` + svgText(x + widths[i] / 2, 45 + off + ri * 30, v, ri ? c.text : "#1a2233", 12);
      x += widths[i];
    });
  });
  return { inner: s, w: W, h: H, tbl: part ? { t, c, n: allRows.length, off } : null };
}
/* ---- محتوای خروجی: یک یا چند پروژه (تب) ---- */
function contentParts() { const q = EXP.parts; return { main: !!q.main, funcs: !!q.funcs, trace: !!q.trace }; }
function exportProjects() { // پروژه‌های انتخاب‌شده برای خروجی، به ترتیب تب‌ها؛ پیش‌فرض فقط پروژه‌ی فعلی
  const t = ensureTab(); captureTab(t);
  const ids = EXP.projects && EXP.projects.length ? TABS.list.map(x => x.id).filter(id => EXP.projects.includes(id)) : [];
  if (!ids.length) ids.push(TABS.active);
  return ids.map(id => {
    if (id === TABS.active) return { name: S.name, prog: S.prog, inputs: S.inputs, flow: S.flow, live: true, conv: CONV.id };
    const rec = TABS.list.find(x => x.id === id);
    const name = rec.name || "بدون‌نام";
    try { return { name, prog: parseProgram(rec.text), inputs: rec.inputs || [], flow: "main", live: false, conv: rec.conv || "course" }; }
    catch (e) { throw new Error("پروژه‌ی «" + name + "» خوانده نشد و در خروجی نمی‌آید؛ تیک آن را بردار. (" + e.message + ")"); } // بی‌صدا حذفش نمی‌کنیم
  });
}
/* اجرای بی‌صدا (بدون دست‌زدن به صفحه) برای ساختن جدول ردیابیِ پروژه‌های غیرفعال */
function silentTraceTables(prog, inputs) {
  const sv = { prog: S.prog, inputs: S.inputs, flow: S.flow, practice: S.practice, R, toast, askInput };
  try {
    S.prog = prog; S.inputs = inputs.slice(); S.practice = null;
    if (validateAll().some(e => e.level === "error")) return { tables: [], note: "برنامه خطای ساختاری دارد؛ جدول ردیابی ساخته نشد." };
    R = newRun(); R.opt = { maxSteps: CONVENTIONS.maxSteps }; R.gen = runProgram(prog, R.opt); R.status = "running";
    toast = () => {}; askInput = () => {};
    const t0 = performance.now(); let r, n = 0;
    do { r = pump(); n++; } while (r === "node" && (n % 500 || performance.now() - t0 < 3000));
    const tables = R.rows.length ? flatTraces(traceTables()) : [];
    const note = r === "wait" ? "ورودی‌های ذخیره‌شده کافی نبود؛ جدول تا همان‌جا رسم شد." : r === "node" ? "اجرا طولانی بود؛ جدول تا همان‌جا رسم شد." : "";
    return { tables, note };
  } finally { S.prog = sv.prog; S.inputs = sv.inputs; S.flow = sv.flow; S.practice = sv.practice; R = sv.R; toast = sv.toast; askInput = sv.askInput; }
}
function cutsOf(l) { // جاهای امنِ برش بین دو صفحه: فاصله‌هایی که هیچ شکلی را نمی‌برند
  const iv = l.nodes.map(n => [n.y, n.y + n.h]).sort((a, b) => a[0] - b[0]), m = [];
  for (const v of iv) { if (m.length && v[0] <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], v[1]); else m.push([v[0], v[1]]); }
  return m.slice(1).map((v, i) => Math.round((m[i][1] + v[0]) / 2));
}
/* برشِ تمیز: فقط بین دو دستورِ سطحِ اولِ فلوچارت، که تنها یک فلش از آن می‌گذرد (هیچ حلقه یا شرطی نصف نمی‌شود) */
function wireCuts(prog, name, l) {
  const body = flowDefOf(prog, name).body;
  return l.slots.filter(s => s.list === body).map(s => Math.round(s.y)).sort((a, b) => a - b);
}
function fixOps(svg) { // «علامت‌ها» در خروجی: ascii = همان نوشته، math = ≠ ≤ ≥ =، liga = لیگاتورِ خودِ فونت
  if (EXP.ops !== "math") return svg;
  return svg.replace(/>([^<>]+)</g, (m, t) => ">" + t.replace(/&lt;=/g, "≤").replace(/&gt;=/g, "≥").replace(/!=/g, "≠").replace(/==/g, "=") + "<");
}
const ligCss = () => EXP.ops === "liga" ? "" : "svg text{font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0}";
function textItem(lines, c, size) {
  const w = Math.max(200, ...lines.map(x => textWidth(x) + 60)), h = lines.length * 24 + 4;
  return { inner: lines.map((x, i) => svgText(w / 2, 14 + i * 24, x, c.text, i ? 12 : size || 16)).join(""), w, h };
}
/* اندازه‌ی سربرگ (عنوان، نام، شماره، تاریخ). «خودکار» با اندازه‌ی فلوچارت‌ها هماهنگ می‌شود */
const HEAD_SIZES = { s: 0.65, m: 0.8, l: 1 };
const headScale = auto => HEAD_SIZES[EXP.hsize] || Math.max(0.65, Math.min(1, auto));
function sizedHead(b, avail) { // برای تصویر: سربرگ پهن‌تر از خودِ فلوچارت‌ها نشود
  if (b.w * 0.8 > avail && b.lines) b = textItem(b.lines.flatMap(l => l.split("  |  ")), b.c, 16); // فلوچارتِ باریک: هر مشخصه در یک سطر
  const f = headScale(avail / b.w);
  return { ...b, inner: `<g transform="scale(${+f.toFixed(3)})">${b.inner}</g>`, w: b.w * f, h: b.h * f };
}
function headerLines(name, multi) { // سربرگ؛ عنوانِ خودکار = نام همان پروژه (در چندپروژه‌ای نام هر کدام جداگانه نوشته می‌شود)
  const title = EXP.title === EXP.titleAuto ? (multi ? "" : name) : EXP.title;
  return [title, [EXP.student && "دانشجو: " + EXP.student, EXP.sid && "شماره دانشجویی: " + EXP.sid, EXP.date && "تاریخ: " + EXP.date].filter(Boolean).join("  |  ")].filter(Boolean);
}
function exportName() { // نام فایلِ خروجی از روی پروژه‌های انتخاب‌شده، نه فقط پروژه‌ی باز
  const projs = exportProjects();
  return projs.length > 1 ? "مجموعه " + faNum(projs.length) + " پروژه" : safeName(projs[0].name);
}
function exportDoc(once) { // [{name, items}] — هر پروژه یک بخش؛ once: سربرگ فقط یک بار (تصویر یکپارچه)
  const c = EXP.style === "bw" ? BW : LIGHT, projs = exportProjects(), multi = projs.length > 1, parts = contentParts(), doc = [];
  const convWas = CONV.id;
  try {
  for (const p of projs) {
    setConvention(p.conv || "course");
    const items = [];
    let names = [...(parts.main ? ["main"] : []), ...(parts.funcs ? p.prog.funcs.map(f => f.name) : [])];
    if (p.live && !multi) names = names.filter(n => !EXP.skip.has(n)); // زیرفلوچارت‌هایی که تیکشان برداشته شده
    if (!names.length && !parts.trace) throw new Error("حداقل یکی از موردها (فلوچارت اصلی، زیرفلوچارت‌ها، جدول ردیابی) را تیک بزن.");
    for (const n of names) { const l = layoutFlow(p.prog, n, { comments: EXP.comments !== false }); items.push({ inner: fixOps(l.render(c)), w: l.width, h: l.height, kind: "chart", name: n, cuts: wireCuts(p.prog, n, l), loose: cutsOf(l) }); }
    if (parts.trace) {
      let tables, note = "";
      if (p.live && R.rows.length) tables = flatTraces(traceTables());
      else if (!multi) throw new Error("جدول ردیابی خالی است؛ اول برنامه را اجرا کن.");
      else ({ tables, note } = silentTraceTables(p.prog, p.inputs));
      if (!tables.length) items.push(textItem(["جدول ردیابی: " + (note || "برنامه چیزی اجرا نکرد.")], c, 12));
      else { tables.forEach(t => items.push(Object.assign(traceItem(t, c), { name: "trace " + t.title }))); if (note) items.push(textItem([note], c, 11)); }
    }
    if (CONV.custom && names.length) { const cn = textItem(["قرارداد رسم: " + CONV.name + " (تغییریافته از " + convBase(CONV.base).short + ")"], c, 11); cn.glue = true; cn.kind = "head"; items.unshift(cn); }
    if (multi) { const ti = textItem([p.name], c, 18); ti.glue = true; ti.kind = "head"; items.unshift(ti); }
    if (EXP.header && (!once || !doc.length)) { const lines = headerLines(p.name, multi); if (lines.length) { const hi = textItem(lines, c, 16); hi.glue = true; hi.kind = "head"; hi.info = true; hi.lines = lines; hi.c = c; items.unshift(hi); } }
    // سطرِ کوچکِ بالای صفحه‌های ادامه، تا نام دانشجو روی همه‌ی برگه‌ها باشد
    const run = EXP.header ? [EXP.student, EXP.sid].filter(Boolean) : [];
    doc.push({ name: p.name, items, run: run.length ? run.concat(multi && p.name ? [p.name] : []).join("  |  ") : "" });
  }
  } finally { setConvention(convWas); }
  return doc;
}
const flowDefOf = (prog, name) => name === "main" ? prog.main : prog.funcs.find(f => f.name === name);
function exportItems() { return exportDoc(true).flatMap(d => d.items); }
function wrapSvg(inner, w, h, transparent, light) {
  // حالت «سبک»: فونت جاسازی نمی‌شود (حجم کم)؛ متن‌ها با فونت سیستمِ خانواده‌ی Vazirmatn/Tahoma رندر می‌شوند
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${ligCss()}${light ? "svg text{font-family:Vazirmatn,Tahoma,sans-serif}" : fontCss()}</style>${transparent ? "" : `<rect width="100%" height="100%" fill="#ffffff"/>`}${inner}</svg>`;
}
/* ---- تصویر (PNG/SVG) ---- */
const FRAMES = { auto: [4, 3], wide: [16, 9], tall: [210, 297], row: [16, 9], col: [1, 1] };
function chunkTable(it, maxH) { // جدول ردیابیِ بلند در تصویرِ غیرستونی به چند تکه‌ی کنار هم
  if (!it.tbl || it.h <= maxH) return [it];
  const { t, c, n, off } = it.tbl, per = Math.max(5, Math.floor((maxH - 30 - off - 50) / 30)), out = [];
  for (let i = 0; i < n; i += per) out.push(Object.assign(traceItem(t, c, i, Math.min(n, i + per)), { name: it.name }));
  return out;
}
function bodySvg(items) { // بدنه‌ی یک پروژه (بدون عنوان‌ها)
  const mode = EXP.arr === "row" || EXP.arr === "col" ? EXP.arr : "auto", [aw, ah] = FRAMES[EXP.arr] || FRAMES.auto;
  const maxH = Math.max(700, ...items.filter(i => i.kind === "chart").map(i => i.h));
  const list = mode === "col" ? items : items.flatMap(i => chunkTable(i, maxH));
  if (!list.length) return { inner: "", w: 0, h: 0 };
  const draw = a => ({ inner: a.boxes.map((x, i) => `<g transform="translate(${a.pos[i].x},${a.pos[i].y})">${x.svg !== undefined ? x.svg : boxSvg(x)}</g>`).join(""), w: a.W, h: a.H });
  /* فلوچارت‌ها یک دسته (سمتِ راست/بالا) و جدول‌ها و یادداشت‌ها دسته‌ی دیگر، تا قاطی نشوند */
  const charts = list.filter(i => i.kind === "chart"), rest = list.filter(i => i.kind !== "chart");
  const blocks = [charts, rest].filter(g => g.length).map(g => draw(arrangeCharts(g, aw, ah, mode, { wrap: EXP.wrap })));
  return blocks.length < 2 ? blocks[0] : draw(arrange(blocks.map(x => ({ w: x.w, h: x.h, svg: x.inner })), aw, ah, mode));
}
function stackSvg(blocks, gap) { // زیر هم و وسط‌چین
  const W = Math.ceil(Math.max(0, ...blocks.map(b => b.w))); let y = 0, inner = "";
  for (const b of blocks) { inner += `<g transform="translate(${(W - b.w) / 2},${y})">${b.inner}</g>`; y += b.h + gap; }
  return { inner, w: W, h: Math.max(0, y - gap) };
}
function finishImage(block, transparent, light) { // حاشیه و امضا
  const PAD = 24, W = Math.ceil(Math.max(block.w, EXP.credit ? creditWidth(12) : 0)) + 2 * PAD;
  let H = Math.ceil(block.h) + 2 * PAD, inner = `<g transform="translate(${(W - block.w) / 2},${PAD})">${block.inner}</g>`;
  if (EXP.credit) { const ch = creditHeight(12) + 6; inner += creditSvg(W - PAD, H - PAD + ch - 4, 12); H += ch; }
  return { svg: wrapSvg(inner, W, H, transparent, light), W, H };
}
function combinedSvg(transparent, light) {
  const doc = exportDoc(true), isTitle = i => i.kind === "head" && !i.info;
  const info = doc.flatMap(d => d.items).filter(i => i.info);
  const groups = doc.map(d => stackSvg([...d.items.filter(isTitle), bodySvg(d.items.filter(i => i.kind !== "head"))].filter(b => b.h), 16));
  let body = groups[0];
  if (groups.length > 1) {
    const mode = EXP.arr === "row" || EXP.arr === "col" ? EXP.arr : "auto", [aw, ah] = FRAMES[EXP.arr] || FRAMES.auto;
    const a = arrange(groups.map(g => ({ w: g.w, h: g.h })), aw, ah, mode);
    body = { inner: groups.map((g, i) => `<g transform="translate(${a.pos[i].x},${a.pos[i].y})">${g.inner}</g>`).join(""), w: a.W, h: a.H };
  }
  return finishImage(stackSvg([...info.map(i => sizedHead(i, body.w)), body], 20), transparent, light);
}
/* هر فلوچارت (و جدول) یک تصویرِ جدا */
function separateImages(transparent, light) {
  const doc = exportDoc(), out = [], used = new Set();
  for (const d of doc) {
    const heads = d.items.filter(i => i.kind === "head" && (i.info || doc.length === 1));
    const byName = new Map();
    for (const it of d.items.filter(i => i.kind !== "head")) { const key = it.name || "یادداشت"; byName.set(key, [...(byName.get(key) || []), it]); }
    for (const [key, items] of byName) {
      let name = safeName((doc.length > 1 ? d.name + " - " : "") + key), k = 2;
      while (used.has(name)) name = safeName((doc.length > 1 ? d.name + " - " : "") + key + " " + k++);
      used.add(name);
      const body = items.length > 1 ? stackSvg(items, 16) : bodySvg(items);
      out.push({ name, ...finishImage(stackSvg([...heads.map(h => h.info ? sizedHead(h, body.w) : h), body], 16), transparent, light) });
    }
  }
  return out;
}
function svgImage(svg) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => setTimeout(() => { URL.revokeObjectURL(url); res(img); }, 60);
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("ساخت تصویر ناموفق بود.")); };
    img.src = url;
  });
}
const canvasBlob = (cv, type, q) => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("تصویر بیش از حد بزرگ است.")), type, q));
async function pngBlob(img) {
  const { svg, W, H } = img || combinedSvg(EXP.bg === "transparent");
  const s = Math.min(+EXP.scale, 16000 / W, 16000 / H, Math.sqrt(36e6 / (W * H)));
  const cv = document.createElement("canvas"); cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  cv.getContext("2d").drawImage(await svgImage(svg), 0, 0, cv.width, cv.height);
  return canvasBlob(cv, "image/png");
}
/* فایلِ تصویریِ خروجی: یک تصویر، یا در حالت «جدا» (اگر بیش از یکی باشد) همه در یک ZIP */
async function imageFile(kind) {
  const transparent = EXP.bg === "transparent", light = kind === "svg" && EXP.svgfont === "light";
  const imgs = EXP.split === "each" ? separateImages(transparent, light) : [{ name: exportName(), ...combinedSvg(transparent, light) }];
  const blobOf = async i => kind === "png" ? pngBlob(i) : new Blob([i.svg], { type: "image/svg+xml" });
  if (imgs.length === 1) return { blob: await blobOf(imgs[0]), name: (EXP.split === "each" ? exportName() + " - " : "") + imgs[0].name + "." + kind };
  const files = [];
  for (const i of imgs) files.push({ name: i.name + "." + kind, data: new Uint8Array(await (await blobOf(i)).arrayBuffer()) });
  return { blob: buildZip(files), name: exportName() + ".zip" };
}
async function pdfBlob() { // PDF تصویری: همان چیدمانِ PDF برداری، هر صفحه یک تصویر
  const { pw, ph, pages } = pageSetup(exportDoc()), k = 2.5, out = [];
  for (let i = 0; i < pages.length; i++) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw * k}" height="${ph * k}" viewBox="0 0 ${pw} ${ph}"><style>${ligCss()}${fontCss()}</style><rect width="${pw}" height="${ph}" fill="#ffffff"/>${pageSvgBody(pages[i], i, pages.length, pw, ph)}</svg>`;
    const img = await svgImage(svg), cv = document.createElement("canvas"); cv.width = Math.round(pw * k); cv.height = Math.round(ph * k);
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    out.push({ jpeg: new Uint8Array(await (await canvasBlob(cv, "image/jpeg", 0.93)).arrayBuffer()), pxW: cv.width, pxH: cv.height, w: pw, h: ph, x: 0, y: 0 });
  }
  return buildPdf(out, pw, ph);
}
/* PDF برداری: صفحه‌ها (SVG واقعی + متن واقعی) ساخته و با موتور چاپِ مرورگر به PDF تبدیل می‌شوند */
/* فقط جدول و یادداشت؛ فلوچارت‌ها را buildPages می‌چیند */
function splitForPage(it, aw, ah) {
  if (it.tbl) { // جدول ردیابی بلند: ردیف‌ها بین صفحه‌ها تقسیم می‌شود و سرستون هر صفحه تکرار می‌شود
    const { t, c, n, off } = it.tbl, sc = Math.min(aw / it.w, 1), per = Math.max(1, Math.floor((ah / sc - 30 - off - 30 - 20) / 30));
    if (n <= per) return [{ inner: it.inner, w: it.w, h: it.h, sc, top: 0, part: it.h }];
    const out = [];
    for (let i = 0; i < n; i += per) { const ch = traceItem(t, c, i, Math.min(n, i + per)); out.push({ inner: ch.inner, w: ch.w, h: ch.h, sc, top: 0, part: ch.h }); }
    return out;
  }
  const w = Math.ceil(it.w), h = Math.ceil(it.h);
  return [{ inner: it.inner, w, h, sc: Math.min(aw / w, ah / h, 1), top: 0, part: h }];
}
/* بزرگیِ چاپ: کمتر از MIN خوانا نیست؛ تا GOOD می‌شود چند فلوچارت را در یک صفحه جا داد */
const PDF_MIN = 0.5, PDF_GOOD = 0.6, PDF_MAX = 0.9, PDF_MAX_ONE = 1.25;
function buildPages(doc, pw, ph) { // چیدمانِ مشترکِ PDF برداری و تصویری: هر صفحه = فهرستی از قطعه‌های SVG با مختصات
  const M = 28, aw = pw - 2 * M, ah = ph - 2 * M - 14, pages = [];
  let run = "";
  const newPage = () => { const p = { els: [], marks: [], lines: [], y: 0, run }; pages.push(p); return p; };
  const place = (pg, a, y, cap) => { // چیدمانِ آماده را وسطِ عرضِ صفحه می‌گذارد و پایینِ آن را برمی‌گرداند
    const sc = Math.min(a.scale, cap), x0 = M + (aw - a.W * sc) / 2;
    a.boxes.forEach((b, i) => placeBox(pg, b, x0 + a.pos[i].x * sc, M + y + a.pos[i].y * sc, sc));
    return y + a.H * sc + 14;
  };
  for (const proj of doc) {
    run = proj.run || "";
    let items = proj.items, cur = null;
    const charts = items.filter(i => i.kind === "chart");
    if (charts.length) {
      let pg = newPage(), y = 0, used = false; // used: این صفحه فلوچارت دارد
      if (items.some(i => i.info)) pg.run = ""; // این صفحه خودش سربرگ دارد
      /* مقیاسِ تقریبیِ فلوچارت‌های این صفحه، تا سربرگِ «خودکار» از آن‌ها خیلی بزرگ‌تر نباشد */
      const est = EXP.hsize === "auto" && items.some(i => i.info) ? arrangeCharts(EXP.fit === "one" ? charts : [charts[0]], aw, ah - 70, "auto", { wrap: EXP.wrap, enough: 0.7 }).scale : 1;
      for (const h of items.filter(i => i.kind === "head")) { const w = Math.ceil(h.w), hh = Math.ceil(h.h), sc = Math.min(1, aw / w) * (h.info ? headScale(Math.min(est, PDF_MAX) * 1.1) : 1); pg.els.push({ inner: h.inner, w, top: 0, part: hh, sc, x: M + (aw - w * sc) / 2, y: M + y }); y += hh * sc + 8; }
      if (EXP.fit === "one") y = place(pg, arrangeCharts(charts, aw, ah - y, "auto", { wrap: EXP.wrap, enough: 0.7 }), y, PDF_MAX_ONE);
      else for (let i = 0; i < charts.length;) {
        const fit = (list, room) => arrangeCharts(list, aw, room, "auto", { wrap: EXP.wrap, enough: PDF_MIN + 0.05 }); // فقط وقتی کامل خوانا جا نمی‌شود ستونی کن
        if (used && !(ah - y > 150 && fit([charts[i]], ah - y).scale >= PDF_GOOD)) { pg = newPage(); y = 0; used = false; }
        let a = fit([charts[i]], ah - y), j = i + 1;
        if (a.scale >= PDF_MIN) {
          while (j < charts.length) { const t = fit(charts.slice(i, j + 1), ah - y); if (t.scale < PDF_GOOD) break; a = t; j++; }
          y = place(pg, a, y, PDF_MAX); used = true;
        } else { // حتی با چند ستون در یک صفحه خوانا نمی‌شود: ستون‌ها در صفحه‌های پشت‌سرهم
          const it = charts[i], w = Math.ceil(it.w), sc = Math.min(0.75, aw / w), per = Math.max(1, Math.floor((aw / sc + XGAP) / (w + XGAP)));
          const first = (ah - y) / sc - 2 * MARK, full = ah / sc - 2 * MARK;
          const room = k => Math.max(60, k < per ? first : full), h = Math.ceil(it.h);
          const pieces = cutPieces(h, it.cuts, room) || cutPieces(h, [...it.cuts, ...it.loose].sort((a, b) => a - b), room, true); // اول برشِ تمیز
          for (let k = 0; k < pieces.length; k += per) {
            if (k) { pg = newPage(); y = 0; }
            const b = columnBox(it, pieces.slice(k, k + per), k, pieces.length);
            placeBox(pg, b, M + (aw - b.w * sc) / 2, M + y, sc);
            if (k + per >= pieces.length) y += b.h * sc + 14;
          }
          used = true;
        }
        i = j;
      }
      items = items.filter(i => i.kind !== "head" && i.kind !== "chart");
      cur = pg; cur.y = y;
    }
    let glued = false; // سربرگ/عنوان پروژه به شکل بعدی می‌چسبد
    for (let n = 0; n < items.length; n++) {
      const it = items[n];
      if (it.tbl) { // جدول‌های پشت‌سرهم در چند ستون (راست به چپ) کنار هم
        let end = n; while (end < items.length && items[end].tbl) end++;
        const group = items.slice(n, end), widest = Math.max(...group.map(g => g.w));
        const cols = Math.max(1, Math.floor((aw + 16) / (widest * 0.8 + 16)));
        if (cols > 1 && group.length > 1) {
          const colW = (aw - (cols - 1) * 16) / cols, sc = Math.min(1, colW / widest);
          if (!cur) cur = newPage();
          let col = 0, top = cur.y, y = top, low = top;
          const next = () => { low = Math.max(low, y); if (++col >= cols) { cur = newPage(); col = 0; top = low = 0; } y = top; };
          for (const g of group) for (const pc of splitForPage(g, g.w * sc, ah)) {
            const hh = pc.part * sc;
            if (y + hh > ah && y > top) next();
            else if (y + hh > ah && top > 0) { cur = newPage(); col = 0; top = y = low = 0; }
            cur.els.push({ inner: pc.inner, w: pc.w, top: pc.top, part: pc.part, sc, x: M + aw - col * (colW + 16) - colW + (colW - pc.w * sc) / 2, y: M + y });
            y += hh + 10;
          }
          cur.y = Math.max(low, y); n = end - 1; glued = false;
          continue;
        }
      }
      const avail = glued && cur && ah - cur.y > 150 ? ah - cur.y : ah;
      for (const pc of splitForPage(it, aw, avail)) {
        const hh = pc.part * pc.sc;
        if (!cur || (cur.y + hh > ah && cur.els.length)) cur = newPage();
        if (it.info) cur.run = "";
        const sc = it.info ? pc.sc * headScale(0.85) : pc.sc;
        cur.els.push({ inner: pc.inner, w: pc.w, top: pc.top, part: pc.part, sc, x: M + (aw - pc.w * sc) / 2, y: M + cur.y });
        cur.y += pc.part * sc + 10;
      }
      glued = !!it.glue;
    }
    cur = null;
  }
  return pages;
}
/* جهتِ کاغذ؛ «خودکار»: آن‌که صفحه‌ی کمتر، بعد بریدگیِ کمتر، و در تساوی شکل‌های بزرگ‌تر بدهد */
function pageSetup(doc) {
  const make = land => { const [pw, ph] = land ? [842, 595] : [595, 842], pages = buildPages(doc, pw, ph); return { pw, ph, pages }; };
  if (EXP.layout !== "auto") return make(EXP.layout === "landscape");
  const score = s => { let a = 0, n = 0; for (const p of s.pages) for (const e of p.els) { const w = e.w * e.part; a += e.sc * w; n += w; } return n ? a / n : 0; };
  const p = make(false), l = make(true);
  if (p.pages.length !== l.pages.length) return p.pages.length < l.pages.length ? p : l;
  const cutsIn = s => s.pages.reduce((n, pg) => n + pg.marks.length, 0);
  if (cutsIn(p) !== cutsIn(l)) return cutsIn(p) < cutsIn(l) ? p : l;
  return score(l) > score(p) * 1.05 ? l : p;
}
function creditLinks() {
  const p = [];
  if (EXP.creditSite !== false && /^https?:$/.test(location.protocol)) p.push(location.host + location.pathname.replace(/index\.html$/, ""));
  if (EXP.creditRepo) p.push("github.com/vahidrezaa/ravand");
  return p;
}
/* امضا: راست‌چین تا لبه‌ی x=right؛ خطِ فارسی و زیر آن هر آدرس روی خطِ چپ‌به‌راستِ خودش. y = خطِ کرسیِ آخرین سطر */
function creditSvg(right, y, size) {
  const links = creditLinks(), lh = Math.round(size * 1.5), font = `font-size="${size}" fill="#555" style="font-family:Vazirmatn,Tahoma,sans-serif"`;
  let out = `<text x="${right}" y="${y - links.length * lh}" text-anchor="start" direction="rtl" ${font}>ساخته‌شده با «روند»</text>`;
  links.forEach((t, i) => { out += `<text x="${right}" y="${y - (links.length - 1 - i) * lh}" text-anchor="end" direction="ltr" ${font}>${esc(t)}</text>`; });
  return out;
}
const creditHeight = size => (1 + creditLinks().length) * Math.round(size * 1.5);
const creditWidth = size => Math.ceil(Math.max(20, ...creditLinks().map(t => t.length)) * size * 0.62) + 24;
function pageSvgBody(pg, i, n, pw, ph) {
  return pg.els.map(e => `<svg x="${e.x.toFixed(2)}" y="${e.y.toFixed(2)}" width="${(e.w * e.sc).toFixed(2)}" height="${(e.part * e.sc).toFixed(2)}" viewBox="0 ${e.top} ${e.w} ${e.part}">${e.inner}</svg>`).join("")
    + (pg.lines || []).map(l => `<line x1="${l.x}" y1="${l.y1}" x2="${l.x}" y2="${l.y2}" stroke="#b5bfd0" stroke-width="0.7" stroke-dasharray="4 4"/>`).join("")
    + (pg.marks || []).map(m => markSvg(m.x, m.y, m.text, m.size)).join("")
    + `<text x="${pw / 2}" y="${ph - 14}" text-anchor="middle" font-size="9" fill="#666" style="font-family:Vazirmatn,Tahoma,sans-serif">${faNum(i + 1)} / ${faNum(n)}</text>`
    + (EXP.credit ? creditSvg(pw - 28, ph - 9, 8) : "")
    + (pg.run ? `<text x="${pw / 2}" y="17" text-anchor="middle" direction="rtl" font-size="9" fill="#555" style="font-family:Vazirmatn,Tahoma,sans-serif">${esc(pg.run)}</text>` : "");
}
function printPagesHtml({ pw, ph, pages }) {
  return pages.map((pg, i) => `<section class="pp" style="width:${pw}pt;height:${ph}pt"><svg xmlns="http://www.w3.org/2000/svg" width="${pw}pt" height="${ph}pt" viewBox="0 0 ${pw} ${ph}" style="display:block">${pageSvgBody(pg, i, pages.length, pw, ph)}</svg></section>`).join("");
}
function pdfPrint() {
  const setup = pageSetup(exportDoc()), { pw, ph } = setup, html = printPagesHtml(setup);
  $$("#print-root, #print-style").forEach(e => e.remove()); if (pdfPrint.oldTitle) { document.title = pdfPrint.oldTitle; pdfPrint.oldTitle = null; }
  const st = document.createElement("style"); st.id = "print-style";
  st.textContent = `@page{size:${pw}pt ${ph}pt;margin:0}
#print-root{display:none}
@media print{html,body{height:auto!important;overflow:visible!important;background:#fff!important}
body>*:not(#print-root){display:none!important}
#print-root{display:block!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
#print-root svg text{${EXP.ops === "liga" ? "font-variant-ligatures:normal!important" : "font-variant-ligatures:none!important;font-feature-settings:'liga' 0,'calt' 0"}}
#print-root .pp{box-sizing:border-box;position:relative;overflow:hidden;background:#fff;break-after:page;page-break-after:always}
#print-root .pp:last-child{break-after:auto;page-break-after:auto}
#print-root .pn{position:absolute;bottom:12pt;left:0;right:0;text-align:center;font:9pt Vazirmatn,sans-serif;color:#666}}`;
  const root = document.createElement("div"); root.id = "print-root"; root.innerHTML = html;
  document.head.appendChild(st); document.body.appendChild(root);
  const oldTitle = document.title; document.title = exportName();
  // در موبایل afterprint تقریباً بلافاصله می‌آید (پیش از ساخته‌شدن پیش‌نمایش چاپ)؛ پس صفحه‌ی چاپ را زود پاک نمی‌کنیم
  // (روی صفحه display:none است) و تا خروجی بعدی یا چند دقیقه نگه می‌داریم
  clearTimeout(pdfPrint.t); pdfPrint.t = setTimeout(() => { document.title = oldTitle; root.remove(); st.remove(); }, 180000);
  pdfPrint.oldTitle = pdfPrint.oldTitle || oldTitle;
  setTimeout(() => window.print(), 80); // فونت‌ها/تصویر فرصت رندر داشته باشند
}
function buildPdf(pages, pw, ph) {
  const enc = new TextEncoder(), chunks = [], offsets = [];
  let len = 0;
  const put = x => { const b = typeof x === "string" ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const obj = (n, body, stream) => { offsets[n] = len; put(`${n} 0 obj\n${body}\n`); if (stream) { put("stream\n"); put(stream); put("\nendstream\n"); } put("endobj\n"); };
  put("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${pages.map((p, i) => `${3 + i * 3} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  pages.forEach((p, i) => {
    const n = 3 + i * 3, content = `q ${p.w.toFixed(2)} 0 0 ${p.h.toFixed(2)} ${p.x.toFixed(2)} ${p.y.toFixed(2)} cm /Im0 Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${content.length} >>`, content);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg);
  });
  const count = 3 + pages.length * 3, xref = len;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) put(String(offsets[n]).padStart(10, "0") + " 00000 n \n");
  put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}
function csvText() {
  const tables = flatTraces(traceTables());
  if (!tables.length) throw new Error("جدول ردیابی خالی است؛ اول برنامه را اجرا کن.");
  const q = v => { let s = String(v); if (/^[=+@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return "\uFEFF" + tables.map(t => (tables.length > 1 ? q(t.title) + "\r\n" : "") + [...(t.groups ? [["", ...t.groups.flatMap(g => [g.label, ...Array(g.span - 1).fill("")])]] : []), t.head, ...t.rows.filter(r => r.cells || r.ret !== undefined).map(r => r.cells ? [r.n, ...r.cells.map(c => c.v)] : ["مقدار برگشتی (return)", r.ret])].map(r => r.map(q).join(",")).join("\r\n")).join("\r\n\r\n");
}
function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
const safeName = n => ((n || "").replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim()) || "flowchart";
const fileBase = () => safeName(S.name);
function openExport() {
  EXP.head = SETTINGS.head; try { EXP.hsize = localStorage.getItem("fc.hsize") || "auto"; } catch {} EXP.projects = null; EXP.skip = new Set(); // هر بار پیش‌فرض: فقط پروژه‌ی فعلی، همه‌ی زیرفلوچارت‌ها
  const seg = (key, label, opts) => `<div class="opt-row" id="row-${key}"><label>${label}</label><div class="seg" data-key="${key}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(EXP[key]) === v ? "active" : ""}">${t}</button>`).join("")}</div></div>`;
  if (!EXP.date) EXP.date = new Date().toLocaleDateString("fa-IR");
  const field = (k, label) => `<div class="form-row"><label>${label}</label><input class="fa" data-f="${k}" value="${attr(EXP[k])}"></div>`;
  if (!EXP.title || EXP.title === EXP.titleAuto) { EXP.title = S.name; EXP.titleAuto = S.name; } // عنوان خودکار با نام پروژه‌ی فعلی همگام می‌ماند؛ عنوانی که خودت تایپ کرده‌ای دست نمی‌خورد
  const save = (kind) => async () => {
    try {
      if (kind === "png" || kind === "svg") { const f = await imageFile(kind); download(f.blob, f.name); }
      if (kind === "pdf") { if (typeof window.print === "function") { pdfPrint(); toast("در پنجرهٔ چاپ «ذخیره به‌صورت PDF» را انتخاب کن."); } else download(await pdfBlob(), exportName() + ".pdf"); }
      if (kind === "pdfimg") download(await pdfBlob(), exportName() + ".pdf");
      if (kind === "csv") download(new Blob([csvText()], { type: "text/csv;charset=utf-8" }), fileBase() + "-trace.csv");
    } catch (e) { toast(e.message, "err"); }
  };
  const check = (id, on, label) => `<label class="checkline"><input type="checkbox" id="${id}" ${on ? "checked" : ""}> ${label}</label>`;
  const only = (kind, html) => `<div class="exp-only" data-for="${kind}">${html}</div>`;
  openModal("خروجی گرفتن",
    seg("pv", "نوع خروجی", [["pages", "PDF (چاپ)"], ["image", "تصویر (PNG / SVG)"]]) +
    only("pages", seg("layout", "کاغذ A4", [["auto", "خودکار"], ["portrait", "عمودی"], ["landscape", "افقی"]]) + seg("fit", "صفحه‌ها", [["one", "همه‌ی شکل‌ها در یک صفحه"], ["multi", "چندصفحه‌ای (خوانا)"]])) +
    only("image", seg("split", "فایل‌ها", [["one", "یک تصویر"], ["each", "هر فلوچارت جدا"]]) + `<div id="exp-arr">` + seg("arr", "چیدمان", [["auto", "خودکار"], ["wide", "افقی ۱۶:۹"], ["tall", "عمودی A4"], ["row", "یک ردیف"], ["col", "زیر هم"]]) + `</div>`) +
    check("exp-wrap", EXP.wrap, "فلوچارتِ خیلی بلند در چند ستونِ کنار هم") +
    `<div id="export-preview"></div>` +
    `<div class="opt-row"><label>چه چیزی در خروجی باشد؟</label><div id="exp-parts">
      <label class="checkline"><input type="checkbox" data-part="main" ${EXP.parts.main ? "checked" : ""}> فلوچارت اصلی</label>
      <label class="checkline"><input type="checkbox" data-part="funcs" ${EXP.parts.funcs ? "checked" : ""}> زیرفلوچارت‌ها (توابع)</label>
      <label class="checkline"><input type="checkbox" data-part="trace" ${EXP.parts.trace ? "checked" : ""}> جدول ردیابی (با جدول توابع)</label></div></div>` +
    (S.prog.funcs.length > 1 ? `<div id="exp-funcs" class="exp-chips">${S.prog.funcs.map(f => `<label class="checkline"><input type="checkbox" data-fn="${attr(f.name)}" checked> <bdi>${esc(f.name)}</bdi></label>`).join("")}</div>` : "") +
    (TABS.list.length > 1 ? `<div class="opt-row"><label>پروژه‌ها (چندتا = یک فایل) <button class="link-btn" id="exp-all" type="button">همه</button></label><div id="exp-projs">${TABS.list.map(t => `<label class="checkline"><input type="checkbox" data-p="${t.id}" ${(EXP.projects && EXP.projects.length ? EXP.projects.includes(t.id) : t.id === TABS.active) ? "checked" : ""}> ${esc((t.id === TABS.active ? S.name : t.name) || "بدون‌نام")}</label>`).join("")}</div></div>` : "") +
    seg("style", "رنگ", [["color", "رنگی"], ["bw", "سیاه‌وسفید"]]) +
    (hasComments(S.prog) || TABS.list.length > 1 ? check("exp-cm", EXP.comments !== false, "کامنت‌ها را در خروجی بیاور") : "") +
    check("exp-header", EXP.header, "سربرگ (عنوان، نام، شماره‌ی دانشجویی)") +
    `<div id="exp-fields" class="form-grid" style="${EXP.header ? "" : "display:none"}">${field("title", "عنوان")}${field("student", "نام دانشجو")}${field("sid", "شماره‌ی دانشجویی")}${field("date", "تاریخ")}</div>
    <div id="exp-hsize" style="${EXP.header ? "" : "display:none"}">${seg("hsize", "اندازه‌ی سربرگ", [["auto", "خودکار"], ["s", "کوچک"], ["m", "متوسط"], ["l", "بزرگ"]])}</div>
    <details class="exp-more"><summary>تنظیمات بیشتر</summary>` +
    (S.prog.funcs.length ? seg("head", "سرِ فلوچارتِ تابع", HEAD_OPTS) : "") +
    seg("ops", "علامت‌های مقایسه", [["ascii", "همان‌طور که نوشته شده (!= == <= >=)"], ["math", "ریاضی (≠ = ≤ ≥)"], ["liga", "لیگاتور فونت"]]) +
    only("image", seg("scale", "کیفیت PNG", [["1", "۱×"], ["2", "۲×"], ["4", "۴×"]]) + seg("bg", "پس‌زمینه", [["white", "سفید"], ["transparent", "شفاف"]]) + seg("svgfont", "فونت در فایل SVG", [["embed", "جاسازی‌شده (همه‌جا درست)"], ["light", "سبک (حجم کم)"]])) +
    check("exp-credit", EXP.credit, "زیر خروجی بنویس «ساخته‌شده با روند»") + `<div id="exp-credit-sub" style="${EXP.credit ? "" : "display:none;"}margin:0 22px 8px">${check("exp-csite", EXP.creditSite !== false, "آدرس سایت (فقط روی نسخه‌ی آنلاین)")}${check("exp-crepo", EXP.creditRepo, "آدرس مخزن گیت‌هاب")}</div></details>`,
    [{ label: "PNG", primary: true, fn: save("png") }, { label: "SVG", fn: save("svg") }, { label: "PDF", fn: save("pdf") }, { label: "PDF تصویری (دانلود مستقیم)", fn: save("pdfimg") }, { label: "CSV ردیابی", fn: save("csv") },
     { label: "کپی", fn: () => { try { navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob() })]).then(() => toast("کپی شد.", "ok"), () => toast("کپی در این مرورگر ممکن نیست.", "err")); } catch (e) { toast("کپی در این مرورگر ممکن نیست.", "err"); } } },
     { label: "اشتراک‌گذاری", fn: async () => { try { const file = new File([await pngBlob()], exportName() + ".png", { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else download(file, file.name); } catch (e) { if (e.name !== "AbortError") toast(e.message, "err"); } } }]);
  const syncTitle = () => { // تا وقتی عنوان را دستی عوض نکرده‌ای، کادر همان چیزی را نشان می‌دهد که چاپ می‌شود
    const inp = $('#exp-fields [data-f="title"]'); if (!inp || EXP.title !== EXP.titleAuto) return;
    const ids = EXP.projects || [], many = ids.length > 1, one = ids.length === 1 && ids[0] !== TABS.active ? (TABS.list.find(t => t.id === ids[0]) || {}).name : S.name;
    inp.value = many ? "" : one || ""; inp.placeholder = many ? "خالی = نام هر پروژه جداگانه نوشته می‌شود" : "";
  };
  const show = () => { // فقط گزینه‌ها و دکمه‌های مربوط به همین نوع خروجی
    const img = EXP.pv === "image";
    $$("#modal-body .exp-only").forEach(e => e.style.display = e.dataset.for === EXP.pv ? "" : "none");
    $("#exp-arr").style.display = EXP.split === "each" ? "none" : "";
    $$("#modal-foot button").forEach(b => { const k = b.textContent; const want = /^(PNG|SVG|کپی|اشتراک‌گذاری)$/.test(k) ? img : /^PDF/.test(k) ? !img : /CSV/.test(k) ? !!EXP.parts.trace : true; b.style.display = want ? "" : "none"; b.classList.toggle("primary", k === (img ? "PNG" : "PDF")); });
  };
  const preview = () => { // پیش‌نمایش با همان چیدمانِ خروجی؛ بدون data-URI سنگین
    show();
    const host = $("#export-preview"), bare = s => s.replace(/<style>.*?<\/style>/s, "");
    try {
      if (EXP.pv === "image") {
        if (EXP.split !== "each") { const im = combinedSvg(false, true); host.innerHTML = `<div class="pv-info">${faNum(im.W)} × ${faNum(im.H)} پیکسل</div>` + bare(im.svg); return; }
        const list = separateImages(false, true);
        host.innerHTML = `<div class="pv-info">${faNum(list.length)} تصویر${list.length > 1 ? " در یک فایل ZIP" : ""}</div><div class="pv-pages">` + list.slice(0, 12).map(i => `<figure>${bare(i.svg)}<figcaption><bdi>${esc(i.name)}</bdi></figcaption></figure>`).join("") + `</div>`;
        return;
      }
      const { pw, ph, pages } = pageSetup(exportDoc()), MAXP = 12;
      host.innerHTML = `<div class="pv-info">${faNum(pages.length)} صفحه‌ی ${pw > ph ? "افقی" : "عمودی"} (دقیقاً همین چیدمان در PDF می‌آید)</div><div class="pv-pages">` +
        pages.slice(0, MAXP).map((pg, i) => `<figure><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}">${pageSvgBody(pg, i, pages.length, pw, ph)}</svg></figure>`).join("") +
        `</div>` + (pages.length > MAXP ? `<div class="pv-info">… و ${faNum(pages.length - MAXP)} صفحه‌ی دیگر</div>` : "");
    } catch (e) { host.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; }
  };
  $$("#modal-body .seg button").forEach(b => b.onclick = () => { const s = b.parentElement; [...s.children].forEach(x => x.classList.remove("active")); b.classList.add("active"); EXP[s.dataset.key] = b.dataset.v; if (s.dataset.key === "head") setHead(b.dataset.v); if (s.dataset.key === "hsize") try { localStorage.setItem("fc.hsize", b.dataset.v); } catch {} preview(); });
  $$("#exp-parts input").forEach(i => i.onchange = () => { EXP.parts = { ...EXP.parts, [i.dataset.part]: i.checked }; preview(); });
  if ($("#exp-all")) $("#exp-all").onclick = () => { $$("#exp-projs input").forEach(i => i.checked = true); EXP.projects = $$("#exp-projs input").map(x => x.dataset.p); syncTitle(); preview(); };
  $$("#exp-projs input").forEach(i => i.onchange = () => { EXP.projects = $$("#exp-projs input:checked").map(x => x.dataset.p); syncTitle(); preview(); });
  if ($("#exp-credit")) {
    $("#exp-credit").onchange = e => { EXP.credit = e.target.checked; $("#exp-credit-sub").style.display = EXP.credit ? "" : "none"; preview(); };
    $("#exp-csite").onchange = e => { EXP.creditSite = e.target.checked; preview(); };
    $("#exp-crepo").onchange = e => { EXP.creditRepo = e.target.checked; preview(); };
  }
  $("#exp-wrap").onchange = e => { EXP.wrap = e.target.checked; preview(); };
  $$("#exp-funcs input").forEach(i => i.onchange = () => { i.checked ? EXP.skip.delete(i.dataset.fn) : EXP.skip.add(i.dataset.fn); preview(); });
  if ($("#exp-cm")) $("#exp-cm").onchange = e => { EXP.comments = e.target.checked; preview(); };
  $("#exp-header").onchange = e => { EXP.header = e.target.checked; $("#exp-fields").style.display = $("#exp-hsize").style.display = EXP.header ? "" : "none"; preview(); };
  $$("#exp-fields input").forEach(i => i.oninput = () => { EXP[i.dataset.f] = i.value; preview(); });
  syncTitle(); preview();
}

