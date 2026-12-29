import asyncio
from playwright.async_api import async_playwright

# سرِ فلوچارتِ تابع با امضای بلند: شکستن در چند سطر و تنظیمِ اندازه
P = 'func real[] mergeSortedArrays(int firstSize, real firstArray[100], int secondSize, real secondArray[100]) {\n return(firstArray)\n}\nmain {\n output(1)\n}'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1100, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('s=>{setProject("t",parseProgram(s),[]); S.flow="mergeSortedArrays"; refresh()}', P)
        widths = []
        for v in ("narrow", "medium", "off"):
            widths.append(await pg.evaluate(f'()=>{{setHead("{v}"); return S.layout.nodes[0].w}}'))
        print("narrower", widths[0] < widths[1] < widths[2])
        await pg.evaluate('setHead("narrow")'); await pg.reload(); await pg.wait_for_timeout(500)
        print("saved", await pg.evaluate('SETTINGS.head'))
        print("errs", errs); await b.close()
asyncio.run(main())
