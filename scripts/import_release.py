#!/usr/bin/env python3
"""Copy a reviewed PAXI release into a clean clone without replacing Git history."""
from pathlib import Path
import sys,subprocess,shutil
if len(sys.argv)!=3:raise SystemExit('Usage: python scripts/import_release.py SOURCE_DIRECTORY CLEAN_GIT_CLONE')
source,target=map(lambda p:Path(p).expanduser().resolve(),sys.argv[1:])
if source==target or not (source/'site/index.html').is_file() or not (source/'scripts/check_push_safety.py').is_file():raise SystemExit('Choose the extracted reviewed PAXI release as SOURCE_DIRECTORY.')
try:
 repo=Path(subprocess.check_output(['git','-C',str(target),'rev-parse','--show-toplevel'],text=True).strip()).resolve()
 if repo!=target:raise SystemExit('The destination must be the root of your Git clone.')
 if subprocess.check_output(['git','-C',str(target),'status','--porcelain'],text=True).strip():raise SystemExit('Destination has local changes. Commit or back them up before importing.')
 tracked=set(subprocess.check_output(['git','-C',str(target),'ls-files'],text=True).splitlines())
except subprocess.CalledProcessError:raise SystemExit('Clone your GitHub repository first, then select that clone.')
markers=['START_HERE.md','README.md','android/app/build.gradle']
is_paxi=any((target/name).is_file() and ('paxi' in (target/name).read_text(errors='ignore').lower()) for name in markers)
if tracked-{'README.md','LICENSE','.gitignore'} and not is_paxi:raise SystemExit('Destination does not look like a PAXI repository. Check the repository URL.')
# Replace only known generated application trees so removed chunks do not linger.
for name in ['assets','site','netlify-preview','dist','android/app/src/main/assets/public']:
 dest=target/name
 if dest.is_symlink():raise SystemExit('Generated destination is a symlink: '+name)
 if dest.is_dir():shutil.rmtree(dest)
# Canonical source bundles keep web entry files in site/ only.
# Remove obsolete root mirrors only when the incoming release omits them.
for canonical in (source/'site').iterdir():
 if canonical.is_file() and not (source/canonical.name).exists():
  obsolete=target/canonical.name
  if obsolete.is_symlink():raise SystemExit('Generated root destination is a symlink: '+canonical.name)
  if obsolete.is_file():obsolete.unlink()
old_ignore=(target/'.gitignore').read_text() if (target/'.gitignore').is_file() else ''
skip={'.git','.gradle','build','node_modules','__pycache__'}
count=0
for path in source.rglob('*'):
 relative=path.relative_to(source)
 if any(part in skip for part in relative.parts) or path.name=='local.properties' or (path.name.startswith('.env') and path.name!='.env.example') or path.suffix in {'.apk','.aab','.jks','.keystore','.pem','.key','.p12','.pfx'}:continue
 if path.is_symlink():raise SystemExit('Source contains a symlink: '+str(relative))
 if not path.is_file():continue
 dest=target/relative
 if dest.is_symlink() or any(parent.is_symlink() for parent in dest.parents if parent!=target and target in parent.parents):raise SystemExit('Destination contains a symlink: '+str(relative))
 dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,dest);count+=1
if old_ignore:
 incoming=(target/'.gitignore').read_text();(target/'.gitignore').write_text(old_ignore.rstrip()+'\n\n# PAXI release rules\n'+incoming)
print(f'Imported {count} reviewed files. Git history is preserved. Run the checks and review git diff before committing.')
