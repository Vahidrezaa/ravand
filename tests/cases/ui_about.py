import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.wait_for_timeout(600)
            await pg.click('#wc-about'); await pg.wait_for_timeout(400)
            print(name,await pg.evaluate('({h2:document.querySelectorAll("#about-body h2").length,tables:document.querySelectorAll("#about-body table").length,title:document.querySelector("#modal-title").textContent,ovx:document.documentElement.scrollWidth>innerWidth})'))
            await pg.screenshot(path=f'ab_{name}1.png')
            await pg.evaluate('document.querySelector("#about-body [data-go=\\"ab-5\\"]").click()'); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'ab_{name}2.png')
            await pg.evaluate('document.querySelector("#ab-18").scrollIntoView()'); await pg.wait_for_timeout(300)
            await pg.screenshot(path=f'ab_{name}3.png')
            print('name in start page?', await pg.evaluate('document.querySelector("#welcome").innerText.includes("زارع")'))
        print(errs); await b.close()
asyncio.run(main())
