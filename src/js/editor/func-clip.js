/* ---------- کپی/چسباندنِ یک تابعِ کامل (بین تب‌ها هم کار می‌کند) ----------
   همراهِ تابع، تابع‌هایی که صدا می‌زند هم برداشته می‌شوند؛ متنِ برنامه ذخیره می‌شود تا با تازه‌سازی صفحه نپرد. */
const oneFunc = f => serializeProgram({ funcs: [f], main: { body: [] } });
const CALL_RE = /("(?:[^"\\\n]|\\.)*")|(\/\/.*)|\b([A-Za-z_]\w*)(?=\s*\()/g;
const calledNames = f => new Set([...oneFunc(f).matchAll(CALL_RE)].map(m => m[3]).filter(Boolean));
function funcWithDeps(prog, name) {
  const need = new Set([name]);
  for (const n of need) { const f = prog.funcs.find(x => x.name === n); if (f) for (const c of calledNames(f)) if (prog.funcs.some(x => x.name === c)) need.add(c); }
  return prog.funcs.filter(f => need.has(f.name));
}
function funcClip() {
  try { const c = JSON.parse(localStorage.getItem("fc.fnclip")); if (c && c.name && c.text && Date.now() - c.t < 864e5) return c; } catch (e) {} // پس از یک روز کنار می‌رود
  return funcClip.mem || null;
}
function copyFunc(name) {
  const set = funcWithDeps(S.prog, name);
  const clip = { name, text: serializeProgram({ funcs: set, main: { body: [] } }), t: Date.now() };
  funcClip.mem = clip;
  try { localStorage.setItem("fc.fnclip", JSON.stringify(clip)); } catch (e) {}
  renderTabs();
  toast("تابع «" + name + "» کپی شد" + (set.length > 1 ? " (همراه " + faNum(set.length - 1) + " تابعی که صدا می‌زند)" : "") + ".", "ok");
}
/* افزودنِ تابع‌های کلیپ به برنامه‌ی فعلی. تابعِ یکسان دوباره افزوده نمی‌شود؛ هم‌نامِ متفاوت با نام تازه می‌آید.
   duplicate: خودِ تابعِ اصلی حتی اگر یکسان باشد کپی می‌شود. */
function pasteFunc(clip = funcClip(), duplicate) {
  if (!clip) return toast("تابعی کپی نشده است.");
  let funcs; try { funcs = parseProgram(clip.text).funcs; } catch (e) { return toast("تابعِ کپی‌شده خوانده نشد.", "err"); }
  const have = new Map(S.prog.funcs.map(f => [f.name, oneFunc(f)])), ren = new Map(), taken = new Set([...have.keys(), ...funcs.map(f => f.name)]);
  const rewrite = text => text.replace(CALL_RE, (m, s, c, id) => id && ren.has(id) ? ren.get(id) : m);
  const freshName = old => { const n = old.replace(/_\d+$/, "") || old; let k = 2; while (taken.has(n + "_" + k)) k++; taken.add(n + "_" + k); return n + "_" + k; };
  if (duplicate) ren.set(clip.name, freshName(clip.name));
  /* تا وقتی چیزی عوض شود تکرار: تغییر نامِ یک وابستگی، تابعِ صدازننده را هم «متفاوت» می‌کند */
  for (let changed = true; changed;) {
    changed = false;
    for (const f of funcs) if (!ren.has(f.name) && have.has(f.name) && have.get(f.name) !== rewrite(oneFunc(f))) { ren.set(f.name, freshName(f.name)); changed = true; }
  }
  const add = funcs.filter(f => ren.has(f.name) || !have.has(f.name));
  const main = ren.get(clip.name) || clip.name;
  if (!add.length) { S.flow = main; S.sel = null; refresh(); fitToScreen(); return toast("تابع «" + main + "» همین‌جا هست."); }
  const added = parseProgram(rewrite(serializeProgram({ funcs: add, main: { body: [] } }))).funcs;
  mutate(() => { S.prog.funcs.push(...added); S.flow = main; S.sel = null; }, "چسباندن تابع " + main);
  fitToScreen();
  const renamed = [...ren].filter(([a]) => a !== clip.name || !duplicate);
  toast((duplicate ? "تابع «" + main + "» ساخته شد." : "تابع «" + main + "» چسبانده شد.") + (renamed.length ? " چون هم‌نام وجود داشت: " + renamed.map(([a, b]) => a + " ← " + b).join("، ") : ""), "ok", { label: "برگردان", fn: undo });
}
/* ترتیبِ زیرفلوچارت‌ها فقط دیداری است؛ اجرا را متوقف نمی‌کند */
function moveFunc(from, to) {
  pushUndo("جابه‌جایی تابع"); moveInArray(S.prog.funcs, from, to);
  renderTabs(); saveLocal(); syncUndoBtns();
}
function funcMenu(f) {
  const i = S.prog.funcs.indexOf(f), clip = funcClip(), paste = clip && { label: "چسباندن تابع «" + clip.name + "»", icon: "paste", fn: () => pasteFunc() };
  if (!f) return { title: "main", items: [paste] };
  return { title: f.name, items: [
    { label: "ویرایش تابع", icon: "pencil", fn: () => funcDialog(f) },
    { label: "کپی تابع", icon: "copy", fn: () => copyFunc(f.name) },
    { label: "تکثیر", icon: "plus", fn: () => pasteFunc({ name: f.name, text: oneFunc(f) }, true) },
    paste, "-", ...moveItems($("#flow-tabs"), i, S.prog.funcs.length, moveFunc), "-",
    { label: "حذف تابع", icon: "trash", danger: true, fn: () => deleteFunc(f.name) }] };
}
