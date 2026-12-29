/* ---------- PWA: نصب روی دستگاه و کار بدون اینترنت (فقط روی http/https) ---------- */
let deferredInstall = null;
function syncInstall() { const a = $("#wc-install"), p = $("#wc-install-sep"); if (a) a.style.display = deferredInstall ? "" : "none"; if (p) p.style.display = deferredInstall ? "" : "none"; }
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; syncInstall(); });
addEventListener("appinstalled", () => { deferredInstall = null; syncInstall(); toast("روند نصب شد.", "ok"); });
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.type === "updated") toast("نسخه‌ی تازه‌ی روند دریافت شد.", "ok", { label: "بارگذاری مجدد", fn: () => refreshApp() }); });
}
document.addEventListener("DOMContentLoaded", () => { init(); afterUpdate(); });

// ================= drawing practice: the student draws, the app only checks =================
const DTYPES = [["start", "شروع"], ["end", "پایان"], ["declare", "تعریف متغیر"], ["input", "ورودی"], ["output", "خروجی"], ["process", "پردازش"],
  ["decision", "شرط"], ["for", "حلقه for"], ["while", "حلقه while"], ["call", "فراخوانی"], ["connector", "دایره اتصال"], ["return", "بازگشت"]];
const DNAME = Object.fromEntries(DTYPES);
const dIcon = t => (CONV.icons && (CONV.icons[t === "declare" ? "decl" : t === "decision" ? "if" : t])) || DICON[t];
const DICON = { start: `<circle cx="17" cy="10" r="8"/><text x="17" y="13" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">start</text>`,
  end: `<circle cx="17" cy="10" r="8"/><text x="17" y="13" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">end</text>`,
  declare: ICONS.decl, input: ICONS.input, output: ICONS.output, process: ICONS.assign, decision: ICONS.if, for: ICONS.for, while: ICONS.while, call: ICONS.call,
  connector: `<circle cx="17" cy="10" r="3.5"/>`, return: `<ellipse cx="17" cy="10" rx="14" ry="8"/><text x="17" y="13" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">return</text>` };

let D = null;
const drawOpen = () => !!D && $("#draw").classList.contains("open");
const dflow = () => D.flows[D.cur];
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const newFlow = (name, ret, params) => ({ name, ret: ret || null, params: params || "", nodes: [], edges: [] });
function saveDraw() { if (D) { store.set("fc.draw." + D.id, { flows: D.flows, attempts: D.attempts, hints: D.hints, nid: D.nid }); store.set("fc.draw.last", D.id); } }
function solvedSet() { return new Set(store.get("fc.draw.solved") || []); }

function loadExercise(id) {
  stopDrawRun();
  const ex = EXERCISES.find(e => e.id === id) || null, d = store.get("fc.draw." + (ex ? ex.id : "free"));
  const ok = d && Array.isArray(d.flows) && d.flows.length && d.flows.every(f => Array.isArray(f.nodes) && Array.isArray(f.edges));
  D = { id: ex ? ex.id : "free", ex, flows: ok ? d.flows : [newFlow("main")], cur: 0, sel: null, selEdge: null, place: null, link: null, drag: null, bad: null,
    attempts: ok ? d.attempts || 0 : 0, hints: ok ? d.hints || 0 : 0, nid: ok ? d.nid || 1000 : 1, undo: [], zoom: 1, panX: 0, panY: 0, names: D ? D.names : false };
  saveDraw(); drawAll(); drawFit(); showResult("");
}
function openDraw(id) {
  stopRun(); closeSheet(); hideHint();
  $("#draw").classList.add("open");
  if (!D || id) loadExercise(id || store.get("fc.draw.last") || "E05");
  else { drawAll(); drawFit(); }
}
function closeDraw() { stopDrawRun(); $("#draw").classList.remove("open"); }

