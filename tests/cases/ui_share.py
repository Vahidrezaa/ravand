import asyncio
from playwright.async_api import async_playwright
SRC='main {\n  decl int n, s = 0, i // شروع\n  input(n)\n  for (i = 1; i <= n; i = i + 1) {\n    s = s + i\n  }\n  output(s)\n}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':1280,'height':800}); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(400)
        await pg.evaluate('(c)=>setProject("جمع اعداد",parseProgram(c),["5"])',SRC); await pg.wait_for_timeout(200)
        await pg.click('#btn-share'); await pg.wait_for_timeout(600)
        url=await pg.evaluate('document.querySelector("#share-url").value'); print('len',len(url),url[:70]); print('warn file:',await pg.evaluate('!!document.querySelector(".f-warn")'))
        await pg.screenshot(path='share1.png')
        # open in a fresh context (another "user") with the same url
        ctx2=await b.new_context(viewport={'width':390,'height':780},is_mobile=True,has_touch=True); p2=await ctx2.new_page(); p2.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await p2.goto(url); await p2.wait_for_timeout(900)
        print('modal',await p2.evaluate('document.querySelector("#modal-title")?.textContent'), await p2.evaluate('document.querySelector("#welcome").className'))
        await p2.screenshot(path='share2.png')
        await p2.evaluate('[...document.querySelectorAll("#modal-foot button")].find(b=>b.textContent.includes("باز کن")).click()'); await p2.wait_for_timeout(400)
        print('opened',await p2.evaluate('[S.name,serializeProgram(S.prog)==%s,S.inputs,location.hash]'%__import__('json').dumps(SRC)))
        # bad link
        p3=await ctx2.new_page(); await p3.goto('file://__APP__#s=z.AAAA'); await p3.wait_for_timeout(800); print('bad:',await p3.evaluate('document.querySelector("#toast").textContent'))
        # backup
        await pg.evaluate('openBackup()'); await pg.wait_for_timeout(200); print(await pg.evaluate('document.querySelector("#modal-body").textContent.slice(-90)'))
        data=await pg.evaluate('JSON.stringify(backupData())'); print('backup keys',len(__import__('json').loads(data)['keys']))
        # restore into the fresh context 2 (new page, empty recents)
        p4=await ctx2.new_page(); await p4.goto('file://__APP__'); await p4.evaluate('localStorage.setItem("fc.nostart","1")'); await p4.wait_for_timeout(300)
        await p4.evaluate('(d)=>restoreBackup(JSON.parse(d))',data); print('restored recent',await p4.evaluate('recentList().map(r=>r.name)'),await p4.evaluate('document.querySelector("#toast").textContent'))
        print(errs)
asyncio.run(main())
