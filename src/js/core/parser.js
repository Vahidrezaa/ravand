class ParseError extends Error {
  constructor(message, pos, len) { super(message); this.pos = pos; this.len = len || 1; }
}

// ---------- لغزنده (tokenizer) عبارت ----------
const KEYWORDS = new Set(["if", "else", "while", "for", "return", "input", "output",
  "newline", "int", "real", "void", "func", "main", "decl", "call", "do"]);

function tokenizeExpr(src) {
  const toks = []; let i = 0;
  const isDigit = c => c >= "0" && c <= "9";
  const isIdentStart = c => /[A-Za-z_]/.test(c);
  const isIdent = c => /[A-Za-z0-9_]/.test(c);
  while (i < src.length) {
    const c = src[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === '"') {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== '"') { s += src[j]; j++; }
      if (j >= src.length) throw new ParseError("نقل‌قول بسته نشده است.", i);
      toks.push({ t: "str", v: s, pos: i }); i = j + 1; continue;
    }
    if (isDigit(c) || (c === "." && isDigit(src[i + 1]))) {
      let j = i, dot = false, v = "";
      while (j < src.length && (isDigit(src[j]) || (src[j] === "." && !dot))) {
        if (src[j] === ".") dot = true;
        v += src[j]; j++;
      }
      if (src[j] === "." ) throw new ParseError("عدد نامعتبر است.", i);
      toks.push({ t: "num", v: dot ? parseFloat(v) : parseInt(v, 10), num: v, pos: i }); i = j; continue;
    }
    if (isIdentStart(c)) {
      let j = i, v = "";
      while (j < src.length && isIdent(src[j])) { v += src[j]; j++; }
      toks.push({ t: "id", v, pos: i }); i = j; continue;
    }
    // عملگرهای چندکاراکتری
    const three = src.substr(i, 3);
    const two = src.substr(i, 2);
    if (two === "&&" || two === "||" || two === "==" || two === "!=" || two === "<=" || two === ">=" ||
        two === "+=" || two === "-=" || two === "*=" || two === "/=" || two === "%=" || two === "**") {
      toks.push({ t: "op", v: two === "**" ? "^" : two, pos: i }); i += 2; continue;
    }
    if (c === "⌊" || c === "⌋") { toks.push({ t: "op", v: c === "⌊" ? "[" : "]", pos: i }); i++; continue; }
    if ("+-*/%<>=!(),[]^".includes(c)) { toks.push({ t: "op", v: c, pos: i }); i++; continue; }
    throw new ParseError(`نویسه‌ی ناشناخته «${c}» در عبارت.`, i);
  }
  toks.push({ t: "eof", pos: src.length });
  return toks;
}

// ---------- پارسر عبارت (گرامر با اولویت‌های بخش ۳) ----------
// expr := assign
// assign := or (('='|'+='|...) or)?   — فقط سمت چپ باید lvalue باشد
// or := and ('||' and)* ; and := eq ('&&' eq)* ; eq := rel (('=='|'!=') rel)*
// rel := add (('<'|'<='|'>'|'>=') add)* ; add := mul (('+'|'-') mul)*
// mul := unary (('*'|'/'|'%') unary)* ; unary := ('-'|'!') unary | power
// power := primary ('^' unary)?   ← توان راست‌گرا است: 2^3^2 = 2^(3^2)
// primary := num | str | id | id '(' args ')' | id '[' expr ']' (نمایه) | '[' expr ']' (جزء صحیح) | '(' expr ')'
function parseExpr(src) {
  // i++ / ++i / A[k]-- به‌صورت دستور: همان i += 1
  const inc = /^\s*(?:(\+\+|--)\s*([A-Za-z_]\w*(?:\s*\[[^=]*\])?)|([A-Za-z_]\w*(?:\s*\[[^=]*\])?)\s*(\+\+|--))\s*$/.exec(src);
  if (inc) { const e = parseExpr((inc[2] || inc[3]) + ((inc[1] || inc[4]) === "++" ? " += 1" : " -= 1")); e.text = src.trim(); e.inc = true; return e; }
  const toks = tokenizeExpr(src);
  let p = 0;
  const peek = () => toks[p];
  const err = (msg, tok) => new ParseError(msg, tok ? tok.pos : src.length);
  function expect(v) {
    const t = peek();
    if (t.t !== "op" || t.v !== v) throw err(`«${v}» انتظار می‌رفت.`, t);
    p++;
  }
  function primary() {
    const t = peek();
    if (t.t === "num") { p++; return { k: "num", v: t.v, text: t.num }; }
    if (t.t === "str") { p++; return { k: "str", v: t.v, text: `"${t.v}"` }; }
    if (t.t === "id") {
      p++;
      if (peek().t === "op" && peek().v === "(") {
        p++;
        const args = [];
        if (!(peek().t === "op" && peek().v === ")")) {
          const argOne = () => { // «f(real A)» — نوع فقط در سربرگِ تابع می‌آید
            const a = peek(), b = toks[p + 1];
            if (a.t === "id" && (a.v === "int" || a.v === "real") && b && b.t === "id") throw err(`در فراخوانی نوع نوشته نمی‌شود؛ «${a.v}» را بردار و فقط نام را بنویس.`, a);
            args.push(assign());
          };
          argOne();
          while (peek().t === "op" && peek().v === ",") { p++; argOne(); }
        }
        expect(")");
        const endPos = p < toks.length ? toks[p].pos : src.length;
      return { k: "call", name: t.v, args, text: src.slice(t.pos, endPos).trim() };
      }
      if (peek().t === "op" && peek().v === "[") {
        p++;
        if (peek().t === "op" && peek().v === "]") throw err(`«${t.v}[]» اینجا درست نیست. برای کل آرایه فقط «${t.v}» را بنویس و برای یک خانه ${t.v}[i].`, peek());
        const idx = expr();
        expect("]");
        const endPos = p < toks.length ? toks[p].pos : src.length;
        return { k: "index", name: t.v, idx, text: src.slice(t.pos, endPos).trim() };
      }
      return { k: "var", name: t.v, text: src.slice(t.pos, t.pos + t.v.length) };
    }
    // براکت جزء صحیح: [x] یا ⌊x⌋ — بزرگ‌ترین عدد صحیح کوچک‌تر یا مساوی x
    if (t.t === "op" && t.v === "[") {
      const start = t.pos; p++;
      const e = expr();
      expect("]");
      const endPos = p < toks.length ? toks[p].pos : src.length;
      return { k: "un", op: "floor", a: e, text: src.slice(start, endPos).trim() };
    }
    if (t.t === "op" && t.v === "(") { p++; const e = expr(); expect(")"); return e; }
    throw err("عبارت نامعتبر است.", t);
  }
  // توان: راست‌گرا و از یکانی منفی محکم‌تر؛ -2^2 یعنی -(2^2) و 2^-2 مجاز است
  function power() {
    const st = peek().pos;
    const a = primary();
    if (peek().t === "op" && peek().v === "^") {
      const opTok = peek(); p++;
      const b = unary();
      const endPos = p < toks.length ? toks[p].pos : src.length;
      return { k: "bin", op: "^", a, b, text: src.slice(st, endPos).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function unary() {
    const t = peek();
    if (t.t === "op" && (t.v === "-" || t.v === "!")) {
      p++; const u = unary();
      return { k: "un", op: t.v, a: u, text: src.slice(t.pos, p < toks.length ? toks[p].pos : src.length).trim() };
    }
    return power();
  }
  function mul() {
    const st = peek().pos;
    let a = unary();
    while (peek().t === "op" && ["*", "/", "%"].includes(peek().v)) {
      const opTok = peek(); const op = opTok.v; p++; const b = unary();
      a = { k: "bin", op, a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function add() {
    const st = peek().pos;
    let a = mul();
    while (peek().t === "op" && ["+", "-"].includes(peek().v)) {
      const opTok = peek(); const op = opTok.v; p++; const b = mul();
      a = { k: "bin", op, a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function rel() {
    const st = peek().pos;
    let a = add();
    while (peek().t === "op" && ["<", "<=", ">", ">="].includes(peek().v)) {
      const opTok = peek(); const op = opTok.v; p++; const b = add();
      a = { k: "bin", op, a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function eq() {
    const st = peek().pos;
    let a = rel();
    while (peek().t === "op" && ["==", "!="].includes(peek().v)) {
      const opTok = peek(); const op = opTok.v; p++; const b = rel();
      a = { k: "bin", op, a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function and() {
    const st = peek().pos;
    let a = eq();
    while (peek().t === "op" && peek().v === "&&") {
      const opTok = peek(); p++; const b = eq();
      a = { k: "bin", op: "&&", a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function or() {
    const st = peek().pos;
    let a = and();
    while (peek().t === "op" && peek().v === "||") {
      const opTok = peek(); p++; const b = and();
      a = { k: "bin", op: "||", a, b, text: src.slice(st, p < toks.length ? toks[p].pos : src.length).trim(), opPos: opTok.pos };
    }
    return a;
  }
  function assign() {
    const st = peek().pos;
    const a = or();
    const t = peek();
    if (t.t === "op" && ["=", "+=", "-=", "*=", "/=", "%="].includes(t.v)) {
      if (!(a.k === "var" || a.k === "index"))
        throw err("سمت چپ انتساب باید متغیر یا خانه‌ی آرایه باشد.", t);
      p++;
      const b = or();
      const endPos = p < toks.length ? toks[p].pos : src.length;
      return { k: "assign", op: t.v, target: a, value: b, text: src.slice(st, endPos).trim() };
    }
    return a;
  }
  function expr() { return assign(); }
  const e = expr();
  if (peek().t !== "eof") throw err("انتهای عبارت اینجا بود.", peek());
  return e;
}

// ---------- پارسر متنِ نشانه‌گذاری (بخش ۶) → مدل ----------
// مدل: { funcs: [{ret, retArr, name, params:[{type,name,isArr}], body}], main: {body} }
// retArr: نوع بازگشتی آرایه است (int[] / real[])؛ خودِ آرایه با return(A) برمی‌گردد
// دستورها: {k:'decl'|'input'|'output'|'newline'|'assign'|'callstmt'|'return'|'conceptual-do'|'if'|'while'|'for'}
function splitTopLevel(s, sep) {
  // جداسازی در عمق صفرِ پرانتز/آکولاد/کوچک
  const out = []; let depth = 0, cur = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '"') q = false; continue; }
    if (c === '"') { q = true; cur += c; continue; }
    if ("([{".includes(c)) depth++;
    if (")]}".includes(c)) depth--;
    if (c === sep && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

function nameProblem(n) {
  n = (n || "").trim();
  if (!n) return "نام خالی است.";
  if (/^\d/.test(n)) return "نام نباید با عدد شروع شود.";
  if (/\s/.test(n)) return "نام نباید فاصله داشته باشد.";
  if (/[^\x00-\x7f]/.test(n)) return "نام فقط می‌تواند حروف انگلیسی، عدد و _ داشته باشد (حروف فارسی مجاز نیست).";
  if (!/^\w+$/.test(n)) return "نام فقط می‌تواند حروف انگلیسی، عدد و _ داشته باشد (نمادهایی مثل - . @ مجاز نیست).";
  if (RESERVED.has(n)) return "«" + n + "» کلمه‌ی رزروشده است و نمی‌تواند نام باشد.";
  return "";
}
/* پارامتر آرایه: len طولِ نوشته‌شده در سربرگ است (null یعنی [] خالی؛ مجاز بودنش را «بررسی» طبق قرارداد می‌سنجد) */
const paramText = p => p.type + " " + p.name + (p.isArr ? "[" + (p.len || "") + "]" : "");
const retText = r => r == null ? "void" : (r.ret || "void") + (r.retArr ? "[]" : "");
/* نوع بازگشتیِ سربرگ (مثل رشته‌ی «int[]» که در حالت رسم ذخیره می‌شود) → {ret, retArr} */
function parseRet(r) {
  const m = /^(int|real)(\[\])?$/.exec(String(r == null ? "" : r).trim());
  return m ? { ret: m[1], retArr: !!m[2] } : { ret: r == null ? null : String(r), retArr: false };
}
function parseParamList(s) {
  const params = [];
  s = s.trim();
  if (!s) return params;
  for (const part of splitTopLevel(s, ",")) {
    const t = part.trim(), bad = why => new ParseError("پارامتر «" + t + "» معتبر نیست" + (why ? ": " + why : "."), 0);
    const m = t.match(/^(int|real)\s+([A-Za-z_]\w*)(?:\s*\[\s*([^\[\]]*?)\s*\])?$/);
    if (!m) throw bad(nameProblem(((t.match(/^(?:int|real)\s+([^\s\[]+)/) || [])[1]) || ""));
    if (RESERVED.has(m[2])) throw bad(nameProblem(m[2]));
    const isArr = m[3] !== undefined, len = m[3] ? Number(m[3]) : null;
    if (m[3] && !(/^\d+$/.test(m[3]) && len >= 1 && len <= 100000)) throw bad("طول آرایه باید یک عدد ثابت از 1 تا 100000 باشد، مثل " + m[2] + "[100] (متغیر مجاز نیست).");
    params.push({ type: m[1], name: m[2], isArr, len });
  }
  return params;
}

function parseDecl(text) {
  // int a, b  |  real G[100]  |  int A[3] = {1, 2, 3}  |  int x = 5, y = x + 1
  const m = text.match(/^(int|real)\s+(.+)$/);
  if (!m) throw new ParseError("تعریف متغیر باید «int» یا «real» شروع شود.", 0);
  const type = m[1];
  let rest = m[2].trim();
  let init = null, arrLen = null;
  const im = rest.match(/^(.*?\})$/);
  const eqIdx = findTopEq(rest);
  const vars = [];
  for (const part of splitTopLevel(rest, ",")) {
    const t = part.trim();
    let name, len = null, vinit = null;
    let mm = t.match(/^([A-Za-z_]\w*)\s*\[\s*(\d+)\s*\]\s*=\s*\{(.*)\}$/);
    if (mm) {
      name = mm[1]; len = parseInt(mm[2], 10); vinit = mm[3].trim();
      // هر عضو مقدار اولیه باید یک عبارت معتبر باشد
      for (const p of splitTopLevel(vinit, ",")) if (p.trim()) { try { parseExpr(p.trim()); } catch (e) { throw new ParseError("مقدار اولیه‌ی «" + p.trim() + "» معتبر نیست: " + e.message, 0); } }
    }
    else if ((mm = t.match(/^([A-Za-z_]\w*)\s*\[\s*(\d+)\s*\]$/))) { name = mm[1]; len = parseInt(mm[2], 10); }
    else if ((mm = t.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/))) {
      name = mm[1]; vinit = mm[2].trim();
      try { parseExpr(vinit); } catch (e) { throw new ParseError("مقدار اولیه‌ی «" + name + "» معتبر نیست: " + e.message, 0); }
    }
    else if ((mm = t.match(/^([A-Za-z_]\w*)$/))) { name = mm[1]; }
    else if (/^[A-Za-z_]\w*\s*\[[^\]]*\]\s*\[/.test(t)) throw new ParseError("تعریف «" + t + "» معتبر نیست: آرایه‌ی دوبعدی پشتیبانی نمی‌شود.", 0);
    else if (/^[A-Za-z_]\w*\s*\[(?!\s*\d+\s*\])[^\]]*\]$/.test(t)) throw new ParseError("تعریف «" + t + "» معتبر نیست: اندازه‌ی آرایه باید یک عدد ثابت باشد، مثل A[100] (متغیر یا خالی مجاز نیست).", 0);
    else { const why = nameProblem((t.match(/^[^\s=\[]+/) || [""])[0]); throw new ParseError("تعریف «" + t + "» معتبر نیست" + (why ? ": " + why : "."), 0); }
    if (RESERVED.has(name)) throw new ParseError("تعریف «" + t + "» معتبر نیست: " + nameProblem(name), 0);
    vars.push({ type, name, arrLen: len, init: vinit });
  }
  return vars;
}
function findTopEq(s) { // برای decl با مقدار اولیه؛ خارج از پرانتز و رشته
  let d = 0, q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') q = false; continue; }
    if (c === '"') { q = true; continue; }
    if ("([{".includes(c)) d++;
    if (")]}".includes(c)) d--;
    if (c === "=" && d === 0 && s[i + 1] !== "=" && (i === 0 || "!<>".indexOf(s[i - 1]) < 0)) return i;
  }
  return -1;
}

function parseBody(lines, li, ctx, mode) {
  // lines[li] سطری است که '{' آن را می‌بندد (مثل «main {» یا «} else {»)؛ تا '}' تنها
  const body = [], open = li;
  li++;
  while (true) {
    if (li >= lines.length) { const e = new ParseError("آکولاد بسته‌شده پیدا نشد.", 0); e.line = open; throw e; }
    const raw = lines[li];
    const t = raw.trim();
    if (!t) { li++; continue; }
    if (t === "}") return { body, next: li + 1 };
    if (mode === "if" && t === "} else {") return { body, elseFollows: true, next: li + 1 };
    if (mode === "if" && /^}\s*else\s+if\s*\(/.test(t)) return { body, elseIf: true, next: li };
    if (mode === "do") { const w = /^}\s*while\s*\((.*)\)\s*;?$/.exec(t); if (w) return { body, tail: w[1], next: li + 1 }; }
    let r;
    try { r = parseStatement(raw, li, ctx); } catch (e) { if (e.line == null) e.line = li; throw e; }
    if (ctx.lineOf) ctx.lineOf.set(r.stmt, li);
    if (ctx.cms && ctx.cms[li] && r.stmt && r.stmt.k) r.stmt.cm = ctx.cms[li];
    body.push(r.stmt);
    li = r.next;
  }
}
function parseStatement(raw, li, ctx) {
  let t = raw.trim();
  if (!t) throw new ParseError("سطر خالی در بدنه.", li);
  // چند دستور در یک شکل: سطرها با «;» از هم جدا می‌شوند (خارج از رشته/پرانتز) — مثل a = 1; b = a * 2
  {
    const parts = splitTopLevel(t, ";").map(x => x.trim()).filter(Boolean);
    if (parts.length > 1) {
      const rows = parts.map(p => parseStatement(p, li, ctx));
      const fams = { assign: ["assign", "callstmt"], decl: ["decl"], input: ["input"], output: ["output"] };
      for (const sub of ["assign", "decl", "input", "output"])
        if (rows.every(r => fams[sub].includes(r.stmt.k)))
          return { stmt: { k: "multi", sub, body: rows.map(r => r.stmt) }, next: li + 1 };
      throw new ParseError("سطرهای یک شکل (جدا با ؛) باید هم‌نوع باشند: انتساب/فراخوانی، تعریف متغیر، ورودی یا خروجی.", li);
    }
    if (parts.length === 1) t = parts[0]; // سمی‌کلونِ انتهایی بی‌اثر است
  }
  if (t === "{") throw new ParseError("«{» تنها در یک سطر مجاز نیست؛ باید آخر سطرِ main / if / while / for / func باشد.", li);
  if (t[0] === "}") throw new ParseError("«" + t + "» این‌جا جا ندارد («} else {» فقط بعد از بدنه‌ی if می‌آید).", li);
  // decl (نشانه‌گذاری: decl int a, b)
  if (/^decl\s+(int|real)\s+\S/.test(t)) {
    const vars = parseDecl(t.replace(/^decl\s+/, ""));
    return { stmt: { k: "decl", vars, text: t.replace(/^decl\s+/, "") }, next: li + 1 };
  }
  // decl بدون کلیدواژه (متن بدون نشانه‌گذاری که مستقیم «int a, b» باشد)
  if (/^(int|real)\s+\S/.test(t)) {
    const vars = parseDecl(t);
    return { stmt: { k: "decl", vars, text: t }, next: li + 1 };
  }
  if (t === "newline") return { stmt: { k: "newline" }, next: li + 1 };
  if (t === "break" || t === "continue") return { stmt: { k: t }, next: li + 1 };
  if (t.startsWith("input(") && t.endsWith(")")) {
    const args = splitTopLevel(t.slice(6, -1), ",").map(s => s.trim()).filter(Boolean);
    for (const a of args) {
      const m = a.match(/^([A-Za-z_]\w*)(\s*\[\s*(.+?)\s*\])?$/);
      if (!m) throw new ParseError("ورودی «" + a + "» باید متغیر یا خانه‌ی آرایه باشد.", li);
    }
    return { stmt: { k: "input", args }, next: li + 1 };
  }
  if (t.startsWith("output(") && t.endsWith(")")) {
    const args = splitTopLevel(t.slice(7, -1), ",").map(s => s.trim()).filter(Boolean);
    if (!args.length) throw new ParseError("دستور output نیاز به آرگومان دارد.", li);
    return { stmt: { k: "output", args }, next: li + 1 };
  }
  if (/^do\s*\{$/.test(t)) {
    const r = parseBody(ctx.lines, li, ctx, "do");
    if (r.tail == null) throw new ParseError("بعد از بدنه‌ی do باید «} while (شرط)» بیاید.", li);
    return { stmt: { k: "while", post: true, cond: parseCondOrConcept(r.tail, li), body: r.body }, next: r.next };
  }
  if (t.startsWith("do ")) {
    const m = t.match(/^do\s+"(.*)"$/);
    if (!m) throw new ParseError("دستور توصیفی باید به شکل do \"متن\" باشد.", li);
    return { stmt: { k: "conceptual", text: m[1] }, next: li + 1 };
  }
  if (/^if\s*\(/.test(t)) {
    // فرم: if (cond) { — cond در همین سطر است و بدنه در سطرهای بعد
    const close = matchParen(t, t.indexOf("("));
    if (close < 0) throw new ParseError("پرانتز شرط if بسته نشده است.", li);
    const condSrc = t.slice(t.indexOf("(") + 1, close).trim();
    const cond = parseCondOrConcept(condSrc, li);
    const rest = t.slice(close + 1).trim();
    if (rest !== "{") throw new ParseError("بعد از شرط if آکولاد باز انتظار می‌رفت: «" + rest + "».", li);
    const r = parseBody(ctx.lines, li, ctx, "if");
    const then = r.body;
    let next = r.next;
    let elseB = [];
    if (r.elseIf) {
      const r2 = parseStatement(ctx.lines[next].trim().replace(/^}\s*else\s+/, ""), next, ctx);
      if (ctx.lineOf) ctx.lineOf.set(r2.stmt, next);
      r2.stmt.elseIf = true; // تا در متن دوباره «else if» نوشته شود
      if (ctx.cms && ctx.cms[next]) r2.stmt.cm = ctx.cms[next];
      elseB = [r2.stmt]; next = r2.next;
    } else if (r.elseFollows) {
      const r2 = parseBody(ctx.lines, next - 1, ctx);
      elseB = r2.body; next = r2.next;
    }
    return { stmt: { k: "if", cond, then, else: elseB }, next };
  }
  if (/^while\s*\(/.test(t)) {
    const close = matchParen(t, t.indexOf("("));
    if (close < 0) throw new ParseError("پرانتز شرط while بسته نشده است.", li);
    const condSrc = t.slice(t.indexOf("(") + 1, close).trim();
    const cond = parseCondOrConcept(condSrc, li);
    const rest = t.slice(close + 1).trim();
    if (rest !== "{") throw new ParseError("بعد از شرط while آکولاد باز انتظار می‌رفت.", li);
    const r = parseBody(ctx.lines, li, ctx);
    return { stmt: { k: "while", cond, body: r.body }, next: r.next };
  }
  if (/^for\s*\(/.test(t)) {
    const close = matchParen(t, t.indexOf("("));
    if (close < 0) throw new ParseError("پرانتز for بسته نشده است.", li);
    const parts = splitTopLevel(t.slice(t.indexOf("(") + 1, close), ";").map(x => x.trim());
    if (parts.length !== 3) throw new ParseError("دستور for باید سه بخش (مقداردهی؛ شرط؛ بروزرسانی) داشته باشد.", li);
    const init = parseExpr(parts[0]);
    if (init.k !== "assign") throw new ParseError("بخش اول for باید انتساب باشد.", li);
    const condE = parseCondOrConcept(parts[1], li);
    if (condE.k !== "expr") throw new ParseError("شرط for نمی‌تواند توصیفی باشد.", li);
    const step = parseExpr(parts[2]);
    if (step.k !== "assign") throw new ParseError("بخش سوم for باید انتساب باشد.", li);
    const rest = t.slice(close + 1).trim();
    if (rest !== "{") throw new ParseError("بعد از for آکولاد باز انتظار می‌رفت.", li);
    const r = parseBody(ctx.lines, li, ctx);
    return { stmt: { k: "for", init, cond: condE.e, step, body: r.body }, next: r.next };
  }
  if (t === "return") return { stmt: { k: "return", value: null }, next: li + 1 };
  if (/^return(?:\s|\()/.test(t)) { // return(مقدار) — نوشتن بدون پرانتز هم پذیرفته می‌شود و در خروجی به return(...) برمی‌گردد
    const e = parseExpr(unwrapRet(t.slice(6)));
    return { stmt: { k: "return", value: e }, next: li + 1 };
  }
  if (t.startsWith("call ")) {
    const callSrc = t.slice(5).trim();
    const e = parseExpr(callSrc);
    if (e.k !== "call") throw new ParseError("دستور call باید نام تابع با پرانتز باشد.", li);
    return { stmt: { k: "callstmt", call: e }, next: li + 1 };
  }
  // انتساب یا فراخوانی-درون-عبارت
  const e = parseExpr(t);
  if (e.k === "assign") return { stmt: { k: "assign", expr: e }, next: li + 1 };
  if (e.k === "call") return { stmt: { k: "callstmt", call: e }, next: li + 1 };
  throw new ParseError("دستور شناخته نشد: «" + t + "».", li);
}
function parseCondOrConcept(src, li) {
  const s = src.trim();
  if (s.startsWith('"')) {
    const m = s.match(/^"(.*)"$/);
    if (!m) throw new ParseError("سؤال توصیفی باید داخل \" \" باشد.", li);
    return { k: "concept", text: m[1] };
  }
  const e = parseExpr(s);
  if (e.k === "assign") throw new ParseError("در شرط از == استفاده کنید؛ = فقط انتساب است.", li);
  return { k: "expr", e };
}
function matchParen(s, openIdx) {
  // openIdx: جای '(' — ایندکس بسته‌شده عمق صفر را برمی‌گرداند
  let d = 0, q = false;
  for (let i = openIdx; i < s.length; i++) {
    if (s[i] === '"') q = !q;
    if (q) continue;
    if (s[i] === "(") d++;
    else if (s[i] === ")") { d--; if (d === 0) return i; }
  }
  return -1;
}

function stripComment(l) {
  let q = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '"') q = !q;
    else if (!q && l[i] === "/" && l[i + 1] === "/") return l.slice(0, i);
  }
  return l;
}
function commentOf(l) { // متنِ کامنتِ انتهای سطر (بعد از //، بیرون از رشته)
  let q = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === '"') q = !q;
    else if (!q && l[i] === "/" && l[i + 1] === "/") { const code = l.slice(0, i).trim(); return code ? l.slice(i + 2).trim() : ""; }
  }
  return "";
}
function parseProgram(src, lineOf) {
  const raw = src.split("\n");
  const lines = raw.map(l => stripComment(l).trimEnd());
  const ctx = { lines, cms: raw.map(commentOf), lineOf };
  let li = 0;
  const funcs = [];
  let main = null;
  while (li < lines.length) {
    const t = lines[li].trim();
    if (!t) { li++; continue; }
    if (t === "main {") {
      if (main) { const e = new ParseError("برنامه فقط یک main دارد.", li); e.line = li; throw e; }
      const r = parseBody(lines, li, ctx);
      main = { body: r.body };
      if (lineOf) lineOf.set(main, li);
      li = r.next;
    } else if (t.startsWith("func ")) {
      const m = t.match(/^func\s+(int|real|void)(\[\s*(.*?)\s*\])?\s+([A-Za-z_]\w*)\s*\((.*)\)\s*\{$/);
      if (!m) { const why = nameProblem(((t.match(/^func\s+(?:int|real|void)(?:\s*\[[^\]]*\])?\s+([^\s(]+)/) || [])[1]) || ""); throw new ParseError("سربرگ تابع معتبر نیست: «" + t + "»" + (why ? " — " + why : "."), li); }
      if (m[2] != null && m[1] === "void") throw new ParseError("سربرگ تابع معتبر نیست: «void[]» ندارد؛ تابع void مقدار برنمی‌گرداند.", li);
      if (m[2] != null && m[3]) throw new ParseError("سربرگ تابع معتبر نیست: طول در نوع بازگشتی نوشته نمی‌شود؛ فقط " + m[1] + "[] (طول از خودِ آرایه‌ی برگردانده‌شده می‌آید).", li);
      if (RESERVED.has(m[4])) throw new ParseError("سربرگ تابع معتبر نیست: «" + t + "» — " + nameProblem(m[4]), li);
      const params = parseParamList(m[5]);
      const r = parseBody(lines, li, ctx);
      funcs.push({ ret: m[1], retArr: m[2] != null, name: m[4], params, body: r.body });
      if (lineOf) lineOf.set(funcs[funcs.length - 1], li);
      li = r.next;
    } else if (t === "}") { li++; }
    else throw new ParseError("بیرون main/func چیزی انتظار نمی‌رفت: «" + t + "».", li);
  }
  if (!main) throw new ParseError("برنامه main ندارد.", 0);
  return { funcs, main };
}

// ---------- serializer: مدل → متن (رفت‌وبرگشت بدون تغییر) ----------
