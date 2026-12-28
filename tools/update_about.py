#!/usr/bin/env python3
"""صفحه‌ی «درباره»ی برنامه (src/about.html) را از README.md می‌سازد.

فقط وقتی README را تغییر داده‌ای لازم است.  نیازمندی: pip install markdown beautifulsoup4
"""
import pathlib
import re

import markdown
from bs4 import BeautifulSoup

ROOT = pathlib.Path(__file__).resolve().parent.parent

md = (ROOT / "README.md").read_text(encoding="utf-8")
md = md.replace('<div dir="rtl" align="right">', "").replace("</div>", "")
soup = BeautifulSoup(markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"]), "html.parser")
if soup.find("h1"):
    soup.find("h1").decompose()


def key(text):  # «میان‌برها» = «میانبرها»؛ توضیحِ داخل پرانتز در فهرست نادیده گرفته می‌شود
    return re.sub(r"\s*\([^)]*\)\s*$", "", text.strip()).replace("\u200c", "")


ids = {}
for i, h in enumerate(soup.find_all("h2")):
    h["id"] = "ab-%d" % i
    ids[key(h.get_text())] = h["id"]
toc = soup.find("ol")
if toc:
    for li in toc.find_all("li"):
        a = li.find("a")
        target = ids.get(key(li.get_text()))
        if not a or not target:
            raise SystemExit("عنوانِ فهرست به هیچ بخشی نمی‌رسد: " + li.get_text())
        a["href"] = "#" + target
        a["data-go"] = target
    missing = set(ids.values()) - {a["data-go"] for a in toc.find_all("a")} - {ids.get("فهرست")}
    if missing:
        raise SystemExit("این بخش‌ها در فهرست README نیستند: " + ", ".join(sorted(missing)))
for img in soup.find_all("img"):  # تصویرها فقط برای صفحه‌ی GitHub‌اند (داخل برنامه فایلشان نیست)
    box = img.find_parent("p") or img
    if not box.decomposed:
        box.decompose()
for a in soup.find_all("a"):
    href = a.get("href", "")
    if href.startswith("http"):
        a["target"] = "_blank"
        a["rel"] = "noopener"
    elif not a.get("data-go"):
        a.unwrap()
body = str(soup).replace("USERNAME", "vahidrezaa").replace("</script>", "<\\/script>")
(ROOT / "src" / "about.html").write_text('<template id="about-tpl">' + body + "</template>\n", encoding="utf-8")
print("src/about.html به‌روز شد. حالا: python build.py")
