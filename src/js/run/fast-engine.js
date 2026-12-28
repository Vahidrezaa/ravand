/* ---------- موتور کامپایلریِ «اجرای سریع» — همان معنای مفسر، ولی به‌صورت JS بومی ----------
   runFast برای برنامه‌های کامپایل‌شدنی (نه مفهومی، بدون نقطه‌توقف، اجرای تازه) از این موتور
   می‌رود؛ در کوچک‌ترین تردید همان مسیر مفسر اجرا می‌شود و دلیلش (compileWhy) به کاربر گفته می‌شود. */
const LIMIT_MSG = "بیش از " + FAST_LIMIT.toLocaleString("fa-IR") + " گام اجرا شد. اگر حلقه یا بازگشتِ بی‌پایان داری، همان است؛ اگر برنامه‌ات فقط سنگین است (مثل فیبوناچیِ بازگشتی با ورودی بزرگ)، از «اجرای سریع» استفاده کن.";
let CURC = null; // بافتِ اجرای کامپایل‌شده‌ی جاری
const CH = {
  err(msg) { const C = CURC; throw new RunError(msg, C ? (C.stmts[C.cur] || null) : null, C ? (C.sflows[C.cur] || null) : null); },
  ue(n) { CH.err("متغیر «" + n + "» هنوز مقداردهی نشده است."); },
  ichk(v) { if (!(Math.abs(v) <= 9007199254740991)) CH.err(v !== v || Math.abs(v) === Infinity ? "حاصل محاسبه عدد معتبری نیست (سرریز)." : INT_MSG); return v === 0 ? 0 : v; },
  chk(v) { if (!Number.isFinite(v)) CH.err("حاصل محاسبه عدد معتبری نیست (سرریز)."); return v === 0 ? 0 : v; },
  idiv(a, b) { if (b === 0) CH.err("تقسیم بر صفر."); const r = Math.trunc(a / b); if (!Number.isFinite(r)) CH.err("حاصل محاسبه عدد معتبری نیست (سرریز)."); return r === 0 ? 0 : r; },
  fdiv(a, b) { if (b === 0) CH.err("تقسیم بر صفر."); const r = a / b; if (!Number.isFinite(r)) CH.err("حاصل محاسبه عدد معتبری نیست (سرریز)."); return r === 0 ? 0 : r; },
  imod(a, b) { if (b === 0) CH.err("باقیمانده بر صفر."); return a % b; },
  ipow(a, b, isInt) { const r = Math.pow(a, b); if (!Number.isFinite(r)) CH.err("حاصل محاسبه عدد معتبری نیست (سرریز)."); if (isInt && Math.abs(r) > 9007199254740991) CH.err(INT_MSG); return r === 0 ? 0 : r; },
  ti(v) { const C = CURC; if (v % 1 !== 0 && !C.warned) { C.warned = true; toast("بخش اعشاری هنگام انتساب به متغیر صحیح حذف شد."); } const r = Math.trunc(v); if (Math.abs(r) > 9007199254740991) CH.err(INT_MSG); return r === 0 ? 0 : r; },
  f6(v) { if (Math.abs(v) >= 1e21) return BigInt(v).toString(); return fmtReal(v); },
  fi(v) { return String(v); },
  /* عبارت‌های «توانِ صحیح با توانِ متغیر» نوعشان فقط در زمان اجرا معلوم می‌شود؛ همانند
     مفسر با جعبه‌ی {t, v} کار می‌کنند (بقیه‌ی عبارت‌ها عدد خالص‌اند و سریع می‌مانند) */
  bmk(t, v) { if (!Number.isFinite(v)) CH.err("حاصل محاسبه عدد معتبری نیست (سرریز)."); if (t === "int" && Math.abs(v) > 9007199254740991) CH.err(INT_MSG); return { t: t, v: v === 0 ? 0 : v }; },
  bnum(v) { if (!v || (v.t !== "int" && v.t !== "real")) CH.err("عملوند باید عدد باشد."); return v; },
  bbin(op, a, b) {
    a = CH.bnum(a); b = CH.bnum(b);
    const int = a.t === "int" && b.t === "int", t = int ? "int" : "real";
    switch (op) {
      case "+": return CH.bmk(t, a.v + b.v);
      case "-": return CH.bmk(t, a.v - b.v);
      case "*": return CH.bmk(t, a.v * b.v);
      case "/": if (b.v === 0) CH.err("تقسیم بر صفر."); return CH.bmk(t, int ? Math.trunc(a.v / b.v) : a.v / b.v);
      case "%": if (!int) CH.err("عملگر % فقط برای اعداد صحیح است."); if (b.v === 0) CH.err("باقیمانده بر صفر."); return CH.bmk("int", a.v % b.v);
      case "^": { const r = Math.pow(a.v, b.v); return CH.bmk(int && Number.isInteger(r) ? "int" : "real", r); }
      case "<": return CH.bmk("int", +(a.v < b.v));
      case "<=": return CH.bmk("int", +(a.v <= b.v));
      case ">": return CH.bmk("int", +(a.v > b.v));
      case ">=": return CH.bmk("int", +(a.v >= b.v));
      case "==": return CH.bmk("int", +(a.v === b.v));
      case "!=": return CH.bmk("int", +(a.v !== b.v));
    }
    CH.err("عملگر ناشناخته: " + op);
  },
  bneg(a) { a = CH.bnum(a); return CH.bmk(a.t, -a.v); },
  bnot(a) { a = CH.bnum(a); return CH.bmk("int", a.v === 0 ? 1 : 0); },
  babs(a) { a = CH.bnum(a); return CH.bmk(a.t, Math.abs(a.v)); },
  bmin(a, b) { a = CH.bnum(a); b = CH.bnum(b); return CH.bmk(a.t === "real" || b.t === "real" ? "real" : "int", Math.min(a.v, b.v)); },
  bmax(a, b) { a = CH.bnum(a); b = CH.bnum(b); return CH.bmk(a.t === "real" || b.t === "real" ? "real" : "int", Math.max(a.v, b.v)); },
  bsv(v, ty) { v = CH.bnum(v); if (ty === "int" && v.t === "real") { const C = CURC; if (v.v % 1 !== 0 && !C.warned) { C.warned = true; toast("بخش اعشاری هنگام انتساب به متغیر صحیح حذف شد."); } return CH.bmk("int", Math.trunc(v.v)).v; } return v.v; },
  bidx(v) { v = CH.bnum(v); if (v.t !== "int") CH.err("اندیس آرایه باید عدد صحیح باشد."); return v.v; },
  bfmt(v) { return fmtVal(CH.bnum(v)); },
  ag(A, i, n) { if (i < 0 || i >= A.length) CH.err("اندیس " + i + " برای «" + n + "» خارج از محدوده است (طول " + A.length + "؛ خانه‌ها از 0 تا " + (A.length - 1) + ")."); const c = A[i]; if (c === undefined) CH.err("خانه‌ی " + n + "[" + i + "] هنوز مقداردهی نشده است."); return c; },
  asgix(A, val, idx, n, ty, boxed, si) {
    if (idx < 0 || idx >= A.length) CH.err("اندیس " + idx + " برای «" + n + "» خارج از محدوده است (طول " + A.length + "؛ خانه‌ها از 0 تا " + (A.length - 1) + ").");
    const v = boxed ? CH.bsv(val, ty) : (ty === "int" ? CH.ti(val) : val);
    A[idx] = v;
    const C = CURC; C.evc++; if (C.skip > 0) { C.skip--; return; }
    if (R.rows.length < ROW_HEAD) record({ kind: "assign", frame: C.fr[C.fr.length - 1], name: n + "[" + idx + "]", val: ty === "real" ? CH.f6(v) : CH.fi(v), stmt: C.stmts[si] }); else R.omitted++;
  },
  at(i) { CURC.cur = i; }, // مقداردهیِ تعریف‌ها گام نیست؛ فقط جای خطا
  st(i) { const C = CURC; C.cur = i; if (++C.s > C.maxSteps) CH.err(LIMIT_MSG); if ((C.s & 1048575) === 0 && performance.now() - C.t0 > FAST_TIME * 1000) CH.err(TIME_MSG(C.s, FAST_TIME)); },
  asg(n, v, isReal, si) { const C = CURC; C.evc++; if (C.skip > 0) { C.skip--; return; }
    if (R.rows.length < ROW_HEAD) record({ kind: "assign", frame: C.fr[C.fr.length - 1], name: n, val: isReal ? CH.f6(v) : CH.fi(v), stmt: C.stmts[si] }); else R.omitted++; },
  cnd(text, r, si) { const C = CURC; C.evc++; if (C.skip > 0) { C.skip--; return; }
    if (R.rows.length < ROW_HEAD) record({ kind: "cond", frame: C.fr[C.fr.length - 1], cond: text, result: r, stmt: C.stmts[si] }); else R.omitted++; },
  out(text, si) { const C = CURC; C.evc++; if (C.skip > 0) { C.skip--; return; }
    R.lines[R.lines.length - 1].push(text);
    if (R.rows.length < ROW_HEAD) record({ kind: "output", frame: C.fr[C.fr.length - 1], text: text, stmt: C.stmts[si] }); else R.omitted++; },
  nl(si) { const C = CURC; C.evc++; if (C.skip > 0) { C.skip--; return; }
    R.lines.push([]);
    if (R.rows.length < ROW_HEAD) record({ kind: "output", frame: C.fr[C.fr.length - 1], text: "⏎", stmt: C.stmts[si] }); else R.omitted++; },
  ci(fidx, si, params) { const C = CURC, id = ++C.fid;
    // در بازپخشِ پس از ورودی، همان شیءِ قابی که در ردیف‌های قبلی ثبت شده دوباره استفاده می‌شود (تا خروجیِ تابع روی آن بنشیند)
    const fr = (C.skip > 0 && C.kept.get(id)) || { id, fn: C.flows[fidx], vars: new Map(C.decls[fidx].map(d => [d[0], { type: d[1], cells: d[2] ? [] : null, val: null }])), parent: C.fr[C.fr.length - 1], ret: undefined, retReal: false, retArr: false, at: 0 };
    fr.at = C.cur; // پس از بازگشت، خطای بعدیِ همان دستور روی خودش نشان داده شود
    C.evc++; if (C.skip > 0) C.skip--; else { if (R.rows.length < ROW_HEAD) { record({ kind: "call", frame: C.fr[C.fr.length - 1], child: fr, stmt: C.stmts[si] }); C.kept.set(id, fr); } else R.omitted++; }
    for (const p of params) { C.evc++; if (C.skip > 0) { C.skip--; continue; }
      if (R.rows.length < ROW_HEAD) record({ kind: "assign", frame: fr, name: p[0], val: p[2] ? CH.f6(p[1]) : CH.fi(p[1]) }); else R.omitted++; }
    C.fr.push(fr); R.frame = fr; },
  co(v, real) { const C = CURC, f = C.fr.pop(); R.frame = C.fr[C.fr.length - 1]; C.cur = f.at; if (v !== undefined) { f.ret = v; f.retReal = real === 1; f.retArr = Array.isArray(v); } },
  asgarr(dst, src, n, ty, si) { // کپیِ آرایه‌ی برگشتی تابع در آرایه‌ی مقصد — خانه‌به‌خانه، مثل خودِ مفسر
    if (!src) CH.err("خروجی تابع آرایه نیست.");
    if (src.length > dst.length) CH.err("آرایه‌ی برگشتی (" + src.length + " خانه) در «" + n + "» (طول " + dst.length + ") جا نمی‌شود.");
    const C = CURC;
    for (let i = 0; i < src.length; i++) {
      const had = dst[i];
      dst[i] = src[i];
      if (had == null && src[i] == null) continue; // خانه‌ی خالی→خالی ردیف نمی‌خواهد (مثل مفسر)
      C.evc++; if (C.skip > 0) { C.skip--; continue; }
      if (R.rows.length < ROW_HEAD) record({ kind: "assign", frame: C.fr[C.fr.length - 1], name: n + "[" + i + "]", val: dst[i] === undefined ? "" : ty === "real" ? CH.f6(dst[i]) : CH.fi(dst[i]), stmt: C.stmts[si] }); else R.omitted++;
    }
  },
  snap(fidx, depth, vals) { const C = CURC, fr = C.fr[depth], dm = C.dmaps[fidx], late = C.late[fidx]; // مقدارِ نهاییِ متغیرها برای برگه‌ی «متغیرها»
    for (const k in vals) { const d = dm[k], v = vals[k];
      if (v === undefined && late.includes(k)) { fr.vars.delete(k); continue; } // هنوز به تعریفش نرسیده (مثل مفسر در فهرست نیست)
      fr.vars.set(k, d[1] ? { type: d[0], cells: v ? Array.from(v, x => x === undefined ? null : { t: d[0], v: x }) : new Array(d[2] >= 1 && d[2] <= 100000 ? d[2] : 0).fill(null) } : { type: d[0], val: v === undefined || v === null ? null : { t: d[0], v } }); } },
  di(name, v, real, si) { const C = CURC, arr = (R.inits || (R.inits = [])); // مقدارِ اولیه‌ی تعریف متغیر برای «جدول درسی» (مثل رویداد decl مفسر)
    arr.push({ frame: C.fr[C.fr.length - 1], name, val: real ? CH.f6(v) : CH.fi(v), stmt: si == null ? null : C.stmts[si] });
    if (arr.length > ROW_HEAD + ROW_TAIL) arr.splice(ROW_HEAD, arr.length - ROW_HEAD - ROW_TAIL);
    C.evc++; if (C.skip > 0) { C.skip--; return; } // بازپخشِ پس از ورودی: قبلاً ضبط شده
    if (R.rows.length < ROW_HEAD) record({ kind: "assign", frame: C.fr[C.fr.length - 1], name, val: real ? CH.f6(v) : CH.fi(v), stmt: si == null ? null : C.stmts[si], declInit: true }); else R.omitted++; }, // همان مقدار برای «جدول دقیق» (مفسر هم declInit می‌فرستد)
  ci0() { const C = CURC; C.fr = [C.mainFr]; R.frame = C.mainFr; },
  inp(name) { const C = CURC;
    if (C.cursor >= C.journal.length) { // ورودی تازه لازم است → مودال؛ سپس کل اجرا با ژورنالِ کامل تکرار می‌شود
      const e = new Error("ورودی لازم است"); e.__needInput = name; throw e; }
    const raw = C.journal[C.cursor++], t = String(raw).trim(), n = Number(t);
    if (t === "" || !Number.isFinite(n)) CH.err("ورودی «" + raw + "» عدد معتبری نیست.");
    return n; },
};
let compileWhy = ""; // چرا آخرین compileProgram نشد (برای پیام به کاربر)
function compileProgram(prog) { /* مدل → تابع JS؛ در صورت کوچک‌ترین تردید null (بازگشت به مفسر) */
  compileWhy = "";
  try {
    const NC = why => ({ nc: why }); // پرتاب داخلی «کامپایل نشد»
    const unknown = () => NC("ساختاری در برنامه هست که موتور کامپایلی پشتیبانی نمی‌کند");
    const noVar = name => NC("متغیر «" + name + "» جایی استفاده شده که تعریفش دیده نمی‌شود (قبل از تعریف، یا بیرون از بلوک خودش)");
    const funcsMap = new Map(prog.funcs.map(f => [f.name, f]));
    const flowsDef = [{ name: "main", params: [], body: prog.main.body, ret: null, retArr: false }].concat(prog.funcs.map(f => ({ name: f.name, params: f.params, body: f.body, ret: f.ret, retArr: !!f.retArr })));
    const stmts = [], sIdx = new Map(), sflows = [], flows = [], decls = [], fidxOf = new Map();
    const late = [];
    const flCtx = flowsDef.map((fl, fi) => {
      // تعریف‌هایی که مثل مفسر «وقتی به آن‌ها رسیدیم» انجام می‌شوند: داخل بلوک، یا دیرهنگام و دارای مقدار
      const deferred = new Set(), declStmts = [];
      walkStmts(fl.body, (s, depth, parent) => {
        if ((s.k === "if" || s.k === "while") && s.cond.k === "concept") throw NC("برنامه شرطِ متنی («" + s.cond.text + "») دارد که جوابش را باید خودت بدهی");
        if (!sIdx.has(s)) { sIdx.set(s, stmts.length); stmts.push(s); sflows.push(fl.name); }
        if (parent && parent.k === "multi") return; // سطرهای یک شکل با خود شکل بررسی می‌شوند
        if (declRowsOf(s).length) { declStmts.push(s); if (!fl.body.includes(s) || lateDecl(fl.body, s)) deferred.add(s); }
      });
      const scope = new Map(), hidden = new Set();
      fl.params.forEach(p => scope.set(p.name, { type: p.type, isArr: p.isArr, param: true }));
      for (const s of declStmts) for (const row of declRowsOf(s)) for (const v of row.vars) {
        const old = scope.get(v.name), isArr = v.arrLen != null;
        if (old && (old.type !== v.type || old.isArr !== isArr || old.param)) throw NC("متغیر «" + v.name + "» دو بار با دو نوع متفاوت تعریف شده است");
        scope.set(v.name, { type: v.type, isArr, param: false, len: isArr ? v.arrLen : 0 });
        if (deferred.has(s)) hidden.add(v.name);
      }
      flows.push(fl.name); fidxOf.set(fl.name, fi); late[fi] = [...hidden];
      decls.push([...scope].map(x => [x[0], x[1].type, x[1].isArr, x[1].len]));
      // look: متغیرِ دیرتعریف‌شده فقط بعد از تعریفش (و داخل همان بلوک) دیده می‌شود
      const look = function (name) { const d = scope.get(name); if (!d || this.hidden.has(name)) throw noVar(name); return d; };
      return { scope, look, hidden, deferred, ret: fl.ret, retArr: !!fl.retArr, fi, n: 0, decl: [], si: -1, loops: [] };
    });
    const after = (vals, msg) => "(" + vals.map(v => v + ", ").join("") + "CH.err(" + JSON.stringify(msg) + "))";
    const asIdx = I => I.t === "poly" ? { c: "CH.bidx(" + I.c + ")", t: "int" } : I;
    const tmp = ctx => { const t = "__t" + ctx.n++; ctx.decl.push(t); return t; };
    const val = A => A.t === "poly" ? "(" + A.c + ").v" : A.c;
    const wrap = A => A.t === "poly" ? A.c : 'CH.bmk("' + A.t + '", ' + A.c + ")";
    const Q1 = s => JSON.stringify(s);
    function coerceE(A, ty) {
      if (A.t === "poly") return { c: "CH.bsv(" + A.c + ", " + Q1(ty) + ")", t: ty };
      if (ty === "int" && A.t === "real") return { c: "CH.ti(" + A.c + ")", t: "int" };
      return { c: A.c, t: ty === "real" ? "real" : A.t };
    }
    function emitE(e, ctx) { // خروجی: { c: کد، t: int|real|poly|arr|str }
      const scope = ctx.scope;
      switch (e.k) {
        case "num": { const real = e.text.includes(".");
          if (!Number.isFinite(e.v)) return { c: "CH.err(" + Q1("حاصل محاسبه عدد معتبری نیست (سرریز).") + ")", t: real ? "real" : "int" };
          if (!real && Math.abs(e.v) > 9007199254740991) return { c: "CH.err(INT_MSG)", t: "int" }; // مثل مفسر
          return { c: "(" + e.v + ")", t: real ? "real" : "int" }; }
        case "str": return { c: Q1(e.v), t: "str" };
        case "var": { const d = ctx.look(e.name);
          if (d.isArr) return { c: "v_" + e.name, t: "arr" };
          return { c: d.param ? "v_" + e.name : "(v_" + e.name + " === undefined ? CH.ue(" + Q1(e.name) + ") : v_" + e.name + ")", t: d.type }; }
        case "index": { const d = ctx.look(e.name);
          if (!d.isArr) return { c: "CH.err(" + Q1("«" + e.name + "» آرایه نیست.") + ")", t: d.type };
          const I = asIdx(emitE(e.idx, ctx));
          if (I.t !== "int") return { c: after([I.c], "اندیس آرایه باید عدد صحیح باشد."), t: d.type };
          return { c: "CH.ag(v_" + e.name + ", " + I.c + ", " + Q1(e.name) + ")", t: d.type }; }
        case "un": { const A = emitE(e.a, ctx);
          if (A.t === "arr" || A.t === "str") return { c: after([A.c], "عملوند باید عدد باشد."), t: "int" };
          if (e.op === "floor") return { c: "CH.ichk(Math.floor(" + val(A) + "))", t: "int" };
          if (A.t === "poly") return { c: (e.op === "-" ? "CH.bneg(" : "CH.bnot(") + A.c + ")", t: "poly" };
          return { c: e.op === "-" ? "CH.chk(-" + A.c + ")" : "((" + A.c + ") === 0 ? 1 : 0)", t: e.op === "-" ? A.t : "int" }; }
        case "bin": {
          if (e.op === "&&" || e.op === "||") {
            const A = emitE(e.a, ctx); if (A.t === "arr" || A.t === "str") return { c: after([A.c], "عملوند باید عدد باشد."), t: "int" };
            const B = emitE(e.b, ctx); if (B.t === "arr" || B.t === "str") return { c: after([A.c, B.c], "عملوند باید عدد باشد."), t: "int" };
            return { c: e.op === "&&"
              ? "(" + val(A) + " === 0 ? 0 : (" + val(B) + " !== 0 ? 1 : 0))"
              : "(" + val(A) + " !== 0 ? 1 : (" + val(B) + " !== 0 ? 1 : 0))", t: "int" };
          }
          const A = emitE(e.a, ctx), B = emitE(e.b, ctx);
          if (A.t === "arr" || A.t === "str") return { c: after([A.c], "عملوند باید عدد باشد."), t: "int" };
          if (B.t === "arr" || B.t === "str") return { c: after([A.c, B.c], "عملوند باید عدد باشد."), t: "int" };
          const poly = A.t === "poly" || B.t === "poly";
          if (["<", "<=", ">", ">=", "==", "!="].includes(e.op)) {
            if (poly) return { c: "CH.bbin(" + Q1(e.op) + ", " + wrap(A) + ", " + wrap(B) + ").v", t: "int" };
            return { c: "((" + A.c + ") " + e.op + " (" + B.c + ") ? 1 : 0)", t: "int" };
          }
          if (poly) return { c: "CH.bbin(" + Q1(e.op) + ", " + wrap(A) + ", " + wrap(B) + ")", t: "poly" };
          const bothInt = A.t === "int" && B.t === "int";
          switch (e.op) {
            case "+": case "-": case "*": return { c: (bothInt ? "CH.ichk(" : "CH.chk(") + A.c + " " + e.op + " " + B.c + ")", t: bothInt ? "int" : "real" };
            case "/": return bothInt ? { c: "CH.idiv(" + A.c + ", " + B.c + ")", t: "int" } : { c: "CH.fdiv(" + A.c + ", " + B.c + ")", t: "real" };
            case "%": return bothInt ? { c: "CH.imod(" + A.c + ", " + B.c + ")", t: "int" } : { c: "(" + A.c + ", " + B.c + ", CH.err(" + Q1("عملگر % فقط برای اعداد صحیح است.") + "))", t: "int" }; // ابتدا عملوندها (ترتیب خطا مثل مفسر)
            case "^":
              if (!bothInt) return { c: "CH.ipow(" + A.c + ", " + B.c + ")", t: "real" };
              // توانِ صحیح با توانِ لیترالِ نامنفی همیشه صحیح است؛ توانِ متغیر فقط در زمان اجرا معلوم می‌شود (poly)
              if (e.b.k === "num" && e.b.v >= 0 && !e.b.text.includes(".")) return { c: "CH.ipow(" + A.c + ", " + B.c + ", 1)", t: "int" };
              return { c: "CH.bbin(\"^\", " + wrap(A) + ", " + wrap(B) + ")", t: "poly" };
          }
          throw unknown();
        }
        case "call": {
          const user = funcsMap.get(e.name);
          if (user) {
            const fi = fidxOf.get(e.name), parts = [], rows = [], pre = []; // pre: هر آرگومان فقط یک بار و به‌ترتیب محاسبه می‌شود
            e.args.forEach((arg, i) => {
              const p = user.params[i];
              const A = emitE(arg, ctx);
              if (p.isArr) {
                if (A.t !== "arr" || (arg.k === "var" && ctx.look(arg.name).type !== p.type))
                  { pre.push("CH.err(" + Q1("آرگومان «" + p.name + "» باید آرایه‌ی " + p.type + " باشد.") + ")"); parts.push("undefined"); }
                else if (arg.k === "call") { const a = tmp(ctx); pre.push(a + " = " + A.c); parts.push(a); } // g(f()): f پیش از ورود به g اجرا می‌شود (مثل مفسر)
                else parts.push(A.c);
                rows.push(null); // آرایه در ردیفِ پارامتر نمی‌آید (مثل خود مفسر)
              } else {
                const a = tmp(ctx);
                pre.push(a + " = " + coerceE(A, p.type).c);
                parts.push(a);
                rows.push("[" + Q1(p.name) + ", " + a + ", " + (p.type === "real" ? 1 : 0) + "]");
              }
            });
            const call = "FL" + fi + "(Q, __d + 1" + (parts.length ? ", " + parts.join(", ") : "") + ")";
            const head = "__d >= 200 ? CH.err(" + Q1("عمق فراخوانی از ۲۰۰ بیشتر شد (فراخوانی بازگشتی بی‌پایان؟).") + ") : (" + pre.map(x => x + ", ").join("") + "CH.ci(" + fi + ", " + ctx.si + ", [" + rows.filter(Boolean).join(", ") + "]), ";
            if (user.ret === "void") return { c: "(" + head + call + ", CH.co(), 0))", t: "void" };
            if (user.retArr) {
              const t = tmp(ctx);
              return { c: "(" + head + t + " = " + call + ", CH.co(" + t + ", " + (user.ret === "real" ? 1 : 0) + "), " + t + "))", t: "arr" };
            }
            const t = tmp(ctx);
            return { c: "(" + head + t + " = " + call + ", CH.co(" + t + ", " + (user.ret === "real" ? 1 : 0) + "), " + t + "))", t: user.ret === "real" ? "real" : "int" };
          }
          if (e.name in BUILTIN) {
            const args = e.args.map(a => emitE(a, ctx));
            const bad = args.findIndex(a => a.t === "arr" || a.t === "str");
            if (bad >= 0) return { c: after(args.slice(0, bad + 1).map(a => a.c), "عملوند باید عدد باشد."), t: "int" };
            const t0 = tmp(ctx);
            switch (e.name) {
              case "sqrt": return { c: "(" + t0 + " = " + val(args[0]) + ", " + t0 + " < 0 ? CH.err(" + Q1("sqrt برای عدد منفی تعریف نشده است.") + ") : CH.chk(Math.sqrt(" + t0 + ")))", t: "real" };
              case "abs": return args[0].t === "poly" ? { c: "CH.babs(" + args[0].c + ")", t: "poly" } : { c: "CH.chk(Math.abs(" + args[0].c + "))", t: args[0].t };
              case "ceil": return { c: "CH.ichk(Math.ceil(" + val(args[0]) + "))", t: "int" };
              case "round": return { c: "(" + t0 + " = " + val(args[0]) + ", CH.ichk(Math.sign(" + t0 + ") * Math.round(Math.abs(" + t0 + "))))", t: "int" };
              case "min": case "max": {
                if (args[0].t === "poly" || args[1].t === "poly") return { c: "CH.b" + e.name + "(" + wrap(args[0]) + ", " + wrap(args[1]) + ")", t: "poly" };
                return { c: "CH.chk(Math." + e.name + "(" + args[0].c + ", " + args[1].c + "))", t: (args[0].t === "real" || args[1].t === "real") ? "real" : "int" };
              }
            }
          }
          throw unknown();
        }
        default: throw unknown(); // انتساب داخل عبارت و… — اعتبارسنجی اجازه نمی‌دهد
      }
    }
    function emitAssign(ex, si, ctx, pad) { // یک انتساب کامل؛ ترتیب ارزیابی مثل assign()/store() مفسر
      const scope = ctx.scope, T = ex.target;
      const readCur = () => {
        if (T.k === "var") { const d = ctx.look(T.name);
          if (d.isArr) return { c: "CH.err(" + Q1("عملوند باید عدد باشد.") + ")", t: "arr" };
          return { c: d.param ? "v_" + T.name : "(v_" + T.name + " === undefined ? CH.ue(" + Q1(T.name) + ") : v_" + T.name + ")", t: d.type }; }
        const d = ctx.look(T.name); if (!d.isArr) return { c: "CH.err(" + Q1("«" + T.name + "» آرایه نیست.") + ")", t: "int" };
        const I = asIdx(emitE(T.idx, ctx));
        if (I.t !== "int") return { c: after([I.c], "اندیس آرایه باید عدد صحیح باشد."), t: d.type };
        return { c: "CH.ag(v_" + T.name + ", " + (idxVar = tmp(ctx)) + " = " + I.c + ", " + Q1(T.name) + ")", t: d.type }; // اندیس فقط یک بار حساب می‌شود
      };
      let idxVar = null;
      let V = emitE(ex.value, ctx), pre = "";
      if (V.t === "void") throw NC("نتیجه‌ی یک تابع void در محاسبه استفاده شده است");
      if (ex.op !== "=") { // مرکب: اول مقدار، بعد خواندنِ فعلیِ هدف، بعد عملگر — مثل خود مفسر
        const tv = tmp(ctx), op = ex.op[0];
        pre = tv + " = " + V.c + "; ";
        const cur = readCur();
        if (cur.t === "poly" || V.t === "poly") V = { c: "CH.bbin(" + Q1(op) + ", " + wrap(cur) + ", " + (V.t === "poly" ? tv : "CH.bmk(\"" + V.t + "\", " + tv + ")") + ")", t: "poly" };
        else if (op === "/") V = { c: "CH." + (cur.t === "int" && V.t === "int" ? "idiv" : "fdiv") + "(" + cur.c + ", " + tv + ")", t: cur.t === "int" && V.t === "int" ? "int" : "real" };
        else if (op === "%") V = cur.t === "int" && V.t === "int" ? { c: "CH.imod(" + cur.c + ", " + tv + ")", t: "int" } : { c: "(" + cur.c + ", CH.err(" + Q1("عملگر % فقط برای اعداد صحیح است.") + "))", t: "int" };
        else V = { c: (cur.t === "int" && V.t === "int" ? "CH.ichk(" : "CH.chk(") + cur.c + " " + op + " " + tv + ")", t: cur.t === "int" && V.t === "int" ? "int" : "real" };
      }
      if (T.k === "var") {
        const d = ctx.look(T.name);
        if (d.isArr) {
          const vf = ex.value.k === "call" ? funcsMap.get(ex.value.name) : null;
          if (ex.op === "=" && vf && vf.retArr && V.t === "arr")
            return pad + pre + "CH.asgarr(v_" + T.name + ", " + V.c + ", " + Q1(T.name) + ", " + Q1(d.type) + ", " + si + ");";
          return pad + pre + after([V.c], "کل آرایه را نمی‌توان یک‌جا مقداردهی کرد.") + ";";
        }
        return pad + pre + "v_" + T.name + " = " + coerceE(V, d.type).c + "; CH.asg(" + Q1(T.name) + ", v_" + T.name + ", " + (d.type === "real" ? 1 : 0) + ", " + si + ");";
      }
      const d = ctx.look(T.name);
      if (!d.isArr) return pad + pre + after([V.c], "«" + T.name + "» آرایه نیست.") + ";";
      const I = idxVar ? { c: idxVar, t: "int" } : asIdx(emitE(T.idx, ctx));
      if (I.t !== "int") return pad + pre + after([V.c, I.c], "اندیس آرایه باید عدد صحیح باشد.") + ";";
      return pad + pre + "CH.asgix(v_" + T.name + ", " + V.c + ", " + I.c + ", " + Q1(T.name) + ", " + Q1(d.type) + ", " + (V.t === "poly" ? 1 : 0) + ", " + si + ");";
    }
    function emitInputStmt(s, si, ctx, pad, out) {
      for (const a of s.args) {
        const tg = inputTarget(a);
        const iv = "CH.inp(" + Q1(a) + ")";
        if (tg.k === "var") {
          const d = ctx.look(tg.name); if (d.isArr) throw unknown();
          out.push(pad + "v_" + tg.name + " = " + (d.type === "int" ? "CH.ti(" + iv + ")" : iv) + "; CH.asg(" + Q1(tg.name) + ", v_" + tg.name + ", " + (d.type === "real" ? 1 : 0) + ", " + si + ");");
        } else {
          const d = ctx.look(tg.name); if (!d.isArr) throw unknown();
          const I = asIdx(emitE(tg.idx, ctx));
          if (I.t !== "int") throw NC("اندیس خانه‌ی ورودی عدد صحیح نیست");
          out.push(pad + "CH.asgix(v_" + tg.name + ", " + iv + ", " + I.c + ", " + Q1(tg.name) + ", " + Q1(d.type) + ", 0, " + si + ");");
        }
      }
    }
    function emitOutputStmt(s, si, ctx, pad, out) {
      const parts = s.args.map(a => {
        if (/^"[^"]*"$/.test(a)) return Q1(a.slice(1, -1));
        const A = emitE(parseExpr(a), ctx);
        if (A.t === "poly") return "CH.bfmt(" + A.c + ")";
        if (A.t === "real") return "CH.f6(" + A.c + ")";
        if (A.t === "int") return "CH.fi(" + A.c + ")";
        if (A.t === "arr") return "(" + A.c + ", " + Q1("آرایه") + ")";
        return Q1(a);
      });
      out.push(pad + "CH.out([" + parts.join(", ") + "].join(\" \"), " + si + ");");
    }
    function emitDecl(row, ctx, pad, out, si) { // مقداردهی/ساختِ متغیرهای یک تعریف؛ si فقط برای تعریف‌های وسطِ برنامه
      const at = si == null ? "" : ", " + si;
      for (const d of row.vars) {
        const real = d.type === "real" ? 1 : 0;
        if (d.arrLen == null) {
          if (d.init != null && d.init !== "") {
            const v = coerceE(emitE(parseExpr(d.init), ctx), d.type).c;
            ctx.hidden.delete(d.name);
            out.push(pad + "v_" + d.name + " = " + v + "; CH.di(" + Q1(d.name) + ", v_" + d.name + ", " + real + at + ");");
          } else {
            ctx.hidden.delete(d.name);
            if (si != null) out.push(pad + "v_" + d.name + " = undefined; d_" + d.name + " = 1;"); // مثل مفسر: تعریفِ دوباره مقدار را خالی می‌کند
          }
          continue;
        }
        if (d.arrLen < 1 || d.arrLen > 100000) { out.push(pad + "CH.err(" + Q1("طول آرایه‌ی «" + d.name + "» باید بین ۱ و ۱۰۰۰۰۰ باشد.") + ");"); ctx.hidden.delete(d.name); continue; }
        const inits = d.init != null && d.init !== "" ? splitTopLevel(d.init, ",").map(x => x.trim()).filter(Boolean) : [];
        out.push(pad + "v_" + d.name + " = new Array(" + d.arrLen + ");");
        if (inits.length > d.arrLen) out.push(pad + "CH.err(" + Q1("مقدار اولیه‌ی «" + d.name + "» از طول آرایه بیشتر است.") + ");");
        else inits.forEach((p, i) => out.push(pad + "v_" + d.name + "[" + i + "] = " + coerceE(emitE(parseExpr(p), ctx), d.type).c + "; CH.di(" + Q1(d.name + "[" + i + "]") + ", v_" + d.name + "[" + i + "], " + real + at + ");"));
        ctx.hidden.delete(d.name);
      }
    }
    function emitStmts(list, ctx, ind, out) {
      const pad = "  ".repeat(ind), outer = ind > 1 ? new Set(ctx.hidden) : null; // متغیرِ تعریف‌شده در بلوک، بیرونش دیده نمی‌شود
      for (const s of list) {
        const si = sIdx.get(s); if (si === undefined) throw unknown();
        ctx.si = si;
        switch (s.k) {
          case "decl": out.push(pad + "CH.st(" + si + ");"); if (ctx.deferred.has(s)) emitDecl(s, ctx, pad, out, si); break;
          case "assign": out.push(pad + "CH.st(" + si + ");"); out.push(emitAssign(s.expr, si, ctx, pad)); break;
          case "input": out.push(pad + "CH.st(" + si + ");"); emitInputStmt(s, si, ctx, pad, out); break;
          case "output": out.push(pad + "CH.st(" + si + ");"); emitOutputStmt(s, si, ctx, pad, out); break;
          case "newline": out.push(pad + "CH.st(" + si + "); CH.nl(" + si + ");"); break;
          case "conceptual": out.push(pad + "CH.st(" + si + "); CH.out(" + Q1(s.text) + ", " + si + ");"); break;
          case "if": {
            out.push(pad + "CH.st(" + si + ");");
            const C0 = emitE(s.cond.e, ctx), t0 = tmp(ctx);
            out.push(pad + t0 + " = (" + val(C0) + ") !== 0; CH.cnd(" + Q1(condText(s.cond)) + ", " + t0 + ", " + si + ");");
            out.push(pad + "if (" + t0 + ") {");
            emitStmts(s.then, ctx, ind + 1, out);
            if (s.else && s.else.length) { out.push(pad + "} else {"); emitStmts(s.else, ctx, ind + 1, out); }
            out.push(pad + "}"); break;
          }
          case "break": case "continue": {
            const l = ctx.loops[ctx.loops.length - 1]; if (l === undefined) throw unknown();
            out.push(pad + "CH.st(" + si + ");");
            out.push(pad + "break " + (s.k === "break" ? "B" : "C") + l + ";"); break; // continue: خروج از بلوکِ بدنه
          }
          case "while": {
            const l = (ctx.nl = (ctx.nl || 0) + 1), body = () => { ctx.loops.push(l); out.push(pad + "  C" + l + ": {"); emitStmts(s.body, ctx, ind + 2, out); out.push(pad + "  }"); ctx.loops.pop(); };
            out.push(pad + "B" + l + ": for (;;) {");
            if (s.post) {
              body();
              out.push(pad + "  CH.st(" + si + ");");
              const P = emitE(s.cond.e, ctx), tp = tmp(ctx);
              out.push(pad + "  " + tp + " = (" + val(P) + ") !== 0; CH.cnd(" + Q1(condText(s.cond)) + ", " + tp + ", " + si + ");");
              out.push(pad + "  if (!" + tp + ") break;");
              out.push(pad + "}"); break;
            }
            out.push(pad + "  CH.st(" + si + ");");
            const C0 = emitE(s.cond.e, ctx), t0 = tmp(ctx);
            out.push(pad + "  " + t0 + " = (" + val(C0) + ") !== 0; CH.cnd(" + Q1(condText(s.cond)) + ", " + t0 + ", " + si + ");");
            out.push(pad + "  if (!" + t0 + ") break;");
            body();
            out.push(pad + "}"); break;
          }
          case "for": {
            const l = (ctx.nl = (ctx.nl || 0) + 1);
            out.push(pad + "CH.st(" + si + ");");
            out.push(emitAssign(s.init, si, ctx, pad));
            out.push(pad + "B" + l + ": for (;;) {");
            out.push(pad + "  CH.st(" + si + ");");
            const C0 = emitE(s.cond, ctx), t0 = tmp(ctx);
            out.push(pad + "  " + t0 + " = (" + val(C0) + ") !== 0; CH.cnd(" + Q1(s.cond.text) + ", " + t0 + ", " + si + ");");
            out.push(pad + "  if (!" + t0 + ") break;");
            ctx.loops.push(l); out.push(pad + "  C" + l + ": {"); emitStmts(s.body, ctx, ind + 2, out); out.push(pad + "  }"); ctx.loops.pop();
            out.push(pad + "  CH.st(" + si + ");");
            out.push(emitAssign(s.step, si, ctx, pad + "  "));
            out.push(pad + "}"); break;
          }
          case "return": {
            out.push(pad + "CH.st(" + si + ");");
            if (s.value) {
              const A = emitE(s.value, ctx);
              if (ctx.retArr) { // آرایه‌ی برگشتی عیناً (بدون تبدیل نوع) بیرون می‌رود
                if (A.t === "arr") out.push(pad + "return " + A.c + ";");
                else out.push(pad + "return (" + A.c + ", CH.err(" + Q1("خروجی این تابع باید آرایه باشد؛ نام آرایه را برگردان، مثل return(A).") + "));");
              } else out.push(pad + "return " + coerceE(A, ctx.ret).c + ";");
            } else out.push(pad + "return undefined;"); break;
          }
          case "callstmt": { out.push(pad + "CH.st(" + si + ");"); out.push(pad + "(" + emitE(s.call, ctx).c + ");"); break; }
          case "multi": {
            out.push(pad + "CH.st(" + si + ");");
            if (s.sub === "decl") { if (ctx.deferred.has(s)) for (const row of s.body) emitDecl(row, ctx, pad, out, si); break; } // مثل مفسر: کلِ شکل یک گام
            s.body.forEach((row, i) => {
              if (i) { if (s.sub === "output") out.push(pad + "CH.nl(" + si + ");"); out.push(pad + "CH.st(" + si + ");"); }
              if (row.k === "assign") out.push(emitAssign(row.expr, si, ctx, pad));
              else if (row.k === "callstmt") out.push(pad + "(" + emitE(row.call, ctx).c + ");");
              else if (row.k === "input") emitInputStmt(row, si, ctx, pad, out);
              else if (row.k === "output") emitOutputStmt(row, si, ctx, pad, out);
            }); break;
          }
          default: throw unknown();
        }
      }
      if (outer) ctx.hidden = outer;
    }
    function emitFlow(fl, fi) {
      const ctx = flCtx[fi], out = [], pro = [];
      ctx.si = -1;
      for (const s of fl.body) if (!ctx.deferred.has(s) && declRowsOf(s).length) { // تعریف‌های آغازِ بدنه
        ctx.si = sIdx.get(s); pro.push("  CH.at(" + ctx.si + ");");
        for (const row of declRowsOf(s)) emitDecl(row, ctx, "  ", pro, null);
      }
      ctx.si = -1;
      emitStmts(fl.body, ctx, 1, out);
      const params = fl.params.map(p => "v_" + p.name).join(", ");
      const lets = ([...ctx.scope.entries()].filter(x => !x[1].param).length ? "  let " + [...ctx.scope.entries()].filter(x => !x[1].param).map(x => "v_" + x[0]).join(", ") + ";\n" : "") + (ctx.decl.length ? "  let " + ctx.decl.join(", ") + ";\n" : "");
      // d_x: «به تعریفِ بی‌مقدارِ وسطِ برنامه رسیده‌ایم» (null = تعریف‌شده ولی خالی؛ undefined = هنوز نرسیده)
      const marks = late[fi] || [], markLets = marks.length ? "  let " + marks.map(n => "d_" + n).join(", ") + ";\n" : "";
      const snap = "CH.snap(" + fi + ", __d, {" + [...ctx.scope.keys()].map(n => Q1(n) + ": " + (marks.includes(n) ? "v_" + n + " === undefined && d_" + n + " ? null : v_" + n : "v_" + n)).join(", ") + "});";
      // main: همیشه در پایان؛ توابع: فقط وقتی اجرا وسطشان قطع شود (خطا یا نیاز به ورودی)
      const tail = fi === 0 ? "} finally { " + snap + " }\n" : "} catch (__e) { " + snap + " throw __e; }\n";
      return "function FL" + fi + "(Q, __d" + (params ? ", " + params : "") + ") {\n" + lets + markLets + "  try {\n" + pro.join("\n") + (pro.length ? "\n" : "") + out.join("\n") + (out.length ? "\n" : "") + "  return undefined;\n" + tail + "}\n";
    }
    let src = '"use strict";\n';
    flowsDef.forEach((fl, fi) => { src += emitFlow(fl, fi); });
    src += "return function (Q) { CH.ci0(); FL0(Q, 0); };\n";
    const fn = new Function("CH", "INT_MSG", src)(CH, INT_MSG);
    return { fn, stmts, sflows, flows, decls, late, dmaps: decls.map(d => { const m = {}; d.forEach(x => m[x[0]] = [x[1], x[2], x[3]]); return m; }) };
  } catch (e) {
    compileWhy = e && e.nc ? e.nc : "ساختِ کد سریع در این مرورگر خطا داد (" + (e && e.message || e) + ")";
    return null;
  }
}
function runCompiledFast() {
  const C = R.compiled;
  if (!C) return;
  CURC = C; C.t0 = performance.now(); C.cursor = 0; C.evc = 0; C.s = 0; C.fid = 1; C.fr = []; R.inits = []; // هر اجرا/بازپخش پیش‌درآمد را دوباره ثبت می‌کند
  try {
    C.fn(C);
    R.steps = C.s; R.status = "done"; R.active = R.cond = null; R.compiled = null;
    $("#fast-hud").style.display = "none";
    renderRun(true);
    if (!R.steps && !progHasWork(S.prog)) toast("برنامه خالی است؛ با یکی از دکمه‌های ＋ روی فلش‌ها اولین دستور را اضافه کن.", "ok");
    else toast(`اجرا تمام شد: ${faNum(R.steps || 0)} گام در ${faNum(((performance.now() - R.t0) / 1000).toFixed(2))} ثانیه`, "ok");
  } catch (e) {
    if (e && e.__needInput) { R.steps = C.s; askInput(e.__needInput); renderRun(true); return; } // waiting؛ پاسخ مودال با ژورنال ادامه می‌دهد
    if (e instanceof RunError) {
      R.steps = C.s; R.status = "done"; R.compiled = null; R.active = R.cond = null; R.error = e.stmt || null;
      R.lines.push(["✗ " + e.message]);
      if (e.flow && flowDef(e.flow)) S.flow = e.flow;
      $("#fast-hud").style.display = "none";
      renderRun(true); toast(e.message, "err");
    } else {
      R.status = "done"; R.compiled = null; $("#fast-hud").style.display = "none"; renderRun(true);
      throw e; // خطای غیرمنتظره را پنهان نمی‌کنیم
    }
  } finally { CURC = null; }
}

