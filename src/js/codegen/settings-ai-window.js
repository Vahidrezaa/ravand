/* ───────── تنظیمات اجرا ───────── */
const SET_DEF = { maxSteps: 200000, fastTime: 8, decimals: 6, head: "medium" };
let SETTINGS = { ...SET_DEF };
function normSettings(o) {
  o = o || {};
  const n = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return { maxSteps: n(o.maxSteps, 1000, 5000000, SET_DEF.maxSteps), fastTime: n(o.fastTime, 1, 60, SET_DEF.fastTime), decimals: n(o.decimals, 0, 10, SET_DEF.decimals), head: ["narrow", "medium", "off"].includes(o.head) ? o.head : SET_DEF.head };
}
function loadSettings() { try { return normSettings(JSON.parse(localStorage.getItem("fc.settings") || "{}")); } catch (e) { return { ...SET_DEF }; } }
function applySettings(o) {
  SETTINGS = normSettings(o);
  CONVENTIONS.maxSteps = SETTINGS.maxSteps; FAST_TIME = SETTINGS.fastTime; PRINT_DEC = SETTINGS.decimals; CONVENTIONS.print.realMaxDecimals = SETTINGS.decimals;
}
const APP_BUILD = "@@VERSION@@"; // build.py از CHANGELOG پر می‌کند؛ «بررسی به‌روزرسانی» با نسخه‌ی روی سایت مقایسه‌اش می‌کند
async function checkUpdate() {
  if (!/^https?:$/.test(location.protocol)) return toast("بررسی به‌روزرسانی فقط روی نسخه‌ی آنلاین (سایت) کار می‌کند.");
  toast("در حال بررسی…");
  let txt;
  try { const r = await fetch(new URL("index.html", location.href).href + "?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw 0; txt = await r.text(); }
  catch (e) { return toast("اتصال به اینترنت لازم است.", "err"); }
  const m = /^const APP_BUILD = "([^"]+)"/m.exec(txt);
  if (!m) return toast("بررسی انجام نشد.", "err");
  if (m[1] === APP_BUILD) return toast("نسخه‌ی شما به‌روز است (" + APP_BUILD + ").", "ok");
  openModal("نسخه‌ی جدید", `<p style="line-height:2">نسخه‌ی تازه‌تری از «روند» روی سایت هست. با «به‌روزرسانی» صفحه دوباره بارگذاری می‌شود؛ <b>پروژه‌ها، تنظیمات و پیشرفت‌ات پاک نمی‌شوند</b>.</p><p style="line-height:2">نسخه‌ی شما: <bdi>${APP_BUILD}</bdi> — روی سایت: <bdi>${esc(m[1])}</bdi></p>`,
    [{ label: "به‌روزرسانی", primary: true, fn: () => refreshApp(m[1]) }, { label: "بعداً", fn: closeModal }]);
}
/* نشانیِ تازه (?v=…) حافظه‌ی مرورگر و سرورِ میانی را دور می‌زند؛ بارگذاریِ دوباره‌ی همان نشانی گاهی نسخه‌ی قبلی را می‌داد */
async function refreshApp(version) {
  try { saveLocal(); } catch (e) {}
  const url = new URL(location.href);
  url.searchParams.set("v", typeof version === "string" ? version : String(Date.now()));
  try {
    if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    const base = new URL("./", location.href).href;
    for (const f of ["", "index.html", "sw.js", "manifest.webmanifest"]) await fetch(base + f, { cache: "reload" }).catch(() => {});
  } catch (e) {}
  location.replace(url.href);
}
/* پس از به‌روزرسانی: نشانی تمیز می‌شود و اگر هنوز نسخه‌ی خواسته‌شده نیامده، راستش را می‌گوییم */
function afterUpdate() {
  const url = new URL(location.href), v = url.searchParams.get("v");
  if (v === null) return;
  url.searchParams.delete("v");
  try { history.replaceState(null, "", url.href); } catch (e) {}
  if (!/^\d+\.\d+/.test(v)) return;
  if (v === APP_BUILD) toast("روند به نسخه‌ی " + APP_BUILD + " به‌روز شد.", "ok");
  else toast("سرور هنوز نسخه‌ی قبلی را می‌فرستد؛ چند دقیقه‌ی دیگر دوباره امتحان کن.", "err");
}
const HEAD_OPTS = [["narrow", "فشرده (باریک)"], ["medium", "متوسط"], ["off", "همیشه در یک سطر"]];
function setHead(v) { applySettings({ ...SETTINGS, head: v }); try { localStorage.setItem("fc.settings", JSON.stringify(SETTINGS)); } catch (e) {} renderCanvas(); }
function openSettings() {
  const q = SETTINGS;
  openModal("تنظیمات", `<div class="set-form">
    <div class="form-row"><label>سرِ فلوچارتِ تابع (امضای بلند)</label><select id="set-head">${HEAD_OPTS.map(([v, l]) => `<option value="${v}" ${q.head === v ? "selected" : ""}>${l}</option>`).join("")}</select><small>امضای بلند در چند سطر نوشته می‌شود تا شکلِ «start» خیلی بزرگ نشود. روی بوم و خروجی‌ها اثر دارد.</small></div>
    <div class="form-row"><label>سقف گام در اجرای معمولی</label><input id="set-steps" type="number" min="1000" max="5000000" step="1000" value="${q.maxSteps}" dir="ltr"><small>پیش‌فرض ${SET_DEF.maxSteps.toLocaleString("fa-IR")}. حلقه‌ی بی‌پایان بعد از این تعداد گام متوقف می‌شود.</small></div>
    <div class="form-row"><label>سقف زمان در اجرای سریع (ثانیه)</label><input id="set-time" type="number" min="1" max="60" step="1" value="${q.fastTime}" dir="ltr"><small>پیش‌فرض ${faNum(SET_DEF.fastTime)} ثانیه.</small></div>
    <div class="form-row"><label>حداکثر رقم اعشار در چاپِ عدد real</label><input id="set-dec" type="number" min="0" max="10" step="1" value="${q.decimals}" dir="ltr"><small>پیش‌فرض ${faNum(SET_DEF.decimals)}؛ صفرهای انتها حذف می‌شوند. آزمون‌های ذخیره‌شده با همین قالب سنجیده می‌شوند (تمرین‌های کتاب همیشه با ${faNum(6)} رقم).</small></div>
  </div>`, [{ label: "ذخیره", primary: true, fn: () => {
    const o = normSettings({ maxSteps: $("#set-steps").value, fastTime: $("#set-time").value, decimals: $("#set-dec").value, head: $("#set-head").value });
    applySettings(o); try { localStorage.setItem("fc.settings", JSON.stringify(o)); } catch (e) {}
    renderCanvas();
    closeModal(); if (typeof renderTests === "function") try { renderTests(); } catch (e) {}
    toast("تنظیمات ذخیره شد.", "ok");
  } }, { label: "بررسی به‌روزرسانی", fn: () => { closeModal(); checkUpdate(); } }, { label: "بازگشت به پیش‌فرض", fn: () => { applySettings({ ...SET_DEF }); try { localStorage.removeItem("fc.settings"); } catch (e) {} renderCanvas(); closeModal(); toast("تنظیمات به حالت پیش‌فرض برگشت.", "ok"); } }, { label: "بستن", fn: closeModal }]);
}
/* ───────── هوش مصنوعی: پرامپت‌ها، کپی خطا، توضیح و باگ‌یابی ───────── */
const AI_SPEC = "=== ساختار برنامه ===\nfunc نوع نام(پارامترها) {      ← توابع (اختیاری، قبل یا بعد از main)\n  ...\n  return(مقدار)                ← فقط یک return و فقط در انتهای تابع؛ مقدار حتماً داخل پرانتز\n}\nmain {                          ← برنامهٔ اصلی، دقیقاً یکی\n  ...\n}\n- بیرون از main/func هیچ چیزی ننویس (متغیر سراسری وجود ندارد).\n- main هرگز return ندارد.\n- کامنت: // تا آخر خط.\n- سمی‌کالن اختیاری است؛ ننویس.\n\n=== تعریف متغیر ===\n- همهٔ متغیرها با decl، همان ابتدای main یا تابع (بلافاصله بعد از شروع، قبل از هر دستور دیگر) تعریف می‌شوند. داخل if/for/while هرگز decl ننویس. وسط برنامه هم decl ننویس.\n- نوع‌ها فقط: int, real و آرایه (int A[10] / real G[5] با اندازهٔ ثابت عددی، اندیس از صفر). نوع bool/string/char وجود ندارد؛ درست/نادرست را با int (۱ و ۰) بساز.\n- مثال‌ها: decl int a, b, i   |   decl real avg, x = 1.5   |   decl int A[5]   |   decl int B[3] = {1, 2, 3}   |   decl int n = 10, s = 0\n- متغیر بدون مقدار اولیه قبل از مقداردهی خوانده نشود (خطای اجرا). همه‌چیز را قبل از استفاده مقداردهی کن.\n\n=== دستورهای مجاز (فهرست کامل؛ چیز دیگری وجود ندارد) ===\nانتساب:        a = b + 1        A[i] = A[i - 1] * 2\nانتساب مرکب:   s += x   n -= 1   p *= 2   q /= 2   r %= 3\nورودی:         input(n)   input(a, b)   input(A[i])\nخروجی:         output(x)   output(\"جمع =\", s)      (چند مقدار با فاصله چاپ می‌شوند)\nخط جدید:       newline                              (output به‌خودی‌خود به خط بعد نمی‌رود)\nشرط:           if (شرط) { ... } else { ... }        (else اختیاری است)\nحلقه while:    while (شرط) { ... }\nحلقه for:      for (i = 1; i <= n; i = i + 1) { ... }   (هر سه بخش لازم است؛ گام یک انتساب است، مثل i = i + 1 یا i = i - 2)\nفراخوانی:      f(a, b)   یا   c = f(a, b)           (در داخل عبارت هم مجاز است: output(f(x)))\nبازگشت:        return   یا   return(مقدار)         (فقط در تابع؛ پرانتز برای مقدار الزامی است؛ تابعِ آرایه‌بازگردان نامِ آرایه را برمی‌گرداند: return(T))\nدستور توصیفی:  do \"یک کار را به فارسی توضیح بده\"    (فقط اگر کاربر صراحتاً فلوچارت مفهومی خواست)\n\n=== چیزهایی که وجود ندارند (هرگز ننویس) ===\nbreak، continue، else if (به جایش داخل else یک if تودرتو بنویس)، do-while، switch، ++ و --، متغیر سراسری، bool، string، printf/print/scanf/cin/cout، آرایهٔ دوبعدی، اشاره‌گر، کلاس.\n- برای خروج زودهنگام از حلقه از یک متغیر پرچم (flag) استفاده کن و آن را در شرط حلقه بگذار: while (i <= n && found == 0).\n- چند return در یک تابع مجاز نیست: نتیجه را در یک متغیر بریز و در انتها فقط یک بار return(...) کن.\n\n=== عبارت‌ها ===\nعملگرها: + - * / % ^ (یا **) مقایسه‌ها < > <= >= == != و منطقی && || !\n- نتیجهٔ مقایسه ۱ یا ۰ است. توان راست‌به‌چپ است.\n- int / int یعنی تقسیم صحیح (به سمت صفر): 7 / 2 = 3. اگر اعشاری لازم است یکی را real کن: 7 / 2.0.\n- % فقط برای عددهای صحیح است. تقسیم بر صفر خطای اجراست.\n- جزء صحیح (گرد به پایین): [x]\n- توابع آماده: sqrt(x) abs(x) ceil(x) round(x) min(a, b) max(a, b)\n- رشته فقط داخل output و به‌صورت \"...\" مجاز است.\n\n=== نام‌ها ===\n- با حرف انگلیسی یا _ شروع شوند، نه با عدد (x2 درست، 2x غلط). حساس به حروف بزرگ/کوچک.\n- این کلمه‌ها رزرو هستند و برای نام متغیر/تابع مجاز نیستند: if else while for return input output newline int real void func main decl call do sqrt\n- نام تابع‌ها تکراری نباشد. نام‌های max/min/abs/ceil/round/sqrt را برای تابع خودت انتخاب نکن.\n\n=== توابع ===\nfunc int fact(int n) { ... return(r) }\nfunc void fill(int B[100], int n) { ... return }    ← پارامتر آرایه حتماً با طول ثابت عددی (نه [] خالی و نه متغیر) و با ارجاع؛ در فراخوانی فقط نام: fill(A, n)\nfunc int[] squares(int n) { ... return(T) }         ← نوع بازگشتی int[] / real[] یعنی کل آرایه برمی‌گردد؛ در فراخوانی کلش در یک آرایه کپی می‌شود: B = squares(n)، یا مستقیم به پارامتر آرایه: g(squares(n))\n- نوع بازگشتی: int، real، void، int[] یا real[]. بازگشتی (recursion) مجاز است.\n- متغیرهای هر تابع در ابتدای همان تابع decl می‌شوند.\n\n=== مثال برای آشنایی با قالب (فقط الگو؛ از آن کپی نکن) ===\nfunc int fact(int n) {\n  decl int r, i\n  r = 1\n  for (i = 1; i <= n; i = i + 1) {\n    r = r * i\n  }\n  return(r)\n}\n\nmain {\n  decl int x\n  input(x)\n  output(\"فاکتوریل =\", fact(x))\n  newline\n}"; // قواعد زبان؛ همراه «باگ‌یابی» و «کپی خطا» کپی می‌شود
function aiProblemPrompt() {
  return "من می‌خواهم یک سؤال برنامه‌نویسی (سطح مبانی برنامه‌سازی) برای تمرین با فلوچارت بسازم و با برنامه‌ی «روند» به دیگران بدهم.\n\nموضوع/ایده‌ی سؤال: (اینجا بنویس)\n\nخروجی را فقط در «یک بلاک کد JSON» بده، با این کلیدها:\n{\n  \"title\": \"عنوان کوتاه\",\n  \"statement\": \"صورت مسئله‌ی فارسی، متن ساده (بدون markdown و HTML)، با توضیح قالب ورودی و خروجی\",\n  \"solution\": \"حل نمونه به زبان «روند» طبق قواعد زیر (یک رشته؛ خط‌ها با \\\\n)\",\n  \"cases\": [ { \"name\": \"نام\", \"inputs\": [\"ورودی ۱\", \"ورودی ۲\"], \"expected\": \"خروجیِ دقیق؛ چند خط با \\\\n\" } ]\n}\n\nقواعد: ۴ تا ۸ آزمون بساز، شامل حالت‌های مرزی (مثل صفر یا کوچک‌ترین مقدار). خروجی هر آزمون را با حل خودت قدم‌به‌قدم در ذهن اجرا کن و مطمئن شو درست است. هر عدد را در inputs رشته بنویس. در expected اعداد با ۶ رقم اعشارِ حداکثر و بدون صفرهای اضافه (۲٫۵ → 2.5)، اعداد با فاصله در یک خط، و هر newline یک خط جدید.\n\n" + AI_SPEC + "\n";
}
function aiErrorText(code, msg, withSpec) {
  return (withSpec ? "من برنامه‌ی فلوچارت‌ساز «روند» را دارم که کدی با قواعد زیر را می‌پذیرد:\n\n" + AI_SPEC + "\n\n=====\n\n" : "") +
    "کد زیر در «روند» وارد نشد.\nخطا: " + msg + "\n\nلطفاً فقط همین خطا را (طبق قواعد زبان «روند») اصلاح کن و کدِ کامل را در یک بلاک کد بده؛ منطق برنامه را عوض نکن.\n\n```\n" + code + "\n```\n";
}
function aiExplainText(code, bug) {
  return (bug ? "این برنامه به زبان فلوچارت‌ساز «روند» نوشته شده است. قواعد زبان:\n\n" + AI_SPEC + "\n\n=====\n\n" : "این برنامه به زبان ساده‌ی فلوچارت‌ساز «روند» نوشته شده است (شبیه C، فقط int و real و آرایه).\n\n") +
    (bug ? "لطفاً این برنامه را بررسی کن: ۱) خطاهای منطقی و حالت‌های مرزی (مثلاً ورودی صفر یا منفی، حلقه‌ی بی‌پایان) را پیدا کن؛ ۲) برای هر مورد یک ورودی نمونه که خطا را نشان بدهد بنویس؛ ۳) در پایان نسخه‌ی اصلاح‌شده را فقط در یک بلاک کد و طبق همان قواعد بده.\n" : "لطفاً قدم‌به‌قدم و ساده توضیح بده این برنامه چه می‌کند: هدف کلی، ورودی‌ها، یک مثال با اعداد، و نقش هر حلقه یا شرط. در پایان بگو برای چه ورودی‌هایی ممکن است نتیجه‌ی اشتباه بدهد.\n") +
    "\n```\n" + code + "\n```\n";
}
function openAI() {
  const code = serializeProgram(S.prog).replace(/\n+$/, "");
  const has = progHasWork(S.prog);
  openModal("هوش مصنوعی", `<div class="ai-help">
    <p>«روند» به هیچ هوش مصنوعی وصل نیست؛ این دکمه‌ها فقط متن آماده را کپی می‌کنند تا در ChatGPT، Claude، Gemini یا هر دستیار دیگری بچسبانی.</p>
    <div class="ai-sec">ساختن سؤال برای دیگران</div>
    <div class="ai-btns"><button class="btn" id="ai-prob">کپی پرامپت ساخت سؤال</button></div>
    <p class="hint">جوابِ هوش مصنوعی (JSON) را در «ورود متن» بچسبان؛ سؤال با حل و آزمون‌ها در یک تب باز می‌شود.</p>
    <div class="ai-sec">برنامه‌ی همین تب</div>
    <div class="ai-btns"><button class="btn" id="ai-ex" ${has ? "" : "disabled"}>کپی برای توضیح</button><button class="btn" id="ai-bug" ${has ? "" : "disabled"}>کپی برای باگ‌یابی</button></div>
    <p class="hint">«باگ‌یابی» قواعد زبان را هم همراهش کپی می‌کند تا پیشنهادها قابل‌استفاده در «روند» باشد.</p>
  </div>`, [{ label: "بستن", primary: true, fn: closeModal }]);
  $("#ai-prob").onclick = () => copyText(aiProblemPrompt(), "پرامپت ساخت سؤال کپی شد.");
  $("#ai-ex").onclick = () => copyText(aiExplainText(code, false), "کد برای توضیح کپی شد.");
  $("#ai-bug").onclick = () => copyText(aiExplainText(code, true), "کد و قواعد برای باگ‌یابی کپی شد.");
}
/* رنگ‌آمیزی کدِ خروجی (C / C++ / Python) */
const HX_KW = { cpp: "if else while for return using namespace static const struct true false break continue do", c: "if else while for return static const struct break continue do", py: "if else elif while for return def import from as pass global in not and or is True False None" };
const HX_TY = "int long double float char bool void string size_t auto unsigned short";
function highlightCodeLine(line, lang) {
  const esc = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const kw = new Set((HX_KW[lang] || "").split(" ")), ty = new Set(lang === "py" ? ["int", "float", "str", "bool"] : HX_TY.split(" "));
  const pp = lang !== "py" && /^\s*#\s*include\b/.test(line);
  if (pp) { const m = /^(\s*#\s*include)(\s*)(.*)$/.exec(line); return `<span class="h-k">${esc(m[1])}</span>${esc(m[2])}<span class="h-s">${esc(m[3])}</span>`; }
  const cm = lang === "py" ? "#.*$" : "\\/\\/.*$|\\/\\*.*?\\*\\/";
  const re = new RegExp("(" + cm + ")|(\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*')|(\\b\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?(?:LL)?\\b)|([A-Za-z_]\\w*)|(==|!=|<=|>=|&&|\\|\\||<<|>>|\\*\\*|[-+*\\/%^=<>!&|])|([{}()\\[\\];,:.])", "g");
  let out = "", last = 0, m;
  while ((m = re.exec(line))) {
    out += esc(line.slice(last, m.index)); last = re.lastIndex;
    const t = m[0]; let cls = "";
    if (m[1]) cls = "c"; else if (m[2]) cls = "s"; else if (m[3]) cls = "n";
    else if (m[4]) { if (kw.has(t)) cls = "k"; else if (ty.has(t)) cls = "t"; else if (/^\s*\(/.test(line.slice(last))) cls = "f"; }
    else if (m[5]) cls = "o"; else cls = "p";
    out += cls ? `<span class="h-${cls}">${esc(t)}</span>` : esc(t);
  }
  return out + esc(line.slice(last));
}
/* ───────── پنجره‌ی خروجی کد ───────── */
const CG_LANGS = { cpp: ["C++", ".cpp"], py: ["Python", ".py"], c: ["C", ".c"] };
let CG_STATE = { lang: "cpp", mode: "natural", int32: true };
function openCodegen(lang) {
  if (lang) CG_STATE.lang = lang;
  openModal("خروجی کد", `<div class="cg-bar">
    <div class="seg" id="cg-lang">${Object.entries(CG_LANGS).map(([k, v]) => `<button class="btn${CG_STATE.lang === k ? " primary" : ""}" data-l="${k}">${v[0]}</button>`).join("")}</div>
    <label class="cg-mode">سبک: <select id="cg-mode"><option value="natural"${CG_STATE.mode !== "exact" ? " selected" : ""}>ساده و خوانا (آموزشی)</option><option value="exact"${CG_STATE.mode === "exact" ? " selected" : ""}>دقیق (هم‌رفتار با «روند»)</option></select></label>
    <label class="cg-mode" ${CG_STATE.lang === "py" ? "hidden" : ""}>عدد صحیح: <select id="cg-int"><option value="i32"${CG_STATE.int32 ? " selected" : ""}>int (آشناتر)</option><option value="ll"${CG_STATE.int32 ? "" : " selected"}>long long (بازه‌ی بزرگ، مثل «روند»)</option></select></label>
  </div><div id="cg-note" class="hint"></div><div class="code-view cg-code" dir="ltr" id="cg-out"></div>`,
    [{ label: "کپی", primary: true, fn: () => { if (cgText) copyText(cgText, "کد " + CG_LANGS[CG_STATE.lang][0] + " کپی شد."); } }, { label: "ذخیره فایل", fn: () => { if (cgText) download(new Blob([cgText], { type: "text/plain;charset=utf-8" }), fileBase() + CG_LANGS[CG_STATE.lang][1]); } }, { label: "بستن", fn: closeModal }]);
  $$("#cg-lang [data-l]").forEach(b => b.onclick = () => { CG_STATE.lang = b.dataset.l; openCodegen(); });
  const md = $("#cg-mode"); if (md) md.onchange = () => { CG_STATE.mode = md.value; cgRender(); };
  const mi = $("#cg-int"); if (mi) mi.onchange = () => { CG_STATE.int32 = mi.value === "i32"; cgRender(); };
  cgRender();
}
let cgText = "";
function cgRender() {
  const out = $("#cg-out"), note = $("#cg-note"); cgText = "";
  const errs = validateAll().filter(e => e.level === "error");
  if (errs.length) { out.textContent = ""; note.textContent = "اول خطاهای برنامه را برطرف کن: " + errs[0].msg; return; }
  if (!progHasWork(S.prog)) { out.textContent = ""; note.textContent = "برنامه خالی است."; return; }
  try {
    cgText = genCode(parseProgram(serializeProgram(S.prog)), CG_STATE.lang, { mode: CG_STATE.mode, decimals: SETTINGS.decimals, int32: CG_STATE.int32 });
  } catch (e) { out.textContent = ""; note.textContent = e.message; return; }
  const l = cgText.replace(/\n+$/, "").split("\n");
  out.innerHTML = l.map((x, i) => `<div class="cl"><i>${i + 1}</i><span>${highlightCodeLine(x, CG_STATE.lang) || " "}</span></div>`).join("");
  note.textContent = CG_STATE.mode === "exact"
    ? "حالت دقیق: چاپ و گردکردن و تقسیم دقیقاً مثل «روند» است، برای همین چند تابعِ کمکی (مثل _R و _sp) در کد می‌آید. برای خواندن و یادگرفتن «ساده و خوانا» را بگذار. ورودی‌ها با فاصله یا خط جدید جدا می‌شوند."
    : "ساده و خوانا: کدی شبیه نوشته‌ی خودت. فرق‌های کوچک با «روند»: عدد اعشاری با قالب پیش‌فرض زبان چاپ می‌شود، بعد از هر خروجی یک فاصله می‌آید، و در پایتون هر input یک خط می‌خواند. خطاهای اجرایی (تقسیم بر صفر، سرریز) بررسی نمی‌شوند.";
}
function openCode() {
  const txt = serializeProgram(S.prog), lines = txt.replace(/\n+$/, "").split("\n");
  const esc = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  openModal("کد برنامه", `<div class="code-view" dir="ltr">${lines.map((l, i) => `<div class="cl"><i>${i + 1}</i><span>${highlightLine(l) || " "}</span></div>`).join("")}</div>`,
    [{ label: "کپی کد", primary: true, fn: () => copyText(txt) }, { label: "ذخیره .txt", fn: exportText }, { label: "خروجی C++ / Python / C", fn: () => openCodegen() }, { label: "هوش مصنوعی", fn: openAI }, { label: "بستن", fn: closeModal }]);
}
function exportText() { download(new Blob([serializeProgram(S.prog)], { type: "text/plain;charset=utf-8" }), fileBase() + ".txt"); }
function importText() {
  let ed;
  openModal("ورود متن", `<div class="form-row"><label>نام پروژه (در نام فایل‌های خروجی می‌آید)</label><input id="txt-name" class="fa" placeholder="نام پروژه؛ خالی = «برنامه‌ی واردشده»" spellcheck="false" autocomplete="off"></div><div class="form-row"><label>هر دستور در یک سطر؛ چند دستورِ یک شکل با ؛ جدا می‌شوند</label>${codeEditorHtml("main {&#10;  decl int a&#10;  input(a)&#10;  output(a)&#10;}")}</div><div id="txt-err" class="ai-err" hidden></div>`,
    [{ label: "بارگذاری", primary: true, fn: () => { const code = importClean($("#txt-in").value); if (/^\s*\{/.test(code) && importProblemJson(code)) return; try { const p = parseProgram(code); closeModal(); openInTab(($("#txt-name").value || "").trim() || "برنامه‌ی واردشده", p); } catch (e) { ed.run(); ed.first(); toast("وارد نشد؛ خطاها زیر کد مشخص شده‌اند.", "err"); showImportErr(code, e.message); } } }, { label: "انصراف", fn: closeModal }]);
  ed = attachCodeEditor();
  $("#txt-in").focus();
}
/* پیام انگلیسیِ JSON.parse را به توضیح فارسی (و اگر شد شمارهٔ خط) تبدیل می‌کند */
function jsonWhy(e, code) {
  const m = String(e.message), pos = /position (\d+)/.exec(m), ln = /line (\d+)/.exec(m);
  const line = ln ? +ln[1] : pos ? code.slice(0, +pos[1]).split("\n").length : 0;
  const cut = /end of (JSON input|data)|Unterminated/i.test(m) || (pos && +pos[1] >= code.trimEnd().length);
  if (cut) return "متن ناتمام است (احتمالاً کامل کپی نشده، یا یک « } » یا « ] » یا « \" » کم دارد). کلِ متن را دوباره کپی کنید.";
  return (line ? "نزدیک خط " + faNum(line) + " " : "") + "ساختار درست نیست؛ ویرگولِ جاافتاده یا اضافه، گیومهٔ « \" » و جفت بودن کروشه‌ها را بررسی کنید.";
}
function importProblemJson(code) { // خروجیِ «پرامپت ساخت سؤال» (JSON) → یک تبِ سؤال
  let d; try { d = JSON.parse(code); } catch (e) { const why = jsonWhy(e, code); toast("JSON خوانده نشد", "err"); showImportErr(code, "JSON نامعتبر: " + why); return true; }
  if (!d || typeof d !== "object" || !Array.isArray(d.cases)) return false;
  let prog = emptyProg(), warn = "";
  if (typeof d.solution === "string" && d.solution.trim()) { try { prog = parseProgram(importClean(d.solution)); } catch (e) { warn = " (حلِ پیشنهادی خوانده نشد: " + e.message + ")"; } }
  const T = normTests({ title: d.title, statement: d.statement, cmp: d.cmp, cases: d.cases.map(c => ({ name: c && c.name, inputs: (c && Array.isArray(c.inputs) ? c.inputs : String(c && c.inputs || "").split(/\s+/)).filter(x => String(x).trim() !== ""), expected: c && c.expected })) });
  closeModal(); openInTab(T.title || "سؤال", prog, [], T); showPane("pane-tests");
  toast("سؤال ساخته شد؛ آزمون‌ها را با «اجرای همه» روی حلِ خودت بسنج" + warn, warn ? "err" : "ok");
  return true;
}
const importClean = t => t.replace(/^\s*```[A-Za-z+]*[ \t]*\r?\n/, "").replace(/\r?\n[ \t]*```\s*$/, "");
function showImportErr(code, msg) {
  const b = $("#txt-err"); if (!b) return;
  b.hidden = false; b.innerHTML = `<div class="ai-msg"></div><div class="ai-btns"><button class="btn" id="ie-short">کپی خطا برای هوش مصنوعی</button><button class="btn" id="ie-full">کپی خطا + قواعد زبان (گفتگوی جدید)</button></div>`;
  b.querySelector(".ai-msg").textContent = "خطا: " + msg;
  $("#ie-short").onclick = () => copyText(aiErrorText(code, msg, false), "خطا و کد کپی شد؛ در همان گفتگوی هوش مصنوعی بچسبان.");
  $("#ie-full").onclick = () => copyText(aiErrorText(code, msg, true), "خطا، کد و قواعد زبان کپی شد.");
}
function loadFixture(fx) {
  const test = (fx.tests[0] || "").split("=>")[0].replace(/^@test/, "").trim();
  openInTab(fx.id + " — " + fx.title, parseProgram(fx.code), test.startsWith("answers") ? [] : test.split(/\s+/).filter(Boolean));
  toast(S.inputs.length ? "نمونه بارگذاری شد؛ ورودی‌های آزمون در تب «خروجی» قابل تغییرند." : "نمونه بارگذاری شد.", "ok");
}
function openSamples() {
  openModal("نمونه‌های درس", FIXTURES.map((f, i) => `<button class="btn sample" data-i="${i}"><span>${f.id} — ${esc(f.title)}</span><small>${esc(f.page)}</small></button>`).join(""), [{ label: "بستن", fn: closeModal }]);
  $$("#modal-body [data-i]").forEach(b => b.onclick = () => { closeModal(); loadFixture(FIXTURES[+b.dataset.i]); });
}
function speedDialog() {
  const labels = ["خیلی آرام", "آرام", "معمولی", "تند", "خیلی تند", "فوری"];
  openModal("سرعت اجرا", labels.map((l, i) => `<button class="btn sample" data-sp="${i}"><span>${l}</span><span>${S.speed === i ? "✓" : ""}</span></button>`).join(""), [{ label: "بستن", fn: closeModal }]);
  $$("#modal-body [data-sp]").forEach(b => b.onclick = () => { S.speed = +b.dataset.sp; closeModal(); toast("سرعت: " + labels[S.speed], "ok"); });
}
function openAbout() {
  closeModal(); $("#welcome").classList.add("hidden");
  openModal("درباره و راهنمای کامل", `<div class="about" id="about-body">${$("#about-tpl").innerHTML}</div>`, [{ label: "بستن", primary: true, fn: closeModal }]);
  $$("#about-body [data-go]").forEach(a => a.onclick = ev => { ev.preventDefault(); const t = $("#" + a.dataset.go); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });
}
function openShortcuts() {
  const rows = [["Ctrl+Z", "برگرداندن آخرین تغییر"], ["Ctrl+Y یا Ctrl+Shift+Z", "بازانجام"], ["Ctrl+C / Ctrl+V", "کپی و چسباندن شکل (یا چند شکل)"], ["Delete", "حذف شکل یا شکل‌های انتخاب‌شده"],
    ["Enter", "ویرایش شکل انتخاب‌شده"], ["Esc", "لغو انتخاب / بستن پنجره"], ["دوبار کلیک", "ویرایش شکل"], ["Ctrl+کلیک", "انتخاب محدوده‌ی چند شکل پشت‌سرهم"],
    ["Shift+کلیک", "گذاشتن / برداشتن نقطه‌توقف"], ["F5", "اجرا"], ["F6", "اجرای سریع"], ["F10", "اجرای گام‌به‌گام"], ["+  ‑  0", "بزرگ‌نمایی، کوچک‌نمایی، جا دادن"],
    ["Ctrl+Shift+H", "صفحه‌ی شروع"], ["?", "همین فهرست"]];
  openModal("میان‌برهای صفحه‌کلید", `<table class="kbd-table">${rows.map(([k, d]) => `<tr><td dir="ltr"><kbd>${k}</kbd></td><td>${d}</td></tr>`).join("")}</table>`, [{ label: "بستن", primary: true, fn: closeModal }]);
}
function openHelp() {
  openModal("راهنما", `<div class="help">
    <p><button class="btn" id="help-keys">⌨ میان‌برهای صفحه‌کلید</button> <button class="btn" id="help-about">درباره و راهنمای کامل (README)</button></p><p><button class="btn primary" id="help-tour">شروع تور آموزشی</button> <button class="btn" id="help-tour2">تور عملی «اولین فلوچارت من»</button></p><h3>ساخت فلوچارت</h3><p>روی ＋ هر فلش بزن و دستور را درج کن؛ دایره‌ها و فلش‌ها خودکار ساخته می‌شوند (کلیک نزدیک دایره‌ی ＋ هم در نظر گرفته می‌شود). با لمس یک شکل نوار عملیات (ویرایش، کپی، جابه‌جایی، حذف…) باز می‌شود و دوبار لمس، ویرایش است.</p><p><b>چند دستور در یک شکل:</b> در فرم‌های انتساب، فراخوانی، تعریف متغیر، ورودی و خروجی می‌توانی چند سطر بنویسی (هر سطر یک دستور؛ جداکردن با Enter یا ؛) تا مثلاً دو انتساب در یک شکل جا بگیرند. سطرهای شکلِ خروجی هرکدام یک خط چاپ می‌کنند و در متن پروژه با ؛ جدا می‌شوند.</p><p><b>نام پروژه:</b> روی نام پروژه در نوار بالا (کنار عنوان) کلیک کن یا از منوی عملیات «نام پروژه» را بزن. نام همه‌ی خروجی‌ها (PNG/SVG/PDF/CSV/TXT/JSON) از همین نام گرفته می‌شود.</p>
    <h3>حل تمرین‌های کتاب</h3><p>از «تمرین‌ها» یکی از ۶۰ تمرین کتاب را انتخاب کن: «حل در ویرایشگر» صورتِ کامل مسئله را بالای بوم می‌آورد؛ فلوچارت را با ＋ بساز، اجرا کن و با «بررسی جواب» خروجی‌ات را با خروجی درستِ هر آزمون مقایسه کن. «رسم شکل‌به‌شکل» حالت قبلی است: خودت شکل‌ها را می‌کشی و وصل می‌کنی.</p>
    <h3>رسم شکل‌به‌شکل</h3><p>برای افزودن شکل به شکل موجود، دایره‌ی کوچکِ خروجی آن را بزن؛ بعد یا شکل مقصد را لمس کن یا نوع شکلِ تازه را از نوار پایین انتخاب کن و روی بوم بزن تا وصل‌شده ساخته شود.</p><h3>حلقه‌های قدیمی</h3><p>دکمهٔ «حلقه: قدیمی/جدید» (کنار زوم) نمایش حلقه‌ها را عوض می‌کند: در سبک قدیمی، حلقه یک دایرهٔ کوچک + لوزی شرط است و برگشت از سمت چپ به دایره می‌رسد (در for، مقداردهی پیش از دایره و بروزرسانی در انتهای بدنه). در تمرین رسم هم همین سبک کنترل می‌شود.</p><p>توابع آماده: <code>sqrt abs ceil round min max</code></p><h3>قراردادها</h3><ul><li>دو فلش مستقیم به یک شکل وارد نمی‌شوند؛ هر if دایره‌ی اتصال خودش را دارد.</li><li>حلقه: ورود از بالا، بازگشت از چپ، خروج False از راست.</li><li>متغیرها در ابتدای فلوچارت تعریف می‌شوند؛ هر تابع یک return در انتها دارد.</li><li>چند دستورِ هم‌نوع می‌توانند در یک شکل بیایند (انتساب/فراخوانی، تعریف، ورودی یا خروجی)؛ در متن پروژه سطرهایشان با ؛ جدا می‌شود.</li><li>پارامترهای عددیِ تابع کپی می‌شوند (مانند C): تابعی مثل swap(x, y) مقادیر فراخوان‌کننده را عوض نمی‌کند؛ جابه‌جایی را با متغیر کمکی در خودِ main انجام بده. فقط آرایه‌ها ارجاع می‌شوند.</li></ul>
    <h3>زبان</h3><p><code>int</code>، <code>real</code>، <code>int A[10]</code>، مقداردهی هنگام تعریف <code>int x = 5</code> و <code>int A[3] = &#123;1, 2, 3&#125;</code>، <code>+ - * / %</code>، توان <code>a^b</code> (یا <code>a**b</code>)، جزء صحیح <code>[x]</code> یا <code>⌊x⌋</code>، <code>== != &lt; &gt; &amp;&amp; || !</code>، <code>sqrt(x)</code>.</p>
    <h3>میان‌برها</h3><p><code>Ctrl+Z / Y / C / V</code> · <code>Delete</code> · <code>Enter</code> ویرایش · <code>F5</code> اجرا · <code>F6</code> اجرای سریع · <code>F10</code> گام · <code>+ - 0</code> زوم</p></div>`, [{ label: "فهمیدم", primary: true, fn: closeModal }]);
}
