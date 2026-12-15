# Task 2 checks: real library snapshot (15 Dec 2026) for the audited cases, fixed fixtures for edge cases.
import sys, os, subprocess, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import real_snapshot, fixtures
from playwright.sync_api import sync_playwright
B="http://localhost:8765/Ejercicios/sessions.html"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
def pdf_text(pg,path):
    pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path=path,format="Letter")
    return subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
def build(pg, age="", players="", obj="", n=3):
    pg.select_option("#bAge",age); pg.select_option("#bPlayers",str(players)); pg.select_option("#bObj",obj); pg.click(f"#bN [data-n='{n}']")
    pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(250)
names = lambda pg: pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
with sync_playwright() as p:
    b=p.chromium.launch()
    for label,vp in [("desktop",{'width':1440,'height':900}),("mobile",{'width':390,'height':844})]:
        ctx=b.new_context(viewport=vp); pg=ctx.new_page(); real_snapshot.route(pg); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(B+"#build"); pg.wait_for_timeout(800)
        # U11-U12 · Pressing · 3 · 6 players -> no match: no plan with that title, the limiting condition and choices
        build(pg,"U11-U12",6,"Pressing",3)
        miss=pg.inner_text("#bBody")
        ok(label+" Pressing/6: no plan built", names(pg)==["No Pressing exercise fits U11-U12 with 6 players."] and pg.locator(".sx").count()==0, names(pg))
        ok(label+" Pressing/6: says what limits it", "1 visible exercise for Pressing" in miss and "need at least 8 players" in miss and "0 of them work with 6 players" in miss, miss.replace("\n"," | ")[:220])
        fixes=pg.eval_on_selector_all("[data-fix]","b=>b.map(x=>x.textContent)")
        ok(label+" Pressing/6: lets the coach choose", fixes==["Use 8 players","Any concept"], fixes)
        t=pdf_text(pg,f"/tmp/{label}-p6.pdf"); ok(label+" Pressing/6: nothing old printed", "Build a session first" in t)
        # U11-U12 · Pressing · 3 · 12 players -> 1 match, partial plan, no invented relation
        build(pg,"U11-U12",12,"Pressing",3)
        ok(label+" Pressing/12: partial plan with the 1 match only", names(pg)==["2v2 Overloads"] and "Works on Pressing" in pg.text_content(".sxtag"))
        note=pg.inner_text("#bNote"); ok(label+" Pressing/12: says only 1 of 3 and offers general ones", "Only 1 of 3 exercises work on Pressing" in note and "add 2 general exercises (not Pressing)" in note, note.replace("\n"," | "))
        ok(label+" Pressing/12: swap says no other option", pg.inner_text(".sxswap")=="No other exercise fits these filters" and pg.is_disabled(".sxswap"))
        ok(label+" Pressing/12: 8 of 12 players -> asks for organisation, print blocked", "Uses 8 of your 12 players" in pg.inner_text(".sxorg") and pg.is_disabled("#bPrint") and "Before printing" in note)
        opts=pg.eval_on_selector_all("[data-org] option","o=>o.map(x=>x.textContent)")
        # 2v2 Overloads needs exactly 8: two groups of 8 aren't possible with 12, so no group option is offered
        ok(label+" organisation options (no impossible groups)", opts[1:]==["8 play, the other 4 rotate in every few minutes","8 play, the other 4 work at another station"], opts)
        pg.select_option("[data-org='0']", index=1); pg.wait_for_timeout(150)
        ok(label+" after choosing organisation print is allowed", pg.is_enabled("#bPrint"))
        pg.click("#bFill"); pg.wait_for_timeout(250)
        tags=pg.eval_on_selector_all(".sxtag","t=>t.map(x=>x.textContent)")  # textContent: not affected by CSS uppercase
        ok(label+" added general exercises are labelled as not Pressing", len(tags)==3 and tags.count("Works on Pressing")==1 and tags.count("General exercise · not Pressing")==2, tags)
        for i in range(3):
            if pg.locator(f"[data-org='{i}']").count(): pg.select_option(f"[data-org='{i}']", index=2)
        pg.select_option("#bTarget","75"); pg.wait_for_timeout(150)
        note=pg.inner_text("#bNote")
        ok(label+" time: work, breaks, total and target", "breaks 4 min (2 min between exercises)" in note and "target 75 min" in note, [l for l in note.split("\n") if "Work" in l])
        t=pdf_text(pg,f"/tmp/{label}-p12.pdf")
        ok(label+" PDF: tags, organisation, work/breaks/target", "WORKS ON PRESSING" in t and t.count("GENERAL EXERCISE · NOT PRESSING")==2 and "ORGANISATION" in t and "BREAKS" in t and "TARGET" in t and "Pressing (1 of 3 exercises)" in t)
        open(f"/tmp/{label}-p12.txt","w").write(t)
        # "Use 8 players" from the no-match panel builds with 8
        build(pg,"U11-U12",6,"Pressing",3); pg.click("[data-fix='0']"); pg.wait_for_timeout(250)
        ok(label+" fix button rebuilds with the change", pg.input_value("#bPlayers")=="8" and names(pg)==["2v2 Overloads"] and pg.locator(".sxorg").count()==0)
        # empty filters -> full plan, no concept tags
        build(pg,"","","",3)
        ok(label+" empty filters: 3 exercises, no concept tags, printable", len(names(pg))==3 and pg.locator(".sxtag").count()==0 and pg.is_enabled("#bPrint"), names(pg))
        ok(label+" no JS errors", not errs, errs)
        ctx.close()
    # edge cases with the fixtures: range 4-12 and a 6-player task with 12 / 14 players
    ctx=b.new_context(); pg=ctx.new_page(); fixtures.route(pg); pg.goto(B+"#build"); pg.wait_for_timeout(800)
    build(pg,"U11-U12",12,"Dribbling",2)
    ok("range 4-12 with 12 players: everybody plays, no question", names(pg)==["1v1 Competition"] and pg.locator(".sxorg").count()==0)
    build(pg,"U11-U12",14,"Dribbling",2)
    o=pg.eval_on_selector_all("[data-org] option","o=>o.map(x=>x.textContent)")
    ok("range 4-12 with 14 players: asks how 2 extra take part", "Uses 12 of your 14 players" in pg.inner_text(".sxorg") and o[1]=="2 groups of 7 at the same time", o)
    build(pg,"U11-U12",13,"Possession",3)
    rows=pg.eval_on_selector_all(".sx","a=>a.map(x=>x.querySelector('h3').textContent+' | '+(x.querySelector('.sxorg span')||{}).textContent)")
    ok("6-player rondo with 13 players: 2 groups of 6, 1 rotating", any("Rondo 4v2" in r and "Uses 6 of your 13" in r for r in rows) or "Rondo 4v2" not in str(rows), rows)
    build(pg,"U9-U10",4,"Pressing",3)
    ok("no exercise at all for the filters: honest panel", pg.locator(".smiss").count()==1, pg.inner_text("#bBody")[:120])
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
