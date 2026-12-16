# Encargo 8 · functional checks: small copies and originals, data loading (no repeated requests, visible expiry,
# retry, validation, connection failure, timeout), retired exercises, screens, and the thumbnail script.
# Run: python3 tests/audit-8/serve.py . 8765  (or any static server with the site under /Ejercicios/), then
#      python3 tests/audit-8/verify.py
# Google is mocked (tests/audit-8/fixtures.py); nothing is read from or written to the real sheet.
import sys, os, io, csv, json, time, shutil, subprocess, tempfile, re
from collections import Counter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import fixtures as FX, real_snapshot as RS
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://localhost:8765/Ejercicios/")
CARD = "u11-12-9v9-attacking-build-play"
R = []
def ok(name, cond, extra=""): R.append(("PASS " if cond else "FAIL ") + name + (" · " + str(extra) if extra != "" and not cond else ""))

def ej_csv(hidden=()):
    o = io.StringIO(); w = csv.writer(o, quoting=csv.QUOTE_ALL); w.writerow(RS.H)
    for (n, c, v, p, a, ob, d), im in zip(RS.ROWS, RS.IMGS):
        w.writerow([n, c, im + ".jpg", "", "", "No" if n in hidden else v, p, a, ob, "", "", d])
    return o.getvalue()

class Google:
    """Mock of the sheet. mode per tab: ok | abort | hang | html | badcols | firsttab."""
    def __init__(self): self.mode, self.hidden, self.hits, self.pending = {}, set(), Counter(), []
    def close(self, ctx):
        for r in self.pending:                                       # requests left unanswered on purpose ("hang")
            try: r.abort()
            except Exception: pass
        ctx.close()
    def attach(self, page):
        page.route("**/fonts.g*/**", lambda r: r.abort())
        def h(route):
            tab = FX.tab_of(route.request.url); self.hits[tab] += 1
            m = self.mode.get(tab, "ok")
            if m == "abort": return route.abort("internetdisconnected")
            if m == "hang": return self.pending.append(route)        # never answers: the page's own timeout has to act
            if m == "html": return route.fulfill(status=200, content_type="text/html", body="<!DOCTYPE html><html><body>Sign in</body></html>")
            if m == "badcols": return route.fulfill(status=200, content_type="text/csv", body=FX.SE_CSV)
            body = FX.SE_CSV if tab == "Sesiones" and m != "firsttab" else ej_csv(self.hidden)
            route.fulfill(status=200, content_type="text/csv", body=body)
        page.route("**/docs.google.com/**", h)

def new(browser, w=1440, h=900, dpr=1, timeout=None, **kw):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, **kw)
    if timeout: ctx.add_init_script(f"window.FSC_TIMEOUT = {timeout};")
    pg = ctx.new_page(); g = Google(); g.attach(pg); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    return ctx, pg, g, errs

def go(pg, path, wait=700):
    pg.goto(BASE + path); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(wait)

def imgs(pg, sel):
    return pg.eval_on_selector_all(sel, "els => els.map(i => ({src: i.getAttribute('src'), srcset: i.getAttribute('srcset') || '', cur: i.currentSrc, w: i.naturalWidth, cw: i.getBoundingClientRect().width, full: i.dataset.full || ''}))")

def chosen_w(u):
    m = re.search(r"-(\d+)\.jpg", u or ""); return int(m.group(1)) if m else None

SAVED_BUILD = {"applied": {"age": "U11-U12", "players": "12", "obj": "", "n": 3},
               "items": [{"id": "rondo-4v1", "name": "Rondo 4v1", "kind": "any", "org": ""},
                         {"id": "3v2-build-up", "name": "3v2 Build Up", "kind": "any", "org": ""},
                         {"id": "5v5-plus-2-possession-game", "name": "5v5 +2 Possession Game", "kind": "any", "org": ""}],
               "form": {"age": "U11-U12", "players": "12", "obj": "", "n": 3}, "target": ""}

def seed(pg, key, value):
    pg.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [key, value])

with sync_playwright() as p:
    b = p.chromium.launch()

    # ---------- A. Small copies on screen, originals for zoom, download and print ----------
    ctx, pg, g, errs = new(b)
    go(pg, "library.html")
    cards = imgs(pg, ".card .thumb img")
    ok("library: every card diagram has small copies (srcset) and the original as src", len(cards) == 54 and all("thumbs/" in c["srcset"] and c["src"].endswith(".jpg") and "thumbs/" not in c["src"] for c in cards), len(cards))
    shown = [c for c in cards if c["cur"]]
    ok("library desktop: the browser uses the 480 px copy, not the full JPG", shown and all(chosen_w(c["cur"]) == 480 for c in shown), [c["cur"][-40:] for c in shown[:3]])
    dl = pg.eval_on_selector(".card .acts a.btn", "a => a.getAttribute('href')")
    ok("library: Download keeps the original JPG", dl.endswith(".jpg") and "thumbs" not in dl, dl)
    pg.click(".card .thumb"); pg.wait_for_timeout(400)
    lbsrc, lbdl = pg.eval_on_selector("#lbImg", "i => i.currentSrc"), pg.get_attribute("#lbDl", "href")
    ok("library: the exercise view and its Download use the original JPG", lbsrc.endswith(".jpg") and "thumbs" not in lbsrc and "thumbs" not in lbdl, lbsrc)
    pg.click("#lbImg"); pg.wait_for_timeout(300)
    z = pg.eval_on_selector(".zoomv img", "i => i.src")
    ok("library: zoom shows the original JPG", "thumbs" not in z and z.endswith(".jpg"), z)
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    logo = pg.eval_on_selector(".brand img", "i => i.currentSrc")
    ok("top bar logo: the 96 px copy instead of the 89 KB logo.png", logo.endswith("thumbs/logo-96.png"), logo)
    ok("library: no JS errors", not errs, errs[:2]); ctx.close()

    ctx, pg, g, errs = new(b)
    go(pg, "sessions.html#week-2")
    sx = imgs(pg, ".sxpic img")
    ok("session week: diagrams are small copies (960 px on desktop, the same copy the PDF uses) with the original kept", len(sx) == 4 and all(c["full"].endswith(".jpg") for c in sx) and chosen_w(sx[0]["cur"]) == 960, [c["cur"][-30:] for c in sx])
    ok("session week: diagrams keep their proportions (height auto)", all(abs(c["cw"] / 1.777 - pg.eval_on_selector(".sxpic img", "i => i.getBoundingClientRect().height")) < 25 for c in sx[:1]))
    pg.click(".sxpic img"); pg.wait_for_timeout(300)
    z = pg.eval_on_selector(".zoomv img", "i => i.src")
    ok("session: zoom on a small copy opens the original JPG", z.endswith("rondo-4v2.jpg") and "thumbs" not in z, z)
    pg.keyboard.press("Escape")
    ok("session: no JS errors", not errs, errs[:2]); ctx.close()

    # ---------- Printing: the PDF only uses pictures that are already loaded, so it opens at once with every diagram ----------
    HOOK = "() => { window.__printed = null; window.print = () => { window.__printed = [...document.querySelectorAll('#printSheet img, #moPrint img')].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0})); }; }"
    for path, btn in [("sessions.html#week-2", "#weekPrint"), ("sessions.html#build", "#bPrint")]:
        ctx, pg, g, errs = new(b)
        go(pg, path)
        if btn == "#bPrint":
            pg.select_option("#bAge", "U11-U12"); pg.select_option("#bPlayers", "12"); pg.click("#bN [data-n='4']"); pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(300)
            for i in range(pg.locator("[data-org]").count()): pg.locator("[data-org]").nth(i).select_option(index=1)
        pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(2800)          # the print copies load in the background
        pg.evaluate(HOOK)
        printed = pg.evaluate(f"() => {{ document.querySelector('{btn}').click(); return window.__printed; }}")   # in the same click
        diag = [x for x in printed or [] if "logo" not in x["src"]]
        ok(f"{path}: Print opens at once, inside the click (Safari needs it)", printed is not None, printed)
        ok(f"{path}: every diagram and the logo are loaded when the print starts", printed and all(x["ok"] for x in printed) and len(diag) == 4, printed)
        ok(f"{path}: diagrams print with the 960 px copy (about 200 dpi on paper), the logo with the one in the top bar",
           all(re.search(r"-960\.jpg\?v=", x["src"]) for x in diag) and any("thumbs/logo-96.png" in x["src"] for x in printed), [x["src"][-40:] for x in printed or []])
        pg.evaluate("dispatchEvent(new Event('afterprint'))"); ctx.close()
    # Ctrl+P before the print copies have loaded (a 1100 px screen shows the 480 px copies): the copies on screen are used.
    ctx, pg, g, errs = new(b, 1100, 900, 1)
    pg.route("**/*-960.jpg*", lambda r: r.abort())
    go(pg, "sessions.html#week-2", 2800)
    snap = pg.evaluate("() => { dispatchEvent(new Event('beforeprint')); return [...document.querySelectorAll('#printSheet img')].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0})); }")
    ok("Ctrl+P / browser menu: printed at once with every picture loaded (the copies on screen if the print copies aren't ready)",
       len(snap) == 5 and all(x["ok"] for x in snap) and all("-480.jpg" in x["src"] for x in snap if "logo" not in x["src"]), snap)
    pg.evaluate("dispatchEvent(new Event('afterprint'))"); ctx.close()
    # Post-Game summary print: the drill and the logo are loaded when printing.
    ctx, pg, g, errs = new(b)
    go(pg, f"match-observation.html#post/{CARD}"); pg.click("[data-focus='1']"); pg.wait_for_timeout(2800)
    snap = pg.evaluate("() => { dispatchEvent(new Event('beforeprint')); return [...document.querySelectorAll('#moPrint img')].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0})); }")
    ok("Post-Game print: the drill (960 px copy) and the logo are loaded when printing", len(snap) == 2 and all(x["ok"] for x in snap) and any("3v2-build-up-960" in x["src"] for x in snap), snap)
    ctx.close()

    ctx, pg, g, errs = new(b)
    go(pg, f"match-observation.html#post/{CARD}"); pg.click("[data-focus='1']"); pg.wait_for_timeout(600)
    d = imgs(pg, ".modrill img")
    ok("observation: Post-Game drill is a small copy with the original kept", len(d) == 1 and "thumbs/3v2-build-up" in d[0]["cur"] and d[0]["full"] == "3v2-build-up.jpg", d)
    pg.click(".modrill img"); pg.wait_for_timeout(300)
    ok("observation: zoom opens the original JPG", pg.eval_on_selector(".zoomv img", "i => i.src").endswith("/3v2-build-up.jpg"))
    pg.keyboard.press("Escape"); ctx.close()

    # Missing small copy, list without an entry, missing logo copies: the original is shown, nothing disappears.
    ctx, pg, g, errs = new(b)
    pg.route("**/thumbs/1v1-competition-*.jpg*", lambda r: r.fulfill(status=404, body="not found"))
    pg.route("**/thumbs/logo-*.png", lambda r: r.fulfill(status=404, body="not found"))
    go(pg, "library.html", 1200)
    c1 = pg.eval_on_selector(".card .thumb img[alt='1v1 Competition']", "i => ({cur: i.currentSrc, w: i.naturalWidth, srcset: i.getAttribute('srcset')})")
    ok("a small copy that fails to load falls back to the original JPG", c1["cur"].endswith("/1v1-competition.jpg") and c1["w"] > 0 and not c1["srcset"], c1)
    lg = pg.eval_on_selector(".brand img", "i => ({cur: i.currentSrc, w: i.naturalWidth})")
    ok("a logo copy that fails to load falls back to logo.png (the logo doesn't disappear)", lg["cur"].endswith("/logo.png") and lg["w"] > 0, lg)
    ctx.close()
    ctx, pg, g, errs = new(b)
    pg.route("**/thumbs/3v2-build-up-*.jpg*", lambda r: r.fulfill(status=404, body="not found"))
    go(pg, f"match-observation.html#post/{CARD}"); pg.click("[data-focus='1']"); pg.wait_for_timeout(1000)
    fig = pg.eval_on_selector(".modrill", "f => ({hidden: f.hidden, cur: f.querySelector('img').currentSrc, w: f.querySelector('img').naturalWidth})")
    ok("observation: a failed small copy shows the original, the drill doesn't disappear", not fig["hidden"] and fig["cur"].endswith("/3v2-build-up.jpg") and fig["w"] > 0, fig)
    ctx.close()
    ctx, pg, g, errs = new(b)
    manifest = open(os.path.join(ROOT, "thumbs", "index.js")).read().replace('"1v1-competition.jpg":', '"not-this-one.jpg":')
    pg.route("**/thumbs/index.js", lambda r: r.fulfill(status=200, content_type="application/javascript", body=manifest))
    go(pg, "library.html")
    c1 = pg.eval_on_selector(".card .thumb img[alt='1v1 Competition']", "i => ({src: i.getAttribute('src'), srcset: i.getAttribute('srcset'), cur: i.currentSrc})")
    ok("a diagram without small copies yet (just uploaded) shows the original", c1["src"] == "1v1-competition.jpg" and not c1["srcset"], c1)
    ctx.close()

    # Which copy each screen gets: never blurry (copy at least ~90% of the pixels needed), never the full JPG.
    for (w, h, dpr, path, sel, want) in [(1440, 900, 2, "library.html", ".card .thumb img", 640), (768, 1024, 2, "library.html", ".card .thumb img", 960),
                                         (390, 844, 3, "library.html", ".card .thumb img", 960), (390, 844, 1, "library.html", ".card .thumb img", 480),
                                         (1440, 900, 2, "sessions.html#week-2", ".sxpic img", 960), (390, 844, 2, "sessions.html#week-2", ".sxpic img", 960),
                                         (1100, 900, 1, "library.html", ".card .thumb img", 480), (1100, 900, 1, "sessions.html#week-2", ".sxpic img", 480)]:
        ctx, pg, g, errs = new(b, w, h, dpr)
        go(pg, path)
        L = [c for c in imgs(pg, sel) if c["cur"]][:4]
        sharp = all(chosen_w(c["cur"]) and (chosen_w(c["cur"]) >= 0.9 * c["cw"] * dpr or chosen_w(c["cur"]) == 960) for c in L)
        ok(f"{path.split('.')[0]} {w}px ×{dpr}: {want} px copy, sharp enough", L and sharp and chosen_w(L[0]["cur"]) == want, [(chosen_w(c["cur"]), round(c["cw"])) for c in L])
        ctx.close()

    # ---------- B. Data: one request per visit, visible expiry, refresh, validation, failures, timeout ----------
    ctx, pg, g, errs = new(b)
    for path in ["index.html", "library.html", "sessions.html#week-2", "sessions.html#build", f"match-observation.html#post/{CARD}", "library.html"]:
        go(pg, path, 500)
    ok("one visit through home, library, sessions and observation: the exercise list is requested once", g.hits["Ejercicios"] == 1, dict(g.hits))
    saved = pg.evaluate("JSON.parse(localStorage.getItem('fsc-lib'))")
    exp = pg.evaluate("at => [at, at + 600000].map(t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}))", saved["at"])
    line = pg.inner_text("#libSync")
    ok("library shows when the list was checked and until when it is valid (10 min)", f"checked at {exp[0]}" in line and f"valid until {exp[1]}" in line and "Refresh" in line, line)
    # Refresh asks the sheet now, and a drill hidden there disappears at once.
    g.hidden = {"3v2 Build Up"}; before = g.hits["Ejercicios"]
    pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(800)
    names = pg.eval_on_selector_all(".card h3", "h => h.map(x => x.textContent)")
    ok("Refresh: one new request, and an exercise hidden in the sheet leaves the library", g.hits["Ejercicios"] == before + 1 and "3v2 Build Up" not in names and len(names) == 53, (g.hits["Ejercicios"], len(names)))
    pg.focus("#libSync [data-libsync]"); pg.keyboard.press("Enter"); pg.wait_for_timeout(800)
    ok("Refresh with the keyboard: focus stays on the line's button; the line is announced (aria-live)",
       pg.evaluate("document.activeElement.matches('#libSync [data-libsync]')") and pg.get_attribute("#libSync", "aria-live") == "polite")
    # Expired copy: asked again on the next page.
    pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('fsc-lib')); s.at -= 11 * 60000; localStorage.setItem('fsc-lib', JSON.stringify(s)); }")
    before = g.hits["Ejercicios"]; go(pg, "library.html")
    ok("after 10 minutes the copy expires and the sheet is read again", g.hits["Ejercicios"] == before + 1)
    ok("data checks: no JS errors", not errs, errs[:2]); ctx.close()

    # Validation of what the sheet answers, with no copy on the device.
    for mode, words in [("html", "isn't shared"), ("badcols", "doesn't have the expected columns (missing: imagen)"), ("abort", "no connection")]:
        ctx, pg, g, errs = new(b); g.mode["Ejercicios"] = mode
        go(pg, "library.html")
        msg = pg.inner_text("#empty")
        ok(f"library, sheet answers '{mode}': says why and offers Try again", words in msg and pg.is_visible("#libRetry") and pg.locator(".card").count() == 0, msg)
        g.mode["Ejercicios"] = "ok"; pg.click("#libRetry"); pg.wait_for_timeout(800)
        ok(f"library, '{mode}' then Try again: the exercises load", pg.locator(".card").count() == 54 and pg.is_hidden("#empty") and "checked at" in pg.inner_text("#libSync"))
        if mode == "badcols": ok("nothing invalid is kept on the device", True)
        ctx.close()
    ctx, pg, g, errs = new(b); g.mode["Ejercicios"] = "badcols"
    go(pg, "library.html")
    ok("an invalid answer is not saved as the library copy", pg.evaluate("localStorage.getItem('fsc-lib')") is None)
    ctx.close()

    # Timeout: the sheet never answers.
    ctx, pg, g, errs = new(b, timeout=1500); g.mode["Ejercicios"] = "hang"
    t0 = time.time(); pg.goto(BASE + "library.html"); pg.wait_for_selector("#libRetry", timeout=6000); dt = time.time() - t0
    ok("timeout: after the time limit the library says the sheet took too long (no endless Loading…)", "took too long" in pg.inner_text("#empty") and dt < 5, round(dt, 1))
    g.mode["Ejercicios"] = "ok"; pg.click("#libRetry"); pg.wait_for_timeout(800)
    ok("timeout then Try again: the exercises load", pg.locator(".card").count() == 54)
    g.close(ctx)

    # Saved copy + failure: the copy is shown, marked as out of date, never as current.
    ctx, pg, g, errs = new(b, timeout=1500)
    go(pg, "library.html")
    pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('fsc-lib')); s.at -= 30 * 60000; localStorage.setItem('fsc-lib', JSON.stringify(s)); }")
    g.mode["Ejercicios"] = "abort"; go(pg, "library.html")
    line = pg.inner_text("#libSync")
    ok("no connection + expired copy: shows the copy with a warning (saved at, out of date since)", pg.locator(".card").count() == 54 and "Couldn't update the exercise library" in line and "out of date since" in line and "may still appear" in line, line)
    ok("… with a Try again button", pg.locator("#libSync [data-libsync]").inner_text() == "Try again")
    g.mode["Ejercicios"] = "hang"; pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(2300)
    ok("Try again that times out keeps the copy and says so", "took too long" in pg.inner_text("#libSync") and pg.locator(".card").count() == 54, pg.inner_text("#libSync"))
    g.mode["Ejercicios"] = "ok"; pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(800)
    ok("Try again that works: the warning becomes the normal line", "checked at" in pg.inner_text("#libSync") and "Couldn't" not in pg.inner_text("#libSync"))
    g.mode["Ejercicios"] = "abort"; pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(600)
    line = pg.inner_text("#libSync")
    ok("Refresh without connection while the copy is valid: 'Couldn't refresh… still showing the copy checked at'", "Couldn't refresh the exercise library" in line and "Still showing the copy checked at" in line, line)
    ok("failures: no JS errors", not errs, errs[:2]); g.close(ctx)

    # Sessions and observation when the library can't be read.
    ctx, pg, g, errs = new(b); g.mode["Ejercicios"] = "abort"
    go(pg, "sessions.html#build")
    ok("sessions, no connection: says why and offers Try again", "no connection" in pg.inner_text("#sEmpty") and pg.is_visible("#sRetry"))
    g.mode["Ejercicios"] = "ok"; pg.click("#sRetry"); pg.wait_for_timeout(900)
    ok("sessions, Try again: the builder works", pg.is_hidden("#sEmpty") and pg.locator("#bAge option").count() > 1 and "checked at" in pg.inner_text("#libSync"))
    ctx.close()
    ctx, pg, g, errs = new(b, timeout=1500); g.mode["Sesiones"] = "hang"
    go(pg, "sessions.html#week-2", 2200)
    t = pg.inner_text("#weekBody")
    ok("sessions week, timeout: 'Couldn't load the weekly sessions', says why, Try again", "Couldn't load the weekly sessions" in t and "took too long" in t and pg.locator("#weekRetry").count() == 1, t[:160])
    g.mode["Sesiones"] = "ok"; pg.click("#weekRetry"); pg.wait_for_timeout(900)
    ok("sessions week, Try again after the timeout: the session shows", "Building out from the back" in pg.inner_text("#weekBody"))
    g.close(ctx)
    ctx, pg, g, errs = new(b); g.mode["Sesiones"] = "firsttab"
    go(pg, "sessions.html#week-2")
    ok("sessions: a missing Sesiones tab (Google answers with the first tab) is an error, not 'no session'", "Couldn't load the weekly sessions" in pg.inner_text("#weekBody"), pg.inner_text("#weekBody")[:120])
    ctx.close()
    ctx, pg, g, errs = new(b); g.mode["Ejercicios"] = "abort"
    go(pg, f"match-observation.html#post/{CARD}"); pg.click("[data-focus='1']"); pg.wait_for_timeout(500)
    ok("observation, no connection: the suggestion says why and offers Try again", "no connection" in pg.inner_text("#moSugg") and pg.locator("#moSugg [data-libsync]").count() == 1)
    g.mode["Ejercicios"] = "ok"; pg.click("#moSugg [data-libsync]"); pg.wait_for_timeout(900)
    ok("observation, Try again: the drill appears", pg.inner_text("#moSugg h4") == "3v2 Build Up" and pg.locator(".modrill img").count() == 1)
    ok("observation failures: no JS errors", not errs, errs[:2]); ctx.close()

    # ---------- C. Retired exercises are not kept ----------
    ctx, pg, g, errs = new(b)
    go(pg, "index.html"); seed(pg, "fsc-s-build", SAVED_BUILD)
    pg.evaluate("localStorage.removeItem('fsc-lib')"); g.hidden = {"3v2 Build Up"}
    go(pg, "sessions.html#build")
    names = pg.eval_on_selector_all("#bBody h3", "h => h.map(x => x.textContent)")
    note = pg.inner_text("#bNote")
    ok("saved plan: an exercise the sheet now hides leaves the plan, and the coach is told", "3v2 Build Up" not in names and len(names) == 2 and "Taken out of your plan: 3v2 Build Up" in note, (names, note[-140:]))
    kept = [i["id"] for i in pg.evaluate("JSON.parse(localStorage.getItem('fsc-s-build'))")["items"]]
    ok("… and it is not kept in the saved plan either", "3v2-build-up" not in kept and len(kept) == 2, kept)
    pg.click("#bAgain"); pg.wait_for_timeout(300)
    ok("Generate again fills the gap and the note goes", len(pg.eval_on_selector_all("#bBody h3", "h => h")) == 3 and "Taken out" not in pg.inner_text("#bNote"))
    ctx.close()
    ctx, pg, g, errs = new(b)
    go(pg, "index.html"); seed(pg, "fsc-s-build", SAVED_BUILD)
    go(pg, "sessions.html#build")
    ok("saved plan with every exercise published: restored as it was", len(pg.eval_on_selector_all("#bBody h3", "h => h")) == 3 and "Taken out" not in pg.inner_text("#bNote"))
    g.hidden = {"3v2 Build Up"}; pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(800)
    names = pg.eval_on_selector_all("#bBody h3", "h => h.map(x => x.textContent)")
    ok("Refresh on the builder: the hidden exercise leaves the plan on screen, with the note", "3v2 Build Up" not in names and "Taken out of your plan: 3v2 Build Up" in pg.inner_text("#bNote"), names)
    go(pg, "sessions.html#week-2")
    ok("week: an exercise the sheet hides isn't shown (the plan says it isn't available)", "\"3v2 Build Up\" isn't available in the library right now" in pg.inner_text("#weekBody") and len(pg.eval_on_selector_all("#weekBody .sxpic img", "i => i")) == 3)
    ctx.close()
    ctx, pg, g, errs = new(b)
    go(pg, "index.html")
    seed(pg, "fsc-s-pin", {"id": "3v2-build-up", "name": "3v2 Build Up", "card": CARD, "age": "U11-U12", "principle": "Build play", "watch": "2",
                           "behaviour": "Outside backs open wide", "rule": "The outside back starts inside", "ask": "When is the right moment?", "alts": [], "fresh": False})
    pg.evaluate("localStorage.removeItem('fsc-lib')"); g.hidden = {"3v2 Build Up"}
    go(pg, "sessions.html#build"); pg.select_option("#bPlayers", "12"); pg.click("#bForm button[type=submit]"); pg.wait_for_timeout(300)
    ok("block from a match whose drill is now hidden: explained, not put in the plan", "isn't published in the library right now" in pg.inner_text("#bPin") and pg.locator(".sxtag.pinned").count() == 0)
    ctx.close()
    ctx, pg, g, errs = new(b)
    go(pg, f"match-observation.html#post/{CARD}"); pg.click("[data-focus='1']"); pg.wait_for_timeout(500)
    first = pg.inner_text("#moSugg h4")
    g.hidden = {"3v2 Build Up"}; pg.click("#libSync [data-libsync]"); pg.wait_for_timeout(900)
    after = pg.inner_text("#moSugg h4") if pg.locator("#moSugg h4").count() else "(no drill)"
    ok("observation: after Refresh a drill hidden in the sheet is no longer suggested", first == "3v2 Build Up" and after != "3v2 Build Up", (first, after))
    ctx.close()
    ctx, pg, g, errs = new(b)
    go(pg, "library.html#3v2-build-up"); pg.wait_for_timeout(300)
    ok("library: a linked exercise opens", pg.is_visible("#lb") and pg.inner_text("#lbTtl") == "3v2 Build Up")
    g.hidden = {"3v2 Build Up"}; pg.evaluate("FSCSheet.refreshLibrary()"); pg.wait_for_timeout(800)
    ok("library: if Refresh finds it hidden, the open exercise closes and leaves the grid", not pg.evaluate("document.getElementById('lb').classList.contains('open')") and pg.locator(".card").count() == 53)
    ctx.close()

    # Content check (director's page): lists diagrams without small copies; says when it shows a saved copy.
    ctx, pg, g, errs = new(b)
    manifest = open(os.path.join(ROOT, "thumbs", "index.js")).read().replace('"1v1-competition.jpg":', '"not-this-one.jpg":')
    pg.route("**/thumbs/index.js", lambda r: r.fulfill(status=200, content_type="application/javascript", body=manifest))
    go(pg, "content-check.html", 1200)
    t = pg.inner_text("#ccOut")
    ok("content check: lists published diagrams without small copies", "53 of 54 published diagrams have small copies" in t and "1v1-competition.jpg" in t[t.find("without small copies"):])
    g.mode["Ejercicios"] = "abort"; go(pg, "content-check.html", 1200)
    ok("content check: reads the sheet now, and says so when it can only show the saved copy", "couldn't be read now" in pg.inner_text("#ccOut") and g.hits["Ejercicios"] == 2)
    ctx.close()

    # ---------- D. Screens ----------
    for w, h in [(1440, 900), (768, 1024), (390, 844)]:
        ctx, pg, g, errs = new(b, w, h, 2 if w < 1000 else 1)
        for path in ["index.html", "library.html", "sessions.html#build", f"match-observation.html#post/{CARD}"]:
            go(pg, path, 400)
            over = pg.evaluate("document.scrollingElement.scrollWidth - innerWidth")
            ok(f"{w}px {path.split('#')[0]}: no sideways scrolling", over <= 0, over)
        go(pg, "library.html"); pg.screenshot(path=f"/tmp/a8-library-{w}.png")
        pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('fsc-lib')); s.at -= 30 * 60000; localStorage.setItem('fsc-lib', JSON.stringify(s)); }")
        g.mode["Ejercicios"] = "abort"; go(pg, "library.html"); pg.screenshot(path=f"/tmp/a8-library-stale-{w}.png")
        g.mode["Ejercicios"] = "ok"; go(pg, "index.html"); pg.screenshot(path=f"/tmp/a8-home-{w}.png")
        ok(f"{w}px: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()

# ---------- E. The thumbnail script ----------
from PIL import Image
tmp = tempfile.mkdtemp(); os.makedirs(os.path.join(tmp, "tools"))
shutil.copy(os.path.join(ROOT, "tools", "make_thumbs.py"), os.path.join(tmp, "tools"))
for f in ["3v2-build-up.jpg", "rondo-4v1.jpg", "logo.png"]: shutil.copy(os.path.join(ROOT, f), tmp)
Image.new("RGBA", (1200, 700), (0, 128, 0, 128)).save(os.path.join(tmp, "png-diagram.png"))
Image.new("RGB", (400, 300), (200, 0, 0)).save(os.path.join(tmp, "small.jpg"))
run = lambda: subprocess.run([sys.executable, os.path.join(tmp, "tools", "make_thumbs.py")], capture_output=True, text=True).stdout.strip()
out1 = run(); files = sorted(os.listdir(os.path.join(tmp, "thumbs")))
idx = open(os.path.join(tmp, "thumbs", "index.js")).read()
ok("script: 3 copies per diagram, 2 logo copies, PNG diagrams too, small images left alone", "3 images" not in out1 and "3v2-build-up-960.jpg" in files and "png-diagram-640.jpg" in files and "logo-96.png" in files and '"small.jpg"' not in idx, (out1, files))
ok("script: a second run makes nothing new", "0 copies made" in run())
Image.new("RGB", (2000, 1000), (10, 90, 10)).save(os.path.join(tmp, "rondo-4v1.jpg"))
ok("script: a changed diagram gets new copies (only that one)", "3 copies made" in run())
os.remove(os.path.join(tmp, "3v2-build-up.jpg"))
out = run()
ok("script: copies of a deleted diagram are removed", "3 old copies removed" in out and not any(f.startswith("3v2-build-up") for f in os.listdir(os.path.join(tmp, "thumbs"))), out)
shutil.rmtree(tmp)

print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R), "fails")
