# Cloud Agent — نسخه شروع (0.1.0)

این پروژه یک نمونه‌ی اولیه از Agent چندمدلی است که رابط آن روی Cloudflare Workers و سرویس Python آن روی Railway اجرا می‌شود.

## امکانات نسخه فعلی

- گفتگوی متنی با APIهای سازگار با OpenAI (از جمله OpenAI و OpenRouter).
- ورود API Key در رابط کاربری؛ کلید در مرورگر یا دیتابیس ذخیره نمی‌شود و فقط همراه درخواست ارسال می‌شود.
- مرورگر موقت Playwright روی Railway برای باز کردن سایت‌های عمومی، خواندن صفحه، کلیک روی کنترل‌های عادی و پر کردن فیلدهای متنی غیرحساس.
- ویرایش فایل‌های TXT، Markdown، JSON، CSV، کد و DOCX با کمک مدل AI.
- خروجی فایل قابل دانلود.
- واسط Cloudflare Worker بین مرورگر کاربر و Railway؛ آدرس و کلید داخلی Railway به مرورگر نمایش داده نمی‌شود.

## محدودیت‌های مهم

این یک MVP است، نه جایگزین کامل Manus یا Computer Use:

- مرورگر در هر درخواست موقت است و بعد از پایان کار بسته می‌شود؛ کوکی، نشست ورود و پروفایل دائمی نگه‌داری نمی‌شود.
- ورود خودکار به حساب‌ها و واردکردن رمز عبور یا کدهای ورود پشتیبانی نمی‌شود.
- پرداخت، خرید، حذف، ارسال، انتشار و عملیات نهایی/حساس توسط Agent مسدود شده‌اند.
- مرورگر فقط به URLهای عمومی HTTP/HTTPS دسترسی دارد؛ آدرس‌های localhost و شبکه خصوصی مسدود هستند.
- فایل‌های PDF و Excel در این نسخه هنوز پشتیبانی نمی‌شوند.
- ویرایش DOCX از متن استخراج‌شده یک سند جدید می‌سازد؛ قالب‌بندی دقیق، تصویرها و جدول‌های فایل اصلی ممکن است حفظ نشوند.
- سقف حجم فایل در نسخه فعلی ۱۰ مگابایت است و متن استخراج‌شده نیز محدودیت طول دارد.
- حافظه دائمی گفتگو، ورود کاربران، سهمیه‌بندی، پرداخت و پنل مدیریت هنوز پیاده‌سازی نشده‌اند.
- میزان رایگان بودن به پلن‌های جاری Cloudflare، Railway و ارائه‌دهنده مدل بستگی دارد. استفاده از API مدل می‌تواند هزینه داشته باشد.

## معماری

```text
کاربر
  │
  ▼
Cloudflare Worker + Static Assets
  ├── رابط وب (web/)
  └── پراکسی /api/* با کلید داخلی
          │ HTTPS
          ▼
Railway (FastAPI + Python + Playwright)
  ├── /api/chat          اتصال به مدل
  ├── /api/browser/task  اتوماسیون محدود مرورگر
  └── /api/files/edit    ویرایش و برگرداندن فایل
```

## استقرار روی Railway

1. این پوشه را در یک مخزن GitHub شخصی قرار بده.
2. در Railway یک Project بساز و مخزن را Deploy کن.
3. Railway از فایل `railway.json` و `railway/Dockerfile` استفاده می‌کند. Build، نصب Chromium و اجرای FastAPI در Docker انجام می‌شود.
4. در Variables سرویس Railway این متغیر را بساز:

   `AGENT_SHARED_SECRET` = یک مقدار تصادفی قوی و طولانی.

   برای ساخت مقدار تصادفی می‌توانی از `openssl rand -hex 32` استفاده کنی.
5. سرویس را Deploy کن و دامنه عمومی Railway را فعال کن. آدرس پایه چیزی شبیه `https://your-service.up.railway.app` خواهد بود.
6. مسیر `/health` باید پاسخ `{"status":"ok","service":"cloud-agent-api"}` بدهد.

**مهم:** متغیر `AGENT_SHARED_SECRET` را در کد، GitHub یا فایل‌های عمومی قرار نده.

## استقرار روی Cloudflare

پیش‌نیاز: Node.js و npm روی کامپیوتر و حساب Cloudflare.

از ریشه پروژه اجرا کن:

```bash
npm install -g wrangler
wrangler login
wrangler secret put AGENT_API_URL
```

وقتی پرسید، URL پایه Railway را وارد کن؛ مثلاً `https://your-service.up.railway.app` (بدون `/api` در انتها).

سپس:

```bash
wrangler secret put AGENT_SHARED_SECRET
```

مقدار دقیقاً باید با `AGENT_SHARED_SECRET` در Railway یکی باشد.

در پایان:

```bash
wrangler deploy
```

Cloudflare Worker از `wrangler.toml` فایل‌های پوشه `web/` را هم به‌عنوان Static Assets منتشر می‌کند. آدرس خروجی Cloudflare را باز کن.

## راه‌اندازی محلی بک‌اند

از پوشه اصلی پروژه:

```bash
cd railway
python -m venv .venv
```

فعال‌سازی محیط مجازی:

- Windows PowerShell: `.venv\\Scripts\\Activate.ps1`
- macOS/Linux: `source .venv/bin/activate`

سپس:

```bash
pip install -r requirements.txt
python -m playwright install --with-deps chromium
```

متغیر محیطی `AGENT_SHARED_SECRET` را تنظیم کن و اجرا کن:

```bash
uvicorn app.main:app --reload --port 8000
```

برای اجرای کامل رابط وب در حالت توسعه، Worker باید `AGENT_API_URL` را به بک‌اند محلی هدایت کند. برای تست اولیه می‌توان Worker را با Wrangler اجرا کرد و `AGENT_API_URL` و `AGENT_SHARED_SECRET` را در محیط توسعه تنظیم کرد.

## تنظیم مدل

در صفحه برنامه:

- OpenAI: `https://api.openai.com/v1`
- OpenRouter: `https://openrouter.ai/api/v1`
- سرویس دیگر: Base URL و شناسه مدل سازگار با API چت OpenAI را وارد کن.

شناسه مدل به ارائه‌دهنده بستگی دارد؛ نمونه پیش‌فرض `gpt-4o-mini` فقط وقتی کار می‌کند که حساب و ارائه‌دهنده‌ات آن را پشتیبانی کنند.

## نکات امنیتی پیش از استفاده واقعی

این پروژه برای آزمایش شخصی است و هنوز برای انتشار عمومی آماده نیست. پیش از عمومی کردن آن:

- ورود کاربر و احراز هویت اضافه کن.
- برای هر کاربر Rate Limit، سقف هزینه و محدودیت تعداد اجرای Agent قرار بده.
- کلیدهای API را در صورت نیاز با رمزنگاری و سیاست حذف روشن مدیریت کن؛ در نسخه فعلی ذخیره نمی‌شوند.
- مرورگر را در محیط ایزوله نگه دار و دسترسی شبکه خروجی را محدود کن.
- درخواست‌های پرخطر و عملیات نهایی را با تأیید صریح کاربر کنترل کن.
- سیاست نگه‌داری و حذف فایل‌ها و گزارش‌ها را مشخص کن.
- محدودیت‌های استفاده و هزینه ارائه‌دهنده‌های مدل را بررسی کن.

## ساختار فایل‌ها

```text
cloud-agent-starter/
├── cloudflare/worker.js
├── railway/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/main.py
├── web/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── railway.json
└── wrangler.toml
```
