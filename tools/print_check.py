#!/usr/bin/env python3
"""Render the Scout dossier to PDF through the browser's print path and report the page count."""
import os
import pathlib
import socket
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PORT = 4173
OUT = ROOT / "screenshots" / "dossier.pdf"


def wait_port(port, timeout=30):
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
    server = subprocess.Popen(["npm", "run", "preview"], cwd=ROOT, env=env,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        if not wait_port(PORT):
            print("preview did not start")
            return 1
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 900})
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_selector("[data-testid=panel-blue]")
            page.get_by_test_id("tab-scout").click()
            page.wait_for_timeout(500)
            data = page.pdf(path=str(OUT), format="A4", print_background=True)
            pages = data.count(b"/Type /Page") - data.count(b"/Type /Pages")
            print(f"dossier.pdf {len(data)} bytes, {max(pages, 1)} page(s)")
            browser.close()
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    sys.exit(main())
