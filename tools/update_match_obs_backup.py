#!/usr/bin/env python3
"""Refresh the saved copy of Match Observation (match-observation-data.js) from approved exports of the club sheet.

The site uses this copy only when the sheet can't be read, and then says so next to what it affects. Keep it close to
the sheet: after approving changes in the "Match Observation Drills" (or "Match Observation") tab, export the tab and
run this script.

  python3 tools/update_match_obs_backup.py --drills drills.csv [--cards cards.csv] [--library ejercicios.csv]
                                           [--date YYYY-MM-DD] [--write]

Exports: in Google Sheets open the tab, File > Download > Comma-separated values (.csv). Use --date for the day the
approved export was made (the site shows it: "a saved copy from Dec 20, 2026"); without it, today is used.
Without --write nothing changes: the script only prints the comparison. With --write it rewrites
match-observation-data.js (only if there are no errors). Then publish as usual and run the site checks.

Comparison with the current copy, option by option (an option is card_id + watch + drill, whatever its row number):
added, removed, level changed, rule changed, question changed, and behaviours whose options are in a different order
(the order decides which drill the coach sees first). Checks, with --library: options pointing to an exercise that is
hidden or not in the library (kept in the copy, never offered while hidden: the library decides visibility), and
drills whose age doesn't match the card's age groups. Errors (wrong columns, duplicates, a watch other than 1 or 2)
stop the update.
"""
import argparse, csv, datetime, io, json, os, re, sys, unicodedata, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "match-observation-data.js")
CARD_KEYS = ["id", "age_group", "format", "phase", "principle", "when_to_watch", "watch_1", "watch_2",
             "training_idea_1", "drill_url_1", "training_idea_2", "drill_url_2", "source_reference"]
OPT_KEYS = ["card_id", "watch", "level", "drill_url", "rule", "ask"]

# Same normalisation as sheet.js (fold, slug, refKey, ageRange), so references resolve exactly as on the site.
def fold(s): return re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFD", str(s or "").lower())).strip()
def slug(s): return re.sub(r"[^a-z0-9]+", "-", re.sub(r"\.[a-z0-9]+$", "", fold(s))).strip("-")
def ref_key(ref):
    ref = str(ref or "").strip()
    if "#" in ref: ref = ref[ref.index("#") + 1:]
    ref = urllib.parse.unquote(ref).split("/")[-1]
    return slug(ref)
def age_range(s):
    s = fold(s)
    if not s: return None
    if re.search(r"all|todas|todos", s): return (0, 99)
    n = [int(x) for x in re.findall(r"\d+", s)]
    if not n: return None
    return (n[0], 99 if "+" in s else n[-1])

def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.reader(fh))
    if not rows: return [], []
    head = [h.strip() for h in rows[0]]
    body = [dict(zip([h.lower() for h in head], [c.strip() for c in r] + [""] * (len(head) - len(r)))) for r in rows[1:] if any(c.strip() for c in r)]
    return [h.lower() for h in head], body

def read_copy():
    s = open(DATA, encoding="utf-8").read()
    grab = lambda name: json.loads(re.search(r"window\." + name + r" = (\[.*?\n\]);", s, re.S).group(1))
    m = re.search(r"window\.MATCH_OBS_DATES = (\{.*?\});", s)
    return grab("MATCH_OBS"), grab("MATCH_OBS_DRILLS"), (json.loads(m.group(1)) if m else {})

def library(path):
    head, rows = read_csv(path)
    col = lambda r, *names: next((r[k] for k in head for n in names if fold(k).startswith(n) and r.get(k)), "")
    index, recs = {}, []
    for r in rows:
        name = col(r, "ejercicio", "exercise")
        if not name: continue
        img = col(r, "imagen", "image")
        rec = {"name": name, "visible": not re.match(r"^(no|false|0)$", fold(col(r, "visible") or "yes")), "age": col(r, "edad", "age")}
        rec["key"] = slug(img.split("/")[-1]) or slug(name)
        recs.append(rec)
        for a in [rec["key"], slug(name)]:
            index.setdefault(a, rec)
    return index

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--drills", required=True, help="CSV export of the Match Observation Drills tab")
    ap.add_argument("--cards", help="CSV export of the Match Observation tab (optional: keeps the saved cards if absent)")
    ap.add_argument("--library", help="CSV export of the Ejercicios tab, to check visibility and age")
    ap.add_argument("--date", help="date of the approved export, YYYY-MM-DD (default: today)")
    ap.add_argument("--write", action="store_true", help="rewrite match-observation-data.js")
    a = ap.parse_args()
    date = a.date or datetime.date.today().isoformat()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date): sys.exit("--date must be YYYY-MM-DD")
    errors, warns = [], []

    old_cards, old_opts, old_dates = read_copy()
    head, new_opts = read_csv(a.drills)
    miss = [k for k in ["card_id", "watch", "level", "drill_url"] if k not in head]
    if miss: sys.exit(f"ERROR: {a.drills} has no column {', '.join(miss)} (is it the Match Observation Drills tab?)")
    new_opts = [{k: r.get(k, "") for k in OPT_KEYS + (["setup"] if "setup" in head else [])} for r in new_opts]
    new_opts = [o for o in new_opts if o["card_id"] and (o["drill_url"] or o["rule"])]
    if a.cards:
        ch, new_cards = read_csv(a.cards)
        miss = [k for k in ["id", "watch_1", "watch_2", "principle"] if k not in ch]
        if miss: sys.exit(f"ERROR: {a.cards} has no column {', '.join(miss)} (is it the Match Observation tab?)")
        new_cards = [{k: r.get(k, "") for k in CARD_KEYS} for r in new_cards if r.get("id")]
    else:
        new_cards = old_cards

    ident = lambda o: (o["card_id"], re.sub(r"\D", "", str(o["watch"])), ref_key(o["drill_url"]) or "rule:" + o["rule"][:40])
    for o in new_opts:
        if re.sub(r"\D", "", str(o["watch"])) not in ("1", "2"): errors.append(f"watch must be 1 or 2: {o['card_id']} / {o['watch']}")
        if fold(o["level"]) not in ("simpler", "game-like"): warns.append(f"level is not Simpler or Game-like: {o['card_id']} watch {o['watch']} {o['level']!r}")
    seen = {}
    for o in new_opts:
        k = ident(o)
        if k in seen: errors.append(f"the same drill twice for one behaviour: {k[0]} watch {k[1]} {k[2]}")
        seen[k] = o
    card_ids = {c["id"] for c in new_cards}
    for o in new_opts:
        if o["card_id"] not in card_ids: warns.append(f"option for a card that doesn't exist: {o['card_id']} watch {o['watch']}")

    # Comparison with the current copy.
    before = {ident(o): o for o in old_opts}
    added = [k for k in seen if k not in before]
    removed = [k for k in before if k not in seen]
    common = [k for k in seen if k in before]
    level = [k for k in common if fold(seen[k]["level"]) != fold(before[k]["level"])]
    rule = [k for k in common if seen[k]["rule"] != before[k]["rule"]]
    ask = [k for k in common if seen[k]["ask"] != before[k]["ask"]]
    order_of = lambda opts: {b: [ident(o) for o in opts if (o["card_id"], re.sub(r"\D", "", str(o["watch"]))) == b] for b in {(o["card_id"], re.sub(r"\D", "", str(o["watch"]))) for o in opts}}
    ob, on = order_of(old_opts), order_of(new_opts)
    moved = [b for b in on if b in ob and [k for k in on[b] if k in before] != [k for k in ob[b] if k in seen]]
    cb = {c["id"]: c for c in old_cards}
    c_added = [c["id"] for c in new_cards if c["id"] not in cb]
    c_removed = [i for i in cb if i not in card_ids]
    c_changed = [(c["id"], [f for f in CARD_KEYS if str(c.get(f, "")).strip() != str(cb[c["id"]].get(f, "")).strip()]) for c in new_cards if c["id"] in cb]
    c_changed = [x for x in c_changed if x[1]]

    hidden, missing, age_bad = [], [], []
    if a.library:
        lib = library(a.library)
        cards_by_id = {c["id"]: c for c in new_cards}
        for o in new_opts:
            if not o["drill_url"]: continue
            r = lib.get(ref_key(o["drill_url"]))
            if not r: missing.append(o); continue
            if not r["visible"]: hidden.append(o)
            c, dr = cards_by_id.get(o["card_id"]), age_range(r["age"])
            if c and dr:
                ages = [age_range(x) for x in re.split(r"[,;]", c["age_group"]) if age_range(x)]
                if any(dr[1] < x[0] or dr[0] > x[1] for x in ages): age_bad.append((o, r["age"], c["age_group"], r["visible"]))

    show = lambda ks, f=lambda k: f"{k[0]} · watch {k[1]} · {k[2]}": "\n".join("    " + f(k) for k in ks[:40]) + (f"\n    … and {len(ks) - 40} more" if len(ks) > 40 else "")
    print(f"Saved copy now: {len(old_cards)} cards (export of {old_dates.get('cards', 'unknown date')}), {len(old_opts)} drill options (export of {old_dates.get('drills', 'unknown date')}).")
    print(f"Approved export: {len(new_cards)} cards{'' if a.cards else ' (kept, no --cards)'}, {len(new_opts)} drill options, dated {date}.")
    print(f"\nDrill options: {len(added)} added, {len(removed)} removed, {len(level)} level changed, {len(rule)} rule changed, {len(ask)} question changed, {len(moved)} behaviours in a different order.")
    for title, ks in [("Added", added), ("Removed", removed), ("Level changed", level), ("Rule changed", rule), ("Question changed", ask)]:
        if ks: print(f"  {title}:\n{show(ks)}")
    if moved: print("  Different order:\n" + "\n".join(f"    {b[0]} · watch {b[1]}" for b in moved))
    print(f"\nCards: {len(c_added)} added, {len(c_removed)} removed, {len(c_changed)} with changed text.")
    for i, f in c_changed: print(f"    {i}: {', '.join(f)}")
    for i in c_added: print(f"    added {i}")
    for i in c_removed: print(f"    removed {i}")
    if a.library:
        print(f"\nLibrary check: {len(hidden)} options point to a hidden exercise (kept, not offered while hidden), {len(missing)} to an exercise not in the library, {len(age_bad)} with an age that doesn't match the card.")
        for o in missing: print(f"    not in the library: {o['card_id']} watch {o['watch']} {ref_key(o['drill_url'])}")
        for o, ra, ca, vis in age_bad: print(f"    age: {o['card_id']} watch {o['watch']} {ref_key(o['drill_url'])} is {ra}, the card is {ca}{'' if vis else ' (hidden: not offered)'}")
    else:
        print("\n(No --library: visibility and age not checked.)")
    for w in warns: print("WARNING:", w)
    for e in errors: print("ERROR:", e)
    if errors: sys.exit("\nNot written: fix the errors in the sheet and export again.")
    if not a.write:
        print("\nDry run: nothing written. Add --write to update match-observation-data.js."); return
    dates = {"cards": date if a.cards else old_dates.get("cards", ""), "drills": date}
    dump = lambda x: json.dumps(x, indent=1, ensure_ascii=False)
    out = ("// Saved copy of the club sheet's \"Match Observation\" and \"Match Observation Drills\" tabs. The site uses it only when the\n"
           "// sheet can't be read, and says so. Made by tools/update_match_obs_backup.py from approved exports: don't edit by hand.\n"
           f"window.MATCH_OBS_DATES = {json.dumps(dates)};\n\n"
           "// Match Observation cards. Same columns as the sheet tab. age_group can list several ages: \"U13-U14, U15-U19\".\n"
           f"window.MATCH_OBS = {dump(new_cards)};\n\n"
           "// Drill options per behaviour (the \"Match Observation Drills\" tab). level: Simpler or Game-like.\n"
           "// The coach's rating decides which comes first; \"Show another drill\" goes through the rest.\n"
           f"window.MATCH_OBS_DRILLS = {dump(new_opts)};\n")
    with open(DATA, "w", encoding="utf-8") as fh: fh.write(out)
    print(f"\nWritten: {os.path.relpath(DATA, ROOT)} ({len(new_cards)} cards, {len(new_opts)} drill options, dated {date}). "
          "Raise the ?v= number of match-observation-data.js in match-observation.html and content-check.html, then publish.")

if __name__ == "__main__":
    main()
