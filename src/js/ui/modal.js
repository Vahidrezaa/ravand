/* ---------- modal / sheet ---------- */
/* «کلیک شبح»: روی صفحه‌ی لمسی مرورگر بلافاصله پس از pointerup یک click تأخیری هم می‌فرستد؛
   اگر همان ضربه شیت/مودال را باز کرده باشد، این click روی کارتی می‌افتد که زیر انگشت است و
   بدون قصد کاربر آن را «انتخاب» می‌کند. armGhost نقطه‌ی ضربه را نگه می‌دارد و click تازه‌ی
   همان نقطه را در بازه‌ی کوتاه بلعیده می‌شود؛ هر pointerdown جدید نگهبان را پاک می‌کند. */
let lastUpPos = null, ghostClick = null;
document.addEventListener("pointerup", ev => { lastUpPos = { x: ev.clientX, y: ev.clientY, t: Date.now() }; }, true);
document.addEventListener("pointerdown", () => { ghostClick = null; }, true);
document.addEventListener("click", ev => {
  const g = ghostClick; ghostClick = null;
  if (!g || Date.now() - g.t > 450) return;
  if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 64) return;
  ev.stopPropagation(); ev.preventDefault();
}, true);
function armGhost() { if (lastUpPos && Date.now() - lastUpPos.t < 250) ghostClick = { x: lastUpPos.x, y: lastUpPos.y, t: Date.now() }; }
let modalOnDismiss = null;
function openModal(title, html, buttons, onDismiss) {
  closeSheet(); armGhost();
  $("#modal-title").textContent = title; $("#modal-body").innerHTML = html;
  const foot = $("#modal-foot"); foot.innerHTML = "";
  for (const b of buttons || []) { const el = document.createElement("button"); el.className = "btn" + (b.primary ? " primary" : ""); el.textContent = b.label; el.onclick = b.fn; foot.appendChild(el); }
  modalOnDismiss = onDismiss || null;
  $("#modal-back").classList.add("open");
  setTimeout(() => { // فوکوس اولیه: اگر خودِ مودال چیزی را فوکوس نکرده باشد (دسترس‌پذیری)
    const box = $("#modal");
    if (box && !box.contains(document.activeElement)) {
      const i = box.querySelector("#modal-body input, #modal-body textarea") || box.querySelector("#modal-foot button.primary") || box.querySelector("button");
      if (i) i.focus();
    }
  }, 60);
}
function closeModal() { modalOnDismiss = null; $("#modal-back").classList.remove("open"); }
function dismissModal() { const f = modalOnDismiss; closeModal(); if (f) f(); }
function openSheet(title, html) { armGhost(); $("#sheet-title").textContent = title; $("#sheet-body").innerHTML = html; $("#sheet").classList.add("open"); $("#sheet-back").style.display = "block"; setTimeout(() => { const box = $("#sheet"); if (box && !box.contains(document.activeElement)) { const b = box.querySelector("button"); if (b) b.focus(); } }, 60); }
function closeSheet() { $("#sheet").classList.remove("open"); $("#sheet-back").style.display = "none"; }
const modalOpen = () => $("#modal-back").classList.contains("open");
/* آیا برنامه‌ی فعلی دستور واقعی دارد؟ (هشدارِ «کنار گذاشته می‌شود» فقط وقت کار واقعی؛ پیام اجرای خالی) */
const progHasWork = p => !!((p.main.body && p.main.body.length) || p.funcs.some(f => f.body && f.body.length));
/* تله‌ی فوکوس: وقتی مودال یا شیت باز است، کلید Tab داخل همان عنصر می‌ماند (دسترس‌پذیری) */
document.addEventListener("keydown", ev => {
  if (ev.key !== "Tab") return;
  const box = modalOpen() ? $("#modal") : ($("#sheet").classList.contains("open") ? $("#sheet") : null);
  if (!box) return;
  const items = [...box.querySelectorAll('button, input, textarea, select, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { ev.preventDefault(); first.focus(); }
});

