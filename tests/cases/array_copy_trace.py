"""B = f(): برای خانه‌های خالی ردیفِ ردیابی ساخته نمی‌شود؛ هر دو موتور."""
import asyncio
from playwright.async_api import async_playwright
SRC="func real[] f(int n) {\n decl int i\n decl real T[100]\n for (i = 0; i < n; i = i + 1) {\n input(T[i])\n }\n return(T)\n}\nmain {\n decl real A[100]\n A = f(3)\n output(A[2])\n}"
JS='''async(src)=>{const stat=()=>{const a=R.rows.filter(r=>r.kind==="assign"&&/^A\\[/.test(r.name)); return a.map(r=>r.name+"="+r.val).join(" ")+" ; "+[...document.querySelectorAll("#pane-trace td")].map(c=>c.innerText).filter(t=>t.includes("[۱۰۰]")).join("/")};
 const out=[]; for(const fast of [true,false]){ setProject("t",parseProgram(src),["1","2","3"]); S.speed=5; fast?runFast():run();
  for(let i=0;i<400&&R.status!=="done";i++) await new Promise(r=>setTimeout(r,20)); renderTrace(); out.push((fast?"fast ":"step ")+R.status+" ; "+stat()); stopRun()} return out}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.click('#side .tabs [data-pane=pane-trace]')
        for x in await pg.evaluate(JS,SRC): print(x)
        print(errs); await b.close()
asyncio.run(main())
