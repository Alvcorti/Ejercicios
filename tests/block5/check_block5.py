# Block 5 (P1): say when Match Observation uses the saved copy, retry without losing anything, keep the saved copy in step.
# Run with the local server on 8765: python3 check_block5.py [main]  ("main" = the published match-observation.js and data)
# Fictitious team; tabs served locally from the copies of 20 Dec; each tab can be made to fail. Nothing is written to the sheet.
import datetime as _dt, re as _re

# Date of the saved copy the site carries (it changes when the copy is refreshed): "Dec 21, 2026"
_d = _re.search(r'"drills": "(\d{4}-\d\d-\d\d)"', open("../../match-observation-data.js", encoding="utf-8").read()).group(1)
COPY_DATE = _dt.date.fromisoformat(_d).strftime("%b %-d, %Y")
import json, csv, io, sys, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OLD = len(sys.argv) > 1 and sys.argv[1] == "main"
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
TABS = {"Ejercicios": csv_of(json.load(open("lib_20dec.json"))["values"]), "Match Observation": csv_of(json.load(open("cards_20dec.json"))["values"]),
        "Match Observation Drills": csv_of(json.load(open("drills_20dec.json"))["values"])}
git = lambda f: subprocess.run(["git", "show", "c180ad6^:" + f], capture_output=True, text=True, cwd="../..").stdout
OLD_DATA = git("match-observation-data.js")          # the copy published before this block: 158 options, no date
JS = git("match-observation.js") if OLD else open("../../match-observation.js", encoding="utf-8").read()
src = JS.rstrip(); assert src.endswith("}")
PROBE = src[:-1] + "window.__mo = { src: () => typeof SRC === 'undefined' ? null : SRC, opts: () => OPTS, cards: () => CARDS, allOptionsFor, shownOpt, drillOf, lib: () => LIB_STATE };\n}\n"
B = "http://localhost:8765/Ejercicios/match-observation.html"
BP, FIN = "u11-12-9v9-attacking-build-play", "u11-12-9v9-attacking-finish"
PIN = {"id": "3v1-possession-transfers", "name": "3v1 Possession Transfers", "card": BP, "age": "U11-U12", "principle": "Build play", "watch": "1",
       "behaviour": "x", "level": "Simpler", "rule": "r", "ask": "a", "alts": [], "fresh": False, "added": 1}
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:300]))
with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(mode, old_data=False, pin=False):
        M = dict({"Ejercicios": "ok", "Match Observation": "ok", "Match Observation Drills": "ok"}, **mode)
        def serve(route):
            tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
            if M.get(tab) == "fail": return route.abort()
            route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
        ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        if pin: ctx.add_init_script(f"if (!localStorage.getItem('fsc-s-pin')) localStorage.setItem('fsc-s-pin', {json.dumps(json.dumps(PIN))});")
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
        pg.route("**/match-observation.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=PROBE))
        if old_data or OLD: pg.route("**/match-observation-data.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=OLD_DATA))
        pg.goto(f"{B}#post/{BP}"); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(300)
        pg.fill("#mTeam", "Test FC (fictitious)"); pg.dispatch_event("#mTeam", "change")
        return ctx, pg, errs, M
    def rate_focus(pg, w=1, rating="Consistent"):
        pg.click(f'[data-rate="{w-1}"][data-val="{rating}"]'); pg.click(f'[data-focus="{w-1}"]')
        pg.wait_for_function("() => !/Checking the library/.test(document.getElementById('moSugg').textContent)"); pg.wait_for_timeout(100)
    tx = lambda pg, sel: pg.text_content(sel) or ""
    first = lambda pg: (pg.text_content("#moSugg h4") if pg.query_selector("#moSugg h4") else "", tx(pg, "#moSugg .mokick"))
    src_of = lambda pg: pg.evaluate("() => { const s = __mo.src(); return s && { cards: s.cards.from, opts: s.opts.from }; }")
    def keep(pg):   # the coach's work on this card: note, rating, focus and priority, on screen and stored
        pg.fill('[data-note="0"]', "Note kept"); pg.fill("#moPriority", "Priority kept"); pg.wait_for_timeout(100)
    def kept(pg):
        d = pg.evaluate("() => { const k = Object.keys(localStorage).find(k => k.startsWith('fsc-mo-obs|') && k.endsWith('|u11-12-9v9-attacking-build-play')); return k && JSON.parse(localStorage.getItem(k)).data; }")
        return (pg.input_value('[data-note="0"]') == "Note kept" and pg.input_value("#moPriority") == "Priority kept"
                and pg.get_attribute('[data-rate="0"][data-val="Consistent"]', "aria-checked") == "true" and pg.get_attribute('[data-focus="0"]', "aria-checked") == "true"
                and d and d["notes"][0] == "Note kept" and d["priority"] == "Priority kept" and d["ratings"][0] == "Consistent" and d["focus"] == 0)
    def hidden_offered(pg):
        return pg.evaluate("""() => __mo.cards().flatMap(c => [0, 1].flatMap(i => __mo.allOptionsFor(c, i).filter(__mo.shownOpt)
            .map(o => __mo.drillOf(o.url)).filter(d => d && !d.visible).map(d => c.id + ' ' + d.key)))""")
    def pre_ok(pg):
        pg.evaluate("h => location.hash = h", f"#pre/{BP}"); pg.wait_for_timeout(250)
        r = pg.locator(".mowatch").count() == 2 and not pg.query_selector("[data-rate]") and pg.is_hidden("#moPost") and pg.is_hidden("#moSugg")
        pg.evaluate("h => location.hash = h", f"#post/{BP}"); pg.wait_for_timeout(250); return r

    # 1 · Everything answers: no notice, the sheet's suggestion
    ctx, pg, errs, M = fresh({}); rate_focus(pg)
    ok("all ok: the origin of each source is the sheet", src_of(pg) == {"cards": "sheet", "opts": "sheet"}, src_of(pg))
    ok("all ok: no saved-copy notice", pg.is_hidden("#moBackup") and not pg.query_selector("#moSugg .mobackup"), tx(pg, "#moSugg")[:200])
    ok("all ok: first suggestion is Build-Up Using Designated Zones (Game-like)", first(pg)[0] == "Build-Up Using Designated Zones" and "Game-like" in first(pg)[1], first(pg))
    ok("all ok: the library line says when it was checked", "Exercise library checked at" in tx(pg, "#libSync"), tx(pg, "#libSync"))
    ok("all ok: Pre-Game shows only the two observations", pre_ok(pg))
    ok("all ok: no hidden drill offered", not hidden_offered(pg), hidden_offered(pg)[:3])
    ok("all ok: no JS errors", not errs, errs[:2]); ctx.close()

    # 2 · Only the recommendations tab fails, published copy (158 options, no date): the audited case, then recovery
    ctx, pg, errs, M = fresh({"Match Observation Drills": "fail"}, old_data=True, pin=True); rate_focus(pg); keep(pg)
    t = tx(pg, "#moSugg .mobackup") if pg.query_selector("#moSugg .mobackup") else ""
    ok("drills fail (old copy): the origin is recorded as the saved copy", src_of(pg) == {"cards": "sheet", "opts": "saved"}, src_of(pg))
    ok("drills fail (old copy): the suggestions say they use a saved copy, without a date, with the reason and Retry",
       t.startswith("Training suggestions are using a saved copy (the club sheet couldn't be read: there is no connection to Google Sheets).") and "Retry" in t and " from " not in t.split("(")[0], t)
    ok("drills fail (old copy): the audited fallback, 3v1 Possession Transfers (Simpler)", first(pg)[0] == "3v1 Possession Transfers" and "Simpler" in first(pg)[1], first(pg))
    ok("drills fail: cards still from the sheet, no cards notice", pg.is_hidden("#moBackup"))
    ok("drills fail: no hidden drill offered", not hidden_offered(pg), hidden_offered(pg)[:3])
    ok("drills fail: Pre-Game shows only the two observations", pre_ok(pg))
    pin_before = pg.evaluate("() => localStorage.getItem('fsc-s-pin')")
    has_retry = pg.query_selector("#moSugg [data-srcretry]") is not None
    ok("drills fail: Retry is offered next to the suggestions", has_retry)
    if not has_retry: M["Match Observation Drills"] = "ok"; pg.reload(); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(600)
    else: pg.click("#moSugg [data-srcretry]"); pg.wait_for_timeout(600)
    ok("retry while still failing: the notice stays and says the copy is still used", pg.query_selector("#moSugg .mobackup") is not None and "still can't be read" in tx(pg, "#moStatus"), tx(pg, "#moStatus"))
    ok("retry while still failing: note, rating, focus and priority kept", kept(pg))
    if has_retry: M["Match Observation Drills"] = "ok"; pg.click("#moSugg [data-srcretry]"); pg.wait_for_timeout(800)
    ok("recovery: the origin is the sheet again", src_of(pg) == {"cards": "sheet", "opts": "sheet"}, src_of(pg))
    ok("recovery: the notice is gone", not pg.query_selector("#moSugg .mobackup"), tx(pg, "#moSugg")[:200])
    ok("recovery: the sheet's suggestion is shown", first(pg)[0] == "Build-Up Using Designated Zones", first(pg))
    ch = tx(pg, "#moSugg .mochange") if pg.query_selector("#moSugg .mochange") else ""
    ok("recovery: it says the suggestion changed, and from what", "now Build-Up Using Designated Zones (Game-like), before 3v1 Possession Transfers (Simpler)" in ch, ch)
    ok("recovery: the block already in the next session is kept, and the coach is told", pg.evaluate("() => localStorage.getItem('fsc-s-pin')") == pin_before and "stays as it is until you change it there" in ch, ch)
    ok("recovery: note, rating, focus and priority kept", kept(pg))
    pg.click('[data-focus="1"]'); pg.wait_for_timeout(150); pg.click('[data-focus="0"]'); pg.wait_for_timeout(150)
    ok("recovery: the change note goes away once the coach moves on", not pg.query_selector("#moSugg .mochange"))
    ok("drills fail + recovery: no JS errors", not errs, errs[:2]); ctx.close()

    if not OLD:
        # 3 · Only the recommendations tab fails, refreshed copy (dated): same suggestion as the sheet
        ctx, pg, errs, M = fresh({"Match Observation Drills": "fail"}); rate_focus(pg)
        t = tx(pg, "#moSugg .mobackup")
        ok("drills fail (new copy): the notice gives the date of the copy", t.startswith("Training suggestions are using a saved copy from " + COPY_DATE + " (the club sheet couldn't be read"), t)
        ok("drills fail (new copy): the same first suggestion as the sheet", first(pg)[0] == "Build-Up Using Designated Zones", first(pg))
        M["Match Observation Drills"] = "ok"; pg.click("#moSugg [data-srcretry]"); pg.wait_for_timeout(800)
        ok("drills fail (new copy) + recovery: no change note when the suggestion is the same", not pg.query_selector("#moSugg .mochange") and not pg.query_selector("#moSugg .mobackup"))
        ok("drills fail (new copy): no JS errors", not errs, errs[:2]); ctx.close()

        # 4 · Only the cards tab fails: said above the card, in Pre-Game and Post-Game; recovery keeps the notes
        ctx, pg, errs, M = fresh({"Match Observation": "fail"}); rate_focus(pg); keep(pg)
        t = tx(pg, "#moBackup")
        ok("cards fail: the origin is recorded as the saved copy", src_of(pg) == {"cards": "saved", "opts": "sheet"}, src_of(pg))
        ok("cards fail: the notice is shown above the card, dated, with Retry", pg.is_visible("#moBackup") and t.startswith("Observation cards are using a saved copy from " + COPY_DATE + " (the club sheet couldn't be read") and "Retry" in t, t)
        ok("cards fail: the suggestions don't claim a saved copy (they come from the sheet)", not pg.query_selector("#moSugg .mobackup"))
        ok("cards fail: Pre-Game shows only the two observations, with the cards notice", pre_ok(pg) and pg.is_visible("#moBackup"))
        M["Match Observation"] = "ok"; pg.click("#moBackup [data-srcretry]"); pg.wait_for_timeout(800)
        ok("cards recovery: the origin is the sheet and the notice is gone", src_of(pg) == {"cards": "sheet", "opts": "sheet"} and pg.is_hidden("#moBackup"), src_of(pg))
        ok("cards recovery: note, rating, focus and priority kept", kept(pg))
        ok("cards fail + recovery: no JS errors", not errs, errs[:2]); ctx.close()

        # 5 · The library fails (no copy on this device): honest message, no drill, own priority; then Try again
        ctx, pg, errs, M = fresh({"Ejercicios": "fail"}); rate_focus(pg)
        t = tx(pg, "#moSugg")
        ok("library fails: says the library couldn't be loaded, offers Try again and an own priority", "We couldn't load the library to check the drills for this behaviour" in t and "Try again" in t and "Write your own priority" in t, t[:300])
        ok("library fails: no drill is offered", not pg.query_selector("#moSugg h4"))
        ok("library fails: cards and options are still from the sheet", src_of(pg) == {"cards": "sheet", "opts": "sheet"}, src_of(pg))
        pg.fill("#moPriority", "Own priority"); pg.wait_for_timeout(100)
        ok("library fails: the own priority is saved", pg.evaluate("() => Object.keys(localStorage).some(k => k.startsWith('fsc-mo-obs|') && JSON.parse(localStorage.getItem(k)).data.priority === 'Own priority')"))
        M["Ejercicios"] = "ok"; pg.click("#moSugg [data-libsync]"); pg.wait_for_timeout(1200)
        ok("library recovery: the suggestion appears and the priority stays", first(pg)[0] == "Build-Up Using Designated Zones" and pg.input_value("#moPriority") == "Own priority", first(pg))
        ok("library fails + recovery: no JS errors", not errs, errs[:2]); ctx.close()

        # 6 · Everything fails: each source says what it is using; nothing hidden is offered; own priority possible
        ctx, pg, errs, M = fresh({"Ejercicios": "fail", "Match Observation": "fail", "Match Observation Drills": "fail"}); rate_focus(pg)
        ok("all fail: cards notice, suggestions notice and the library message", pg.is_visible("#moBackup") and pg.query_selector("#moSugg .mobackup") is not None
           and "We couldn't load the library" in tx(pg, "#moSugg"), (tx(pg, "#moBackup")[:80], tx(pg, "#moSugg")[:200]))
        ok("all fail: the origin of each source is the saved copy", src_of(pg) == {"cards": "saved", "opts": "saved"}, src_of(pg))
        ok("all fail: no drill offered without the library", not pg.query_selector("#moSugg h4"))
        ok("all fail: Pre-Game shows only the two observations", pre_ok(pg))
        ok("all fail: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(l for l in R if l.startswith("FAIL")) or "all PASS"); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
