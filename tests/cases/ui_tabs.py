import asyncio,sys,json
from playwright.async_api import async_playwright
SRC='__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={'width':1280,'height':800}); pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.clear()'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        J=lambda x: pg.evaluate(x)
        print('1 tabs at start',await J('TABS.list.length'),'bar visible',await J('getComputedStyle(document.querySelector("#doc-tabs")).display'))
        # work in tab1
        await J('openInTab("اول",parseProgram("main {\\n  decl int a\\n  a = 1\\n}"),[])')   # blank tab reused
        print('2 reuse blank',await J('TABS.list.length'),await J('S.name'))
        await J('mutate(()=>{S.prog.main.body.push(parseProgram("main {\\n a = 2\\n}").main.body[0])},"x")')
        u1=await J('S.undo.length')
        await J('openInTab("دوم",parseProgram("main {\\n  decl int b\\n}"),["5"])')
        print('3 new tab',await J('TABS.list.length'),await J('S.name'),await J('S.undo.length'))
        await J('loadFixture(FIXTURES[0])'); print('4 fixture tab',await J('TABS.list.length'),await J('S.name'))
        ids=await J('TABS.list.map(t=>t.id)')
        await J('switchTab("%s")'%ids[0]); print('5 back to first',await J('S.name'),'undo kept',await J('S.undo.length'),u1,'text has a=2',await J('serializeProgram(S.prog).includes("a = 2")'))
        await J('switchTab("%s")'%ids[1]); print('  second inputs',await J('S.inputs.join(",")'))
        # run stops on switch
        await J('runFast&&0'); await J('step()'); st1=await J('R.status'); await J('switchTab("%s")'%ids[0]); print('6 run state after switch',st1,'->',await J('R.status'))
        await pg.screenshot(path='__OUT__/tabs_desktop.png')
        # rename via tab dblclick not tested; close
        await J('closeTab("%s")'%ids[2]); print('7 closed',await J('TABS.list.length'),'closedStack',await J('TABS.closed.length'),'toast',await J('document.querySelector("#toast").textContent'))
        await J('reopenTab()'); print('  reopened',await J('TABS.list.length'),await J('S.name'))
        # persistence
        await pg.reload(); await pg.wait_for_timeout(700)
        print('8 after reload',await J('TABS.list.length'),await J('TABS.list.map(t=>t.name).join("|")'),'active',await J('S.name'))
        # drag and drop
        r=await J('''(()=>{const dt=new DataTransfer();
          dt.items.add(new File([JSON.stringify({app:"flowchart",version:2,name:"از‌فایل",text:"main {\\n  decl int z\\n  z = 7\\n}",inputs:[]})],"p1.json",{type:"application/json"}));
          dt.items.add(new File(["main {\\n  decl int q\\n  q = 1\\n}"],"کد دوم.txt",{type:"text/plain"}));
          dt.items.add(new File(["x"],"bad.png",{type:"image/png"}));
          const ev=new DragEvent("drop",{dataTransfer:dt,bubbles:true,cancelable:true}); window.dispatchEvent(new DragEvent("dragenter",{dataTransfer:dt,bubbles:true,cancelable:true}));
          const veil=!document.querySelector("#drop-veil").hidden; window.dispatchEvent(ev); return veil})()''')
        await pg.wait_for_timeout(700)
        print('9 drop veil shown',r,'tabs',await J('TABS.list.map(t=>t.name).join("|")'),'toast',await J('document.querySelector("#toast").textContent'),'veil hidden',await J('document.querySelector("#drop-veil").hidden'))
        # exercise tab
        n=await J('TABS.list.length'); await J('solveExercise(EXERCISES[0])'); await pg.wait_for_timeout(300)
        print('10 exercise tab',await J('TABS.list.length'),n,await J('S.ex&&S.ex.id'))
        i0=await J('TABS.list[0].id'); await J('switchTab("%s")'%i0); print('   switch away: ex',await J('S.ex'),end=' ')
        await J('switchTab(TABS.list[TABS.list.length-1].id)'); print('back: ex',await J('S.ex&&S.ex.id'))
        # limit
        for i in range(14): await J('openNewBlankTab("t%d")'%i)
        print('11 limit',await J('TABS.list.length'))
        # export title follows
        print(errs)
        # mobile
        m=await b.new_context(viewport={'width':360,'height':640},is_mobile=True,has_touch=True); mp=await m.new_page(); mp.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await mp.goto('file://'+SRC); await mp.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await mp.reload(); await mp.wait_for_timeout(600)
        print('12 mobile solo bar display',await mp.evaluate('getComputedStyle(document.querySelector("#doc-tabs")).display'))
        await mp.evaluate('openInTab("الف",parseProgram("main {\\n  decl int a\\n}"),[])'); await mp.evaluate('openInTab("ب",parseProgram("main {\\n  decl int b\\n}"),[])')
        print('   two tabs bar',await mp.evaluate('getComputedStyle(document.querySelector("#doc-tabs")).display'))
        await mp.screenshot(path='__OUT__/tabs_mobile.png')
        await mp.click('#btn-more'); await mp.wait_for_timeout(300); await mp.evaluate('document.querySelector("#sheet [data-go=\\"#btn-tabs\\"]").click()'); await mp.wait_for_timeout(400)
        print('   sheet rows',await mp.evaluate('document.querySelectorAll("#sheet [data-tab]").length'))
        await mp.screenshot(path='__OUT__/tabs_sheet.png')
        print(errs)
asyncio.run(main())
