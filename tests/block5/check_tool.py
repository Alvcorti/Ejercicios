# The update tool reports every kind of difference and refuses bad exports. Dry runs only: nothing is written.
import csv, subprocess, tempfile, os, shutil
R = []
def ok(n, c, x=""): R.append(("PASS " if c else "FAIL ") + n + ("" if c else " · " + str(x)[-600:]))
rows = list(csv.reader(open("export_drills_2026-12-20.csv", encoding="utf-8")))
# The tool runs on a copy of the site folder holding the saved copy of 20 Dec, so later refreshes don't change this check.
ROOT = tempfile.mkdtemp(); os.makedirs(os.path.join(ROOT, "tools"))
shutil.copy("../../tools/update_match_obs_backup.py", os.path.join(ROOT, "tools"))
open(os.path.join(ROOT, "match-observation-data.js"), "w", encoding="utf-8").write(
    subprocess.run(["git", "show", "c180ad6:match-observation-data.js"], capture_output=True, text=True, cwd="../..").stdout)
H, body = rows[0], rows[1:]
def run(export_rows, *extra):
    d = tempfile.mkdtemp(); f = os.path.join(d, "x.csv")
    with open(f, "w", newline="", encoding="utf-8") as fh: csv.writer(fh).writerows(export_rows)
    r = subprocess.run(["python3", "tools/update_match_obs_backup.py", "--drills", f, "--date", "2026-12-21", *extra], capture_output=True, text=True, cwd=ROOT)
    shutil.rmtree(d); return r.returncode, r.stdout + r.stderr
before = open(os.path.join(ROOT, "match-observation-data.js"), encoding="utf-8").read()
code, out = run([H] + body)
ok("same export: no differences", code == 0 and "0 added, 0 removed, 0 level changed, 0 rule changed, 0 question changed, 0 behaviours in a different order" in out, out)
m = [r[:] for r in body]
del m[10]                                   # removed
m[0][2] = "Simpler" if m[0][2] == "Game-like" else "Game-like"   # level
m[1][4] = m[1][4] + " (edited)"            # rule
m[2][5] = m[2][5] + " (edited)"            # question
i = next(j for j in range(len(m) - 1) if m[j][0] == m[j + 1][0] and m[j][1] == m[j + 1][1] and j > 3); m[i], m[i + 1] = m[i + 1], m[i]   # order
m.append(["u9-10-7v7-attacking-build-play", "1", "Simpler", "https://alvcorti.github.io/Ejercicios/library.html#rondo-4v1", "New rule", "New ask"])   # added
code, out = run([H] + m, "--library", os.path.abspath("export_ejercicios_2026-12-20.csv"))
ok("changes: 1 added, 1 removed, 1 level, 1 rule, 1 question, 1 behaviour reordered",
   "1 added, 1 removed, 1 level changed, 1 rule changed, 1 question changed, 1 behaviours in a different order" in out, out)
ok("changes: each one is named by card, watch and drill", f"{body[10][0]} · watch {body[10][1]}" in out and "rondo-4v1" in out, out)
ok("changes: a dry run writes nothing", open(os.path.join(ROOT, "match-observation-data.js"), encoding="utf-8").read() == before)
code, out = run([H] + body + [body[0]])
ok("a duplicated option is an error and nothing is written", code != 0 and "the same drill twice" in out and "Not written" in out, out)
code, out = run([["id", "age_group", "watch_1"]] + [["x", "U9-U10", "y"]])
ok("a wrong tab (missing columns) is refused", code != 0 and "has no column" in out, out)
bad = [r[:] for r in body]; bad[0][1] = "3"
code, out = run([H] + bad)
ok("a watch other than 1 or 2 is an error", code != 0 and "watch must be 1 or 2" in out, out)
code, out = run([H] + body, "--library", os.path.abspath("export_ejercicios_2026-12-20.csv"))
ok("library check: 33 options point to hidden exercises, none missing", "33 options point to a hidden exercise" in out and "0 to an exercise not in the library" in out, out)
print("\n".join(R)); print(len(R), "checks,", sum(r.startswith("FAIL") for r in R), "fails")
