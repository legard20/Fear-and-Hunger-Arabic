# نص جاهز لصفحة Nexus Mods | Nexus Mods Page Copy

> **ملاحظة قبل النشر على Nexus Mods:** فعّل وسم المحتوى للبالغين (**Mature / Adult Content**) بسبب طبيعة لعبة **Fear & Hunger** الأصلية.

---

## Short Description (الوصف القصير)

**English:**
Full non-destructive Arabic localization mod for Fear & Hunger with contextual RTL shaping, Arabic name-input keyboard, runtime AR/EN language toggle, and a standalone one-click Windows installer with verified backup & rollback.

**العربية:**
تعريب عربي كامل وغير تدميري للعبة Fear & Hunger بدعم RTL وتشكيل الحروف، ولوحة مفاتيح عربية لإدخال الأسماء، وتبديل اللغة بين العربية والإنجليزية، مع مثبّت رسومي مستقل بنسخة احتياطية وإزالة آمنة.

---

## Long Description (الوصف الطويل — BBCode / Markdown ready)

### تعريب لعبة Fear & Hunger — الإصدار 1.0.0

تعريب عربي متكامل من صنع المعجبين للعبة **Fear & Hunger**، مبني بطريقة **غير تدميرية بالكامل** (لا يعدّل ملفات `www\data` أو `www\img` الأصلية ولا يعيد توزيع أي ملفات من اللعبة).

**أبرز المميزات:**
- ترجمة شاملة للقصة، الحوارات، الخيارات، المهارات، العناصر، المعدات، الأعداء، والقوائم (158 ملف JSON داخل `www\data_ar\`).
- تعريب 71 صورة وواجهة داخل اللعبة (`www\img_ar\`).
- بلجن مخصص `FH_ArabicRTL.js` لدعم الكتابة من اليمين إلى اليسار (RTL)، وتشكيل الحروف العربية، وإصلاح القوائم والنوافذ.
- لوحة مفاتيح عربية عند إدخال الأسماء مع زر **`صفحة`** للتحويل السريع للأحرف اللاتينية (مفيد لأوامر `Empty Scroll`).
- مبدّل لغة مدمج في **شاشة البداية ← خيارات ← اللغة / Language** للتبديل بين `العربية` و`English` (مقفول أثناء اللعب لحماية الحفظ).
- مثبّت رسومي مستقل `FH_Arabic_Patcher.exe` يفتح مباشرة بدون شاشة `cmd`، مع:
  - فحص بصمة نسخة اللعبة (SHA-256) قبل أي تعديل.
  - نسخة احتياطية تلقائية في `FH_Arabic_Backup\`.
  - الحفاظ على المودات الأخرى داخل `plugins.js`.
  - إزالة كاملة تستعيد الملفات الأصلية بايت ببايت.

**عناصر تُركت بدون ترجمة عمداً:**
- أوامر **`Empty Scroll`** الإنجليزية.
- أسماء وضع *Dungeon Nights*: `Schoolboy` / `Schoolgirl` / `Schoolkid`.
- الشعارات الأصلية `GameOver` و`title` و`title2`.
- النصوص المكتوبة باللاتينية المصطنعة داخل بعض الكتب.

---

### Fear & Hunger Arabic Translation — v1.0.0

A complete, **non-destructive** fan-made Arabic localization mod for **Fear & Hunger**. Original `www\data` and `www\img` files are never touched, and no original game assets are redistributed.

**Key Features:**
- Complete Arabic localization of story, dialogues, choices, skills, items, equipment, enemies, and menus (158 JSON files under `www\data_ar\`).
- 71 localized in-game images (`www\img_ar\`).
- Custom `FH_ArabicRTL.js` plugin for contextual Arabic shaping, RTL layout, and UI fixes.
- Built-in Arabic Name Input keyboard with a **`صفحة`** button to toggle Latin letters/symbols (useful for `Empty Scroll` commands).
- Runtime language toggle under **Title Screen → Options → Language / اللغة** (`العربية` / `English`, locked in-game to protect unsaved progress).
- Standalone GUI installer `FH_Arabic_Patcher.exe` (no console window):
  - Strict SHA-256 verification before patching.
  - Automatic backup inside `FH_Arabic_Backup\`.
  - Preserves existing mods in `plugins.js`.
  - Hash-verified byte-for-byte uninstall.

---

## Requirements (المتطلبات)
- An original copy of **Fear & Hunger** (PC / Windows).
- **Windows 10** or **Windows 11** (64-bit).
- No internet connection required, no extra dependencies required.

---

## Installation (طريقة التركيب)
1. Download `FH_Arabic_Patcher.exe` from the Files tab (or GitHub Releases).
2. Close **Fear & Hunger** completely if it is running.
3. Run `FH_Arabic_Patcher.exe`.
4. Click **استعراض...** (Browse) and select your Fear & Hunger folder containing `Game.exe`.
5. Click **تركيب التعريب** (Install Arabic) and confirm.

**Uninstallation:**
1. Close the game completely.
2. Open `FH_Arabic_Patcher.exe` and select the game folder.
3. Click **إزالة التعريب** (Remove Arabic) and confirm. All original modified files are restored byte-for-byte from `FH_Arabic_Backup\`.

---

## Credits (الكريدت)
- **Arabic Translation, RTL Plugin (`FH_ArabicRTL.js`) & Patcher (`FH_Arabic_Patcher`):** legard20
- **Original Game:** Fear & Hunger by Miro Haverinen
- **Fonts:**
  - `Noto Naskh Arabic` — Google / Noto Project (SIL Open Font License 1.1)
  - `Amiri` — Khaled Hosny (SIL Open Font License 1.1)
- **Disclaimer:** Unofficial fan-made localization mod. Contains no copyrighted original game files.

---

## Suggested Nexus Tags (الـ Tags المطلوبة)
- `Arabic`
- `Translation`
- `Localization`
- `Language`
- `RTL`
- `UI`
- `Fonts`
- `Installer`
- `Non-Destructive`
- `Mod Compatibility`
- `Mature` / `Adult` *(required content flag due to Fear & Hunger's original content)*

---

## Source & Releases
- GitHub Repository: `https://github.com/legard20/Fear-and-Hunger-Arabic`
- Latest Release: `https://github.com/legard20/Fear-and-Hunger-Arabic/releases/tag/v1.0.0`
