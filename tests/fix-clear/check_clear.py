# Block 1 (P0): Clear draft must only clear the draft it was armed on.
# Run: python3 check_clear.py [main]   ("main" serves the published match-observation.js, to reproduce the bug)
# Isolated browser profile, fictitious team and notes, sheet answers served locally. Nothing is sent anywhere.
import json, csv, io, sys, subprocess, urllib.parse, time
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(f):
    v = json.load(open(f))["values"]; n = max(map(len, v)); o = io.StringIO()
    csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
TABS = {"Ejercicios": csv_of("lib.json"), "Match Observation": csv_of("cards.json"), "Match Observation Drills": csv_of("drills_after.json")}
B = "http://localhost:8765/Ejercicios/match-observation.html"
BP, FIN, REORG = "u11-12-9v9-attacking-build-play", "u11-12-9v9-attacking-finish", "u11-12-9v9-transition-to-defend-reorganize-behind-the-ball"
TEAM = "Test FC (fictitious)"
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)))
def serve(route):
    tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
    route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
OLDJS = subprocess.run(["git", "show", "ffc2454^:match-observation.js"], capture_output=True, text=True, cwd="../..").stdout if OLD else None

with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh():
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        if OLD: pg.route("**/match-observation.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=OLDJS))
        return ctx, pg, errs
    def open_card(pg, cid, view="post"):
        if pg.url.startswith(B): pg.evaluate("h => location.hash = h", f"#{view}/{cid}")
        else: pg.goto(f"{B}#{view}/{cid}")
        pg.wait_for_function("cid => document.querySelector('#moTags') && location.hash.endsWith(cid) && document.querySelector('[data-note]')", arg=cid)
        pg.wait_for_timeout(150)
    def set_match(pg, game=None, team=None, date=None):
        if team is not None: pg.fill("#mTeam", team); pg.dispatch_event("#mTeam", "change")
        if date is not None: pg.fill("#mDate", date); pg.dispatch_event("#mDate", "change")
        if game is not None: pg.select_option("#mGame", str(game))
        pg.wait_for_timeout(100)
    def note(pg, text): pg.fill('[data-note="0"]', text); pg.wait_for_timeout(50)
    def val(pg): return pg.input_value('[data-note="0"]')
    def obs(pg): return pg.evaluate("""() => Object.keys(localStorage).filter(k => k.startsWith('fsc-mo-obs|')).sort()
        .map(k => [k.split('|').slice(2).join('|'), (JSON.parse(localStorage.getItem(k)).data.notes || [])[0]])""")
    def has(pg, text): return any(n == text for _, n in obs(pg))
    def clear(pg): pg.click('#moActions [data-act="clear"]'); pg.wait_for_timeout(60)
    def btn(pg): return pg.inner_text('#moActions [data-act="clear"]')
    def stat(pg): return pg.inner_text("#moStatus")

    # 1 · Game 1 -> Game 2 (the audit's first route)
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=2); note(pg, "B"); set_match(pg, game=1); note(pg, "A")
    clear(pg); armed_txt = btn(pg); set_match(pg, game=2)
    ok("route 1: after arming in Game 1, Game 2 shows its own note B", val(pg) == "B", val(pg))
    ok("route 1: the button in Game 2 says Clear draft (no confirmation carried over)", btn(pg) == "Clear draft", btn(pg))
    clear(pg)
    ok("route 1: one press in Game 2 keeps B", has(pg, "B") and val(pg) == "B", obs(pg))
    ok("route 1: A in Game 1 is still saved", has(pg, "A"), obs(pg))
    ok("route 1: that press asks for confirmation instead", btn(pg) == "Tap again to clear" and "clears" in stat(pg), (btn(pg), stat(pg)))
    pg.reload(); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(200)
    ok("route 1: after reload A and B are both kept", has(pg, "A") and has(pg, "B"), obs(pg))
    ok("route 1: no JS errors", not errs, errs[:2]); ctx.close()

    # 2 · Build play -> Finish, same match (the audit's second route)
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=1); note(pg, "A")
    open_card(pg, FIN); note(pg, "F"); open_card(pg, BP)
    clear(pg); open_card(pg, FIN)
    ok("route 2: Finish shows Clear draft", btn(pg) == "Clear draft", btn(pg))
    clear(pg)
    ok("route 2: one press in Finish keeps F", has(pg, "F") and val(pg) == "F", obs(pg))
    ok("route 2: Build play note A is still saved", has(pg, "A"), obs(pg))
    pg.reload(); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(200)
    ok("route 2: after reload A and F are both kept", has(pg, "A") and has(pg, "F"), obs(pg))
    ok("route 2: no JS errors", not errs, errs[:2]); ctx.close()

    # 3 · Two valid presses on the same card clear only that card; ratings and priority too
    ctx, pg, errs = fresh(); open_card(pg, FIN); set_match(pg, team=TEAM, game=1); note(pg, "F")
    open_card(pg, BP); note(pg, "A"); pg.click('[data-rate="0"][data-val="Consistent"]'); pg.click('[data-focus="0"]'); pg.fill("#moPriority", "Priority X"); pg.wait_for_timeout(100)
    clear(pg); clear(pg)
    ok("same card: two presses clear its note, rating, focus and priority", val(pg) == "" and pg.input_value("#moPriority") == ""
       and pg.evaluate("() => !document.querySelector('[aria-checked=\"true\"][data-rate]') && !document.querySelector('[aria-checked=\"true\"][data-focus]')"), (val(pg), pg.input_value("#moPriority")))
    ok("same card: the stored draft is gone and Finish (F) stays", not has(pg, "A") and has(pg, "F"), obs(pg))
    ok("same card: the status says it was cleared", "cleared" in stat(pg).lower(), stat(pg))
    ok("same card: the button is back to Clear draft", btn(pg) == "Clear draft", btn(pg))
    ok("same card: no JS errors", not errs, errs[:2]); ctx.close()

    # 4 · Expiry: after 4 s the next press asks again; button and message restored when it runs out
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=1); note(pg, "A")
    clear(pg); pg.wait_for_timeout(4300)
    ok("expiry: button text restored after 4 s", btn(pg) == "Clear draft", btn(pg))
    ok("expiry: the confirmation message is removed", "clears" not in stat(pg), stat(pg))
    clear(pg)
    ok("expiry: the next press asks again and keeps A", has(pg, "A") and btn(pg) == "Tap again to clear", (obs(pg), btn(pg)))
    ok("expiry: no JS errors", not errs, errs[:2]); ctx.close()

    # 5 · Changing team, date, age group, phase, principle or view cancels the confirmation
    for label, act in [
        ("team", lambda pg: set_match(pg, team=TEAM + " 2")),
        ("date", lambda pg: set_match(pg, date="2026-12-01")),
        ("phase", lambda pg: (pg.select_option("#pPhase", "Transition to Defend"), pg.wait_for_timeout(250))),
        ("principle", lambda pg: (pg.select_option("#pPrinciple", "Finish"), pg.wait_for_timeout(250))),
    ]:
        ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=1)
        act(pg); note(pg, "Y"); key_y = [k for k, n in obs(pg) if n == "Y"]
        pg.evaluate("h => location.hash = h", f"#post/{BP}") if "view" in label else None
        if label in ("team", "date"):  # back to the first match
            set_match(pg, team=TEAM, date=pg.evaluate("() => new Date(Date.now() - new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10)"))
        else: open_card(pg, BP)
        note(pg, "X"); clear(pg); act(pg)
        ok(f"cancel on {label}: Y shown with Clear draft", val(pg) == "Y" and btn(pg) == "Clear draft", (val(pg), btn(pg)))
        clear(pg)
        ok(f"cancel on {label}: one press keeps Y and X", has(pg, "Y") and has(pg, "X"), obs(pg))
        ok(f"cancel on {label}: no JS errors", not errs, errs[:2]); ctx.close()

    # 5b · Changing view: Pre-Game and Post-Game share the draft, so one press after switching must not clear it
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=1); note(pg, "X")
    clear(pg); open_card(pg, BP, "pre")
    ok("cancel on view (Post -> Pre): Pre-Game shows X with Clear draft", val(pg) == "X" and btn(pg) == "Clear draft", (val(pg), btn(pg)))
    clear(pg); ok("cancel on view: one press in Pre-Game keeps X", has(pg, "X"), obs(pg))
    ok("view: no JS errors", not errs, errs[:2]); ctx.close()

    # 6 · Age group of a card shared by two ages (11v11 U13-U14 / U15-U19): same card id, different draft
    ctx, pg, errs = fresh(); cid = "u13-19-11v11-attacking-build-play"; open_card(pg, cid); set_match(pg, team=TEAM, game=1)
    pg.select_option("#pAge", "U15-U19"); pg.wait_for_timeout(300); note(pg, "Y15")
    pg.select_option("#pAge", "U13-U14"); pg.wait_for_timeout(300); note(pg, "X13"); clear(pg)
    pg.select_option("#pAge", "U15-U19"); pg.wait_for_timeout(300)
    ok("cancel on age group (same card): U15-U19 shows its note with Clear draft", val(pg) == "Y15" and btn(pg) == "Clear draft", (val(pg), btn(pg)))
    clear(pg)
    ok("cancel on age group: one press keeps both notes", has(pg, "Y15") and has(pg, "X13"), obs(pg))
    ok("age group: no JS errors", not errs, errs[:2]); ctx.close()

    # 7 · Back and forward, and leaving and returning to the same card within 4 s
    ctx, pg, errs = fresh(); open_card(pg, FIN); set_match(pg, team=TEAM, game=1); note(pg, "F"); open_card(pg, BP); note(pg, "A")
    clear(pg); pg.go_back(); pg.wait_for_function("c => location.hash.endsWith(c)", arg=FIN); pg.wait_for_timeout(250)
    ok("back: Finish shows Clear draft", btn(pg) == "Clear draft" and val(pg) == "F", (btn(pg), val(pg)))
    clear(pg); ok("back: one press keeps F", has(pg, "F"), obs(pg))
    pg.go_forward(); pg.wait_for_function("c => location.hash.endsWith(c)", arg=BP); pg.wait_for_timeout(250)
    clear(pg); ok("forward: one press on Build play keeps A", has(pg, "A"), obs(pg))
    open_card(pg, FIN); open_card(pg, BP)
    clear(pg); ok("leave and return within 4 s: one press keeps A", has(pg, "A") and btn(pg) == "Tap again to clear", (obs(pg), btn(pg)))
    ok("back/forward: no JS errors", not errs, errs[:2]); ctx.close()

    # 8 · An old timer never cancels a newer confirmation
    ctx, pg, errs = fresh(); open_card(pg, FIN); set_match(pg, team=TEAM, game=1); note(pg, "F"); open_card(pg, BP); note(pg, "A")
    clear(pg); pg.wait_for_timeout(2500); open_card(pg, FIN); open_card(pg, BP)
    clear(pg); pg.wait_for_timeout(2000)   # the first timer (armed 4.5 s ago) has fired by now
    ok("old timer: the newer confirmation is still shown", btn(pg) == "Tap again to clear", btn(pg))
    clear(pg); ok("old timer: the second press within the new 4 s clears A only", not has(pg, "A") and has(pg, "F"), obs(pg))
    ok("old timer: no JS errors", not errs, errs[:2]); ctx.close()

    # 9 · Keyboard and accessible message
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=1); note(pg, "A")
    pg.focus('#moActions [data-act="clear"]'); pg.keyboard.press("Enter"); pg.wait_for_timeout(60)
    ok("keyboard: Enter arms and keeps focus on the button", pg.evaluate("() => document.activeElement && document.activeElement.dataset.act") == "clear" and has(pg, "A"))
    ok("keyboard: the message is in the polite status region", pg.get_attribute("#moStatus", "role") == "status" and "clears" in stat(pg), stat(pg))
    pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    ok("keyboard: a second Enter clears this card", not has(pg, "A"), obs(pg))
    ok("keyboard: no JS errors", not errs, errs[:2]); ctx.close()

    # 10 · Storage keys unchanged
    ctx, pg, errs = fresh(); open_card(pg, BP); set_match(pg, team=TEAM, game=3); note(pg, "K")
    keys = pg.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('fsc-mo-obs|'))")
    ok("draft key format unchanged (fsc-mo-obs|club|team|date|game|age|card)", len(keys) == 1 and keys[0].split("|")[4] == "g3" and keys[0].endswith("|u11-u12|" + BP), keys)
    ctx.close(); b.close()
print("\n".join(R)); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
