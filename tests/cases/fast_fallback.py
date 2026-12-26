"""اجرای سریع: تعریف‌ها در موتور کامپایلری، برابریِ نتیجه با مفسر، و پیامِ دلیل هنگام برگشت به مفسر."""
import asyncio, json
from playwright.async_api import async_playwright
M=lambda b,f="": f+"main {\n"+b+"\n}"
CASES={
 'multi_decl':M(" output(power(2, 10))","func real power(real a, real b) {\n decl real i; decl real ans = 1\n for (i = 1; i <= b; i = i + 1) {\n  ans = ans * a\n }\n return(ans)\n}\n"),
 'multi_mid':M(" decl int i = 3\n output(i)\n decl int j = i + 1; decl int k = j * 2\n output(j, k)"),
 'late_arr':M(" decl int n = 2\n n = n + 1\n decl int a[3] = {1,2,3}; decl int s = 0\n s = a[0] + a[2] + n\n output(s)"),
 'in_loop':M(" decl int i\n for (i = 0; i < 3; i = i + 1) {\n  decl int q = i * 2; decl int w\n  w = q + 1\n  output(w)\n }"),
 'loop_uninit':M(" decl int i = 0\n while (i < 3) {\n  decl int q\n  if (i == 0) {\n   q = 5\n  }\n  output(q)\n  i = i + 1\n }"),
 'before':M(" j = 1\n decl int j = 2\n output(j)"),
 'big_int':M(" decl real x\n x = 1000000000000000000000\n output(x)"),
 'askcond':M(' if ("ready?") {\n  output(1)\n }'),
}
JS='''async ({src,conv})=>{ setConvention(conv); let p; try{p=parseProgram(src)}catch(e){return "parse: "+e.message}
 S.prog=p; const bad=validateAll().find(x=>x.level==="error"); if(bad) return "rejected";
 const run=async fast=>{ closeModal(); hideAskDock(); stopRun(); openInTab("x",parseProgram(src),[]); const orig=compileProgram; if(!fast) window.compileProgram=()=>null;
   runFast(); for(let i=0;i<200&&R.status==="running";i++) await new Promise(r=>setTimeout(r,20)); window.compileProgram=orig;
   return {why:R.slowWhy||"", out:JSON.stringify([R.status,R.steps,R.lines,(R.inits||[]).map(r=>[r.name,r.val])])}; };
 const a=await run(true), b=await run(false);
 return [a.why||"compiled", a.out===b.out?"same":"DIFF "+a.out+" / "+b.out]; }'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for conv in ['course','free']:
            for k,src in CASES.items():
                print(conv,k,json.dumps(await pg.evaluate(JS,{'src':src,'conv':conv}),ensure_ascii=False)[:300])
        await pg.evaluate('(c)=>{closeModal(); hideAskDock(); stopRun(); setConvention("course"); openInTab("b",parseProgram(c),[]); S.breakpoints.add({}); runFast()}',CASES['multi_mid']); await pg.wait_for_timeout(700)
        print(await pg.evaluate('[document.querySelector("#run-note").hidden, document.querySelector("#run-note").textContent.includes("نقطه‌توقف")]'))
        print(errs); await b.close()
asyncio.run(main())
