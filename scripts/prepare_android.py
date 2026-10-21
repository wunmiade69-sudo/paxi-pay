#!/usr/bin/env python3
from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[1]
source=root/'site';dest=root/'android/app/src/main/assets/public'
if not (source/'index.html').is_file():raise SystemExit('Missing site/index.html')
shutil.rmtree(dest,ignore_errors=True);shutil.copytree(source,dest)
print('Prepared Android assets. No Node.js required.')
