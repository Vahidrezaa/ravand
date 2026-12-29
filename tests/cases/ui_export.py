import asyncio
from playwright.async_api import async_playwright

# چیدمان خروجی: برشِ تمیز، ستون‌ها روی یک صفحه، تصویرِ چندستونی و هر فلوچارت جدا (ZIP)
body = "\n".join(f" a = {i}" for i in range(14))
P = "\n".join(f"func int {n}(int a) {{\n a = a + 1\n return(a)\n}}" for n in ("f1", "f2", "f3")) + "\nmain {\n decl int a, i\n a = 0\n for (i = 0; i < 3; i++) {\n a = a + i\n }\n" + body + "\n output(a)\n}"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1100, "height": 800})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('s=>setProject("t",parseProgram(s),[])', P)
        for layout in ("portrait", "landscape"):
            for fit in ("one", "multi"):
                print(layout, fit, await pg.evaluate(f'''()=>{{EXP.layout="{layout}";EXP.fit="{fit}"; const s=pageSetup(exportDoc());
                  return {{pages:s.pages.length, minScale:Math.round(Math.min(...s.pages.flatMap(p=>p.els.map(e=>e.sc)))*100)/100>=0.4}}}}'''))
        print("cuts inside loop:", await pg.evaluate('()=>{const d=exportDoc()[0].items.find(i=>i.name==="main"), l=layoutFlow(S.prog,"main",{}); l.render(LIGHT); const n=l.nodes; const top=n.find(x=>x.stmt&&x.stmt.k==="for").y, bottom=n.find(x=>String(x.text)==="a = a + i").y; return [d.cuts.length>5, d.cuts.filter(c=>c>top&&c<bottom).length]}'))
        for arr in ("auto", "col"):
            print(arr, await pg.evaluate(f'()=>{{EXP.arr="{arr}"; const im=combinedSvg(false,true); return im.H/im.W<1.6 ? "short" : "long"}}'))
        await pg.evaluate('EXP.arr="auto"; EXP.split="each"')
        print("separate", await pg.evaluate('separateImages(false,true).map(i=>i.name)'))
        print("zip", await pg.evaluate('async()=>{const f=await imageFile("svg"); const u=new Uint8Array(await f.blob.arrayBuffer()); return [f.name, u[0]===80&&u[1]===75]}'))
        await pg.evaluate('EXP.split="one"; openExport()'); await pg.wait_for_timeout(300)
        await pg.click('#exp-funcs input[data-fn=f2]')
        print("skip f2", await pg.evaluate('exportDoc()[0].items.filter(i=>i.kind==="chart").map(i=>i.name)'))
        vis = 'Array.from(document.querySelectorAll("#modal-foot button")).filter(b=>b.style.display!=="none").map(b=>b.textContent)'
        print("buttons", await pg.evaluate(vis)); await pg.click('.seg[data-key=pv] button[data-v=image]'); print("buttons", await pg.evaluate(vis))
        print("errs", errs); await b.close()
asyncio.run(main())
