#!/usr/bin/env python3
"""Verify a deployed Draftline instance in a real browser."""
import sys
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


def main(url):
    errors = []
    requests_failed = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 940})
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("requestfailed", lambda r: requests_failed.append(f"{r.url} {r.failure}"))
        page.goto(url, wait_until="networkidle")
        page.wait_for_selector("[data-testid=panel-blue]", timeout=30000)
        prob = page.inner_text("[data-testid=prob-value]")
        badge = page.inner_text(".data-badge")
        items = page.locator("[data-testid=suggestion-list] li").count()
        print("probability:", prob, "| suggestions:", items)
        print("data badge:", " ".join(badge.split()))
        page.screenshot(path=str(ROOT / "screenshots" / "live-desktop.png"))

        page.get_by_test_id("tab-scout").click()
        page.wait_for_timeout(600)
        insights = page.locator("[data-testid=insight]").count()
        rows = page.locator(".table-card tbody tr").count()
        print("scout insights:", insights, "table rows:", rows)
        page.screenshot(path=str(ROOT / "screenshots" / "live-scout.png"), full_page=False)

        page.get_by_test_id("tab-series").click()
        page.wait_for_timeout(400)
        cells = page.locator(".plan-table tbody tr").count()
        print("series rows:", cells)

        page.get_by_test_id("tab-draft").click()
        page.get_by_test_id("champ-search").fill("Rell")
        page.get_by_test_id("champ-search").press("Enter")
        page.wait_for_timeout(200)
        step0 = page.inner_text("[data-testid=step-0]")
        print("first step:", " ".join(step0.split()))

        phone = browser.new_page(viewport={"width": 390, "height": 844})
        phone.goto(url, wait_until="networkidle")
        phone.wait_for_selector("[data-testid=panel-blue]")
        overflow = phone.evaluate(
            "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
        )
        print("mobile overflow px:", overflow)
        phone.screenshot(path=str(ROOT / "screenshots" / "live-mobile.png"))
        browser.close()

    print("console errors:", len(errors))
    for e in errors[:6]:
        print("  ", e)
    print("failed requests:", len(requests_failed))
    for r in requests_failed[:6]:
        print("  ", r)
    ok = not errors and not requests_failed and items > 0 and insights >= 3
    print("RESULT:", "ok" if ok else "problems")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"))
