# تعريب لعبة Fear & Hunger | Fear & Hunger Arabic Translation

تعريب عربي غير تدميري من صنع المعجبين للعبة **Fear & Hunger**، مع مثبّت رسومي سهل الاستخدام (`FH_Arabic_Patcher.exe`) يفتح مباشرة بدون أي نافذة أوامر (`cmd`) ويدعم النسخ الاحتياطي والاستعادة الكاملة.

> **تنبيه مهم:** يتطلب هذا التعريب امتلاك **نسخة أصلية من لعبة Fear & Hunger (إصدار 1.4.1 / RPG Maker MV 1.6.0)**. يحتوي هذا المستودع على **نسخ مترجمة من ملفات بيانات اللعبة والصور التي تحمل نصوصاً فقط، ولا يحتوي على أي ملفات أو أصول أصلية غير معدّلة**.

[تحميل أحدث إصدار (v1.0.1)](../../releases/latest) · [سجل التغييرات](CHANGELOG.md) · [نص صفحة Nexus](NEXUS.md) · [إشعارات الطرف الثالث](THIRD-PARTY-NOTICES.md)

---

## لقطات من اللعبة | Screenshots

| واجهة المثبّت | شاشة البداية |
| :---: | :---: |
| ![واجهة المثبّت](docs/screenshots/patcher_gui.png) | ![شاشة البداية](docs/screenshots/title_ar.png) |

| الحوارات والخيارات (RTL) | شاشة القتال |
| :---: | :---: |
| ![الحوارات](docs/screenshots/dialogue_ar.png) | ![القتال](docs/screenshots/battle_ar.png) |

| لوحة المفاتيح العربية لإدخال الأسماء | طاولة هيكسن |
| :---: | :---: |
| ![لوحة المفاتيح](docs/screenshots/keyboard_ar.png) | ![طاولة هيكسن](docs/screenshots/hexen_ar.png) |

| إعدادات اللغة من شاشة البداية |
| :---: |
| ![الخيارات](docs/screenshots/options_ar.png) |

---

## العربية

### ما هو هذا التعريب؟
- تعريب عربي كامل للنصوص والقوائم والحوارات والمهارات والعناصر (158 ملف JSON داخل `www\data_ar\`).
- تعريب الصور والخلفيات التي تحمل نصوصاً داخل اللعبة (71 صورة داخل `www\img_ar\`).
- إضافة بلجن `FH_ArabicRTL.js` لدعم اتجاه القراءة من اليمين إلى اليسار (RTL)، وتشكيل الحروف العربية، وإصلاح القوائم.
- لوحة مفاتيح عربية مدمجة عند إدخال الأسماء مع زر **`صفحة`** للتبديل بين العربية والإنجليزية/اللاتينية (مفيد لأوامر `Empty Scroll`).
- إمكانية التبديل بين **العربية** و**English** من **شاشة البداية ← خيارات ← اللغة / Language** (الخيار مقفول أثناء اللعب لحماية الحفظ).
- **تثبيت غير تدميري:** لا يتم تعديل أو حذف مجلدي `www\data\` و`www\img\` الأصليين أبداً.
- خطوط مرفقة: `Noto Naskh Arabic` (افتراضي) و`Amiri` (اختياري) برخصة SIL OFL 1.1.

### استخدام الذكاء الاصطناعي (AI Usage)
أُنجزت هذه الترجمة بمساعدة أدوات الذكاء الاصطناعي، ثم راجعها المؤلف وصحّحها.

### النسخة المدعومة من اللعبة والمتطلبات
- **النسخة المدعومة:** **Fear & Hunger v1.4.1** (محرك RPG Maker MV 1.6.0).
  - يتحقق المثبّت من بصمات SHA-256 لملفي `Game.exe` و`www\data\System.json`، ويقبل **هذه النسخة فقط**. إذا وجد أي إصدار آخر فسيوقف العملية فوراً دون لمس أي ملف.
- **النظام:** **Windows 10** أو **Windows 11** (64-bit).
- **المساحة المطلوبة:** حوالي **150 MB** مساحة فارغة داخل مجلد اللعبة (لملفات التعريب والنسخة الاحتياطية).
- **لا يحتاج اتصالاً بالإنترنت** بعد التحميل.

### ملاحظات التركيب العملي
- واجهة المثبّت (`FH_Arabic_Patcher.exe`) **بالعربية فقط**.
- **لا تشغّل المثبّت عبر Vortex أو Mod Organizer 2 (MO2)** — شغّله مباشرة كبرنامج عادي.
- قد يظهر تحذير **Windows SmartScreen** لأن ملف `FH_Arabic_Patcher.exe` غير موقّع بشهادة رقمية؛ اضغط **More info ← Run anyway** للمتابعة (ويمكنك التحقق من بصمة SHA-256 في صفحة الإصدار).
- **لا تحذف مجلد `FH_Arabic_Backup`** داخل مجلد اللعبة، وإلا فلن تعمل ميزة «إزالة التعريب».

### طريقة التركيب
1. حمّل ملف `FH_Arabic_Patcher.exe` من صفحة [Releases](../../releases/latest).
2. أغلق اللعبة بالكامل إن كانت تعمل.
3. افتح `FH_Arabic_Patcher.exe` (دبل كليك — ستفتح الواجهة مباشرة بدون أي شاشة `cmd`).
4. اضغط **استعراض...** واختر مجلد اللعبة الذي يحتوي على `Game.exe`.
5. تأكد من ظهور رسالة: *«نسخة أصلية نظيفة — جاهزة للتركيب»*.
6. اضغط **تركيب التعريب** ثم **نعم، متابعة**.

> يمكنك أيضاً وضع `FH_Arabic_Patcher.exe` داخل مجلد اللعبة وتشغيله، وسيكتشف المجلد تلقائياً.

### طريقة الإزالة
1. أغلق اللعبة بالكامل.
2. افتح `FH_Arabic_Patcher.exe` واختر نفس مجلد اللعبة.
3. اضغط **إزالة التعريب** ثم **نعم، متابعة**.
4. سيتحقق المثبّت من بصمات الملفات ثم يستعيد `www\js\plugins.js` و`www\fonts\gamefont.css` الأصليين بايت ببايت ويحذف فقط الملفات التي أضافها التعريب.

### أين تُحفظ النسخة الاحتياطية؟
يحفظ المثبّت النسخة الاحتياطية وسجل التثبيت `install_manifest.json` تلقائياً داخل مجلد اللعبة في المسار:
```text
<مجلد اللعبة>\FH_Arabic_Backup\<التاريخ_والوقت>\
```
لا يحتوي ملف السجل على أي مسارات شخصية أو أسماء مستخدمين أو بيانات جهاز.

### عناصر تُركت بدون ترجمة عمداً
- الكلمات والأوامر الإنجليزية المطلوبة داخل **`Empty Scroll`**.
- أسماء شخصيات وضع *Dungeon Nights*: `Schoolboy` / `Schoolgirl` / `Schoolkid`.
- الشعارات الأصلية `GameOver` و`title` و`title2`.
- النصوص المكتوبة باللاتينية المصطنعة داخل بعض الكتب.

### التوافق مع المودات الأخرى
إذا كان لديك مودات أخرى في `www\js\plugins.js`، يحافظ المثبّت عليها كما هي ويضيف فقط سطر `FH_ArabicRTL` في نهاية المصفوفة `$plugins` بدون استبدال أو حذف أي مود آخر.

### الاختبار والبناء من المصدر (للمطورين)
```powershell
python -m venv .venv_build
.\.venv_build\Scripts\python.exe -m pip install -r requirements.txt
.\.venv_build\Scripts\python.exe test_patcher.py
.\.venv_build\Scripts\python.exe build.py
```
المخرج النهائي يكون في `dist\FH_Arabic_Patcher.exe`.

---

## English

### Overview
A fan-made, non-destructive Arabic localization mod for **Fear & Hunger**, bundled with a standalone Windows GUI installer (`FH_Arabic_Patcher.exe`) that launches directly without any console window and supports verified backup and rollback.

> **Important:** You must own an **original copy of Fear & Hunger (v1.4.1 / RPG Maker MV 1.6.0)**. This repository distributes **translated copies of the game's own data files and text-bearing images, with no untouched original assets**.

### Features
- Full Arabic localization for dialogues, menus, maps, skills, items, equipment, and enemies (158 JSON files under `www\data_ar\`).
- 71 localized text-bearing images under `www\img_ar\` (pictures, system assets, parallaxes).
- Custom `FH_ArabicRTL.js` plugin for contextual Arabic shaping, RTL layout, and UI fixes.
- Built-in Arabic Name Input keyboard with a **`صفحة`** toggle to switch to Latin characters and symbols (useful for `Empty Scroll`).
- Runtime language switcher: **Title Screen → Options → Language / اللغة** (locked in-game to protect unsaved progress).
- **Non-destructive:** Original `www\data\` and `www\img\` folders are never modified or deleted.
- Bundled Arabic fonts: **Noto Naskh Arabic** (default) and **Amiri** (optional), under SIL OFL 1.1.

### AI Usage
This translation was produced with AI assistance, then reviewed and corrected by the author.

### Supported Game Version & Requirements
- **Supported Build:** **Fear & Hunger v1.4.1** (RPG Maker MV 1.6.0).
  - The patcher strictly checks the SHA-256 hashes of `Game.exe` and `www\data\System.json` and accepts **this build only**. If any other version is detected, it stops immediately without touching any file.
- **OS:** **Windows 10 / Windows 11** (64-bit).
- **Free Disk Space:** ~**150 MB** free inside the game folder (for localized files and backups).
- **Offline only** — no internet connection required.

### Practical Installation Notes
- The installer UI (`FH_Arabic_Patcher.exe`) is **Arabic-only**.
- **Do not run the installer through Vortex or Mod Organizer 2 (MO2)** — launch it directly as a normal Windows executable.
- **Windows SmartScreen warning:** Because `FH_Arabic_Patcher.exe` is unsigned, Windows may display a SmartScreen prompt. Click **More info → Run anyway** after verifying the SHA-256 hash on the release page.
- **Do not delete the `FH_Arabic_Backup` folder** inside your game directory, or uninstall/rollback will stop working.

### Installation
1. Download `FH_Arabic_Patcher.exe` from the [Releases](../../releases/latest) page.
2. Make sure the game (`Game.exe`) is completely closed.
3. Double-click `FH_Arabic_Patcher.exe` (opens the GUI directly — no `cmd` window).
4. Click **استعراض...** (Browse) and select your Fear & Hunger folder containing `Game.exe`.
5. Confirm the status shows ready to install, then click **تركيب التعريب** (Install Arabic) and confirm.

> You can also place `FH_Arabic_Patcher.exe` inside the game folder and run it for automatic folder detection.

### Uninstallation
1. Close the game completely.
2. Open `FH_Arabic_Patcher.exe` and select the same game folder.
3. Click **إزالة التعريب** (Remove Arabic) and confirm.
4. The patcher verifies modified file hashes, restores original `www\js\plugins.js` and `www\fonts\gamefont.css` byte-for-byte, and removes only the files added by the mod.

### Backup Location
Backups and the privacy-clean `install_manifest.json` are stored locally inside the game folder:
```text
<Game Folder>\FH_Arabic_Backup\<timestamp>\
```

### Intentionally Untranslated Items
- English command words required for **`Empty Scroll`**.
- Dungeon Nights character names: `Schoolboy` / `Schoolgirl` / `Schoolkid`.
- Original logos: `GameOver`, `title`, and `title2`.
- Faux-Latin text inside certain in-game books and letters.

### Compatibility With Other Mods
If you have other mods listed in `www\js\plugins.js`, the installer preserves them untouched and only appends the `FH_ArabicRTL` entry to the end of the `$plugins` array without overwriting or deleting existing entries.

### Testing & Building From Source
```powershell
python -m venv .venv_build
.\.venv_build\Scripts\python.exe -m pip install -r requirements.txt
.\.venv_build\Scripts\python.exe test_patcher.py
.\.venv_build\Scripts\python.exe build.py
```
The final executable is written to `dist\FH_Arabic_Patcher.exe`.

### Credits & License
- Patcher code is released under the **MIT License** — see [LICENSE](LICENSE).
- Third-party game and font notices are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- **Fear & Hunger** is created by **Miro Haverinen**. This project is an unofficial fan translation and is not affiliated with the game developer.
