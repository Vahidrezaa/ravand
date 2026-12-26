import asyncio,sys
from playwright.async_api import async_playwright
CODE="""func int sq(int x) {
  return(x * x)
}
func int cube(int x) {
  return(x * x * x)
}
main {
  decl int n, i, s
  input(n)
  s = 0
  for (i = 1; i <= n; i += 1) {
    if (i % 2 != 0) {
      s = s + sq(i)
    } else {
      s = s + cube(i)
    }
  }
  output(s)
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c),["4"])',CODE)
        await pg.evaluate('EXP.header=true;EXP.title="تمرین ۱";EXP.student="علی";EXP.parts={main:true,funcs:true,trace:false}')
        for fit in ['one','multi']:
            await pg.evaluate(f'EXP.fit="{fit}"')
            await pg.evaluate('()=>{pdfPrint()}'); await pg.wait_for_timeout(400)
            pdf=await pg.pdf(prefer_css_page_size=True,print_background=True); open(f'__OUT__/v_{fit}.pdf','wb').write(pdf)
            data=await pg.evaluate('async()=>{const b=await pdfBlob();const u=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}')
            import base64; open(f'__OUT__/i_{fit}.pdf','wb').write(base64.b64decode(data))
asyncio.run(main())
