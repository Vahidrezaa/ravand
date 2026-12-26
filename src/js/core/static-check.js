/* پرش‌ها: break، continue و return زودهنگام (فقط در قراردادهایی که قاعده‌ی jumps آزاد است) */
const jumpsOn = () => CONV.rules.jumps === "off";
const isJump = s => s.k === "break" || s.k === "continue";
const endsList = list => (list || []).some(ends);
const ends = s => s.k === "return" || isJump(s) || (s.k === "if" && endsList(s.then) && endsList(s.else));
const returnsAll = list => (list || []).some(s => s.k === "return" || (s.k === "if" && returnsAll(s.then) && returnsAll(s.else)));
/* هر پرشِ یک حلقه از کدام سمت کشیده شود: سمتِ همان شاخه‌ای که در آن است؛ بیرون از شرط، break راست و continue چپ */
function jumpSides(body) {
  const m = new Map(), r = { map: m, bl: false, br: false, cl: false, cr: false, cont: false };
  const walk = (list, side) => { for (const x of list || []) {
    if (isJump(x)) { const d = side || (x.k === "break" ? 1 : -1); m.set(x, d); if (x.k === "break") r.bl = r.br = true; else { r.cont = true; r.cr = true; } }
    else if (x.k === "if") { walk(x.then, side || -1); walk(x.else, side || 1); }
  } };
  walk(body, 0);
  return r;
}
function walkStmts(list, fn, depth, parent) {
  for (const s of list) {
    fn(s, depth || 0, parent);
    if (s.then) walkStmts(s.then, fn, (depth || 0) + 1, s);
    if (s.else) walkStmts(s.else, fn, (depth || 0) + 1, s);
    if (s.body && s.k !== "multi") walkStmts(s.body, fn, (depth || 0) + 1, s);
    if (s.k === "multi") walkStmts(s.body, fn, depth || 0, s); // سطرهای یک شکل هم‌تراز خودشان هستند
  }
}
function inputTarget(a) { const e = parseExpr(a); if (e.k !== "var" && e.k !== "index") throw new ParseError("ورودی «" + a + "» باید متغیر یا خانه‌ی آرایه باشد.", 0); return e; }
const declRowsOf = s => s.k === "decl" ? [s] : s.k === "multi" && s.sub === "decl" ? s.body : [];
/* آیا این دستور تعریفی است که موتور سریع نمی‌شناسد؟ (داخل بلوک، یا دیرهنگام و دارای مقدار) */
function lateDecl(body, s) {
  if (!declRowsOf(s).length) return false;
  const i = body.indexOf(s);
  if (i < 0) return true;
  return body.slice(0, i).some(x => !declRowsOf(x).length) && declRowsOf(s).some(r => r.vars.some(v => v.init != null && v.init !== ""));
}
/* متغیری که داخل یک بلوک تعریف شده، بیرون از آن دیده نمی‌شود (مثل C) */
function scopeCheck(body, add) {
  const inner = new Set();
  walkStmts(body, (s, depth) => { if (depth) for (const r of declRowsOf(s)) r.vars.forEach(v => inner.add(v.name)); });
  if (!inner.size) return;
  const used = (e, out) => { if (!e || typeof e !== "object") return; if ((e.k === "var" || e.k === "index") && inner.has(e.name)) out.add(e.name); Object.values(e).forEach(v => used(v, out)); };
  const parse = (src, out, fn) => { try { used(fn(src), out); } catch (e) {} };
  const visit = (list, visible) => {
    for (const s of list) {
      if (declRowsOf(s).length) { for (const r of declRowsOf(s)) r.vars.forEach(v => visible.add(v.name)); continue; }
      const out = new Set();
      for (const r of s.k === "multi" ? s.body : [s]) {
        if (r.k === "assign") used(r.expr, out);
        if (r.k === "callstmt") used(r.call, out);
        if (r.k === "return") used(r.value, out);
        if (r.k === "input") r.args.forEach(a => parse(a, out, inputTarget));
        if (r.k === "output") r.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) parse(a, out, parseExpr); });
      }
      if (s.k === "if" || s.k === "while") used(s.cond.e, out);
      if (s.k === "for") [s.init, s.cond, s.step].forEach(e => used(e, out));
      out.forEach(n => { if (!visible.has(n)) add("error", s, `متغیر «${n}» داخل یک بلوک تعریف شده و این‌جا دیده نمی‌شود.`); });
      if (s.k === "if") { visit(s.then, new Set(visible)); visit(s.else || [], new Set(visible)); }
      if (s.k === "while" || s.k === "for") visit(s.body, new Set(visible));
    }
  };
  visit(body, new Set());
}
const usesInc = s => !!((s.expr && s.expr.inc) || (s.k === "for" && ((s.init && s.init.inc) || (s.step && s.step.inc))));
const incMsg = () => "i++ و i-- در قرارداد «" + CONV.short + "» نیست؛ بنویس i = i + 1 یا i = i - 1.";
function staticCheck(prog, opt) {
  const free = !!(opt && opt.free); // برای رسمِ آزاد: جای تعریف و return و بدنه‌ی حلقه بررسی نمی‌شود
  const errs = [], funcs = new Map(), seen = new Set();
  const base = opt && opt.rules || CONV.rules;
  const rules = free ? { declFirst: "off", doWhile: base.doWhile, syntax: base.syntax, jumps: base.jumps } : base;
  const J = rules.jumps === "off";
  for (const f of prog.funcs) {
    if (seen.has(f.name)) errs.push({ level: "error", flow: f.name, msg: `تابع «${f.name}» بیش از یک بار تعریف شده است.` });
    if (RESERVED.has(f.name)) errs.push({ level: "error", flow: f.name, msg: `«${f.name}» کلمه‌ی رزروشده است.` });
    seen.add(f.name); funcs.set(f.name, f);
  }
  for (const f of [{ name: "main", params: [], body: prog.main.body, ret: null }, ...prog.funcs]) {
    const isMain = f.ret === null, vars = new Set();
    const add = (level, stmt, msg) => errs.push({ level, stmt, flow: f.name, msg: `${f.name}: ${msg}` });
    const declare = (name, stmt) => {
      if (vars.has(name)) add("error", stmt, `متغیر «${name}» دوباره تعریف شده است.`);
      if (RESERVED.has(name)) add("error", stmt, `«${name}» کلمه‌ی رزروشده است.`);
      vars.add(name);
    };
    f.params.forEach(p => declare(p.name, null));
    const visit = (e, stmt, asValue) => {
      if (!e) return;
      if ((e.k === "var" || e.k === "index") && !vars.has(e.name)) add("error", stmt, `متغیر «${e.name}» تعریف نشده است.`);
      if (e.k === "assign" && asValue) add("error", stmt, "انتساب داخل عبارت مجاز نیست.");
      if (e.k === "call") {
        const g = funcs.get(e.name), want = g ? g.params.length : BUILTIN[e.name];
        if (!g && !(e.name in BUILTIN)) add("error", stmt, `تابع «${e.name}» وجود ندارد.`);
        else if (want !== e.args.length) add("error", stmt, `تابع «${e.name}» ${want} آرگومان می‌خواهد، ${e.args.length} تا داده شده.`);
        if (g && g.ret === "void" && asValue) add("error", stmt, `تابع «${e.name}» خروجی ندارد و داخل عبارت نمی‌آید.`);
      }
      for (const k of ["a", "b", "idx"]) visit(e[k], stmt, true);
      if (e.k === "assign") { visit(e.target, stmt, true); visit(e.value, stmt, true); }
      (e.args || []).forEach(a => visit(a, stmt, true));
    };
    const text = (src, stmt, fn) => { try { fn(src); } catch (e) { add("error", stmt, e.message); } };
    let seenOther = false;
    for (const s of f.body) {
      const declRows = s.k === "decl" ? [s] : s.k === "multi" && s.sub === "decl" ? s.body : []; // شکل تعریف چندسطری
      if (declRows.length) {
        if (seenOther && !free && rules.declFirst !== "off") add("warning", s, "تعریف متغیر باید بلافاصله بعد از start باشد.");
        // متغیرها به ترتیب تعریف می‌شوند؛ مقدار اولیه فقط از متغیرهای قبلی (یا پارامترها) مجاز است — مثل خود اجرا
        for (const row of declRows) for (const v of row.vars) {
          declare(v.name, s);
          if (v.init != null && v.init !== "") {
            const parts = v.arrLen == null ? [v.init] : splitTopLevel(v.init, ",").map(x => x.trim()).filter(Boolean);
            for (const p of parts) text(p, s, x => visit(parseExpr(x), s, true));
          }
        }
      }
      else seenOther = true;
    }
    // تعریف‌های داخل بلوک‌ها هم متغیرند (فقط داخل همان بلوک دیده می‌شوند)
    walkStmts(f.body, (s, depth, parent) => { if (depth && s.k === "decl") for (const v of s.vars) declare(v.name, s); });
    scopeCheck(f.body, add);
    walkStmts(f.body, (s, depth, parent) => {
      const o = parent && parent.k === "multi" ? parent : s; // خطای سطرهای یک شکل روی خود شکل نشان داده می‌شود
      if ((s.k === "decl" || (s.k === "multi" && s.sub === "decl")) && depth && !(parent && parent.k === "multi"))
        if (rules.declFirst !== "off") add(rules.declFirst === "error" ? "error" : "warning", o, "تعریف متغیر داخل شرط یا حلقه در این قرارداد مجاز نیست.");
      if (s.k === "assign") visit(s.expr, o, false);
      if (s.k === "callstmt") visit(s.call, o, false);
      if (s.k === "input") s.args.forEach(a => text(a, o, x => visit(inputTarget(x), o, true)));
      if (s.k === "output") s.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) text(a, o, x => visit(parseExpr(x), o, true)); });
      if ((s.k === "if" || s.k === "while") && s.cond.k === "expr") visit(s.cond.e, o, true);
      if (s.k === "for") { visit(s.init, o, false); visit(s.cond, o, true); visit(s.step, o, false); }
      if (isJump(s) && rules.jumps === "error") add("error", s, s.k + " در قرارداد «" + CONV.short + "» نیست.");
      if (rules.syntax !== "off") {
        const lv = rules.syntax === "error" ? "error" : "warning";
        if (usesInc(s)) add(lv, o, incMsg());
        if (s.elseIf) add(lv, s, "else if در قرارداد «" + CONV.short + "» نیست؛ شرط بعدی را داخل else بنویس.");
      }
      if (s.post && rules.doWhile !== "off") add(rules.doWhile === "error" ? "error" : "warning", s, "do-while در قرارداد «" + CONV.short + "» نیست.");
      if (!free && (s.k === "while" || s.k === "for") && !s.body.length) add("error", o, "بدنه‌ی حلقه خالی است.");
      if (s.k === "return") {
        if (isMain) add("error", s, "return فقط در زیرفلوچارت مجاز است.");
        else {
          if (!free && !J && s !== f.body[f.body.length - 1]) add("error", s, "هر زیرفلوچارت فقط یک return در انتهای خود دارد.");
          if (s.value) { visit(s.value, s, true); if (f.ret === "void") add("error", s, "تابع void مقدار برنمی‌گرداند."); }
        }
      }
    });
    const last = f.body[f.body.length - 1];
    if (!free) { // break/continue فقط داخل حلقه؛ بعد از پرش چیزی اجرا نمی‌شود
      const flowCheck = (list, inLoop) => list.forEach((x, i) => {
        if (isJump(x) && !inLoop && rules.jumps !== "error") add("error", x, x.k + " فقط داخل حلقه معنی دارد.");
        if (J && i && ends(list[i - 1])) add("error", x, "این دستور هیچ‌وقت اجرا نمی‌شود (قبلش از مسیر خارج شده‌ای).");
        if (x.k === "if") { flowCheck(x.then, inLoop); flowCheck(x.else || [], inLoop); }
        if (x.k === "while" || x.k === "for") flowCheck(x.body, true);
      });
      flowCheck(f.body, false);
    }
    if (!free && !isMain && f.ret !== "void" && !(J && returnsAll(f.body)) && !(last && last.k === "return" && last.value)) add("error", last && last.k === "return" ? last : null, "این تابع باید در انتها مقدار برگرداند (return).");
  }
  return errs;
}

