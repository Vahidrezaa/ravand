#!/usr/bin/env python3
"""ساخت «روند»: تکه‌های src/ را به یک فایلِ index.html تبدیل می‌کند.

    python build.py            ساخت index.html
    python build.py --force    حتی اگر index.html دستی تغییر کرده باشد، رویش بنویس
    python build.py -o FILE    خروجی در فایلِ دیگر

ترتیبِ تکه‌ها در src/template.html نوشته شده است. همه‌ی js ها در یک <script> کنار هم
قرار می‌گیرند (ماژول ES نیستند)، پس ترتیب مهم است.
"""
import argparse
import base64
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
STAMP = ROOT / ".build-hash"
INCLUDE = re.compile(rb"(?:/\*@include (\S+)\*/|<!--@include (\S+)-->)(\n?)")
BINARY = re.compile(rb"@@base64 (\S+?)@@")


def read(name):
    path = SRC / name
    if not path.is_file():
        sys.exit(f"خطا: فایل پیدا نشد: src/{name}")
    data = path.read_bytes()
    if path.suffix != ".woff2":
        data = data.replace(b"\r\n", b"\n")

    def include(m):
        part = read((m.group(1) or m.group(2)).decode())
        if not part.endswith(b"\n"):
            part += b"\n"
        return part if m.group(3) else part[:-1]

    data = INCLUDE.sub(include, data)
    return BINARY.sub(lambda m: base64.b64encode((SRC / m.group(1).decode()).read_bytes()), data)


def main():
    ap = argparse.ArgumentParser(description="ساخت index.html از src/")
    ap.add_argument("-o", "--out", default=str(ROOT / "index.html"))
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    out = pathlib.Path(args.out)
    data = read("template.html")
    m = re.search(rb"^## (\d+\.\d+\.\d+)", (ROOT / "CHANGELOG.md").read_bytes(), re.M)
    if not m:
        sys.exit("خطا: در CHANGELOG.md سرتیترِ «## 1.2.3» پیدا نشد.")
    version = m.group(1).decode()
    fa = version.translate(str.maketrans("0123456789.", "۰۱۲۳۴۵۶۷۸۹٫"))
    data = data.replace(b"@@VERSION@@", version.encode()).replace(b"@@VERSION_FA@@", fa.encode())
    main_file = out.resolve() == ROOT / "index.html"
    if main_file and out.exists() and not args.force:
        old = out.read_bytes()
        last = STAMP.read_text().strip() if STAMP.exists() else None
        if old != data and hashlib.sha256(old).hexdigest() != last:
            sys.exit("index.html با آخرین ساخت فرق دارد (شاید دستی ویرایشش کرده‌ای).\n"
                     "تغییرت را به فایلِ مربوط در src/ ببر، یا اگر مطمئنی: python build.py --force")
    out.write_bytes(data)
    if main_file:
        STAMP.write_text(hashlib.sha256(data).hexdigest() + "\n")
    print(f"ساخته شد: {out.name} ({len(data)} بایت)")


if __name__ == "__main__":
    main()
