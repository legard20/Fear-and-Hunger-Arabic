# Changelog

All notable changes to **Fear & Hunger Arabic Translation & Patcher** are documented in this file.

## [v1.0.0] - 2026-12-23

### العربية
- أول إصدار رسمي للتعريب العربي الكامل غير التدميري للعبة **Fear & Hunger** (لا يلمس ملفات `www/data` أو `www/img` الأصلية).
- ترجمة شاملة للحوارات، الخرائط، المهارات، العناصر، الدروع، الأسلحة، الأعداء، الأحداث المشتركة، والقوائم (158 ملف JSON في `www/data_ar/`).
- تعريب الصور والخلفيات واللوحات داخل اللعبة (71 صورة في `www/img_ar/`).
- إضافة بلجن `FH_ArabicRTL.js` لدعم:
  - الكتابة من اليمين إلى اليسار (RTL) وتشكيل الحروف العربية السياقي وإصلاح تنسيق القوائم والنوافذ.
  - لوحة مفاتيح عربية مدمجة لإدخال الأسماء مع زر **`صفحة`** للتبديل إلى الحروف اللاتينية (مفيد لأوامر `Empty Scroll`).
  - خيار تبديل اللغة (**العربية / English**) من شاشة البداية ← الخيارات ← اللغة (مقفول أثناء اللعب لحماية الحفظ).
- إرفاق خطي **Noto Naskh Arabic** (افتراضي) و**Amiri** (اختياري) برخصة SIL Open Font License 1.1.
- مثبّت رسومي مستقل `FH_Arabic_Patcher.exe` بواجهة عربية فقط وبدون نافذة `cmd`:
  - التحقق الصارم من بصمات SHA-256 لملفي `Game.exe` و`www/data/System.json` قبل التعديل.
  - إنشاء نسخة احتياطية وسجل `install_manifest.json` داخل `FH_Arabic_Backup\`.
  - دعم التركيب غير التدميري مع الحفاظ على المودات الأخرى في `plugins.js` واستكمال التركيب الجزئي بدون تكرار.
  - منع التركيب أو الإزالة أثناء تشغيل `Game.exe`.
  - إزالة آمنة تستعيد الملفات الأصلية مطابقة بايت ببايت بعد التحقق من البصمات.
  - بناء خفيف (~30.9 MB) باستخدام `PySide6-Essentials` وتقليم إضافات Qt6 غير المستخدمة مع `UPX 5.3.1`.

### English
- Initial release of the non-destructive Arabic localization mod for **Fear & Hunger** (original `www/data` and `www/img` remain untouched).
- Full Arabic localization covering dialogues, maps, skills, items, armors, weapons, enemies, common events, and menus (158 JSON files under `www/data_ar/`).
- Localized in-game graphics, pictures, system images, and parallaxes (71 images under `www/img_ar/`).
- Custom `FH_ArabicRTL.js` plugin providing:
  - Contextual Arabic shaping, full RTL layout, and UI alignment fixes.
  - Built-in Arabic Name Input keyboard with a **`صفحة`** toggle to switch to Latin letters and symbols (handy for `Empty Scroll` commands).
  - Runtime **Arabic / English** language switcher under Title Screen → Options → Language (locked in-game to protect unsaved progress).
- Bundled **Noto Naskh Arabic** (default) and **Amiri** (optional) fonts under the SIL Open Font License 1.1.
- Standalone windowed GUI installer `FH_Arabic_Patcher.exe` (Arabic-only UI, zero console/cmd window):
  - Strict SHA-256 build verification of `Game.exe` and `www/data/System.json`.
  - Automatic verified backup and privacy-clean `install_manifest.json` stored in `FH_Arabic_Backup\`.
  - Non-destructive `plugins.js` patching (preserves existing third-party mods and completes partial installs without duplicates).
  - Running-game guard blocking install/remove while `Game.exe` is active.
  - Hash-verified byte-for-byte rollback on uninstall.
  - Minimized single-file build (~30.9 MB) using `PySide6-Essentials`, pruned Qt6 plugins, and `UPX 5.3.1`.
