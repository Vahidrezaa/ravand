import asyncio, json, sys
from playwright.async_api import async_playwright
import sys
CASES = [
 ("divmod","main {\n decl int a, b\n a = -7\n b = 2\n output(a / b, a % b, 7 / 2, 7 % -3)\n}",[]),
 ("realint","main {\n decl int a\n decl real r\n r = 2.75\n a = r\n output(a, r, a / 2, r / 2)\n}",[]),
 ("pow","main {\n decl int i, x\n decl real y\n input(x)\n for (i = 0; i < 5; i = i + 1) {\n  output(x ^ i, x ** i)\n  output(2 ^ i / 3)\n }\n y = 2.5 ^ 2\n output(y, 2 ^ -1, 0 ^ 0)\n}",["3"]),
 ("floor","main {\n decl real r\n decl int k\n r = -2.5\n k = [r]\n output(k, [7.9], ⌊-0.5⌋, [r * 2])\n}",[]),
 ("negzero","main {\n decl real r\n r = 0 * -1.0\n output(r, -0.0000001, 1 / 3.0, 100000000.0 * 3)\n}",[]),
 ("arr","main {\n decl int A[5] = {1, 2}, i, s\n for (i = 0; i < 5; i = i + 1) {\n  s += A[i] * i\n  A[i] += i\n }\n output(s, A[4], A[1])\n}",[]),
 ("oob","main {\n decl int A[3], i\n i = 3\n A[i] = 1\n output(1)\n}",[]),
 ("uninit","main {\n decl int a, b\n b = a + 1\n output(b)\n}",[]),
 ("div0","main {\n decl int a, b\n input(a, b)\n output(a / b)\n}",["5","0"]),
 ("div0r","main {\n decl real a\n a = 1 / 0.0\n output(a)\n}",[]),
 ("mod0","main {\n output(5 % 0)\n}",[]),
 ("ovf","main {\n decl int a, i\n a = 2\n for (i = 0; i < 2000; i = i + 1) {\n  a = a * a\n }\n output(a)\n}",[]),
 ("func","func int fact(int n) {\n decl int r\n if (n <= 1) {\n  r = 1\n } else {\n  r = n * fact(n - 1)\n }\n return r\n}\nmain {\n decl int n\n input(n)\n output(fact(n), fact(3) + fact(4))\n}",["6"]),
 ("arrparam","func void fill(int B[10], int n) {\n decl int i\n for (i = 0; i < n; i = i + 1) {\n  B[i] = i * i\n }\n return\n}\nfunc real avg(int B[10], int n) {\n decl int i\n decl real s\n s = 0\n for (i = 0; i < n; i = i + 1) {\n  s = s + B[i]\n }\n return s / n\n}\nmain {\n decl int A[4]\n fill(A, 4)\n output(A[3], avg(A, 4))\n}",[]),
 ("intparamcoerce","func real half(real x) {\n return x / 2\n}\nfunc int tw(int x) {\n return x * 2\n}\nmain {\n output(half(5), tw(2.9), half(tw(3)))\n}",[]),
 ("builtins","main {\n output(sqrt(16), abs(-3), ceil(2.1), round(2.5), min(3, 1), max(2, 9.5), sqrt(2))\n}",[]),
 ("strout","main {\n decl int a\n a = 3\n output(\"a=\", a)\n output(\"\")\n output(\"x\", a + 1)\n}",[]),
 ("while","main {\n decl int i, s\n i = 10\n while (i > 0) {\n  i -= 3\n  s += i\n }\n output(i, s)\n}",[]),
 ("cond","main {\n decl int a, b\n input(a, b)\n if (a > b && !(a == 5) || b != 2) {\n  output(1)\n } else {\n  output(0)\n }\n}",["5","2"]),
 ("multi","main {\n decl int a = 1, b = 2; decl real c = 1.5\n a = 1; b = 2\n output(a, b, c)\n}",[]),
 ("inf","main {\n decl int i\n while (i >= 0) {\n  i = i + 1\n  if (i > 1000000000) {\n   i = 0\n  }\n }\n}",[]),
 ("intdivreal","main {\n decl int a\n decl real r\n a = 7\n r = a / 2\n output(r, a / 2.0, 1 / 2 * 4)\n}",[]),
 ("incr","main {\n decl int i, j\n decl real r\n i = 5\n i *= 2\n i /= 4\n j = i\n j %= 2\n r = 1\n r /= 4\n r += i\n output(i, j, r)\n}",[]),
 ("tointnegfrac","main {\n decl int a\n a = -2.7\n output(a)\n a = 2.7 * 10\n output(a)\n}",[]),
 ("bigint","main {\n decl int a\n a = 2147483647\n output(a + 1, a * a, 9007199254740993)\n}",[]),
 ("shadow","func int f(int a) {\n a = a + 1\n return a\n}\nmain {\n decl int a\n a = 1\n output(f(a), a)\n}",[]),
 ("retvoid","func void p(int n) {\n if (n <= 2) {\n  output(n)\n  p(n + 1)\n }\n return\n}\nmain {\n p(0)\n}",[]),
 ("cmpreal","main {\n decl real a\n a = 0.1 + 0.2\n if (a == 0.3) {\n  output(1)\n } else {\n  output(0)\n }\n output(a)\n}",[]),
]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1200,'height':800}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(500); await pg.click('#wc-start')
        res=await pg.evaluate('''async (cases)=>{
          const out=[];
          for (const [name,code,inputs] of cases){ if(!window.__only||true){}
            let ref, cmp;
            try{ const p=parseProgram(code); ref={ok:runToEnd(p,{inputs:inputs.slice(),maxSteps:200000})}; }catch(e){ref={err:e.message}}
            try{
              const p=parseProgram(code); setProject(name,p,inputs.slice());
              S.breakpoints.clear(); runFast();
              for(let i=0;i<200&&(R.status==="running");i++) await new Promise(r=>setTimeout(r,50));
              cmp={status:R.status, fastc:!!R.fastc, text:R.lines.map(l=>l.join(" ")).join("\\n").replace(/\\n+$/,""), errmsg:R.error?"err":""};
            }catch(e){cmp={thrown:e.message}}
            out.push({name,ref,cmp});
          }
          return out;}''',[list(c) for c in CASES])
        bad=0
        for r in res:
            ref,cmp=r['ref'],r['cmp']; t=cmp.get('text','')
            if 'ok' in ref: same = (t==ref['ok'] and not t.startswith('✗'))
            else: same = '✗' in t and (ref['err'] in t)
            flag='OK ' if same else 'DIFF'
            if not same: bad+=1
            print(flag,r['name'],'fastc=',cmp.get('fastc'),'|',repr(t)[:90],'| ref:',repr(ref.get('ok',ref.get('err')))[:90])
        print('bad',bad,errs); await b.close()
asyncio.run(main())
