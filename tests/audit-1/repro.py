import sys, subprocess
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fixtures import route
from playwright.sync_api import sync_playwright
B="http://localhost:8765/Ejercicios/sessions.html"
def pdf_names(pg,path):
    pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path=path,format="Letter")
    t=subprocess.run(["pdftotext","-layout",path,"-"],capture_output=True,text=True).stdout
    return [l.strip() for l in t.splitlines() if l.strip()][:14]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1280,'height':900}); pg=ctx.new_page(); route(pg)
    pg.goto(B+"#build"); pg.wait_for_timeout(800)
    pg.select_option("#bAge","U11-U12"); pg.select_option("#bPlayers","12"); pg.click("#bN [data-n='3']"); pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(300)
    shown=pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)"); print("BUILT on screen:",shown)
    pg.goto(B+"#week-2"); pg.wait_for_timeout(400); pg.goto(B+"#build"); pg.wait_for_timeout(400)
    print("BUG A · build view after visiting week, Cmd+P prints:", pdf_names(pg,"/tmp/a.pdf")[:6])
    pg.goto(B+"#week-1"); pg.wait_for_timeout(400)
    print("BUG B · U9-U10 (no session) screen:", pg.inner_text("#weekBody")[:60], "| Cmd+P prints:", pdf_names(pg,"/tmp/b.pdf")[:4])
    pg.goto(B+"#build"); pg.wait_for_timeout(400)
    pg.select_option("#bPlayers","6"); pg.wait_for_timeout(200)
    print("BUG C · after changing 12→6 without rebuilding: print enabled:", pg.is_enabled("#bPrint"), "| any pending notice:", "change" in pg.inner_text("#bBar").lower())
    pg.click("#bAgain"); pg.wait_for_timeout(300)
    print("BUG D · Generate again used players filter:", pg.evaluate("JSON.parse(localStorage.getItem('fsc-s-build')).players"), "(form says 6)")
    pg.reload(); pg.wait_for_timeout(800)
    print("BUG E · after reload form shows:", pg.input_value("#bPlayers"))
    b.close()
