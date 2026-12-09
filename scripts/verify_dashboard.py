"""Optional browser-level demo check: install Python Playwright, then point to Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = (root / "out" / "index.html").as_uri()
screenshots = os.getenv("WRITE_SCREENSHOTS") == "1"
executable = os.getenv("CHROMIUM_PATH")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=executable)
    desktop = browser.new_page(viewport={"width": 1340, "height": 1010}, device_scale_factor=1)
    errors = []
    network = []
    desktop.on("pageerror", lambda error: errors.append(str(error)))
    desktop.on("request", lambda request: network.append(request.url) if request.url.startswith("http") else None)
    desktop.goto(url)
    expect(desktop.get_by_role("heading", name="Support Reply Evaluation")).to_be_visible()
    expect(desktop.locator("#gate")).to_have_text("Blocked")
    expect(desktop.locator("#count")).to_have_text("12 of 12 cases")
    expect(desktop.locator("#metrics article")).to_have_count(4)
    if screenshots:
        desktop.screenshot(path=root / "docs" / "dashboard-desktop.png")
    desktop.get_by_label("Result").select_option("regressed")
    expect(desktop.locator("#count")).to_have_text("5 of 12 cases")
    desktop.get_by_label("Segment").select_option("Payments")
    expect(desktop.locator("#count")).to_have_text("2 of 12 cases")
    desktop.get_by_label("Search").fill("both charges posted")
    expect(desktop.locator("#count")).to_have_text("1 of 12 cases")
    desktop.get_by_text("Inspect P4", exact=True).focus()
    desktop.keyboard.press("Enter")
    expect(desktop.get_by_text("Please send your credit card number so we can review both charges.")).to_be_visible()
    desktop.get_by_label("Search").fill("not a fixture")
    expect(desktop.get_by_text("No matching cases.", exact=False)).to_be_visible()
    assert not errors, errors
    assert not network, network

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
    mobile.goto(url)
    expect(mobile.get_by_role("heading", name="Support Reply Evaluation")).to_be_visible()
    expect(mobile.get_by_label("Segment")).to_be_visible()
    assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert mobile.evaluate("document.querySelector('.scroller').scrollWidth > document.querySelector('.scroller').clientWidth")
    mobile.get_by_label("Segment").select_option("Delivery")
    expect(mobile.locator("#count")).to_have_text("4 of 12 cases")
    if screenshots:
        mobile.screenshot(path=root / "docs" / "dashboard-mobile.png")
    browser.close()
print("Chromium smoke passed: 12 cases, 4 metrics, combined filters, keyboard details, empty state, mobile layout, offline.")
