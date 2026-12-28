"""کادر فراخوانی: تابع‌ها بدون تایپ فهرست می‌شوند و با لمس درج می‌شوند."""
import asyncio,pathlib
from playwright.async_api import async_playwright
src='func void printArray(int N, real grades[100]) {\n return\n}\nfunc real[] readArray(int N) {\n decl real A[100]\n return(A)\n}\nfunc real[] reverseArray(int N, real Array[100]) {\n return(Array)\n}\nmain {\n decl int N\n decl real myArray[100]\n call printArray(N, myArray)\n}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); c=await b.new_context(viewport={"width":360,"height":760},has_touch=True,is_mobile=True,color_scheme="dark"); pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.evaluate('s=>setProject("u",parseProgram(s),[])',src); await pg.wait_for_timeout(500)
        val=lambda: pg.evaluate('(()=>{const f=$("#f-a");return JSON.stringify(f.value.slice(0,f.selectionStart)+"|"+f.value.slice(f.selectionEnd))})()')
        chips=lambda: pg.evaluate('[...document.querySelectorAll(".ac-chip b")].map(x=>x.textContent).join(",")')
        await pg.evaluate('editStmt({k:"callstmt",call:parseExpr("printArray(N, myArray)")})'); await pg.wait_for_timeout(300); print("selected all:",await chips())
        await pg.tap('.ac-chip >> text=readArray'); print("tap ->",await val(), "chips in parens:",await chips())
        await pg.tap('.ac-chip:has(b:text-is("N"))'); print("tap N ->",await val(), await chips())
        await pg.evaluate('(()=>{const f=$("#f-a");f.selectionStart=f.selectionEnd=f.value.length;f.click()})()'); print("at end:",await chips())
        await pg.tap('.ac-chip >> text=printArray'); print("second line ->",await val())
        for start in ["", "myArray = "]:
            await pg.evaluate('v=>{const f=$("#f-a");f.value=v;f.selectionStart=f.selectionEnd=v.length;f.dispatchEvent(new Event("input"))}',start)
            await pg.tap('.ac-chip >> text=reverseArray'); print(repr(start),"->",await val())
        await pg.evaluate('(()=>{const f=$("#f-a");f.value="";f.selectionStart=0;f.dispatchEvent(new Event("input"))})()'); await pg.type('#f-a',"rea"); print("typed rea:",await chips())
        await pg.tap('.ac-chip >> nth=0'); print(await val())
        print(errs); await b.close()
asyncio.run(main())
