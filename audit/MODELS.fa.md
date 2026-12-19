# ماتریس مدل‌ها ـ ۲۰۲۶-۱۲-۱۸

منبع: frontend/src/lib/providers.ts، capabilities.ts، web/app.js و railway/app/main.py. پیش‌فرض‌های کد، نه فهرست موجودی زنده. برای همه ردیف‌ها دسترسی، فعال بودن حساب و نتیجه عملی API تأییدنشده‌اند. «سند» فقط توصیف رسمی است؛ «؟» تأییدنشده، «محلی» استخراج متن پیش از درخواست است. در این نسخه تولید تصویر و streaming برای تمام ردیف‌ها در برنامه غیرفعال‌اند؛ این درباره امکانات مستقل API حکم نمی‌دهد.

|Provider|شناسه|متن|Vision|سند|Tools|Browser|نتیجه زنده|
|---|---|---|---|---|---|---|---|
|OpenAI|gpt-4o-mini|سند|سند|محلی|سند|؟|؟|
|OpenRouter|openai/gpt-4o-mini|؟|؟|محلی|؟|؟|؟|
|Groq|llama-3.3-70b-versatile|سند|خیر طبق سند|محلی|سند|؟|؟|
|Together AI|meta-llama/Llama-3.3-70B-Instruct-Turbo|؟|؟|محلی|؟|؟|؟|
|DeepSeek|deepseek-chat|؟|؟|محلی|؟|؟|؟|
|Mistral|mistral-small-latest|؟|؟|محلی|؟|؟|؟|
|Cerebras|llama-3.3-70b|؟|؟|محلی|؟|؟|؟|
|Google Gemini|models/gemini-3.8-flash|؟|؟|محلی|؟|؟|؟|
|Custom|انتخاب دستی روی host مجاز|؟|؟|محلی|؟|؟|؟|
|Groq|openai/gpt-oss-20b، openai/gpt-oss-120b، openai/gpt-oss-safeguard-20b|؟|مسدود در کد|محلی|؟|؟|؟|
|OpenAI|o1، o3، o4 و الگوهای reasoning شامل gpt-5|؟|؟|محلی|؟|؟|؟|

منابع بررسی‌شده: https://developers.openai.com/api/docs/models/gpt-4o-mini و https://console.groq.com/docs/model/llama-3.3-70b-versatile و https://console.groq.com/docs/tool-use . سایر شناسه‌ها و نام‌های پویا از /api/models باید با سند همان Provider و همان حساب بررسی شوند. فیلتر قدیمی نام‌های تخصصی و الگوی reasoning دلیل سازگاری نیستند. برای ناشناخته‌ها علامت ? نشانه عدم قطعیت است نه مجوز تضمینی.

فرمت‌ها: PNG/JPEG/WebP/GIF به شکل image_url؛ PDF و DOCX استخراج متن؛ txt, md, json, csv, py, js, ts, jsx, tsx, html, css, xml, yaml, yml, toml, sql, sh با UTF-8. این به معنی پشتیبانی native file نیست. استخراج عکس HTML و screenshot تولید تصویر نیستند.

روش آزمون مجاز: حساب محدود staging، انتخاب یک مدل از لیست واقعی، یک متن بی‌خطر و سؤال دوم با ارجاع، سپس تصویر ساختگی و فایل متنی کوچک با نتیجه معلوم؛ برای Tools یک صفحه آزمایشی ایزوله و بررسی call ID و نتیجه، نه صرفاً پاسخ متنی. probe کوتاه فقط متن را می‌سنجد. تاریخ، شناسه مدل، وضعیت HTTP و نتیجه را بدون کلید یا محتوای پیام ثبت کنید. در شکست مدل را دستی عوض کنید؛ سرویس نباید داده را خودکار به Provider دیگر بفرستد.
