#!/usr/bin/env python3
import os
import sys
import tokenize
from io import BytesIO

ROOT = 'django_backend'
EXCLUDE_DIRS = {'migrations', '.venv', 'venv', '__pycache__'}

changed = []

def process_file(path):
    try:
        with open(path, 'rb') as f:
            src = f.read()
    except Exception as e:
        print(f"[skip] {path} (read error: {e})")
        return False
    try:
        tokens = list(tokenize.tokenize(BytesIO(src).readline))
    except Exception as e:
        print(f"[skip] {path} (tokenize error: {e})")
        return False
    out_tokens = []
    for tok in tokens:
        toknum = tok.type
        tokval = tok.string
        if toknum == tokenize.COMMENT:
            # strip comment
            continue
        if toknum == tokenize.ENCODING:
            # skip encoding token, we'll write UTF-8
            continue
        out_tokens.append((toknum, tokval))
    try:
        new_src = tokenize.untokenize(out_tokens)
        if isinstance(new_src, str):
            new_bytes = new_src.encode('utf-8')
        else:
            new_bytes = new_src
    except Exception as e:
        print(f"[skip] {path} (untokenize error: {e})")
        return False
    # normalize line endings
    if new_bytes.replace(b'\r\n', b'\n') != src.replace(b'\r\n', b'\n'):
        try:
            with open(path, 'wb') as f:
                f.write(new_bytes)
            return True
        except Exception as e:
            print(f"[skip] {path} (write error: {e})")
            return False
    return False

for dirpath, dirnames, filenames in os.walk(ROOT):
    # prune excluded directories
    parts = set(dirpath.split(os.sep))
    if parts & EXCLUDE_DIRS:
        # if any excluded dir in path, skip
        continue
    # also remove excluded dirs from traversal
    dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
    for fn in filenames:
        if not fn.endswith('.py'):
            continue
        path = os.path.join(dirpath, fn)
        # skip __pycache__ path
        if '__pycache__' in path:
            continue
        ok = process_file(path)
        if ok:
            changed.append(path)

print('\nSummary:')
print(f'Files changed: {len(changed)}')
for p in changed:
    print(p)

if not changed:
    print('No changes made.')
else:
    print('\nNext steps: review changes, then commit if ok:')
    print('  git add -A && git commit -m "Remove # comments from django_backend Python files"')
