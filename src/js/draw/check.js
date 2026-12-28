/* ---------- checking: drawing → program ---------- */
class DrawError extends Error { constructor(msg, flow, node) { super(msg); this.flow = flow; this.node = node; } }
function contentStmt(n, names, asRow) {
  const text = (n.text || "").trim();
  const one = code => {
    const body = parseProgram("main {\n" + code + "\n}").main.body;
    if (body.length !== 1) throw new Error("در هر شکل فقط یک دستور بنویس.");
    return body[0];
  };
  if (!text && n.type !== "return") throw new Error("متن شکل خالی است.");
  const starts = w => new RegExp("^" + w + "\\b").test(text);
  if (n.type !== "input" && /^input\s*\(/.test(text)) throw new Error("دستور ورودی شکل مخصوص خودش را دارد؛ شکل دیگری انتخاب کرده‌ای.");
  if (n.type !== "output" && (/^output\s*\(/.test(text) || text === "newline")) throw new Error("دستور خروجی شکل مخصوص خودش را دارد؛ شکل دیگری انتخاب کرده‌ای.");
  if (n.type !== "declare" && (starts("int") || starts("real"))) throw new Error("تعریف متغیر شکل مخصوص خودش را دارد.");
  const strip = w => { const m = text.match(new RegExp("^" + w + "\\s*\\(([\\s\\S]*)\\)$")); return m ? m[1] : text; };
  // چند دستور در یک شکلِ کشیده‌شده: سطرها با ؛ جدا می‌شوند و باید با خانواده‌ی خود شکل هم‌نوع باشند
  {
    const parts = splitTopLevel(text, ";").map(x => x.trim()).filter(Boolean);
    if (parts.length > 1 && n.type !== "for") { // «;» در حلقه‌ی for جداکننده‌ی سه بخش است، نه چند دستور
      // سطرها به‌صورت جداگانه چک نمی‌شوند؛ نوعِ کلِ شکل چنددستوری در انتها کنترل می‌شود
      const rows = parts.map(p => contentStmt({ ...n, text: p }, names, true));
      const fams = { declare: ["decl"], input: ["input"], output: ["output"], process: ["assign", "callstmt"], call: ["assign", "callstmt"] };
      const fam = fams[n.type];
      if (!fam || !rows.every(s => fam.includes(s.k))) throw new Error("سطرهای یک شکل (جدا با ؛) باید هم‌نوع با خود شکل باشند.");
      const m = { k: "multi", sub: n.type === "declare" ? "decl" : n.type === "input" ? "input" : n.type === "output" ? "output" : "assign", body: rows };
      const t = stmtType(m, names);
      if (n.type === "call" && t !== "call") throw new Error("اینجا زیرفلوچارتی فراخوانی نشده؛ برای محاسبه از مستطیل ساده استفاده کن.");
      if (n.type === "process" && t === "call") throw new Error("دستوری که تابع صدا می‌زند باید در شکل فراخوانی (مستطیل با دو خط کناری) باشد.");
      return m;
    }
  }
  if (n.type === "declare") return one("decl " + text);
  if (n.type === "input") { const a = strip("input"); splitTopLevel(a, ",").forEach(x => inputTarget(x.trim())); return one(`input(${a})`); }
  if (n.type === "output") {
    if (text === "newline") return one("newline");
    const s = one(`output(${strip("output")})`); s.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) parseExpr(a); }); return s;
  }
  if (n.type === "return") { const rv = unwrapRet(text.replace(/^return\b/, "")); return { k: "return", value: rv ? parseExpr(rv) : null }; }
  if (n.type === "decision" || n.type === "while") return { cond: parseCondOrConcept(text, 0) };
  if (n.type === "for") {
    const p = text.split(";").map(x => x.trim());
    if (p.length !== 3 || p.some(x => !x)) throw new Error("هر سه بخش حلقه for را پر کن.");
    const s = one(`for (${p.join("; ")}) {\n}`); return { init: s.init, cond: s.cond, step: s.step };
  }
  if (n.type === "process" && /^".*"$/.test(text)) return { k: "conceptual", text: text.slice(1, -1) };
  const e = parseExpr(text.replace(/^call\s+/, "")), s = e.k === "assign" ? { k: "assign", expr: e } : e.k === "call" ? { k: "callstmt", call: e } : null;
  if (!s) throw new Error(n.type === "call" ? "مثل f(a) یا x = f(a) بنویس." : "در مستطیل پردازش باید انتساب بنویسی (مثل s = s + i).");
  const type = stmtType(s, names);
  if (!asRow) { // برای سطرهای شکل چنددستوری، نوعِ کل شکل بالاتر کنترل شده است
    if (n.type === "call" && type !== "call") throw new Error("اینجا زیرفلوچارتی فراخوانی نشده؛ برای محاسبه از مستطیل ساده استفاده کن.");
    if (n.type === "process" && type === "call") throw new Error("دستوری که تابع صدا می‌زند باید در شکل فراخوانی (مستطیل با دو خط کناری) باشد.");
  }
  return s;
}
/* در سبک قدیمی for و while یک شکل دارند. اگر دقیقاً الگوی شمارنده باشد (i = …؛ شرط روی i؛ آخرِ بدنه i = i ± c
   و i جای دیگری از بدنه عوض نشود)، for ساخته می‌شود. اجرای هر دو یکی است. */
function countingFor(list, loop) {
  const rows = s => !s ? [] : s.k === "multi" && s.sub === "assign" ? s.body : [s];
  const simple = s => s && s.k === "assign" && s.expr.target.k === "var";
  const before = rows(list[list.length - 1]), tail = rows(loop.body[loop.body.length - 1]);
  const init = before[before.length - 1], step = tail[tail.length - 1];
  if (!simple(init) || !simple(step) || init.expr.op !== "=" || loop.cond.k !== "expr") return loop;
  const v = init.expr.target.name, e = step.expr;
  if (e.target.name !== v) return loop;
  let by = null;
  if (e.op === "+=" || e.op === "-=") by = e.value;
  else if (e.op === "=" && e.value.k === "bin" && (e.value.op === "+" || e.value.op === "-") && e.value.a.k === "var" && e.value.a.name === v) by = e.value.b;
  if (!by || (by.k !== "num" && by.k !== "var")) return loop;
  const uses = (x, name) => !!x && typeof x === "object" && ((x.k === "var" && x.name === name) || Object.values(x).some(y => uses(y, name)));
  // فقط یک مقایسه‌ی ساده روی شمارنده؛ شرطِ مرکب (مثل حلقه‌ی جست‌وجو) همان while می‌ماند
  const c = loop.cond.e, isV = x => x.k === "var" && x.name === v;
  if (c.k !== "bin" || !["<", "<=", ">", ">=", "!="].includes(c.op) || !(isV(c.a) || isV(c.b))) return loop;
  const body = loop.body.slice(0, -1).concat(tail.length > 1 ? [tail.length > 2 ? { ...loop.body[loop.body.length - 1], body: tail.slice(0, -1) } : { ...tail[0], _node: loop.body[loop.body.length - 1]._node }] : []);
  if (!body.length) return loop;
  let touched = false;
  const watch = new Set([v, by.k === "var" ? by.name : v]);
  walkStmts(body, s => {
    if (s.k === "assign" && watch.has(s.expr.target.name)) touched = true;
    if (s.k === "for" && (watch.has(s.init.target.name) || watch.has(s.step.target.name))) touched = true;
    if (s.k === "input" && s.args.some(a => watch.has(inputTarget(a).name))) touched = true;
  });
  if (touched) return loop;
  const made = parseProgram(`main {\nfor (${stmtText(init)}; ${condText(loop.cond)}; ${stmtText(step)}) {\n}\n}`).main.body[0];
  const prev = list.pop();
  if (before.length > 1) list.push(before.length > 2 ? { ...prev, body: before.slice(0, -1) } : { ...before[0], _node: prev._node });
  return { k: "for", init: made.init, cond: made.cond, step: made.step, body, _node: loop._node };
}
/* تمرین‌ها همیشه با قواعد درس داوری می‌شوند */
const drawRules = () => D && D.ex ? CONV_COURSE.rules : CONV.rules;
function buildFlow(f, fi, names, anyLoop) {
  const byId = new Map(f.nodes.map(n => [n.id, n]));
  const fail = (msg, n) => { throw new DrawError((fi ? f.name + ": " : "") + msg, fi, n && n.id); };
  const starts = f.nodes.filter(n => n.type === "start"), terms = f.nodes.filter(n => n.type === (fi ? "return" : "end"));
  if (starts.length !== 1) fail("فلوچارت باید دقیقاً یک شکل start داشته باشد.", starts[1]);
  if (terms.length !== 1) fail(fi ? "هر زیرفلوچارت دقیقاً یک return در انتها دارد." : "فلوچارت باید دقیقاً یک شکل end داشته باشد.", terms[1]);
  const out = (n, port) => f.edges.find(e => e.from === n.id && e.port === port);
  for (const n of f.nodes) {
    const ins = f.edges.filter(e => e.to === n.id), top = ins.filter(e => e.in !== "back"), back = ins.filter(e => e.in === "back");
    if (n.type === "connector") {
      if (ins.length < 2) fail("به دایره‌ی اتصال باید دو فلش وارد شود.", n);
      if (ins.length > 2) fail("هر if دایره‌ی اتصال خودش را دارد؛ سه فلش به یک دایره وارد نکن.", n);
    } else if (n.type !== "start") {
      if (top.length === 0) fail("به این شکل از بالا هیچ فلشی وارد نشده است.", n);
      if (top.length > 1) fail("دو فلش مستقیم به یک شکل وارد شده‌اند؛ اول آن‌ها را با یک دایره‌ی اتصال توخالی یکی کن.", n);
      if (isLoop(n) && back.length === 0) fail("حلقه برگشت ندارد؛ انتهای بدنه باید از سمت چپ به آن برگردد.", n);
      if (back.length > 1) fail("فقط یک فلشِ برگشت به حلقه وارد می‌شود؛ مسیرها را قبلش با دایره‌ی اتصال یکی کن.", n);
    }
    for (const p of outPorts(n, geom(n, f))) if (!out(n, p.port))
      fail(p.port === "next" ? "از این شکل هیچ فلشی خارج نشده است." : `خروجی ${condLabel(p.port === "true")} وصل نشده است.`, n);
  }
  /* حلقه‌ی قدیمی: دایره‌ای که یکی از فلش‌های ورودی‌اش از شکلی می‌آید که خودِ آن دایره بر آن «چیره» است (برگشت) */
  const dom = new Map(), startId = starts[0].id, allIds = new Set(f.nodes.map(n => n.id));
  f.nodes.forEach(n => dom.set(n.id, n.id === startId ? new Set([n.id]) : new Set(allIds)));
  for (let ch = true; ch;) {
    ch = false;
    for (const n of f.nodes) if (n.id !== startId) {
      const ps = f.edges.filter(e => e.to === n.id && dom.has(e.from)).map(e => e.from), nd = new Set();
      if (ps.length) for (const x of dom.get(ps[0])) if (ps.every(p => dom.get(p).has(x))) nd.add(x);
      nd.add(n.id);
      if (nd.size !== dom.get(n.id).size) { dom.set(n.id, nd); ch = true; }
    }
  }
  const isBack = e => byId.get(e.to).type === "connector" && dom.get(e.from).has(e.to);
  const visited = new Set([startId]);
  const parsed = n => { let r; try { r = contentStmt(n, names); } catch (e) { fail(e.message, n); }
    if (r && isJump(r)) fail("در رسم دستی شکل " + r.k + " لازم نیست؛ فلش را مستقیم به مقصدش بکش.", n); return r; };
  /* follows arrows until end/return, a connector, or the return arrow of `loop` */
  function seq(edge, loop) {
    const list = [];
    for (;;) {
      const n = byId.get(edge.to);
      if (loop && loop.bottom === n) return { list, stop: "do" }; // رسیدن به شرطِ پایینِ do-while
      if (edge.in === "back") {
        if (n === loop) return { list, stop: "back" };
        fail("فلشِ برگشت به حلقه‌ی اشتباهی وصل شده؛ حلقه‌های تو در تو را از داخل به بیرون ببند.", n);
      }
      if (n.type === "connector" && f.edges.some(isBack_ => isBack_.to === n.id && isBack(isBack_))) { // سر حلقه‌ی قدیمی
        if (isBack(edge)) {
          if (n === loop) return { list, stop: "back" };
          fail("فلشِ برگشت به دایره‌ی حلقه‌ی اشتباهی وصل شده؛ حلقه‌های تو در تو را از داخل به بیرون ببند.", n);
        }
        /* do-while: خروجیِ True یک لوزیِ پایین مستقیماً به همین دایره برمی‌گردد */
        const back = f.edges.find(e => e.to === n.id && e.port === "true" && isBack(e) && byId.get(e.from).type === "decision");
        const bottom = back && byId.get(back.from);
        if (bottom && bottom.id !== out(n, "next").to && drawRules().doWhile !== "error") {
          if (visited.has(n.id)) fail("مسیرها نامنظم‌اند.", n);
          visited.add(n.id);
          const body = seq(out(n, "next"), { bottom });
          if (body.stop !== "do" || !body.list.length) fail("بدنه‌ی do-while باید از دایره شروع شود و به لوزیِ شرط برسد.", bottom);
          visited.add(bottom.id);
          list.push({ k: "while", post: true, cond: parsed(bottom).cond, body: body.list, _node: bottom.id });
          edge = out(bottom, "false");
          continue;
        }
        if (!anyLoop && LOOP_STYLE !== "old") fail("این الگوی «حلقه با لوزی و دایره» نمایش قدیمی است؛ طبق قرارداد جدید از شکل for یا while استفاده کن (یا نمایش قدیمی را روشن کن).", n);
        if (visited.has(n.id)) fail("مسیرها نامنظم‌اند.", n);
        visited.add(n.id);
        const D = byId.get(out(n, "next").to);
        if (!D || D.type !== "decision") fail("بعد از دایره‌ی بالای حلقه باید شکل شرط (لوزی) بیاید.", n);
        if (visited.has(D.id)) fail("مسیرها نامنظم‌اند.", D);
        visited.add(D.id);
        const c = parsed(D), body = seq(out(D, "true"), n);
        if (body.stop !== "back") fail("انتهای مسیر True باید به دایره‌ی بالای لوزی برگردد.", D);
        if (!body.list.length) fail("بدنه‌ی حلقه خالی است.", D);
        list.push(countingFor(list, { k: "while", cond: c.cond, body: body.list, _node: D.id }));
        edge = out(D, "false");
        continue;
      }
      if (n.type === "connector") return { list, stop: n };
      if (visited.has(n.id)) fail("مسیرها نامنظم‌اند: تکرار فقط با شکل‌های for و while و برگشت از سمت چپ کشیده می‌شود.", n);
      visited.add(n.id);
      if (n.type === "end") return { list, stop: n };
      if (n.type === "return") { const r = parsed(n); r._node = n.id; list.push(r); return { list, stop: n }; }
      if (n.type === "decision") {
        const c = parsed(n), a = seq(out(n, "true"), loop), b = seq(out(n, "false"), loop);
        if (!a.stop.id || a.stop.type !== "connector" || a.stop !== b.stop) fail("دو شاخه‌ی if باید در یک دایره‌ی اتصالِ توخالی به هم برسند.", n);
        if (visited.has(a.stop.id)) fail("این دایره‌ی اتصال قبلاً استفاده شده است.", a.stop);
        visited.add(a.stop.id);
        list.push({ k: "if", cond: c.cond, then: a.list, else: b.list.length ? b.list : null, _node: n.id });
        edge = out(a.stop, "next");
      } else if (isLoop(n)) {
        if (!anyLoop && LOOP_STYLE === "old") fail("در نمایش قدیمی حلقه را با لوزی و دایره‌ی بالای آن می‌کشند؛ شکل for/while مخصوص نمایش جدید است.", n);
        const c = parsed(n), body = seq(out(n, "true"), n);
        if (body.stop !== "back") fail("انتهای مسیر True حلقه باید از سمت چپ به همین حلقه برگردد.", n);
        if (!body.list.length) fail("بدنه‌ی حلقه خالی است.", n);
        list.push(n.type === "for" ? { k: "for", init: c.init, cond: c.cond, step: c.step, body: body.list, _node: n.id } : { k: "while", cond: c.cond, body: body.list, _node: n.id });
        edge = out(n, "false");
      } else {
        const s = parsed(n); s._node = n.id; list.push(s);
        edge = out(n, "next");
      }
    }
  }
  const res = seq(out(starts[0], "next"), null);
  if (res.stop === "back" || res.stop.type === "connector") fail("مسیر اصلی باید به " + (fi ? "return" : "end") + " برسد.", res.stop === "back" ? null : res.stop);
  const lost = f.nodes.find(n => !visited.has(n.id));
  if (lost) fail("این شکل در هیچ مسیری از start قرار ندارد.", lost);
  return res.list;
}
function buildDrawing() {
  const names = new Set(D.flows.slice(1).map(f => f.name));
  const bodies = D.flows.map((f, i) => buildFlow(f, i, names));
  const prog = { funcs: D.flows.slice(1).map((f, i) => ({ ...parseRet(f.ret), name: f.name, params: parseParamList(f.params), body: bodies[i + 1] })), main: { body: bodies[0] } };
  const err = staticCheck(prog, { rules: drawRules() })[0]; // warnings count too: declarations must come first
  if (err) {
    const fi = Math.max(0, D.flows.findIndex((f, i) => (i ? f.name : "main") === err.flow));
    throw new DrawError(err.msg, fi, err.stmt && err.stmt._node);
  }
  return prog;
}
const faDigits = s => s.replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/٫/g, ".");
const normOut = s => s.split("\n").map(l => l.trim().replace(/\s+/g, " ")).join("\n").replace(/\n+$/, "").toLowerCase();

