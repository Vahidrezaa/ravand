import asyncio
from playwright.async_api import async_playwright
P='''main {
  decl int i = 0, s = 0, j
  do {
    i++
    j = 0
    do {
      j++
      s += j
    } while (j < i)
    if (s > 4) {
      s--
    } else if (s == 1) {
      s++
    }
  } while (i < 2000)
  output(s)
}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':900,'height':1000}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        print(await pg.evaluate('src=>{const p=parseProgram(src); return [!!compileProgram(p), runToEnd(p,{maxSteps:1e8}), validateAll(p).map(x=>x.msg)]}',P))
        await pg.evaluate('src=>{openInTab("x",parseProgram(src),[])}',P); await pg.wait_for_timeout(300)
        await pg.evaluate('runFast()'); await pg.wait_for_timeout(2500)
        print('fast',await pg.evaluate('[R.status, document.querySelector("#pane-out").textContent.replace(/\s+/g," ").trim().slice(0,200)]'))
        await pg.evaluate('src=>{openInTab("y",parseProgram(src),[])}',P.replace('i < 2000','i < 2')); await pg.wait_for_timeout(500); await pg.screenshot(path='v145/do.png')
        for mode in ['free','iso']:
            await pg.evaluate('m=>{chooseConvention(m); fitToScreen()}',mode); await pg.wait_for_timeout(400); await pg.screenshot(path=f'v145/do_{mode}.png')
        print(errs); await b.close()
asyncio.run(main())
