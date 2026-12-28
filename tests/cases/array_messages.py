"""پیام‌های خطای آرایه (پیش از اجرا، حینِ اجرا و هنگام خواندنِ کد)."""
import asyncio
from playwright.async_api import async_playwright
F='func void p(real g[10]) {\n return\n}\nfunc void q(int x) {\n return\n}\n'
M=lambda b,f='': f+'main {\n decl int n = 3, A[3]\n decl real R[3]\n '+b+'\n}'
C={'out_arr':M('output(A)'),'arith':M('n = A + 1'),'assign_whole':M('A = 0'),'scalar_idx':M('n[0] = 1'),'assign_arr':M('n = A'),
'in_arr':M('input(A)'),'oob':M('A[3] = 1'),'neg':M('A[0-1] = 1'),'uninit':M('output(A[0])'),'realidx':M('A[1.5] = 1'),'no_idx_decl':M('decl int B[n]'),'empty_decl':M('decl int B[]'),
'call_scalar_to_arr':M('call p(n)',F),'call_type':M('call p(A)',F),'call_elem':M('call p(R[0])',F),'call_brk':M('call p(R[])',F),'call_arr_to_scalar':M('call q(A)',F),
'param_nobr':'func void p(real g) {\n output(g[0])\n}\n'+M('call p(R)'),'param_empty':'func void p(real g[]) {\n return\n}\n'+M('call p(R)'),'param_var':'func void p(real g[n]) {\n return\n}\n'+M('call p(R)'),'param_size':'func void p(real g[3]) {\n return\n}\n'+M('call p(R)'),'call_typed':M('call p(real R[])',F),'two_d':M('decl int B[2][2]')}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); 
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for k,c in C.items():
            r=await pg.evaluate('''(src)=>{let p; try{p=parseProgram(src)}catch(e){return "PARSE "+e.message}
              setProject("r",p,[],undefined,"course"); const v=validateAll().map(x=>x.msg); if(v.length) return "STATIC "+v[0];
              try{return "ok "+runToEnd(parseProgram(src),{inputs:["1"]})}catch(e){return "RUN "+e.message}}''', c)
            print(k,'|',r)
        await b.close()
asyncio.run(main())
