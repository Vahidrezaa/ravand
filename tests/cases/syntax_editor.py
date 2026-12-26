import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for w,h in [(1100,900),(390,800)]:
            pg=await b.new_page(viewport={'width':w,'height':h}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('()=>{openInTab("x",parseProgram("main {\\n decl int i = 0\\n output(i)\\n}"),[]); chooseConvention("free")}'); await pg.wait_for_timeout(300)
            await pg.evaluate('openInsertMenu({list:S.prog.main.body,index:1})')
            await pg.click('#sheet [data-ins="dowhile"]'); await pg.wait_for_timeout(200)
            await pg.fill('#f-a','i < 3'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
            print('ins',repr(await pg.evaluate('serializeProgram(S.prog)')))
            await pg.evaluate('()=>{const s=S.prog.main.body[1]; const r=parseProgram("main {\\n i++\\n output(i)\\n}").main.body; mutate(()=>s.body.push(...r),"x"); S.sel=s; toggleFold(s)}'); await pg.wait_for_timeout(300)
            print('fold', await pg.evaluate('[S.folded.size, /NaN|undefined/.test($("#canvas, svg").outerHTML||"")]'))
            await pg.screenshot(path=f'v145/fold{w}.png')
            await pg.evaluate('()=>{const s=S.prog.main.body[1]; toggleFold(s); S.sel=s; copySel(); pasteAt({list:S.prog.main.body,index:2})}')
            print('paste', await pg.evaluate('serializeProgram(S.prog).split("do {").length-1'))
            await pg.evaluate('()=>{undo()}')
            for i in range(30):
                await pg.evaluate('step()')
                await pg.wait_for_timeout(30)
                if await pg.evaluate('R.status==="done"'): break
            print('step', await pg.evaluate('[R.status, document.querySelector("#pane-out").textContent.replace(/\s+/g," ").trim().slice(0,30)]'))
            print('trace', await pg.evaluate('[...document.querySelectorAll("table tr")].slice(0,14).map(r=>[...r.cells].map(c=>c.textContent.trim()).join("|"))'))
            await pg.evaluate('()=>{stopRun(); editStmt(S.prog.main.body[1])}'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'v145/edit{w}.png')
            print(errs); await pg.close()
        await b.close()
asyncio.run(main())
