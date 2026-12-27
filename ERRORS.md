# الأخطاء والإصدارات

## مسار الخطأ
- `ux-layer.js`: بيمسك `error` و`unhandledrejection` وفشل رسم الأقسام، ويعرض رسالة أو كارت "إعادة المحاولة".
- `release.js`: بيسجل آخر 20 خطأ في `localStorage` (`vaultErrorLog`) مع رقم الإصدار.

مفيش telemetry خارجي. لو مستخدم عنده مشكلة: يفتح Console ويكتب `copy(vaultDiagnostics())` ويبعت الناتج، بعد ما يتأكد إنه مفيهوش بيانات خاصة.

## عمل إصدار
1. حدّث الرقم في `release.js` و`package.json`.
2. ضيف قسم بنفس الرقم في `CHANGELOG.md`.
3. `python3 build.py && npm test`
4. ارفع، وحط tag باسم `v<الرقم>` على GitHub.
