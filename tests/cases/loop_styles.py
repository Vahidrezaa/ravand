import asyncio,json
from playwright.async_api import async_playwright
# رسمِ همه‌ی تمرین‌ها با جای شکل‌های نمای اصلی (هر دو سبک)، بعد: «بررسی»، تبدیل به for، و عبور فلش از روی شکل
JS=r'''(style)=>{
 LOOP_STYLE=style; const out={n:0,pass:0,bad:[],fors:[0,0],cross:[]};
 for(const ex of EXERCISES){
  openDraw(ex.id); const prog=parseProgram(ex.fx.code);
  D.flows=["main",...prog.funcs.map(f=>f.name)].map(name=>{
    const fn=prog.funcs.find(f=>f.name===name), lay=layoutFlow(prog,name,{}); lay.render(LIGHT);
    const nodes=[],edges=[]; let k=0;
    const add=(type,text,stmt,role)=>{ const r=lay.nodes.filter(n=>n.stmt===stmt&&(!role||n.type===role))[0]; const id="n"+(++k);
      nodes.push({id,type,text,x:r?Math.round(r.x+r.w/2):0,y:r?Math.round(r.y):null}); return id; };
    const link=(tails,to,back)=>tails.forEach(t=>edges.push({from:t[0],to,port:t[1],in:back?"back":"top",...(t[2]&&{side:t[2]})}));
    const N=id=>nodes.find(n=>n.id===id), H=id=>geom(N(id),{nodes}).h, low=ids=>Math.max(...ids.map(t=>N(t[0]).y+H(t[0])));
    const names=new Set(prog.funcs.map(f=>f.name));
    function seq(list,tails){ for(const s of list){
      if(s.k==="if"){ const d=add("decision",condText(s.cond),s,"decision"); link(tails,d);
        const a=seq(s.then,[[d,"true"]]), b=seq(s.else||[],[[d,"false"]]), c="n"+(++k);
        nodes.push({id:c,type:"connector",text:"",x:N(d).x,y:Math.max(low(a.concat(b)),N(d).y+H(d))+14}); link(a.concat(b),c); tails=[[c,"next"]]; }
      else if((s.k==="while"||s.k==="for")&&style==="old"){
        if(s.k==="for"){ const i=add("process",s.init.text,s,"process"); link(tails,i); tails=[[i,"next"]]; }
        const d=add("decision",s.k==="for"?s.cond.text:condText(s.cond),s,"decision"), c="n"+(++k);
        nodes.push({id:c,type:"connector",text:"",x:N(d).x,y:N(d).y-37}); link(tails,c); link([[c,"next"]],d);
        let e=seq(s.body,[[d,"true","down"]]);
        if(s.k==="for"){ const all=lay.nodes.filter(n=>n.stmt===s&&n.type==="process"), r=all[all.length-1], u="n"+(++k);
          nodes.push({id:u,type:"process",text:s.step.text,x:N(d).x,y:Math.round(r.y)}); link(e,u); e=[[u,"next"]]; }
        link(e,c); tails=[[d,"false"]]; }
      else if(s.k==="while"||s.k==="for"){ const h=add(s.k,s.k==="for"?[s.init.text,s.cond.text,s.step.text].join("; "):condText(s.cond),s,s.k); link(tails,h);
        link(seq(s.body,[[h,"true"]]),h,true); tails=[[h,"false"]]; }
      else { const n=add(stmtType(s,names),stmtText(s),s); link(tails,n); tails=s.k==="return"?[]:[[n,"next"]]; }
    } return tails; }
    const st="n"+(++k); nodes.push({id:st,type:"start",text:"",x:0,y:0});
    const {items,ret}=splitReturn((fn||prog.main).body,!fn); const t=seq(items,[[st,"next"]]);
    const sr=lay.nodes.find(n=>n.type==="start"); if(sr){nodes[0].x=Math.round(sr.x+sr.w/2); nodes[0].y=Math.round(sr.y);}
    if(t.length){ const z="n"+(++k), last=lay.nodes[lay.nodes.length-1];
      nodes.push({id:z,type:fn?"return":"end",text:fn&&ret?stmtText(ret):"",x:nodes[0].x,y:Math.round(last.y)}); link(t,z); }
    return {name,ret:fn?fn.ret:null,params:fn?funcHeader(fn).replace(/^[^(]*\(|\)$/g,""):"",nodes,edges};
  });
  D.cur=0; drawAll(); out.n++; checkDrawing();
  const msg=$("#d-result").innerText; if(msg.includes("آفرین")) out.pass++; else out.bad.push([ex.id,msg.slice(0,100)]);
  try{ const names=new Set(D.flows.slice(1).map(f=>f.name)); const p=buildDrawing();
    const count=pp=>{let c=0;[pp.main,...pp.funcs].forEach(f=>walkStmts(f.body,s=>{if(s.k==="for")c++}));return c};
    out.fors[0]+=count(prog); out.fors[1]+=count(p); if(count(prog)!==count(p)) out.bad.push([ex.id,"for",count(prog),count(p)]);
  }catch(e){}
  for(const f of D.flows) for(const e of f.edges){ const pts=edgePoints(f,e); if(!pts) continue;
    for(const n of f.nodes){ if(n.id===e.from||n.id===e.to||n.type==="connector") continue; const g=geom(n,f), x1=n.x-g.l+3,x2=n.x+g.r-3,y1=n.y+3,y2=n.y+g.h-3;
      for(let i=1;i<pts.length;i++){ const [a,b]=[pts[i-1],pts[i]];
        if(Math.max(a[0],b[0])>x1&&Math.min(a[0],b[0])<x2&&Math.max(a[1],b[1])>y1&&Math.min(a[1],b[1])<y2){ out.cross.push(ex.id+":"+e.port+"/"+(e.in)+"×"+n.type); i=99; break; } } } }
 }
 LOOP_STYLE="new"; return out;
}'''
async def main():
    import sys
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for st in ['new','old']:
            r=await pg.evaluate(JS,st)
            print(st,'exercises',r['n'],'pass',r['pass'],'for(ref,drawn)',r['fors'],'crossings',len(r['cross']))
            for x in r['bad'][:8]: print('  ',json.dumps(x,ensure_ascii=False)[:200])
            print('  ',r['cross'][:10])
        print(errs); await b.close()
asyncio.run(main())
