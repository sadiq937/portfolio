"""Smoke tests: run `python3 -m http.server 8765` in the site folder, then `python3 tests/smoke.py`."""
import sys, os
from playwright.sync_api import sync_playwright
URL = os.environ.get("SITE_URL", "http://localhost:8765/")
OUT = os.environ.get("SHOTS", "/tmp/shots"); os.makedirs(OUT, exist_ok=True)
fails = []
def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for w, h in [(375, 812), (390, 844), (768, 1024), (1024, 768), (1440, 900), (1920, 1080)]:
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and "ERR_TUNNEL" not in m.text and errs.append(m.text))  # font CDN may be blocked offline
        pg.goto(URL); pg.wait_for_timeout(700)
        sw = pg.evaluate("document.documentElement.scrollWidth")
        check(sw <= w, f"{w}px: no horizontal overflow (scrollWidth={sw})")
        check(not errs, f"{w}px: no console errors {errs[:2]}")
        pg.screenshot(path=f"{OUT}/home_{w}.png")
        pg.close()
    pg = b.new_page(viewport={"width": 1280, "height": 900}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(400)
    # theme toggle
    pg.click("#theme"); check(pg.evaluate("document.documentElement.dataset.theme") == "light", "theme toggles to light")
    pg.screenshot(path=f"{OUT}/light_top.png"); pg.click("#theme")
    # filters
    pg.click("[data-ind='Healthcare']"); n = pg.locator("#minis .mini").count(); check(n == 1, f"industry filter shows 1 healthcare study (got {n})")
    pg.click("[data-ind='All']"); check(pg.locator("#minis .mini").count() == 6, "All shows 6 case studies")
    # architecture explorer
    pg.click("#tab-medallion"); pg.locator("#arch-flow .node").nth(2).click()
    check("Silver" in pg.inner_text("#arch-detail"), "architecture node click updates detail")
    # case studies
    for slug in ["aviation-genai","financial-lakehouse","healthcare-payment-integrity","aviation-data-platform","fraud-streaming","aviation-streaming"]:
        pg.goto(URL + "#case-" + slug); pg.wait_for_timeout(400)
        check(pg.is_visible("#case") and not pg.is_visible("#home"), f"case view renders: {slug}")
        pg.locator("#cs-flow .node").nth(1).click(); check("Step 2" in pg.inner_text("#cs-detail"), f"case diagram interactive: {slug}")
    pg.wait_for_timeout(1300); pg.screenshot(path=f"{OUT}/case_full.png", full_page=True)
    pg.click(".back"); pg.wait_for_timeout(500); check(pg.is_visible("#home"), "back link returns home")
    # lab
    pg.click("#etl-run"); pg.wait_for_timeout(4200); check("Run succeeded" in pg.inner_text("#etl-log"), "ETL simulator completes a run")
    pg.check("#etl-schema"); pg.click("#etl-run"); pg.wait_for_timeout(1800); check("schema" in pg.inner_text("#etl-log").lower(), "ETL schema drift path halts run")
    pg.click("#lt-stream"); pg.wait_for_timeout(800)
    pg.fill("#s-cap", "800"); pg.dispatch_event("#s-cap", "input"); pg.wait_for_timeout(2500)
    check("budget" in pg.inner_text("#s-state") or "full" in pg.inner_text("#s-state"), "streaming sim reacts to low capacity: " + pg.inner_text("#s-state"))
    pg.click("#s-pause"); check(pg.inner_text("#s-pause") == "Resume", "stream pause works")
    pg.click("#lt-rag"); pg.click("[data-q='Can I deflate a hot tire?']"); pg.wait_for_timeout(200)
    check("MM-32-11" in pg.inner_text("#r-ans"), "RAG retrieves tire passage")
    pg.fill("#r-q", "quantum chromodynamics"); pg.click("#r-go"); check("No grounded answer" in pg.inner_text("#r-ans"), "RAG declines when nothing matches")
    pg.click("#lt-code"); pg.click("#c-list [data-i='3']"); check("withWatermark" in pg.inner_text("#c-code"), "code showcase switches snippet")
    pg.locator("#lab").screenshot(path=f"{OUT}/lab.png")
    # resume + links
    r = pg.request.get(URL + pg.get_attribute("[data-resume]", "href")); check(r.ok and r.headers.get("content-type","").startswith("application/pdf"), "résumé PDF is served")
    check(pg.locator("a[href^='mailto:sadiq.sms24@gmail.com']").count() >= 2, "mailto links present")
    check("774" not in pg.content(), "phone number not published")
    # keyboard
    pg.goto(URL); pg.keyboard.press("Tab"); check(pg.evaluate("document.activeElement.className") == "skip", "skip link is first tab stop")
    check(not errs, f"no runtime errors during interaction {errs[:2]}")
    b.close()
print(f"\n{len(fails)} failure(s)"); sys.exit(1 if fails else 0)
