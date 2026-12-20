# Final check 4: the data the pages read (sheet of 20 Dec, afternoon) and the files they point to.
# Library records as the site reads them (sheet.js), drill references of Post-Game, diagrams and their small copies,
# and the site's own content check page (content-check.html) with the same sheet.
import json, os, re
from playwright.sync_api import sync_playwright
from common import B, new_page, Results, ROOT, OUT

R = Results("data")
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = new_page(b, 1280, 900)
    pg.goto(B + "library.html"); pg.wait_for_selector("#grid .ttl", timeout=15000)
    D = pg.evaluate("""async () => {
      const L = await window.FSCSheet.library(), T = window.FSC_THUMBS || {};
      const recs = L.all.map(e => ({ id: e.id, name: e.name, img: e.img, visible: e.visible, players: e.players, pr: e.playerRange ? [e.playerRange[0], e.playerRange[1] === Infinity ? 999 : e.playerRange[1]] : null,
        age: e.age, ar: e.ageRange, obj: e.obj, dur: e.dur, cat: e.cat, desc: (e.desc || '').length, vid: e.vid || '', isVideo: !!(e.vid && window.FSCSheet.isVideo(e.vid)),
        thumbs: T[e.img] ? T[e.img].s : null }));
      return { recs };
    }""")
    ctx.close()
    recs = D["recs"]; vis = [r for r in recs if r["visible"]]
    R.ok(f"library: {len(recs)} rows read, {len(vis)} visible", len(recs) == 108 and len(vis) == 87, (len(recs), len(vis)))
    ids = [r["id"] for r in recs]; dup = sorted({i for i in ids if ids.count(i) > 1})
    R.ok("library: every exercise has its own ID (links can't point to two)", not dup, dup)
    miss_img = [r["name"] for r in vis if not r["img"] or not os.path.exists(os.path.join(ROOT, r["img"]))]
    R.ok("visible exercises: the diagram file exists", not miss_img, miss_img)
    no_thumb = [r["name"] for r in vis if not r["thumbs"]]
    R.ok("visible exercises: small copies of the diagram are listed (thumbs/index.js)", not no_thumb, no_thumb)
    lost = [f"{r['img']} {w}" for r in vis if r["thumbs"] for w in r["thumbs"] if not os.path.exists(os.path.join(ROOT, "thumbs", re.sub(r"\.[^.]+$", "", r["img"]) + f"-{w}.jpg"))]
    R.ok("visible exercises: every small copy listed exists", not lost, lost[:5])
    R.ok("visible exercises: players, age, duration and objective can be read", not [r["name"] for r in vis if not r["pr"] or not r["ar"] or not re.search(r"\d", r["dur"] or "") or not r["obj"]],
         [r["name"] for r in vis if not r["pr"] or not r["ar"] or not re.search(r"\d", r["dur"] or "") or not r["obj"]])
    OBJS = {"1v1", "Breaking lines", "Build-up", "Creating chances", "Defending", "Dribbling", "Finishing", "Passing & receiving", "Possession", "Pressing", "Progression", "Transition"}
    stray = sorted({o.strip() for r in vis for o in re.split(r"[,;/]", r["obj"]) if o.strip() and o.strip() not in OBJS})
    R.ok("visible exercises: objectives come from the list in use (no new ones)", not stray, stray)
    R.info("objectives offered: " + ", ".join(sorted({o.strip() for r in vis for o in re.split(r"[,;/]", r["obj"]) if o.strip()})))
    R.ok("visible exercises: every one has a description", not [r["name"] for r in vis if not r["desc"]], [r["name"] for r in vis if not r["desc"]])
    cats = {"Technical", "Rondo", "Possession Game", "Position Game", "Situation Game", "Game", "Finishing"}
    R.ok("visible exercises: categories are the known ones", not [r["name"] for r in vis if r["cat"] not in cats], [(r["name"], r["cat"]) for r in vis if r["cat"] not in cats])
    badvid = [(r["name"], r["vid"][:60]) for r in vis if r["vid"] and not r["isVideo"] and not re.match(r"^https?://", r["vid"])]
    R.ok("visible exercises: the video column holds a video or a web link", not badvid, badvid)

    # Post-Game drill references against the library
    D2 = json.load(open("sheet/match_observation_drills.json"))["values"]; H = D2[0]
    cards = {r[0]: r for r in json.load(open("sheet/match_observation.json"))["values"][1:]}
    def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    def ref(u):
        u = u.strip(); u = u.split("#", 1)[1] if "#" in u else u; u = u.split("/")[-1]; return slug(re.sub(r"\.[a-z0-9]+$", "", u))
    alias = {}
    for r in recs:
        for k in {r["id"], slug(r["name"]), slug(re.sub(r"\.[^.]+$", "", r["img"] or ""))}: alias.setdefault(k, r)
    rows = [dict(zip(H, x + [""] * (len(H) - len(x)))) for x in D2[1:]]
    unknown = [(x["card_id"], x["watch"], x["drill_url"]) for x in rows if x["drill_url"] and ref(x["drill_url"]) not in alias]
    R.ok("Post-Game: every drill reference finds its exercise in the library", not unknown, unknown[:5])
    nocard = sorted({x["card_id"] for x in rows if x["card_id"] not in cards})
    R.ok("Post-Game: every drill row belongs to an existing card", not nocard, nocard)
    hidden = [x for x in rows if x["drill_url"] and ref(x["drill_url"]) in alias and not alias[ref(x["drill_url"])]["visible"]]
    R.info(f"Post-Game: {len(rows)} drill options, {len(hidden)} point to hidden exercises (not offered, as agreed)")
    cover = {}
    for x in rows:
        k = (x["card_id"], x["watch"]); r = alias.get(ref(x["drill_url"])) if x["drill_url"] else None
        cover.setdefault(k, []).append(bool(r and r["visible"]) or not x["drill_url"])
    none = [k for k in [(c, w) for c in cards for w in ("1", "2")] if not any(cover.get(k, []))]
    R.ok(f"Post-Game: each of the {len(cards) * 2} behaviours has at least one drill that can be offered", not none, none)
    agebad = []
    for x in rows:
        r = alias.get(ref(x["drill_url"])) if x["drill_url"] else None; c = cards.get(x["card_id"])
        if not r or not r["visible"] or not c or not r["ar"]: continue
        a = [int(n) for n in re.findall(r"\d+", c[1])]; lo, hi = a[0], a[-1]
        if r["ar"][1] < lo or r["ar"][0] > hi: agebad.append((x["card_id"], x["watch"], r["name"], r["age"]))
    R.ok("Post-Game: every drill offered suits the age group of its card", not agebad, agebad[:5])

    # The site's own content check, with the same sheet
    ctx, pg, errs = new_page(b, 1280, 900)
    pg.goto(B + "content-check.html"); pg.wait_for_timeout(4000)
    txt = pg.inner_text("body")
    open(f"{OUT}/content_check_page.txt", "w").write(txt)
    R.info("content check page summary: " + " | ".join(l for l in txt.splitlines() if re.search(r"incident|problem|warning|✓|✗|OK|check", l, re.I))[:900])
    R.ok("content check page: no JS errors or missing files", not errs, errs[:3]); ctx.close()
    b.close()
R.done()
