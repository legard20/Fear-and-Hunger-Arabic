# -*- mode: python ; coding: utf-8 -*-

from pathlib import Path

BASE_DIR = Path(SPECPATH).resolve()

EXCLUDED_BIN_SUBSTRINGS = (
    'opengl32sw.dll',
    'qt6network.dll',
    'qt6svg.dll',
    'qt6opengl.dll',
    'qt6qml',
    'qt6quick',
    'qt6pdf',
    'qt6virtualkeyboard',
    'plugins\\platforms\\qdirect2d.dll',
    'plugins\\platforms\\qoffscreen.dll',
    'plugins\\platforms\\qminimal.dll',
    'plugins\\generic\\',
    'plugins\\iconengines\\qsvgicon.dll',
    'plugins\\platforminputcontexts\\',
    'plugins\\imageformats\\qtiff.dll',
    'plugins\\imageformats\\qwebp.dll',
    'plugins\\imageformats\\qjpeg.dll',
    'plugins\\imageformats\\qicns.dll',
    'plugins\\imageformats\\qgif.dll',
    'plugins\\imageformats\\qsvg.dll',
    'plugins\\imageformats\\qtga.dll',
    'plugins\\imageformats\\qwbmp.dll',
    'plugins\\imageformats\\qpdf.dll',
)


def _keep_bin(entry):
    name = entry[0].lower().replace('/', '\\')
    return not any(s in name for s in EXCLUDED_BIN_SUBSTRINGS)


def _keep_data(entry):
    name = entry[0].lower().replace('/', '\\')
    if 'pyside6\\translations\\' in name:
        return False
    return True


a = Analysis(
    [str(BASE_DIR / 'app.py')],
    pathex=[],
    binaries=[],
    datas=[
        (str(BASE_DIR / 'assets' / 'payload.zip'), 'assets'),
        (str(BASE_DIR / 'assets' / 'NotoNaskhArabic-Regular.ttf'), 'assets'),
        (str(BASE_DIR / 'assets' / 'FH-Arabic-icon.ico'), 'assets'),
    ],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'PySide6.QtWebEngineCore', 'PySide6.QtWebEngineWidgets', 'PySide6.QtWebChannel',
        'PySide6.Qt3DCore', 'PySide6.Qt3DRender', 'PySide6.QtMultimedia', 'PySide6.QtMultimediaWidgets',
        'PySide6.QtQml', 'PySide6.QtQuick', 'PySide6.QtQuickWidgets', 'PySide6.QtSql',
        'PySide6.QtNetwork', 'PySide6.QtSvg', 'PySide6.QtOpenGL', 'PySide6.QtOpenGLWidgets',
        'PySide6.QtBluetooth', 'PySide6.QtPositioning', 'PySide6.QtSensors', 'PySide6.QtSerialPort',
        'PySide6.QtCharts', 'PySide6.QtDataVisualization', 'PySide6.QtPdf', 'PySide6.QtPdfWidgets',
        'PySide6.QtXml', 'PySide6.QtPrintSupport', 'PySide6.QtDBus', 'PySide6.QtTest', 'PySide6.QtHelp',
        'PySide6.QtUiTools', 'PySide6.QtDesigner', 'PySide6.QtConcurrent',
        'tkinter', 'unittest', 'tests', 'test', 'numpy', 'pandas', 'matplotlib', 'PIL', 'scipy',
        'http', 'ssl', 'xml', 'sqlite3', 'pydoc', 'doctest',
    ],
    noarchive=False,
    optimize=0,
)
a.binaries = [b for b in a.binaries if _keep_bin(b)]
a.datas = [d for d in a.datas if _keep_data(d)]
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='FH_Arabic_Patcher',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[
        'vcruntime140.dll',
        'vcruntime140_1.dll',
        'msvcp140.dll',
        'msvcp140_1.dll',
        'msvcp140_2.dll',
        'ucrtbase.dll',
    ],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=[str(BASE_DIR / 'assets' / 'FH-Arabic-icon.ico')],
)
