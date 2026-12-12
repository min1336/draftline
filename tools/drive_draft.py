#!/usr/bin/env python3
"""Drive a complete draft in a real browser and report what happened."""
import os
import pathlib
import subprocess
import sys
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


def main():
    env = dict(os.environ)
    env["PATH"] = "/workspace/.tools/node-v22.14.0-linux-x64/bin:" + env.get("PATH", "")
    server = subprocess.Popen(["npm", "run", "preview"], cwd=ROOT, env=env,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        if not wait_port(PORT):
            print("no server")
            return 1
        with sync_playwright() as p:
            b = p.chromium.launch()
            page = b.new_page(viewport={"width": 1440, "height": 940})
            logs = []
            page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.wait_for_selector("[data-testid=panel-blue]")

            steps = 0
            while steps < 20:
                if page.locator("[data-testid=suggestions].is-done").count():
                    break
                turn = page.inner_text(".turn-side")
                ours = page.locator(".suggest").get_attribute("class") or ""
                done_before = page.locator(".step.is-done").count()
                if "is-ours" in ours:
                    btn = page.locator("[data-testid=suggestion-list] li button").first
                    choice = page.locator("[data-testid=suggestion-list] li button strong").first.inner_text()
                    btn.click()
                    print(f"  {steps:02d} {turn:>11} ours -> {choice}")
                else:
                    page.click("[data-testid=play-theirs]")
                    print(f"  {steps:02d} {turn:>11} theirs")
                page.wait_for_timeout(80)
                if page.locator("[data-testid=notice]").count():
                    print("   NOTICE:", page.inner_text("[data-testid=notice]"))
                if page.locator(".step.is-done").count() == done_before:
                    state = page.evaluate("() => JSON.parse(localStorage.getItem('draftline.v1')).draft.actions")
                    for a in state:
                        print("     ", a)
                    print("   no progress; stop")
                    break
                steps += 1

            done = page.locator("[data-testid=suggestions].is-done").count() > 0
            print("complete:", done, "prob:", page.inner_text("[data-testid=prob-value]"),
                  "edge:", page.inner_text("[data-testid=draft-edge]"))
            print("blue slots:", page.inner_text("[data-testid=slot-blue-top]"),
                  "|", page.inner_text("[data-testid=slot-blue-support]"))
            page.screenshot(path=str(ROOT / "screenshots" / "v3-full-draft.png"), full_page=True)

            page.click("[data-testid=next-game]")
            page.wait_for_timeout(200)
            print("fearless:", page.inner_text("[data-testid=fearless-pool]")[:120])
            print("game pill:", page.inner_text(".game-pill")[:60])
            page.screenshot(path=str(ROOT / "screenshots" / "v3-game2.png"), full_page=True)

            # replay a real game
            page.select_option("[data-testid=select-replay]", index=1)
            page.wait_for_timeout(300)
            print("replay prob:", page.inner_text("[data-testid=prob-value]"),
                  "rail done:", page.locator(".step.is-done").count())
            page.screenshot(path=str(ROOT / "screenshots" / "v3-replay.png"), full_page=True)

            # role swap: select a pick, then click another slot
            page.click("[data-testid=slot-blue-mid]")
            page.click("[data-testid=slot-blue-bot]")
            page.wait_for_timeout(100)
            print("after swap mid:", page.inner_text("[data-testid=slot-blue-mid]"),
                  "bot:", page.inner_text("[data-testid=slot-blue-bot]"))

            print("console errors:", len(logs))
            for l in logs[:8]:
                print("  ", l)
            b.close()
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    sys.exit(main())
