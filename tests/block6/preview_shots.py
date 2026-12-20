# Screenshots for review: U11-U12 week 3 in the Session Guide (1280 and 390) and the Pass and Move Profiles card with the
# proposed description (local preview: the library reads a copy of the sheet; the sheet itself is not changed).
import json, csv, io
from playwright.sync_api import sync_playwright
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
LIB = json.load(open("../block5/lib_20dec.json"))["values"]; DESC = open("proposed_description.txt", encoding="utf-8").read().strip()
for r in LIB:
    if r[0] == "Pass and Move Profiles": r[3] = DESC
body = csv_of(LIB); B = "http://localhost:8765/Ejercicios/"
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, name in [(1280, 900, "Preview_bloque6_semana3_1280.png"), (390, 844, "Preview_bloque6_semana3_390.png")]:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 500 else 1); pg = ctx.new_page()
        pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", lambda r: r.fulfill(status=200, content_type="text/csv", body=body))
        pg.goto(B + "methodology.html#guide-2-w3"); pg.wait_for_selector("#weekCards .corner"); pg.wait_for_timeout(500)
        pg.locator("#weekCards").screenshot(path=name); ctx.close()
    ctx = b.new_context(viewport={"width": 1100, "height": 1700}); pg = ctx.new_page()
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", lambda r: r.fulfill(status=200, content_type="text/csv", body=body))
    pg.goto(B + "library.html#pass-and-move-profiles"); pg.wait_for_timeout(1800); pg.screenshot(path="Preview_bloque6_PassAndMove.png")
    b.close()
