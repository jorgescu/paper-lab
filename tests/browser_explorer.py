"""browser_explorer.py — offline browser verification for the Unified Trace
Explorer. Mirrors tests/browser.py conventions: a real
Chromium, a file:// load of the built single file, pageerror/console-error
capture, fits() (no horizontal overflow) at desktop and mobile widths, the
full keyboard model, filter/search/causal/import exercise, an injection-safety
check (imported markup must render as text) and optional SHOTS screenshots.

Run from the paper-lab root:
  python tests/browser_explorer.py
  CHROMIUM=<path> python tests/browser_explorer.py   # explicit browser binary
  SHOTS=shots python tests/browser_explorer.py       # save screenshots
"""
import json, os, re, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def log(*a):
    print(*a, flush=True)

ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "trace-explorer" / "dist" / "index.html").resolve().as_uri()
SHOTS = os.getenv("SHOTS")

def exercise(page, w):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == "error" else None)
    page.set_default_timeout(12000)
    page.goto(PAGE)
    assert not errors, errors
    loc = page.locator

    def fits(tag=""):
        probe(tag or w)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (w, "overflow")

    def probe(tag):
        if page.evaluate("document.documentElement.scrollWidth") > page.evaluate("innerWidth"):
            info = page.evaluate("""(w) => {
              const out = [];
              for (const el of document.querySelectorAll('*')) {
                const r = el.getBoundingClientRect();
                if (r.right > w + 0.5) {
                  out.push({ tag: el.tagName.toLowerCase(), id: el.id || null,
                    cls: String(el.className.baseVal ?? el.className ?? '').slice(0, 60),
                    right: Math.round(r.right), width: Math.round(r.width),
                    text: (el.textContent || '').trim().slice(0, 40) });
                }
              }
              return out.slice(0, 15);
            }""", w)
            raise AssertionError((w, tag, info))

    def snap(tag=""):
        if SHOTS:
            page.evaluate("window.scrollTo(0,0)")
            page.screenshot(path=f"{SHOTS}/explorer{tag}-{w}.png")

    def tab(name):
        # Narrow viewports show one panel at a time through the tab strip
        # (explorer.css); desktop shows all panels and the strip is hidden.
        # Real clicks transfer focus away from the search input before
        # hiding it. A synthetic click can leave it focused until repaint.
        strip = loc("#tabStrip")
        if strip.is_visible():
            strip.get_by_role("button", name=name, exact=True).click()

    def detail_text():
        tab("Event")
        # The header lives in #detailLabel, outside the #detail body.
        return loc("#detailLabel").inner_text() + "\n" + loc("#detail").inner_text()

    def timeline_count():
        tab("Timeline")
        return loc("#timeline .tl button").count()

    def timeline_text():
        tab("Timeline")
        return loc("#timeline").inner_text()

    def focus_search():
        page.keyboard.press("/")
        expect(loc("#search")).to_be_focused()

    fits()
    # Skip link is the first keyboard stop (identity chrome convention).
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.className") == "skip"
    page.keyboard.press("Enter")
    page.evaluate("document.activeElement.blur()")
    snap()
    log("  initial render ok")

    # Three genuine built-in examples, each with a populated timeline.
    tabs = loc("#traceTabs button")
    assert tabs.count() == 3, "expected three built-in traces"
    domains = []
    for i in range(3):
        tabs.nth(i).click()
        assert "of" in loc("#timelineLabel").inner_text()
        assert timeline_count() > 0, f"trace {i} empty"
        tab("Clock")
        domains.append(loc("#clockLabel").inner_text())
        tab("Timeline")
        fits(f"trace{i}")
    assert len(set(domains)) == 3, f"clock domains conflated: {domains}"
    log("  three built-in traces ok")

    # The agent trace (third tab) exercises causal navigation.
    log("  starting causal section")
    tabs.nth(2).click()
    log("    agent tab clicked")
    tab("Clock")
    log("    clock tab ok")
    assert "agent" in loc("#clockLabel").inner_text()
    tab("Timeline")
    total = timeline_count()
    log(f"    timeline count {total}")
    assert total > 0
    page.keyboard.press("ArrowRight")
    assert loc("#cursor").inner_text() == f"2/{total}"
    # The ledger records parents on its tool-related events, not on the
    # first rows: navigate to the first event that actually has one.
    agent_trace = json.loads((ROOT / "trace-explorer" / "examples"
                              / "agent-geometry-contradiction.json").read_text(encoding="utf-8"))
    first_parent = next(i for i, ev in enumerate(agent_trace["events"]) if ev.get("causal_parent"))
    log(f"    clicking timeline row {first_parent}")
    loc("#timeline .tl button").nth(first_parent).click()
    log("    row clicked")
    assert re.search(r"Event e\d+", detail_text()), "detail must show the selected event"
    causal = loc("#detail .causal button")
    assert causal.count() >= 1, "ledger events must expose causal links"
    log("    clicking causal link")
    causal.first.click()
    log("    causal link clicked")
    assert re.search(r"Event e\d+", detail_text())
    # Keyboard: End/Home clamp, Space plays and pauses.
    page.keyboard.press("End")
    assert loc("#cursor").inner_text() == f"{total}/{total}"
    page.keyboard.press("Home")
    assert loc("#cursor").inner_text() == f"1/{total}"
    page.keyboard.press(" ")
    assert loc("#play").get_attribute("aria-pressed") == "true"
    expect(loc("#cursor")).not_to_have_text(f"1/{total}", timeout=5000)
    page.keyboard.press(" ")
    assert loc("#play").get_attribute("aria-pressed") == "false"
    snap("-causal")

    # State-transition inspection (faultline journal rows carry state).
    tabs.nth(1).click()
    page.keyboard.press("Home")
    assert "state transition" in detail_text()
    log("  causal + playback ok")

    # Toggling a filter twice must restore all events and retain focus.
    tab("Filters")
    chips = loc("#typeFilters .chips button")
    assert chips.count() >= 2
    full = loc("#timeline .tl button").count()
    chips.first.focus()
    page.keyboard.press("Enter")
    assert 0 < loc("#timeline .tl button").count() < full
    assert chips.first.evaluate("el => el === document.activeElement")
    page.keyboard.press("Enter")
    assert loc("#timeline .tl button").count() == full
    page.evaluate("document.activeElement && document.activeElement.blur()")
    focus_search()
    page.keyboard.type("zzz-no-such-event")
    assert timeline_count() == 0
    assert "No visible event" in detail_text()
    # Mobile panel changes moved focus. Desktop kept the search field
    # active, so typing "/" there would append to the query.
    if loc("#tabStrip").is_visible():
        focus_search()
    expect(loc("#search")).to_be_focused()
    expect(loc("#search")).to_have_value("zzz-no-such-event")
    page.keyboard.press("Escape")
    assert page.evaluate("document.getElementById('search').value") == ""
    assert timeline_count() == full
    page.evaluate("document.activeElement && document.activeElement.blur()")

    # Provenance: instrument, full 40-hex revision, evidence.
    tab("Provenance")
    prov = loc("#provenance").inner_text()
    assert re.search(r"\b[0-9a-f]{40}\b", prov), "revision missing from provenance"
    assert "evidence" in prov.lower()

    # Import: a valid envelope is accepted; invalid JSON is rejected as
    # text; injected markup renders as text only, never as an element.
    log("  filters + search ok")
    good = json.loads((ROOT / "trace-explorer" / "examples" / "agent-geometry-contradiction.json").read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory() as d:
        good_path = Path(d) / ("trace_" + "abcdefgh" * 12 + ".json")
        good_path.write_text(json.dumps(good))
        tab("Import")
        loc("#importFile").set_input_files(str(good_path))
        log("    good file selected")
        expect(loc("#importMsg")).to_have_text(re.compile(r"^Accepted"))
        assert "Accepted" in loc("#importMsg").inner_text()
        fits("long imported filename")
        assert loc("#traceTabs button").count() == 4
        bad_path = Path(d) / "bad.json"
        bad_path.write_text("{not valid json")
        loc("#importFile").set_input_files(str(bad_path))
        expect(loc("#importMsg")).to_have_text(re.compile(r"^Rejected"))
        assert "Rejected" in loc("#importMsg").inner_text()
        evil = json.loads(json.dumps(good))
        evil["events"][0]["label"] = '<img src=x onerror=alert(1)>XSS-CANARY'
        evil_path = Path(d) / "evil.json"
        evil_path.write_text(json.dumps(evil))
        loc("#importFile").set_input_files(str(evil_path))
        log("    evil file selected")
        expect(loc("#importMsg")).to_have_text(re.compile(r"^Accepted"))
        assert "Accepted" in loc("#importMsg").inner_text()
        log("    evil accepted")
        # The imported trace is selected: its label appears as text and no
        # img element exists anywhere in the document.
        assert page.evaluate("document.querySelectorAll('img').length") == 0, "imported markup executed"
        assert "XSS-CANARY" in timeline_text() or "XSS-CANARY" in detail_text()
        snap("-import")
    assert not errors, errors
    log(f"width {w}: OK")

with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True) as browser:
        for width in [320, 360, 390, 1366]:
            page = browser.new_page(
                viewport={"width": width, "height": 976 if width > 650 else 844},
                reduced_motion="reduce", offline=True)
            exercise(page, width)
            page.close()
log("Explorer browser verification passed")
