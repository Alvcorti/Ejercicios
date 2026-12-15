import sys, subprocess, json
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fixtures import route
from playwright.sync_api import sync_playwright
def settle(pg):  # since task 2 the builder asks how all players take part; pick the first choice so the plan can print
    for i in range(pg.locator("[data-org]").count()): pg.locator("[data-org]").nth(i).select_option(index=1)
    pg.wait_for_timeout(100)

B="http://localhost:8765/Ejercicios/sessions.html"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+extra if extra else ""))
def pdf_text(pg,path):
    pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path=path,format="Letter")
    return subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
def pdf_ex(t, names): # exercise names in the order they appear in the PDF
    pos=sorted((t.find(n),n) for n in names if t.find(n)>=0); return [n for _,n in pos]
ALL=["Rondo 4v2","Positional Rondo","Pass and Move Squares","1v1 Competition","Possession 8v5","5v5 +2 Possession Game","Build Up 9v9 Situation","3v2 Build Up","2v2 Overloads","6v6 Small Sided","Game 7v7 Build Up","4v2 Build Up"]
with sync_playwright() as p:
    b=p.chromium.launch()
    for label,vp in [("desktop",{'width':1440,'height':900}),("tablet",{'width':768,'height':1024}),("mobile",{'width':390,'height':844})]:
        ctx=b.new_context(viewport=vp); pg=ctx.new_page(); route(pg); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(B+"#build"); pg.wait_for_timeout(800)
        pg.select_option("#bAge","U11-U12"); pg.select_option("#bPlayers","12"); pg.click("#bN [data-n='4']"); pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(300); settle(pg)
        screen=pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
        t0=pdf_ex(pdf_text(pg,f"/tmp/{label}-0.pdf"),ALL)
        pg.goto(B+"#week-2"); pg.wait_for_timeout(400)
        wk=pdf_text(pg,f"/tmp/{label}-wk.pdf")
        ok(label+" week prints the week", "Building out from the back" in wk and pdf_ex(wk,ALL)==["Rondo 4v2","3v2 Build Up","Build Up 9v9 Situation"])
        pg.goto(B+"#build"); pg.wait_for_timeout(400)
        screen2=pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
        t1=pdf_text(pg,f"/tmp/{label}-1.pdf")
        ok(label+" generator→week→back: same exercises, same order in PDF", screen==screen2==t0==pdf_ex(t1,ALL) and "Building out" not in t1, f"{pdf_ex(t1,ALL)}")
        pg.click("#bPrint") if False else None
        # week U11 -> U9 (no session)
        pg.goto(B+"#week-2"); pg.wait_for_timeout(300); pg.goto(B+"#week-1"); pg.wait_for_timeout(300)
        t=pdf_text(pg,f"/tmp/{label}-u9.pdf")
        ok(label+" U9-U10 without session prints an honest message", "no session published for U9-U10" in t and not pdf_ex(t,ALL))
        ok(label+" sheet cleared after printing", pg.evaluate("dispatchEvent(new Event('afterprint')), document.getElementById('printSheet').innerHTML")=="")
        # 12 -> 6 pending
        pg.goto(B+"#build"); pg.wait_for_timeout(300)
        pg.select_option("#bPlayers","6"); pg.wait_for_timeout(200)
        note=pg.inner_text("#bNote")
        ok(label+" pending: notice shown", "Filters changed" in note, note[:70])
        ok(label+" pending: print and swap disabled", pg.is_disabled("#bPrint") and all(pg.eval_on_selector_all("[data-swap]","b=>b.map(x=>x.disabled)")))
        t=pdf_text(pg,f"/tmp/{label}-pend.pdf")
        ok(label+" pending: Cmd+P prints no old plan", "filters changed" in t.lower() and not pdf_ex(t,ALL))
        pg.reload(); pg.wait_for_timeout(800)
        ok(label+" reload keeps form (6) and old plan marked pending", pg.input_value("#bPlayers")=="6" and "Filters changed" in pg.inner_text("#bNote") and pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")==screen)
        pg.click("#bAgain"); pg.wait_for_timeout(300); settle(pg)
        st=pg.evaluate("JSON.parse(localStorage.getItem('fsc-s-build'))")
        new=pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
        ok(label+" Generate again reads the 4 current values", st["applied"]=={"age":"U11-U12","players":"6","obj":"","n":4} and pg.is_enabled("#bPrint"), json.dumps(st["applied"]))
        tn=pdf_ex(pdf_text(pg,f"/tmp/{label}-6.pdf"),ALL)
        ok(label+" PDF after regenerating = screen", tn==new, f"{new}")
        # number of exercises change only on the seg = pending too
        pg.click("#bN [data-n='2']"); pg.wait_for_timeout(100)
        ok(label+" changing number of exercises marks pending", pg.is_disabled("#bPrint"))
        pg.click("#bN [data-n='4']"); pg.wait_for_timeout(100); settle(pg)
        ok(label+" back to applied values clears pending", pg.is_enabled("#bPrint") and "Filters changed" not in pg.inner_text("#bNote"))
        if label!="desktop": pg.select_option("#bPlayers","12"); pg.wait_for_timeout(100); pg.screenshot(path=f"/tmp/{label}-pending.png")
        else: pg.select_option("#bPlayers","12"); pg.wait_for_timeout(100); pg.locator("#buildView").screenshot(path="/tmp/desktop-pending.png")
        ok(label+" no JS errors", not errs, str(errs))
        ctx.close()
    # old saved format still loads
    ctx=b.new_context(); pg=ctx.new_page(); route(pg)
    pg.goto(B+"#week-2"); pg.wait_for_timeout(800); pg.evaluate("""localStorage.setItem('fsc-s-build', JSON.stringify({age:'U11-U12',players:'12',obj:'',n:3,names:['Rondo 4v2','6v6 Small Sided','4v2 Build Up']}))""")
    pg.goto(B+"#build"); pg.reload(); pg.wait_for_timeout(800)
    ok("old saved plan still loads, not pending", pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")==['Rondo 4v2','6v6 Small Sided','4v2 Build Up'] and "Filters changed" not in pg.inner_text("#bNote"))
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
