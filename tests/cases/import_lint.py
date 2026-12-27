import asyncio
from playwright.async_api import async_playwright

# بررسی‌کننده‌ی «ورود متن»: جای خطا، پیشنهاد اصلاح و درستیِ نتیجه‌ی «اصلاح همه»
CASES = [
    'int main() {\n    int a, b;\n    cin >> a >> b;\n    if (a > b)\n    {\n        cout << a << endl;\n    } else\n        cout << b;\n    return 0;\n}',
    '#include <stdio.h>\nint sq(int x) {\n  return x*x;\n}\nint main(){\n for(int i=0;i<5;i++){\n  printf("%d\\n", sq(i));\n }\n}',
    'def f(a):\n    return a\nx = int(input())\nif x > 0 and x < 10:\n    print("ok")\n',
    'main {\n  decl int a\n  input(a)\n  if (a = ۵) {\n    output("سلام"، a)\n  }\n  else {\n    a = (a + 2\n  }\n  while a <> 0\n    a = a - 1\n  }\n  output(b)\n',
    'main{\n\u200cdecl int a\n\u00a0input(a)\n output(a)\n}',
    'main {\n decl int a[n]\n a b = 3\n a = 1 +\n}\n}\nfoo = 2\n',
    'main {\n do {\n } while (1)\n {\n}',
    'main {\n}\nmain {\n}',
    'main {\n while (1) {\n } else {\n }\n}',
]
JS = '''s => {
  const show = d => (d.line + 1) + (d.level === "error" ? " E " : " W ") + JSON.stringify(s.split("\\n")[d.line].slice(d.from, d.to)) + " " + d.msg + (d.fix ? " => " + JSON.stringify(d.fix.ins) : "");
  const first = lintCode(s); let t = s;
  for (let k = 0; k < 8; k++) { const fx = lintCode(t).diags.map(d => d.fix).filter(Boolean), a = fx.filter(f => !f.last); const n = lintApply(t, a.length ? a : fx); if (n === t) break; t = n; }
  const end = lintCode(t);
  return { loadable: first.loadable, diags: first.diags.map(show), fixedLoadable: end.loadable, left: end.diags.length, text: t };
}'''


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://__APP__')
        await pg.evaluate('localStorage.clear(); localStorage.setItem("fc.nostart","1")')
        await pg.reload()
        await pg.wait_for_timeout(500)
        for src in CASES:
            r = await pg.evaluate(JS, src)
            print('---', r['loadable'], r['fixedLoadable'], r['left'])
            print('\n'.join(r['diags']))
            if r['fixedLoadable']:
                print(r['text'].rstrip())
        # هیچ نمونه‌ی درستِ خود برنامه نباید خطا بگیرد
        print('fixtures with errors', await pg.evaluate('FIXTURES.filter(f => { const r = lintCode(f.code); return !r.loadable || r.diags.some(d => d.level === "error"); }).map(f => f.id)'))
        # پنجره‌ی ورود متن
        await pg.evaluate('importText()')
        await pg.fill('#txt-in', 'main {\n  decl int a\n  cin >> a;\n  output(a)\n}')
        await pg.wait_for_timeout(600)
        print('marks', await pg.evaluate('[...document.querySelectorAll(".ced-marks .sq")].map(x => x.textContent)'))
        await pg.click('#modal-foot button.primary')
        await pg.wait_for_timeout(200)
        print('still open', await pg.evaluate('modalOpen()'))
        await pg.click('#lint [data-fix="0"]')
        print('after fix', await pg.evaluate('[document.querySelectorAll(".ced-marks .sq").length, document.querySelectorAll("#lint .lint-item").length]'))
        await pg.click('#lint [data-lint="undo"]')
        print('after undo', await pg.evaluate('document.querySelectorAll("#lint .lint-item").length'))
        await pg.click('#lint [data-fix="0"]')
        await pg.click('#modal-foot button.primary')
        await pg.wait_for_timeout(200)
        print('loaded', await pg.evaluate('[modalOpen(), S.prog.main.body.map(s => s.k)]'))
        print(errs)
        await b.close()

asyncio.run(main())
