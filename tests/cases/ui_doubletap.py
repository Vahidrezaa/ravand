import asyncio, os
from playwright.async_api import async_playwright

# دوبار-لمسِ شکلِ پایینِ صفحه نباید دکمه‌ی نوارِ تازه‌بازشده (یا ابزارِ رسم) را بزند؛ باید ویرایش باز شود
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 360, "height": 700}, has_touch=True, is_mobile=True)
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        body = "\n".join(f" x = {i}" for i in range(9))
        for dy in (20, 40, 60, 80):
            await pg.evaluate('s=>{closeModal(); setProject("g",parseProgram(s),[]); S.sel=null; renderCanvas(); renderActionBar()}', "main {\n decl int x\n" + body + "\n}")
            await pg.wait_for_timeout(450)
            x, y = await pg.evaluate('dy=>{const n=S.layout.nodes.filter(n=>n.stmt&&n.stmt.k==="assign")[4], r=$("#canvas-wrap").getBoundingClientRect(), y=r.bottom-20-dy; S.panY=y-r.top-(n.y+n.h/2)*S.zoom; applyTransform(); const q=$$(".g-node")[S.layout.nodes.indexOf(n)]; return [null,y]}', dy)
            await pg.wait_for_timeout(450)
            x = await pg.evaluate('y=>{for(let x=20;x<340;x+=4){if(document.elementFromPoint(x,y)?.closest(".g-node")) return x+12} return 0}', y)
            if not x:
                print("editor", dy, "no-node"); continue
            n0 = await pg.evaluate('serializeProgram(S.prog)')
            await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(90); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(500)
            print("editor", dy, await pg.evaluate('modalOpen()'), await pg.evaluate('serializeProgram(S.prog)') == n0)
        await pg.evaluate('closeModal(); openDraw("free")'); await pg.wait_for_timeout(800)
        for dy in (60, 75, 110):
            await pg.evaluate('closeModal(); D.flows=[{name:"main",ret:null,params:"",nodes:[{id:"a",type:"process",text:"x = 1",x:180,y:100}],edges:[]}]; D.cur=0; D.sel=null; D.link=null; drawAll()'); await pg.wait_for_timeout(600)
            x, y = await pg.evaluate('dy=>{const r=$("#d-canvas").getBoundingClientRect(), n=dflow().nodes[0], y=r.bottom-22-dy; D.zoom=1; D.panY=y-r.top-n.y; D.panX=r.width/2-n.x; drawView(); drawState(); const q=$("#d-svg .d-node").getBoundingClientRect(); return [q.left+q.width*0.3, q.top+q.height/2]}', dy)
            await pg.wait_for_timeout(300)
            await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(90); await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(600)
            print("draw", dy, await pg.evaluate('modalOpen()'), await pg.evaluate('dflow().nodes.length'))
        await pg.evaluate('closeModal(); closeDraw && closeDraw()') if await pg.evaluate('typeof closeDraw==="function"') else None
        print(errs); await b.close()
asyncio.run(main())
