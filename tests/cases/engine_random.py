"""مقایسهٔ موتور معمولی و سریع روی برنامه‌های تصادفی (seed ثابت)."""
import asyncio
from playwright.async_api import async_playwright
from randprog import make
CASES = [(seed, *make(seed, course=seed % 2 == 0)) for seed in range(500)]
JS = '''async (cases)=>{
  const bad=[]; let ok=0, err=0;
  for (const [seed,code,inputs] of cases){
    let p, ref;
    try { p=parseProgram(code); } catch(e) { bad.push([seed,"parse",e.message]); continue; }
    try { ref={ok:runToEnd(p,{inputs:inputs.slice(),maxSteps:20000})}; } catch(e) { ref={err:e.message}; }
    if (ref.err && /گام|ورودی کافی نیست/.test(ref.err)) continue; // کمبود ورودی در رابط پرسیده می‌شود، نه خطا
    setProject("r", parseProgram(code), inputs.slice(), undefined, "free"); S.breakpoints.clear(); $("#toast").textContent=""; runFast();
    for (let i=0;i<200 && R.status==="running";i++) await new Promise(r=>setTimeout(r,20));
    const text = R.lines.map(l=>l.join(" ")).join("\\n").replace(/\\n+$/,"");
    if (/پیش از اجرا/.test($("#toast").textContent)) { stopRun(); continue; } // بررسیِ پیش از اجرا در مسیرِ runToEnd نیست
    const same = "ok" in ref ? text === ref.ok.replace(/\\n+$/,"") && !R.error : text.includes(ref.err);
    if (!same) bad.push([seed, text.slice(-80), String("ok" in ref ? ref.ok : ref.err).slice(-80)]);
    else "ok" in ref ? ok++ : err++;
    stopRun();
  }
  return {ok, err, bad};
}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto("file://__APP__"); await pg.wait_for_timeout(500); await pg.click("#wc-start")
        r = await pg.evaluate(JS, [list(c) for c in CASES])
        print("compared enough", r["ok"] + r["err"] > 200)
        print("bad", len(r["bad"]))
        for x in r["bad"][:8]: print(x)
        print(errs); await b.close()
asyncio.run(main())
