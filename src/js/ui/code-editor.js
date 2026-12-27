/* ---------- جعبه‌ی ورود متن با خط موج‌دار و پیشنهاد اصلاح ---------- */
const codeEditorHtml = placeholder => `<div class="ced" dir="ltr"><div class="ced-num" aria-hidden="true"><div></div></div><div class="ced-main"><div class="ced-marks" aria-hidden="true"><div></div></div><textarea id="txt-in" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" placeholder="${placeholder}"></textarea></div></div><div id="lint" aria-live="polite"></div>`;

function attachCodeEditor() {
  const ta = $("#txt-in"), marks = $(".ced-marks>div"), nums = $(".ced-num>div"), panel = $("#lint");
  let timer = 0, result = { diags: [] }, before = null;
  const h = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sync = () => { marks.style.transform = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`; nums.style.transform = `translateY(${-ta.scrollTop}px)`; };
  const draw = () => {
    const lines = ta.value.split("\n"), by = new Map();
    for (const d of result.diags) (by.get(d.line) || by.set(d.line, []).get(d.line)).push(d);
    marks.innerHTML = lines.map((l, i) => {
      let out = "", at = 0;
      for (const d of (by.get(i) || []).slice().sort((a, b) => a.from - b.from)) {
        const from = Math.max(at, Math.min(d.from, l.length)), to = Math.max(from, Math.min(d.to, l.length));
        if (from < at || (from === to && from < l.length)) continue;
        out += h(l.slice(at, from)) + `<span class="sq ${d.level === "error" ? "e" : "w"}">${h(l.slice(from, to)) || " "}</span>`;
        at = to;
      }
      return `<div>${out + h(l.slice(at)) || " "}</div>`;
    }).join("");
    nums.innerHTML = lines.map((l, i) => { const d = by.get(i); return `<div class="${d ? (d.some(x => x.level === "error") ? "e" : "w") : ""}">${i + 1}</div>`; }).join("");
    sync();
  };
  const goto = d => {
    const lines = ta.value.split("\n"), start = lines.slice(0, d.line).reduce((n, l) => n + l.length + 1, 0);
    ta.focus(); ta.setSelectionRange(start + d.from, start + Math.min(d.to, lines[d.line].length));
    ta.scrollTop = Math.max(0, d.line * parseFloat(getComputedStyle(ta).lineHeight) - ta.clientHeight / 3); sync();
  };
  const change = text => { before = ta.value; ta.value = text; run(); };
  const report = () => {
    const { diags, loadable, empty } = result, errs = diags.filter(d => d.level === "error").length, warns = diags.length - errs;
    const undoBtn = before !== null ? `<button type="button" class="btn sm" data-lint="undo">برگرداندن اصلاح</button>` : "";
    if (empty) { panel.innerHTML = undoBtn; return wire(); }
    const count = [errs ? faNum(errs) + " خطا" : "", warns ? faNum(warns) + " هشدار" : ""].filter(Boolean).join(" و ");
    const head = !diags.length ? `<span class="lint-ok">✓ مشکلی پیدا نشد؛ آماده‌ی بارگذاری.</span>`
      : loadable ? `<span>${count} — برنامه بارگذاری می‌شود، ولی این موارد را درست کن تا درست اجرا شود.</span>`
        : `<span class="lint-bad">${count} — تا درست نشوند فلوچارت ساخته نمی‌شود.</span>`;
    const fixable = diags.filter(d => d.fix).length;
    const rawLines = ta.value.split("\n");
    panel.innerHTML = `<div class="lint-head">${head}${fixable > 1 ? `<button type="button" class="btn sm" data-lint="all">اصلاح همه‌ی پیشنهادها</button>` : ""}${undoBtn}</div>` +
      diags.slice(0, 40).map((d, k) => {
        const f = d.fix;
        const sug = !f ? "" : f.del > 6 || f.ins.length > 8 ? "" : f.ins.length ? `<pre>${h(f.ins.map(x => x.trim()).join("\n"))}</pre>` : "";
        const label = !f ? "" : !f.ins.length ? "حذف این سطر" : f.del ? "اصلاح کن" : "اضافه کن";
        return `<div class="lint-item ${d.level === "error" ? "e" : "w"}"><button type="button" class="lint-go" data-go="${k}"><b>سطر ${faNum(d.line + 1)}</b><code dir="ltr">${h((rawLines[d.line] || "").trim())}</code></button><div class="lint-msg">${h(d.msg)}</div>${f ? `<div class="lint-fix">${sug}<button type="button" class="btn sm" data-fix="${k}">${label}</button></div>` : ""}</div>`;
      }).join("") + (diags.length > 40 ? `<div class="hint">و ${faNum(diags.length - 40)} مورد دیگر…</div>` : "");
    wire();
  };
  function wire() {
    panel.querySelectorAll("[data-go]").forEach(b => b.onclick = () => goto(result.diags[+b.dataset.go]));
    panel.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => change(lintApply(ta.value, [result.diags[+b.dataset.fix].fix])));
    const all = panel.querySelector('[data-lint="all"]'), un = panel.querySelector('[data-lint="undo"]');
    if (all) all.onclick = () => {
      let text = ta.value;
      for (let k = 0; k < 8; k++) { const fx = lintCode(text).diags.map(d => d.fix).filter(Boolean), first = fx.filter(f => !f.last); const next = lintApply(text, first.length ? first : fx); if (next === text) break; text = next; }
      change(text);
    };
    if (un) un.onclick = () => { ta.value = before; before = null; run(); };
  }
  function run() {
    clearTimeout(timer);
    const text = ta.value;
    if (/^\s*\{\s*("|$)/.test(importClean(text))) result = { diags: [], loadable: true, empty: true }; // JSONِ سؤال
    else try { result = lintCode(text); } catch (e) { result = { diags: [], loadable: false, empty: true }; }
    draw(); report();
    const box = $("#txt-err"); if (box) box.hidden = true;
  }
  ta.addEventListener("input", e => {
    clearTimeout(timer); before = null;
    if (e.inputType === "insertFromPaste") return run();
    result = { diags: [], loadable: false, empty: true }; draw(); // خط‌ها تا بررسیِ بعدی جابه‌جا نمانند
    timer = setTimeout(run, 350);
  });
  ta.addEventListener("scroll", sync);
  draw();
  return { run, first: () => { const d = result.diags.find(x => x.level === "error"); if (d) goto(d); }, lint: () => result };
}
