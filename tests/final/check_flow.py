# Final check 1: from a Pre-Game card to the printed session created in Post-Game; back to the original note after a
# reload; the session for the pitch (screen, print sheet, A4 PDF, storage, address) carries none of the private notes.
# Fictitious team and notes; the sheet tabs of 20 Dec are served locally; nothing is sent to the sheet.
import json, re
from playwright.sync_api import sync_playwright
from common import B, new_page, Results, PRINT_HOOK, make_pdf, pdf_pages, pdf_images, OUT, page_size_name

R = Results("flow")
CARD = "u11-12-9v9-attacking-build-play"
TEAM, OPP, DATE, GAME = "Test FC (fictitious)", "Rivals FC (fictitious)", "2026-12-19", "2"
NOTE_PRE, NOTE_POST, PRIO = "PRIV-PRE-7f3 minute 12, number 7 stayed narrow", "PRIV-POST-2b9 the switch came late", "PRIV-PRIO-c41 work on the late switch"
PRIVATE = ["PRIV-", "Test FC", "Rivals FC", "fictitious", "number 7 stayed", "late switch"]


def leaks(text):
    return [p for p in PRIVATE if p in (text or "")]


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = new_page(b, 1440, 900, init=PRINT_HOOK)

    # 1 · Home → Match Observation → the Pre-Game card
    pg.goto(B + "index.html"); pg.wait_for_load_state("networkidle")
    pg.click('a[href="match-observation.html#pre"]'); pg.wait_for_selector("[data-note]")
    pg.evaluate("h => location.hash = h", f"#pre/{CARD}"); pg.wait_for_timeout(400)
    R.ok("Pre-Game: the card of U11-U12 Build play opens", pg.text_content("#moTitle") == "Pre-Game" and "Build play" in pg.text_content("#moTags"), pg.text_content("#moTags"))
    R.ok("Pre-Game: two observations, no ratings, no suggestions", pg.locator(".mowatch").count() == 2 and not pg.query_selector("[data-rate]") and pg.is_hidden("#moSugg") and pg.is_hidden("#moPost"))
    for sel, v in [("#mTeam", TEAM), ("#mDate", DATE), ("#mGame", GAME), ("#mOpp", OPP)]:
        if sel == "#mGame":
            pg.select_option(sel, v)
        else:
            pg.fill(sel, v)
        pg.dispatch_event(sel, "change")
    pg.fill('[data-note="0"]', NOTE_PRE); pg.wait_for_timeout(150)
    pre_pdf = make_pdf(pg, f"{OUT}/flow_1_pregame_card.pdf")
    pages, size = pdf_pages(pre_pdf)
    R.ok("Pre-Game card PDF on A4: one page, both observations and the note of this match", page_size_name(size) == "A4" and len(pages) == 1
         and NOTE_PRE in pages[0] and "Watch 1" in pages[0] and "Watch 2" in pages[0], (size, len(pages), pages[0][:300]))
    own = pdf_pages(make_pdf(pg, f"{OUT}/flow_1_pregame_card_dialog_A4.pdf", dialog=True))
    R.ok("Pre-Game card: choosing A4 in the print dialog gives A4", page_size_name(own[1]) == "A4", page_size_name(own[1]))

    # 2 · Post-Game of the same match: the Pre-Game note is there; rate, focus, priority
    pg.click("a.monext"); pg.wait_for_selector("[data-rate]"); pg.wait_for_timeout(300)
    R.ok("Post-Game: same match, the Pre-Game note is kept", pg.input_value('[data-note="0"]') == NOTE_PRE, pg.input_value('[data-note="0"]'))
    pg.fill('[data-note="1"]', NOTE_POST)
    pg.click('[data-rate="0"][data-val="Inconsistent"]'); pg.click('[data-rate="1"][data-val="Consistent"]'); pg.click('[data-focus="1"]')
    pg.wait_for_selector("#moSugg h4", timeout=10000); pg.wait_for_timeout(200)
    sugg, kick = pg.text_content("#moSugg h4"), pg.text_content("#moSugg .mokick")
    R.ok("Post-Game: Watch 2 Consistent suggests a game-like library drill", "Game-like" in kick and bool(pg.query_selector("#moAddNext")), (sugg, kick))
    pg.fill("#moPriority", PRIO); pg.wait_for_timeout(150)
    post_pdf = make_pdf(pg, f"{OUT}/flow_2_postgame_summary.pdf")
    pages, size = pdf_pages(post_pdf); t = re.sub(r"\s+", " ", "\n".join(pages)).lower()   # headings are upper case in print
    R.ok("Post-Game summary PDF on A4 (the coach's own report): notes, ratings, focus, suggestion and priority", page_size_name(size) == "A4"
         and all(x.lower() in t for x in [NOTE_PRE, NOTE_POST, "Rating Inconsistent", "Rating Consistent", "Training focus Watch 2", "Suggested training activity: " + sugg, PRIO]), (len(pages), t[:400]))
    stored = pg.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('fsc-mo-obs|')).map(k => [k, JSON.parse(localStorage.getItem(k)).data])")
    R.ok("Post-Game: one draft for this match (team, date, game 2, age group, card)", len(stored) == 1 and stored[0][0].endswith(f"|{DATE}|g{GAME}|u11-u12|{CARD}"), stored)

    # 3 · Add to next session → Build my session with the block fixed
    pg.click("#moAddNext"); pg.wait_for_url("**/sessions.html#build"); pg.wait_for_selector("#bBody article.sx", timeout=15000); pg.wait_for_timeout(400)
    plan = lambda: pg.evaluate("() => [...document.querySelectorAll('#bBody article.sx')].map(a => ({ name: a.querySelector('h3').textContent, tag: (a.querySelector('.sxtag') || {}).textContent || '' }))")
    first = plan()
    R.ok("Session: arrives with U11-U12 and the drill fixed from the match", pg.input_value("#bAge") == "U11-U12" and any(x["name"] == sugg and x["tag"].startswith("From your match · Build play, Watch 2") for x in first), first)
    R.ok("Session: the block shows the behaviour, the rule and the question, no notes", "Rule for this behaviour" in pg.text_content("#bBody") and "Ask the players" in pg.text_content("#bBody")
         and not leaks(pg.text_content("#bBody")) and not leaks(pg.text_content("#bPin")), leaks(pg.text_content("main")))
    pg.select_option("#bPlayers", "12"); pg.select_option("#bObj", "Build-up"); pg.click('#bN [data-n="3"]')
    pg.click('#bForm button[type="submit"]'); pg.wait_for_timeout(500)
    for s in pg.query_selector_all("#bBody select[data-org]"):
        s.select_option(index=1)
    pg.wait_for_timeout(200)
    names = [x["name"] for x in plan()]
    note = pg.inner_text("#bNote")
    R.ok("Session: 3 exercises, the fixed block among them, no repeats", len(names) == 3 and sugg in names and len(set(names)) == 3, names)
    R.ok("Session: Print is ready (organisation chosen)", pg.is_enabled("#bPrint"), note)
    pg.click("#bPrint"); pg.wait_for_function("() => window.__printed !== null", timeout=15000)
    printed = pg.evaluate("window.__printed")
    R.ok("Session print sheet: the three exercises, the behaviour, rule and question of the block", all(n in printed for n in names) and "Behaviour" in printed and "Rule" in printed and "Ask the players" in printed, printed[:300])
    R.ok("Session print sheet: none of the private notes, team, opponent or priority", not leaks(printed), leaks(printed))
    ses_pdf = make_pdf(pg, f"{OUT}/flow_3_session.pdf")
    pages, size = pdf_pages(ses_pdf); t = "\n".join(pages); imgs = pdf_images(ses_pdf)
    R.ok("Session PDF on A4: none of the private notes", page_size_name(size) == "A4" and not leaks(t), (size, leaks(t)))
    own = pdf_pages(make_pdf(pg, f"{OUT}/flow_3_session_dialog_A4.pdf", dialog=True))
    R.ok("Session: choosing A4 in the print dialog gives A4", page_size_name(own[1]) == "A4", page_size_name(own[1]))
    let = pdf_pages(make_pdf(pg, f"{OUT}/flow_3_session_letter.pdf", a4=False))
    R.ok("Session on Letter (the US default): every exercise on one page, no private notes", page_size_name(let[1]) == "Letter"
         and all(sum(n in re.sub(r"\s+", " ", x) for x in let[0]) == 1 for n in names) and not leaks("\n".join(let[0])), (page_size_name(let[1]), len(let[0])))
    split = [n for n in names if sum(n in re.sub(r"\s+", " ", pg_) for pg_ in pages) != 1]
    R.ok("Session PDF: each exercise is on one page (no block split)", not split, (split, [len(x) for x in pages]))
    R.ok("Session PDF: logo and the three diagrams are in it", len(imgs) >= 4, [i[:4] for i in imgs])
    R.ok("Session PDF: no buttons or menu text", not re.search(r"Generate again|Build my session|Clear draft|Back to the match|Remove from this session|Choose…", t), re.findall(r"Generate again|Build my session|Back to the match|Remove from this session|Choose…", t))
    kept = pg.evaluate("() => ({ pin: localStorage.getItem('fsc-s-pin'), build: localStorage.getItem('fsc-s-build'), url: location.href })")
    R.ok("Session storage and address: no private notes (only drill, behaviour, rule and question)", not leaks(json.dumps(kept)), leaks(json.dumps(kept)))

    # 4 · Back to the match, reload: the original notes, ratings, focus and priority
    pg.click('#bPin a[href^="match-observation.html#post/"]'); pg.wait_for_selector("[data-rate]"); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_selector("[data-rate]"); pg.wait_for_timeout(500)
    state = pg.evaluate("""() => ({ team: document.getElementById('mTeam').value, date: document.getElementById('mDate').value, game: document.getElementById('mGame').value,
      n0: document.querySelector('[data-note="0"]').value, n1: document.querySelector('[data-note="1"]').value, prio: document.getElementById('moPriority').value,
      r0: (document.querySelector('[data-rate="0"][aria-checked="true"]') || {}).dataset?.val, r1: (document.querySelector('[data-rate="1"][aria-checked="true"]') || {}).dataset?.val,
      focus: (document.querySelector('[data-focus][aria-checked="true"]') || {}).dataset?.focus, view: document.getElementById('moTitle').textContent })""")
    R.ok("Back to the match + reload: Post-Game of the same match with the original notes, ratings, focus and priority",
         state == {"team": TEAM, "date": DATE, "game": GAME, "n0": NOTE_PRE, "n1": NOTE_POST, "prio": PRIO, "r0": "Inconsistent", "r1": "Consistent", "focus": "1", "view": "Post-Game"}, state)
    pg.evaluate("h => location.hash = h", f"#pre/{CARD}"); pg.wait_for_timeout(300); pg.reload(); pg.wait_for_selector("[data-note]"); pg.wait_for_timeout(300)
    R.ok("Pre-Game of the same match after reload: the original note", pg.input_value('[data-note="0"]') == NOTE_PRE and pg.locator(".mowatch").count() == 2, pg.input_value('[data-note="0"]'))

    # 5 · The session after a reload: same plan, same count, still no notes
    pg.goto(B + "sessions.html#build"); pg.wait_for_selector("#bBody article.sx"); pg.wait_for_timeout(400)
    again = [x["name"] for x in plan()]
    R.ok("Session after reload: the same three exercises with the block fixed", again == names and "Fixed from your match" in pg.text_content("#bBody"), (again, names))
    R.ok("Session after reload: the summary still counts 3 of 3 on Build-up", pg.inner_text("#bNote").startswith("3 exercises: 3 work on Build-up."), pg.inner_text("#bNote"))
    R.ok("No JS errors, failed requests or missing files", not errs, errs[:5])
    ctx.close(); b.close()
R.done()
