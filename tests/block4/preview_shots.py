# Screenshots of the local preview (Post-Game, Watch 1, Consistent) for the four proposed options, in one image.
import json, csv, io, urllib.parse
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
PROP = json.load(open("proposed_rows.json"))
TABS = {"Ejercicios": csv_of(json.load(open("lib_20dec.json"))["values"]), "Match Observation": csv_of(json.load(open("cards_20dec.json"))["values"]),
        "Match Observation Drills": csv_of(json.load(open("drills_20dec.json"))["values"] + [r[:6] for r in PROP])}
def serve(route):
    tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
    route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
shots = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1100, "height": 1000}, device_scale_factor=1); pg = ctx.new_page()
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
    for i, r in enumerate(PROP):
        pg.goto(f"http://localhost:8765/Ejercicios/match-observation.html#post/{r[0]}"); pg.wait_for_selector("[data-note]")
        if i == 0: pg.fill("#mTeam", "Test FC (fictitious)"); pg.dispatch_event("#mTeam", "change")
        pg.click('[data-rate="0"][data-val="Consistent"]'); pg.click('[data-focus="0"]'); pg.wait_for_selector("#moAddNext"); pg.wait_for_timeout(1200)
        pg.evaluate("() => { const d = document.querySelector('#moSugg details'); if (d) d.open = false; }")
        f = f"/tmp/prev_{r[6]}.png"; pg.locator("#moSugg").screenshot(path=f); shots.append((r, f))
    b.close()
W = max(Image.open(f).width for _, f in shots) + 40
try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22); small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 17)
except Exception: font = small = ImageFont.load_default()
parts = []
for r, f in shots:
    im = Image.open(f); head = Image.new("RGB", (W, 74), "white"); d = ImageDraw.Draw(head)
    fmt = "9v9 · U11-U12" if r[0].startswith("u11") else "11v11 · U13-U19"
    pr = "Reorganize behind the ball" if "reorganize" in r[0] else "Concede space / compact"
    d.text((20, 10), f"{r[6]} · {fmt}", fill=(20, 20, 20), font=font)
    d.text((20, 44), f"{pr} · Watch 1 · Consistent", fill=(90, 90, 90), font=small)
    body = Image.new("RGB", (W, im.height + 30), "white"); body.paste(im, (20, 0)); parts += [head, body]
out = Image.new("RGB", (W, sum(x.height for x in parts)), "white"); y = 0
for x in parts: out.paste(x, (0, y)); y += x.height
out.save("Preview_bloque4_PostGame.png"); print(out.size)
