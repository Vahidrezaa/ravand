import asyncio
from playwright.async_api import async_playwright
SRC='__APP__'
CODE="main {\n decl int a, b\n input(a, b)\n output(a + b)\n}"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1280,'height':800}); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>{setProject("جمع",parseProgram(c),["3","4"]);S.tests=normTests({cmp:"float",tol:0.01,limit:5000,cases:[{inputs:["3","4"],expected:"7",name:"n",hidden:true}]})}',CODE)
        # share roundtrip
        r=await pg.evaluate('async()=>{const tok=await makeShareToken();const d=await readShareToken(tok);return JSON.stringify(d.tests)}')
        print('share',r)
        # JSON file roundtrip (what saveProject writes)
        r=await pg.evaluate('''()=>{const txt=JSON.stringify({ app: "flowchart", version: 2, name: S.name, text: serializeProgram(S.prog), inputs: S.inputs, tests: S.tests });
          const p=readProjectText("x.json",txt);return JSON.stringify(p.tests)}''')
        print('file',r)
        # old file without tests -> opens, empty tests
        r=await pg.evaluate('''()=>{const p=readProjectText("x.json",JSON.stringify({app:"flowchart",version:2,name:"old",text:serializeProgram(S.prog),inputs:[]}));openInTab(p.name,p.prog,p.inputs,p.tests);return S.tests.cases.length}''')
        print('old file tests',r)
        # malicious tests payload
        r=await pg.evaluate('''()=>{const evil={cmp:"<img src=x onerror=window.__x=1>",cases:[{name:"<img src=x onerror=window.__x=1>",inputs:["<b>"],expected:"<script>window.__x=1</script>",hidden:false}]};
          openInTab("evil",parseProgram("main {\\n output(1)\\n}"),[],evil);showPane("pane-tests");runTests();return 1}''')
        await pg.wait_for_timeout(500)
        print('xss executed:',await pg.evaluate('()=>window.__x||0'),'imgs in tests-ui:',await pg.evaluate('()=>document.querySelectorAll("#tests-ui img, #tests-ui script, #tests-ui b").length'))
        # recents keep tests
        await pg.evaluate('()=>{openInTab("rec",parseProgram("main {\\n output(1)\\n}"),[],{cases:[{inputs:[],expected:"1"}]});saveLocal()}')
        print('recent tests',await pg.evaluate('()=>JSON.parse(localStorage.getItem("fc.recent"))[0].tests.cases.length'))
        print(errs)
asyncio.run(main())
