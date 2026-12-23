# Changelog

All notable changes to **Fear & Hunger Arabic Translation & Patcher** are documented in this file.

## [v1.0.1] - 2026-12-23

### العربية
- تنظيف بلجن `FH_ArabicRTL.js` من بقايا التطوير:
  - ضبط `TestMode` على `false` افتراضياً.
  - حذف مشهد الاختبار `F8` وكود التقاط الصور التلقائي (`auto-capture`) وكتابة `debug.log` و`capture_log.json`.
  - تحديث وصف الهيدر وحذف `v0.1 Proof-of-concept`.
- تصحيح رقم النسخة المدعومة في المثبّت (`core.py`) والتوثيق من `1.2.1` إلى **`1.4.1`** (مطابق للنسخة الفعلية التي تم الاختبار عليها).
- إعادة بناء `FH_Arabic_Patcher.exe` **بدون UPX** لتفادي أي إنذارات كاذبة من برامج الحماية (خصوصاً قبل النشر على Nexus Mods).
- فصل ملاحظات الطرف الثالث عن ملف `LICENSE` (الذي أصبح نص MIT صافياً) ونقلها إلى `THIRD-PARTY-NOTICES.md`.
- إضافة `test_patcher.py` لاختبار التركيب والإزالة والتحقق من البصمات وحفظ المودات الأخرى على مجلد لعبة وهمي.
- تحديث `README.md` و`NEXUS.md` بإفصاح **AI Usage**، وتصحيح وصف ملفات التعريب، وإضافة ملاحظات التركيب العملي (SmartScreen، Vortex/MO2، المساحة المطلوبة، `FH_Arabic_Backup`)، واستكمال النسخة الإنجليزية.

### English
- Cleaned development leftovers from `FH_ArabicRTL.js`:
  - Changed `TestMode` default to `false`.
  - Removed the `F8` test scene, `auto-capture` screenshot code, `debug.log`, and `capture_log.json` writers.
  - Updated header metadata and removed `v0.1 Proof-of-concept`.
- Fixed the supported game build label in `core.py` and docs from `1.2.1` to **`1.4.1`** (matching the actually tested build).
- Rebuilt `FH_Arabic_Patcher.exe` **without UPX** to minimize antivirus false positives (especially for Nexus Mods distribution).
- Kept `LICENSE` as pure MIT license text and moved third-party notices to `THIRD-PARTY-NOTICES.md`.
- Added `test_patcher.py` to test install, idempotency, mod/CRLF preservation, guards, and byte-identical rollback using a synthetic fake game folder.
- Updated `README.md` and `NEXUS.md` with an **AI Usage** disclosure, accurate asset wording, practical install notes (SmartScreen, Vortex/MO2, disk space, `FH_Arabic_Backup`), and full English README parity.

## [v1.0.0] - 2026-12-23

### العربية
- أول إصدار رسمي للتعريب العربي الكامل غير التدميري للعبة **Fear & Hunger** (لا يلمس ملفات `www/data` أو `www/img` الأصلية).
- ترجمة شاملة للحوارات، الخرائط، المهارات، العناصر، الدروع، الأسلحة، الأعداء، الأحداث المشتركة، والقوائم (158 ملف JSON في `www/data_ar/`).
- تعريب 71 صورة وخلفية تحمل نصوصاً داخل اللعبة (`www/img_ar/`).
- بلجن `FH_ArabicRTL.js` لدعم RTL وتشكيل الحروف، ولوحة مفاتيح عربية لإدخال الأسماء (مع زر **`صفحة`** لأوامر `Empty Scroll`)، ومبدّل لغة (**العربية / English**) من شاشة البداية.
- مثبّت رسومي مستقل `FH_Arabic_Patcher.exe` بواجهة عربية فقط بدون نافذة `cmd`، مع نسخة احتياطية وسجل `install_manifest.json` داخل `FH_Arabic_Backup\`.

### English
- Initial release of the non-destructive Arabic localization mod for **Fear & Hunger** (original `www/data` and `www/img` remain untouched).
- Full Arabic localization covering dialogues, maps, skills, items, armors, weapons, enemies, common events, and menus (158 JSON files under `www/data_ar/`).
- 71 localized text-bearing images under `www/img_ar/`.
- `FH_ArabicRTL.js` plugin for contextual Arabic shaping, RTL layout, Arabic Name Input keyboard (with **`صفحة`** toggle for `Empty Scroll`), and runtime Arabic/English switcher from the title screen.
- Standalone windowed GUI installer `FH_Arabic_Patcher.exe` (Arabic-only UI, no console window) with verified backup & rollback inside `FH_Arabic_Backup\`.
