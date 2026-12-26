function unwrapRet(x) {
  x = x.trim();
  if (x[0] === "(" && matchParen(x, 0) === x.length - 1 && x.slice(1, -1).trim()) return x.slice(1, -1).trim();
  return x;
}
function stmtText(s) {
  switch (s.k) {
    case "decl": return s.text;
    case "input": return "input(" + s.args.join(", ") + ")";
    case "output": return "output(" + s.args.join(", ") + ")";
    case "newline": return "newline";
    case "assign": return s.expr.text;
    case "callstmt": return s.call.text;
    case "return": return s.value ? "return(" + s.value.text + ")" : "return";
    case "break": case "continue": return s.k;
    case "conceptual": return '"' + s.text + '"';
    case "multi": return s.body.map(r => stmtText(r)).join("\n");
  }
  return "";
}
function condText(c) { return c.k === "concept" ? '"' + c.text + '"' : c.e.text; }
function hasUserCall(e, names) {
  if (!e || typeof e !== "object") return false;
  if (e.k === "call" && names.has(e.name)) return true;
  return ["a", "b", "idx", "value", "target"].some(k => hasUserCall(e[k], names)) || (e.args || []).some(a => hasUserCall(a, names));
}
function stmtType(s, names) {
  if (s.k === "multi") { // شکل چنددستوری: نوعش از خانواده‌ی سطرهایش می‌آید
    if (s.sub === "decl") return "declare";
    if (s.sub === "input") return "input";
    if (s.sub === "output") return "output";
    return s.body.some(r => r.k === "callstmt" || (r.k === "assign" && hasUserCall(r.expr, names))) ? "call" : "process";
  }
  if (s.k === "decl") return "declare";
  if (s.k === "input") return "input";
  if (s.k === "output" || s.k === "newline") return "output";
  if (s.k === "callstmt" || (s.k === "assign" && hasUserCall(s.expr, names))) return "call";
  if (s.k === "return") return "return";
  return "process";
}
function funcHeader(f) {
  return f.name + "(" + f.params.map(p => p.type + " " + p.name + (p.isArr ? "[]" : "")).join(", ") + ")";
}
/* body without the closing return of a subflow (drawn as the terminal node) */
function splitReturn(body, isMain) {
  const last = body[body.length - 1];
  if (!isMain && last && last.k === "return") return { items: body.slice(0, -1), ret: last };
  return { items: body, ret: null };
}
function compileFlow(prog, flowName) {
  const isMain = flowName === "main";
  const f = isMain ? prog.main : prog.funcs.find(x => x.name === flowName);
  const names = new Set(prog.funcs.map(x => x.name));
  const nodes = [], edges = [];
  const node = (type, text, stmt) => { const id = "n" + (nodes.length + 1); nodes.push({ id, type, text, stmt }); return id; };
  const link = (tails, to, port) => { for (const [frm, label, jump] of tails) { const e = port ? { frm, to, label, port } : { frm, to, label }; if (jump) e.jump = true; edges.push(e); } };
  const J = jumpsOn(), loops = [];
  const jumpTo = (tails, to) => link(tails.map(t => [t[0], t[1], true]), to);
  function seq(list, tails) {
    for (const s of list) {
      if (s.k === "if") {
        const d = node("decision", condText(s.cond), s); link(tails, d);
        const a = seq(s.then, [[d, "true"]]), b = seq(s.else || [], [[d, "false"]]);
        if (J && !(a.length && b.length)) tails = a.concat(b); // یکی از شاخه‌ها از مسیر خارج شده
        else { const c = node("connector", "", s); link(a.concat(b), c); tails = [[c, "next"]]; }
      } else if (s.k === "while" && s.post) {
        const c = node("connector", "", s); link(tails, c);
        const fr = { brk: [], cont: [] }; loops.push(fr);
        const body = seq(s.body, [[c, "next"]]), d = node("decision", condText(s.cond), s); link(body, d);
        loops.pop(); jumpTo(fr.cont, d);
        edges.push({ frm: d, to: c, label: "true", port: "back" });
        tails = [[d, "false"], ...fr.brk.map(t => [t[0], t[1], true])];
      } else if (s.k === "while" || s.k === "for") {
        const h = node(s.k, s.k === "for" ? [s.init.text, s.cond.text, s.step.text].join("; ") : condText(s.cond), s);
        link(tails, h);
        const fr = { brk: [], cont: [] }; loops.push(fr);
        if (s.body.length) link(seq(s.body, [[h, "true"]]), h, "back");
        else link([[h, "true"]], h, "back");
        loops.pop(); jumpTo(fr.cont, h);
        tails = [[h, "false"], ...fr.brk.map(t => [t[0], t[1], true])];
      } else {
        const n = node(stmtType(s, names), stmtText(s), s); link(tails, n);
        const lp = loops[loops.length - 1];
        if (isJump(s) && lp) (s.k === "break" ? lp.brk : lp.cont).push([n, "next"]);
        tails = s.k === "return" || (isJump(s) && lp) ? [] : [[n, "next"]];
      }
    }
    return tails;
  }
  const start = node("start", isMain ? "start" : funcHeader(f));
  const { items, ret } = splitReturn(f.body, isMain);
  const tails = seq(items, [[start, "next"]]);
  if (tails.length) link(tails, node(isMain ? "end" : "return", isMain ? "end" : ret ? stmtText(ret) : "return", ret));
  return { nodes, edges };
}
function validateGraph(g) {
  const errs = [], byId = new Map(g.nodes.map(n => [n.id, n])), inC = {}, inBack = {}, out = {};
  const err = (n, msg) => errs.push({ level: "error", nodeId: n && n.id, stmt: n && n.stmt, msg });
  for (const e of g.edges) {
    if (!byId.has(e.frm) || !byId.has(e.to)) { err(null, "یال به گره ناموجود."); continue; }
    (out[e.frm] = out[e.frm] || []).push(e);
    if (e.jump) continue; // فلشِ break/continue به مسیرِ خودِ حلقه می‌پیوندد
    const m = e.port === "back" ? inBack : inC; m[e.to] = (m[e.to] || 0) + 1;
  }
  if (g.nodes.filter(n => n.type === "start").length !== 1) err(null, "فلوچارت باید دقیقاً یک شروع داشته باشد.");
  const J = jumpsOn(), terms = g.nodes.filter(n => n.type === "end" || n.type === "return").length;
  if (J ? !terms : terms !== 1) err(null, "فلوچارت باید دقیقاً یک پایان داشته باشد.");
  for (const n of g.nodes) {
    const i = inC[n.id] || 0, b = inBack[n.id] || 0, o = out[n.id] || [];
    const tf = o.length === 2 && o.some(e => e.label === "true") && o.some(e => e.label === "false");
    if (n.type === "start") { if (i + b || o.length !== 1) err(n, "شروع باید بدون ورودی و با یک خروجی باشد."); }
    else if (n.type === "connector") { if (i + b < 2 || o.length !== 1) err(n, "دایره‌ی اتصال باید حداقل دو ورودی و دقیقاً یک خروجی داشته باشد."); }
    else if (n.type === "for" || n.type === "while") { if (i !== 1 || (J ? b > 1 : b !== 1) || !tf) err(n, "حلقه باید یک ورود، یک بازگشت و دو خروجی True/False داشته باشد."); }
    else if (J && !i) { /* بعد از پرش؛ «بررسی» خودش می‌گوید */ }
    else if (i !== 1) err(n, "دو یا چند فلش مستقیم به یک شکل وارد شده‌اند؛ باید از دایره‌ی اتصال استفاده شود.");
    else if (n.type === "decision") { if (!tf) err(n, "شرط باید دو خروجی True و False داشته باشد."); }
    else if (n.type === "end" || n.type === "return") { if (o.length) err(n, "پایان نباید خروجی داشته باشد."); }
    else if (o.length !== 1) err(n, "این شکل باید دقیقاً یک خروجی داشته باشد.");
  }
  return errs;
}

// ---------------- recursive layout + SVG (shapes of the course) ----------------
const GAP = 40;
