import asyncio
from playwright.async_api import async_playwright

# اندازه‌ی سربرگِ خروجی: انتخاب‌ها، سربرگِ چندسطری برای فلوچارتِ باریک، و ماندنِ انتخاب
P = 'main {\n output(1)\n}'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1100, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('s=>{setProject("t",parseProgram(s),[]); Object.assign(EXP,{header:true,student:"Ali Ahmadi Nejad",sid:"40012345678",date:"1405/10/08"})}', P)
        r = []
        for v in ("s", "m", "l"):
            r.append(await pg.evaluate(f'()=>{{EXP.hsize="{v}"; const s=pageSetup(exportDoc()); return [s.pages[0].els[0].sc, combinedSvg(false,true).W]}}'))
        print("page grows", r[0][0] < r[1][0] < r[2][0] <= 1); print("image grows", r[0][1] < r[1][1] < r[2][1])
        await pg.evaluate('openExport()'); await pg.wait_for_timeout(300)
        await pg.click('.seg[data-key=hsize] [data-v=s]'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('openExport()'); await pg.wait_for_timeout(300)
        print("saved", await pg.evaluate('EXP.hsize'))
        print("errs", errs); await b.close()
asyncio.run(main())
