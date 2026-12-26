import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':360,'height':640},is_mobile=True,has_touch=True); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.click('#btn-more'); await pg.wait_for_timeout(400)
        print('rows',await pg.evaluate('document.querySelectorAll("#sheet .more-row").length'),'sheetH',await pg.evaluate('document.querySelector("#sheet").getBoundingClientRect().height'))
        await pg.screenshot(path='__OUT__/menu_mob.png')
        # every row works
        ids=await pg.evaluate('[...document.querySelectorAll("#sheet .more-row")].map(b=>b.dataset.go)')
        for id in ids:
            if id in('#btn-start','#btn-help','#btn-draw','#btn-exercises'): continue
            await pg.evaluate('document.querySelector("#sheet [data-go=\\"%s\\"]").click()'%id); await pg.wait_for_timeout(250)
            st=await pg.evaluate('({modal:document.querySelector("#modal-back").classList.contains("open"),sheet:document.querySelector("#sheet").classList.contains("open"),title:document.querySelector("#modal-title").textContent})')
            print(id,st)
            await pg.keyboard.press('Escape'); await pg.evaluate('closeModal&&closeModal();closeSheet()'); await pg.wait_for_timeout(100)
            await pg.click('#btn-more'); await pg.wait_for_timeout(250)
        # export title sync
        await pg.evaluate('closeSheet()')
        await pg.evaluate('setProject("اولی",parseProgram("main {\\n}"),[])'); await pg.evaluate('openExport()')
        t1=await pg.evaluate('document.querySelector("#exp-fields [data-f=title]").value'); await pg.evaluate('closeModal()')
        await pg.evaluate('setProject("دومی",parseProgram("main {\\n}"),[])'); await pg.evaluate('openExport()')
        t2=await pg.evaluate('document.querySelector("#exp-fields [data-f=title]").value'); 
        await pg.evaluate('(()=>{const f=document.querySelector("#exp-fields [data-f=title]");f.value="عنوان دستی";f.dispatchEvent(new Event("input",{bubbles:true}))})()'); await pg.evaluate('closeModal()')
        await pg.evaluate('setProject("سومی",parseProgram("main {\\n}"),[])'); await pg.evaluate('openExport()')
        t3=await pg.evaluate('document.querySelector("#exp-fields [data-f=title]").value')
        print('titles',t1,t2,t3,errs)
asyncio.run(main())
