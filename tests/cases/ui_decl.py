import asyncio,re
from playwright.async_api import async_playwright
SRC='main {\n  decl int r = 1,x, N, i\n  input(x, N)\n  for (i = 1; i <= N; i = i + 1) {\n    r = r* x\n  }\n  output(r)\n}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        pg=await b.new_page(viewport={'width':1400,'height':900}); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        for mode in ('detail','course'):
            for eng in ('fast','slow'):
                await pg.evaluate('(c)=>setProject("t",parseProgram(c),["2","3"])',SRC)
                await pg.evaluate('(m)=>{TRACE_MODE=m; try{localStorage.setItem("fc.tracemode",m)}catch(e){}}',mode)
                if eng=='fast': await pg.evaluate('runFast()')
                else: await pg.evaluate('run()')
                await pg.wait_for_timeout(5000 if eng=='slow' else 1500)
                st=await pg.evaluate('R.status')
                await pg.evaluate('renderTrace()')
                txt=await pg.evaluate("""()=>{const d=document.querySelector('#trace-scroll');return [...d.querySelectorAll('tr')].map(tr=>[...tr.children].map(c=>c.textContent.trim()).join('|')).join('\\n')}""")
                print('=====',mode,eng,st); print(txt[:700])
        print(errs)
asyncio.run(main())
