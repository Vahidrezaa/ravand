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
  const rules = free ? { declFirst: "off", doWhile: base.doWhile, syntax: base.syntax, jumps: base.jumps, arrSize: base.arrSize } : base;
  const J = rules.jumps === "off";
  for (const f of prog.funcs) {
    if (seen.has(f.name)) errs.push({ level: "error", flow: f.name, msg: `تابع «${f.name}» بیش از یک بار تعریف شده است.` });
    if (RESERVED.has(f.name)) errs.push({ level: "error", flow: f.name, msg: `«${f.name}» کلمه‌ی رزروشده است.` });
    seen.add(f.name); funcs.set(f.name, f);
  }
  for (const f of [{ name: "main", params: [], body: prog.main.body, ret: null }, ...prog.funcs]) {
    const isMain = f.ret === null, vars = new Set(), info = new Map(); // info: آرایه بودن، نوع و طولِ هر متغیر
    const add = (level, stmt, msg) => errs.push({ level, stmt, flow: f.name, msg: `${f.name}: ${msg}` });
    const declare = (name, stmt) => {
      if (vars.has(name)) add("error", stmt, `متغیر «${name}» دوباره تعریف شده است.`);
      if (RESERVED.has(name)) add("error", stmt, `«${name}» کلمه‌ی رزروشده است.`);
      vars.add(name);
    };
    f.params.forEach(p => { declare(p.name, null); info.set(p.name, { arr: !!p.isArr, type: p.type, len: null, param: true }); });
    for (const p of f.params) if (p.isArr && !p.len && rules.arrSize !== "off")
      errs.push({ level: rules.arrSize === "error" ? "error" : "warning", flow: f.name, msg: `${f.name}: طول آرایه‌ی «${p.name}» در سربرگ تابع مشخص نیست؛ بنویس ${p.type} ${p.name}[100] (یا هر عدد ثابت دیگر).` });
    const note = v => info.set(v.name, { arr: v.arrLen != null, type: v.type, len: v.arrLen });
    /* آرگومانِ تابع: آرایه فقط با نامِ خالی‌اش می‌رود؛ پارامترِ عددی کلِ آرایه نمی‌گیرد */
    const argument = (arg, p, fn, stmt) => {
      const d = (arg.k === "var" || arg.k === "index") && info.get(arg.name);
      const c = arg.k === "call" ? funcs.get(arg.name) : null;
      if (p.isArr) {
        if (arg.k === "var" && d && d.arr) { if (d.type !== p.type) add("error", stmt, `آرایه‌ی «${arg.name}» از نوع ${d.type} است، ولی تابع «${fn}» برای «${p.name}» آرایه‌ی ${p.type} می‌خواهد.`); return; }
        if (c) { // خروجیِ تابعِ آرایه‌بازگردان مستقیم به پارامتر آرایه می‌رود: g(f())
          if (!c.retArr) add("error", stmt, `تابع «${arg.name}» آرایه برنمی‌گرداند؛ برای «${p.name}» تابع «${fn}» نام یک آرایه‌ی ${p.type} بنویس.`);
          else if (c.ret !== p.type) add("error", stmt, `آرایه‌ی برگشتی تابع «${arg.name}» از نوع ${c.ret} است، ولی تابع «${fn}» برای «${p.name}» آرایه‌ی ${p.type} می‌خواهد.`);
          else visitCallArgs(arg, stmt);
          return;
        }
        if ((arg.k === "var" || arg.k === "index") && !d) return visit(arg, stmt, true); // تعریف‌نشده
        if (arg.k === "index" && d.arr) return add("error", stmt, `برای دادنِ کل آرایه به «${fn}» فقط نامش را بنویس: ${arg.name} (نه ${arg.text}، که یعنی فقط یک خانه).`);
        add("error", stmt, `پارامتر «${p.name}» تابع «${fn}» آرایه است؛ اینجا باید نامِ یک آرایه‌ی ${p.type} بنویسی، نه ${arg.text || "عدد"}.`);
      } else if (arg.k === "var" && d && d.arr) add("error", stmt, `پارامتر «${p.name}» تابع «${fn}» یک عدد است، ولی «${arg.name}» کل آرایه است. یک خانه بده (مثل ${arg.name}[i])؛ اگر باید کل آرایه برود، در سربرگ تابع بنویس ${d.type} ${p.name}[${d.len || 100}].`);
      else if (c && c.retArr) add("error", stmt, `پارامتر «${p.name}» تابع «${fn}» یک عدد است، ولی «${arg.text}» آرایه برمی‌گرداند. کلش را در یک آرایه بریز (مثل B = ${arg.text}) و بعد خانه بده.`);
      else visit(arg, stmt, true);
    };
    /* آرگومان‌های خودِ یک فراخوانی (برای مسیرهایی که مستقیم visit نمی‌شوند) */
    const visitCallArgs = (e, stmt) => {
      const g = funcs.get(e.name);
      if (!g) return add("error", stmt, `تابع «${e.name}» وجود ندارد.`);
      if (g.params.length !== e.args.length) return add("error", stmt, `تابع «${e.name}» ${g.params.length} آرگومان می‌خواهد، ${e.args.length} تا داده شده.`);
      e.args.forEach((a, i) => argument(a, g.params[i], e.name, stmt));
    };
    const visit = (e, stmt, asValue) => {
      if (!e) return;
      if ((e.k === "var" || e.k === "index") && !vars.has(e.name)) add("error", stmt, `متغیر «${e.name}» تعریف نشده است.`);
      const d = (e.k === "var" || e.k === "index") && info.get(e.name);
      if (d && e.k === "var" && d.arr) add("error", stmt, `«${e.name}» آرایه است؛ باید خانه‌اش را مشخص کنی، مثل ${e.name}[0] یا ${e.name}[i].`);
      if (d && e.k === "index" && !d.arr) add("error", stmt, `«${e.name}» آرایه نیست و [ ] نمی‌گیرد.` + (d.param ? ` اگر باید آرایه باشد، در سربرگ تابع بنویس ${d.type} ${e.name}[100].` : ""));
      if (d && e.k === "index" && d.len > 0 && e.idx.k === "num" && Number.isInteger(e.idx.v) && e.idx.v >= d.len) add("error", stmt, `خانه‌ی ${e.name}[${e.idx.v}] وجود ندارد: خانه‌های «${e.name}» از 0 تا ${d.len - 1} هستند.`);
      if (e.k === "assign" && asValue) add("error", stmt, "انتساب داخل عبارت مجاز نیست.");
      if (e.k === "call") {
        const g = funcs.get(e.name), want = g ? g.params.length : BUILTIN[e.name];
        if (!g && !(e.name in BUILTIN)) add("error", stmt, `تابع «${e.name}» وجود ندارد.`);
        else if (want !== e.args.length) add("error", stmt, `تابع «${e.name}» ${want} آرگومان می‌خواهد، ${e.args.length} تا داده شده.`);
        if (g && g.ret === "void" && asValue) add("error", stmt, `تابع «${e.name}» خروجی ندارد و داخل عبارت نمی‌آید.`);
        if (g && g.retArr && asValue) add("error", stmt, `خروجی تابع «${e.name}» آرایه است؛ داخل محاسبه نمی‌آید. کلش را در یک آرایه بریز (مثل B = ${e.name}()) و بعد با خانه‌هایش کار کن.`);
      }
      for (const k of ["a", "b", "idx"]) visit(e[k], stmt, true);
      if (e.k === "assign") { visit(e.target, stmt, true); visit(e.value, stmt, true); }
      const callee = e.k === "call" && funcs.get(e.name);
      if (callee && callee.params.length === e.args.length) e.args.forEach((a, i) => argument(a, callee.params[i], e.name, stmt));
      else (e.args || []).forEach(a => visit(a, stmt, true));
    };
    const text = (src, stmt, fn) => { try { fn(src); } catch (e) { add("error", stmt, e.message); } };
    let seenOther = false;
    for (const s of f.body) {
      const declRows = s.k === "decl" ? [s] : s.k === "multi" && s.sub === "decl" ? s.body : []; // شکل تعریف چندسطری
      if (declRows.length) {
        if (seenOther && !free && rules.declFirst !== "off") add("warning", s, "تعریف متغیر باید بلافاصله بعد از start باشد.");
        // متغیرها به ترتیب تعریف می‌شوند؛ مقدار اولیه فقط از متغیرهای قبلی (یا پارامترها) مجاز است — مثل خود اجرا
        for (const row of declRows) for (const v of row.vars) {
          declare(v.name, s); note(v);
          if (v.init != null && v.init !== "") {
            const parts = v.arrLen == null ? [v.init] : splitTopLevel(v.init, ",").map(x => x.trim()).filter(Boolean);
            for (const p of parts) text(p, s, x => visit(parseExpr(x), s, true));
          }
        }
      }
      else seenOther = true;
    }
    // تعریف‌های داخل بلوک‌ها هم متغیرند (فقط داخل همان بلوک دیده می‌شوند)
    walkStmts(f.body, (s, depth, parent) => { if (depth && s.k === "decl") for (const v of s.vars) { declare(v.name, s); note(v); } });
    scopeCheck(f.body, add);
    walkStmts(f.body, (s, depth, parent) => {
      const o = parent && parent.k === "multi" ? parent : s; // خطای سطرهای یک شکل روی خود شکل نشان داده می‌شود
      if ((s.k === "decl" || (s.k === "multi" && s.sub === "decl")) && depth && !(parent && parent.k === "multi"))
        if (rules.declFirst !== "off") add(rules.declFirst === "error" ? "error" : "warning", o, "تعریف متغیر داخل شرط یا حلقه در این قرارداد مجاز نیست.");
      if (s.k === "assign") {
        /* کلِ آرایه فقط از تابعی که آرایه برمی‌گرداند مقداردهی می‌شود: B = f() */
        const T = s.expr.target, dT = (T.k === "var" || T.k === "index") && info.get(T.name);
        const cf = s.expr.value && s.expr.value.k === "call" ? funcs.get(s.expr.value.name) : null;
        if (cf && cf.retArr && s.expr.op === "=") {
          if (T.k === "var" && dT && dT.arr) {
            if (cf.ret !== dT.type) add("error", o, `آرایه‌ی برگشتی تابع «${cf.name}» از نوع ${cf.ret} است، ولی «${T.name}» آرایه‌ی ${dT.type} است.`);
            else visitCallArgs(s.expr.value, o);
          } else if (dT) {
            if (T.k === "index") add("error", o, `خانه‌ی آرایه یک عدد می‌گیرد؛ خروجی تابع «${cf.name}» آرایه است. کلش را در یک آرایه بریز، مثل B = ${s.expr.value.text}.`);
            else add("error", o, `خروجی تابع «${cf.name}» آرایه است؛ کلش را در یک آرایه‌ی ${cf.ret} بریز (مثل B = ${s.expr.value.text}) و بعد با خانه‌هایش کار کن.`);
          } else visit(s.expr, o, false); // هدف تعریف‌نشده است؛ خودِ visit می‌گوید
        } else visit(s.expr, o, false);
      }
      if (s.k === "callstmt") visit(s.call, o, false);
      if (s.k === "input") s.args.forEach(a => text(a, o, x => visit(inputTarget(x), o, true)));
      if (s.k === "output") s.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) text(a, o, x => {
        const e = parseExpr(x), d = e.k === "var" && info.get(e.name);
        const g = e.k === "call" ? funcs.get(e.name) : null;
        if (d && d.arr) add("warning", o, `output(${e.name}) خانه‌های آرایه را چاپ نمی‌کند؛ با یک حلقه ${e.name}[i] را چاپ کن.`);
        else if (g && g.retArr) add("warning", o, `output(${e.text}) خانه‌های آرایه را چاپ نمی‌کند؛ اول آن را در یک آرایه بریز و بعد با یک حلقه چاپ کن.`);
        else visit(e, o, true);
      }); });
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
          if (s.value) {
            if (f.ret === "void") {
              const g = s.value.k === "call" ? funcs.get(s.value.name) : null;
              if (!(g && g.retArr)) visit(s.value, s, true); // مقدار عددی/آرایه‌ای: خطای خودش، بعد خطای void
              add("error", s, "تابع void مقدار برنمی‌گرداند.");
            } else if (f.retArr) { // خروجیِ این تابع خودش آرایه است: return(T) یا return(g())
              if (s.value.k === "var") {
                const d = info.get(s.value.name);
                if (!d) visit(s.value, s, true); // تعریف‌نشده
                else if (!d.arr) add("error", s, `«${s.value.name}» آرایه نیست؛ خروجی این تابع باید آرایه‌ی ${f.ret} باشد. نام یک آرایه را برگردان، مثل return(A).`);
                else if (d.type !== f.ret) add("error", s, `آرایه‌ی «${s.value.name}» از نوع ${d.type} است، ولی تابع باید آرایه‌ی ${f.ret} برگرداند.`);
              } else if (s.value.k === "call") {
                const g = funcs.get(s.value.name);
                if (g && g.retArr) {
                  if (g.ret !== f.ret) add("error", s, `تابع «${g.name}» آرایه‌ی ${g.ret} برمی‌گرداند، ولی این تابع باید آرایه‌ی ${f.ret} برگرداند.`);
                  else visitCallArgs(s.value, s);
                } else if (g) add("error", s, `تابع «${g.name}» آرایه برنمی‌گرداند؛ خروجی این تابع باید آرایه‌ی ${f.ret} باشد.`);
                else visit(s.value, s, true); // وجود ندارد؛ خودش می‌گوید
              } else add("error", s, `خروجی این تابع باید آرایه‌ی ${f.ret} باشد؛ نام یک آرایه را برگردان، مثل return(A).`);
            } else {
              const g = s.value.k === "call" ? funcs.get(s.value.name) : null;
              if (g && g.retArr) add("error", s, `خروجی تابع «${g.name}» آرایه است، ولی این تابع باید ${f.ret} برگرداند.`);
              else visit(s.value, s, true);
            }
          }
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

