/* hints get more specific step by step and never draw anything for the student */
function hintList(ex) {
  const ref = parseProgram(ex.fx.code), bodies = [ref.main.body, ...ref.funcs.map(f => f.body)], count = {}, decls = [];
  const names = new Set(ref.funcs.map(f => f.name));
  bodies.forEach(b => walkStmts(b, s => {
    if (s.k === "decl") { decls.push(s.text); return; }
    const t = s.k === "if" ? "decision" : s.k === "for" || s.k === "while" ? s.k : stmtType(s, names);
    if (t !== "return") count[t] = (count[t] || 0) + 1;
  }));
  const structures = [count.for && "حلقه for", count.while && "حلقه while", count.decision && "شرط", ref.funcs.length && "زیرفلوچارت"].filter(Boolean);
  const list = [
    "فکر کن: ورودی‌ها چیستند، خروجی چیست، و چه چیزی باید تکرار یا مقایسه شود؟ اول با یک نمونه، مسئله را دستی حل کن.",
    "ساختارهای لازم: " + (structures.join("، ") || "فقط دستورهای پشت سر هم؛ نه شرط لازم است و نه حلقه") + ".",
    "یک جواب ممکن این شکل‌ها را دارد: " + Object.entries(count).map(([t, n]) => `${faNum(n)} × ${DNAME[t]}`).join("، ") + ".",
    "متغیرهای پیشنهادی: " + [...new Set(decls)].join(" ؛ "),
  ];
  if (ref.funcs.length) list.splice(2, 0, "امضای زیرفلوچارت‌ها: " + ref.funcs.map(f => retText(f) + " " + funcHeader(f)).join(" ؛ "));
  return list;
}
function drawHint() {
  if (!D.ex) return toast("راهنمایی مخصوص تمرین‌هاست.");
  const list = hintList(D.ex);
  D.hints = Math.min(list.length, D.hints + 1); saveDraw();
  const buttons = [{ label: "باشه", primary: true, fn: closeModal }];
  if (D.hints < list.length) buttons.push({ label: "راهنمایی بعدی", fn: () => { closeModal(); drawHint(); } });
  else buttons.push({ label: "دیدن یک جواب", fn: showSolution });
  openModal("راهنمایی", `<ol class="d-hints">${list.slice(0, D.hints).map(h => `<li dir="auto">${esc(h)}</li>`).join("")}</ol>`, buttons);
}
function showSolution() {
  closeModal();
  if (D.attempts < 3) return toast(`اول خودت امتحان کن؛ بعد از ${faNum(3)} بار «بررسی»، جواب باز می‌شود (تا حالا: ${faNum(D.attempts)}).`, "err");
  const ref = parseProgram(D.ex.fx.code);
  const pics = ["main", ...ref.funcs.map(f => f.name)].map(n => { const l = layoutFlow(ref, n, {}); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l.width} ${l.height}" style="width:100%;max-width:${l.width}px;background:#fff">${l.render(LIGHT)}</svg>`; });
  openModal("یک جواب ممکن", `<p class="hint">خوب نگاهش کن، بعد ببند و از حافظه دوباره بکش.</p>` + pics.join(""), [{ label: "بستن", primary: true, fn: closeModal }]);
}
/* ---------- exercise pickers (shared rows: draw / solve) ---------- */
function solvedSolveSet() { return new Set(store.get("fc.solve.solved") || []); }
const solKey = id => "fc.solve.sol." + id;
function solveSave(ex) { // ذخیره‌ی راه‌حل کاربر برای هر تمرین (برنامه‌ی خالی چیزی را بازنویسی نمی‌کند)
  if (!ex) return;
  const has = [S.prog.main, ...S.prog.funcs].some(f => f.body && f.body.length);
  if (has) try { store.set(solKey(ex.id), { code: serializeProgram(S.prog), inputs: S.inputs.map(String) }); } catch (e) {}
}
let __solT = 0;
function autoSol() { // ذخیره‌ی خودکارِ پیش‌نویس راه‌حل تمرین جاری — با هر تغییر، بدون نیاز به «بررسی جواب»
  if (!S.ex) return;
  clearTimeout(__solT);
  __solT = setTimeout(() => solveSave(S.ex), 350);
}
addEventListener("pagehide", () => { if (S.ex) { clearTimeout(__solT); solveSave(S.ex); } }); // بستن/بارگذاری دوباره‌ی صفحه هم راه‌حل را نگه می‌دارد
function nextExercise(cur) { // تمرین بعدی: نخستین حل‌نشده بعد از تمرین فعلی (چرخشی)؛ اگر همه حل شده‌اند، همانِ بعدی
  const solved = solvedSolveSet(), i = EXERCISES.findIndex(e => e.id === cur.id);
  if (i < 0) return null;
  for (let k = 1; k <= EXERCISES.length; k++) { const e = EXERCISES[(i + k) % EXERCISES.length]; if (!solved.has(e.id)) return e; }
  return EXERCISES[(i + 1) % EXERCISES.length] || null;
}
/* راه‌حل ساده‌تر/بهینه‌تر؟ دستورهای کاربر به‌مراتب بیشتر از پاسخ کتاب، یا گام‌های اجرا بیش از دو برابر */
function betterSolution(ex, tests) {
  try {
    const user = parseProgram(serializeProgram(S.prog)), ref = parseProgram(ex.fx.code);
    const cnt = p => { let n = 0; for (const f of [p.main, ...p.funcs]) walkStmts(f.body, () => n++); return n; };
    if (cnt(user) >= cnt(ref) + 2) return true;
    let du = 0, dr = 0;
    for (const t of tests) {
      const su = {}, sr = {};
      try { runToEnd(user, { inputs: t.inputs, answers: t.answers, maxSteps: 500000, dec: 6 }, su); du += su.steps || 0; } catch (e) { return false; }
      try { runToEnd(ref, { inputs: t.inputs, answers: t.answers, maxSteps: 500000, dec: 6 }, sr); dr += sr.steps || 0; } catch (e) { return false; }
    }
    return dr > 0 && du > dr * 2 + 40;
  } catch (e) { return false; }
}
function freshSolve() { // شروع دوباره‌ی تمرین: راه‌حل ذخیره‌شده پاک و بوم خالی می‌شود
  const ex = S.ex;
  if (!ex) return;
  const t = fixedTests(ex)[0];
  setProject(ex.id + " — حل من", emptyProg(), t && t.inputs.length ? t.inputs : []);
  S.ex = ex; ex._tries = 0;
  store.set(solKey(ex.id), null);
  renderTaskbar();
  toast("بوم خالی شد؛ از نو بساز.", "ok");
}
function exerciseRows(curMode) {
  const dS = solvedSet(), sS = solvedSolveSet();
  return EXERCISES.map(e => `<div class="ex-row" data-ex="${e.id}">
    <div class="ex-main"><b>${e.id} — ${esc(e.fx.title)}</b><small>${esc(e.fx.page)}${dS.has(e.id) ? " · رسم ✓" : ""}${sS.has(e.id) ? " · حل ✓" : ""}</small></div>
    <button class="btn sm${curMode === "solve" ? " primary" : ""}" data-a="solve">حل در ویرایشگر</button>
    <button class="btn sm${curMode === "draw" ? " primary" : ""}" data-a="draw">رسم شکل‌به‌شکل</button>
  </div>`).join("");
}
function wireExerciseRows() {
  $$("#modal-body .ex-row").forEach(row => {
    const go = a => { const ex = EXERCISES.find(e => e.id === row.dataset.ex); closeModal(); a === "draw" ? openDraw(ex.id) : solveExercise(ex); };
    row.querySelector(".ex-main").onclick = () => go("solve");
    row.querySelector('[data-a="solve"]').onclick = () => go("solve");
    row.querySelector('[data-a="draw"]').onclick = () => go("draw");
  });
}
function exerciseMenu() {
  openModal("انتخاب تمرین رسم", `<p class="hint">حل‌شده: ${faNum(solvedSet().size)} از ${faNum(EXERCISES.length)} — با «حل در ویرایشگر» هم می‌توانی همان تمرین را با منوی درج بسازی و جوابت را مقایسه کنی.</p><button class="btn sample" data-ex="free"><span>رسم آزاد (بدون صورت مسئله)</span></button>` + exerciseRows("draw"), [{ label: "بستن", fn: closeModal }]);
  const free = $("#modal-body [data-ex='free']");
  if (free) free.onclick = () => { closeModal(); loadExercise("free"); };
  wireExerciseRows();
}
function exercisePicker() {
  openModal("تمرین‌های کتاب", `<p class="hint">هر تمرین را هرطور دوست داری حل کن: «حل در ویرایشگر» (ساخت با منوی درج و اجرای گام‌به‌گام و مقایسه‌ی خروجی) یا «رسم شکل‌به‌شکل» (خودت شکل‌ها را بکش و وصل کن). راه‌حلت خودکار ذخیره می‌شود و در هر بازگشت از همان‌جا ادامه می‌دهی؛ آزمون‌های هر «بررسی جواب» هم بخشی تصادفی دارد.</p>` + exerciseRows("solve"), [{ label: "بستن", fn: closeModal }]);
  wireExerciseRows();
}

/* ---------- solve-in-editor mode: build the exercise in the main editor, then compare outputs ---------- */
function solveExercise(ex) {
  stopRun(); closeSheet(); closeDraw();
  const saved = store.get(solKey(ex.id)), t = fixedTests(ex)[0];
  if (!openInTab(ex.id + " — حل من", saved && saved.code ? parseProgram(saved.code) : emptyProg(), saved && Array.isArray(saved.inputs) ? saved.inputs : (t && t.inputs.length ? t.inputs : []), undefined, "course")) return;
  S.ex = ex; ex._tries = 0;   // بعد از setProject چون آن حالت تمرین را خاتمه می‌دهد
  renderTaskbar();
  toast(saved && saved.code ? "راه‌حل قبلی‌ات برگردانده شد؛ ادامه بده و «بررسی جواب» را بزن." : "صورت تمرین بالای بوم است؛ فلوچارت را با دکمه‌های ＋ بساز، بعد «بررسی جواب» را بزن.", "ok");
}
function exitExercise() {
  S.ex = null; renderTaskbar(); saveLocal();
  toast("از حالت تمرین خارج شدی؛ رسم آزاد.", "ok");
}
/* نمونه‌ی ورودی/خروجی؛ خروجی چندخطی به‌صورت بلوک با فاصله‌ها و خط‌ها نگه داشته می‌شود */
function sampleHtml(t) {
  if (!t) return "";
  const cut = s => esc(String(s).length > 70 ? String(s).slice(0, 70) + " …" : s).replace(/\n/g, " ⏎ ");
  const parts = [];
  if (t.inputs.length) parts.push(`ورودی <code>${cut(t.inputs.join(" "))}</code>`);
  if (t.answers.length) parts.push(`پاسخ پرسش‌ها <code dir="ltr">${cut(t.answers.join(" "))}</code>`);
  const o = String(t.expected).replace(/\n+$/, ""), multi = o.includes("\n") || o.length > 40;
  const body = multi ? `<pre class="exp-out" dir="ltr">${esc(o.length > 2000 ? o.slice(0, 2000) + "\n…" : o) || "(هیچ)"}</pre>` : `<code>${esc(o) || "(هیچ)"}</code>`;
  return "نمونه: " + (parts.length ? parts.join(" · ") + (multi ? "" : " ← ") : "") + (multi ? `<div class="exp-label">خروجی مورد انتظار:</div>` : "خروجی ") + body;
}
const taskCollapsed = () => { try { return localStorage.getItem("fc.taskcol") === "1"; } catch (e) { return false; } };
function setTaskCollapsed(v) {
  try { localStorage.setItem("fc.taskcol", v ? "1" : "0"); } catch (e) {}
  document.body.classList.toggle("task-col", v);
  $$(".task-toggle").forEach(b => { b.textContent = v ? "▾ نمایش صورت سؤال" : "▴ بستن صورت سؤال"; b.setAttribute("aria-expanded", String(!v)); });
}
function renderTaskbar() {
  const bar = $("#taskbar");
  if (!bar) return;
  if (!S.ex) { bar.classList.remove("open"); return; }
  bar.classList.add("open");
  const ex = S.ex, t = fixedTests(ex)[0];
  $("#tb-title").textContent = ex.id + " — " + ex.fx.title;
  $("#tb-page").textContent = ex.fx.page;
  $("#tb-text").innerHTML = esc(ex.text);
  $("#tb-sample").innerHTML = sampleHtml(t);
  $("#tb-check").textContent = solvedSolveSet().has(ex.id) ? "بررسی جواب ✓" : "بررسی جواب";
  $("#tb-fresh").style.display = store.get(solKey(ex.id)) ? "" : "none";
}
function hintExercise() {
  if (!S.ex) return toast("راهنمایی مخصوص تمرین‌هاست.");
  const list = hintList(S.ex);
  S.ex._h = S.ex._h || 1;
  const buttons = [{ label: "باشه", primary: true, fn: closeModal }];
  if (S.ex._h < list.length) buttons.push({ label: "راهنمایی بعدی", fn: () => { S.ex._h++; closeModal(); hintExercise(); } });
  else buttons.push({ label: "دیدن یک جواب", fn: () => { closeModal(); showRefSolution(S.ex); } });
  openModal("راهنمایی", `<ol class="d-hints">${list.slice(0, S.ex._h).map(h => `<li dir="auto">${esc(h)}</li>`).join("")}</ol>`, buttons);
}
function showRefSolution(ex) {
  const ref = parseProgram(ex.fx.code);
  const pics = ["main", ...ref.funcs.map(f => f.name)].map(n => { const l = layoutFlow(ref, n, {}); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l.width} ${l.height}" style="width:100%;max-width:${l.width}px;background:#fff">${l.render(LIGHT)}</svg>`; });
  openModal("یک جواب ممکن — " + ex.id, `<p class="hint">خوب نگاهش کن، بعد ببند و از حافظه دوباره بساز.</p>` + pics.join(""), [{ label: "بستن", primary: true, fn: closeModal }]);
}
/* توان (^ یا **) در جزوه‌ی مرجع تعریف نشده؛ اگر کاربر از آن استفاده کرد پس از حل، یادآوری مؤدبانه */
function usesPower(prog) {
  try { return /\^|\*\*/.test(serializeProgram(prog).replace(/"[^"]*"/g, '""')); } catch (e) { return false; }
}
const POWER_NOTE = `<div class="hint" style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:6px 0">ℹ️ در راه‌حلت از علامت توان (<code>^</code> یا <code>**</code>) استفاده کردی. اشکالی ندارد و این برنامه آن را می‌فهمد؛ ولی ممکن است در بعضی زبان‌های برنامه‌نویسی یا در قراردادهای جزوه‌ی درس، عملگر توان تعریف نشده باشد. اگر دوست داری، یک بار هم <b>بدون علامت توان</b> حلش کن (مثلاً با ضرب‌های پی‌درپی در یک حلقه).</div>`;
function checkSolve() {
  const ex = S.ex;
  if (!ex) return;
  const errs = validateAll().filter(e => e.level === "error");
  if (errs.length) { toast("اول خطاها را برطرف کن: " + errs[0].msg, "err"); showPane("pane-err"); return; }
  solveSave(ex); // راه‌حل کاربر برای همین تمرین ذخیره می‌شود
  const tests = exerciseTests(ex);
  const needFunc = parseProgram(ex.fx.code).funcs.length && !S.prog.funcs.length;
  ex._tries = (ex._tries || 0) + 1;
  const rows = []; let pass = 0;
  for (const t of tests) {
    let got = "", error = null, ok = false;
    try { got = runToEnd(parseProgram(serializeProgram(S.prog)), { inputs: t.inputs, answers: t.answers, maxSteps: 500000, dec: 6 }); ok = normOut(got) === normOut(t.expected); }
    catch (e) { error = e.message; }
    if (ok) pass++;
    rows.push({ t, got, error, ok, rnd: t.rnd });
  }
  const pre = s => `<pre dir="ltr">${esc(String(s).length > 400 ? String(s).slice(0, 400) + " …" : s) || "(هیچ)"}</pre>`;
  const rowHtml = rows.map((r, i) => `<div class="t-row ${r.ok ? "good" : "bad"}"><b>${r.ok ? "✓" : "✗"} آزمون ${faNum(i + 1)}${r.rnd ? " (تصادفی)" : ""}</b>` +
    (r.t.inputs.length ? `<div>ورودی: <code dir="ltr">${esc(r.t.inputs.join(" "))}</code></div>` : "") +
    (r.t.answers.length ? `<div>پاسخ پرسش‌ها: <code dir="ltr">${esc(r.t.answers.join(" "))}</code></div>` : "") +
    `<div class="t-cols"><div><span>خروجی درست:</span>${pre(r.t.expected)}</div><div><span>خروجی تو:</span>${r.error ? `<div class="hint" style="color:var(--danger)">خطا: ${esc(r.error)}</div>` : pre(r.got)}</div></div></div>`).join("");
  const all = pass === tests.length;
  if (all) { const s = solvedSolveSet(); s.add(ex.id); store.set("fc.solve.solved", [...s]); }
  renderTaskbar();
  const nRnd = tests.filter(t => t.rnd).length, next = nextExercise(ex);
  const goNext = () => { closeModal(); if (next) solveExercise(next); else toast("همه‌ی تمرین‌ها حل شده‌اند!", "ok"); };
  if (!all) {
    const fb = [{ label: "باشه", primary: true, fn: closeModal }];
    if (ex._tries >= 3) fb.push({ label: "دیدن یک جواب", fn: () => { closeModal(); showRefSolution(ex); } });
    if (next) fb.push({ label: "تمرین بعدی ←", fn: goNext });
    return openModal("بررسی جواب — " + ex.id,
      `<p><b>${faNum(pass)} از ${faNum(tests.length)} آزمون درست شد.</b> (تلاش: ${faNum(ex._tries)})</p>` +
      `<div class="t-list">${rowHtml}</div>`, fb);
  }
  const better = betterSolution(ex, tests);
  const powerNote = usesPower(S.prog) ? POWER_NOTE : "";
  const head = powerNote + (needFunc ? `<div class="hint" style="color:var(--danger)">خروجی درست است، ولی طبق صورت کتاب این تمرین باید با زیرفلوچارت (تابع) حل شود؛ برای تمرین کامل‌تر آن را هم بساز.</div>` : "") +
    `<p><b>آفرین! تمرین ${ex.id} را درست انجام دادی.</b> هر ${faNum(tests.length)} آزمون${nRnd ? ` — شامل ${faNum(nRnd)} آزمونِ تصادفیِ تازه — ` : " "}درست شد.</p>` +
    (better ? `<div class="hint" style="border:1px solid var(--primary);border-radius:8px;padding:8px 10px;margin:4px 0">به نظر می‌رسد راه‌حل <b>ساده‌تر یا بهینه‌تری</b> هم برای این تمرین وجود داشته باشد. خودت پیدایش می‌کنی، می‌بینیش، یا می‌روی تمرین بعدی؟</div>` : "");
  const buttons = better ? [
    { label: "خودم فکر می‌کنم", fn: closeModal },
    { label: "راه ساده‌تر را نشانم بده", fn: () => { closeModal(); showRefSolution(ex); } },
    { label: "تمرین بعدی ←", primary: true, fn: goNext },
  ] : [{ label: "باشه", primary: true, fn: closeModal }, ...(next ? [{ label: "تمرین بعدی ←", fn: goNext }] : [])];
  openModal("بررسی جواب — " + ex.id, head + `<div class="t-list">${rowHtml}</div>`, buttons);
}
function drawKey(ev) {
  if (D.run) { if (ev.key === "Escape") stopDrawRun(); return; }
  if (/^(input|textarea|select)$/i.test(ev.target.tagName)) return;
  if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); ddelete(); }
  else if (ev.key === "Escape") { D.sel = D.selEdge = D.link = D.place = null; drawPalette(); drawState(); }
  else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); dundo(); }
  else if (ev.key === "Enter" && D.sel && ev.target.tagName !== "BUTTON") { const n = dflow().nodes.find(x => x.id === D.sel); if (n) editDrawNode(n); }
}
function initDraw() {
  const canvas = $("#d-canvas"), pts = new Map();
  let act = null, pinch = 0, lastTap = { t: 0, id: null };
  const world = ev => { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left - D.panX) / D.zoom, y: (ev.clientY - r.top - D.panY) / D.zoom }; };
  canvas.addEventListener("pointerdown", ev => {
    if (ev.button > 0) return;
    ev.preventDefault();
    pts.set(ev.pointerId, ev); try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; act = null; return; }
    const t = ev.target, port = t.closest(".d-port"), inp = t.closest(".d-in"), node = t.closest(".d-node"), edge = t.closest(".d-edge"), p = world(ev);
    /* کلیکِ نزدیک دایره‌ی کوچکِ خروجی شکل، همان کلیک روی دایره حساب می‌شود (فاصله بر حسب پیکسل صفحه) */
    const nearPort = node && (() => {
      const n = dflow().nodes.find(x => x.id === node.dataset.node);
      if (!n) return null;
      const r = canvas.getBoundingClientRect(), q = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      for (const g of [geom(n, dflow())]) for (const pp of outPorts(n, g)) {
        const sx = D.panX + pp.x * D.zoom, sy = D.panY + pp.y * D.zoom;
        if (Math.hypot(sx - q.x, sy - q.y) <= 16) return { from: n.id, port: pp.port, side: pp.side };
      }
      return null;
    })();
    const portHit = port ? { from: port.dataset.from, port: port.dataset.port, side: port.dataset.side || undefined } : nearPort;
    act = { cx: ev.clientX, cy: ev.clientY, p, moved: false, panX: D.panX, panY: D.panY };
    if (D.run) act.kind = "pan"; // هنگام اجرا فقط جابه‌جایی و بزرگ‌نمایی
    else if (D.place) act.kind = "place";
    else if (portHit && D.link && D.link.from !== portHit.from) { act.kind = "node"; act.id = portHit.from; const n = dflow().nodes.find(x => x.id === act.id); act.ox = n.x; act.oy = n.y; }
    else if (portHit) { act.kind = "port"; act.link = portHit; }
    else if (inp) { act.kind = "in"; act.id = inp.dataset.node; act.in = inp.dataset.in; }
    else if (node) { act.kind = "node"; act.id = node.dataset.node; const n = dflow().nodes.find(x => x.id === act.id); act.ox = n.x; act.oy = n.y; }
    else if (edge) { act.kind = "edge"; act.edge = +edge.dataset.edge; }
    else act.kind = "pan";
  });
  canvas.addEventListener("pointermove", ev => {
    if (!pts.has(ev.pointerId)) return;
    pts.set(ev.pointerId, ev);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, r = canvas.getBoundingClientRect();
      drawZoom(d / pinch, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top); pinch = d; return;
    }
    if (!act) return;
    const dx = ev.clientX - act.cx, dy = ev.clientY - act.cy;
    if (!act.moved && Math.hypot(dx, dy) < 7) return;
    if (!act.moved && act.kind === "node") dpush();
    act.moved = true;
    if (act.kind === "node") {
      const f = dflow(), n = f.nodes.find(x => x.id === act.id);
      n.x = Math.round((act.ox + dx / D.zoom) / 10) * 10; n.y = Math.round((act.oy + dy / D.zoom) / 10) * 10;
      const near = f.nodes.find(o => o !== n && Math.abs(o.x - n.x) < 14); if (near) n.x = near.x;
      D.sel = n.id; D.selEdge = null; drawState();
    } else if (act.kind === "port") {
      const q = world(ev), a = dflow().nodes.find(x => x.id === act.link.from), from = findPort(a, geom(a, dflow()), act.link);
      $("#d-rubber").setAttribute("d", `M${from.x} ${from.y}L${q.x} ${q.y}`);
    } else { D.panX = act.panX + dx; D.panY = act.panY + dy; drawView(); }
  });
  const up = (ev, ok) => {
    if (!pts.delete(ev.pointerId)) return;
    const a = act; act = null;
    if (!a) return;
    const p = world(ev);
    if (a.kind === "port" && a.moved) {
      $("#d-rubber").removeAttribute("d");
      const el = document.elementFromPoint(ev.clientX, ev.clientY), hit = el && el.closest("#d-svg .d-node, #d-svg .d-in, #d-svg .d-port");
      const target = hit && (hit.dataset.node || hit.dataset.from); // a shape's own out-port also counts as that shape
      if (target && ok) return dconnect(a.link, target, hit.dataset.in, p);
      const close = !target && ok && nearestNode(p, a.link.from);
      if (close) return dconnect(a.link, close, null, p);
      // رهاشدن روی جای خالی: فلش در انتظار می‌ماند تا شکل مقصد یا شکلِ تازه انتخاب شود
      D.link = a.link; drawState(); flashPalette();
      return;
    }
    if (a.kind === "node" && a.moved) { saveDraw(); return drawState(); }
    if (!ok || a.moved || D.run) return;
    if (a.kind === "place") return dplace(p);
    if (a.kind === "port") { D.link = a.link; D.sel = D.selEdge = null; drawState(); flashPalette(); return; }
    if (a.kind === "in" && D.link) return dconnect(D.link, a.id, a.in, p);
    if (a.kind === "node") {
      if (D.link) return dconnect(D.link, a.id, null, p);
      const dbl = lastTap.id === a.id && Date.now() - lastTap.t < 400; lastTap = { id: a.id, t: Date.now() };
      const fresh = D.sel !== a.id;
      D.sel = a.id; D.selEdge = null; drawState();
      const edit = () => editDrawNode(dflow().nodes.find(x => x.id === a.id));
      if (dbl) setTimeout(edit, 0);
      else if (fresh) guardBar(() => { const n = dflow().nodes.find(x => x.id === a.id); if (n && !["start", "end", "connector"].includes(n.type)) edit(); });
      return;
    }
    D.sel = null; D.link = null; D.selEdge = a.kind === "edge" ? a.edge : null; drawState();
  };
  canvas.addEventListener("pointerup", ev => up(ev, true));
  canvas.addEventListener("pointercancel", ev => up(ev, false));
  canvas.addEventListener("wheel", ev => { ev.preventDefault(); const r = canvas.getBoundingClientRect(); drawZoom(Math.exp(-Math.max(-100, Math.min(100, ev.deltaY)) * .0018), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
  const on = (id, fn) => { $(id).onclick = fn; };
  on("#d-runbtn", startDrawRun); on("#d-close", closeDraw); on("#d-pick", exerciseMenu); on("#d-check", checkDrawing); on("#d-hint", drawHint);
  on("#d-more", () => { const m = $("#d-menu"); m.hidden = !m.hidden; $("#d-more").setAttribute("aria-expanded", String(!m.hidden)); });
  document.addEventListener("click", e => { if (!e.target.closest("#d-more")) { $("#d-menu").hidden = true; $("#d-more").setAttribute("aria-expanded", "false"); } }); on("#d-undo", dundo); on("#d-del", ddelete);
  on("#d-edit", () => { const n = dflow().nodes.find(x => x.id === D.sel); if (n) editDrawNode(n); });
  on("#d-fit", drawFit);
  paletteDrag();
  on("#d-names", () => { D.names = !D.names; drawPalette(); drawState(); });
  on("#d-clear", () => openModal("پاک‌کردن", "<p>همه‌ی شکل‌های این فلوچارت پاک شود؟</p>", [{ label: "پاک کن", primary: true, fn: () => { closeModal(); dchange(() => { dflow().nodes = []; dflow().edges = []; D.sel = D.selEdge = D.link = null; }); drawFit(); } }, { label: "انصراف", fn: closeModal }]));
}
