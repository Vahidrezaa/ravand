/* size + drawing of one shape. (x = centre, y = top) */
/* امضای بلندِ تابع از ویرگول‌ها شکسته می‌شود تا سرِ فلوچارت پهن و بزرگ نشود؛ حدِ عرض در تنظیمات است */
const HEAD_WIDTHS = { narrow: 200, medium: 380, off: Infinity };
function headerWrap(sig) {
  const max = HEAD_WIDTHS[typeof SETTINGS === "object" ? SETTINGS.head : "medium"] || 380;
  const open = sig.indexOf("(");
  if (textWidth(sig) <= max || open < 0 || sig.length - open <= 2) return [sig];
  const out = [sig.slice(0, open + 1)];
  sig.slice(open + 1).split(/(?<=,) /).forEach((part, i) => {
    const last = out[out.length - 1], joined = last + (i && !last.endsWith("(") ? " " : "") + part;
    if (textWidth(joined) <= max) out[out.length - 1] = joined; else out.push(part);
  });
  return out;
}
const svgPoly = (pts, c) => `<polygon class="n-outline" points="${pts.map(p => r1(p[0]) + "," + r1(p[1])).join(" ")}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
const svgRect = (x, y, w, h, c) => `<rect class="n-outline" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
const svgEllipse = (x, m, w, h, c) => `<ellipse class="n-outline" cx="${r1(x)}" cy="${r1(m)}" rx="${r1(w / 2)}" ry="${h / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
/* شکل‌های ساده: متنِ وسط (چند سطری برای چند دستور در یک شکل) */
function boxShape(t, size, outline, dy) {
  const rows = String(t).split("\n").map(r => r.replace(/^"(.*)"$/, "$1"));
  const [w, h] = size(Math.max(0, ...rows.map(r => textWidth(r))), rows.length);
  return { l: w / 2, r: w / 2, h, draw(x, y, c) {
    const l = x - w / 2, r = x + w / 2, b = y + h, m = y + h / 2;
    return outline({ x, y, w, h, l, r, b, m }, c) + rows.map((row, i) => svgText(x, m + (dy || 0) - (rows.length - 1) * 10 + i * 20, row, c.text)).join("");
  } };
}
const wideSize = pad => (maxRow, n) => [Math.max(maxRow + pad, 130), 44 + (n - 1) * 20];
/* کتابخانه‌ی شکل‌ها: قرارداد برای هر نقش یکی از این‌ها را انتخاب می‌کند */
const SHAPE_LIB = {
  rect: t => boxShape(t, wideSize(46), (g, c) => svgRect(g.l, g.y, g.w, g.h, c)),
  declare: t => boxShape(t, wideSize(46), (g, c) => svgRect(g.l, g.y, g.w, g.h, c) + svgLine([[g.l, g.y + 9], [g.r, g.y + 9]], c), 4),
  call: t => boxShape(t, wideSize(46), (g, c) => svgRect(g.l, g.y, g.w, g.h, c) + svgLine([[g.l + 10, g.y], [g.l + 10, g.b]], c) + svgLine([[g.r - 10, g.y], [g.r - 10, g.b]], c)),
  card: t => boxShape(t, wideSize(56), (g, c) => svgPoly([[g.l, g.y + g.h * .42], [g.l + Math.min(g.w * .3, 42), g.y], [g.r, g.y], [g.r, g.b], [g.l, g.b]], c), 4),
  slant: t => boxShape(t, wideSize(46), (g, c) => svgPoly([[g.l + 20, g.y], [g.r, g.y], [g.r - 20, g.b], [g.l, g.b]], c)),
  diamond(t) {
    const clean = t.replace(/^"(.*)"$/, "$1");
    return boxShape(t, () => [Math.max(textWidth(clean) * 1.45 + 40, 120), 60], (g, c) => svgPoly([[g.x, g.y], [g.r, g.m], [g.x, g.b], [g.l, g.m]], c));
  },
  ellipse(t, role) {
    const clean = t.replace(/^"(.*)"$/, "$1");
    if (role === "start" && t !== "start") { // سرِ تابع: امضا بالا (در چند سطر اگر بلند باشد)، start پایین
      const lines = headerWrap(t), n = lines.length;
      if (n === 1) { // امضای کوتاه: همان شکلِ همیشگی
        const w = textWidth(t) + 70, h = 64;
        return { l: w / 2, r: w / 2, h, draw(x, y, c) {
          const m = y + h / 2;
          return svgEllipse(x, m, w, h, c) + svgLine([[x - w / 2, m], [x + w / 2, m]], c) + svgText(x, y + h * .3, t, c.text) + svgText(x, y + h * .72, "start", c.text);
        } };
      }
      const h = 46 + 18 * n, half = h / 2;
      /* بیضی باید هر سطر را در همان ارتفاعی که هست جا بدهد */
      const w = Math.max(...lines.map((s, k) => { const d = Math.min(0.85, (Math.abs(16 + 18 * k - half) + 6) / half); return (textWidth(s) + 14) / Math.sqrt(1 - d * d); }), 110);
      return { l: w / 2, r: w / 2, h, draw(x, y, c) {
        const div = y + h - 27;
        const dw = w * Math.sqrt(1 - Math.pow((div - y - half) / half, 2)); // طولِ خطِ جداکننده در همان ارتفاع
        return svgEllipse(x, y + half, w, h, c) + svgLine([[x - dw / 2, div], [x + dw / 2, div]], c) + lines.map((s, k) => svgText(x, y + 16 + 18 * k, s, c.text)).join("") + svgText(x, div + 13, "start", c.text);
      } };
    }
    return boxShape(t, () => [Math.max(52, textWidth(clean) + 20), 52], (g, c) => svgEllipse(g.x, g.m, g.w, g.h, c));
  },
  stadium(t, role) {
    const clean = t.replace(/^"(.*)"$/, "$1"), two = role === "start" && t !== "start";
    const lines = two ? headerWrap(clean) : [clean], n = lines.length;
    const w = Math.max(Math.max(...lines.map(s => textWidth(s))) + (two ? (n > 1 ? 40 : 60) : 36), 96), h = two ? (n > 1 ? 42 + 18 * n : 60) : 42;
    return { l: w / 2, r: w / 2, h, draw(x, y, c) {
      const m = y + h / 2, div = n > 1 ? y + h - 27 : m, box = `<rect class="n-outline" x="${r1(x - w / 2)}" y="${r1(y)}" width="${r1(w)}" height="${h}" rx="${two ? 24 : h / 2}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="2"/>`;
      return two ? box + svgLine([[x - w / 2, div], [x + w / 2, div]], c) + lines.map((s, k) => svgText(x, n > 1 ? y + 16 + 18 * k : y + h * .28, s, c.text)).join("") + svgText(x, n > 1 ? div + 13 : y + h * .73, "start", c.text) : box + svgText(x, m, clean, c.text);
    } };
  },
  hexagon(text) {
    const parts = text.split("; "), w = Math.max(...parts.map(textWidth)) + 62, h = parts.length === 3 ? 70 : 48;
    return { l: w / 2, r: w / 2, h, draw(x, y, c) {
      const l = x - w / 2, r = x + w / 2, m = y + h / 2, k = 22;
      const box = svgPoly([[l, m], [l + k, y], [r - k, y], [r, m], [r - k, y + h], [l + k, y + h]], c);
      if (parts.length !== 3) return box + svgText(x, m, text, c.text);
      return box + svgText(x, m - 20, parts[0], c.init) + svgText(x, m, parts[1], c.cond) + svgText(x, m + 20, parts[2], c.step);
    } };
  },
  forTri(text) {
    const [init, cond, step] = text.split("; ");
    const rw = Math.max(textWidth(init), textWidth(step)) + 26, tri = textWidth(cond) * 1.45 + 24, h = 60;
    return { l: rw / 2, r: rw / 2 + tri, h, tri, draw(x, y, c) {
      const l = x - rw / 2, j = x + rw / 2, m = y + h / 2;
      return svgRect(l, y, rw, h, c) + svgLine([[l, m], [j, m]], c) + svgPoly([[j, y], [j + tri, m], [j, y + h]], c) +
        svgText(x, y + h * .26, init, c.init) + svgText(x, y + h * .75, step, c.step) + svgText(j + 8 + textWidth(cond) / 2, m, cond, c.cond);
    } };
  },
  pentagon(t) {
    const clean = t.replace(/^"(.*)"$/, "$1"), w = Math.max(textWidth(clean) + 76, 130), h = 46;
    return { l: w / 2, r: w / 2, h, draw(x, y, c) {
      const l = x - w / 2, r = x + w / 2;
      return svgPoly([[l, y], [r - 26, y], [r, y + h / 2], [r - 26, y + h], [l, y + h]], c) + svgLine([[l + 10, y], [l + 10, y + h]], c) + svgText(x - 6, y + h / 2, clean, c.text);
    } };
  },
};
function shapeBox(type, text) { return (SHAPE_LIB[CONV.shapes[type]] || SHAPE_LIB.rect)(text, type); }
