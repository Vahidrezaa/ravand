import asyncio,json
from playwright.async_api import async_playwright
# هر فلوچارتِ نمونه: رسم از روی برنامه → اجرای گراف باید دقیقاً مثل موتور ساخت‌یافته باشد
JS = r'''([SRC,SRC2])=>{
 const res={n:0,bad:[],conv:{}};
 const drawFrom=(prog)=>["main",...prog.funcs.map(f=>f.name)].map(name=>{
   const g=compileFlow(prog,name), fn=prog.funcs.find(f=>f.name===name);
   const nodes=g.nodes.map((n,i)=>({id:n.id,type:n.type,text:(n.type==="start"||n.type==="end"||n.type==="connector")?"":n.text,x:200,y:i*90}));
   const edges=g.edges.map(e=>({from:e.frm,to:e.to,port:e.port==="back"?(e.label==="true"?"true":e.label==="false"?"false":"next"):(e.label||"next"),in:e.port==="back"?"back":"top"}));
   return {name,ret:fn?fn.ret:null,params:fn?funcHeader(fn).replace(/^[^(]*\(|\)$/g,""):"",nodes,edges};
 });
 openDraw("free");
 for(const fx of [{id:'P1',code:SRC,tests:['7 => x','3 => x','12 => x']},{id:'P2',code:SRC2,tests:[' => x']}]){
   const prog=parseProgram(fx.code); D.flows=drawFrom(prog); D.cur=0;
   for(const [cid] of [["course"],["free"]]){
     setConvention(cid);
     const a=analyzeDrawing(CONV.rules);
     if(a.broken){res.bad.push([fx.id,cid,a.issues.map(x=>x.msg).slice(0,3)]);continue}
     const errs=a.issues.filter(x=>x.level==="error"); if(errs.length) res.bad.push([fx.id,cid,"issues",a.issues.map(x=>x.msg).slice(0,3)]);
     for(const t of fx.tests||[]){
       const [lhs,rhs]=t.split("=>").map(x=>x.trim());
       const o={maxSteps:500000}; if(lhs.startsWith("answers=")) o.answers=lhs.slice(8).split(",").map(x=>x.trim()); else o.inputs=lhs.split(/\s+/).filter(Boolean);
       const run=p=>{try{return runToEnd(p,{...o})}catch(e){return "ERR "+e.message}};
       const x=run(prog), y=run(a.prog); res.n++; const z=a.structured?run(a.structured):null; (res.ex=res.ex||[]).push([fx.id,cid,!!a.structured, z===null?null:z===x]); if(!a.structured){try{buildDrawing()}catch(e){res.ex.push(e.message)}}
       if(x!==y) res.bad.push([fx.id,cid,t,x,y]);
     }
   }
 }
 setConvention("course");
 return res;
}'''
P1='''func int fact(int n) {
  decl int r = 1, i = 2
  do {
    r = r * i
    i++
  } while (i <= n)
  return(r)
}
main {
  decl int n, k = 0, s = 0
  input(n)
  do {
    k++
    if (k % 3 == 0) {
      s += k
    } else if (k % 3 == 1) {
      s--
    } else if (k == 5) {
      s = s + 100
    } else {
      ++s
    }
  } while (k < n)
  output(s)
  newline
  decl int twice = s * 2
  output(twice)
  newline
  for (k = 0; k < 3; k++) {
    decl int sq = k * k, A[2] = {1, 2}
    A[1]++
    output(sq, A[1])
  }
  newline
  do {
    do {
      n--
    } while (n > 2)
    decl int z = n + 1
    output(z)
  } while (n > 10)
  output(fact(5))
}'''
P2='''main {
  decl int i = 0, s = 0, j
  do {
    i++
    j = 0
    do {
      j++
      s += j
    } while (j < i)
    if (s > 4) {
      s--
    } else if (s == 1) {
      s++
    }
  } while (i < 20)
  output(s)
}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        r=await pg.evaluate(JS,[P1,P2])
        print('runs',r['n'],'bad',len(r['bad'])); 
        print(r.get('ex'))
        for x in r['bad'][:25]: print(json.dumps(x,ensure_ascii=False)[:400])
        print(errs); await b.close()
asyncio.run(main())
