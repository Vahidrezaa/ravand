function serExpr(e) { return e.text; }
function serCond(c) { return c.k === "concept" ? `"${c.text}"` : serExpr(c.e); }
function serStmt(s, ind) {
  const t = serStmt0(s, ind);
  if (!s.cm) return t;
  const c = " // " + String(s.cm).replace(/\s*\n\s*/g, " "), i = t.indexOf("\n");
  return i < 0 ? t + c : t.slice(0, i) + c + t.slice(i);
}
function serStmt0(s, ind) {
  const pad = "  ".repeat(ind);
  switch (s.k) {
    case "decl": return pad + "decl " + s.text;
    case "input": return pad + "input(" + s.args.join(", ") + ")";
    case "output": return pad + "output(" + s.args.join(", ") + ")";
    case "newline": return pad + "newline";
    case "assign": return pad + serExpr(s.expr);
    case "callstmt": return pad + "call " + serExpr(s.call);
    case "return": return pad + (s.value ? "return(" + serExpr(s.value) + ")" : "return");
    case "break": case "continue": return pad + s.k;
    case "conceptual": return pad + `do "${s.text}"`;
    case "multi": return pad + s.body.map(r => serStmt(r, 0)).join("; "); // سطرهای یک شکل با ؛
    case "if": {
      let out = pad + "if (" + serCond(s.cond) + ") {\n" + s.then.map(x => serStmt(x, ind + 1)).join("\n");
      if (s.else && s.else.length === 1 && s.else[0].k === "if" && s.else[0].elseIf) return out + "\n" + pad + "} else " + serStmt(s.else[0], ind).trimStart();
      if (s.else && s.else.length) out += "\n" + pad + "} else {\n" + s.else.map(x => serStmt(x, ind + 1)).join("\n");
      return out + "\n" + pad + "}";
    }
    case "while": if (s.post) return pad + "do {\n" + s.body.map(x => serStmt(x, ind + 1)).join("\n") + "\n" + pad + "} while (" + serCond(s.cond) + ")";
      return pad + "while (" + serCond(s.cond) + ") {\n" + s.body.map(x => serStmt(x, ind + 1)).join("\n") + "\n" + pad + "}";
    case "for": return pad + `for (${serExpr(s.init)}; ${serExpr(s.cond)}; ${serExpr(s.step)}) {\n` + s.body.map(x => serStmt(x, ind + 1)).join("\n") + "\n" + pad + "}";
  }
  return pad + "?";
}
function serializeProgram(p) {
  const out = [];
  for (const f of p.funcs) {
    out.push(`func ${f.ret} ${f.name}(${f.params.map(x => x.type + " " + x.name + (x.isArr ? "[]" : "")).join(", ")}) {`);
    for (const s of f.body) out.push(serStmt(s, 1));
    out.push("}");
  }
  out.push("main {");
  for (const s of p.main.body) out.push(serStmt(s, 1));
  out.push("}");
  return out.join("\n").replace(/\n{2,}/g, "\n");
}

// ---------- جداسازیِ زمینه‌ای: قرارگیری declها در ابتدای بدنه ----------
// (اعتبارسنجی انجام می‌شود؛ جابه‌جایی خودکار انجام نمی‌شود چون سند می‌گوید «قرارداد» است)



// ---------------- compiler (tree → graph) + graph validator ----------------
