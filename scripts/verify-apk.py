"""Inspect a built APK for offline assets, native storage, and privacy settings.

Usage: python scripts/verify-apk.py /path/to/aapt [path/to/app-debug.apk]
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
apk = Path(sys.argv[2]) if len(sys.argv) > 2 else root / 'android/app/build/outputs/apk/debug/app-debug.apk'
aapt = sys.argv[1]
permissions = subprocess.check_output([aapt, 'dump', 'permissions', str(apk)], text=True)
assert 'android.permission.INTERNET' not in permissions, 'Unexpected Internet permission'
for forbidden in ('READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'MANAGE_EXTERNAL_STORAGE'):
    assert forbidden not in permissions, f'Unexpected broad storage permission: {forbidden}'
manifest = subprocess.check_output([aapt, 'dump', 'xmltree', str(apk), 'AndroidManifest.xml'], text=True)
assert re.search(r'android:allowBackup[^\n]*\(type 0x12\)0x0', manifest), 'Automatic backup must be disabled'
assert 'dataExtractionRules' in manifest and 'fullBackupContent' in manifest

with zipfile.ZipFile(apk) as package:
    names = package.namelist()
    assert any(name.endswith('.dex') and b'LocalStorePlugin' in package.read(name) for name in names)
    for file in (root / 'dist').rglob('*'):
        if file.is_file():
            key = 'assets/public/' + file.relative_to(root / 'dist').as_posix()
            assert key in names, f'Missing bundled asset: {key}'
            assert package.read(key) == file.read_bytes(), f'Stale asset: {key}'
    config = json.loads(package.read('assets/capacitor.config.json'))
    assert config['appId'] == 'app.liftlog.local'
    assert not config['server'].get('url'), 'APK must not load a remote server'
    assert config['android']['allowMixedContent'] is False
    media_count = sum(name.startswith('assets/public/media/') and name.endswith('.svg') for name in names)

result = {
    'apk': apk.name,
    'sha256': hashlib.sha256(apk.read_bytes()).hexdigest(),
    'bytes': apk.stat().st_size,
    'bundledIllustrations': media_count,
    'internetPermission': False,
    'broadStoragePermission': False,
    'automaticAndroidBackup': False,
    'nativeSQLitePluginPackaged': True,
    'bundledAssetsMatchProductionBuild': True,
}
(root / 'artifacts').mkdir(exist_ok=True)
(root / 'artifacts/apk-inspection.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, indent=2))
