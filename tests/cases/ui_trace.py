import asyncio
from playwright.async_api import async_playwright
APP='file://__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':800}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(500); await pg.click('#wc-start')
        async def run(code,inputs=[]):
            await pg.evaluate('([c,i])=>{setProject("t",parseProgram(c),i);S.speed=5}',[code,inputs])
            await pg.evaluate('run()'); await pg.wait_for_function('R.status==="done"',timeout=8000)
            await pg.click('#side .tabs [data-pane=pane-trace]') if await pg.locator('#side .tabs [data-pane=pane-trace]').count() else None
            return await pg.evaluate('''()=>{const t=traceTables();const f=(t)=>({g:(t.groups||[]).map(g=>g.label+':'+g.span),h:t.head.join('|'),r:t.rows.map(r=>r.call?{call:r.call,child:f(r.child)}:r.ret!==undefined?'ret '+r.ret:r.cells.map(c=>c.v).join('|'))});return f(t)}''')
        import pprint
        # E13-like
        pprint.pprint(await run('main {\n decl int N, i\n input(N)\n i=0\n while (i<=N) {\n  i=i+2\n  if (i<=N) {\n   output(i)\n  }\n }\n}',['5']))
        pprint.pprint(await run('main {\n decl int s = 0, i = 1\n while (i<=3) {\n  s=s+i\n  i=i+1\n }\n output(s)\n}'))
        pprint.pprint(await run('func int sq(int x) {\n return x*x\n}\nmain {\n decl int a, b\n input(a)\n b=sq(a)\n output(b)\n}',['4']))
        pprint.pprint(await run('main {\n decl int A[3] = {5,6}, i\n for (i=0;i<3;i=i+1) {\n  A[i]=i*2\n }\n output("x")\n output(A[2])\n}'))
        await pg.screenshot(path='tr1.png')
        await pg.evaluate('document.querySelector("#opt-condcol").click()'); await pg.wait_for_timeout(100)
        await pg.screenshot(path='tr2.png')
        print(await pg.evaluate('csvText().slice(0,300)'))
        print(await pg.evaluate('exportItems().length'))
        await pg.click('#trace-mode [data-v=detail]'); print(await pg.evaluate('traceTables().head.join("|")'))
        await pg.click('#btn-trace-practice'); await pg.click('#trace-mode [data-v=course]'); print('inputs',await pg.locator('input.practice').count())
        await pg.click('#btn-trace-practice')
        # mobile
        m=await b.new_page(viewport={'width':390,'height':780},is_mobile=True,has_touch=True)
        await m.goto(APP); await m.wait_for_timeout(500); await m.click('#wc-start')
        await m.evaluate('()=>{setProject("t",parseProgram("main {\\n decl int s = 0, i = 1\\n while (i<=3) {\\n  s=s+i\\n  i=i+1\\n }\\n output(s)\\n}"),[]);S.speed=5;run()}')
        await m.wait_for_timeout(1500)
        await m.evaluate('document.querySelector("[data-pane=pane-trace]")?.click()'); await m.wait_for_timeout(300)
        await m.screenshot(path='tr3.png')
        print(errs); await b.close()
asyncio.run(main())
