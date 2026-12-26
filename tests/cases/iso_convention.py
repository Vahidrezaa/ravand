import asyncio
from playwright.async_api import async_playwright
CODE="func int sq(int a) {\n  return(a * a)\n}\nmain {\n  decl int i, n, s\n  input(n)\n  s = 0\n  for (i = 1; i <= n; i = i + 1) {\n    if (i % 2 == 0) {\n      s = s + sq(i)\n    }\n  }\n  while (s > 10) {\n    s = s - 10\n  }\n  output(\"r=\", s)\n}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for name,vp in [('d',{'width':1100,'height':900}),('m',{'width':390,'height':780})]:
            ctx=await b.new_context(viewport=vp, has_touch=name=='m'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('c=>{openInTab("t",parseProgram(c),["6"]); fitToScreen()}',CODE)
            await pg.screenshot(path=f'test/iso_{name}_course.png')
            await pg.evaluate('openConventions()'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'test/iso_{name}_dlg.png')
            await pg.click('[data-conv="iso"]'); await pg.wait_for_timeout(500); await pg.evaluate('fitToScreen()'); await pg.screenshot(path=f'test/iso_{name}.png')
            st=await pg.evaluate('[CONV.id, $("#btn-conv").textContent, $("#btn-loopstyle").style.display]')
            # run
            r=await pg.evaluate('(()=>runToEnd(S.prog,{inputs:["6"]}))().output || JSON.stringify(runToEnd(S.prog,{inputs:["6"]}))')
            tok=await pg.evaluate('makeShareToken().then(t=>readShareToken(t)).then(d=>d.conv)')
            await pg.reload(); await pg.wait_for_timeout(700); after=await pg.evaluate('CONV.id')
            await pg.evaluate('openNewBlankTab("b"); setProject("b",emptyProg(),[],undefined,"course")'); await pg.evaluate('switchTab(TABS.list[0].id)'); back=await pg.evaluate('CONV.id')
            # export both projects, each with own convention
            ex=await pg.evaluate('''()=>{EXP.projects=TABS.list.map(t=>t.id); EXP.parts={main:true,funcs:true,trace:false}; const before=CONV.id; const d=exportDoc(); return [before, CONV.id, d.map(x=>x.items.map(i=>i.inner||"").join("").includes("بله"))]}''')
            print(name,st,'share',tok,'reload',after,'switch',back,'export',ex,errs)
            await pg.evaluate('openDraw("E05")'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'test/iso_{name}_draw.png')
            await ctx.close()
        await b.close()
asyncio.run(main())
