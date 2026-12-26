import asyncio,sys
from playwright.async_api import async_playwright
SRC=sys.argv[1] if len(sys.argv)>1 else '__APP__'
async def main():
    code=open('__DATA__/big.txt',encoding='utf8').read()
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,kw in (('mobile',dict(viewport={'width':360,'height':640},is_mobile=True,has_touch=True)),('desktop',dict(viewport={'width':1280,'height':800}))):
            ctx=await b.new_context(**kw); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
            await pg.evaluate('(c)=>setProject("big",parseProgram(c),[])',code)
            await pg.evaluate('runFast()')
            await pg.wait_for_selector('#ask-inline:not([hidden])',timeout=15000)
            g=await pg.evaluate('''()=>{const d=document.querySelector("#ask-inline").getBoundingClientRect();return {top:d.top,h:d.height,vh:innerHeight,out:document.querySelector("#console").textContent,title:document.querySelector("#ask-title").textContent,focus:document.activeElement.id,modal:document.querySelector("#modal-back").classList.contains("open")}}''')
            print(name,g)
            await pg.screenshot(path=f'__OUT__/ask_{name}.png')
            # answer 2 rounds
            await pg.fill('#ask-input','0'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
            await pg.wait_for_selector('#ask-inline:not([hidden])',timeout=15000)
            print(' 2nd title',await pg.evaluate('document.querySelector("#ask-title").textContent'))
            await pg.fill('#ask-input','abc'); await pg.click('#ask-ok'); await pg.wait_for_timeout(200)
            print(' bad input keeps dock:',await pg.evaluate('!document.querySelector("#ask-inline").hidden'))
            await pg.click('#ask-stop'); await pg.wait_for_timeout(300)
            print(' after stop hidden:',await pg.evaluate('document.querySelector("#ask-inline").hidden'),await pg.evaluate('R.status'), await pg.evaluate('document.body.classList.contains("asking")'))
            # slow run + step path
            await pg.evaluate('(c)=>setProject("big",parseProgram(c),[])',code)
            await pg.evaluate('S.speed=5; run()')
            await pg.wait_for_selector('#ask-inline:not([hidden])',timeout=40000)
            print(' step path status',await pg.evaluate('R.status'), 'dock shown',await pg.evaluate('!document.querySelector("#ask-inline").hidden'))
            await pg.fill('#ask-input','1'); await pg.click('#ask-ok'); await pg.wait_for_timeout(200); print(' resumed',await pg.evaluate('R.status'))
            await ctx.close()
        print(errs)
asyncio.run(main())
