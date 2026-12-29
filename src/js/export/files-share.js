/* ---------- files, samples, dialogs ---------- */
/* منبعِ خروجی: پروژه‌ی باز، یا یک رکوردِ «پروژه‌های اخیر» */
const projectData = r => r && typeof r.text === "string" ? { name: r.name, text: r.text, inputs: r.inputs || [], tests: r.tests, conv: r.conv || "course" }
  : { name: S.name, text: serializeProgram(S.prog), inputs: S.inputs, tests: S.tests, conv: CONV.id };
function saveProjectFile(rec) {
  const p = projectData(rec);
  download(new Blob([JSON.stringify({ app: "flowchart", version: 2, name: p.name, text: p.text, inputs: p.inputs, tests: hasTestData(p.tests) ? p.tests : undefined, conv: p.conv, convSpec: convSpec(p.conv) }, null, 2)], { type: "application/json" }), safeName(p.name) + ".json");
}
function readProjectText(name, text) { // متن فایل (json پروژه یا txt برنامه) → {name, prog, inputs}
  const isJson = /^\s*\{/.test(text), d = isJson ? JSON.parse(text) : { text };
  if (d && d.app === "flowchart-backup") throw new Error("این فایل پشتیبان است؛ از «پشتیبان‌گیری» بازیابی کن.");
  if (d && d.app === "ravand-convention") { importConv(d.spec); throw new Error("این فایل قرارداد بود و به «قرارداد رسم» اضافه شد"); }
  const prog = programFrom(d);
  return { name: d.name || name.replace(/\.\w+$/, ""), prog, inputs: d.inputs, tests: d.tests, conv: !isJson ? undefined : d.convSpec ? importConv(d.convSpec) : d.conv || "course" };
}
function openFilesInTabs(files) { // هر فایل json/txt در یک تب
  files = [...files]; if (!files.length) return;
  let ok = 0, bad = [];
  const readOne = f => new Promise(res => {
    if (!/\.(json|txt)$/i.test(f.name) && !/^text\//.test(f.type)) { bad.push(f.name + " (فقط json و txt)"); return res(); }
    if (f.size > 3e6) { bad.push(f.name + " (بزرگ‌تر از ۳ مگابایت)"); return res(); }
    const r = new FileReader();
    r.onload = () => { try { const p = readProjectText(f.name, String(r.result)); if (openInTab(p.name, p.prog, p.inputs, p.tests, p.conv)) ok++; else bad.push(f.name + " (تب‌ها پر است)"); } catch (e) { bad.push(f.name + " (" + e.message + ")"); } res(); };
    r.onerror = () => { bad.push(f.name); res(); };
    r.readAsText(f);
  });
  files.reduce((pr, f) => pr.then(() => readOne(f)), Promise.resolve()).then(() => {
    hideStart(); fitToScreen();
    if (bad.length) toast((ok ? ok + " فایل باز شد. " : "") + "بازنشد: " + bad.join("، "), "err"); else toast(ok > 1 ? faNum(ok) + " فایل در تب‌های جدا باز شد." : "فایل باز شد.", "ok");
  });
}
function openProjectFile() {
  const inp = document.createElement("input"); inp.type = "file"; inp.multiple = true; inp.accept = ".json,.txt,application/json,text/plain";
  inp.onchange = () => openFilesInTabs(inp.files);
  inp.click();
}
/* درگ‌ودراپ: فایل‌ها را روی هر جای صفحه رها کن */
(() => {
  let depth = 0; const veil = () => $("#drop-veil"), hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  window.addEventListener("dragenter", e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; veil().hidden = false; });
  window.addEventListener("dragover", e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  window.addEventListener("dragleave", e => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) veil().hidden = true; });
  window.addEventListener("drop", e => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; veil().hidden = true; closeModal(); closeSheet(); openFilesInTabs(e.dataTransfer.files); });
})();

/* ---------- اشتراک با لینک (بدون سرور: کل برنامه، فشرده، در قسمت # آدرس) ---------- */
const b64u = {
  enc(bytes) { let t = ""; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  dec(str) { str = str.replace(/-/g, "+").replace(/_/g, "/"); while (str.length % 4) str += "="; const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; },
};
async function streamBytes(bytes, Ctor, fmt, limit) {
  const cs = new Ctor(fmt), w = cs.writable.getWriter(); w.write(bytes); w.close();
  const r = cs.readable.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (limit && n > limit) throw new Error("حجم لینک بیش از حد بزرگ است."); chunks.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out;
}
async function makeShareToken(rec) {
  const p = projectData(rec);
  return packToken({ n: p.name || "", t: p.text, i: p.inputs.slice(0, 50), q: hasTestData(p.tests) && JSON.stringify(p.tests).length < 3000 ? p.tests : undefined, c: p.conv === "course" ? undefined : p.conv, cs: convSpec(p.conv) });
}
async function packToken(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === "function") { try { return "z." + b64u.enc(await streamBytes(raw, CompressionStream, "deflate-raw")); } catch (e) {} }
  return "u." + b64u.enc(raw);
}
async function readShareToken(tok) {
  const d = await unpackToken(tok);
  if (!d || typeof d.t !== "string") throw new Error("لینک نامعتبر است.");
  return { name: String(d.n || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60) || (d.p ? "سؤال اشتراکی" : "فلوچارت اشتراکی"), text: d.t.slice(0, 200000), tests: d.q, problem: d.p === 1, conv: CONV_LIST.some(c => c.id === d.c) ? d.c : "course", cs: d.cs ? cleanSpec(d.cs) : null, inputs: Array.isArray(d.i) ? d.i.slice(0, 50).map(x => String(x).slice(0, 40)) : [] };
}
async function unpackToken(tok) {
  let bytes = b64u.dec(tok.slice(2));
  if (tok.startsWith("z.")) { if (typeof DecompressionStream !== "function") throw new Error("این مرورگر از لینک فشرده پشتیبانی نمی‌کند؛ مرورگر را به‌روز کن."); bytes = await streamBytes(bytes, DecompressionStream, "deflate-raw", 400000); }
  else if (!tok.startsWith("u.")) throw new Error("لینک نامعتبر است.");
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function openShare(rec) {
  if (!(rec && typeof rec.text === "string") && !progHasWork(S.prog)) return toast("فلوچارت خالی است؛ اول چیزی بساز.");
  let tok; try { tok = await makeShareToken(rec); } catch (e) { return toast("ساختن لینک ممکن نشد.", "err"); }
  const url = location.href.split("#")[0] + "#s=" + tok, isFile = location.protocol === "file:", long = url.length > 6000;
  const warn = (isFile ? `<p class="f-warn">${ic("warn")} این برنامه الان از روی فایل روی همین دستگاه باز شده؛ این لینک فقط روی همین دستگاه کار می‌کند. برای دیگران، برنامه باید روی یک آدرس اینترنتی (مثل GitHub Pages) باشد؛ تا آن موقع «ذخیره» (فایل JSON) یا «کپی کد» را بفرست.</p>` : "") +
    (long ? `<p class="f-warn">${ic("warn")} لینک بلند است (${faNum(url.length)} نویسه)؛ بعضی پیام‌رسان‌ها آن را می‌برند. اگر باز نشد، فایل JSON بفرست.</p>` : "");
  const btns = [{ label: "کپی لینک", primary: true, fn: () => { copyText(url); } }];
  if (navigator.share) btns.push({ label: "اشتراک‌گذاری…", fn: () => navigator.share({ title: projectData(rec).name || "فلوچارت", url }).catch(() => {}) });
  btns.push({ label: "بستن", fn: closeModal });
  openModal("لینک اشتراک", `<p>هر کسی این لینک را باز کند، همین فلوچارت (همراه ورودی‌ها و کامنت‌ها) را می‌بیند و خودش تصمیم می‌گیرد باز شود یا نه. چیزی روی سرور ذخیره نمی‌شود؛ خودِ فلوچارت داخل لینک است.</p><textarea id="share-url" class="code-ta" dir="ltr" readonly rows="3" style="width:100%;font-size:12px">${esc(url)}</textarea>${warn}`, btns);
  setTimeout(() => { const t = $("#share-url"); if (t) { t.focus(); t.select(); } }, 80);
}
function clearShareHash() { try { history.replaceState(null, "", location.href.split("#")[0]); } catch (e) { location.hash = ""; } }
async function handleShareHash() {
  const cm = /^#c=([zu]\.[A-Za-z0-9_-]+)$/.exec(location.hash);
  if (cm) {
    hideStart();
    try { offerConv(await unpackToken(cm[1]), clearShareHash); } catch (e) { toast("لینک قرارداد باز نشد؛ شاید ناقص کپی شده.", "err"); }
    clearShareHash(); return true;
  }
  const m = /^#s=([zu]\.[A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) return false;
  hideStart();
  let d, prog;
  try { d = await readShareToken(m[1]); prog = parseProgram(d.text); } catch (e) { clearShareHash(); toast("لینک اشتراک باز نشد" + (e && /[\u0600-\u06FF]/.test(e.message) ? ": " + e.message : "؛ لینک ناقص یا خراب است (شاید هنگام فرستادن بریده شده)."), "err"); return true; }
  let name = d.name; if (name === S.name || recentList().some(r => r && r.name === name && r.text !== d.text)) name += " (اشتراکی)";
  if (d.problem) {
    const q = normTests(d.tests), pname = q.title || d.name;
    openModal("سؤال اشتراکی", `<p>برایتان یک سؤال فرستاده شده: «<b>${esc(pname)}</b>»</p>${q.statement ? `<div class="pr-stmt pr-mini">${esc(q.statement.length > 400 ? q.statement.slice(0, 400) + " …" : q.statement)}</div>` : ""}<p style="font-size:12px;opacity:.8">${faNum(q.cases.length)} آزمون${q.ref ? " و یک حلِ نمونه" : ""}. سؤال فقط متن و آزمون است و هیچ کدی خودکار اجرا نمی‌شود. در یک تب جدید باز می‌شود و پروژه‌ی فعلی‌ات می‌ماند.</p>`,
      [{ label: "باز کن", primary: true, fn: () => { closeModal(); saveLocal(); openInTab(pname, prog, [], q, d.cs ? importConv(d.cs) : d.conv); fitToScreen(); clearShareHash(); showPane("pane-tests"); toast("سؤال باز شد.", "ok"); } },
       { label: "نه، ممنون", fn: () => { closeModal(); clearShareHash(); } }], clearShareHash);
    return true;
  }
  openModal("فلوچارت اشتراکی", `<p>برایتان فلوچارت «<b>${esc(d.name)}</b>» فرستاده شده. بازش کنم؟</p><p style="font-size:12px;opacity:.8">پروژهٔ فعلی شما از بین نمی‌رود؛ در «پروژه‌های اخیر» صفحهٔ شروع می‌ماند.</p>`,
    [{ label: "باز کن", primary: true, fn: () => { closeModal(); saveLocal(); openInTab(name, prog, d.inputs, d.tests, d.cs ? importConv(d.cs) : d.conv); fitToScreen(); clearShareHash(); toast("فلوچارت اشتراکی باز شد.", "ok"); } },
     { label: "نه، ممنون", fn: () => { closeModal(); clearShareHash(); } }], clearShareHash);
  return true;
}

/* ---------- پشتیبان‌گیری و بازیابی (همه‌ی پروژه‌ها و پیشرفت) ---------- */
function backupData() {
  const keys = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^fc\./.test(k) && k !== "fc.nostart") keys[k] = localStorage.getItem(k); } } catch (e) {}
  return { app: "flowchart-backup", version: 1, time: new Date().toISOString(), keys };
}
function backupSummary(b) {
  const k = b.keys || {}; let recent = []; try { recent = JSON.parse(k["fc.recent"] || "[]"); } catch (e) {}
  let a = [], d = []; try { a = JSON.parse(k["fc.solve.solved"] || "[]"); d = JSON.parse(k["fc.draw.solved"] || "[]"); } catch (e) {}
  return { projects: Array.isArray(recent) ? recent.length : 0, solved: (Array.isArray(a) ? a.length : 0), drawn: (Array.isArray(d) ? d.length : 0) };
}
function restoreBackup(b) {
  const k = b.keys || {}, cur = (n) => { try { return localStorage.getItem(n); } catch (e) { return null; } };
  const mergeList = (n) => { let x = [], y = []; try { x = JSON.parse(cur(n) || "[]"); } catch (e) {} try { y = JSON.parse(k[n] || "[]"); } catch (e) {} return [x, y]; };
  let added = 0;
  try {
    for (const n of Object.keys(k)) {
      if (n === "fc.current" || n === "fc.tabs") continue;
      if (n === "fc.recent") {
        const [mine, theirs] = mergeList(n), seen = new Set(mine.filter(Boolean).map(r => r.name));
        const extra = (Array.isArray(theirs) ? theirs : []).filter(r => r && typeof r.text === "string" && !seen.has(r.name));
        added = extra.length; localStorage.setItem(n, JSON.stringify([...mine, ...extra].slice(0, 40)));
      } else if (n === "fc.myconv") {
        const [, theirs] = mergeList(n); (Array.isArray(theirs) ? theirs : []).forEach(x => { if (x && !convSpec(x.id)) importConv(x); });
      } else if (n === "fc.solve.solved" || n === "fc.draw.solved") {
        const [mine, theirs] = mergeList(n); localStorage.setItem(n, JSON.stringify([...new Set([...(Array.isArray(mine) ? mine : []), ...(Array.isArray(theirs) ? theirs : [])])]));
      } else if (cur(n) === null) localStorage.setItem(n, k[n]); // چیزی را که الان دارید بازنویسی نمی‌کنیم
    }
    if (k["fc.current"]) { try { const c = JSON.parse(k["fc.current"]); if (c && c.text && !recentList().some(r => r && r.name === c.name)) { const l = recentList(); l.push({ name: c.name || "پروژه", text: c.text, inputs: c.inputs || [], t: Date.now() }); localStorage.setItem("fc.recent", JSON.stringify(l.slice(0, 40))); added++; } } catch (e) {} }
  } catch (e) { return toast("بازیابی کامل نشد: " + e.message, "err"); }
  toast("بازیابی انجام شد (" + faNum(added) + " پروژهٔ تازه به «پروژه‌های اخیر» اضافه شد). پروژهٔ فعلی دست نخورد.", "ok");
}
function openBackup() {
  const sm = backupSummary(backupData());
  openModal("پشتیبان‌گیری و بازیابی", `<p>پروژه‌ها و پیشرفت شما فقط داخل <b>همین مرورگر</b> ذخیره می‌شوند. اگر اطلاعات مرورگر پاک شود یا گوشی را عوض کنید، از بین می‌روند. یک فایل پشتیبان بگیرید و جایی نگه دارید.</p><p style="font-size:13px">الان: ${faNum(sm.projects)} پروژه در «اخیر»، ${faNum(sm.solved)} تمرین حل‌شده، ${faNum(sm.drawn)} تمرین رسم حل‌شده.</p><p style="font-size:12px;opacity:.8">بازیابی چیزی را پاک یا بازنویسی نمی‌کند؛ فقط پروژه‌های تازه را اضافه می‌کند و پیشرفت را ادغام می‌کند.</p>`,
    [{ label: "ذخیرهٔ فایل پشتیبان", primary: true, fn: () => { closeModal(); download(new Blob([JSON.stringify(backupData())], { type: "application/json" }), "flowchart-backup-" + new Date().toISOString().slice(0, 10) + ".json"); toast("فایل پشتیبان ذخیره شد.", "ok"); } },
     { label: "بازیابی از فایل", fn: () => { closeModal(); const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json"; inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const b = JSON.parse(r.result); if (!b || b.app !== "flowchart-backup" || typeof b.keys !== "object") throw new Error("این فایل پشتیبان این برنامه نیست."); restoreBackup(b); } catch (e) { toast("بازیابی ممکن نشد: " + e.message, "err"); } }; r.readAsText(f); }; inp.click(); } },
     { label: "بستن", fn: closeModal }]);
}
function copyText(txt, msg) {
  const fb = () => { const t = document.createElement("textarea"); t.value = txt; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} t.remove(); toast(ok ? (msg || "کد کپی شد.") : "کپی در این مرورگر ممکن نشد؛ متن را انتخاب و کپی کنید.", ok ? "ok" : "err"); };
  try { navigator.clipboard.writeText(txt).then(() => toast(msg || "کد کپی شد.", "ok"), fb); } catch (e) { fb(); }
}
/* رنگ‌آمیزی کد، شبیه ویرایشگرها (فقط برای نمایش) */
const HL_KW = new Set(["if", "else", "while", "for", "return", "func", "main", "decl", "call", "do", "input", "output", "newline"]);
const HL_TYPE = new Set(["int", "real", "void"]);
function highlightLine(line) {
  const esc = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const re = /(\/\/.*$)|("[^"]*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(==|!=|<=|>=|&&|\|\||\*\*|[-+*\/%^=<>!])|([{}()\[\];,])/g;
  let out = "", last = 0, m, prevWord = "";
  while ((m = re.exec(line))) {
    out += esc(line.slice(last, m.index)); last = re.lastIndex;
    const t = m[0]; let cls = "";
    if (m[1]) cls = "c"; else if (m[2]) cls = "s"; else if (m[3]) cls = "n";
    else if (m[4]) {
      if (HL_KW.has(t)) cls = "k"; else if (HL_TYPE.has(t)) cls = "t";
      else if (/^\s*\(/.test(line.slice(last)) || prevWord === "func" || prevWord === "call" || /^(?:int|real|void)$/.test(prevWord) && /^func/.test(line.trim())) cls = BUILTIN[t] !== undefined ? "b" : "f";
      if (m[4] && !m[1]) prevWord = t;
    } else if (m[5]) cls = "o"; else cls = "p";
    if (!m[4]) prevWord = "";
    out += cls ? `<span class="h-${cls}">${esc(t)}</span>` : esc(t);
  }
  return out + esc(line.slice(last));
}
