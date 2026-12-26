import asyncio,json,subprocess,os
from playwright.async_api import async_playwright
P='''func int find(int x) {
  decl int i
  for (i = 0; i < 10; i++) {
    if (i == x) {
      return(i * 10)
    }
  }
  return(0 - 1)
}
func int sign(int v) {
  if (v > 0) {
    return(1)
  } else {
    return(0)
  }
}
func void p(int v) {
  if (v < 0) {
    return
  }
  output(v)
  newline
}
main {
  decl int i = 0, j, s = 0, n
  input(n)
  for (i = 1; i <= 20; i++) {
    if (i % 2 == 0) {
      continue
    }
    if (i > n) {
      break
    }
    s += i
  }
  output(s, i)
  newline
  i = 0
  while (i < 10) {
    i++
    if (i == 3) {
      continue
    } else if (i == 6) {
      break
    }
    output(i)
  }
  newline
  i = 0
  do {
    i++
    if (i < 4) {
      continue
    }
    if (i > 6) {
      break
    }
    output(i)
  } while (i < 9)
  newline
  for (i = 0; i < 4; i++) {
    for (j = 0; j < 4; j++) {
      if (j == 2) {
        break
      }
      if (j == 0) {
        continue
      }
      output(i * 10 + j)
    }
    if (i == 2) {
      continue
    }
    output(i)
  }
  newline
  output(find(4), find(99), sign(5))
  newline
  p(0 - 1)
  p(7)
}'''
BAD=['main {\n break\n}','main {\n decl int i = 0\n while (i < 1) {\n break\n i++\n }\n}','func int f(int a) {\n if (a > 0) {\n return(1)\n }\n}\nmain {\n output(f(1))\n}','main {\n return\n}']
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1100,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        r=await pg.evaluate('''([src,bad])=>{const o={}; setConvention("course"); o.course=staticCheck(parseProgram(src)).map(x=>x.msg).slice(0,3); o.courseBad=bad.map(s=>staticCheck(parseProgram(s)).map(x=>x.msg)[0]);
          setConvention("free"); const pr=parseProgram(src), t=serializeProgram(pr); o.stable=serializeProgram(parseProgram(t))===t; S.prog=pr; o.free=validateAll().map(x=>x.msg);
          o.bad=bad.map(s=>{S.prog=parseProgram(s); return validateAll().map(x=>x.msg)}); S.prog=pr;
          o.run=runToEnd(pr,{inputs:["7"]}); o.comp=!!compileProgram(pr);
          o.nan=[]; for(const c of ["free","iso"]) for(const l of ["new","old"]){ setConvention(c); LOOP_STYLE=l; for(const f of ["main","find","sign","p"]) if(/NaN|undefined/.test(layoutFlow(pr,f,{}).render(LIGHT))) o.nan.push(c+l+f)}
          setConvention("free"); o.cg={}; for(const lang of ["cpp","c","py"]) for(const mode of ["natural","exact"]) o.cg[lang+"_"+mode]=genCode(pr,lang,{mode,int32:true}); return o}''',[P,BAD])
        for k in ['course','courseBad','stable','free','bad','run','comp','nan']: print(k,json.dumps(r[k],ensure_ascii=False))
        norm=lambda s:' '.join(s.split())
        for k,v in r['cg'].items():
            code=v if isinstance(v,str) else v.get('code',v); lang=k.split('_')[0]; d='__OUT__/cg146'; os.makedirs(d,exist_ok=True); f=f'{d}/{k}.{lang}'; open(f,'w').write(code)
            if lang=='py': res=subprocess.run(['python3',f],input='7\n',capture_output=True,text=True,timeout=10)
            else:
                c=subprocess.run(['g++' if lang=='cpp' else 'gcc',f,'-o',f+'.bin','-lm'],capture_output=True,text=True)
                if c.returncode: print(k,'COMPILE FAIL',c.stderr[:600]); continue
                res=subprocess.run([f+'.bin'],input='7\n',capture_output=True,text=True,timeout=10)
            print(k,'OK' if norm(res.stdout)==norm(r['run']) else 'DIFF '+repr(res.stdout)+res.stderr[:300])
        await pg.evaluate('src=>{openInTab("x",parseProgram(src),["7"])}',P); await pg.wait_for_timeout(300)
        await pg.evaluate('runFast()'); await pg.wait_for_timeout(1500)
        print('fast',await pg.evaluate('[R.status, document.querySelector("#pane-out").textContent.replace(/\\s+/g," ").slice(0,120)]'))
        for name,src in [('brk','main {\n decl int i, s = 0\n for (i = 0; i < 9; i++) {\n if (i == 2) {\n continue\n }\n if (i == 5) {\n break\n } else {\n s += i\n }\n }\n output(s)\n}'),
                         ('dw','main {\n decl int i = 0\n do {\n i++\n if (i == 2) {\n output(i)\n } else if (i == 3) {\n continue\n } else {\n break\n }\n } while (i < 5)\n while (i < 9) {\n i++\n break\n }\n output(i)\n}'),('ret',P)]:
            await pg.evaluate('src=>{openInTab("y",parseProgram(src),[])}',src)
            for c,l in [('free','new'),('iso','new')]:
                await pg.evaluate('([c,l,n])=>{chooseConvention(c); LOOP_STYLE=l; if(n==="ret") S.flow="find"; refresh(); fitToScreen()}',[c,l,name]); await pg.wait_for_timeout(400); await pg.screenshot(path=f'v146/{name}_{c}.png')
        print(errs); await b.close()
asyncio.run(main())
