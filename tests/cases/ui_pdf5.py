import asyncio,json,subprocess
from playwright.async_api import async_playwright
P=json.load(open('__DATA__/pdf_progs.json'))
CHECK='''()=>{
  const [pw,ph]=EXP.layout==="landscape"?[842,595]:[595,842]; const pages=buildPages(exportDoc(),pw,ph); const M=28, bad=[];
  pages.forEach((pg,i)=>{ pg.els.forEach(e=>{ const b=e.y+e.part*e.sc; if(e.y<M-0.5||b>ph-M+0.5||e.x<M-0.5||e.x+e.w*e.sc>pw-M+0.5) bad.push(["bounds",i+1,Math.round(e.y),Math.round(b)]); });
    const els=[...pg.els].sort((a,b)=>a.y-b.y); for(let k=1;k<els.length;k++){const a=els[k-1],b=els[k]; for(let j=0;j<k;j++){const o=els[j]; if(o.x<b.x+b.w*b.sc-0.5&&b.x<o.x+o.w*o.sc-0.5&&o.y<b.y+b.part*b.sc-0.5&&b.y<o.y+o.part*o.sc-0.5) bad.push(["overlap",i+1]);}}
    });
  return {n:pages.length,bad:bad.slice(0,5), perPage:pages.map(p=>p.els.length)};
}'''
async def run(pg,name,setup,fit,layout):
    await pg.evaluate(f'EXP.fit="{fit}";EXP.layout="{layout}"')
    r=await pg.evaluate(CHECK)
    await pg.evaluate('()=>{pdfPrint()}'); await pg.wait_for_timeout(300)
    pdf=await pg.pdf(prefer_css_page_size=True,print_background=True); open('__OUT__/x.pdf','wb').write(pdf)
    n=int([l for l in subprocess.run(['pdfinfo','__OUT__/x.pdf'],capture_output=True,text=True).stdout.split('\n') if l.startswith('Pages')][0].split()[1])
    print(name,fit,layout,'pages',r['n'],'pdf',n,'MISMATCH' if n!=r['n'] else '', r['bad'], r['perPage'])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':900})
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate('EXP.header=true;EXP.title="تمرین";EXP.student="علی"')
        for name,code,inp in [('tall',P['tall'],['30','5']),('loop',P['loop'],['70'])]:
            await pg.evaluate('(a)=>openInTab(a[0],parseProgram(a[1]),a[2])',[name,code,inp])
            await pg.click('#btn-fast'); await pg.wait_for_timeout(1500)
            for parts in [{'main':True,'funcs':True,'trace':False},{'main':True,'funcs':True,'trace':True}]:
                await pg.evaluate(f'EXP.parts={json.dumps(parts)}')
                for fit in ['one','multi']:
                    for lay in ['portrait','landscape']:
                        await run(pg,name+('+trace' if parts['trace'] else ''),None,fit,lay)
        # multi-project
        await pg.evaluate('EXP.projects=TABS.list.map(t=>t.id);EXP.parts={main:true,funcs:true,trace:true}')
        for fit in ['one','multi']: await run(pg,'2projects',None,fit,'portrait')
asyncio.run(main())
