/* ---------- آزمون‌های پروژه (تب «آزمون‌ها») ---------- */
const TEST_MAX = { cases: 200, text: 4000, tokens: 300, tokLen: 40, limit: 5000000, defLimit: 500000, title: 100, statement: 6000, ref: 20000 };
const hasTestData = t => !!t && (!!(t.cases && t.cases.length) || !!t.title || !!t.statement);
function newTests() { return { cmp: "exact", tol: 1e-6, ci: false, limit: 0, cases: [], title: "", statement: "", ref: "" }; }
function normTests(t) { // ورودیِ ناشناس (فایل/لینک/ذخیره‌ی قدیمی) را پاک و محدود می‌کند
  const o = newTests();
  if (!t || typeof t !== "object") return o;
  if (["exact", "float", "unordered"].includes(t.cmp)) o.cmp = t.cmp;
  const tol = Number(t.tol); if (Number.isFinite(tol) && tol >= 0 && tol <= 1) o.tol = tol;
  o.ci = t.ci === true;
  const tx = (v, n) => String(v == null ? "" : v).replace(/\u0000/g, "").slice(0, n);
  o.title = tx(t.title, TEST_MAX.title).replace(/[\r\n]+/g, " ").trim(); o.statement = tx(t.statement, TEST_MAX.statement); o.ref = tx(t.ref, TEST_MAX.ref);
  const lim = Math.floor(Number(t.limit)); if (Number.isFinite(lim) && lim > 0) o.limit = Math.min(Math.max(lim, 100), TEST_MAX.limit);
  if (Array.isArray(t.cases)) for (const c of t.cases.slice(0, TEST_MAX.cases)) {
    if (!c || typeof c !== "object") continue;
    o.cases.push({
      id: String(c.id || "").slice(0, 20) || ("c" + Math.random().toString(36).slice(2, 8)),
      name: String(c.name || "").slice(0, 80),
      inputs: (Array.isArray(c.inputs) ? c.inputs : []).slice(0, TEST_MAX.tokens).map(x => String(x).slice(0, TEST_MAX.tokLen)),
      expected: String(c.expected == null ? "" : c.expected).slice(0, TEST_MAX.text),
      hidden: c.hidden === true
    });
  }
  return o;
}
const NUM_RE = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
function sameOut(got, exp, T) {
  const nl = x => String(x).split("\n").map(l => l.trim().replace(/\s+/g, " ")).join("\n").replace(/^\n+|\n+$/g, "");
  let a = nl(got), b = nl(exp);
  if (T.ci) { a = a.toLowerCase(); b = b.toLowerCase(); }
  if (T.cmp === "unordered") return a.split("\n").sort().join("\n") === b.split("\n").sort().join("\n");
  if (T.cmp !== "float") return a === b;
  const la = a.split("\n"), lb = b.split("\n");
  if (la.length !== lb.length) return false;
  for (let i = 0; i < la.length; i++) {
    const ta = la[i].split(" "), tb = lb[i].split(" ");
    if (ta.length !== tb.length) return false;
    for (let k = 0; k < ta.length; k++) {
      if (NUM_RE.test(ta[k]) && NUM_RE.test(tb[k])) { const x = Number(ta[k]), y = Number(tb[k]); if (Math.abs(x - y) > T.tol * Math.max(1, Math.abs(y))) return false; }
      else if (ta[k] !== tb[k]) return false;
    }
  }
  return true;
}
/* یک آزمون را اجرا می‌کند: ok | wrong | error | limit | noinput */
function judgeCase(prog, c, T) {
  const lim = T.limit || TEST_MAX.defLimit, st = {};
  let got = "", status, msg = "";
  try { got = runToEnd(prog, { inputs: c.inputs.slice(), maxSteps: lim }, st); status = sameOut(got, c.expected, T) ? "ok" : "wrong"; }
  catch (e) { msg = (e && e.message) || String(e); status = /^بیش از/.test(msg) ? "limit" : /ورودی کافی نیست/.test(msg) ? "noinput" : "error"; }
  return { status, got, msg, steps: st.steps || 0 };
}

const _tests = {};
/* expected outputs always come from running the reference solution */
function fixedTests(ex) {
  if (!_tests[ex.id]) {
    // هر آزمون: «ورودی‌ها => خروجی» یا «answers=T,F => خروجی» برای تمرین‌های مفهومی
    const cases = ex.fx.tests.map(t => {
      const inSide = t.split("=>")[0].replace(/^@test/, "").trim();
      const answers = inSide.startsWith("answers=") ? inSide.replace(/^answers=/, "").split(",").map(x => x.trim()).filter(Boolean) : [];
      return { input: answers.length ? "" : inSide, answers };
    }).concat(ex.extra.map(s => ({ input: s, answers: [] })));
    const seen = new Set();
    _tests[ex.id] = cases.filter(c => { const k = c.input + "|" + c.answers.join(","); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(c => {
        const inputs = c.input.split(/\s+/).filter(Boolean);
        return { inputs, answers: c.answers, expected: runToEnd(parseProgram(ex.fx.code), { inputs, answers: c.answers, maxSteps: 500000, dec: 6 }) };
      });
  }
  return _tests[ex.id];
}
/* آزمون تازه: خروجی درست از اجرای پاسخ کتاب؛ اگر ورودیِ تازه با مسئله جفت نشد (مثلاً ورودی اول تعداد خواندن‌ها را تعیین می‌کند و کم/زیاد می‌شود) کنار گذاشته می‌شود */
function freshCase(ref, inputs, answers) {
  try {
    const expected = runToEnd(ref, { inputs, answers, maxSteps: 100000, dec: 6 });
    return expected != null && expected.length <= 2000 ? { inputs, answers, expected, rnd: true } : null;
  } catch (e) { return null; }
}
/* آزمون‌های تصادفیِ هم‌دامنه با مسئله (تا ۳ مورد): مقدارها از محدوده‌ی خودِ آزمون‌های ثابت برمی‌آیند تا کاربر از فضای مسئله بیرون نرود؛ ورودی نخست ثابت می‌ماند چون معمولاً تعداد داده‌هاست */
function randomTests(ex, fixed) {
  const out = [];
  let ref = null;
  const refOf = () => ref || (ref = parseProgram(ex.fx.code));
  for (const t of fixed) {
    if (out.length >= 3) break;
    if (t.answers.length) { // تمرین مفهومی: ترتیب تازه‌ی درست/نادرست‌ها
      for (let k = 0; k < 2 && out.length < 3; k++) {
        const answers = t.answers.map(() => Math.random() < .5 ? "T" : "F");
        if (answers.join(",") === t.answers.join(",")) continue;
        const c = freshCase(refOf(), [], answers);
        if (c) out.push(c);
      }
      continue;
    }
    if (!t.inputs.length || !t.inputs.every(x => /^-?\d+(\.\d+)?$/.test(x))) continue; // فقط ورودی‌های عددی
    const nums = t.inputs.map(Number), rest = nums.slice(1);
    if (!rest.length) continue;
    const lo = Math.min(...rest), hi = Math.max(...rest), span = Math.max(hi - lo, 2), dec = rest.some(x => !Number.isInteger(x));
    const pick = () => { let v = (lo + hi) / 2 + (Math.random() * 2 - 1) * (span / 2 + 2); return String(dec ? Math.round(v * 10) / 10 : Math.round(v)); };
    for (let k = 0; k < 2 && out.length < 3; k++) { // دو آزمون تصادفی
      const c = freshCase(refOf(), [nums[0] + "", ...rest.map(pick)], []);
      if (c) out.push(c);
    }
    if (out.length < 3 && rest.length >= 2) { // یک آزمون ساختاری: همه‌ی مقدارها برابر
      const v = String(dec ? Math.round(rest[0] * 10) / 10 : rest[0]);
      const c = freshCase(refOf(), [nums[0] + "", ...rest.map(() => v)], []);
      if (c) out.push(c);
    }
  }
  return out;
}
/* آزمون‌های هر «بررسی جواب»: ثابت (برای نمونه‌ی صورت سؤال) + چند آزمونِ تصادفیِ تازه — تا معلوم شود الگوریتم واقعاً درست است، نه حفظِ جوابِ آزمون‌های ثابت */
function exerciseTests(ex) { const f = fixedTests(ex); return f.concat(randomTests(ex, f)); }
