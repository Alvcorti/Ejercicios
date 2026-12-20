# Final check 2: Build my session against the library filters. Three exercises, five age groups, the eleven
# objectives, 4 to 24 players: 1,155 combinations, each built RUNS times (the choice is random). Compatibility with the
# library filters, partial-coverage warnings, no repeats, never filled with exercises from another objective.
# Then the same combinations with a block fixed from Post-Game (3v2 Build Up, U11-U12 Build play, Watch 2).
# Library and generator read the same sheet copy (20 Dec, afternoon), served locally.
import json, re, sys, collections
from playwright.sync_api import sync_playwright
from common import B, new_page, Results, OUT

RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 3
R = Results("generator")
STAGE = {"technical": 1, "rondo": 2, "possession game": 3, "position game": 3, "situation game": 4, "finishing": 4, "game": 5}
PIN = {"id": "3v2-build-up", "name": "3v2 Build Up", "card": "u11-12-9v9-attacking-build-play", "age": "U11-U12", "principle": "Build play", "watch": "2",
       "behaviour": "When the ball is in the middle of our first third, do the outside backs (2/3) open wide beyond the opponent's first line of pressure before the central pass is closed?",
       "level": "Game-like", "rule": "The outside back starts inside, next to the centre back, and opens wide only once the goalkeeper has the ball.",
       "ask": "When is the right moment to open wide: before or after the middle is closed?", "alts": [], "fresh": False, "added": 1}


def minutes(s):
    m = re.search(r"(\d+)\s*x\s*(\d+)", s or "", re.I)
    if m: return int(m.group(1)) * int(m.group(2))
    n = re.search(r"\d+", s or ""); return int(n.group(0)) if n else 0


LIB_LOOP = """async () => {
  const opts = id => [...document.getElementById(id).options].map(o => o.value).filter(Boolean);
  const ages = opts('fAge'), objs = opts('fObj'), players = opts('fPlayers');
  const set = (id, v) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change')); };
  const names = () => [...document.querySelectorAll('#grid .ttl')].map(x => x.textContent);
  const out = { ages, objs, players, combo: {}, objOnly: {}, objAge: {}, objPl: {} };
  for (const o of objs) {
    set('fAge', ''); set('fPlayers', ''); set('fObj', o); out.objOnly[o] = names();
    for (const a of ages) { set('fPlayers', ''); set('fAge', a); out.objAge[o + '|' + a] = names(); }
    set('fAge', '');
    for (let p = 4; p <= 24; p++) { set('fPlayers', String(p)); out.objPl[o + '|' + p] = names(); }
    for (const a of ages) { set('fAge', a); for (let p = 4; p <= 24; p++) { set('fPlayers', String(p)); out.combo[a + '|' + o + '|' + p] = names(); } }
  }
  const L = await window.FSCSheet.library();
  out.ex = Object.fromEntries(L.visible.map(e => [e.name, { cat: e.cat, players: e.players, pr: e.playerRange && [e.playerRange[0], e.playerRange[1] === Infinity ? 999 : e.playerRange[1]], dur: e.dur, obj: e.obj, age: e.age }]));
  return out;
}"""

GEN_LOOP = """async ([ages, objs, runs]) => {
  const opts = id => [...document.getElementById(id).options].map(o => o.value).filter(Boolean);
  const out = { ages: opts('bAge'), objs: opts('bObj'), players: opts('bPlayers'), res: {} };
  document.querySelector('#bN [data-n="3"]').click();
  const form = document.getElementById('bForm');
  for (let r = 0; r < runs; r++) for (const a of ages) for (const o of objs) for (let p = 4; p <= 24; p++) {
    document.getElementById('bAge').value = a; document.getElementById('bObj').value = o; document.getElementById('bPlayers').value = String(p);
    form.requestSubmit();
    const items = [...document.querySelectorAll('#bBody article.sx')].map(x => ({ name: x.querySelector('h3').textContent,
      tag: (x.querySelector('.sxtag') || {}).textContent || '', org: !!x.querySelector('select[data-org]'),
      off: !!x.querySelector('.sxswap[disabled]'), swap: !!x.querySelector('.sxswap[data-swap]') }));
    const miss = document.querySelector('#bBody .smiss');
    dispatchEvent(new Event('beforeprint'));
    const sheet = document.getElementById('printSheet').innerText, empty = (document.querySelector('#printSheet .pempty') || {}).textContent || '';
    dispatchEvent(new Event('afterprint'));
    const pin = document.getElementById('bPin');
    (out.res[a + '|' + o + '|' + p] = out.res[a + '|' + o + '|' + p] || []).push({ items, note: document.getElementById('bNote').innerText,
      miss: miss ? miss.innerText : '', fixes: miss ? [...miss.querySelectorAll('[data-fix]')].map(b => b.textContent) : [],
      fill: !!document.getElementById('bFill'), print: !document.getElementById('bPrint').disabled,
      meta: (sheet.match(/Concept[^\\n]*/) || [''])[0], sheetEmpty: empty,
      pin: pin ? pin.innerText : '' });
  }
  return out;
}"""


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = new_page(b, 1440, 900)
    pg.goto(B + "library.html"); pg.wait_for_selector("#grid .ttl", timeout=15000)
    LIB = pg.evaluate(LIB_LOOP)
    R.ok("library: no JS errors or missing files", not errs, errs[:3]); ctx.close()
    AGES, OBJS = LIB["ages"], LIB["objs"]
    R.ok("library filters: 5 age groups, 11 objectives, 4 to 24 players offered", len(AGES) == 5 and len(OBJS) == 11 and all(str(n) in LIB["players"] for n in range(4, 25)), (AGES, OBJS))
    EX = LIB["ex"]

    def run_gen(pin):
        init = f"if (!sessionStorage.getItem('seeded')) {{ sessionStorage.setItem('seeded', '1'); localStorage.setItem('fsc-s-pin', {json.dumps(json.dumps(PIN))}); }}" if pin else ""
        ctx, pg, errs = new_page(b, 1440, 900, init=init)
        pg.goto(B + "sessions.html#build"); pg.wait_for_selector("#bN button", timeout=15000); pg.wait_for_timeout(300)
        out = pg.evaluate(GEN_LOOP, [AGES, OBJS, RUNS if not pin else max(1, RUNS - 1)])
        ctx.close(); return out, errs

    stats = collections.Counter(); bad = collections.defaultdict(list); table = []
    GEN, gerrs = run_gen(False)
    R.ok("generator: same age groups, objectives and player numbers as the library", GEN["ages"] == AGES and GEN["objs"] == OBJS and [str(n) for n in range(4, 25)] == GEN["players"], (GEN["ages"], GEN["objs"], GEN["players"][:3]))
    R.ok("generator: 1,155 combinations built", len(GEN["res"]) == 1155, len(GEN["res"]))
    for key, runs in GEN["res"].items():
        a, o, pl = key.split("|"); L = LIB["combo"][key]; n = len(L)
        table.append({"age": a, "objective": o, "players": int(pl), "library": n})
        stats["0" if n == 0 else "1-2" if n < 3 else "3+"] += 1
        for k, r in enumerate(runs):
            names = [i["name"] for i in r["items"]]
            where = f"{key} run {k + 1}"
            if any(x not in L for x in names): bad["compatible with the library filters"].append((where, [x for x in names if x not in L]))
            if len(set(names)) != len(names): bad["no repeated exercise"].append((where, names))
            if len(names) != min(3, n): bad["as many exercises as the library allows, up to 3 (never forced)"].append((where, len(names), n))
            if any(i["tag"] != f"Works on {o}" for i in r["items"]): bad["every exercise works on the objective (no other objective added)"].append((where, [i["tag"] for i in r["items"]]))
            st = [STAGE.get(EX[x]["cat"].lower(), 3) for x in names]
            if st != sorted(st): bad["warm-up to game order"].append((where, names))
            if any(i["off"] != (n == len(names)) or i["swap"] == (n == len(names)) for i in r["items"]): bad["Swap offered only when another exercise fits"].append((where, n, [(i["off"], i["swap"]) for i in r["items"]]))
            need_org = [i["name"] for i in r["items"] if EX[i["name"]]["pr"] and EX[i["name"]]["pr"][1] < int(pl)]
            if [i["name"] for i in r["items"] if i["org"]] != need_org: bad["organisation asked exactly where the exercise uses fewer players"].append((where, need_org))
            if n == 0:
                title = f"No {o} exercise fits {a} with {pl} players."
                if not r["miss"].startswith(title) or names or r["print"]: bad["no match: says why, builds nothing, no print"].append((where, r["miss"][:120]))
                k1, k2, k3 = len(LIB["objOnly"][o]), len(LIB["objAge"][o + "|" + a]), len(LIB["objPl"][o + "|" + pl])
                if f"The library has {k1} visible exercise" not in r["miss"] or f"{k2} of them fit {a}" not in r["miss"] or f"{k3} of them work with {pl} players for any age" not in r["miss"]:
                    bad["no match: the counts given come from the library"].append((where, (k1, k2, k3), r["miss"][:300]))
                if "Any concept" not in r["fixes"]: bad["no match: offers to change the filters"].append((where, r["fixes"]))
            elif n < 3:
                w = f"Only {n} of 3 exercises work on {o} with these filters."
                if w not in r["note"] or not r["fill"]: bad["partial coverage: warning and the choice to add general exercises"].append((where, r["note"][:200]))
            else:
                if not r["note"].startswith(f"3 exercises: 3 work on {o}.") or "Only" in r["note"]: bad["full plan: 3 of 3 on the objective, no warning"].append((where, r["note"][:160]))
            if names:
                work = sum(minutes(EX[x]["dur"]) for x in names); brk = 2 * (len(names) - 1)
                if f"Work {work} min · breaks {brk} min (2 min between exercises) · total {work + brk} min" not in r["note"]: bad["time summary adds up"].append((where, r["note"][:200]))
                if r["print"] != (not need_org): bad["Print ready unless organisation is missing"].append((where, r["print"], need_org))
                if not need_org and f"Concept {o} ({len(names)} of {len(names)} exercises)" not in r["meta"]: bad["PDF counts the exercises on the objective"].append((where, r["meta"]))
                if need_org:
                    stats["org-needed print message: " + re.sub(r"\d+", "N", r["sheetEmpty"])] += 1
                    idx = ", ".join(str(j + 1) for j, i in enumerate(r["items"]) if i["org"])
                    if r["sheetEmpty"] != f"Before printing, choose how all {pl} players take part in exercise {idx}.": bad["Ctrl/Cmd+P before choosing the organisation says what is missing"].append((where, r["sheetEmpty"]))
    for check in ["compatible with the library filters", "no repeated exercise", "as many exercises as the library allows, up to 3 (never forced)",
                  "every exercise works on the objective (no other objective added)", "warm-up to game order", "Swap offered only when another exercise fits",
                  "organisation asked exactly where the exercise uses fewer players", "no match: says why, builds nothing, no print", "no match: the counts given come from the library",
                  "no match: offers to change the filters", "partial coverage: warning and the choice to add general exercises", "full plan: 3 of 3 on the objective, no warning",
                  "time summary adds up", "Print ready unless organisation is missing", "PDF counts the exercises on the objective",
                  "Ctrl/Cmd+P before choosing the organisation says what is missing"]:
        R.ok(f"generator, no block fixed ({len(GEN['res'])} combinations x {RUNS}): {check}", not bad[check], bad[check][:4])
    R.ok("generator: no JS errors or missing files", not gerrs, gerrs[:3])
    R.info(f"library matches per combination: none {stats['0']}, 1-2 {stats['1-2']}, 3 or more {stats['3+']}")
    for k, v in stats.items():
        if k.startswith("org-needed"): R.info(f"Ctrl/Cmd+P while the organisation is still missing prints: \"{k.split(': ', 1)[1]}\" ({v} builds)")
    json.dump(table, open(f"{OUT}/generator_combinations.json", "w"), indent=0)

    # With a block fixed from Post-Game
    GENP, perrs = run_gen(True); badp = collections.defaultdict(list); pe = EX[PIN["name"]]
    for key, runs in GENP["res"].items():
        a, o, pl = key.split("|"); L = LIB["combo"][key]
        pin_fits = int(pl) >= pe["pr"][0] and a in ("U11-U12", "U13-U14", "U15-U19")
        rest = [x for x in L if x != PIN["name"]]
        for k, r in enumerate(runs):
            names = [i["name"] for i in r["items"]]; where = f"{key} (block fixed) run {k + 1}"
            pinned = [i for i in r["items"] if i["tag"].startswith("From your match")]
            if pin_fits != (len(pinned) == 1 and pinned[0]["name"] == PIN["name"]): badp["the block is in the plan exactly when it fits age and players"].append((where, names))
            if not pin_fits and "can't go in this session" not in r["pin"]: badp["when it doesn't fit, the box says why and offers changes"].append((where, r["pin"][:160]))
            others = [x for x in names if not (pinned and x == PIN["name"])]
            if any(x not in L for x in others): badp["the other exercises fit the library filters"].append((where, others))
            if len(set(names)) != len(names): badp["no repeated exercise"].append((where, names))
            want = (1 + min(2, len(rest))) if pin_fits else min(3, len(L))
            if len(names) != want: badp["as many as the library allows, never forced"].append((where, len(names), want))
            on = sum(1 for x in names if o in [t.strip() for t in re.split(r"[,;/]", EX[x]["obj"])])
            if names and r["note"] and not r["note"].startswith(f"{len(names)} exercise{'s' if len(names) != 1 else ''}: {on} work{'s' if on == 1 else ''} on {o}"):
                badp["the count includes the block only if it works on the objective"].append((where, on, r["note"][:160]))
            if pinned and o != "Build-up" and not pinned[0]["tag"].endswith(f"· not {o}"): badp["a block from another objective is labelled 'not <objective>'"].append((where, pinned[0]["tag"]))
            if names and on < 3 and len(names) < 3 and not r["miss"] and f"Only {on} of 3 exercises work on {o}" not in r["note"]: badp["partial coverage warning"].append((where, r["note"][:200]))
            if not r["print"] and not any(EX[x]["pr"] and EX[x]["pr"][1] < int(pl) for x in names) and names: badp["Print ready unless organisation is missing"].append((where, names))
            if r["print"] and f"Concept {o} ({on} of {len(names)} exercises)" not in r["meta"]: badp["PDF count equals the screen count"].append((where, r["meta"], on))
    for check in ["the block is in the plan exactly when it fits age and players", "when it doesn't fit, the box says why and offers changes", "the other exercises fit the library filters",
                  "no repeated exercise", "as many as the library allows, never forced", "the count includes the block only if it works on the objective",
                  "a block from another objective is labelled 'not <objective>'", "partial coverage warning", "Print ready unless organisation is missing", "PDF count equals the screen count"]:
        R.ok(f"generator with the block fixed ({len(GENP['res'])} combinations): {check}", not badp[check], badp[check][:4])
    R.ok("generator with the block fixed: no JS errors or missing files", not perrs, perrs[:3])
    b.close()
R.done()
