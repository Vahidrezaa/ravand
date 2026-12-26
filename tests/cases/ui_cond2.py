import asyncio
from playwright.async_api import async_playwright
CODE=open('u_cond.py').read().split('CODE="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c),["2"])',CODE)
        await pg.click('#btn-fast'); await pg.wait_for_timeout(1500)
        for mode in ['course','simple','classic']:
            r=await pg.evaluate('''(m)=>{TRACE_MODE=m; document.querySelector("#opt-condcol").checked=true; const t=traceTables(); if(!t) return "none"; const tb=Array.isArray(t)?t[0]:t; return JSON.stringify({head:tb.head,rows:tb.rows.filter(r=>r.cells).map(r=>r.cells.map(c=>c.v))})}''',mode)
            print(mode, r[:900])
asyncio.run(main())
