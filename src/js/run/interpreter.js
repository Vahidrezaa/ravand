function fmtVal(v) {
  if (!v) return "";
  if (v.t === "str") return v.v;
  if (v.t === "int") return String(v.v);
  if (v.t === "arr") return "آرایه";
  if (typeof v.v !== "number") return "?";
  if (Math.abs(v.v) >= 1e21) return BigInt(v.v).toString(); // بدون نمادگذاری علمی (مثل printf در C)
  return fmtReal(v.v);
}
let PRINT_DEC = 6; // تعداد رقم اعشارِ چاپِ real (از «تنظیمات اجرا»)
function fmtReal(x) {
  let s = x.toFixed(PRINT_DEC);
  if (s.includes(".")) s = s.replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
}
/* Generator. Events: node(before a shape runs) input ask assign output newline cond call ret warn */
const INT_MSG = "سرریز عدد صحیح: نتیجه از ±۹٬۰۰۷٬۱۹۹٬۲۵۴٬۷۴۰٬۹۹۱ (حدود ۹ کوادریلیون) بیشتر شد و دقتش از دست می‌رفت. برای عددهای بزرگ‌تر متغیر را real تعریف کن.";
function* runProgram(prog, opt) {
  opt = opt || {};
  const funcs = new Map(prog.funcs.map(f => [f.name, f]));
    let steps = 0, frameId = 0, warned = false, stmtNow = null, flowNow = "main";
  const fail = msg => { throw new RunError(msg, stmtNow, flowNow); };
  const num = v => { if (!v || (v.t !== "int" && v.t !== "real")) fail("عملوند باید عدد باشد."); return v; };
  const mk = (t, v) => { if (!Number.isFinite(v)) fail("حاصل محاسبه عدد معتبری نیست (سرریز)."); if (t === "int" && Math.abs(v) > 9007199254740991) fail(INT_MSG); return { t, v: v === 0 ? 0 : v }; };
  function* coerce(v, type) {
    num(v);
    if (type === "int" && v.t === "real") {
      if (v.v % 1 !== 0 && !warned) { warned = true; yield { ev: "warn", msg: "بخش اعشاری هنگام انتساب به متغیر صحیح حذف شد." }; }
      return mk("int", Math.trunc(v.v));
    }
    return { t: type, v: v.v };
  }
  function makeFrame(name, parent) {
    return { id: ++frameId, fn: name, vars: new Map(), parent, depth: parent ? parent.depth + 1 : 0 };
  }
  function* declOne(fr, s) {
    for (const d of s.vars) {
      // مقداردهی هنگام تعریف: int x = 5, y = x + 1 — به ترتیب و با تبدیل نوع
      if (d.arrLen == null) {
        if (d.init != null && d.init !== "") {
          const v = yield* evalE(fr, parseExpr(d.init));
          const cv = yield* coerce(v, d.type);
          fr.vars.set(d.name, { type: d.type, val: cv });
          yield { ev: "decl", frame: fr, name: d.name, val: fmtVal(cv), stmt: s };
        } else fr.vars.set(d.name, { type: d.type, val: null });
        continue;
      }
      if (d.arrLen < 1 || d.arrLen > 100000) fail(`طول آرایه‌ی «${d.name}» باید بین ۱ و ۱۰۰۰۰۰ باشد.`);
      const cells = new Array(d.arrLen).fill(null);
      fr.vars.set(d.name, { type: d.type, cells }); // پیش از مقدارها، تا خطا وسطِ فهرست خانه‌های پرشده را پنهان نکند
      if (d.init != null && d.init !== "") {
        const parts = splitTopLevel(d.init, ",").map(x => x.trim()).filter(Boolean);
        if (parts.length > d.arrLen) fail(`مقدار اولیه‌ی «${d.name}» از طول آرایه بیشتر است.`);
        for (let i = 0; i < parts.length; i++) { cells[i] = yield* coerce(yield* evalE(fr, parseExpr(parts[i])), d.type); yield { ev: "decl", frame: fr, name: d.name + "[" + i + "]", val: fmtVal(cells[i]), stmt: s }; }
      }
    }
  }
  /* تعریف‌های ابتدای بدنه از همان آغاز انجام می‌شوند؛ تعریفی که بعد از دستورهای دیگر آمده و مقدار اولیه دارد، وقتی به آن برسیم */
  const hoisted = new WeakSet();
  function* declare(fr, body) {
    let late = false;
    const todo = [];
    for (const s of body) {
      const rows = s.k === "decl" ? [s] : s.k === "multi" && s.sub === "decl" ? s.body : null;
      if (!rows) { late = true; continue; }
      if (late && rows.some(r => r.vars.some(v => v.init != null && v.init !== ""))) continue;
      hoisted.add(s);
      todo.push([s, rows]); // تعریفِ چندسطری در یک شکل هم همین‌جاست
    }
    // اول همه‌ی نام‌ها (بی‌مقدار)، تا اگر مقداردهی خطا داد، فهرستِ متغیرها کامل باشد (مثل اجرای سریع)
    for (const [, rows] of todo) for (const r of rows) for (const d of r.vars) fr.vars.set(d.name, d.arrLen == null ? { type: d.type, val: null } : { type: d.type, cells: d.arrLen >= 1 && d.arrLen <= 100000 ? new Array(d.arrLen).fill(null) : [] });
    for (const [s, rows] of todo) {
      stmtNow = s; flowNow = fr.fn; // خطای مقدار اولیه روی خودِ شکلِ تعریف نشان داده شود
      for (const row of rows) yield* declOne(fr, row);
    }
  }
  const slotOf = (fr, name) => fr.vars.get(name) || fail(`متغیر «${name}» تعریف نشده است.`);
  function* index(fr, e, slot) {
    if (!slot.cells) fail(`«${e.name}» آرایه نیست.`);
    const i = yield* evalE(fr, e.idx);
    if (i.t !== "int") fail("اندیس آرایه باید عدد صحیح باشد.");
    if (i.v < 0 || i.v >= slot.cells.length) fail(`اندیس ${i.v} برای «${e.name}» خارج از محدوده است (طول ${slot.cells.length}؛ خانه‌ها از 0 تا ${slot.cells.length - 1}).`);
    return i.v;
  }
  function* evalE(fr, e) {
    switch (e.k) {
      case "num": return mk(e.text.includes(".") ? "real" : "int", e.v);
      case "str": return { t: "str", v: e.v };
      case "var": {
        const s = slotOf(fr, e.name);
        if (s.cells) return { t: "arr", slot: s };
        if (!s.val) fail(`متغیر «${e.name}» هنوز مقداردهی نشده است.`);
        return s.val;
      }
      case "index": {
        const s = slotOf(fr, e.name), i = yield* index(fr, e, s);
        return s.cells[i] || fail(`خانه‌ی ${e.name}[${i}] هنوز مقداردهی نشده است.`);
      }
      case "un": {
        const a = num(yield* evalE(fr, e.a));
        if (e.op === "floor") return mk("int", Math.floor(a.v)); // جزء صحیح: [x] یا ⌊x⌋
        return e.op === "-" ? mk(a.t, -a.v) : mk("int", a.v === 0 ? 1 : 0);
      }
      case "bin": {
        const a = num(yield* evalE(fr, e.a));
        if (e.op === "&&" && a.v === 0) return mk("int", 0);
        if (e.op === "||" && a.v !== 0) return mk("int", 1);
        const b = num(yield* evalE(fr, e.b));
        if (e.op === "&&" || e.op === "||") return mk("int", b.v !== 0 ? 1 : 0);
        return binary(e.op, a, b);
      }
      case "call": {
        if (e.name in BUILTIN && !funcs.has(e.name)) {
          const v = [];
          for (const x of e.args) v.push(num(yield* evalE(fr, x)));
          const a = v[0], real = v.some(x => x.t === "real");
          switch (e.name) {
            case "sqrt": if (a.v < 0) fail("sqrt برای عدد منفی تعریف نشده است."); return mk("real", Math.sqrt(a.v));
            case "abs": return mk(a.t, Math.abs(a.v));
            case "ceil": return mk("int", Math.ceil(a.v));
            case "round": return mk("int", Math.sign(a.v) * Math.round(Math.abs(a.v)));
            case "min": return mk(real ? "real" : "int", Math.min(v[0].v, v[1].v));
            case "max": return mk(real ? "real" : "int", Math.max(v[0].v, v[1].v));
          }
        }
        const r = yield* call(fr, e);
        return r || fail(`تابع «${e.name}» مقداری برنگرداند.`);
      }
    }
    fail("عبارت پشتیبانی نمی‌شود.");
  }
  function binary(op, a, b) {
    const int = a.t === "int" && b.t === "int", t = int ? "int" : "real";
    switch (op) {
      case "+": return mk(t, a.v + b.v);
      case "-": return mk(t, a.v - b.v);
      case "*": return mk(t, a.v * b.v);
      case "/": if (b.v === 0) fail("تقسیم بر صفر."); return mk(t, int ? Math.trunc(a.v / b.v) : a.v / b.v);
      case "%": if (!int) fail("عملگر % فقط برای اعداد صحیح است."); if (b.v === 0) fail("باقیمانده بر صفر."); return mk("int", a.v % b.v);
      // توان: اگر هر دو عملوند صحیح و حاصل هم صحیح باشد، نوع int می‌ماند (وگرنه real)
      case "^": { const r = Math.pow(a.v, b.v); return mk(int && Number.isInteger(r) ? "int" : "real", r); }
      case "<": return mk("int", +(a.v < b.v));
      case "<=": return mk("int", +(a.v <= b.v));
      case ">": return mk("int", +(a.v > b.v));
      case ">=": return mk("int", +(a.v >= b.v));
      case "==": return mk("int", +(a.v === b.v));
      case "!=": return mk("int", +(a.v !== b.v));
    }
    fail("عملگر ناشناخته: " + op);
  }
  function* store(fr, target, value, stmt, at) {
    const s = slotOf(fr, target.name);
    let name = target.name, v;
    if (target.k === "index") {
      const i = at !== undefined ? at : yield* index(fr, target, s);
      v = yield* coerce(value, s.type); s.cells[i] = v; name += `[${i}]`;
    } else {
      if (s.cells) {
        if (value && value.t === "arr") { // B = f(): خانه‌های آرایه‌ی برگشتی جای خانه‌های هدف می‌نشیند
          if (value.slot.type !== s.type) fail(`آرایه‌ی برگشتی از نوع ${value.slot.type} است، ولی «${target.name}» آرایه‌ی ${s.type} است.`);
          const src = value.slot.cells;
          if (src.length > s.cells.length) fail(`آرایه‌ی برگشتی (${src.length} خانه) در «${target.name}» (طول ${s.cells.length}) جا نمی‌شود.`);
          for (let i = 0; i < src.length; i++) {
            const had = s.cells[i]; s.cells[i] = src[i];
            if (had || src[i]) yield { ev: "assign", frame: fr, name: target.name + "[" + i + "]", val: fmtVal(src[i]), stmt }; // خانه‌ی خالی→خالی ردیف نمی‌خواهد
          }
          return;
        }
        fail("کل آرایه را نمی‌توان یک‌جا مقداردهی کرد؛ خانه‌اش را مشخص کن (مثل A[i] = 0).");
      }
      v = yield* coerce(value, s.type); s.val = v;
    }
    yield { ev: "assign", frame: fr, name, val: fmtVal(v), stmt };
  }
  function* assign(fr, e, stmt) {
    let v = yield* evalE(fr, e.value), at;
    if (e.op !== "=") {
      let cur;
      if (e.target.k === "index") { // A[f(x)] += 1 : اندیس (و تابعِ داخلش) فقط یک بار، مثل C
        const s = slotOf(fr, e.target.name); at = yield* index(fr, e.target, s);
        cur = s.cells[at] || fail(`خانه‌ی ${e.target.name}[${at}] هنوز مقداردهی نشده است.`);
      } else cur = yield* evalE(fr, e.target);
      v = binary(e.op[0], num(cur), num(v));
    }
    yield* store(fr, e.target, v, stmt, at);
  }
  function* node(fr, s, part) {
    stmtNow = s; flowNow = fr.fn;
    const maxSteps = opt.maxSteps || 200000; // may be raised while running (fast run)
    if (opt.deadline && (steps & 65535) === 0 && performance.now() > opt.deadline) fail(TIME_MSG(steps, FAST_TIME));
    if (++steps > maxSteps) fail(`بیش از ${maxSteps.toLocaleString("fa-IR")} گام اجرا شد. اگر حلقه یا بازگشتِ بی‌پایان داری، همان است؛ اگر برنامه‌ات فقط سنگین است (مثل فیبوناچیِ بازگشتی با ورودی بزرگ)، از «اجرای سریع» استفاده کن.`);
    yield { ev: "node", frame: fr, stmt: s, part };
  }
  function* test(fr, s) {
    let res;
    if (s.k !== "for" && s.cond.k === "concept") { const a = yield { ev: "ask", text: s.cond.text }; res = a === true || a === "T"; }
    else res = num(yield* evalE(fr, s.k === "for" ? s.cond : s.cond.e)).v !== 0;
    yield { ev: "cond", frame: fr, stmt: s, result: res, text: s.k === "for" ? s.cond.text : condText(s.cond) };
    return res;
  }
  /* اجرای یک سطر از شکل چنددستوری؛ رویدادها به خودِ شکل (hd) نسبت داده می‌شوند */
  function* execRow(fr, row, hd) {
    switch (row.k) {
      case "assign": yield* assign(fr, row.expr, hd); break;
      case "callstmt": if (row.call.name in BUILTIN && !funcs.has(row.call.name)) yield* evalE(fr, row.call); else yield* call(fr, row.call); break;
      case "input":
        for (const a of row.args) {
          const target = inputTarget(a), type = slotOf(fr, target.name).type;
          const raw = yield { ev: "input", frame: fr, name: a };
          const n = Number(String(raw).trim());
          if (String(raw).trim() === "" || !Number.isFinite(n)) fail(`ورودی «${raw}» عدد معتبری نیست.`);
          yield* store(fr, target, { t: type === "int" && n % 1 === 0 ? "int" : "real", v: n }, hd);
        }
        break;
      case "output": {
        const parts = [];
        for (const a of row.args) parts.push(/^"[^"]*"$/.test(a) ? a.slice(1, -1) : fmtVal(yield* evalE(fr, parseExpr(a))));
        yield { ev: "output", frame: fr, stmt: hd, text: parts.join(" ") };
        break;
      }
      case "decl": break;
    }
  }
  /* اجرای مستقیمِ گرافِ رسم‌شده: فلش‌ها دنبال می‌شوند، حتی اگر ساختار if/حلقه نداشته باشند.
     ورود به for: اگر از بدنه‌ی خودش برگشته باشیم «گام»، وگرنه «مقداردهی اولیه». */
  function* execGraph(fr, g) {
    const active = new Set();
    let edge = g.nodes.get(g.start).next;
    for (;;) {
      const n = g.nodes.get(edge.to), s = n.s;
      if (n.type === "for") {
        if (edge.loop || (edge.back && active.has(n.id))) { yield* node(fr, s, "step"); yield* assign(fr, s.step, s); }
        else { yield* node(fr, s, "init"); yield* assign(fr, s.init, s); }
        active.add(n.id);
        yield* node(fr, s, "cond");
        if (yield* test(fr, s)) edge = n.t; else { active.delete(n.id); edge = n.f; }
        continue;
      }
      if (n.type === "decision" || n.type === "while") {
        yield* node(fr, s);
        edge = (yield* test(fr, s)) ? n.t : n.f;
        continue;
      }
      if (n.type === "connector") { yield* node(fr, s); edge = n.next; continue; } // گام شمرده می‌شود تا دورِ بی‌پایانِ دایره‌ها هم متوقف شود
      if (n.type === "end") { yield* node(fr, s); return null; }
      if (n.type === "return") { yield* node(fr, s); return { value: s.value ? yield* evalE(fr, s.value) : null }; }
      if (n.type === "declare") { yield* node(fr, s); for (const row of s.k === "multi" ? s.body : [s]) yield* declOne(fr, row); }
      else yield* exec(fr, [s]);
      edge = n.next;
    }
  }
  /* returns {value} when a return statement was executed، یا {jump} برای break / continue */
  function* exec(fr, list) {
    for (const s of list) {
      if (isJump(s)) { yield* node(fr, s); return { jump: s.k }; }
      if (s.k === "for") {
        yield* node(fr, s, "init"); yield* assign(fr, s.init, s);
        for (;;) {
          yield* node(fr, s, "cond");
          if (!(yield* test(fr, s))) break;
          const r = yield* exec(fr, s.body); if (r && !r.jump) return r;
          if (r && r.jump === "break") break;
          yield* node(fr, s, "step"); yield* assign(fr, s.step, s);
        }
        continue;
      }
      if (s.k === "while" && s.post) {
        for (;;) {
          const r = yield* exec(fr, s.body); if (r && !r.jump) return r;
          if (r && r.jump === "break") break;
          yield* node(fr, s);
          if (!(yield* test(fr, s))) break;
        }
        continue;
      }
      if (s.k === "while") {
        for (;;) {
          yield* node(fr, s);
          if (!(yield* test(fr, s))) break;
          const r = yield* exec(fr, s.body); if (r && !r.jump) return r;
          if (r && r.jump === "break") break;
        }
        continue;
      }
      yield* node(fr, s);
      switch (s.k) {
        case "if": { const r = yield* exec(fr, (yield* test(fr, s)) ? s.then : (s.else || [])); if (r) return r; break; }
        case "assign": yield* assign(fr, s.expr, s); break;
        case "multi": { // چند دستور در یک شکل: به‌ترتیب اجرا می‌شوند؛ سطرهای خروجی هرکدام یک خط چاپ می‌کنند
          if (s.sub === "decl") { if (!hoisted.has(s)) for (const row of s.body) yield* declOne(fr, row); break; }
          for (let i = 0; i < s.body.length; i++) {
            if (i) { if (s.sub === "output") yield { ev: "newline", frame: fr, stmt: s }; yield* node(fr, s); }
            yield* execRow(fr, s.body[i], s);
          }
          break;
        }
        case "input":
          for (const a of s.args) {
            const target = inputTarget(a), type = slotOf(fr, target.name).type;
            const raw = yield { ev: "input", frame: fr, name: a };
            const n = Number(String(raw).trim());
            if (String(raw).trim() === "" || !Number.isFinite(n)) fail(`ورودی «${raw}» عدد معتبری نیست.`);
            yield* store(fr, target, { t: type === "int" && n % 1 === 0 ? "int" : "real", v: n }, s);
          }
          break;
        case "output": {
          const parts = [];
          for (const a of s.args) parts.push(/^"[^"]*"$/.test(a) ? a.slice(1, -1) : fmtVal(yield* evalE(fr, parseExpr(a))));
          yield { ev: "output", frame: fr, stmt: s, text: parts.join(" ") };
          break;
        }
        case "decl": if (!hoisted.has(s)) yield* declOne(fr, s); break; // تعریف‌های ابتدای بدنه در declare انجام شده‌اند
        case "newline": yield { ev: "newline", frame: fr, stmt: s }; break;
        case "conceptual": yield { ev: "output", frame: fr, stmt: s, text: s.text }; break;
        case "callstmt": if (s.call.name in BUILTIN && !funcs.has(s.call.name)) yield* evalE(fr, s.call); else yield* call(fr, s.call); break;
        case "return": return { value: s.value ? yield* evalE(fr, s.value) : null };
      }
    }
    return null;
  }
  function* call(caller, e) {
    const f = funcs.get(e.name) || fail(`تابع «${e.name}» وجود ندارد.`);
    if (e.args.length !== f.params.length) fail(`تعداد آرگومان‌های «${e.name}» نادرست است.`);
    if (caller.depth >= 200) fail("عمق فراخوانی از ۲۰۰ بیشتر شد (فراخوانی بازگشتی بی‌پایان؟).");
    const fr = makeFrame(f.name, caller), back = [stmtNow, flowNow];
    for (let i = 0; i < f.params.length; i++) {
      const p = f.params[i], v = yield* evalE(caller, e.args[i]);
      if (p.isArr) {
        if (v.t !== "arr" || v.slot.type !== p.type) fail(`آرگومان «${p.name}» باید آرایه‌ی ${p.type} باشد.`);
        fr.vars.set(p.name, v.slot);
      } else fr.vars.set(p.name, { type: p.type, val: yield* coerce(v, p.type) });
    }
    yield { ev: "call", frame: fr, caller, stmt: back[0] }; // پیش از تعریف‌ها، تا ردیف‌ها به ترتیبِ «پارامترها، سپس مقدارهای اولیه» ثبت شوند
    yield* declare(fr, f.body);
    const r = f.graph ? yield* execGraph(fr, f.graph) : yield* exec(fr, f.body);
    let value = null;
    if (f.ret !== "void") {
      if (!r || !r.value) fail(`تابع «${f.name}» مقداری برنگرداند.`);
      if (f.retArr) { // خودِ آرایه برمی‌گردد؛ در مقصد (B = f()) خانه‌به‌خانه کپی می‌شود
        if (r.value.t !== "arr" || r.value.slot.type !== f.ret) fail(`خروجی تابع «${f.name}» باید آرایه‌ی ${f.ret} باشد.`);
        value = r.value;
      } else value = yield* coerce(r.value, f.ret);
    }
    yield { ev: "ret", frame: fr, caller, value };
    [stmtNow, flowNow] = back;
    return value;
  }
  const main = makeFrame("main", null);
  yield { ev: "call", frame: main, caller: null };
  yield* declare(main, prog.main.body);
  if (prog.main.graph) yield* execGraph(main, prog.main.graph); else yield* exec(main, prog.main.body);
}
function runToEnd(prog, opt, stats) {
  if (opt.dec != null && opt.dec !== PRINT_DEC) { const sv = PRINT_DEC; PRINT_DEC = opt.dec; try { return runToEnd(prog, { ...opt, dec: null }, stats); } finally { PRINT_DEC = sv; } }
  const inputs = (opt.inputs || []).slice(), answers = (opt.answers || []).slice();
  const gen = runProgram(prog, opt), lines = [[]];
  let send, steps = 0;
  for (;;) {
    const { value: ev, done } = gen.next(send);
    send = undefined;
    if (done) break;
    if (ev.ev === "node") steps++;
    if (ev.ev === "input") { if (!inputs.length) throw new RunError("ورودی کافی نیست."); send = inputs.shift(); }
    else if (ev.ev === "ask") { if (!answers.length) throw new RunError("پاسخ کافی نیست."); send = answers.shift(); }
    else if (ev.ev === "output") lines[lines.length - 1].push(ev.text);
    else if (ev.ev === "newline") lines.push([]);
  }
  if (stats) stats.steps = steps;
  return lines.map(l => l.join(" ")).join("\n").replace(/\n+$/, "");
}

const FIXTURES = [
 {
  "id": "E00",
  "page": "ص۱۵–۲۷ و ۱۰۳–۱۰۴",
  "title": "تعویض چرخ پنچر (مفهومی، با دو زیرفلوچارت)",
  "code": "func void openScrew() {\n  while (\"آیا پیچ بسته‌ای باقیمانده است؟\") {\n    do \"یک پیچ را باز کن\"\n    do \"برو به پیچ بعدی\"\n  }\n  return\n}\nfunc void closeScrew() {\n  while (\"آیا پیچ بازی باقیمانده است؟\") {\n    do \"یک پیچ را ببند\"\n    do \"برو به پیچ بعدی\"\n  }\n  return\n}\nmain {\n  if (\"یدک پنچر است؟\") {\n    do \"با تعمیرگاه تماس بگیر\"\n  } else {\n    do \"جک را زیر ماشین قرار بده\"\n    call openScrew()\n    do \"چرخ پنچر را خارج کن\"\n    do \"چرخ یدک را به جای آن قرار بده\"\n    call closeScrew()\n    do \"جک را از زیر ماشین خارج کن\"\n  }\n}",
  "tests": [
   "answers=T => \"با تعمیرگاه تماس بگیر\"",
   "answers=F,T,F,T,F => \"جک را زیر ماشین قرار بده | یک پیچ را باز کن | برو به پیچ بعدی | چرخ پنچر را خارج کن | چرخ یدک را به جای آن قرار بده | یک پیچ را ببند | برو به پیچ بعدی | جک را از زیر ماشین خارج کن\""
  ]
 },
 {
  "id": "E01",
  "page": "ص۴۲",
  "title": "میانگین سه عدد صحیح",
  "code": "main {\n  decl int a, b, c\n  decl real avg\n  input(a, b, c)\n  avg = (a + b + c) / 3.0\n  output(avg)\n}",
  "tests": [
   "1 2 3 => \"2\"",
   "1 2 4 => \"2.333333\""
  ]
 },
 {
  "id": "E02",
  "page": "ص۴۲",
  "title": "محیط و مساحت مستطیل",
  "code": "main {\n  decl real L, W, P, S\n  input(L, W)\n  P = 2 * (L + W)\n  S = L * W\n  output(P, S)\n}",
  "tests": [
   "5 3 => \"16 15\"",
   "2.5 4 => \"13 10\""
  ]
 },
 {
  "id": "E03",
  "page": "ص۴۲",
  "title": "جابه‌جایی دو متغیر با متغیر کمکی",
  "code": "main {\n  decl int A, B, t\n  input(A, B)\n  t = A\n  A = B\n  B = t\n  output(A, B)\n}",
  "tests": [
   "3 8 => \"8 3\""
  ]
 },
 {
  "id": "E04",
  "page": "ص۴۲",
  "title": "جابه‌جایی بدون متغیر کمکی (فقط جمع و تفریق)",
  "code": "main {\n  decl int A, B\n  input(A, B)\n  A = A + B\n  B = A - B\n  A = A - B\n  output(A, B)\n}",
  "tests": [
   "3 8 => \"8 3\"",
   "-2 5 => \"5 -2\""
  ]
 },
 {
  "id": "E05",
  "page": "ص۴۶",
  "title": "فرد یا زوج",
  "code": "main {\n  decl int n\n  input(n)\n  if (n % 2 == 0) {\n    output(\"Even\")\n  } else {\n    output(\"Odd\")\n  }\n}",
  "tests": [
   "4 => \"Even\"",
   "7 => \"Odd\"",
   "0 => \"Even\""
  ]
 },
 {
  "id": "E06",
  "page": "ص۴۷",
  "title": "ماکزیمم دو عدد",
  "code": "main {\n  decl int a, b, max\n  input(a, b)\n  if (a > b) {\n    max = a\n  } else {\n    max = b\n  }\n  output(max)\n}",
  "tests": [
   "3 9 => \"9\"",
   "9 3 => \"9\"",
   "-5 -5 => \"-5\""
  ]
 },
 {
  "id": "E07",
  "page": "ص۴۸",
  "title": "ماکزیمم سه عدد",
  "code": "main {\n  decl int a, b, c, max\n  input(a, b, c)\n  max = a\n  if (b > max) {\n    max = b\n  }\n  if (c > max) {\n    max = c\n  }\n  output(max)\n}",
  "tests": [
   "1 2 3 => \"3\"",
   "9 2 3 => \"9\"",
   "-7 -2 -9 => \"-2\""
  ]
 },
 {
  "id": "E08",
  "page": "ص۴۹",
  "title": "ریشه‌های معادله درجه دو",
  "code": "main {\n  decl real a, b, c, d, x1, x2\n  input(a, b, c)\n  if (a == 0) {\n    output(\"Not quadratic\")\n  } else {\n    d = b * b - 4 * a * c\n    if (d > 0) {\n      x1 = (-b + sqrt(d)) / (2 * a)\n      x2 = (-b - sqrt(d)) / (2 * a)\n      output(x1, x2)\n    } else {\n      if (d == 0) {\n        x1 = -b / (2 * a)\n        output(x1)\n      } else {\n        output(\"No real root\")\n      }\n    }\n  }\n}",
  "tests": [
   "1 -5 6 => \"3 2\"",
   "1 2 1 => \"-1\"",
   "1 0 1 => \"No real root\"",
   "0 2 1 => \"Not quadratic\""
  ]
 },
 {
  "id": "E09",
  "page": "ص۵۰",
  "title": "بخش‌پذیری بر ۳ یا ۵",
  "code": "main {\n  decl int n\n  input(n)\n  if (n % 3 == 0 || n % 5 == 0) {\n    output(\"Yes\")\n  } else {\n    output(\"No\")\n  }\n}",
  "tests": [
   "9 => \"Yes\"",
   "10 => \"Yes\"",
   "7 => \"No\""
  ]
 },
 {
  "id": "E10",
  "page": "ص۵۵",
  "title": "چاپ N ستاره",
  "code": "main {\n  decl int N, i\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    output(\"*\")\n  }\n}",
  "tests": [
   "4 => \"* * * *\"",
   "0 => \"\""
  ]
 },
 {
  "id": "E11",
  "page": "ص۵۶",
  "title": "اعداد ۱ تا N",
  "code": "main {\n  decl int N, i\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    output(i)\n  }\n}",
  "tests": [
   "5 => \"1 2 3 4 5\""
  ]
 },
 {
  "id": "E12",
  "page": "ص۵۷",
  "title": "اعداد N تا ۱",
  "code": "main {\n  decl int N, i\n  input(N)\n  for (i = N; i >= 1; i = i - 1) {\n    output(i)\n  }\n}",
  "tests": [
   "5 => \"5 4 3 2 1\""
  ]
 },
 {
  "id": "E13",
  "page": "ص۵۹",
  "title": "اعداد زوج کوچکتر از N (نمونه اصلی Trace)",
  "code": "main {\n  decl int N, i\n  input(N)\n  for (i = 2; i < N; i = i + 2) {\n    output(i)\n  }\n}",
  "tests": [
   "5 => \"2 4\"",
   "2 => \"\""
  ]
 },
 {
  "id": "E14",
  "page": "ص۶۰",
  "title": "چاپ اعداد زوج سه‌رقمی",
  "code": "main {\n  decl int i\n  for (i = 100; i <= 998; i = i + 2) {\n    output(i)\n  }\n}",
  "tests": [
   "=> RANGE(100,998,2)"
  ]
 },
 {
  "id": "E15",
  "page": "ص۶۱ و ۷۳",
  "title": "مجموع ۱ تا N",
  "code": "main {\n  decl int N, i, s\n  input(N)\n  s = 0\n  for (i = 1; i <= N; i = i + 1) {\n    s = s + i\n  }\n  output(s)\n}",
  "tests": [
   "5 => \"15\"",
   "100 => \"5050\""
  ]
 },
 {
  "id": "E16",
  "page": "ص۶۲",
  "title": "مجموع اعداد زوج ۱ تا N",
  "code": "main {\n  decl int N, i, s\n  input(N)\n  s = 0\n  for (i = 2; i <= N; i = i + 2) {\n    s = s + i\n  }\n  output(s)\n}",
  "tests": [
   "10 => \"30\"",
   "7 => \"12\"",
   "1 => \"0\""
  ]
 },
 {
  "id": "E17",
  "page": "ص۶۳",
  "title": "مجموع اعداد زوج از بین N عدد ورودی",
  "code": "main {\n  decl int N, i, x, s\n  input(N)\n  s = 0\n  for (i = 1; i <= N; i = i + 1) {\n    input(x)\n    if (x % 2 == 0) {\n      s = s + x\n    }\n  }\n  output(s)\n}",
  "tests": [
   "4 3 4 6 7 => \"10\""
  ]
 },
 {
  "id": "E18",
  "page": "ص۶۴ و ۷۳",
  "title": "فاکتوریل N",
  "code": "main {\n  decl int N, i, f\n  input(N)\n  f = 1\n  for (i = 2; i <= N; i = i + 1) {\n    f = f * i\n  }\n  output(f)\n}",
  "tests": [
   "5 => \"120\"",
   "0 => \"1\""
  ]
 },
 {
  "id": "E19",
  "page": "ص۶۵",
  "title": "میانگین نمرات N دانشجو",
  "code": "main {\n  decl int N, i\n  decl real g, s, avg\n  input(N)\n  s = 0\n  for (i = 1; i <= N; i = i + 1) {\n    input(g)\n    s = s + g\n  }\n  if (N > 0) {\n    avg = s / N\n    output(avg)\n  } else {\n    output(\"No data\")\n  }\n}",
  "tests": [
   "3 12 15 18 => \"15\"",
   "2 10.5 11 => \"10.75\"",
   "0 => \"No data\""
  ]
 },
 {
  "id": "E20",
  "page": "ص۶۶ و ۸۲",
  "title": "ماکزیمم نمرات (برای اعداد منفی هم درست است)",
  "code": "main {\n  decl int N, i\n  decl real g, max\n  input(N)\n  input(max)\n  for (i = 2; i <= N; i = i + 1) {\n    input(g)\n    if (g > max) {\n      max = g\n    }\n  }\n  output(max)\n}",
  "tests": [
   "3 12 19.5 7 => \"19.5\"",
   "3 -8 -3 -11 => \"-3\""
  ]
 },
 {
  "id": "E21",
  "page": "ص۶۹",
  "title": "چاپ ارقام X (از راست به چپ)",
  "code": "main {\n  decl int X\n  input(X)\n  while (X > 0) {\n    output(X % 10)\n    X = X / 10\n  }\n}",
  "tests": [
   "369 => \"9 6 3\"",
   "100 => \"0 0 1\""
  ]
 },
 {
  "id": "E22",
  "page": "ص۷۰ و ۷۶",
  "title": "تعداد ارقام",
  "code": "main {\n  decl int X, c\n  input(X)\n  c = 1\n  while (X >= 10) {\n    X = X / 10\n    c = c + 1\n  }\n  output(c)\n}",
  "tests": [
   "48 => \"2\"",
   "369 => \"3\"",
   "7 => \"1\""
  ]
 },
 {
  "id": "E23",
  "page": "ص۷۱ و ۷۶",
  "title": "حذف ارقام صفر",
  "code": "main {\n  decl int X, r, m, d\n  input(X)\n  r = 0\n  m = 1\n  while (X > 0) {\n    d = X % 10\n    if (d != 0) {\n      r = r + d * m\n      m = m * 10\n    }\n    X = X / 10\n  }\n  output(r)\n}",
  "tests": [
   "3408 => \"348\"",
   "4009 => \"49\""
  ]
 },
 {
  "id": "E24",
  "page": "ص۷۴",
  "title": "تقریب عدد پی با N جمله",
  "code": "main {\n  decl int N, i, sign\n  decl real pi\n  input(N)\n  pi = 0\n  sign = 1\n  for (i = 1; i <= N; i = i + 1) {\n    pi = pi + sign * 4.0 / (2 * i - 1)\n    sign = -sign\n  }\n  output(pi)\n}",
  "tests": [
   "1 => \"4\"",
   "2 => \"2.666667\"",
   "4 => \"2.895238\""
  ]
 },
 {
  "id": "E25",
  "page": "ص۷۷",
  "title": "میانگین اعداد تا رسیدن به عدد منفی",
  "code": "main {\n  decl int c\n  decl real x, s, avg\n  s = 0\n  c = 0\n  input(x)\n  while (x >= 0) {\n    s = s + x\n    c = c + 1\n    input(x)\n  }\n  if (c > 0) {\n    avg = s / c\n    output(avg)\n  } else {\n    output(\"No data\")\n  }\n}",
  "tests": [
   "4 6 8 -1 => \"6\"",
   "-1 => \"No data\""
  ]
 },
 {
  "id": "E26",
  "page": "ص۸۰",
  "title": "سری x + x^2/2! + x^3/3! + … (N جمله)",
  "code": "main {\n  decl int N, i\n  decl real x, p, f, s\n  input(N, x)\n  p = 1\n  f = 1\n  s = 0\n  for (i = 1; i <= N; i = i + 1) {\n    p = p * x\n    f = f * i\n    s = s + p / f\n  }\n  output(s)\n}",
  "tests": [
   "4 2 => \"6\"",
   "3 1 => \"1.666667\""
  ]
 },
 {
  "id": "E27",
  "page": "ص۸۱",
  "title": "تبدیل مبنای ۲ به ۱۰",
  "code": "main {\n  decl int B, r, w\n  input(B)\n  r = 0\n  w = 1\n  while (B > 0) {\n    r = r + (B % 10) * w\n    w = w * 2\n    B = B / 10\n  }\n  output(r)\n}",
  "tests": [
   "1100 => \"12\"",
   "101 => \"5\"",
   "0 => \"0\""
  ]
 },
 {
  "id": "E28",
  "page": "ص۸۳",
  "title": "تعداد زوج و فرد",
  "code": "main {\n  decl int N, i, x, even, odd\n  input(N)\n  even = 0\n  odd = 0\n  for (i = 1; i <= N; i = i + 1) {\n    input(x)\n    if (x % 2 == 0) {\n      even = even + 1\n    } else {\n      odd = odd + 1\n    }\n  }\n  output(even, odd)\n}",
  "tests": [
   "5 1 2 3 4 5 => \"2 3\""
  ]
 },
 {
  "id": "E29",
  "page": "ص۸۴",
  "title": "جمله N‌اُم فیبوناچی",
  "code": "main {\n  decl int N, i, a, b, t\n  input(N)\n  a = 1\n  b = 1\n  for (i = 3; i <= N; i = i + 1) {\n    t = a + b\n    a = b\n    b = t\n  }\n  output(b)\n}",
  "tests": [
   "1 => \"1\"",
   "2 => \"1\"",
   "10 => \"55\""
  ]
 },
 {
  "id": "E30",
  "page": "ص۸۵",
  "title": "مجموع اعداد فرد سه‌رقمی",
  "code": "main {\n  decl int i, s\n  s = 0\n  for (i = 101; i <= 999; i = i + 2) {\n    s = s + i\n  }\n  output(s)\n}",
  "tests": [
   "=> \"247500\""
  ]
 },
 {
  "id": "E31",
  "page": "ص۸۶",
  "title": "تعداد مقسوم‌علیه‌ها",
  "code": "main {\n  decl int N, i, c\n  input(N)\n  c = 0\n  for (i = 1; i <= N; i = i + 1) {\n    if (N % i == 0) {\n      c = c + 1\n    }\n  }\n  output(c)\n}",
  "tests": [
   "8 => \"4\"",
   "1 => \"1\""
  ]
 },
 {
  "id": "E32",
  "page": "ص۸۷",
  "title": "تبدیل مبنای ۱۰ به ۲",
  "code": "main {\n  decl int N, r, m\n  input(N)\n  r = 0\n  m = 1\n  while (N > 0) {\n    r = r + (N % 2) * m\n    m = m * 10\n    N = N / 2\n  }\n  output(r)\n}",
  "tests": [
   "12 => \"1100\"",
   "5 => \"101\"",
   "0 => \"0\""
  ]
 },
 {
  "id": "E33",
  "page": "ص۸۸",
  "title": "مقلوب عدد",
  "code": "main {\n  decl int N, r\n  input(N)\n  r = 0\n  while (N > 0) {\n    r = r * 10 + N % 10\n    N = N / 10\n  }\n  output(r)\n}",
  "tests": [
   "593 => \"395\"",
   "120 => \"21\""
  ]
 },
 {
  "id": "E34",
  "page": "ص۸۹",
  "title": "تشخیص عدد اول",
  "code": "main {\n  decl int n, i, flag\n  input(n)\n  flag = 1\n  if (n < 2) {\n    flag = 0\n  }\n  i = 2\n  while (i * i <= n && flag == 1) {\n    if (n % i == 0) {\n      flag = 0\n    }\n    i = i + 1\n  }\n  if (flag == 1) {\n    output(\"Yes, it is prime\")\n  } else {\n    output(\"No, it is not prime\")\n  }\n}",
  "tests": [
   "13 => \"Yes, it is prime\"",
   "9 => \"No, it is not prime\"",
   "1 => \"No, it is not prime\"",
   "2 => \"Yes, it is prime\""
  ]
 },
 {
  "id": "E35",
  "page": "ص۹۲",
  "title": "جدول ضرب",
  "code": "main {\n  decl int i, j\n  for (i = 1; i <= 10; i = i + 1) {\n    for (j = 1; j <= 10; j = j + 1) {\n      output(i * j)\n    }\n    newline\n  }\n}",
  "tests": [
   "=> TABLE"
  ]
 },
 {
  "id": "E36",
  "page": "ص۹۳",
  "title": "مثلث ستاره",
  "code": "main {\n  decl int N, i, j\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    for (j = 1; j <= i; j = j + 1) {\n      output(\"*\")\n    }\n    newline\n  }\n}",
  "tests": [
   "5 => \"*\\n* *\\n* * *\\n* * * *\\n* * * * *\""
  ]
 },
 {
  "id": "E37",
  "page": "ص۹۴",
  "title": "مثلث وارونه",
  "code": "main {\n  decl int N, i, j\n  input(N)\n  for (i = N; i >= 1; i = i - 1) {\n    for (j = 1; j <= i; j = j + 1) {\n      output(\"*\")\n    }\n    newline\n  }\n}",
  "tests": [
   "5 => \"* * * * *\\n* * * *\\n* * *\\n* *\\n*\""
  ]
 },
 {
  "id": "E38",
  "page": "ص۹۵",
  "title": "الگوی لوزی نیمه",
  "code": "main {\n  decl int N, i, j\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    for (j = 1; j <= i; j = j + 1) {\n      output(\"*\")\n    }\n    newline\n  }\n  for (i = N - 1; i >= 1; i = i - 1) {\n    for (j = 1; j <= i; j = j + 1) {\n      output(\"*\")\n    }\n    newline\n  }\n}",
  "tests": [
   "5 => \"*\\n* *\\n* * *\\n* * * *\\n* * * * *\\n* * * *\\n* * *\\n* *\\n*\""
  ]
 },
 {
  "id": "E39",
  "page": "ص۹۶",
  "title": "هرم عددی",
  "code": "main {\n  decl int N, i, j\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    for (j = 1; j <= i; j = j + 1) {\n      output(j)\n    }\n    for (j = i - 1; j >= 1; j = j - 1) {\n      output(j)\n    }\n    newline\n  }\n}",
  "tests": [
   "5 => \"1\\n1 2 1\\n1 2 3 2 1\\n1 2 3 4 3 2 1\\n1 2 3 4 5 4 3 2 1\""
  ]
 },
 {
  "id": "E40",
  "page": "ص۹۷ و ۱۰۷",
  "title": "تعداد ارقام هر یک از N عدد (با زیرفلوچارت countDigit)",
  "code": "func int countDigit(int x) {\n  decl int c\n  c = 1\n  while (x >= 10) {\n    x = x / 10\n    c = c + 1\n  }\n  return(c)\n}\nmain {\n  decl int N, i, x, c\n  input(N)\n  for (i = 1; i <= N; i = i + 1) {\n    input(x)\n    c = countDigit(x)\n    output(c)\n  }\n}",
  "tests": [
   "3 5 120 48 => \"1 3 2\""
  ]
 },
 {
  "id": "E41",
  "page": "ص۹۸ و ۱۰۹",
  "title": "بیشترین تعداد ارقام",
  "code": "func int countDigit(int x) {\n  decl int c\n  c = 1\n  while (x >= 10) {\n    x = x / 10\n    c = c + 1\n  }\n  return(c)\n}\nmain {\n  decl int N, i, x, c, max\n  input(N)\n  max = 0\n  for (i = 1; i <= N; i = i + 1) {\n    input(x)\n    c = countDigit(x)\n    if (c > max) {\n      max = c\n    }\n  }\n  output(max)\n}",
  "tests": [
   "5 78 6 775 569 99 => \"3\""
  ]
 },
 {
  "id": "E42",
  "page": "ص۱۳۱",
  "title": "عددی که بیشترین تعداد رقم را دارد",
  "code": "func int countDigit(int x) {\n  decl int c\n  c = 1\n  while (x >= 10) {\n    x = x / 10\n    c = c + 1\n  }\n  return(c)\n}\nmain {\n  decl int N, i, x, c, max, best\n  input(N)\n  max = 0\n  for (i = 1; i <= N; i = i + 1) {\n    input(x)\n    c = countDigit(x)\n    if (c > max) {\n      max = c\n      best = x\n    }\n  }\n  output(best)\n}",
  "tests": [
   "5 78 6 775 569 99 => \"775\""
  ]
 },
 {
  "id": "E43",
  "page": "ص۹۹",
  "title": "مجموع سری ۱ + (۱+۲+۳) + … (N فرد)",
  "code": "main {\n  decl int N, i, t, s\n  input(N)\n  t = 0\n  s = 0\n  for (i = 1; i <= N; i = i + 1) {\n    t = t + i\n    if (i % 2 == 1) {\n      s = s + t\n    }\n  }\n  output(s)\n}",
  "tests": [
   "1 => \"1\"",
   "5 => \"22\"",
   "7 => \"50\""
  ]
 },
 {
  "id": "E44",
  "page": "ص۱۰۰ و ۱۱۱",
  "title": "اول بودن هر یک از N عدد",
  "code": "func int isPrime(int n) {\n  decl int i, flag\n  flag = 1\n  if (n < 2) {\n    flag = 0\n  }\n  i = 2\n  while (i * i <= n && flag == 1) {\n    if (n % i == 0) {\n      flag = 0\n    }\n    i = i + 1\n  }\n  return(flag)\n}\nmain {\n  decl int N, k, x, p\n  input(N)\n  for (k = 1; k <= N; k = k + 1) {\n    input(x)\n    p = isPrime(x)\n    if (p == 1) {\n      output(\"Yes, it is prime\")\n    } else {\n      output(\"No, it is not prime\")\n    }\n    newline\n  }\n}",
  "tests": [
   "3 7 8 11 => \"Yes, it is prime\\nNo, it is not prime\\nYes, it is prime\""
  ]
 },
 {
  "id": "E45",
  "page": "ص۱۱۰",
  "title": "زیرفلوچارت MyPower و محاسبه عبارت",
  "code": "func int MyPower(int a, int b) {\n  decl int i, r\n  r = 1\n  for (i = 1; i <= b; i = i + 1) {\n    r = r * a\n  }\n  return(r)\n}\nmain {\n  decl int a, b, c\n  decl real y\n  input(a, b, c)\n  y = (MyPower(a, 5) + MyPower(2, c + 1) + MyPower(b - 2, 4) + 24) / 5.0\n  output(y)\n}",
  "tests": [
   "2 4 2 => \"16\"",
   "1 2 0 => \"5.4\""
  ]
 },
 {
  "id": "E46",
  "page": "ص۱۱۲",
  "title": "مجموع اعداد اول دو رقمی",
  "code": "func int isPrime(int n) {\n  decl int i, flag\n  flag = 1\n  if (n < 2) {\n    flag = 0\n  }\n  i = 2\n  while (i * i <= n && flag == 1) {\n    if (n % i == 0) {\n      flag = 0\n    }\n    i = i + 1\n  }\n  return(flag)\n}\nmain {\n  decl int n, s, p\n  s = 0\n  for (n = 10; n <= 99; n = n + 1) {\n    p = isPrime(n)\n    if (p == 1) {\n      s = s + n\n    }\n  }\n  output(s)\n}",
  "tests": [
   "=> \"1043\""
  ]
 },
 {
  "id": "E47",
  "page": "ص۱۲۶",
  "title": "عدد کامل با زیرفلوچارت sumDivisor",
  "code": "func int sumDivisor(int n) {\n  decl int i, s\n  s = 0\n  for (i = 1; i <= n; i = i + 1) {\n    if (n % i == 0) {\n      s = s + i\n    }\n  }\n  return(s)\n}\nmain {\n  decl int n, s\n  input(n)\n  s = sumDivisor(n)\n  if (s - n == n) {\n    output(\"YES\")\n  } else {\n    output(\"No\")\n  }\n}",
  "tests": [
   "6 => \"YES\"",
   "28 => \"YES\"",
   "8 => \"No\"",
   "1 => \"No\""
  ]
 },
 {
  "id": "E48",
  "page": "ص۱۳۰",
  "title": "مجموع تعداد مقسوم‌علیه‌های N عدد",
  "code": "func int CountDivisor(int n) {\n  decl int i, c\n  c = 0\n  for (i = 1; i <= n; i = i + 1) {\n    if (n % i == 0) {\n      c = c + 1\n    }\n  }\n  return(c)\n}\nmain {\n  decl int N, k, x, s, c\n  input(N)\n  s = 0\n  for (k = 1; k <= N; k = k + 1) {\n    input(x)\n    c = CountDivisor(x)\n    s = s + c\n  }\n  output(s)\n}",
  "tests": [
   "3 6 16 2 => \"11\""
  ]
 },
 {
  "id": "E49",
  "page": "ص۱۲۰",
  "title": "نمرات ≥۱۰ و سپس نمرات <۱۰ (N≤۵۰)",
  "code": "main {\n  decl int N, i\n  decl real G[50]\n  input(N)\n  for (i = 0; i < N; i = i + 1) {\n    input(G[i])\n  }\n  for (i = 0; i < N; i = i + 1) {\n    if (G[i] >= 10) {\n      output(G[i])\n    }\n  }\n  newline\n  for (i = 0; i < N; i = i + 1) {\n    if (G[i] < 10) {\n      output(G[i])\n    }\n  }\n}",
  "tests": [
   "5 12 8 10 3.5 19 => \"12 10 19\\n8 3.5\""
  ]
 },
 {
  "id": "E50",
  "page": "ص۱۲۱",
  "title": "جستجوی خطی در آرایه داده‌شده",
  "code": "main {\n  decl int Ary[12] = {10, 92, 4, 85, 7, 18, 10, 54, 4, 26, 7, 4}\n  decl int x, i, pos\n  input(x)\n  pos = -1\n  i = 0\n  while (i < 12 && pos == -1) {\n    if (Ary[i] == x) {\n      pos = i\n    }\n    i = i + 1\n  }\n  output(pos)\n}",
  "tests": [
   "4 => \"2\"",
   "18 => \"5\"",
   "42 => \"-1\""
  ]
 },
 {
  "id": "E51",
  "page": "ص۱۲۲",
  "title": "برعکس کردن آرایه",
  "code": "main {\n  decl int Ary[100]\n  decl int N, i, t\n  input(N)\n  for (i = 0; i < N; i = i + 1) {\n    input(Ary[i])\n  }\n  for (i = 0; i < N / 2; i = i + 1) {\n    t = Ary[i]\n    Ary[i] = Ary[N - 1 - i]\n    Ary[N - 1 - i] = t\n  }\n  for (i = 0; i < N; i = i + 1) {\n    output(Ary[i])\n  }\n}",
  "tests": [
   "7 10 92 4 85 7 18 5 => \"5 18 7 85 4 92 10\"",
   "4 1 2 3 4 => \"4 3 2 1\""
  ]
 },
 {
  "id": "E52",
  "page": "ص۱۲۳",
  "title": "افزودن d به نمرات تا بیشینه ۲۰ شود",
  "code": "main {\n  decl real Grades[50]\n  decl real max, d\n  decl int N, i\n  input(N)\n  for (i = 0; i < N; i = i + 1) {\n    input(Grades[i])\n  }\n  max = Grades[0]\n  for (i = 1; i < N; i = i + 1) {\n    if (Grades[i] > max) {\n      max = Grades[i]\n    }\n  }\n  d = 20 - max\n  for (i = 0; i < N; i = i + 1) {\n    Grades[i] = Grades[i] + d\n    output(Grades[i])\n  }\n}",
  "tests": [
   "3 12 17 9.5 => \"15 20 12.5\""
  ]
 },
 {
  "id": "E53",
  "page": "ص۱۲۴",
  "title": "ادغام دو آرایه مرتب (تابعی)",
  "code": "func void merge(int A[100], int N, int B[100], int M, int C[200]) {\n  decl int i, j, k\n  i = 0\n  j = 0\n  for (k = 0; k < N + M; k = k + 1) {\n    if (j >= M) {\n      C[k] = A[i]\n      i = i + 1\n    } else {\n      if (i >= N) {\n        C[k] = B[j]\n        j = j + 1\n      } else {\n        if (A[i] <= B[j]) {\n          C[k] = A[i]\n          i = i + 1\n        } else {\n          C[k] = B[j]\n          j = j + 1\n        }\n      }\n    }\n  }\n  return\n}\nmain {\n  decl int A[100], B[100], C[200]\n  decl int N, M, i\n  input(N)\n  for (i = 0; i < N; i = i + 1) {\n    input(A[i])\n  }\n  input(M)\n  for (i = 0; i < M; i = i + 1) {\n    input(B[i])\n  }\n  call merge(A, N, B, M, C)\n  for (i = 0; i < N + M; i = i + 1) {\n    output(C[i])\n  }\n}",
  "tests": [
   "3 1 4 9 4 2 3 10 11 => \"1 2 3 4 9 10 11\"",
   "0 2 5 6 => \"5 6\""
  ]
 },
 {
  "id": "E54",
  "page": "ص۱۳۳",
  "title": "کمینه آرایه (تابع)",
  "code": "func real minimum(real Nums[100], int N) {\n  decl real m\n  decl int i\n  m = Nums[0]\n  for (i = 1; i < N; i = i + 1) {\n    if (Nums[i] < m) {\n      m = Nums[i]\n    }\n  }\n  return(m)\n}\nmain {\n  decl real Nums[100]\n  decl real m\n  decl int N, i\n  input(N)\n  for (i = 0; i < N; i = i + 1) {\n    input(Nums[i])\n  }\n  m = minimum(Nums, N)\n  output(m)\n}",
  "tests": [
   "4 5 -2.5 9 0 => \"-2.5\""
  ]
 },
 {
  "id": "E55",
  "page": "ص۱۳۴",
  "title": "تابع linearSearch و برنامه main",
  "code": "func int linearSearch(int A[12], int N, int x) {\n  decl int i, pos\n  pos = -1\n  i = 0\n  while (i < N && pos == -1) {\n    if (A[i] == x) {\n      pos = i\n    }\n    i = i + 1\n  }\n  return(pos)\n}\nmain {\n  decl int Ary[12] = {10, 92, 4, 85, 7, 18, 10, 54, 4, 26, 7, 4}\n  decl int targets[4] = {92, 4, 26, 105}\n  decl int k, p\n  for (k = 0; k < 4; k = k + 1) {\n    p = linearSearch(Ary, 12, targets[k])\n    output(p)\n  }\n}",
  "tests": [
   "=> \"1 2 9 -1\""
  ]
 },
 {
  "id": "E56",
  "page": "ص۱۳۵",
  "title": "تابع binarySearch (اولین وقوع) و برنامه main",
  "code": "func int binarySearch(int A[12], int N, int x) {\n  decl int lo, hi, mid, pos\n  lo = 0\n  hi = N - 1\n  pos = -1\n  while (lo <= hi) {\n    mid = (lo + hi) / 2\n    if (A[mid] == x) {\n      pos = mid\n      hi = mid - 1\n    } else {\n      if (A[mid] < x) {\n        lo = mid + 1\n      } else {\n        hi = mid - 1\n      }\n    }\n  }\n  return(pos)\n}\nmain {\n  decl int Ary[12] = {4, 7, 9, 18, 39, 54, 65, 70, 150, 240, 269, 402}\n  decl int targets[6] = {4, 54, 18, 269, 8, 210}\n  decl int k, p\n  for (k = 0; k < 6; k = k + 1) {\n    p = binarySearch(Ary, 12, targets[k])\n    output(p)\n  }\n}",
  "tests": [
   "=> \"0 5 3 10 -1 -1\""
  ]
 },
 {
  "id": "E57",
  "page": "ص۱۳۶",
  "title": "مرتب‌سازی حبابی (تابع)",
  "code": "func void bubbleSort(int A[12], int N) {\n  decl int i, j, t\n  for (i = 0; i < N - 1; i = i + 1) {\n    for (j = 0; j < N - 1 - i; j = j + 1) {\n      if (A[j] > A[j + 1]) {\n        t = A[j]\n        A[j] = A[j + 1]\n        A[j + 1] = t\n      }\n    }\n  }\n  return\n}\nmain {\n  decl int Ary[12] = {10, 92, 4, 85, 7, 18, 10, 54, 4, 26, 7, 4}\n  decl int i\n  call bubbleSort(Ary, 12)\n  for (i = 0; i < 12; i = i + 1) {\n    output(Ary[i])\n  }\n}",
  "tests": [
   "=> \"4 4 4 7 7 10 10 18 26 54 85 92\""
  ]
 },
 {
  "id": "E58",
  "page": "ص۱۱۸",
  "title": "مقداردهی و محاسبه با آرایه",
  "code": "main {\n  decl int A[6]\n  decl int x, b\n  x = 3\n  A[0] = 10\n  A[2] = 4\n  A[5] = x * 7\n  A[0] = A[0] * 2\n  b = A[2] * 3 + A[5]\n  A[4] = b - A[0]\n  output(A[0], A[2], A[4], A[5], b)\n}",
  "tests": [
   "=> \"20 4 13 21 33\""
  ]
 },
 {
  "id": "E59",
  "page": "ص۳۰",
  "title": "دنبال کردن انتساب‌ها",
  "code": "main {\n  decl int A, B, C\n  A = 3\n  B = 4\n  C = A + B\n  A = B\n  C = A + B\n  B = B * C\n  output(A, B, C)\n}",
  "tests": [
   "=> \"4 32 8\""
  ]
 }
];

// expose to UI namespace

// ================= UI =================
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
