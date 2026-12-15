# Kings Lux Store — النسخة النهائية (v2.1.1)

دليل التثبيت والنشر الكامل لمتجر **Kings Lux Store** للبالغين فوق 18 عاماً، مع ربط قاعدة البيانات الدائمة وتأمين لوحة الإدارة على الخادم وقاعدة البيانات.

---

## 1. بيانات الإصدار وقاعدة البيانات
- **الإصدار النهائي المعتمد:** `v2.1.1`
- **معرّف مشروع Firebase:** `majestic-kit-l01dl`
- **معرّف قاعدة بيانات Firestore:** `ai-studio-kingsluxstore-0384467f-9cc5-414b-8202-c764960d967d`
- **مسار تسجيل الإصدار في القاعدة:** `/settings/app_release` (مع رفع رقم النسخة تلقائياً عند كل حفظ)
- **مسار توثيق أمان لوحة الإدارة في القاعدة:** `/settings/admin_security`
- **ملف تطبيق الأندرويد الجاهز:** `public/kings-lux-android-app.zip` (الإصدار `2.1.1` / `versionCode 3`)

---

## 2. ملف التثبيت السريع (`install.sh`)

لتثبيت الاعتماديات والتحقق من الاختبارات وبناء الواجهة على أي خادم Linux/macOS:

```bash
chmod +x install.sh deploy.sh
./install.sh
```

أو يدوياً:
```bash
npm install
cp .env.example .env
npm run lint
npm run build
```

> **ملاحظة أمنية مهمة:** تأكد من ضبط المتغيرات التالية في بيئة التشغيل (أو Settings → Secrets):
> - `GEMINI_API_KEY`: مفتاح Gemini API لتحليل صور المنتجات.
> - `ADMIN_PASSCODE`: رمز دخول لوحة الإدارة على الخادم (يتم التحقق منه عبر `scrypt` ولا يُخزّن أبداً في المتصفح أو المستندات العامة).
> - `ADMIN_SESSION_SECRET`: مفتاح توقيع جلسات الإدارة (اختياري — يتولد عشوائياً تلقائياً عند عدم وجوده).

---

## 3. ملف النشر (`deploy.sh`)

لنشر قواعد الأمان المشددة (`firestore.rules`) وبناء النسخة النهائية ونشرها عبر Firebase:

```bash
./deploy.sh
```

ولتسجيل الدخول وإطلاق خادم Node.js للإنتاج على المنفذ `3000`:

```bash
NODE_ENV=production PORT=3000 npm start
```

---

## 4. تأمين لوحة الإدارة
1. **تحقق مزدوج عبر الخادم و Firebase Auth:** دخول لوحة الإدارة (`/admin`) يتم عبر رمز المرور (`POST /api/admin/login`) أو تسجيل الدخول بحساب Google المعتمد فقط (`saifaiman561@gmail.com` عبر `POST /api/admin/login-google`) مع تحديد معدل المحاولات (`Rate Limiting`) وجلسات موقعة (`HMAC-SHA256`) وكوكيز محمية (`HttpOnly; Secure; SameSite=None; Partitioned`).
2. **حماية مسارات الذكاء الاصطناعي وتصدير المشروع:** جميع نقاط النهاية (`/api/admin/analyze-product-images`, `/api/admin/analyze-product-batch`, `/api/admin/export-project`, `/api/admin/change-password`) تتطلب جلسة أدمن موثقة.
3. **قفل تلقائي:** يتم قفل لوحة الأدمن وإبطال الجلسة فور مغادرة مسار `/admin`.
4. **أمان قاعدة البيانات (`firestore.rules`):**
   - القراءة العامة للمتجر فقط (`settings/store`, `settings/store_cms`, `settings/app_release`, و `products` الظاهرة).
   - الكتابة وتعديل الإعدادات والمنتجات محصورة بالكامل في بريد الأدمن الموثق (`saifaiman561@gmail.com`).
