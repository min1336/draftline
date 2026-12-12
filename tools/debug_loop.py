#!/usr/bin/env python3
"""Step-by-step debug of the draft loop."""
import os
import pathlib
import subprocess
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PORT = 4173


def wait_port(port, timeout=30):
    import socket

    start = time.time()
    while time.time() - start < timeout:
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return True
        time.sleep(0.2)
    return False


env = dict(os.environ)
env["PATH"] = "/workspace/.tools/node-v22.14.0-linux-x64/bin:" + env.get("PATH", "")
server = subprocess.Popen(["npm", "run", "preview"], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
try:
    assert wait_port(PORT)
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 1440, "height": 940})
        errs = []
        page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        page.wait_for_selector("[data-testid=panel-blue]")
        for i in range(24):
            state = page.evaluate("() => JSON.parse(localStorage.getItem('draftline.v1'))?.draft?.actions ?? []")
            done = page.locator(".step.is-done").count()
            cls = page.locator(".suggest").get_attribute("class") or ""
            items = page.locator("[data-testid=suggestion-list] li").count()
            print(i, "done", done, "actions", len(state), "class", cls, "items", items, "| turn:", page.inner_text(".turn-side").replace("\n", " "))
            if items == 0 and done < 20:
                print("   notice:", page.locator("[data-testid=notice]").count() and page.inner_text("[data-testid=notice]"))
                print("   red slots:", [page.inner_text(f"[data-testid=slot-red-{r}]").replace("\n", " ") for r in ("top","jungle","mid","bot","support")])
                print("   blue slots:", [page.inner_text(f"[data-testid=slot-blue-{r}]").replace("\n", " ") for r in ("top","jungle","mid","bot","support")])
            if done >= 20:
                print("   errors:", errs[-3:])
                break
            if "is-ours" in cls:
                page.locator("[data-testid=suggestion-list] li button").first.click()
            elif "is-theirs" in cls:
                page.click("[data-testid=play-theirs]")
            else:
                print("unexpected class", cls)
                print("   errors:", errs[-3:])
                break
            page.wait_for_timeout(150)
            if i > 17:
                st = page.evaluate("() => JSON.parse(localStorage.getItem('draftline.v1')).draft.actions.map(a => [a.step, a.kind, a.side, a.champ, a.role])")
                print("   actions tail:", st[-6:])
                print("   red slots:", [page.inner_text(f"[data-testid=slot-red-{r}]").replace(chr(10), " ") for r in ("top","jungle","mid","bot","support")])
                print("   errors:", errs[-3:])
                break
        b.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill()
