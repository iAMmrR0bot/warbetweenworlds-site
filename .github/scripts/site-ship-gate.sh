#!/usr/bin/env bash
# Pre-push gate for direct ships to iAMmrR0bot/warbetweenworlds-site (live = main via GitHub Pages).
# Usage: bash site-ship-gate.sh path/to/index.html   — exit 1 on any failure; push only on GATE: PASS.
set -u; H="${1:-index.html}"; D="$(cd "$(dirname "$0")" && pwd)"; F=0
python3 - "$H" <<'PY' || F=1
import re,sys,subprocess,hashlib,base64,tempfile,os
h=open(sys.argv[1],encoding='utf-8').read();pins=set(re.findall(r"sha256-([A-Za-z0-9+/=]+)",h.split('\n')[6]))
bl=[m.group(2) for m in re.finditer(r'<script(\s[^>]*)?>(.*?)</script>',h,re.S) if not (m.group(1) and 'src=' in m.group(1))]
bad=[];unp=[]
for i,b in enumerate(bl):
    if base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() not in pins: unp.append(i)
    f=tempfile.NamedTemporaryFile('w',suffix='.js',delete=False);f.write(b);f.close()
    if subprocess.run(['node','--check',f.name],capture_output=True).returncode: bad.append(i)
    os.unlink(f.name)
print(f"blocks {len(bl)} syntax-bad {bad} unpinned {unp} pins {len(pins)}")
sys.exit(1 if bad or unp!=[0] else 0)
PY
node "$D/seat-color-gate.cjs" "$H" || F=1
[ $F -eq 0 ] && echo "GATE: PASS" || { echo "GATE: FAIL"; exit 1; }
