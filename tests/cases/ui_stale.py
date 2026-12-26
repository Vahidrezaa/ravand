import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        pg=await b.new_page(viewport={'width':1300,'height':800}); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('setProject("t",parseProgram("main {\\n  decl int a\\n  decl int b\\n  a = 1\\n}"),[])')
        # emulate: multi (2 rows) -> edit to single, and single -> multi
        r=await pg.evaluate('''()=>{
          const st=S.prog.main.body[0];
          const multi={k:"multi",sub:"decl",body:[parseProgram("main {\\ndecl int a\\n}").main.body[0],parseProgram("main {\\ndecl int b\\n}").main.body[0]],expr:undefined,call:undefined};
          S.prog.main.body.splice(0,2,multi);
          const one=parseProgram("main {\\ndecl real a, b\\n}").main.body[0];
          Object.assign(S.prog.main.body[0],one);
          return staticCheck(S.prog).map(e=>e.msg)}''')
        print('after edit multi->single (current code):',r)
        print(errs)
asyncio.run(main())
