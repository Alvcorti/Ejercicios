# Task 6: counts from data, With video, no empty player, keyboard (Tab, Shift+Tab, Escape, focus return), image zoom.
import sys, os, csv, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import real_snapshot as RS, videos as V
from playwright.sync_api import sync_playwright
ROOT="http://localhost:8765/Ejercicios/"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
def body():
    o=io.StringIO(); w=csv.writer(o,quoting=csv.QUOTE_ALL); w.writerow(RS.H)
    for (n,c,v,p,a,ob,d),im in zip(RS.ROWS,RS.IMGS):
        desc,vid=V.MEDIA.get(n,(True,""))
        w.writerow([n,c,im+".jpg","Description of "+n if desc else "",vid,v,p,a,ob,"","",d])
    return o.getvalue()
B=body()
def route(pg):
    pg.route('**/fonts.g*/**',lambda r: r.abort())
    pg.route('**/docs.google.com/**',lambda r: r.fulfill(status=200,content_type="text/csv",body=B))
    pg.route('**/youtube-nocookie.com/**',lambda r: r.fulfill(status=200,content_type="text/html",body="<p>video</p>"))
active=lambda pg: pg.evaluate("(()=>{const a=document.activeElement;return (a.id||'')+'|'+a.tagName+'|'+(a.textContent||'').trim().slice(0,30)})()")
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h in [(1440,900),(768,1024),(390,844)]:
        L=f"{w}px"
        ctx=b.new_context(viewport={'width':w,'height':h}); pg=ctx.new_page(); route(pg); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(ROOT+"library.html"); pg.wait_for_timeout(800)
        if w==1440:
            ok("counts from data: 54 exercises, 20 with video", pg.inner_text("#nEx")=="54" and pg.inner_text("#nVid")=="20", (pg.inner_text("#nEx"),pg.inner_text("#nVid")))
            ok("badge only on real videos", pg.locator(".badge").count()==20)
        # search + filter, then With video
        pg.fill("#q","rondo"); pg.wait_for_timeout(100); pg.check("#fVid"); pg.wait_for_timeout(150)
        cards=pg.eval_on_selector_all(".card h3","h=>h.map(x=>x.textContent)")
        ok(L+" With video + search: only rondos with a real video", cards and all(V.MEDIA[n][1] and "youtu" in V.MEDIA[n][1] or "youtube" in V.MEDIA[n][1] for n in cards) and "Mannequin Rondo" not in cards, cards)
        # keyboard: focus a View button, open with Enter
        btn=pg.locator(".card button.btn[data-view]").first; btn.focus(); name=pg.locator(".card h3").first.inner_text()
        pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
        ok(L+" Enter opens the exercise, focus on Close", pg.locator("#lb.open").count()==1 and active(pg).startswith("lbClose"))
        ok(L+" with video: player shown", pg.is_visible("#lbVidSec") and pg.locator("#lbVid iframe").count()==1)
        seen=set()
        for i in range(25): pg.keyboard.press("Tab"); seen.add(pg.evaluate("document.activeElement.closest('#lb')!==null"))
        ok(L+" Tab stays inside the exercise", seen=={True})
        pg.locator("#lbClose").focus(); pg.keyboard.press("Shift+Tab"); 
        ok(L+" Shift+Tab from the first control wraps to the last", pg.evaluate("document.activeElement.closest('#lb')!==null") and not active(pg).startswith("lbClose"), active(pg))
        # image zoom with the keyboard
        pg.locator("#lbImg").focus(); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
        ok(L+" Enter on the diagram enlarges it, focus on ✕", pg.locator(".zoomv").count()==1 and pg.evaluate("document.activeElement.className")=="zoomx")
        pg.keyboard.press("Tab"); ok(L+" Tab stays on ✕ while enlarged", pg.evaluate("document.activeElement.className")=="zoomx")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        ok(L+" Escape closes the zoom only, focus back on the diagram", pg.locator(".zoomv").count()==0 and pg.locator("#lb.open").count()==1 and active(pg).startswith("lbImg"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        ok(L+" Escape closes the exercise and focus returns to its View button", pg.locator("#lb.open").count()==0 and pg.evaluate("document.activeElement.dataset.view!==undefined"))
        ok(L+" search and filter kept after closing", pg.input_value("#q")=="rondo" and pg.is_checked("#fVid") and pg.eval_on_selector_all(".card h3","h=>h.map(x=>x.textContent)")==cards)
        # mouse, exercise without video, and one whose "video" is a web page
        pg.fill("#q",""); pg.uncheck("#fVid"); pg.wait_for_timeout(100)
        for n,expect in [("1v1 Competition","none"),("Mannequin Rondo","page"),("Pass and Move Profiles","nodesc")]:
            pg.fill("#q",n); pg.wait_for_timeout(100); pg.locator(".card .thumb").first.click(); pg.wait_for_timeout(150)
            if expect=="none": ok(L+" no video: no empty player, no 'No video yet'", pg.is_hidden("#lbVidSec") and "No video" not in pg.inner_text("#lb") and pg.is_hidden("#lbLinkSec"))
            if expect=="page": ok(L+" web page in the video column: shown as Related page, not a video", pg.is_hidden("#lbVidSec") and pg.is_visible("#lbLinkSec") and "Related page" in pg.inner_text("#lbLink"))
            if expect=="nodesc": ok(L+" Pass and Move Profiles: no invented description", "No description yet" in pg.inner_text("#lbDesc"))
            if w==390 and expect=="page": pg.screenshot(path=f"/tmp/lb-{w}.png")
            pg.click("#lbClose"); pg.wait_for_timeout(100)
        ok(L+" no JS errors", not errs, errs[:2]); ctx.close()
    ctx=b.new_context(); pg=ctx.new_page(); route(pg); pg.goto(ROOT+"index.html"); pg.wait_for_timeout(800)
    ok("home: counts from the library, no 'every exercise' promise", pg.inner_text("#homeCounts")=="54 exercises · 20 with video" and "for every exercise" not in pg.inner_text("body"), pg.inner_text("#homeCounts"))
    pg.goto(ROOT+"content-check.html"); pg.wait_for_timeout(1200)
    sec=pg.locator("section.ccsec").filter(has=pg.locator("h2",has_text="Pending resources"))
    ok("content check lists pending resources", "20 of 54 published exercises have a real video" in sec.inner_text() and sec.locator("tbody tr").count()==34, sec.locator("tbody tr").count())
    open("/tmp/pending_resources.txt","w").write(sec.inner_text())
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
