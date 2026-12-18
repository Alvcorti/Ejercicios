# 13 cards (Firebirds_SC_13_Drills_v2.json) -> rows for Ejercicios, same format as the existing exercises:
# description paragraphs, "Progression — …", then "Coaching Points:" with one "- Label — text" line per point.
import json, sys
cards = json.load(open(sys.argv[1], encoding="utf-8"))
AGES = {("U9-U10", "U11-U12", "U13-U14", "U15-U19"): "U9-U19", ("U11-U12", "U13-U14", "U15-U19"): "U11-U19"}
COMMON = {"soccer balls", "bibs", "cones"}
rows, notes = [], []
for n, c in enumerate(cards, 1):
    text = c["description"].strip()
    if c.get("progression"): text += "\n\nProgression — " + c["progression"].strip()
    text += "\n\nCoaching Points:\n" + "\n".join(f"- {p['label']} — {p['text']}" for p in c["coachingPoints"])
    own = [x.strip() for x in c["equipment"].split(",") if x.strip().lower() not in COMMON]
    material = ", ".join(own + ["soccer balls", "cones", "bibs"]); material = material[0].upper() + material[1:]
    area = c["area"] + (" yds" if c.get("areaUnit") == "yd" else "")          # no unit given: not converted
    obj = c["objective"]
    if obj == "Creating chances": notes.append((n, c["title"], "objective 'Creating chances' left empty")); obj = ""
    rows.append([c["title"], c["category"], c["image"], text, "", "No", str(c["players"]), AGES[tuple(c["ageGroups"])], obj, area, material, f"{c['durationMinutes']} min"])
json.dump(rows, open("rows13.json", "w"), ensure_ascii=False)
for r in rows: print(r[0], "|", r[1], "|", r[6:])
print(notes)
