#!/usr/bin/env python3
"""بررسی سریعِ خروجیِ ساخت: خطای نحوی در جاوااسکریپت یا @include جامانده. (node لازم است)"""
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

page = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "index.html").read_text(encoding="utf-8")
if "@include " in page or "@@base64" in page:
    sys.exit("خطا: نشانه‌ی ساخت در خروجی مانده است.")
scripts = re.findall(r"^<script>\n(.*?)</script>", page, re.S | re.M)
if not scripts:
    sys.exit("خطا: اسکریپتِ برنامه پیدا نشد.")
if not shutil.which("node"):
    sys.exit("node نصب نیست؛ بررسیِ نحو انجام نشد.")
with tempfile.TemporaryDirectory() as tmp:
    for i, code in enumerate(scripts):
        f = pathlib.Path(tmp, f"s{i}.js")
        f.write_text(code, encoding="utf-8")
        if subprocess.run(["node", "--check", str(f)]).returncode:
            sys.exit("خطا: جاوااسکریپتِ خروجی خطای نحوی دارد.")
print("خروجی سالم است.")
