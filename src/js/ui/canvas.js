/* ---------- validation ---------- */
function validateAll() {
  const errs = staticCheck(S.prog);
  for (const name of ["main", ...S.prog.funcs.map(f => f.name)])
    for (const e of validateGraph(compileFlow(S.prog, name))) errs.push({ ...e, flow: name });
  return errs;
}
function showProblems() {
  const errs = validateAll();
  S.errStmts = new Set(errs.filter(e => e.level === "error" && e.stmt).map(e => e.stmt));
  const box = $("#problems");
  box.innerHTML = errs.length ? errs.map((e, i) => `<div class="problem ${e.level === "warning" ? "warning" : ""}" data-i="${i}"><span class="pi">${ic(e.level === "warning" ? "warn" : "error")}</span><span>${esc(e.msg)}</span></div>`).join("")
    : `<div style="color:var(--accent);font-size:13px;padding:10px">✓ ایرادی یافت نشد.</div>`;
  box.querySelectorAll(".problem").forEach(el => el.onclick = () => {
    const e = errs[+el.dataset.i];
    if (e.flow && flowDef(e.flow)) S.flow = e.flow;
    S.sel = e.stmt || null; refresh(); centerOn(S.sel);
  });
  const n = errs.filter(e => e.level === "error").length;
  $$("[data-pane=pane-err], [data-mp=err]").forEach(b => b.classList.toggle("has-err", n > 0));
}

/* ---------- canvas ---------- */
function palette() {
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  return { ...LIGHT, stroke: v("--stroke"), fill: v("--nodefill"), text: v("--text"), cond: v("--primary-strong") };
}
function hasComments(p) {
  let any = false;
  for (const f of [p.main, ...p.funcs]) walkStmts(f.body, x => { if (x.cm) any = true; });
  return any;
}
function renderCanvas() {
  const hooks = {
    plus: !busy(), folded: S.folded, comments: S.showCm !== false, cmFold: x => !!(S.cmIcons || (S.cmFold && S.cmFold.has(x))),
    cls: s => !s ? "" : [(s === S.sel || (S.multi && S.multi.includes(s) && S.multi.includes(S.sel))) ? "selected" : "", S.errStmts.has(s) ? "err" : "", busy() && R.active === s ? "active-run" : "", R.error === s ? "err active-run-err" : "", S.breakpoints.has(s) ? "bp" : ""].join(" "),
    activeLabel: s => busy() && R.cond && R.cond.stmt === s ? (R.cond.result ? "true" : "false") : null,
  };
  // کلاس‌های حالت (انتخاب، خطا، گام فعال…) جدا از ساختار اعمال می‌شوند: اگر خودِ تصویر عوض نشده، SVG دوباره ساخته نمی‌شود
  const clsFn = hooks.cls, labelFn = hooks.activeLabel; hooks.cls = null; hooks.activeLabel = null; hooks.deferEdges = true;
  const lay = layoutFlow(S.prog, S.flow, hooks);
  S.layout = lay;
  const cmb = $("#btn-cm"); if (cmb) { const any = hasComments(S.prog); cmb.style.display = any ? "" : "none"; cmb.classList.toggle("off", S.showCm === false); cmb.title = "کامنت‌ها: " + ({ full: "باز", icons: "جمع‌شده", off: "پنهان" })[cmMode()] + " — برای تغییر بزن"; }
  const body = lay.render(palette());
  const host = $("#svg-host"), html = `<svg xmlns="http://www.w3.org/2000/svg" width="${lay.width}" height="${lay.height}" viewBox="0 0 ${lay.width} ${lay.height}">${body}</svg>`;
  if (html !== renderCanvas.last || !renderCanvas.els || !host.firstChild) { host.innerHTML = html; renderCanvas.last = html; renderCanvas.els = host.querySelectorAll(".g-node"); renderCanvas.edges = host.querySelectorAll("[data-ei]"); }
  const els = renderCanvas.els;
  { const eds = renderCanvas.edges, info = lay.edgeInfo; for (let i = 0; i < eds.length; i++) { const el = eds[i]; if (el) { const k = +el.dataset.ei; el.classList.toggle("active-run", labelFn(info[k].stmt) === info[k].label); } } }
  for (let i = 0; i < lay.nodes.length; i++) { const el = els[i]; if (!el) continue; const c = "g-node " + clsFn(lay.nodes[i].stmt, lay.nodes[i].type).trim().replace(/\s+/g, " "); if (el.getAttribute("class") !== c.trim()) el.setAttribute("class", c.trim()); }
  if (busy() && R.active) { // the start/end node of the active statement is never highlighted
  }
  applyTransform();
}
function applyTransform() {
  $("#svg-host").style.transform = `translate(${S.panX}px, ${S.panY}px) scale(${S.zoom})`;
  $("#zoom-hud").textContent = faNum(Math.round(S.zoom * 100)) + "٪";
}
function zoomAt(f, cx, cy) {
  const r = $("#canvas-wrap").getBoundingClientRect();
  if (cx === undefined) { cx = r.width / 2; cy = r.height / 2; }
  const z = Math.min(3, Math.max(0.1, S.zoom * f));
  S.panX = cx - (cx - S.panX) * (z / S.zoom); S.panY = cy - (cy - S.panY) * (z / S.zoom); S.zoom = z;
  applyTransform();
}
function smoothPan() {
  const h = $("#svg-host"); h.classList.add("smooth"); clearTimeout(smoothPan.t);
  smoothPan.t = setTimeout(() => h.classList.remove("smooth"), 420);
}
function fitToScreen() {
  smoothPan();
  if (!S.layout) return;
  const r = $("#canvas-wrap").getBoundingClientRect();
  if (!r.width) return;
  S.zoom = Math.max(0.1, Math.min((r.width - 24) / S.layout.width, (r.height - 24) / S.layout.height, 1.2));
  S.panX = (r.width - S.layout.width * S.zoom) / 2;
  S.panY = Math.max(8, (r.height - S.layout.height * S.zoom) / 2);
  applyTransform();
}
function centerOn(stmt, onlyIfHidden) {
  smoothPan();
  const n = stmt && S.layout && S.layout.nodes.find(x => x.stmt === stmt);
  if (!n) return;
  const r = $("#canvas-wrap").getBoundingClientRect();
  const cx = S.panX + (n.x + n.w / 2) * S.zoom, cy = S.panY + (n.y + n.h / 2) * S.zoom;
  if (onlyIfHidden && cx > 60 && cy > 50 && cx < r.width - 60 && cy < r.height - 50) return;
  S.panX += r.width / 2 - cx; S.panY += r.height / 2 - cy;
  applyTransform();
}
function initCanvasEvents() {
  const wrap = $("#canvas-wrap"), pts = new Map();
  let down = null, moved = false, pinch = null, lastTap = { t: 0, s: null };
  wrap.addEventListener("pointerdown", ev => {
    if (ev.button > 0) return;
    // لمس: جلوی «کلیک شبحِ» تأخیری مرورگر را بگیر — وگرنه همان ضربه روی کارتِ شیتِ تازه‌بازشده می‌افتد
    // و بدون قصد کاربر شکلی انتخاب می‌شود (شیت با pointerup باز می‌شود، کلیکِ تأخیری بعدش می‌رسد)
    if (ev.pointerType === "touch") ev.preventDefault();
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try { wrap.setPointerCapture(ev.pointerId); } catch (e) { /* مرورگر این اشاره‌گر را نمی‌شناسد؛ ادامه بده */ }
    if (pts.size === 1) { down = { x: ev.clientX, y: ev.clientY, px: S.panX, py: S.panY, target: ev.target }; moved = false; }
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; moved = true; }
  });
  wrap.addEventListener("pointermove", ev => {
    if (!pts.has(ev.pointerId)) return;
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, r = wrap.getBoundingClientRect();
      zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch.d = d;
    } else if (down) {
      const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
      if (Math.hypot(dx, dy) > 7) moved = true;
      if (moved) { S.panX = down.px + dx; S.panY = down.py + dy; applyTransform(); wrap.classList.add("grabbing"); }
    }
  });
  const finish = (ev, click) => {
    if (!pts.delete(ev.pointerId)) return;
    if (pts.size === 1) { const [p] = [...pts.values()]; down = { x: p.x, y: p.y, px: S.panX, py: S.panY, target: null }; pinch = null; }
    if (pts.size) return;
    wrap.classList.remove("grabbing");
    const t = down && down.target; down = null; pinch = null;
    if (!click || moved || !t) return;
    const plus = t.closest(".plus"), node = t.closest(".g-node") || t.closest(".cm-note"), tg = t.closest(".cm-toggle");
    if (tg) { const st = S.layout.nodes[+tg.dataset.i].stmt; if (st) toggleCmFold(st); return; }
    if (plus) { const slot = S.layout.slots[+plus.dataset.slot]; setTimeout(() => openInsertMenu(slot), 0); return; }
    /* دوبار-لمس، وقتی بوم بینِ دو ضربه برای نوار بالا رفته و دیگر همان شکل زیر انگشت نیست */
    const tapNow = Date.now(), moved2 = lastTap.s && tapNow - lastTap.t < 400 && Math.hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < 30
      && !(node && S.layout.nodes[+node.dataset.i].stmt === lastTap.s);
    if (moved2 && S.sel === lastTap.s && findCtx(lastTap.s)) { const st = lastTap.s; lastTap = { t: 0, s: null }; if (st.k !== "newline" && !isJump(st)) setTimeout(() => editStmt(st), 0); return; }
    if (node) {
      const stmt = S.layout.nodes[+node.dataset.i].stmt;
      const now = Date.now(), dbl = stmt && lastTap.s === stmt && now - lastTap.t < 400;
      lastTap = { t: now, s: stmt, x: ev.clientX, y: ev.clientY };
      const fresh = S.sel !== stmt;
      if (dbl && node.classList.contains("cm-note")) { S.sel = stmt; S.multi = null; S.anchor = stmt; renderCanvas(); renderActionBar(); setTimeout(() => editComment(stmt), 0); return; }
      if (stmt && (ev.shiftKey || ev.altKey)) { toggleBreakpoint(stmt); return; }
      if (stmt && S.sel && (ev.ctrlKey || ev.metaKey || S.rangeMode)) { S.rangeMode = false; selectRange(S.anchor || S.sel, stmt); return; }
      S.rangeMode = false; S.sel = stmt; S.multi = null; S.anchor = stmt; renderCanvas(); renderActionBar();
      if (dbl) setTimeout(() => editStmt(stmt), 0);
      else if (fresh && stmt) guardBar(() => { if (S.sel === stmt && stmt.k !== "newline" && !isJump(stmt)) editStmt(stmt); });
      return;
    }
    // کلیک روی خط/پیش‌زمینه: اگر نزدیکِ دایره‌ی درج (+) باشد، همان دایره در نظر گرفته می‌شود.
    // فاصله بر حسب «پیکسل صفحه» سنجیده می‌شود تا در هر بزرگی زوم کار کند.
    if (!busy() && S.layout && S.layout.slots.length && S.layout.slots[0] && S.layout.slots[0].list) {
      const r = wrap.getBoundingClientRect(), hit = snapToSlot(ev.clientX, ev.clientY, r);
      if (hit >= 0) { const slot = S.layout.slots[hit]; setTimeout(() => openInsertMenu(slot), 0); return; }
    }
    S.sel = null; S.multi = null; S.rangeMode = false; renderCanvas(); renderActionBar();
  };
  /* نزدیک‌ترین دایره‌ی درج در شعاع ~۲۶ پیکسل صفحه؛ -1 یعنی هیچ‌کدام */
  function snapToSlot(cx, cy, r) {
    let best = -1, bestD = 26 * 26;
    S.layout.slots.forEach((s, i) => {
      const sx = r.left + S.panX + s.x * S.zoom, sy = r.top + S.panY + s.y * S.zoom;
      const d = (sx - cx) * (sx - cx) + (sy - cy) * (sy - cy);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }
  wrap.addEventListener("pointerup", ev => finish(ev, true));
  wrap.addEventListener("pointercancel", ev => finish(ev, false));
  wrap.addEventListener("wheel", ev => {
    ev.preventDefault();
    const r = wrap.getBoundingClientRect();
    zoomAt(Math.exp(-Math.max(-100, Math.min(100, ev.deltaY)) * 0.0018), ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
}

