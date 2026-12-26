import asyncio,sys
from playwright.async_api import async_playwright
SRC='__APP__'
P1="""func int sq(int x) {
  return x * x
}
main {
  decl int i, t = 0, n
  input(n)
  for (i = 1; i <= n; i = i + 1) {
    t = t + sq(i)
  }
  output("مجموع مربع‌ها:", t)
}"""
P2=open('__DATA__/big.txt').read()
P3="""main {
  decl int a, b
  input(a, b)
  output(a + b)
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':800})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('window.print=()=>{}')
        await pg.evaluate('(a)=>{setProject("مربع",parseProgram(a[0]),["6"]);openInTab("مجموع",parseProgram(a[2]),["3"]);openInTab("ماستر",parseProgram(a[1]),["1","1"]);}',[P1,P2,P3])
        print(await pg.evaluate('()=>TABS.list.map(t=>t.name+":"+t.id)'))
        # case A: single current project, all+trace (current is mastermind w/o run -> expect error) ; switch to first tab & run
        await pg.evaluate('()=>{switchTab(TABS.list[0].id);runFast()}'); await pg.wait_for_timeout(800)
        for name,setup in [('single',"EXP.projects=null;EXP.parts={main:true,funcs:true,trace:true};EXP.header=true;EXP.title='تمرین ۱';EXP.student='نمونه'"),('multi',"EXP.projects=TABS.list.map(t=>t.id);EXP.parts={main:true,funcs:true,trace:true};EXP.header=true")]:
            await pg.evaluate(setup+";EXP.layout='portrait';EXP.fit='one'")
            t=await pg.evaluate('()=>{const t=performance.now();pdfPrint();return Math.round(performance.now()-t)}'); await pg.wait_for_timeout(300)
            n=await pg.evaluate('()=>document.querySelectorAll("#print-root .pp").length')
            pdf=await pg.pdf(prefer_css_page_size=True,print_background=True)
            open(f'__OUT__/{name}.pdf','wb').write(pdf)
            print(name,'build ms',t,'pages dom',n,'pdf bytes',len(pdf))
        # state intact?
        print(await pg.evaluate('()=>({name:S.name,tabs:TABS.list.length,status:R.status,rows:R.rows.length})'))
        print(errs)
asyncio.run(main())
