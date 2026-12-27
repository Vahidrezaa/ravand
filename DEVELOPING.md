# توسعه‌ی «روند»

برنامه هنوز **یک فایلِ HTML** است؛ فقط کدش تکه شده تا ویرایشش آسان باشد.
`index.html` دیگر در مخزن نیست: آن را `build.py` از `src/` می‌سازد.

## کارِ روزمره

```bash
# ۱. فایلِ مربوط در src/ را ویرایش کن
python build.py          # ۲. index.html ساخته می‌شود (برای امتحان در مرورگر)
python tools/check.py    # ۳. (اختیاری، node لازم است) خطای نحوی نداشته باشد
git add -A && git commit -m "..." && git push    # ۴. GitHub Actions می‌سازد و منتشر می‌کند
```

فقط پایتون لازم است (در Termux: `pkg install python`). `index.html` را دستی ویرایش نکن؛
اگر کردی، `build.py` رویش نمی‌نویسد و هشدار می‌دهد.

برای هر انتشار `APP_BUILD` را در `src/js/codegen/settings-ai-window.js` عوض کن تا دکمه‌ی «بررسی به‌روزرسانی»
نسخه‌ی تازه را ببیند. برچسبِ نسخه («نسخه ۱٫۵٫۰») در `src/template.html` است.

## Release

با هر push، اگر شماره‌ی اولین سرتیترِ `## x.y.z` در `CHANGELOG.md` هنوز Release نداشته باشد، GitHub Actions آن را
می‌سازد و `ravand.html` را پیوست می‌کند. پس برای انتشارِ نسخه‌ی تازه کافی است بخشِ آن را بالای CHANGELOG بنویسی.

## ساختار

| مسیر | محتوا |
|---|---|
| `src/template.html` | اسکلتِ صفحه و **ترتیبِ** چیدنِ تکه‌ها |
| `src/about.html` | صفحه‌ی «درباره» (ساخته‌شده از README با `python tools/update_about.py`) |
| `src/styles/`، `src/fonts/` | استایل‌ها و فونت‌ها |
| `src/js/core/` | قراردادها، تجزیه‌ی متنِ برنامه، گراف، «بررسی»، خطایابیِ «ورود متن» (`lint.js`) |
| `src/js/render/` | شکل‌ها و چیدمانِ فلوچارت |
| `src/js/run/` | مفسر، موتورِ سریع، اجرا و ردیابی |
| `src/js/editor/`، `src/js/ui/`، `src/js/app/` | ویرایشگر، رابط کاربری، راه‌اندازی و PWA |
| `src/js/draw/` | رسمِ دستی |
| `src/js/practice/` | تمرین‌ها، حلِ سؤال، آزمون‌ها |
| `src/js/codegen/`، `src/js/export/` | خروجیِ کد، عکس/PDF، اشتراک |

نکته‌ها:
- فایل‌های js **ماژول ES نیستند**؛ همه به‌ترتیبِ `template.html` در یک `<script>` کنار هم قرار می‌گیرند.
  پس نام‌ها سراسری‌اند، ترتیب مهم است و `import`/`export` ننویس.
- فایلِ تازه را با یک خطِ `/*@include js/…*/` به `template.html` اضافه کن.

## قاعده‌ی مهم

**قوانینِ قرارداد «درس» ثابت‌اند** و فقط با تصمیمِ صریحِ سازنده عوض می‌شوند. امکانِ تازه باید بیرون از آن
(قرارداد آزاد، استاندارد یا شخصی) اضافه شود. تست‌های `course_rules`، `drawings` و `exercises_draw_mode` همین را می‌پایند.

## تست (روی کامپیوتر؛ نه Termux)

```bash
pip install playwright && playwright install chromium
python tests/run.py                    # همه (چند دقیقه)
python tests/run.py course drawings    # بعضی
python tests/run.py --update NAME      # ثبتِ خروجیِ تازه؛ فقط وقتی تغییر عمدی است
```

همین تست‌ها با هر push در GitHub Actions هم اجرا می‌شوند (کار `test`). شکستشان جلوی انتشار سایت را نمی‌گیرد؛ فقط اجرا قرمز
می‌شود. نسخه‌ی playwright در `.github/workflows/deploy.yml` ثابت شده است.

هر تست چیزی چاپ می‌کند که با `tests/expected/` مقایسه می‌شود. اثرِ انگشتِ رسم‌ها (`drawings`) ممکن است با
نسخه‌ی دیگرِ Chromium فرق کند؛ اگر بدونِ تغییرِ کد رد شد، اول همین را بررسی کن.
