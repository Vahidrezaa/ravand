import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(name+str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.wait_for_timeout(500)
            await pg.evaluate("localStorage.setItem('fc.tracemode','detail')")
            await pg.reload(); await pg.wait_for_timeout(500)
            await pg.click('#wc-tour2'); await pg.wait_for_timeout(500)
            for i in range(12):
                st=await pg.evaluate('({i:tourI,t:document.querySelector("#t-title").textContent,auto:getComputedStyle(document.querySelector("#t-auto")).display!=="none",mode:TRACE_MODE})')
                print(name,st)
                if st['i']<0: break
                if st['auto']:
                    await pg.click('#t-auto'); await pg.wait_for_timeout(1800)
                else:
                    if st['i']==5:  # run step needs input
                        await pg.evaluate('()=>{S.inputs=["5"];renderInputRows();}'); await pg.evaluate('run()'); await pg.wait_for_timeout(2500)
                        s2=await pg.evaluate('tourI')
                        print('  after run tourI',s2)
                        if s2==st['i']: await pg.click('#t-next')
                    else:
                        await pg.click('#t-next'); await pg.wait_for_timeout(600)
                s=await pg.evaluate('tourI')
                if s==st['i'] and st['i']>=0:
                    await pg.click('#t-next'); await pg.wait_for_timeout(600)
            print(name,'final',await pg.evaluate('({i:tourI,mode:TRACE_MODE,body:S.prog.main.body.map(s=>s.k)})'))
            await pg.screenshot(path=f't2_{name}.png')
        print(errs); await b.close()
asyncio.run(main())
