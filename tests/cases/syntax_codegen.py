import asyncio,json,subprocess,os
from playwright.async_api import async_playwright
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
BAD='''main {
  decl int i
  for (i = 0; i < 2; i++) {
    decl int q = i
  }
  output(q)
}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1100,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        r=await pg.evaluate('''([src,bad])=>{const o={};
          for(const c of ["course","iso","free"]){setConvention(c); o["check_"+c]=staticCheck(parseProgram(src)).map(x=>x.level[0]+" "+x.msg)}
          const p=parseProgram(src), t=serializeProgram(p); o.stable=serializeProgram(parseProgram(t))===t; o.elseif=(t.match(/} else if/g)||[]).length;
          o.run=runToEnd(p,{inputs:["7"]}); o.scope=staticCheck(parseProgram(bad)).map(x=>x.msg);
          o.nan=["new","old"].some(l=>{LOOP_STYLE=l; return ["main","fact"].some(f=>/NaN|undefined/.test(layoutFlow(p,f,{}).render(LIGHT)))}); LOOP_STYLE="new";
          o.cg={}; for(const lang of ["cpp","c","py"]) for(const mode of ["natural","exact"]) o.cg[lang+"_"+mode]=genCode(p,lang,{mode,int32:true});
          setConvention("course"); return o}''',[P1,BAD])
        for k in ['check_course','check_iso','check_free','stable','elseif','run','scope','nan']: print(k,repr(r[k]))
        exp=None
        for k,v in r['cg'].items():
            code=v if isinstance(v,str) else v.get('code',v)
            lang=k.split('_')[0]; d='__OUT__/cg145'; os.makedirs(d,exist_ok=True); f=f'{d}/{k}.'+{'cpp':'cpp','c':'c','py':'py'}[lang]; open(f,'w').write(code)
            if lang=='py': res=subprocess.run(['python3',f],input='7\n',capture_output=True,text=True,timeout=10)
            else:
                c=subprocess.run(['g++' if lang=='cpp' else 'gcc',f,'-o',f+'.bin','-lm'],capture_output=True,text=True)
                if c.returncode: print(k,'COMPILE FAIL',c.stderr[:700]); continue
                res=subprocess.run([f+'.bin'],input='7\n',capture_output=True,text=True,timeout=10)
            norm=lambda s:' '.join(s.split())
            print(k, 'OK' if norm(res.stdout)==norm(r['run'] if isinstance(r['run'],str) else str(r['run'])) else 'DIFF '+repr(res.stdout)+res.stderr[:300])
        await pg.evaluate('src=>{openInTab("x",parseProgram(src),["7"])}',P1); await pg.wait_for_timeout(500); await pg.screenshot(path='v145/main.png')
        await pg.evaluate('()=>{S.flow="fact"; refresh(); fitToScreen()}'); await pg.wait_for_timeout(500); await pg.screenshot(path='v145/fact.png')
        print(errs); await b.close()
asyncio.run(main())
