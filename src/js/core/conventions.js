/* ───────── قرارداد (نسخه‌ی ۱٫۴): هر چیزی که «شکلِ» فلوچارت را تعیین می‌کند این‌جاست ─────────
   shapes: هر نقش با کدام شکلِ کتابخانه (SHAPE_LIB) کشیده شود · labels: برچسب خروجی‌های شرط · colors: رنگ‌ها */
const CONV_COURSE = {
  id: "course", name: "درس (پیش‌فرض)", short: "درس",
  about: "قرارداد درس مبانی کامپیوتر: همان شکل‌ها و قواعدی که تا حالا داشتی.", mergeDot: true, oldLoops: true,
  rules: { merge: "error", singleEnd: "error", structured: "error", declFirst: "error", callShape: "error", unreachable: "error", doWhile: "error", syntax: "error", jumps: "error" },
  shapes: { start: "ellipse", end: "ellipse", return: "ellipse", process: "rect", declare: "declare", call: "call", input: "card", output: "slant", decision: "diamond", for: "forTri", while: "pentagon" },
  labels: { t: "True", f: "False" },
  colors: {
    light: { stroke: "#4c78b8", fill: "#ffffff", text: "#1a2233", init: "#d64545", step: "#2e9e5b", cond: "#3a5f96", t: "#2e9e5b", f: "#d64545" },
    bw: { stroke: "#000000", fill: "#ffffff", text: "#000000", init: "#000000", step: "#000000", cond: "#000000", t: "#000000", f: "#000000" },
  },
};
const CONV_ISO = {
  id: "iso", name: "استاندارد (ISO 5807)", short: "استاندارد",
  about: "شروع و پایان بیضیِ کشیده، ورودی و خروجی متوازی‌الاضلاع، حلقه‌ی while با لوزی، for با شش‌ضلعی، برچسب بله/خیر و بدون دایره‌ی اتصال.",
  shapes: { start: "stadium", end: "stadium", return: "stadium", process: "rect", declare: "rect", call: "call", input: "slant", output: "slant", decision: "diamond", for: "hexagon", while: "diamond" },
  labels: { t: "بله", f: "خیر" }, mergeDot: false, loopJoin: true, oldLoops: false,
  rules: { merge: "off", singleEnd: "warn", structured: "warn", declFirst: "warn", callShape: "warn", unreachable: "warn", doWhile: "off", syntax: "off", jumps: "off" },
  colors: CONV_COURSE.colors,
  icons: { start: `<rect x="3" y="4" width="28" height="12" rx="6"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">start</text>`,
    end: `<rect x="3" y="4" width="28" height="12" rx="6"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">end</text>`,
    return: `<rect x="1" y="4" width="32" height="12" rx="6"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">return</text>`,
    decl: `<rect x="4" y="3" width="26" height="14"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">int</text>`, input: `<polygon points="9,3 32,3 25,17 2,17"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">in</text>`, output: `<polygon points="9,3 32,3 25,17 2,17"/><text x="17" y="12.6" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">out</text>`,
    for: `<polygon points="2,10 8,3 26,3 32,10 26,17 8,17"/>`, while: `<polygon points="17,3 31,10 17,17 3,10"/><path d="M17 17v2H1V1h16"/>` },
};
const CONV_FREE = { ...CONV_COURSE,
  id: "free", name: "آزاد", short: "آزاد", oldLoops: false,
  about: "شکل‌های درس؛ در طراحی آزاد هر مسیرکشی که قابل اجرا باشد پذیرفته می‌شود.",
  rules: { merge: "off", singleEnd: "off", structured: "off", declFirst: "off", callShape: "off", unreachable: "warn", doWhile: "off", syntax: "off", jumps: "off" },
};
const CONV_LIST = [CONV_COURSE, CONV_ISO, CONV_FREE];
let CONV = CONV_COURSE;
const LIGHT = { ...CONV.colors.light };
const BW = { ...CONV.colors.bw };
function setConvention(id) {
  CONV = convById(id) || CONV_COURSE;
  Object.assign(LIGHT, CONV.colors.light); Object.assign(BW, CONV.colors.bw);
  let loops = "new"; try { if (CONV.oldLoops && localStorage.getItem("fc.loops") === "old") loops = "old"; } catch (e) {}
  LOOP_STYLE = loops;
  syncLoopStyle(); syncConvention();
}
function syncConvention() {
  for (const id of ["#btn-conv", "#d-conv"]) { const b = $(id); if (b) { b.textContent = id === "#d-conv" ? CONV.short : "قرارداد: " + CONV.short; b.classList.toggle("primary", CONV.id !== "course"); } }
  for (const id of ["#btn-loopstyle", "#d-loopstyle"]) { const b = $(id); if (b) b.style.display = CONV.oldLoops ? "" : "none"; }
}
function chooseConvention(id) {
  if (id === CONV.id) return;
  setConvention(id);
  try { localStorage.setItem("fc.conv", CONV.id); } catch (e) {}
  if (S.prog) { renderCanvas(); fitToScreen(); saveLocal(); }
  if (typeof drawOpen === "function" && drawOpen()) { stopDrawRun(); D.bad = null; showResult(""); drawAll(); }
  toast("قرارداد «" + CONV.name + "» فعال شد. برنامه همان است؛ فقط شکلِ رسم عوض شده.", "ok");
}
/* ───────── قراردادهای شخصی: کپیِ یک قراردادِ آماده با شکل‌ها، برچسب‌ها، رنگ‌ها و قواعدِ دلخواه ───────── */
const CONV_KEY = "fc.myconv", CONV_MAX = 20;
const CONV_ROLES = [["start", "start"], ["end", "end"], ["return", "return"], ["process", "انتساب"], ["declare", "تعریف متغیر"], ["call", "فراخوانی تابع"], ["input", "ورودی"], ["output", "خروجی"], ["decision", "شرط"], ["for", "حلقه‌ی for"], ["while", "حلقه‌ی while"]];
const CONV_ALLOWED = {
  start: ["ellipse", "stadium"], end: ["ellipse", "stadium"], return: ["ellipse", "stadium"], process: ["rect"], declare: ["declare", "rect"], call: ["call", "rect"],
  input: ["card", "slant", "rect"], output: ["slant", "card", "rect"], decision: ["diamond", "hexagon"], for: ["forTri", "hexagon"], while: ["pentagon", "diamond", "hexagon"],
};
const SHAPE_NAME = { ellipse: "بیضی / دایره", stadium: "بیضیِ کشیده", rect: "مستطیل", declare: "مستطیل با خط بالا", call: "مستطیل دوخطی", card: "کارتِ گوشه‌بریده", slant: "متوازی‌الاضلاع", diamond: "لوزی", hexagon: "شش‌ضلعی", forTri: "مستطیل و مثلث", pentagon: "پنج‌ضلعی" };
const RULE_NAME = { merge: "چند فلش مستقیم به یک شکل", singleEnd: "بیش از یک end یا return", structured: "نداشتن ساختار if و حلقه", declFirst: "تعریف متغیر بعد از دستورها", callShape: "فراخوانی در شکل نامناسب", unreachable: "شکلِ دور از دسترس", doWhile: "استفاده از do-while", syntax: "i++، i-- و else if", jumps: "break، continue و return زودهنگام" };
const LEVEL_NAME = { error: "خطا", warn: "هشدار", off: "آزاد" };
const SHAPE_ICON = {
  ellipse: `<ellipse cx="17" cy="10" rx="13" ry="8"/>`, stadium: `<rect x="3" y="4" width="28" height="12" rx="6"/>`, rect: `<rect x="4" y="3" width="26" height="14"/>`,
  declare: `<rect x="4" y="3" width="26" height="14"/><path d="M4 7h26"/>`, call: `<rect x="4" y="3" width="26" height="14"/><path d="M8 3v14M26 3v14"/>`, card: `<polygon points="4,9 12,3 30,3 30,17 4,17"/>`,
  slant: `<polygon points="9,3 32,3 25,17 2,17"/>`, diamond: `<polygon points="17,2 32,10 17,18 2,10"/>`, hexagon: `<polygon points="2,10 8,3 26,3 32,10 26,17 8,17"/>`,
  forTri: `<path d="M3 3h18v14H3zM3 10h18M21 3l11 7-11 7"/>`, pentagon: `<polygon points="3,3 23,3 31,10 23,17 3,17"/>`,
};
const WORD_ICON = { start: "start", end: "end", return: "return", declare: "int", input: "in", output: "out" };
let MY_CONVS = [];
const convBase = id => [CONV_COURSE, CONV_ISO, CONV_FREE].find(c => c.id === id) || CONV_COURSE;
/* هر چیزی که از حافظه، لینک یا فایل می‌آید از این صافی رد می‌شود */
function cleanSpec(x) {
  if (!x || typeof x !== "object") return null;
  const base = convBase(x.base), pick = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  const text = (v, n, d) => (typeof v === "string" && v.replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069"<>]/g, "").trim().slice(0, n)) || d;
  const spec = {
    id: typeof x.id === "string" && /^u-[a-z0-9]{4,12}$/.test(x.id) ? x.id : "u-" + Math.random().toString(36).slice(2, 8),
    base: base.id, name: text(x.name, 30, "قرارداد من"), shapes: {}, labels: {}, rules: {}, colors: {},
    mergeDot: typeof x.mergeDot === "boolean" ? x.mergeDot : !!base.mergeDot, loopJoin: typeof x.loopJoin === "boolean" ? x.loopJoin : !!base.loopJoin,
  };
  for (const [role] of CONV_ROLES) { const v = pick(x.shapes, role); spec.shapes[role] = CONV_ALLOWED[role].includes(v) ? v : base.shapes[role]; }
  for (const k of ["t", "f"]) spec.labels[k] = text(pick(x.labels, k), 10, base.labels[k]);
  if (spec.labels.t === spec.labels.f) spec.labels = { ...base.labels };
  for (const k in RULE_NAME) { const v = pick(x.rules, k); spec.rules[k] = ["error", "warn", "off"].includes(v) ? v : base.rules[k]; }
  for (const k of ["stroke", "t", "f"]) { const v = pick(x.colors, k); spec.colors[k] = typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : base.colors.light[k]; }
  return spec;
}
function composeConv(spec) {
  const base = convBase(spec.base), icons = {};
  for (const [role] of CONV_ROLES) {
    const sh = spec.shapes[role], word = WORD_ICON[role];
    if (role === "process" || role === "call" || role === "decision" || sh === base.shapes[role]) { // شکلِ دست‌نخورده آیکنِ همان قرارداد پایه را دارد
      const k = role === "declare" ? "decl" : role; if (base.icons && base.icons[k]) icons[k] = base.icons[k];
      if (sh === base.shapes[role]) continue;
    }
    icons[role === "declare" ? "decl" : role === "decision" ? "if" : role] = SHAPE_ICON[sh] + (word ? `<text x="17" y="12.6" font-size="${word.length > 4 ? 6 : 7}" text-anchor="middle" stroke="none" fill="currentColor">${word}</text>` : "");
  }
  return {
    ...base, id: spec.id, custom: true, base: base.id, name: spec.name, short: spec.name.length > 12 ? spec.name.slice(0, 11) + "…" : spec.name,
    about: "تغییریافته از «" + base.name + "»", shapes: spec.shapes, labels: spec.labels, rules: spec.rules, mergeDot: spec.mergeDot, loopJoin: spec.loopJoin,
    colors: { light: { ...base.colors.light, ...spec.colors }, bw: base.colors.bw }, icons: Object.keys(icons).length ? icons : base.icons,
  };
}
function loadMyConvs() {
  try { const l = JSON.parse(localStorage.getItem(CONV_KEY) || "[]"); MY_CONVS = (Array.isArray(l) ? l : []).map(cleanSpec).filter(Boolean).slice(0, CONV_MAX); } catch (e) { MY_CONVS = []; }
}
function saveMyConvs() { try { localStorage.setItem(CONV_KEY, JSON.stringify(MY_CONVS)); } catch (e) { toast("ذخیره‌ی قرارداد در این مرورگر ممکن نشد؛ فایلش را نگه دار.", "err"); } }
const convById = id => CONV_LIST.find(c => c.id === id) || (MY_CONVS.some(s => s.id === id) ? composeConv(MY_CONVS.find(s => s.id === id)) : null);
const convSpec = id => MY_CONVS.find(s => s.id === id);
/* قراردادی که همراه لینک یا فایل آمده: اگر همان را داریم همان، اگر نه اضافه می‌شود (بدون بازنویسیِ قرارداد خودمان) */
function importConv(raw) {
  const spec = cleanSpec(raw); if (!spec) return "course";
  const body = s => JSON.stringify({ ...s, id: 0 }), same = MY_CONVS.find(s => body(s) === body(spec));
  if (same) return same.id;
  if (MY_CONVS.length >= CONV_MAX) { toast("جا برای قرارداد تازه نیست (حداکثر " + faNum(CONV_MAX) + ")؛ با قرارداد درس باز شد.", "err"); return "course"; }
  if (MY_CONVS.some(s => s.id === spec.id)) spec.id = cleanSpec({ ...spec, id: "" }).id;
  MY_CONVS.push(spec); saveMyConvs(); return spec.id;
}
/* یک کار را موقتاً با قراردادی دیگر انجام می‌دهد */
function withConv(conv, fn) {
  const was = CONV, loops = LOOP_STYLE;
  CONV = conv; Object.assign(LIGHT, conv.colors.light); LOOP_STYLE = conv.oldLoops ? loops : "new";
  try { return fn(); } finally { CONV = was; Object.assign(LIGHT, was.colors.light); LOOP_STYLE = loops; }
}
const CONV_SAMPLE = "func int twice(int x) {\n  return(x * 2)\n}\nmain {\n  decl int i, n\n  input(n)\n  for (i = 0; i < n; i = i + 1) {\n    if (i % 2 == 0) {\n      output(i)\n    }\n  }\n  while (n > 0) {\n    n = n / 2\n  }\n  n = twice(n)\n}";
const CONV_CARD = "main {\n  decl int i, n\n  input(n)\n  for (i = 0; i < n; i = i + 1) {\n    output(i)\n  }\n}";
function convPreview(conv, height, sample) {
  return withConv(conv, () => {
    const l = layoutFlow(parseProgram(sample || CONV_SAMPLE), "main", {});
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l.width} ${l.height}" style="${height ? "height:" + height + "px;" : "width:100%;"}max-width:100%;background:#fff;border-radius:8px">${l.render(LIGHT)}</svg>`;
  });
}
function openConventions() {
  closeSheet();
  const all = CONV_LIST.concat(MY_CONVS.map(composeConv));
  const card = c => `<div class="conv-card${c.id === CONV.id ? " on" : ""}">
      <button type="button" class="conv-pick" data-conv="${c.id}"><b>${esc(c.name)}${c.id === CONV.id ? " ✓" : ""}</b><div class="conv-pv">${convPreview(c, 240, CONV_CARD)}</div><small>${esc(c.about)}</small></button>
      <div class="conv-acts">${c.custom ? `<button class="btn sm" data-edit="${c.id}">ویرایش</button><button class="btn sm" data-link="${c.id}">لینک</button><button class="btn sm" data-file="${c.id}">فایل</button><button class="btn sm ghost" data-rm="${c.id}">حذف</button>` : `<button class="btn sm" data-copy="${c.id}">کپی و تغییر</button>`}</div>
    </div>`;
  openModal("قرارداد رسم", `<div class="conv-grid">${all.map(card).join("")}</div><p class="hint">قرارداد همراه پروژه و لینک اشتراک می‌ماند. حلِ تمرین روی بوم با قرارداد درس باز و داوری می‌شود.</p>`,
    [{ label: "واردکردن از فایل", fn: pickConvFile }, { label: "بستن", fn: closeModal }]);
  const each = (attr, fn) => $$(`#modal-body [data-${attr}]`).forEach(b => b.onclick = () => fn(b.dataset[attr]));
  each("conv", id => { closeModal(); chooseConvention(id); });
  each("copy", id => {
    if (MY_CONVS.length >= CONV_MAX) return toast("حداکثر " + faNum(CONV_MAX) + " قرارداد شخصی.", "err");
    const b = convBase(id), c = b.colors.light;
    openConvDesigner(cleanSpec({ base: id, name: "قرارداد من" + (MY_CONVS.length ? " " + faNum(MY_CONVS.length + 1) : ""), colors: { stroke: c.stroke, t: c.t, f: c.f } }), true);
  });
  each("edit", id => openConvDesigner(cleanSpec(convSpec(id)), false));
  each("link", id => shareConv(convSpec(id)));
  each("file", id => saveConvFile(convSpec(id)));
  each("rm", id => openModal("حذف قرارداد", `<p>قرارداد «${esc(convSpec(id).name)}» حذف شود؟ پروژه‌هایی که با آن بودند با قرارداد درس نشان داده می‌شوند؛ خودِ برنامه‌ها تغییری نمی‌کنند.</p>`, [
    { label: "حذف", primary: true, fn: () => {
      MY_CONVS = MY_CONVS.filter(s => s.id !== id); saveMyConvs();
      if (CONV.id === id) chooseConvention("course");
      openConventions();
    } }, { label: "انصراف", fn: openConventions }]));
}
function openConvDesigner(draft, isNew) {
  const opt = (list, v, names) => list.map(x => `<option value="${x}"${x === v ? " selected" : ""}>${names[x]}</option>`).join("");
  const shapeRows = CONV_ROLES.filter(([r]) => CONV_ALLOWED[r].length > 1).map(([r, n]) => `<label><span>${n}</span><select data-shape="${r}">${opt(CONV_ALLOWED[r], draft.shapes[r], SHAPE_NAME)}</select></label>`).join("");
  const ruleRows = Object.keys(RULE_NAME).map(k => `<label><span>${RULE_NAME[k]}</span><select data-rule="${k}">${opt(["error", "warn", "off"], draft.rules[k], LEVEL_NAME)}</select></label>`).join("");
  openModal(isNew ? "طراحی قرارداد" : "ویرایش قرارداد", `<div class="conv-design">
    <div class="conv-live" id="cv-live"></div>
    <div class="conv-form">
      <label><span>نام</span><input id="cv-name" maxlength="30" value="${attr(draft.name)}"></label>
      <h4>شکل‌ها</h4>${shapeRows}
      <h4>برچسب‌ها و خط‌ها</h4>
      <label><span>برچسب درست</span><input id="cv-t" maxlength="10" value="${attr(draft.labels.t)}"></label>
      <label><span>برچسب نادرست</span><input id="cv-f" maxlength="10" value="${attr(draft.labels.f)}"></label>
      <label><span>دایره‌ی ادغام بعد از if</span><input type="checkbox" id="cv-dot"${draft.mergeDot ? " checked" : ""}></label>
      <label><span>برگشتِ حلقه به خطِ بالای شکل</span><input type="checkbox" id="cv-join"${draft.loopJoin ? " checked" : ""}></label>
      <label><span>رنگ خط‌ها</span><input type="color" data-color="stroke" value="${draft.colors.stroke}"></label>
      <label><span>رنگ «درست»</span><input type="color" data-color="t" value="${draft.colors.t}"></label>
      <label><span>رنگ «نادرست»</span><input type="color" data-color="f" value="${draft.colors.f}"></label>
      <h4>سخت‌گیریِ «بررسی»</h4>${ruleRows}
    </div></div>`,
    [{ label: "ذخیره و استفاده", primary: true, fn: () => {
      const spec = read();
      if (!$("#cv-name").value.trim()) return toast("برای قرارداد یک نام بنویس.", "err");
      if ($("#cv-t").value.trim() === $("#cv-f").value.trim()) return toast("دو برچسب باید متفاوت باشند.", "err");
      const i = MY_CONVS.findIndex(s => s.id === spec.id);
      if (i >= 0) MY_CONVS[i] = spec; else MY_CONVS.push(spec);
      saveMyConvs(); closeModal();
      if (CONV.id === spec.id) refreshConvention(); else chooseConvention(spec.id);
    } }, { label: "انصراف", fn: openConventions }]);
  const read = () => cleanSpec({
    ...draft, name: $("#cv-name").value, labels: { t: $("#cv-t").value, f: $("#cv-f").value }, mergeDot: $("#cv-dot").checked, loopJoin: $("#cv-join").checked,
    shapes: { ...draft.shapes, ...Object.fromEntries($$("#modal-body [data-shape]").map(e => [e.dataset.shape, e.value])) },
    rules: Object.fromEntries($$("#modal-body [data-rule]").map(e => [e.dataset.rule, e.value])),
    colors: Object.fromEntries($$("#modal-body [data-color]").map(e => [e.dataset.color, e.value])),
  });
  const live = () => { $("#cv-live").innerHTML = convPreview(composeConv(read())); };
  $$("#modal-body input, #modal-body select").forEach(e => e.oninput = e.onchange = live);
  live();
}
/* قراردادِ فعال ویرایش شده: دوباره رسم شود */
function refreshConvention() {
  setConvention(CONV.id);
  if (S.prog) { renderCanvas(); fitToScreen(); saveLocal(); }
  if (typeof drawOpen === "function" && drawOpen()) { stopDrawRun(); D.bad = null; showResult(""); drawPalette(); drawAll(); }
}
const convFileData = spec => ({ app: "ravand-convention", version: 1, spec });
function saveConvFile(spec) {
  download(new Blob([JSON.stringify(convFileData(spec), null, 2)], { type: "application/json" }), "convention-" + spec.id + ".json");
  toast("فایل قرارداد ذخیره شد.", "ok");
}
function pickConvFile() {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 100000) return toast("این فایل قرارداد نیست.", "err");
    const r = new FileReader();
    r.onload = () => { try { const d = JSON.parse(String(r.result)); if (d.app !== "ravand-convention") throw 0; offerConv(d.spec); } catch (e) { toast("این فایل قرارداد نیست.", "err"); } };
    r.readAsText(f);
  };
  inp.click();
}
function offerConv(raw, done) {
  const spec = cleanSpec(raw); if (!spec) return toast("این قرارداد خوانده نشد.", "err");
  const end = () => { closeModal(); if (done) done(); };
  openModal("قرارداد تازه", `<p>قرارداد «<b>${esc(spec.name)}</b>» (تغییریافته از «${esc(convBase(spec.base).name)}»):</p><div style="text-align:center">${convPreview(composeConv(spec), 260)}</div>`,
    [{ label: "اضافه کن و استفاده کن", primary: true, fn: () => { end(); const id = importConv(spec); chooseConvention(id); } }, { label: "نه، ممنون", fn: end }], done);
}
async function shareConv(spec) {
  let tok; try { tok = await packToken(spec); } catch (e) { return toast("ساختن لینک ممکن نشد.", "err"); }
  const url = location.href.split("#")[0] + "#c=" + tok;
  openModal("لینک قرارداد", `<p>هر کسی این لینک را باز کند می‌تواند قرارداد «${esc(spec.name)}» را به برنامه‌اش اضافه کند.${location.protocol === "file:" ? " (برنامه از روی فایل باز شده؛ این لینک فقط روی همین دستگاه کار می‌کند.)" : ""}</p><input id="share-url" readonly dir="ltr" style="width:100%" value="${attr(url)}">`,
    [{ label: "کپی لینک", primary: true, fn: () => copyText(url) }, { label: "بازگشت", fn: openConventions }]);
}
/* متنِ قرارداد برای هوش مصنوعی (زبانِ برنامه عوض نمی‌شود؛ فقط رسم) */
function convPromptNote() {
  if (CONV.id === "course") return "";
  return "\n\n=== قرارداد رسمِ فلوچارت (فقط برای توضیح و رسم؛ زبان برنامه همان است) ===\nنام: " + CONV.name + "\n" +
    CONV_ROLES.map(([r, n]) => `${n}: ${SHAPE_NAME[CONV.shapes[r]]}`).join(" | ") + `\nبرچسب خروجی‌های شرط: ${CONV.labels.t} و ${CONV.labels.f}` +
    (CONV.mergeDot ? "\nدو شاخه‌ی if در یک دایره‌ی اتصال به هم می‌رسند." : "\nدایره‌ی اتصال بعد از if لازم نیست.");
}
const condLabel = v => v ? CONV.labels.t : CONV.labels.f;
const FA_RE = /[\u0600-\u06FF]/;
let _measure = null;
function textWidth(t) {
  if (!_measure) _measure = document.createElement("canvas").getContext("2d");
  _measure.font = FA_RE.test(t) ? "14px Vazirmatn" : "14px 'JetBrains Mono', monospace";
  return Math.ceil(Math.max(_measure.measureText(t).width, FA_RE.test(t) ? 0 : t.length * 8.45));
}
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
const r1 = v => Math.round(v * 10) / 10;
function svgText(x, y, t, fill, size) {
  const fa = FA_RE.test(t);
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="middle" dominant-baseline="central" font-family="${fa ? "Vazirmatn, sans-serif" : "'JetBrains Mono', monospace"}" font-size="${size || 14}" direction="${fa ? "rtl" : "ltr"}" xml:space="preserve" fill="${fill}">${esc(t)}</text>`;
}
function svgLine(pts, c) { return `<polyline points="${pts.map(p => r1(p[0]) + "," + r1(p[1])).join(" ")}" fill="none" stroke="${c.stroke}" stroke-width="2"/>`; }
function svgArrow(x, y, dir, c) {
  const p = dir === "down" ? [[x, y], [x - 5, y - 9], [x + 5, y - 9]] : dir === "right" ? [[x, y], [x - 9, y - 5], [x - 9, y + 5]] : [[x, y], [x + 9, y - 5], [x + 9, y + 5]];
  return `<polygon points="${p.map(q => r1(q[0]) + "," + r1(q[1])).join(" ")}" fill="${c.stroke}"/>`;
}
