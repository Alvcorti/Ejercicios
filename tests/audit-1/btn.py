import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from fixtures import route
from playwright.sync_api import sync_playwright
def settle(pg):  # since task 2 the builder asks how all players take part; pick the first choice so the plan can print
    for i in range(pg.locator("[data-org]").count()): pg.locator("[data-org]").nth(i).select_option(index=1)
    pg.wait_for_timeout(100)

B="http://localhost:8765/Ejercicios/sessions.html"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); route(pg)
    pg.add_init_script("window.print=()=>{window.__printed=document.getElementById('printSheet').innerText}")
    pg.goto(B+"#build"); pg.wait_for_timeout(800)
    pg.select_option("#bAge","U11-U12"); pg.select_option("#bPlayers","12"); pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(300); settle(pg)
    names=pg.eval_on_selector_all("#bBody h3","h=>h.map(x=>x.textContent)")
    pg.goto(B+"#week-2"); pg.wait_for_timeout(300); pg.click("#weekPrint"); pg.wait_for_timeout(600)
    w=pg.evaluate("window.__printed"); print("week button prints week:", "Building out from the back" in w)
    pg.goto(B+"#build"); pg.wait_for_timeout(300); pg.click("#bPrint"); pg.wait_for_timeout(600)
    t=pg.evaluate("window.__printed"); print("build button prints build plan:", all(n in t for n in names) and "Building out" not in t, names)
    b.close()
