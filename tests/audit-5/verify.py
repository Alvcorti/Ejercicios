# Task 5: observations keyed by club, team, date, game, age group and card; old drafts kept and assigned on request.
import sys, os, json
from playwright.sync_api import sync_playwright
MO="http://localhost:8765/Ejercicios/match-observation.html"
CARD11="u13-19-11v11-attacking-build-play"; CARD9="u11-12-9v9-attacking-build-play"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
def ctx_page(b, block=False):
    ctx=b.new_context(); ctx.grant_permissions(["clipboard-read","clipboard-write"],origin="http://localhost:8765"); pg=ctx.new_page()
    pg.route('**/fonts.g*/**',lambda r: r.abort()); pg.route('**/docs.google.com/**',lambda r: r.abort())   # bundled cards
    if block: pg.add_init_script("Storage.prototype.setItem=function(){throw new DOMException('blocked','QuotaExceededError')}")
    return ctx,pg
def note(pg,i=0): return pg.input_value(f"[data-note='{i}']")
def write(pg,txt,i=0): pg.fill(f"[data-note='{i}']",txt); pg.wait_for_timeout(50)
def setm(pg,team=None,date=None,game=None):
    if team is not None: pg.fill("#mTeam",team); pg.dispatch_event("#mTeam","change")
    if date is not None: pg.fill("#mDate",date); pg.dispatch_event("#mDate","change")
    if game is not None: pg.select_option("#mGame",game)
    pg.wait_for_timeout(150)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx,pg=ctx_page(b)
    pg.goto(MO+"#pre/"+CARD11); pg.wait_for_timeout(600)
    setm(pg,team="U14 Boys",date="2026-12-12",game="1")
    pg.select_option("#pAge","U13-U14"); pg.wait_for_timeout(200)
    write(pg,"U13-U14 note")
    ok("save state shown", "Saved on this device" in pg.inner_text("#moSave"), pg.inner_text("#moSave"))
    pg.select_option("#pAge","U15-U19"); pg.wait_for_timeout(250)
    ok("U13-U14 → U15-U19 (same 11v11 card): separate notes", note(pg)=="" and pg.url.endswith(CARD11))
    write(pg,"U15-U19 note")
    pg.select_option("#pAge","U13-U14"); pg.wait_for_timeout(250)
    ok("… and back to U13-U14: its own note again", note(pg)=="U13-U14 note")
    # two U12 teams
    pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(300)
    setm(pg,team="U12 Red",date="2026-12-12",game="1"); write(pg,"Red note")
    setm(pg,team="U12 Blue"); ok("two U12 teams: the second team starts empty", note(pg)=="")
    write(pg,"Blue note"); setm(pg,team="U12 Red"); ok("… and each keeps its notes", note(pg)=="Red note")
    # two games the same day
    setm(pg,game="2"); ok("two games the same day: game 2 starts empty", note(pg)=="")
    write(pg,"Red game 2"); setm(pg,game="1"); ok("… game 1 keeps its notes", note(pg)=="Red note")
    # Pre and Post share the same match notes
    pg.click("a.monext"); pg.wait_for_timeout(300)
    ok("Pre-Game and Post-Game of the same match share notes", note(pg)=="Red note" and pg.inner_text("#moTitle")=="Post-Game" and pg.input_value("#mTeam")=="U12 Red")
    pg.click(".mowatch >> nth=0 >> [data-val=Consistent]"); pg.wait_for_timeout(100)
    pg.click("[data-act=copy]"); pg.wait_for_timeout(200)
    rep=pg.evaluate("navigator.clipboard.readText()")
    ok("report names the match", "Match: U12 Red · 2026-12-12 · Game 1" in rep, rep.split("\n")[:3])
    # reload
    pg.reload(); pg.wait_for_timeout(600)
    ok("reload: same match, same notes and rating", pg.input_value("#mTeam")=="U12 Red" and pg.input_value("#mGame")=="1" and note(pg)=="Red note" and pg.locator(".mowatch >> nth=0 >> [aria-checked=true]").count()==1)
    # share link has no notes
    pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(200); pg.click("[data-act=share]"); pg.wait_for_timeout(200)
    link=pg.evaluate("navigator.clipboard.readText()")
    c2,p2=ctx_page(b); p2.goto(link); p2.wait_for_timeout(500)
    ok("shared card has no personal notes or match", link.endswith("#pre/"+CARD9) and note(p2)=="" and p2.input_value("#mTeam")=="", link); c2.close()
    ctx.close()
    # old drafts: kept, assigned on request, never to both age groups
    ctx,pg=ctx_page(b)
    pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(400)
    pg.evaluate(f"""localStorage.setItem('fsc-mo-draft-{CARD11}', JSON.stringify({{notes:['old 11v11 note',''],ratings:['Inconsistent',null],focus:null,priority:'old priority',alt:[0,0]}}))""")
    pg.goto(MO+"#pre/"+CARD11); pg.reload(); pg.wait_for_timeout(500)
    setm(pg,team="U14 Boys",date="2026-12-12",game="1"); pg.select_option("#pAge","U13-U14"); pg.wait_for_timeout(250)
    ok("old draft is not copied anywhere on its own", note(pg)=="" and "Notes saved before matches were added" in pg.inner_text("#moLegacy"))
    pg.click("#moAssign"); pg.wait_for_timeout(200)
    old=pg.evaluate(f"JSON.parse(localStorage.getItem('fsc-mo-draft-{CARD11}'))")
    ok("assign: notes move to this match; the old copy is kept and marked", note(pg)=="old 11v11 note" and old["notes"][0]=="old 11v11 note" and "u13-u14" in old.get("assignedTo",""))
    pg.select_option("#pAge","U15-U19"); pg.wait_for_timeout(250)
    ok("… and the other age group doesn't get them", note(pg)=="" and pg.inner_text("#moLegacy")=="")
    ctx.close()
    # real typing: team, then click into the notes and type straight away
    ctx,pg=ctx_page(b); pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(500)
    pg.click("#mTeam"); pg.keyboard.type("U12 Gold"); pg.click("[data-note='0']"); pg.keyboard.type("typed right after the team")
    pg.wait_for_timeout(150); pg.reload(); pg.wait_for_timeout(500)
    ok("typing the team then the note: nothing lost", pg.input_value("#mTeam")=="U12 Gold" and note(pg)=="typed right after the team", note(pg)); ctx.close()
    # storage blocked
    ctx,pg=ctx_page(b,block=True); pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(500)
    write(pg,"can't be kept")
    ok("storage blocked: clear warning", "not being saved" in pg.inner_text("#moSave"), pg.inner_text("#moSave")[:80])
    ctx.close()
    # mobile layout screenshot
    ctx=b.new_context(viewport={"width":390,"height":844}); pg=ctx.new_page(); pg.route('**/docs.google.com/**',lambda r: r.abort()); pg.route('**/fonts.g*/**',lambda r: r.abort())
    pg.goto(MO+"#pre/"+CARD9); pg.wait_for_timeout(500); pg.screenshot(path="/tmp/mo5-m.png")
    pg.set_viewport_size({"width":1440,"height":900}); pg.wait_for_timeout(200); pg.screenshot(path="/tmp/mo5-d.png"); ctx.close()
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
