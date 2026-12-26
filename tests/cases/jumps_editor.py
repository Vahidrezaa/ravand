import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for w,h in [(1100,900),(390,800)]:
            pg=await b.new_page(viewport={'width':w,'height':h}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('openInTab("x",parseProgram("func int f(int a) {\\n return(a)\\n}\\nmain {\\n decl int i = 0\\n while (i < 5) {\\n i = i + 1\\n if (i == 3) {\\n }\\n }\\n output(i)\\n}"),[])'); await pg.wait_for_timeout(300)
            items='()=>{const r=[...document.querySelectorAll("#sheet .insert-card[data-ins]")].map(x=>x.dataset.ins).filter(k=>["break","continue","return","dowhile"].includes(k)); closeSheet(); return r}'
            for conv in ['course','free']:
                await pg.evaluate('c=>chooseConvention(c)',conv)
                a=await pg.evaluate('()=>openInsertMenu({list:S.prog.main.body,index:1})') ; top=await pg.evaluate(items)
                await pg.evaluate('()=>openInsertMenu({list:S.prog.main.body[1].body[1].then,index:0})'); inner=await pg.evaluate(items)
                await pg.evaluate('()=>{S.flow="f"; refresh(); openInsertMenu({list:S.prog.funcs[0].body,index:0})}'); fn=await pg.evaluate(items)
                await pg.evaluate('()=>{S.flow="main"; refresh()}')
                print(conv,'top',top,'inloop',inner,'func',fn)
            await pg.evaluate('openInsertMenu({list:S.prog.main.body[1].body[1].then,index:0})'); await pg.click('#sheet [data-ins="break"]'); await pg.wait_for_timeout(300)
            print('run',await pg.evaluate('[runToEnd(S.prog,{}), S.prog.main.body[1].body[1].then.map(s=>s.k)]'))
            await pg.screenshot(path=f'v146/ed{w}.png')
            for i in range(60):
                await pg.evaluate('step()'); await pg.wait_for_timeout(20)
                if await pg.evaluate('R.status==="done"'): break
            print('step',await pg.evaluate('[R.status, document.querySelector("#pane-out").textContent.replace(/\\s+/g," ").slice(0,30)]'))
            await pg.evaluate('stopRun()')
            # early return در تابع: درج و حذف
            await pg.evaluate('()=>{S.flow="f"; refresh(); openInsertMenu({list:S.prog.funcs[0].body,index:0})}'); await pg.click('#sheet [data-ins="return"]'); await pg.wait_for_timeout(200)
            await pg.fill('#f-a','a + 1'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
            r=await pg.evaluate('()=>{const b=S.prog.funcs[0].body; const before=b.map(s=>s.k); removeStmt(b[1]); const kept=b.length; removeStmt(b[0]); return [before,kept,b.map(s=>s.k)]}')
            print('return',r); print(errs); await pg.close()
        await b.close()
asyncio.run(main())
