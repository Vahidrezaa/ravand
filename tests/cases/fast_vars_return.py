"""پس از اجرای سریع: مقدارِ متغیرها، مقدار برگشتیِ تابع در جدول، و برابریِ کامل کامپایلر با مفسر."""
import asyncio, json
from playwright.async_api import async_playwright
M=lambda b,f="": f+"main {\n"+b+"\n}"
G='func int g(int x) {\n output("g", x)\n return(x + 1)\n}\n'
RD="func int rd(int k) {\n decl int v\n input(v)\n return(v * k)\n}\n"
FILL="func void fill(int a[10], int n) {\n decl int i\n for (i = 0; i < n; i = i + 1) {\n  a[i] = i * i\n }\n}\n"
POW="func real power(real a, real b) {\n decl real i; decl real ans = 1\n for (i = 1; i <= b; i = i + 1) {\n  ans = ans * a\n }\n return(ans)\n}\n"
CASES={
 'vars':M(" decl int i; decl int s = 0; decl int a[3]; decl int never\n for (i = 0; i < 5; i = i + 1) {\n  s = s + 1\n  if (i < 3) {\n   a[i] = i\n  }\n }\n decl int z = s + 1\n output(z)"),
 'once':M(" decl int r\n r = g(g(1))\n output(r, round(g(2)))",G),
 'input_in_func':M(" decl int a; decl int b\n a = rd(2)\n b = rd(10)\n output(a, b)",RD),
 'arr_param':M(" decl int a[4]\n fill(a, 4)\n output(a[3])",FILL),
 'init_order':M(" output(power(2, 3))",POW),
 'runtime_error':M(" decl int q = 4; decl int w\n q = q / (q - 4)"),
}
JS='''async ({src,fast,mode})=>{ closeModal(); hideAskDock(); stopRun(); setConvention("course"); S.prog=parseProgram(src); S.inputs=[]; S.flow="main"; TRACE_MODE=mode;
 const bad=validateAll().find(x=>x.level==="error"); if(bad) return "rejected "+bad.msg;
 const orig=compileProgram; if(!fast) window.compileProgram=()=>null; const give=["3","4"];
 runFast(); for(let i=0;i<200;i++){ await new Promise(r=>setTimeout(r,20)); if(R.status==="waiting"){ await new Promise(r=>setTimeout(r,60)); resumeWith(give.shift(),"running"); } else if(R.status==="done") break; }
 window.compileProgram=orig; renderVars();
 const flat=t=>t.rows.map(r=>r.call?[r.call,flat(r.child)]:r.ret!==undefined?"return "+r.ret:r.gap?"gap":r.cells.map(c=>c.v).join("|"));
 return {why:R.slowWhy||"", steps:R.steps, vars:[...document.querySelectorAll("#var-list > *")].map(e=>e.textContent), out:R.lines.map(l=>l.join(" ")), trace:flat(traceTables())}; }'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for name,src in CASES.items():
            for mode in ['course','detail']:
                a=await pg.evaluate(JS,dict(src=src,fast=True,mode=mode)); s=await pg.evaluate(JS,dict(src=src,fast=False,mode=mode))
                why=a.pop('why'); s.pop('why')
                print(name,mode,why or 'compiled','same' if a==s else 'DIFF')
                if a!=s: print(json.dumps(s,ensure_ascii=False))
                print('   ',json.dumps(a,ensure_ascii=False))
        print(errs); await b.close()
asyncio.run(main())
