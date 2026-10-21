#!/usr/bin/env python3
from pathlib import Path
import re,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1];site=root/'site'
for ref in re.findall(r'(?:src|href)="(/[^"]+)"',(site/'index.html').read_text()):
 assert (site/ref.lstrip('/').split('?')[0]).is_file(),ref
for js in (site/'assets').glob('*.js'):
 for ref in re.findall(r'["\'](\./[^"\']+\.js)["\']',js.read_text()):assert (js.parent/ref).is_file(),(js.name,ref)
app=ET.parse(root/'android/app/src/main/AndroidManifest.xml').find('application');ns='{http://schemas.android.com/apk/res/android}'
assert app.get(ns+'allowBackup')=='false';assert app.get(ns+'usesCleartextTraffic')=='false'
assert 'node_modules' not in (root/'android/settings.gradle').read_text()
print('PASS: web entry assets/module imports, native configuration, backup and cleartext restrictions')

# Optional final APK check: every bundled web byte must match the reviewed site,
# and removed chunks must not survive Gradle incremental asset packaging.
import sys,zipfile
if len(sys.argv)>1:
 apk=Path(sys.argv[1])
 expected={'assets/public/'+str(p.relative_to(site)):p for p in site.rglob('*') if p.is_file()}
 with zipfile.ZipFile(apk) as archive:
  actual={n for n in archive.namelist() if n.startswith('assets/public/') and not n.endswith('/')}
  assert actual==set(expected),{'extra':sorted(actual-set(expected)),'missing':sorted(set(expected)-actual)}
  for name,p in expected.items():assert archive.read(name)==p.read_bytes(),name
 print(f'PASS: APK contains exactly {len(expected)} reviewed web files, byte for byte; no stale chunks')
