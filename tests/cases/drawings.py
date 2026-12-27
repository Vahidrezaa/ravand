"""اثرِ انگشتِ رسم‌های مرجع (هر دو سبک حلقه و پالت رسم)."""
import hashlib
import asyncio,json,sys
from playwright.async_api import async_playwright
# عرضِ متن در این تست ثابت فرض می‌شود تا اثر انگشت به فونت‌های سیستم و زمانِ بارشدنِ فونت بسته نباشد.
JS='''()=>{const R={}; textWidth = t => Math.ceil(String(t).length * 8.45);
for(const style of ["new","old"]){ LOOP_STYLE=style;
 for(const fx of FIXTURES){const p=parseProgram(fx.code);
  for(const n of ["main",...p.funcs.map(f=>f.name)]){
    for(const [tag,pal,h] of [["L",LIGHT,{}],["B",BW,{comments:true}],["F",LIGHT,{folded:{has:()=>true},plus:true}]]){
      const l=layoutFlow(p,n,h); R[[style,fx.id,n,tag].join("|")]=l.width+"x"+l.height+" "+l.render(pal);}}}}
LOOP_STYLE="new";
R.palette=JSON.stringify(palette());
const types=["start","end","process","declare","call","input","output","decision","for","while","return","connector"];
const txt={start:"start",end:"end",process:"a = b + 1",declare:"int a, b",call:"f(a)",input:"input(n)",output:"output(a)",decision:"a < b",for:"i = 0; i < n; i = i + 1",while:"a < b",return:"x",connector:""};
for(const style of ["new","old"]){ LOOP_STYLE=style; openDraw("E05"); const f=dflow(); f.nodes=types.map((t,i)=>({id:i+1,type:t,text:txt[t],x:(i%4)*260,y:Math.floor(i/4)*150})); 
 f.edges=[{from:1,port:"next",to:3},{from:8,port:"true",to:9},{from:8,port:"false",to:12},{from:9,port:"true",to:3},{from:10,port:"false",to:5},{from:3,port:"next",to:10,in:"back"}]; D.link={from:3,port:"next"}; drawSvg(); R["draw|"+style]=$("#d-svg").innerHTML; D.link=null; f.nodes=[];f.edges=[]; closeDraw(); }
LOOP_STYLE="new";
return R;}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file://__APP__'); await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")'); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.evaluate('document.fonts.ready.then(()=>1)')
        R=await pg.evaluate(JS)
        for k in sorted(R): print(k, hashlib.sha256(R[k].encode()).hexdigest()[:16])
        print(errs); await b.close()
asyncio.run(main())
