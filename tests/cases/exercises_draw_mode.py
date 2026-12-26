import asyncio
from playwright.async_api import async_playwright
# همه‌ی تمرین‌های کتاب: رسمِ راه‌حل مرجع باید «بررسی» را قبول شود (از جمله حلقه‌های for)
JS=r'''()=>{
 const out={n:0,pass:0,bad:[]};
 for(const ex of EXERCISES){
   openDraw(ex.id); const prog=parseProgram(ex.fx.code);
   D.flows=["main",...prog.funcs.map(f=>f.name)].map(name=>{const g=compileFlow(prog,name), fn=prog.funcs.find(f=>f.name===name);
     return {name,ret:fn?fn.ret:null,params:fn?funcHeader(fn).replace(/^[^(]*\(|\)$/g,""):"",
       nodes:g.nodes.map((n,i)=>({id:n.id,type:n.type,text:["start","end","connector"].includes(n.type)?"":n.text,x:200,y:i*90})),
       edges:g.edges.map(e=>({from:e.frm,to:e.to,port:e.label==="true"||e.label==="false"?e.label:"next",in:e.port==="back"?"back":"top"}))};});
   D.cur=0; drawAll(); checkDrawing(); out.n++;
   const t=$("#d-result").innerText; if(t.includes("آفرین")) out.pass++; else out.bad.push([ex.id,t.slice(0,120)]);
 }
 return out;
}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        print(await pg.evaluate(JS), errs); await b.close()
asyncio.run(main())
