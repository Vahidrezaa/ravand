import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
            for code in ['func int 2f(int a) {\n return a\n}\nmain {\n}','main {\n decl int 2x\n}','main {\n decl int متغیر\n}','main {\n decl int a-b\n}','main {\n decl int if\n}','func int f(int 3a) {\n return 1\n}\nmain {\n}']:
                print(await pg.evaluate('(c)=>{try{parseProgram(c);return "ok"}catch(e){return e.message}}',code))
            print('reserved→', await pg.evaluate('nameProblem("while")'))
            await pg.evaluate('()=>setProject("t",parseProgram("main {\\n decl int a\\n}"),[])')
            await pg.evaluate('()=>{mutate(()=>{S.prog.main.body.push(parseProgram("main {\\nnewline\\n}").main.body[0])},"x")}'); await pg.wait_for_timeout(150)
            print('save-ind',await pg.evaluate('document.querySelector("#save-ind").className'))
            await pg.screenshot(path=f'v18_{name}.png',clip={'x':0,'y':0,'width':vp['width'],'height':60})
            if name=='d':
                await pg.keyboard.press('?'); await pg.wait_for_timeout(200); print('kbd',await pg.evaluate('[document.querySelector("#modal-title").textContent,document.querySelectorAll(".kbd-table tr").length]'))
                await pg.screenshot(path='v18_kbd.png')
                await pg.keyboard.press('Escape')
            await pg.evaluate('openHelp()'); await pg.click('#help-keys'); await pg.wait_for_timeout(200); print('via help',await pg.evaluate('document.querySelector("#modal-title").textContent'))
            await pg.close()
        print(errs)
asyncio.run(main())
