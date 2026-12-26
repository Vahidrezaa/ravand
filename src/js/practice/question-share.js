/* ───────── طرح سؤال و اشتراک ───────── */
function problemTests(withRef) {
  const T = normTests(S.tests);
  T.ref = withRef ? serializeProgram(S.prog) : "";
  T.cases = T.cases.map(c => ({ ...c })); return T;
}
function problemWarn() {
  const T = S.tests, w = [];
  if (!T.statement.trim()) w.push("صورت مسئله خالی است.");
  if (!T.cases.length) w.push("هیچ آزمونی نداری.");
  else if (T.cases.some(c => !c.expected.trim())) w.push("بعضی آزمون‌ها خروجی مورد انتظار ندارند.");
  return w;
}
async function shareProblem(kind) {
  const T0 = S.tests, w = problemWarn(), canRef = progHasWork(S.prog);
  const state = { ref: false };
  const build = async () => {
    const T = problemTests(state.ref), title = T.title || S.name || "سؤال";
    if (kind === "file") return { T, title };
    const tok = await packToken({ n: title, t: serializeProgram(emptyProg()), i: [], q: T, p: 1, c: CONV.id === "course" ? undefined : CONV.id, cs: convSpec(CONV.id) });
    return { T, title, url: location.href.split("#")[0] + "#s=" + tok };
  };
  openModal(kind === "link" ? "لینک سؤال" : "فایل سؤال", `${w.length ? `<p class="f-warn">${ic("warn")} ${w.map(esc).join(" ")}</p>` : ""}
    <p style="line-height:1.9">«${esc(T0.title || S.name || "سؤال")}» با ${faNum(T0.cases.length)} آزمون. هر کس این را باز کند، یک تبِ خالی با صورت مسئله و آزمون‌ها می‌گیرد و خودش حل می‌کند.</p>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pr-withref" ${canRef ? "" : "disabled"}> حلِ فعلی‌ام را هم به‌عنوان نمونه همراه سؤال بفرست (گیرنده می‌تواند ببیند)</label>
    ${kind === "link" ? `<textarea id="pr-url" readonly style="width:100%;height:90px;margin-top:10px;direction:ltr" spellcheck="false"></textarea><div id="pr-len" class="hint"></div>` : ""}`,
    [{ label: kind === "link" ? "کپی لینک" : "ذخیره فایل", primary: true, fn: async () => {
      const r = await build();
      if (kind === "file") { download(new Blob([JSON.stringify({ app: "flowchart", version: 2, name: r.title, text: serializeProgram(emptyProg()), inputs: [], tests: r.T, problem: 1 }, null, 2)], { type: "application/json" }), (r.title.replace(/[^\w\u0600-\u06FF -]+/g, "").trim() || "question") + ".json"); toast("فایل سؤال ذخیره شد.", "ok"); }
      else copyText(r.url, "لینک سؤال کپی شد.");
    } }, { label: "بستن", fn: closeModal }]);
  const upd = async () => {
    state.ref = !!$("#pr-withref").checked;
    if (kind !== "link") return;
    try { const r = await build(); $("#pr-url").value = r.url; const n = r.url.length; $("#pr-len").textContent = n > 8000 ? "لینک بلند است (" + faNum(n) + " نویسه)؛ بعضی پیام‌رسان‌ها آن را می‌برند، بهتر است فایل بفرستی." : "طول لینک: " + faNum(n) + " نویسه"; } catch (e) { $("#pr-url").value = ""; $("#pr-len").textContent = "ساختن لینک ممکن نشد."; }
  };
  $("#pr-withref").onchange = upd; upd();
}
function showProblemRef() {
  const code = S.tests.ref; if (!code) return;
  openModal("حلِ نمونه", `<p class="hint">این حل را سازنده‌ی سؤال فرستاده؛ اول خودت امتحان کن.</p><pre class="pr-ref" dir="ltr">${esc(code)}</pre>`,
    [{ label: "باز کردن در تب جدید", primary: true, fn: () => { try { const p = parseProgram(code); closeModal(); openInTab((S.tests.title || "سؤال") + " — حل نمونه", p, [], { ...S.tests, ref: "" }); fitToScreen(); } catch (e) { toast("حل نمونه خوانده نشد: " + e.message, "err"); } } }, { label: "کپی", fn: () => copyText(code) }, { label: "بستن", fn: closeModal }]);
}
function rng32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function parseRandSpec(spec) { // «int 1 100; real 0 1 x3» → [{t,lo,hi,rep}]
  const out = [];
  for (const part of spec.split(/[;\n]+/).map(x => x.trim()).filter(Boolean)) {
    const m = /^(int|real)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s*[x×]\s*(\d+))?$/i.exec(part);
    if (!m) throw new Error("قالب «" + part + "» درست نیست. نمونه: int 1 100");
    const lo = +m[2], hi = +m[3]; if (hi < lo) throw new Error("در «" + part + "» حد بالا از حد پایین کوچک‌تر است.");
    if (Math.abs(lo) > 1e9 || Math.abs(hi) > 1e9) throw new Error("بازه‌ها باید داخل ±۱۰^۹ باشند.");
    const rep = m[4] ? Math.min(+m[4], 100) : 1;
    for (let i = 0; i < rep; i++) out.push({ t: m[1].toLowerCase(), lo, hi });
  }
  if (!out.length) throw new Error("قالب ورودی خالی است.");
  if (out.length > 150) throw new Error("حداکثر ۱۵۰ ورودی در هر آزمون.");
  return out;
}
function genRandomInputs(items, rnd) {
  return items.map(it => it.t === "int" ? String(Math.floor(it.lo) + Math.floor(rnd() * (Math.floor(it.hi) - Math.ceil(it.lo) + 1))) : String(Math.round((it.lo + rnd() * (it.hi - it.lo)) * 100) / 100));
}
function openRandomTests() {
  openModal("ساخت آزمون تصادفی", `<p class="hint" style="line-height:1.9">برای هر آزمون، ورودی‌ها از بازه‌های زیر انتخاب می‌شوند و خروجی مورد انتظار با <b>برنامه‌ی فعلی‌ات</b> ساخته می‌شود؛ پس اول مطمئن شو حلت درست است. آزمون‌ها «پنهان» ثبت می‌شوند (برای تمرین دیگران، ورودی‌شان نمایش داده نمی‌شود). با همان «seed» همیشه همان آزمون‌ها ساخته می‌شود.</p>
    <div class="form-row"><label>قالب ورودی‌ها (جداشده با ؛ ) — مثل <span dir="ltr">int 1 100; int 1 100</span> یا <span dir="ltr">int 1 50 x5</span> (پنج بار)</label><input id="rn-spec" dir="ltr" class="fa" value="int 1 100" autocomplete="off" spellcheck="false"></div>
    <div class="form-row"><label>تعداد آزمون</label><input id="rn-n" type="number" min="1" max="50" value="5" dir="ltr" style="max-width:120px"></div>
    <div class="form-row"><label>seed</label><input id="rn-seed" type="number" value="${(Date.now() % 100000) | 0}" dir="ltr" style="max-width:160px"></div>
    <p class="hint">ورودی‌هایی که تعدادشان به عددِ اول بستگی دارد (مثل «n و بعد n عدد») را دستی بساز.</p>`,
    [{ label: "بساز", primary: true, fn: () => {
      if (validateAll().some(e => e.level === "error")) return toast("اول خطاهای برنامه را برطرف کن.", "err");
      let items; try { items = parseRandSpec($("#rn-spec").value); } catch (e) { return toast(e.message, "err"); }
      const n = Math.min(50, Math.max(1, Math.floor(+$("#rn-n").value) || 1)), rnd = rng32(Math.floor(+$("#rn-seed").value) || 1), T = S.tests;
      let ok = 0, bad = 0;
      for (let i = 0; i < n && T.cases.length < TEST_MAX.cases; i++) {
        const c = { name: "تصادفی " + faNum(T.cases.length + 1), inputs: genRandomInputs(items, rnd), hidden: true };
        if (fillCase(c)) { addCase(c); ok++; } else bad++;
        if (bad) break;
      }
      closeModal(); renderTests(); testsSave();
      toast(ok + " آزمون ساخته شد" + (bad ? "؛ ساخت متوقف شد چون برنامه روی یکی از ورودی‌ها خطا داد" : "") + ".", bad ? "err" : "ok");
    } }, { label: "بستن", fn: closeModal }]);
}
function niceCeil(x) { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 1)); return Math.ceil(x / p) * p; }
function validateProblem() {
  const T = S.tests;
  if (!T.cases.length) return toast("اول چند آزمون اضافه کن.", "err");
  if (validateAll().some(e => e.level === "error")) return toast("اول خطاهای برنامه را برطرف کن.", "err");
  const prog = freshProg(), TT = { ...T, limit: TEST_MAX.limit };
  let pass = 0, maxS = 0; const bad = [];
  T.cases.forEach((c, i) => { const r = judgeCase(prog, c, TT); if (r.status === "ok") { pass++; maxS = Math.max(maxS, r.steps || 0); } else bad.push((c.name || "آزمون " + faNum(i + 1)) + " (" + TEST_ST[r.status] + ")"); });
  const sug = Math.max(1000, niceCeil(maxS * 3));
  openModal("اعتبارسنجی سؤال", `<p style="line-height:2">${faNum(pass)} از ${faNum(T.cases.length)} آزمون با حل تو قبول شد.${bad.length ? `<br><span style="color:var(--bad,#c33)">قبول‌نشده: ${esc(bad.slice(0, 6).join("، "))}${bad.length > 6 ? " …" : ""}</span><br>تا حل خودت همه‌ی آزمون‌ها را رد نکند، سؤال آماده‌ی اشتراک نیست.` : ""}</p>
    <p style="line-height:2">بیشترین گامِ مصرف‌شده: <b>${faNum(maxS)}</b>. سقف گام پیشنهادی (حدود ۳ برابر): <b>${faNum(sug)}</b>${T.limit ? ` — سقف فعلی: ${faNum(T.limit)}` : ""}.</p>`,
    [{ label: "اعمال سقف پیشنهادی", primary: true, fn: () => { T.limit = sug; closeModal(); renderTests(); testsSave(); toast("سقف گام روی " + faNum(sug) + " گذاشته شد.", "ok"); } }, { label: "بستن", fn: closeModal }]);
}

