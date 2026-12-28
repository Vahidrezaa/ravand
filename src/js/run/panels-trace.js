/* ---------- panels ---------- */
function renderConsole() {
  const el = $("#console"), note = $("#run-note");
  note.hidden = !R.slowWhy;
  note.textContent = R.slowWhy ? "⚠ این اجرا با مفسر انجام شد، نه کامپایلر، و خیلی کندتر است. دلیل: " + R.slowWhy + "." : "";
  if (S.practice && !S.practice.checked) el.textContent = "(در حالت تمرین پنهان است)";
  else el.innerHTML = R.lines.slice(-500).map(l => { const s = l.slice(-3000).join(" "); if (s.startsWith("✗ ")) return `<bdi dir="rtl">${esc(s)}</bdi>`;
    // هر خروجیِ فارسی جدا ایزوله می‌شود تا ترتیبِ خروجی‌ها روی یک سطر جابه‌جا نشود
    return l.slice(-3000).map(v => /[\u0590-\u08FF\uFB50-\uFEFF]/.test(v) ? `<bdi>${esc(v)}</bdi>` : esc(v)).join(" "); }).join("\n"); // پیام خطا فارسی است: راست‌به‌چپ
  el.scrollTop = el.scrollHeight;
}
function renderVars() {
  const list = $("#var-list"), fr = R.frame;
  const chain = []; for (let f = busy() ? fr : null; f; f = f.parent) chain.unshift(f);
  $("#callstack").innerHTML = chain.length ? chain.map((f, i) => `<div class="cs-frame${i === chain.length - 1 ? " top" : ""}">${i ? "↳ " : ""}${esc(f.fn)}()</div>`).join("") : `<div style="color:var(--muted);font-size:12px">—</div>`;
  if (!fr || (S.practice && !S.practice.checked)) { list.innerHTML = `<p class="trace-empty">${fr ? "در حالت تمرین پنهان است." : "برای دیدن مقدارها، برنامه را اجرا کن."}</p>`; return; }
  let html = "";
  for (const [name, v] of fr.vars) {
    const key = fr.id + ":" + name;
    if (v.cells) html += `<div class="arr-name">${esc(name)}[${v.cells.length}]</div><div class="arr-grid">${v.cells.slice(0, 200).map((c, i) => `<div class="arr-cell${R.changed === `${key}[${i}]` ? " changed" : ""}${c ? "" : " empty"}"><span class="idx">${i}</span>${c ? esc(fmtVal(c)) : "—"}</div>`).join("")}</div>`;
    else html += `<div class="var-row${R.changed === key ? " changed" : ""}"><span class="vn">${esc(name)}</span><span>=</span><span class="vv">${v.val ? esc(fmtVal(v.val)) : "?"}</span></div>`;
  }
  list.innerHTML = html;
}
function renderInputRows() {
  const host = $("#input-rows"); host.innerHTML = "";
  S.inputs.forEach((v, i) => {
    const row = document.createElement("div"); row.className = "input-row";
    row.innerHTML = `<span class="tag">${faNum(i + 1)}</span><input value="${attr(v)}" inputmode="decimal" aria-label="مقدار ورودی ${faNum(i + 1)}"><button class="btn sm" title="حذف" aria-label="حذف این ورودی">✕</button>`;
    row.querySelector("input").oninput = ev => { S.inputs[i] = ev.target.value.trim(); saveLocal(); autoSol(); };
    row.querySelector("button").onclick = () => { S.inputs.splice(i, 1); renderInputRows(); saveLocal(); autoSol(); };
    host.appendChild(row);
  });
}

/* ---------- trace ---------- */
function arrayNames(def) { // آرایه بودن از خودِ تعریف (نه از قابِ اجرا، که بسته به مفسر/کامپایلر و اجراشدنِ تعریف فرق می‌کرد)
  const set = new Set((def.params || []).filter(p => p.isArr).map(p => p.name));
  walkStmts(def.body, s => { if (s.k === "decl") s.vars.forEach(v => { if (v.arrLen != null) set.add(v.name); }); });
  return set;
}
/* مقدار برگشتیِ آرایه‌ای: خانه‌های مقدارگرفته (حداکثر ۱۲ خانه) + طول — در اجرای عادی خانه‌ها جعبه‌اند و در کامپایلری عددِ خام */
const fmtRetArr = (cells, real) => {
  const one = c => c == null ? "—" : fmtVal(typeof c === "object" ? c : { t: real ? "real" : "int", v: c });
  let used = cells.length; // خانه‌های خالیِ انتهای آرایه نشان داده نمی‌شوند
  while (used && cells[used - 1] == null) used--;
  const shown = Array.from(cells.slice(0, Math.min(used, 12)), one).join(" ") || "—"; // Array.from: خانه‌های خالیِ آرایه‌ی خامِ کامپایلر را هم از تابع می‌گذراند (map رد می‌کند)
  return (used > 12 ? shown + " …" : shown) + " [" + faNum(cells.length) + "]";
};
const retRow = fr => fr && fr.ret !== undefined ? { ret: fr.retArr ? fmtRetArr(fr.ret, fr.retReal) : fmtVal({ t: fr.retReal ? "real" : "int", v: fr.ret }), frameId: fr.id } : null; // ردیفِ پایانیِ جدولِ تابع
let TRACE_MODE = "course";
try { if (localStorage.getItem("fc.tracemode") === "detail") TRACE_MODE = "detail"; } catch (e) {}
/* جدول درسی: هر ردیف یک «دور» است؛ ستون‌ها: ورودی | محلی | (شرط) | خروجی */
const ARR_COLS = 12; let traceNotes = [];
function capCells(n, cells) { // آرایه‌ی بزرگ: صدها ستون جدول را قفل می‌کند؛ فقط چند خانه‌ی نخست ستون می‌گیرد
  if (cells.length <= ARR_COLS) return cells;
  traceNotes.push(`از آرایه‌ی «${n}» فقط ${faNum(ARR_COLS)} خانه‌ی نخست از ${faNum(cells.length)} خانه‌ی دست‌خورده در جدول آمده است.`);
  return cells.slice(0, ARR_COLS);
}
function courseTraceTables() {
  if (!R.rows.length && !(R.inits || []).length) return null;
  const showCond = $("#opt-condcol").checked, repeat = $("#opt-repeat").checked;
  let stepNo = 0, subtables = 0;
  function table(frame, fnName, root) {
    const def = flowDef(fnName);
    if (!def) return null;
    const rows = R.rows.map((r, i) => [r, i]).filter(([r]) => r.frame.id === frame.id), inits = (R.inits || []).filter(r => r.frame.id === frame.id);
    const inputs = new Set((def.params || []).map(p => p.name));
    walkStmts(def.body, s => { if (s.k === "input") s.args.forEach(a => inputs.add(a.replace(/\[.*/, "").trim())); });
    const declared = (def.params || []).map(p => p.name);
    walkStmts(def.body, s => { if (s.k === "decl") s.vars.forEach(v => declared.push(v.name)); });
    const arrays = arrayNames(def);
    const assigned = [...rows.filter(([r]) => r.kind === "assign").map(([r]) => r.name), ...inits.map(r => r.name)];
    const colsOf = n => {
      const cells = [...new Set(assigned.filter(a => a.startsWith(n + "[")))].sort((a, b) => parseInt(a.slice(n.length + 1)) - parseInt(b.slice(n.length + 1)));
      const isArr = cells.length || arrays.has(n);
      return isArr ? capCells(n, cells) : [n];
    };
    const inCols = [], locCols = [];
    for (const n of [...new Set(declared)]) (inputs.has(n) ? inCols : locCols).push(...colsOf(n));
    const cols = [...inCols, ...locCols];
    const groups = [];
    if (inCols.length) groups.push({ label: "متغیرهای ورودی", span: inCols.length });
    if (locCols.length) groups.push({ label: "متغیرهای محلی", span: locCols.length });
    if (showCond) groups.push({ label: "شرط", span: 1 });
    groups.push({ label: "خروجی صفحه‌نمایش", span: 1 });
    const head = ["گام", ...cols, ...(showCond ? ["شرط‌ها"] : []), "خروجی"];
    const out = [], last = {};
    let cur = null, gapShown = false;
    const fresh = () => ({ cells: {}, out: [], conds: [], calls: [], row: null, counterOnly: false });
    const flush = () => {
      if (!cur) return;
      const used = Object.keys(cur.cells).length || cur.out.length || cur.conds.length;
      if (used) {
        let text = "";
        cur.out.forEach(t => { if (t === "⏎") text += "\n"; else text += (text && !text.endsWith("\n") ? " " : "") + t; });
        text = text.replace(/\n+$/, "");
        const cells = cols.map(c => ({ v: c in cur.cells ? cur.cells[c] : repeat && c in last ? last[c] : "", fresh: c in cur.cells }));
        if (showCond) cells.push({ v: cur.conds.join("\n"), fresh: cur.conds.length > 0 });
        cells.push({ v: text, fresh: text !== "" });
        Object.assign(last, cur.cells);
        out.push({ n: ++stepNo, cells, row: cur.row });
      }
      for (const c of cur.calls) out.push(c);
      cur = null;
    };
    cur = fresh();
    for (const r of inits) cur.cells[r.name] = r.val;
    for (const [r, i] of rows) {
      if (!cur) cur = fresh();
      if (r.kind === "assign" && r.declInit) continue; // مقدار اولیه‌ی تعریف: از R.inits در ردیف نخست نشسته؛ ردیف جدا نسازد
      // مرزِ سر/دُم: یک ردیف «خلاصه شد» بین رخدادهای اول و آخر می‌نشیند
      if (R.omitted && !gapShown && i >= ROW_HEAD) { gapShown = true; flush(); out.push({ gap: true, root }); cur = fresh(); }
      if (!cur.row && r.kind !== "call") cur.row = r;
      /* مرز جدول کتاب: شرطِ درستِ حلقه = شروع دور تازه؛ شرط نادرست = بستن آخرین دور (خودش ردیفی نمی‌سازد) */
      if (r.kind === "cond" && r.stmt && (r.stmt.k === "while" || r.stmt.k === "for")) {
        const seeded = cur.row && cur.row.kind === "assign" && cur.row.stmt && cur.row.stmt.k === "for"; // ردیفی که همین حالا با شمارنده شروع شده
        if (r.result) { if (!seeded) { flush(); cur = fresh(); } }
        else { // شرطِ نادرست = خروج از حلقه: «F» به ردیفِ آخرین دور اضافه می‌شود (پیش‌تر ثبت نمی‌شد و ستون شرط همه‌جا T بود)
          const ft = `${r.cond} → F`;
          if (cur.counterOnly) {
            cur = fresh();
            const lastRow = [...out].reverse().find(x => x.cells);
            if (showCond && lastRow) { const cc = lastRow.cells[cols.length]; if (cc) { cc.v = cc.v ? cc.v + "\n" + ft : ft; cc.fresh = true; } }
          } else { cur.conds.push(ft); flush(); }
          continue;
        }
      } else if (r.kind === "assign" && r.stmt && r.stmt.k === "for") {
        /* شمارنده‌ی for: مقدارِ تازه در ردیفِ دورِ بعد می‌نشیند تا هر ردیف شمارنده‌ی خودِ دورش را نشان دهد (مثل جدول کتاب) */
        flush(); cur = fresh(); cur.row = r; cur.cells[r.name] = r.val; cur.counterOnly = true; continue;
      }
      if (r.kind === "assign") {
        if (r.name in cur.cells) { flush(); cur = fresh(); cur.row = r; }
        cur.counterOnly = false; cur.cells[r.name] = r.val;
      } else if (r.kind === "output") { cur.counterOnly = false; cur.out.push(r.text); }
      else if (r.kind === "cond") { cur.counterOnly = false; cur.conds.push(`${r.cond} → ${r.result ? "T" : "F"}`); }
      else if (r.kind === "call") { cur.counterOnly = false; const child = subtables < SUBTABLE_LIMIT ? (subtables++, table(r.child, r.child.fn, false)) : null; cur.calls.push({ call: r.child.fn, child, row: r }); }
    }
    flush();
    const rr = retRow(frame); if (rr) out.push(rr);
    return { title: fnName, head, groups, rows: out };
  }
  return table(R.rows.length ? R.rows[0].frame : R.inits[0].frame, "main", true);
}
function traceTables() {
  traceNotes = [];
  if (TRACE_MODE === "course") return courseTraceTables();
  if (!R.rows.length) return null;
  const showCond = $("#opt-condcol").checked, repeat = $("#opt-repeat").checked;
  let stepNo = 0, subtables = 0;
  function table(frame, fnName, root) {
    const frameId = frame.id;
    const rows = R.rows.map((r, i) => [r, i]).filter(([r]) => r.frame.id === frameId);
    const def = flowDef(fnName);
    if (!def) return null;
    const inputs = new Set((def.params || []).map(p => p.name));
    walkStmts(def.body, s => { if (s.k === "input") s.args.forEach(a => inputs.add(a.replace(/\[.*/, "").trim())); });
    const declared = [...(def.params || []).map(p => p.name)];
    walkStmts(def.body, s => { if (s.k === "decl") s.vars.forEach(v => declared.push(v.name)); });
    const cols = [], arrays = arrayNames(def);
    const ordered = [...declared.filter(n => inputs.has(n)), ...declared.filter(n => !inputs.has(n))];
    for (const n of ordered) {
      const cells = [...new Set(rows.filter(([r]) => r.kind === "assign" && r.name.startsWith(n + "[")).map(([r]) => r.name))].sort((a, b) => parseInt(a.slice(n.length + 1)) - parseInt(b.slice(n.length + 1)));
      const isArr = cells.length || arrays.has(n);
      cols.push(...(isArr ? capCells(n, cells) : [n]));
    }
    const head = ["گام", ...cols, ...(showCond ? ["شرط"] : []), "خروجی"], cur = {}, out = [];
    let gapShown = false;
    for (const [r, i] of rows) {
      if (r.kind === "cond" && !showCond) continue;
      // مرزِ سر/دُم: یک ردیف «خلاصه شد» بین رخدادهای اول و آخر می‌نشیند
      if (R.omitted && !gapShown && i >= ROW_HEAD) { gapShown = true; out.push({ gap: true, root }); }
      if (r.kind === "call") {
        const child = subtables < SUBTABLE_LIMIT ? (subtables++, table(r.child, r.child.fn, false)) : null;
        out.push({ call: r.child.fn, child, row: r, i });
        continue;
      }
      if (r.kind === "assign") cur[r.name] = r.val;
      const n = ++stepNo;
      const cells = cols.map(c => ({ v: r.kind === "assign" && r.name === c ? r.val : repeat && c in cur ? cur[c] : "", fresh: r.kind === "assign" && r.name === c }));
      if (showCond) cells.push({ v: r.kind === "cond" ? `${r.cond} → ${r.result ? "T" : "F"}` : "", fresh: r.kind === "cond" });
      cells.push({ v: r.kind === "output" ? r.text : "", fresh: r.kind === "output" });
      out.push({ n, cells, row: r, i });
    }
    const rr = retRow(frame); if (rr) out.push(rr);
    return { title: fnName, head, rows: out };
  }
  return table(R.rows[0].frame, "main", true);
}
let traceRowRefs = [];
const TRACE_WIN_HEAD = 100, TRACE_WIN_TAIL = 200; let TRACE_ALL = false;
let TRACE_BUDGET = 0, TRACE_SKIPPED = 0; const TRACE_CELLS = 5000; // سقفِ کلِ خانه‌های ساخته‌شده؛ جدول‌های تودرتوی زیاد صفحه را قفل می‌کردند
function traceHtml(t) {
  const practice = S.practice;
  let html = t.groups
    ? `<table class="trace course"><thead><tr><th rowspan="2">${esc(t.head[0])}</th>${t.groups.map(g => `<th class="grp" colspan="${g.span}">${esc(g.label)}</th>`).join("")}</tr><tr>${t.head.slice(1).map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>`
    : `<table class="trace"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>`;
  // جدول‌های بسیار بلند: فقط سرِ جدول و آخرین ردیف‌ها ساخته می‌شود (ساختن هزاران ردیف × ده‌ها ستون صفحه را قفل می‌کرد)
  let rowsList = t.rows;
  const plain = t.rows.reduce((n, r) => n + (r.gap || r.call || !r.cells ? 0 : 1), 0);
  let hidden = 0;
  const cap = Math.max(45, Math.floor(TRACE_CELLS / Math.max(1, t.head.length))), WH = Math.min(TRACE_WIN_HEAD, Math.floor(cap / 3)), WT = Math.min(TRACE_WIN_TAIL, cap - WH); // جدول پهن → ردیف کمتر
  if (!TRACE_ALL && plain > WH + WT) {
    let seen = 0, headEnd = -1, tailStart = -1;
    t.rows.forEach((r, i) => { if (!r.cells) return; seen++; if (seen === WH) headEnd = i; if (seen === plain - WT + 1) tailStart = i; });
    hidden = plain - WH - WT;
    rowsList = [...t.rows.slice(0, headEnd + 1), { windowGap: true }, ...t.rows.slice(tailStart)];
  }
  for (const r of rowsList) {
    if (r.windowGap) { html += `<tr class="gap more"><td colspan="${t.head.length}">… ${faNum(hidden)} ردیف میانی برای سبک ماندن صفحه نمایش داده نمی‌شود — <button type="button" class="trace-all link-btn">نمایش همه (ممکن است کند شود)</button></td></tr>`; continue; }
    if (r.gap) { html += `<tr class="gap"><td colspan="${t.head.length}">${r.root ? "… " + faNum(R.omitted) + " رخداد میانی خلاصه شد …" : "…"}</td></tr>`; continue; }
    if (r.ret !== undefined) {
      let v = practice ? "" : `<bdi dir="ltr">${esc(r.ret)}</bdi>`;
      if (practice) { const key = "ret:" + r.frameId, given = practice.answers[key] || "", state = !practice.checked ? "" : given.trim() === r.ret ? "good" : "bad"; v = `<input class="practice ${state}" data-key="${key}" data-exp="${attr(r.ret)}" value="${attr(given)}" autocomplete="off">`; }
      html += `<tr class="ret"><td colspan="${t.head.length}">↩ مقدار برگشتی (return): ${v}</td></tr>`; continue;
    }
    if (r.call) {
      if (r.child && r.child.rows.length && TRACE_BUDGET <= 0) { html += `<tr class="sub"><td colspan="${t.head.length}"><div class="trace-nested"><div class="trace-title">↳ ${esc(r.call)}() — برای سبک ماندن صفحه باز نشد</div></div></td></tr>`; TRACE_SKIPPED++; }
      else if (r.child && r.child.rows.length) html += `<tr class="sub"><td colspan="${t.head.length}"><div class="trace-nested"><div class="trace-title">↳ ${esc(r.call)}()</div>${traceHtml(r.child)}</div></td></tr>`;
      else html += `<tr class="sub"><td colspan="${t.head.length}"><div class="trace-nested"><div class="trace-title">↳ ${esc(r.call)}() — خلاصه شد</div></div></td></tr>`;
      continue;
    }
    TRACE_BUDGET -= t.head.length;
    html += `<tr data-k="${traceRowRefs.push(r.row) - 1}"><td class="step">${faNum(r.n)}</td>` + r.cells.map((c, i) => {
      if (practice && c.fresh) {
        const key = r.n + ":" + i, given = practice.answers[key] || "";
        const state = !practice.checked ? "" : given.trim() === String(c.v).trim() ? "good" : "bad";
        return `<td><input class="practice ${state}" data-key="${key}" data-exp="${attr(c.v)}" value="${attr(given)}" autocomplete="off"></td>`;
      }
      return `<td class="${c.fresh ? "fresh" : ""}">${practice ? "" : esc(c.v)}</td>`;
    }).join("") + "</tr>";
  }
  return html + "</tbody></table>";
}
let traceSig = "", runIdSeq = 0, lastAllRun = null; const runIds = new WeakMap();
function traceSignature() {
  if (!runIds.has(R)) runIds.set(R, ++runIdSeq);
  const o = id => { const e = document.getElementById(id); return e && e.checked ? 1 : 0; };
  return [runIds.get(R), R.rows.length, R.omitted, R.status, TRACE_MODE, TRACE_ALL, o("opt-condcol"), o("opt-repeat"), S.practice ? (S.practice.checked ? 2 : 1) : 0, R.rows.length ? S.prog.funcs.length : -1].join("|");
}
function renderTraceIfChanged() { if (traceSignature() !== traceSig) renderTrace(); } // refresh() عمومی: اگر ردیابی تغییری نکرده، دوباره نساز
function renderTrace() {
  traceSig = traceSignature(); if (lastAllRun !== R) { TRACE_ALL = false; lastAllRun = R; traceSig = traceSignature(); }
  const wrap = $("#trace-scroll"), t = traceTables();
  $("#btn-trace-practice").textContent = S.practice ? "خروج از تمرین" : "حالت تمرین";
  $("#btn-trace-check").style.display = S.practice && t ? "" : "none";
  if (!t) { wrap.innerHTML = `<div class="trace-empty">${S.practice ? "حالت تمرین روشن است؛ برنامه را اجرا کن و خانه‌ها را پر کن." : "هنوز گامی اجرا نشده است."}</div>`; return; }
  traceRowRefs = []; TRACE_BUDGET = TRACE_ALL ? Infinity : TRACE_CELLS; TRACE_SKIPPED = 0;
  wrap.innerHTML = (R.omitted ? `<div class="hint">${R.fastc ? `اجرای کامپایل‌شده: برنامه ${faNum(R.steps || 0)} گام داشت؛ برای سرعتِ اجرای سریع فقط ${faNum(ROW_HEAD)} رخداد نخست ضبط شد و ${faNum(R.omitted)} رخداد بعدی حذف شد.` : `اجرای برنامه ${faNum(R.steps || 0)} گام داشت؛ برای خوانایی جدول خلاصه شد: ${faNum(R.omitted)} رخداد میانی حذف شد و فقط ${faNum(ROW_HEAD)} رخداد اول و ${faNum(ROW_TAIL)} رخداد آخر نمایش داده می‌شود.`}</div>` : "") + (traceNotes.length ? `<div class="hint">${[...new Set(traceNotes)].map(esc).join("<br>")}</div>` : "") + traceHtml(t);
  if (TRACE_SKIPPED) wrap.insertAdjacentHTML("afterbegin", `<div class="hint">در این اجرا ${faNum(TRACE_SKIPPED)} فراخوانیِ تابع به‌خاطر سبک ماندن صفحه باز نشد؛ «نمایش همه» همه را می‌سازد.<button class="link-btn trace-all">نمایش همه</button></div>`);
  wrap.querySelectorAll("button.trace-all").forEach(b => b.onclick = ev => { ev.stopPropagation(); TRACE_ALL = true; traceSig = ""; toast("در حال ساختن همهٔ ردیف‌ها…"); setTimeout(() => { renderTrace(); }, 30); });
  wrap.querySelectorAll("input.practice").forEach(i => { i.onclick = e => e.stopPropagation(); i.oninput = () => { S.practice.answers[i.dataset.key] = i.value; i.classList.remove("good", "bad"); }; });
  wrap.querySelectorAll("tr[data-k]").forEach(tr => tr.onclick = ev => {
    ev.stopPropagation();
    const r = traceRowRefs[+tr.dataset.k];
    if (!r || !r.stmt) return;
    S.flow = flowOfStmt(r.stmt); S.sel = r.stmt; renderTabs(); renderCanvas(); renderActionBar(); centerOn(r.stmt);
  });
  if (!S.practice && !wrap.matches(":hover")) { const pane = wrap.closest(".pane"); pane.scrollTop = pane.scrollHeight; }
}
function checkPractice() {
  if (!S.practice) return;
  S.practice.checked = true; renderTrace(); renderConsole(); renderVars();
  const all = $$("#trace-scroll input.practice"), good = all.filter(i => i.classList.contains("good")).length, empty = all.filter(i => !i.value.trim()).length;
  toast(`درست: ${faNum(good)} · نادرست: ${faNum(all.length - good - empty)} · بی‌پاسخ: ${faNum(empty)}`, good === all.length ? "ok" : "err");
}
function togglePractice() {
  S.practice = S.practice ? null : { answers: {}, checked: false };
  renderTrace(); renderConsole(); renderVars();
}

