"""خروجیِ کد با آرایه‌ی برگشتی: کپی و ارجاع مثل «روند» (اجرای واقعیِ Python و C++)."""
import asyncio, subprocess, sys
from playwright.async_api import async_playwright
SRC="""func int[] bump(int B[3]) {
 B[0] = B[0] + 1
 return(B)
}
func real[] big() {
 decl real R[2]
 R[0] = 2.25
 R[1] = 0.5
 return(R)
}
main {
 decl int A[3], C[3] = {1, 2, 3}
 decl real X[2]
 A = bump(C)
 A[1] = 99
 output(C[0], C[1], A[0], A[1])
 C = bump(bump(C))
 output(C[0])
 X = big()
 output(X[0], X[1])
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.goto('file://__APP__'); await pg.wait_for_timeout(600)
        print("app", (await pg.evaluate('s=>runToEnd(parseProgram(s),{})',SRC)).split())
        for lang in ("py","cpp"):
            for mode in ("natural","exact"):
                code=await pg.evaluate('([s,l,m])=>genCode(parseProgram(s),l,{mode:m})',[SRC,lang,mode])
                f="alias_"+mode+"."+lang; open(f,"w").write(code)
                if lang=="cpp":
                    subprocess.run(["g++","-o","alias.bin",f],check=True); cmd=["./alias.bin"]
                else: cmd=[sys.executable,"-I",f]
                print(lang,mode,subprocess.run(cmd,capture_output=True,text=True,timeout=10).stdout.split())
        await b.close()
asyncio.run(main())
