"""خروجیِ چند پروژه: سربرگ برای هر پروژه، عنوان و نام فایل، و لینک‌های فهرستِ راهنما."""
import asyncio
from playwright.async_api import async_playwright
JS='''()=>{ openInTab("اول",parseProgram("main {\\n output(1)\\n}"),[]); openInTab("دوم",parseProgram("main {\\n output(2)\\n}"),[]);
 openExport(); EXP.header=true; EXP.student="NAME1"; EXP.sid="401"; EXP.date="D"; const ids=TABS.list.slice(-2).map(t=>t.id);
 const count=(s,x)=>s.split(x).length-1, o={};
 const look=()=>exportDoc().map(d=>{const h=d.items.find(i=>i.info).inner; return [d.name, h.includes("NAME1"), h.includes(">"+d.name+"<"), d.run]});
 EXP.projects=ids; o.multi=look(); o.name=exportName(); o.image=count(combinedSvg(false,true).svg,"NAME1");
 const run=buildPages(exportDoc(),595,842).map(p=>p.run); o.runOnFirstPages=run;
 EXP.projects=[ids[0]]; o.one=look(); o.oneName=exportName();
 EXP.title="عنوان من"; EXP.projects=ids; o.custom=exportDoc().map(d=>d.items.find(i=>i.info).inner.includes("عنوان من"));
 closeModal(); openAbout(); o.toc=[$$("#about-body ol")[0].querySelectorAll("li").length, $$("#about-body ol")[0].querySelectorAll("a[data-go]").length];
 return o; }'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for k,v in (await pg.evaluate(JS)).items(): print(k,v)
        print(errs); await b.close()
asyncio.run(main())
