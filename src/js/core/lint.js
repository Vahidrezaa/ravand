/* ---------- بررسی‌کننده‌ی متنِ واردشده ----------
   همه‌ی خطاها را سطربه‌سطر با جای دقیق و پیشنهادِ اصلاح برمی‌گرداند.
   داورِ نهایی خودِ پارسر است: چیزی که پارسر می‌پذیرد «خطای نحوی» گزارش نمی‌شود و
   این فایل هیچ قاعده‌ای از زبان را عوض نمی‌کند؛ اصلاح‌ها فقط با دکمه‌ی کاربر اعمال می‌شوند. */

/* سطر را جدا از بقیه با پارسرِ واقعی می‌سنجد؛ null یعنی درست است */
function lintLineError(t) {
  try {
    if (!t || t === "}" || t === "} else {" || t === "main {" || /^do\s*\{$/.test(t)) return null;
    if (/^func\s/.test(t)) parseProgram(t + "\n}\nmain {\n}");
    else if (/^}\s*else\s+if\s*\(.*\{$/.test(t)) parseProgram("main {\nif (1) {\n" + t + "\n}\n}");
    else if (/^}\s*while\s*\(.*\)\s*;?$/.test(t)) parseProgram("main {\ndo {\n" + t + "\n}");
    else if (/\{$/.test(t) && t !== "{") parseProgram("main {\n" + t + "\n}\n}");
    else {
      const s = parseStatement(t, 0, { lines: [t] }).stmt; // آرگومان‌های output را پارسر دیر می‌خواند؛ اینجا همان‌وقت
      if (s.k === "output") s.args.forEach(a => { if (!/^"[^"]*"$/.test(a)) parseExpr(a); });
    }
    return null;
  } catch (e) { return e; }
}

/* تابعی روی تکه‌های بیرون از رشته اعمال می‌شود */
const lintOutside = (s, fn) => s.split(/("[^"]*"?)/).map((p, i) => i % 2 ? p : fn(p)).join("");

/* نویسه‌هایی که از تلگرام، Word، سایت‌ها و کیبورد فارسی می‌آیند */
const LINT_INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u00AD]/g;
const LINT_CHARS = { "؛": ";", "،": ",", "≤": "<=", "≥": ">=", "≠": "!=", "←": "=", "×": "*", "÷": "/", "−": "-", "–": "-", "—": "-", "（": "(", "）": ")", "｛": "{", "｝": "}", "٫": "." };
function lintChars(t) {
  const why = new Set();
  let s = t.replace(/[“”„]/g, () => (why.add("گیومه‌ی کج (“ ”) باید \" معمولی باشد"), '"'))
    .replace(/[‘’]/g, () => (why.add("آپاستروف کج"), "'"));
  s = lintOutside(s, p => p
    .replace(LINT_INVISIBLE, () => (why.add("نویسه‌ی نامرئی (معمولاً از تلگرام یا Word می‌آید)"), ""))
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, () => (why.add("فاصله‌ی غیرمعمول"), " "))
    .replace(/[۰-۹٠-٩]/g, c => (why.add("رقم فارسی/عربی؛ عددها باید انگلیسی باشند"), String((c.charCodeAt(0) & 15) % 10)))
    .replace(/[«»]/g, () => (why.add("گیومه‌ی فارسی « » باید \" باشد"), '"'))
    .replace(/[؛،≤≥≠←×÷−–—（）｛｝٫]/g, c => (why.add("«" + c + "» باید «" + LINT_CHARS[c] + "» باشد"), LINT_CHARS[c])));
  return { s: s.trim(), why: [...why] };
}

const lintType = t => ({ float: "real", double: "real", long: "int", "long long": "int", short: "int", bool: "int", unsigned: "int" }[t] || t);
const lintParams = s => splitTopLevel(s, ",").map(p => p.trim().replace(/^(float|double|long long|long|short|bool|unsigned)\b/, m => lintType(m))).filter(p => p && p !== "void").join(", ");
const lintArgs = s => splitTopLevel(s, ",").map(x => x.trim()).filter(Boolean);

/* عادت‌های C / C++ / Python / شبه‌کد → قواعد «روند». هر قاعده: سطرِ تازه (یا آرایه‌ی سطرها) و دلیل */
function lintHabits(t) {
  const why = [];
  let s = t, m;
  const set = (v, w) => { if (v !== s) { s = v; why.push(w); } };
  const done = (lines, w) => { why.push(w); return { lines, why }; };

  if (/^```/.test(s)) return done([], "سطرِ ``` از متنِ هوش مصنوعی مانده و جزو برنامه نیست؛ حذفش کن.");
  if (/^(#\s*include\b|using\s+namespace\b|import\s|from\s+\w+\s+import\b)/.test(s)) return done([], "این سطرِ کتابخانه در «روند» لازم نیست؛ حذفش کن.");
  if (/^[#*]|^\/\*.*\*\/$/.test(s)) return done(["// " + s.replace(/^(#+|\/\*+|\*+\/?)\s*|\s*\*\/$/g, "")], "توضیح (کامنت) فقط با // نوشته می‌شود.");
  if (/^[\u0600-\u06FF]/.test(s)) return done(["// " + s], "این سطر متنِ فارسی است نه دستور؛ اگر توضیح است اولش // بگذار (یا حذفش کن).");
  set(lintOutside(s, p => p.replace(/\/\*.*?\*\//g, "")).trim(), "توضیح /* */ پشتیبانی نمی‌شود؛ از // استفاده کن.");
  set(lintOutside(s, p => p.replace(/\bstd::/g, "")), "std:: لازم نیست.");
  if (/^(end|end\s*if|end\s*while|end\s*for|endif|endwhile|endfor|\}\s*;)$/i.test(s)) return done(["}"], "پایان بلوک فقط «}» است.");

  set(s.replace(/^(\}?\s*)(If|IF|While|WHILE|For|FOR|Else|ELSE|Input|INPUT|Output|OUTPUT|Int|INT|Real|REAL|Main|MAIN|Func|FUNC|Return|RETURN|Decl|Do)\b/, (x, a, k) => a + k.toLowerCase()), "کلیدواژه‌ها با حروف کوچک نوشته می‌شوند.");
  set(s.replace(/^\}\s*(elif|elseif)\b/, "} else if").replace(/^(elif|elseif)\b/, "else if"), "به‌جای elif بنویس «} else if (…) {».");
  set(s.replace(/^\}\s*else\s*\{$/, "} else {"), "شکل درست: «} else {».");
  set(s.replace(/^main\s*\{$/, "main {"), "شکل درست: «main {».");

  if (/^(?:(?:int|void)\s+)?main\s*(\([^)]*\))?\s*:?\s*\{?$/.test(s) && s !== "main {") return done(["main {"], "تابع اصلی فقط «main {» است (بدون int و پرانتز).");
  if ((m = /^(int|real|void|float|double|long long|long|bool)\s+([A-Za-z_]\w*)\s*\((.*)\)\s*\{?$/.exec(s))) return done([`func ${lintType(m[1])} ${m[2]}(${lintParams(m[3])}) {`], "تابع با کلمه‌ی func شروع می‌شود: «func int name(int a) {».");
  if ((m = /^(int|real|float|double|long long|long|bool)\s*\*\s*([A-Za-z_]\w*)\s*\((.*)\)\s*\{?$/.exec(s))) return done([`func ${lintType(m[1])}[] ${m[2]}(${lintParams(m[3])}) {`], "بازگشت آرایه در «روند» با نوعِ int[] یا real[] نوشته می‌شود (نه int*).");
  if ((m = /^(?:def|function)\s+([A-Za-z_]\w*)\s*\((.*)\)\s*[:{]?$/.exec(s))) return done([`func int ${m[1]}(${lintArgs(m[2]).map(p => /^(int|real)\b/.test(p) ? p : "int " + p).join(", ")}) {`], "تابع این‌طور تعریف می‌شود: «func int name(int a) {» (نوع‌ها را بررسی کن).");
  if (/^func\s+(float|double|long long|long|bool)\b/.test(s) || /^func\s.*[(,]\s*(float|double|long|bool)\b/.test(s)) set(s.replace(/\b(float|double|long long|long|bool)\b/g, x => lintType(x)), "نوع‌ها فقط int و real هستند.");

  set(s.replace(/^(decl\s+)?(float|double|long long|long|short|bool|unsigned)\b/, (x, d, ty) => (d || "") + lintType(ty)), "نوع‌ها فقط int و real هستند (اعشاری: real).");
  if (/^(decl\s+)?(string|char|auto|var|let|const)\b/.test(s)) return { lines: null, why: ["فقط متغیر عددی داریم (int و real)؛ رشته، نویسه و var پشتیبانی نمی‌شود. متن را مستقیم در output(\"…\") بنویس."] };
  if ((m = /^(decl\s+)?(int|real)\s+([A-Za-z_]\w*(?:\s+[A-Za-z_]\w*)+)\s*;?$/.exec(s))) set(`${m[1] || ""}${m[2]} ${m[3].split(/\s+/).join(", ")}`, "بین نام متغیرها ویرگول بگذار.");

  /* ورودی و خروجی */
  if ((m = /^cin\s*>>\s*(.+?);?$/.exec(s))) return done([`input(${m[1].split(">>").map(x => x.trim()).join(", ")})`], "ورودی با input(…) نوشته می‌شود، نه cin.");
  if ((m = /^scanf\s*\(\s*"[^"]*"\s*,\s*(.+)\)\s*;?$/.exec(s))) return done([`input(${lintArgs(m[1]).map(x => x.replace(/^&/, "")).join(", ")})`], "ورودی با input(…) نوشته می‌شود، نه scanf.");
  if ((m = /^([A-Za-z_]\w*(?:\[[^\]]*\])?)\s*=\s*(?:(?:int|float)\s*\(\s*)?input\s*\(\s*(?:"[^"]*")?\s*\)\s*\)?\s*;?$/.exec(s))) return done([`input(${m[1]})`], "ورودی این‌طور است: input(a).");
  if ((m = /^(?:read|get)\s+([A-Za-z_].*?);?$/i.exec(s))) return done([`input(${m[1]})`], "ورودی با input(…) نوشته می‌شود.");
  if ((m = /^cout\s*<<\s*(.+?);?$/.exec(s))) {
    const parts = m[1].split(/<<(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => x.trim());
    const out = []; let cur = [];
    const flush = () => { if (cur.length) out.push(`output(${cur.join(", ")})`); cur = []; };
    for (const p of parts) {
      if (p === "endl" || p === '"\\n"') { flush(); out.push("newline"); }
      else if (!/^"\s*"$/.test(p)) cur.push(p.replace(/\\n"$/, '"'));
    }
    flush();
    return done(out, "خروجی با output(…) و سطر جدید با newline نوشته می‌شود، نه cout.");
  }
  if ((m = /^printf\s*\(\s*"([^"]*)"\s*(?:,\s*(.+))?\)\s*;?$/.exec(s))) {
    const nl = /\\n$/.test(m[1]), args = lintArgs(m[2] || ""), out = [];
    let k = 0;
    m[1].replace(/\\n/g, "").split(/(%[-+0-9.]*(?:ll|l)?[dif])/).forEach((p, i) => { if (i % 2) out.push(args[k++]); else if (p.trim()) out.push(`"${p.trim()}"`); });
    const r = out.filter(Boolean);
    return done([...(r.length ? [`output(${r.join(", ")})`] : []), ...(nl ? ["newline"] : [])], "خروجی با output(…) نوشته می‌شود، نه printf (سطر جدید: newline).");
  }
  if ((m = /^(?:print|write|console\.log|System\.out\.println?)\s*\((.*)\)\s*;?$/.exec(s))) return done([m[1].trim() ? `output(${m[1]})` : "newline"], "دستور چاپ output(…) است.");
  if ((m = /^(input|output)\s+(?!\()(.+?);?$/.exec(s))) return done([`${m[1]}(${m[2]})`], `${m[1]} پرانتز می‌خواهد.`);
  if (/^endl\s*;?$/.test(s)) return done(["newline"], "سطر جدید با newline است.");

  /* شرط‌ها و حلقه‌ها */
  if ((m = /^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\((.*)\)\s*:?\s*\{?$/.exec(s))) {
    const a = lintArgs(m[2]), from = a.length > 1 ? a[0] : "0", to = a.length > 1 ? a[1] : a[0], step = a[2] || "1";
    return done([`for (${m[1]} = ${from}; ${m[1]} ${step[0] === "-" ? ">" : "<"} ${to}; ${m[1]} += ${step}) {`], "حلقه‌ی for این‌طور است: for (i = 0; i < n; i += 1) {.");
  }
  if ((m = /^for\s*\(\s*(?:int|real)\s+(.*)$/.exec(s))) set("for (" + m[1], "متغیر حلقه را داخل for تعریف نکن؛ بالای main بنویس «decl int i».");
  const isCond = /^(\}\s*)?(else\s+)?(if|while)\b|^for\b/.test(s);
  if (isCond) {
    set(lintOutside(s, p => p.replace(/\band\b/g, "&&").replace(/\bor\b/g, "||").replace(/\bnot\b\s*/g, "!")), "به‌جای and/or/not بنویس && و || و !.");
    if ((m = /^(\}\s*else\s+|else\s+)?(if|while)\s+(?!\()(.+?)\s*(?:then|do)?\s*[:{]?\s*$/.exec(s))) set(`${m[1] || ""}${m[2]} (${m[3].replace(/\s*(then|do|:)$/, "")}) {`, "شرط داخل پرانتز می‌آید و سطر با «{» تمام می‌شود.");
    set(s.replace(/\)\s*(?::|then|do)\s*\{?$/, ") {"), "بعد از شرط فقط «{» می‌آید.");
    if (/^(\}\s*)?(else\s+)?(if|while)\s*\(/.test(s)) {
      const a = s.indexOf("("), b = matchParen(s, a);
      if (b > 0) set(s.slice(0, a) + lintOutside(s.slice(a, b + 1), p => p.replace(/(^|[^=!<>+\-*\/%])=(?![=<>])/g, "$1==")) + s.slice(b + 1), "در شرط برای مقایسه == بنویس (= فقط مقداردهی است).");
    }
  }
  set(lintOutside(s, p => p.replace(/<>/g, "!=").replace(/=</g, "<=").replace(/=>/g, ">=").replace(/:=/g, "=")), "عملگر درست: != ، <= ، >= و =.");
  set(lintOutside(s, p => p.replace(/\bmod\b/g, "%").replace(/\bdiv\b/g, "/")), "به‌جای mod بنویس %.");
  set(lintOutside(s, p => p.replace(/\bTrue\b|\btrue\b/g, "1").replace(/\bFalse\b|\bfalse\b/g, "0")), "true/false نداریم؛ 1 و 0 بنویس.");
  set(lintOutside(s, p => p.replace(/\bMath\./g, "")), "Math. لازم نیست.");
  set(s.replace(/^else\s*:\s*$/, "else {"), "بعد از else «{» می‌آید.");

  /* بدنه روی همان سطر: if (x) y = 1  یا  if (x) { y = 1 } */
  if ((m = /^((?:\}\s*else\s+)?(?:if|while|for)\s*)\(/.exec(s))) {
    const open = s.indexOf("("), close = matchParen(s, open);
    if (close > 0) {
      const head = s.slice(0, close + 1), rest = s.slice(close + 1).trim();
      if (!rest) set(head + " {", "بعد از پرانتز «{» لازم است (بدنه بین { } می‌آید).");
      else if (rest !== "{") {
        const body = rest.replace(/^\{/, "").replace(/\}$/, "").replace(/;\s*$/, "").trim();
        return done([head + " {", ...(body ? splitTopLevel(body, ";").map(x => "  " + x.trim()) : []), "}"], "بدنه باید در سطرهای جدا و بین { } باشد.");
      }
    }
  }
  /* پرانتز و کروشه و نقل‌قولِ جاافتاده */
  if ((s.match(/"/g) || []).length % 2) set(s.replace(/(\)\s*;?)?$/, (x, p) => '"' + (p || "")), "علامت \" بسته نشده است.");
  for (const [a, b] of [["[", "]"], ["(", ")"]]) {
    const bare = s.replace(/"[^"]*"/g, ""), d = bare.split(a).length - bare.split(b).length;
    const tail = /\s*\{$/.test(s) ? " {" : "";
    if (d > 0) set(s.replace(/\s*\{$/, "") + b.repeat(d) + tail, `«${b}» جا افتاده است.`);
    else if (d < 0) { let n = -d, v = s.replace(/\s*\{$/, ""); while (n--) { const i = v.lastIndexOf(b); v = v.slice(0, i) + v.slice(i + 1); } set(v + tail, `«${b}» اضافه است.`); }
  }
  return { lines: why.length ? [s] : null, why };
}

/* اصلاحِ کاملِ یک سطر: اول نویسه‌ها، بعد عادت‌ها */
function lintFixLine(t) {
  const s = lintChars(t).s;
  return lintLineError(s) ? lintHabits(s).lines || [s] : [s];
}

/* ستونِ دقیقِ خطا داخلِ عبارت‌های یک سطر */
function lintLocate(t) {
  const tryExpr = (src, at) => {
    try { parseExpr(src); return null; } catch (e) {
      const lead = src.length - src.trimStart().length;
      return { from: at + Math.min(e.pos || 0, Math.max(src.length - 1, lead)), msg: e.message };
    }
  };
  const list = (src, at, sep) => { let p = at; for (const part of splitTopLevel(src, sep)) { if (part.trim()) { const r = tryExpr(part, p); if (r) return r; } p += part.length + 1; } return null; };
  let m;
  if (/^\{|^\}(?!\s*(else|while)\b)/.test(t)) return null;
  if (/^(\}\s*else\s+)?(if|while)\s*\(|^\}\s*while\s*\(|^for\s*\(/.test(t)) {
    const a = t.indexOf("("), b = matchParen(t, a);
    if (b < 0) return null;
    const inner = t.slice(a + 1, b);
    if (/^for/.test(t)) return list(inner, a + 1, ";");
    return /^\s*"/.test(inner) ? null : tryExpr(inner, a + 1);
  }
  if ((m = /^((?:input|output)\s*\()(.*)\)\s*;?$/.exec(t))) return list(m[2], m[1].length, ",");
  if ((m = /^(return\b|call\s)/.exec(t))) return tryExpr(t.slice(m[0].length), m[0].length);
  if ((m = /^(decl\s+)?(int|real)\s+/.exec(t))) {
    let p = m[0].length;
    for (const part of splitTopLevel(t.slice(p), ",")) {
      const name = part.trim().split(/[\s=\[]/)[0], why = nameProblem(name);
      if (why) return { from: p + part.indexOf(name), to: p + part.indexOf(name) + Math.max(name.length, 1), msg: why };
      const size = /^\s*\w+\s*\[([^\]]*)\]/.exec(part);
      if (size && !/^\s*\d+\s*$/.test(size[1])) return { from: p + part.indexOf("["), msg: "اندازه‌ی آرایه باید یک عدد ثابت باشد، مثل A[100] (متغیر یا خالی مجاز نیست)." };
      p += part.length + 1;
    }
    return null;
  }
  return list(t.replace(/;\s*$/, ""), 0, ";");
}

function lintExplain(msg, atEnd) {
  if (msg === "انتهای عبارت اینجا بود.") return "بعد از این‌جا چیز اضافه‌ای آمده؛ شاید عملگر، ویرگول یا ؛ جا افتاده است.";
  if (msg === "عبارت نامعتبر است." && atEnd) return "عبارت ناقص است (مثلاً بعد از عملگر چیزی نیامده).";
  return msg;
}
/* سرِ بلوکی که «{» ندارد (شکلِ یک‌دستوریِ C): بدنه را با سطرهای بعدی می‌سنجد */
const LINT_BARE_HEAD = /^(\}\s*)?(else(\s+if\s*\(.*\))?|(if|while|for)\s*\(.*\))$/;
/* کدِ تورفتگی‌دار (Python): از روی تورفتگی‌ها «{ }» و main می‌سازد */
function lintPython(raw) {
  const head = /^(if|elif|else|while|for|def)\b.*:$/;
  const rows = raw.map(l => ({ ind: /^\s*/.exec(l)[0].replace(/\t/g, "    ").length, t: l.trim() })).filter(r => r.t && !/^(```|#|import\s|from\s)/.test(r.t));
  if (!rows.some(r => head.test(r.t)) || rows.some(r => /[{}]\s*$/.test(r.t))) return null;
  const funcs = [], main = [];
  let out = main; const open = [];
  const close = () => { const b = open.pop(); out.push("  ".repeat(b.depth) + "}"); };
  for (const r of rows) {
    const cont = /^(elif|else)\b/.test(r.t);
    while (open.length && r.ind <= open[open.length - 1].ind && !(cont && r.ind === open[open.length - 1].ind)) close();
    if (!open.length) out = /^def\b/.test(r.t) ? funcs : main;
    let depth = open.length + (out === main ? 1 : 0), t = r.t;
    if (cont && open.length) { depth = open.pop().depth; t = "} " + t; }
    const isHead = head.test(r.t);
    if (isHead) t = t.replace(/\s*:$/, "");
    let lines = [t];
    if (isHead) {
      const h = lintHabits(t + " {");
      lines = h.lines || [t + " {"];
      if (!/\{$/.test(lines[0])) lines[0] += " {";
    } else if (lintLineError(t)) { const h = lintHabits(t); if (h.lines && h.lines.every(l => !lintLineError(l.trim()))) lines = h.lines; }
    lines.forEach(l => out.push("  ".repeat(depth) + l));
    if (isHead) open.push({ ind: r.ind, depth });
  }
  while (open.length) close();
  return [...funcs, "main {", ...main, "}"];
}

/* خطاهای نحوی و ساختاری همه‌ی سطرها */
function lintSyntax(src) {
  const raw = src.replace(/\r/g, "").split("\n"), diags = [];
  /* ``` ابتدا و انتها خودکار کنار گذاشته می‌شود */
  const nonEmpty = raw.map((l, i) => l.trim() ? i : -1).filter(i => i >= 0);
  const fence = new Set([nonEmpty[0], nonEmpty[nonEmpty.length - 1]].filter(i => i !== undefined && /^\s*```[A-Za-z+]*\s*$/.test(raw[i])));
  const code = raw.map((l, i) => fence.has(i) ? "" : stripComment(l).trim());
  const indent = i => /^[\s\u00A0]*/.exec(raw[i])[0];
  const comment = i => { const k = stripComment(raw[i]).length; return raw[i].length > k ? " " + raw[i].slice(k) : ""; };
  const nextCode = i => { for (let j = i + 1; j < code.length; j++) if (code[j]) return j; return -1; };
  const span = (i, from, to) => { // ستون‌ها نسبت به متنِ بدون فاصله‌ی ابتدایی
    const off = raw[i].indexOf(code[i]), base = off < 0 ? indent(i).length : off;
    if (from == null) return { from: base, to: base + Math.max(code[i].length, 1) };
    return { from: base + from, to: base + (to != null ? to : from + 1) };
  };
  const py = lintPython(raw);
  if (py) {
    const i = code.findIndex(t => /:$/.test(t));
    return [{ level: "error", line: i, ...span(i), msg: "این کد به سبک Python است (بلوک‌ها با تورفتگی). «روند» بلوک‌ها را با { } می‌شناسد؛ با دکمه‌ی زیر تبدیلش کن و بعد متغیرها را تعریف کن.", fix: { at: 0, del: raw.length, ins: py } }];
  }
  const add = (i, msg, o) => diags.push({ level: "error", line: i, ...span(i, o && o.from, o && o.to), msg, fix: (o && o.fix) || null });
  const lineFix = (i, lines, extra) => ({ at: i, del: 1 + (extra || 0), ins: lines.map((l, k) => indent(i) + l + (k === 0 && lines.length === 1 ? comment(i) : "")) });

  let surplus = code.reduce((n, t) => n + (t[0] === "}") - /\{$/.test(t), 0); // «}»های بی‌صاحب یعنی «{»ای جا افتاده
  const virtual = []; // { t: سطرِ اصلاح‌شده (یا اصلی)، i: شماره‌ی سطر، bad }
  const skip = new Set();
  for (let i = 0; i < code.length; i++) {
    let t = code[i];
    if (!t || skip.has(i)) continue;
    const nx = nextCode(i);
    /* «}» و else در دو سطر */
    if (t === "}" && nx > 0 && /^(else\b|elif\b)/i.test(code[nx])) {
      const joined = "} " + code[nx];
      const lines = lintFixLine(joined);
      if (!lines.length) lines.push(joined);
      let extra = nx - i, open = lines[0];
      const br = nextCode(nx);
      if (!/\{$/.test(open) && br > 0 && code[br] === "{") { lines[0] = open + " {"; extra = br - i; skip.add(br); }
      else if (!/\{$/.test(open)) lines[0] = open + " {";
      add(i, "else باید در همان سطرِ «}» نوشته شود: «} else {».", { fix: lineFix(i, lines, extra) });
      skip.add(nx); virtual.push(...lines.map(l => ({ t: l.trim(), i })));
      continue;
    }
    /* «{» در سطر بعد */
    if (nx > 0 && code[nx] === "{" && /^(int\s+main|void\s+main|main|func|if|while|for|do|else|\}\s*else|(int|real|void|float|double)\s+\w+\s*\()/i.test(t) && !/\{$/.test(t)) {
      const joined = t + " {";
      const lines = lintFixLine(joined);
      add(i, "«{» باید آخرِ همین سطر باشد، نه در سطر بعد.", { fix: lineFix(i, lines, nx - i) });
      skip.add(nx); virtual.push(...lines.map(l => ({ t: l.trim(), i })));
      continue;
    }
    /* بدنه‌ی بدون { } */
    const bare = LINT_BARE_HEAD.test(t) && nx > 0 && code[nx] !== "{";
    if (bare) {
      const head = lintFixLine(t + " {")[0];
      const after = nextCode(nx);
      if (!lintLineError(head)) {
        const onlyBrace = surplus > 0 || (after > 0 && code[after][0] === "}" && indent(after).length === indent(i).length && indent(nx).length > indent(i).length);
        const body = lintFixLine(code[nx]);
        if (onlyBrace) { surplus--; add(i, "آخر این سطر «{» جا افتاده است.", { fix: lineFix(i, [head]) }); virtual.push({ t: head, i }); continue; }
        if (body && body.every(l => !lintLineError(l.trim())) && !/^(if|while|for|else)\b/.test(body[0])) {
          const elseNext = after > 0 && /^else\b/.test(code[after]);
          const fix = { at: i, del: nx - i + 1, ins: [indent(i) + head, ...body.map(l => indent(i) + "    " + l.trim()), ...(elseNext ? [] : [indent(i) + "}"])] };
          if (elseNext) { // «}» و else در یک سطر می‌نشینند
            const rest = code[after] === "else" ? "else {" : code[after];
            fix.del = after - i + 1; fix.ins.push(indent(i) + "} " + rest);
            add(i, "بدنه باید بین { } باشد، حتی اگر یک دستور باشد.", { fix }); virtual.push({ t: head, i }, ...body.map(l => ({ t: l.trim(), i: nx }))); code[after] = "} " + rest; skip.add(nx); continue;
          }
          add(i, "بدنه باید بین { } باشد، حتی اگر یک دستور باشد.", { fix });
          virtual.push({ t: head, i }, ...body.map(l => ({ t: l.trim(), i: nx })), { t: "}", i: nx }); skip.add(nx); continue;
        }
      }
    }
    let err = lintLineError(t);
    if (!err) { virtual.push({ t: t.replace(/\s*;$/, ""), i }); continue; }
    const ch = lintChars(t);
    if (ch.why.length && !lintLineError(ch.s)) {
      const col = [...t].findIndex((c, k) => c !== ch.s[k]);
      add(i, ch.why.join("، ") + ".", { from: Math.max(col, 0), fix: lineFix(i, [ch.s]) });
      virtual.push({ t: ch.s, i }); continue;
    }
    const base = ch.why.length ? ch.s : t;
    const h = lintHabits(base);
    const good = h.lines && h.lines.every(l => /^\s*\/\//.test(l) || !lintLineError(l.trim()));
    const why = [...ch.why.map(w => w + "."), ...h.why];
    if (good) {
      add(i, why.join(" "), { fix: lineFix(i, h.lines) });
      virtual.push(...h.lines.filter(l => !/^\s*\/\//.test(l)).map(l => ({ t: l.trim(), i }))); continue;
    }
    if (ch.why.length) err = lintLineError(base) || err;
    const loc = lintLocate(base);
    let msg = lintExplain(loc ? loc.msg : err.message, loc && loc.from >= base.length - 1);
    if (why.length) msg += " — " + why.join(" ");
    add(i, msg, loc && !ch.why.length ? { from: loc.from, to: loc.to } : {});
    virtual.push({ t: base, i, bad: true });
  }

  /* ساختار: جفت‌شدنِ آکولادها و جای main و func */
  const headOk = v => v === "main {" || /^func\s/.test(v);
  const hasMain = virtual.some(v => v.t === "main {" || /^main\b.*\{$/.test(v.t));
  const stack = [];
  let outside = false;
  for (const v of virtual) {
    const t = v.t;
    if (t === "{") continue;
    const closes = t[0] === "}", opens = /\{$/.test(t);
    let popped = null;
    if (closes) popped = stack.pop() || null;
    if (/^\}\s*else\b/.test(t)) {
      if (!popped || popped.kind !== "if") add(v.i, "else بدون if: پیش از آن بدنه‌ی هیچ if‌ای بسته نمی‌شود.");
    } else if (/^\}\s*while\b/.test(t)) {
      if (!popped || popped.kind !== "do") add(v.i, "«} while (…)» فقط پایانِ do است.");
    } else if (t === "}" && popped && popped.kind === "do") add(v.i, "بعد از بدنه‌ی do باید «} while (شرط)» بیاید.");
    if (!stack.length && !closes && !headOk(t)) {
      if (hasMain && !outside && !v.bad) add(v.i, /^else\b/.test(t) ? "else بدون if." : "این سطر بیرون از main و تابع‌هاست. شاید یک «}» قبل از آن اضافه است (یا «{» کم است).");
      outside = true;
    } else outside = false;
    if (opens) {
      let kind = (/^(?:\}\s*else\s+)?(main|func|if|while|for|do)\b/.exec(t) || [])[1] || (/else/.test(t) ? "else" : "?");
      stack.push({ kind, i: v.i });
      if ((kind === "main" || kind === "func") && stack.length > 1) add(v.i, "main و تابع‌ها باید بیرون از همدیگر باشند؛ «}»ِ بلوک قبلی کم است.");
    }
  }
  if (stack.length) {
    const s = stack[stack.length - 1];
    add(s.i, `«{» این سطر بسته نشده است (${faNum(stack.length)} تا «}» کم است).`, { fix: { last: true, at: (l => l + 1)(raw.reduce((n, l, k) => l.trim() && !fence.has(k) ? k : n, 0)), del: 0, ins: stack.map((x, k) => "  ".repeat(stack.length - 1 - k) + "}") } });
  }
  if (!hasMain && virtual.length) {
    const funcs = virtual.some(v => /^func\s/.test(v.t));
    const i = virtual[0].i;
    add(i, "برنامه «main {» ندارد.", { fix: funcs ? { at: raw.length, del: 0, ins: ["main {", "}"] } : { at: 0, del: raw.length, ins: ["main {", ...raw.filter((l, k) => !fence.has(k)).map(l => "  " + l), "}"] } });
  }
  return diags;
}

/* خطاهای معنایی (بعد از درست‌شدنِ نحو): متغیر تعریف‌نشده، تابعِ ناموجود، … */
function lintSemantic(src, prog, lineOf) {
  const raw = src.split("\n"), diags = [], seen = new Set();
  const heads = new Map([["main", lineOf.get(prog.main)], ...prog.funcs.map(f => [f.name, lineOf.get(f)])]);
  const indent = i => /^\s*/.exec(raw[i] || "")[0];
  for (const e of staticCheck(prog)) {
    let i = e.stmt ? lineOf.get(e.stmt) : undefined;
    if (i === undefined) i = heads.get(e.flow) || 0;
    const line = raw[i] || "", name = (/«([A-Za-z_]\w*)»/.exec(e.msg) || [])[1];
    let from = indent(i).length, to = Math.max(stripComment(line).trimEnd().length, from + 1);
    if (name) { const m = new RegExp("\\b" + name + "\\b").exec(line.replace(/"[^"]*"/g, x => " ".repeat(x.length))); if (m) { from = m.index; to = from + name.length; } }
    let msg = e.msg.replace(/^\w+: /, ""), fix = null;
    if (name && /تعریف نشده/.test(msg)) {
      if (seen.has(e.flow + "/" + name)) continue;
      seen.add(e.flow + "/" + name);
      const arr = new RegExp("\\b" + name + "\\s*\\[").test(src), head = heads.get(e.flow);
      msg += arr ? ` آن را بالای ${e.flow} تعریف کن، مثل «decl int ${name}[100]».` : ` آن را بالای ${e.flow} تعریف کن: «decl int ${name}» (اعشاری: real).`;
      if (head !== undefined) fix = { at: head + 1, del: 0, ins: ["  decl int " + name + (arr ? "[100]" : "")] };
    } else if (name === "pow" && /وجود ندارد/.test(msg)) msg += " توان را با ^ بنویس: a^b.";
    else if (/return فقط در زیرفلوچارت/.test(msg)) { msg += " (در main سطرِ return را حذف کن.)"; if (/^\s*return\b[^{}]*$/.test(line)) fix = { at: i, del: 1, ins: [] }; }
    if (/انتظار می‌رفت|نامعتبر|انتهای عبارت|ناشناخته|بسته نشده/.test(msg)) { // ستونِ دقیقِ خطای عبارت
      const own = stripComment(line).trim(), loc = lintLocate(own);
      if (loc) { from = line.indexOf(own) + loc.from; to = loc.to != null ? line.indexOf(own) + loc.to : from + 1; }
    }
    if (!fix) { // عادت‌هایی که پارسر می‌پذیرد ولی درست اجرا نمی‌شوند: printf، ویرگولِ فارسی، i++
      const own = stripComment(line).trim(), tail = line.slice(stripComment(line).length);
      const ch = lintChars(own);
      let lines = null;
      if (ch.why.length && !lintLineError(ch.s)) { lines = [ch.s]; msg += " — " + ch.why.join("، ") + "."; }
      else {
        const h = lintHabits(own);
        if (h.lines && h.lines.every(l => !lintLineError(l.trim())) && /وجود ندارد|انتساب داخل عبارت|انتظار می‌رفت|نامعتبر|بسته نشده|انتهای عبارت|ناشناخته/.test(msg)) { lines = h.lines; msg += " " + h.why.join(" "); }
        else if (/i\+\+ و i--/.test(msg)) { const s = own.replace(/\b([A-Za-z_]\w*)\s*(\+\+|--)/g, (x, n, op) => n + " = " + n + " " + op[0] + " 1"); if (s !== own) lines = [s]; }
      }
      if (lines && !(lines.length === 1 && lines[0] === own)) fix = { at: i, del: 1, ins: lines.map(l => indent(i) + l + (lines.length === 1 && tail ? " " + tail : "")) };
    }
    diags.push({ level: e.level, line: i, from, to, msg, fix, flow: e.flow });
  }
  return diags;
}

/* { diags, loadable } — loadable همان چیزی است که دکمه‌ی «بارگذاری» می‌پذیرد */
function lintCode(src) {
  src = src.replace(/\r/g, "");
  if (!src.trim()) return { diags: [], loadable: false, empty: true };
  const cleaned = importClean(src), shift = cleaned !== src && /^\s*```/.test(src) ? src.slice(0, src.indexOf(cleaned)).split("\n").length - 1 : 0;
  const lineOf = new Map();
  let prog = null, error = null;
  try { prog = parseProgram(cleaned, lineOf); } catch (e) { error = e; }
  if (prog) {
    if (shift) lineOf.forEach((v, k) => lineOf.set(k, v + shift));
    return { diags: lintSemantic(src, prog, lineOf), loadable: true };
  }
  const diags = lintSyntax(src);
  if (!diags.length) { // هیچ‌وقت «وارد نشد» بی‌دلیل نماند
    const lines = src.split("\n"), i = Math.min(Math.max((error.line || 0) + shift, 0), lines.length - 1);
    diags.push({ level: "error", line: i, from: /^\s*/.exec(lines[i])[0].length, to: Math.max(lines[i].length, 1), msg: error.message, fix: null });
  }
  diags.sort((a, b) => a.line - b.line || a.from - b.from);
  return { diags, loadable: false };
}

/* اصلاح‌ها را از پایین به بالا اعمال می‌کند (اصلاح‌های هم‌پوشان به دورِ بعد می‌مانند) */
function lintApply(src, fixes) {
  const lines = src.replace(/\r/g, "").split("\n");
  let limit = Infinity;
  for (const f of fixes.filter(Boolean).sort((a, b) => b.at - a.at || b.del - a.del)) {
    if (f.at + f.del > limit) continue;
    lines.splice(f.at, f.del, ...f.ins); limit = f.del ? f.at : f.at - 0.5;
  }
  return lines.join("\n");
}
