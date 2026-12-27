#!/usr/bin/env python3
"""اجرای تست‌ها روی ساختِ تازه‌ای از src/.

    python tests/run.py                 همه‌ی تست‌ها
    python tests/run.py course drawings فقط تست‌هایی که نامشان این‌ها را دارد
    python tests/run.py --update NAME   خروجیِ فعلی را «درست» ثبت کن (فقط وقتی تغییر عمدی است)

هر تست چیزهایی چاپ می‌کند و با tests/expected/NAME.txt مقایسه می‌شود.
نیازمندی: pip install playwright && playwright install chromium   (و برای تستِ خروجیِ کد: gcc و g++)
روی Termux اجرا نمی‌شوند؛ برای کامپیوتر هستند.
"""
import difflib, pathlib, re, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent


NOISE = [  # چیزهایی که در هر اجرا فرق می‌کنند (شناسه‌ی تصادفی، زمان، مسیرِ موقت)
    (r"u-[a-z0-9]{6}", "u-ID"), (r"\bc[a-z0-9]{6}\b", "cID"), (r"\bt[a-z0-9]{12}\b", "tID"),
    (r"build ms \d+", "build ms N"), (r"url len \d+", "url len N"), (r"pdf bytes \d+", "pdf bytes N"), (r"(?m)^(SVG|PNG) \d+$", r"\1 N"),  # اندازه‌ی فایل به فونت‌ها و نسخه‌ی مرورگر بسته است
    (r"file://\S*?app\.html", "file://APP"),
]


def normalize(text):
    for pattern, repl in NOISE:
        text = re.sub(pattern, repl, text)
    return text


def run_case(case, work, app):
    out = work / "out"
    for d in (out, work / "test", work / "v13", work / "v143", work / "v145", work / "v146"):
        d.mkdir(exist_ok=True)

    def place(src, dst):
        text = src.read_text(encoding="utf-8")
        for key, value in (("__APP__", app), ("__DATA__", HERE / "data"), ("__OUT__", out), ("__ROOT__", work)):
            text = text.replace(key, value.as_posix())
        dst.write_text(text, encoding="utf-8")

    for helper in (HERE / "helpers").glob("*.py"):
        place(helper, work / helper.name)
    place(case, work / case.name)
    try:
        r = subprocess.run([sys.executable, case.name], cwd=work, capture_output=True, text=True, timeout=300)
    except subprocess.TimeoutExpired:
        return 1, "TIMEOUT\n"
    text = r.stdout + (r.stderr if r.returncode else "")
    return r.returncode, normalize(text.replace(work.as_posix(), "<tmp>").replace(HERE.as_posix(), "<tests>"))


def main():
    args = sys.argv[1:]
    update = "--update" in args
    names = [a for a in args if a != "--update"]
    cases = sorted(p for p in (HERE / "cases").glob("*.py") if not names or any(n in p.stem for n in names))
    failed = []
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        app = tmp / "app.html"
        subprocess.run([sys.executable, str(ROOT / "build.py"), "-o", str(app)], check=True)
        for case in cases:
            work = tmp / case.stem
            work.mkdir()
            code, text = run_case(case, work, app)
            gold = HERE / "expected" / (case.stem + ".txt")
            if update and code == 0:
                gold.write_text(text, encoding="utf-8")
            want = gold.read_text(encoding="utf-8") if gold.exists() else ""
            ok = code == 0 and text == want
            print(("ok    " if ok else "FAIL  ") + case.stem, flush=True)
            if not ok:
                failed.append(case.stem)
                diff = difflib.unified_diff(want.splitlines(), text.splitlines(), "expected", "got", lineterm="", n=1)
                print("\n".join("      " + line[:200] for line in list(diff)[:20]))
    print(f"\n{len(cases) - len(failed)}/{len(cases)} passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
