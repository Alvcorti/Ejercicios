# Task 7: Post-Game "Add to next session" → builder with the block fixed; conflicts, regenerate, PDF, reload, back, remove.
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import real_snapshot as RS
from playwright.sync_api import sync_playwright
ROOT="http://localhost:8765/Ejercicios/"; CARD="u11-12-9v9-attacking-build-play"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
names=lambda pg: pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
def build(pg, players=None):
    if players is not None: pg.select_option("#bPlayers", str(players))
    pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(250)
def settle(pg):
    for i in range(pg.locator("[data-org]").count()): pg.locator("[data-org]").nth(i).select_option(index=1)
    pg.wait_for_timeout(100)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":1440,"height":900}); pg=ctx.new_page(); RS.route(pg); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(ROOT+"match-observation.html#pre/"+CARD); pg.wait_for_timeout(700)
    pg.fill("#mTeam","U12 Red"); pg.dispatch_event("#mTeam","change"); pg.select_option("#pAge","U11-U12"); pg.wait_for_timeout(150)
    pg.fill("[data-note='1']","Outside backs stayed narrow"); pg.wait_for_timeout(100)
    ok("Pre-Game has no Add to next session", pg.locator("#moAddNext").count()==0 and "Add to next session" not in pg.inner_text("body"))
    pg.click("a.monext"); pg.wait_for_timeout(300); pg.click("[data-focus='1']"); pg.wait_for_timeout(300)
    ok("Post-Game Watch 2 shows 3v2 Build Up with the button", pg.inner_text("#moSugg h4")=="3v2 Build Up" and pg.locator("#moAddNext").count()==1)
    pg.dblclick("#moAddNext"); pg.wait_for_timeout(1200)
    pin=pg.evaluate("JSON.parse(localStorage.getItem('fsc-s-pin'))")
    ok("double click: one block saved, builder opened, nothing personal in the URL", pg.url.endswith("sessions.html#build") and pin["id"]=="3v2-build-up" and "Outside backs" not in pg.url and "notes" not in str(pin).lower(), pg.url)
    ok("block saved with behaviour, rule and question", pin["watch"]=="2" and pin["rule"].startswith("The outside back") and pin["ask"].startswith("When is the right moment") and "open wide" in pin["behaviour"])
    ok("arrives with the observation's age group and the block fixed", pg.input_value("#bAge")=="U11-U12" and "3v2 Build Up" in names(pg) and "from your match" in pg.inner_text("#bBody").lower())
    # 12 players
    build(pg,12); ok("12 players: block fixed in the plan", "3v2 Build Up" in names(pg) and pg.locator(".sxtag.pinned").count()==1)
    keep=all("3v2 Build Up" in (pg.click("#bAgain") or pg.wait_for_timeout(200) or names(pg)) for _ in range(4))
    ok("Generate again keeps the fixed block", keep)
    ok("the fixed block can't be swapped", pg.locator(".sx:has(.sxtag.pinned) .sxswap").is_disabled())
    settle(pg); pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path="/tmp/pin.pdf")
    t=subprocess.run(["pdftotext","-layout","/tmp/pin.pdf","-"],capture_output=True,text=True).stdout
    ok("PDF has the block with behaviour, rule and question", "3v2 Build Up" in t and "RULE" in t and "The outside back starts inside" in t and "ASK THE PLAYERS" in t and "When is the right moment" in t)
    # 8 players: conflict explained, alternatives offered
    build(pg,8)
    pin_txt=pg.inner_text("#bPin")
    ok("8 players: explains the conflict", "can't go in this session: it needs at least 12 players and you have 8" in pin_txt and "3v2 Build Up" not in names(pg), pin_txt[:160].replace("\n"," | "))
    fixes=pg.eval_on_selector_all("[data-pinfix]","b=>b.map(x=>x.textContent)")
    ok("… and asks for an alternative", "Use 12 players" in fixes and "Remove the block" in fixes, fixes)
    pg.click("[data-pinfix]:text-is('Use 12 players')"); pg.wait_for_timeout(250)
    ok("'Use 12 players' rebuilds with the block", pg.input_value("#bPlayers")=="12" and "3v2 Build Up" in names(pg))
    # age conflict
    pg.select_option("#bAge","U9-U10"); build(pg)
    ok("age conflict explained", "it is for U11-U19, not U9-U10" in pg.inner_text("#bPin") and "Use U11-U12" in pg.inner_text("#bPin"))
    pg.click("[data-pinfix]:text-is('Use U11-U12')"); pg.wait_for_timeout(250)
    # reload
    pg.reload(); pg.wait_for_timeout(900)
    ok("reload: block still fixed", "3v2 Build Up" in names(pg) and "from your match" in pg.inner_text("#bPin").lower())
    # back to the match
    pg.click("#bPin a:text('Back to the match')"); pg.wait_for_timeout(700)
    ok("back to the match: same observation and notes", pg.url.endswith("#post/"+CARD) and pg.input_value("[data-note='1']")=="Outside backs stayed narrow" and pg.input_value("#mTeam")=="U12 Red")
    # remove the block, the observation stays
    pg.goto(ROOT+"sessions.html#build"); pg.wait_for_timeout(700); pg.click("[data-pinfix='remove']"); pg.wait_for_timeout(250)
    ok("remove: block gone from the plan and the panel", "3v2 Build Up" not in names(pg) and pg.inner_text("#bPin")=="" and pg.evaluate("localStorage.getItem('fsc-s-pin')") is None)
    pg.goto(ROOT+"match-observation.html#post/"+CARD); pg.wait_for_timeout(700)
    ok("… and the observation is untouched", pg.input_value("[data-note='1']")=="Outside backs stayed narrow")
    for w in (768,390):
        pg.set_viewport_size({"width":w,"height":900}); pg.click("[data-focus='1']"); pg.wait_for_timeout(200); pg.click("#moAddNext"); pg.wait_for_timeout(1000); pg.screenshot(path=f"/tmp/pin-{w}.png"); pg.goto(ROOT+"match-observation.html#post/"+CARD); pg.wait_for_timeout(600)
    ok("no JS errors", not errs, errs[:2]); b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
