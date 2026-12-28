import asyncio,json
from playwright.async_api import async_playwright
CODE="main {\n  decl int n, s\n  input(n)\n  s = 0\n  while (n > 0) {\n    s = s + n % 10\n    n = n / 10\n  }\n  output(s)\n}"
async def op(pg): await pg.click('[data-view=make]')
async def run_view(pg): await pg.click('[data-view=run]')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1280,'height':900}); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("dialog",lambda d:d.accept())
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('(c)=>openInTab("digsum",parseProgram(c))',CODE)
        await pg.click('[data-pane=pane-tests]'); await pg.wait_for_timeout(200); await op(pg)
        await pg.fill('#pr-title','مجموع ارقام'); await pg.fill('#pr-stmt','عدد n را بخوان و مجموع ارقامش را چاپ کن.\n<img src=x onerror=window.__x=1>')
        # cases
        await run_view(pg)
        for v in ['123','5','0']:
            await pg.click('[data-a=add]'); ins=await pg.query_selector_all('.tc-in'); await ins[-1].fill(v)
            fills=await pg.query_selector_all('[data-a=fill]'); await fills[-1].click()
        # random
        await op(pg); await pg.click('[data-a=pr-rand]'); await pg.fill('#rn-spec','int 1 99999'); await pg.fill('#rn-n','4'); await pg.fill('#rn-seed','7'); await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(300)
        n=await pg.evaluate('S.tests.cases.length'); hid=await pg.evaluate('S.tests.cases.filter(c=>c.hidden).length'); print('cases',n,'hidden',hid, await pg.evaluate('JSON.stringify(S.tests.cases.map(c=>[c.inputs,c.expected]))'))
        # random determinism
        a=await pg.evaluate('(()=>{const r=rng32(7);return genRandomInputs(parseRandSpec("int 1 99999"),r)})()'); b2=await pg.evaluate('(()=>{const r=rng32(7);return genRandomInputs(parseRandSpec("int 1 99999"),r)})()'); print('det',a==b2)
        # validate
        await op(pg); await pg.click('[data-a=pr-valid]'); await pg.wait_for_timeout(200); print((await pg.inner_text('#modal-body'))[:200].replace('\n',' '))
        await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(200); print('limit',await pg.evaluate('S.tests.limit'))
        # share link with ref
        await op(pg); await pg.click('[data-a=pr-link]'); await pg.check('#pr-withref'); await pg.wait_for_timeout(400)
        url=await pg.input_value('#pr-url'); print('url len',len(url))
        await pg.click('#modal-foot button:has-text("بستن")')
        # file
        async with pg.expect_download() as dl:
            await op(pg); await pg.click('[data-a=pr-file]'); await pg.click('#modal-foot button.primary')
        d=await dl.value; path=await d.path(); fj=json.load(open(path)); print('file keys',list(fj.keys()), fj['text'].strip().replace('\n',' '), len(fj['tests']['cases']), 'ref' in fj['tests'] and bool(fj['tests']['ref']))
        # receiver in new context
        ctx2=await b.new_context(viewport={'width':1280,'height':900}); r=await ctx2.new_page(); errs2=[]; r.on("pageerror",lambda e:errs2.append(str(e)))
        await r.goto('file://__APP__'); await r.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")')
        await r.goto(url.replace(url.split('#')[0],'file://__APP__')); await r.wait_for_timeout(800)
        print('recv dialog:', (await r.inner_text('#modal-body'))[:160].replace('\n',' '))
        await r.click('#modal-foot button.primary'); await r.wait_for_timeout(1200); print('after open: hash=',await r.evaluate('location.hash.slice(0,10)'),'modal open:',await r.is_visible('#modal-body'),'tabs',await r.evaluate('TABS.list.length'))
        st=await r.evaluate('JSON.stringify({prog:serializeProgram(S.prog),title:S.tests.title,cases:S.tests.cases.length,ref:!!S.tests.ref,x:window.__x||0,img:!!document.querySelector("#tests-ui img")})'); print(st)
        print('pane visible', await r.is_visible('.pr-view'), (await r.inner_text('.pr-view'))[:80].replace('\n',' '))
        # student solves: paste the solution through ref
        print('ERRS',errs2); await r.click('[data-a=pr-ref]'); print('ERRS2',errs2); await r.wait_for_timeout(200); print('MODAL:',(await r.inner_text('#modal-body'))[:60].replace('\n',' '), await r.eval_on_selector_all('#modal-foot button','b=>b.map(x=>x.textContent)')); await r.click('#modal-foot button.primary'); await r.wait_for_timeout(400)
        await r.click('[data-pane=pane-tests]'); await run_view(r); await r.click('[data-a=runall]'); await r.wait_for_timeout(800)
        print('ref tab results', await r.inner_text('.t-sum') if await r.query_selector('.t-sum') else 'no sum (tests not in ref tab)')
        # file open
        await r.evaluate('(t)=>{const p=readProjectText("q.json",t);openInTab(p.name,p.prog,p.inputs,p.tests)}',json.dumps(fj))
        print('file opened', await r.evaluate('S.tests.title+"|"+S.tests.cases.length+"|"+serializeProgram(S.prog).replace(/\\n/g," ")'))
        # AI JSON import
        js=json.dumps({"title":"دو برابر","statement":"عدد را دو برابر کن","solution":"```\nmain {\n  decl int a\n  input(a)\n  output(a * 2)\n}\n```","cases":[{"name":"x","inputs":["4"],"expected":"8"},{"inputs":["0"],"expected":"0"}]},ensure_ascii=False)
        await r.click('#btn-import-text'); await r.fill('#txt-in','```json\n'+js+'\n```'); await r.click('#modal-foot button.primary'); await r.wait_for_timeout(400)
        print('ai import', await r.evaluate('S.tests.title+"|"+S.tests.cases.length+"|"+serializeProgram(S.prog).includes("a * 2")'))
        await r.click('[data-a=runall]'); await r.wait_for_timeout(500); print(await r.inner_text('.t-sum'))
        await r.click('#btn-ai') if False else None
        await r.screenshot(path='__OUT__/prob_recv.png')
        await pg.screenshot(path='__OUT__/prob_auth.png')
        print(errs,errs2)
asyncio.run(main())
