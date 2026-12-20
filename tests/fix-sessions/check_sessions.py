# Block 2 (P0): templates and examples never reach coaches (home link, week, picker, direct link, print, Ctrl/Cmd+P).
# Run with the local server on 8765: python3 check_sessions.py [main]   ("main" = the published sessions.js and sheet.js)
# Sheet answers are served locally: the real library (lib.json) and fictitious Sesiones tabs below. "Today" is fixed.
import json, csv, io, sys, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
LIB = csv_of(json.load(open("lib.json"))["values"]); CARDS = csv_of(json.load(open("cards.json"))["values"]); DRILLS = csv_of(json.load(open("drills_after.json"))["values"])
H = ["Edad", "Semana", "Fecha inicio", "Título", "Objetivo", "Ejercicio 1", "Ejercicio 2", "Ejercicio 3", "Ejercicio 4", "Ejercicio 5", "Notas", "Visible"]
# The audited template row, still Visible = Sí: the code must keep it out by itself.
TEMPLATE = ["U11-U12", "1", "2026-12-07", "EXAMPLE · Building out from the back", "Build-up", "Rondo 4v2", "Possession 7v5 Switch to Progress", "3v2 Build Up", "Build Up 9v9 Situation", "", "Example row: edit it with your real session or delete it.", "Sí"]
PREV = ["U11-U12", "2", "2026-11-30", "Pressing from the front", "Pressing", "Rondo 4v2", "High Press Small-Sided Game", "", "", "", "Bring four mini goals.", "Sí"]
CUR = ["U11-U12", "3", "2026-12-14", "Playing out from the back", "Build-up", "Rondo 4v2", "3v2 Build Up", "7v5 Build-Up Using Fullbacks", "", "", "", "Sí"]
LOST = ["U11-U12", "3", "2026-12-14", "Build-up with the keeper", "Build-up", "Rondo 4v2", "3v2 Build Up", "Build Up 9v9 Situation", "", "", "", "Sí"]
HE = H + ["Estado"]
VARIANTS = [HE,
  ["U11-U12", "3", "2026-12-14", "EJEMPLO · Salida de balón", "Build-up", "Rondo 4v2", "", "", "", "", "Plantilla interna", "Sí", ""],
  ["U13-U14", "3", "2026-12-14", "Ejemplo de presión alta", "Pressing", "High Press Small-Sided Game", "", "", "", "", "", "Sí", ""],
  ["U15-U19", "3", "2026-12-14", "Pressing: an example from the final", "Pressing", "High Press Small-Sided Game", "", "", "", "", "", "Sí", ""],
  ["U9-U10", "3", "2026-12-14", "Draft for next week", "Finishing", "Rondo 4v2", "", "", "", "", "", "Sí", "Borrador"],
  ["U9-U10", "2", "2026-12-07", "Model session", "Finishing", "Rondo 4v2", "", "", "", "", "", "Sí", "Example"],
  ["U9-U10", "1", "2026-11-30", "Older session without status", "Finishing", "Rondo 4v2", "", "", "", "", "", "Sí", ""],
  ["U7-U8", "3", "2026-12-14", "Published with status", "Possession", "Rondo 4v2", "", "", "", "", "", "Sí", "Publicado"],
  ["U7-U8", "2", "2026-12-07", "Unknown status", "Possession", "Rondo 4v2", "", "", "", "", "", "Sí", "Pendiente"]]
SHEETS = {"A": [H, TEMPLATE], "A2": [H, TEMPLATE[:-1] + ["No"]], "B": [H, TEMPLATE, PREV], "C": [H, TEMPLATE, PREV, CUR], "D": VARIANTS, "E": [H, LOST]}
SECRET = ["Building out from the back", "Example row", "EXAMPLE ·", "EJEMPLO ·", "Salida de balón", "Plantilla interna"]
B = "http://localhost:8765/Ejercicios/"
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:300]))
git = lambda f: subprocess.run(["git", "show", "3fa8e13^:" + f], capture_output=True, text=True, cwd="../..").stdout
OLDJS = {"sessions.js": git("sessions.js"), "sheet.js": git("sheet.js")} if OLD else {}

with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(sheet):
        se = csv_of(SHEETS[sheet])
        def serve(route):
            tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
            route.fulfill(status=200, content_type="text/csv", body={"Sesiones": se, "Match Observation": CARDS, "Match Observation Drills": DRILLS}.get(tab, LIB))
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        ctx.add_init_script("window.FSC_NOW = '2026-12-16T18:00:00Z';"
            "window.__printed = null; window.print = () => { const s = document.getElementById('printSheet'); window.__printed = s ? s.innerText : ''; };")
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        js = lambda src: (lambda r: r.fulfill(status=200, content_type="application/javascript", body=src))
        for f, src in OLDJS.items(): pg.route(f"**/{f}*", js(src))
        return ctx, pg, errs
    def week(pg, h):
        pg.goto(B + "sessions.html" + h); pg.wait_for_function("() => { const w = document.getElementById('weekBody'); return w && /There is no|shead|Couldn/.test(w.innerHTML); }", timeout=15000)
        pg.wait_for_timeout(150)
    body = lambda pg: pg.inner_text("body")
    leaks = lambda t: [s for s in SECRET if s in t]
    picker = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#weekPick option')].map(o => o.value)")
    def ctrlp(pg):
        t = pg.evaluate("() => { dispatchEvent(new Event('beforeprint')); return document.getElementById('printSheet').innerText; }")
        pg.evaluate("() => dispatchEvent(new Event('afterprint'))"); return t

    # A · the template is the only row (as audited: still Visible = Sí)
    for sheet in ("A", "A2"):
        ctx, pg, errs = fresh(sheet); tag = f"{sheet} (template only{', Visible = No' if sheet == 'A2' else ', Visible = Sí'})"
        pg.goto(B + "index.html"); pg.click("a[href='sessions.html#week']")
        pg.wait_for_function("() => /There is no|shead|Couldn/.test((document.getElementById('weekBody') || {}).innerHTML || '')", timeout=15000)
        ok(f"{tag}: from the home page, U11-U12 shows the empty state", "There is no session published for U11-U12 yet." in pg.inner_text("#weekBody"), pg.inner_text("#weekBody"))
        ok(f"{tag}: nothing of the template on the page", not leaks(body(pg)), leaks(body(pg)))
        ok(f"{tag}: no picker and no print button", pg.is_hidden("#weekPrint") and not picker(pg), picker(pg))
        week(pg, "#week-2/2026-12-07")
        ok(f"{tag}: the direct link to the template shows the empty state", "There is no session published for U11-U12 yet." in pg.inner_text("#weekBody") and not leaks(body(pg)), pg.inner_text("#weekBody"))
        t = ctrlp(pg)
        ok(f"{tag}: Ctrl/Cmd+P prints the empty-state message, not the template", "There is no session published for U11-U12" in t and not leaks(t), t[:200])
        ok(f"{tag}: no JS errors", not errs, errs[:2]); ctx.close()

    # B · template + an earlier real week
    ctx, pg, errs = fresh("B"); week(pg, "#week-2")
    w = pg.inner_text("#weekBody")
    ok("B: the latest real session is shown as latest published, not as this week", "There is no session for this week (Dec 14–20, 2026) yet." in w and "Pressing from the front" in w, w[:300])
    ok("B: the picker only offers the real week", picker(pg) == ["2026-11-30"], picker(pg))
    ok("B: nothing of the template on the page", not leaks(body(pg)), leaks(body(pg)))
    pg.click("#weekPrint"); pg.wait_for_function("() => window.__printed !== null", timeout=12000); t = pg.evaluate("window.__printed")
    ok("B: Print prints the real session only", "Pressing from the front" in t and not leaks(t), t[:200])
    week(pg, "#week-2/2026-12-07"); w = pg.inner_text("#weekBody")
    ok("B: the direct link to the template says it isn't available and shows the latest real session", "The session in this link (week of Dec 7–13, 2026) isn't available." in w and "Pressing from the front" in w and not leaks(body(pg)), w[:300])
    t = ctrlp(pg); ok("B: Ctrl/Cmd+P from that link prints the real session", "Pressing from the front" in t and not leaks(t), t[:200])
    ok("B: no JS errors", not errs, errs[:2]); ctx.close()

    # C · template + earlier week + this week; printing while switching between the week and an own plan
    ctx, pg, errs = fresh("C"); week(pg, "#week-2"); w = pg.inner_text("#weekBody")
    ok("C: this week's real session is shown", "Playing out from the back" in w and "This week" in w and "There is no session for this week" not in w, w[:300])
    ok("C: the picker offers this week and the earlier week only", picker(pg) == ["2026-12-14", "2026-11-30"], picker(pg))
    week(pg, "#week-2/2026-11-30"); w = pg.inner_text("#weekBody")
    ok("C: a direct link to the earlier real week still works", "Pressing from the front" in w and "You are looking at an earlier week." in w and "isn't available" not in w, w[:300])
    week(pg, "#week-2/2026-12-07"); w = pg.inner_text("#weekBody")
    ok("C: the direct link to the template shows this week's session instead", "isn't available" in w and "Playing out from the back" in w and not leaks(body(pg)), w[:300])
    week(pg, "#week-2"); t1 = ctrlp(pg)
    pg.evaluate("() => location.hash = '#build'"); pg.wait_for_timeout(300)
    pg.select_option("#bAge", "U11-U12"); pg.select_option("#bPlayers", "12"); pg.select_option("#bObj", "Build-up")
    pg.click("#bForm [type=submit]"); pg.wait_for_timeout(500)
    for i in range(pg.locator("[data-org]").count()):   # how all 12 players take part, when an exercise needs fewer
        pg.locator("[data-org]").nth(i).select_option(index=1); pg.wait_for_timeout(150)
    t2 = ctrlp(pg)
    pg.evaluate("() => window.__printed = null"); pg.click("#bPrint"); pg.wait_for_function("() => window.__printed !== null", timeout=12000); t3 = pg.evaluate("window.__printed")
    pg.evaluate("() => location.hash = '#week-2'"); pg.wait_for_timeout(400); t4 = ctrlp(pg)
    pg.evaluate("() => window.__printed = null"); pg.click("#weekPrint"); pg.wait_for_function("() => window.__printed !== null", timeout=12000); t5 = pg.evaluate("window.__printed")
    ok("C: Ctrl/Cmd+P on the week prints the week", "Playing out from the back" in t1, t1[:120])
    ok("C: Ctrl/Cmd+P on the own plan prints the own plan, not the week", "Playing out from the back" not in t2 and "Session plan" in t2 and "12 players" in t2, t2[:160])
    ok("C: Print on the own plan prints the own plan", "Playing out from the back" not in t3 and "12 players" in t3, t3[:160])
    ok("C: back on the week, Ctrl/Cmd+P and Print print the week again", "Playing out from the back" in t4 and "Playing out from the back" in t5, (t4[:80], t5[:80]))
    ok("C: no output contains the template", not any(leaks(t) for t in (t1, t2, t3, t4, t5)), [leaks(t) for t in (t1, t2, t3, t4, t5)])
    ok("C: no JS errors", not errs, errs[:2]); ctx.close()

    # D · the Estado column and titles that only mention the words
    ctx, pg, errs = fresh("D")
    week(pg, "#week-2"); ok("D: an EJEMPLO · template is never shown (U11-U12 empty)", "There is no session published for U11-U12 yet." in pg.inner_text("#weekBody") and not leaks(body(pg)), pg.inner_text("#weekBody")[:200])
    week(pg, "#week-3"); ok("D: 'Ejemplo de presión alta' (the word, not the prefix) is shown", "Ejemplo de presión alta" in pg.inner_text("#weekBody"), pg.inner_text("#weekBody")[:200])
    week(pg, "#week-4"); ok("D: 'Pressing: an example from the final' is shown", "Pressing: an example from the final" in pg.inner_text("#weekBody"), pg.inner_text("#weekBody")[:200])
    week(pg, "#week-1"); w = pg.inner_text("#weekBody")
    ok("D: Estado Borrador and Example are not shown; the older row without status is", "Older session without status" in w and "Draft for next week" not in body(pg) and "Model session" not in body(pg), w[:300])
    ok("D: the U9-U10 picker only offers the published row", picker(pg) == ["2026-11-30"], picker(pg))
    week(pg, "#week-0"); w = pg.inner_text("#weekBody")
    ok("D: Estado Publicado is shown as this week's session", "Published with status" in w and "This week" in w, w[:200])
    ok("D: an unknown Estado still counts as published (listed by the content check)", picker(pg) == ["2026-12-14", "2026-12-07"], picker(pg))
    ok("D: no JS errors", not errs, errs[:2]); ctx.close()

    # E · a real session that loses an exercise after publishing keeps its warning, on screen and in the PDF
    ctx, pg, errs = fresh("E"); week(pg, "#week-2"); w = pg.inner_text("#weekBody")
    ok("E: the incomplete-plan warning is shown", "Incomplete plan: 1 of 3 exercises aren't available in the library right now (Build Up 9v9 Situation)." in w, w[:300])
    t = ctrlp(pg)
    ok("E: the PDF keeps the warning and marks the plan INCOMPLETE", "INCOMPLETE" in t and "Incomplete plan: 1 of 3" in t, t[:300])
    ok("E: no JS errors", not errs, errs[:2]); ctx.close()

    # Content check: what coaches see, row by row
    if not OLD:
        for sheet, want in [("C", {2: "No · template", 3: "Yes · from the week of 2026-11-30", 4: "Yes · from the week of 2026-12-14"}),
                            ("A2", {2: "No · Visible = No"}),
                            ("D", {2: "No · template", 3: "Yes", 4: "Yes", 5: "No · Estado: draft", 6: "No · Estado: example", 7: "Yes", 8: "Yes", 9: "isn't a known value"})]:
            ctx, pg, errs = fresh(sheet); pg.goto(B + "content-check.html")
            pg.wait_for_function("() => /Weekly sessions: what coaches see/.test(document.body.innerText)", timeout=20000)
            rows = pg.evaluate("""() => { const h = [...document.querySelectorAll('h2')].find(x => x.textContent === 'Weekly sessions: what coaches see');
                return [...h.parentElement.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(c => c.innerText)); }""")
            got = {int(r[0]): r[5] for r in rows}
            ok(f"content check {sheet}: each row says whether coaches see it and why", all(k in got and v in got[k] for k, v in want.items()), got)
            if sheet == "D":
                head = pg.inner_text("#ccOut p")
                ok("content check D: the unknown Estado counts as an incident", "incident" in head, head[:120])
            ok(f"content check {sheet}: the privacy warning about the public CSV is shown", "never write private comments" in body(pg))
            ok(f"content check {sheet}: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(R)); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
