#!/usr/bin/env python3
"""Local visual check: boot the built app, capture screenshots, collect console errors."""
import os
import pathlib
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PORT = 4173
OUT = ROOT / "screenshots"
OUT.mkdir(exist_ok=True)


def wait_port(port, timeout=30):
    import socket

    start = time.time()
    while time.time() - start < timeout:
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return True
        time.sleep(0.2)
    return False


def main():
    env = dict(os.environ)
    env["PATH"] = "/workspace/.tools/node-v22.14.0-linux-x64/bin:" + env.get("PATH", "")
    server = subprocess.Popen(
        ["npm", "run", "preview"],
        cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    try:
        if not wait_port(PORT):
            print("server did not start")
            print(server.stdout.read().decode()[:2000])
            return 1
        errors = []
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 940})
            page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_selector("[data-testid=panel-blue]", timeout=15000)
            page.screenshot(path=str(OUT / "v3-01-draft-room.png"), full_page=True)
            print("prob:", page.inner_text("[data-testid=prob-value]"))

            # play a few steps to check suggestions + board
            page.fill("[data-testid=champ-search]", "Rell")
            page.keyboard.press("Enter")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / "v3-02-after-first-pick.png"), full_page=True)

            page.click("[data-testid=tab-scout]")
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / "v3-03-scout.png"), full_page=True)

            page.click("[data-testid=tab-series]")
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / "v3-04-series.png"), full_page=True)

            page.click("[data-testid=tab-method]")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / "v3-05-method.png"), full_page=True)

            mobile = browser.new_page(viewport={"width": 390, "height": 844})
            mobile.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            mobile.wait_for_selector("[data-testid=panel-blue]", timeout=15000)
            mobile.screenshot(path=str(OUT / "v3-06-mobile.png"), full_page=True)
            browser.close()
        print("console issues:", len(errors))
        for e in errors[:15]:
            print(" ", e)
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    sys.exit(main())
