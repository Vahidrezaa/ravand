import asyncio
from playwright.async_api import async_playwright
SRC='main {\n  decl int n, s = 0 // شروع جمع\n  input(n)\n  decl int i\n  for (i = 1; i <= n; i = i + 1) { // تکرار تا n\n    s = s + i // اضافه کردن i به مجموع\n  }\n  output("a//b", s)\n}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,vp,kw in [('d',{'width':1280,'height':800},{}),('m',{'width':390,'height':780},{'is_mobile':True,'has_touch':True})]:
            pg=await b.new_page(viewport=vp,**kw); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
            print('plain btn hidden',await pg.evaluate('getComputedStyle(document.querySelector("#btn-cm")).display'), await pg.evaluate('document.querySelectorAll(".cm-note").length'))
            await pg.evaluate('(c)=>setProject("t",parseProgram(c),["3"])',SRC); await pg.wait_for_timeout(300)
            print('notes',await pg.evaluate('document.querySelectorAll(".cm-note").length'),'btn',await pg.evaluate('getComputedStyle(document.querySelector("#btn-cm")).display'))
            print('roundtrip',await pg.evaluate('serializeProgram(S.prog)')==SRC.replace('\n  ','\n  '))
            print(await pg.evaluate('serializeProgram(S.prog)'))
            # run still works
            await pg.evaluate('runFast()'); await pg.wait_for_timeout(500); print('out',await pg.evaluate('R.status+" "+JSON.stringify(R.lines)'))
            await pg.evaluate('stopRun();R=newRun();renderCanvas()')
            # add comment via UI
            await pg.evaluate('()=>{S.sel=S.prog.main.body[1];S.anchor=S.sel;renderCanvas();renderActionBar()}')
            btn=await pg.evaluate('[...document.querySelectorAll("#actionbar button")].map(x=>x.textContent)'); print(btn)
            await pg.evaluate('[...document.querySelectorAll("#actionbar button")].find(x=>x.textContent.includes("کامنت")).click()'); await pg.wait_for_timeout(200)
            await pg.fill('#cm-text','خواندن n از کاربر'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
            print('after add',await pg.evaluate('S.prog.main.body[1].cm'), await pg.evaluate('document.querySelectorAll(".cm-note").length'))
            await pg.evaluate('undo()'); print('undo',await pg.evaluate('S.prog.main.body[1].cm'), await pg.evaluate('document.querySelector("#toast").textContent'))
            await pg.evaluate('redo()')
            # copy/paste keeps comment
            await pg.evaluate('()=>{S.sel=S.prog.main.body[1];copySel();pasteClip()}'); print('paste keeps',await pg.evaluate('S.prog.main.body.filter(x=>x.cm).length'))
            await pg.evaluate('undo()')
            await pg.screenshot(path=f'cm_{name}.png')
            # toggle
            await pg.evaluate('document.querySelector("#btn-cm").click()'); print('hidden notes',await pg.evaluate('document.querySelectorAll(".cm-note").length'))
            await pg.evaluate('document.querySelector("#btn-cm").click()')
            # export
            print('export svg has notes',await pg.evaluate('()=>{EXP.comments=true;const a=exportItems()[0].inner.includes("cm-note");EXP.comments=false;const b=exportItems()[0].inner.includes("cm-note");EXP.comments=true;return [a,b]}'))
            await pg.close()
        print(errs)
asyncio.run(main())
