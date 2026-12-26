import asyncio
from playwright.async_api import async_playwright
CODE="""main {
  decl int n, i
  input(n)
  i = 0
  while (i < n) {
    i = i + 1
  }
  for (i = 0; i < 2; i += 1) {
    n = n + 1
  }
  if (n > 100) {
    output("big")
  }
  output(i)
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c),["2"])',CODE)
        for mode in ['normal','fast']:
            await pg.evaluate('stopRun&&stopRun()')
            if mode=='normal':
                await pg.click('#btn-run'); 
            else:
                await pg.click('#btn-fast')
            await pg.wait_for_timeout(1500)
            rows=await pg.evaluate('JSON.stringify(R.rows.filter(r=>r.kind==="cond").map(r=>[r.cond,r.result]))'); print(mode,rows)
            print(await pg.evaluate('JSON.stringify(R.cond&&[R.cond.text,R.cond.result])'))
            txt=await pg.evaluate('document.querySelector(".trace")?document.querySelector(".trace").innerText.replace(/\\n+/g," | ").slice(0,500):"no trace"'); print(txt)
asyncio.run(main())
