# Post-Game with the sheet's three tabs as they are now: every new link is read as an option of its card and
# behaviour, and points to a published library exercise with the expected name and diagram. Run: python3 check_postgame.py
import json, csv, io, urllib.parse
from playwright.sync_api import sync_playwright
def csv_of(f):
    v = json.load(open(f))["values"]; n = max(map(len, v)); o = io.StringIO()
    csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
TABS = {"Ejercicios": csv_of("lib.json"), "Match Observation": csv_of("cards.json"), "Match Observation Drills": csv_of("drills_after.json")}
new = json.load(open("proposal.json")); R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)))
def serve(route):
    tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
    route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
    # Test-only: the page gets match-observation.js with one line added at the end of its block so the test can read
    # its state (options, library, drillOf). The site's file is not changed.
    src = open("../../match-observation.js", encoding="utf-8").read().rstrip(); assert src.endswith("}")
    probe = src[:-1] + "window.__mo = { opts: () => OPTS, state: () => LIB_STATE, loadLib, drillOf, shownOpt };\n}\n"
    pg.route("**/match-observation.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=probe))
    pg.goto("http://localhost:8765/Ejercicios/match-observation.html"); pg.wait_for_load_state("networkidle")
    pg.evaluate("() => __mo.loadLib()"); pg.wait_for_function("() => __mo.state() !== 'loading' && __mo.opts().length > 0", timeout=20000)
    res = pg.evaluate("""rows => rows.map(r => { const o = __mo.opts().find(o => o.card === r[0] && o.watch === r[1] && o.url === r[3]);
        const d = o && __mo.drillOf(o.url); return { opt: !!o, level: o && o.level, rule: o && o.rule, name: d && d.name, img: d && d.img, visible: d && d.visible, shown: !!o && __mo.shownOpt(o) }; })""", new)
    ok("Post-Game reads all options from the sheet tab", pg.evaluate("__mo.opts().length") == 219, pg.evaluate("__mo.opts().length"))
    for r, x in zip(new, res):
        ok(f"{r[6]} -> {r[0]} #{r[1]} {r[2]}", x["opt"] and x["level"] == r[2] and x["rule"] == r[4] and x["name"] == r[6] and x["visible"] and x["shown"], x)
    ok("no JS errors", not errs, errs[:2]); b.close()
print("\n".join(l for l in R if l.startswith("FAIL")) or "all PASS"); print(len(R), "checks,", sum(l.startswith("FAIL") for l in R), "fails")
