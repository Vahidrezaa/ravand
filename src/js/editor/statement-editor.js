/* ---------- statement editor ---------- */
// گروه‌ها به ترتیب: مقایسه، حساب، منطق، جفت‌ها (مکان‌نما بین‌شان می‌ماند)
const QUICK = ["=", "==", "!=", "<", ">", "<=", ">=", "+", "-", "*", "/", "%", "^", "&&", "||", "!", "()", "[]", "⌊⌋", '""'];
const QUICK_PAIRS = ["()", "[]", "⌊⌋", '""'];
// dir=ltr لازم است: در متنِ راست‌به‌چپ «<» و «>» آینه می‌شوند و دکمه چیزی غیر از نوشته‌اش درج می‌کند
const quickKeysHtml = () => `<div class="quick-keys" dir="ltr">${QUICK.map(k => `<button type="button" data-qk="${attr(k)}">${esc(k)}</button>`).join("")}</div>`;
function wireQuickKeys(field) {
  $$("#modal-body [data-qk]").forEach(b => {
    b.onpointerdown = e => e.preventDefault();
    b.onclick = () => {
      const f = field(), k = b.dataset.qk, s = f.selectionStart, e = f.selectionEnd, pair = QUICK_PAIRS.includes(k);
      const text = pair ? k[0] + f.value.slice(s, e) + k[1] : k; // متنِ انتخاب‌شده داخلِ جفت می‌رود
      f.value = f.value.slice(0, s) + text + f.value.slice(e); f.focus();
      f.selectionStart = f.selectionEnd = !pair ? s + k.length : s === e ? s + 1 : s + text.length;
      f.dispatchEvent(new Event("input"));
    };
  });
}
/* بستن خودکار ( [ ⌊ " و پرش از روی بستنده هنگام تایپ */
function attachPairs(f) {
  f.addEventListener("beforeinput", ev => {
    const PAIR = { "(": ")", "[": "]", "⌊": "⌋", '"': '"' }, v = f.value, s0 = f.selectionStart, s1 = f.selectionEnd;
    const put = (text, caret) => { ev.preventDefault(); f.value = v.slice(0, s0) + text + v.slice(s1); f.selectionStart = f.selectionEnd = caret; f.dispatchEvent(new Event("input")); };
    if (ev.inputType === "insertText" && ev.data && ev.data.length === 1) {
      const ch = ev.data, next = v[s1];
      if (s0 === s1 && (ch === ")" || ch === "]" || ch === "⌋" || ch === '"') && next === ch) { ev.preventDefault(); f.selectionStart = f.selectionEnd = s0 + 1; return; }
      if (ch in PAIR) {
        if (ch === '"') { const line = v.slice(0, s0).split("\n").pop(); if ((line.match(/"/g) || []).length % 2 || /\w$/.test(line)) return; }
        if (s0 !== s1) return put(ch + v.slice(s0, s1) + PAIR[ch], s1 + 2);
        if (next && /[\w"(\[⌊]/.test(next)) return;
        return put(ch + PAIR[ch], s0 + 1);
      }
    } else if (ev.inputType === "deleteContentBackward" && s0 === s1 && s0 > 0 && PAIR[v[s0 - 1]] && v[s0] === PAIR[v[s0 - 1]]) {
      ev.preventDefault(); f.value = v.slice(0, s0 - 1) + v.slice(s0 + 1); f.selectionStart = f.selectionEnd = s0 - 1; f.dispatchEvent(new Event("input"));
    }
  });
}
/* ---------- پیشنهاد خودکار (فقط در ویرایشگر) ---------- */
function acCandidates(mode) {
  const out = [];
  if (mode === "decl") return [["int", "نوع صحیح", "int "], ["real", "نوع اعشاری", "real "]];
  const def = flowDef(S.flow), seen = new Set();
  const add = (label, tag, ins) => { if (!seen.has(label)) { seen.add(label); out.push([label, tag, ins]); } };
  if (def) {
    (def.params || []).forEach(p => add(p.name, p.isArr ? "پارامتر (آرایه)" : "پارامتر", p.name));
    walkStmts(def.body, s => { if (s.k === "decl") s.vars.forEach(v => add(v.name, v.arrLen != null ? v.type + " (آرایه)" : v.type, v.name)); });
  }
  if (mode === "vars") return out;
  // امضا چپ‌به‌راست نشان داده می‌شود (عضو چهارم)
  S.prog.funcs.forEach(f => { if (!seen.has(f.name)) { seen.add(f.name); out.push([f.name, funcHeader(f).slice(f.name.length) + (f.ret === "void" ? "" : " → " + retText(f)), f.name + "(", "fn"]); } });
  [["sqrt", "ریشه‌ی دوم"], ["abs", "قدر مطلق"], ["ceil", "سقف"], ["round", "گرد کردن"], ["min", "کمینه"], ["max", "بیشینه"]].forEach(([n, t]) => { if (!S.prog.funcs.some(f => f.name === n)) add(n, "تابع آماده: " + t, n + "("); });
  return out;
}
function attachAutocomplete(fields, mode) {
  if (!fields.length || mode === "none") return;
  const box = document.createElement("div"); box.className = "ac-list"; box.setAttribute("role", "listbox");
  const anchor = $("#modal-body .quick-keys"); if (!anchor) return;
  anchor.parentNode.insertBefore(box, anchor);
  // در فراخوانی، بدون تایپ هم فهرست می‌آید (idle): نام تابع‌ها، و داخل پرانتز متغیرها
  let cur = null, items = [], hi = -1, idle = false;
  const lineAround = f => {
    const s = f.selectionStart, e = f.selectionEnd, v = f.value;
    const from = v.lastIndexOf("\n", s - 1) + 1, nl = v.indexOf("\n", e), to = nl < 0 ? v.length : nl;
    return { s, e, before: s ? v.slice(from, s) : "", after: v.slice(e, to), to };
  };
  const depthOf = text => { const t = text.replace(/"[^"]*"/g, ""); return (t.split("(").length - 1) - (t.split(")").length - 1); };
  const wordAt = f => {
    const pos = f.selectionStart, before = f.value.slice(0, pos), line = before.slice(before.lastIndexOf("\n") + 1);
    if ((line.match(/"/g) || []).length % 2) return null; // داخل رشته
    const m = /[A-Za-z_]\w*$/.exec(line);
    if (!m) return null;
    if (mode === "decl" && !/^\s*(decl\s+)?[A-Za-z_]*$/.test(line)) return null; // نوع فقط ابتدای سطر
    return { w: m[0], start: pos - m[0].length, pos };
  };
  const paint = () => {
    box.innerHTML = "";
    items.forEach((it, i) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "ac-chip" + (i === hi ? " on" : "");
      b.innerHTML = `<b dir="ltr">${esc(it[0])}</b><small${it[3] ? ' dir="ltr"' : ""}>${esc(it[1])}</small>`;
      b.onpointerdown = e => e.preventDefault();
      b.onclick = () => accept(it);
      box.appendChild(b);
    });
    box.classList.toggle("open", items.length > 0);
    box.classList.toggle("fns", items.length > 0 && items.every(it => it[3]));
  };
  const update = () => {
    if (!cur) return;
    const w = wordAt(cur);
    idle = !w && mode === "call";
    if (idle) {
      const all = acCandidates(mode), inside = depthOf(lineAround(cur).before) > 0;
      const fns = new Set(S.prog.funcs.map(f => f.name));
      items = all.filter(c => inside ? !c[2].endsWith("(") : fns.has(c[0])); hi = -1; return paint();
    }
    if (!w) { items = []; hi = -1; return paint(); }
    const lw = w.w.toLowerCase(), all = acCandidates(mode);
    items = [...all.filter(c => c[0].toLowerCase().startsWith(lw) && c[0] !== w.w), ...all.filter(c => !c[0].toLowerCase().startsWith(lw) && c[0].toLowerCase().includes(lw) && lw.length > 1)].slice(0, 6);
    hi = -1; paint();
  };
  const accept = it => {
    const w = wordAt(cur);
    if (!w) return idle && insert(it);
    const fn = it[2].endsWith("(") && cur.value[w.pos] !== "("; // تابع: پرانتز بسته و مکان‌نما داخلش
    cur.value = cur.value.slice(0, w.start) + it[2] + (fn ? ")" : "") + cur.value.slice(w.pos);
    cur.selectionStart = cur.selectionEnd = w.start + it[2].length; cur.focus(); update();
  };
  /* انتخاب از فهرست بدون تایپ: جای متنِ انتخاب‌شده؛ روی سطرِ پُر، در سطرِ تازه */
  const insert = it => {
    const f = cur, L = lineAround(f), isFn = it[2].endsWith("(");
    let from = L.s, to = L.e, pre = "", text = it[2], post = "";
    if (isFn) {
      post = f.value[to] === "(" ? "" : ")";
      if (from === to && depthOf(L.before) <= 0 && (L.before + L.after).trim()) {
        if (/=\s*$/.test(L.before) && !L.after.trim()) pre = /\s$/.test(L.before) ? "" : " ";
        else { from = to = L.to; pre = "\n"; post = ")"; }
      }
    }
    f.value = f.value.slice(0, from) + pre + text + post + f.value.slice(to);
    f.selectionStart = f.selectionEnd = from + pre.length + text.length; f.focus();
    f.dispatchEvent(new Event("input"));
  };
  fields.forEach(f => {
    f.addEventListener("focus", () => { cur = f; update(); });
    f.addEventListener("input", () => { cur = f; update(); });
    f.addEventListener("click", () => { cur = f; update(); });
    f.addEventListener("keydown", e => {
      if (!items.length || (idle && hi < 0)) return; // فهرستِ بدون‌تایپ کلیدهای متن را نمی‌گیرد
      if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); accept(items[hi < 0 ? 0 : hi]); }
      else if (e.key === "ArrowDown") { e.preventDefault(); hi = (hi + 1) % items.length; paint(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); hi = (hi - 1 + items.length) % items.length; paint(); }
      else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); e.stopPropagation(); accept(items[hi]); }
      else if (e.key === "Escape") { items = []; hi = -1; paint(); e.stopPropagation(); }
    }, true);
    attachPairs(f);
    f.addEventListener("keyup", e => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) update(); });
  });
  cur = fields[0]; update();
}
function editStmt(st, onSave) {
  if (!st || st.k === "newline" || isJump(st)) return;
  const row = (id, label, val, fa) => `<div class="form-row"><label>${label}</label><input id="${id}" ${fa ? 'class="fa"' : ""} value="${attr(val)}" spellcheck="false" autocomplete="off" autocapitalize="off"></div>`;
  // فرم‌های چندسطری: هر سطرِ تکست‌اریا یک دستور است (؛ هم به‌عنوان جداکننده پذیرفته می‌شود)
  const trow = (id, label, val, fa) => `<div class="form-row"><label>${label}</label><textarea id="${id}" ${fa ? 'class="fa"' : ""} rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" style="width:100%;min-height:2.4em;resize:vertical;box-sizing:border-box">${esc(val)}</textarea></div>`;
  let html = "";
  const userFns = () => new Set(S.prog.funcs.map(f => f.name));
  const rowHasCall = r => r.k === "callstmt" || (r.k === "assign" && hasUserCall(r.expr, userFns()));
  const isMulti = st.k === "multi";
  const kind = isMulti ? st.sub : st.k; // فرم بر اساس خانواده‌ی شکل انتخاب می‌شود
  const callLike = isMulti ? (kind === "assign" && st.body.some(rowHasCall)) : (kind === "callstmt" || (kind === "assign" && hasUserCall(st.expr, userFns()))); // انتسابِ دارای فراخوانی تابع کاربر هم شکل فراخوانی است (مثل رسم آزاد و سند)
  const rowVal = r => r.k === "decl" ? r.text : r.k === "input" || r.k === "output" ? r.args.join(", ") : r.k === "assign" ? r.expr.text : r.call.text;
  const initVal = isMulti ? st.body.map(rowVal).join("\n") : null; // ویرایشِ شکل چنددستوری: سطرها جدا می‌شوند
  // برچسبِ کوتاه + یک نمونه‌ی کد در <bdi> (تا فارسی و کد قاطی نشوند)؛ توضیحِ کامل در README است
  const eg = code => ` <span class="eg">مثل <code dir="ltr">${esc(code)}</code></span>`;
  if (kind === "decl") html = trow("f-a", "تعریف متغیر؛ هر سطر یکی" + eg("int i, A[10]"), initVal !== null ? initVal : st.text);
  if (kind === "input") html = trow("f-a", "ورودی" + eg("n, A[i]"), initVal !== null ? initVal : st.args.join(", "));
  if (kind === "output") html = trow("f-a", "خروجی" + eg('"x =", x'), initVal !== null ? initVal : st.args.join(", "));
  if (kind === "assign" && !callLike) html = trow("f-a", "انتساب؛ هر سطر یکی" + eg("s = s + a^2"), initVal !== null ? initVal : st.expr.text);
  if (callLike) html = trow("f-a", "فراخوانی تابع" + eg("c = f(a)"), initVal !== null ? initVal : (st.k === "callstmt" ? st.call.text : st.expr.text)) + (S.prog.funcs.length ? "" : `<div class="hint">هنوز تابعی نساخته‌ای؛ با «+ زیرفلوچارت» بساز.</div>`);
  if (st.k === "return") html = row("f-a", "مقدار بازگشتی (برای void خالی)" + (flowDef(S.flow) && flowDef(S.flow).retArr ? eg("A") : ""), st.value ? st.value.text : "");
  if (st.k === "conceptual") html = row("f-a", "متن دستور", st.text, true);
  if (st.k === "if" || st.k === "while") html = row("f-a", 'شرط (برای حالت مفهومی داخل " " بنویس)', st.cond.k === "concept" ? '"' + st.cond.text + '"' : st.cond.e.text);
  if (st.k === "for") html = row("f-a", "مقداردهی اولیه", st.init.text) + row("f-b", "شرط", st.cond.text) + row("f-c", "بروزرسانی", st.step.text);
  html += quickKeysHtml() + `<div class="f-err" id="f-err" hidden></div>`;
  const parseOne = line => parseProgram("main {\n" + line + "\n}").main.body[0];
  const apply = () => {
    try {
      const v = id => ($("#" + id).value || "").trim();
      const a = v("f-a");
      // سطرهای شکل چنددستوری: با Enter یا ؛ جدا می‌شوند (سمی‌کلونِ خارج از رشته/پرانتز)
      const rowsOf = src => src.split("\n").flatMap(l => splitTopLevel(l, ";")).map(x => x.trim()).filter(Boolean);
      let n;
      if (kind === "decl") {
        const lines = rowsOf(a), parseRow = L => parseOne("decl " + L.replace(/^decl\s+/, ""));
        n = lines.length > 1 ? { k: "multi", sub: "decl", body: lines.map(parseRow), expr: undefined, call: undefined } : parseRow(lines[0] || a);
      }
      if (kind === "input") {
        const lines = rowsOf(a), parseRow = L => { L.split(",").forEach(x => inputTarget(x.trim())); return parseOne(`input(${L})`); };
        n = lines.length > 1 ? { k: "multi", sub: "input", body: lines.map(parseRow), expr: undefined, call: undefined } : parseRow(lines[0] || a);
      }
      if (kind === "output") {
        const lines = rowsOf(a), parseRow = L => { const s = parseOne(`output(${L})`); s.args.forEach(x => { if (!/^"[^"]*"$/.test(x)) parseExpr(x); }); return s; };
        n = lines.length > 1 ? { k: "multi", sub: "output", body: lines.map(parseRow), expr: undefined, call: undefined } : parseRow(lines[0] || a);
      }
      if (kind === "assign" && !callLike) {
        const lines = rowsOf(a);
        const parseRow = L => { const e = parseExpr(L); if (e.k === "assign") return { k: "assign", expr: e }; if (e.k === "call") return { k: "callstmt", call: e }; throw new Error("هر سطر باید انتساب (مثل a = 1) یا فراخوانی (مثل f(a)) باشد."); };
        if (lines.length > 1) n = { k: "multi", sub: "assign", body: lines.map(parseRow), expr: undefined, call: undefined };
        else { const e = parseExpr(lines[0] || a); if (e.k !== "assign") throw new Error("این دستور باید انتساب باشد."); n = { k: "assign", expr: e }; }
      }
      if (callLike) {
        const lines = rowsOf(a);
        const parseRow = L => { const e = parseExpr(L); if (e.k === "call") return { k: "callstmt", call: e }; if (e.k === "assign") return { k: "assign", expr: e }; throw new Error("مثل f(a, b) بنویسید؛ برای گرفتن خروجی تابع: c = f(a, b)."); };
        if (lines.length > 1) {
          const body = lines.map(parseRow);
          if (!body.some(rowHasCall)) throw new Error("در شکل فراخوانی، حداقل یک سطر باید تابعِ کاربر را صدا بزند: c = f(a, b).");
          n = { k: "multi", sub: "assign", body, expr: undefined, call: undefined };
        } else {
          const e = parseExpr(lines[0] || a);
          if (e.k === "call") n = { k: "callstmt", call: e, expr: undefined };
          else if (e.k === "assign" && hasUserCall(e, userFns())) n = { k: "assign", expr: e, call: undefined };
          else throw new Error("مثل f(a, b) بنویسید؛ برای گرفتن خروجی تابع: c = f(a, b).");
        }
      }
      if (st.k === "return") n = { k: "return", value: a ? parseExpr(a) : null };
      if (st.k === "conceptual") { if (!a) throw new Error("متن خالی است."); n = { k: "conceptual", text: a.replace(/"/g, "«") }; }
      if (st.k === "if" || st.k === "while") n = { cond: parseCondOrConcept(a, 0) };
      if (st.k === "for") n = (({ init, cond, step }) => ({ init, cond, step }))(parseOne(`for (${a}; ${v("f-b")}; ${v("f-c")}) {\n}`));
      // در قرارداد سخت‌گیر، همان‌جا در فرم رد می‌شود
      if (CONV.rules.syntax === "error" && [n, ...(n.body && n.sub ? n.body : [])].some(x => usesInc(st.k === "for" ? { ...x, k: "for" } : x))) throw new Error(incMsg());
      closeModal();
      mutate(() => {
        // جایگزینی کامل شکل (وقتی نوع/ساختار عوض می‌شود): بقایای ساختار قبلی (مثل body/sub شکل چندسطری) نباید بماند
        if (n.k) for (const key of ["sub", "body", "vars", "args", "expr", "call", "value", "text", "cond", "init", "step", "then", "else", "target", "op"]) if (!(key in n)) delete st[key];
        Object.assign(st, n); if (onSave) onSave(); else S.sel = st; }, (onSave ? "افزودن «" : "ویرایش «") + ((st.post ? nameOf(st) : NAMES[callLike ? "callstmt" : kind]) || "شکل") + "»");
    } catch (e) {
      // خطای درون‌فرمی: پیام دقیق زیر فیلد + کادر قرمز + مکان‌نما نزدیک محل خطا (به‌جای توست کلی که محل خطا را نشان نمی‌داد)
      const f = last || $("#modal-body input, #modal-body textarea");
      const box = $("#f-err");
      if (f) {
        f.classList.add("bad"); f.focus();
        if (e instanceof ParseError && typeof e.pos === "number") {
          // pos گاهی نسبت به خودِ عبارت است (parseExpr — دقیق) و گاهی نسبت به «main {\n» + قالب فرم (parseOne — تقریبی)؛ کاندیدِ درون محدوده انتخاب می‌شود
          const len = f.value.length, cands = [e.pos, e.pos - 7].filter(x => x >= 0 && x <= len);
          const p = cands.length ? cands[0] : len;
          try { f.setSelectionRange(p, p); } catch (er) {}
        }
      }
      if (box) { box.hidden = false; box.textContent = e.message || "عبارت نامعتبر است."; }
      else toast(e.message, "err");
    }
  };
  openModal((onSave ? "دستور جدید: " : "ویرایش ") + (st.post ? nameOf(st) : NAMES[callLike ? "callstmt" : kind]), html, [{ label: "ذخیره", primary: true, fn: apply }, { label: "انصراف", fn: closeModal }]);
  let last = $("#modal-body input, #modal-body textarea");
  $$("#modal-body input, #modal-body textarea").forEach(i => {
    i.onfocus = () => last = i;
    i.addEventListener("input", () => { i.classList.remove("bad"); const b = $("#f-err"); if (b) { b.hidden = true; b.textContent = ""; } }); // پاک‌شدن خطا با شروع تایپ
  });
  wireQuickKeys(() => last);
  if (last) { last.focus(); last.select(); }
  if (!(st.k === "conceptual")) attachAutocomplete($$("#modal-body input, #modal-body textarea"), kind === "decl" ? "decl" : kind === "input" ? "vars" : callLike ? "call" : "all");
}

/* ---------- subflows ---------- */
function renderTabs() {
  const tabs = $("#flow-tabs"); tabs.innerHTML = "";
  for (const f of [null, ...S.prog.funcs]) {
    const name = f ? f.name : "main", b = document.createElement("button");
    b.className = "ftab" + (f ? " fn" : "") + (S.flow === name ? " active" : "");
    b.innerHTML = `<span dir="ltr">${esc(f ? retText(f) + " " + funcHeader(f) : "main")}</span>` + (f && S.flow === name ? `<span class="x" role="button" aria-label="ویرایش تابع" data-a="edit" title="ویرایش تابع">${ic("pencil")}</span>` + moreDots("گزینه‌های تابع") : "");
    b.onclick = ev => {
      if (ev.target.closest('[data-a="edit"]')) return funcDialog(f);
      if (ev.target.closest('[data-a="menu"]')) return;
      S.flow = name; S.sel = null; refresh(); fitToScreen();
    };
    tabs.appendChild(b);
    bindItem(b, { menu: () => funcMenu(f), drag: f && { box: tabs, selector: ".ftab.fn", drop: moveFunc } });
    bindDots(b, () => funcMenu(f));
  }
  const add = document.createElement("button");
  add.className = "btn sm ftab-add"; add.textContent = "+ زیرفلوچارت (تابع)"; add.onclick = () => funcDialog(null);
  tabs.appendChild(add);
  const clip = funcClip();
  if (clip) {
    const pb = document.createElement("button");
    pb.className = "btn sm ftab-add ftab-paste"; pb.innerHTML = ic("paste") + " چسباندن <bdi>" + esc(clip.name) + "</bdi>"; pb.title = "چسباندن تابعِ کپی‌شده"; pb.onclick = () => pasteFunc();
    tabs.appendChild(pb);
  }
}
function funcDialog(f) {
  const params = f ? f.params.map(paramText).join(", ") : "";
  openModal(f ? "ویرایش تابع" : "زیرفلوچارت جدید", `
    <div class="form-row"><label>نام تابع</label><input id="fn-name" value="${attr(f ? f.name : "")}" placeholder="MyPower" spellcheck="false" autocapitalize="off"></div>
    <div class="form-grid"><div class="form-row"><label>نوع خروجی</label><select id="fn-ret">${["void", "int", "real", "int[]", "real[]"].map(r => `<option value="${r}" ${f && (f.retArr ? f.ret + "[]" : f.ret) === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
    <div class="form-row"><label>پارامترها</label><input id="fn-params" value="${attr(params)}" placeholder="int a, int A[100], int N" spellcheck="false" autocapitalize="off">
      <div class="hint">آرایه با طول ثابت: <code dir="ltr">real A[100]</code></div></div></div>`,
    [{ label: f ? "ذخیره" : "افزودن", primary: true, fn: () => {
      try {
        const name = $("#fn-name").value.trim(), retSel = $("#fn-ret").value;
        const retArr = /\[\]$/.test(retSel), ret = retSel.replace(/\[\]$/, "");
        { const why = nameProblem(name); if (why) throw new Error("نام تابع: " + why); }
        if (S.prog.funcs.some(x => x !== f && x.name === name)) throw new Error("نام تکراری است.");
        const list = parseParamList($("#fn-params").value);
        closeModal();
        if (!f) mutate(() => {
          // تابعِ آرایه‌بازگردان با یک آرایه‌ی کوچک و return(A) شروع می‌شود تا از همان اول درست باشد
          const seed = retArr ? [{ k: "decl", vars: parseDecl(ret === "int" ? "int A[1]" : "real A[1]"), text: ret === "int" ? "int A[1]" : "real A[1]" }, { k: "return", value: parseExpr("A") }] : [{ k: "return", value: ret === "void" ? null : parseExpr("0") }];
          S.prog.funcs.push({ ret, retArr, name, params: list, body: seed }); S.flow = name; S.sel = null;
        }, "افزودن تابع " + name);
        else mutate(() => {
          const old = f.name; f.name = name; f.ret = ret; f.retArr = retArr; f.params = list;
          const last = f.body[f.body.length - 1];
          if (last && last.k === "return") { if (ret === "void") last.value = null; else if (!last.value) last.value = parseExpr(retArr ? "A" : "0"); }
          if (old !== name) { // rename calls (never inside strings)
            const text = serializeProgram(S.prog).replace(new RegExp(`"[^"\\n]*"|\\b${old}(?=\\s*\\()`, "g"), m => m[0] === '"' ? m : name);
            S.prog = parseProgram(text);
          }
          S.flow = name; S.sel = null;
        }, "ویرایش تابع " + f.name);
        fitToScreen();
      } catch (e) { toast(e.message, "err"); }
    } }, { label: "انصراف", fn: closeModal }]);
  $("#fn-name").focus();
}
function deleteFunc(name) {
  openModal("حذف تابع", `<p style="line-height:2">تابع «${esc(name)}» حذف شود؟ فراخوانی‌های آن نامعتبر می‌شوند.</p>`,
    [{ label: "حذف", primary: true, fn: () => { closeModal(); mutate(() => { S.prog.funcs = S.prog.funcs.filter(f => f.name !== name); S.flow = "main"; S.sel = null; }); fitToScreen(); } }, { label: "انصراف", fn: closeModal }]);
}

