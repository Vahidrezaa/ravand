/* ---------- execution ---------- */
const DELAYS = [900, 500, 260, 120, 30, 0], ROW_HEAD = 2000, ROW_TAIL = 2000, SUBTABLE_LIMIT = 60, TRACE_THROTTLE = 250;
let lastTraceAt = 0;
function startRun(mode) {
  const errs = validateAll().filter(e => e.level === "error");
  if (errs.length) { toast("خطا پیش از اجرا: " + errs[0].msg, "err"); showPane("pane-err"); return false; }
  clearTimeout(R.timer);
  R = newRun(); S.sel = null;
  if (S.practice) S.practice = { answers: {}, checked: false };
  R.opt = { maxSteps: CONVENTIONS.maxSteps };
  R.gen = runProgram(S.prog, R.opt);
  R.status = mode;
  return true;
}
function record(row) { // ضبط حلقه‌ای: سر و دُم را نگه می‌داریم؛ میانه‌ی اجراهای سنگین خلاصه می‌شود
  R.rows.push(row);
  const keep = ROW_HEAD + ROW_TAIL;
  if (R.rows.length > keep + 200) { const drop = R.rows.length - keep; R.rows.splice(ROW_HEAD, drop); R.omitted += drop; }
}
/* pull events up to the next shape; returns node | wait | done */
function pump() {
  try {
    for (;;) {
      const { value: ev, done } = R.gen.next(R.send);
      R.send = undefined;
      if (done) { R.status = "done"; R.active = R.cond = null; return "done"; }
      switch (ev.ev) {
        case "node": R.steps = (R.steps || 0) + 1; R.active = ev.stmt; R.frame = ev.frame; if (R.cond && R.cond.stmt !== ev.stmt) R.lastCond = R.cond; return "node";
        case "input":
          if (R.inputIdx < S.inputs.length) { R.send = S.inputs[R.inputIdx++]; break; }
          askInput(ev.name); return "wait";
        case "ask": askConcept(ev.text); return "wait";
        case "assign": R.changed = ev.frame.id + ":" + ev.name; record({ kind: "assign", frame: ev.frame, name: ev.name, val: ev.val, stmt: ev.stmt }); break;
        case "output": R.lines[R.lines.length - 1].push(ev.text); record({ kind: "output", frame: ev.frame, text: ev.text, stmt: ev.stmt }); break;
        case "newline": R.lines.push([]); record({ kind: "output", frame: ev.frame, text: "⏎", stmt: ev.stmt }); break;
        case "cond": R.cond = ev; record({ kind: "cond", frame: ev.frame, cond: ev.text, result: ev.result, stmt: ev.stmt }); break;
        case "call":
          R.frame = ev.frame;
          if (ev.caller) {
            record({ kind: "call", frame: ev.caller, child: ev.frame, stmt: ev.stmt });
            for (const [name, v] of ev.frame.vars) if (v.val) record({ kind: "assign", frame: ev.frame, name, val: fmtVal(v.val), stmt: null });
          }
          break;
        case "decl": { const arr = (R.inits || (R.inits = [])); arr.push({ frame: ev.frame, name: ev.name, val: ev.val, stmt: ev.stmt }); if (arr.length > ROW_HEAD + ROW_TAIL) arr.splice(ROW_HEAD, arr.length - ROW_HEAD - ROW_TAIL); record({ kind: "assign", frame: ev.frame, name: ev.name, val: ev.val, stmt: ev.stmt, declInit: true }); break; } // ردیف assign با نشان declInit تا «جدول دقیق» هم مقدار اولیه را نشان دهد؛ «جدول درسی» آن را رد می‌کند (از R.inits می‌نشیند)
        case "ret": R.frame = ev.caller; if (ev.value) { if (ev.value.t === "arr") { ev.frame.ret = ev.value.slot.cells; ev.frame.retReal = false; ev.frame.retArr = true; } else { ev.frame.ret = ev.value.v; ev.frame.retReal = ev.value.t === "real"; ev.frame.retArr = false; } } break;
        case "warn": toast(ev.msg); break;
      }
    }
  } catch (e) {
    const msg = e instanceof RunError ? e.message : "خطای اجرا: " + e.message;
    R.status = "done"; R.active = R.cond = null; R.error = e.stmt || null;
    R.lines.push(["✗ " + msg]);
    if (e.flow && flowDef(e.flow)) S.flow = e.flow;
    toast(msg, "err");
    return "done";
  }
}
function flowOfStmt(stmt) {
  for (const name of ["main", ...S.prog.funcs.map(f => f.name)]) if (findCtx(stmt, flowDef(name).body)) return name;
  return S.flow;
}
function loop() {
  if (R.status !== "running") return;
  if (R.fast) return fastLoop();
  const fast = S.speed === 5;
  let r, n = 0;
  do {
    r = pump(); n++;
    if (r === "node" && S.breakpoints.has(R.active)) { R.status = "paused"; toast("توقف در نقطه‌توقف."); break; }
  } while (fast && r === "node" && n < 1500);
  renderRun(!fast || R.status !== "running");
  if (R.status === "running") R.timer = setTimeout(loop, DELAYS[S.speed]);
}
function renderRun(full) {
  if (busy() && R.active && S.follow) { const f = flowOfStmt(R.active); if (f !== S.flow) { S.flow = f; renderTabs(); } }
  renderTabs(); renderCanvas(); renderActionBar(); renderVars(); renderConsole();
  if (R.status !== "running") { lastTraceAt = 0; renderTrace(); } // در حین اجرا، جدول ردیابی حداکثر هر ۲۵۰ms بازسازی می‌شود تا اجراهای سنگین روان بمانند
  else if (full && performance.now() - lastTraceAt >= TRACE_THROTTLE) { lastTraceAt = performance.now(); renderTrace(); }
  setRunButtons();
  if (S.follow && busy()) centerOn(R.active, true);
  if (R.error) centerOn(R.error, true);
}
function run() {
  if (R.status === "running" || R.status === "waiting") return;
  if (R.status !== "paused" && !startRun("running")) return;
  R.status = "running"; R.fast = false; R.opt.deadline = 0; loop(); // مهلتِ «اجرای سریع» فقط برای خودش است
}
/* run without animation: the screen is only updated when execution stops */
let FAST_TIME = 8; const FAST_LIMIT = 4000000000; // FAST_TIME از «تنظیمات اجرا» عوض می‌شود؛ اجرای سریع: سقفِ واقعی زمان است (۸ ثانیه)، نه تعداد گام
const TIME_MSG = (steps, sec) => "اجرای سریع بعد از " + faNum(sec) + " ثانیه (حدود " + steps.toLocaleString("fa-IR") + " گام) متوقف شد. اگر حلقه یا بازگشتِ بی‌پایان داری، همان است؛ اگر برنامه‌ات واقعاً سنگین است، مقدار ورودی را کمتر کن.";
function runFast() {
  if (R.status === "waiting") return;
  clearTimeout(R.timer);
  const wasBusy = busy(); // اجرای ناتمام (مکث/نقطه‌توقف) → ادامه‌ی همان مولّد، نه کامپایلر
  if (!wasBusy && !startRun("running")) return;
  R.status = "running"; R.fast = true; R.opt.maxSteps = FAST_LIMIT; R.t0 = performance.now(); R.opt.deadline = R.t0 + FAST_TIME * 1000;
  setRunButtons();
  let c = null;
  let why = "";
  if (wasBusy) why = "اجرا از قبل نیمه‌کاره بود (گام‌به‌گام، مکث یا اجرای معمولی) و از همان‌جا ادامه پیدا کرد. برای اجرای کامپایلری اول «توقف» را بزن";
  else if (S.breakpoints.size) why = "نقطه‌توقف گذاشته‌ای و فقط مفسر می‌تواند روی آن بایستد. برای اجرای کامپایلری نقطه‌توقف‌ها را بردار";
  else { c = compileProgram(S.prog); if (!c) why = compileWhy; }
  R.slowWhy = why;
  if (c) { // مسیر کامپایل‌شده: کل اجرا در یک تیک — ورودی‌ها از ردیف‌ها؛ کمبود ورودی → مودال + تکرار با ژورنال
    R.fastc = true;
    R.compiled = { fn: c.fn, stmts: c.stmts, sflows: c.sflows, flows: c.flows, decls: c.decls, dmaps: c.dmaps, late: c.late, kept: new Map(),
      journal: S.inputs.slice(), cursor: 0, skip: 0, evc: 0, warned: false, s: 0, maxSteps: FAST_LIMIT, cur: 0, fid: 1, fr: [],
      mainFr: { id: 1, fn: "main", vars: new Map(c.decls[0].map(d => [d[0], { type: d[1], cells: d[2] ? [] : null, val: null }])) } };
    runCompiledFast(); return;
  }
  R.timer = setTimeout(loop, 0);
}
function fastLoop() {
  const t = performance.now();
  let r, n = 0;
  do {
    r = pump();
    if (r === "node" && S.breakpoints.size && S.breakpoints.has(R.active)) { R.status = "paused"; toast("توقف در نقطه‌توقف."); }
  } while (r === "node" && R.status === "running" && (++n % 500 || performance.now() - t < 60));
  const hud = $("#fast-hud");
  if (R.status === "running") {
    hud.textContent = (R.slowWhy ? "اجرا با مفسر (کندتر)… " : "در حال اجرای سریع… ") + faNum(R.steps || 0) + " گام"; hud.style.display = "block";
    setRunButtons(); R.timer = setTimeout(loop, 0); return;
  }
  hud.style.display = "none";
  renderRun(true);
  if (R.status === "done" && !R.error) { if (!R.steps && !progHasWork(S.prog)) toast("برنامه خالی است؛ با یکی از دکمه‌های ＋ روی فلش‌ها اولین دستور را اضافه کن.", "ok"); else toast(`اجرا تمام شد: ${faNum(R.steps || 0)} گام در ${faNum(((performance.now() - R.t0) / 1000).toFixed(2))} ثانیه${R.slowWhy ? " (با مفسر؛ دلیلش بالای خروجی)" : ""}`, "ok"); }
}
function step() {
  if (R.status === "waiting") return;
  if (R.status === "running") { clearTimeout(R.timer); $("#fast-hud").style.display = "none"; R.status = "paused"; renderRun(true); return; }
  if (R.status !== "paused" && !startRun("paused")) return;
  R.fast = false; R.opt.deadline = 0; pump(); renderRun(true);
}
function stopRun() {
  clearTimeout(R.timer); $("#fast-hud").style.display = "none";
  if (R.status === "waiting") { closeModal(); hideAskDock(); }
  if (busy()) { R.status = "idle"; R.gen = null; R.compiled = null; R.active = R.cond = null; if (S.layout) renderRun(true); }
}
function resetRun() { stopRun(); R = newRun(); if (S.practice) S.practice = { answers: {}, checked: false }; renderRun(true); }
function resumeWith(value, mode) {
  closeModal(); hideAskDock(); R.send = value; R.status = mode;
  if (R.fast) { R.t0 = performance.now(); R.opt.deadline = R.t0 + FAST_TIME * 1000; } // زمانِ منتظرِ کاربر جزو مهلتِ اجرا حساب نشود
  if (R.compiled) { const C = R.compiled; C.journal.push(String(value)); C.skip = C.evc; runCompiledFast(); return; } // اجرای کامپایل‌شده: از نو با ژورنالِ کامل؛ خروجی‌های تکراری حذف می‌شوند
  if (mode === "running") loop(); else { pump(); renderRun(true); }
}
function waitForUser(open) {
  const mode = R.status; R.status = "waiting";
  setTimeout(() => open(mode), 0);
}
function hideAskDock() {
  const d = $("#ask-inline"); if (!d || d.hidden) return;
  d.hidden = true; document.body.classList.remove("asking"); $("#console").classList.remove("asking");
  document.documentElement.style.removeProperty("--vvh");
  if (window.visualViewport) { visualViewport.removeEventListener("resize", placeAskDock); visualViewport.removeEventListener("scroll", placeAskDock); }
  if (hideAskDock.reclose && isMobile()) closePanel();
  hideAskDock.reclose = false;
}
function placeAskDock() { // کیبورد موبایل: اندازه‌ی برنامه = بخش دیدنیِ صفحه، تا پنل (و ورودی) بالای کیبورد بماند
  const vv = window.visualViewport; if (!vv || $("#ask-inline").hidden) return;
  document.documentElement.style.setProperty("--vvh", vv.height + "px");
  window.scrollTo(0, 0);
  const c = $("#console"); c.scrollTop = c.scrollHeight;
}
function askInput(name) {
  waitForUser(mode => {
    const d = $("#ask-inline"), inp = $("#ask-input");
    const ok = () => { const v = inp.value.trim(); if (v === "" || !Number.isFinite(Number(v))) { toast("یک عدد معتبر وارد کن.", "err"); inp.focus(); return; } hideAskDock(); resumeWith(v, mode); };
    hideAskDock.reclose = isMobile() && !$("#app").classList.contains("expanded-panel");
    showPane("pane-out"); renderConsole();
    $("#ask-title").innerHTML = `مقدار <b dir="ltr">${esc(name)}</b> را وارد کن:`;
    inp.value = "";
    d.hidden = false; document.body.classList.add("asking"); $("#console").classList.add("asking");
    inp.onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); ok(); } else if (ev.key === "Escape") { ev.preventDefault(); $("#ask-stop").click(); } };
    $("#ask-ok").onclick = ok;
    $("#ask-stop").onclick = () => { hideAskDock(); stopRun(); };
    $("#ask-pm").onclick = () => { const t = inp.value.trim(); inp.value = t.startsWith("-") ? t.slice(1) : (t ? "-" + t : t); inp.focus(); }; // کیبورد اعشاری iOS علامت منفی ندارد
    $("#ask-pm").onpointerdown = e => e.preventDefault(); // کیبورد بسته نشود
    if (window.visualViewport) { visualViewport.addEventListener("resize", placeAskDock); visualViewport.addEventListener("scroll", placeAskDock); }
    inp.focus({ preventScroll: true }); placeAskDock();
    const c = $("#console"); c.scrollTop = c.scrollHeight;
  });
}
function askConcept(text) {
  waitForUser(mode => openModal("سؤال", `<p style="line-height:2">${esc(text)}</p>`,
    [{ label: "درست (True)", primary: true, fn: () => resumeWith(true, mode) }, { label: "نادرست (False)", fn: () => resumeWith(false, mode) }], stopRun));
}
function setRunButtons() {
  const running = R.status === "running";
  for (const p of ["#btn-", "#mr-"]) {
    $(p + "run").disabled = running || R.status === "waiting";
    $(p + "step").disabled = R.status === "waiting";
    $(p + "stop").disabled = !busy();
    $(p + "fast").disabled = R.status === "waiting" || (running && R.fast);
    $(p + "reset").disabled = R.status === "idle" && !R.rows.length;
  }
  $("#btn-follow").style.display = busy() ? "" : "none";
  syncUndoBtns();
}

