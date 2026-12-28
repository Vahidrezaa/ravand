"""طولِ آرایه در سربرگ تابع: درس خطا، استاندارد هشدار، آزاد مجاز، قرارداد شخصی قابل تنظیم."""
import asyncio
from playwright.async_api import async_playwright
JS='''()=>{const src=h=>"func void p("+h+") {\\n return\\n}\\nmain {\\n decl int A[5]\\n call p(A)\\n}";
 const out=[], see=(tag,h)=>{const p=parseProgram(src(h)); S.prog=p; const v=validateAll().map(e=>e.level+": "+e.msg); out.push(tag+" "+h+" -> "+(v.join(" | ")||"ok")+" / "+serializeProgram(p).split("\\n")[0])};
 for(const c of ["course","iso","free"]){setConvention(c); see(c,"int a[]"); see(c,"int a[ 100 ]");}
 for(const lv of ["error","warn","off"]){const s=cleanSpec({base:"course",name:"x",rules:{arrSize:lv}}); MY_CONVS=[s]; setConvention(s.id); see("my-"+lv,"int a[]");}
 MY_CONVS=[cleanSpec({base:"course",name:"old"})]; out.push("old custom: "+MY_CONVS[0].rules.arrSize);
 for(const h of ["int a[n]","int a[0]","int a[-1]","int a[2.5]","int a[2][2]"]){try{parseParamList(h);out.push(h+" accepted")}catch(e){out.push(e.message)}}
 setConvention("course"); for(const f of FIXTURES){S.prog=parseProgram(f.code); const e=validateAll().filter(x=>x.level==="error"); if(e.length) out.push("sample "+f.id+": "+e[0].msg)}
 return out}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        for x in await pg.evaluate(JS): print(x)
        print(errs); await b.close()
asyncio.run(main())
