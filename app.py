"""Single-window dark-themed installer/uninstaller GUI for Fear & Hunger Arabic Mod.

Full-width clean layout (NO side artwork panel inside the window — the girl & wolf
image is used strictly for the executable icon). Arabic default (RTL) with an
English toggle (LTR), two patch actions only: تركيب التعريب and إزالة التعريب.
Zero network calls, zero telemetry.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Optional

from PySide6.QtCore import Qt
from PySide6.QtGui import QFont, QFontDatabase, QIcon
from PySide6.QtWidgets import (
    QApplication,
    QFileDialog,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QPlainTextEdit,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

import core


STRINGS = {
    "ar": {
        "title": "تعريب Fear & Hunger — المثبّت",
        "subtitle": "تثبيت آمن غير تدميري مع نسخة احتياطية وإمكانية استعادة كاملة",
        "folder_label": "مسار مجلد اللعبة",
        "folder_ph": "اختر مجلد اللعبة الذي يحتوي على Game.exe",
        "browse": "استعراض...",
        "status_heading": "الحالة المكتشفة وسجل التفاصيل",
        "install_btn": "تركيب التعريب",
        "remove_btn": "إزالة التعريب",
        "confirm_title": "تأكيد العملية",
        "confirm_install": "سيتم حفظ نسخة احتياطية ثم تطبيق التغييرات التالية داخل مجلد اللعبة فقط:\n\n{summary}\n\nهل تريد المتابعة؟",
        "confirm_remove": "سيتم التحقق من بصمات الملفات المعدّلة ثم استعادة النسخة الأصلية وإزالة سطر FH_ArabicRTL وحذف الملفات المضافة فقط.\n\nهل تريد إزالة التعريب؟",
        "yes": "نعم، متابعة",
        "no": "إلغاء",
        "result_ok": "تمت العملية بنجاح",
        "result_err": "توقفت العملية",
        "state_empty": "اختر مجلد لعبة Fear & Hunger للبدء.",
        "state_invalid": "المجلد غير صالح: لم يتم العثور على Game.exe أو www\\data\\System.json.",
        "state_unsupported": "إصدار غير مدعوم — تم الإيقاف لحماية ملفاتك (لا يوجد خيار تجاوز).",
        "state_parse_error": "خطأ في قراءة ملف مطلوب قبل التعديل.",
        "state_clean": "نسخة أصلية نظيفة — جاهزة للتركيب.",
        "state_already": "التعريب مثبّت بالكامل ومطابق للملفات.",
        "state_partial": "تركيب جزئي مكتشف — سيتم استكمال الناقص فقط دون تكرار.",
        "state_partial_dangling": "تركيب جزئي مكتشف: سطر FH_ArabicRTL موجود في plugins.js لكن ملف FH_ArabicRTL.js غير موجود.",
        "state_modded": "تم رصد مودات أخرى في plugins.js — سيتم الحفاظ عليها وإضافة FH_ArabicRTL فقط.",
        "game_running_warn": "تنبيه: اللعبة (Game.exe) قيد التشغيل حالياً! أغلقها قبل التركيب أو الإزالة.",
        "lbl_exe_hash": "بصمة Game.exe:",
        "lbl_sys_hash": "بصمة System.json:",
        "lbl_supported": "البناء المدعوم:",
        "lbl_changes": "التغييرات المتوقعة:",
        "chg_add_files": "• إضافة/تحديث {n} ملفاً داخل www\\data_ar و www\\img_ar و www\\js\\plugins و www\\fonts",
        "chg_plugins_add": "• إضافة عنصر واحد لـ FH_ArabicRTL في نهاية www\\js\\plugins.js (مع الحفاظ على باقي المودات)",
        "chg_plugins_keep": "• www\\js\\plugins.js يحتوي على FH_ArabicRTL بالفعل (لن يُكرّر)",
        "chg_css_add": "• إلحاق تعريفات الخط العربي فقط داخل www\\fonts\\gamefont.css",
        "chg_css_keep": "• www\\fonts\\gamefont.css يحتوي على الخطوط العربية بالفعل (لن يتغير)",
        "chg_backup": "• إنشاء نسخة احتياطية وسجل install_manifest.json داخل FH_Arabic_Backup\\",
        "chg_none": "• لا توجد تغييرات مطلوبة — التعريب مكتمل.",
        "chg_keep_safe": "• لن يتم لمس www\\data أو www\\img أو الصوت أو الفيديو أو الحفظ أو ملفات NW.js.",
        "backup_found": "نسخة احتياطية متوفرة:",
        "backup_none": "لا توجد نسخة احتياطية مسجّلة داخل هذا المجلد.",
        "log_header": "--- نتيجة آخر عملية ---",
    },
    "en": {
        "title": "Fear & Hunger Arabic Patcher",
        "subtitle": "Non-destructive install with verified backup and full rollback",
        "folder_label": "Game Folder Path",
        "folder_ph": "Select the folder containing Game.exe",
        "browse": "Browse...",
        "status_heading": "Detected State & Log",
        "install_btn": "Install Arabic",
        "remove_btn": "\u200ERemove Arabic (\u202Bإزالة التعريب\u202C)\u200E",
        "confirm_title": "Confirm Action",
        "confirm_install": "A backup will be saved before applying these changes inside the game folder only:\n\n{summary}\n\nProceed?",
        "confirm_remove": "Patched file hashes will be verified before restoring originals, removing any FH_ArabicRTL entry, and deleting only added files.\n\nProceed with removal?",
        "yes": "Yes, proceed",
        "no": "Cancel",
        "result_ok": "Operation Succeeded",
        "result_err": "Operation Stopped",
        "state_empty": "Select your Fear & Hunger folder to begin.",
        "state_invalid": "Invalid folder: Game.exe or www\\data\\System.json was not found.",
        "state_unsupported": "Unsupported build — stopped for safety (no override available).",
        "state_parse_error": "Could not parse a required file before editing.",
        "state_clean": "Clean original install — ready to patch.",
        "state_already": "Arabic translation is already fully installed.",
        "state_partial": "Partial install detected — only missing items will be completed.",
        "state_partial_dangling": "Partial install: FH_ArabicRTL is listed in plugins.js, but FH_ArabicRTL.js is missing.",
        "state_modded": "Other mods detected in plugins.js — they will be preserved untouched.",
        "game_running_warn": "Warning: Game.exe is currently running! Close it before installing or removing.",
        "lbl_exe_hash": "Game.exe SHA-256:",
        "lbl_sys_hash": "System.json SHA-256:",
        "lbl_supported": "Supported Build:",
        "lbl_changes": "Planned Changes:",
        "chg_add_files": "• Add/update {n} files inside www\\data_ar, www\\img_ar, www\\js\\plugins, www\\fonts",
        "chg_plugins_add": "• Append one FH_ArabicRTL entry to www\\js\\plugins.js (preserving existing entries)",
        "chg_plugins_keep": "• www\\js\\plugins.js already contains FH_ArabicRTL (will not duplicate)",
        "chg_css_add": "• Append Arabic @font-face blocks to www\\fonts\\gamefont.css",
        "chg_css_keep": "• www\\fonts\\gamefont.css already contains the Arabic font blocks (unchanged)",
        "chg_backup": "• Save backup & install_manifest.json in FH_Arabic_Backup\\",
        "chg_none": "• No changes needed — translation is complete.",
        "chg_keep_safe": "• www\\data, www\\img, audio, movies, saves, and NW.js binaries are never touched.",
        "backup_found": "Backup manifest found:",
        "backup_none": "No backup manifest recorded in this folder.",
        "log_header": "--- Last Operation Result ---",
    },
}


class PatcherWindow(QWidget):
    def __init__(self):
        super().__init__()
        self._lang = "ar"
        self._report: Optional[core.InspectionReport] = None
        self._last_result: Optional[core.ActionResult] = None

        assets = core.resource_base_dir() / "assets"
        icon_path = assets / "FH-Arabic-icon.ico"
        if icon_path.is_file():
            self.setWindowIcon(QIcon(str(icon_path)))

        self.setFixedSize(720, 520)
        self._apply_theme()
        self._build_ui()
        self._apply_language()
        self._autodetect_local_folder()

    def _apply_theme(self) -> None:
        self.setStyleSheet(
            """
            QWidget {
                background-color: #1c1b19;
                color: #e6dfd5;
                font-size: 13px;
            }
            QLabel#titleLabel {
                font-size: 21px;
                font-weight: 700;
                color: #efe7db;
            }
            QLabel#subtitleLabel {
                font-size: 12px;
                color: #a99f91;
            }
            QLabel#stateBanner {
                padding: 9px 12px;
                border-radius: 6px;
                font-weight: 600;
                font-size: 13px;
                background-color: #272521;
                border: 1px solid #443f38;
                color: #e8dfd3;
            }
            QLineEdit {
                background-color: #141311;
                border: 1px solid #413c35;
                border-radius: 6px;
                padding: 8px 10px;
                color: #ece6dc;
                selection-background-color: #8d684f;
            }
            QLineEdit:focus {
                border-color: #b58c6d;
            }
            QPlainTextEdit {
                background-color: #151412;
                border: 1px solid #38342e;
                border-radius: 6px;
                padding: 10px;
                color: #d6cec2;
                font-size: 12px;
            }
            QPushButton {
                background-color: #2c2925;
                border: 1px solid #4a443c;
                border-radius: 6px;
                padding: 8px 16px;
                color: #efe8de;
                font-weight: 600;
            }
            QPushButton:hover {
                background-color: #39342f;
                border-color: #8d6f57;
            }
            QPushButton:disabled {
                background-color: #201f1d;
                border-color: #2f2c28;
                color: #635d55;
            }
            QPushButton#installBtn {
                background-color: #7c583f;
                border: 1px solid #a87b5b;
                color: #fff8ef;
                padding: 11px 22px;
                font-size: 14px;
            }
            QPushButton#installBtn:hover {
                background-color: #93694c;
            }
            QPushButton#installBtn:disabled {
                background-color: #2b2723;
                border-color: #3a342e;
                color: #686056;
            }
            QPushButton#removeBtn {
                background-color: #442824;
                border: 1px solid #754138;
                color: #f4ded9;
                padding: 11px 22px;
                font-size: 14px;
            }
            QPushButton#removeBtn:hover {
                background-color: #5a332d;
            }
            QPushButton#removeBtn:disabled {
                background-color: #262220;
                border-color: #362f2c;
                color: #635b57;
            }
            """
        )

    def _build_ui(self) -> None:
        cl = QVBoxLayout(self)
        cl.setContentsMargins(26, 22, 26, 22)
        cl.setSpacing(12)

        # Header row (full width: title)
        hdr = QHBoxLayout()
        title_box = QVBoxLayout()
        title_box.setSpacing(2)
        self._title_lbl = QLabel()
        self._title_lbl.setObjectName("titleLabel")
        self._subtitle_lbl = QLabel()
        self._subtitle_lbl.setObjectName("subtitleLabel")
        title_box.addWidget(self._title_lbl)
        title_box.addWidget(self._subtitle_lbl)
        hdr.addLayout(title_box, 1)
        cl.addLayout(hdr)

        # Game folder path + Browse button (full width)
        self._folder_lbl = QLabel()
        cl.addWidget(self._folder_lbl)

        frow = QHBoxLayout()
        frow.setSpacing(10)
        self._folder_edit = QLineEdit()
        self._folder_edit.setReadOnly(True)
        self._browse_btn = QPushButton()
        self._browse_btn.clicked.connect(self._browse_folder)
        frow.addWidget(self._folder_edit, 1)
        frow.addWidget(self._browse_btn)
        cl.addLayout(frow)

        # Detected state banner (full width)
        self._status_heading = QLabel()
        cl.addWidget(self._status_heading)

        self._state_banner = QLabel()
        self._state_banner.setObjectName("stateBanner")
        self._state_banner.setWordWrap(True)
        cl.addWidget(self._state_banner)

        # Log / details box (full width)
        self._details = QPlainTextEdit()
        self._details.setReadOnly(True)
        self._details.setLineWrapMode(QPlainTextEdit.WidgetWidth)
        cl.addWidget(self._details, 1)

        # Two patch actions ONLY (full width)
        brow = QHBoxLayout()
        brow.setSpacing(14)
        self._install_btn = QPushButton()
        self._install_btn.setObjectName("installBtn")
        self._install_btn.clicked.connect(self._on_install)
        self._remove_btn = QPushButton()
        self._remove_btn.setObjectName("removeBtn")
        self._remove_btn.clicked.connect(self._on_remove)
        brow.addWidget(self._install_btn, 1)
        brow.addWidget(self._remove_btn, 1)
        cl.addLayout(brow)

    def _s(self, key: str) -> str:
        return STRINGS[self._lang][key]

    def _apply_language(self) -> None:
        is_ar = self._lang == "ar"
        direction = Qt.RightToLeft if is_ar else Qt.LeftToRight
        self.setLayoutDirection(direction)
        self._details.setLayoutDirection(direction)
        self._folder_edit.setLayoutDirection(Qt.LeftToRight)

        opt = self._details.document().defaultTextOption()
        opt.setTextDirection(direction)
        opt.setAlignment(Qt.AlignRight if is_ar else Qt.AlignLeft)
        self._details.document().setDefaultTextOption(opt)

        self.setWindowTitle(self._s("title"))
        self._title_lbl.setText(self._s("title"))
        self._subtitle_lbl.setText(self._s("subtitle"))
        self._folder_lbl.setText(self._s("folder_label"))
        self._folder_edit.setPlaceholderText(self._s("folder_ph"))
        self._browse_btn.setText(self._s("browse"))
        self._status_heading.setText(self._s("status_heading"))
        self._install_btn.setText(self._s("install_btn"))
        self._remove_btn.setText(self._s("remove_btn"))

        self._render_report()

    def _autodetect_local_folder(self) -> None:
        cwd = Path.cwd()
        if (cwd / "Game.exe").is_file() and (cwd / "www" / "data" / "System.json").is_file():
            self._set_folder(cwd)
        else:
            self._render_report()

    def _browse_folder(self) -> None:
        chosen = QFileDialog.getExistingDirectory(
            self, self._s("folder_label"), self._folder_edit.text() or ""
        )
        if chosen:
            self._last_result = None
            self._set_folder(Path(chosen))

    def _set_folder(self, path: Path) -> None:
        self._folder_edit.setText(str(path))
        self._report = core.inspect_game_dir(path)
        self._render_report()

    def _set_banner_style(self, kind: str) -> None:
        palette = {
            "neutral": ("#272521", "#443f38", "#e8dfd3"),
            "ok": ("#212c22", "#47694a", "#d6ebd7"),
            "warn": ("#30281d", "#7a5e34", "#f2dfc0"),
            "err": ("#35201e", "#87433b", "#f4d6d2"),
        }
        bg, br, fg = palette.get(kind, palette["neutral"])
        self._state_banner.setStyleSheet(
            f"padding: 9px 12px; border-radius: 6px; font-weight: 600; font-size: 13px; "
            f"background-color: {bg}; border: 1px solid {br}; color: {fg};"
        )

    def _build_change_lines(self, rep: core.InspectionReport) -> list[str]:
        lines: list[str] = []
        if rep.game_running_pids:
            lines.append(self._s("game_running_warn"))
            lines.append("")

        if rep.state == "unsupported_build":
            b = core.SUPPORTED_BUILDS[0]
            lines.append(f"{self._s('lbl_exe_hash')} {rep.game_exe_sha256}")
            lines.append(f"{self._s('lbl_sys_hash')} {rep.system_json_sha256}")
            lines.append("")
            lines.append(self._s("lbl_supported"))
            lines.append(f"  Game.exe: {b['game_exe_sha256']}")
            lines.append(f"  www\\data\\System.json: {b['system_json_sha256']}")
            return lines

        if rep.state == "parse_error":
            lines.append(rep.plugins_error)
            return lines

        if rep.state == "invalid_folder":
            if rep.error_detail:
                lines.append(rep.error_detail)
            return lines

        lines.append(f"{self._s('lbl_exe_hash')} {rep.game_exe_sha256[:16]}...  (OK)")
        lines.append(f"{self._s('lbl_sys_hash')} {rep.system_json_sha256[:16]}...  (OK)")
        lines.append("")
        lines.append(self._s("lbl_changes"))
        if rep.state == "already_installed":
            lines.append(self._s("chg_none"))
        else:
            if rep.will_add_count > 0:
                lines.append(self._s("chg_add_files").format(n=rep.will_add_count))
            lines.append(
                self._s("chg_plugins_add") if rep.will_patch_plugins else self._s("chg_plugins_keep")
            )
            lines.append(
                self._s("chg_css_add") if rep.will_patch_css else self._s("chg_css_keep")
            )
            lines.append(self._s("chg_backup"))
            lines.append(self._s("chg_keep_safe"))

        lines.append("")
        if rep.has_backup_manifest:
            lines.append(f"{self._s('backup_found')} {rep.latest_backup_rel}")
        else:
            lines.append(self._s("backup_none"))

        if self._last_result is not None:
            lines.append("")
            lines.append(self._s("log_header"))
            msg = self._last_result.message_ar if self._lang == "ar" else self._last_result.message_en
            lines.append(msg)
            for d in self._last_result.details:
                lines.append(f"  {d}")
        return lines

    def _render_report(self) -> None:
        rep = self._report
        if rep is None:
            self._state_banner.setText(self._s("state_empty"))
            self._set_banner_style("neutral")
            self._details.setPlainText("")
            self._install_btn.setEnabled(False)
            self._remove_btn.setEnabled(False)
            return

        state_map = {
            "invalid_folder": ("state_invalid", "err"),
            "unsupported_build": ("state_unsupported", "err"),
            "parse_error": ("state_parse_error", "err"),
            "clean": ("state_clean", "ok"),
            "already_installed": ("state_already", "ok"),
            "partially_installed": ("state_partial", "warn"),
            "modded_plugins": ("state_modded", "warn"),
        }
        key, kind = state_map.get(rep.state, ("state_invalid", "err"))
        if rep.state == "partially_installed" and rep.dangling_fh_plugin:
            key = "state_partial_dangling"
        if rep.game_running_pids:
            kind = "err"
            banner_text = self._s("game_running_warn")
        else:
            banner_text = self._s(key)

        self._state_banner.setText(banner_text)
        self._set_banner_style(kind)

        self._details.setPlainText("\n".join(self._build_change_lines(rep)))

        can_install = rep.state in ("clean", "partially_installed", "modded_plugins")
        can_remove = rep.has_backup_manifest and rep.build_supported
        self._install_btn.setEnabled(can_install)
        self._remove_btn.setEnabled(can_remove)

    def _confirm(self, body: str) -> bool:
        box = QMessageBox(self)
        box.setWindowTitle(self._s("confirm_title"))
        box.setText(body)
        box.setIcon(QMessageBox.Question)
        box.setLayoutDirection(Qt.RightToLeft if self._lang == "ar" else Qt.LeftToRight)
        yes_btn = box.addButton(self._s("yes"), QMessageBox.AcceptRole)
        box.addButton(self._s("no"), QMessageBox.RejectRole)
        box.exec()
        return box.clickedButton() == yes_btn

    def _show_result(self, res: core.ActionResult) -> None:
        title = self._s("result_ok") if res.ok else self._s("result_err")
        msg = res.message_ar if self._lang == "ar" else res.message_en
        box = QMessageBox(self)
        box.setWindowTitle(title)
        box.setText(msg)
        if res.details:
            box.setDetailedText("\n".join(res.details))
        box.setIcon(QMessageBox.Information if res.ok else QMessageBox.Critical)
        box.setLayoutDirection(Qt.RightToLeft if self._lang == "ar" else Qt.LeftToRight)
        box.exec()

    def _on_install(self) -> None:
        if not self._report or not self._folder_edit.text():
            return
        game_dir = Path(self._folder_edit.text())
        if core.get_running_game_pids(game_dir):
            res = core.install_mod(game_dir)
            self._last_result = res
            self._report = core.inspect_game_dir(game_dir)
            self._render_report()
            self._show_result(res)
            return
        summary = "\n".join(
            line for line in self._build_change_lines(self._report) if line.startswith("•")
        )
        if not self._confirm(self._s("confirm_install").format(summary=summary)):
            return
        res = core.install_mod(game_dir)
        self._last_result = res
        self._report = core.inspect_game_dir(game_dir)
        self._render_report()
        self._show_result(res)

    def _on_remove(self) -> None:
        if not self._folder_edit.text():
            return
        game_dir = Path(self._folder_edit.text())
        if core.get_running_game_pids(game_dir):
            res = core.remove_mod(game_dir)
            self._last_result = res
            self._report = core.inspect_game_dir(game_dir)
            self._render_report()
            self._show_result(res)
            return
        if not self._confirm(self._s("confirm_remove")):
            return
        res = core.remove_mod(game_dir)
        self._last_result = res
        self._report = core.inspect_game_dir(game_dir)
        self._render_report()
        self._show_result(res)


def main() -> int:
    app = QApplication(sys.argv)
    assets = core.resource_base_dir() / "assets"
    font_path = assets / "NotoNaskhArabic-Regular.ttf"
    if font_path.is_file():
        fid = QFontDatabase.addApplicationFont(str(font_path))
        if fid != -1:
            fams = QFontDatabase.applicationFontFamilies(fid)
            if fams:
                app.setFont(QFont(fams[0], 10))
    win = PatcherWindow()
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
