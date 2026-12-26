import asyncio
from playwright.async_api import async_playwright
CODE="main {\n  decl int a\n  input(a)\n  output(a * 2)\n}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':390,'height':780},device_scale_factor=1,is_mobile=True,has_touch=True); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c))',CODE)
        await pg.click('#btn-more'); await pg.wait_for_timeout(300); await pg.screenshot(path='__OUT__/m_menu.png')
        await pg.click('#sheet [data-go="#btn-settings"]'); await pg.wait_for_timeout(300); await pg.screenshot(path='__OUT__/m_set.png')
        await pg.click('#modal-foot button:has-text("بستن")')
        await pg.click('#btn-more'); await pg.click('#sheet [data-go="#btn-codegen"]'); await pg.wait_for_timeout(300); await pg.screenshot(path='__OUT__/m_cg.png')
        await pg.click('#modal-foot button:has-text("بستن")')
        await pg.click('#btn-more'); await pg.click('#sheet [data-go="#btn-ai"]'); await pg.wait_for_timeout(300); await pg.screenshot(path='__OUT__/m_ai.png')
        print(errs)
asyncio.run(main())
