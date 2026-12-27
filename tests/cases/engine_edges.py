"""حالت‌های مرزیِ موتور اجرا: برابریِ مفسر و اجرای سریع، مهلتِ اجرای سریع، و کد خروجی."""
import asyncio, json
from playwright.async_api import async_playwright
M=lambda b,f="": f+"main {\n"+b+"\n}"
F="func int f(int x) {\n output(\"f\", x)\n return(x)\n}\n"
CASES={
 'error_in_first_decl':M(" decl int a\n decl int b = a + 1"),
 'error_after_call':M(" decl int r; decl int u\n r = f(1) + u",F),
 'mod_real':M(" decl real a; decl int b = 2\n a %= b"),
 'power_index':M(" decl int a[4] = {5,6,7,8}; decl int n = 1\n output(a[n ^ 1])\n a[2 ^ n] = 9\n output(a[2])"),
 'round_overflow':M(" decl real x = 9007199254740991\n decl int y = 0\n y = round(x * x)"),
 'partial_array':M(" decl int z\n decl int a[3] = {1, a[0] + 1, z}"),
 'decl_in_block':M(" decl int i\n for (i = 0; i < 2; i = i + 1) {\n  decl int w\n  w = i\n  decl int q\n  output(w / (1 - i))\n }\n if (i > 5) {\n  decl int never\n }"),
 'compound_index_once':M(" decl int a[2] = {1, 2}\n a[f(1)] += 10\n output(a[1])",F),
 'static_type_error_after_value':M(" decl int a[2]; decl int u; decl real k = 1\n a[k] = f(3) + u",F),
}
JS='''async ({src,fast})=>{ closeModal(); hideAskDock(); stopRun(); setConvention("free"); S.prog=parseProgram(src); S.inputs=[]; S.flow="main"; S.breakpoints.clear();
 const bad=validateAll().find(x=>x.level==="error"); if(bad) return "rejected "+bad.msg;
 const orig=compileProgram; if(!fast) window.compileProgram=()=>null; runFast(); for(let i=0;i<200&&R.status==="running";i++) await new Promise(r=>setTimeout(r,20)); window.compileProgram=orig; renderVars();
 const all=[]; walkStmts(S.prog.main.body, s=>all.push(s)); S.prog.funcs.forEach(f=>walkStmts(f.body, s=>all.push(s)));
 return {why:R.slowWhy||"", out:R.lines.map(l=>l.join(" ")), at:R.error?all.indexOf(R.error):-1, vars:[...document.querySelectorAll("#var-list > *")].map(e=>e.textContent)}; }'''
LONG="main {\n decl int i; decl int s = 0\n for (i = 0; i < 40000; i = i + 1) {\n  s = s + 1\n }\n output(s)\n}"
# بعد از مکثِ طولانی در اجرای سریعِ مفسری نباید «زمان تمام شد» بیاید
PAUSE='''async (src)=>{ stopRun(); setConvention("free"); S.prog=parseProgram(src); S.inputs=[]; S.breakpoints.clear(); FAST_TIME=1;
 S.breakpoints.add(S.prog.main.body.find(s=>s.k==="for").body[0]); runFast(); while(R.status==="running") await new Promise(r=>setTimeout(r,20));
 await new Promise(r=>setTimeout(r,1300)); S.breakpoints.clear(); S.speed=5; run(); while(R.status==="running") await new Promise(r=>setTimeout(r,50)); FAST_TIME=8; return [R.status, R.lines.map(l=>l.join(" "))]; }'''
CODE='''()=>{ setConvention("free"); const src="main {\\n decl int a = 1; decl int b = 2; decl int c\\n c = ceil(a + b) * 2\\n c = -(-(c))\\n c = round(c / 2.0)\\n c = (a || b) ^ 1\\n output(c)\\n}"; const p=parseProgram(src);
 const o={}; for(const l of ["cpp","py"]) for(const mode of ["natural","exact"]) o[l+"_"+mode]=genCode(p,l,{mode,int32:true}).split("\\n").filter(x=>/c = |import math|--/.test(x)).map(x=>x.trim()); return o; }'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for name,src in CASES.items():
            a=await pg.evaluate(JS,dict(src=src,fast=True)); s=await pg.evaluate(JS,dict(src=src,fast=False))
            if isinstance(a,str): print(name,a); continue
            why=a.pop('why'); s.pop('why')
            print(name, why or 'compiled', 'same' if a==s else 'DIFF')
            if a!=s: print('  interp', json.dumps(s,ensure_ascii=False))
            print('   ',json.dumps(a,ensure_ascii=False))
        print('pause', await pg.evaluate(PAUSE,LONG))
        for k,v in (await pg.evaluate(CODE)).items(): print(k,v)
        print(errs); await b.close()
asyncio.run(main())
