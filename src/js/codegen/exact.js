/* ───────── خروجی کد: C++ / C / Python ─────────
   از روی همان درختِ تحلیل‌شده‌ی برنامه ساخته می‌شود؛ همه‌جا تایپِ ایستا (int / real) محاسبه می‌شود تا
   تقسیم صحیح، تبدیل نوع و قالب چاپ مثل مفسر رفتار کند. */
const CG_CPP_RES = new Set("alignas alignof and and_eq asm auto bitand bitor bool break case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq NULL EOF stdin stdout stderr cin cout cerr endl string main".split(" "));
const CG_LIB = new Set("abs labs llabs fabs max min swap count sort find distance left right next prev pow sqrt floor ceil round log log2 log10 exp sin cos tan asin acos atan atan2 sinh cosh tanh y0 y1 j0 j1 yn jn time rand srand div ldiv index rindex remove rename size data end begin list map set vector pair array move copy fill error signal exit abort system printf scanf puts gets getchar putchar malloc free calloc realloc atoi atof strlen strcmp strcpy memcpy memset clock gamma lgamma tgamma erf trunc rint nearbyint fmod fmin fmax hypot cbrt remainder accumulate iota reverse unique merge partition lower_bound upper_bound binary_search equal mismatch search replace transform generate for_each any_of all_of none_of".split(" "));
const CG_PY_RES = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield math sys Decimal ROUND_HALF_UP main".split(" "));
/* تابعِ آرایه‌بازگردانی که یکی از پارامترهای خودش را برمی‌گرداند: شماره‌ی آن پارامتر، وگرنه ‎-1 */
function aliasParam(fns, f, seen = new Set()) {
  if (!f || !f.retArr || seen.has(f.name)) return -1;
  seen.add(f.name);
  let ret = null; walkStmts(f.body, s => { if (s.k === "return" && s.value) ret = s.value; });
  if (!ret) return -1;
  const at = name => f.params.findIndex(p => p.isArr && p.name === name);
  if (ret.k === "var") return at(ret.name);
  if (ret.k !== "call") return -1;
  const j = aliasParam(fns, fns.get(ret.name), seen), a = j < 0 ? null : ret.args[j];
  return a && a.k === "var" ? at(a.name) : -1;
}
/* برای فراخوانیِ f(…): متغیرِ آرایه‌ای که نتیجه‌اش همان است (یا null) */
function aliasRoot(fns, call) {
  const k = aliasParam(fns, fns.get(call.name)), a = k < 0 ? null : call.args[k];
  return !a ? null : a.k === "var" ? a : a.k === "call" ? aliasRoot(fns, a) : null;
}

function genCode(prog, lang, opt) {
  if (!opt || opt.mode !== "exact") return genNat(prog, lang, opt);
  const t = genCode0(prog, lang, opt);
  return lang !== "py" && opt && opt.int32 ? t.replace(/long long/g, "int").replace(/%lld/g, "%d") : t; // نوعِ صحیحِ ۳۲بیتی (آشناتر برای دانشجو؛ بازه‌اش کوچک‌تر است)
}
function genCode0(prog, lang, opt) {
  opt = opt || {};
  const exact = lang !== "cpp" || opt.mode !== "simple";
  const DEC = Math.max(0, Math.min(10, opt.decimals == null ? 6 : opt.decimals));
  const PY = lang === "py", C = lang === "c", CPP = lang === "cpp";
  const userFns = new Map(prog.funcs.map(f => [f.name, f]));
  const uses = new Set();
  const ID = (n, isFn) => {
    let bad = n[0] === "_" || n === "main" || (PY ? CG_PY_RES.has(n) : CG_CPP_RES.has(n)) || (isFn && !PY && CG_LIB.has(n));
    if (PY && isFn && /^(abs|max|min|int|float|str|len|range|list|sum|print|input|type|round|pow|set|map)$/.test(n)) bad = true;
    return bad ? n + "_" : n;
  };
  const isBuiltin = n => n in BUILTIN && !userFns.has(n);
  const INT = PY ? "int" : "long long", REAL = PY ? "float" : "double";
  const PREC = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const isCmp = op => op === "==" || op === "!=" || op === "<" || op === "<=" || op === ">" || op === ">=";
  const isBoolK = e => (e.k === "bin" && (isCmp(e.op) || e.op === "&&" || e.op === "||")) || (e.k === "un" && e.op === "!");
  const err = m => { throw new Error(m); };
  let sc = new Map();
  const slot = n => sc.get(n) || { type: "int", arr: false };
  function ty(e) {
    switch (e.k) {
      case "num": return e.text.includes(".") ? "real" : "int";
      case "var": case "index": return slot(e.name).type;
      case "un": return e.op === "floor" || e.op === "!" ? "int" : ty(e.a);
      case "bin": {
        if (isCmp(e.op) || e.op === "&&" || e.op === "||") return "int";
        return ty(e.a) === "int" && ty(e.b) === "int" ? "int" : "real";
      }
      case "call": {
        if (isBuiltin(e.name)) {
          const ts = e.args.map(ty), anyR = ts.includes("real");
          if (e.name === "sqrt") return "real";
          if (e.name === "abs") return ts[0];
          if (e.name === "ceil" || e.name === "round") return "int";
          return anyR ? "real" : "int";
        }
        const f = userFns.get(e.name); return f ? (f.ret === "void" ? "int" : f.ret) : "int";
      }
    }
    return "int";
  }
  const cv = (code, from, to) => {
    if (to === from) return code;
    if (PY) return to === "int" ? `int(${code})` : `float(${code})`;
    return to === "int" ? `(long long)(${code})` : code;
  };
  function ex(e, min) {
    min = min || 0;
    let s, p = 9;
    switch (e.k) {
      case "num": {
        const isR = e.text.includes(".");
        if (PY) s = isR ? e.text : String(e.v);
        else s = isR ? e.text : (Math.abs(e.v) > 2147483647 ? e.text + "LL" : e.text);
        break;
      }
      case "var": s = ID(e.name); break;
      case "index": s = ID(e.name) + "[" + V(e.idx) + "]"; break;
      case "un":
        if (e.op === "floor") {
          if (ty(e.a) === "int") { s = PY && isBoolK(e.a) ? V(e.a) : ex(e.a, min); p = 9; break; }
          if (PY) { uses.add("math"); s = `math.floor(${V(e.a)})`; } else s = `(long long)floor(${ex(e.a)})`;
        } else if (e.op === "-") { const t = PY && isBoolK(e.a) ? V(e.a) : ex(e.a, 8); s = t[0] === "-" ? "-(" + t + ")" : "-" + t; p = 8; } // «--x» در C کاهش است، نه دو منفی
        else { s = PY ? `(not ${ex(e.a, 8)})` : "!" + ex(e.a, 8); p = PY ? 9 : 8; }
        break;
      case "call": s = callCode(e); break;
      case "bin": {
        const op = e.op;
        if (op === "^") {
          const ints = ty(e.a) === "int" && ty(e.b) === "int";
          if (PY) { uses.add("math"); s = ints ? `(${isBoolK(e.a) ? V(e.a) : ex(e.a, 9)} ** ${isBoolK(e.b) ? V(e.b) : ex(e.b, 9)})` : `math.pow(${V(e.a)}, ${V(e.b)})`; }
          else { if (ints) { uses.add("ipow"); s = `_ipow(${ex(e.a)}, ${ex(e.b)})`; } else s = `pow(${ex(e.a)}, ${ex(e.b)})`; }
          break;
        }
        const ints = ty(e.a) === "int" && ty(e.b) === "int";
        if (op === "%" && !ints && !PY) err("عملگر % برای عدد اعشاری به C/C++ تبدیل نمی‌شود (در «روند» هم خطای اجرایی است).");
        p = PREC[op];
        const arith = !(op === "&&" || op === "||");
        const side = (x, right) => {
          let t = PY && arith && isBoolK(x) ? V(x) : ex(x, right ? p + 1 : p);
          if (PY && isCmp(op) && x.k === "bin" && isCmp(x.op)) t = `(${t})`;
          return t;
        };
        if (PY && op === "/" && ints) { uses.add("idiv"); s = `_idiv(${V(e.a)}, ${V(e.b)})`; p = 9; }
        else if (PY && op === "%") { uses.add("idiv"); s = `_imod(${V(e.a)}, ${V(e.b)})`; p = 9; }
        else {
          const sym = PY ? (op === "&&" ? "and" : op === "||" ? "or" : op) : op;
          s = side(e.a, false) + " " + sym + " " + side(e.b, true);
        }
        break;
      }
      default: err("عبارت پشتیبانی نمی‌شود.");
    }
    return p < min ? "(" + s + ")" : s;
  }
  // عبارت به‌عنوان «مقدار» (در پایتون، نتیجه‌ی مقایسه/منطقی باید ۰ یا ۱ باشد نه True/False)
  function V(e) {
    const s = ex(e);
    if (!PY || !isBoolK(e)) return s;
    return e.k === "bin" && isCmp(e.op) ? `int(${s})` : `int(bool(${s}))`;
  }
  function callCode(e) {
    if (isBuiltin(e.name)) {
      const a = e.args, ts = a.map(ty), anyR = ts.includes("real");
      switch (e.name) {
        case "sqrt": if (PY) { uses.add("math"); return `math.sqrt(${V(a[0])})`; } return `sqrt(${ex(a[0])})`;
        case "abs": if (PY) return `_abs(${V(a[0])})`; return ts[0] === "int" ? (C ? `llabs(${ex(a[0])})` : `abs(${ex(a[0])})`) : `fabs(${ex(a[0])})`;
        case "ceil": if (PY) { uses.add("math"); return `math.ceil(${V(a[0])})`; } return `(long long)ceil(${ex(a[0])})`;
        case "round": if (PY) { uses.add("rnd"); return `_rnd(${V(a[0])})`; } uses.add("rnd"); return `_rnd(${ex(a[0])})`;
        case "min": case "max": {
          if (PY) return `_${e.name}(${V(a[0])}, ${V(a[1])})`;
          if (C) { uses.add(e.name + (anyR ? "d" : "i")); return `_${e.name}${anyR ? "d" : "i"}(${ex(a[0])}, ${ex(a[1])})`; }
          const T = anyR ? "double" : "long long";
          return `${e.name}<${T}>(${ex(a[0])}, ${ex(a[1])})`;
        }
      }
    }
    const f = userFns.get(e.name);
    const args = e.args.map((x, i) => {
      const p = f && f.params[i];
      if (!p) return V(x);
      if (p.isArr) {
        const g = x.k === "call" && userFns.get(x.name);
        if (!PY && g && g.retArr) { // g(f(A)): اگر f همان پارامترش را برمی‌گرداند، g باید روی خودِ A کار کند (مثل «روند»)، نه روی کپی
          const root = aliasRoot(userFns, x);
          return root ? "(" + callCode(x) + ", " + V(root) + ")" : callCode(x) + ".data()"; // وکتورِ موقت تا پایانِ همین فراخوانی زنده است
        }
        return V(x);
      }
      return cv(V(x), ty(x), p.type);
    });
    return ID(e.name, true) + "(" + args.join(", ") + ")";
  }
  /* ───── دستورها ───── */
  const lines = [];
  const ind = n => "    ".repeat(n);
  const put = (n, t) => lines.push(ind(n) + t);
  const strLit = t => PY ? JSON.stringify(t) : '"' + t.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  function outItems(args) {
    return args.map(a => {
      if (/^"[^"]*"$/.test(a)) return { lit: strLit(a.slice(1, -1)) };
      const e = parseExpr(a); return { e, t: ty(e) };
    });
  }
  function emitOutput(args, n) {
    const it = outItems(args);
    if (PY) {
      uses.add("io");
      put(n, "_out(" + it.map(x => x.lit ? x.lit : x.t === "real" ? (uses.add("fmt"), `_fmt(${V(x.e)})`) : `str(${V(x.e)})`).join(", ") + ")");
    } else if (CPP) {
      if (exact) {
        uses.add("io");
        put(n, "_sp(); cout << " + it.map(x => x.lit ? x.lit : x.t === "real" ? (uses.add("fmt"), `_R(${ex(x.e)})`) : ex(x.e, 5)).join(' << " " << ') + ";");
      } else put(n, "cout << " + it.map(x => x.lit ? x.lit : ex(x.e, 5)).join(' << " " << ') + ' << " ";');
    } else {
      uses.add("io");
      const fm = [], av = [];
      it.forEach(x => { if (x.lit) { fm.push("%s"); av.push(x.lit); } else if (x.t === "real") { uses.add("fmt"); fm.push("%s"); av.push(`_R(${ex(x.e)})`); } else { fm.push("%lld"); av.push(`(long long)(${ex(x.e)})`); } });
      put(n, `_sp(); printf("${fm.join(" ")}", ${av.join(", ")});`);
    }
  }
  function lval(t) { return t.k === "index" ? ID(t.name) + "[" + V(t.idx) + "]" : ID(t.name); }
  const hasCall = e => !!e && typeof e === "object" && ((e.k === "call" && userFns.has(e.name)) || ["a", "b", "idx", "target", "value"].some(k => hasCall(e[k])) || (e.args || []).some(hasCall));
  /* پایتون: «A[i] op= v» ترتیبِ «روند» (اول مقدار، بعد اندیس، بعد خانه) و یک بار بودنِ تابعِ داخلِ اندیس را با متغیر کمکی نگه می‌دارد */
  function pyTemps(a, n) {
    let tgt = a.target, val = a.value;
    if (PY && a.op !== "=" && tgt.k === "index" && (hasCall(tgt.idx) || hasCall(val))) {
      if (hasCall(val)) { put(n, ID("_w") + " = " + V(val)); const t = ty(val); sc.set("_w", { type: t, arr: false }); val = { k: "var", name: "_w", text: "_w" }; }
      if (hasCall(tgt.idx)) { put(n, ID("_k") + " = " + V(tgt.idx)); sc.set("_k", { type: "int", arr: false }); tgt = { k: "index", name: tgt.name, idx: { k: "var", name: "_k", text: "_k" } }; }
      return { ...a, target: tgt, value: val };
    }
    return a;
  }
  function assignCode(a, n) {
    a = pyTemps(a, n);
    const tgt = a.target, tt = slot(tgt.name).type;
    /* کلِ آرایه فقط از تابعِ آرایه‌بازگردان مقدار می‌گیرد: B = f() */
    const vf = a.value && a.value.k === "call" && userFns.get(a.value.name);
    if (a.op === "=" && tgt.k === "var" && slot(tgt.name).arr && vf && vf.retArr) {
      if (PY) return "_r = " + callCode(a.value) + "; " + lval(tgt) + "[:len(_r)] = _r"; // کپیِ خانه‌ها؛ «=» دو نام را یک لیست می‌کرد
      if (C) err("بازگشت آرایه از تابع در خروجی C پشتیبانی نمی‌شود؛ C++ یا Python را انتخاب کن.");
      const len = slot(tgt.name).len;
      if (len == null) err(`طول آرایه‌ی «${tgt.name}» معلوم نیست؛ با طول ثابت تعریفش کن تا به C++ تبدیل شود.`);
      uses.add("vector");
      return "{ vector<" + (tt === "int" ? INT : REAL) + "> _r = " + callCode(a.value) + "; for (int _i = 0; _i < (int)_r.size() && _i < " + len + "; _i++) " + lval(tgt) + "[_i] = _r[_i]; }";
    }
    if (a.op === "=") return lval(tgt) + " = " + cv(V(a.value), ty(a.value), tt);
    const op = a.op[0];
    if (!PY && op === "%" && !(tt === "int" && ty(a.value) === "int")) err("عملگر % برای عدد اعشاری به C/C++ تبدیل نمی‌شود (در «روند» هم خطای اجرایی است).");
    if (!PY) return lval(tgt) + " " + op + "= " + ex(a.value, 5);
    const synth = { k: "bin", op, a: tgt, b: a.value };
    return lval(tgt) + " = " + cv(V(synth), ty(synth), tt);
  }
  function emitInput(args, n) {
    const ts = args.map(a => inputTarget(a));
    if (PY) {
      uses.add("in");
      ts.forEach(t => put(n, lval(t) + " = " + (slot(t.name).type === "int" ? "_ri()" : "_rr()")));
    } else if (CPP) put(n, "cin >> " + ts.map(lval).join(" >> ") + ";");
    else ts.forEach(t => put(n, `scanf("${slot(t.name).type === "int" ? "%lld" : "%lf"}", &${lval(t)});`));
  }
  function cond(c) { if (c.k === "concept") err(`شرطِ توصیفی «${c.text}» به کد تبدیل نمی‌شود؛ اول آن را به یک شرط واقعی (مثل n > 0) تبدیل کن.`); return ex(c.e); }
  function emitDecl(s, n) {
    for (const d of s.vars) {
      const t = d.type, nm = ID(d.name);
      if (d.arrLen == null) {
        const init = d.init != null && d.init !== "" ? parseExpr(d.init) : null;
        const v = init ? cv(V(init), ty(init), t) : (t === "int" ? "0" : "0.0");
        put(n, PY ? `${nm} = ${v}` : `${t === "int" ? INT : REAL} ${nm} = ${v};`);
      } else {
        const parts = d.init != null && d.init !== "" ? splitTopLevel(d.init, ",").map(x => x.trim()).filter(Boolean).map(parseExpr) : [];
        const vals = parts.map(x => cv(V(x), ty(x), t));
        if (PY) put(n, `${nm} = [${vals.join(", ")}]` + (d.arrLen > vals.length ? ` + [${t === "int" ? "0" : "0.0"}] * ${d.arrLen - vals.length}` : ""));
        else put(n, `${t === "int" ? INT : REAL} ${nm}[${d.arrLen}] = {${vals.join(", ")}};`);
      }
    }
  }
  function expand(list) { // «چندسطری» → دستورهای جدا
    const out = [];
    for (const s of list) {
      if (s.k === "multi") s.body.forEach((r, i) => { if (i && s.sub === "output") out.push({ k: "newline" }); out.push(r); });
      else out.push(s);
    }
    return out;
  }
  function block(list, n) {
    const L = expand(list); const before = lines.length;
    for (const s of L) stmt(s, n);
    if (PY && lines.length === before) put(n, "pass");
  }
  function stmt(s, n) {
    switch (s.k) {
      case "decl": emitDecl(s, n); break;
      case "input": emitInput(s.args, n); break;
      case "output": emitOutput(s.args, n); break;
      case "newline":
        if (PY) { uses.add("io"); put(n, "_nl()"); } else if (CPP) put(n, exact ? "_nl();" : "cout << endl;"); else { uses.add("io"); put(n, "_nl();"); }
        break;
      case "assign": put(n, assignCode(s.expr, n) + (PY ? "" : ";")); break;
      case "callstmt": put(n, callCode(s.call) + (PY ? "" : ";")); break;
      case "conceptual": put(n, (PY ? "# " : "// ") + s.text); break;
      case "break": case "continue": if (s.k === "continue" && loopPre.length && loopPre[loopPre.length - 1]) loopPre[loopPre.length - 1](n); put(n, s.k + (PY ? "" : ";")); break;
      case "return": {
        if (cur.retArr) { // خروجیِ خودِ تابع آرایه است: return(T) یا return(g())
          const rc = s.value && s.value.k === "call" && userFns.get(s.value.name);
          const ok = s.value && (s.value.k === "var" ? slot(s.value.name).arr : rc && rc.retArr);
          if (!ok) err("خروجی این تابع آرایه است؛ نام یک آرایه (یا نتیجه‌ی تابعِ آرایه‌بازگردان) را برگردان، مثل return(T).");
          if (!PY && !(rc && rc.retArr)) {
            const d = slot(s.value.name), len = d.len;
            if (len == null) err(`طول آرایه‌ی «${s.value.name}» معلوم نیست؛ با طول ثابت تعریفش کن تا به C++ تبدیل شود.`);
            uses.add("vector");
            put(n, "return vector<" + (d.type === "int" ? INT : REAL) + ">(" + ID(s.value.name) + ", " + ID(s.value.name) + " + " + len + ");");
            break;
          }
          put(n, "return " + V(s.value) + (PY ? "" : ";")); // پایتون: لیست؛ C++: پاس‌دادن وکتور تابع دیگر
          break;
        }
        const rt = cur.ret;
        put(n, "return" + (s.value ? " " + cv(V(s.value), ty(s.value), rt) : "") + (PY ? "" : ";"));
        break;
      }
      case "if":
        put(n, PY ? `if ${cond(s.cond)}:` : `if (${cond(s.cond)}) {`);
        block(s.then, n + 1);
        if (s.else && s.else.length) { put(n, PY ? "else:" : "} else {"); block(s.else, n + 1); }
        if (!PY) put(n, "}");
        break;
      case "while":
        if (s.post) {
          put(n, PY ? "while True:" : "do {");
          const check = m => { put(m, `if not (${cond(s.cond)}):`); put(m + 1, "break"); };
          loopPre.push(PY ? check : null); block(s.body, n + 1); loopPre.pop();
          if (PY) check(n + 1); else put(n, `} while (${cond(s.cond)});`);
          break;
        }
        put(n, PY ? `while ${cond(s.cond)}:` : `while (${cond(s.cond)}) {`);
        loopPre.push(null); block(s.body, n + 1); loopPre.pop();
        if (!PY) put(n, "}");
        break;
      case "for":
        if (PY) {
          put(n, assignCode(s.init, n));
          put(n, `while ${ex(s.cond)}:`);
          loopPre.push(m => put(m, assignCode(s.step, m))); block(s.body, n + 1); loopPre.pop(); put(n + 1, assignCode(s.step, n + 1));
        } else {
          put(n, `for (${assignCode(s.init)}; ${ex(s.cond)}; ${assignCode(s.step)}) {`);
          loopPre.push(null); block(s.body, n + 1); loopPre.pop(); put(n, "}");
        }
        break;
      default: err("دستور پشتیبانی‌نشده: " + s.k);
    }
  }
  function collect(f) {
    sc = new Map();
    (f.params || []).forEach(p => sc.set(p.name, { type: p.type, arr: p.isArr, len: p.isArr ? p.len || null : null }));
    walkStmts(f.body, s => { if (s.k === "decl") s.vars.forEach(d => sc.set(d.name, { type: d.type, arr: d.arrLen != null, len: d.arrLen != null ? d.arrLen : null })); });
  }
  let cur = { ret: "int" };
  const loopPre = []; // کاری که پیش از continue لازم است (وقتی حلقه به while تبدیل شده)
  const protos = [], fnLines = [];
  const paramList = f => f.params.map(p => p.isArr ? `${p.type === "int" ? INT : REAL} ${ID(p.name)}[${p.len || ""}]` : `${p.type === "int" ? INT : REAL} ${ID(p.name)}`).join(", ");
  for (const f of prog.funcs) {
    collect(f); cur = f; lines.length = 0;
    let rt = f.ret === "void" ? "void" : (f.ret === "int" ? INT : REAL);
    if (f.retArr) {
      if (C) err("بازگشت آرایه از تابع در خروجی C پشتیبانی نمی‌شود؛ C++ یا Python را انتخاب کن.");
      if (!PY) { rt = "vector<" + rt + ">"; uses.add("vector"); } // در پایتون نوع نوشته نمی‌شود
    }
    if (PY) put(0, `def ${ID(f.name, true)}(${f.params.map(p => ID(p.name)).join(", ")}):`);
    else { protos.push(`${rt} ${ID(f.name, true)}(${paramList(f)});`); put(0, `${rt} ${ID(f.name, true)}(${paramList(f)}) {`); }
    block(f.body, 1);
    if (!PY) put(0, "}");
    fnLines.push(lines.slice().join("\n"));
  }
  collect(prog.main); cur = { ret: "int" }; lines.length = 0;
  if (PY) put(0, "def main():"); else put(0, "int main() {");
  block(prog.main.body, 1);
  if (!PY) put(1, "return 0;");
  if (!PY) put(0, "}");
  const mainText = lines.join("\n");
  /* ───── سرِ فایل و کمکی‌ها ───── */
  const H = [];
  const NS = String(DEC);
  if (PY) {
    H.push("import sys");
    if (uses.has("math") || uses.has("fmt") || uses.has("rnd")) H.push("import math");
    if (uses.has("fmt")) H.push("from decimal import Decimal, ROUND_HALF_UP");
    H.push("");
    if (uses.has("min") || true) H.push("_min, _max, _abs = min, max, abs");
    if (uses.has("in")) H.push("", "_tok = sys.stdin.read().split()", "_pos = 0", "def _next():", "    global _pos", "    t = _tok[_pos]", "    _pos += 1", "    return t", "def _ri():", "    t = _next()", "    try:", "        return int(t)", "    except ValueError:", "        return int(float(t))", "def _rr():", "    return float(_next())");
    if (uses.has("io")) H.push("", "_first = True", "def _out(*a):", "    global _first", "    if not _first:", "        sys.stdout.write(' ')", "    _first = False", "    sys.stdout.write(' '.join(a))", "def _nl():", "    global _first", "    sys.stdout.write('\\n')", "    _first = True");
    if (uses.has("fmt")) H.push("", "def _fmt(v):", "    if abs(v) >= 1e21:", "        return str(int(v))", `    s = format(Decimal(v).quantize(Decimal(1).scaleb(-${NS}), rounding=ROUND_HALF_UP), 'f')`, ...(DEC > 0 ? ["    if '.' in s:", "        s = s.rstrip('0').rstrip('.')"] : []), "    return '0' if s == '-0' else s");
    if (uses.has("idiv")) H.push("", "def _idiv(a, b):", "    q = abs(a) // abs(b)", "    return q if (a < 0) == (b < 0) else -q", "def _imod(a, b):", "    return a - b * _idiv(a, b)");
    if (uses.has("rnd")) H.push("", "def _rnd(x):", "    r = math.floor(abs(x) + 0.5)", "    return -r if x < 0 else r");
    H.push("");
    return [H.join("\n"), ...fnLines, mainText, "", 'if __name__ == "__main__":', "    main()", ""].join("\n\n").replace(/\n\n\n+/g, "\n\n") ;
  }
  if (CPP) {
    H.push("#include <iostream>");
    if (exact) H.push("#include <string>", "#include <cstdio>");
    H.push("#include <cmath>", "#include <cstdlib>", "#include <algorithm>");
    if (uses.has("vector")) H.push("#include <vector>");
    H.push("using namespace std;", "");
    if (uses.has("ipow")) H.push("static long long _ipow(long long a, long long b) {", "    long long r = 1;", "    while (b > 0) {", "        if (b & 1) r *= a;", "        b >>= 1;", "        if (b) a *= a;", "    }", "    return r;", "}", "");
    if (uses.has("rnd")) H.push("static long long _rnd(double x) {", "    return (long long)(x < 0 ? -floor(-x + 0.5) : floor(x + 0.5));", "}", "");
    if (exact) {
      H.push("static bool _first = true;", "static void _sp() { if (!_first) cout << ' '; _first = false; }", "static void _nl() { cout << endl; _first = true; }", "");
      if (uses.has("fmt")) H.push(`// چاپِ real با حداکثر ${NS} رقم اعشار و حذف صفرهای انتها (مثل خروجیِ «روند»)`, "static string _R(double v) {", "    double a = fabs(v);", "    char b[512];", '    if (a >= 1e21) { snprintf(b, sizeof b, "%.0f", v); return b; }', '    snprintf(b, sizeof b, "%.80f", a);', "    string t = b;", "    size_t p = t.find('.');", `    if (t[p + ${DEC + 1}] == '5' && t.find_first_not_of('0', p + ${DEC + 2}) == string::npos) a = nextafter(a, 1e300);`, `    snprintf(b, sizeof b, "%.${NS}f", a);`, "    string s = b;", ...(DEC > 0 ? ["    s.erase(s.find_last_not_of('0') + 1);", "    if (s.back() == '.') s.pop_back();"] : []), '    if (v < 0 && s != "0") s = "-" + s;', "    return s;", "}", "");
    }
    return [H.join("\n"), protos.join("\n"), "", ...fnLines.map(x => x + "\n"), mainText, ""].join("\n").replace(/\n\n\n+/g, "\n\n");
  }
  // C
  H.push("#include <stdio.h>", "#include <stdlib.h>", "#include <math.h>", "#include <string.h>", "");
  if (uses.has("ipow")) H.push("static long long _ipow(long long a, long long b) {", "    long long r = 1;", "    while (b > 0) {", "        if (b & 1) r *= a;", "        b >>= 1;", "        if (b) a *= a;", "    }", "    return r;", "}", "");
  if (uses.has("rnd")) H.push("static long long _rnd(double x) {", "    return (long long)(x < 0 ? -floor(-x + 0.5) : floor(x + 0.5));", "}", "");
  for (const m of ["min", "max"]) {
    if (uses.has(m + "i")) H.push(`static long long _${m}i(long long a, long long b) { return a ${m === "min" ? "<" : ">"} b ? a : b; }`);
    if (uses.has(m + "d")) H.push(`static double _${m}d(double a, double b) { return a ${m === "min" ? "<" : ">"} b ? a : b; }`);
  }
  H.push("static int _first = 1;", "static void _sp(void) { if (!_first) putchar(' '); _first = 0; }", "static void _nl(void) { putchar('\\n'); _first = 1; }", "");
  if (uses.has("fmt")) H.push(`/* چاپِ real با حداکثر ${NS} رقم اعشار و حذف صفرهای انتها (مثل خروجیِ «روند») */`, "static const char *_R(double v) {", "    static char ring[8][600];", "    static int k = 0;", "    char *s = ring[k++ & 7];", "    double a = fabs(v);", '    if (a >= 1e21) { snprintf(s, 600, "%.0f", v); return s; }', '    snprintf(s, 600, "%.80f", a);', "    char *p = strchr(s, '.');", `    if (p[${DEC + 1}] == '5' && strspn(p + ${DEC + 2}, "0") == strlen(p + ${DEC + 2})) a = nextafter(a, 1e300);`, `    snprintf(s, 600, "%.${NS}f", a);`, ...(DEC > 0 ? ["    size_t n = strlen(s);", "    while (n > 0 && s[n - 1] == '0') s[--n] = 0;", "    if (n > 0 && s[n - 1] == '.') s[--n] = 0;"] : []), '    if (v < 0 && strcmp(s, "0") != 0) { memmove(s + 1, s, strlen(s) + 1); s[0] = \'-\'; }', "    return s;", "}", "");
  return [H.join("\n"), protos.join("\n"), "", ...fnLines.map(x => x + "\n"), mainText, ""].join("\n").replace(/\n\n\n+/g, "\n\n");
}

