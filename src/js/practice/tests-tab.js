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
function renderTests() {
  const host = $("#tests-ui"); if (!host || !S.tests) return;
  const T = S.tests, res = S.testRes, stale = !!res && res.sig !== testsSig();
  const cnt = T.cases.length, done = res ? T.cases.filter(c => res.items[c.id]).length : 0, pass = res ? T.cases.filter(c => res.items[c.id] && res.items[c.id].status === "ok").length : 0;
  let h = problemSectionHtml(T) + `<div class="t-bar"><button class="btn sm primary" data-a="runall">اجرای همه</button><button class="btn sm" data-a="add">＋ آزمون</button><button class="btn sm" data-a="addcur">＋ از ورودی‌های فعلی</button></div>`;
  if (res && cnt) h += `<div class="t-sum ${stale ? "" : pass === cnt ? "good" : "bad"}">${stale ? "نتیجهٔ قدیمی: " : ""}${faNum(pass)} از ${faNum(cnt)} آزمون قبول شد${done < cnt ? " (" + faNum(cnt - done) + " اجرا نشده)" : ""}</div>`;
  h += `<div class="t-opts"><span>مقایسه:</span><div class="seg" id="t-cmp"><button data-v="exact" class="${T.cmp === "exact" ? "active" : ""}">دقیق</button><button data-v="float" class="${T.cmp === "float" ? "active" : ""}">اعشاری</button><button data-v="unordered" class="${T.cmp === "unordered" ? "active" : ""}">بدون ترتیب خطوط</button></div>`
    + (T.cmp === "float" ? `<label>تلورانس <input type="text" id="t-tol" value="${T.tol}" inputmode="decimal"></label>` : "")
    + `<label style="display:flex;align-items:center;gap:4px"><input type="checkbox" id="t-ci" ${T.ci ? "checked" : ""}> بزرگ/کوچکیِ حروف مهم نباشد</label>`
    + `<label>سقف گام <input type="number" id="t-lim" min="100" max="${TEST_MAX.limit}" placeholder="${faNum(TEST_MAX.defLimit)}" value="${T.limit || ""}"></label></div>`;
  if (!cnt) h += `<div class="t-empty">هنوز آزمونی نداری. هر آزمون یک ورودی و خروجیِ مورد انتظار است؛ برنامه را روی همهٔ آن‌ها اجرا می‌کنم و قبول یا رد را نشان می‌دهم.<br>سریع‌ترین راه: ورودی‌ها را در تب «خروجی» بنویس و «＋ از ورودی‌های فعلی» را بزن؛ خروجی از برنامهٔ فعلی ساخته می‌شود و می‌توانی اصلاحش کنی.</div>`;
  T.cases.forEach((c, i) => {
    const r = res && res.items[c.id];
    h += `<div class="tcase ${r && !stale ? (r.status === "ok" ? "ok" : "bad") : ""}" data-i="${i}">
      <div class="tc-head"><input class="tc-name fa" placeholder="آزمون ${faNum(i + 1)}" value="${attr(c.name)}" aria-label="نام آزمون"><label style="font-size:11px;display:flex;align-items:center;gap:3px"><input type="checkbox" class="tc-hid" ${c.hidden ? "checked" : ""}> پنهان</label><button class="btn sm ghost" data-a="del" aria-label="حذف آزمون">حذف</button></div>
      <div class="tc-row"><label>ورودی‌ها (با فاصله، به‌ترتیب مصرف)</label><input class="tc-in" value="${attr(c.inputs.join(" "))}" inputmode="decimal" autocomplete="off" spellcheck="false"></div>
      <div class="tc-row"><label>خروجی مورد انتظار</label><textarea class="tc-exp" spellcheck="false">${esc(c.expected)}</textarea></div>
      <div class="tc-acts"><button class="btn sm" data-a="fill">خروجی را از برنامهٔ من بساز</button><button class="btn sm" data-a="run">اجرا</button></div>
      <div class="tc-res">${caseResultHtml(c, r, stale)}</div></div>`;
  });
  host.innerHTML = h;
  const tab = $("[data-pane=pane-tests]"); if (tab) tab.textContent = cnt ? "آزمون‌ها (" + faNum(cnt) + ")" : "آزمون‌ها";
  const mt = $("[data-mp=tests]"); if (mt) mt.classList.toggle("has-err", !!res && !stale && pass < cnt);
}
let prOpen = null; // باز یا بسته‌ماندنِ بخش «طرح سؤال» بعد از هر بازسازی
document.addEventListener("toggle", e => { if (e.target && e.target.id === "pr-box") prOpen = e.target.open; }, true);
function problemSectionHtml(T) {
  const has = !!(T.statement || T.title);
  if (prOpen === null && !has) prOpen = true;
  return `${T.statement ? `<div class="pr-view">${T.title ? `<div class="pr-title">${esc(T.title)}</div>` : ""}<div class="pr-stmt">${esc(T.statement)}</div>${T.ref ? `<button class="btn sm" data-a="pr-ref">نمایش حلِ نمونه</button>` : ""}</div>` : ""}
  <details class="pr-box" id="pr-box" ${(prOpen === null ? !has : prOpen) ? "open" : ""}><summary>${has ? "ویرایش سؤال و اشتراک" : "طرح سؤال (برای اشتراک با دیگران)"}</summary>
    <div class="form-row"><label>عنوان سؤال</label><input id="pr-title" class="fa" maxlength="${TEST_MAX.title}" value="${attr(T.title)}" placeholder="مثلاً: مجموع ارقام" autocomplete="off"></div>
    <div class="form-row"><label>صورت مسئله (متن ساده؛ فقط به‌صورت متن نشان داده می‌شود)</label><textarea id="pr-stmt" class="fa" rows="5" maxlength="${TEST_MAX.statement}" placeholder="عددی را بخوان و ... چاپ کن.">${esc(T.statement)}</textarea></div>
    <div class="pr-acts"><button class="btn sm" data-a="pr-link">لینک سؤال</button><button class="btn sm" data-a="pr-file">فایل سؤال</button><button class="btn sm" data-a="pr-rand">ساخت آزمون تصادفی</button><button class="btn sm" data-a="pr-valid">اعتبارسنجی با حل من</button></div>
    <p class="hint" style="margin:6px 0 0">سؤال = عنوان + صورت مسئله + آزمون‌های همین تب. برنامه‌ی فعلی‌ات همراهش نمی‌رود (مگر موقع اشتراک خودت بخواهی). خروجیِ مورد انتظار را با «خروجی را از برنامه‌ی من بساز» از حل خودت پر کن.</p>
  </details>`;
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
    const b = ev.target.closest && ev.target.closest("#tests-ui [data-a], #tests-ui #t-cmp button"); if (!b || !root().contains(b)) return;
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


