/* ---------- تب‌های پروژه: هر تب وضعیت خودش (برنامه، ورودی‌ها، undo، زوم) را دارد؛ تب فعال همان S زنده است ---------- */
const TABS = { list: [], active: null, closed: [] };
const MAX_TABS = 12;
const tabId = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const activeTab = () => TABS.list.find(t => t.id === TABS.active);
function captureTab(t) { // وضعیت زنده‌ی S را در رکورد تب می‌ریزد
  if (!t || !S.prog) return;
  t.name = S.name; t.conv = CONV.id; t.text = serializeProgram(S.prog); t.inputs = S.inputs.slice(); t.tests = S.tests; t.flow = S.flow;
  t.ex = S.ex ? S.ex.id : null; t.undo = S.undo; t.redo = S.redo; t.view = { zoom: S.zoom, panX: S.panX, panY: S.panY };
}
function ensureTab() { // اولین بار: تب فعال را بر پایه‌ی S می‌سازد
  if (!TABS.list.length) { const t = { id: tabId() }; TABS.list.push(t); TABS.active = t.id; captureTab(t); }
  return activeTab();
}
function tabIsBlank() { return !!S.prog && !progHasWork(S.prog) && !S.ex && !S.undo.length; }
/* باز کردن پروژه در تب جدید؛ اگر تب فعلی دست‌نخورده و خالی است همان را استفاده می‌کند */
function openInTab(name, prog, inputs, tests, conv) {
  ensureTab();
  if (!tabIsBlank()) {
    if (TABS.list.length >= MAX_TABS) { toast("حداکثر " + faNum(MAX_TABS) + " تب؛ اول یکی را ببند.", "err"); return false; }
    stopRun(); captureTab(activeTab());
    const t = { id: tabId() }; TABS.list.push(t); TABS.active = t.id;
    S.ex && solveSave(S.ex); S.ex = null; // setProject هم همین‌کار را می‌کند؛ اینجا فقط مطمئن می‌شویم تمرین تب قبلی نمی‌ماند
  }
  setProject(name, prog, inputs, tests, conv);
  renderTabbar(); saveLocal();
  return true;
}
function loadTabRec(t) {
  const keep = { undo: t.undo, redo: t.redo, view: t.view, flow: t.flow, ex: t.ex }; // setProject → saveLocal رکورد تب را با حالت خالی بازنویسی می‌کند
  let prog; try { prog = parseProgram(t.text || ""); } catch (e) { prog = emptyProg(); }
  setProject(t.name || "پروژه", prog, t.inputs, t.tests, t.conv || "course");
  S.undo = keep.undo || []; S.redo = keep.redo || [];
  if (keep.flow && flowDef(keep.flow)) S.flow = keep.flow;
  if (keep.ex) { const ex = EXERCISES.find(e => e.id === keep.ex); if (ex) S.ex = ex; }
  renderTaskbar(); refresh();
  if (keep.view && Number.isFinite(keep.view.zoom)) { S.zoom = keep.view.zoom; S.panX = keep.view.panX; S.panY = keep.view.panY; if (typeof applyTransform === "function") applyTransform(); }
  syncUndoBtns && syncUndoBtns();
}
function switchTab(id) {
  const next = TABS.list.find(t => t.id === id); if (!next || id === TABS.active) return;
  stopRun(); closeSheet();
  captureTab(activeTab()); TABS.active = id; loadTabRec(next); renderTabbar(); saveLocal();
}
function newTab() {
  openModal("پروژه‌ی جدید", `<div class="form-row"><label>نام پروژه‌ی جدید</label><input id="np-name" class="fa" value="پروژه‌ی جدید" spellcheck="false"></div>`,
    [{ label: "ساخت تب", primary: true, fn: () => { const v = ($("#np-name").value || "").trim() || "پروژه‌ی جدید"; closeModal(); openNewBlankTab(v); } }, { label: "انصراف", fn: closeModal }]);
  const i = $("#np-name"); i.focus(); i.select();
}
function openNewBlankTab(name) { // تب فعلی هرچقدر پر باشد، تب تازه می‌سازد
  ensureTab();
  if (TABS.list.length >= MAX_TABS) return toast("حداکثر " + faNum(MAX_TABS) + " تب؛ اول یکی را ببند.", "err");
  stopRun(); captureTab(activeTab());
  const t = { id: tabId() }; TABS.list.push(t); TABS.active = t.id;
  setProject(name, emptyProg(), []); renderTabbar(); saveLocal();
}
function closeTab(id) {
  const i = TABS.list.findIndex(t => t.id === id); if (i < 0) return;
  const wasActive = id === TABS.active;
  if (wasActive) { stopRun(); captureTab(activeTab()); }
  const rec = TABS.list[i];
  if (rec.text && /\S/.test(rec.text.replace(/^main\s*\{\s*\}\s*$/m, ""))) { TABS.closed.push(rec); if (TABS.closed.length > 10) TABS.closed.shift(); }
  TABS.list.splice(i, 1);
  if (!TABS.list.length) { const t = { id: tabId() }; TABS.list.push(t); TABS.active = t.id; setProject("پروژه‌ی من", emptyProg(), []); }
  else if (wasActive) { const nx = TABS.list[Math.min(i, TABS.list.length - 1)]; TABS.active = nx.id; loadTabRec(nx); }
  renderTabbar(); saveLocal();
  if (rec.text && TABS.closed.includes(rec)) toast("تب «" + (rec.name || "پروژه") + "» بسته شد.", "", { label: "برگردان", fn: reopenTab });
}
function reopenTab() {
  const rec = TABS.closed.pop(); if (!rec) return;
  if (TABS.list.length >= MAX_TABS) { TABS.closed.push(rec); return toast("حداکثر " + faNum(MAX_TABS) + " تب؛ اول یکی را ببند.", "err"); }
  stopRun(); captureTab(activeTab());
  TABS.list.push(rec); TABS.active = rec.id; loadTabRec(rec); renderTabbar(); saveLocal();
}
function renderTabbar() {
  const bar = $("#doc-tabs"); if (!bar) return;
  ensureTab();
  bar.classList.toggle("solo", TABS.list.length < 2);
  bar.innerHTML = TABS.list.map(t => {
    const nm = t.id === TABS.active ? (S.name || "بدون نام") : (t.name || "بدون نام");
    return `<div class="dtab${t.id === TABS.active ? " active" : ""}" role="tab" aria-selected="${t.id === TABS.active}" data-id="${t.id}" title="${attr(nm)}"><span class="dt-name">${esc(nm)}</span>${t.id === TABS.active ? moreDots("گزینه‌های تب") : ""}<button type="button" class="dt-x" aria-label="بستن تب" data-x="${t.id}">✕</button></div>`;
  }).join("") + `<button type="button" class="dtab-new" id="tab-new" title="تب جدید" aria-label="تب جدید">＋</button>`;
  bar.querySelectorAll(".dtab").forEach(d => {
    d.onclick = ev => { if (ev.target.closest(".dt-x, [data-a]")) return; switchTab(d.dataset.id); };
    d.tabIndex = 0; d.onkeydown = ev => { if (ev.key === "Enter" && ev.target === d) { ev.stopPropagation(); switchTab(d.dataset.id); } };
    const menu = () => tabMenu(d.dataset.id);
    bindItem(d, { menu, drag: { box: bar, selector: ".dtab", drop: moveTab } });
    bindDots(d, menu);
    d.onauxclick = ev => { if (ev.button === 1) { ev.preventDefault(); closeTab(d.dataset.id); } };
    d.ondblclick = ev => { if (!ev.target.closest(".dt-x, [data-a]") && d.dataset.id === TABS.active) renameProject(); };
  });
  bar.querySelectorAll(".dt-x").forEach(b => b.onclick = ev => { ev.stopPropagation(); closeTab(b.dataset.x); });
  $("#tab-new").onclick = newTab;
  const act = bar.querySelector(".dtab.active"); if (act && act.scrollIntoView) act.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function moveTab(from, to) { moveInArray(TABS.list, from, to); renderTabbar(); saveLocal(); }
function freeName(base) { // نامی که نه در تب‌ها هست و نه در پروژه‌های اخیر (پروژه‌های اخیر با نام شناخته می‌شوند)
  const used = new Set([...TABS.list.map(t => t.id === TABS.active ? S.name : t.name), ...recentList().map(r => r && r.name)]);
  let n = base + " (کپی)", k = 2; while (used.has(n)) n = base + " (کپی " + faNum(k++) + ")";
  return n;
}
function duplicateTab(id) {
  if (TABS.list.length >= MAX_TABS) return toast("حداکثر " + faNum(MAX_TABS) + " تب؛ اول یکی را ببند.", "err");
  stopRun(); captureTab(activeTab());
  const i = TABS.list.findIndex(t => t.id === id), src = TABS.list[i]; if (!src) return;
  const t = { id: tabId(), name: freeName(src.name || "پروژه"), text: src.text, inputs: (src.inputs || []).slice(), tests: src.tests && JSON.parse(JSON.stringify(src.tests)), flow: src.flow, conv: src.conv };
  TABS.list.splice(i + 1, 0, t); TABS.active = t.id; loadTabRec(t); renderTabbar(); saveLocal();
}
function tabMenu(id) {
  const i = TABS.list.findIndex(t => t.id === id), t = TABS.list[i]; if (!t) return { title: "", items: [] };
  const name = (id === TABS.active ? S.name : t.name) || "بدون نام", clip = funcClip();
  return { title: name, items: [
    { label: "تغییر نام", icon: "pencil", fn: () => { switchTab(id); renameProject(); } },
    { label: "تکثیر تب", icon: "copy", fn: () => duplicateTab(id) },
    clip && { label: "چسباندن تابع «" + clip.name + "»", icon: "paste", fn: () => { switchTab(id); pasteFunc(); } },
    "-", ...moveItems($("#doc-tabs"), i, TABS.list.length, moveTab), "-",
    TABS.closed.length && { label: "بازکردن تبِ بسته‌شده", icon: "undo", fn: reopenTab },
    TABS.list.length > 1 && { label: "بستن تب‌های دیگر", icon: "x", fn: () => { switchTab(id); TABS.list.filter(x => x.id !== id).forEach(x => closeTab(x.id)); } },
    { label: "بستن تب", icon: "x", danger: true, fn: () => closeTab(id) }] };
}
/* موبایل: مدیریت تب‌ها از منوی ⋯ */
function openTabsSheet() {
  ensureTab(); captureTab(activeTab());
  openSheet("تب‌های باز", `<div class="more-grid" style="grid-template-columns:1fr">${TABS.list.map(t => `<div class="more-row" data-tab="${t.id}" style="justify-content:space-between${t.id === TABS.active ? ";border-color:var(--primary);background:var(--primary-soft)" : ""}"><span class="mt">${esc(t.name || "بدون نام")}${t.id === TABS.active ? "<small>تب فعال</small>" : ""}</span><button type="button" class="btn" data-x="${t.id}" aria-label="بستن">✕</button></div>`).join("")}</div><div style="margin-top:10px"><button type="button" class="btn primary" id="ts-new" style="width:100%">＋ تب جدید</button></div>`);
  $$("#sheet [data-tab]").forEach(r => r.onclick = ev => { if (ev.target.closest("[data-x]")) return; switchTab(r.dataset.tab); });
  $$("#sheet [data-x]").forEach(b => b.onclick = ev => { ev.stopPropagation(); closeTab(b.dataset.x); openTabsSheet(); });
  $("#ts-new").onclick = () => { closeSheet(); newTab(); };
}

/* جای پیام‌های شناور: پایینِ ناحیهٔ خالیِ صفحه (بالای نوارهای دکمه)، یا بیرون از پنجرهٔ باز. خودِ پیام لمس را رد می‌کند. */
function placeMsg(el) {
  const vw = document.documentElement.clientWidth, vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  el.style.maxWidth = Math.min(vw - 24, 420) + "px";
  const h = el.offsetHeight, rect = s => { const e = $(s), r = e && e.getBoundingClientRect(); return r && r.width && r.height ? r : null; };
  const box = modalOpen() ? rect("#modal") : $("#sheet").classList.contains("open") ? rect("#sheet") : null;
  let x = vw / 2, y;
  if (box) { // #sheet ممکن است هنوز در حال بالا آمدن باشد؛ از ارتفاعش جای نهایی را حساب می‌کنیم
    const top = modalOpen() ? box.top : Math.min(box.top, vh - box.height);
    y = top >= h + 12 ? top - h - 6 : vh - box.bottom >= h + 12 ? box.bottom + 6 : 6;
  } else if ($("#draw").classList.contains("open")) {
    const r = rect("#d-runp") || rect("#d-tools"); y = (r ? r.top : vh - 60) - h - 8;
  } else if (isMobile() && $("#app").classList.contains("expanded-panel") && rect("#mobile-panel")) { // بالای پنلِ پایین، نه روی محتوایش
    y = rect("#mobile-panel").top - h - 8;
  } else {
    const r = rect("#stage"); if (r && r.height > h + 20) { x = r.left + r.width / 2; el.style.maxWidth = Math.min(r.width - 24, 420) + "px"; y = r.bottom - el.offsetHeight - 10; } else y = 6;
  }
  el.style.left = x + "px"; el.style.top = Math.max(6, Math.min(y, vh - el.offsetHeight - 6)) + "px";
}
function toast(msg, kind, act) {
  hideHint();
  const t = $("#toast");
  t.textContent = msg; t.className = "show " + (kind || "");
  if (act) { const b = document.createElement("button"); b.className = "toast-act"; b.textContent = act.label; b.onclick = () => { t.className = ""; act.fn(); }; t.appendChild(b); }
  placeMsg(t); requestAnimationFrame(() => placeMsg(t)); // اگر همان لحظه پنجره‌ای باز یا بسته شد
  clearTimeout(t._h); t._h = setTimeout(() => t.className = "", kind === "err" ? 5000 : act ? 5000 : 2600);
}


/* ---------- راهنمای اولین کلیک ---------- */
const FIRST_HINTS = {
  "btn-new":"<b>جدید</b> — یک پروژهٔ خالی شروع می‌کند.", "btn-draw":"<b>تمرین رسم</b> — از روی صورت سوال خودتان شکل را می‌کشید و برنامه درستی‌اش را می‌سنجد.",
  "btn-exercises":"<b>تمرین‌ها</b> — مسئله‌های درس؛ حل کنید و با جواب مرجع مقایسه کنید.", "btn-samples":"<b>نمونه‌ها</b> — فلوچارت‌های آمادهٔ درس برای باز کردن و اجرا.",
  "btn-open":"<b>باز کردن</b> — یک پروژهٔ ذخیره‌شده (فایل JSON) را از دستگاه شما می‌خواند.", "btn-save-json":"<b>ذخیره</b> — پروژه را به‌صورت فایل JSON روی دستگاه شما می‌گذارد.",
  "btn-import-text":"<b>درون‌ریزی متن</b> — برنامه را به‌صورت متنی بنویسید یا بچسبانید تا به شکل تبدیل شود.", "btn-share":"<b>لینک اشتراک</b> — فلوچارت را در یک لینک می‌گذارد تا در تلگرام بفرستی؛ گیرنده با یک کلیک همان را می‌بیند.", "btn-backup":"<b>پشتیبان‌گیری</b>", "btn-code":"<b>&lt;/&gt; کد</b> — متن برنامه را همین‌جا ببینید و با یک کلیک کپی کنید.", "btn-export-text":"<b>خروجی متنی</b> — فلوچارت را به‌صورت متن برنامه نشان می‌دهد.",
  "btn-undo":"<b>برگرداندن</b> — آخرین تغییر را پس می‌گیرد (Ctrl+Z).", "btn-redo":"<b>بازانجام</b> — تغییری را که برگردانده‌اید دوباره اعمال می‌کند (Ctrl+Y).",
  "btn-copy":"<b>کپی</b> — شکل انتخاب‌شده را برمی‌دارد تا بچسبانید.", "btn-paste":"<b>چسباندن</b> — شکل کپی‌شده را بعد از شکل انتخاب‌شده می‌گذارد.", "btn-delete":"<b>حذف</b> — شکل انتخاب‌شده را برمی‌دارد (با «برگردان» پس می‌گیرید).",
  "btn-run":"<b>اجرا</b> — فلوچارت را با سرعت قابل‌دیدن اجرا می‌کند (F5).", "btn-fast":"<b>اجرای سریع</b> — بدون انیمیشن تا آخر می‌رود؛ برای حلقه‌های بلند (F6).",
  "btn-step":"<b>گام‌به‌گام</b> — هر بار فقط یک شکل را اجرا می‌کند (F10).", "btn-stop":"<b>توقف</b> — اجرای جاری را متوقف می‌کند.", "btn-reset":"<b>از نو</b> — اجرا و جدول ردگیری را پاک می‌کند تا دوباره شروع کنید.",
  "btn-speed":"<b>سرعت</b> — سرعت اجرای انیمیشنی را عوض می‌کند.", "btn-export":"<b>خروجی</b> — شکل یا جدول را به‌صورت PNG، SVG یا PDF می‌گیرد.", "btn-theme":"<b>پوسته</b> — بین حالت روشن و تیره عوض می‌کند.",
  "btn-more":"<b>بیشتر</b> — بقیهٔ گزینه‌ها اینجاست.", "btn-start":"<b>صفحهٔ شروع</b> — برمی‌گردد به صفحهٔ خوش‌آمد.", "btn-help":"<b>راهنما</b> — تور آموزشی، قوانین و دربارهٔ برنامه.",
  "btn-zoom-in":"<b>بزرگ‌نمایی</b> فلوچارت.", "btn-zoom-out":"<b>کوچک‌نمایی</b> فلوچارت.", "btn-cm":"<b>کامنت‌ها</b> — هر بار که می‌زنید: باز ← جمع‌شده (فقط نماد کامنت) ← پنهان. روی هر کامنت هم می‌توانید جداگانه − بزنید.", "btn-fit":"<b>جا دادن</b> — کل شکل را در صفحه جا می‌دهد.",
  "btn-conv":"<b>قرارداد رسم</b> — شکل‌ها و برچسب‌های فلوچارت را انتخاب می‌کند.", "btn-loopstyle":"<b>سبک حلقه</b> — حلقه‌ها را با شکل‌های قدیمی یا جدید نشان می‌دهد.", "btn-follow":"<b>دنبال کردن</b> — هنگام اجرا نما خودکار روی شکل جاری می‌رود.",
  "btn-add-input":"<b>مقدار ورودی</b> — ورودی‌های برنامه را از قبل وارد کنید تا هر بار نپرسد.", "btn-trace-csv":"<b>CSV</b> — جدول ردگیری را برای اکسل ذخیره می‌کند.", "btn-trace-png":"<b>تصویر</b> — جدول ردگیری را به‌صورت عکس ذخیره می‌کند.",
  "btn-trace-practice":"<b>تمرین جدول</b> — خودتان جدول را پر کنید و درستی‌اش را بسنجید.", "btn-trace-check":"<b>بررسی</b> — جدولی را که پر کرده‌اید با جدول واقعی می‌سنجد.",
  "mr-run":"<b>اجرا</b> — فلوچارت را اجرا می‌کند.", "mr-step":"<b>گام</b> — فقط یک شکل را اجرا می‌کند.", "mr-fast":"<b>سریع</b> — بدون انیمیشن تا آخر.", "mr-stop":"<b>توقف</b> اجرا.", "mr-reset":"<b>از نو</b> — اجرا را پاک می‌کند.", "mr-insert":"<b>درج</b> — شکل تازه به فلوچارت اضافه می‌کند.",
  "d-pick":"<b>تمرین‌ها</b> — تمرین دیگر یا رسم آزاد را انتخاب کنید.", "d-loopstyle":"<b>سبک حلقه</b> برای تمرین رسم.", "d-hint":"<b>راهنمایی</b> — یک اشارهٔ کوچک بدون لو دادن جواب.",
  "d-check":"<b>بررسی</b> — قواعد رسم (و در تمرین، درستی جواب) را می‌سنجد.", "d-undo":"<b>برگرداندن</b> آخرین کار رسم.", "d-edit":"<b>ویرایش</b> متن شکل انتخاب‌شده.", "d-del":"<b>حذف</b> شکل انتخاب‌شده.",
  "d-fit":"<b>جا دادن</b> کل رسم در صفحه.", "d-names":"<b>نام شکل‌ها</b> — برچسب نوع شکل را نشان یا پنهان می‌کند.", "d-clear":"<b>پاک کردن</b> کل بوم رسم.", "d-run":"<b>اجرا</b> — رسم شما را روی ورودی‌های آزمون اجرا می‌کند."
};
function firstHint(id) {
  const msg = FIRST_HINTS[id]; if (!msg) return;
  let seen = {}; try { seen = JSON.parse(localStorage.getItem("fc.hints") || "{}"); } catch (e) {}
  if (seen[id]) return;
  // اگر کلیک پنجره‌ای باز کرده یا پیامی داده، راهنما مزاحم نمی‌شود و برای دفعهٔ بعد می‌ماند
  if (modalOpen() || $("#sheet").classList.contains("open") || $("#toast").classList.contains("show")) return;
  if ($("#draw").classList.contains("open") && (!id.startsWith("d-") || $("#d-result").classList.contains("open") || (D && D.run))) return;
  seen[id] = 1; try { localStorage.setItem("fc.hints", JSON.stringify(seen)); } catch (e) {}
  const h = $("#first-hint"); h.innerHTML = ic("bulb") + " " + msg; placeMsg(h); h.classList.add("show");
  clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove("show"), 4200);
}
document.addEventListener("click", ev => {
  const b = ev.target.closest && ev.target.closest("button[id]");
  if (b && !b.disabled) b.addEventListener("click", () => firstHint(b.id), { once: true }); // بعد از کارِ خودِ دکمه
}, true);

