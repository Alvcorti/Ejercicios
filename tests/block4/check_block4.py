# Block 4 (P1): the four behaviours without a visible drill, the local preview of the proposed Game-like options, and
# the Inconsistent + Simpler text. Run with the local server on 8765: python3 check_block4.py [main]
# ("main" = the published match-observation.js). Fictitious team; the three tabs are served locally (copies of 20 Dec,
# identical to 18 Dec); the proposed rows exist only in this preview. Nothing is written to the sheet.
import json, csv, io, sys, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
DRILLS = json.load(open("drills_20dec.json"))["values"]; PROP = json.load(open("proposed_rows.json"))
LIB = csv_of(json.load(open("lib_20dec.json"))["values"]); CARDS = csv_of(json.load(open("cards_20dec.json"))["values"])
NOW = csv_of(DRILLS); PREVIEW = csv_of(DRILLS + [r[:6] for r in PROP])
COV = json.load(open("coverage_drills_20dec.json"))
B = "http://localhost:8765/Ejercicios/match-observation.html"
NEW_TXT = "You rated this Inconsistent. Focus on one cue from the match. Repeat the situation, then check whether the players recognise the cue without a reminder."
NAME = {"6v6-small-sided": "6v6 Small Sided", "high-press-small-sided-game": "High Press Small-Sided Game"}
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:300]))
OLDJS = subprocess.run(["git", "show", "6a0fef5^:match-observation.js"], capture_output=True, text=True, cwd="../..").stdout if OLD else None
with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(drills_csv):
        def serve(route):
            tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
            route.fulfill(status=200, content_type="text/csv", body={"Match Observation": CARDS, "Match Observation Drills": drills_csv}.get(tab, LIB))
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        if OLD: pg.route("**/match-observation.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=OLDJS))
        return ctx, pg, errs
    def open_card(pg, cid, view="post", first=False):
        if first: pg.goto(f"{B}#{view}/{cid}")
        else: pg.evaluate("h => location.hash = h", f"#{view}/{cid}")
        pg.wait_for_function("cid => location.hash.endsWith(cid) && document.querySelector('[data-note]')", arg=cid); pg.wait_for_timeout(150)
        if first: pg.fill("#mTeam", "Test FC (fictitious)"); pg.dispatch_event("#mTeam", "change")
    def rate(pg, w, rating):
        btn = f'[data-rate="{w - 1}"][data-val="{rating}"]'
        if pg.get_attribute(btn, "aria-checked") != "true": pg.click(btn)
        if pg.get_attribute(f'[data-focus="{w - 1}"]', "aria-checked") != "true": pg.click(f'[data-focus="{w - 1}"]')
        pg.wait_for_function("() => !/Checking the library/.test(document.getElementById('moSugg').innerText)"); pg.wait_for_timeout(80)
    sugg = lambda pg: pg.text_content("#moSugg")   # textContent: CSS uppercase doesn't change it
    def dd(pg, label): return pg.evaluate("l => { const t = [...document.querySelectorAll('#moSugg dt')].find(d => d.textContent === l); return t ? t.nextElementSibling.textContent : ''; }", label)
    CASES = [(r[6], r[0], r[3].split("#")[1], r[4], r[5]) for r in PROP]
    AGES = {"u11": ["U11-U12"], "u13": ["U13-U14", "U15-U19"]}

    # 1 · Today (no option visible): an honest message, and the coach can write his own priority
    ctx, pg, errs = fresh(NOW); first = True
    for key, cid, _, _, _ in CASES:
        for age in AGES[cid[:3]]:
            open_card(pg, cid, first=first); first = False
            if pg.input_value("#pAge") != age: pg.select_option("#pAge", age); pg.wait_for_timeout(300)
            for rating in ["Consistent", "Inconsistent", "Not enough opportunities"]:
                rate(pg, 1, rating)
                ok(f"today {key} {age} {rating}: says no drill is published and asks for an own priority",
                   "None of the drills for this behaviour is published in the library right now." in sugg(pg) and "Write your own priority" in sugg(pg), sugg(pg)[:200])
            pg.fill("#moPriority", f"Own priority {key} {age}"); pg.wait_for_timeout(100)
            saved = pg.evaluate("t => Object.keys(localStorage).some(k => k.startsWith('fsc-mo-obs|') && (JSON.parse(localStorage.getItem(k)).data || {}).priority === t)", f"Own priority {key} {age}")
            ok(f"today {key} {age}: the own priority is saved", saved)
    ok("today: no JS errors", not errs, errs[:2]); ctx.close()

    # 2 · Local preview with the four proposed rows (one Game-like option per behaviour)
    ctx, pg, errs = fresh(PREVIEW); first = True
    for key, cid, slug, rule, ask in CASES:
        for age in AGES[cid[:3]]:
            open_card(pg, cid, first=first); first = False
            if pg.input_value("#pAge") != age: pg.select_option("#pAge", age); pg.wait_for_timeout(300)
            for rating, why in [("Consistent", "You rated this Consistent, so this is a game-like drill to test it under more pressure."),
                                ("Inconsistent", "You rated this Inconsistent, but the library has no simpler drill for this behaviour yet. This one is game-like: make it easier (more space, fewer opponents) if your players need it."),
                                ("Not enough opportunities", "The situation didn't happen often enough to judge it, so watch it again in the next game. If you want to train it now, this drill works on it.")]:
                rate(pg, 1, rating); t = sugg(pg)
                href = pg.get_attribute("#moSugg figcaption a", "href") or ""
                ok(f"preview {key} {age} {rating}: {NAME[slug]}, Game-like, its rule and question",
                   pg.inner_text("#moSugg h4") == NAME[slug] and "Game-like" in t and dd(pg, "Rule for this behaviour") == rule and dd(pg, "Ask the players") == f"“{ask}”", (pg.inner_text("#moSugg h4"), dd(pg, "Rule for this behaviour")[:60]))
                ok(f"preview {key} {age} {rating}: the reason fits the only level there is", pg.inner_text(".mowhy") == why, pg.inner_text(".mowhy"))
                ok(f"preview {key} {age} {rating}: the library link opens {slug}", href == f"library.html#{slug}", href)
                ok(f"preview {key} {age} {rating}: Add to next session is offered, no second option", pg.is_visible("#moAddNext") and not pg.query_selector("#moAlt"))
                if rating == "Not enough opportunities": ok(f"preview {key} {age}: Not enough opportunities offers to watch it again", "Watch it again in the next game" in t)
    # Add to next session carries the proposed rule and question into Build my session
    open_card(pg, PROP[2][0]); rate(pg, 1, "Consistent"); pg.click("#moAddNext"); pg.wait_for_url("**/sessions.html#build"); pg.wait_for_selector("#bPin .spin"); pg.wait_for_timeout(500)
    pin = pg.text_content("#bPin"); body = pg.text_content("#bBody")
    ok("preview C: Add to next session fixes High Press Small-Sided Game with its rule and question", "High Press Small-Sided Game" in pin and "Concede space / compact, Watch 1" in pin
       and (PROP[2][4] in body or "isn't" in pin or "can't" in pin), (pin[:200], body[:200]))
    ok("preview: no JS errors", not errs, errs[:2]); ctx.close()

    # 3 · Inconsistent + Simpler: the task-based text on every behaviour with both levels (no promise of fewer players)
    ctx, pg, errs = fresh(NOW); first = True; bad = []
    both = [x for x in COV if x["simpler"] and x["gamelike"]]
    for x in both:
        open_card(pg, x["card"], first=first); first = False
        age = x["age"].split(",")[0].strip()
        if pg.input_value("#pAge") != age: pg.select_option("#pAge", age); pg.wait_for_timeout(250)
        rate(pg, x["watch"], "Inconsistent")
        why = pg.inner_text(".mowhy") if pg.query_selector(".mowhy") else ""
        if why != NEW_TXT or "Simpler" not in pg.text_content("#moSugg .mokick"): bad.append((x["card"], x["watch"], why[:80]))
    ok(f"Inconsistent + Simpler: the new text on all {len(both)} behaviours with both levels", not bad, bad[:4])
    more = [x for x in both if x["firstSimpler"]["min"] and x["firstGame"]["min"] and x["firstSimpler"]["min"] >= x["firstGame"]["min"]]
    ok(f"Inconsistent + Simpler: no 'fewer players' promise on the {len(more)} where Simpler needs as many players or more", len(more) == 16 and not bad, len(more))
    open_card(pg, "u11-12-9v9-attacking-finish"); rate(pg, 1, "Consistent")
    ok("Consistent text unchanged", pg.inner_text(".mowhy") == "You rated this Consistent, so this is a game-like drill to test it under more pressure.", pg.inner_text(".mowhy"))
    rate(pg, 1, "Not enough opportunities")
    ok("Not enough opportunities text unchanged", pg.inner_text(".mowhy").startswith("The situation didn't happen often enough to judge it"), pg.inner_text(".mowhy"))
    ok("text: no JS errors", not errs, errs[:2]); ctx.close()

    # 4 · Pre-Game still shows the two observations only (no suggestions)
    ctx, pg, errs = fresh(PREVIEW); open_card(pg, PROP[0][0], "pre", first=True)
    ok("Pre-Game: two behaviours to watch, no ratings, no suggestions", pg.locator(".mowatch").count() == 2 and not pg.query_selector("[data-rate]") and pg.is_hidden("#moPost"))
    ok("Pre-Game: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(l for l in R if l.startswith("FAIL")) or "all PASS"); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
