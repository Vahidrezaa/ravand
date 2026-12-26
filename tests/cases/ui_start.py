import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.wait_for_timeout(600)
            print(name,'start visible',await pg.evaluate('!document.querySelector("#welcome").classList.contains("hidden")'))
            await pg.screenshot(path=f'st_{name}1.png')
            await pg.click('#wc-new'); await pg.wait_for_timeout(300)
            print('modal',await pg.evaluate('document.querySelector("#modal-title")?.textContent'))
            await pg.keyboard.press('Escape')
            await pg.evaluate('()=>{setProject("جمع",parseProgram("main {\\n decl int a\\n a = 1\\n output(a)\\n}"),[])}'); await pg.wait_for_timeout(300)
            await pg.keyboard.press('Control+Shift+H'); await pg.wait_for_timeout(300)
            print('recent',await pg.evaluate('[...document.querySelectorAll("#st-recent b")].map(e=>e.textContent)'), await pg.evaluate('document.querySelector("#wc-start-t").textContent'))
            await pg.screenshot(path=f'st_{name}2.png')
            await pg.evaluate('()=>setProject("خالی",emptyProg(),[])')
            await pg.evaluate('showStart()')
            await pg.click('#st-recent [data-ri="0"]'); await pg.wait_for_timeout(300)
            print('opened',await pg.evaluate('({n:S.name,b:S.prog.main.body.length,hid:document.querySelector("#welcome").classList.contains("hidden")})'))
            if name=='d':
                await pg.click('#btn-start'); await pg.click('#st-show'); await pg.click('#wc-start')
                await pg.reload(); await pg.wait_for_timeout(600)
                print('after disable, hidden:',await pg.evaluate('document.querySelector("#welcome").classList.contains("hidden")'))
                await pg.evaluate("localStorage.removeItem('fc.nostart')")
        print(errs); await b.close()
asyncio.run(main())
