import asyncio, json
from playwright.async_api import async_playwright
CODES=['main {\n decl int s = 0, i = 1, A[3] = {5, 6}\n while (i <= 3) {\n  s = s + i\n  i = i + 1\n }\n A[2] = s\n output(s)\n}',
'func int sq(int x) {\n return x * x\n}\nmain {\n decl int a, b = 2\n input(a)\n b = sq(a) + b\n output(b)\n output("v", a)\n}']
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(500); await pg.click('#wc-start')
        for code in CODES:
            res={}
            for mode in ['compiled','interp']:
                await pg.evaluate('([c,m])=>{setProject("t",parseProgram(c),["4"]);S.breakpoints.clear();if(m==="interp")S.breakpoints.add("zz");}',[code,mode])
                await pg.evaluate('runFast()'); await pg.wait_for_function('R.status==="done"||R.status==="paused"',timeout=8000)
                res[mode]=await pg.evaluate('''()=>{const f=t=>t&&({h:t.head.join("|"),r:t.rows.map(r=>r.call?{c:r.call,ch:f(r.child)}:r.ret!==undefined?'ret '+r.ret:r.cells.map(c=>c.v).join("|"))});
                  const out={};
                  TRACE_MODE="course";out.course=f(traceTables());TRACE_MODE="detail";out.detail=f(traceTables());return out}''')
            print('course eq',res['compiled']['course']==res['interp']['course'],'detail eq',res['compiled']['detail']==res['interp']['detail'])
            if res['compiled']!=res['interp']:
                print(json.dumps(res['compiled']['course'],ensure_ascii=False)[:500]); print(json.dumps(res['interp']['course'],ensure_ascii=False)[:500])
        print(errs); await b.close()
asyncio.run(main())
