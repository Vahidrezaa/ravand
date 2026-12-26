import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':768}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(600)
        print(await pg.evaluate('''()=>{const bad=[];for(const ex of EXERCISES){solveExercise(ex);S.prog=parseProgram(ex.fx.code);refresh();checkSolve();
          const ok=document.querySelector('#modal-body').textContent.includes('آفرین');if(!ok)bad.push(ex.id+' '+document.querySelector('#modal-body').textContent.slice(0,150));closeModal()}return bad}'''))
        await pg.evaluate("exercisePicker&&exercisePicker()"); await pg.wait_for_timeout(300); await pg.screenshot(path='us1.png')
        print(errs); await b.close()
asyncio.run(main())
