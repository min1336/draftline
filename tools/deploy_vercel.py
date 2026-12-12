#!/usr/bin/env python3
"""Deploy the built site (`dist/`) to Vercel through the REST API.

The token is read from the environment (VERCEL_TOKEN) and is never printed.
Usage: VERCEL_TOKEN=... python3 tools/deploy_vercel.py [--name draftline]
"""
import argparse
import base64
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def api(token, method, path, data=None):
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(
        "https://api.vercel.com" + path,
        method=method,
        data=body,
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode()[:1200]
        sys.stderr.write(f"HTTP {e.code} {method} {path}\n{detail}\n")
        raise


def collect():
    files = []
    total = 0
    for path in sorted(DIST.rglob("*")):
        if path.is_dir():
            continue
        rel = path.relative_to(DIST).as_posix()
        data = path.read_bytes()
        total += len(data)
        files.append({"file": rel, "data": base64.b64encode(data).decode(), "encoding": "base64"})
    return files, total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", default="draftline")
    ap.add_argument("--team", default=os.environ.get("VERCEL_TEAM", ""))
    args = ap.parse_args()

    token = os.environ.get("VERCEL_TOKEN")
    if not token:
        print("VERCEL_TOKEN is not set", file=sys.stderr)
        return 2
    if not DIST.exists():
        print("dist/ missing — run npm run build first", file=sys.stderr)
        return 2

    files, total = collect()
    print(f"uploading {len(files)} files, {total/1e6:.2f} MB")
    payload = {
        "name": args.name,
        "target": "production",
        "files": files,
        "projectSettings": {"framework": None, "buildCommand": None, "installCommand": None},
    }
    suffix = f"?teamId={args.team}" if args.team else ""
    dep = api(token, "POST", "/v13/deployments" + suffix, payload)
    dep_id, url = dep["id"], dep.get("url")
    print("created", dep_id, url, dep.get("readyState"))
    for _ in range(60):
        time.sleep(5)
        cur = api(token, "GET", f"/v13/deployments/{dep_id}{suffix}")
        state = cur.get("readyState")
        if state in ("READY", "ERROR", "CANCELED"):
            print(json.dumps({
                "state": state,
                "url": cur.get("url"),
                "alias": cur.get("alias"),
                "error": cur.get("errorMessage"),
            }, indent=2))
            return 0 if state == "READY" else 1
    print("timeout waiting for deployment")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
