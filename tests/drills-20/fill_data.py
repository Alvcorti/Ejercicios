# Complementary data (Firebirds_SC_Datos_20_Ejercicios.md) -> columns G:L (Jugadores, Edad, Objetivo, Espacio, Material, Duración)
# for rows 77-96, in the formats the sheet and the code already use.
import json, re, sys
sheet = json.load(open(sys.argv[1]))["values"]
md = open(sys.argv[2], encoding="utf-8").read()
t1 = re.findall(r"^\| (\d\d) \| ([^|]+) \| ([^|]+) \| (\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", md, re.M)
t2 = re.findall(r"^\| (\d\d) \| `([^`]+)` \| ([^|]+) \| ([^|]+) \| (\d+) \|$", md, re.M)
assert len(t1) == 20 and len(t2) == 20
AGES = {"U9-U10, U11-U12, U13-U14, U15-U19": "U9-U19", "U11-U12, U13-U14, U15-U19": "U11-U19"}
# Proposed objective -> label that already exists in the sheet. None = no clear equivalent: left empty for review.
OBJ = {"Passing and Receiving": "Passing & receiving", "Attacking the Final Third": "Creating chances", "Finishing": "Finishing",
       "1v1": "1v1", "Dribbling": "Dribbling", "Transitions": "Transition", "Breaking Lines": "Breaking lines",
       "Possession": "Possession", "Build play": "Build-up", "Combination Play": None, "Midfield Play": None, "Switching Play": None}
def space(s):
    s = s.strip().replace(" × ", "x")
    s = re.sub(r"^(\d+x\d+)", r"\1 yds", s)
    return s.replace("yds hexagon", "yds hexagon").replace("tapering to 32 wide", "narrowing to 32 yds wide").replace("yds narrowing", "yds, narrowing")
out, notes = [], []
for (n, title, cat, total, setup, ages, obj, focus), (n2, img, area, equip, mins) in zip(t1, t2):
    assert n == n2
    row = sheet[76 + int(n) - 1]
    assert row[2] == img, (n, row[2], img)
    assert row[0] == title.strip(), (n, row[0], title)
    assert row[1] == cat.strip(), (n, row[1], cat)
    assert not any(x for x in row[6:12]), ("already filled", n)       # never overwrite
    players = total + ("+" if n == "01" else "")
    dur = "4x3 min" if n == "07" else f"{mins} min"
    equip = equip.strip()
    material = (equip.replace("odd number of shared balls", "odd number of shared soccer balls") + ", cones, bibs") if "balls" in equip else equip + ", soccer balls, cones, bibs"
    o = OBJ[obj.strip()]
    if o is None: notes.append((n, title.strip(), obj.strip()))
    out.append([players, AGES[ages.strip()], o or "", space(area), material[0].upper() + material[1:], dur])
json.dump(out, open("data.json", "w"), ensure_ascii=False)
for n, r in enumerate(out, 1): print(f"{n:02}", r)
print("no clear objective:", notes)
