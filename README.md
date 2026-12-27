# Vault (FinVisa)

تطبيق PWA لمتابعة الميزانية والفيزا والشهادات والصناديق والمحافظ والمديونيات. HTML/CSS/JS من غير framework، وبيزامن مع Firebase.

## التشغيل محليًا
    python3 -m http.server 8080
وافتح `http://localhost:8080` (لازم `localhost` متضاف في Firebase Auth → Authorized domains).

## إعداد Firebase (لو هتستخدم مشروع جديد)
1. أنشئ Web app وفعّل Authentication (Google) وRealtime Database.
2. بدّل كائن `firebaseConfig` في `app-main.js`.
3. انشر القواعد الموجودة في `database.rules.json`.
4. ضيف دومين النشر في Authorized domains.

التطبيق static ومابيقراش `.env`؛ `.env.example` مرجع لأسماء القيم بس. مفتاح Firebase للويب معرّف عام مش سر، والحماية من القواعد. ما تحطش service account أو أي مفتاح خاص في الريبو. يُفضّل تقييد المفتاح بالدومين من Google Cloud Console.

## قبل أي رفع
    python3 build.py     # يحدّث نسخ الملفات والكاش
    npm test             # فحوصات سريعة
    npm run lint         # بعد npm install
    npm run typecheck    # يفشل لو ظهرت أخطاء أنواع جديدة

وحدّث `CHANGELOG.md`. النشر: ارفع الملفات على GitHub Pages.

## الأخطاء
`ux-layer.js` بيمسك `error` و`unhandledrejection` وفشل رسم الأقسام ويعرض رسالة للمستخدم. مفيش telemetry خارجي: الأخطاء بتظهر في Console بس.

## البيانات
راجع [SCHEMA.md](SCHEMA.md).

## الملفات المصدرية
`app-main.js` و`index.html` **ناتج بناء**: عدّل في `src/app/` و`src/html/` وبعدين `python3 build.py`.
الأجزاء شرائح من نفس السكريبت (scope واحد، والترتيب بالأرقام)، مش ES modules.

