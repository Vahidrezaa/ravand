/* ---------- structure edits ---------- */
function findCtx(stmt, list) {
  list = list || flowDef(S.flow).body;
  const i = list.indexOf(stmt);
  if (i >= 0) return { list, index: i };
  for (const s of list) for (const sub of [s.then, s.else, s.body]) if (sub) { const r = findCtx(stmt, sub); if (r) return r; }
  return null;
}
function endIndex() { const b = flowDef(S.flow).body; return b.length && b[b.length - 1].k === "return" ? b.length - 1 : b.length; }
const msel = () => (S.multi && S.sel && S.multi.includes(S.sel) && S.multi.every(x => findCtx(x))) ? S.multi : (S.sel ? [S.sel] : []);
function selectRange(a, b) {
  const ca = findCtx(a), cb = findCtx(b);
  if (!ca || !cb) return;
  if (ca.list !== cb.list) {
    toast("برای انتخاب چند شکل، همه باید پشت‌سرِ هم و در یک سطح باشند.");
    S.sel = b; S.multi = null; S.anchor = b;
  } else {
    const lo = Math.min(ca.index, cb.index), hi = Math.max(ca.index, cb.index);
    const sl = ca.list.slice(lo, hi + 1).filter(x => !fixedReturn(x));
    S.multi = sl.length > 1 ? sl : null; S.sel = sl[sl.length - 1] || b;
    if (sl.length > 1) toast(faNum(sl.length) + " شکل انتخاب شد؛ می‌توانید کپی یا حذف کنید.");
  }
  renderCanvas(); renderActionBar();
}
function startRange() { S.rangeMode = true; toast("حالا شکلِ پایانِ محدوده را لمس کنید (در رایانه: Ctrl+کلیک)."); }
function slotAfterSelection() {
  const c = S.sel && findCtx(S.sel);
  if (c && !fixedReturn(S.sel)) return { list: c.list, index: c.index + 1 };
  return { list: flowDef(S.flow).body, index: endIndex() };
}
const NAMES = { if: "شرط", while: "حلقه while", for: "حلقه for", decl: "تعریف متغیر", input: "ورودی", output: "خروجی", newline: "سطر جدید", assign: "انتساب", callstmt: "فراخوانی", return: "بازگشت", conceptual: "دستور توصیفی", multi: "شکل چنددستوری", break: "break", continue: "continue" };
const nameOf = s => s.k === "while" && s.post ? "حلقه do-while" : NAMES[s.k];
const INSERT_ITEMS = [["decl", "تعریف متغیر", "int a, b"], ["input", "ورودی", "input(x)"], ["output", "خروجی", "output(x)"], ["newline", "سطر جدید", "newline"],
  ["assign", "انتساب / محاسبه", "c = a + b"], ["if", "شرط if / else", "a > b"], ["for", "حلقه for", "تکرار مشخص"], ["while", "حلقه while", "تکرار نامشخص"], ["dowhile", "حلقه do-while", "حداقل یک بار"], ["break", "خروج از حلقه", "break"], ["continue", "دور بعدی", "continue"], ["return", "return زودهنگام", "خروج از تابع"],
  ["call", "فراخوانی تابع", "f(a) یا c = f(a)"], ["do", "دستور توصیفی", "مفهومی"]];
const ICONS = {
  decl: `<rect x="4" y="2" width="26" height="16"/><path d="M4 6h26"/>`, input: `<polygon points="4,9 12,2 30,2 30,18 4,18"/>`,
  output: `<polygon points="9,3 32,3 25,17 2,17"/>`, newline: `<polygon points="9,3 32,3 25,17 2,17"/><path d="M22 7v4h-9l3-3m-3 3l3 3"/>`,
  assign: `<rect x="4" y="3" width="26" height="14"/>`, if: `<polygon points="17,2 33,10 17,18 1,10"/>`,
  for: `<rect x="2" y="2" width="18" height="16"/><path d="M2 10h18"/><polygon points="20,2 32,10 20,18"/>`,
  while: `<polygon points="2,3 25,3 33,10 25,17 2,17"/><path d="M6 3v14"/>`, dowhile: `<polygon points="17,7 31,13 17,19 3,13"/><path d="M3 13V2h13"/>`, call: `<rect x="3" y="3" width="28" height="14"/><path d="M7 3v14M27 3v14"/>`,
  do: `<rect x="4" y="3" width="26" height="14"/><path d="M9 8h16M9 12h10"/>` };
const ICONS_OLD = { // نمایش قدیمی حلقه: دایره‌ی ورودی + لوزی شرط (for: مقداردهی هم دارد)
  while: `<circle cx="17" cy="3.5" r="2.5"/><path d="M17 6v1"/><polygon points="17,7 31,13 17,19 3,13"/>`,
  for: `<rect x="1" y="1" width="12" height="6"/><path d="M13 4h4.5"/><circle cx="20" cy="4" r="2.5"/><path d="M20 6.5v.5"/><polygon points="20,7 32,13 20,19 8,13"/>` };
const insIcon = k => (CONV.icons && CONV.icons[k]) || (LOOP_STYLE === "old" && ICONS_OLD[k]) || ICONS[k];
function inLoop(list) {
  let found = false;
  const walk = (l, lp) => { if (l === list) found = found || lp; for (const x of l || []) { if (x.then) walk(x.then, lp); if (x.else) walk(x.else, lp); if ((x.k === "while" || x.k === "for") && x.body) walk(x.body, true); } };
  walk(flowDef(S.flow).body, false);
  return found;
}
const fixedReturn = s => s.k === "return" && flowDef(S.flow).body[flowDef(S.flow).body.length - 1] === s; // return پایانی
function openInsertMenu(slot) {
  openSheet("درج دستور", `<div class="insert-grid">${INSERT_ITEMS.filter(([k]) => k === "dowhile" ? CONV.rules.doWhile === "off" : k === "break" || k === "continue" ? jumpsOn() && inLoop(slot.list) : k === "return" ? jumpsOn() && S.flow !== "main" : true).map(([k, n, h]) => `<button class="insert-card" data-ins="${k}"><svg class="mini-shape" viewBox="0 0 34 20" fill="none" stroke="currentColor" stroke-width="1.4">${insIcon(k)}</svg><span>${n}</span><small>${h}</small></button>`).join("")}</div>`);
  if (S.clip && S.clip.length) {
    const g = $("#sheet .insert-grid"), b = document.createElement("button");
    b.className = "insert-card"; b.style.cssText = "grid-column:1/-1;height:46px;min-height:0;font-weight:700;color:var(--accent);border-color:var(--accent)"; b.dataset.paste = "1";
    b.innerHTML = ic("paste") + " چسباندن همین‌جا" + (S.clip.length > 1 ? " (" + faNum(S.clip.length) + " شکل)" : ""); g.insertBefore(b, g.firstChild);
    b.onclick = () => { closeSheet(); pasteAt(slot); };
  }
  $$("#sheet .insert-card[data-ins]").forEach(b => b.onclick = () => { closeSheet(); doInsert(b.dataset.ins, slot); });
}
function defaultStmt(kind) {
  const code = { decl: "decl int x", input: "input(x)", output: "output(x)", newline: "newline", assign: "x = 0", if: "if (x > 0) {\n}", for: "for (i = 1; i <= N; i = i + 1) {\n}", while: "while (x > 0) {\n}", dowhile: "do {\n} while (x > 0)", break: "break", continue: "continue", return: flowDef(S.flow).ret && flowDef(S.flow).ret !== "void" ? (flowDef(S.flow).retArr ? "return(A)" : "return(0)") : "return",
    call: "call " + ((S.prog.funcs[0] && S.prog.funcs[0].name) || "f") + "(" + (S.prog.funcs[0] ? S.prog.funcs[0].params.map(p => p.name).join(", ") : "") + ")", do: 'do "متن دستور"' }[kind];
  return parseProgram("main {\n" + code + "\n}").main.body[0];
}
function doInsert(kind, slot) {
  const st = defaultStmt(kind);
  if (kind === "newline" || isJump(st)) { mutate(() => { slot.list.splice(slot.index, 0, st); S.sel = st; }, "افزودن «" + NAMES[st.k] + "»"); return; }
  // a new statement is only added when its form is saved
  editStmt(st, () => {
    let { list, index } = slot;
    if ((st.k === "decl" || (st.k === "multi" && st.sub === "decl")) && CONV.rules.declFirst !== "off") {
      list = flowDef(S.flow).body; index = 0;
      while (list[index] && list[index].k === "decl") index++;
      if (slot.list !== list || slot.index !== index) toast("تعریف متغیر طبق قرارداد در ابتدای فلوچارت قرار گرفت.");
    }
    list.splice(index, 0, st); S.sel = st;
  });
}
function removeStmt(stmt, force) {
  if (!stmt || !findCtx(stmt)) return;
  if (fixedReturn(stmt)) { toast("return پایان زیرفلوچارت است و حذف نمی‌شود.", "err"); return; }
  let inner = 0; walkStmts([stmt], () => inner++);
  if (!force && inner > 1) {
    openModal("حذف ساختار", `<p style="line-height:2">حذف «${nameOf(stmt)}» کل ساختار و ${faNum(inner - 1)} دستور داخل آن را حذف می‌کند.</p>`,
      [{ label: "حذف کن", primary: true, fn: () => { closeModal(); removeStmt(stmt, true); } }, { label: "انصراف", fn: closeModal }]);
    return;
  }
  mutate(() => { const c = findCtx(stmt); c.list.splice(c.index, 1); S.sel = null; S.breakpoints.delete(stmt); }, "حذف «" + (nameOf(stmt) || "شکل") + "»");
  toast("«" + (nameOf(stmt) || "شکل") + "» حذف شد.", "", { label: "برگردان", fn: undo });
}
function moveStmt(stmt, dir) {
  const c = stmt && findCtx(stmt);
  if (!c) return;
  const j = c.index + dir, other = c.list[j];
  if (fixedReturn(stmt) || !other || fixedReturn(other)) { toast("در این جهت جابه‌جایی ممکن نیست."); return; }
  mutate(() => { c.list[c.index] = other; c.list[j] = stmt; }, "جابه‌جایی «" + (nameOf(stmt) || "شکل") + "»");
}
const cloneStmt = s => parseProgram("main {\n" + serStmt(s, 0).replace(/\n{2,}/g, "\n") + "\n}").main.body[0];
function cmMode() { return S.showCm === false ? "off" : S.cmIcons ? "icons" : "full"; }
function toggleCmFold(st) { S.cmFold = S.cmFold || new Set(); if (S.cmFold.has(st)) S.cmFold.delete(st); else S.cmFold.add(st); renderCanvas(); }
function editComment(stmt) {
  if (!stmt || !findCtx(stmt)) return;
  const nm = NAMES[stmt.k] || "شکل";
  const save = () => {
    const v = ($("#cm-text").value || "").replace(/\s+/g, " ").trim().slice(0, 140);
    closeModal();
    if (v === (stmt.cm || "")) return;
    mutate(() => { if (v) stmt.cm = v; else delete stmt.cm; S.sel = stmt; }, (v ? (stmt.cm ? "ویرایش" : "افزودن") : "حذف") + " کامنت");
    if (v) { let ch = false; if (S.showCm === false) { S.showCm = true; ch = true; } if (S.cmIcons) { S.cmIcons = false; ch = true; } if (S.cmFold) S.cmFold.delete(stmt); renderCanvas(); }
  };
  const btns = [{ label: "ذخیره", primary: true, fn: save }];
  if (stmt.cm) btns.push({ label: "حذف کامنت", fn: () => { $("#cm-text").value = ""; save(); } });
  btns.push({ label: "انصراف", fn: closeModal });
  openModal("کامنت برای «" + nm + "»", `<div class="form-row"><label>یادداشت کوتاه (کنار شکل نمایش داده می‌شود؛ روی اجرا اثری ندارد)</label><input id="cm-text" class="fa" maxlength="140" value="${attr(stmt.cm || "")}" placeholder="مثلاً: جمع اعداد را حساب می‌کند" spellcheck="false" autocomplete="off"></div><p class="hint" style="font-size:12px;opacity:.75;margin:6px 0 0">در متن برنامه به‌صورت <code>// ...</code> ذخیره می‌شود.</p>`, btns);
  setTimeout(() => { const i = $("#cm-text"); if (i) { i.focus(); i.select(); } }, 60);
}
function copySel() {
  if (!S.sel) return;
  const m = msel().filter(x => !fixedReturn(x));
  if (!m.length) return toast("return قابل کپی نیست.");
  S.clip = m.map(cloneStmt); toast(m.length > 1 ? faNum(m.length) + " شکل کپی شد." : "کپی شد."); renderActionBar();
}
function pasteAt(slot) {
  if (!S.clip || !S.clip.length) return;
  const sts = S.clip.map(cloneStmt), n = sts.length;
  mutate(() => { slot.list.splice(slot.index, 0, ...sts); S.sel = sts[n - 1]; S.multi = n > 1 ? sts : null; S.anchor = sts[0]; },
    n > 1 ? "چسباندن " + faNum(n) + " شکل" : "چسباندن «" + (nameOf(sts[0]) || "شکل") + "»");
  toast(n > 1 ? faNum(n) + " شکل چسبانده شد." : "چسبانده شد.");
}
function pasteClip() { pasteAt(slotAfterSelection()); }
function delSel() {
  const m = msel().filter(x => !fixedReturn(x));
  if (m.length < 2) return removeStmt(S.sel);
  mutate(() => { for (const x of m) { const c = findCtx(x); if (c) c.list.splice(c.index, 1); S.breakpoints.delete(x); } S.sel = null; S.multi = null; }, "حذف " + faNum(m.length) + " شکل");
  toast(faNum(m.length) + " شکل حذف شد.", "", { label: "برگردان", fn: undo });
}
function toggleFold(stmt) {
  if (!stmt || !["if", "while", "for"].includes(stmt.k)) return;
  S.folded.has(stmt) ? S.folded.delete(stmt) : S.folded.add(stmt); renderCanvas();
}
function toggleBreakpoint(stmt) {
  if (!stmt) return;
  S.breakpoints.has(stmt) ? S.breakpoints.delete(stmt) : S.breakpoints.add(stmt);
  toast(S.breakpoints.has(stmt) ? "نقطه‌توقف گذاشته شد." : "نقطه‌توقف برداشته شد."); renderCanvas();
}
function renderActionBar() {
  const bar = $("#actionbar"), s = S.sel;
  if (!s || busy() || !findCtx(s)) { bar.classList.remove("open"); return; }
  const ms = msel(), many = ms.length > 1, c0 = findCtx(s), canRange = c0 && c0.list.filter(x => !fixedReturn(x)).length > 1;
  const acts = many
    ? [["کپی (" + faNum(ms.length) + ")", copySel, true], ["چسباندن", pasteClip, !!S.clip], ["حذف (" + faNum(ms.length) + ")", delSel, true], ["لغو انتخاب", () => { S.multi = null; renderCanvas(); renderActionBar(); }, true]]
    : [["ویرایش", () => editStmt(s), s.k !== "newline" && !isJump(s)], ["کپی", copySel, !fixedReturn(s)], ["چسباندن", pasteClip, !!S.clip], ["↑", () => moveStmt(s, -1), true], ["↓", () => moveStmt(s, 1), true],
    ["انتخاب محدوده", startRange, canRange && !fixedReturn(s)], [s.cm ? "کامنت •" : "کامنت", () => editComment(s), true], ["تا / باز", () => toggleFold(s), ["if", "for", "while"].includes(s.k)], ["توقف‌گاه", () => toggleBreakpoint(s), true], ["حذف", () => removeStmt(s), !fixedReturn(s)]];
  bar.innerHTML = "";
  for (const [label, fn, show] of acts) if (show) {
    const b = document.createElement("button"); b.className = "btn sm"; if (label.startsWith("کامنت")) b.innerHTML = ic("comment") + " " + esc(label); else b.textContent = label; b.onclick = fn;
    if (label === "↑") { b.title = "جابه‌جایی به بالا"; b.setAttribute("aria-label", "جابه‌جایی به بالا"); }
    if (label === "↓") { b.title = "جابه‌جایی به پایین"; b.setAttribute("aria-label", "جابه‌جایی به پایین"); }
    bar.appendChild(b);
  }
  bar.classList.add("open");
  keepClearOfBar(s, bar); setTimeout(() => { if (bar.classList.contains("open") && S.sel === s) keepClearOfBar(s, bar); }, 330); // پس از پایان انیمیشنِ باز شدنِ نوار
}
/* نوار پایین (به‌ویژه وقتی دو ردیفه می‌شود) نباید روی شکلِ انتخاب‌شده بیفتد: اگر افتاد، بوم کمی بالا می‌رود */
function keepClearOfBar(stmt, bar) {
  const n = S.layout && S.layout.nodes.find(x => x.stmt === stmt); if (!n) return;
  const wr = $("#canvas-wrap").getBoundingClientRect(), br = bar.getBoundingClientRect();
  const top = wr.top + S.panY + n.y * S.zoom, bottom = wr.top + S.panY + (n.y + n.h) * S.zoom;
  if (bottom < br.top - 6 || top > br.bottom) return; // پوشیده نشده
  const dy = Math.min(bottom - (br.top - 12), top - (wr.top + 10));
  if (dy <= 0) return;
  smoothPan(); S.panY -= dy; applyTransform();
}

