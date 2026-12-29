/* ---------- storage / project ---------- */
function saveLocal() {
  try {
    const text = serializeProgram(S.prog);
    localStorage.setItem("fc.current", JSON.stringify({ name: S.name, text, inputs: S.inputs, tests: S.tests, flow: S.flow, ex: S.ex ? S.ex.id : null, conv: CONV.id }));
    pushRecent(S.name, text, S.inputs, S.tests);
    const at = activeTab(); if (at) { at.conv = CONV.id; at.name = S.name; at.text = text; at.inputs = S.inputs.slice(); at.tests = S.tests; at.flow = S.flow; at.ex = S.ex ? S.ex.id : null; at.undo = S.undo; at.redo = S.redo; at.view = { zoom: S.zoom, panX: S.panX, panY: S.panY }; }
    if (TABS.list.length) localStorage.setItem("fc.tabs", JSON.stringify({ active: TABS.active, list: TABS.list.map(t => ({ id: t.id, name: t.name, text: t.text, inputs: t.inputs, tests: t.tests, flow: t.flow, ex: t.ex, conv: t.conv })) }));
    if (saveLocal.last !== undefined && saveLocal.last !== text + "|" + S.name) {
      const i = $("#save-ind"); if (i) { i.classList.add("on"); clearTimeout(i._t); i._t = setTimeout(() => i.classList.remove("on"), 1800); }
    }
    saveLocal.last = text + "|" + S.name; saveLocal.failed = false;
  } catch (e) { // یک بار خبر می‌دهیم تا دانشجو فکر نکند کارش ذخیره شده
    if (saveLocal.failed) return;
    saveLocal.failed = true;
    toast("ذخیرهٔ خودکار ممکن نشد (حافظهٔ مرورگر پر یا بسته است). از کارتان فایل بگیرید.", "err", { label: "دریافت فایل", fn: () => $("#btn-save").click() });
  }
}
/* دادهٔ ذخیره‌شده‌ای که خوانده نمی‌شود، پیش از آن‌که ذخیرهٔ بعدی رویش بنویسد، کنار گذاشته می‌شود */
function rescueBroken(key) {
  try {
    const raw = localStorage.getItem(key); if (!raw) return;
    try { localStorage.setItem("fc.broken", raw); } catch (e) {}
    setTimeout(() => toast("کار ذخیره‌شدهٔ قبلی خوانده نشد.", "err", { label: "دریافت نسخهٔ خام", fn: () => download(new Blob([raw], { type: "application/json" }), "ravand-recovered.json") }), 800);
  } catch (e) {}
}
/* پروژه‌های اخیر (برای صفحه‌ی شروع): تا ۸ مورد، بر اساس نام؛ پروژه‌ی خالی و تمرین‌های در حال حل ثبت نمی‌شوند */
function pushRecent(name, text, inputs, tests) {
  try {
    if (S.ex || !S.prog || !((S.prog.main && S.prog.main.body.length) || (S.prog.funcs && S.prog.funcs.length))) return;
    let list = JSON.parse(localStorage.getItem("fc.recent") || "[]");
    if (!Array.isArray(list)) list = [];
    if (recentGone().some(g => g.name === name && g.text === text)) return; // کاربر همین نسخه را از فهرست حذف کرده
    const cur = list[0];
    if (cur && cur.name === name && cur.text === text && (cur.conv || "course") === CONV.id && JSON.stringify(cur.inputs || []) === JSON.stringify(inputs || [])) return;
    list = list.filter(r => r && r.name !== name);
    list.unshift({ name, text, inputs: (inputs || []).slice(0, 50), tests: hasTestData(tests) ? tests : undefined, conv: CONV.id, t: Date.now() });
    localStorage.setItem("fc.recent", JSON.stringify(list.slice(0, 20)));
  } catch (e) {}
}
function recentList() { try { const l = JSON.parse(localStorage.getItem("fc.recent") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function ago(t) { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 1) return "همین الان"; if (m < 60) return faNum(m) + " دقیقه پیش"; const h = Math.round(m / 60); if (h < 24) return faNum(h) + " ساعت پیش"; return faNum(Math.round(h / 24)) + " روز پیش"; }
function showStart() {
  closeModal(); closeSheet();
  const list = recentList(), box = $("#st-recent");
  box.innerHTML = list.length ? list.map((r, i) => `<div class="st-row"><button class="st-link" data-ri="${i}"><span class="st-ic">${ic("doc")}</span><span><b>${esc(r.name || "بدون نام")}</b><small>${esc(ago(r.t || 0))}</small></span></button><button type="button" class="st-more" aria-haspopup="menu" aria-label="${attr("گزینه‌های " + (r.name || "پروژه"))}" title="گزینه‌ها">⋮</button></div>`).join("") : `<div class="st-empty">هنوز پروژه‌ای ذخیره نشده است. هر فلوچارتی که بسازی، اینجا برای ادامه می‌آید.</div>`;
  $$("#st-recent [data-ri]").forEach(b => {
    const r = list[+b.dataset.ri]; if (!r) return;
    b.onclick = () => openRecent(r);
    bindItem(b, { menu: () => recentMenu(r) });
    const more = b.nextElementSibling; more.onclick = ev => { const m = recentMenu(r); openItemMenu(more, m.title, m.items, ev.detail === 0); };
  });
  const hasWork = S.prog && ((S.prog.main && S.prog.main.body.length) || (S.prog.funcs && S.prog.funcs.length));
  $("#wc-start-t").textContent = hasWork ? "ادامه‌ی «" + (S.name || "پروژه") + "»" : "شروع طراحی";
  $("#wc-start-s").textContent = hasWork ? "بازگشت به بوم" : "بوم خالی";
  try { $("#st-show").checked = localStorage.getItem("fc.nostart") !== "1"; } catch (e) { $("#st-show").checked = true; }
  $("#welcome").classList.remove("hidden"); $("#welcome").scrollTop = 0;
}
/* ---------- گزینه‌های پروژه‌ی اخیر ---------- */
const recentGone = () => { try { const l = JSON.parse(localStorage.getItem("fc.recentGone") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
function storeRecent(list, gone) {
  try { localStorage.setItem("fc.recent", JSON.stringify(list.slice(0, 20))); if (gone) localStorage.setItem("fc.recentGone", JSON.stringify(gone.slice(-20))); } catch (e) { toast("ذخیره ممکن نشد (حافظهٔ مرورگر).", "err"); }
}
function openRecent(r) {
  try {
    const prog = parseProgram(r.text);
    storeRecent(recentList(), recentGone().filter(g => g.name !== r.name));
    if (openInTab(r.name, prog, r.inputs || [], r.tests, r.conv || "course")) { hideStart(); fitToScreen(); }
  } catch (e) { toast("بازکردن این پروژه ممکن نشد.", "err"); }
}
function renameRecent(r) {
  openModal("تغییر نام پروژه", `<div class="form-row"><label>نام تازه</label><input id="rr-name" class="fa" value="${attr(r.name || "")}" spellcheck="false" autocomplete="off"></div>`,
    [{ label: "ذخیره", primary: true, fn: () => {
      const v = cleanName($("#rr-name").value), list = recentList();
      if (!v) return toast("نام پروژه نمی‌تواند خالی باشد.", "err");
      if (v !== r.name && list.some(x => x.name === v)) return toast("پروژه‌ای با این نام هست.", "err");
      const rec = list.find(x => x.name === r.name); if (rec) rec.name = v;
      storeRecent(list, recentGone().filter(g => g.name !== v));
      /* تبِ بازِ همین پروژه هم هم‌نام می‌شود، وگرنه ذخیره‌ی خودکار نام قبلی را دوباره می‌سازد */
      for (const t of TABS.list) if (t.id !== TABS.active && t.name === r.name && t.text === r.text) t.name = v;
      if (S.name === r.name && serializeProgram(S.prog) === r.text) { S.name = v; renderProjectName(); }
      closeModal(); saveLocal(); showStart();
    } }, { label: "انصراف", fn: closeModal }]);
  const i = $("#rr-name"); i.focus(); i.select();
}
function duplicateRecent(r) {
  const list = recentList(), i = list.findIndex(x => x.name === r.name);
  list.splice(i + 1, 0, { ...r, name: freeName(r.name || "پروژه"), t: Date.now() });
  storeRecent(list); showStart();
}
function deleteRecent(r) {
  const list = recentList(), i = list.findIndex(x => x.name === r.name); if (i < 0) return;
  const [rec] = list.splice(i, 1);
  storeRecent(list, [...recentGone(), { name: rec.name, text: rec.text }]); showStart();
  toast("«" + (rec.name || "پروژه") + "» از فهرست حذف شد.", "", { label: "برگردان", fn: () => {
    const l = recentList().filter(x => x.name !== rec.name); l.splice(i, 0, rec);
    storeRecent(l, recentGone().filter(g => g.name !== rec.name)); if (!$("#welcome").classList.contains("hidden")) showStart();
  } });
}
function recentMenu(r) {
  return { title: r.name || "بدون نام", items: [
    { label: "باز کردن", icon: "doc", fn: () => openRecent(r) },
    { label: "تغییر نام", icon: "pencil", fn: () => renameRecent(r) },
    { label: "تکثیر", icon: "copy", fn: () => duplicateRecent(r) },
    { label: "دریافت فایل", icon: "download", fn: () => saveProjectFile(r) },
    { label: "لینک اشتراک", icon: "link", fn: () => openShare(r) },
    "-", { label: "حذف از فهرست", icon: "trash", danger: true, fn: () => deleteRecent(r) }] };
}
function hideStart() { $("#welcome").classList.add("hidden"); try { localStorage.setItem("fc.seen", "1"); } catch (e) {} }
function programFrom(d) { return parseProgram(typeof d.text === "string" ? d.text : serializeProgram(d.prog)); }
function loadTabsLocal() {
  try {
    const d = JSON.parse(localStorage.getItem("fc.tabs"));
    if (!d || !Array.isArray(d.list) || !d.list.length) return false;
    const list = d.list.filter(t => t && typeof t.id === "string" && typeof t.text === "string").slice(0, MAX_TABS);
    if (!list.length) return false;
    TABS.list = list; TABS.active = list.some(t => t.id === d.active) ? d.active : list[0].id;
    loadTabRec(activeTab()); renderTabbar();
    return true;
  } catch (e) { TABS.list = []; TABS.active = null; rescueBroken("fc.tabs"); return false; }
}
function loadLocal() {
  if (loadTabsLocal()) return true;
  try {
    const d = JSON.parse(localStorage.getItem("fc.current"));
    if (!d) return false;
    setProject(d.name || "پروژه", programFrom(d), d.inputs, d.tests, d.conv || "course");
    if (d.flow && flowDef(d.flow)) { S.flow = d.flow; refresh(); fitToScreen(); }
    if (d.ex) { const ex = EXERCISES.find(e => e.id === d.ex); if (ex) { S.ex = ex; renderTaskbar(); } }
    return true;
  } catch (e) { rescueBroken("fc.current"); return false; }
}
function setProject(name, prog, inputs, tests, conv) {
  stopRun(); R = newRun();
  if (conv !== undefined && conv !== CONV.id) setConvention(conv); // بدون conv: قرارداد فعلی می‌ماند
  if (S.ex) solveSave(S.ex); // راه‌حلِ تمرینِ در جریان، پیش از تعویض پروژه ذخیره می‌شود
  S.name = name; S.prog = prog; S.flow = "main"; S.sel = null; S.undo = []; S.redo = []; S.practice = null; S.ex = null;
  S.inputs = Array.isArray(inputs) ? inputs.map(String) : [];
  S.tests = normTests(tests); S.testRes = null;
  S.breakpoints.clear();
  renderInputRows(); renderTests(); refresh(); fitToScreen(); renderTaskbar(); renderProjectName();
}
/* نام پروژه: در نوار بالا نمایش داده می‌شود و در نام همه‌ی خروجی‌ها (PNG/SVG/PDF/CSV/TXT/JSON) می‌آید */
function renderProjectName() {
  const el = document.querySelector("#proj-name");
  if (el) el.textContent = S.name || "بدون نام";
  document.title = (S.name ? S.name + " — " : "") + "روند — فلوچارت‌ساز و اجراکننده";
  if (typeof renderTabbar === "function" && TABS.list.length) renderTabbar();
}
const cleanName = v => (v || "").trim().replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ");
function renameProject() {
  openModal("نام پروژه", `<div class="form-row"><label>نام پروژه (در نام فایل‌های خروجی PNG/SVG/PDF/CSV/TXT/JSON می‌آید)</label><input id="p-name" class="fa" value="${attr(S.name || "")}" spellcheck="false" autocomplete="off"></div>`,
    [{ label: "ذخیره", primary: true, fn: () => {
        const v = cleanName($("#p-name").value);
        if (!v) return toast("نام پروژه نمی‌تواند خالی باشد.", "err");
        closeModal(); S.name = v; renderProjectName(); saveLocal(); toast("نام پروژه «" + v + "» ذخیره شد.", "ok");
      } }, { label: "انصراف", fn: closeModal }]);
  const inp = $("#p-name"); inp.focus(); inp.select();
}
/* history: snapshots are course-notation text */
const snap = label => ({ text: serializeProgram(S.prog), flow: S.flow, label: label || "تغییر" });
function pushUndo(label) { S.undo.push(snap(label)); if (S.undo.length > 500) S.undo.shift(); S.redo = []; }
function restore(st) {
  S.prog = parseProgram(st.text); S.flow = flowDef(st.flow) ? st.flow : "main"; S.sel = null; S.breakpoints.clear();
  refresh();
}
function undo() {
  if (!S.undo.length) return toast("چیزی برای برگرداندن نیست.");
  stopRun(); const e = S.undo.pop(); S.redo.push(snap(e.label)); restore(e);
  toast("↶ برگشت: " + e.label); syncUndoBtns();
}
function redo() {
  if (!S.redo.length) return toast("چیزی برای بازانجام نیست.");
  stopRun(); const e = S.redo.pop(); S.undo.push(snap(e.label)); restore(e);
  toast("↷ بازانجام: " + e.label); syncUndoBtns();
}
function syncUndoBtns() {
  const u = $("#btn-undo"), r = $("#btn-redo");
  if (u) { u.disabled = !S.undo.length; u.title = "برگرداندن (Ctrl+Z)" + (S.undo.length ? " — " + S.undo[S.undo.length - 1].label : ""); }
  if (r) { r.disabled = !S.redo.length; r.title = "بازانجام (Ctrl+Y)" + (S.redo.length ? " — " + S.redo[S.redo.length - 1].label : ""); }
}
/* every structural edit goes through here */
function mutate(fn, label) {
  stopRun();
  if (R.rows.length || R.status === "done") { R = newRun(); S.practice = null; TRACE_ALL = false; }
  pushUndo(label); fn(); refresh(); autoSol(); syncUndoBtns();
}

