# نص جاهز لصفحة Nexus Mods | Nexus Mods Page Copy

> **تذكير مهم قبل النشر على Nexus Mods:**
> 1. ارفع ملف `FH_Arabic_Patcher.exe` في تاب **Files** على Nexus (وليس كمجرد رابط خارجي).
> 2. حدّد في صفحة المود أن المود **يتطلب اللعبة الأصلية (Requirements: Fear & Hunger v1.4.1)**.
> 3. فعّل **وسم المحتوى للبالغين (Mature / Adult Content)** بسبب طبيعة لعبة **Fear & Hunger** الأصلية.
> 4. **حدّد وسم الذكاء الاصطناعي (AI tag)** في إعدادات رفع المود على Nexus بما يطابق قسم AI Usage أدناه.

---

## Short Description (الوصف القصير)

**English:**
Full non-destructive Arabic localization mod for Fear & Hunger v1.4.1 with contextual RTL shaping, Arabic name-input keyboard, runtime AR/EN language toggle, and a standalone one-click Windows installer with verified backup & rollback.

**العربية:**
تعريب عربي كامل وغير تدميري للعبة Fear & Hunger v1.4.1 بدعم RTL وتشكيل الحروف، ولوحة مفاتيح عربية لإدخال الأسماء، وتبديل اللغة بين العربية والإنجليزية، مع مثبّت رسومي مستقل بنسخة احتياطية وإزالة آمنة.

---

## Long Description (الوصف الطويل — BBCode / Markdown ready)

### تعريب لعبة Fear & Hunger — الإصدار 1.0.1

تعريب عربي متكامل من صنع المعجبين للعبة **Fear & Hunger v1.4.1**، مبني بطريقة **غير تدميرية بالكامل** (لا يعدّل ملفات `www\data` أو `www\img` الأصلية). يحتوي هذا التعريب على نسخ مترجمة من ملفات بيانات اللعبة والصور التي تحمل نصوصاً فقط، ولا يضم أي ملفات أو أصول أصلية غير معدّلة.

**أبرز المميزات:**
- ترجمة شاملة للقصة، الحوارات، الخيارات، المهارات، العناصر، المعدات، الأعداء، والقوائم (158 ملف JSON داخل `www\data_ar\`).
- تعريب 71 صورة وواجهة تحمل نصوصاً داخل اللعبة (`www\img_ar\`).
- بلجن مخصص `FH_ArabicRTL.js` لدعم الكتابة من اليمين إلى اليسار (RTL)، وتشكيل الحروف العربية، وإصلاح القوائم والنوافذ.
- لوحة مفاتيح عربية عند إدخال الأسماء مع زر **`صفحة`** للتحويل السريع للأحرف اللاتينية (مفيد لأوامر `Empty Scroll`).
- مبدّل لغة مدمج في **شاشة البداية ← خيارات ← اللغة / Language** للتبديل بين `العربية` و`English` (مقفول أثناء اللعب لحماية الحفظ).
- مثبّت رسومي مستقل `FH_Arabic_Patcher.exe` (واجهة عربية فقط، بدون شاشة `cmd`) مع:
  - فحص صارم لبصمة نسخة اللعبة (SHA-256) — يقبل **Fear & Hunger v1.4.1** فقط ويتوقف بأمان إذا وجد أي نسخة أخرى.
  - نسخة احتياطية تلقائية في `FH_Arabic_Backup\`.
  - الحفاظ على المودات الأخرى داخل `plugins.js`.
  - إزالة كاملة تستعيد الملفات الأصلية بايت ببايت.

**استخدام الذكاء الاصطناعي (AI Usage):**
أُنجزت هذه الترجمة بمساعدة أدوات الذكاء الاصطناعي، ثم راجعها المؤلف وصحّحها.

**عناصر تُركت بدون ترجمة عمداً:**
- أوامر **`Empty Scroll`** الإنجليزية.
- أسماء وضع *Dungeon Nights*: `Schoolboy` / `Schoolgirl` / `Schoolkid`.
- الشعارات الأصلية `GameOver` و`title` و`title2`.
- النصوص المكتوبة باللاتينية المصطنعة داخل بعض الكتب.

---

### Fear & Hunger Arabic Translation — v1.0.1

A complete, **non-destructive** fan-made Arabic localization mod for **Fear & Hunger v1.4.1**. Original `www\data` and `www\img` files are never touched. This mod distributes translated copies of the game's own data files and text-bearing images, with no untouched original assets.

**Key Features:**
- Complete Arabic localization of story, dialogues, choices, skills, items, equipment, enemies, and menus (158 JSON files under `www\data_ar\`).
- 71 localized text-bearing in-game images (`www\img_ar\`).
- Custom `FH_ArabicRTL.js` plugin for contextual Arabic shaping, RTL layout, and UI fixes.
- Built-in Arabic Name Input keyboard with a **`صفحة`** button to toggle Latin letters/symbols (useful for `Empty Scroll` commands).
- Runtime language toggle under **Title Screen → Options → Language / اللغة** (`العربية` / `English`, locked in-game to protect unsaved progress).
- Standalone GUI installer `FH_Arabic_Patcher.exe` (Arabic-only UI, no console window):
  - Strict SHA-256 verification before patching — accepts **Fear & Hunger v1.4.1** only and stops safely on any other build.
  - Automatic backup inside `FH_Arabic_Backup\`.
  - Preserves existing mods in `plugins.js`.
  - Hash-verified byte-for-byte uninstall.

**AI Usage:**
This translation was produced with AI assistance, then reviewed and corrected by the author.

**Intentionally Untranslated Items:**
- English command words required for **`Empty Scroll`**.
- Dungeon Nights character names: `Schoolboy` / `Schoolgirl` / `Schoolkid`.
- Original logos: `GameOver`, `title`, and `title2`.
- Faux-Latin books and letters.

---

## Requirements (المتطلبات)
- **Original Game Required:** **Fear & Hunger v1.4.1** (PC / Windows, RPG Maker MV 1.6.0).
- **Windows 10** or **Windows 11** (64-bit).
- ~**150 MB** free space inside the game folder.
- No internet connection required, no extra dependencies required.

---

## Installation (طريقة التركيب)
1. Download `FH_Arabic_Patcher.exe` from the **Files** tab on Nexus Mods.
2. Close **Fear & Hunger** completely if it is running.
3. Run `FH_Arabic_Patcher.exe` directly (**do not launch it through Vortex or MO2**).
   - *Note:* The installer UI is Arabic-only. Because the executable is unsigned, Windows SmartScreen may show a warning — click **More info → Run anyway** after checking the SHA-256 hash.
4. Click **استعراض...** (Browse) and select your Fear & Hunger folder containing `Game.exe`.
5. Click **تركيب التعريب** (Install Arabic) and confirm.
6. **Do not delete the `FH_Arabic_Backup` folder**, or uninstall will not work.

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
- **Disclaimer:** Unofficial fan-made localization mod. Contains translated copies of the game's own data files and text-bearing images, no untouched original assets.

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
- `AI-Assisted` / **Nexus AI Tag** *(required — set according to Nexus Mods AI disclosure policy)*
- `Mature` / `Adult` *(required content flag due to Fear & Hunger's original content)*

---

## Source & Releases
- GitHub Repository: `https://github.com/legard20/Fear-and-Hunger-Arabic`
- Latest Release: `https://github.com/legard20/Fear-and-Hunger-Arabic/releases/tag/v1.0.1`
