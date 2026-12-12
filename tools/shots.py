#!/usr/bin/env python3
"""Capture the submission screenshots from a production build."""
import os
import pathlib
import subprocess
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "screenshots"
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


def our_turn(page):
    cls = page.locator(".suggest").first.get_attribute("class") or ""
    return "is-ours" in cls


def step_once(page):
    if our_turn(page):
        page.locator("[data-testid=suggestion-list] li button").first.click()
    else:
        page.get_by_test_id("play-theirs").click()
    page.wait_for_timeout(90)


def main():
    env = dict(os.environ)
    env["PATH"] = "/workspace/.tools/node-v22.14.0-linux-x64/bin:" + env.get("PATH", "")
    server = subprocess.Popen(["npm", "run", "preview"], cwd=ROOT, env=env,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        if not wait_port(PORT):
            print("preview did not start")
            return 1
        OUT.mkdir(exist_ok=True)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 1500, "height": 980}, device_scale_factor=1)
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_selector("[data-testid=panel-blue]")
            page.screenshot(path=str(OUT / "01-draft-room.png"))

            # ten steps in: bans done, picks running
            for _ in range(9):
                step_once(page)
            page.screenshot(path=str(OUT / "02-draft-mid.png"))

            # finish the draft
            for _ in range(20):
                if page.locator("[data-testid=suggestions].is-done").count():
                    break
                step_once(page)
            page.screenshot(path=str(OUT / "03-draft-complete.png"))

            # scout against T1
            t1 = page.locator('[data-testid=select-opp-team] option', has_text="T1").first.get_attribute("value")
            page.get_by_test_id("select-opp-team").select_option(t1)
            page.get_by_test_id("tab-scout").click()
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / "04-scout.png"), full_page=True)

            page.get_by_test_id("tab-series").click()
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / "05-series.png"), full_page=True)

            page.get_by_test_id("tab-method").click()
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / "06-method.png"), full_page=True)

            phone = browser.new_page(viewport={"width": 390, "height": 844})
            phone.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            phone.wait_for_selector("[data-testid=panel-blue]")
            phone.screenshot(path=str(OUT / "07-mobile.png"), full_page=True)
            browser.close()
        print("screenshots written to", OUT)
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    raise SystemExit(main())
