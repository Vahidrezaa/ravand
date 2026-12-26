import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':900,'height':1000}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(600)
        # nested / empty branches, every fixture
        r=await pg.evaluate('''()=>{setConvention("iso"); let n=0,bad=[]; for(const f of FIXTURES){const P=parseProgram(f.code); for(const nm of ["main",...P.funcs.map(x=>x.name)]){const l=layoutFlow(P,nm,{plus:true}), v=l.render(LIGHT); n++; if(/NaN|undefined/.test(v)) bad.push(f.id)}} return [n,bad]}''')
        print(r,errs)
        await pg.evaluate('''()=>{const P=parseProgram("main {\\n  decl int i, j\\n  for (i = 0; i < 3; i = i + 1) {\\n    j = i\\n    while (j > 0) {\\n      if (j == 2) {\\n        output(j)\\n      } else {\\n        output(i)\\n      }\\n      j = j - 1\\n    }\\n  }\\n}"); const l=layoutFlow(P,"main",{}); document.body.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${l.width}" height="${l.height}" style="background:#fff">${l.render(LIGHT)}</svg>`}''')
        await pg.screenshot(path='test/iso_nested.png')
        await b.close()
asyncio.run(main())
