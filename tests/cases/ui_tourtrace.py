import asyncio
from playwright.async_api import async_playwright
SRC='__APP__'
CODE="main {\n  decl int n, s\n  input(n)\n  s = n * n\n  output(s)\n}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for name,kw in (('desktop',dict(viewport={'width':1280,'height':800})),('mobile',dict(viewport={'width':390,'height':760},is_mobile=True,has_touch=True))):
            ctx=await b.new_context(**kw); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            await pg.goto('file://'+SRC); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
            await pg.evaluate('(c)=>setProject("t",parseProgram(c),["5"])',CODE); await pg.evaluate('runFast()'); await pg.wait_for_timeout(500)
            for step in (6,7):
                await pg.evaluate('(i)=>{startTour(2);TOUR_SET=TOUR2;tourI=i;renderTour()}',step)
                await pg.evaluate('showPane("pane-trace")'); await pg.wait_for_timeout(500); await pg.evaluate('renderTour()'); await pg.wait_for_timeout(400)
                r=await pg.evaluate('''()=>{const R=e=>{const x=e.getBoundingClientRect();return {l:Math.round(x.left),t:Math.round(x.top),r:Math.round(x.right),b:Math.round(x.bottom)}};
                  const card=R(document.querySelector("#tour .t-card")),hole=R(document.querySelector("#tour .t-hole")),pane=R(document.querySelector("#pane-trace"));
                  const ov=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
                  return {card,hole,pane,overlapCardPane:ov(card,pane),holeCoversPane:ov(hole,pane)/((pane.r-pane.l)*(pane.b-pane.t))}}''')
                print(name,'step',step+1,r)
                await pg.screenshot(path=f'__OUT__/tour_{name}_{step+1}.png')
            await ctx.close()
        print(errs)
asyncio.run(main())
