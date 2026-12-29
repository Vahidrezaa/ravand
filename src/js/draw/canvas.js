/* ---------- drawing ---------- */
function drawSvg() {
  const f = dflow(), c = palette();
  let edges = "", nodes = "", ports = "";
  f.edges.forEach((e, i) => {
    const p = edgePoints(f, e);
    if (!p) return;
    const [x1, y1] = p[p.length - 2], [x2, y2] = p[p.length - 1], dir = x2 > x1 + 1 ? "right" : x2 < x1 - 1 ? "left" : y2 < y1 - 1 ? "up" : "down";
    const pts = p.map(q => q.join(",")).join(" ");
    const a = f.nodes.find(n => n.id === e.from);
    let label = "";
    if (e.port !== "next") {
      const [sx, sy] = p[0], horizontal = (a.type === "decision" && !e.side) || e.port === "false";
      label = svgText(sx + (e.port === "true" && horizontal ? -20 : 22), sy + (horizontal ? -10 : 12), condLabel(e.port === "true"), e.port === "true" ? c.t : c.f, 12);
    }
    edges += `<g class="d-edge${D.selEdge === i ? " selected" : ""}" data-edge="${i}">${svgLine(p, c)}${svgArrow(x2, y2, dir, c)}<polyline class="hit" points="${pts}"/></g>${label}`;
  });
  for (const n of f.nodes) {
    const g = geom(n, f);
    const cls = `d-node g-node${D.sel === n.id ? " selected" : ""}${D.bad === n.id ? " err" : ""}${D.hi === n.id ? " active-run" : ""}`;
    const shape = n.type === "connector" ? `<circle class="n-outline" cx="${n.x}" cy="${n.y + 9}" r="9" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/><circle cx="${n.x}" cy="${n.y + 9}" r="18" fill="transparent"/>` : g.draw(n.x, n.y, c);
    nodes += `<g class="${cls}" data-node="${n.id}">${shape}</g>`;
    const used = f.edges.find(e => e.from === n.id && e.port === "true");
    for (const p of D.run ? [] : outPorts(n, g)) {
      if (n.type === "decision" && p.port === "true" && used && (used.side || "") !== (p.side || "")) continue; // فقط دایره‌ی استفاده‌شده بماند
      const on = D.link && D.link.from === n.id && D.link.port === p.port && (D.link.side || "") === (p.side || "");
      ports += `<g class="d-port${on ? " on" : ""}" data-from="${n.id}" data-port="${p.port}" data-side="${p.side || ""}"><circle class="dot" cx="${p.x}" cy="${p.y}" r="5.5"/><circle cx="${p.x}" cy="${p.y}" r="16" fill="transparent"/></g>`;
    }
    if (D.link && n.type !== "start") {
      const ins = [{ kind: "top", x: n.x, y: n.y }];
      if (isLoop(n)) ins.push({ kind: "back", ...backPort(n, g) });
      for (const p of ins) ports += `<g class="d-in" data-node="${n.id}" data-in="${p.kind}"><rect x="${p.x - 5}" y="${p.y - 5}" width="10" height="10"/><circle cx="${p.x}" cy="${p.y}" r="16" fill="transparent"/></g>`;
    }
  }
  $("#d-svg").innerHTML = `<g id="d-world" transform="translate(${D.panX},${D.panY}) scale(${D.zoom})">${edges}${nodes}${ports}<path id="d-rubber"/></g>`;
}
function drawView() { const w = $("#d-world"); if (w) w.setAttribute("transform", `translate(${D.panX},${D.panY}) scale(${D.zoom})`); }
function drawFit() {
  const box = $("#d-canvas").getBoundingClientRect(), f = dflow();
  const r = { width: box.width, height: box.height - (D.run ? $("#d-runp").offsetHeight : 0) }; // زیر پنلِ اجرا پنهان نماند
  if (!f.nodes.length) { D.zoom = 1; D.panX = r.width / 2; D.panY = 30; return drawView(); }
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  const see = (x, y) => { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
  f.nodes.forEach(n => { const g = geom(n, f); see(n.x - g.l, n.y); see(n.x + g.r, n.y + g.h); });
  f.edges.forEach(e => (edgePoints(f, e) || []).forEach(p => see(p[0], p[1])));
  D.zoom = Math.max(.25, Math.min(1.1, (r.width - 40) / (x2 - x1), (r.height - 100) / (y2 - y1)));
  D.panX = (r.width - (x2 - x1) * D.zoom) / 2 - x1 * D.zoom; D.panY = Math.max(24, (r.height - 40 - (y2 - y1) * D.zoom) / 2) - y1 * D.zoom;
  drawView();
}
function drawZoom(k, cx, cy) {
  const r = $("#d-canvas").getBoundingClientRect();
  if (cx === undefined) { cx = r.width / 2; cy = r.height / 2; }
  const z = Math.max(.2, Math.min(2.5, D.zoom * k));
  D.panX = cx - (cx - D.panX) * z / D.zoom; D.panY = cy - (cy - D.panY) * z / D.zoom; D.zoom = z; drawView();
}
function drawAll() {
  const ex = D.ex;
  $("#d-title").textContent = ex ? `${ex.id} — ${ex.fx.title}` : "رسم آزاد";
  $("#draw").classList.toggle("free", !ex); // در رسم آزاد نه صورت سؤال هست نه راهنمایی
  const chk = $("#d-check"); chk.textContent = ex ? "بررسی جواب" : "کنترل قواعد"; chk.classList.toggle("primary", !!ex);
  let task = "";
  if (ex) {
    const t = exerciseTests(ex)[0];
    task = `<span class="d-page">${esc(ex.fx.page)}</span> ${esc(ex.text)}<div class="d-sample">${sampleHtml(t)}</div>`;
  }
  $("#d-task").innerHTML = task;
  const tabs = $("#d-tabs"); tabs.innerHTML = "";
  D.flows.forEach((f, i) => {
    const b = document.createElement("button");
    b.className = "ftab" + (i ? " fn" : "") + (i === D.cur ? " active" : "");
    b.innerHTML = `<span dir="ltr">${esc(i ? `${f.ret} ${f.name}(${f.params})` : "main")}</span>` + (i && i === D.cur ? `<span class="x" role="button" aria-label="ویرایش" data-a="edit">${ic("pencil")}</span>` + moreDots("گزینه‌های زیرفلوچارت") : "");
    b.onclick = ev => {
      if (ev.target.closest('[data-a="edit"]')) return drawFuncDialog(i);
      if (ev.target.closest('[data-a="menu"]')) return;
      D.cur = i; D.sel = D.selEdge = D.link = D.bad = null; drawAll(); drawFit();
    };
    tabs.appendChild(b);
    if (i) {
      const menu = () => ({ title: f.name, items: [
        { label: "ویرایش", icon: "pencil", fn: () => drawFuncDialog(i) }, "-", ...moveItems(tabs, i - 1, D.flows.length - 1, moveDrawFlow), "-",
        { label: "حذف", icon: "trash", danger: true, fn: () => openModal("حذف زیرفلوچارت", `<p>«${esc(f.name)}» حذف شود؟</p>`, [{ label: "حذف", primary: true, fn: () => { closeModal(); dpush(); D.flows.splice(i, 1); D.cur = 0; D.sel = null; saveDraw(); drawAll(); drawFit(); } }, { label: "انصراف", fn: closeModal }]) }] });
      bindItem(b, { menu, drag: { box: tabs, selector: ".ftab.fn", drop: moveDrawFlow } });
      bindDots(b, menu);
    }
  });
  const add = document.createElement("button");
  add.className = "btn sm"; add.textContent = "+ زیرفلوچارت"; add.onclick = () => drawFuncDialog(0);
  tabs.appendChild(add);
  drawPalette(); drawState();
}
/* از و به: شماره در میان زیرفلوچارت‌ها (main همیشه اول می‌ماند) */
function moveDrawFlow(from, to) {
  dpush(); const cur = D.flows[D.cur]; moveInArray(D.flows, from + 1, to + 1); D.cur = D.flows.indexOf(cur);
  saveDraw(); drawAll();
}
function drawPalette() {
  $("#d-palette").classList.toggle("named", D.names);
  $("#d-palette").innerHTML = DTYPES.filter(([t]) => (D.cur ? t !== "end" : t !== "return") && !(LOOP_STYLE === "old" && (t === "for" || t === "while"))).map(([t, name]) =>
    `<button data-t="${t}" class="${D.place === t ? "on" : ""}" title="${name}" aria-label="${name}"><svg viewBox="0 0 34 20" fill="none" stroke="currentColor" stroke-width="1.4">${dIcon(t)}</svg><span>${name}</span></button>`).join("");
  $$("#d-palette button").forEach(b => b.onclick = () => {
    D.place = D.place === b.dataset.t ? null : b.dataset.t; // فلشِ در انتظار (D.link) حفظ می‌شود تا شکل تازه به آن وصل شود
    drawPalette(); drawState();
  });
}
function drawState() {
  drawSvg();
  $("#d-undo").disabled = !D.undo.length;
  const n = dflow().nodes.find(x => x.id === D.sel);
  $("#d-edit").style.display = n && !["start", "end", "connector"].includes(n.type) ? "" : "none";
  $("#d-del").style.display = n || D.selEdge != null ? "" : "none";
  const name = D.names ? DNAME[D.place] || "شکل" : "شکل";
  $("#d-hintline").textContent = D.place && D.link
    ? `روی بوم بزن تا «${name}» ساخته و به فلشِ در انتظار وصل شود؛ یا روی شکلِ مقصدِ موجود بزن.`
    : D.place ? `روی بوم بزن تا «${name}» گذاشته شود.`
    : D.link ? "حالا شکل مقصد را بزن، یا از نوار پایین نوعِ شکلِ تازه را انتخاب کن."
    : !dflow().nodes.length ? "یک شکل را از نوار پایین بکش و روی بوم رها کن (یا انتخابش کن و روی بوم بزن)." : "";
}
function flashPalette() {
  const p = $("#d-palette");
  if (!p) return;
  p.classList.remove("flash"); void p.offsetWidth; p.classList.add("flash");
  clearTimeout(p._ft); p._ft = setTimeout(() => p.classList.remove("flash"), 1400);
}
function dpush() { D.undo.push(JSON.stringify({ flows: D.flows, cur: D.cur })); if (D.undo.length > 200) D.undo.shift(); D.bad = null; showResult(""); }
function dundo() {
  if (!D.undo.length) return;
  const s = JSON.parse(D.undo.pop()); D.flows = s.flows; D.cur = Math.min(s.cur, D.flows.length - 1); D.sel = D.selEdge = D.link = null; saveDraw(); drawAll();
}
function dchange(fn) { dpush(); fn(); saveDraw(); drawState(); }
function ddelete() {
  const f = dflow();
  if (D.sel != null) dchange(() => { f.nodes = f.nodes.filter(n => n.id !== D.sel); f.edges = f.edges.filter(e => e.from !== D.sel && e.to !== D.sel); D.sel = null; });
  else if (D.selEdge != null) dchange(() => { f.edges.splice(D.selEdge, 1); D.selEdge = null; });
}
/* مبدأ داخلِ بدنه‌ی همین حلقه است (همه‌ی راه‌های رسیدن به آن از حلقه می‌گذرد) یا پایین‌ترِ آن قرار دارد */
function comesBack(f, from, to) {
  if (from.y > to.y) return true;
  const start = f.nodes.find(n => n.type === "start");
  const dom = start && reachDom(f, start.id).dom.get(from.id);
  return !!(dom && dom.has(to.id));
}
/* نزدیک‌ترین شکل به نقطه‌ی رهاشدن (تا ۲۴ پیکسلِ صفحه)؛ دایره‌ی اتصال روی گوشی خیلی کوچک است */
function nearestNode(p, except) {
  const f = dflow(), tol = 24 / D.zoom;
  let best = null, bd = tol;
  for (const n of f.nodes) {
    if (n.id === except) continue;
    const g = geom(n, f), d = Math.hypot(Math.max(n.x - g.l - p.x, 0, p.x - n.x - g.r), Math.max(n.y - p.y, 0, p.y - n.y - g.h));
    if (d <= bd) { bd = d; best = n.id; }
  }
  return best;
}
function dconnect(link, toId, inKind, pos) {
  const f = dflow(), to = f.nodes.find(n => n.id === toId), from = f.nodes.find(n => n.id === link.from);
  D.link = null;
  if (!to || !from || to === from) return drawState();
  if (to.type === "start") { toast("هیچ فلشی وارد start نمی‌شود.", "err"); return drawState(); }
  if (!inKind) inKind = isLoop(to) && (pos.x < to.x - geom(to, f).l + 30 || comesBack(f, from, to)) ? "back" : "top";
  dchange(() => {
    f.edges = f.edges.filter(e => !(e.from === link.from && e.port === link.port));
    f.edges.push({ from: link.from, port: link.port, to: toId, in: inKind, ...(link.side && { side: link.side }) });
    D.sel = D.selEdge = null;
  });
}
/* شکلِ تازه روی شکلِ دیگری نیفتد: به نزدیک‌ترین جای خالیِ بالا یا پایین می‌رود */
function freeSpot(f, n) {
  const g = geom(n, f), gap = 24;
  const hit = y => f.nodes.find(o => { const q = geom(o, f); const level = n.type === "connector" && Math.abs(o.x - n.x) < 220; // دایرهٔ اتصال هم‌سطحِ شاخه‌ها نباشد، وگرنه فلش‌ها دور می‌زنند
    return (level || n.x - g.l < o.x + q.r && n.x + g.r > o.x - q.l) && y < o.y + q.h + gap && y + g.h + gap > o.y; });
  const walk = dir => { let y = n.y, o; for (let i = 0; i < 100 && (o = hit(y)); i++) y = dir > 0 ? Math.ceil((o.y + geom(o, f).h + gap) / 10) * 10 : Math.floor((o.y - g.h - gap) / 10) * 10; return y; };
  if (!hit(n.y)) return;
  const down = walk(1), up = walk(-1);
  n.y = down - n.y <= n.y - up ? down : up;
}
function dplace(pos) {
  const f = dflow(), type = D.place;
  const oneEnd = D.ex || CONV.rules.singleEnd === "error";
  if ((type === "start" || (type === "end" && oneEnd)) && f.nodes.some(n => n.type === type)) { toast("هر فلوچارت فقط یک start و یک end دارد.", "err"); return; }
  const id = "d" + (D.nid++), n = { id, type, text: "", x: Math.round(pos.x / 10) * 10, y: Math.round((pos.y - 20) / 10) * 10 };
  const near = f.nodes.find(o => Math.abs(o.x - n.x) < 25); if (near) n.x = near.x;
  const link = D.link; // اگر فلشی در انتظار است، شکل تازه همان‌جا به آن وصل می‌شود
  D.place = null; D.link = null;
  freeSpot(f, n);
  dchange(() => {
    f.nodes.push(n); D.sel = id; D.selEdge = null;
    if (link && type !== "start") {
      const src = f.nodes.find(o => o.id === link.from);
      const inKind = isLoop(n) && (pos.x < n.x - geom(n, f).l + 30 || (src && src.y > n.y)) ? "back" : "top";
      f.edges = f.edges.filter(e => !(e.from === link.from && e.port === link.port));
      f.edges.push({ from: link.from, port: link.port, to: id, in: inKind, ...(link.side && { side: link.side }) });
    }
  });
  drawPalette(); drawReveal(id);
  if (!["start", "end", "connector"].includes(type)) editDrawNode(n);
}
/* کشیدنِ شکل از نوار پایین و رها کردن روی بوم (در کنار روشِ «انتخاب شکل و زدن روی بوم») */
function paletteDrag() {
  const pal = $("#d-palette"), canvas = $("#d-canvas");
  let st = null, justDragged = false;
  const over = (x, y) => { const el = document.elementFromPoint(x, y); return !!el && canvas.contains(el); };
  const end = () => { if (st && st.ghost) st.ghost.remove(); canvas.classList.remove("drop"); st = null; };
  pal.addEventListener("pointerdown", e => {
    const b = e.target.closest("button[data-t]"); if (!b || e.button > 0 || !e.isPrimary || D.run) return;
    end(); justDragged = false;
    st = { b, type: b.dataset.t, id: e.pointerId, x: e.clientX, y: e.clientY, lift: e.pointerType === "mouse" ? 0 : 44, ghost: null };
  });
  window.addEventListener("pointermove", e => {
    if (!st || e.pointerId !== st.id) return;
    if (!st.ghost) {
      if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < 8) return;
      st.ghost = document.createElement("div"); st.ghost.id = "d-ghost"; st.ghost.innerHTML = st.b.querySelector("svg").outerHTML;
      document.body.appendChild(st.ghost);
    }
    const y = e.clientY - st.lift; // روی گوشی بالاتر از انگشت دیده می‌شود
    st.ghost.style.left = e.clientX + "px"; st.ghost.style.top = y + "px";
    const ok = over(e.clientX, y); st.ghost.classList.toggle("ok", ok); canvas.classList.toggle("drop", ok);
  });
  window.addEventListener("pointerup", e => {
    if (!st || e.pointerId !== st.id) return;
    const { ghost, type, lift } = st; end(); if (!ghost) return; // فقط یک تپ بود: کلیکِ عادی
    justDragged = true; setTimeout(() => justDragged = false, 60);
    const y = e.clientY - lift; if (!over(e.clientX, y)) return;
    const r = canvas.getBoundingClientRect();
    D.place = type; dplace({ x: (e.clientX - r.left - D.panX) / D.zoom, y: (y - r.top - D.panY) / D.zoom });
    D.place = null; drawPalette(); drawState();
  });
  window.addEventListener("pointercancel", end);
  pal.addEventListener("click", e => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  pal.addEventListener("contextmenu", e => e.preventDefault());
}
function editDrawNode(n) {
  if (["start", "end", "connector"].includes(n.type)) return;
  const row = (id, label, v, ph) => `<div class="form-row"><label>${label}</label><input id="${id}" value="${attr(v)}" placeholder="${ph || ""}" spellcheck="false" autocomplete="off" autocapitalize="off"></div>`;
  const p = (n.text || "").split(";");
  const html = (n.type === "for" ? row("de-a", "مقداردهی اولیه", (p[0] || "").trim()) + row("de-b", "شرط", (p[1] || "").trim()) + row("de-c", "بروزرسانی", (p[2] || "").trim())
    : row("de-a", "متن داخل شکل", n.text || "")) + quickKeysHtml();
  const ok = () => {
    const v = id => $("#" + id).value.trim();
    const text = n.type === "for" ? [v("de-a"), v("de-b"), v("de-c")].join("; ") : v("de-a");
    closeModal(); dchange(() => { n.text = text; });
  };
  openModal(D.names ? DNAME[n.type] : "متن شکل", html, [{ label: "ثبت", primary: true, fn: ok }, { label: "انصراف", fn: closeModal }]);
  let last = $("#modal-body input");
  $$("#modal-body input").forEach(i => i.onfocus = () => last = i);
  wireQuickKeys(() => last);
  $$("#modal-body input").forEach(attachPairs);
  last.focus(); last.select();
}
function drawFuncDialog(i) {
  const f = i ? D.flows[i] : null;
  openModal(f ? "ویرایش زیرفلوچارت" : "زیرفلوچارت جدید", `
    <div class="form-row"><label>نام تابع</label><input id="df-name" value="${attr(f ? f.name : "")}" spellcheck="false" autocapitalize="off"></div>
    <div class="form-grid"><div class="form-row"><label>نوع خروجی</label><select id="df-ret">${["void", "int", "real", "int[]", "real[]"].map(r => `<option ${f && f.ret === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
    <div class="form-row"><label>پارامترها</label><input id="df-params" value="${attr(f ? f.params : "")}" placeholder="int a, real B[100]" spellcheck="false" autocapitalize="off">
      <div class="hint">آرایه با طول ثابت: <code dir="ltr">real B[100]</code></div></div></div>`,
    [{ label: f ? "ثبت" : "افزودن", primary: true, fn: () => {
      try {
        const name = $("#df-name").value.trim(), ret = $("#df-ret").value, params = $("#df-params").value.trim();
        { const why = nameProblem(name); if (why) throw new Error("نام تابع: " + why); }
        if (D.flows.some(x => x !== f && x.name === name)) throw new Error("نام تکراری است.");
        parseParamList(params);
        closeModal(); dpush();
        if (f) Object.assign(f, { name, ret, params }); else { D.flows.push(newFlow(name, ret, params)); D.cur = D.flows.length - 1; D.sel = null; }
        saveDraw(); drawAll(); if (!f) drawFit();
      } catch (e) { toast(e.message, "err"); }
    } }, { label: "انصراف", fn: closeModal }]);
}

