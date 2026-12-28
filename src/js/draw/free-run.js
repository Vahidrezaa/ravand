/* ---------- رسمِ آزاد: کنترلِ سه‌حالته (خطا / هشدار / خاموش) و ساختِ گرافِ قابل‌اجرا ---------- */
function reachDom(f, startId) { // شکل‌های در دسترس از start و «چیره‌ها»ی هرکدام
  const seen = [startId], set = new Set(seen);
  for (let i = 0; i < seen.length; i++) for (const e of f.edges) if (e.from === seen[i] && !set.has(e.to)) { set.add(e.to); seen.push(e.to); }
  const dom = new Map(seen.map(id => [id, id === startId ? new Set([id]) : new Set(seen)]));
  for (let ch = true; ch;) {
    ch = false;
    for (const id of seen) if (id !== startId) {
      const ps = f.edges.filter(e => e.to === id && set.has(e.from)).map(e => e.from), nd = new Set();
      if (ps.length) for (const x of dom.get(ps[0])) if (ps.every(p => dom.get(p).has(x))) nd.add(x);
      nd.add(id);
      if (nd.size !== dom.get(id).size) { dom.set(id, nd); ch = true; }
    }
  }
  return { order: seen, set, dom };
}
/* برای تحلیلِ ساختاری: هر جا دو شاخه‌ی یک شرط مستقیم به یک شکل رسیده‌اند، دایره‌ی اتصالِ فرضی گذاشته می‌شود */
function withJoins(f) {
  const start = f.nodes.find(n => n.type === "start");
  const nodes = f.nodes.slice(), edges = f.edges.map(e => ({ ...e }));
  const { dom } = reachDom(f, start.id);
  const decisions = f.nodes.filter(n => n.type === "decision" && dom.has(n.id)).sort((a, b) => dom.get(b.id).size - dom.get(a.id).size);
  let k = 0;
  for (const m of f.nodes) {
    if (m.type === "connector" || m.type === "start" || !dom.has(m.id)) continue;
    for (const isBack of [false, true]) {
      let group = edges.filter(e => e.to === m.id && dom.has(e.from) && dom.get(e.from).has(m.id) === isBack);
      for (const d of decisions) {
        if (group.length < 2) break;
        const two = group.filter(e => dom.get(e.from).has(d.id));
        if (two.length !== 2) continue;
        const v = { id: "~j" + (++k), type: "connector", text: "", x: 0, y: 0 };
        nodes.push(v); dom.set(v.id, new Set([...dom.get(d.id), v.id]));
        const next = { from: v.id, port: "next", to: m.id, in: two[0].in };
        two.forEach(e => { e.to = v.id; e.in = "top"; });
        edges.push(next);
        group = group.filter(e => !two.includes(e)).concat(next);
      }
    }
  }
  return { ...f, nodes, edges };
}
function analyzeDrawing(rules) {
  const issues = [], names = new Set(D.flows.slice(1).map(f => f.name));
  const add = (level, flow, node, msg, core) => {
    if (level === "off") return;
    issues.push({ level, core: !!core, flow, node: node && node.id, msg: (flow ? D.flows[flow].name + ": " : "") + msg });
  };
  const run = [], chk = [];
  D.flows.forEach((f, fi) => {
    const byId = new Map(f.nodes.map(n => [n.id, n]));
    const core = (msg, n) => add("error", fi, n, msg, true);
    let params = [];
    try { params = parseParamList(f.params); } catch (e) { core(e.message); }
    const head = { ...(fi ? parseRet(f.ret) : { ret: null, retArr: false }), name: fi ? f.name : "main", params };
    const starts = f.nodes.filter(n => n.type === "start"), term = fi ? "return" : "end", terms = f.nodes.filter(n => n.type === term);
    if (starts.length !== 1) { core("فلوچارت باید دقیقاً یک شکل start داشته باشد.", starts[1]); return; }
    if (!terms.length) core(`فلوچارت شکل ${term} ندارد.`);
    if (terms.length > 1) add(rules.singleEnd, fi, terms[1], `بیش از یک شکل ${term} کشیده شده است.`);
    const { order, set, dom } = reachDom(f, starts[0].id);
    const g = { start: starts[0].id, nodes: new Map() }, stmts = [];
    const listed = order.map(id => byId.get(id)).concat(f.nodes.filter(n => !set.has(n.id)));
    for (const n of listed) {
      const live = set.has(n.id), ins = f.edges.filter(e => e.to === n.id);
      if (!live) add(rules.unreachable, fi, n, "این شکل در هیچ مسیری از start قرار ندارد.");
      else for (const p of outPorts(n, geom(n, f))) if (!p.side && !f.edges.some(e => e.from === n.id && e.port === p.port))
        core(p.port === "next" ? "از این شکل هیچ فلشی خارج نشده است." : `خروجی ${condLabel(p.port === "true")} وصل نشده است.`, n);
      if (n.type !== "connector" && n.type !== "start") {
        const back = ins.filter(e => dom.has(e.from) && dom.get(e.from).has(n.id)).length;
        if (isLoop(n) ? ins.length - back > 1 || back > 1 : ins.length > 1)
          add(rules.merge, fi, n, "چند فلش مستقیم به یک شکل وارد شده‌اند (بدون دایره‌ی اتصال).");
      }
      let s = null;
      if (n.type === "connector") s = { k: "nop" };
      else if (n.type === "end") s = { k: "end" };
      else if (n.type !== "start") {
        try { s = contentStmt(n, names); }
        catch (e) {
          try { s = contentStmt(n, names, true); add(rules.callShape, fi, n, e.message); }
          catch (e2) { if (live) core(e2.message, n); else add("warning", fi, n, e2.message); }
        }
        if (s && n.type === "return" && f.ret && f.ret !== "void" && !s.value) core("این تابع باید مقدار برگرداند؛ مثلاً return(s).", n);
      }
      if (s && !s.k) s = { k: n.type === "for" ? "for" : "if", ...s };
      if (s && isJump(s)) core("در رسم دستی شکل " + s.k + " لازم نیست؛ فلش را مستقیم به مقصدش بکش.", n);
      if (s) s._node = n.id;
      const node = { id: n.id, type: n.type, s };
      for (const e of f.edges) if (e.from === n.id && set.has(e.to)) {
        const edge = { to: e.to, back: e.in === "back", loop: !!(dom.get(n.id) && dom.get(n.id).has(e.to)) };
        node[e.port === "next" ? "next" : e.port === "true" ? "t" : "f"] = edge;
      }
      g.nodes.set(n.id, node);
      if (live && s && n.type !== "start") stmts.push({ n, s });
    }
    // تعریف متغیر بعد از دستورهای دیگر (روی مسیرِ فلش‌ها)
    const after = new Set(), queue = order.filter(id => !["start", "connector", "declare"].includes(byId.get(id).type));
    for (let i = 0; i < queue.length; i++) for (const e of f.edges) if (e.from === queue[i] && !after.has(e.to)) { after.add(e.to); queue.push(e.to); }
    const late = order.map(id => byId.get(id)).find(n => n.type === "declare" && after.has(n.id));
    if (late) add(rules.declFirst, fi, late, "تعریف متغیر باید بلافاصله بعد از start باشد.");
    const decls = stmts.filter(x => x.n.type === "declare").map(x => x.s);
    const rest = stmts.filter(x => !["declare", "connector", "end"].includes(x.n.type)).map(({ n, s }) =>
      n.type === "decision" || n.type === "while" ? { k: "if", cond: s.cond, then: [], else: null, _node: s._node }
        : n.type === "for" ? { k: "for", init: s.init, cond: s.cond, step: s.step, body: [], _node: s._node } : s);
    chk.push({ ...head, body: decls.concat(rest) });
    run.push({ ...head, body: [], graph: g });
  });
  const pack = list => ({ funcs: list.slice(1), main: list[0] });
  if (!issues.some(x => x.core)) for (const err of staticCheck(pack(chk), { free: true, rules })) {
    const fi = Math.max(0, D.flows.findIndex((f, i) => (i ? f.name : "main") === err.flow));
    issues.push({ level: err.level, core: err.level === "error", flow: fi, node: err.stmt && err.stmt._node, msg: err.msg });
  }
  const broken = issues.some(x => x.core);
  let structured = null;
  if (!broken) {
    try {
      const bodies = D.flows.map((f, i) => buildFlow(withJoins(f), i, names, CONV.id === "free"));
      const prog = { funcs: D.flows.slice(1).map((f, i) => ({ ...parseRet(f.ret), name: f.name, params: parseParamList(f.params), body: bodies[i + 1] })), main: { body: bodies[0] } };
      const err = staticCheck(prog, { rules }).find(x => x.level === "error");
      if (err) throw new DrawError(err.msg, Math.max(0, D.flows.findIndex((f, i) => (i ? f.name : "main") === err.flow)), err.stmt && err.stmt._node);
      structured = prog;
    } catch (e) {
      if (!(e instanceof DrawError)) throw e;
      // اگر علتش همان «بیش از یک end» باشد که گفته شده، دوباره تکرار نمی‌شود
      if (rules.structured !== "off" && !(D.flows.some((f, i) => f.nodes.filter(n => n.type === (i ? "return" : "end")).length > 1) && rules.singleEnd !== "off")) issues.push({ level: rules.structured, core: false, flow: e.flow || 0, node: e.node && e.node[0] === "~" ? null : e.node, msg: e.message });
    }
  }
  return { issues, broken, prog: broken ? null : pack(run), structured };
}
function issueList(issues) {
  const row = (x, i) => `<li class="d-issue ${x.level === "error" ? "err" : "warn"}"><button type="button" data-issue="${i}"><b>${x.level === "error" ? "خطا" : "هشدار"}:</b> ${esc(x.msg)}</button></li>`;
  return `<ul class="d-issues">${issues.map(row).join("")}</ul>`;
}
function wireIssues(issues) {
  $$("[data-issue]").forEach(b => b.onclick = () => {
    const x = issues[+b.dataset.issue];
    D.cur = x.flow || 0; D.bad = x.node || null; drawAll(); if (x.node) drawReveal(x.node);
  });
}
function drawReveal(id) { // اگر شکل بیرون از دید است، بوم جابه‌جا می‌شود
  const f = dflow(), n = f.nodes.find(x => x.id === id);
  if (!n) return;
  const r = $("#d-canvas").getBoundingClientRect(), g = geom(n, f), panel = $("#d-runp").offsetHeight;
  const box = $("#d-result"), top = box.classList.contains("open") ? box.offsetHeight + 16 : 0; // زیر کادرِ نتیجه پنهان نماند
  const h = r.height - panel, x = D.panX + n.x * D.zoom, y = D.panY + (n.y + g.h / 2) * D.zoom;
  if (x < 60 || x > r.width - 60) D.panX += r.width / 2 - x;
  if (y < top + 30 || y > h - 40) D.panY += (top + h) / 2 - y;
  drawView();
}
/* «بررسی» در رسم آزاد با قراردادهای غیر از «درس» */
function checkByRules() {
  const a = analyzeDrawing(CONV.rules);
  D.attempts++; saveDraw();
  const errors = a.issues.filter(x => x.level === "error"), list = errors.concat(a.issues.filter(x => x.level !== "error"));
  if (list.length) { D.cur = list[0].flow || 0; D.bad = list[0].node || null; }
  drawAll(); if (D.bad) drawReveal(D.bad);
  const actions = a.broken ? "" : `<div class="d-actions"><button class="btn sm primary" id="d-go">▶ اجرا روی همین رسم</button>${a.structured ? `<button class="btn sm" id="d-run">بازکردن به‌صورت برنامه (کد و ردیابی)</button>` : ""}</div>`;
  showResult((errors.length ? "<b>ایرادها:</b>" : list.length ? "<b>قابل‌قبول است، با این هشدارها:</b>" : `<b>✓ رسم با قرارداد «${esc(CONV.name)}» سازگار است.</b>`) + (list.length ? issueList(list) : "") + actions, !errors.length);
  wireIssues(list); if (D.bad) drawReveal(D.bad);
  const go = $("#d-go"); if (go) go.onclick = startDrawRun;
  const open = $("#d-run"); if (open) open.onclick = () => { closeDraw(); openInTab("رسم من", parseProgram(serializeProgram(a.structured)), []); };
}

/* ---------- اجرا و ردیابی مستقیم روی رسم ---------- */
const RUN_ROWS = 500;
function startDrawRun() {
  stopDrawRun();
  let a;
  try { a = analyzeDrawing(D.ex ? CONV_COURSE.rules : CONV.rules); } catch (e) { return toast(e.message, "err"); }
  if (a.broken) { // فقط ایرادهایی که جلوی اجرا را می‌گیرند
    const list = a.issues.filter(x => x.core);
    D.cur = list[0].flow || 0; D.bad = list[0].node || null; drawAll(); if (D.bad) drawReveal(D.bad);
    showResult("<b>هنوز قابل اجرا نیست:</b>" + issueList(list)); wireIssues(list); if (D.bad) drawReveal(D.bad); return;
  }
  D.sel = D.selEdge = D.link = D.place = D.bad = null; showResult("");
  hideHint(); D.run = { prog: a.prog, inputs: [] };
  $("#draw").classList.add("running");
  resetDrawRun(); drawFit();
}
function resetDrawRun() {
  const R = D.run;
  clearInterval(R.timer);
  Object.assign(R, { gen: runProgram(R.prog, { maxSteps: 100000 }), send: undefined, wait: null, done: false, error: "", timer: null, inputs: [],
    stack: [], rows: [], rowOf: new Map(), count: 0, out: [""], fresh: true, warn: "" });
  D.hi = null; D.cur = 0;
  drawAll(); renderDrawRun();
}
function stopDrawRun() {
  if (!D || !D.run) return;
  clearInterval(D.run.timer); D.run = null; D.hi = null;
  $("#draw").classList.remove("running"); $("#d-runp").innerHTML = "";
  drawAll();
}
/* تا شکلِ بعدی (یا ورودی / پایان) جلو می‌رود */
function advanceDrawRun() {
  const R = D.run;
  if (R.done || R.wait) return false;
  for (;;) {
    let step;
    try { step = R.gen.next(R.send); }
    catch (e) {
      R.done = true; R.error = e.message;
      if (e.stmt && e.stmt._node) R.hi = { flow: e.flow || "main", node: e.stmt._node };
      return false;
    }
    R.send = undefined;
    if (step.done) { R.done = true; return false; }
    const ev = step.value, row = ev.frame && R.rowOf.get(ev.frame.id);
    if (ev.ev === "node") {
      if (ev.stmt.k === "nop") { if (++R.count > 100000) { R.done = true; R.error = "دورِ بی‌پایان بین دایره‌های اتصال."; return false; } continue; }
      const fr = ev.frame, id = ev.stmt._node, f = D.flows.find((x, i) => (i ? x.name : "main") === fr.fn), n = f && f.nodes.find(x => x.id === id);
      const part = ev.part, text = n ? (part ? (n.text || "").split(";")[{ init: 0, cond: 1, step: 2 }[part]].trim() : nodeText(n, f)) : "";
      const r = { no: ++R.count, fn: fr.fn, text, changes: [], out: [], cond: null };
      R.rows.push(r); if (R.rows.length > RUN_ROWS) R.rows.shift();
      R.rowOf.set(fr.id, r);
      R.hi = { flow: fr.fn, node: id };
      return true;
    }
    if (ev.ev === "call") R.stack.push(ev.frame);
    else if (ev.ev === "ret") R.stack.pop();
    else if (ev.ev === "assign" || ev.ev === "decl") { if (row) row.changes.push(`${ev.name} = ${ev.val}`); }
    else if (ev.ev === "cond") { if (row) row.cond = ev.result; }
    else if (ev.ev === "output") { R.out[R.out.length - 1] += (R.out[R.out.length - 1] ? " " : "") + ev.text; if (row) row.out.push(ev.text); }
    else if (ev.ev === "newline") R.out.push("");
    else if (ev.ev === "warn") R.warn = ev.msg;
    else if (ev.ev === "input" || ev.ev === "ask") {
      if (ev.ev === "input" && R.inputs.length) { R.send = R.inputs.shift(); continue; }
      R.wait = ev; return false;
    }
  }
}
function showDrawRun() {
  const R = D.run;
  if (R.done || R.wait) { clearInterval(R.timer); R.timer = null; }
  if (R.hi) {
    const i = R.hi.flow === "main" ? 0 : D.flows.findIndex(f => f.name === R.hi.flow);
    if (i >= 0) D.cur = i;
    D.hi = R.hi.node;
  }
  if (R.done && !R.error) D.hi = null;
  drawAll(); renderDrawRun(); if (D.hi) drawReveal(D.hi);
}
function stepDrawRun() { advanceDrawRun(); showDrawRun(); }
function autoDrawRun() {
  const R = D.run;
  if (R.timer) { clearInterval(R.timer); R.timer = null; return renderDrawRun(); }
  R.timer = setInterval(() => { if (!drawOpen() || !D.run) return clearInterval(R.timer); stepDrawRun(); }, 550);
  stepDrawRun();
}
function finishDrawRun() { const R = D.run; clearInterval(R.timer); R.timer = null; while (advanceDrawRun()); showDrawRun(); }
function answerDrawRun(value) {
  const R = D.run;
  if (R.wait.ev === "input") {
    const parts = String(value).trim().split(/[\s,،]+/).map(faDigits).filter(Boolean);
    if (!parts.length || parts.some(x => !Number.isFinite(Number(x)))) return toast("عدد وارد کن (چند عدد را با فاصله جدا کن).", "err");
    R.send = parts.shift(); R.inputs = parts;
  } else R.send = value;
  R.wait = null;
  stepDrawRun();
}
function renderDrawRun() {
  const R = D.run, box = $("#d-runp");
  const tableOpen = !!box.querySelector("details[open]");
  const vars = R.stack.length ? R.stack[R.stack.length - 1] : null;
  const varRows = vars ? [...vars.vars].map(([k, s]) => {
    const val = s.cells ? "[" + s.cells.slice(0, 30).map(c => c ? fmtVal(c) : "؟").join(", ") + (s.cells.length > 30 ? ", …" : "") + "]" : s.val ? fmtVal(s.val) : "؟";
    return `<tr><td>${esc(k)}</td><td>${esc(val)}</td></tr>`;
  }).join("") : "";
  const status = R.error ? `<span class="d-bad">خطا: ${esc(R.error)}</span>` : R.done ? "اجرا تمام شد." : R.wait ? "منتظر پاسخ تو…" : R.count ? `گام ${faNum(R.count)} — شکلِ رنگی اجرا می‌شود.` : "آماده‌ی اجرا.";
  const ask = !R.wait ? "" : R.wait.ev === "input"
    ? `<form class="d-ask" id="dr-form"><label>ورودی <code dir="ltr">${esc(R.wait.name)}</code></label><input id="dr-in" inputmode="text" autocomplete="off" dir="ltr"><button class="btn sm primary">ثبت</button></form>`
    : `<div class="d-ask"><span>${esc(R.wait.text)}</span><button class="btn sm" data-ans="T">${esc(CONV.labels.t)}</button><button class="btn sm" data-ans="F">${esc(CONV.labels.f)}</button></div>`;
  const rows = R.rows.map(r => `<tr><td>${faNum(r.no)}</td><td dir="ltr">${r.fn !== "main" ? `<small>${esc(r.fn)}: </small>` : ""}${esc(r.text)}${r.cond == null ? "" : ` <b class="${r.cond ? "d-t" : "d-f"}">→ ${esc(condLabel(r.cond))}</b>`}</td><td dir="ltr">${esc(r.changes.join(", "))}</td><td dir="ltr">${esc(r.out.join(" "))}</td></tr>`).join("");
  box.innerHTML = `<div class="d-runbar">
      <button class="btn sm primary" id="dr-step" ${R.done || R.wait ? "disabled" : ""}>گام بعد</button>
      <button class="btn sm" id="dr-auto" ${R.done || R.wait ? "disabled" : ""}>${R.timer ? "⏸ توقف" : "▶ خودکار"}</button>
      <button class="btn sm" id="dr-end" ${R.done || R.wait ? "disabled" : ""}>تا آخر</button>
      <button class="btn sm" id="dr-reset">از نو</button>
      <button class="btn sm ghost" id="dr-close">✕ بستن</button>
    </div>
    <div class="d-status">${status}${R.warn ? `<br><small>${esc(R.warn)}</small>` : ""}</div>${ask}
    <div class="d-io">
      <div><h4>متغیرها${vars && vars.fn !== "main" ? ` (${esc(vars.fn)})` : ""}</h4>${varRows ? `<table dir="ltr">${varRows}</table>` : `<div class="hint">—</div>`}</div>
      <div><h4>خروجی</h4><pre dir="auto">${esc(R.out.join("\n")) || " "}</pre></div>
    </div>
    <details ${tableOpen ? "open" : ""}><summary>جدول گام‌ها (${faNum(R.count)})</summary><div class="d-tbl"><table><tr><th>#</th><th>شکل</th><th>تغییر</th><th>خروجی</th></tr>${rows}</table></div></details>`;
  $("#dr-step").onclick = stepDrawRun; $("#dr-auto").onclick = autoDrawRun; $("#dr-end").onclick = finishDrawRun;
  $("#dr-reset").onclick = resetDrawRun; $("#dr-close").onclick = stopDrawRun;
  const form = $("#dr-form");
  if (form) { form.onsubmit = e => { e.preventDefault(); answerDrawRun($("#dr-in").value); }; $("#dr-in").focus(); }
  $$("#d-runp [data-ans]").forEach(b => b.onclick = () => answerDrawRun(b.dataset.ans));
}
function showResult(html, good) {
  if (html) hideHint();
  const box = $("#d-result");
  box.className = html ? "open " + (good ? "good" : "bad") : "";
  box.innerHTML = html ? `<button class="btn sm ghost" id="d-result-x" aria-label="بستن">✕</button><div>${html}</div>` : "";
  if (html) $("#d-result-x").onclick = () => showResult("");
}
function checkDrawing() {
  stopDrawRun();
  D.bad = D.link = D.place = null;
  if (!D.ex && CONV.id !== "course") return checkByRules(); // تمرین‌ها همیشه با قرارداد درس داوری می‌شوند
  let prog;
  try { prog = buildDrawing(); }
  catch (e) {
    D.attempts++; saveDraw();
    if (e.flow != null) D.cur = e.flow;
    D.bad = e.node || null; drawAll();
    const bn = D.bad && dflow().nodes.find(x => x.id === D.bad);
    const who = bn && bn.type !== "start" && bn.type !== "end" ? `«${esc(DNAME[bn.type])}${bn.text ? ` <bdi dir="ltr">${esc(bn.text)}</bdi>` : ""}»: ` : "";
    showResult(`<b>قرارداد رعایت نشده:</b> ${who}${esc(e.message)}`); if (D.bad) drawReveal(D.bad); return;
  }
  drawAll(); D.attempts++; saveDraw();
  const open = `<div><button class="btn sm" id="d-run">باز کردن رسم من در ویرایشگر</button></div>`;
  const wire = () => { const b = $("#d-run"); if (b) b.onclick = () => { closeDraw(); openInTab(D.ex ? D.ex.id + " (رسم من)" : "رسم من", parseProgram(serializeProgram(prog)), D.ex ? fixedTests(D.ex)[0].inputs : []); }; };
  if (!D.ex) { showResult("✓ رسم تو با قراردادها سازگار است." + open, true); return wire(); }
  if (parseProgram(D.ex.fx.code).funcs.length && !prog.funcs.length) return showResult("این تمرین باید با زیرفلوچارت حل شود.");
  const tests = exerciseTests(D.ex);
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    let got, error;
    try { got = runToEnd(parseProgram(serializeProgram(prog)), { inputs: t.inputs, answers: t.answers, maxSteps: 500000, dec: 6 }); } catch (e) { error = e.message; }
    if (error || normOut(got) !== normOut(t.expected)) {
      const pre = s => `<pre dir="ltr">${esc(s.length > 300 ? s.slice(0, 300) + " …" : s) || "(هیچ)"}</pre>`;
      const inp = (t.inputs.length ? `ورودی: <code dir="ltr">${esc(t.inputs.join(" "))}</code>` : `پاسخ‌ها: <code dir="ltr">${t.answers.join(" ") || "—"}</code>`) + (t.answers.length && t.inputs.length ? `<br>پاسخ‌ها: <code dir="ltr">${esc(t.answers.join(" "))}</code>` : "");
      showResult(`<b>شکل‌ها درست وصل شده‌اند، ولی جواب درست نیست</b> (${faNum(i)} از ${faNum(tests.length)} آزمون قبول شد).<br>${inp}<br>خروجی مورد انتظار:${pre(t.expected)}${error ? `خطا: ${esc(error)}` : "خروجی رسم تو:" + pre(got)}<div class="hint">این ورودی را روی کاغذ دنبال کن و ببین از کجا مسیر اشتباه می‌شود.</div>` + open);
      return wire();
    }
  }
  const solved = solvedSet(); solved.add(D.id); store.set("fc.draw.solved", [...solved]);
  showResult(`<b>آفرین! هر ${faNum(tests.length)} آزمون درست است.</b> (تلاش: ${faNum(D.attempts)}، راهنمایی: ${faNum(D.hints)})` + (usesPower(prog) ? POWER_NOTE : "") + open, true);
  wire();
}
