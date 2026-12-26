import asyncio,json
from playwright.async_api import async_playwright
def N(i,t,x,X,Y): return {"id":i,"type":t,"text":x,"x":X,"y":Y}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for vp,tag in [({'width':1000,'height':900},'d'),({'width':390,'height':780},'m')]:
            ctx=await b.new_context(viewport=vp,has_touch=tag=='m'); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('openDraw("free")')
            async def load(nodes,style):
                await pg.evaluate('([n,st])=>{LOOP_STYLE=st; syncLoopStyle(); D.flows=[{name:"main",ret:null,params:"",nodes:n,edges:[]}]; D.cur=0; D.link=D.sel=null; showResult(""); drawAll(); drawFit()}',[nodes,style]); await pg.wait_for_timeout(200)
            async def scr(x,y):
                return await pg.evaluate('([x,y])=>{const r=$("#d-canvas").getBoundingClientRect(); return [r.left+D.panX+x*D.zoom, r.top+D.panY+y*D.zoom]}',[x,y])
            async def drag(frm,side,to,off=(0,0),port="next"):
                a=await pg.evaluate('([f,pt,sd])=>{const n=dflow().nodes.find(n=>n.id===f); const q=outPorts(n,geom(n,dflow())).find(p=>p.port===pt&&(p.side||"")===sd); return [q.x,q.y]}',[frm,port,side])
                t=await pg.evaluate('t=>{const n=dflow().nodes.find(n=>n.id===t); const g=geom(n,dflow()); return [n.x,n.y+g.h/2]}',to)
                s=await scr(*a); e=await scr(*t); e=[e[0]+off[0],e[1]+off[1]]
                await pg.mouse.move(*s); await pg.mouse.down(); await pg.mouse.move((s[0]+e[0])/2,(s[1]+e[1])/2,steps=4); await pg.mouse.move(*e,steps=4); await pg.mouse.up()
            async def check(label):
                r=await pg.evaluate('''()=>{try{const p=buildDrawing(); let k=[]; walkStmts(p.main.body,s=>k.push(s.k)); return [k.join(","), runToEnd(p,{}), D.flows[0].edges.filter(e=>e.side||e.in==="back").map(e=>e.from+">"+e.to+":"+(e.side||e.in))]}catch(e){return "ERR "+e.message}}''')
                print(tag,label,r)
            # سبک قدیمی: True از گوشه‌ی پایین
            await load([N('s','start','',200,0),N('d','declare','int i, s',200,80),N('a','process','s = 0',200,160),N('b','process','i = 1',200,240),N('c','connector','',200,320),N('q','decision','i <= 4',200,370),N('p','process','s = s + i',200,480),N('u','process','i = i + 1',200,560),N('o','output','s',420,660),N('e','end','',420,740)],'old')
            for f,t in [('s','d'),('d','a'),('a','b'),('b','c'),('c','q')]: await drag(f,"",t)
            await drag('q',"down",'p',port="true"); await drag('p',"",'u'); await drag('u',"",'c'); await drag('q',"",'o',port="false"); await drag('o',"",'e')
            await check('old-bottom'); await pg.screenshot(path=f'v143/drag_{tag}.png')
            print(tag,'true ports shown',await pg.evaluate('$$(\'.d-port[data-from="q"][data-port="true"]\').map(x=>x.dataset.side)'))
            # سبک جدید: برگشتِ بدنه روی خودِ شکل for رها می‌شود (نه فقط سمت چپش)
            await load([N('s','start','',200,0),N('d','declare','int i, s = 0',200,80),N('f','for','i = 1; i <= 4; i = i + 1',200,180),N('p','process','s = s + i',200,300),N('o','output','s',430,400),N('e','end','',430,480)],'new')
            await drag('s',"",'d'); await drag('d',"",'f'); await drag('f',"",'p',port="true"); await drag('p',"",'f',off=(5,0)); await drag('f',"",'o',port="false"); await drag('o',"",'e')
            await check('new-back')
            # رهاکردن کنار دایره‌ی اتصالِ کوچک
            await load([N('s','start','',200,0),N('c','connector','',200,120)],'old'); await drag('s',"",'c',off=(16,6))
            print(tag,'near connector',await pg.evaluate('D.flows[0].edges.map(e=>e.from+">"+e.to)'))
            print(tag,errs); await ctx.close()
        await b.close()
asyncio.run(main())
