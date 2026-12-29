/* ---------- منوی آیتم (لمسِ طولانی، راست‌کلیک، ⋮) و جابه‌جایی با کشیدن ---------- */
let itemMenuEl = null, itemMenuFrom = null;
function closeItemMenu(restoreFocus) {
  if (!itemMenuEl) return;
  itemMenuEl.remove(); itemMenuEl = null;
  if (restoreFocus && itemMenuFrom && itemMenuFrom.isConnected) itemMenuFrom.focus();
}
/* items: [{label, icon, fn, danger}] ؛ false/null نادیده گرفته می‌شود و "-" خط جداکننده است */
function openItemMenu(anchor, title, items, keyboard) {
  closeItemMenu();
  items = items.filter(Boolean);
  if (!items.length) return;
  hideHint();
  const back = document.createElement("div"); back.className = "imenu-back";
  const box = document.createElement("div"); box.className = "menu imenu"; box.setAttribute("role", "menu"); box.setAttribute("aria-label", title);
  box.innerHTML = `<div class="m-title"><bdi>${esc(title)}</bdi></div>`;
  for (const it of items) {
    if (it === "-") { box.insertAdjacentHTML("beforeend", '<div class="m-sep"></div>'); continue; }
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem"); if (it.danger) b.className = "danger";
    b.innerHTML = `<span class="m-ic">${it.icon ? ic(it.icon) : ""}</span><span>${esc(it.label)}</span>`;
    b.onclick = () => { closeItemMenu(); it.fn(); };
    box.appendChild(b);
  }
  back.appendChild(box); document.body.appendChild(back);
  itemMenuEl = back; itemMenuFrom = anchor;
  back.onclick = ev => { if (ev.target === back) closeItemMenu(); };
  back.oncontextmenu = ev => { ev.preventDefault(); if (ev.target === back) closeItemMenu(); };
  const a = anchor.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
  const vw = document.documentElement.clientWidth, vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  box.style.left = Math.max(8, Math.min(a.right - w, vw - w - 8)) + "px";
  box.style.top = Math.max(8, a.bottom + 4 + h <= vh - 8 ? a.bottom + 4 : a.top - h - 4 >= 8 ? a.top - h - 4 : vh - h - 8) + "px";
  if (keyboard) box.querySelector("button").focus();
}
document.addEventListener("keydown", ev => {
  if (!itemMenuEl) return;
  const bs = [...itemMenuEl.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
  if (ev.key === "Escape" || ev.key === "Tab") closeItemMenu(true);
  else if (ev.key === "ArrowDown") bs[(i + 1) % bs.length].focus();
  else if (ev.key === "ArrowUp") bs[(i <= 0 ? bs.length : i) - 1].focus();
  else if (ev.key === "Enter" || ev.key === " ") { ev.stopPropagation(); return; }
  ev.preventDefault(); ev.stopPropagation();
}, true);
window.addEventListener("resize", () => closeItemMenu());

/* کلیکی که مرورگر پس از برداشتنِ انگشت/موس می‌سازد (بعد از لمسِ طولانی یا کشیدن) نباید کاری کند */
let swallowUntil = 0;
document.addEventListener("click", ev => { if (Date.now() < swallowUntil) { swallowUntil = 0; ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener("pointerdown", () => { swallowUntil = 0; }, true);

const LONG_PRESS = 450;
/* el: آیتم. menu: () => ({title, items}). drag (اختیاری): {box, selector, drop(from, to)} — شماره‌ها در میان آیتم‌های selector. */
function bindItem(el, { menu, drag }) {
  el.classList.add("pressable");
  let lifted = false, live = false, liftNow = null;
  const open = keyboard => { const m = menu(); openItemMenu(el, m.title, m.items, keyboard); };
  el.addEventListener("contextmenu", ev => { ev.preventDefault(); if (!live) open(ev.button !== 2); else if (liftNow) liftNow(); }); // لمسِ طولانیِ خودِ مرورگر (اندروید) زودتر رسید
  el.addEventListener("touchmove", ev => { if (lifted) ev.preventDefault(); }, { passive: false }); // پس از لمسِ طولانی، نوار اسکرول نشود
  el.addEventListener("dragstart", ev => ev.preventDefault());
  el.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || live || ev.target.closest("[data-a], .dt-x")) return;
    const touch = ev.pointerType !== "mouse", x0 = ev.clientX, y0 = ev.clientY, id = ev.pointerId;
    let dragging = false, from = -1, grab = 0, lx = 0, ly = 0, lastX = x0, scroller = 0;
    const list = () => [...drag.box.querySelectorAll(drag.selector)];
    const lift = () => { if (lifted) return; lifted = true; el.classList.add("lifted"); try { navigator.vibrate && navigator.vibrate(15); } catch (e) {} };
    const timer = touch ? setTimeout(lift, LONG_PRESS) : 0;
    liftNow = touch ? lift : null;
    live = true;
    const place = x => { // آیتم زیر انگشت می‌رود و جای خالی‌اش با عبور از وسطِ همسایه‌ها جابه‌جا می‌شود
      el.style.transform = "";
      const rtl = getComputedStyle(drag.box).direction === "rtl", w = el.getBoundingClientRect().width, c = x - grab + w / 2;
      const others = list().filter(o => o !== el);
      const to = others.filter(o => { const r = o.getBoundingClientRect(), m = r.left + r.width / 2; return rtl ? m > c : m < c; }).length;
      if (to !== list().indexOf(el) && others.length) {
        if (to < others.length) others[to].before(el); else others[others.length - 1].after(el);
      }
      el.style.transform = `translateX(${x - grab - el.getBoundingClientRect().left}px)`;
    };
    const move = e => {
      if (e.pointerId !== id) return;
      const dist = Math.hypot(e.clientX - x0, e.clientY - y0); lastX = e.clientX;
      if (!dragging) {
        if (touch && !lifted) { if (dist > 8) end(); return; } // حرکتِ پیش از لمسِ طولانی = اسکرولِ معمولی
        if (dist < (touch ? 8 : 5) || !drag || !el.matches(drag.selector) || list().length < 2) return;
        dragging = true; from = list().indexOf(el); grab = x0 - el.getBoundingClientRect().left; el.classList.add("lifted", "dragging");
        scroller = setInterval(() => { // نزدیکِ لبه‌ها نوار خودش اسکرول می‌شود
          const r = drag.box.getBoundingClientRect(), d = lastX < r.left + 36 ? -8 : lastX > r.right - 36 ? 8 : 0;
          if (d && el.isConnected) { const s = drag.box.scrollLeft; drag.box.scrollLeft += d; if (s !== drag.box.scrollLeft) place(lastX); }
        }, 30);
      }
      e.preventDefault();
      if (!el.isConnected) return end();
      place(e.clientX);
    };
    const end = e => {
      if (e && e.pointerId !== id) return;
      clearTimeout(timer); clearInterval(scroller);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      const wasLifted = lifted; lifted = false; live = false; liftNow = null;
      el.classList.remove("lifted", "dragging"); el.style.transform = "";
      if (dragging) {
        swallowUntil = Date.now() + 400;
        const to = el.isConnected ? list().indexOf(el) : -1;
        if (to >= 0 && to !== from) drag.drop(from, to);
      } else if (wasLifted && e) { swallowUntil = Date.now() + 400; if (el.isConnected) open(false); }
    };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  });
}
/* دکمه‌ی ⋮ درونِ یک آیتم */
const moreDots = label => `<span class="x more" data-a="menu" role="button" tabindex="0" aria-haspopup="menu" aria-label="${attr(label)}" title="${attr(label)}">⋮</span>`;
function bindDots(el, menu) {
  const d = el.querySelector('[data-a="menu"]'); if (!d) return;
  const go = kb => { const m = menu(); openItemMenu(d, m.title, m.items, kb); };
  d.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); go(ev.detail === 0); });
  d.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); go(true); } });
}
/* گزینه‌های «انتقال» (جایگزینِ کشیدن برای صفحه‌کلید) */
function moveItems(box, i, n, move) {
  const rtl = getComputedStyle(box).direction === "rtl";
  return [i > 0 && { label: rtl ? "انتقال به راست" : "انتقال به چپ", icon: rtl ? "arrowR" : "arrowL", fn: () => move(i, i - 1) },
    i < n - 1 && { label: rtl ? "انتقال به چپ" : "انتقال به راست", icon: rtl ? "arrowL" : "arrowR", fn: () => move(i, i + 1) }];
}
const moveInArray = (a, from, to) => { a.splice(to, 0, ...a.splice(from, 1)); };
