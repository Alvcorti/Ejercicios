# Loads the club's Control_Post_Game.csv into content-check.html and checks it matches the current options by key.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import real_snapshot as RS
from playwright.sync_api import sync_playwright
f=sys.argv[1] if len(sys.argv)>1 else "/tmp/Control_Post_Game.csv"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); RS.route(pg)
    pg.goto("http://localhost:8765/Ejercicios/content-check.html"); pg.wait_for_timeout(1200)
    print(pg.inner_text(".ccsum").replace("\n"," "))
    for h in ["Drill age doesn't cover","Behaviours with no visible Simpler"]:
        sec=pg.locator("section.ccsec").filter(has=pg.locator("h2", has_text=h)); print(h, "→ rows:", sec.locator("tbody tr").count())
    pg.set_input_files("#ccFile",f); pg.wait_for_timeout(500)
    print(pg.inner_text("#ccCtl")[:400])
    b.close()
