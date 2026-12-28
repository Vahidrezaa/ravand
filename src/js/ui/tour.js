/* ================= تور آموزشی ================= */
const TOUR = [
  { t: "به روند خوش آمدی", x: "این تور کوتاه، بخش‌های اصلی را نشان می‌دهد. هر وقت خواستی با «رد کردن» ببندش؛ بعداً از دکمهٔ راهنما (؟) دوباره در دسترس است.", sel: null },
  { t: "بوم رسم", x: "فلوچارت اینجا ساخته می‌شود. با کشیدن، جابه‌جایش می‌کنی؛ با چرخ ماوس یا دو انگشت زوم می‌کنی؛ دکمهٔ «جا دادن» همه را در صفحه می‌آورد.", sel: "#canvas-wrap" },
  { t: "زبان شکل‌ها", x: "هر شکل معنای مشخصی دارد: مستطیل = محاسبه و تعریف متغیر، متوازی‌الأضلاع = ورودی و خروجی، لوزی = شرط و تصمیم. «شروع» و «پایان» را برنامه خودش می‌گذارد. هنگام اجرا، شکلِ در حال اجرا سبز می‌شود و اگر خطایی رخ دهد قرمز؛ توضیح خطا هم در تب «بررسی» می‌آید.", sel: "#canvas-wrap" },
  { t: "ساختن فلوچارت: دایره‌های ＋", x: "روی هر ＋ روی فلش‌ها بزن و شکل مورد نظر را انتخاب کن (ورودی، خروجی، شرط، حلقه، فراخوانی…). فلش‌ها و دایرهٔ اتصال را برنامه خودش می‌گذارد. مسیرهای True و False هم هرکدام ＋ مخصوص خود را دارند؛ دسکتاپ و موبایل یکسان است. برنامه همین حالا هم فعال است — می‌توانی امتحانش کنی.", sel: "#svg-host .plus" },
  { t: "int یا real؟", x: "هر متغیر یا صحیح است (int) یا اعشاری (real). تقسیمِ دو عدد صحیح مثل C بخش اعشاری را دور می‌ریزد: ۷ ÷ ۲ = ۳؛ برای نتیجه‌ی اعشاری یکی از دو طرف را real تعریف کن. مثال: int x = 5 یا real y = 1.5", sel: "#canvas-wrap" },
  { t: "ویرایش و انتخاب", x: "یک شکل را لمس کن تا نوار عملیاتش باز شود (ویرایش، کپی، جابه‌جایی، حذف، نقطه‌توقف)؛ دوبار لمس، مستقیم ویرایش است. هنگام تایپ، برنامه متغیرها و توابع را پیشنهاد می‌دهد (با Tab قبول کن) و پرانتز، براکت و کوتیشن را خودش می‌بندد. Ctrl+Z هم همیشه هست.", sel: "#canvas-wrap" },
  { t: "اجرا", x: "«اجرا» با انیمیشن، «گام» شکل‌به‌شکل (برای فهمیدن)، و «سریع» بدون انیمیشن (برای حلقه‌های طولانی) اجرا می‌کند. شکلِ در حال اجرا سبز می‌شود.", sel: "#btn-run", m: "#mobile-runbar" },
  { t: "متغیرها، خروجی، ردیابی و بررسی", x: "«متغیرها»: مقدار لحظه‌ای متغیرها هنگام اجرا. «خروجی»: چاپ‌های برنامه و ورودی‌های از پیش تعیین‌شده. «ردیابی» دو حالت دارد: «جدول درسی» مثل جدول کتاب (هر ردیف یک دورِ کامل) و «گام‌به‌گام دقیق» که هر گام اجرا را جدا نشان می‌دهد؛ «حالت تمرین» خانه‌ها را خالی می‌کند تا خودت پر کنی و بسنجی. تب «بررسی» هم خطاها و هشدارهای برنامه را فهرست می‌کند.", sel: "#side .tabs", m: "#mobile-tabs" },
  { t: "زیرفلوچارت (تابع)", x: "با «+ زیرفلوچارت» تابع تازه می‌سازی؛ هر تابع تب مخصوص خود را دارد و دقیقاً یک return در انتها.", sel: "#flow-tabs" },
  { t: "تمرین‌های کتاب", x: "همهٔ تمرین‌ها با صورت کامل هستند. «حل در ویرایشگر» را که بزنی، برنامه را می‌سازی و «بررسی جواب» خروجی تو و خروجی درست را کنار هم می‌آورد؛ راهنمایی مرحله‌به‌مرحله هم دارد. صورت سؤال طولانی است؟ دکمهٔ «بستن صورت سؤال» متن را جمع می‌کند تا فقط فلوچارت بماند.", sel: "#btn-exercises", m: "#btn-more" },
  { t: "تمرین رسم", x: "اینجا خودت شکل‌ها را می‌گذاری (از نوار پایین بکش و رها کن، یا انتخابش کن و روی بوم بزن) و با نقطه‌های سبز فلش‌ها را وصل می‌کنی. برنامه فقط بررسی می‌کند: اول رعایت قراردادها (مثلاً دو فلش مستقیم به یک شکل)، بعد درستی خروجی.", sel: "#btn-draw", m: "#btn-more" },
  { t: "حلقه‌های قدیمی و جدید", x: "اوایل ترم حلقه را با لوزی و دایرهٔ کوچک می‌کشند. این دکمه بین سبک قدیمی و جدید (شکل‌های for و while) جابه‌جا می‌شود و بر بوم، خروجی و تمرین رسم اثر دارد.", sel: "#btn-loopstyle" },
  { t: "نمونه‌ها، خروجی و ذخیره", x: "«نمونه‌ها» برنامه‌های آمادهٔ درس را باز می‌کند. «خروجی» PNG/SVG/PDF/CSV می‌سازد. «ذخیره» فایل پروژه می‌دهد؛ پیشرفتت فقط در همین مرورگر می‌ماند، پس فایل را نگه دار.", sel: "#btn-export", m: "#btn-more" },
  { t: "آماده‌ای!", x: "قدم بعدی: تور عملی «اولین فلوچارت من» — با هم یک برنامهٔ واقعی می‌سازیم و اجرا می‌کنیم. بعدش از «تمرین‌های کتاب» با E05 شروع کن. هر وقت گیر کردی، دکمهٔ راهنما (؟) همیشه آنجاست.", sel: null },
];
/* ---------- تور عملی: اولین فلوچارت من ---------- */
const t2Body = () => flowDef("main").body;
function t2Has(kind, pred) { let found = false; walkStmts(t2Body(), s => { if (s.k === kind && pred(s)) found = true; }); return found; }
function t2Insert(code, asDecl) { // همان کاری که «ثبت» در فرم ویرایش می‌کند، مستقیم روی مدل برنامه
  const st = parseProgram("main {\n" + code + "\n}").main.body[0];
  mutate(() => {
    const list = t2Body();
    let index = list.length; // تعریف متغیر طبق قرارداد درس اولِ فلوچارت می‌نشیند
    if (asDecl) { index = 0; while (list[index] && list[index].k === "decl") index++; }
    list.splice(index, 0, st); S.sel = st;
  });
}
const tracePaneTarget = () => { const p = $("#pane-trace"); return p && p.classList.contains("active") && p.getBoundingClientRect().height > 40 ? p : $("#side .tabs"); }; // وقتی جدول باز است کل جدول هایلایت شود (نه فقط تب‌ها) تا تاریک نشود
const traceMobTarget = () => $("#app").classList.contains("expanded-panel") && $("#pane-trace").classList.contains("active") ? $("#mobile-panel") : $("#mobile-tabs");
const TOUR2 = [
  { t: "اولین فلوچارت من", x: "با هم یک برنامهٔ واقعی می‌سازیم: یک عدد می‌گیریم، مربعش را حساب می‌کنیم و چاپش می‌کنیم. برنامه همین حالا که تور باز است هم واقعاً فعال است — هر گام را خودت با دایره‌های ＋ انجام بده؛ همین که درست شود، خودکار می‌رویم سراغ گام بعد. اگر جایی گیر کردی، «برایم انجام بده» را بزن.", sel: "#canvas-wrap", fit: true },
  { t: "گام ۱ از ۷: تعریف متغیرها", x: "قرارداد درس: متغیرها اولِ فلوچارت تعریف می‌شوند. روی ＋ زیر «شروع» بزن، کارت «تعریف متغیر» را انتخاب کن و بنویس: int n = 0, s = 0 — یعنی n (عدد ورودی) و s (جواب) صحیح‌اند.", sel: () => $$("#svg-host .plus").pop(), fit: true, check: () => t2Has("decl", s => s.vars.some(v => v.name === "n") && s.vars.some(v => v.name === "s")), auto: () => t2Insert("decl int n = 0, s = 0", true) },
  { t: "گام ۲ از ۷: ورودی", x: "عدد را از کاربر بگیر: روی ＋ زیرِ آخرین شکل بزن، کارت «ورودی» را انتخاب کن و در کادر بنویس: n (هنگام تایپ، پیشنهاد خودکار متغیرها را می‌بینی؛ با Tab قبول کن).", sel: () => $$("#svg-host .plus").pop(), fit: true, check: () => t2Has("input", s => s.args.some(a => a.replace(/\[.*/, "").trim() === "n")), auto: () => t2Insert("input(n)") },
  { t: "گام ۳ از ۷: محاسبه", x: "مربع را حساب کن: ＋ زیرِ آخرین شکل → کارت «انتساب / محاسبه» → بنویس: s = n * n", sel: () => $$("#svg-host .plus").pop(), fit: true, check: () => t2Has("assign", s => s.expr && s.expr.target && s.expr.target.name === "s"), auto: () => t2Insert("s = n * n") },
  { t: "گام ۴ از ۷: خروجی", x: "جواب را چاپ کن: ＋ زیرِ آخرین شکل → کارت «خروجی» → بنویس: s", sel: () => $$("#svg-host .plus").pop(), fit: true, check: () => t2Has("output", s => s.args.some(a => a.replace(/\[.*/, "").trim() === "s")), auto: () => t2Insert("output(s)") },
  { t: "گام ۵ از ۷: اجرا! ▶", x: "اول ورودی آزمون را بده: در تب «خروجی» روی «+ افزودن ورودی» بزن و ۵ را بنویس. بعد «اجرا» را بزن. باید ۲۵ چاپ شود؛ اگر نشد، به گام محاسبه برگرد و s = n * n را درست کن.", sel: "#btn-run", m: "#mobile-runbar", check: () => R.status === "done" && !R.error && R.lines.some(l => l.join(" ").includes("25")), auto: () => { if (!S.inputs.length) { S.inputs.push("5"); renderInputRows(); } runFast(); } },
  { t: "گام ۶ از ۷: جدول ردیابی", x: "به تب «ردیابی» برو و ببین مقدار n و s چطور عوض شد. این، «جدول درسی» است — همان جدول کتاب: هر ردیف یک دورِ کاملِ اجراست و خانهٔ خالی یعنی «تغییری نکرده». روی هر ردیف بزنی، همان شکل روی بوم هایلایت می‌شود.", sel: tracePaneTarget, m: traceMobTarget, mt: true, hold: 4500, check: () => $("#pane-trace").classList.contains("active"), auto: () => showPane("pane-trace") },
  { t: "گام ۷ از ۷: دو نوع جدول", x: "تفاوتشان: «جدول درسی» فقط مقدار متغیرها را در پایان هر دور می‌دهد — مختصر، مثل کتاب. «گام‌به‌گام دقیق» هر گام اجرا — حتی شرط‌ها و چاپ‌ها — را جداگانه و به‌ترتیب می‌آورد؛ برای فهمیدن این‌که برنامه دقیقاً چه‌کار می‌کند بهتر است. حالا با کلیدهای بالای جدول بین دو حالت جابه‌جا شو و تفاوت را ببین.", sel: tracePaneTarget, m: traceMobTarget, mt: true, enter: () => { t2Mode0 = TRACE_MODE; }, hold: 4500, check: () => TRACE_MODE !== t2Mode0, auto: () => { showPane("pane-trace"); const b = document.querySelector('#trace-mode button[data-v="' + (TRACE_MODE === "course" ? "detail" : "course") + '"]'); if (b) b.click(); } },
  { t: "تمام شد!", x: "اولین برنامه‌ات ساخته شد، اجرا شد و ردیابی‌اش را دیدی. ادامه‌اش: n را real کن و با ۲.۵ امتحان کن، به برنامه شرط اضافه کن (اگر n منفی بود…)، یا از «تمرین‌های کتاب» با E05 شروع کن.", sel: null },
];
let t2Backup = null; // پروژه‌ی پیش از تور عملی، برای بازگرداندن
function t2Save() { try { t2Backup = { name: S.name, text: serializeProgram(S.prog), inputs: S.inputs.slice(), ex: S.ex || null }; } catch (e) { t2Backup = null; } }
function startTour2() {
  const busy2 = (S.prog.main && S.prog.main.body && S.prog.main.body.length) || (S.prog.funcs && S.prog.funcs.length);
  if (busy2) {
    openModal("تور عملی «اولین فلوچارت من»", `<p style="line-height:2">برای این تور باید بوم خالی باشد؛ برنامهٔ فعلی کنار گذاشته می‌شود. اگر لازمش داری، اول از دکمهٔ «ذخیره» فایل پروژه بگیر.</p>`,
      [{ label: "بوم خالی و شروع تور", primary: true, fn: () => { closeModal(); t2Save(); setProject("اولین فلوچارت من", emptyProg()); startTour(2); } }, { label: "انصراف", fn: closeModal }]);
    return;
  }
  t2Backup = null;
  setProject("اولین فلوچارت من", emptyProg());
  startTour(2);
}
let tourI = -1, TOUR_SET = null, tourTimer = 0, tourAdv = false, tourHoldT = 0, t2Mode0 = "course";
function tourVisible(sel) {
  const el = sel && document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.display !== "none" ? el : null;
}
function tourTarget(st) {
  const elOk = el => { if (!el || !el.isConnected) return null; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? el : null; };
  const pick = x => typeof x === "function" ? elOk(x()) : tourVisible(x); // سلکتور یا تابعی که خودِ المان را می‌دهد (مثل دایره‌ی ＋ِ آخرین شکل)
  const mob = window.innerWidth < 1024;
  return (mob && st.m && pick(st.m)) || pick(st.sel) || (st.m && pick(st.m)) || null;
}
function startTour(which) {
  closeModal(); closeSheet(); $("#welcome").classList.add("hidden"); try { localStorage.setItem("fc.seen", "1"); } catch (e) {} closeDraw();
  if (typeof closePanel === "function") closePanel();
  TOUR_SET = which === 2 ? TOUR2 : TOUR; if (which === 2) t2Mode0 = TRACE_MODE;
  tourI = 0; tourAdv = false; $("#tour").classList.add("open");
  if (TOUR_SET[0] && TOUR_SET[0].enter) TOUR_SET[0].enter(); // ثبت وضعیت آغازین گام
  renderTour();
  clearInterval(tourTimer);
  tourTimer = setInterval(tourTick, 400); // سنجش گام‌های عملی + زنده‌ماندن هایلایت روی هدف هنگام پن/زوم/درج
}
function tourTick() { // وقتی کاربر گام عملی را درست انجام داد، خودش برو مرحله‌ی بعد
  if (tourI < 0 || tourAdv || !TOUR_SET) return;
  const st = TOUR_SET[tourI];
  if (st && st.check) {
    if (st.check()) {
      tourAdv = true;
      $("#t-title").textContent = st.t + (st.hold ? " ✓ — چند لحظه نگاه کن…" : " ✓"); // گام‌های hold: فرصتِ دیدن نتیجه پیش از رفتن جلو
      tourHoldT = setTimeout(() => { tourAdv = false; tourStep(1); }, st.hold || 700);
      return;
    }
  }
  positionTour(st); // هایلایت دنبال هدف می‌ماند حتی وقتی کاربر پن/زوم می‌کند یا شکلی درج می‌شود
}
function endTour(done) {
  clearInterval(tourTimer); clearTimeout(tourHoldT); $("#tour").classList.remove("open"); tourI = -1; tourAdv = false;
  try { localStorage.setItem("fc.tour", "1"); } catch (e) {}
  if (TOUR_SET === TOUR2 && TRACE_MODE !== t2Mode0) { const mb = $('#trace-mode [data-v="' + t2Mode0 + '"]'); if (mb) mb.click(); } // حالتِ جدولِ قبل از تور برگردد
  if (TOUR_SET === TOUR2 && t2Backup) { // پروژه‌ی قبلی کاربر کنار گذاشته شده بود؛ بازگرداندنش را پیشنهاد بده
    const b = t2Backup; t2Backup = null;
    openModal(done ? "اولین فلوچارتت ساخته شد!" : "تور بسته شد", `<p style="line-height:2">پروژه‌ی قبلی‌ات «${esc(b.name || "بدون نام")}» برای تور کنار گذاشته شده بود. می‌خواهی برگردد؟</p>`,
      [{ label: "بازگرداندن پروژه‌ی قبلی", primary: true, fn: () => { closeModal(); try { setProject(b.name, parseProgram(b.text), b.inputs); if (b.ex) { S.ex = b.ex; renderTaskbar(); } } catch (e) { toast("بازگرداندن ممکن نشد.", "err"); } } }, { label: "نگه داشتن فلوچارت تور", fn: closeModal }]);
    return;
  }
  if (!done) return;
  if (TOUR_SET === TOUR2) { toast("اولین فلوچارتت ساخته شد!", "ok"); return; }
  openModal("حالا وقت ساختن است!", `<p style="line-height:2">در تور عملیِ «اولین فلوچارت من» با هم از صفر یک برنامه می‌سازیم: ورودی، محاسبه، خروجی، اجرا و جدول ردیابی. حدود پنج دقیقه.</p>`,
    [{ label: "بزن بریم", primary: true, fn: () => { closeModal(); startTour2(); } }, { label: "بعداً", fn: closeModal }]);
}
function renderTour() {
  if (tourI < 0 || !TOUR_SET) return;
  const st = TOUR_SET[tourI];
  $("#t-title").textContent = st.t; $("#t-text").textContent = st.x;
  $("#t-dots").textContent = faNum(tourI + 1) + " / " + faNum(TOUR_SET.length);
  $("#t-prev").style.visibility = tourI ? "visible" : "hidden";
  $("#t-next").textContent = tourI === TOUR_SET.length - 1 ? "پایان" : "بعدی";
  $("#t-auto").style.display = st.auto ? "" : "none";
  if (st.fit) fitToScreen(); // کل فلوچارت در صفحه بماند تا دایره‌ی ＋ِ بعدی همیشه دیده شود
  positionTour(st);
}
function positionTour(st) { // جدا از renderTour: هنگام پن/زوم/درجِ کاربر هم جای هاک و کارت تازه می‌شود
  const el = tourTarget(st), hole = $("#tour .t-hole"), card = $("#tour .t-card");
  const W = window.innerWidth, H = window.innerHeight, pad = 6;
  if (el) {
    const r = el.getBoundingClientRect();
    hole.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px;display:block`;
  } else hole.style.cssText = "display:block;left:50%;top:50%;width:0;height:0;outline:none";
  const cw = card.offsetWidth, ch = card.offsetHeight;
  if (window.innerWidth < 1024 && st.mt) { // موبایل: کارت بالای صفحه بماند تا جدولِ پنلِ پایین دیده شود
    card.style.left = Math.max(12, (W - cw) / 2) + "px"; card.style.top = "12px"; return;
  }
  let left, top;
  if (el && W >= 1024 && el.closest && el.closest("#side")) { // هدف داخل پنل کناری است: کارت کنار پنل بیاید، نه روی جدول/خروجی
    const r = el.getBoundingClientRect(), side = $("#side").getBoundingClientRect();
    const toRight = W - side.right - 16 >= cw;
    left = toRight ? side.right + 16 : Math.max(12, side.left - cw - 16);
    top = Math.max(12, Math.min(r.top, H - ch - 24));
    card.style.left = left + "px"; card.style.top = top + "px"; return;
  }
  if (el) {
    const r = el.getBoundingClientRect(), big = r.height > H * .6;
    left = Math.min(W - cw - 12, Math.max(12, r.left + r.width / 2 - cw / 2));
    if (big) top = Math.max(12, H - ch - 24);
    else top = r.bottom + 16 + ch < H ? r.bottom + 16 : Math.max(12, r.top - ch - 16);
  } else { left = (W - cw) / 2; top = Math.max(12, (H - ch) / 2); }
  if (window.innerWidth < 1024) top = Math.max(12, Math.min(top, H - ch - 120)); // نوار تب/اجرای پایین موبایل آزاد بمانند
  card.style.left = left + "px"; card.style.top = top + "px";
}
function tourStep(d) {
  clearTimeout(tourHoldT); // اگر کاربر وسطِ مکثِ گامِ hold جلو/عقب رفت، تایمر قبلی معطل نماند (وگرنه پرش دوتایی)
  tourAdv = false; // و پرچمِ «پیشروی در انتظار» هم پاک شود؛ وگرنه چک‌های بعدی هرگز اجرا نمی‌شوند
  const i = tourI + d;
  if (i >= TOUR_SET.length) return endTour(true);
  if (i < 0) return;
  tourI = i; const st = TOUR_SET[i];
  if (st && st.enter) st.enter(); // ثبت وضعیت آغازین گام (مثل حالت فعلی جدول ردیابی)
  renderTour();
}
function initTour() {
  $("#t-next").onclick = () => tourStep(1); $("#t-prev").onclick = () => tourStep(-1); $("#t-skip").onclick = () => endTour(false);
  $("#t-auto").onclick = () => { const st = TOUR_SET && TOUR_SET[tourI]; if (st && st.auto && tourI >= 0) { const b = $("#t-auto"); b.disabled = true; st.auto(); setTimeout(() => { b.disabled = false; }, 900); } };
  window.addEventListener("resize", () => tourI >= 0 && renderTour());
  document.addEventListener("keydown", ev => {
    if (tourI < 0) return;
    const t = ev.target;
    if (t && t.closest && t.closest("input, textarea, select, button, .ac-list, #sheet, #modal-back")) return; // تایپ در فرم‌ها آزاد است
    if (modalOpen() || $("#sheet").classList.contains("open")) return; // وقتی شیت/مودال باز است، کلیدها مالِ برنامه‌اند
    if (ev.key === "Escape") endTour(false);
    else if (ev.key === "ArrowLeft" || ev.key === "Enter") { ev.preventDefault(); tourStep(1); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); tourStep(-1); }
  }, true);
  $("#wc-tour").onclick = startTour;
  $("#wc-tour2").onclick = startTour2;
  document.addEventListener("click", ev => { if (ev.target.id === "help-keys") openShortcuts(); if (ev.target.id === "help-tour") startTour(); if (ev.target.id === "help-tour2") startTour2(); if (ev.target.id === "help-about") openAbout(); });
}

function syncLoopStyle() {
  const t = LOOP_STYLE === "old" ? "حلقه: قدیمی" : "حلقه: جدید";
  for (const id of ["#btn-loopstyle", "#d-loopstyle"]) { const b = $(id); if (b) { b.textContent = t; b.classList.toggle("primary", LOOP_STYLE === "old"); } }
}
function toggleLoopStyle() {
  LOOP_STYLE = LOOP_STYLE === "old" ? "new" : "old";
  try { localStorage.setItem("fc.loops", LOOP_STYLE); } catch (e) {}
  syncLoopStyle();
  if (S.prog) { renderCanvas(); fitToScreen(); }
  if (typeof drawOpen === "function" && drawOpen()) { stopDrawRun(); D.bad = null; showResult(""); drawAll(); }
  toast(LOOP_STYLE === "old" ? "سبک قدیمی: حلقه = لوزی شرط + دایره‌ی ورودی بالای آن (for: مقداردهی قبل از دایره و بروزرسانی انتهای بدنه)." : "سبک جدید: شکل‌های for و while.", "ok");
}
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("fc.theme", t); } catch (e) {}
  $("#theme-icon").innerHTML = t === "dark" ? `<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>` : `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`;
  if (S.prog) renderCanvas();
}

