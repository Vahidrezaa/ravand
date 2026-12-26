import asyncio
from playwright.async_api import async_playwright
APP='file://__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        dev=dict(p.devices['iPhone 13']); dev.pop('default_browser_type',None)
        cx=await b.new_context(**dev); pg=await cx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(900); await pg.screenshot(path='m0.png')
        await pg.tap('#wc-sample'); await pg.wait_for_timeout(500); await pg.screenshot(path='m1.png')
        await pg.tap('#mr-run'); await pg.wait_for_timeout(9000)
        print(await pg.evaluate('[R.status,R.lines]'))
        await pg.tap('#mobile-tabs [data-mp=trace]'); await pg.wait_for_timeout(300); await pg.screenshot(path='m2.png')
        await pg.tap('#mp-close')
        await pg.tap('#mr-reset')
        await pg.tap('#mr-insert'); await pg.wait_for_timeout(400); await pg.screenshot(path='m3.png')
        await pg.tap('#sheet [data-ins=output]'); await pg.fill('#f-a','"ok"'); await pg.wait_for_timeout(200); await pg.screenshot(path='m4.png'); await pg.tap('#modal-foot .primary')
        await pg.wait_for_timeout(300)
        await pg.locator('.g-node[data-i="2"]').tap(); await pg.wait_for_timeout(300); await pg.screenshot(path='m5.png')
        await pg.tap('#btn-more'); await pg.wait_for_timeout(300); await pg.screenshot(path='m6.png')
        print('overflowX',await pg.evaluate('document.documentElement.scrollWidth-innerWidth'))
        print(errs); await b.close()
asyncio.run(main())
