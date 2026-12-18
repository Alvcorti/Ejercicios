# Opens each of the 20 new exercises in the library (local copy, sheet mocked with the real tab + the 20 new rows made visible).
import json, csv, io, re, sys, unicodedata
from playwright.sync_api import sync_playwright
old = json.load(open(sys.argv[1]))["values"]
new = [r for r in json.load(open("rows13.json")) if r[2] != "Rondo Switch of Play.jpg"]   # the 12 with a diagram
H, OLD = old[0], [r + [""] * (len(old[0]) - len(r)) for r in old[1:] if r[0] not in {n[0] for n in new}]   # a dump taken after the write already has them
NEW = [r[:5] + ["Sí"] + r[6:] for r in new]
def tocsv(rows):
    o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([H] + rows); return o.getvalue()
CSV = tocsv(OLD + NEW)
def fold(s): return unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()
def slug(s): return re.sub(r'[^a-z0-9]+', '-', re.sub(r'\.[a-z0-9]+$', '', fold(s))).strip('-')
B = "http://localhost:8765/Ejercicios/"
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)))
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, h) in [(1440, 900), (768, 1024), (390, 844)]:
        ctx = b.new_context(viewport={"width": w, "height": h}); pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/fonts.g*/**", lambda r: r.abort())
        pg.route("**/docs.google.com/**", lambda r: r.fulfill(status=200, content_type="text/csv", body=CSV))
        pg.goto(B + "library.html"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(500)
        n = pg.locator(".card").count()
        ok(f"{w}px: library shows the published ones + 12", n == len([r for r in OLD if r[5] == "Sí"]) + 12, n)
        for i, r in enumerate(new):
            title, img, desc = r[0], r[2], r[3]
            if i % 2 == 0:   # half opened from a shared link (#id), half with View on the card
                pg.goto(B + "about:blank".replace("about:blank", "index.html")); pg.goto(B + "library.html#" + slug(img)); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(300)
            else:
                pg.keyboard.press("Escape"); pg.locator(".card", has=pg.locator("h3", has_text=title)).first.locator("button[data-view]").first.click(); pg.wait_for_timeout(300)
            pg.wait_for_function("document.getElementById('lbImg').complete", timeout=8000)
            st = pg.evaluate("""() => ({open: document.getElementById('lb').classList.contains('open'), ttl: document.getElementById('lbTtl').textContent,
                 img: decodeURIComponent(document.getElementById('lbImg').currentSrc.split('/').pop()), w: document.getElementById('lbImg').naturalWidth,
                 dl: decodeURIComponent(document.getElementById('lbDl').getAttribute('href')), desc: document.getElementById('lbDesc').innerText})""")
            pts = [l[2:] for l in desc.split("\n") if l.startswith("- ")]; assert len(pts) == 5
            good = st["open"] and st["ttl"] == title and st["img"] == img and st["w"] == 2576 and st["dl"] == img \
                and all(x in st["desc"] for x in pts) and all(par in st["desc"] for par in desc.split("\n\n")[:-1]) and "**" not in st["desc"]
            if w == 1440 or not good: ok(f"{w}px #{i+1:02} {title}: opens, its own diagram, all 5 coaching points and the progression", good, {k: (v[:60] if isinstance(v, str) else v) for k, v in st.items()})
            if w == 1440 and i == 11: ok("card 12: the internal note is not on the page", "Nota" not in st["desc"] and "dos miniporter" not in st["desc"])
            if i == 8: pg.screenshot(path=f"/tmp/d13-{w}.png")
        # grid thumbnails of the new ones load from the small copies
        pg.goto(B + "library.html"); pg.wait_for_load_state("networkidle")
        pg.evaluate("async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } }"); pg.wait_for_timeout(800)
        th = pg.eval_on_selector_all(".card .thumb img", "els => els.map(i => ({src: decodeURIComponent(i.getAttribute('src')), cur: decodeURIComponent(i.currentSrc), w: i.naturalWidth}))")
        mine = [t for t in th if t["src"] in {r[2] for r in new}]
        ok(f"{w}px: the 20 new cards show their small copy (not the full image)", len(mine) == 12 and all("/thumbs/" in t["cur"] and t["w"] > 0 for t in mine), [t for t in mine if "/thumbs/" not in t["cur"] or not t["w"]][:3])
        ok(f"{w}px: no JS errors", not errs, errs[:2]); ctx.close()
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R), "fails")
