# Shared helpers for the final checks: the four sheet tabs as read on 20 Dec 2026 (afternoon), served locally;
# an isolated browser profile per case; errors, failed requests and 4xx/5xx answers collected for every page.
import json, csv, io, os, re, subprocess, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
# FINAL_BASE / FINAL_TAG: run the same checks against another copy of the site (e.g. the published one) into out/<tag>.
TAG = os.environ.get("FINAL_TAG", "")
OUT = os.path.join(HERE, "out", TAG) if TAG else os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
B = os.environ.get("FINAL_BASE", "http://localhost:8765/Ejercicios/")


def csv_of(v):
    n = max(map(len, v)); o = io.StringIO()
    csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()


def tab(name):
    return json.load(open(os.path.join(HERE, "sheet", name + ".json"), encoding="utf-8"))["values"]


SHEET = {"Ejercicios": tab("ejercicios"), "Match Observation": tab("match_observation"),
         "Match Observation Drills": tab("match_observation_drills"), "Sesiones": tab("sesiones")}


def serve_factory(over=None):
    """over: {tab name: rows (list of lists) or "fail"}"""
    tabs = {k: csv_of(v) for k, v in SHEET.items()}
    for k, v in (over or {}).items():
        tabs[k] = v if v == "fail" else csv_of(v)

    def serve(route):
        t = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
        if tabs.get(t) == "fail":
            return route.abort()
        route.fulfill(status=200, content_type="text/csv", body=tabs.get(t, tabs["Ejercicios"]))
    return serve


# window.print never opens a dialog in the tests: it records what the print sheet holds at that moment.
PRINT_HOOK = ("window.__printed = null; window.print = () => { const s = document.getElementById('printSheet') || document.getElementById('moPrint');"
              " window.__printed = s ? s.innerText : ''; };")


def new_page(browser, w=1440, h=900, over=None, init="", dsf=1, mobile=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dsf, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page(); errs = []
    font = lambda u: bool(re.search(r"fonts\.(googleapis|gstatic)\.com", u or ""))
    pg.on("pageerror", lambda e: errs.append("JS error: " + str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and not font((m.location or {}).get("url")) and "net::ERR_FAILED" not in m.text else None)
    # A request the browser cancels itself (net::ERR_ABORTED, e.g. a screen-size diagram while the PDF is laid out) is not a fault.
    pg.on("requestfailed", lambda r: errs.append(f"request failed ({r.failure}): {r.url}") if not font(r.url) and "docs.google.com" not in r.url and "ERR_ABORTED" not in (r.failure or "") else None)
    pg.on("response", lambda r: errs.append(f"HTTP {r.status}: {r.url}") if r.status >= 400 else None)
    if init:
        ctx.add_init_script(init)
    pg.route("**/fonts.g*/**", lambda r: r.abort())
    pg.route("**/docs.google.com/**", serve_factory(over))
    return ctx, pg, errs


class Results:
    def __init__(self, name):
        self.name, self.R = name, []

    def ok(self, n, c, x=""):
        self.R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[:600]))
        return c

    def info(self, n):
        self.R.append("INFO " + n)

    def done(self):
        n = sum(r.startswith(("PASS", "FAIL")) for r in self.R)
        txt = "\n".join(self.R) + f"\n{n} checks, {sum(r.startswith('FAIL') for r in self.R)} fails"
        open(os.path.join(OUT, self.name + ".txt"), "w", encoding="utf-8").write(txt + "\n")
        print(txt)


def pdf_text(path, layout=False):
    a = ["pdftotext"] + (["-layout"] if layout else []) + [path, "-"]
    return subprocess.run(a, capture_output=True, text=True).stdout


def pdf_pages(path):
    info = subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout
    n = int(re.search(r"Pages:\s+(\d+)", info).group(1)); size = re.search(r"Page size:\s+([\d.]+) x ([\d.]+)", info)
    pages = [subprocess.run(["pdftotext", "-f", str(i), "-l", str(i), path, "-"], capture_output=True, text=True).stdout for i in range(1, n + 1)]
    return pages, (float(size.group(1)), float(size.group(2)))


def pdf_images(path):
    out = subprocess.run(["pdfimages", "-list", path], capture_output=True, text=True).stdout.splitlines()[2:]
    return [l.split() for l in out if l.strip()]


def make_pdf(pg, path, a4=True, dialog=False):
    """What the browser prints: the page's own beforeprint handlers fill the print sheet, then a PDF.
    a4=True: the layout on A4 paper (whatever the page asks for); a4=False: the size the page asks for (Letter when it asks none).
    dialog=True: the coach picks A4 in Chrome's print dialog, where a size set by the page (@page size) wins."""
    pg.evaluate("() => dispatchEvent(new Event('beforeprint'))")
    pg.wait_for_timeout(150)
    pg.wait_for_function("() => [...document.images].filter(i => i.closest('#printSheet, #moPrint')).every(i => i.complete)", timeout=15000)
    if dialog:
        pg.pdf(path=path, format="A4", print_background=True, prefer_css_page_size=True)
    elif a4:
        pg.pdf(path=path, format="A4", print_background=True, prefer_css_page_size=False)
    else:
        pg.pdf(path=path, print_background=True, prefer_css_page_size=True)
    pg.evaluate("() => dispatchEvent(new Event('afterprint'))")
    return path


def page_size_name(size):
    w, h = size
    return "A4" if abs(w - 595.3) < 2 and abs(h - 841.9) < 2 else "Letter" if abs(w - 612) < 2 and abs(h - 792) < 2 else f"{w}x{h}"
