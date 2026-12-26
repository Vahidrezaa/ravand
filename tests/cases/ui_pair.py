import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1200,'height':800}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(500); await pg.click('#wc-start')
        await pg.evaluate('()=>{setProject("t",parseProgram("main {\\n decl int a\\n a = 1\\n output(a)\\n}"),[])}')
        async def t(idx,seq,label):
            await pg.evaluate(f'editStmt(S.prog.main.body[{idx}])'); await pg.wait_for_timeout(200)
            await pg.fill('#f-a',''); await pg.locator('#f-a').focus()
            for k in seq: await pg.keyboard.press(k) if len(k)>1 else await pg.keyboard.type(k)
            print(label, repr(await pg.input_value('#f-a'))); await pg.click('#modal-foot >> text=انصراف')
        await t(2,list('"hi'+'"'),'quote')
        await t(2,list('a(b[0])'),'paren-bracket')
        await t(2,['(','Backspace'],'bs')
        await t(2,list('"x')+['Backspace','Backspace'],'bs2')
        await t(2,list('a = (1+2)*3'),'expr')
        print(errs); await b.close()
asyncio.run(main())
