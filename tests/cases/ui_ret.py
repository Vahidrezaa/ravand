import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1280,'height':800})
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear();localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(500)
        r=await pg.evaluate('''()=>{
          const a=parseProgram("func int f(int x) {\\n  decl int c\\n  c = x + 1\\n  return c\\n}\\nfunc int g(int x) {\\n  return(x * 2)\\n}\\nfunc int h(int x) {\\n  return ((x) + (1))\\n}\\nfunc void v() {\\n  return\\n}\\nmain {\\n  decl int n\\n  input(n)\\n  output(f(n), g(n), h(n))\\n}");
          const t=serializeProgram(a);
          const b=parseProgram(t);
          return {t, same: serializeProgram(b)===t, out: runToEnd(b,{inputs:["4"]}), txt: a.funcs.map(f=>stmtText(f.body[f.body.length-1]))};
        }''')
        print(r['t']); print(r['same'],r['out'],r['txt'])
        # canvas text and draw conversion
        await pg.evaluate('(c)=>openInTab("t",parseProgram(c))',"func int g(int x) {\n  return(x * 2)\n}\nmain {\n  decl int n\n  input(n)\n  output(g(n))\n}")
        await pg.click('#flow-tabs >> text=g'); await pg.wait_for_timeout(400)
        txt=await pg.inner_text('#canvas svg') if await pg.query_selector('#canvas svg') else ''
        print('canvas has return(x * 2):', 'return(x * 2)' in txt)
        await pg.screenshot(path='__OUT__/ret.png')
        # update button
        await pg.evaluate('showStart()'); await pg.wait_for_timeout(300)
        print('update link', await pg.is_visible('#wc-update'))
        await pg.click('#wc-update'); await pg.wait_for_timeout(300)
        print('toast', await pg.inner_text('#toast') if await pg.query_selector('#toast') else '')
        # highlight check
        h=await pg.evaluate('()=>highlightCodeLine("long long x = max<long long>(a, 3); // hi","cpp")+"\\n"+highlightCodeLine("def f(a):  # c","py")+"\\n"+highlightCodeLine("#include <iostream>","cpp")')
        print(h)
        print(errs)
asyncio.run(main())
