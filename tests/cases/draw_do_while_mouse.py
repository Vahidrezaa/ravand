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
            for style in ['new','old']:
              for side in ["","down"]:
                await load([N('s','start','',200,0),N('d','declare','int i = 0',200,80),N('c','connector','',200,170),N('p','process','i = i + 1',200,220),N('o1','output','i',200,300),N('q','decision','i < 3',200,390),N('o','output','i',420,520),N('e','end','',420,620)],style)
                for f,t in [('s','d'),('d','c'),('c','p'),('p','o1'),('o1','q')]: await drag(f,"",t)
                if side=="down": await drag('q',"down",'c',port="true")
                else:
                    sd=await pg.evaluate('outPorts(dflow().nodes.find(n=>n.id==="q"),geom(dflow().nodes.find(n=>n.id==="q"),dflow())).find(p=>p.port==="true"&&p.side!=="down").side||""')
                    await drag('q',sd,'c',port="true")
                await drag('q',"",'o',port="false"); await drag('o',"",'e')
                await check(style+' '+(side or 'left'))
            await pg.screenshot(path=f'v145/drag_{tag}.png'); print(errs); await ctx.close()
        await b.close()
asyncio.run(main())
