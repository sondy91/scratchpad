"""Build and verify a sideload update using the existing private signing key.

Requires LIFTLOG_KEYSTORE, LIFTLOG_KEY_ALIAS, LIFTLOG_STORE_PASSWORD; optional
LIFTLOG_KEY_PASSWORD (defaults to the store password). No keys/passwords are
written to tracked files. Produces an APK and a checksum in ignored artifacts/.
"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(args, *, cwd=ROOT, capture=False):
    return subprocess.check_output(args, cwd=cwd) if capture else subprocess.check_call(args, cwd=cwd)


def executable(name):
    java_home = os.environ.get('JAVA_HOME')
    candidate = Path(java_home) / 'bin' / name if java_home else None
    found = str(candidate) if candidate and candidate.is_file() else shutil.which(name)
    if not found:
        raise ValueError(f'{name} is unavailable. Set JAVA_HOME to a Java 21 JDK.')
    return found


def sdk_tool(name):
    override = os.environ.get('LIFTLOG_' + name.upper())
    if override:
        return override
    sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
    if not sdk:
        raise ValueError('Set ANDROID_HOME to the installed Android SDK.')
    candidates = list((Path(sdk) / 'build-tools').glob('*/' + name))
    candidates.sort(key=lambda p: tuple(int(n) for n in re.findall(r'\d+', p.parent.name)))
    if not candidates:
        raise ValueError(f'{name} was not found in Android SDK build-tools.')
    return str(candidates[-1])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version-name', required=True)
    parser.add_argument('--version-code', required=True, type=int)
    parser.add_argument('--check-only', action='store_true', help='Verify identity/version without building')
    options = parser.parse_args()
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?', options.version_name):
        raise ValueError('Use a version such as 0.1.1 or 0.2.0-beta.1.')
    manifest = json.loads((ROOT / 'downloads/releases.json').read_text())
    latest = max(r['versionCode'] for r in manifest['releases'])
    if not latest < options.version_code <= 2100000000:
        raise ValueError(f'Update version code must be greater than the published code {latest}.')
    if any(r['versionName'] == options.version_name for r in manifest['releases']):
        raise ValueError('This version name has already been published; choose a new version.')
    for name in ('LIFTLOG_KEYSTORE', 'LIFTLOG_KEY_ALIAS', 'LIFTLOG_STORE_PASSWORD'):
        if not os.environ.get(name):
            raise ValueError(f'{name} is required. Use the original private key; do not generate a replacement.')
    keystore = Path(os.environ['LIFTLOG_KEYSTORE']).expanduser().resolve()
    if not keystore.is_file():
        raise ValueError('The original keystore is missing. Restore its private backup before building an update.')
    # Ensure Gradle resolves the same absolute file, regardless of its working directory.
    os.environ['LIFTLOG_KEYSTORE'] = str(keystore)
    certificate = run([
        executable('keytool'), '-exportcert', '-keystore', str(keystore),
        '-alias', os.environ['LIFTLOG_KEY_ALIAS'], '-storepass:env', 'LIFTLOG_STORE_PASSWORD',
    ], capture=True)
    expected = manifest['signingCertificateSha256']
    if hashlib.sha256(certificate).hexdigest() != expected:
        raise ValueError('Signing certificate does not match the installed LiftLog identity. Update refused.')
    print('Verified original signing certificate and increasing version code.', flush=True)
    if options.check_only:
        return
    npm = shutil.which('npm')
    if not npm:
        raise ValueError('npm is required.')
    run([npm, 'run', 'android:sync'])
    wrapper = ROOT / 'android' / ('gradlew.bat' if os.name == 'nt' else 'gradlew')
    run([
        str(wrapper), 'assembleDebug', 'lintDebug', '--no-daemon', '--console=plain',
        f'-PliftlogVersionName={options.version_name}', f'-PliftlogVersionCode={options.version_code}',
    ], cwd=ROOT / 'android')
    apk = ROOT / 'android/app/build/outputs/apk/debug/app-debug.apk'
    signer_output = run([sdk_tool('apksigner'), 'verify', '--print-certs', str(apk)], capture=True).decode()
    signer = re.search(r'Signer #1 certificate SHA-256 digest: ([a-fA-F0-9]+)', signer_output)
    if not signer or signer.group(1).lower() != expected:
        raise ValueError('Built APK signer differs from the original. Do not install this APK.')
    badging = run([sdk_tool('aapt'), 'dump', 'badging', str(apk)], capture=True).decode()
    package = re.search(r"package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'", badging)
    if not package or package.groups() != (manifest['appId'], str(options.version_code), options.version_name):
        raise ValueError('Built APK identity/version does not match the requested update.')
    target = ROOT / 'artifacts/apk' / f'liftlog-{options.version_name}.apk'
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(apk, target)
    checksum = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix('.apk.sha256').write_text(f'{checksum}  {target.name}\n')
    target.with_suffix('.apk.json').write_text(json.dumps({
        'appId': manifest['appId'], 'versionName': options.version_name,
        'versionCode': options.version_code, 'signingCertificateSha256': expected,
        'sha256': checksum, 'file': target.name,
    }, indent=2) + '\n')
    print(f'Compatible update built: {target}\nSHA-256: {checksum}')
    print('Physical-device installation and data-retention checks are still required.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, subprocess.CalledProcessError) as error:
        print(f'Update build stopped: {error}', file=sys.stderr)
        sys.exit(1)
