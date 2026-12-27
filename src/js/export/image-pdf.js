/* ---------- export ---------- */
const EXP = { comments: true, parts: { main: true, funcs: true, trace: false }, scale: 2, bg: "white", style: "color", layout: "portrait", fit: "one", header: false, title: "", student: "", sid: "", date: "", svgfont: "embed", ops: "ascii", credit: false, creditSite: true, creditRepo: false, pv: "pages" };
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
function fixOps(svg) { // «علامت‌ها» در خروجی: ascii = همان نوشته، math = ≠ ≤ ≥ =، liga = لیگاتورِ خودِ فونت
  if (EXP.ops !== "math") return svg;
  return svg.replace(/>([^<>]+)</g, (m, t) => ">" + t.replace(/&lt;=/g, "≤").replace(/&gt;=/g, "≥").replace(/!=/g, "≠").replace(/==/g, "=") + "<");
}
const ligCss = () => EXP.ops === "liga" ? "" : "svg text{font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0}";
function textItem(lines, c, size) {
  const w = Math.max(200, ...lines.map(x => textWidth(x) + 60)), h = lines.length * 24 + 4;
  return { inner: lines.map((x, i) => svgText(w / 2, 14 + i * 24, x, c.text, i ? 12 : size || 16)).join(""), w, h };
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
    const names = [...(parts.main ? ["main"] : []), ...(parts.funcs ? p.prog.funcs.map(f => f.name) : [])];
    if (!names.length && !parts.trace) throw new Error("حداقل یکی از موردها (فلوچارت اصلی، زیرفلوچارت‌ها، جدول ردیابی) را تیک بزن.");
    for (const n of names) { const l = layoutFlow(p.prog, n, { comments: EXP.comments !== false }); items.push({ inner: fixOps(l.render(c)), w: l.width, h: l.height, kind: "chart", cuts: cutsOf(l) }); }
    if (parts.trace) {
      let tables, note = "";
      if (p.live && R.rows.length) tables = flatTraces(traceTables());
      else if (!multi) throw new Error("جدول ردیابی خالی است؛ اول برنامه را اجرا کن.");
      else ({ tables, note } = silentTraceTables(p.prog, p.inputs));
      if (!tables.length) items.push(textItem(["جدول ردیابی: " + (note || "برنامه چیزی اجرا نکرد.")], c, 12));
      else { tables.forEach(t => items.push(traceItem(t, c))); if (note) items.push(textItem([note], c, 11)); }
    }
    if (CONV.custom && names.length) { const cn = textItem(["قرارداد رسم: " + CONV.name + " (تغییریافته از " + convBase(CONV.base).short + ")"], c, 11); cn.glue = true; cn.kind = "head"; items.unshift(cn); }
    if (multi) { const ti = textItem([p.name], c, 18); ti.glue = true; ti.kind = "head"; items.unshift(ti); }
    if (EXP.header && (!once || !doc.length)) { const lines = headerLines(p.name, multi); if (lines.length) { const hi = textItem(lines, c, 16); hi.glue = true; hi.kind = "head"; hi.info = true; items.unshift(hi); } }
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
function combinedSvg(transparent, light) {
  const items = exportItems(), W = Math.ceil(Math.max(...items.map(i => i.w), EXP.credit ? creditWidth(12) : 0));
  let y = 0, inner = "";
  for (const it of items) { inner += `<g transform="translate(${(W - it.w) / 2},${y})">${it.inner}</g>`; y += it.h + 20; }
  if (EXP.credit) { const h = creditHeight(12); inner += creditSvg(W - 12, y + h - 4, 12); y += h + 6; y += 20; }
  return { svg: wrapSvg(inner, W, Math.ceil(y - 20), transparent, light), W, H: Math.ceil(y - 20) };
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
async function pngBlob() {
  const { svg, W, H } = combinedSvg(EXP.bg === "transparent");
  const s = Math.min(+EXP.scale, 16000 / W, 16000 / H, Math.sqrt(36e6 / (W * H)));
  const cv = document.createElement("canvas"); cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  cv.getContext("2d").drawImage(await svgImage(svg), 0, 0, cv.width, cv.height);
  return canvasBlob(cv, "image/png");
}
async function pdfBlob() { // PDF تصویری: همان چیدمانِ PDF برداری، هر صفحه یک تصویر
  const [pw, ph] = EXP.layout === "landscape" ? [842, 595] : [595, 842], k = 2.5, pages = buildPages(exportDoc(), pw, ph), out = [];
  for (let i = 0; i < pages.length; i++) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw * k}" height="${ph * k}" viewBox="0 0 ${pw} ${ph}"><style>${ligCss()}${fontCss()}</style><rect width="${pw}" height="${ph}" fill="#ffffff"/>${pageSvgBody(pages[i], i, pages.length, pw, ph)}</svg>`;
    const img = await svgImage(svg), cv = document.createElement("canvas"); cv.width = Math.round(pw * k); cv.height = Math.round(ph * k);
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    out.push({ jpeg: new Uint8Array(await (await canvasBlob(cv, "image/jpeg", 0.93)).arrayBuffer()), pxW: cv.width, pxH: cv.height, w: pw, h: ph, x: 0, y: 0 });
  }
  return buildPdf(out, pw, ph);
}
/* PDF برداری: صفحه‌ها (SVG واقعی + متن واقعی) ساخته و با موتور چاپِ مرورگر به PDF تبدیل می‌شوند */
function splitForPage(it, aw, ah, fullH) {
  fullH = fullH || ah;
  if (it.tbl) { // جدول ردیابی بلند: ردیف‌ها بین صفحه‌ها تقسیم می‌شود و سرستون هر صفحه تکرار می‌شود
    const { t, c, n, off } = it.tbl, sc = Math.min(aw / it.w, 1), per = Math.max(1, Math.floor((ah / sc - 30 - off - 30 - 20) / 30));
    if (n <= per) return [{ inner: it.inner, w: it.w, h: it.h, sc, top: 0, part: it.h }];
    const out = [];
    for (let i = 0; i < n; i += per) { const ch = traceItem(t, c, i, Math.min(n, i + per)); out.push({ inner: ch.inner, w: ch.w, h: ch.h, sc, top: 0, part: ch.h }); }
    return out;
  }
  const w = Math.ceil(it.w), h = Math.ceil(it.h);
  if (EXP.fit === "one") return [{ inner: it.inner, w, h, sc: Math.min(aw / w, ah / h, 1), top: 0, part: h }];
  const sc = Math.min(aw / w, 0.75), cuts = it.cuts || [], out = [];
  let top = 0, first = true;
  while (top < h) { // برش فقط بین شکل‌ها (اگر جای امنی باشد)، نه وسط یک شکل
    const room = Math.max(40, Math.floor((first ? ah : fullH) / sc)); first = false;
    let end = Math.min(h, top + room);
    if (end < h) { const c = cuts.filter(v => v > top + room * 0.4 && v <= end); if (c.length) end = c[c.length - 1]; }
    out.push({ inner: it.inner, w, h, sc, top, part: end - top }); top = end;
  }
  return out;
}
function buildPages(doc, pw, ph) { // چیدمانِ مشترکِ PDF برداری و تصویری: هر صفحه = فهرستی از قطعه‌های SVG با مختصات
  const M = 28, aw = pw - 2 * M, ah = ph - 2 * M - 14, pages = [];
  let run = "";
  const newPage = () => { const p = { els: [], y: 0, run }; pages.push(p); return p; };
  for (const proj of doc) {
    run = proj.run || "";
    let items = proj.items, cur = null;
    const charts = items.filter(i => i.kind === "chart");
    if (EXP.fit === "one" && charts.length) { // سربرگ + همه‌ی فلوچارت‌های پروژه کنار هم در «یک» صفحه
      const pg = newPage(); let y = 0;
      if (items.some(i => i.info)) pg.run = ""; // این صفحه خودش سربرگ دارد
      for (const h of items.filter(i => i.kind === "head")) { const w = Math.ceil(h.w), hh = Math.ceil(h.h), sc = Math.min(1, aw / w); pg.els.push({ inner: h.inner, w, top: 0, part: hh, sc, x: M + (aw - w * sc) / 2, y: M + y }); y += hh * sc + 8; }
      const GAP = 28, ws = charts.map(c => Math.ceil(c.w)), hs = charts.map(c => Math.ceil(c.h));
      const rowW = ws.reduce((a, b) => a + b, 0) + GAP * (charts.length - 1), rowH = Math.max(...hs);
      const sc = Math.min(1, aw / rowW, (ah - y) / rowH);
      let x = M + (aw + rowW * sc) / 2; // راست‌به‌چپ: فلوچارت اصلی سمت راست
      charts.forEach((c, i) => { x -= ws[i] * sc; pg.els.push({ inner: c.inner, w: ws[i], top: 0, part: hs[i], sc, x, y: M + y }); x -= GAP * sc; });
      items = items.filter(i => i.kind !== "head" && i.kind !== "chart");
    }
    let glued = false; // سربرگ/عنوان پروژه به شکل بعدی می‌چسبد
    for (const it of items) {
      const avail = glued && cur && ah - cur.y > 150 ? ah - cur.y : ah;
      for (const pc of splitForPage(it, aw, avail, ah)) {
        const hh = pc.part * pc.sc;
        if (!cur || (cur.y + hh > ah && cur.els.length)) cur = newPage();
        if (it.info) cur.run = "";
        cur.els.push({ inner: pc.inner, w: pc.w, top: pc.top, part: pc.part, sc: pc.sc, x: M + (aw - pc.w * pc.sc) / 2, y: M + cur.y });
        cur.y += hh + 10;
      }
      glued = !!it.glue;
    }
    cur = null;
  }
  return pages;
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
    + `<text x="${pw / 2}" y="${ph - 14}" text-anchor="middle" font-size="9" fill="#666" style="font-family:Vazirmatn,Tahoma,sans-serif">${faNum(i + 1)} / ${faNum(n)}</text>`
    + (EXP.credit ? creditSvg(pw - 28, ph - 9, 8) : "")
    + (pg.run ? `<text x="${pw / 2}" y="17" text-anchor="middle" direction="rtl" font-size="9" fill="#555" style="font-family:Vazirmatn,Tahoma,sans-serif">${esc(pg.run)}</text>` : "");
}
function printPagesHtml(doc, pw, ph) {
  const pages = buildPages(doc, pw, ph);
  return pages.map((pg, i) => `<section class="pp" style="width:${pw}pt;height:${ph}pt"><svg xmlns="http://www.w3.org/2000/svg" width="${pw}pt" height="${ph}pt" viewBox="0 0 ${pw} ${ph}" style="display:block">${pageSvgBody(pg, i, pages.length, pw, ph)}</svg></section>`).join("");
}
function pdfPrint() {
  const [pw, ph] = EXP.layout === "landscape" ? [842, 595] : [595, 842];
  const doc = exportDoc(), html = printPagesHtml(doc, pw, ph);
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
  EXP.projects = null; // هر بار پیش‌فرض: فقط پروژه‌ی فعلی
  const seg = (key, label, opts) => `<div class="opt-row" id="row-${key}"><label>${label}</label><div class="seg" data-key="${key}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(EXP[key]) === v ? "active" : ""}">${t}</button>`).join("")}</div></div>`;
  if (!EXP.date) EXP.date = new Date().toLocaleDateString("fa-IR");
  const field = (k, label) => `<div class="form-row"><label>${label}</label><input class="fa" data-f="${k}" value="${attr(EXP[k])}"></div>`;
  if (!EXP.title || EXP.title === EXP.titleAuto) { EXP.title = S.name; EXP.titleAuto = S.name; } // عنوان خودکار با نام پروژه‌ی فعلی همگام می‌ماند؛ عنوانی که خودت تایپ کرده‌ای دست نمی‌خورد
  const save = (kind) => async () => {
    try {
      if (kind === "png") download(await pngBlob(), exportName() + ".png");
      if (kind === "svg") download(new Blob([combinedSvg(EXP.bg === "transparent", EXP.svgfont === "light").svg], { type: "image/svg+xml" }), exportName() + ".svg");
      if (kind === "pdf") { if (typeof window.print === "function") { pdfPrint(); toast("در پنجرهٔ چاپ «ذخیره به‌صورت PDF» را انتخاب کن."); } else download(await pdfBlob(), exportName() + ".pdf"); }
      if (kind === "pdfimg") download(await pdfBlob(), exportName() + ".pdf");
      if (kind === "csv") download(new Blob([csvText()], { type: "text/csv;charset=utf-8" }), fileBase() + "-trace.csv");
    } catch (e) { toast(e.message, "err"); }
  };
  openModal("خروجی گرفتن",
    `<div class="opt-row"><label>چه چیزی در خروجی باشد؟</label><div id="exp-parts">
      <label class="checkline"><input type="checkbox" data-part="main" ${EXP.parts.main ? "checked" : ""}> فلوچارت اصلی</label>
      <label class="checkline"><input type="checkbox" data-part="funcs" ${EXP.parts.funcs ? "checked" : ""}> زیرفلوچارت‌ها (توابع)</label>
      <label class="checkline"><input type="checkbox" data-part="trace" ${EXP.parts.trace ? "checked" : ""}> جدول ردیابی (با جدول توابع)</label></div></div><div id="export-preview"></div>` +
    (TABS.list.length > 1 ? `<div class="opt-row"><label>پروژه‌ها (چندتا = یک فایل) <button class="link-btn" id="exp-all" type="button">همه</button></label><div id="exp-projs">${TABS.list.map(t => `<label class="checkline"><input type="checkbox" data-p="${t.id}" ${(EXP.projects && EXP.projects.length ? EXP.projects.includes(t.id) : t.id === TABS.active) ? "checked" : ""}> ${esc((t.id === TABS.active ? S.name : t.name) || "بدون‌نام")}</label>`).join("")}</div></div>` : "") +
    seg("style", "سبک", [["color", "رنگی"], ["bw", "سیاه‌وسفید"]]) + `<label class="checkline"><input type="checkbox" id="exp-credit" ${EXP.credit ? "checked" : ""}> زیر خروجی بنویس «ساخته‌شده با روند»</label><div id="exp-credit-sub" style="${EXP.credit ? "" : "display:none;"}margin:0 22px 8px"><label class="checkline"><input type="checkbox" id="exp-csite" ${EXP.creditSite !== false ? "checked" : ""}> آدرس سایت (فقط روی نسخه‌ی آنلاین)</label><label class="checkline"><input type="checkbox" id="exp-crepo" ${EXP.creditRepo ? "checked" : ""}> آدرس مخزن گیت‌هاب</label></div>` + seg("ops", "علامت‌های مقایسه در شکل‌ها", [["ascii", "همان‌طور که نوشته شده (!= == <= >=)"], ["math", "ریاضی (≠ = ≤ ≥)"], ["liga", "لیگاتور فونت"]]) + seg("bg", "پس‌زمینه (PNG/SVG)", [["white", "سفید"], ["transparent", "شفاف"]]) +
    seg("svgfont", "فونت در فایل SVG", [["embed", "جاسازی‌شده (همه‌جا درست)"], ["light", "سبک (حجم کم)"]]) +
    seg("scale", "مقیاس PNG", [["1", "۱×"], ["2", "۲×"], ["4", "۴×"]]) + seg("layout", "صفحه‌ی PDF", [["portrait", "A4 عمودی"], ["landscape", "A4 افقی"]]) +
    seg("pv", "پیش‌نمایش", [["pages", "صفحه‌های PDF"], ["image", "تصویر یکپارچه (PNG/SVG)"]]) + seg("fit", "PDF", [["one", "همه‌ی شکل‌ها در یک صفحه"], ["multi", "چندصفحه‌ای (خوانا)"]]) +
    (hasComments(S.prog) || TABS.list.length > 1 ? `<label class="checkline"><input type="checkbox" id="exp-cm" ${EXP.comments !== false ? "checked" : ""}> کامنت‌ها را در خروجی بیاور</label>` : "") +
    `<label class="checkline"><input type="checkbox" id="exp-header" ${EXP.header ? "checked" : ""}> سربرگ</label>
    <div id="exp-fields" class="form-grid" style="${EXP.header ? "" : "display:none"}">${field("title", "عنوان")}${field("student", "نام دانشجو")}${field("sid", "شماره‌ی دانشجویی")}${field("date", "تاریخ")}</div>`,
    [{ label: "PNG", primary: true, fn: save("png") }, { label: "SVG", fn: save("svg") }, { label: "PDF", fn: save("pdf") }, { label: "PDF تصویری (دانلود مستقیم)", fn: save("pdfimg") }, { label: "CSV ردیابی", fn: save("csv") },
     { label: "کپی", fn: () => { try { navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob() })]).then(() => toast("کپی شد.", "ok"), () => toast("کپی در این مرورگر ممکن نیست.", "err")); } catch (e) { toast("کپی در این مرورگر ممکن نیست.", "err"); } } },
     { label: "اشتراک‌گذاری", fn: async () => { try { const file = new File([await pngBlob()], exportName() + ".png", { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else download(file, file.name); } catch (e) { if (e.name !== "AbortError") toast(e.message, "err"); } } }]);
  const syncTitle = () => { // تا وقتی عنوان را دستی عوض نکرده‌ای، کادر همان چیزی را نشان می‌دهد که چاپ می‌شود
    const inp = $('#exp-fields [data-f="title"]'); if (!inp || EXP.title !== EXP.titleAuto) return;
    const ids = EXP.projects || [], many = ids.length > 1, one = ids.length === 1 && ids[0] !== TABS.active ? (TABS.list.find(t => t.id === ids[0]) || {}).name : S.name;
    inp.value = many ? "" : one || ""; inp.placeholder = many ? "خالی = نام هر پروژه جداگانه نوشته می‌شود" : "";
  };
  const preview = () => { // پیش‌نمایش با همان چیدمانِ PDF (صفحه‌به‌صفحه)؛ بدون data-URI سنگین
    const host = $("#export-preview");
    try {
      if (EXP.pv === "image") { host.innerHTML = combinedSvg(false, true).svg.replace(/<style>.*?<\/style>/s, ""); return; }
      const [pw, ph] = EXP.layout === "landscape" ? [842, 595] : [595, 842], pages = buildPages(exportDoc(), pw, ph), MAXP = 12;
      host.innerHTML = `<div class="pv-info">${faNum(pages.length)} صفحه (دقیقاً همین چیدمان در PDF می‌آید)</div><div class="pv-pages">` +
        pages.slice(0, MAXP).map((pg, i) => `<figure><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}">${pageSvgBody(pg, i, pages.length, pw, ph)}</svg></figure>`).join("") +
        `</div>` + (pages.length > MAXP ? `<div class="pv-info">… و ${faNum(pages.length - MAXP)} صفحه‌ی دیگر</div>` : "");
    } catch (e) { host.innerHTML = `<p style="color:var(--danger)">${esc(e.message)}</p>`; }
  };
  $$("#modal-body .seg button").forEach(b => b.onclick = () => { const s = b.parentElement; [...s.children].forEach(x => x.classList.remove("active")); b.classList.add("active"); EXP[s.dataset.key] = b.dataset.v; preview(); });
  $$("#exp-parts input").forEach(i => i.onchange = () => { EXP.parts = { ...EXP.parts, [i.dataset.part]: i.checked }; preview(); });
  if ($("#exp-all")) $("#exp-all").onclick = () => { $$("#exp-projs input").forEach(i => i.checked = true); EXP.projects = $$("#exp-projs input").map(x => x.dataset.p); syncTitle(); preview(); };
  $$("#exp-projs input").forEach(i => i.onchange = () => { EXP.projects = $$("#exp-projs input:checked").map(x => x.dataset.p); syncTitle(); preview(); });
  if ($("#exp-credit")) {
    $("#exp-credit").onchange = e => { EXP.credit = e.target.checked; $("#exp-credit-sub").style.display = EXP.credit ? "" : "none"; preview(); };
    $("#exp-csite").onchange = e => { EXP.creditSite = e.target.checked; preview(); };
    $("#exp-crepo").onchange = e => { EXP.creditRepo = e.target.checked; preview(); };
  }
  if ($("#exp-cm")) $("#exp-cm").onchange = e => { EXP.comments = e.target.checked; preview(); };
  $("#exp-header").onchange = e => { EXP.header = e.target.checked; $("#exp-fields").style.display = EXP.header ? "" : "none"; preview(); };
  $$("#exp-fields input").forEach(i => i.oninput = () => { EXP[i.dataset.f] = i.value; preview(); });
  syncTitle(); preview();
}

