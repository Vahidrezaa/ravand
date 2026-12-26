import asyncio
from playwright.async_api import async_playwright
SRC='__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':1100,'height':760}); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)
        await pg.screenshot(path='__OUT__/ico_start.png')
        print('start svg icons',await pg.evaluate('document.querySelectorAll("#welcome .st-ic svg").length'),'leftover i[data-ic]',await pg.evaluate('document.querySelectorAll("i[data-ic]").length'))
        await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        m=await b.new_context(viewport={'width':390,'height':760},is_mobile=True,has_touch=True); mp=await m.new_page(); mp.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await mp.goto('file://'+SRC); await mp.evaluate('localStorage.setItem("fc.nostart","1")'); await mp.reload(); await mp.wait_for_timeout(500)
        await mp.evaluate('setProject("t",parseProgram("main {\\n  decl int a\\n  a = 1 // سلام\\n  b = 2\\n}"),[])'); await mp.wait_for_timeout(300)
        await mp.evaluate('S.sel=S.prog.main.body[1]; renderCanvas(); renderActionBar()'); await mp.wait_for_timeout(500)
        await mp.screenshot(path='__OUT__/ico_bar.png')
        await mp.evaluate('showPane("pane-err")'); await mp.wait_for_timeout(300); await mp.screenshot(path='__OUT__/ico_err.png')
        await mp.evaluate('closePanel()'); await mp.click('#btn-more'); await mp.wait_for_timeout(400); await mp.evaluate('document.querySelector("#sheet .s-body").scrollTop=0')
        await mp.screenshot(path='__OUT__/ico_menu.png')
        print(errs)
asyncio.run(main())
