#!/usr/bin/env python3
"""Package maintained sources once; Android/hosting use the canonical site/."""
from pathlib import Path
import zipfile,sys,hashlib
root=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2:raise SystemExit('Usage: python scripts/package_source.py OUTPUT.zip')
out=Path(sys.argv[1]).resolve();out.parent.mkdir(parents=True,exist_ok=True)
blocked={'.git','.gradle','build','node_modules','__pycache__','review','dist'}
mirrors={'assets','brand','netlify-preview','ios'}
root_static={p.name for p in (root/'site').iterdir() if p.is_file()}
selected=[]
for p in sorted(root.rglob('*')):
 if not p.is_file() or p.resolve()==out:continue
 rel=p.relative_to(root)
 if any(part in blocked for part in rel.parts) or rel.parts[0] in mirrors:continue
 if str(rel).startswith('android/app/src/main/assets/public/'):continue
 if len(rel.parts)==1 and p.name in root_static:continue
 if p.name=='local.properties' or (p.name.startswith('.env') and p.name!='.env.example') or p.suffix.lower() in {'.log','.apk','.aab','.jks','.keystore','.pem','.key','.p12','.pfx','.zip'}:continue
 if p.is_symlink():raise SystemExit('Unexpected symlink: '+str(rel))
 selected.append(p)
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for p in selected:z.write(p,p.relative_to(root))
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 names=set(z.namelist())
 for p in selected:assert z.read(str(p.relative_to(root)))==p.read_bytes()
 assert {'site/index.html','supabase/config.toml','android/app/build.gradle','scripts/prepare_android.py'}<=names
print(f'PASS: complete source ZIP, {len(selected)} files, {out.stat().st_size} bytes; CRC and source bytes verified.')
print('SHA256:',hashlib.sha256(out.read_bytes()).hexdigest())
