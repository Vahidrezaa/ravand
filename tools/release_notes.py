#!/usr/bin/env python3
"""شماره‌ی آخرین نسخه و توضیحش را از CHANGELOG.md برمی‌دارد (برای ساختِ Release).

چاپ: شماره‌ی نسخه.  توضیحِ همان نسخه در release-notes.md نوشته می‌شود.
"""
import pathlib
import re
import sys

log = (pathlib.Path(__file__).resolve().parent.parent / "CHANGELOG.md").read_text(encoding="utf-8")
m = re.search(r"^## (\d+\.\d+\.\d+)[^\n]*\n(.*?)(?=^## |\Z)", log, re.M | re.S)
if not m:
    sys.exit("در CHANGELOG.md هیچ سرتیترِ «## 1.2.3» پیدا نشد.")
pathlib.Path("release-notes.md").write_text(m.group(2).strip() + "\n", encoding="utf-8")
print(m.group(1))
