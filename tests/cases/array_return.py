"""بازگشت کل آرایه از تابع (int[] / real[]): نحو، «بررسی»، اجرا (مفسر و کامپایلری)، جدول ردیابی و خروجی کد."""
import asyncio, json, os, subprocess
from playwright.async_api import async_playwright
SQ='''func int[] squares(int n) {
  decl int T[10], i
  for (i = 0; i < n; i = i + 1) {
    T[i] = i * i
  }
  return(T)
}
main {
  decl int B[10]
  B = squares(4)
  output(B[3])
}'''
CHAIN='''func int[] make(int n) {
  decl int T[6], i
  for (i = 0; i < n; i = i + 1) {
    T[i] = i + 10
  }
  return(T)
}
func real[] halve(int q[6]) {
  decl real H[6]
  decl int i
  for (i = 0; i < 4; i = i + 1) {
    H[i] = q[i] / 2.0
  }
  return(H)
}
main {
  decl real B[6]
  B = halve(make(4))
  output(B[0], B[3])
}'''
PART='''func int[] f() {
  decl int A[3] = {1, 2}
  return(A)
}
main {
  decl int B[5]
  B[0] = 9
  B = f()
  output(B[0], B[1])
}'''
REC='''func int[] fib(int n) {
  decl int T[30], i
  T[0] = 1
  T[1] = 1
  for (i = 2; i < n; i = i + 1) {
    T[i] = T[i - 1] + T[i - 2]
  }
  return(T)
}
main {
  decl int B[30]
  B = fib(7)
  output(B[6])
}'''
MAIN='main {\n  decl int A[3], B[3], x\n  decl real R[3]\n  %s\n}'
F='func int[] f() {\n  decl int A[3]\n  A[0] = 7\n  return(A)\n}\n'
C={
 'ok':SQ, 'chain':CHAIN, 'part':PART, 'recursion':REC,
 'wrong_type':F+MAIN%'R = f()',
 'scalar_target':F+MAIN%'x = f()',
 'arith':F+MAIN%'x = f() + 1',
 'house_target':F+MAIN%'B[0] = f()',
 'ret_scalar':(F.replace('return(A)','return(0)'))+MAIN%'f()',
 'ret_house':(F.replace('return(A)','return(A[0])'))+MAIN%'f()',
 'ret_wrong_type':('func real[] g() {\n  decl int A[3]\n  return(A)\n}\n')+MAIN%'g()',
 'scalar_ret_arr':'func int g() {\n  decl int A[3]\n  return(A)\n}\n'+MAIN%'x = g()',
 'arr_to_num_param':'func void q(int x) {\n  return\n}\n'+F+MAIN%'call q(f())',
 'num_to_arr_param':'func void q(real g[3]) {\n  return\n}\n'+F+MAIN%'call q(f())',
 'copy_A':MAIN%'B = A',
 'too_long':'func int[] f() {\n  decl int A[5]\n  return(A)\n}\nmain {\n  decl int B[3]\n  B = f()\n}',
 'out_call':F+MAIN%'output(f())',
 'voidarr':'func void[] f() {\n  return\n}\nmain {\n  output(1)\n}',
 'len_ret':'func int[5] f() {\n  return(A)\n}\nmain {\n  output(1)\n}',
 'int* habit':'int* f(int a) {\n  return(a)\n}',
}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        r=await pg.evaluate('''(cases)=>{const o={};
          for(const [k,src] of Object.entries(cases)){
            let prog; try{prog=parseProgram(src)}catch(e){o[k]="PARSE "+e.message; continue}
            const t=serializeProgram(prog);
            setProject("r",prog,[],undefined,"course");
            const v=validateAll().map(x=>x.level[0]+": "+x.msg);
            o[k]={rt:serializeProgram(parseProgram(t))===t, head:t.split("\\n")[0], v:v.length?v:"ok",
                  run:(()=>{try{return "run "+runToEnd(parseProgram(src),{inputs:[]})}catch(e){return "RUNERR "+e.message}})()};
          }
          return o}''', C)
        for k in C: print(k, json.dumps(r[k], ensure_ascii=False))
        # عادت C در «ورود متن»: int* f(…) → func int[] f(…)
        print('habit', json.dumps(await pg.evaluate('''()=>{const h=lintHabits("int* f(int a) {"); return {lines:h.lines, why:h.why}}'''), ensure_ascii=False))
        # همه‌ی نمونه‌های درس همچنان بی‌خطا
        print('samples_bad', json.dumps(await pg.evaluate('''()=>{const bad=[]; for(const f of FIXTURES){S.prog=parseProgram(f.code); const v=validateAll().filter(x=>x.level==="error"); if(v.length) bad.push(f.id+": "+v[0].msg)} return bad}'''), ensure_ascii=False))
        # مفسر و کامپایلر: خروجی و جدولِ ردیابی یکی باشد
        js='''async ({src,fast,mode})=>{ closeModal(); hideAskDock(); stopRun(); setConvention("course"); S.prog=parseProgram(src); S.inputs=[]; S.flow="main"; TRACE_MODE=mode;
          const bad=validateAll().find(x=>x.level==="error"); if(bad) return "rejected "+bad.msg;
          const orig=compileProgram; if(!fast) window.compileProgram=()=>null;
          runFast(); for(let i=0;i<300;i++){ await new Promise(r2=>setTimeout(r2,15)); if(R.status==="done") break; }
          window.compileProgram=orig;
          const flat=t=>t.rows.map(rw=>rw.call?[rw.call,flat(rw.child)]:rw.ret!==undefined?"return "+rw.ret:rw.gap?"gap":rw.cells.map(c=>c.v).join("|"));
          return {why:R.slowWhy||"", steps:R.steps, out:R.lines.map(l=>l.join(" ")), trace:flat(traceTables())}; }'''
        for name in ('ok','chain','part','recursion'):
            for mode in ['course','detail']:
                a=await pg.evaluate(js,dict(src=C[name],fast=True,mode=mode)); s=await pg.evaluate(js,dict(src=C[name],fast=False,mode=mode))
                why=a.pop('why'); s.pop('why')
                print(name,mode,why or 'compiled','same' if a==s else 'DIFF')
                if a!=s: print('  interp',json.dumps(s,ensure_ascii=False))
                print('   ',json.dumps(a,ensure_ascii=False))
        # خروجی کد: پایتون و C++ همان خروجی را بدهند؛ C پیام روشن بدهد
        cg=await pg.evaluate('''(src)=>{const o={};
          for(const lang of ["py","cpp","c"]) for(const mode of ["natural","exact"]){
            try{o[lang+"_"+mode]=genCode(parseProgram(src),lang,{mode})}catch(e){o[lang+"_"+mode]="ERR "+e.message}}
          o.run=runToEnd(parseProgram(src),{inputs:[]}); return o}''', SQ)
        for k,v in cg.items():
            if k=='run': continue
            if not isinstance(v,str) or v.startswith('ERR'): print('cg',k,v); continue
            d='__OUT__/arrret'; os.makedirs(d,exist_ok=True); ext={'cpp':'cpp','c':'c','py':'py'}[k[:k.index('_')]]; f=f'{d}/{k}.{ext}'
            open(f,'w').write(v)
            if k.startswith('py'): res=subprocess.run(['python3',f],capture_output=True,text=True,timeout=10)
            else:
                c=subprocess.run(['g++',f,'-o',f+'.bin'],capture_output=True,text=True)
                if c.returncode: print('cg',k,'COMPILE FAIL',c.stderr[:400]); continue
                res=subprocess.run([f+'.bin'],capture_output=True,text=True,timeout=10)
            print('cg',k,'OK' if ' '.join(res.stdout.split())==' '.join(cg['run'].split()) else 'DIFF '+repr(res.stdout)+res.stderr[:200])
        print(errs); await b.close()
asyncio.run(main())
