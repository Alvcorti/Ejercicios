# Block 6 (P2): the U11-U12 week 3 tactical focus, separated; and a local preview of the proposed description of
# Pass and Move Profiles (not written to the sheet). Run with the local server on 8765: python3 check_block6.py [main]
import json, csv, io, sys, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
LIB = json.load(open("../block5/lib_20dec.json"))["values"]; DESC = open("proposed_description.txt", encoding="utf-8").read().strip()
# The sheet as read back after the write of 20 Dec (only Ejercicios!D5 differs from lib_20dec.json).
PREVIEW = json.load(open("lib_after_block6.json"))["values"]
assert next(r for r in PREVIEW if r[0] == "Pass and Move Profiles")[3] == DESC
B = "http://localhost:8765/Ejercicios/"
TXT = "Defending from the front, Playing out of the back"
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:300]))
OLDDATA = subprocess.run(["git", "show", "3060882^:methodology-data.js"], capture_output=True, text=True, cwd="../..").stdout if OLD else None
node = lambda f: json.loads(subprocess.run(["node", "-e", f'global.window={{}};require("{f}");console.log(JSON.stringify(window.METHODOLOGY.curriculum))'], capture_output=True, text=True).stdout)
CUR = node("/home/claude/ejercicios/methodology-data.js")
with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(lib):
        def serve(route): route.fulfill(status=200, content_type="text/csv", body=csv_of(lib))
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        if OLD: pg.route("**/methodology-data.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=OLDDATA))
        return ctx, pg, errs
    corner = lambda pg: pg.evaluate("() => { const c = document.querySelector('#weekCards .corner.tac'); return c && { v: c.querySelector('.v').innerHTML, t: c.querySelector('.v').textContent, pct: c.querySelector('.k span:last-child').textContent }; }")
    pcts = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#weekCards .corner .k span:last-child')].map(s => s.textContent)")

    # Session Guide: direct link, reload, chips
    ctx, pg, errs = fresh(LIB)
    pg.goto(B + "methodology.html#guide-2-w3"); pg.wait_for_selector("#weekCards .corner"); pg.wait_for_timeout(300)
    c = corner(pg)
    ok("guide U11-U12 week 3 (direct link): the tactical focus shows both items, separated", c and c["t"] == TXT and "<small>" not in c["v"], c)
    ok("guide U11-U12 week 3: the four areas keep 65 / 20 / 10 / 5 %", pcts(pg) == ["65%", "20%", "10%", "5%"], pcts(pg))
    ok("guide: week 3 is the selected chip", pg.get_attribute('#weekChips [data-i="2"]', "aria-pressed") == "true")
    pg.reload(); pg.wait_for_selector("#weekCards .corner"); pg.wait_for_timeout(300)
    ok("guide: after reload still U11-U12 week 3 with the separated focus", corner(pg)["t"] == TXT and pg.get_attribute('#weekChips [data-i="2"]', "aria-pressed") == "true" and "guide-2-w3" in pg.url, (pg.url, corner(pg)))
    pg.click('#weekChips [data-i="3"]'); pg.wait_for_timeout(150); pg.click('#weekChips [data-i="2"]'); pg.wait_for_timeout(150)
    ok("guide: going to week 4 and back shows week 3 again", corner(pg)["t"] == TXT and pg.url.endswith("#guide-2-w3"), pg.url)
    # every other age and week shows exactly its data (nothing else changed)
    bad = []
    for ai, cur in enumerate(CUR):
        for wi, w in enumerate(cur["weeks"]):
            pg.goto(B + f"methodology.html#guide-{ai}-w{wi + 1}"); pg.wait_for_selector("#weekCards .corner"); pg.wait_for_timeout(60)
            t = corner(pg)["t"]; want = "Review: areas that need extra attention" if "extra attention" in w["tac"].lower() else (w["tac"].split(" · ")[1] + w["tac"].split(" · ")[0] if " · " in w["tac"] else w["tac"])
            if t != want: bad.append((cur["age"], w["w"], t, want))
    ok("guide: every age and week shows its own tactical focus as in the data", not bad, bad[:3])
    # Curriculum
    pg.goto(B + "methodology.html#curriculum-2"); pg.wait_for_timeout(400)
    cells = pg.evaluate("() => [...document.querySelectorAll('table tbody tr')].map(tr => [...tr.cells].map(td => td.textContent))")
    w3 = next((r for r in cells if r and r[0] == "3"), None)
    ok("curriculum U11-U12: week 3 tactical cell is separated", w3 and w3[2] == TXT, w3)
    ok("curriculum U11-U12: the other weeks are as in the data", [r[2] for r in cells if r] == [w["tac"] for w in CUR[2]["weeks"]], [r[2] for r in cells if r][:4])
    pg.goto(B + "methodology.html#curriculum-1"); pg.wait_for_timeout(300)
    cells1 = pg.evaluate("() => [...document.querySelectorAll('table tbody tr')].map(tr => tr.cells[2] && tr.cells[2].textContent)")
    ok("curriculum U9-U10 unchanged", [c for c in cells1 if c is not None] == [w["tac"] for w in CUR[1]["weeks"]], cells1[:3])
    ok("methodology: no JS errors", not errs, errs[:2]); ctx.close()

    if not OLD:
        # Pass and Move Profiles with the sheet as read back after the write
        ctx, pg, errs = fresh(PREVIEW)
        pg.goto(B + "library.html#pass-and-move-profiles"); pg.wait_for_timeout(1500)
        d = pg.evaluate("() => { const el = [...document.querySelectorAll('.desc')].find(x => /Set four cones/.test(x.textContent)); return el ? el.textContent : ''; }")
        ok("library: the card shows the description from the sheet with its paragraphs and coaching points", d.strip() == DESC, d[:200])
        facts = pg.evaluate("() => document.body.innerText")
        ok("library: players 5, 15x15 yds, cones and 2 poles, 10 min, Passing & receiving are unchanged",
           all(x in facts for x in ["15x15 yds", "Cones, 2 poles", "10 min", "Passing & receiving"]), facts[:200])
        # the session PDF splits the coaching points out of the description (same rule as sessions.js splitDesc)
        pts = pg.evaluate("""d => { const m = String(d).split(/\\n?\\s*coaching points\\s*:?\\s*\\n?/i);
            return m.length > 1 ? m.slice(1).join('\\n').split(/\\n/).map(x => x.replace(/^\\s*[-•*·]\\s*/, '').trim()).filter(Boolean) : []; }""", DESC)
        ok("PDF: the three coaching points are read as a list", len(pts) == 3 and pts[0].startswith("Check your shoulder"), pts)
        ok("library: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(R)); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
