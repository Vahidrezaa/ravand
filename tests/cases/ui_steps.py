import asyncio
from playwright.async_api import async_playwright
SRC='__APP__'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.goto('file://'+SRC); await pg.evaluate('localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(400)
        r=await pg.evaluate('''async()=>{const out=[];for(const fx of FIXTURES){const ex=EXERCISES.find(e=>e.id===fx.id);const tests=(fx.tests||[]).length?fixedTests(ex):[];
          for(const t of tests.slice(0,2)){ if(t.answers&&t.answers.length&&!t.inputs.length) continue;
            const prog=parseProgram(fx.code);const st={};let a=null,e=null;
            try{runToEnd(parseProgram(fx.code),{inputs:t.inputs,answers:t.answers,maxSteps:2000000},st);a=st.steps}catch(x){e=x.message}
            setProject("t",prog,t.inputs.slice());runFast();await new Promise(r=>{const iv=setInterval(()=>{if(R.status!=="running"){clearInterval(iv);r()}},20)});
            out.push([fx.id,a,R.steps,e||(R.error&&"ERR")||""])}}
          return out}''')
        bad=[x for x in r if x[1]!=x[2]]
        print(len(r),'cases; mismatches:',len(bad)); print(bad[:15]); print(r[:5])
asyncio.run(main())
