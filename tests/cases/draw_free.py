import asyncio,json
from playwright.async_api import async_playwright
def flow(nodes,edges,name="main",ret=None,params=""):
    N=[{"id":k,"type":t,"text":x,"x":X,"y":Y} for k,t,x,X,Y in nodes]
    E=[{"from":a,"port":p,"to":b,"in":i[0] if i else "top"} for a,p,b,*i in edges]
    return {"name":name,"ret":ret,"params":params,"nodes":N,"edges":E}
# do-while با لوزی، بدون دایره‌ی اتصال و بدون ساختار
dow=flow([("s","start","",250,0),("d","declare","int i, s",250,80),("a","process","i = 0; s = 0",250,160),("p","process","s = s + i",250,240),("q","process","i = i + 1",250,320),("c","decision","i < 4",250,400),("o","output","s",420,500),("e","end","",420,580)],
  [("s","next","d"),("d","next","a"),("a","next","p"),("p","next","q"),("q","next","c"),("c","true","p"),("c","false","o"),("o","next","e")])
# خروج از وسط حلقه و دو پایان
brk=flow([("s","start","",250,0),("d","declare","int i, n",250,80),("in","input","n",250,160),("f","for","i = 1; i <= 10; i = i + 1",250,240),("c","decision","i == n",250,340),("o","output","\"found\", i",60,440),("e","end","",60,520),("z","output","\"no\"",480,340),("e2","end","",480,440)],
  [("s","next","d"),("d","next","in"),("in","next","f"),("f","true","c"),("c","true","o"),("c","false","f","back"),("o","next","e"),("f","false","z"),("z","next","e2")])
# if تو در تو که همه مستقیم به یک شکل می‌رسند (سبک ISO)
nest=flow([("s","start","",300,0),("d","declare","int a, r",300,80),("in","input","a",300,160),("c1","decision","a > 0",300,240),("c2","decision","a > 10",150,330),("x","process","r = 2",60,430),("y","process","r = 1",240,430),("z","process","r = 0",460,430),("o","output","r",300,540),("e","end","",300,620)],
  [("s","next","d"),("d","next","in"),("in","next","c1"),("c1","true","c2"),("c1","false","z"),("c2","true","x"),("c2","false","y"),("x","next","o"),("y","next","o"),("z","next","o"),("o","next","e")])
# تابع بازگشتی با دو return
main=flow([("s","start","",250,0),("d","declare","int n",250,80),("in","input","n",250,160),("o","output","f(n)",250,240),("e","end","",250,320)],[("s","next","d"),("d","next","in"),("in","next","o"),("o","next","e")])
fac=flow([("s2","start","",250,0),("c","decision","n <= 1",250,90),("r1","return","1",80,200),("r2","return","n * f(n - 1)",420,200)],[("s2","next","c"),("c","true","r1"),("c","false","r2")],"f","int","int n")
CASES={"dowhile":([dow],[],"6"),"break":([brk],["4"],'found 4'),"break_none":([brk],["20"],"no"),"nest1":([nest],["20"],"2"),"nest2":([nest],["5"],"1"),"nest3":([nest],["-1"],"0"),"rec":([main,fac],["5"],"120")}
async def main_():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for vp,tag in [({'width':1100,'height':850},'d'),({'width':390,'height':780},'m')]:
            ctx=await b.new_context(viewport=vp,has_touch=tag=='m'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('openDraw("free")')
            if tag=='d':
              for name,(flows,inp,exp) in CASES.items():
                for conv in ['course','iso','free']:
                    r=await pg.evaluate('''([flows,inp,conv])=>{stopDrawRun(); setConvention(conv); D.flows=flows; D.cur=0; drawAll(); showResult("");
                      checkDrawing(); const msg=$("#d-result").innerText.replace(/\\s+/g," ").slice(0,160);
                      const a=analyzeDrawing(CONV.rules); let out=null; if(!a.broken) out=runToEnd(a.prog,{inputs:inp});
                      return {msg,out,st:!!a.structured,n:a.issues.map(x=>x.level[0]+":"+x.msg.slice(0,45))}}''',[flows,inp,conv])
                    print(name,conv,'OUT ok' if r['out']==exp else f"OUT {r['out']!r} != {exp!r}",'structured' if r['st'] else 'unstructured', r['n'] if conv!='course' else r['msg'][:90])
            # اجرای گام‌به‌گام از راه دکمه‌ها
            await pg.evaluate('''([flows])=>{stopDrawRun(); setConvention("free"); D.flows=flows; D.cur=0; drawAll(); drawFit(); showResult("")}''',[[main,fac]])
            await pg.click('#d-runbtn'); 
            for i in range(3): await pg.click('#dr-step')
            await pg.fill('#dr-in','۴'); await pg.press('#dr-in','Enter'); await pg.wait_for_timeout(100)
            for i in range(3): await pg.click('#dr-step')
            await pg.click('#d-runp summary'); await pg.wait_for_timeout(900); await pg.screenshot(path=f'v142/run_{tag}.png')
            await pg.click('#dr-end'); await pg.wait_for_timeout(200)
            print(tag,'end:',await pg.evaluate('[D.run.done, D.run.out.join("|"), D.run.error, $(".d-status").textContent]'))
            await pg.click('#dr-reset'); await pg.click('#dr-auto'); await pg.wait_for_timeout(1500); print(tag,'auto wait',await pg.evaluate('[!!D.run.wait, D.run.count, !!D.run.timer]'))
            await pg.click('#dr-close'); print(tag,'closed',await pg.evaluate('[D.run, $("#draw").classList.contains("running"), getComputedStyle($("#d-palette")).display]'))
            await pg.screenshot(path=f'v142/edit_{tag}.png')
            await pg.evaluate('setConvention("iso"); D.flows=[D.flows[0]]; D.flows[0].edges.pop(); D.cur=0; drawAll(); checkDrawing()'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'v142/err_{tag}.png')
            await pg.evaluate('openConventions()'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'v142/conv_{tag}.png')
            print(tag,errs); await ctx.close()
        await b.close()
asyncio.run(main_())
