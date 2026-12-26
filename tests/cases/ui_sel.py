import asyncio
from playwright.async_api import async_playwright
PROG='main {\\n decl int a, b\\n input(a)\\n b = a + 1\\n if (b > 2) {\\n  output(b)\\n }\\n output(a)\\n}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
            await pg.evaluate('()=>setProject("t",parseProgram("%s"),[])'%PROG); await pg.wait_for_timeout(300)
            body='S.prog.main.body.map(s=>s.k)'
            print(await pg.evaluate(body))
            # select range input..assign via API (same as ctrl-click)
            await pg.evaluate('()=>{const b=S.prog.main.body; S.sel=b[1];S.anchor=b[1]; selectRange(b[1],b[2]);}')
            print('multi',await pg.evaluate('[S.multi&&S.multi.length,document.querySelectorAll("#actionbar button").length,[...document.querySelectorAll("#actionbar button")].map(x=>x.textContent).join("|")]'))
            print('sel nodes',await pg.evaluate('document.querySelectorAll(".g-node.selected").length'))
            await pg.evaluate('copySel()')
            # paste via + slot at end: open insert menu at last slot
            await pg.evaluate('()=>{const sl=S.layout.slots; openInsertMenu(sl[sl.length-1])}'); await pg.wait_for_timeout(200)
            print('paste card',await pg.evaluate('document.querySelector("#sheet [data-paste]")?.textContent'))
            await pg.click('#sheet [data-paste]'); await pg.wait_for_timeout(300)
            print(await pg.evaluate(body), await pg.evaluate('S.multi&&S.multi.length'))
            # real click ctrl-range on desktop
            if name=='d':
                await pg.evaluate('()=>{S.sel=null;S.multi=null;renderCanvas()}')
                nodes=await pg.query_selector_all('.g-node'); print('nodes',len(nodes))
            await pg.evaluate('delSel()'); print('after delete',await pg.evaluate(body))
            await pg.evaluate('undo()'); print('undo',await pg.evaluate(body))
            # range mode on a single shape
            await pg.evaluate('()=>{S.sel=S.prog.main.body[1];S.anchor=S.sel;renderCanvas();renderActionBar()}')
            print('bar',await pg.evaluate('[...document.querySelectorAll("#actionbar button")].map(x=>x.textContent).join("|")'))
            await pg.evaluate('document.querySelectorAll("#actionbar button")[5].click()')
            print('rangeMode',await pg.evaluate('S.rangeMode'))
            await pg.evaluate('openCode()'); await pg.wait_for_timeout(200)
            print('code lines',await pg.evaluate('document.querySelectorAll(".code-view .cl").length'))
            await pg.screenshot(path=f'sel_{name}.png')
            await pg.evaluate('closeModal()')
            if name=='d':
                await pg.click('#btn-code'); await pg.wait_for_timeout(200); print('btn code modal',await pg.evaluate('document.querySelector("#modal-title").textContent'))
            else:
                await pg.click('#btn-more'); await pg.wait_for_timeout(200)
                await pg.click('#sheet [data-go="#btn-code"]'); await pg.wait_for_timeout(300); print('m code modal',await pg.evaluate('document.querySelector("#modal-title").textContent'))
            await pg.close()
        print(errs)
asyncio.run(main())
