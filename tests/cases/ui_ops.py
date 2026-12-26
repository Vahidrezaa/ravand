import asyncio,base64
from playwright.async_api import async_playwright
CODE=open('u_pdf3.py').read().split('CODE="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c),["4"])',CODE)
        await pg.evaluate('EXP.parts={main:true,funcs:false,trace:false};EXP.scale=3')
        for ops in ['ascii','math','liga']:
            await pg.evaluate(f'EXP.ops="{ops}"')
            d=await pg.evaluate('async()=>{const b=await pngBlob();const u=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}')
            open(f'__OUT__/ops_{ops}.png','wb').write(base64.b64decode(d))
            print(ops, await pg.evaluate('exportItems()[0].inner.includes("≠")'))
asyncio.run(main())
