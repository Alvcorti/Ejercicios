# Task 4: club week (Mon-Sun, America/Chicago), status, latest published vs this week, network error, shared links.
import sys, os, csv, io, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fixtures as FX
from playwright.sync_api import sync_playwright
ROOT="http://localhost:8765/Ejercicios/"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
H=["Edad","Semana","Fecha inicio","Título","Objetivo","Ejercicio 1","Ejercicio 2","Ejercicio 3","Notas","Visible","Estado"]
def sess(rows):
    o=io.StringIO(); csv.writer(o,quoting=csv.QUOTE_ALL).writerows([H]+rows); return o.getvalue()
BASE=[
 ["U11-U12","1","2026-11-30","Week one possession","Possession","Rondo 4v2","Possession 8v5","","","Sí",""],
 ["U11-U12","2","2026-12-07","Building out from the back","Build-up","Rondo 4v2","3v2 Build Up","","Coach notes","Sí",""],     # no status = published
 ["U11-U12","3","2026-12-21","Future session","Pressing","Rondo 4v2","","","","Sí","Published"],                            # future
 ["U11-U12","9","2026-12-14","DRAFT not ready","Pressing","Rondo 4v2","","","","Sí","Draft"],                                  # draft
 ["U11-U12","0","2026-12-08","EXAMPLE · Building out","Build-up","Rondo 4v2","","","","Sí","Example"],                         # example
 ["U13-U14","2","2026-12-07","Incomplete one","Build-up","Rondo 4v2","An exercise that was removed","","","Sí",""],
]
def page(b, now, rows=BASE, fail=False, tz="Europe/Madrid"):
    ctx=b.new_context(timezone_id=tz); pg=ctx.new_page()
    pg.add_init_script(f"window.FSC_NOW='{now}'")
    pg.route('**/fonts.g*/**',lambda r: r.abort())
    body=sess(rows)
    def h(r):
        if "Sesiones" in r.request.url:
            return r.abort() if fail else r.fulfill(status=200,content_type="text/csv",body=body)
        r.fulfill(status=200,content_type="text/csv",body=FX.EJ_CSV)
    pg.route('**/docs.google.com/**',h); return ctx,pg
def text(pg): return pg.inner_text("#weekBody")
with sync_playwright() as p:
    b=p.chromium.launch()
    # Tuesday 15 Dec (the review day): the only session is from the week of 7 Dec -> latest published, not "this week"
    ctx,pg=page(b,"2026-12-15T18:00:00Z"); pg.goto(ROOT+"sessions.html#week-2"); pg.wait_for_timeout(700)
    t=text(pg); opts=pg.eval_on_selector_all("#weekPick option","o=>o.map(x=>x.textContent)")
    ok("15 Dec: says there is no session for this week (Dec 14–20)", "no session for this week (Dec 14–20, 2026)" in t and "LATEST PUBLISHED" in t.upper(), t[:140].replace("\n"," | "))
    ok("15 Dec: shows the 7 Dec session as latest published", "Building out from the back" in t and "Dec 7–13, 2026" in t)
    ok("future, draft and example sessions are not listed", opts==["Week 2 · Dec 7–13, 2026","Week 1 · Nov 30–Dec 6, 2026"] and "Future session" not in t and "DRAFT" not in t and "EXAMPLE" not in t, opts)
    ok("no editorial instructions shown", "Sesiones" not in pg.inner_text("body"))
    # shared week link
    pg.select_option("#weekPick","2026-11-30"); pg.wait_for_timeout(200)
    link=pg.url; ok("choosing a week puts it in the link", link.endswith("#week-2/2026-11-30"), link)
    ctx2,p2=page(b,"2026-12-15T18:00:00Z"); p2.goto(link); p2.wait_for_timeout(700)
    ok("the link opens the same week in another browser", p2.input_value("#weekPick")=="2026-11-30" and "Week one possession" in text(p2))
    p2.reload(); p2.wait_for_timeout(700); ok("and after reload", p2.input_value("#weekPick")=="2026-11-30"); ctx2.close()
    # empty age group
    pg.goto(ROOT+"sessions.html#week-1"); pg.wait_for_timeout(400)
    ok("U9-U10 with no session: says so", "There is no session published for U9-U10 yet" in text(pg))
    # incomplete plan
    pg.goto(ROOT+"sessions.html#week-3"); pg.wait_for_timeout(400)
    t=text(pg); ok("missing exercise: plan marked incomplete, not definitive", "Incomplete plan: 1 of 2 exercises" in t and "isn't available in the library right now" in t, t[:200].replace("\n"," | "))
    pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path="/tmp/inc.pdf")
    pt=subprocess.run(["pdftotext","-layout","/tmp/inc.pdf","-"],capture_output=True,text=True).stdout
    ok("PDF of the incomplete plan says so", "INCOMPLETE" in pt and "Incomplete plan" in pt)
    ctx.close()
    # Sunday 13 Dec in Lombard: the week of 7 Dec is this week
    ctx,pg=page(b,"2026-12-13T20:00:00Z"); pg.goto(ROOT+"sessions.html#week-2"); pg.wait_for_timeout(700)
    ok("Sunday 13 Dec: the 7 Dec session is this week's", "THIS WEEK" in text(pg).upper() and "no session for this week" not in text(pg) and pg.eval_on_selector_all("#weekPick option","o=>o[0].textContent")=="This week · Dec 7–13, 2026"); ctx.close()
    # Sunday 21:00 in Lombard is already Monday in Madrid: the club's week still counts
    ctx,pg=page(b,"2026-12-14T03:00:00Z"); pg.goto(ROOT+"sessions.html#week-2"); pg.wait_for_timeout(700)
    ok("Sunday 21:00 Lombard (Monday in Madrid): still the club's Sunday", "no session for this week" not in text(pg) and "Building out from the back" in text(pg)); ctx.close()
    # Monday 14 Dec: new week, nothing published yet
    ctx,pg=page(b,"2026-12-14T15:00:00Z"); pg.goto(ROOT+"sessions.html#week-2"); pg.wait_for_timeout(700)
    ok("Monday 14 Dec: new club week, no session yet", "no session for this week (Dec 14–20, 2026)" in text(pg)); ctx.close()
    # network failure vs no plan
    ctx,pg=page(b,"2026-12-15T18:00:00Z",fail=True); pg.goto(ROOT+"sessions.html#week-2"); pg.wait_for_timeout(1200)
    t=text(pg); ok("network failure: different from 'no session', offers to try again", "Couldn't load the weekly sessions" in t and "doesn't mean there is no session" in t and pg.locator("#weekRetry").count()==1)
    pg.unroute('**/docs.google.com/**'); FXb=sess(BASE)
    pg.route('**/docs.google.com/**',lambda r: r.fulfill(status=200,content_type="text/csv",body=FXb if "Sesiones" in r.request.url else FX.EJ_CSV))
    pg.click("#weekRetry"); pg.wait_for_timeout(800)
    ok("try again loads the sessions", "Building out from the back" in text(pg)); ctx.close()
    # methodology: age and week in the link and after reload; shared
    ctx,pg=page(b,"2026-12-15T18:00:00Z"); pg.goto(ROOT+"methodology.html#guide-2-w3"); pg.wait_for_timeout(500)
    pressed=lambda: pg.eval_on_selector_all("#weekChips [aria-pressed=true]","b=>b.map(x=>x.textContent)")
    ok("methodology link U11-U12 week 3 opens that week", pressed()==["3"] and "U11-U12" in pg.inner_text("#crumbs") and "Week 3" in pg.inner_text("#crumbs"), pg.inner_text("#crumbs"))
    pg.click("#weekChips button:text-is('5')"); pg.wait_for_timeout(150)
    ok("choosing week 5 updates the link", pg.url.endswith("#guide-2-w5"))
    pg.reload(); pg.wait_for_timeout(500); ok("reload keeps age and week", pressed()==["5"] and pg.url.endswith("#guide-2-w5"))
    ctx2,p2=page(b,"2026-12-15T18:00:00Z"); p2.goto(ROOT+"methodology.html#guide-2-w3"); p2.wait_for_timeout(500)
    ok("shared link in another browser", p2.eval_on_selector_all("#weekChips [aria-pressed=true]","b=>b.map(x=>x.textContent)")==["3"]); ctx2.close()
    # format kept: pick 9v9, then the home link opens 9v9
    pg.goto(ROOT+"methodology.html#system-1"); pg.wait_for_timeout(300)
    pg.goto(ROOT+"index.html"); pg.wait_for_timeout(300); pg.click("a[href='methodology.html#system']"); pg.wait_for_timeout(500)
    ok("home link keeps the selected format (9v9)", pg.eval_on_selector_all("#fmtSeg [aria-selected=true]","b=>b.map(x=>x.textContent)")==["9v9"])
    # home shortcuts
    pg.goto(ROOT+"sessions.html#week-3"); pg.wait_for_timeout(300); pg.goto(ROOT+"index.html"); pg.wait_for_timeout(200)
    pg.click("a[href='sessions.html#week']"); pg.wait_for_timeout(700)
    ok("home 'This week's session' opens the last age group used", pg.url.endswith("#week-3") and "U13-U14" in pg.inner_text("#weekTitle"))
    pg.goto(ROOT+"index.html"); pg.click("a[href='sessions.html#build']"); pg.wait_for_timeout(500)
    ok("home 'Build my session' opens the builder", pg.is_visible("#buildView"))
    for w in (1440,768,390):
        pg.set_viewport_size({"width":w,"height":900}); pg.goto(ROOT+"index.html"); pg.wait_for_timeout(300); pg.screenshot(path=f"/tmp/home-{w}.png",full_page=True)
    ctx.close(); b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
