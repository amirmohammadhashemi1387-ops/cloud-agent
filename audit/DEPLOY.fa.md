# نصب و بازگشت

فقط یکی از روش‌ها را استفاده کنید. مخزن مقصد را تمیز نگه دارید و قبل از کار نسخه پشتیبان بگیرید. برای patch فایل ZIP را بیرون مخزن، مثلاً در ../delivery، استخراج کنید. از ریشه مخزن:

```sh
git fetch origin main
git switch -c review/cloud-agent 1c110ea65308adacc82a3b36fb68b477aebae308
git apply --check ../delivery/cloud-agent.patch
git apply --index ../delivery/cloud-agent.patch
git diff --cached --check
git diff --cached --stat
```

یا ZIP تغییرات را در ریشه همین commit استخراج و فایل‌های جدید را هم stage کنید. در روش سورس مستقل، ZIP را در پوشه خالی باز کنید. web/index.html خروجی build است و در ZIP نیست. قبل از deploy حتماً دوباره بسازید. هیچ فایل محرمانه‌ای را به Git اضافه نکنید. اگر main جلو رفته، روی شاخه جدا با بازبینی تعارض‌ها rebase کنید.

```sh
(cd frontend && npm ci && npx tsc --noEmit && npm run build)
cp frontend/dist/index.html web/index.html
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r railway/requirements.txt
python -m playwright install --with-deps chromium --only-shell
python -m unittest discover -s tests
node tests/worker.mjs
python tests/ui.py
```

Node 22 و Python 3.12 توصیه می‌شود. قبل از commit، فایل ساخته شده web/index.html و فایل‌های محلی را stage نکنید. برای خروجی GitHub پس از پذیرش workflow در شاخه پیش‌فرض: Actions → Verify and package Cloud Agent sources → Run workflow → Artifacts → cloud-agent-sources. نیازمند دسترسی GitHub و محدود به زمان نگهداری است. برای لینک دائمی پس از مجوز، ZIP را به Release مخزن پیوست کنید.

## محافظت‌های اجباری در این کاندید

- Worker برای همه POSTهای API به دو binding محدودکننده نیاز دارد؛ در غیر این صورت پاسخ 503 می‌دهد. محدودیت‌ها در هر محل Cloudflare تقریبی‌اند و جایگزین WAF rate limiting سراسری نیستند.
- /api/logs فقط با JWT معتبر Cloudflare Access و audience مخصوص Logs باز می‌شود. در Worker متغیرهای `CF_ACCESS_TEAM_DOMAIN` و `CF_ACCESS_LOGS_AUD` باید تنظیم شوند و یک Access application برای همان مسیر با سیاست Allow محدود به ایمیل مدیر ساخته شود. تا آن زمان مسیر عمداً بسته است.
- /api/browser/task عمداً 503 می‌دهد. در این نسخه Chromium هنوز با `--no-sandbox` در فرایند Backend اجرا می‌شود؛ بازکردن آن قبل از انتقال مرورگر به سرویس جدا و ایزوله، امن تلقی نمی‌شود.
- Worker محدودیت egress سطح شبکه برای Railway ایجاد نمی‌کند. Browser تا آماده‌شدن sandbox جداگانه خاموش می‌ماند؛ برای Providerهای سفارشی نیز `AGENT_PROVIDER_HOSTS` را فقط مدیر باید تنظیم کند.

## نام تنظیمات (بدون مقدار)

- Railway: AGENT_SHARED_SECRET، PORT، AGENT_PROVIDER_HOSTS (اختیاری، میزبان‌های سفارشی مورد اعتماد، جداشده با کاما، بدون scheme/path).
- Worker: AGENT_API_URL، AGENT_SHARED_SECRET، ASSETS، AGENT_LIMITER (binding اختیاری نرخ، باید تنظیم شود). AGENT_SHARED_SECRET را در secret manager هر دو محیط هماهنگ کنید. برای Worker از wrangler secret put AGENT_SHARED_SECRET استفاده کنید. کلیدهای Provider فقط در فرم همان تب، نه Vite یا فایل مخزن.
- GitHub: CLOUDFLARE_API_TOKEN در Secrets و CLOUDFLARE_ACCOUNT_ID در Variables. گردش کار ساخت ZIP به این دو نیازی ندارد.

## ترتیب استقرار فقط پس از مجوز

۱. روی staging مجزا با دامنه، secrets، rate limit، Cloudflare Access، محدودیت egress و ایزولاسیون پردازش کار کنید. نسخه فعال هر دو سرویس را پیشاپیش ثبت کنید. تاریخ compatibility در wrangler.toml را با runtime حساب تطبیق دهید. الگوی Worker روی /api/* و ASSETS روی web است. بررسی کنید build و deploy جداگانه main همزمان frontend قدیمی را منتشر نکنند. workflow فعلی build روی main فایل تولیدی را push و deploy می‌کند؛ پیش از merge مجوزها و قواعد حفاظت را بازبینی کنید.
۲. در Railway سرویس Dockerfile ریشه railway/Dockerfile و healthcheck /health طبق railway.json. خروجی باید HTTP 200 با status برابر ok باشد. مسیر خصوصی بدون مجوز نباید داده بدهد. روی staging پیکربندی محدودسازی را بررسی کنید.
۳. مبدا HTTPS Railway را برای Worker تعیین کنید. از ریشه پس از copy بالا، npx wrangler@4 deploy --dry-run --config wrangler.toml و فقط پس از تأیید هدف، فرمان مشابه بدون --dry-run. GET /api/health، /، /#/chat، /#/browser، دریافت مدل staging و یک چت کم‌هزینه را بررسی کنید. در صورت 401 هماهنگی secretها، 503 تنظیمات و 502 سلامت upstream را بررسی کنید. روی production تست سنگین انجام ندهید.
۴. در شکست، انتشار خودکار را متوقف و از Workers & Pages → Deployments نسخه سالم Worker و دارایی متناظر را بازگردانید؛ سپس از Railway → Deployments نسخه قبلی سالم را redeploy کنید. متغیرها و bindingها را جداگانه با تنظیمات سالم هماهنگ کنید. سلامت و رابط را دوباره بسنجید؛ در Git از revert روی شاخه بازبینی استفاده کنید، نه force push.
