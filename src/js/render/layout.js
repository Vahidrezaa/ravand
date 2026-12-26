/* returns {width,height,nodes,render(palette, hooks)} ; hooks = {cls(stmt,type), plus:boolean, folded:Set, activeLabel(stmt)} */
/* نمایش حلقه‌ها: "new" = شکل‌های for/while (قرارداد فعلی)، "old" = لوزی + دایره‌ی ورودی (اوایل ترم) */
let LOOP_STYLE = "new";
try { if (localStorage.getItem("fc.loops") === "old") LOOP_STYLE = "old"; } catch (e) {}
function layoutFlow(prog, flowName, hooks) {
  hooks = hooks || {};
  const isMain = flowName === "main";
  const f = isMain ? prog.main : prog.funcs.find(x => x.name === flowName);
  const names = new Set(prog.funcs.map(x => x.name));
  const nodes = [], slots = [], edgeInfo = [];
  function leaf(type, text, stmt, extra) {
    const s = shapeBox(type, text);
    return { l: s.l, r: s.r + (extra ? 34 : 0), h: s.h, draw(x, y, c, out) {
      const i = nodes.push({ type, text, stmt, x: x - s.l, y, w: s.l + s.r, h: s.h }) - 1;
      out.n += `<g class="g-node ${hooks.cls ? hooks.cls(stmt, type) : ""}" data-i="${i}">${s.draw(x, y, c)}${extra ? svgText(x + s.r + 18, y + s.h / 2, extra, c.text, 12) : ""}</g>`;
    } };
  }
  const slot = (list, index, x, y) => slots.push({ list, index, x, y });
  const frames = [];
  function jumpBlock(s) {
    const b = leaf(stmtType(s, names), stmtText(s), s), sh = shapeBox("process", s.k);
    return { l: b.l, r: b.r, h: b.h, draw(x, y, c, out) {
      b.draw(x, y, c, out);
      const fr = frames[frames.length - 1];
      if (fr && fr.J.map.has(s)) fr.pts.push({ s, d: fr.J.map.get(s), cx: x, l: x - sh.l, r: x + sh.r, y: y + b.h / 2, bot: y + b.h });
    } };
  }
  /* بدنه‌ی حلقه را می‌کشد و پرش‌هایش را برمی‌گرداند */
  const drawBody = (B, J, x, y, c, out) => {
    const fr = { J, pts: [] }, n0 = nodes.length;
    if (jumpsOn()) frames.push(fr); B.draw(x, y, c, out); if (jumpsOn()) frames.pop();
    // فلش از سمتی بیرون می‌رود که از روی شکلی رد نشود؛ اگر هر دو سمت بسته بود، اول پایین می‌رود
    const inBody = nodes.slice(n0);
    for (const p of fr.pts) {
      const hit = d => inBody.filter(n => n.y < p.y + 3 && n.y + n.h > p.y - 3 && (d < 0 ? n.x + n.w <= p.l + 1 : n.x >= p.r - 1));
      const free = [p.d, -p.d].find(d => !hit(d).length);
      if (free !== undefined) { p.d = free; p.from = [[free < 0 ? p.l : p.r, p.y]]; }
      else { const yy = Math.max(p.bot, ...hit(p.d).map(n => n.y + n.h)) + 6; p.from = [[p.cx, p.bot], [p.cx, yy]]; p.y = yy; }
    }
    return fr.pts;
  };
  const wire = (pts, c, out) => { out.e += svgLine(pts, c); const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
    out.e += svgArrow(b[0], b[1], b[0] > a[0] ? "right" : b[0] < a[0] ? "left" : "down", c); };
  /* a list of statements: an arrow (with a + slot) before every item and after the last one */
  function seq(list, items) {
    items = items || list;
    const bs = items.map(block);
    const l = Math.max(12, ...bs.map(b => b.l)), r = Math.max(12, ...bs.map(b => b.r));
    const h = bs.reduce((a, b) => a + b.h, 0) + GAP * (bs.length + 1);
    return { l, r, h, empty: !bs.length, draw(x, y, c, out) {
      for (let i = 0; i <= bs.length; i++) {
        const cut = jumpsOn() && i > 0 && ends(items[i - 1]); // بعد از پرش خطی نیست
        if (!cut) { out.e += svgLine([[x, y], [x, y + GAP]], c); slot(list, i, x, y + GAP / 2); }
        y += GAP;
        if (i < bs.length) { if (!bs[i].noArrow && !cut) out.e += svgArrow(x, y, "down", c); bs[i].draw(x, y, c, out); y += bs[i].h; }
      }
    } };
  }
  function edge(stmt, label, pts, c, out, arrow) {
    const a = hooks.activeLabel && hooks.activeLabel(stmt) === label;
    const ei = hooks.deferEdges ? ` data-ei="${edgeInfo.push({ stmt, label }) - 1}"` : "";
    out.e += `<g class="g-edge${a ? " active-run" : ""}"${ei}>${svgLine(pts, c)}${arrow ? svgArrow(pts[pts.length - 1][0], pts[pts.length - 1][1], arrow, c) : ""}</g>`;
  }
  const lbl = (x, y, t, c) => svgText(x, y, condLabel(t), t ? c.t : c.f, CONV.labels.t === "True" ? 12 : 14);
  function block(s) {
    if ((s.k === "if" || s.k === "while" || s.k === "for") && hooks.folded && hooks.folded.has(s))
      return leaf(s.k === "if" || LOOP_STYLE === "old" ? "decision" : s.k, s.k === "for" && LOOP_STYLE !== "old" ? [s.init.text, s.cond.text, s.step.text].join("; ") : s.k === "for" ? s.cond.text : condText(s.cond), s, "⊕");
    if (s.k === "if") {
      const d = shapeBox("decision", condText(s.cond)), A = seq(s.then), B = seq(s.else || (s.else = []));
      const oa = Math.max(d.l + 30, A.r + 20), ob = Math.max(d.r + 30, B.l + 20), H = Math.max(A.h, B.h);
      const split = CONV.mergeDot ? 0 : 10; // استاندارد: دو خط در یک نقطه به هم نمی‌رسند
      return { l: Math.max(oa + A.l, d.l), r: Math.max(ob + B.r, d.r), h: d.h + H + 14 + split, draw(x, y, c, out) {
        const i = nodes.push({ type: "decision", stmt: s, x: x - d.l, y, w: d.l + d.r, h: d.h }) - 1;
        out.n += `<g class="g-node ${hooks.cls ? hooks.cls(s, "decision") : ""}" data-i="${i}">${d.draw(x, y, c)}</g>`;
        const top = y + d.h, cy = y + d.h + H + 8;
        const endA = jumpsOn() && endsList(s.then), endB = jumpsOn() && endsList(s.else), one = endA || endB;
        for (const [sign, off, br, label, side] of [[-1, oa, A, "true", d.l], [1, ob, B, "false", d.r]]) {
          const bx = x + sign * off;
          edge(s, label, [[x + sign * side, y + d.h / 2], [bx, y + d.h / 2], [bx, top]], c, out);
          br.draw(bx, top, c, out);
          const ey = sign > 0 ? cy + split : cy; // خطِ رو به راست بدون فلش، خطِ رو به چپ با فلش
          if (!(sign < 0 ? endA : endB)) edge(s, label, [[bx, top + br.h], [bx, ey], [x + sign * (CONV.mergeDot && !one ? 6 : 0), ey]], c, out, one ? null : CONV.mergeDot ? (sign < 0 ? "right" : "left") : sign > 0 ? "left" : null);
          out.n += lbl(x + sign * (side + 18), y + d.h / 2 - 10, sign < 0, c);
        }
        if (CONV.mergeDot && !one) out.n += `<circle class="n-outline" cx="${r1(x)}" cy="${r1(cy)}" r="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
        if (!(endA && endB)) out.e += svgLine([[x, one ? (endA ? cy + split : cy) : cy + (CONV.mergeDot ? 6 : 0)], [x, y + d.h + H + 14 + split]], c);
      } };
    }
    if (s.k === "while" && s.post) { // do-while: اول بدنه، بعد لوزی؛ True به بالای بدنه برمی‌گردد
      const d = shapeBox("decision", condText(s.cond)), B = seq(s.body), dot = CONV.mergeDot;
      const J = jumpSides(s.body);
      const L = Math.max(B.l, d.l) + 30, R = Math.max(B.r, d.r) + (J.br || J.cr ? 26 : 8);
      return { l: L + 4 + (J.bl ? 18 : 0), r: R, h: 24 + B.h + d.h + 28, noArrow: true, draw(x, y, c, out) {
        const joinY = y + 10, top = y + 24 + B.h, m = top + d.h / 2;
        if (dot) {
          out.n += `<circle class="n-outline" cx="${r1(x)}" cy="${r1(joinY)}" r="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
          out.e += svgLine([[x, y], [x, joinY - 6]], c) + svgArrow(x, joinY - 6, "down", c) + svgLine([[x, joinY + 6], [x, y + 24]], c);
        } else out.e += svgLine([[x, y], [x, y + 24]], c);
        out.e += svgArrow(x, y + 24, "down", c);
        for (const p of drawBody(B, J, x, y + 24, c, out)) {
          const brk = p.s.k === "break", X = brk ? (p.d < 0 ? x - L - 14 : x + R - 6) : (p.d < 0 ? x - L + 12 : x + R - 14), ty = brk ? top + d.h + 18 : top - 12;
          wire([...p.from, [X, p.y], [X, ty], [x, ty]], c, out);
        }
        const i = nodes.push({ type: "decision", stmt: s, x: x - d.l, y: top, w: d.l + d.r, h: d.h }) - 1;
        out.n += `<g class="g-node ${hooks.cls ? hooks.cls(s, "decision") : ""}" data-i="${i}">${d.draw(x, top, c)}</g>`;
        const bx = x - (dot ? 6 : 0);
        edge(s, "true", [[x - d.l, m], [x - L, m], [x - L, joinY], [bx, joinY]], c, out, "right");
        edge(s, "false", [[x, top + d.h], [x, top + d.h + 28]], c, out);
        out.n += lbl(x - d.l - 18, m - 10, true, c) + lbl(x + 24, top + d.h + 12, false, c);
      } };
    }
    if ((s.k === "while" || s.k === "for") && LOOP_STYLE === "old") {
      // نمایش قدیمی: [init] → ○ → ◇ شرط → (True) بدنه [→ update] → برگشت به ○ ؛ False از نوک راست
      const d = shapeBox("decision", s.k === "for" ? s.cond.text : condText(s.cond)), B = seq(s.body);
      const ini = s.k === "for" ? shapeBox("process", s.init.text) : null, upd = s.k === "for" ? shapeBox("process", s.step.text) : null;
      const L = Math.max(B.l, d.l, ini ? ini.l : 0, upd ? upd.l : 0) + 30, R = Math.max(B.r, d.r, ini ? ini.r : 0, upd ? upd.r : 0) + 30;
      const iH = ini ? ini.h + 18 : 0, uH = upd ? GAP + upd.h : 0, J = jumpSides(s.body);
      return { l: L + 4 + (J.bl ? 18 : 0), r: R + 8, h: iH + 12 + 22 + d.h + B.h + uH + 12 + 28, draw(x, y, c, out) {
        const put = (sh, type, yy) => { const i = nodes.push({ type, stmt: s, x: x - sh.l, y: yy, w: sh.l + sh.r, h: sh.h }) - 1;
          out.n += `<g class="g-node ${hooks.cls ? hooks.cls(s, type) : ""}" data-i="${i}">${sh.draw(x, yy, c)}</g>`; };
        let cy = y;
        if (ini) { put(ini, "process", y); out.e += svgLine([[x, y + ini.h], [x, y + ini.h + 18]], c) + svgArrow(x, y + ini.h + 18, "down", c); cy += iH; }
        const mid = cy + 6, dy = cy + 34;
        out.n += `<circle class="n-outline" cx="${r1(x)}" cy="${r1(mid)}" r="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
        out.e += svgLine([[x, cy + 12], [x, dy]], c) + svgArrow(x, dy, "down", c);
        put(d, "decision", dy);
        const top = dy + d.h, bb = top + B.h;
        out.n += lbl(x + 22, top + 11, true, c);
        for (const p of drawBody(B, J, x, top, c, out)) {
          const ly0 = bb + uH + 12;
          if (p.s.k === "break") { if (p.d > 0) wire([...p.from, [x + R, p.y]], c, out); else wire([...p.from, [x - L - 14, p.y], [x - L - 14, ly0 + 22], [x, ly0 + 22]], c, out); }
          else if (upd) { const X = x + p.d * ((p.d < 0 ? L : R) - 12); wire([...p.from, [X, p.y], [X, bb + GAP / 2], [x, bb + GAP / 2]], c, out); }
          else if (p.d < 0) wire([...p.from, [x - L, p.y]], c, out);
          else wire([...p.from, [x + R - 12, p.y], [x + R - 12, ly0], [x, ly0]], c, out);
        }
        let by = bb;
        if (upd) { out.e += svgLine([[x, bb], [x, bb + GAP]], c) + svgArrow(x, bb + GAP, "down", c); put(upd, "process", bb + GAP); by = bb + GAP + upd.h; }
        const ly = by + 12;
        if (!(jumpsOn() && endsList(s.body) && !J.cont)) out.e += svgLine([[x, by], [x, ly], [x - L, ly], [x - L, mid], [x - 6, mid]], c) + svgArrow(x - 6, mid, "right", c);
        edge(s, "false", [[x + d.r, dy + d.h / 2], [x + R, dy + d.h / 2], [x + R, ly + 16], [x, ly + 16], [x, ly + 28]], c, out);
        out.n += lbl(x + d.r + 20, dy + d.h / 2 - 10, false, c);
      } };
    }
    if (s.k === "while" || s.k === "for") {
      const head = shapeBox(s.k, s.k === "for" ? [s.init.text, s.cond.text, s.step.text].join("; ") : condText(s.cond)), B = seq(s.body);
      const tri = head.tri != null; // شکلِ for درسی: خروجی True از پایینِ مثلث و برگشت به ردیفِ update
      const L = Math.max(B.l, head.l) + 28, R = Math.max(B.r, head.r) + 28, lead = tri ? 14 : 0, hh = head.h;
      const pre = CONV.loopJoin ? 18 : 0; // جای پیوستنِ خطِ برگشت بالای شکل
      const J = jumpSides(s.body);
      return { l: L + 4 + (J.bl ? 18 : 0), r: R + 8, h: pre + hh + lead + B.h + 40, noArrow: !!pre, draw(x, y, c, out) {
        const joinY = y + pre / 2;
        if (pre) { out.e += svgLine([[x, y], [x, y + pre]], c) + svgArrow(x, y + pre, "down", c); y += pre; }
        const i = nodes.push({ type: s.k, stmt: s, x: x - head.l, y, w: head.l + head.r, h: hh }) - 1;
        out.n += `<g class="g-node ${hooks.cls ? hooks.cls(s, s.k) : ""}" data-i="${i}">${head.draw(x, y, c)}</g>`;
        const top = y + hh + lead, bb = top + B.h, m = y + hh / 2, back = tri ? y + hh * .75 : m;
        if (tri) {
          const tx = x + head.l + head.tri * .25, ty = y + hh - hh / 8;
          edge(s, "true", [[tx, ty], [tx, y + hh + 8], [x, y + hh + 8], [x, top]], c, out);
          out.n += lbl(tx + 22, y + hh + 2, true, c);
        } else { edge(s, "true", [[x, y + hh], [x, top]], c, out); out.n += lbl(x + 22, y + hh + 11, true, c); }
        for (const p of drawBody(B, J, x, top, c, out)) {
          if (p.s.k === "break") { if (p.d > 0) wire([...p.from, [x + R, p.y]], c, out); else wire([...p.from, [x - L - 14, p.y], [x - L - 14, bb + 34], [x, bb + 34]], c, out); }
          else if (p.d < 0) wire([...p.from, [x - L, p.y]], c, out);
          else wire([...p.from, [x + R - 12, p.y], [x + R - 12, bb + 12], [x, bb + 12]], c, out);
        }
        const bx = pre ? x : x - head.l, by = pre ? joinY : back;
        if (!(jumpsOn() && endsList(s.body) && !J.cont)) out.e += svgLine([[x, bb], [x, bb + 12], [x - L, bb + 12], [x - L, by], [bx, by]], c) + svgArrow(bx, by, "right", c);
        edge(s, "false", [[x + head.r, m], [x + R, m], [x + R, bb + 28], [x, bb + 28], [x, bb + 40]], c, out);
        out.n += lbl(x + head.r + 20, m - 10, false, c);
      } };
    }
    return isJump(s) ? jumpBlock(s) : leaf(stmtType(s, names), stmtText(s), s);
  }
  const { items, ret } = splitReturn(f.body, isMain);
  const start = leaf("start", isMain ? "start" : funcHeader(f), null);
  const body = seq(f.body, items);
  const end = leaf(isMain ? "end" : "return", isMain ? "end" : ret ? stmtText(ret) : "return", ret);
  const M = 30, l = Math.max(start.l, body.l, end.l), r = Math.max(start.r, body.r, end.r);
  const CM_FULL = 200, CM_GAP = 28, CM_ICON = 28;
  const isFold = x => !!(hooks.cmFold && hooks.cmFold(x));
  const cmAllFolded = (() => { let all = true, any = false; walkStmts(f.body, x => { if (x.cm) { any = true; if (!isFold(x)) all = false; } }); return any && all; })();
  const CM_W = cmAllFolded ? CM_ICON : CM_FULL;
  const withCm = !!hooks.comments && (() => { let any = false; walkStmts(f.body, x => { if (x.cm) any = true; }); return any; })();
  const width = l + r + M * 2 + (withCm ? CM_GAP + CM_W : 0), height = start.h + body.h + end.h + M * 2;
  function noteLines(t) {
    const words = String(t).split(/\s+/), lines = []; let cur = "";
    for (const w of words) { if (cur && (cur + " " + w).length > 27) { lines.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
    if (cur) lines.push(cur);
    if (lines.length > 5) { lines.length = 5; lines[4] = lines[4].slice(0, 24) + "…"; }
    return lines;
  }
  function renderNotes(c, out) {
    const col = l + M + r + CM_GAP, seen = new Set(); let last = -1e9, boxes = "";
    const list = nodes.map((n, i) => ({ n, i })).filter(o => o.n.stmt && o.n.stmt.cm).sort((a, b) => a.n.y - b.n.y);
    for (const { n, i } of list) {
      if (seen.has(n.stmt)) continue; seen.add(n.stmt);
      const folded = isFold(n.stmt), ls = folded ? [] : noteLines(n.stmt.cm), h = folded ? CM_ICON : ls.length * 17 + 12, cy = n.y + n.h / 2;
      const y0 = Math.max(cy - h / 2, last + 8); last = y0 + h;
      const dot = `<circle cx="${r1(n.x + n.w)}" cy="${r1(cy)}" r="3" fill="rgba(190,140,20,.9)"/>`;
      out.e += `<polyline points="${r1(n.x + n.w)},${r1(cy)} ${r1(col - 14)},${r1(cy)} ${r1(col)},${r1(y0 + h / 2)}" fill="none" stroke="rgba(190,140,20,.7)" stroke-width="1.3" stroke-dasharray="4 3"/>` + dot;
      if (folded) {
        const cx = col + CM_ICON / 2, cyy = y0 + h / 2;
        boxes += `<g class="cm-note cm-toggle" data-i="${i}" style="cursor:pointer"><title>${esc(n.stmt.cm)}</title><circle cx="${r1(cx)}" cy="${r1(cyy)}" r="13" fill="rgba(245,190,40,.28)" stroke="rgba(190,140,20,.85)"/><path d="M${r1(cx - 6)} ${r1(cyy - 4)}h12M${r1(cx - 6)} ${r1(cyy)}h12M${r1(cx - 6)} ${r1(cyy + 4)}h7" stroke="rgba(150,105,10,.95)" stroke-width="1.6" stroke-linecap="round" fill="none"/></g>`;
        continue;
      }
      const fa = FA_RE.test(n.stmt.cm), tx = fa ? col + CM_W - 10 : col + 10, tgx = fa ? col + 14 : col + CM_W - 14;
      boxes += `<g class="cm-note" data-i="${i}" style="cursor:pointer"><rect x="${r1(col)}" y="${r1(y0)}" width="${CM_W}" height="${r1(h)}" rx="8" fill="rgba(245,190,40,.16)" stroke="rgba(190,140,20,.75)" stroke-dasharray="5 3"/>` +
        `<g class="cm-toggle" data-i="${i}"><title>جمع کردن کامنت</title><circle cx="${r1(tgx)}" cy="${r1(y0 + 12)}" r="9" fill="rgba(245,190,40,.0)"/><path d="M${r1(tgx - 4)} ${r1(y0 + 12)}h8" stroke="rgba(150,105,10,.9)" stroke-width="1.8" stroke-linecap="round"/></g>` +
        ls.map((t, k) => `<text x="${r1(tx)}" y="${r1(y0 + 6 + 17 * k + 9)}" text-anchor="start" dominant-baseline="central" font-family="${fa ? "Vazirmatn, sans-serif" : "'JetBrains Mono', monospace"}" font-size="12" direction="${fa ? "rtl" : "ltr"}" fill="${c.text}">${esc(t)}</text>`).join("") + `</g>`;
    }
    return boxes;
  }
  function render(c) {
    nodes.length = 0; slots.length = 0;
    const out = { e: "", n: "" }, x = l + M;
    start.draw(x, M, c, out);
    body.draw(x, M + start.h, c, out);
    const y = M + start.h + body.h;
    out.e += svgArrow(x, y, "down", c);
    end.draw(x, y, c, out);
    let plus = "";
    if (hooks.plus) slots.forEach((s, i) => {
      // دایره‌ی درج: ناحیه‌ی لمس بزرگ تا در زوم‌های کم هم قابل کلیک باشد
      plus += `<g class="plus" data-slot="${i}"><circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="19" fill="transparent" stroke="none"/><circle class="dot" cx="${r1(s.x)}" cy="${r1(s.y)}" r="9"/><path d="M${r1(s.x - 4.5)} ${r1(s.y)}h9M${r1(s.x)} ${r1(s.y - 4.5)}v9"/></g>`;
    });
    const notes = withCm ? renderNotes(c, out) : "";
    return out.e + out.n + notes + plus;
  }
  return { width: Math.ceil(width), height: Math.ceil(height), nodes, slots, edgeInfo, render };
}

// ---------------- static checks + interpreter ----------------
class RunError extends Error {
  constructor(message, stmt, flow) { super(message); this.stmt = stmt; this.flow = flow; }
}
const BUILTIN = { sqrt: 1, abs: 1, ceil: 1, round: 1, min: 2, max: 2 }; // تابع کاربر با همین نام، اولویت دارد
const RESERVED = new Set(["if", "else", "while", "for", "return", "input", "output", "newline", "int", "real", "void", "func", "main", "decl", "call", "do", "sqrt"]);
