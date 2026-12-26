import asyncio
from playwright.async_api import async_playwright
CODE="main {\n  decl real x\n  decl int i\n  x = 2 / 3.0\n  output(x, 100.0, 7.5)\n  for (i = 0; i < 1000; i += 1) {\n    x = x + 1\n  }\n}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':800})
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c))',CODE)
        r=lambda src: pg.evaluate(src)
        print('default', await r('runToEnd(S.prog,{inputs:[]})'))
        await pg.click('#btn-settings'); await pg.wait_for_timeout(200)
        await pg.fill('#set-steps','5000'); await pg.fill('#set-time','3'); await pg.fill('#set-dec','2')
        await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(200)
        print('dec2', await r('runToEnd(S.prog,{inputs:[]})'), await r('JSON.stringify([SETTINGS,CONVENTIONS.maxSteps,FAST_TIME,localStorage.getItem("fc.settings")])'))
        await pg.fill if False else None
        await pg.evaluate('applySettings({maxSteps:5000,fastTime:3,decimals:0})')
        print('dec0', await r('runToEnd(S.prog,{inputs:[]})'))
        # normal run hits 5000 cap? program ~ 3000 steps; make loop longer
        await pg.evaluate('applySettings({maxSteps:1000,fastTime:3,decimals:6})')
        try: print(await r('runToEnd(S.prog,{inputs:[],maxSteps:CONVENTIONS.maxSteps})'))
        except Exception as e: print('cap ->', str(e)[:80])
        await pg.reload(); await pg.wait_for_timeout(500)
        print('persist', await r('JSON.stringify([SETTINGS,CONVENTIONS.maxSteps,FAST_TIME,PRINT_DEC])'))
        await pg.evaluate('applySettings({maxSteps:200000,fastTime:8,decimals:6})')
        # fast engine decimals
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c))',CODE)
        await pg.evaluate('applySettings({maxSteps:200000,fastTime:8,decimals:3})')
        await pg.click('#btn-fast'); await pg.wait_for_timeout(1500)
        print('fast out', await r('R.lines && JSON.stringify(R.lines)'))
        await pg.evaluate('applySettings({maxSteps:200000,fastTime:8,decimals:6})')
        # codegen dialog
        await pg.click('#btn-code'); await pg.wait_for_timeout(200)
        btns=await pg.eval_on_selector_all('#modal-foot button','b=>b.map(x=>x.textContent)'); print(btns)
        await pg.click('#modal-foot button:has-text("خروجی C++")'); await pg.wait_for_timeout(300)
        t=await pg.inner_text('#cg-out'); print(t[:300].replace('\n','|'))
        for l in ['py','c']:
            await pg.click(f'#cg-lang [data-l={l}]'); await pg.wait_for_timeout(200)
            print(l, (await pg.inner_text('#cg-out'))[:120].replace('\n','|'))
        await pg.screenshot(path='__OUT__/cg_desk.png')
        await pg.click('#modal-foot button:has-text("بستن")')
        # AI dialog
        await pg.click('#btn-code'); await pg.click('#modal-foot button:has-text("هوش مصنوعی")'); await pg.wait_for_timeout(200)
        await pg.context.grant_permissions(['clipboard-read','clipboard-write'])
        await pg.click('#ai-p1'); await pg.wait_for_timeout(200)
        cl=await pg.evaluate('navigator.clipboard.readText()'); print('prompt len',len(cl), cl[:30])
        await pg.click('#ai-bug'); await pg.wait_for_timeout(200)
        cl=await pg.evaluate('navigator.clipboard.readText()'); print('bug len',len(cl), 'code in' , 'x = 2 / 3.0' in cl)
        await pg.screenshot(path='__OUT__/ai_desk.png')
        await pg.click('#modal-foot button')
        # import error
        await pg.click('#btn-import-text'); await pg.fill('#txt-in','main {\n  decl int a\n  a = = 3\n}'); await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(200)
        print('err box', await pg.is_visible('#txt-err'), (await pg.inner_text('#txt-err'))[:80].replace('\n','|'))
        await pg.click('#ie-short'); await pg.wait_for_timeout(200)
        print((await pg.evaluate('navigator.clipboard.readText()'))[:120].replace('\n','|'))
        await pg.screenshot(path='__OUT__/imp_desk.png')
        print('errors',errs)
asyncio.run(main())
