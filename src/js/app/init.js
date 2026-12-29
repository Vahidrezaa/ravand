/* ---------- layout of panels ---------- */
const PANES = ["pane-vars", "pane-out", "pane-trace", "pane-err", "pane-tests"];
const isMobile = () => window.innerWidth < 1024;
function showPane(id) {
  $$("#side .tabs button").forEach(b => b.classList.toggle("active", b.dataset.pane === id));
  $$("#mobile-tabs button").forEach(b => b.classList.toggle("active", "pane-" + b.dataset.mp === id));
  PANES.forEach(p => $("#" + p).classList.toggle("active", p === id));
  if (id === "pane-tests") renderTests();
  if (isMobile()) { $("#app").classList.add("expanded-panel"); $("#mp-title").textContent = { "pane-vars": "متغیرها", "pane-out": "خروجی و ورودی‌ها", "pane-trace": "ردیابی", "pane-err": "بررسی", "pane-tests": "آزمون‌ها" }[id]; }
}
function closePanel() { $("#app").classList.remove("expanded-panel"); $$("#mobile-tabs button").forEach(b => b.classList.remove("active")); }
/* the same pane elements live in the side bar (desktop) or the bottom panel (phone) */
function placePanes() {
  const host = isMobile() ? $("#mobile-panel") : $("#side");
  PANES.forEach(p => { if ($("#" + p).parentElement !== host) host.appendChild($("#" + p)); });
  if (!isMobile()) $("#app").classList.remove("expanded-panel");
}
function refresh() {
  showProblems(); renderTabs(); renderCanvas(); renderActionBar(); renderVars(); renderConsole(); renderTraceIfChanged(); setRunButtons(); saveLocal();
}

/* ---------- init ---------- */
function initKeys() {
  document.addEventListener("keydown", ev => {
    if (drawOpen() && !modalOpen()) { drawKey(ev); return; }
    if (ev.key === "Escape") { if (modalOpen()) dismissModal(); else { closeSheet(); S.sel = null; S.multi = null; S.rangeMode = false; renderCanvas(); renderActionBar(); } return; }
    if (modalOpen()) {
      if (ev.key === "Enter" && ev.target.tagName === "INPUT") { ev.preventDefault(); const b = $("#modal-foot .primary"); if (b) b.click(); }
      return;
    }
    if (drawOpen()) return;
    if (ev.key === "F5") { ev.preventDefault(); run(); return; }
    if (ev.key === "F6") { ev.preventDefault(); runFast(); return; }
    if (ev.key === "F10") { ev.preventDefault(); step(); return; }
    if (/^(input|textarea|select)$/i.test(ev.target.tagName)) return;
    const k = ev.key.toLowerCase();
    if (ev.key === "?" || ev.key === "؟") { ev.preventDefault(); openShortcuts(); return; }
    if (ev.ctrlKey || ev.metaKey) {
      if (k === "z") { ev.preventDefault(); ev.shiftKey ? redo() : undo(); }
      else if (k === "y") { ev.preventDefault(); redo(); }
      else if (k === "c" && S.sel) { ev.preventDefault(); copySel(); }
      else if (k === "v" && S.clip) { ev.preventDefault(); pasteClip(); }
      return;
    }
    if ((k === "delete" || k === "backspace") && S.sel) { ev.preventDefault(); delSel(); }
    else if (k === "enter" && S.sel && ev.target.tagName !== "BUTTON") editStmt(S.sel);
    else if (k === "+" || k === "=") zoomAt(1.15);
    else if (k === "-") zoomAt(1 / 1.15);
    else if (k === "0") fitToScreen();
  });
}
function init() {
  try { const m = localStorage.getItem("fc.cmmode") || (localStorage.getItem("fc.showcm") === "0" ? "off" : "full"); S.showCm = m !== "off"; S.cmIcons = m === "icons"; } catch (e) { S.showCm = true; }
  S.cmFold = new Set();
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  applySettings(loadSettings());
  applyTheme(get("fc.theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  placePanes();
  const on = (id, fn) => { $(id).onclick = fn; };
  on("#btn-new", () => openModal("پروژه‌ی جدید", `<div class="form-row"><label>نام پروژه‌ی جدید</label><input id="np-name" class="fa" value="پروژه‌ی جدید" spellcheck="false" autocomplete="off"></div>` + (progHasWork(S.prog)
    ? `<p style="line-height:2;margin-top:6px">فلوچارت فعلی کنار گذاشته می‌شود. اگر لازم است اول آن را ذخیره کن.</p>` // هشدار فقط وقتی کارِ واقعی هست
    : `<p class="hint" style="margin-top:8px">بوم خالی است؛ هرچه بسازی همین‌جا ذخیره می‌شود.</p>`),
    [{ label: "پروژه‌ی جدید", primary: true, fn: () => { const v = ($("#np-name").value || "").trim() || "پروژه‌ی جدید"; closeModal(); openInTab(v, emptyProg()); } }, { label: "انصراف", fn: closeModal }]));
  on("#btn-samples", openSamples); on("#btn-open", openProjectFile); on("#btn-tabs", openTabsSheet); on("#btn-save-json", () => saveProjectFile());
  on("#btn-rename", renameProject); on("#proj-name", renameProject);
  on("#btn-code", openCode); on("#btn-import-text", importText); on("#btn-settings", openSettings); on("#btn-ai", openAI); on("#btn-codegen", () => openCodegen());
  on("#btn-undo", undo); on("#btn-redo", redo); on("#btn-copy", copySel); on("#btn-paste", pasteClip); on("#btn-delete", delSel);
  for (const p of ["#btn-", "#mr-"]) { on(p + "run", run); on(p + "step", step); on(p + "stop", stopRun); on(p + "reset", resetRun); on(p + "fast", runFast); }
  initTour();
  on("#btn-loopstyle", toggleLoopStyle); on("#d-loopstyle", toggleLoopStyle); syncLoopStyle();
  on("#btn-conv", openConventions); on("#d-conv", openConventions); syncConvention();
  on("#btn-draw", () => openDraw()); on("#wc-draw", () => { seenWelcome(); openDraw(); });
  on("#btn-exercises", exercisePicker); on("#wc-exercises", () => { seenWelcome(); exercisePicker(); });
  on("#tb-check", checkSolve); on("#tb-hint", hintExercise); on("#tb-exit", exitExercise); on("#tb-fresh", freshSolve);
  on("#btn-speed", speedDialog); on("#btn-export", openExport); on("#btn-help", openHelp);
  on("#btn-theme", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  on("#btn-zoom-in", () => zoomAt(1.2)); on("#btn-zoom-out", () => zoomAt(1 / 1.2)); on("#btn-fit", fitToScreen); on("#btn-cm", () => {
    const m = cmMode();
    if (m === "full") { S.cmIcons = true; S.showCm = true; } else if (m === "icons") { S.cmIcons = false; S.showCm = false; } else { S.cmIcons = false; S.showCm = true; S.cmFold = new Set(); }
    try { localStorage.setItem("fc.cmmode", cmMode()); } catch (e) {}
    renderCanvas(); toast({ full: "کامنت‌ها باز شدند.", icons: "کامنت‌ها جمع شدند؛ روی نماد کامنت بزنید تا باز شود.", off: "کامنت‌ها پنهان شدند." }[cmMode()]);
  });
  on("#btn-follow", () => { S.follow = !S.follow; toast(S.follow ? "دنبال‌کردن روشن" : "دنبال‌کردن خاموش"); });
  on("#btn-add-input", () => { S.inputs.push(""); renderInputRows(); autoSol(); const all = $$("#input-rows input"); all[all.length - 1].focus(); });
  on("#btn-trace-csv", () => { try { download(new Blob([csvText()], { type: "text/csv;charset=utf-8" }), fileBase() + "-trace.csv"); } catch (e) { toast(e.message, "err"); } });
  on("#btn-trace-png", async () => { const keep = { ...EXP }; try { EXP.parts = { main: false, funcs: false, trace: true }; EXP.header = false; EXP.bg = "white"; download(await pngBlob(), fileBase() + "-trace.png"); } catch (e) { toast(e.message, "err"); } Object.assign(EXP, keep); });
  on("#btn-trace-practice", togglePractice); on("#btn-trace-check", checkPractice);
  const syncMode = () => $$("#trace-mode button").forEach(b => b.classList.toggle("active", b.dataset.v === TRACE_MODE));
  syncMode();
  $$("#trace-mode button").forEach(b => b.onclick = () => { TRACE_MODE = b.dataset.v; try { localStorage.setItem("fc.tracemode", TRACE_MODE); } catch (e) {} if (S.practice) S.practice = { answers: {}, checked: false }; syncMode(); renderTrace(); });
  $$(".task-toggle").forEach(b => b.onclick = () => { setTaskCollapsed(!document.body.classList.contains("task-col")); if (typeof fitIfOpen === "function") fitIfOpen(); });
  setTaskCollapsed(taskCollapsed());
  $("#opt-condcol").onchange = renderTrace; $("#opt-repeat").onchange = renderTrace;
  on("#modal-x", dismissModal);
  $("#modal-back").onclick = ev => { if (ev.target === $("#modal-back") && !busy()) closeModal(); };
  on("#sheet-back", closeSheet);
  $$("#side .tabs button").forEach(b => b.onclick = () => showPane(b.dataset.pane));
  $$("#mobile-tabs button").forEach(b => b.onclick = () => b.classList.contains("active") ? closePanel() : showPane("pane-" + b.dataset.mp));
  on("#mp-close", closePanel);
  on("#mr-insert", () => { closePanel(); openInsertMenu(slotAfterSelection()); });
  (() => { let seen = false; try { seen = localStorage.getItem("fc.moreSeen") === "1"; } catch (e) {} if (!seen) $("#btn-more").classList.add("pulse"); })();
  on("#btn-more", () => {
    $("#btn-more").classList.remove("pulse"); try { localStorage.setItem("fc.moreSeen", "1"); } catch (e) {}
    const sec = (title, rows) => `<div class="more-sec">${title}</div><div class="more-grid">${rows.map(([icn, t, id, hint]) => `<button class="more-row" data-go="${id}"><span class="mi">${ic(icn)}</span><span class="mt">${t}${hint ? `<small>${hint}</small>` : ""}</span></button>`).join("")}</div>`;
    openSheet("عملیات", sec("پروژه", [["tabs", "تب‌های باز", "#btn-tabs", faNum(TABS.list.length || 1) + " پروژه"], ["plus", "جدید", "#btn-new"], ["pencil", "نام پروژه", "#btn-rename"], ["folder", "بازکردن", "#btn-open", "فایل پروژه"], ["save", "ذخیره", "#btn-save-json", "فایل پروژه"]]) +
      sec("تمرین و یادگیری", [["pencil", "تمرین رسم", "#btn-draw"], ["book", "تمرین‌های کتاب", "#btn-exercises"], ["grid", "نمونه‌ها", "#btn-samples"]]) +
      sec("کد و اشتراک", [["code", "دیدن و کپی کد", "#btn-code", "یا ذخیره .txt"], ["code", "خروجی C++ / Python / C", "#btn-codegen"], ["bulb", "هوش مصنوعی", "#btn-ai", "توضیح و باگ‌یابی"], ["import", "ورود متن", "#btn-import-text", "بچسبان و بساز"], ["link", "لینک اشتراک", "#btn-share"], ["backup", "پشتیبان‌گیری", "#btn-backup", "همه‌ی پروژه‌ها"]]) +
      sec("نمایش و اجرا", [["timer", "سرعت اجرا", "#btn-speed"], ["doc", "قرارداد رسم", "#btn-conv", "درس / استاندارد"], ["loop", "سبک حلقه", "#btn-loopstyle", "قدیمی / جدید"], ["theme", "روشن / تیره", "#btn-theme"]]) +
      sec("برنامه", [["gear", "تنظیمات اجرا", "#btn-settings"], ["home", "صفحه‌ی شروع", "#btn-start"], ["help", "راهنما", "#btn-help"]]));
    $$("#sheet [data-go]").forEach(b => b.onclick = () => { closeSheet(); $(b.dataset.go).click(); });
  });
  const seenWelcome = hideStart;
  on("#btn-start", showStart);
  $("#wc-about").onclick = ev => { ev.preventDefault(); openAbout(); };
  $("#wc-backup").onclick = ev => { ev.preventDefault(); openBackup(); };
  $("#wc-update").onclick = ev => { ev.preventDefault(); checkUpdate(); };
  $("#wc-install").onclick = async ev => { ev.preventDefault(); if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; syncInstall(); };
  on("#btn-share", openShare); on("#btn-backup", openBackup);
  addEventListener("hashchange", () => handleShareHash());
  on("#wc-new", () => { hideStart(); $("#btn-new").click(); });
  on("#wc-open", () => { hideStart(); $("#btn-open").click(); });
  on("#wc-help", () => { hideStart(); openHelp(); });
  $("#st-show").onchange = e => { try { localStorage.setItem("fc.nostart", e.target.checked ? "0" : "1"); } catch (x) {} };
  document.addEventListener("keydown", ev => { if (ev.ctrlKey && ev.shiftKey && (ev.key === "H" || ev.key === "h") && !modalOpen()) { ev.preventDefault(); showStart(); } });
  on("#wc-start", () => { seenWelcome(); fitToScreen(); });
  on("#wc-sample", () => { seenWelcome(); loadFixture(FIXTURES.find(f => f.id === "E07")); });
  on("#wc-samples2", () => { seenWelcome(); openSamples(); });
  $("#hero-art").innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="112" height="112"><rect width="512" height="512" rx="100" fill="#4c78b8"/><path d="M256 112 L388 244 L256 376 L124 244 Z" stroke="#fff" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="44"/><path d="M256 48 V110" stroke="#fff" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="44"/><path d="M256 378 V448 M214 408 L256 452 L298 408" stroke="#fff" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="44"/></svg>`;
  initCanvasEvents(); initKeys(); initDraw();
  loadMyConvs();
  if (!loadLocal()) { let c = "course"; try { c = localStorage.getItem("fc.conv") || "course"; } catch (e) {} setProject("پروژه‌ی من", emptyProg(), [], undefined, c); }
  hydrateIcons(); ensureTab(); renderTabbar();
  const sharing = /^#[sc]=/.test(location.hash);
  if (sharing || get("fc.nostart") === "1") $("#welcome").classList.add("hidden"); else showStart();
  if (sharing) setTimeout(handleShareHash, 150);
  let wasMobile = isMobile();
  window.addEventListener("resize", () => { placePanes(); if (wasMobile !== isMobile()) { wasMobile = isMobile(); fitToScreen(); } });
  // shape widths depend on the embedded fonts: draw again once they are loaded
  Promise.all(["14px Vazirmatn", "14px 'JetBrains Mono'"].map(f => document.fonts.load(f, "aب"))).then(() => { renderCanvas(); fitToScreen(); }, () => {});
}
window.addEventListener("error", ev => { if (ev.message && !/ResizeObserver/.test(ev.message)) toast("خطا: " + ev.message, "err"); });
