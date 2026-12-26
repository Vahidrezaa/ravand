"""قوانینِ قرارداد «درس» ثابت‌اند: هر نمونه باید همان نتیجه‌ی ثبت‌شده را بدهد."""
import asyncio, json
from playwright.async_api import async_playwright
M=lambda b: "main {\n"+b+"\n}"
CASES={
 'inc':M("decl int i = 0\n i++\n output(i)"),
 'dec_for':M("decl int i\n for (i = 3; i > 0; i--) {\n output(i)\n }"),
 'preinc':M("decl int i = 0\n ++i\n output(i)"),
 'elseif':M("decl int i = 0\n if (i > 0) {\n output(1)\n } else if (i == 0) {\n output(2)\n } else {\n output(3)\n }"),
 'dowhile':M("decl int i = 0\n do {\n i = i + 1\n } while (i < 3)\n output(i)"),
 'latedecl':M("decl int i = 1\n output(i)\n decl int j = 2\n output(j)"),
 'latedecl_noinit':M("decl int i = 1\n output(i)\n decl int j\n j = i\n output(j)"),
 'nested':M("decl int i = 1\n if (i > 0) {\n decl int q = 2\n output(q)\n }"),
 'nested_out':M("decl int i = 1\n if (i > 0) {\n decl int q = 2\n }\n output(q)"),
 'use_before':M("j = 1\n decl int j\n output(j)"),
 'dup':M("decl int i\n if (1 > 0) {\n decl int i\n }"),
 'out_inc':M("decl int i = 0\n output(i++)"),
 'brk':M("decl int i\n for (i = 0; i < 3; i = i + 1) {\n break\n }"),
 'cont':M("decl int i = 0\n while (i < 3) {\n i = i + 1\n continue\n }"),
 'early':"func int f(int a) {\n if (a > 0) {\n return(1)\n }\n return(0)\n}\nmain {\n output(f(1))\n}",
 'both_ret':"func int f(int a) {\n if (a > 0) {\n return(1)\n } else {\n return(0)\n }\n}\nmain {\n output(f(1))\n}",
 'ret_main':M("return"),
 'after_ret':"func void f() {\n return\n output(1)\n}\nmain {\n f()\n}",
 'var_named':M("decl int brk = 1\n output(brk)"),
 'plain':M("decl int i, s = 0\n for (i = 1; i <= 4; i = i + 1) {\n s += i\n }\n output(s)"),
 'nestedif':M("decl int i = 0\n if (i > 0) {\n output(1)\n } else {\n if (i == 0) {\n output(2)\n }\n }"),
}
JS='''src=>{let p; try{p=parseProgram(src)}catch(e){return {r:"rejected"}}
 const errs=(typeof validateAll==="function"?(S.prog=p,validateAll()):staticCheck(p)); const E=errs.filter(x=>x.level!=="warning"&&x.level!=="warn");
 if(E.length) return {r:"rejected",m:E[0].msg}; let o; try{o=runToEnd(p,{})}catch(e){o="ERR"} return {r:"ok",o,w:errs.length}}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for k,v in CASES.items(): print(k, json.dumps(await pg.evaluate(JS,v), ensure_ascii=False, sort_keys=True))
        print(errs); await b.close()
asyncio.run(main())
