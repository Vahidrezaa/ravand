import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.wait_for_timeout(500)
            await pg.evaluate('localStorage.setItem("fc.nostart","1");localStorage.removeItem("fc.hints")')
            await pg.reload(); await pg.wait_for_timeout(500)
            if name=='d':
                await pg.click('#btn-fit'); 
                print('hint1',await pg.evaluate('[document.querySelector("#first-hint").className,document.querySelector("#first-hint").textContent]'))
                await pg.evaluate('document.querySelector("#first-hint").className=""')
                await pg.click('#btn-fit')
                print('hint2 (should be no show)',await pg.evaluate('document.querySelector("#first-hint").className'))
            else:
                await pg.click('#mr-step'); print('mhint',await pg.evaluate('document.querySelector("#first-hint").className'))
            await pg.evaluate('()=>{setProject("t",parseProgram("main {\\n decl int a\\n a = 1\\n output(a)\\n}"),[]);}')
            await pg.evaluate('()=>{const st=S.prog.main.body[1]; removeStmt(st)}'); await pg.wait_for_timeout(200)
            print('del toast',await pg.evaluate('document.querySelector("#toast").textContent'),await pg.evaluate('S.prog.main.body.length'))
            await pg.evaluate('document.querySelector(".toast-act").click()'); await pg.wait_for_timeout(200)
            print('undo via toast',await pg.evaluate('[S.prog.main.body.length,document.querySelector("#toast").textContent]'))
            await pg.evaluate('redo()'); print('redo',await pg.evaluate('[S.prog.main.body.length,document.querySelector("#toast").textContent]'))
            await pg.evaluate('undo();undo()'); print('empty',await pg.evaluate('document.querySelector("#toast").textContent'))
            print('btn title',await pg.evaluate('[document.querySelector("#btn-redo").title,document.querySelector("#btn-redo").disabled]'))
            await pg.screenshot(path=f'ux_{name}.png')
            await pg.close()
        print(errs)
asyncio.run(main())
