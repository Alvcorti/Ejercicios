# Final check 3: Home, library, week, generator, guide, model, system, curriculum, Pre-Game and Post-Game at 1440, 768
# and 390 px: layout (no sideways scroll, nothing cut, images load), keyboard (every control reachable, visible focus,
# menu and dialogs), and print on A4. The generator with a block fixed from Post-Game is checked separately.
# Sheet tabs of 20 Dec (afternoon) served locally; a fictitious weekly session for the week view with a plan.
import json, os, re, sys, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
from common import B, new_page, Results, PRINT_HOOK, make_pdf, pdf_pages, pdf_images, OUT, page_size_name, SHEET

R = Results("views")
SHOTS = os.path.join(OUT, "views"); os.makedirs(SHOTS, exist_ok=True)
WIDTHS = [(1440, 900), (768, 1024), (390, 844)]
CARD = "u11-12-9v9-attacking-build-play"
SES = [SHEET["Sesiones"][0], ["U11-U12", "3", "2026-12-14", "Playing out from the back", "Build-up", "Rondo 4v2", "Possession 7v5 Switch to Progress", "3v2 Build Up", "Build Up 8v6", "",
       "Keep the first pass on the ground. Fictitious test session.", "Sí"]]
NOW = "window.FSC_NOW = '2026-12-17T18:00:00Z';"
PIN = {"id": "3v2-build-up", "name": "3v2 Build Up", "card": CARD, "age": "U11-U12", "principle": "Build play", "watch": "2",
       "behaviour": "When the ball is in the middle of our first third, do the outside backs (2/3) open wide beyond the opponent's first line of pressure before the central pass is closed?",
       "level": "Game-like", "rule": "The outside back starts inside, next to the centre back, and opens wide only once the goalkeeper has the ball.",
       "ask": "When is the right moment to open wide: before or after the middle is closed?", "alts": [], "fresh": True, "added": 1}
PIN_INIT = f"if (!sessionStorage.getItem('seeded')) {{ sessionStorage.setItem('seeded', '1'); localStorage.setItem('fsc-s-pin', {json.dumps(json.dumps(PIN))}); }}"


def build_plan(pg):
    pg.select_option("#bAge", "U11-U12"); pg.select_option("#bPlayers", "12"); pg.select_option("#bObj", "Build-up"); pg.click('#bN [data-n="3"]')
    pg.click('#bForm button[type="submit"]'); pg.wait_for_timeout(400)
    for s in pg.query_selector_all("#bBody select[data-org]"): s.select_option(index=1)
    pg.wait_for_timeout(150)


def pinned_plan(pg):
    pg.wait_for_selector("#bBody article.sx"); pg.wait_for_timeout(300)
    for s in pg.query_selector_all("#bBody select[data-org]"): s.select_option(index=1)


def post_state(pg):
    pg.fill("#mTeam", "Test FC (fictitious)"); pg.dispatch_event("#mTeam", "change")
    pg.fill('[data-note="0"]', "Fictitious note for the layout check."); pg.click('[data-rate="0"][data-val="Inconsistent"]')
    pg.click('[data-rate="1"][data-val="Consistent"]'); pg.click('[data-focus="1"]'); pg.wait_for_selector("#moSugg h4", timeout=10000)
    pg.fill("#moPriority", "Fictitious priority."); pg.wait_for_timeout(200)


# name, address, options: init script, sheet override, setup after loading, prints (has its own print layout)
VIEWS = [
    ("home", "index.html", {}),
    ("library", "library.html", {}),
    ("library-exercise", "library.html#pass-and-move-profiles", {}),
    ("week-today", "sessions.html#week-2", {"prints": True}),
    ("week-session", "sessions.html#week-2", {"init": NOW, "over": {"Sesiones": SES}, "prints": True}),
    ("generator", "sessions.html#build", {"setup": build_plan, "prints": True}),
    ("generator-fixed-block", "sessions.html#build", {"init": PIN_INIT, "setup": pinned_plan, "prints": True}),
    ("guide", "methodology.html#guide-2-w3", {}),
    ("model", "methodology.html#model-0", {}),
    ("system", "methodology.html#system-1", {}),
    ("curriculum", "methodology.html#curriculum-2", {}),
    ("pre-game", f"match-observation.html#pre/{CARD}", {"prints": True}),
    ("post-game", f"match-observation.html#post/{CARD}", {"setup": post_state, "prints": True}),
]

JS_HELPERS = """
window.__desc = el => { if (!el || !el.tagName) return String(el); let s = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
  const t = (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\\s+/g, ' ').slice(0, 40); return s + (t ? ' "' + t + '"' : ''); };
window.__path = el => { const p = []; for (; el && el.nodeType === 1 && el !== document.body; el = el.parentElement) { const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0; p.unshift(el.tagName + i); } return p.join('/'); };
window.__visible = el => { if (!el.isConnected || el.closest('[hidden], [inert]')) return false; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false;
  const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
window.__focusables = () => [...document.querySelectorAll('a[href], button:not([disabled]), select:not([disabled]), input:not([type=hidden]):not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')]
  .filter(el => __visible(el) && !(el.tagName === 'SUMMARY' && !__visible(el.parentElement)));
"""

LAYOUT = """() => {
  const W = innerWidth, out = { sw: document.documentElement.scrollWidth, W, wide: [], broken: [], spill: [], small: [], mouseOnly: [] };
  if (out.sw > W + 1) for (const el of document.querySelectorAll('body *')) {
    if (!__visible(el)) continue; const r = el.getBoundingClientRect();
    if (r.right > W + 1 && !(el.parentElement && el.parentElement.getBoundingClientRect().right > W + 1)) out.wide.push(__desc(el) + ' right=' + Math.round(r.right));
  }
  out.broken = [...document.images].filter(i => i.complete && i.getAttribute('src') && i.naturalWidth === 0 && __visible(i)).map(i => i.getAttribute('src'));
  for (const el of document.querySelectorAll('button, a.btn, .chip, .libbtn, label.fchk, .crumbs, h1, h2, h3, h4, th, td, dd, dt, p')) {
    if (!__visible(el)) continue; const cs = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && !el.closest('.zoomv')) out.spill.push(__desc(el) + ' ' + el.scrollWidth + '>' + el.clientWidth);
  }
  for (const el of __focusables()) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const inline = (cs.display === 'inline' && el.closest('p, li, dd, span, figcaption, small, td')) || el.closest('figcaption');
    const t = el.closest('label') || el, rr = t.getBoundingClientRect();
    if (!inline && (rr.height < 24 || rr.width < 24)) out.small.push(__desc(el) + ' ' + Math.round(rr.width) + 'x' + Math.round(rr.height));
  }
  const focusable = new Set(__focusables());
  for (const el of document.querySelectorAll('body *')) {
    if (!__visible(el) || getComputedStyle(el).cursor !== 'pointer') continue;
    if (focusable.has(el) || el.closest('a[href], button, summary, label, select, input, textarea, [tabindex]') || el.querySelector('a[href], button, summary, select, input, textarea, [tabindex]')) continue;
    if (getComputedStyle(el.parentElement).cursor === 'pointer') continue;
    // System of Play: a row of the roles list picks the same players as the player on the pitch, which takes Tab and Enter.
    if (el.matches('.roles li') && document.querySelector(`.dot[data-n="${el.dataset.n}"][tabindex="0"]`)) continue;
    out.mouseOnly.push(__desc(el));
  }
  return out;
}"""

FOCUS = """() => { const el = document.activeElement; if (!el || el === document.body || el === document.documentElement) return null;
  const cs = getComputedStyle(el), r = el.getBoundingClientRect();
  const ind = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  const inView = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0 && r.height > 0;
  return { key: __path(el), desc: __desc(el), ind, inView, drawer: !!el.closest('#drawer'), lb: !!el.closest('#lb') }; }"""


def tab_walk(pg, maxn=400):
    # Start from the top of the page: a focus point before everything (it can't be reached with Tab itself).
    pg.evaluate("""() => { if (document.activeElement) document.activeElement.blur(); let s = document.getElementById('__start');
      if (!s) { s = document.createElement('span'); s.id = '__start'; s.tabIndex = -1; document.body.prepend(s); } s.focus(); window.scrollTo(0, 0); }""")
    seen, keys = [], set()
    for _ in range(maxn):
        pg.keyboard.press("Tab"); d = pg.evaluate(FOCUS)
        if d is None:
            if seen: break
            continue
        if seen and d["key"] == seen[-1]["key"]: continue   # a date field: Tab moves through month, day and year first
        if d["key"] in keys: break
        keys.add(d["key"]); seen.append(d)
    want = pg.evaluate("() => __focusables().map(el => ({ key: __path(el), desc: __desc(el) }))")
    return seen, [w for w in want if w["key"] not in keys]


def open_view(b, name, url, o, w, h):
    ctx, pg, errs = new_page(b, w, h, over=o.get("over"), init=JS_HELPERS + PRINT_HOOK + o.get("init", ""))
    pg.goto(B + url); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(500)
    if o.get("setup"): o["setup"](pg)
    pg.evaluate("async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }")
    pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(300)
    return ctx, pg, errs


links = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, url, o in VIEWS:
        for w, h in WIDTHS:
            tag = f"{name} @{w}"
            ctx, pg, errs = open_view(b, name, url, o, w, h)
            L = pg.evaluate(LAYOUT)
            pg.evaluate("async () => { for (const i of document.images) { i.loading = 'eager'; i.decoding = 'sync'; } await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }")
            pg.screenshot(path=f"{SHOTS}/{name}_{w}.png", full_page=True)
            R.ok(f"{tag}: no sideways scroll", L["sw"] <= L["W"] + 1, (L["sw"], L["W"], L["wide"][:6]))
            R.ok(f"{tag}: every image loads", not L["broken"], L["broken"][:5])
            R.ok(f"{tag}: no text spilling out of its box", not L["spill"], L["spill"][:6])
            if w == 390: R.ok(f"{tag}: touch targets at least 24 px (inline text links excepted)", not L["small"], L["small"][:8])
            R.ok(f"{tag}: nothing clickable that the keyboard can't reach", not L["mouseOnly"], L["mouseOnly"][:6])
            for a in pg.evaluate("() => [...document.querySelectorAll('a[href]')].map(a => a.href)"): links.setdefault(a, set()).add(name)
            if w in (1440, 390):
                seen, missing = tab_walk(pg)
                R.ok(f"{tag} keyboard: every visible control is reached with Tab", not missing, [m["desc"] for m in missing][:8])
                noring = []
                for k, d in enumerate(seen):
                    if d["ind"] or k == 0: continue
                    box = pg.evaluate("""k => { const p = k.split('/'); let el = document.body; for (const s of p) { const i = +s.match(/\\d+$/)[0]; el = el.children[i]; if (!el) return null; }
                      el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: Math.max(0, r.x - 6), y: Math.max(0, r.y - 6), width: r.width + 12, height: r.height + 12 }; }""", d["key"])
                    if not box: continue
                    pg.evaluate("""k => { const p = k.split('/'); let el = document.body; for (const s of p) el = el.children[+s.match(/\\d+$/)[0]]; el.focus(); }""", seen[k - 1]["key"])
                    pg.keyboard.press("Tab"); pg.wait_for_timeout(120); a = pg.screenshot(clip=box)
                    pg.evaluate("() => document.activeElement.blur()"); pg.wait_for_timeout(120); z = pg.screenshot(clip=box)
                    if a == z: noring.append(d["desc"])
                R.ok(f"{tag} keyboard: focus is always visible and on screen", not noring and all(d["inView"] for d in seen),
                     (noring[:6], [d["desc"] for d in seen if not d["inView"]][:6]))
            if w in (1440, 390) and name != "library-exercise":
                # Menu: Enter opens it on Close, Tab stays inside, Escape closes it and focus returns to the button
                pg.focus("button.burger"); pg.keyboard.press("Enter"); pg.wait_for_timeout(350)
                opened = pg.get_attribute("button.burger", "aria-expanded") == "true" and pg.evaluate("() => document.activeElement.classList.contains('dclose')")
                out = []
                for _ in range(40):
                    pg.keyboard.press("Tab"); d = pg.evaluate(FOCUS)
                    if d and not d["drawer"]: out.append(d["desc"]); break
                pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
                closed = pg.get_attribute("button.burger", "aria-expanded") == "false" and pg.evaluate("() => document.activeElement.classList.contains('burger')")
                R.ok(f"{tag} keyboard: menu opens with Enter and closes with Escape, focus back on the menu button", opened and closed, (opened, closed))
                R.ok(f"{tag} keyboard: while the menu is open, Tab stays inside it", not out, out)
            if o.get("prints") and w == 1440:
                pdf = make_pdf(pg, f"{OUT}/views_{name}_A4.pdf")
                pages, size = pdf_pages(pdf); t = "\n".join(pages); imgs = pdf_images(pdf)
                ui = re.findall(r"Generate again|Build my session|Clear draft|Copy report|Copy share link|Print summary|Print card|Add to next session|Show another drill|Exercise Library|Open menu|Swap exercise|Choose…|Retry", t)
                empty = name == "week-today" and t.strip() == "There is no session published for U11-U12 yet."
                R.ok(f"{name} A4: printed on A4 with content and no buttons or menu", page_size_name(size) == "A4" and (len(t.strip()) > 50 or empty) and not ui, (page_size_name(size), len(pages), ui[:5], t[:80]))
                if name not in ("week-today",):
                    flat = [re.sub(r"\s+", " ", x) for x in pages]
                    split = [n for n in pg.evaluate("() => [...document.querySelectorAll('#bBody article.sx h3, #weekBody article.sx h3')].map(h => h.textContent)") if sum(n in x for x in flat) != 1] \
                        if "generator" in name or "week" in name else []
                    R.ok(f"{name} A4: no exercise block split across two pages", not split, split)
                chosen = pdf_pages(make_pdf(pg, f"{OUT}/views_{name}_dialog_A4.pdf", dialog=True))
                R.ok(f"{name}: choosing A4 in the print dialog gives A4 pages (the page doesn't force another size)", page_size_name(chosen[1]) == "A4", page_size_name(chosen[1]))
                R.info(f"{name}: {len(pages)} page(s) on A4, {len(imgs)} image(s)")
            R.ok(f"{tag}: no JS errors, failed requests or missing files", not errs, errs[:4])
            ctx.close()

    # Library dialog, generator, Pre-Game and Post-Game with the keyboard only
    for w, h in [(1440, 900), (390, 844)]:
        ctx, pg, errs = new_page(b, w, h, init=JS_HELPERS + PRINT_HOOK)
        pg.goto(B + "library.html"); pg.wait_for_selector("#grid .card"); pg.wait_for_timeout(300)
        pg.focus("#grid .card .acts button"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
        inside = pg.evaluate("() => document.getElementById('lb').classList.contains('open') && document.activeElement.id === 'lbClose'")
        esc_out = []
        for _ in range(25):
            pg.keyboard.press("Tab"); d = pg.evaluate(FOCUS)
            if d and not d["lb"]: esc_out.append(d["desc"]); break
        pg.keyboard.press("Escape"); pg.wait_for_timeout(250)
        back = pg.evaluate("() => !document.getElementById('lb').classList.contains('open') && document.activeElement.matches('#grid .card .acts button')")
        R.ok(f"library @{w} keyboard: an exercise opens with Enter on Close, Tab stays in it, Escape returns to the card", inside and not esc_out and back, (inside, esc_out, back))

        pg.goto(B + "sessions.html#build"); pg.wait_for_selector("#bN button"); pg.wait_for_timeout(300)
        pg.focus("#bAge"); pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown")
        pg.focus('#bN [data-n="3"]'); pg.keyboard.press("Space"); pg.focus('#bForm button[type="submit"]'); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
        built = pg.evaluate("() => document.querySelectorAll('#bBody article.sx').length")
        sel = pg.query_selector("#bBody select[data-org]")
        if sel:
            sel.focus(); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(100)
        pg.focus("#bPrint"); pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
        printed = pg.evaluate("window.__printed") or ""
        R.ok(f"generator @{w} keyboard: choose, build and print with the keyboard only", built == 3 and pg.input_value("#bAge") == "U11-U12" and "Session plan" in printed, (built, pg.input_value("#bAge"), printed[:80]))

        pg.goto(B + f"match-observation.html#pre/{CARD}"); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(300)
        pg.focus('[data-note="0"]'); pg.keyboard.type("Typed with the keyboard")
        pg.focus("a.monext"); pg.keyboard.press("Enter"); pg.wait_for_selector("[data-rate]"); pg.wait_for_timeout(300)
        pg.focus('[data-rate="1"][data-val="Consistent"]'); pg.keyboard.press("Space"); pg.focus('[data-focus="1"]'); pg.keyboard.press("Enter")
        pg.wait_for_selector("#moAddNext", timeout=10000)
        ok_post = pg.get_attribute('[data-rate="1"][data-val="Consistent"]', "aria-checked") == "true" and pg.get_attribute('[data-focus="1"]', "aria-checked") == "true" \
            and pg.input_value('[data-note="0"]') == "Typed with the keyboard"
        pg.focus("#moAddNext"); pg.keyboard.press("Enter"); pg.wait_for_url("**/sessions.html#build"); pg.wait_for_selector("#bBody article.sx"); pg.wait_for_timeout(300)
        fixed = pg.evaluate("() => [...document.querySelectorAll('#bBody .sxtag.pinned')].length")
        R.ok(f"Pre-Game → Post-Game → session @{w} with the keyboard only (note, rating, focus, Add to next session)", ok_post and fixed == 1, (ok_post, fixed))
        R.ok(f"keyboard flows @{w}: no JS errors or missing files", not errs, errs[:4])
        ctx.close()
    b.close()

# Every link found on these views points to a file that exists, and its #fragment to something that exists.
ids = {re.sub(r"[^a-z0-9]+", "-", re.sub(r"\.[a-z0-9]+$", "", r[2].lower())).strip("-") for r in SHEET["Ejercicios"][1:] if len(r) > 5 and r[5].strip().lower() in ("sí", "si")}
cards = {r[0] for r in SHEET["Match Observation"][1:] if r}
bad = []
for href, where in sorted(links.items()):
    u = urllib.parse.urlparse(href)
    if u.netloc != "localhost:8765": continue
    try: st = urllib.request.urlopen(href.split("#")[0], timeout=10).status
    except Exception as e: st = str(e)
    if st != 200: bad.append((href, st, sorted(where))); continue
    f, frag = u.path.rsplit("/", 1)[-1], urllib.parse.unquote(u.fragment)
    if f == "library.html" and frag and frag not in ids: bad.append((href, "no published exercise " + frag, sorted(where)))
    if f == "match-observation.html" and "/" in frag and frag.split("/", 1)[1] not in cards: bad.append((href, "no card", sorted(where)))
    m = re.match(r"^(guide|model|system|curriculum)-(\d+)", frag)
    if f == "methodology.html" and m and int(m.group(2)) >= {"guide": 5, "model": 4, "system": 3, "curriculum": 5}[m.group(1)]: bad.append((href, "no such section", sorted(where)))
R.ok(f"links: the {len(links)} links found on these views open an existing page and section", not bad, bad[:6])
R.done()
