import asyncio
from playwright.async_api import async_playwright

# کپی تابع بین تب‌ها (همراه وابستگی و هم‌نام)، جابه‌جایی با کشیدن، منوی پروژه‌ی اخیر
P = 'func int sq(int a) {\n return(a*a)\n}\nfunc int quad(int a) {\n return(sq(sq(a)))\n}\nfunc void hello() {\n return\n}\nmain {\n output(quad(2))\n}'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for touch in (True, False):
            c = await b.new_context(viewport={"width": 360 if touch else 1100, "height": 740}, has_touch=touch, is_mobile=touch)
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            cdp = await c.new_cdp_session(pg)
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            E, W = pg.evaluate, pg.wait_for_timeout
            async def T(type, x=0, y=0): await cdp.send("Input.dispatchTouchEvent", {"type": type, "touchPoints": [] if type == "touchEnd" else [{"x": x, "y": y}]})
            async def center(sel): r = await pg.locator(sel).first.bounding_box(); return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
            async def hold(sel):
                x, y = await center(sel)
                if touch: await T("touchStart", x, y); await W(650); await T("touchEnd")
                else: await pg.mouse.click(x, y, button="right")
                await W(300)
            async def drag(sel, to):
                x, y = await center(sel); tx = (await pg.locator(to).bounding_box())["x"] + 4
                if touch:
                    await T("touchStart", x, y); await W(650)
                    for i in range(1, 13): await T("touchMove", x + (tx - x) * i / 12, y); await W(16)
                    await T("touchEnd")
                else:
                    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(tx, y, steps=12); await pg.mouse.up()
                await W(350)
            menu = lambda: E('[...document.querySelectorAll(".imenu button")].map(b=>b.textContent).join(" , ")')
            tap = lambda t: pg.click(f'.imenu button >> text="{t}"')
            fns = lambda: E('S.prog.funcs.map(f=>f.name).join()')
            tabs = lambda: E('TABS.list.map(t=>t.id===TABS.active?S.name+"*":t.name).join("|")')
            rec = lambda: E('recentList().map(r=>r.name).join("|")')
            print("== touch" if touch else "== mouse")
            await E('s=>{setProject("اول",parseProgram(s),[]); renderTabbar(); saveLocal()}', P); await W(300)
            await hold('.ftab.fn >> nth=1'); print("menu:", await menu(), "| flow", await E('S.flow'))
            await tap("کپی تابع"); await W(200)
            await drag('.ftab.fn >> nth=0', '.ftab.fn >> nth=2'); print("drag fn:", await fns(), "| flow", await E('S.flow'))
            await E('undo()'); print("undo:", await fns())
            await E('openNewBlankTab("دوم")'); await W(300)
            await pg.click('.ftab-paste'); await W(300); print("paste:", await fns())
            await pg.click('.ftab-paste'); await W(300); print("again:", await fns())
            await E('S.prog.funcs.find(f=>f.name==="sq").body[0].value=parseExpr("a+1"); refresh()')
            await pg.click('.ftab-paste'); await W(300); print("conflict:", await fns()); print(await E('serializeProgram(S.prog)'))
            await pg.click('.ftab.active [data-a=menu]'); await W(200); await tap("تکثیر"); await W(300); print("dup fn:", await fns())
            await drag('.dtab >> nth=0 >> .dt-name', '.dtab >> nth=1'); print("drag tab:", await tabs())
            await hold('.dtab >> nth=0 >> .dt-name'); print("tab menu:", await menu()); await tap("تکثیر تب"); await W(300); print(await tabs())
            await pg.click('.dtab.active [data-a=menu]'); await W(200); await tap("بستن تب"); await W(300); print(await tabs())
            await E('showStart()'); await W(600); print("recent:", await rec())
            await hold('#st-recent [data-ri="0"]'); print("recent menu:", await menu(), "| start", await E('!$("#welcome").classList.contains("hidden")'))
            await tap("تغییر نام"); await pg.fill('#rr-name', 'نام نو'); await pg.click('#modal-foot .primary'); await W(300); print("renamed:", await rec(), "/", await tabs())
            await pg.click('.st-more >> nth=0'); await tap("حذف از فهرست"); await W(300); await E('saveLocal()'); print("deleted:", await rec())
            await pg.click('#toast .toast-act'); await W(300); print("restored:", await rec())
            await pg.click('.st-more >> nth=0'); await tap("تکثیر"); await W(300); print("dup:", await rec())
            await E('hideStart(); openDraw("free")'); await W(500)
            await E('D.flows=[newFlow("main"),newFlow("f","int",""),newFlow("g","int","")]; D.cur=1; drawAll()'); await W(300)
            await drag('#d-tabs .ftab.fn >> nth=0 >> span >> nth=0', '#d-tabs .ftab.fn >> nth=1')
            print("draw:", await E('D.flows.map(f=>f.name).join()+" cur="+D.flows[D.cur].name'))
            print("errs", errs); await c.close()
        await b.close()
asyncio.run(main())
