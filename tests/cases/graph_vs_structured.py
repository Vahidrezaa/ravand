import asyncio,json
from playwright.async_api import async_playwright
# هر فلوچارتِ نمونه: رسم از روی برنامه → اجرای گراف باید دقیقاً مثل موتور ساخت‌یافته باشد
JS = r'''()=>{
 const res={n:0,bad:[],conv:{}};
 const drawFrom=(prog)=>["main",...prog.funcs.map(f=>f.name)].map(name=>{
   const g=compileFlow(prog,name), fn=prog.funcs.find(f=>f.name===name);
   const nodes=g.nodes.map((n,i)=>({id:n.id,type:n.type,text:(n.type==="start"||n.type==="end"||n.type==="connector")?"":n.text,x:200,y:i*90}));
   const edges=g.edges.map(e=>({from:e.frm,to:e.to,port:e.port==="back"?(e.label==="true"?"true":e.label==="false"?"false":"next"):(e.label||"next"),in:e.port==="back"?"back":"top"}));
   return {name,ret:fn?fn.ret:null,params:fn?funcHeader(fn).replace(/^[^(]*\(|\)$/g,""):"",nodes,edges};
 });
 openDraw("free");
 for(const fx of FIXTURES){
   const prog=parseProgram(fx.code); D.flows=drawFrom(prog); D.cur=0;
   for(const [cid] of [["course"],["free"]]){
     setConvention(cid);
     const a=analyzeDrawing(CONV.rules);
     if(a.broken){res.bad.push([fx.id,cid,a.issues.map(x=>x.msg).slice(0,3)]);continue}
     const errs=a.issues.filter(x=>x.level==="error"); if(errs.length||!a.structured) res.bad.push([fx.id,cid,"issues",a.issues.map(x=>x.msg).slice(0,3)]);
     for(const t of fx.tests||[]){
       const [lhs,rhs]=t.split("=>").map(x=>x.trim());
       const o={maxSteps:500000}; if(lhs.startsWith("answers=")) o.answers=lhs.slice(8).split(",").map(x=>x.trim()); else o.inputs=lhs.split(/\s+/).filter(Boolean);
       const run=p=>{try{return runToEnd(p,{...o})}catch(e){return "ERR "+e.message}};
       const x=run(prog), y=run(a.prog); res.n++;
       if(x!==y) res.bad.push([fx.id,cid,t,x,y]);
     }
   }
 }
 setConvention("course");
 return res;
}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        r=await pg.evaluate(JS)
        print('runs',r['n'],'bad',len(r['bad'])); 
        for x in r['bad'][:25]: print(json.dumps(x,ensure_ascii=False)[:400])
        print(errs); await b.close()
asyncio.run(main())
