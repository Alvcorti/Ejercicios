# Post-Game links for the 33 new exercises: card, behaviour, level, rule. The question is the one the card already uses.
import json, re, unicodedata, csv
lib = json.load(open("lib.json"))["values"]; drills = json.load(open("drills.json"))["values"]
cards = {r[0]: r for r in json.load(open("cards.json"))["values"][1:]}
def slug(s):
    s = unicodedata.normalize("NFD", s.lower()); s = re.sub(r"[\u0300-\u036f]", "", s).strip()
    s = re.sub(r"\.[a-z0-9]+$", "", s); return re.sub(r"[^a-z0-9]+", "-", s).strip("-")
C = {"U9": "u9-10-7v7-", "U11": "u11-12-9v9-", "U13": "u13-19-11v11-"}
B = {"build": "attacking-build-play", "progress": "attacking-progress-play", "create": "attacking-create-opportunities",
     "finish": "attacking-finish", "regroup": "transition-to-defend-regroup", "cpress": "transition-to-defend-counter-press",
     "limit": "defending-limit-space", "deny": "defending-deny-opportunities",
     "counter": "transition-to-attack-counterattack-play-forward", "retain": "transition-to-attack-retain-possession-or-hold-shape"}
S, G = "Simpler", "Game-like"
P = [
 (78, ["U11", "U13"], "progress", 1, S, "The ball can only reach the attacking zone through the player in the central channel; a pass that finds him facing forward counts double."),
 (79, ["U9"], "finish", 1, S, "In every wave, the first player with a clear view of goal must shoot; a shot within 2 touches scores an extra point."),
 (82, ["U9"], "deny", 1, S, "The defender wins a point if the attacker doesn't score and he stayed on his feet; he must slow down before the challenge instead of diving in."),
 (83, ["U9"], "create", 1, S, "A change of direction only counts if the attacker then goes past the defender; a goal after beating him counts double."),
 (84, ["U13"], "create", 1, S, "The attacker must try to beat the defender before passing out; a pass after dribbling past him counts double, a pass without trying counts zero."),
 (85, ["U9"], "progress", 1, S, "The two attackers and the nearest neutrals must make a triangle around the ball; a goal after a pass that splits the two defenders counts double."),
 (86, ["U11", "U13"], "finish", 1, S, "In the wide phases, one central attacker attacks the near post and the other the far post; a first-time finish from the cross counts double."),
 (87, ["U11"], "finish", 2, S, "Each attack must end in a shot within 8 seconds; a goal from a rebound counts double, so the other attackers follow every shot."),
 (88, ["U11"], "create", 1, S, "When a midfielder receives facing forward, one teammate offers beyond (the bouncer), one between and one beside the defenders; a goal from that shape counts double."),
 (89, ["U9"], "regroup", 2, G, "After every goal the scorer sprints around a pole; the two left behind must keep running back, and a goal conceded while one of them has stopped counts double."),
 (90, ["U9"], "create", 1, G, "Dribbling through the gate counts double, so a wide player who receives in space must attack his defender 1v1."),
 (91, ["U11"], "create", 1, G, "When a player receives facing forward, teammates offer support beyond (a bouncer), between and beside the defenders; a goal after a bouncer's lay-off to a runner counts double."),
 (91, ["U13"], "create", 2, G, "After a forward pass to a bouncer, at least one player must run beyond the defenders; a goal from that runner counts double."),
 (92, ["U11"], "retain", 2, S, "When a player is pressed, the two nearest teammates must offer a pass beside or behind him; a pass that escapes the pressure to another side counts double."),
 (92, ["U13"], "retain", 2, S, "The central player must offer a safe pass straight away whenever a teammate is pressed; a sequence of 10 passes that includes him counts double."),
 (93, ["U11", "U13"], "build", 1, S, "The goalkeeper, the two defenders and the midfielder must always give the player on the ball a pass behind or beside him; a forward pass after drawing the press counts double."),
 (94, ["U11", "U13"], "build", 2, G, "The fullbacks start narrow and open wide only once the goalkeeper has the ball; a goal on the flank after the fullback received beyond the first presser counts double."),
 (95, ["U11"], "progress", 1, G, "A pass to a midfielder who is free between the pressing lines scores a point; a goal straight after that pass counts double."),
 (95, ["U13"], "build", 1, G, "When a centre back is pressed, the 6 or the other centre back must offer a pass beside or behind him; a goal after playing through the middle counts double."),
 (96, ["U11"], "build", 1, G, "When a defender is pressed, the 6/8 in the zone must offer a pass behind or beside him; a goal after the ball went through the zone counts double."),
 (97, ["U9", "U11"], "regroup", 1, S, "After the first shot, the shooter must sprint back between the ball and the goal before the next attacker reaches the box; a goal conceded while he is not goal-side counts double."),
 (98, ["U9", "U11", "U13"], "deny", 2, S, "The fullback scores a point for every cross he blocks or forces back; a cross into a mini goal counts double for the winger."),
 (99, ["U13"], "regroup", 1, S, "After shooting, the first runner must get goal-side of the second runner before he reaches the box; a goal conceded while he is not goal-side counts double."),
 (100, ["U11", "U13"], "counter", 2, S, "Once the deliberate pass is played, the attackers have 8 seconds to score; a goal before the passer is back behind the ball counts double."),
 (101, ["U11", "U13"], "cpress", 2, S, "When the three win the ball, both end-line players must step in at once; winning it back within 5 seconds scores a point for the five."),
 (102, ["U11", "U13"], "counter", 1, G, "After a regain, the first pass or carry must go forward; a goal within 10 seconds of winning the ball counts double."),
 (103, ["U11", "U13"], "create", 2, G, "A goal counts double when the runner arrives behind the line at the same time as the ball; a runner who waits behind the line can't score."),
 (104, ["U9"], "counter", 2, S, "As soon as a trio receives, all three run forward into space; the trio must get past the two defenders within 6 seconds."),
 (105, ["U13"], "build", 2, G, "The fullback must be wide beyond the first presser when the goalkeeper starts play; a goal after a pass around the press to the fullback counts double."),
 (106, ["U11", "U13"], "limit", 1, G, "The press can only start on a trigger: a backward pass, a heavy touch or a pass to the touchline; a regain in the pressing zone after a trigger scores a point even without a goal."),
 (107, ["U11", "U13"], "progress", 2, G, "When a box is crowded, the team must play back or across to a free box; a goal after moving the ball from one side to the other counts double."),
 (108, ["U11"], "progress", 1, S, "Only a pass through a gap to a runner facing forward can release him; a pass forced into a closed gap gives the ball to the other team."),
 (108, ["U13"], "create", 2, S, "The runner starts in the middle and arrives in the gap as the pass travels; a goal from a first-time finish counts double."),
 (109, ["U11", "U13"], "progress", 2, S, "If the direct switch is blocked, the trio recycles back or across and switches through an outlet; a switch after recycling scores a point."),
 # Alvaro, 18 Dec: also available for these groups
 (79, ["U11"], "finish", 2, S, "In every wave, the first player with a clear view of goal must shoot; a shot within 2 touches scores an extra point."),
 (82, ["U11"], "deny", 1, S, "The defender wins a point if the attacker doesn't score and he stayed on his feet; he must slow down before the challenge instead of diving in."),
 (83, ["U13"], "create", 1, S, "A change of direction only counts if the attacker then goes past the defender; a goal after beating him counts double."),
 (83, ["U11"], "deny", 1, S, "The defender wins a point each time he forces the attacker to turn back or away from both goals while staying on his feet."),
 (84, ["U11"], "deny", 1, S, "The defender wins a point if the attacker can't pass out through a gate and he stayed on his feet; he shows the attacker away from the gates instead of diving in."),
 (84, ["U9"], "create", 1, S, "The attacker must try to beat the defender before passing out; a pass after dribbling past him counts double, a pass without trying counts zero."),
 (85, ["U11"], "progress", 1, S, "A pass that splits the two defenders and reaches a teammate or neutral facing forward counts as a point; a goal straight after it counts double."),
 (87, ["U9"], "finish", 2, S, "Each attack must end in a shot within 8 seconds; a goal from a rebound counts double, so the other attackers follow every shot."),
 (88, ["U13"], "create", 2, S, "When a midfielder receives facing forward, a teammate must run beyond the defenders toward the bouncer; a goal after that run counts double."),
 (89, ["U11"], "regroup", 1, G, "After every goal the scorer sprints around a pole and back goal-side; a goal conceded before he is goal-side counts double."),
 (90, ["U11"], "progress", 2, G, "Draw the defenders toward one target, then switch; a goal or a dribble through the gate after a switch of play counts double."),
 (90, ["U13"], "create", 1, G, "Dribbling through the gate counts double, so a wide player who receives in space must attack his defender 1v1."),
 (104, ["U11"], "counter", 2, S, "As soon as a trio receives, all three run forward into space; the trio must get past the two defenders within 6 seconds."),
]
ask = {}
for r in drills[1:]: ask.setdefault((r[0], r[1]), r[5])
known = {slug(r[2]) for r in lib[1:]}
rows = []
for row, ages, beh, w, lv, rule in P:
    ex = lib[row - 1]; key = slug(ex[2]); assert key in known, key
    lo = int(re.match(r"U(\d+)", ex[7]).group(1))
    for a in ages:
        cid = C[a] + B[beh]; assert cid in cards, cid; assert lo <= int(a[1:]), (ex[0], a)
        rows.append([cid, str(w), lv, "https://alvcorti.github.io/Ejercicios/library.html#" + key, rule, ask[(cid, str(w))], ex[0], cards[cid][6 + w - 1]])
json.dump(rows, open("proposal.json", "w"), ensure_ascii=False, indent=1)
linked = {r[6] for r in rows}
print(len(rows), "links,", len(linked), "exercises;", "not linked:", [r[0] for r in lib[76:] if r[0] not in linked])
gaps_before = {(c, w) for c in cards for w in "12" if not any(d[0] == c and d[1] == w and d[2] == S for d in drills[1:])}
print("behaviours without a Simpler drill before:", len(gaps_before), "after:", len([g for g in gaps_before if not any(r[0] == g[0] and r[1] == g[1] and r[2] == S for r in rows)]))
