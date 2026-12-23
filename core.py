"""Core non-destructive installer/uninstaller logic for Fear & Hunger Arabic Mod.

No network access, no telemetry, no writes outside the selected game folder,
and no user/machine identifiers or absolute paths in any generated manifest.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sys
import zipfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

MOD_VERSION = "1.0"
BACKUP_ROOT_NAME = "FH_Arabic_Backup"
MANIFEST_NAME = "install_manifest.json"
PLUGIN_NAME = "FH_ArabicRTL"

# Supported original build verification hashes (strict uppercase SHA-256)
SUPPORTED_BUILDS = [
    {
        "label_ar": "النسخة المدعومة (Fear & Hunger 1.4.1 / RPG Maker MV 1.6.0)",
        "label_en": "Supported build (Fear & Hunger 1.4.1 / RPG Maker MV 1.6.0)",
        "game_exe_sha256": "487BD28F3D0B43ED9827BA519D6D113C4F31059BD62B4492DA586C7BC82A9474",
        "system_json_sha256": "1DC56B7B5316EF3B66C493560214BE917414B4D14B1AD8EE74CB4FE0B054FD8A",
    }
]

VANILLA_PLUGINS_JS_SHA256 = "08393B363559E1B8CE32E634C8A02E5978F3FA7901F48848B2BD86F446DA1905"
VANILLA_PLUGIN_COUNT = 57

# Exact FH_ArabicRTL plugin entry appended to var $plugins = [ ... ];
FH_PLUGIN_ENTRY = {
    "name": "FH_ArabicRTL",
    "status": True,
    "description": "v1.0 Arabic RTL, Contextual Shaping, Arabic Name Input & AR/EN Switcher for Fear & Hunger",
    "parameters": {
        "FontChoice": "Noto",
        "TestMode": "false",
        "ForceRTL": "true",
        "LineHeightBoost": "6",
    },
}

# Exact Arabic @font-face blocks appended to www/fonts/gamefont.css when missing
CSS_NOTO_BLOCK = (
    "/* Primary Arabic font: Noto Naskh Arabic Regular (Static TTF) */\n"
    "@font-face {\n"
    "    font-family: GameFont;\n"
    "    src: url(\"NotoNaskhArabic-Regular.ttf\");\n"
    "    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F;\n"
    "}\n"
)

CSS_AMIRI_BLOCK = (
    "/* Alternative Arabic font kept for optional comparison: Amiri Regular (Static TTF) */\n"
    "@font-face {\n"
    "    font-family: GameFontAmiri;\n"
    "    src: url(\"Eczar-Regular.ttf\");\n"
    "}\n"
    "\n"
    "@font-face {\n"
    "    font-family: GameFontAmiri;\n"
    "    src: url(\"Amiri-Regular.ttf\");\n"
    "    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F;\n"
    "}\n"
)

REL_GAME_EXE = "Game.exe"
REL_SYSTEM_JSON = "www/data/System.json"
REL_PLUGINS_JS = "www/js/plugins.js"
REL_GAMEFONT_CSS = "www/fonts/gamefont.css"


def resource_base_dir() -> Path:
    """Return directory containing bundled assets (PyInstaller _MEIPASS or script dir)."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


def payload_zip_path() -> Path:
    return resource_base_dir() / "assets" / "payload.zip"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().upper()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest().upper()


def _detect_encoding_and_eol(raw: bytes) -> Tuple[str, bytes, str]:
    """Return (encoding_name, bom_bytes, eol_str)."""
    if raw.startswith(b"\xef\xbb\xbf"):
        enc, bom = "utf-8", b"\xef\xbb\xbf"
    elif raw.startswith(b"\xff\xfe"):
        enc, bom = "utf-16-le", b"\xff\xfe"
    elif raw.startswith(b"\xfe\xff"):
        enc, bom = "utf-16-be", b"\xfe\xff"
    else:
        bom = b""
        try:
            raw.decode("utf-8")
            enc = "utf-8"
        except UnicodeDecodeError:
            enc = "cp1252"

    text = raw[len(bom):].decode(enc)
    eol = "\r\n" if "\r\n" in text else "\n"
    return enc, bom, eol


def _find_plugins_array_bounds(text: str) -> Tuple[int, int]:
    """Find (open_bracket_index, close_bracket_index) of `var $plugins = [ ... ];`.

    Properly skips JS comments and JSON string literals. Raises ValueError if not found.
    """
    m = re.search(r"\bvar\s+\$plugins\s*=\s*", text)
    if not m:
        raise ValueError("Could not locate `var $plugins = [...]` in www\\js\\plugins.js.")

    i = m.end()
    n = len(text)
    # Skip whitespace and comments before '['
    while i < n:
        ch = text[i]
        if ch.isspace():
            i += 1
        elif text.startswith("//", i):
            nl = text.find("\n", i)
            i = n if nl == -1 else nl + 1
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            if end == -1:
                raise ValueError("Unterminated block comment in www\\js\\plugins.js.")
            i = end + 2
        else:
            break

    if i >= n or text[i] != "[":
        raise ValueError("Expected `[` after `var $plugins =` in www\\js\\plugins.js.")

    open_idx = i
    depth = 0
    in_str = False
    esc = False
    while i < n:
        ch = text[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            i += 1
            continue
        if text.startswith("//", i):
            nl = text.find("\n", i)
            i = n if nl == -1 else nl + 1
            continue
        if text.startswith("/*", i):
            end = text.find("*/", i + 2)
            if end == -1:
                raise ValueError("Unterminated block comment in www\\js\\plugins.js.")
            i = end + 2
            continue
        if ch == '"':
            in_str = True
            i += 1
            continue
        if ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return open_idx, i
        i += 1

    raise ValueError("Unclosed `$plugins` array in www\\js\\plugins.js.")


def parse_plugins_js(raw: bytes) -> Tuple[List[dict], str, bytes, str, str, int, int]:
    """Parse plugins.js strictly and return metadata + parsed array."""
    enc, bom, eol = _detect_encoding_and_eol(raw)
    text = raw[len(bom):].decode(enc)
    try:
        open_idx, close_idx = _find_plugins_array_bounds(text)
    except ValueError as e:
        raise ValueError(f"www\\js\\plugins.js: {e}") from e

    arr_text = text[open_idx:close_idx + 1]
    try:
        parsed = json.loads(arr_text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"www\\js\\plugins.js: failed to parse `$plugins` array as JSON "
            f"(line {e.lineno}, col {e.colno}): {e.msg}"
        ) from e

    if not isinstance(parsed, list):
        raise ValueError("www\\js\\plugins.js: `$plugins` is not a JSON array.")

    return parsed, enc, bom, eol, text, open_idx, close_idx


def patch_plugins_js_bytes(raw: bytes) -> Tuple[bytes, bool]:
    """Append FH_ArabicRTL entry if absent, preserving original bytes/encoding/EOL.

    Returns (new_bytes, changed_bool).
    """
    parsed, enc, bom, eol, text, open_idx, close_idx = parse_plugins_js(raw)

    for entry in parsed:
        if isinstance(entry, dict) and entry.get("name") == PLUGIN_NAME:
            return raw, False

    entry_json = json.dumps(FH_PLUGIN_ENTRY, ensure_ascii=False, separators=(",", ":"))

    # Find last non-whitespace char before closing ']'
    prev = close_idx - 1
    while prev > open_idx and text[prev].isspace():
        prev -= 1

    if prev == open_idx:
        # Empty array
        updated_text = text[:open_idx + 1] + eol + entry_json + eol + text[close_idx:]
    else:
        # Insert directly after the last element (preserving all preceding bytes verbatim)
        sep = "" if text[prev] == "," else ","
        trailing_ws = text[prev + 1:close_idx]
        # Keep newline before ']' cleanly without duplicating blank lines
        before_close_eol = eol if "\n" not in trailing_ws else trailing_ws
        updated_text = (
            text[:prev + 1]
            + sep
            + eol
            + entry_json
            + before_close_eol
            + text[close_idx:]
        )

    # Strict re-parse verification before returning
    new_raw = bom + updated_text.encode(enc)
    reparsed, *_ = parse_plugins_js(new_raw)
    matches = [e for e in reparsed if isinstance(e, dict) and e.get("name") == PLUGIN_NAME]
    if len(matches) != 1 or len(reparsed) != len(parsed) + 1:
        raise ValueError("www\\js\\plugins.js: post-patch verification failed.")

    return new_raw, True


def _find_top_level_element_spans(text: str, open_idx: int, close_idx: int) -> List[Tuple[int, int]]:
    """Return (start, end) character spans for each top-level element inside [open_idx, close_idx]."""
    spans: List[Tuple[int, int]] = []
    i = open_idx + 1
    n = close_idx
    while i < n:
        # Skip whitespace, commas, and comments between elements
        while i < n:
            ch = text[i]
            if ch.isspace() or ch == ",":
                i += 1
            elif text.startswith("//", i):
                nl = text.find("\n", i)
                i = n if nl == -1 else nl + 1
            elif text.startswith("/*", i):
                end = text.find("*/", i + 2)
                if end == -1:
                    raise ValueError("Unterminated block comment in www\\js\\plugins.js.")
                i = end + 2
            else:
                break
        if i >= n:
            break

        elem_start = i
        brace_depth = 0
        bracket_depth = 0
        in_str = False
        esc = False
        while i < n:
            ch = text[i]
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
                i += 1
                continue
            if text.startswith("//", i):
                nl = text.find("\n", i)
                i = n if nl == -1 else nl + 1
                continue
            if text.startswith("/*", i):
                end = text.find("*/", i + 2)
                if end == -1:
                    raise ValueError("Unterminated block comment in www\\js\\plugins.js.")
                i = end + 2
                continue
            if ch == '"':
                in_str = True
                i += 1
                continue
            if ch == "{":
                brace_depth += 1
            elif ch == "}":
                brace_depth -= 1
            elif ch == "[":
                bracket_depth += 1
            elif ch == "]":
                bracket_depth -= 1
            elif ch == "," and brace_depth == 0 and bracket_depth == 0:
                break
            i += 1

        elem_end = i
        while elem_end > elem_start and text[elem_end - 1].isspace():
            elem_end -= 1
        if elem_end > elem_start:
            spans.append((elem_start, elem_end))
    return spans


def remove_plugin_entry_bytes(raw: bytes, target_name: str = PLUGIN_NAME) -> Tuple[bytes, int]:
    """Remove all entries named `target_name` from var $plugins = [...], preserving
    every remaining entry, formatting, encoding, BOM, and EOL (CRLF/LF) verbatim.

    Returns (new_bytes, removed_count).
    """
    parsed, enc, bom, eol, text, open_idx, close_idx = parse_plugins_js(raw)
    spans = _find_top_level_element_spans(text, open_idx, close_idx)
    if len(spans) != len(parsed):
        raise ValueError("www\\js\\plugins.js: element span mismatch during removal.")

    remove_indices: List[int] = []
    for idx, entry in enumerate(parsed):
        if isinstance(entry, dict) and entry.get("name") == target_name:
            remove_indices.append(idx)

    if not remove_indices:
        return raw, 0

    kept_set = [i for i in range(len(spans)) if i not in set(remove_indices)]
    if not kept_set:
        # All entries removed -> leave clean empty array
        updated_text = text[:open_idx + 1] + eol + text[close_idx:]
    else:
        # Rebuild strictly from original verbatim element slices + original EOL
        # Preserve header/prefix up to first kept element and suffix from last kept element
        first_orig_start = spans[0][0]
        last_orig_end = spans[-1][1]
        parts: List[str] = []
        for pos, idx in enumerate(kept_set):
            s, e = spans[idx]
            elem_slice = text[s:e]
            if pos < len(kept_set) - 1:
                parts.append(elem_slice + ",")
            else:
                parts.append(elem_slice)
        updated_text = (
            text[:first_orig_start]
            + eol.join(parts)
            + text[last_orig_end:]
        )

    new_raw = bom + updated_text.encode(enc)
    reparsed, *_ = parse_plugins_js(new_raw)
    if any(isinstance(e, dict) and e.get("name") == target_name for e in reparsed):
        raise ValueError(f"www\\js\\plugins.js: failed to remove {target_name}.")
    if len(reparsed) != len(parsed) - len(remove_indices):
        raise ValueError("www\\js\\plugins.js: post-removal count verification failed.")

    return new_raw, len(remove_indices)


def get_running_game_pids(game_dir: Path) -> List[int]:
    """Check whether Game.exe from `game_dir` (or unverifiable Game.exe) is currently running.

    Uses Windows Toolhelp32 + QueryFullProcessImageNameW via ctypes (stdlib only).
    """
    if os.name != "nt":
        return []
    import ctypes
    from ctypes import wintypes

    TH32CS_SNAPPROCESS = 0x00000002
    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    INVALID_HANDLE_VALUE = ctypes.c_void_p(-1).value

    class PROCESSENTRY32W(ctypes.Structure):
        _fields_ = [
            ("dwSize", wintypes.DWORD),
            ("cntUsage", wintypes.DWORD),
            ("th32ProcessID", wintypes.DWORD),
            ("th32DefaultHeapID", ctypes.c_void_p),
            ("th32ModuleID", wintypes.DWORD),
            ("cntThreads", wintypes.DWORD),
            ("th32ParentProcessID", wintypes.DWORD),
            ("pcPriClassBase", ctypes.c_long),
            ("dwFlags", wintypes.DWORD),
            ("szExeFile", wintypes.WCHAR * 260),
        ]

    k32 = ctypes.windll.kernel32
    k32.CreateToolhelp32Snapshot.argtypes = [wintypes.DWORD, wintypes.DWORD]
    k32.CreateToolhelp32Snapshot.restype = ctypes.c_void_p
    k32.Process32FirstW.argtypes = [ctypes.c_void_p, ctypes.POINTER(PROCESSENTRY32W)]
    k32.Process32FirstW.restype = wintypes.BOOL
    k32.Process32NextW.argtypes = [ctypes.c_void_p, ctypes.POINTER(PROCESSENTRY32W)]
    k32.Process32NextW.restype = wintypes.BOOL
    k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    k32.OpenProcess.restype = ctypes.c_void_p
    k32.QueryFullProcessImageNameW.argtypes = [
        ctypes.c_void_p,
        wintypes.DWORD,
        wintypes.LPWSTR,
        ctypes.POINTER(wintypes.DWORD),
    ]
    k32.QueryFullProcessImageNameW.restype = wintypes.BOOL
    k32.CloseHandle.argtypes = [ctypes.c_void_p]
    k32.CloseHandle.restype = wintypes.BOOL

    target_exe = os.path.normcase(os.path.normpath(str((game_dir / REL_GAME_EXE).resolve())))
    hits: List[int] = []

    snap = k32.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
    if not snap or snap == INVALID_HANDLE_VALUE:
        return []
    try:
        pe = PROCESSENTRY32W()
        pe.dwSize = ctypes.sizeof(PROCESSENTRY32W)
        ok = k32.Process32FirstW(snap, ctypes.byref(pe))
        while ok:
            if pe.szExeFile.lower() == "game.exe":
                pid = int(pe.th32ProcessID)
                proc = k32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
                if proc:
                    try:
                        buf = ctypes.create_unicode_buffer(1024)
                        size = wintypes.DWORD(1024)
                        if k32.QueryFullProcessImageNameW(proc, 0, buf, ctypes.byref(size)):
                            proc_path = os.path.normcase(os.path.normpath(buf.value))
                            if proc_path == target_exe:
                                hits.append(pid)
                        else:
                            # Cannot verify path of running Game.exe; block conservatively
                            hits.append(pid)
                    finally:
                        k32.CloseHandle(proc)
                else:
                    # Cannot open running Game.exe; block conservatively
                    hits.append(pid)
            ok = k32.Process32NextW(snap, ctypes.byref(pe))
    finally:
        k32.CloseHandle(snap)
    return hits


def inspect_gamefont_css(raw: bytes) -> Tuple[bool, bool]:
    """Return (has_noto_arabic_block, has_amiri_block)."""
    enc, bom, _ = _detect_encoding_and_eol(raw)
    text = raw[len(bom):].decode(enc)
    has_noto = "NotoNaskhArabic-Regular.ttf" in text
    has_amiri_family = bool(re.search(r"font-family\s*:\s*[\"']?GameFontAmiri[\"']?", text))
    has_amiri = has_amiri_family and ("Amiri-Regular.ttf" in text)
    return has_noto, has_amiri


def patch_gamefont_css_bytes(raw: bytes) -> Tuple[bytes, bool, List[str]]:
    """Append missing GameFont (Noto) / GameFontAmiri @font-face blocks idempotently.

    Returns (new_bytes, changed_bool, appended_block_names).
    """
    enc, bom, eol = _detect_encoding_and_eol(raw)
    text = raw[len(bom):].decode(enc)
    has_noto, has_amiri = inspect_gamefont_css(raw)

    blocks_to_add: List[str] = []
    added_names: List[str] = []
    if not has_noto:
        blocks_to_add.append(CSS_NOTO_BLOCK.replace("\n", eol))
        added_names.append("GameFont (NotoNaskhArabic-Regular.ttf)")
    if not has_amiri:
        blocks_to_add.append(CSS_AMIRI_BLOCK.replace("\n", eol))
        added_names.append("GameFontAmiri (Eczar + Amiri-Regular.ttf)")

    if not blocks_to_add:
        return raw, False, []

    prefix = ""
    if text and not text.endswith(eol):
        prefix = eol + eol
    elif text and not text.endswith(eol + eol):
        prefix = eol

    updated_text = text + prefix + eol.join(blocks_to_add)
    return bom + updated_text.encode(enc), True, added_names


def _safe_join(root: Path, rel_posix: str) -> Path:
    """Resolve a forward-slash relative path strictly inside root."""
    rel_clean = rel_posix.replace("\\", "/").lstrip("/")
    target = (root / Path(*rel_clean.split("/"))).resolve()
    root_res = root.resolve()
    try:
        target.relative_to(root_res)
    except ValueError as e:
        raise ValueError(f"Unsafe relative path blocked: {rel_posix}") from e
    return target


def get_payload_inventory(zip_path: Optional[Path] = None) -> Dict[str, str]:
    """Return mapping {rel_posix_path: uppercase_sha256} for all payload files."""
    zp = zip_path or payload_zip_path()
    inv: Dict[str, str] = {}
    with zipfile.ZipFile(zp, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            rel = info.filename.replace("\\", "/")
            data = zf.read(info.filename)
            inv[rel] = sha256_bytes(data)
    return inv


def find_latest_manifest(game_dir: Path) -> Optional[Path]:
    """Find newest FH_Arabic_Backup\\<timestamp>\\install_manifest.json inside game_dir."""
    broot = game_dir / BACKUP_ROOT_NAME
    if not broot.is_dir():
        return None
    candidates: List[Path] = []
    for child in broot.iterdir():
        if child.is_dir():
            m = child / MANIFEST_NAME
            if m.is_file():
                candidates.append(m)
    if not candidates:
        return None
    candidates.sort(key=lambda p: p.parent.name, reverse=True)
    return candidates[0]


def load_manifest(manifest_path: Path) -> dict:
    with manifest_path.open("r", encoding="utf-8") as f:
        return json.load(f)


@dataclass
class InspectionReport:
    state: str  # invalid_folder | unsupported_build | parse_error | clean | already_installed | partially_installed | modded_plugins
    build_supported: bool = False
    game_exe_sha256: str = ""
    system_json_sha256: str = ""
    has_other_mods: bool = False
    other_mod_count_diff: int = 0
    plugins_has_fh: bool = False
    dangling_fh_plugin: bool = False
    plugins_error: str = ""
    game_running_pids: List[int] = field(default_factory=list)
    css_has_noto: bool = False
    css_has_amiri: bool = False
    present_payload_files: int = 0
    total_payload_files: int = 0
    missing_files: List[str] = field(default_factory=list)
    mismatched_files: List[str] = field(default_factory=list)
    will_patch_plugins: bool = False
    will_patch_css: bool = False
    will_add_count: int = 0
    has_backup_manifest: bool = False
    latest_backup_rel: str = ""
    error_detail: str = ""


def inspect_game_dir(game_dir: Path, zip_path: Optional[Path] = None) -> InspectionReport:
    """Inspect a Fear & Hunger game folder without modifying anything."""
    rep = InspectionReport(state="invalid_folder")

    if not game_dir or not game_dir.is_dir():
        rep.error_detail = "Folder does not exist."
        return rep

    exe_path = _safe_join(game_dir, REL_GAME_EXE)
    sys_path = _safe_join(game_dir, REL_SYSTEM_JSON)
    plugins_path = _safe_join(game_dir, REL_PLUGINS_JS)
    css_path = _safe_join(game_dir, REL_GAMEFONT_CSS)

    if not exe_path.is_file() or not sys_path.is_file():
        rep.state = "invalid_folder"
        rep.error_detail = "Missing Game.exe or www\\data\\System.json."
        return rep

    rep.game_exe_sha256 = sha256_file(exe_path)
    rep.system_json_sha256 = sha256_file(sys_path)

    matched_build = None
    for b in SUPPORTED_BUILDS:
        if (
            rep.game_exe_sha256 == b["game_exe_sha256"]
            and rep.system_json_sha256 == b["system_json_sha256"]
        ):
            matched_build = b
            break

    if matched_build is None:
        rep.state = "unsupported_build"
        rep.build_supported = False
        return rep

    rep.build_supported = True

    manifest_path = find_latest_manifest(game_dir)
    if manifest_path is not None:
        rep.has_backup_manifest = True
        rep.latest_backup_rel = manifest_path.parent.relative_to(game_dir).as_posix()

    if not plugins_path.is_file():
        rep.state = "parse_error"
        rep.plugins_error = "Missing www\\js\\plugins.js."
        return rep

    try:
        plugins_raw = plugins_path.read_bytes()
        parsed_plugins, *_ = parse_plugins_js(plugins_raw)
    except ValueError as e:
        rep.state = "parse_error"
        rep.plugins_error = str(e)
        return rep

    plugins_sha = sha256_bytes(plugins_raw)
    fh_entries = [p for p in parsed_plugins if isinstance(p, dict) and p.get("name") == PLUGIN_NAME]
    non_fh_entries = [p for p in parsed_plugins if not (isinstance(p, dict) and p.get("name") == PLUGIN_NAME)]
    rep.plugins_has_fh = len(fh_entries) > 0
    rep.will_patch_plugins = not rep.plugins_has_fh

    if rep.plugins_has_fh:
        # Check if non-FH entries differ in count from vanilla 57
        if len(non_fh_entries) != VANILLA_PLUGIN_COUNT:
            rep.has_other_mods = True
            rep.other_mod_count_diff = len(non_fh_entries) - VANILLA_PLUGIN_COUNT
    else:
        if plugins_sha != VANILLA_PLUGINS_JS_SHA256:
            rep.has_other_mods = True
            rep.other_mod_count_diff = len(non_fh_entries) - VANILLA_PLUGIN_COUNT

    if not css_path.is_file():
        rep.state = "parse_error"
        rep.plugins_error = "Missing www\\fonts\\gamefont.css."
        return rep

    css_raw = css_path.read_bytes()
    rep.css_has_noto, rep.css_has_amiri = inspect_gamefont_css(css_raw)
    rep.will_patch_css = not (rep.css_has_noto and rep.css_has_amiri)

    inv = get_payload_inventory(zip_path)
    rep.total_payload_files = len(inv)
    missing: List[str] = []
    mismatched: List[str] = []
    present_ok = 0

    for rel, expected_sha in sorted(inv.items()):
        target = _safe_join(game_dir, rel)
        if not target.is_file():
            missing.append(rel)
        else:
            actual_sha = sha256_file(target)
            if actual_sha == expected_sha:
                present_ok += 1
            else:
                mismatched.append(rel)

    rep.present_payload_files = present_ok
    rep.missing_files = missing
    rep.mismatched_files = mismatched
    rep.will_add_count = len(missing) + len(mismatched)
    rep.dangling_fh_plugin = rep.plugins_has_fh and ("www/js/plugins/FH_ArabicRTL.js" in missing)
    rep.game_running_pids = get_running_game_pids(game_dir)

    any_mod_artifact = (
        rep.plugins_has_fh
        or rep.css_has_noto
        or rep.css_has_amiri
        or present_ok > 0
        or len(mismatched) > 0
    )

    if not rep.will_patch_plugins and not rep.will_patch_css and rep.will_add_count == 0:
        rep.state = "already_installed"
    elif any_mod_artifact:
        rep.state = "partially_installed"
    elif rep.has_other_mods:
        rep.state = "modded_plugins"
    else:
        rep.state = "clean"

    return rep


@dataclass
class ActionResult:
    ok: bool
    message_ar: str
    message_en: str
    details: List[str] = field(default_factory=list)
    manifest_rel: str = ""
    permission_error: bool = False


def _utc_stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")


def _unique_backup_dir(game_dir: Path) -> Tuple[str, Path]:
    stamp = _utc_stamp()
    candidate = game_dir / BACKUP_ROOT_NAME / stamp
    suffix = 1
    while candidate.exists():
        stamp_s = f"{stamp}_{suffix}"
        candidate = game_dir / BACKUP_ROOT_NAME / stamp_s
        suffix += 1
    return candidate.name, candidate


def install_mod(game_dir: Path, zip_path: Optional[Path] = None) -> ActionResult:
    """Perform build-verified, backed-up, non-destructive installation/completion."""
    running_pids = get_running_game_pids(game_dir)
    if running_pids:
        return ActionResult(
            False,
            "اللعبة (Game.exe) قيد التشغيل حالياً. أغلق اللعبة بالكامل ثم أعد المحاولة.",
            "Game.exe is currently running. Please close the game completely and retry.",
            [f"Running Game.exe PID(s): {', '.join(str(p) for p in running_pids)}"],
        )

    rep = inspect_game_dir(game_dir, zip_path)
    if rep.state == "invalid_folder":
        return ActionResult(
            False,
            "المجلد المحدد ليس مجلد لعبة Fear & Hunger صالحاً.",
            "The selected folder is not a valid Fear & Hunger installation.",
            [rep.error_detail] if rep.error_detail else [],
        )
    if rep.state == "unsupported_build":
        return ActionResult(
            False,
            "إصدار اللعبة غير مدعوم. تم الإيقاف لحماية ملفاتك.",
            "Unsupported game build detected. Installation stopped.",
            [
                f"Game.exe SHA-256: {rep.game_exe_sha256}",
                f"www/data/System.json SHA-256: {rep.system_json_sha256}",
                f"Supported Game.exe: {SUPPORTED_BUILDS[0]['game_exe_sha256']}",
                f"Supported System.json: {SUPPORTED_BUILDS[0]['system_json_sha256']}",
            ],
        )
    if rep.state == "parse_error":
        return ActionResult(
            False,
            "تعذّر قراءة ملف أساسي قبل التثبيت.",
            "Failed to parse a required file before installation.",
            [rep.plugins_error],
        )
    if rep.state == "already_installed":
        return ActionResult(
            True,
            "التعريب مثبّت بالكامل بالفعل. لا يلزم إجراء أي تغيير.",
            "The Arabic translation is already fully installed. No changes needed.",
        )

    zp = zip_path or payload_zip_path()
    plugins_path = _safe_join(game_dir, REL_PLUGINS_JS)
    css_path = _safe_join(game_dir, REL_GAMEFONT_CSS)

    # Prepare patched bytes in memory before touching disk
    plugins_orig = plugins_path.read_bytes()
    try:
        plugins_new, plugins_changed = patch_plugins_js_bytes(plugins_orig)
    except ValueError as e:
        return ActionResult(
            False,
            "تعذّر تعديل www\\js\\plugins.js. تم الإيقاف بدون أي تغيير.",
            "Failed to patch www\\js\\plugins.js. Stopped with no changes.",
            [str(e)],
        )

    css_orig = css_path.read_bytes()
    css_new, css_changed, css_blocks_added = patch_gamefont_css_bytes(css_orig)

    # Load previous manifest if completing a partial install so revert stays complete
    prev_manifest = None
    prev_manifest_path = find_latest_manifest(game_dir)
    if prev_manifest_path is not None and rep.state == "partially_installed":
        try:
            prev_manifest = load_manifest(prev_manifest_path)
        except Exception:
            prev_manifest = None

    ts_name, backup_dir = _unique_backup_dir(game_dir)
    backup_rel_root = f"{BACKUP_ROOT_NAME}/{ts_name}"

    added_files_map: Dict[str, str] = {}
    created_dirs_set = set()
    modified_files_list: List[dict] = []

    if prev_manifest:
        for af in prev_manifest.get("added_files", []):
            if isinstance(af, dict) and "path" in af and "sha256" in af:
                added_files_map[af["path"]] = af["sha256"]
        for cd in prev_manifest.get("created_dirs", []):
            created_dirs_set.add(cd)
        for mf in prev_manifest.get("modified_files", []):
            modified_files_list.append(mf)

    try:
        backup_dir.mkdir(parents=True, exist_ok=False)

        # Back up original files that will be modified RIGHT NOW
        already_backed_paths = {mf["path"] for mf in modified_files_list if "path" in mf}
        if plugins_changed and REL_PLUGINS_JS not in already_backed_paths:
            bpath = _safe_join(backup_dir, REL_PLUGINS_JS)
            bpath.parent.mkdir(parents=True, exist_ok=True)
            bpath.write_bytes(plugins_orig)
            modified_files_list.append(
                {
                    "path": REL_PLUGINS_JS,
                    "original_sha256": sha256_bytes(plugins_orig),
                    "patched_sha256": sha256_bytes(plugins_new),
                    "backup_path": f"{backup_rel_root}/{REL_PLUGINS_JS}",
                }
            )
        if css_changed and REL_GAMEFONT_CSS not in already_backed_paths:
            bpath = _safe_join(backup_dir, REL_GAMEFONT_CSS)
            bpath.parent.mkdir(parents=True, exist_ok=True)
            bpath.write_bytes(css_orig)
            modified_files_list.append(
                {
                    "path": REL_GAMEFONT_CSS,
                    "original_sha256": sha256_bytes(css_orig),
                    "patched_sha256": sha256_bytes(css_new),
                    "backup_path": f"{backup_rel_root}/{REL_GAMEFONT_CSS}",
                }
            )

        # Extract missing or mismatched payload files only
        to_write = set(rep.missing_files) | set(rep.mismatched_files)
        with zipfile.ZipFile(zp, "r") as zf:
            for info in zf.infolist():
                if info.is_dir():
                    continue
                rel = info.filename.replace("\\", "/")
                if rel not in to_write:
                    continue
                target = _safe_join(game_dir, rel)
                # Track every directory we create (relative POSIX path)
                parent_rel_parts = rel.split("/")[:-1]
                cur = game_dir
                for idx, part in enumerate(parent_rel_parts):
                    cur = cur / part
                    if not cur.exists():
                        rel_dir = "/".join(parent_rel_parts[:idx + 1])
                        created_dirs_set.add(rel_dir)
                target.parent.mkdir(parents=True, exist_ok=True)
                data = zf.read(info.filename)
                target.write_bytes(data)
                added_files_map[rel] = sha256_bytes(data)

        # Write modified files after payload extraction
        if plugins_changed:
            plugins_path.write_bytes(plugins_new)
        if css_changed:
            css_path.write_bytes(css_new)

        # If completing a file that was previously listed in modified_files with a different patched_sha256
        # (e.g. partial install), update patched_sha256 to current state ONLY when we actually patched it.
        for mf in modified_files_list:
            if mf["path"] == REL_PLUGINS_JS and plugins_changed:
                mf["patched_sha256"] = sha256_bytes(plugins_new)
            elif mf["path"] == REL_GAMEFONT_CSS and css_changed:
                mf["patched_sha256"] = sha256_bytes(css_new)

        # Build privacy-clean manifest (strictly relative paths, no username/hostname/abs paths)
        manifest = {
            "mod_version": MOD_VERSION,
            "timestamp": ts_name,
            "game_exe_sha256": rep.game_exe_sha256,
            "system_json_sha256": rep.system_json_sha256,
            "added_files": [
                {"path": p, "sha256": added_files_map[p]}
                for p in sorted(added_files_map.keys())
            ],
            "created_dirs": sorted(
                created_dirs_set, key=lambda s: s.count("/"), reverse=True
            ),
            "modified_files": modified_files_list,
        }
        manifest_file = backup_dir / MANIFEST_NAME
        manifest_file.write_text(
            json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    except PermissionError:
        return ActionResult(
            False,
            "لا توجد صلاحية كتابة في مجلد اللعبة. شغّل المثبّت كمسؤول (Run as administrator) وأعد المحاولة.",
            "Write permission denied in the game folder. Run as administrator and retry.",
            permission_error=True,
        )
    except Exception as e:
        return ActionResult(
            False,
            "حدث خطأ أثناء التثبيت.",
            "An error occurred during installation.",
            [str(e)],
        )

    details = [
        f"Added/updated files: {len(to_write)}",
        f"plugins.js patched: {'yes' if plugins_changed else 'already patched'}",
        f"gamefont.css patched: {'yes (' + ', '.join(css_blocks_added) + ')' if css_changed else 'already patched'}",
        f"Backup manifest: {backup_rel_root}/{MANIFEST_NAME}",
    ]
    return ActionResult(
        True,
        "تم تثبيت التعريب بنجاح وحفظ نسخة احتياطية.",
        "Arabic translation installed successfully with a verified backup.",
        details=details,
        manifest_rel=f"{backup_rel_root}/{MANIFEST_NAME}",
    )


def remove_mod(game_dir: Path) -> ActionResult:
    """Revert the mod using install_manifest.json with strict hash verification.

    Also strips any dangling `FH_ArabicRTL` entry left in www/js/plugins.js
    (for example when plugins.js already had the entry before a partial install)
    while preserving every other entry, formatting, encoding, and CRLF/LF verbatim.
    """
    running_pids = get_running_game_pids(game_dir)
    if running_pids:
        return ActionResult(
            False,
            "اللعبة (Game.exe) قيد التشغيل حالياً. أغلق اللعبة بالكامل ثم أعد المحاولة.",
            "Game.exe is currently running. Please close the game completely and retry.",
            [f"Running Game.exe PID(s): {', '.join(str(p) for p in running_pids)}"],
        )

    manifest_path = find_latest_manifest(game_dir)
    if manifest_path is None:
        return ActionResult(
            False,
            "لم يتم العثور على سجل تثبيت (FH_Arabic_Backup\\...\\install_manifest.json) داخل مجلد اللعبة.",
            "No install manifest (FH_Arabic_Backup/.../install_manifest.json) was found in the game folder.",
        )

    try:
        manifest = load_manifest(manifest_path)
    except Exception as e:
        return ActionResult(
            False,
            "تعذّر قراءة ملف install_manifest.json.",
            "Failed to read install_manifest.json.",
            [str(e)],
        )

    modified_files = manifest.get("modified_files", [])
    added_files = manifest.get("added_files", [])
    created_dirs = manifest.get("created_dirs", [])

    # Step 1: PRE-FLIGHT check — refuse to overwrite ANY modified file whose hash changed!
    mismatch_errors: List[str] = []
    for mf in modified_files:
        rel_path = mf["path"]
        expected_patched = mf["patched_sha256"]
        expected_orig = mf["original_sha256"]
        backup_rel = mf["backup_path"]

        target = _safe_join(game_dir, rel_path)
        backup_file = _safe_join(game_dir, backup_rel)

        if not backup_file.is_file():
            mismatch_errors.append(f"Missing backup: {backup_rel}")
            continue
        actual_backup_sha = sha256_file(backup_file)
        if actual_backup_sha != expected_orig:
            mismatch_errors.append(
                f"Backup hash mismatch: {backup_rel} "
                f"(expected {expected_orig[:12]}..., found {actual_backup_sha[:12]}...)"
            )
            continue
        if not target.is_file():
            mismatch_errors.append(f"Modified file missing: {rel_path}")
            continue
        actual_current_sha = sha256_file(target)
        if actual_current_sha != expected_patched:
            mismatch_errors.append(
                f"File changed since install: {rel_path} "
                f"(expected {expected_patched}, found {actual_current_sha})"
            )

    if mismatch_errors:
        return ActionResult(
            False,
            "تم إيقاف الإزالة لحماية تعديلاتك: أحد الملفات المعدّلة تغيّر بعد التثبيت.",
            "Removal stopped to protect your changes: a modified file no longer matches the installed hash.",
            details=mismatch_errors,
        )

    # Step 2: Restore modified files byte-for-byte & delete exact added files
    restored_details: List[str] = []
    failed_restore: List[str] = []
    deleted_count = 0
    removed_dirs = 0

    try:
        for mf in modified_files:
            rel_path = mf["path"]
            target = _safe_join(game_dir, rel_path)
            backup_file = _safe_join(game_dir, mf["backup_path"])
            target.write_bytes(backup_file.read_bytes())

            restored_sha = sha256_file(target)
            if restored_sha == mf["original_sha256"]:
                restored_details.append(f"RESTORED OK: {rel_path} ({restored_sha})")
            else:
                failed_restore.append(
                    f"RESTORE MISMATCH: {rel_path} "
                    f"(expected {mf['original_sha256']}, found {restored_sha})"
                )

        # Ensure no dangling FH_ArabicRTL entry remains in www/js/plugins.js
        # (handles partial installs where FH_ArabicRTL was already in plugins.js
        # while FH_ArabicRTL.js was missing, so the game never throws Failed to load).
        plugins_target = _safe_join(game_dir, REL_PLUGINS_JS)
        if plugins_target.is_file():
            cur_p_raw = plugins_target.read_bytes()
            cleaned_p_raw, removed_entries = remove_plugin_entry_bytes(cur_p_raw, PLUGIN_NAME)
            if removed_entries > 0:
                plugins_target.write_bytes(cleaned_p_raw)
                restored_details.append(
                    f"CLEANED DANGLING PLUGIN ENTRY: removed {removed_entries}x {PLUGIN_NAME} from {REL_PLUGINS_JS}"
                )

        # Delete ONLY exact files listed in added_files
        for af in added_files:
            rel_path = af["path"] if isinstance(af, dict) else str(af)
            target = _safe_join(game_dir, rel_path)
            if target.is_file():
                target.unlink()
                deleted_count += 1

        # Remove directories created by the patcher, deepest first, ONLY if empty
        for rel_dir in sorted(created_dirs, key=lambda s: s.count("/"), reverse=True):
            d = _safe_join(game_dir, rel_dir)
            if d.is_dir():
                try:
                    d.rmdir()
                    removed_dirs += 1
                except OSError:
                    pass  # Not empty; keep untouched!

    except PermissionError:
        return ActionResult(
            False,
            "لا توجد صلاحية كتابة لإزالة التعريب. شغّل الأداة كمسؤول وأعد المحاولة.",
            "Write permission denied during removal. Run as administrator and retry.",
            permission_error=True,
        )
    except Exception as e:
        return ActionResult(
            False,
            "حدث خطأ أثناء إزالة التعريب.",
            "An error occurred during removal.",
            [str(e)],
        )

    if failed_restore:
        return ActionResult(
            False,
            "تمت الاستعادة لكن بعض الملفات لم تطابق البصمة الأصلية!",
            "Restore finished but some files did not match their original hashes!",
            details=failed_restore + restored_details,
        )

    details = restored_details + [
        f"Deleted added files: {deleted_count}",
        f"Removed empty created folders: {removed_dirs}",
        f"Backup kept at: {manifest_path.parent.relative_to(game_dir).as_posix()}",
    ]
    return ActionResult(
        True,
        "تمت إزالة التعريب بنجاح واستعادة الملفات الأصلية مطابقة بايت ببايت.",
        "Arabic translation removed successfully. Original files restored byte-for-byte.",
        details=details,
        manifest_rel=manifest_path.relative_to(game_dir).as_posix(),
    )
