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
ids = {}
for i, h in enumerate(soup.find_all("h2")):
    h["id"] = "ab-%d" % i
    ids[h.get_text().strip()] = h["id"]
toc = soup.find("ol")
if toc:
    for a in toc.find_all("a"):
        t = a.get_text().strip()
        if t in ids:
            a["href"] = "#" + ids[t]
            a["data-go"] = ids[t]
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
