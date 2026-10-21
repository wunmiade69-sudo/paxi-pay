#!/usr/bin/env python3
"""Compare bundled customer RPC/Edge call names to a reviewed deployed catalog."""
from pathlib import Path
import re,json
root=Path(__file__).resolve().parents[1]
catalog=json.loads((root/'docs/backend_rpc_catalog.json').read_text())
by_name={}
for row in catalog:by_name.setdefault(row['name'],[]).append(row)
calls=set();edges=set()
for file in (root/'site/assets').glob('*.js'):
 text=file.read_text()
 calls.update(re.findall(r'\.rpc\(["\']([^"\']+)',text))
 edges.update(re.findall(r'\.functions\.invoke\(["\']([^"\']+)',text))
missing=sorted(name for name in calls if name not in by_name)
blocked=sorted(name for name in calls if name in by_name and not any(row['authenticated'] for row in by_name[name]))
missing_edges=sorted(name for name in edges if not (root/'supabase/functions'/name).is_dir())
assert not missing,{'missing_rpc':missing}
assert not blocked,{'blocked_customer_rpc':blocked}
assert not missing_edges,{'missing_edge_source':missing_edges}
print(f'PASS: {len(calls)} literal customer RPC names match deployed authenticated grants; {len(edges)} Edge calls have recovered source. This checks connections, not business outcomes.')
