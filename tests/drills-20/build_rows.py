# Turns the 20 cards (Firebirds_SC_20_Drills_Claude.md) into rows for the Ejercicios tab, in the format the
# existing exercises use: description paragraphs, then "Coaching Points:" and one "- " line per point.
import re, json, csv, sys
md = open(sys.argv[1], encoding="utf-8").read()
body = md.split("\n---\n", 1)[1]                       # the internal instructions above the line are not page content
CAT = {1: "Technical", 2: "Situation Game", 3: "Finishing", 4: "Technical", 5: "Technical", 6: "Technical", 7: "Technical",
       8: "Technical", 9: "Game", 10: "Situation Game", 11: "Finishing", 12: "Game", 13: "Game", 14: "Game",
       15: "Position Game", 16: "Possession Game", 17: "Game", 18: "Situation Game", 19: "Situation Game", 20: "Situation Game"}
rows, report = [], []
for blk in re.split(r"\n(?=## \d\d — )", body.strip()):
    m = re.match(r"## (\d\d) — (.+)\n\nImage: `([^`]+)`\n\n### Description\n\n(.+?)\n\n### Coaching Points\n\n(.+)$", blk.strip(), re.S)
    assert m, blk[:80]
    n, title, img, desc, pts = int(m.group(1)), m.group(2).strip(), m.group(3), m.group(4).strip(), m.group(5).strip()
    paras = [re.sub(r"\*\*(.+?)\*\*", r"\1", p.strip()) for p in desc.split("\n\n")]
    points = [re.sub(r"\*\*(.+?)\*\*", r"\1", l[2:].strip()) for l in pts.split("\n") if l.startswith("- ")]
    assert len(points) == 6, (n, len(points))
    text = "\n\n".join(paras) + "\n\nCoaching Points:\n" + "\n".join("- " + p for p in points)
    # Ejercicio, Categoría, Imagen, Descripción, Vídeo (link), Visible, Jugadores, Edad, Objetivo, Espacio, Material, Duración
    rows.append([title, CAT[n], img, text, "", "No", "", "", "", "", "", ""])
    report.append({"n": n, "title": title, "img": img, "paragraphs": len(paras), "points": len(points)})
json.dump(rows, open("rows.json", "w"), ensure_ascii=False, indent=1)
with open("rows.csv", "w", newline="", encoding="utf-8") as fh: csv.writer(fh, quoting=csv.QUOTE_ALL).writerows(rows)
for r in report: print(r)
