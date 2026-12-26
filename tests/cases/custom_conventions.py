import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for vp,tag in [({'width':1100,'height':850},'d'),({'width':390,'height':780},'m')]:
            ctx=await b.new_context(viewport=vp,has_touch=tag=='m',accept_downloads=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(600)
            await pg.evaluate('openInTab("t",parseProgram(CONV_SAMPLE),["3"])')
            # همه‌ی ترکیب‌های شکل‌ها بدون NaN
            bad=await pg.evaluate('''()=>{const out=[]; const prog=parseProgram(CONV_SAMPLE); for(const [r] of CONV_ROLES) for(const sh of CONV_ALLOWED[r]) for(const base of ["course","iso"]) for(const loops of ["new","old"]){ const sp=cleanSpec({base,name:"x",shapes:{[r]:sh}}); LOOP_STYLE=loops; const svg=convPreview(composeConv(sp),100); if(/NaN|undefined/.test(svg)) out.push([r,sh,base,loops]); } LOOP_STYLE="new"; return out}''')
            print(tag,'bad shapes',bad)
            await pg.evaluate('openConventions()'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'v144/list_{tag}.png')
            await pg.click('[data-copy="course"]'); await pg.fill('#cv-name','کلاس ما <b>')
            await pg.select_option('[data-shape="input"]','slant'); await pg.select_option('[data-shape="for"]','hexagon'); await pg.fill('#cv-t','بله'); await pg.fill('#cv-f','نه'); await pg.check('#cv-join'); await pg.select_option('[data-rule="merge"]','warn')
            await pg.wait_for_timeout(300); await pg.screenshot(path=f'v144/design_{tag}.png')
            await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(300)
            st=await pg.evaluate('[CONV.id, CONV.name, CONV.labels.t, CONV.rules.merge, $("#btn-conv").textContent, MY_CONVS.length]'); print(tag,'saved',st)
            await pg.screenshot(path=f'v144/main_{tag}.png')
            cid=st[0]
            tok=await pg.evaluate('makeShareToken()'); ctok=await pg.evaluate('packToken(MY_CONVS[0])')
            await pg.reload(); await pg.wait_for_timeout(700); print(tag,'reload',await pg.evaluate('[CONV.id===MY_CONVS[0].id, CONV.name]'))
            ex=await pg.evaluate('(()=>{const d=exportDoc(); return [d[0].items.some(i=>i.inner.includes("تغییریافته")), CONV.id===MY_CONVS[0].id]})()'); print(tag,'export',ex)
            # بازکردن لینکِ پروژه روی دستگاهِ بدون این قرارداد
            await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.goto('about:blank'); await pg.goto('file://__APP__#s='+tok); await pg.wait_for_timeout(900)
            print(tag,'share modal',await pg.evaluate('$("#modal-title").textContent'))
            await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(400)
            print(tag,'after share',await pg.evaluate('[CONV.name, MY_CONVS.length, CONV.labels.f]'))
            await pg.goto('about:blank'); await pg.goto('file://__APP__#c='+ctok); await pg.wait_for_timeout(900)
            await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(300); print(tag,'conv link (same, not duplicated)',await pg.evaluate('[CONV.name, MY_CONVS.length]'))
            # فایل
            j=await pg.evaluate('JSON.stringify({app:"flowchart",version:2,name:"f",text:serializeProgram(S.prog),inputs:[],conv:"u-zzzz99",convSpec:{id:"u-zzzz99",base:"iso",name:"<img src=x onerror=alert(1)>",shapes:{for:"nope",while:"pentagon"},colors:{stroke:"red;}"},rules:{merge:"x"}}})')
            r=await pg.evaluate('j=>{const p=readProjectText("f.json",j); openInTab(p.name,p.prog,p.inputs,p.tests,p.conv); return [CONV.name,CONV.shapes.for,CONV.shapes.while,CONV.colors.light.stroke,CONV.rules.merge, document.querySelector("img[src=x]")===null]}',j); print(tag,'hostile file',r)
            # تب‌ها هرکدام قرارداد خودشان
            print(tag,'tabs',await pg.evaluate('TABS.list.map(t=>t.conv)'))
            # حالت رسم با قرارداد شخصی + پرامپت
            await pg.evaluate('openDraw("free")'); await pg.wait_for_timeout(300)
            await pg.evaluate('D.flows=[{name:"main",ret:null,params:"",nodes:[{id:"a",type:"start",text:"",x:200,y:0},{id:"d",type:"declare",text:"int i",x:200,y:80},{id:"f",type:"for",text:"i = 0; i < 3; i = i + 1",x:200,y:170},{id:"p",type:"output",text:"i",x:200,y:300},{id:"e",type:"end",text:"",x:420,y:420}],edges:[{from:"a",port:"next",to:"d",in:"top"},{from:"d",port:"next",to:"f",in:"top"},{from:"f",port:"true",to:"p",in:"top"},{from:"p",port:"next",to:"f",in:"back"},{from:"f",port:"false",to:"e",in:"top"}]}]; D.cur=0; drawPalette(); drawAll(); drawFit(); checkDrawing()')
            await pg.wait_for_timeout(300); await pg.screenshot(path=f'v144/draw_{tag}.png')
            print(tag,'check',await pg.evaluate('$("#d-result").innerText.slice(0,80)'), await pg.evaluate('convPromptNote().length>100'))
            await pg.evaluate('closeDraw(); openConventions()'); await pg.click(f'[data-rm] >> nth=0'); await pg.click('#modal-foot button.primary'); await pg.wait_for_timeout(300)
            print(tag,'after delete',await pg.evaluate('[CONV.id, MY_CONVS.length]'))
            print(tag,errs); await ctx.close()
        await b.close()
asyncio.run(main())
