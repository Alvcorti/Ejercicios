# The library page still works on the shared adapter: counts, filters, opening a card, link with the stable ID.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import real_snapshot as RS
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); RS.route(pg); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/Ejercicios/library.html"); pg.wait_for_timeout(800)
    vis=sum(r[2]=="Sí" for r in RS.ROWS)
    print("count shows visible only:", pg.inner_text("#nEx")==str(vis), pg.inner_text("#nEx"), vis)
    n0=pg.locator(".card").count(); pg.select_option("#fPlayers","6"); pg.wait_for_timeout(200); n1=pg.locator(".card").count()
    print("players filter works:", n1<n0, n0, n1)
    pg.select_option("#fPlayers",""); pg.locator("[data-view]").first.click(); pg.wait_for_timeout(200)
    print("card opens, link uses ID:", pg.locator("#lb.open").count()==1, pg.url.split("#")[1])
    print("errors:", errs); b.close()
