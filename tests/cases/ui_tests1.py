import asyncio
from playwright.async_api import async_playwright
SRC='__APP__'
CODE="""main {
  decl int a, b
  input(a, b)
  output(a + b)
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1280,'height':800}); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>{setProject("جمع",parseProgram(c),["3","4"])}',CODE)
        await pg.click('[data-pane=pane-tests]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=addcur]'); await pg.wait_for_timeout(200)
        print('after addcur',await pg.evaluate('()=>JSON.stringify(S.tests.cases.map(c=>[c.inputs,c.expected]))'))
        await pg.click('[data-a=add]'); await pg.fill('.tcase >> nth=1 >> .tc-in','10 20'); await pg.fill('.tcase >> nth=1 >> .tc-exp','31')
        await pg.click('[data-a=runall]'); await pg.wait_for_timeout(500)
        print('summary',await pg.inner_text('.t-sum'))
        print('res2',await pg.inner_text('.tcase >> nth=1 >> .tc-res'))
        # hidden
        await pg.click('[data-view=make]'); await pg.check('.tcase >> nth=1 >> .tc-hid'); await pg.click('[data-view=run]'); await pg.wait_for_timeout(100)
        print('hidden res',await pg.inner_text('.tcase >> nth=1 >> .tc-res'))
        # limit + loop program
        await pg.evaluate('(c)=>{S.tests.limit=100;S.tests.cases.push({id:"x1",name:"",inputs:["5"],expected:"1",hidden:false});renderTests()}')
        await pg.evaluate('()=>{setProject("loop",parseProgram("main {\\n decl int n, i, s\\n input(n)\\n s = 0\\n for (i = 1; i <= n; i = i + 1) {\\n  s = s + i\\n }\\n output(s)\\n}"),["5"]);S.tests=normTests({limit:100,cases:[{inputs:["5"],expected:"15"},{inputs:["1000"],expected:"500500"},{inputs:[],expected:"0"},{inputs:["3"],expected:"7"}]});renderTests()}')
        await pg.click('[data-a=runall]'); await pg.wait_for_timeout(600)
        print(await pg.evaluate('()=>[...document.querySelectorAll(".tcase .tc-res .st")].map(x=>x.textContent)'))
        # float compare
        await pg.evaluate('()=>{setProject("avg",parseProgram("main {\\n decl int a, b\\n decl real m\\n input(a, b)\\n m = (a + b) / 3.0\\n output(m)\\n}"),[]);S.tests=normTests({cmp:"float",tol:1e-3,cases:[{inputs:["1","1"],expected:"0.6667"},{inputs:["1","1"],expected:"0.67"}]});renderTests()}')
        await pg.click('[data-a=runall]'); await pg.wait_for_timeout(300)
        print('float',await pg.evaluate('()=>[...document.querySelectorAll(".tcase .tc-res .st")].map(x=>x.textContent)'))
        # persistence: tab switch + reload
        await pg.evaluate('()=>{openInTab("دیگر",parseProgram("main {\\n}"),[])}'); await pg.wait_for_timeout(200)
        print('other tab tests',await pg.evaluate('()=>S.tests.cases.length'))
        await pg.evaluate('()=>switchTab(TABS.list[0].id)')
        print('back',await pg.evaluate('()=>[S.name,S.tests.cases.length,S.tests.cmp]'))
        await pg.reload(); await pg.wait_for_timeout(600)
        print('after reload',await pg.evaluate('()=>[S.name,S.tests.cases.length,S.tests.cmp,TABS.list.length]'))
        # sanitize
        print(await pg.evaluate('()=>JSON.stringify(normTests({cmp:"x",tol:9,limit:1e12,cases:[{inputs:"abc",expected:{a:1},hidden:"yes"},null,5]}))'))
        print(errs)
asyncio.run(main())
