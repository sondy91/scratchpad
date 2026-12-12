"""Create a source archive without caches, dependencies, credentials, or local data."""
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
output = root.parent / 'liftlog-source.zip'
files = subprocess.check_output(
    ['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], cwd=root
).decode().split('\0')
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
    added = set()
    for name in files:
        file = root / name
        if name and file.is_file() and name not in added:
            archive.write(file, 'liftlog/' + name)
            added.add(name)
    for folder in ('dist',):
        for file in (root / folder).rglob('*'):
            if file.is_file():
                name = file.relative_to(root).as_posix()
                if name not in added:
                    archive.write(file, 'liftlog/' + name)
                    added.add(name)
    for name in ('artifacts/verification.json', 'artifacts/apk-inspection.json'):
        file = root / name
        if file.exists():
            archive.write(file, 'liftlog/' + name)
print(f'{output}: {len(added)} source/build files, {output.stat().st_size} bytes')
