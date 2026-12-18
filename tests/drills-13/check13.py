# Each of the 20 exercises with its new data: library filters (players, age, objective, alone and combined) and
# Build my session candidate pool (poolFor, read without changing the generator). Sheet mocked: real tab + data, visible.
import json, csv, io, sys, os
from playwright.sync_api import sync_playwright
sheet = json.load(open(sys.argv[1]))["values"]; new = json.load(open("rows13.json"))
H = sheet[0]; rows = [r + [""] * (12 - len(r)) for r in sheet[1:]]
START = len(rows); rows += [r[:5] + ["Sí"] + r[6:] for r in new]
o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([H] + rows); CSV = o.getvalue()
AG = {"U9-U19": ["U9-U10", "U11-U12", "U13-U14", "U15-U19"], "U11-U19": ["U11-U12", "U13-U14", "U15-U19"]}
OUT = {"U9-U19": "U7-U8", "U11-U19": "U9-U10"}
B = "http://localhost:8765/Ejercicios/"; R = []; table = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1440, "height": 900}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())
    pg.route("**/docs.google.com/**", lambda r: r.fulfill(status=200, content_type="text/csv", body=CSV))
    pg.goto(B + "library.html"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(400)
    def shown(title, players="", age="", obj=""):
        pg.select_option("#fPlayers", players); pg.select_option("#fAge", age); pg.select_option("#fObj", obj)
        return pg.evaluate("t => [...document.querySelectorAll('.card h3')].some(h => h.textContent === t)", title)
    for i, r in enumerate(rows[START:]):
        title, (pl, age, obj) = r[0], r[6:9]; n = int(pl.rstrip("+")); line = {"n": i + 1, "title": title}
        line["players"] = shown(title, str(n)) and shown(title, str(n + 4)) and not shown(title, str(n - 1))
        line["age"] = all(shown(title, age=a) for a in AG[age]) and not shown(title, age=OUT[age])
        objs = [o.strip() for o in obj.split(",") if o.strip()]   # an exercise can have two objectives
        line["objective"] = all(shown(title, obj=o) for o in objs) if objs else None
        line["combined"] = all(shown(title, str(n), a, o) for a in AG[age] for o in (objs or [""]))
        table.append(line)
        ok(f"library #{i+1:02} {title}: players (from {pl}), each age in {age}" + (f", objective {obj}" if obj else ", no objective") + ", combined",
           line["players"] and line["age"] and line["combined"] and line["objective"] is not False, line)
    # Test-only: the page gets sessions.js with one line added at the end of its block, so the test can read the
    # candidate pool (poolFor) exactly as the generator computes it. The site's file is not changed.
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "sessions.js"), encoding="utf-8").read().rstrip()
    assert src.endswith("}")
    probe = src[:-1] + "window.__fsc = { poolFor, readForm };\n}\n"
    pg.route("**/sessions.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=probe))
    pg.goto(B + "sessions.html#build"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(400)
    for i, r in enumerate(rows[START:]):
        title, (pl, age, obj) = r[0], r[6:9]; n = int(pl.rstrip("+"))
        res = []
        for a in AG[age]:
            for o_ in [o.strip() for o in obj.split(",") if o.strip()] + [""]:
                pg.select_option("#bAge", a); pg.select_option("#bPlayers", str(n)); pg.select_option("#bObj", o_)
                res.append(pg.evaluate("t => { const f = __fsc.readForm(); return __fsc.poolFor(f.obj ? 'match' : 'any', f).some(e => e.name === t); }", title))
        fewer = False
        if n - 1 >= 4:          # the builder offers 4 to 24 players
          pg.select_option("#bAge", AG[age][0]); pg.select_option("#bPlayers", str(n - 1)); pg.select_option("#bObj", "")
          fewer = pg.evaluate("t => { const f = __fsc.readForm(); return __fsc.poolFor('any', f).some(e => e.name === t); }", title)
        table[i]["builder"] = all(res); table[i]["builder_fewer_players"] = fewer
        ok(f"builder #{i+1:02} {title}: candidate for every age in range with {n} players" + (f", concept {obj} and any concept" if obj else ", any concept"), all(res) and not fewer, res)
    ok("no JS errors", not errs, errs[:2]); b.close()
json.dump(table, open("filters13.json", "w"), indent=1)
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R), "fails")
