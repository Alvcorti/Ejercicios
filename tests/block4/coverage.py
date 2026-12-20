# Post-Game coverage computed by the page itself (match-observation.js with the three tabs served locally).
# Usage: python3 coverage.py <drills json> [extra rows json] -> prints the counts and writes coverage_<name>.json
# Run with the local server on 8765. Read-only: nothing is written to the sheet.
import json, csv, io, sys, urllib.parse, os
from playwright.sync_api import sync_playwright
def csv_of(v):
    n = max(map(len, v)); o = io.StringIO(); csv.writer(o, quoting=csv.QUOTE_ALL).writerows([r + [""] * (n - len(r)) for r in v]); return o.getvalue()
drills = json.load(open(sys.argv[1]))["values"]
extra = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else []
TABS = {"Ejercicios": csv_of(json.load(open("lib_20dec.json"))["values"]), "Match Observation": csv_of(json.load(open("cards_20dec.json"))["values"]),
        "Match Observation Drills": csv_of(drills + [r[:6] for r in extra])}
def serve(route):
    tab = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query).get("sheet", ["Ejercicios"])[0]
    route.fulfill(status=200, content_type="text/csv", body=TABS.get(tab, TABS["Ejercicios"]))
src = open("../../match-observation.js", encoding="utf-8").read().rstrip(); assert src.endswith("}")
probe = src[:-1] + "window.__mo = { cards: () => CARDS, opts: () => OPTS, state: () => LIB_STATE, loadLib, allOptionsFor, shownOpt, rec: u => LIBR && LIBR.resolve(u) };\n}\n"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/docs.google.com/**", serve)
    pg.route("**/match-observation.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=probe))
    pg.goto("http://localhost:8765/Ejercicios/match-observation.html"); pg.wait_for_load_state("networkidle")
    pg.evaluate("() => __mo.loadLib()"); pg.wait_for_function("() => __mo.state() === 'ok' && __mo.cards().length > 0", timeout=20000)
    beh = pg.evaluate("""() => __mo.cards().flatMap(c => [0, 1].map(i => {
        const all = __mo.allOptionsFor(c, i), vis = all.filter(__mo.shownOpt);
        const lv = o => String(o.level || '').toLowerCase(), min = o => { const r = __mo.rec(o.url); return r && r.playerRange ? r.playerRange[0] : null; };
        const fs = vis.find(o => lv(o) === 'simpler'), fg = vis.find(o => lv(o) === 'game-like');
        return { card: c.id, age: c.age_group, format: c.format, phase: c.phase, principle: c.principle, watch: i + 1, behaviour: c['watch_' + (i + 1)],
          written: all.length, visible: vis.length, simpler: vis.filter(o => lv(o) === 'simpler').length, gamelike: vis.filter(o => lv(o) === 'game-like').length,
          firstSimpler: fs ? { name: (__mo.rec(fs.url) || {}).name, min: min(fs), rule: fs.rule } : null,
          firstGame: fg ? { name: (__mo.rec(fg.url) || {}).name, min: min(fg) } : null };
      }))""")
    b.close()
name = os.path.splitext(os.path.basename(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1]))[0]
json.dump(beh, open(f"coverage_{name}.json", "w"), indent=1, ensure_ascii=False)
opts = len(drills) - 1 + len(extra)
some = [x for x in beh if x["visible"]]; none = [x for x in beh if not x["visible"]]
both = [x for x in beh if x["simpler"] and x["gamelike"]]; one = [x for x in beh if x["visible"] and not (x["simpler"] and x["gamelike"])]
cmp = lambda x: None if x["firstSimpler"]["min"] is None or x["firstGame"]["min"] is None else (x["firstSimpler"]["min"] > x["firstGame"]["min"]) - (x["firstSimpler"]["min"] < x["firstGame"]["min"])
more = [x for x in both if cmp(x) == 1]; same = [x for x in both if cmp(x) == 0]; less = [x for x in both if cmp(x) == -1]
print(f"{len(beh)} behaviours ({len(beh)//2} cards), {opts} options in the tab")
print(f"with at least one visible drill: {len(some)} · both levels: {len(both)} · one level: {len(one)} · none: {len(none)}")
for x in none: print("  none:", x["card"], "watch", x["watch"], f"({x['written']} written, all hidden)")
print(f"first Simpler needs more players than first Game-like: {len(more)} · the same: {len(same)} · fewer: {len(less)}")
