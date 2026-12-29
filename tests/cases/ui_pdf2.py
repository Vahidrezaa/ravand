import asyncio
from playwright.async_api import async_playwright
exec(open('u_pdf.py').read().split('async def main')[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1280,'height':800},accept_downloads=True); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('window.__printed=0;window.print=()=>{window.__printed++}')
        await pg.evaluate('(a)=>{setProject("مربع",parseProgram(a[0]),["6"]);openInTab("مجموع",parseProgram(a[1]),["3","4"]);switchTab(TABS.list[0].id);runFast()}',[P1,P3]); await pg.wait_for_timeout(600)
        await pg.click('#btn-export'); await pg.wait_for_timeout(300)
        print('proj checkboxes',await pg.evaluate('()=>document.querySelectorAll("#exp-projs input").length'))
        await pg.click('#exp-projs input[data-p]:not(:checked)'); await pg.wait_for_timeout(300)
        await pg.click('#exp-parts input[data-part=trace]'); await pg.wait_for_timeout(500)
        print('preview ok', await pg.evaluate('()=>!!document.querySelector("#export-preview img")'), 'EXP.projects',await pg.evaluate('()=>EXP.projects.length'))
        # svg / png downloads
        await pg.click('.seg[data-key=pv] button[data-v=image]')
        for label in ('SVG','PNG'):
            async with pg.expect_download() as d: await pg.click(f'#modal-foot button:text-is("{label}")')
            dl=await d.value; await dl.save_as('__OUT__/x_'+label.lower()); import os; print(label,os.path.getsize('__OUT__/x_'+label.lower()))
        await pg.click('.seg[data-key=pv] button[data-v=pages]')
        await pg.evaluate('()=>{window.__pp=0;const o=pdfPrint;window.pdfPrint=()=>{window.__pp++;o()}}');await pg.click('#modal-foot button:text-is("PDF")'); await pg.wait_for_timeout(500)
        print('print called',await pg.evaluate('()=>window.__printed'),'pages',await pg.evaluate('()=>document.querySelectorAll("#print-root .pp").length'))
        await pg.evaluate('()=>window.dispatchEvent(new Event("afterprint"))'); await pg.wait_for_timeout(100)
        print('kept after afterprint',await pg.evaluate('()=>!!document.querySelector("#print-root")&&!!document.querySelector("#print-style")'))
        print(errs)
asyncio.run(main())
