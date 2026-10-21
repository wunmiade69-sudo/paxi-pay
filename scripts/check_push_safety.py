#!/usr/bin/env python3
"""Reject credential files and recognizable private credentials without printing values."""
from pathlib import Path
import re,json,base64,subprocess,sys
root=Path(__file__).resolve().parents[1]
blocked_dirs={'.git','.gradle','build','node_modules','__pycache__'}
patterns=[('private key',re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----')),('Supabase secret',re.compile(r'\bsb_secret_[A-Za-z0-9_-]{16,}')),('GitHub credential',re.compile(r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})')),('Flutterwave secret',re.compile(r'\bFLWSECK[-_][A-Za-z0-9_-]{16,}')),('Paystack secret',re.compile(r'\bsk_(?:live|test)_[a-fA-F0-9]{30,}'))]
try:
 result=subprocess.run(['git','-C',str(root),'ls-files','--cached','--others','--exclude-standard','-z'],capture_output=True,check=True)
 files=[root/p.decode() for p in result.stdout.split(b'\0') if p]
except (subprocess.CalledProcessError,FileNotFoundError):files=[p for p in root.rglob('*') if p.is_file() and not any(part in blocked_dirs for part in p.relative_to(root).parts)]
findings=[]
for p in files:
 if not p.is_file():continue
 rel=p.relative_to(root)
 if p.suffix.lower() in {'.jks','.keystore','.pem','.p12','.pfx','.key'} or (p.name.startswith('.env') and p.name!='.env.example') or p.name=='local.properties':findings.append((str(rel),'private configuration or credential file'));continue
 if p.stat().st_size>40*1024*1024:findings.append((str(rel),'file exceeds source-package size limit'));continue
 if p.suffix.lower() in {'.png','.webp','.jpg','.jpeg','.gif','.ico','.jar','.zip','.pdf','.ttf','.woff','.woff2','.apk','.aab'}:continue
 try:text=p.read_text()
 except (UnicodeError,OSError):continue
 for label,pattern in patterns:
  if pattern.search(text):findings.append((str(rel),label))
 for match in re.finditer(r'\b(eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,})',text):
  try:
   payload=match.group(1).split('.')[1];claims=json.loads(base64.urlsafe_b64decode(payload+'='*(-len(payload)%4)))
   if claims.get('role') in {'service_role','supabase_admin'}:findings.append((str(rel),'privileged JWT'))
  except (ValueError,UnicodeError):pass
if findings:
 for file,label in sorted(set(findings)):print(f'BLOCKED: {file}: {label}')
 raise SystemExit(1)
print(f'PASS: checked {len(files)} source files; no recognized private credentials or signing material found. This is not a full secret audit.')
