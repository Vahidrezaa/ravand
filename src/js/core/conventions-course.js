"use strict";
const CONVENTIONS = {
  // [فرض] انتساب real به int: بخش اعشاری حذف + هشدار
  realToIntTruncate: true,
  // [فرض] قالب چاپ
  print: { separator: " ", realMaxDecimals: 6, stripTrailingZeros: true, intNoDecimals: true },
  // [فرض] توابع داخلی
  builtinFunctions: ["sqrt"],
  // [فرض] مقداردهی اولیه آرایه در decl مجاز است: int A[4] = {1,2,3,4}
  arrayInitInDecl: true,
  // محافظ حلقه بی‌نهایت
  maxSteps: 200000,
  // رنگ شکل‌ها (دور آبی روشن، درون سفید؛ متن for رنگی)
  colors: {
    stroke: "#4c78b8", fill: "#ffffff",
    forInit: "#d64545", forStep: "#2e9e5b", forCond: "#4c78b8",
    true: "#2e9e5b", false: "#d64545",
  },
  // هندسه
  geo: {
    lineWidth: 2, connectorRadius: 6,
    nodeW: 150, nodeH: 44,           // مستطیل پایه
    startR: 24,                        // شعاع دایره start/end
    decisionH: 64,                     // ارتفاع لوزی
    inputNotch: 42,                    // عرض بریدگی کارت input
    outputSlant: 24,                   // مایل متوازی‌الاضلاع
    forTriMin: 46,                     // حداقل عرض مثلث for
    whileTip: 34,                      // نوک پنج‌ضلعی while
    callBarInset: 10,                  // خطوط عمودی call
    vGap: 56, hGap: 60,                // فاصله عمودی/افقی
    branchGap: 90,                     // فاصله شاخه‌های if
  },
};

// ---- parser ----
// parser.js — عبارت‌ها (C-like، بدون توان) + متن نشانه‌گذاری بخش ۶ → مدل درخت ساخت‌یافته
// هرگز eval/new Function استفاده نمی‌شود؛ پارسر بازگشتی descent.

