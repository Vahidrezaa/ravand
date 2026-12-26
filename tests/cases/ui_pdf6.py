import asyncio,json
from playwright.async_api import async_playwright
P=json.load(open('__DATA__/pdf_progs.json'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(a)=>openInTab(a[0],parseProgram(a[1]),a[2])',['tall',P['tall'],['30','5']])
        await pg.evaluate('EXP.fit="multi";EXP.credit=true;EXP.creditRepo=true;EXP.header=true;EXP.title="T"')
        await pg.evaluate('()=>{pdfPrint()}'); await pg.wait_for_timeout(300)
        open('__OUT__/y.pdf','wb').write(await pg.pdf(prefer_css_page_size=True,print_background=True))
        await pg.click('#btn-export'); await pg.wait_for_timeout(600)
        print('preview figs', await pg.evaluate('document.querySelectorAll("#export-preview figure").length'), (await pg.inner_text('.pv-info'))[:60])
        await pg.screenshot(path='__OUT__/exp_dlg.png')
        await pg.click('#modal-body .seg[data-key=pv] button[data-v=image]'); await pg.wait_for_timeout(500)
        print('image preview svg', await pg.evaluate('!!document.querySelector("#export-preview svg")'))
        print(errs)
asyncio.run(main())
