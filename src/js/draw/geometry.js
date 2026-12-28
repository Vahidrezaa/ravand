/* ---------- geometry ---------- */
function nodeText(n, f) {
  if (n.type === "start") return f.ret ? `${f.name}(${f.params})` : "start";
  if (n.type === "end") return "end";
  if (n.type === "connector") return "";
  if (n.type === "for") { const p = (n.text || "").split(";"); return [0, 1, 2].map(i => (p[i] || "").trim() || "؟").join("; "); }
  if (n.type === "return") return n.text ? "return(" + unwrapRet(n.text.replace(/^return\b/, "")) + ")" : "return";
  return n.text || "؟";
}
function geom(n, f) {
  if (n.type === "connector") return { l: 9, r: 9, h: 18 };
  return shapeBox(n.type, nodeText(n, f));
}
function outPorts(n, g) {
  const m = n.y + g.h / 2;
  if (n.type === "end" || n.type === "return") return [];
  if (n.type === "decision") return [{ port: "true", x: n.x - g.l, y: m, dir: "left" }, { port: "false", x: n.x + g.r, y: m, dir: "right" },
    { port: "true", side: "down", x: n.x, y: n.y + g.h, dir: "down" }]; // True از چپ یا از پایین (مثل حلقه‌ی قدیمی)
  if (n.type === "while") return [{ port: "true", x: n.x, y: n.y + g.h, dir: "down" }, { port: "false", x: n.x + g.r, y: m, dir: "right" }];
  if (n.type === "for" && g.tri != null) return [{ port: "true", x: n.x - g.l + 2 * g.l + g.tri * .4, y: n.y + g.h * .8, dir: "down" }, { port: "false", x: n.x + g.r + 0, y: m, dir: "right" }];
  if (n.type === "for") return [{ port: "true", x: n.x, y: n.y + g.h, dir: "down" }, { port: "false", x: n.x + g.r, y: m, dir: "right" }];
  return [{ port: "next", x: n.x, y: n.y + g.h, dir: "down" }];
}
const isLoop = n => n.type === "for" || n.type === "while";
const findPort = (n, g, e) => outPorts(n, g).find(p => p.port === e.port && (p.side || "") === (e.side || ""));
function backPort(n, g) { return { x: n.x - g.l, y: n.y + g.h * (g.tri != null ? .75 : .5) }; }
/* مسیرِ عمودیِ x (بین y1 و y2) را آن‌قدر به یک طرف می‌برد که از روی هیچ شکلی رد نشود */
function clearLane(x, y1, y2, side, boxes) {
  const top = Math.min(y1, y2), bot = Math.max(y1, y2);
  for (let i = 0; i <= boxes.length; i++) {
    const hit = boxes.find(k => x > k.x1 - 10 && x < k.x2 + 10 && k.y2 > top + 1 && k.y1 < bot - 1);
    if (!hit) break;
    x = side > 0 ? hit.x2 + 18 : hit.x1 - 18;
  }
  return x;
}
/* رسم دستی: وقتی مقصد کنار و کمی بالاتر است، فلش از فاصلهٔ بین دو شکل بالا می‌رود نه از دورِ هر دو */
function gapLane(own, a, b, half, y1, y2, boxes) {
  if (!own || Math.abs(b.x - a.x) > 300 || y2 - y1 > 130) return null; // فقط برای مقصدِ نزدیک؛ دورتر، مسیرِ بیرونی خواناتر است
  const right = b.x > a.x, from = right ? own.x2 : own.x1, to = b.x + (right ? -half : half);
  if ((right ? to - from : from - to) < 12) return null;
  const x = from + (right ? 1 : -1) * Math.min(14, Math.abs(to - from) / 2);
  return clearLane(x, y1, y2, right ? 1 : -1, boxes) === x ? x : null;
}
function route(a, b, inKind, boxes = [], own, half) {
  const P = (x, y) => [x, y], start = P(a.x, a.y);
  const stub = a.dir === "down" ? P(a.x, a.y + 18) : P(a.x + (a.dir === "left" ? -30 : 30), a.y);
  if (inKind === "back") {
    let lx = a.dir === "left" ? Math.min(a.x - 24, b.x - 30) : Math.min(a.x - 90, b.x - 30);
    lx = clearLane(lx, a.dir === "left" ? a.y : stub[1], b.y, -1, boxes);
    return a.dir === "left" ? [start, P(lx, a.y), P(lx, b.y), P(b.x, b.y)] : [start, stub, P(lx, stub[1]), P(lx, b.y), P(b.x, b.y)];
  }
  if (inKind === "conn") {
    const cy = b.y + 9;
    if (a.dir === "down" && Math.abs(a.x - b.x) <= 10 && a.y < b.y) return [start, P(a.x, (a.y + b.y) / 2), P(b.x, (a.y + b.y) / 2), P(b.x, b.y)];
    if (a.y < cy - 9) {
      let x = a.dir === "down" ? a.x : stub[0];
      if (Math.abs(x - b.x) <= 12) return [start, stub, P(stub[0], b.y - 12), P(b.x, b.y - 12), P(b.x, b.y)];
      if (a.dir !== "down") x = clearLane(x, a.y, cy, a.dir === "right" ? 1 : -1, boxes);
      const end = P(b.x + (x < b.x ? -9 : 9), cy);
      return a.dir === "down" ? [start, P(x, cy), end] : [start, P(x, a.y), P(x, cy), end];
    }
    const gx = a.dir === "down" ? gapLane(own, a, b, 9, cy, stub[1], boxes) : null;
    if (gx != null) return [start, stub, P(gx, stub[1]), P(gx, cy), P(b.x + (gx < b.x ? -9 : 9), cy)];
    const left = stub[0] <= b.x;
    const sx = clearLane(left ? Math.min(a.x, b.x) - 100 : Math.max(a.x, b.x) + 100, stub[1], cy, left ? -1 : 1, boxes);
    return [start, stub, P(sx, stub[1]), P(sx, cy), P(b.x + (sx < b.x ? -9 : 9), cy)];
  }
  const t = P(b.x, b.y), side = a.dir === "left" ? -1 : 1;
  if (a.dir === "down" && b.y > a.y + 2) { const my = a.y + Math.min(22, (b.y - a.y) / 2); return [start, P(a.x, my), P(b.x, my), t]; }
  if (a.dir !== "down" && b.y > a.y + 14 && (a.dir === "left" ? b.x < a.x - 10 : b.x > a.x + 10) && clearLane(b.x, a.y, b.y, side, boxes) === b.x) return [start, P(b.x, a.y), t];
  if (a.dir !== "down" && b.y > a.y + 40) { const x = clearLane(stub[0], a.y, b.y - 18, side, boxes); return [start, P(x, a.y), P(x, b.y - 18), P(b.x, b.y - 18), t]; }
  const gx = a.dir === "down" ? gapLane(own, a, b, half || 0, b.y - 18, stub[1], boxes) : null;
  if (gx != null) return [start, stub, P(gx, stub[1]), P(gx, b.y - 18), P(b.x, b.y - 18), t];
  const sx = clearLane(a.dir === "right" ? Math.max(a.x, b.x) + 100 : Math.min(a.x, b.x) - 100, stub[1], b.y - 18, a.dir === "right" ? 1 : -1, boxes);
  return [start, stub, P(sx, stub[1]), P(sx, b.y - 18), P(b.x, b.y - 18), t];
}
function edgePoints(f, e) {
  const a = f.nodes.find(n => n.id === e.from), b = f.nodes.find(n => n.id === e.to);
  if (!a || !b) return null;
  const ga = geom(a, f), gb = geom(b, f), from = findPort(a, ga, e);
  if (!from) return null;
  const inKind = e.in === "back" ? "back" : b.type === "connector" ? "conn" : "top";
  const boxes = f.nodes.filter(n => n !== a && n !== b).map(n => { const g = geom(n, f); return { x1: n.x - g.l, x2: n.x + g.r, y1: n.y, y2: n.y + g.h }; });
  return route(from, inKind === "back" ? backPort(b, gb) : { x: b.x, y: b.y }, inKind, boxes, { x1: a.x - ga.l, x2: a.x + ga.r }, gb.l);
}

