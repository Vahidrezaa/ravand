/* ---------- تب «آزمون‌ها» ---------- */
let testsBusy = 0;
const TEST_ST = { ok: "قبول", wrong: "پاسخ نادرست", error: "خطای اجرا", limit: "سقف گام", noinput: "ورودی کافی نیست" };
const tokensOf = str => String(str).split(/\s+/).filter(Boolean).slice(0, TEST_MAX.tokens).map(x => x.slice(0, TEST_MAX.tokLen));
function testsSig() { try { const T = S.tests; return serializeProgram(S.prog) + "|" + JSON.stringify([T.cmp, T.tol, T.ci, T.limit, T.cases.map(c => [c.id, c.inputs, c.expected])]); } catch (e) { return ""; } }
function testsSave() { clearTimeout(testsSave.t); testsSave.t = setTimeout(() => saveLocal(), 300); }
function freshProg() { return parseProgram(serializeProgram(S.prog)); }
function caseResultHtml(c, r, stale) {
  if (!r) return "";
  const ok = r.status === "ok", lim = S.tests.limit || TEST_MAX.defLimit;
  let h = `<span class="st ${ok ? "ok" : "no"}">${ok ? "✓ " : "✗ "}${TEST_ST[r.status]}</span>`;
  if (ok) h += ` <span style="color:var(--muted)">(${faNum(r.steps)} گام)</span>`;
  if (r.status === "limit") h += ` <span style="color:var(--muted)">(بیش از ${faNum(lim)} گام)</span>`;
  if (!ok && c.hidden) h += `<div style="color:var(--muted);margin-top:3px">این آزمون پنهان است؛ ورودی و خروجی‌اش نشان داده نمی‌شود.</div>`;
  else if (!ok) {
    const pre = x => `<pre>${esc(x.length > 400 ? x.slice(0, 400) + " …" : x) || "(هیچ)"}</pre>`;
    if (r.status === "wrong") h += `<div>خروجی مورد انتظار:</div>${pre(c.expected)}<div>خروجی برنامه:</div>${pre(r.got)}`;
    else if (r.status === "error" || r.status === "noinput") h += `<div>${esc(r.msg)}</div>`;
  }
  return (stale ? `<div style="color:var(--muted);margin-bottom:3px">نتیجهٔ قدیمی (برنامه یا آزمون عوض شده)</div>` : "") + h;
}
let testsView = "run", cmpOpen = false; // «آزمایش برنامه» و «ساخت سؤال» دو کار جدا هستند
document.addEventListener("toggle", e => { if (e.target && e.target.id === "t-more") cmpOpen = e.target.open; }, true);
const caseTitle = (c, i) => c.name || "آزمون " + faNum(i + 1);
function renderTests() {
  const host = $("#tests-ui"); if (!host || !S.tests) return;
  const T = S.tests, res = S.testRes, stale = !!res && res.sig !== testsSig();
  const cnt = T.cases.length, done = res ? T.cases.filter(c => res.items[c.id]).length : 0, pass = res ? T.cases.filter(c => res.items[c.id] && res.items[c.id].status === "ok").length : 0;
  const tabBtn = (v, t) => `<button data-view="${v}" class="${testsView === v ? "active" : ""}" aria-pressed="${testsView === v}">${t}</button>`;
  host.innerHTML = `<div class="t-views">${tabBtn("run", "آزمایش برنامه")}${tabBtn("make", "ساخت سؤال")}</div>` + (testsView === "make" ? makeViewHtml(T) : runViewHtml(T, res, stale, cnt, done, pass));
  const tab = $("[data-pane=pane-tests]"); if (tab) tab.textContent = cnt ? "آزمون‌ها (" + faNum(cnt) + ")" : "آزمون‌ها";
  const mt = $("[data-mp=tests]"); if (mt) mt.classList.toggle("has-err", !!res && !stale && pass < cnt);
}
function runViewHtml(T, res, stale, cnt, done, pass) {
  let h = T.statement ? `<div class="pr-view">${T.title ? `<div class="pr-title">${esc(T.title)}</div>` : ""}<div class="pr-stmt">${esc(T.statement)}</div>${T.ref ? `<button class="btn sm" data-a="pr-ref">نمایش حلِ نمونه</button>` : ""}</div>` : "";
  h += `<p class="t-lead">${cnt ? "برنامه با ورودیِ هر آزمون اجرا و خروجی‌اش مقایسه می‌شود." : "یک ورودی و خروجیِ درستش را ثبت کنید تا برنامه خودکار سنجیده شود."}</p>`;
  if (cnt) h += `<div class="t-bar"><button class="btn sm primary" data-a="runall">▶ اجرای همه</button>${res && done ? `<span class="t-sum ${stale ? "" : pass === cnt ? "good" : "bad"}">${stale ? "نتیجهٔ قدیمی: " : ""}${faNum(pass)} از ${faNum(cnt)} قبول${done < cnt ? " (" + faNum(cnt - done) + " اجرا نشده)" : ""}</span>` : ""}</div>`;
  T.cases.forEach((c, i) => {
    const r = res && res.items[c.id];
    h += `<div class="tcase ${r && !stale ? (r.status === "ok" ? "ok" : "bad") : ""}" data-i="${i}">
      <div class="tc-head"><input class="tc-name fa" placeholder="آزمون ${faNum(i + 1)}" value="${attr(c.name)}" aria-label="نام آزمون"><button class="btn sm ghost" data-a="del" aria-label="حذف آزمون" title="حذف">✕</button></div>`
      + (c.hidden ? `<div class="tc-secret">ورودی و خروجیِ این آزمون پنهان است.</div>
      <div class="tc-acts"><button class="btn sm" data-a="run">اجرا</button></div>`
      : `<div class="tc-row"><label>ورودی</label><input class="tc-in" value="${attr(c.inputs.join(" "))}" placeholder="3 4" inputmode="decimal" autocomplete="off" spellcheck="false"></div>
      <div class="tc-row"><label>خروجی درست</label><textarea class="tc-exp" rows="2" spellcheck="false">${esc(c.expected)}</textarea></div>
      <div class="tc-acts"><button class="btn sm" data-a="run">اجرا</button><button class="btn sm ghost" data-a="fill" title="خروجیِ برنامهٔ فعلی را در «خروجی درست» می‌نویسد">پر کردن خروجی از برنامه</button></div>`)
      + `<div class="tc-res">${caseResultHtml(c, r, stale)}</div></div>`;
  });
  h += `<div class="t-bar"><button class="btn sm${cnt ? "" : " primary"}" data-a="add">＋ آزمون</button><button class="btn sm" data-a="addcur" title="آزمون از ورودی‌های تب «خروجی» و خروجیِ برنامه">＋ از ورودی‌های فعلی</button></div>`;
  if (cnt) h += `<details class="t-more" id="t-more" ${cmpOpen ? "open" : ""}><summary>تنظیمات مقایسه</summary><div class="t-opts"><div class="seg" id="t-cmp"><button data-v="exact" class="${T.cmp === "exact" ? "active" : ""}">دقیق</button><button data-v="float" class="${T.cmp === "float" ? "active" : ""}">اعشاری</button><button data-v="unordered" class="${T.cmp === "unordered" ? "active" : ""}">بدون ترتیب خطوط</button></div>`
    + (T.cmp === "float" ? `<label>تلورانس <input type="text" id="t-tol" value="${T.tol}" inputmode="decimal"></label>` : "")
    + `<label class="t-line"><input type="checkbox" id="t-ci" ${T.ci ? "checked" : ""}> بزرگ و کوچکیِ حروف مهم نباشد</label>`
    + `<label>سقف گام <input type="number" id="t-lim" min="100" max="${TEST_MAX.limit}" placeholder="${faNum(TEST_MAX.defLimit)}" value="${T.limit || ""}"></label></div></details>`;
  return h;
}
function makeViewHtml(T) {
  const list = T.cases.map((c, i) => `<div class="tcase tc-mini" data-i="${i}"><span class="tc-label">${esc(caseTitle(c, i))} <code dir="ltr">${esc(c.inputs.join(" ").slice(0, 30))}</code></span><label class="t-line"><input type="checkbox" class="tc-hid" ${c.hidden ? "checked" : ""}> پنهان</label></div>`).join("");
  return `<p class="t-lead">سؤالی بسازید و برای دیگران بفرستید تا آن را حل کنند. برنامهٔ شما همراهش نمی‌رود.</p>
  <div class="t-step"><h4>۱. صورت سؤال</h4>
    <div class="form-row"><label>عنوان</label><input id="pr-title" class="fa" maxlength="${TEST_MAX.title}" value="${attr(T.title)}" placeholder="مثلاً: مجموع ارقام" autocomplete="off"></div>
    <div class="form-row"><label>متن</label><textarea id="pr-stmt" class="fa" rows="4" maxlength="${TEST_MAX.statement}" placeholder="عددی را بخوان و ... چاپ کن.">${esc(T.statement)}</textarea></div></div>
  <div class="t-step"><h4>۲. آزمون‌ها (${faNum(T.cases.length)})</h4>
    ${list || `<div class="t-empty">آزمون‌ها را در «آزمایش برنامه» اضافه کنید.</div>`}
    <div class="pr-acts"><button class="btn sm" data-a="pr-rand">ساخت آزمون تصادفی</button><button class="btn sm" data-a="pr-valid">بررسی آزمون‌ها با حل من</button></div></div>
  <div class="t-step"><h4>۳. ارسال</h4><div class="pr-acts"><button class="btn sm primary" data-a="pr-link">لینک سؤال</button><button class="btn sm" data-a="pr-file">فایل سؤال</button></div></div>`;
}
function addCase(c) { S.tests.cases.push(Object.assign({ id: "c" + Math.random().toString(36).slice(2, 8), name: "", inputs: [], expected: "", hidden: false }, c)); }
function fillCase(c) { // خروجیِ برنامهٔ فعلی را برای ورودی‌های آزمون می‌سازد
  const r = judgeCase(freshProg(), Object.assign({}, c, { expected: "\u0000" }), Object.assign({}, S.tests, { cmp: "exact" }));
  if (r.status === "wrong") { c.expected = r.got; return true; }
  toast(r.status === "limit" ? "برنامه از سقف گام گذشت." : r.status === "noinput" ? "ورودی‌های این آزمون کافی نیست." : "برنامه با این ورودی خطا داد: " + r.msg, "err");
  return false;
}
async function runTests(only) {
  if (testsBusy) return; const T = S.tests;
  if (!T.cases.length) return toast("اول یک آزمون اضافه کن.", "err");
  if (validateAll().some(e => e.level === "error")) return toast("اول خطاهای برنامه را برطرف کن (تب «بررسی»).", "err");
  const id = ++testsBusy, mine = T, prog = freshProg(), list = only ? [only] : T.cases;
  if (!S.testRes || S.testRes.sig !== testsSig() || !only) S.testRes = { sig: testsSig(), items: {} };
  for (const c of list) {
    if (S.tests !== mine) break; // وسط کار پروژه یا تب عوض شد
    S.testRes.items[c.id] = judgeCase(prog, c, T);
    S.testRes.sig = testsSig();
    renderTests();
    await new Promise(r => setTimeout(r, 0));
  }
  testsBusy = 0;
}
(() => {
  const root = () => $("#tests-ui");
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("#tests-ui [data-a], #tests-ui [data-view], #tests-ui #t-cmp button"); if (!b || !root().contains(b)) return;
    if (b.dataset.view) { testsView = b.dataset.view; return renderTests(); }
    const T = S.tests, card = b.closest(".tcase"), c = card ? T.cases[+card.dataset.i] : null;
    if (b.parentElement.id === "t-cmp") { T.cmp = b.dataset.v; renderTests(); testsSave(); return; }
    const a = b.dataset.a;
    if (a === "runall") runTests();
    else if (a === "add") { if (T.cases.length >= TEST_MAX.cases) return toast("حداکثر " + faNum(TEST_MAX.cases) + " آزمون.", "err"); addCase({}); renderTests(); testsSave(); const ins = $$("#tests-ui .tc-in"); ins[ins.length - 1].focus(); }
    else if (a === "addcur") { if (T.cases.length >= TEST_MAX.cases) return toast("حداکثر " + faNum(TEST_MAX.cases) + " آزمون.", "err"); const n = { inputs: S.inputs.map(String).filter(x => x.trim()).flatMap(tokensOf) }; if (fillCase(n)) { addCase(n); renderTests(); testsSave(); } }
    else if (a === "del") { T.cases.splice(+card.dataset.i, 1); if (S.testRes) delete S.testRes.items[c.id]; renderTests(); testsSave(); }
    else if (a === "fill") { if (fillCase(c)) { if (S.testRes) delete S.testRes.items[c.id]; renderTests(); testsSave(); } }
    else if (a === "run") runTests(c);
    else if (a === "pr-link") shareProblem("link");
    else if (a === "pr-file") shareProblem("file");
    else if (a === "pr-rand") openRandomTests();
    else if (a === "pr-valid") validateProblem();
    else if (a === "pr-ref") showProblemRef();
  });
  document.addEventListener("input", ev => {
    const el = ev.target; if (!el.closest || !el.closest("#tests-ui")) return;
    const T = S.tests, card = el.closest(".tcase"), c = card ? T.cases[+card.dataset.i] : null;
    if (c) {
      if (el.classList.contains("tc-name")) c.name = el.value.slice(0, 80);
      else if (el.classList.contains("tc-in")) c.inputs = tokensOf(el.value);
      else if (el.classList.contains("tc-exp")) c.expected = el.value.slice(0, TEST_MAX.text);
      else if (el.classList.contains("tc-hid")) { c.hidden = el.checked; if (S.testRes) renderTests(); }
      if (!el.classList.contains("tc-name") && !el.classList.contains("tc-hid")) { if (S.testRes) delete S.testRes.items[c.id]; card.classList.remove("ok", "bad"); card.querySelector(".tc-res").innerHTML = ""; }
    } else if (el.id === "pr-title") { T.title = el.value.replace(/[\r\n]+/g, " ").slice(0, TEST_MAX.title); }
    else if (el.id === "pr-stmt") { T.statement = el.value.slice(0, TEST_MAX.statement); }
    else if (el.id === "t-tol") { const v = Number(el.value); if (Number.isFinite(v) && v >= 0 && v <= 1) T.tol = v; }
    else if (el.id === "t-ci") { T.ci = el.checked; }
    else if (el.id === "t-lim") { const v = Math.floor(Number(el.value)); T.limit = Number.isFinite(v) && v > 0 ? Math.min(Math.max(v, 100), TEST_MAX.limit) : 0; }
    testsSave();
  });
})();


