/* ───────── خروجی کدِ «ساده و خوانا» (آموزشی) ─────────
   شبیه کدی که یک دانشجو یا استاد می‌نویسد: int/double، دستورِ فشرده‌ی declare، i++، else if، for در پایتون با range، بدون تابع‌های کمکی.
   (حالت «دقیق» همان genCode0 است که رفتارش بایت‌به‌بایت مثل «روند» است.) */
function genNat(prog, lang, opt) {
  opt = opt || {};
  const PY = lang === "py", C = lang === "c", CPP = lang === "cpp";
  const INT = PY ? "int" : (opt.int32 === false ? "long long" : "int"), REAL = PY ? "float" : "double";
  const userFns = new Map(prog.funcs.map(f => [f.name, f]));
  const uses = new Set();
  const calledB = new Set(serializeProgram(prog).match(/\b(min|max|abs|sqrt|ceil|round|pow|floor)(?=\s*\()/g) || []);
  const ID = (n, isFn) => {
    let bad = n[0] === "_" || n === "main" || (PY ? CG_PY_RES.has(n) : CG_CPP_RES.has(n)) || (isFn && !PY && CG_LIB.has(n));
    if (PY && isFn && /^(abs|max|min|int|float|str|len|range|list|sum|print|input|type|round|pow|set|map)$/.test(n)) bad = true;
    if (!isFn && (calledB.has(n) || (PY && /^(int|float|input|print|range|math)$/.test(n)))) bad = true; // متغیری هم‌نام با تابعِ به‌کاررفته
    return bad ? n + "_" : n;
  };
  const isBuiltin = n => n in BUILTIN && !userFns.has(n);
  const PREC = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const isCmp = op => op === "==" || op === "!=" || op === "<" || op === "<=" || op === ">" || op === ">=";
  const isBoolK = e => (e.k === "bin" && (isCmp(e.op) || e.op === "&&" || e.op === "||")) || (e.k === "un" && e.op === "!");
  const err = m => { throw new Error(m); };
  const tIdx = t => t === "int" ? INT : REAL;
  let sc = new Map(), curCalls = new Set(), pyFloorNote = false;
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
  const simple = s => /^[\w.]+$/.test(s);
  const cv = (code, from, to) => {
    if (to === from) return code;
    if (PY) return to === "int" ? `int(${code})` : (/^-?\d+$/.test(code) ? code + ".0" : `float(${code})`);
    return to === "int" ? `(${INT})${simple(code) ? code : "(" + code + ")"}` : code;
  };
  function ex(e, min) {
    min = min || 0;
    let s, p = 9;
    switch (e.k) {
      case "num": {
        const isR = e.text.includes(".");
        s = PY ? (isR ? e.text : String(e.v)) : (isR ? e.text : (Math.abs(e.v) > 2147483647 && INT === "long long" ? e.text + "LL" : e.text));
        break;
      }
      case "var": s = ID(e.name); break;
      case "index": s = ID(e.name) + "[" + V(e.idx) + "]"; break;
      case "un":
        if (e.op === "floor") {
          if (ty(e.a) === "int") { s = PY && isBoolK(e.a) ? V(e.a) : ex(e.a, min); p = 9; break; }
          uses.add("math"); s = PY ? `math.floor(${V(e.a)})` : `(${INT})floor(${ex(e.a)})`;
        } else if (e.op === "-") { const t = PY && isBoolK(e.a) ? V(e.a) : ex(e.a, 8); s = t[0] === "-" ? "-(" + t + ")" : "-" + t; p = 8; } // «--x» در C کاهش است، نه دو منفی
        else if (PY) { s = "not " + ex(e.a, 8); p = 2.5; }
        else { s = "!" + ex(e.a, 8); p = 8; }
        break;
      case "call": s = callCode(e); break;
      case "bin": {
        const op = e.op;
        const ints = ty(e.a) === "int" && ty(e.b) === "int";
        if (op === "^") {
          uses.add("math");
          if (PY) { s = `${isBoolK(e.a) ? V(e.a) : ex(e.a, 9)} ** ${isBoolK(e.b) ? V(e.b) : ex(e.b, 9)}`; p = 8.5; }
          else { s = ints ? `(${INT})pow(${ex(e.a)}, ${ex(e.b)})` : `pow(${ex(e.a)}, ${ex(e.b)})`; }
          break;
        }
        p = PREC[op];
        const arith = !(op === "&&" || op === "||");
        const side = (x, right) => {
          let t = PY && arith && isBoolK(x) ? V(x) : ex(x, right ? p + 1 : p);
          if ((PY && isCmp(op) && x.k === "bin" && isCmp(x.op)) || (op === "||" && x.k === "bin" && x.op === "&&")) t = `(${t})`; // «&&» داخل «||» را برای خوانایی پرانتز می‌گذاریم
          return t;
        };
        let sym = op;
        if (PY) {
          if (op === "&&") sym = "and"; else if (op === "||") sym = "or";
          else if (op === "/" && ints) { sym = "//"; pyFloorNote = true; }
          else if (op === "%") pyFloorNote = true;
        }
        if (op === "%" && !PY && !ints) err("عملگر % برای عدد اعشاری به C/C++ تبدیل نمی‌شود (در «روند» هم خطای اجرایی است).");
        s = side(e.a, false) + " " + sym + " " + side(e.b, true);
        break;
      }
      default: err("عبارت پشتیبانی نمی‌شود.");
    }
    return p < min ? "(" + s + ")" : s;
  }
  function V(e) { // عبارت به‌عنوان «مقدار»
    const s = ex(e);
    if (!PY || !isBoolK(e)) return s;
    return e.k === "bin" && isCmp(e.op) ? `int(${s})` : `int(bool(${s}))`;
  }
  function callCode(e) {
    if (isBuiltin(e.name)) {
      const a = e.args, ts = a.map(ty), anyR = ts.includes("real");
      switch (e.name) {
        case "sqrt": uses.add("math"); return PY ? `math.sqrt(${V(a[0])})` : `sqrt(${ex(a[0])})`;
        case "abs":
          if (PY) return `abs(${V(a[0])})`;
          if (ts[0] === "int") { uses.add("stdlib"); return `abs(${ex(a[0])})`; }
          uses.add("math"); return C ? `fabs(${ex(a[0])})` : `abs(${ex(a[0])})`;
        case "ceil": case "round": {
          if (ts[0] === "int") return /^(num|var|index|call)$/.test(a[0].k) ? V(a[0]) : `(${V(a[0])})`; // بدون پرانتز ceil(a + b) * 2 غلط می‌شد
          uses.add("math");
          if (PY) return e.name === "ceil" ? `math.ceil(${V(a[0])})` : `math.floor(${ex(a[0], 5)} + 0.5)`;
          return `(${INT})${e.name}(${ex(a[0])})`;
        }
        case "min": case "max": {
          if (PY) return `${e.name}(${V(a[0])}, ${V(a[1])})`;
          const same = ts[0] === ts[1];
          if (CPP && same) { uses.add("algo"); // نوع صریح وقتی استنتاج قالب شکست می‌خورد: long long کنار عدد ثابت، یا نتیجه‌ی مقایسه (bool)
            const T = ts[0] === "int" && (INT !== "int" || a.some(isBoolK)) ? `<${INT}>` : ""; return `${e.name}${T}(${ex(a[0])}, ${ex(a[1])})`; }
          const A = ex(a[0], 5), B = ex(a[1], 5);
          return `(${A} ${e.name === "min" ? "<" : ">"} ${B} ? ${A} : ${B})`;
        }
      }
    }
    const f = userFns.get(e.name);
    if (f) curCalls.add(e.name);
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
  /* ───── ابزارهای تحلیل (برای for → range در پایتون) ───── */
  const exprsOf = s => {
    const L = [];
    switch (s.k) {
      case "assign": L.push(s.expr); break;
      case "callstmt": L.push(s.call); break;
      case "return": if (s.value) L.push(s.value); break;
      case "if": case "while": if (s.cond.e) L.push(s.cond.e); break;
      case "for": L.push(s.init, s.cond, s.step); break;
      case "output": s.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) L.push(parseExpr(a)); }); break;
      case "input": s.args.forEach(a => L.push(inputTarget(a))); break;
      case "decl": s.vars.forEach(d => { if (d.init != null && d.init !== "") splitTopLevel(String(d.init), ",").map(x => x.trim()).filter(Boolean).forEach(x => L.push(parseExpr(x))); }); break;
    }
    return L;
  };
  const kids = s => s.k === "if" ? [s.then || [], s.else || []] : (s.k === "while" || s.k === "for") ? [s.body || []] : [];
  const mentions = (e, nm) => {
    if (!e || typeof e !== "object") return false;
    if ((e.k === "var" || e.k === "index") && e.name === nm) return true;
    if (e.k === "assign") return mentions(e.target, nm) || mentions(e.value, nm);
    if (e.k === "index") return mentions(e.idx, nm);
    if (e.k === "un") return mentions(e.a, nm);
    if (e.k === "bin") return mentions(e.a, nm) || mentions(e.b, nm);
    if (e.k === "call") return e.args.some(x => mentions(x, nm));
    return false;
  };
  const hasCallOrIndex = e => !!e && (e.k === "call" || e.k === "index" || (e.k === "un" && hasCallOrIndex(e.a)) || (e.k === "bin" && (hasCallOrIndex(e.a) || hasCallOrIndex(e.b))));
  function assignedIn(list, set) {
    for (const s0 of expand(list)) {
      if (s0.k === "assign") set.add(s0.expr.target.name);
      if (s0.k === "input") s0.args.forEach(a => set.add(inputTarget(a).name));
      if (s0.k === "for") { set.add(s0.init.target.name); set.add(s0.step.target.name); }
      if (s0.k === "callstmt") { /* آرایه‌ها را فقط تابع تغییر می‌دهد؛ کران اندیس ندارد */ }
      kids(s0).forEach(b => assignedIn(b, set));
    }
    return set;
  }
  let escapes = new Set();
  function scanEscapes(list, stack) {
    for (const s0 of expand(list)) {
      const st = s0.k === "for" ? stack.concat(s0.init.target.name) : stack;
      const ex0 = exprsOf(s0);
      for (const nm of sc.keys()) if (!st.includes(nm) && ex0.some(x => mentions(x, nm))) escapes.add(nm);
      kids(s0).forEach(b => scanEscapes(b, st));
    }
  }
  function rangeOf(s) { // «for (i = A; i <= B; i = i + c)» ← range(...) یا null
    const v = s.init.target.name;
    if (s.init.op !== "=" || s.init.target.k !== "var" || escapes.has(v) || slot(v).type !== "int" || slot(v).arr) return null;
    const A = s.init.value, c = s.cond, st = s.step;
    if (st.target.k !== "var" || st.target.name !== v) return null;
    let d = null;
    if (st.op === "=") { const b = st.value; if (b.k === "bin" && (b.op === "+" || b.op === "-") && b.a.k === "var" && b.a.name === v && b.b.k === "num" && !b.b.text.includes(".")) d = b.op === "+" ? b.b.v : -b.b.v; }
    else if ((st.op === "+=" || st.op === "-=") && st.value.k === "num" && !st.value.text.includes(".")) d = st.op === "+=" ? st.value.v : -st.value.v;
    if (!d) return null;
    if (c.k !== "bin" || c.a.k !== "var" || c.a.name !== v || !["<", "<=", ">", ">="].includes(c.op)) return null;
    if ((d > 0) !== (c.op === "<" || c.op === "<=")) return null;
    const B = c.b;
    if (ty(A) !== "int" || ty(B) !== "int" || mentions(A, v) || mentions(B, v) || hasCallOrIndex(B) || hasCallOrIndex(A)) return null;
    const asg = assignedIn(s.body, new Set());
    if (asg.has(v)) return null;
    for (const nm of sc.keys()) if (asg.has(nm) && mentions(B, nm)) return null;
    let stop;
    if (c.op === "<" || c.op === ">") stop = ex(B);
    else {
      const k = c.op === "<=" ? 1 : -1;
      stop = B.k === "num" ? String(B.v + k) : `${ex(B, 5)} ${k > 0 ? "+" : "-"} 1`;
    }
    const start = ex(A);
    const isZero = A.k === "num" && A.v === 0;
    if (d === 1 && isZero) return `range(${stop})`;
    return `range(${start}, ${stop}${d === 1 ? "" : ", " + d})`;
  }
  /* ───── دستورها ───── */
  const lines = [];
  const put = (n, t) => lines.push("    ".repeat(n) + t);
  const lval = t => t.k === "index" ? ID(t.name) + "[" + V(t.idx) + "]" : ID(t.name);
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
  function stepCode(a, n) { // «x = x + e» → x += e / x++
    a = pyTemps(a, n);
    const tgt = a.target, tt = slot(tgt.name).type, L = lval(tgt);
    /* کلِ آرایه فقط از تابعِ آرایه‌بازگردان مقدار می‌گیرد: B = f() */
    const vf = a.value && a.value.k === "call" && userFns.get(a.value.name);
    if (a.op === "=" && tgt.k === "var" && slot(tgt.name).arr && vf && vf.retArr) {
      if (PY) return "_r = " + callCode(a.value) + "; " + L + "[:len(_r)] = _r"; // کپیِ خانه‌ها؛ «=» دو نام را یک لیست می‌کرد
      if (C) err("بازگشت آرایه از تابع در خروجی C پشتیبانی نمی‌شود؛ C++ یا Python را انتخاب کن.");
      const len = slot(tgt.name).len;
      if (len == null) err(`طول آرایه‌ی «${tgt.name}» معلوم نیست؛ با طول ثابت تعریفش کن تا به C++ تبدیل شود.`);
      uses.add("vector");
      return "{ vector<" + tIdx(tt) + "> _r = " + callCode(a.value) + "; for (int _i = 0; _i < (int)_r.size() && _i < " + len + "; _i++) " + L + "[_i] = _r[_i]; }";
    }
    if (a.op === "=") {
      const b = a.value;
      if (b.k === "bin" && ["+", "-", "*", "/"].includes(b.op) && (b.a.k === "var" || b.a.k === "index") && b.a.name === tgt.name && lval(b.a) === L && !(tgt.k === "index" && (hasCall(tgt.idx) || hasCall(b.b))) && ty(b) === tt && !(b.op === "/" && tt !== "int")) {
        const one = b.b.k === "num" && b.b.v === 1 && !b.b.text.includes(".");
        if (!PY && one && (b.op === "+" || b.op === "-")) return L + (b.op === "+" ? "++" : "--");
        const sym = b.op === "/" && PY ? "//" : b.op;
        if (b.op === "/" && PY) pyFloorNote = true;
        return `${L} ${sym}= ${V(b.b)}`;
      }
      return L + " = " + cv(V(a.value), ty(a.value), tt);
    }
    const op = a.op[0], synth = { k: "bin", op, a: tgt, b: a.value };
    if (op === "%" && !PY && !(tt === "int" && ty(a.value) === "int")) err("عملگر % برای عدد اعشاری به C/C++ تبدیل نمی‌شود (در «روند» هم خطای اجرایی است).");
    if (!PY && (op === "+" || op === "-") && a.value.k === "num" && a.value.v === 1 && !a.value.text.includes(".")) return L + op + op;
    if (ty(synth) === tt) {
      if (op === "/" && PY) { pyFloorNote = true; return `${L} //= ${V(a.value)}`; }
      if (op === "%" && PY) pyFloorNote = true;
      return `${L} ${op}= ${V(a.value)}`;
    }
    if (!PY && tgt.k === "index" && (hasCall(tgt.idx) || hasCall(a.value))) return `${L} ${op}= ${V(a.value)}`; // در C هم همان تبدیل نوع انجام می‌شود، ولی تابع یک بار صدا زده می‌شود
    return L + " = " + cv(V(synth), ty(synth), tt);
  }
  const cLit = t => t.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  function emitOutput(args, n, eol, trail) {
    const it = args.map(a => /^"[^"]*"$/.test(a) ? { lit: a.slice(1, -1) } : (e => ({ e, t: ty(e) }))(parseExpr(a)));
    if (PY) {
      const parts = it.map(x => x.lit != null ? JSON.stringify(x.lit) : V(x.e));
      put(n, `print(${parts.join(", ")}${eol ? "" : trail ? ', end=" "' : ', end=""'})`);
      return;
    }
    const tk = []; // کدهای سازنده: {lit} یا {code, t}
    it.forEach((x, i) => {
      const cur = x.lit != null ? { lit: x.lit } : { code: x, t: x.t };
      if (i > 0) { const pv = tk[tk.length - 1]; if (pv.lit != null) pv.lit += " "; else if (cur.lit != null) cur.lit = " " + cur.lit; else tk.push({ lit: " " }); }
      tk.push(cur);
    });
    if (trail && tk.length) { const pv = tk[tk.length - 1]; if (pv.lit != null) pv.lit += " "; else tk.push({ lit: " " }); }
    if (CPP) {
      const parts = tk.map(x => x.lit != null ? `"${cLit(x.lit)}"` : x.t === "real" ? ex(x.code.e) : ex(x.code.e, 5));
      if (eol) parts.push("endl");
      put(n, "cout << " + parts.join(" << ") + ";");
    } else {
      const fm = [], av = [];
      tk.forEach(x => {
        if (x.lit != null) fm.push(cLit(x.lit).replace(/%/g, "%%"));
        else if (x.t === "real") { fm.push("%g"); av.push(ex(x.code.e)); }
        else { fm.push(INT === "int" ? "%d" : "%lld"); av.push(INT !== "int" && !(x.code.e.k === "var" || x.code.e.k === "index" || (x.code.e.k === "call" && userFns.has(x.code.e.name))) ? `(long long)(${ex(x.code.e)})` : ex(x.code.e)); }
      });
      if (eol) fm.push("\\n");
      put(n, `printf("${fm.join("")}"${av.length ? ", " + av.join(", ") : ""});`);
    }
  }
  function emitInput(args, n) {
    const ts = args.map(a => inputTarget(a));
    const tp = ts.map(t => slot(t.name).type);
    if (PY) {
      const f = t => t === "int" ? "int" : "float";
      if (ts.length === 1) put(n, `${lval(ts[0])} = ${f(tp[0])}(input())`);
      else if (tp.every(t => t === tp[0])) put(n, `${ts.map(lval).join(", ")} = map(${f(tp[0])}, input().split())`);
      else { put(n, `${ts.map(lval).join(", ")} = input().split()`); ts.forEach((t, i) => put(n, `${lval(t)} = ${f(tp[i])}(${lval(t)})`)); }
    } else if (CPP) put(n, "cin >> " + ts.map(lval).join(" >> ") + ";");
    else put(n, `scanf("${tp.map(t => t === "int" ? (INT === "int" ? "%d" : "%lld") : "%lf").join(" ")}", ${ts.map(t => "&" + lval(t)).join(", ")});`);
  }
  function cond(c) { if (c.k === "concept") err(`شرطِ توصیفی «${c.text}» به کد تبدیل نمی‌شود؛ اول آن را به یک شرط واقعی (مثل n > 0) تبدیل کن.`); return ex(c.e); }
  function emitDecl(s, n) {
    if (PY) {
      for (const d of s.vars) {
        const t = d.type, nm = ID(d.name), z = t === "int" ? "0" : "0.0";
        if (d.arrLen == null) {
          if (d.init != null && d.init !== "") { const init = parseExpr(d.init); put(n, `${nm} = ${cv(V(init), ty(init), t)}`); }
        } else {
          const parts = d.init != null && d.init !== "" ? splitTopLevel(d.init, ",").map(x => x.trim()).filter(Boolean).map(parseExpr) : [];
          const vals = parts.map(x => cv(V(x), ty(x), t));
          if (!vals.length) put(n, `${nm} = [${z}] * ${d.arrLen}`);
          else put(n, `${nm} = [${vals.join(", ")}]` + (d.arrLen > vals.length ? ` + [${z}] * ${d.arrLen - vals.length}` : ""));
        }
      }
      return;
    }
    const groups = new Map();
    for (const d of s.vars) {
      const nm = ID(d.name), hasI = d.init != null && d.init !== "";
      let item;
      if (d.arrLen == null) item = nm + (hasI ? " = " + (init => cv(V(init), ty(init), d.type))(parseExpr(d.init)) : "");
      else {
        const parts = hasI ? splitTopLevel(d.init, ",").map(x => x.trim()).filter(Boolean).map(parseExpr) : [];
        item = `${nm}[${d.arrLen}]` + (parts.length ? ` = {${parts.map(x => cv(V(x), ty(x), d.type)).join(", ")}}` : "");
      }
      if (!groups.has(d.type)) groups.set(d.type, []);
      groups.get(d.type).push(item);
    }
    for (const [t, items] of groups) put(n, `${tIdx(t)} ${items.join(", ")};`);
  }
  function expand(list) {
    const out = [];
    for (const s of list) {
      if (s.k === "multi") s.body.forEach((r, i) => { if (i && s.sub === "output") out.push({ k: "newline" }); out.push(r); });
      else out.push(s);
    }
    return out;
  }
  function block(list, n, isTop) {
    const L = expand(list), before = lines.length;
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (s.k === "output") {
        const eol = L[i + 1] && L[i + 1].k === "newline";
        emitOutput(s.args, n, eol, !eol && !(isTop && i === L.length - 1));
        if (eol) i++;
      } else stmt(s, n);
    }
    if (PY && lines.length === before) put(n, "pass");
  }
  function stmt(s, n, asElif) {
    switch (s.k) {
      case "decl": emitDecl(s, n); break;
      case "input": emitInput(s.args, n); break;
      case "newline": put(n, PY ? "print()" : CPP ? "cout << endl;" : 'printf("\\n");'); break;
      case "assign": put(n, stepCode(s.expr, n) + (PY ? "" : ";")); break;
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
            put(n, "return vector<" + tIdx(d.type) + ">(" + ID(s.value.name) + ", " + ID(s.value.name) + " + " + len + ");");
            break;
          }
          put(n, "return " + V(s.value) + (PY ? "" : ";")); // پایتون: لیست؛ C++: پاس‌دادن وکتور تابع دیگر
          break;
        }
        put(n, "return" + (s.value ? " " + cv(V(s.value), ty(s.value), cur.ret) : "") + (PY ? "" : ";")); break;
      }
      case "if": {
        const kw = asElif ? (PY ? "elif" : "} else if") : "if";
        put(n, PY ? `${kw} ${cond(s.cond)}:` : `${kw} (${cond(s.cond)}) {`);
        block(s.then, n + 1);
        const el = s.else || [];
        if (el.length === 1 && el[0].k === "if") {
          stmt(el[0], n, true);
        } else if (el.length) {
          if (PY) put(n, "else:"); else lines.push("    ".repeat(n) + "} else {");
          block(el, n + 1);
          if (!PY) put(n, "}");
        } else if (!PY) put(n, "}");
        break;
      }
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
          const r = rangeOf(s);
          if (r) { put(n, `for ${ID(s.init.target.name)} in ${r}:`); loopPre.push(null); block(s.body, n + 1); loopPre.pop(); }
          else { put(n, stepCode(s.init, n)); put(n, `while ${ex(s.cond)}:`); loopPre.push(m => put(m, stepCode(s.step, m))); block(s.body, n + 1); loopPre.pop(); put(n + 1, stepCode(s.step, n + 1)); }
        } else {
          put(n, `for (${stepCode(s.init)}; ${ex(s.cond)}; ${stepCode(s.step)}) {`);
          loopPre.push(null); block(s.body, n + 1); loopPre.pop(); put(n, "}");
        }
        break;
      default: err("دستور پشتیبانی‌نشده: " + s.k);
    }
  }
  function collect(f) {
    sc = new Map();
    (f.params || []).forEach(p => sc.set(p.name, { type: p.type, arr: p.isArr, len: p.isArr ? p.len || null : null }));
    walkStmts(f.body, s => { if (s.k === "decl") s.vars.forEach(d => sc.set(d.name, { type: d.type, arrLen: d.arrLen, arr: d.arrLen != null, len: d.arrLen != null ? d.arrLen : null })); });
    escapes = new Set(); scanEscapes(f.body, []);
    (f.params || []).forEach(p => escapes.add(p.name));
  }
  let cur = { ret: "int" };
  const loopPre = [];
  const protoItems = [], fnLines = [];
  let needProto = false;
  const paramList = f => f.params.map(p => p.isArr ? `${tIdx(p.type)} ${ID(p.name)}[${p.len || ""}]` : `${tIdx(p.type)} ${ID(p.name)}`).join(", ");
  prog.funcs.forEach((f, fi) => {
    collect(f); cur = f; lines.length = 0; curCalls = new Set();
    let rt = f.ret === "void" ? "void" : tIdx(f.ret);
    if (f.retArr) {
      if (C) err("بازگشت آرایه از تابع در خروجی C پشتیبانی نمی‌شود؛ C++ یا Python را انتخاب کن.");
      if (!PY) { rt = "vector<" + rt + ">"; uses.add("vector"); } // در پایتون نوع نوشته نمی‌شود
    }
    if (PY) put(0, `def ${ID(f.name, true)}(${f.params.map(p => ID(p.name)).join(", ")}):`);
    else { protoItems.push(`${rt} ${ID(f.name, true)}(${paramList(f)});`); put(0, `${rt} ${ID(f.name, true)}(${paramList(f)}) {`); }
    let body = f.body.slice();
    const lastS = body[body.length - 1];
    if (f.ret === "void" && lastS && lastS.k === "return" && !lastS.value) body.pop();
    block(body, 1);
    if (!PY) put(0, "}");
    fnLines.push(lines.slice().join("\n"));
    for (const nm of curCalls) if (prog.funcs.findIndex(g => g.name === nm) > fi) needProto = true;
  });
  collect(prog.main); cur = { ret: "int" }; lines.length = 0;
  const mainIndent = PY ? 0 : 1;
  if (!PY) put(0, "int main() {");
  block(prog.main.body, mainIndent, true);
  if (!PY) { put(1, "return 0;"); put(0, "}"); }
  const mainText = lines.join("\n");
  /* ───── سرِ فایل ───── */
  const H = [];
  if (PY) {
    if (uses.has("math")) H.push("import math", "");
    if (pyFloorNote) H.push("# توجه: در پایتون // و % برای عددهای منفی با C/C++ فرق دارند (// به سمت منفی بی‌نهایت گرد می‌کند).", "");
    return [H.join("\n").trim(), ...fnLines, mainText, ""].filter(x => x !== "").join("\n\n").replace(/\n\n\n+/g, "\n\n") + "\n";
  }
  if (CPP) {
    H.push("#include <iostream>");
    if (uses.has("math")) H.push("#include <cmath>");
    if (uses.has("stdlib")) H.push("#include <cstdlib>");
    if (uses.has("algo")) H.push("#include <algorithm>");
    if (uses.has("vector")) H.push("#include <vector>");
    H.push("using namespace std;");
  } else {
    H.push("#include <stdio.h>");
    if (uses.has("stdlib")) H.push("#include <stdlib.h>");
    if (uses.has("math")) H.push("#include <math.h>");
  }
  const parts = [H.join("\n")];
  if (needProto) parts.push(protoItems.join("\n"));
  return [...parts, ...fnLines, mainText].join("\n\n") + "\n";
}

