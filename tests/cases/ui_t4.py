import asyncio
from playwright.async_api import async_playwright
APP='file://__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':768}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(600); await pg.click('#wc-start')
        # run every sample through the UI controller
        r=await pg.evaluate('''async()=>{const bad=[];for(const f of FIXTURES){loadFixture(f);S.speed=5;
          const [a]=f.tests[0].split('=>');const ans=a.trim().startsWith('answers=')?a.trim().slice(8).split(',').map(x=>x.trim()==='T'):[];
          run();let n=0;while((R.status==='running'||R.status==='waiting')&&n++<600){await new Promise(z=>setTimeout(z,5));
            if(R.status==='waiting'){await new Promise(z=>setTimeout(z,5));const bs=document.querySelectorAll('#modal-foot button');if(!ans.length){bad.push(f.id+' waits');stopRun();break}bs[ans.shift()?0:1].click()}}
          if(R.status!=='done'||R.error)bad.push(f.id+' '+R.status+' '+(R.lines.at(-1)));
          traceTables()&&renderTrace();renderVars();
          const t=$('#toast').textContent; }return bad}''')
        print('ui samples bad:',r)
        async def load(code,inputs=[]):
            await pg.evaluate('([c,i])=>{setProject("t",parseProgram(c),i);S.speed=5}',[code,inputs])
        # recursion + nested trace + array
        await load('func int fact(int n) {\n decl int r\n r = 1\n if (n>1) {\n  r = n*fact(n-1)\n }\n return r\n}\nmain {\n decl int A[3], i\n for (i=0;i<3;i=i+1) {\n  A[i]=fact(i+1)\n }\n output(A[0],A[1],A[2])\n}')
        await pg.click('#btn-run'); await pg.wait_for_timeout(500)
        print(await pg.inner_text('#console'), await pg.locator('.trace-nested').count())
        await pg.click('#side .tabs [data-pane=pane-trace]'); await pg.screenshot(path='f1.png')
        # breakpoint then continue
        await load('main {\n decl int a\n a=1\n a=2\n output(a)\n}')
        await pg.locator('.g-node[data-i="3"]').click(modifiers=['Shift'])
        await pg.click('#btn-run'); await pg.wait_for_timeout(1500); s1=await pg.evaluate('R.status')
        await pg.click('#btn-run'); await pg.wait_for_timeout(1500); print('bp',s1,await pg.evaluate('R.status'),await pg.inner_text('#console'))
        # runtime error highlight
        await load('main {\n decl int A[2]\n A[1+4]=1\n}')
        await pg.click('#btn-run'); await pg.wait_for_timeout(1500); print('err',await pg.locator('.g-node.err').count(), await pg.inner_text('#console'))
        # fold, move, delete structure, rename
        await load('func void p() {\n output("p")\n return\n}\nmain {\n decl int a\n a=1\n if (a>0) {\n  call p()\n }\n output(a)\n}')
        await pg.evaluate('S.sel=S.prog.main.body[2];toggleFold(S.sel);renderActionBar()'); await pg.screenshot(path='f2.png')
        await pg.evaluate('toggleFold(S.sel);moveStmt(S.sel,1)'); 
        await pg.click('#actionbar >> text=حذف'); await pg.click('#modal-foot .primary')
        await pg.click('#btn-undo')
        await pg.evaluate('S.flow="p";refresh()'); await pg.click('.ftab.active [data-a=edit]'); await pg.fill('#fn-name','q'); await pg.click('#modal-foot .primary')
        print(await pg.evaluate('serializeProgram(S.prog)'))
        # text import with bad line, then problems
        await pg.click('#btn-import-text'); await pg.fill('#txt-in','main {\n x = 1\n}'); await pg.click('#modal-foot .primary')
        await pg.click('#side .tabs [data-pane=pane-err]'); print(await pg.inner_text('#problems'))
        # stop while waiting for input
        await load('main {\n decl int a\n input(a)\n}')
        await pg.click('#btn-run'); await pg.wait_for_timeout(1200); await pg.keyboard.press('Escape'); print('after esc',await pg.evaluate('R.status'))
        print(errs); await b.close()
asyncio.run(main())
