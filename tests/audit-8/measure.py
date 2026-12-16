# Encargo 8 · Image bytes and requests with a cold cache, per page, in one browser (Playwright Chromium).
#
# Usage:  python3 tests/audit-8/measure.py <site base url> <label> [out.json]
#   1. serve the site like GitHub Pages:  python3 tests/audit-8/serve.py <site folder> 8766
#   2. python3 tests/audit-8/measure.py http://localhost:8766/Ejercicios/ before tests/audit-8/results/before.json
#
# - Every page × screen opens in a new browser context: empty HTTP cache, empty localStorage ("cold cache").
# - "First view" = everything the browser downloads after opening the page (and, for "session-build", after pressing
#   Build my session), without scrolling. Lazy images count if the browser decides to fetch them.
# - Google Sheets is replaced by tests/audit-8/fake_google.py (real library snapshot) over HTTPS, so the browser's
#   normal HTTP cache works; the journey (one visit, page after page) shows what is downloaded again.
# - Bytes are what travels over the network (encoded body), as Chromium reports them.
import sys, os, json, re, time, socket, subprocess
from collections import Counter
from urllib.parse import urlparse, parse_qsl, urlencode
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fixtures as FX
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/Ejercicios/"
LABEL = sys.argv[2] if len(sys.argv) > 2 else "run"
OUT = sys.argv[3] if len(sys.argv) > 3 else None
BUDGET = 1024 * 1024          # target: diagrams of the first view on desktop under 1 MB

SCREENS = {
    "desktop": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1),
    "desktop-retina": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=2),
    "tablet": dict(viewport={"width": 768, "height": 1024}, device_scale_factor=2, is_mobile=True, has_touch=True),
    "mobile": dict(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True),
}

def build_session(pg):
    pg.select_option("#bAge", "U11-U12"); pg.select_option("#bPlayers", "12"); pg.select_option("#bObj", "")
    pg.click("#bN [data-n='4']"); pg.click("#bForm button[type=submit]")

def post_game(pg):
    pg.click("[data-focus='1']")

PAGES = [
    ("home", "index.html", None),
    ("library", "library.html", None),
    ("session-week", "sessions.html#week-2", None),
    ("session-build", "sessions.html#build", build_session),
    ("observation", "match-observation.html#post/u11-12-9v9-attacking-build-play", post_game),
]

def norm(u):
    p = urlparse(u)
    return p._replace(query=urlencode([(k, v) for k, v in parse_qsl(p.query) if k != "t"])).geturl()   # the cache-busting stamp doesn't make a request different

def kind(u, rtype):
    path = urlparse(u).path
    if "docs.google.com" in u: return "data"
    if "fonts." in u: return "font"
    if re.search(r"\.(jpe?g|png|webp|avif|gif|svg)$", path, re.I) or rtype == "image":
        return "logo" if "logo" in path else "diagram"
    return "code"

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def launch(p, port):
    env = {k: v for k, v in os.environ.items() if "proxy" not in k.lower()}
    rules = ", ".join(f"MAP {h}:443 127.0.0.1:{port}" for h in ("docs.google.com", "fonts.googleapis.com", "fonts.gstatic.com"))
    return p.chromium.launch(args=["--no-proxy-server", "--host-resolver-rules=" + rules], env=env)

def recorder(pg, phase):
    reqs = []
    def done(r):
        resp = r.response()
        try: size = r.sizes().get("responseBodySize", 0)
        except Exception: size = 0
        reqs.append({"url": r.url, "type": r.resource_type, "bytes": max(size, 0), "network": size > 0 or bool(resp and resp.status == 304),
                     "status": resp.status if resp else 0, "phase": phase[0]})
    pg.on("requestfinished", done)
    pg.on("requestfailed", lambda r: reqs.append({"url": r.url, "type": r.resource_type, "bytes": 0, "network": True, "status": "failed", "phase": phase[0]}))
    return reqs

def summ(rs):
    rs = [r for r in rs if r["network"]]
    by = lambda k: [r for r in rs if kind(r["url"], r["type"]) == k]
    return {"requests": len(rs), "bytes": sum(r["bytes"] for r in rs),
            "diagrams": len(by("diagram")), "diagram_bytes": sum(r["bytes"] for r in by("diagram")),
            "logo_requests": len(by("logo")), "logo_bytes": sum(r["bytes"] for r in by("logo")),
            "data_requests": len(by("data")), "data_tabs": dict(Counter(FX.tab_of(r["url"]) for r in by("data"))),
            "failed": [r["url"] for r in rs if r["status"] == "failed" or (isinstance(r["status"], int) and r["status"] >= 400)]}

def run_one(browser, screen, name, path, action, scroll=False):
    ctx = browser.new_context(ignore_https_errors=True, **SCREENS[screen])
    pg = ctx.new_page(); phase = ["first"]; reqs = recorder(pg, phase); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + path, wait_until="load"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(800)
    if action:
        action(pg); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(800)
    shown = pg.evaluate("""() => [...document.images].filter(i => { const r = i.getBoundingClientRect();
        return i.complete && i.naturalWidth && r.width && r.bottom > 0 && r.top < innerHeight && !/logo/.test(i.currentSrc); }).length""")
    if scroll:
        phase[0] = "scroll"
        pg.evaluate("""async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, document.body.scrollHeight); }""")
        pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(800)
    ctx.close()
    dup = {u: n for u, n in Counter(norm(r["url"]) for r in reqs if r["network"]).items() if n > 1}
    res = {"page": name, "screen": screen, "first_view": summ([r for r in reqs if r["phase"] == "first"]),
           "diagrams_on_screen": shown, "duplicates": dup, "errors": errs, "requests": reqs}
    if scroll: res["after_scrolling"] = summ(reqs)
    return res

# A coach moving through the site in one visit (same tab, normal HTTP cache): what is downloaded again page after page?
JOURNEY = ["index.html", "library.html", "sessions.html#week-2", "match-observation.html#post/u11-12-9v9-attacking-build-play", "library.html"]
def journey(browser):
    ctx = browser.new_context(ignore_https_errors=True, **SCREENS["desktop"])
    pg = ctx.new_page(); phase = ["0"]; reqs = recorder(pg, phase); steps = []
    for i, path in enumerate(JOURNEY):
        phase[0] = str(i)
        pg.goto(BASE + path, wait_until="load"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(600)
        mine = [r for r in reqs if r["phase"] == str(i) and r["network"]]
        steps.append({"page": path, "requests": len(mine), "bytes": sum(r["bytes"] for r in mine),
                      "exercise_data": sum(1 for r in mine if "docs.google.com" in r["url"] and FX.tab_of(r["url"]) == "Ejercicios"),
                      "data": dict(Counter(FX.tab_of(r["url"]) for r in mine if "docs.google.com" in r["url"]))})
    ctx.close()
    # The same file downloaded again (e.g. under another ?v=) is a repeated download too.
    files = Counter(urlparse(r["url"]).path for r in reqs if r["network"] and kind(r["url"], r["type"]) in ("code", "logo", "diagram"))
    return {"steps": steps, "exercise_data_total": sum(s["exercise_data"] for s in steps),
            "requests_total": sum(s["requests"] for s in steps), "bytes_total": sum(s["bytes"] for s in steps),
            "repeated_files": {k: n for k, n in files.items() if n > 1}}

def kb(n): return f"{n / 1024:,.0f} KB" if n < 1024 * 1024 else f"{n / 1024 / 1024:,.2f} MB"

def main():
    port = free_port()
    fg = subprocess.Popen([sys.executable, os.path.join(HERE, "fake_google.py"), str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    out = {"label": LABEL, "base": BASE, "results": []}
    try:
        with sync_playwright() as p:
            b = launch(p, port); out["browser"] = "Chromium " + b.version
            for screen in SCREENS:
                for name, path, action in PAGES:
                    out["results"].append(run_one(b, screen, name, path, action, scroll=(name == "library")))
            out["journey"] = journey(b)
            b.close()
    finally:
        fg.terminate()
    print(f"{LABEL} · {out['browser']} · {BASE} · cold cache per page")
    print(f"{'screen':15} {'page':14} {'req':>4} {'all bytes':>10} {'diagrams':>9} {'diagram bytes':>13} {'logo':>8} {'data':>5} {'dups':>4} {'on screen':>9}")
    for r in out["results"]:
        f = r["first_view"]
        print(f"{r['screen']:15} {r['page']:14} {f['requests']:>4} {kb(f['bytes']):>10} {f['diagrams']:>9} {kb(f['diagram_bytes']):>13} {kb(f['logo_bytes']):>8} {f['data_requests']:>5} {len(r['duplicates']):>4} {r['diagrams_on_screen']:>9}"
              + (f"   after scrolling: {r['after_scrolling']['diagrams']} diagrams, {kb(r['after_scrolling']['diagram_bytes'])}" if "after_scrolling" in r else "")
              + (f"   ERR {r['errors'][:1]}" if r["errors"] else ""))
        if r["duplicates"]: print("      duplicates:", r["duplicates"])
        if f["failed"]: print("      failed:", f["failed"][:5])
    j = out["journey"]
    print(f"journey (one visit, desktop, normal cache): {j['requests_total']} requests, {kb(j['bytes_total'])}, exercise data requests {j['exercise_data_total']} in {len(j['steps'])} pages")
    for st in j["steps"]: print(f"   {st['page']:62} {st['requests']:>3} req {kb(st['bytes']):>9} · exercise data {st['exercise_data']} · data {st['data']}")
    if j["repeated_files"]: print("   downloaded again:", j["repeated_files"])
    over = [r for r in out["results"] if r["screen"].startswith("desktop") and r["first_view"]["diagram_bytes"] >= BUDGET]
    print("TARGET desktop first-view diagrams < 1 MB:", "met on every page" if not over else "NOT met: " + ", ".join(f"{r['screen']} {r['page']} {kb(r['first_view']['diagram_bytes'])}" for r in over))
    if OUT:
        with open(OUT, "w") as fh: json.dump(out, fh, indent=1)
    return 1 if over else 0

if __name__ == "__main__":
    sys.exit(main())
