import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); 
        await pg.click('#wc-sample')
        for w,h in [(1024,700),(1200,700),(1366,768),(1920,1000),(768,1000),(360,700)]:
            await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(300)
            # نوار ابزار: فقط «اسکرول دارد یا نه» (مقدار پیکسلی به فونت‌های سیستم بسته است)؛ خودِ صفحه نباید بیرون بزند
            print(w, await pg.evaluate('[((t)=>t.scrollWidth-t.clientWidth>0)(document.getElementById("toolbar")), document.documentElement.scrollWidth-innerWidth]'))
            if w in(1024,768): await pg.screenshot(path=f'w{w}.png')
        print(errs); await b.close()
asyncio.run(main())
