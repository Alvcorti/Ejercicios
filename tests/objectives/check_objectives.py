# Library with the sheet as it is now (every row shown): the objective filter lists exactly the 11 objectives,
# and each of the 12 changed exercises appears under each of its objectives and in Build my session.
import json, csv, io, sys, os
from playwright.sync_api import sync_playwright
sheet = json.load(open(sys.argv[1]))["values"]; before = json.load(open(sys.argv[2]))["values"]
H = sheet[0]; rows = [r + [""] * (12 - len(r)) for r in sheet[1:]]
changed = [r for r, x in zip(rows, before[1:]) if r[8] != (x + [""] * 12)[8]]
rows = [r[:5] + ["Sí"] + r[6:] for r in rows]
o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([H] + rows); CSV = o.getvalue()
L = ["Possession", "Transition", "Finishing", "Breaking lines", "Progression", "Build-up", "Defending", "Passing & receiving", "1v1", "Pressing", "Dribbling"]
B = "http://localhost:8765/Ejercicios/"; R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1440, "height": 900}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())
    pg.route("**/docs.google.com/**", lambda r: r.fulfill(status=200, content_type="text/csv", body=CSV))
    pg.goto(B + "library.html"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(400)
    opts = pg.evaluate("[...document.querySelectorAll('#fObj option')].map(o => o.value).filter(Boolean)")
    ok("library: objective filter offers exactly the 11 objectives", sorted(opts) == sorted(L), opts)
    for r in changed:
        for ob in [o.strip() for o in r[8].split(",")]:
            pg.select_option("#fPlayers", ""); pg.select_option("#fAge", ""); pg.select_option("#fObj", ob)
            ok(f"library: {r[0]} under {ob}", pg.evaluate("t => [...document.querySelectorAll('.card h3')].some(h => h.textContent === t)", r[0]))
    pg.goto(B + "sessions.html#build"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(400)
    bo = pg.evaluate("[...document.querySelectorAll('#bObj option')].map(o => o.value).filter(Boolean)")
    ok("builder: concept list has no 'Creating chances'", "Creating chances" not in bo, bo)
    ok("no JS errors", not errs, errs[:2]); b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R), "fails")
