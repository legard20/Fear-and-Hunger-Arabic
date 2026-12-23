"""Build standalone, minimized FH_Arabic_Patcher.exe from source.

Automatically packages payload/ into assets/payload.zip (gitignored) and invokes
PyInstaller using FH_Arabic_Patcher.spec.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import zipfile
from pathlib import Path


def _build_payload_zip(payload_dir: Path, out_zip: Path) -> None:
    if not payload_dir.is_dir():
        raise FileNotFoundError(f"Missing payload directory: {payload_dir}")
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(p for p in payload_dir.rglob("*") if p.is_file()):
            arcname = file_path.relative_to(payload_dir).as_posix()
            zf.write(file_path, arcname=arcname)


def _find_upx_dir() -> str | None:
    upx = shutil.which("upx")
    if upx:
        return str(Path(upx).resolve().parent)
    return None


def main() -> int:
    here = Path(__file__).resolve().parent
    payload_dir = here / "payload"
    payload_zip = here / "assets" / "payload.zip"
    spec = here / "FH_Arabic_Patcher.spec"

    print("Packing payload/ -> assets/payload.zip ...")
    _build_payload_zip(payload_dir, payload_zip)
    print(f"Created {payload_zip} ({payload_zip.stat().st_size:,} bytes)")

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--distpath",
        str(here / "dist"),
        "--workpath",
        str(here / "build"),
    ]
    upx_dir = _find_upx_dir()
    if upx_dir:
        cmd.extend(["--upx-dir", upx_dir])
    cmd.append(str(spec))

    print("Running:", " ".join(cmd))
    res = subprocess.run(cmd)
    if res.returncode != 0:
        return res.returncode

    exe = here / "dist" / "FH_Arabic_Patcher.exe"
    print(f"Built: {exe} ({exe.stat().st_size:,} bytes / {exe.stat().st_size / 1024 / 1024:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
