# Block 3 (P1): the block fixed from Post-Game counts towards the concept when it works on it (screen and PDF alike).
# Run with the local server on 8765: python3 check_pinned.py [main]   ("main" = the published sessions.js)
# Isolated browser profile per case, fictitious team; the three sheet tabs are served locally (real library of 18 Dec).
import json, csv, io, re, sys, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
LIBV = json.load(open("lib.json"))["values"]
TABS = {"Ejercicios": csv_of(LIBV), "Match Observation": csv_of(json.load(open("cards.json"))["values"]),
        "Match Observation Drills": csv_of(json.load(open("drills_after.json"))["values"]), "Sesiones": csv_of([["Edad", "Semana", "Fecha inicio", "Título", "Ejercicio 1", "Visible"]])}
EXS = {r[0]: dict(zip(["name", "cat", "img", "desc", "vid", "vis", "players", "age", "obj", "space", "equip", "dur"], r + [""] * 12)) for r in LIBV[1:]}
B = "http://localhost:8765/Ejercicios/"
CARD = "u11-12-9v9-attacking-build-play"
PIN = {"id": "3v2-build-up", "name": "3v2 Build Up", "card": CARD, "age": "U11-U12", "principle": "Build play", "watch": "2",
       "behaviour": "When the ball is in the middle of our first third, do the outside backs (2/3) open wide beyond the opponent's first line of pressure before the central pass is closed?",
       "level": "Game-like", "rule": "The outside back starts inside, next to the centre back, and opens wide only once the goalkeeper has the ball. A goal counts double if he received outside the first presser.",
       "ask": "When is the right moment to open wide: before or after the middle is closed?", "alts": [], "fresh": False, "added": 1}
F12 = {"age": "U11-U12", "players": "12", "obj": "Build-up", "n": 3}
SAVED = {"applied": F12, "form": F12, "target": "", "items": [
    {"id": "3v2-build-up", "name": "3v2 Build Up", "kind": "pinned", "org": ""},
    {"id": "build-up-7v5-using-full-backs", "name": "7v5 Build-Up Using Fullbacks", "kind": "match", "org": ""},
    {"id": "build-up-4v2-small-sided", "name": "4v2 Small-Sided Build-Up Game", "kind": "match", "org": "9 play, the other 3 rotate in every few minutes"}]}
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:400]))
OLDJS = subprocess.run(["git", "show", "15e3912^:sessions.js"], capture_output=True, text=True, cwd="../..").stdout if OLD else None
def serve(route):
    tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
    route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
def lo_players(e): m = re.findall(r"\d+", e["players"]); return int(m[0]) if m else 0
def ages(e): m = [int(x) for x in re.findall(r"\d+", e["age"])]; return (0, 99) if "all" in e["age"].lower() else (m[0], 99 if "+" in e["age"] else m[-1])
def fits(name, f, with_obj):
    e = EXS[name]; a = ages(e)
    return lo_players(e) <= int(f["players"]) and not (a[1] < 11 or a[0] > 12) and (not with_obj or f["obj"] in [o.strip() for o in re.split(r"[,;/]", e["obj"])])

with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(pin=None, saved=None):
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        init = "window.__printed = null; window.print = () => { window.__printed = document.getElementById('printSheet').innerText; };"
        if pin is not None or saved is not None:
            init += "if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1');" + \
                (f"localStorage.setItem('fsc-s-pin', {json.dumps(json.dumps(pin))});" if pin else "") + \
                (f"localStorage.setItem('fsc-s-build', {json.dumps(json.dumps(saved))});" if saved else "") + "}"
        ctx.add_init_script(init)
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        if OLD: pg.route("**/sessions.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=OLDJS))
        return ctx, pg, errs
    def builder(pg):
        pg.goto(B + "sessions.html#build"); pg.wait_for_selector("#bN button"); pg.wait_for_timeout(400)
    def plan(pg): return pg.evaluate("""() => [...document.querySelectorAll('#bBody article.sx')].map(a => ({ name: a.querySelector('h3').textContent,
        tag: (a.querySelector('.sxtag') || {}).textContent || '' }))""")
    note = lambda pg: pg.inner_text("#bNote")
    def ctrlp(pg):
        t = pg.evaluate("() => { dispatchEvent(new Event('beforeprint')); return document.getElementById('printSheet').innerText; }")
        pg.evaluate("() => dispatchEvent(new Event('afterprint'))"); return t
    def set_filters(pg, age=None, players=None, obj=None, n=None):
        if age is not None: pg.select_option("#bAge", age)
        if players is not None: pg.select_option("#bPlayers", players)
        if obj is not None: pg.select_option("#bObj", obj)
        if n is not None: pg.click(f'#bN [data-n="{n}"]')
        pg.wait_for_timeout(150)
    def choose_orgs(pg):
        for i in range(pg.locator("#bBody select[data-org]").count()):
            pg.locator("#bBody select[data-org]").nth(i).select_option(index=1); pg.wait_for_timeout(120)
    def summary_ok(pg, f, tag):
        P = plan(pg); names = [x["name"] for x in P]; on = sum(fits(n, f, True) for n in names)
        t = note(pg)
        ok(f"{tag}: the summary counts what is on screen ({on} of {len(names)} on {f['obj']})", f"{len(names)} exercise{'s' if len(names) != 1 else ''}: {on} work{'s' if on == 1 else ''} on {f['obj']}" in t, (names, t))
        ok(f"{tag}: no duplicates and every exercise fits age and players", len(set(names)) == len(names) and all(fits(n, f, False) for n in names), names)
        return P

    # 1 · The audited flow: Post-Game -> Add to next session -> 12 players, Build-up, 3 exercises
    ctx, pg, errs = fresh()
    pg.goto(B + f"match-observation.html#post/{CARD}"); pg.wait_for_selector("[data-note]")
    pg.fill("#mTeam", "Test FC (fictitious)"); pg.dispatch_event("#mTeam", "change")
    pg.click('[data-rate="1"][data-val="Consistent"]'); pg.click('[data-focus="1"]'); pg.wait_for_selector("#moAddNext", timeout=15000)
    ok("flow: Post-Game offers 3v2 Build Up first for Watch 2 / Consistent", "3v2 Build Up" in pg.inner_text("#moSugg"), pg.inner_text("#moSugg")[:200])
    pg.click("#moAddNext"); pg.wait_for_url("**/sessions.html#build"); pg.wait_for_selector("#bN button"); pg.wait_for_timeout(500)
    set_filters(pg, age="U11-U12", players="12", obj="Build-up", n=3); pg.click("#bForm [type=submit]"); pg.wait_for_timeout(500); choose_orgs(pg)
    P = summary_ok(pg, F12, "flow")
    ok("flow: 3v2 Build Up is in the plan, marked as from the match", any(x["name"] == "3v2 Build Up" and x["tag"].startswith("From your match") for x in P), P)
    ok("flow: the screen says 3 of 3 work on Build-up", "3 exercises: 3 work on Build-up" in note(pg), note(pg))
    t = ctrlp(pg)
    ok("flow: the PDF says Build-up (3 of 3 exercises)", "Build-up (3 of 3 exercises)" in t, re.findall(r"CONCEPT.*|Concept.*", t)[:1])
    ok("flow: the PDF keeps the behaviour, rule and question of the block", PIN["rule"] in t and PIN["ask"] in t and PIN["behaviour"] in t, t[:300])
    pg.click("#bPrint"); pg.wait_for_function("() => window.__printed !== null", timeout=12000)
    ok("flow: Print gives the same count as Ctrl/Cmd+P", "Build-up (3 of 3 exercises)" in pg.evaluate("window.__printed"))
    ok("flow: no JS errors", not errs, errs[:2]); ctx.close()

    # 2 · Deterministic: the three audited exercises, 48 min of work and 4 of breaks
    ctx, pg, errs = fresh(PIN, SAVED); builder(pg)
    summary_ok(pg, F12, "audited plan")
    ok("audited plan: screen 3 of 3, work 48 min, breaks 4 min", "3 exercises: 3 work on Build-up" in note(pg) and "Work 48 min · breaks 4 min" in note(pg), note(pg))
    t = ctrlp(pg)
    ok("audited plan: PDF 3 of 3, work 48, breaks 4, total 52", all(x in t for x in ["Build-up (3 of 3 exercises)", "48 min", "4 min", "52 min"]), t[:300])
    ok("audited plan: no JS errors", not errs, errs[:2]); ctx.close()

    # 3 · Same block, two Pressing exercises, concept Pressing: 2 of 3
    ctx, pg, errs = fresh(PIN, SAVED); builder(pg)
    set_filters(pg, obj="Pressing"); pg.click("#bForm [type=submit]"); pg.wait_for_timeout(500); choose_orgs(pg)
    FP = dict(F12, obj="Pressing"); P = plan(pg); names = [x["name"] for x in P]
    ok("Pressing: the plan is the block plus the two Pressing exercises", sorted(names) == sorted(["3v2 Build Up", "5v3 Positional Game with Counterpressing", "2v2 Overloads"]), names)
    ok("Pressing: the screen says 2 of 3 work on Pressing and names the block", "3 exercises: 2 work on Pressing, 1 from your match (not Pressing)" in note(pg), note(pg))
    ok("Pressing: the block is tagged as not Pressing", any(x["name"] == "3v2 Build Up" and "not Pressing" in x["tag"] for x in P), P)
    t = ctrlp(pg)
    ok("Pressing: the PDF says Pressing (2 of 3 exercises)", "Pressing (2 of 3 exercises)" in t, re.findall(r".*of 3 exercises.*", t)[:1])
    ok("Pressing: no JS errors", not errs, errs[:2]); ctx.close()

    # 4 · From 12 to 6 players: the old plan can't be printed or swapped; regenerating explains and offers to remove the block
    ctx, pg, errs = fresh(PIN, SAVED); builder(pg)
    set_filters(pg, players="6")
    ok("12 -> 6: Print is disabled and swaps are blocked", pg.is_disabled("#bPrint") and all(pg.is_disabled(s) for s in ["#bBody [data-swap]"]), pg.inner_text("#bNote"))
    t = ctrlp(pg); ok("12 -> 6: Ctrl/Cmd+P doesn't print the old plan", "The filters changed" in t and "3v2 Build Up" not in t, t[:200])
    pg.click("#bAgain"); pg.wait_for_timeout(500)
    pin_box = pg.inner_text("#bPin")
    ok("12 -> 6: the block's incompatibility is explained", "3v2 Build Up can't go in this session: it needs at least 12 players and you have 6." in pin_box, pin_box[:300])
    ok("12 -> 6: removing the block is offered", "Remove the block" in pin_box, pin_box[:300])
    names = [x["name"] for x in plan(pg)]
    ok("12 -> 6: the new plan doesn't include the block and fits 6 players", "3v2 Build Up" not in names and all(fits(n, dict(F12, players="6"), False) for n in names), names)
    if names: summary_ok(pg, dict(F12, players="6"), "12 -> 6")
    ok("12 -> 6: no JS errors", not errs, errs[:2]); ctx.close()

    # 5 · Swap, regenerate, remove the block and reload: the summary always matches what is left
    ctx, pg, errs = fresh(PIN, SAVED); builder(pg)
    k = [x["name"] for x in plan(pg)].index("7v5 Build-Up Using Fullbacks"); pg.click(f'#bBody [data-swap="{k}"]'); pg.wait_for_timeout(300); choose_orgs(pg)
    P = summary_ok(pg, F12, "after swap"); ok("after swap: the block is still there", "3v2 Build Up" in [x["name"] for x in P])
    pg.click("#bAgain"); pg.wait_for_timeout(500); choose_orgs(pg)
    P = summary_ok(pg, F12, "after Generate again"); ok("after Generate again: the block is kept and 3 of 3 work on Build-up", "3v2 Build Up" in [x["name"] for x in P] and "3 exercises: 3 work on Build-up" in note(pg), note(pg))
    pg.click('#bPin [data-pinfix="remove"]'); pg.wait_for_timeout(300)
    P = summary_ok(pg, F12, "after removing the block"); names = [x["name"] for x in P]
    ok("after removing the block: it is gone and the plan says how to complete it", "3v2 Build Up" not in names and len(names) == 2
       and "Your plan has 2 of 3 exercises." in note(pg) and "Only 2 of 3" not in note(pg), note(pg))
    t = ctrlp(pg); ok("after removing the block: the PDF counts 2 of 2", "Build-up (2 of 2 exercises)" in t and "3v2 Build Up" not in t, re.findall(r".*exercises\).*", t)[:1])
    pg.reload(); pg.wait_for_selector("#bN button"); pg.wait_for_timeout(500)
    names2 = [x["name"] for x in plan(pg)]
    ok("after reload: the same plan and summary, no block", names2 == names and "Your plan has 2 of 3 exercises." in note(pg) and not pg.inner_text("#bPin").strip(), (names2, note(pg)))
    pg.click("#bAgain"); pg.wait_for_timeout(500); choose_orgs(pg)
    P = summary_ok(pg, F12, "Generate again without the block"); ok("Generate again without the block: 3 Build-up exercises", len(P) == 3 and "3 exercises: 3 work on Build-up" in note(pg), note(pg))
    ok("swap/regenerate/remove/reload: no JS errors", not errs, errs[:2]); ctx.close()

    # 6 · Pressing with 6 players, no block: the minimum is explained and nothing unrelated is added
    ctx, pg, errs = fresh(); builder(pg)
    set_filters(pg, age="U11-U12", players="6", obj="Pressing", n=3); pg.click("#bForm [type=submit]"); pg.wait_for_timeout(500)
    body = pg.inner_text("#bBody")
    ok("Pressing, 6 players: says no exercise fits and that they need at least 8", "No Pressing exercise fits U11-U12 with 6 players." in body and "need at least 8 players" in body, body[:300])
    ok("Pressing, 6 players: offers to change the filters", "Use 8 players" in body and "Any concept" in body, body[:400])
    ok("Pressing, 6 players: no exercise is added", not plan(pg) and "General exercise" not in body, plan(pg))
    ok("Pressing, 6 players: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(R)); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
