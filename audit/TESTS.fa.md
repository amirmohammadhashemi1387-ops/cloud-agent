# نتایج ۲۰۲۶-۱۲-۱۸ (ساعت محیط)

قبل: GET عمومی /api/health روی Worker و /health روی Railway هر دو HTTP 200؛ تنها دسترسی عمومی پیش از تغییر، نه تست پس از استقرار. مخزن مبنا تست خودکار یا script lint اختصاصی frontend نداشت. Node 22.23.4، Python 3.11.2 و وابستگی Python در مسیر موقت، نه محیط Docker 3.12.

- frontend: npm ci --ignore-scripts --no-audit --no-fund، npx tsc --noEmit و npm run build موفق، ابتدا 817.13 kB و gzip 256.55؛ پایان 826.54 و gzip 259.31. npm audit ابتدا ۱ critical روی Vite، پس از npm audit fix --force --ignore-scripts و بازبینی تغییر فقط Vite، صفر.
- ابتدا Chromium به علت نبود کتابخانه‌های سیستم بالا نیامد؛ پس از نصب وابستگی Playwright رفع شد. python -m unittest discover -s tests موفق ۹/۹: health، auth، خطا و حذف داده، مقصد محلی، فایل خالی/نامعتبر/بزرگ، context و مدل، طبقه‌بندی خطا، رد تصویر، انتظار مرورگر و بازگشت tool_call_id، نبود ابزار. هشدار deprecation مربوط به Starlette TestClient با httpx باقی است.
- node tests/worker.mjs موفق: هدر داخلی، عدم انتقال cookie/query، no-store و 403/404/405 محلی. python tests/ui.py موفق: Chromium واقعی، پاسخ API شبیه‌سازی‌شده، Enter، 429، retry با فایل، Markdown، جدول، دکمه تصویر خارجی و بررسی عرض 390 در هفت مسیر. این تست عرض، جای ممیزی کامل دسترس‌پذیری یا تعامل همه مسیرها نیست.
- git diff --check موفق. اجرای مجدد از ریشه پس از نصب طبق DEPLOY.fa.md. آزمون‌های API و UI fixture هستند، نه Provider واقعی. بدون Docker، lint اختصاصی، ممیزی CVE پایتون، تست مرورگرهای دیگر، دو مدل واقعی، vision موفق، دانلود واقعی تصویر خارجی، سایت زنده Browser، استقرار، PR یا آزمایش rollback. GitHub workflow نیز در سرویس اجرا نشده است.
