# شكل البيانات

## Realtime Database (لكل مستخدم تحت `/<uid>`)
| المسار | المحتوى |
|---|---|
| `invest` | الفيزا والشهادات والصناديق والمديونيات (مفاتيح الشهور `YYYY-MM`) |
| `budget` | `years`, `expCats`, `incCats` |
| `_snapshots/<key>` | `t`, `label`, `invest`, `budget`, `bCount` |
| `_images` | صور الكروت مشفّرة: `t`, `salt`, `iv`, `data` |
| `_snapIndex/<key>` | `t`, `label`, `bCount`, `hasBudget` |

المفاتيح `d_*` نسخ يومية (آخر 14)، و`p_*` قبل الاستيراد/الاسترجاع (آخر 10).

## ملف النسخة الاحتياطية
`{ app: "mataa-backup", version: 2, exportedAt, data: { state, wallets, reminders, baseData, budget } }`

التحقق من ملف: `node tools/verify-backup.js <file.json>`

## Migrations
مفيش سكربتات migration. أي تغيير في الشكل لازم يزوّد `BACKUP_VERSION` ويفضل يقرا النسخ القديمة.

## القواعد
كل مستخدم يقرا ويكتب بياناته بس، والمسارات المسموحة: invest وbudget و_snapshots و_snapIndex مع تحقق أساسي من الشكل. أي مسار جديد لازم يتضاف للقواعد. مفيش `.indexOn` لأن التطبيق مابيعملش queries.
