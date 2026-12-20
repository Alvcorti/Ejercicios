# Task 3 checks with the library as it was on 15 Dec 2026 (real_snapshot.py) and the bundled Match Observation data.
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import real_snapshot as RS
from playwright.sync_api import sync_playwright
ROOT="http://localhost:8765/Ejercicios/"
R=[]
def ok(n,c,extra=""): R.append(("PASS " if c else "FAIL ")+n+(" · "+str(extra) if extra else ""))
vis={im:r for r,im in zip(RS.ROWS,RS.IMGS)}
BUNDLE_15DEC=subprocess.run(["git","show","c180ad6^:match-observation-data.js"],capture_output=True,text=True,cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..")).stdout
dest=json.loads(subprocess.run(["node","-e",'global.window={};eval(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify([...new Set(window.MATCH_OBS_DRILLS.map(o=>o.drill_url.split("#")[1]))]))'],input=BUNDLE_15DEC,capture_output=True,text=True,cwd=os.path.join(os.path.dirname(__file__),"../..")).stdout)
with sync_playwright() as p:
    b=p.chromium.launch()
    # 1) every destination from an empty tab opens the right exercise, or says it isn't published
    wrong=[]; opened=0; hidden_ok=0
    for k in dest:
        ctx=b.new_context(); pg=ctx.new_page(); RS.route(pg)
        pg.goto(ROOT+"library.html#"+k); pg.wait_for_timeout(500)
        row=vis[k]; is_open=pg.locator("#lb.open").count()==1
        if row[2]=="Sí":
            if is_open and pg.inner_text("#lbTtl")==row[0]: opened+=1
            else: wrong.append((k,"should open",pg.inner_text("#lbTtl") if is_open else "closed"))
        else:
            if not is_open and "isn't published" in pg.inner_text("body"): hidden_ok+=1
            else: wrong.append((k,"hidden but", "opened" if is_open else "no notice"))
        ctx.close()
    ok(f"library destinations from an empty tab: {opened} open the right exercise, {hidden_ok} hidden ones show a notice", not wrong and opened+hidden_ok==len(dest)==56 and hidden_ok==11, wrong)
    ctx=b.new_context(); pg=ctx.new_page(); RS.route(pg)
    pg.goto(ROOT+"library.html#an-exercise-that-does-not-exist"); pg.wait_for_timeout(500)
    ok("unknown reference: notice, nothing opened", pg.locator("#lb.open").count()==0 and "couldn't find" in pg.inner_text("body"))
    pg.goto(ROOT+"library.html#3v2%20Build%20Up"); pg.reload(); pg.wait_for_timeout(500)
    ok("old style reference by name still opens (alias)", pg.locator("#lb.open").count()==1 and pg.inner_text("#lbTtl")=="3v2 Build Up" and pg.url.endswith("#3v2-build-up"))
    # 2) Match Observation never shows a hidden drill; 5 behaviours show an honest state with the priority box
    MO=ROOT+"match-observation.html"
    data=json.loads(subprocess.run(["node","-e",'global.window={};eval(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify(window.MATCH_OBS.map(c=>c.id)))'],input=BUNDLE_15DEC,capture_output=True,text=True,cwd=os.path.join(os.path.dirname(__file__),"../..")).stdout)
    shown_hidden=[]; honest=[]; total=0
    hidden_keys={k for k in dest if vis[k][2]!="Sí"}
    for cid in data:
        for f in (0,1):
            pg.goto(MO+f"#post/{cid}"); pg.wait_for_timeout(250); pg.click(f"[data-focus='{f}']"); pg.wait_for_timeout(150)
            for k in range(4):
                if pg.locator("#moSugg .modrill").count():
                    total+=1
                    href=pg.get_attribute("#moSugg .modrill a","href").split("#")[1]
                    if href in hidden_keys: shown_hidden.append((cid,f,href))
                if pg.locator("#moAlt").count()==0: break
                pg.click("#moAlt"); pg.wait_for_timeout(100)
            if pg.locator("#moSugg .modrill").count()==0:
                honest.append((cid,f+1, pg.inner_text("#moSugg").split("\n")[-1][:90], pg.is_hidden("#moUse"), pg.is_visible("#moPriority")))
    ok(f"no hidden drill shown ({total} options shown)", not shown_hidden, shown_hidden)
    exp={('u9-10-7v7-transition-to-defend-regroup',1),('u11-12-9v9-transition-to-defend-reorganize-behind-the-ball',1),('u11-12-9v9-defending-concede-space-compact',1),('u13-19-11v11-transition-to-defend-reorganize-behind-the-ball',1),('u13-19-11v11-defending-concede-space-compact',1)}
    ok("the 5 behaviours without a visible drill show an honest state and the priority box", {(h[0],h[1]) for h in honest}==exp and all("published in the library" in h[2] and h[3] and h[4] for h in honest), honest[:2])
    # 3) Finish, Watch 1, U11-U12, Inconsistent: only a game-like drill exists -> no promise of a simpler one
    pg.goto(MO+"#post/u11-12-9v9-attacking-finish"); pg.wait_for_timeout(300)
    pg.click(".mowatch >> nth=0 >> text=Inconsistent"); pg.click("[data-focus='0']"); pg.wait_for_timeout(200)
    t=pg.inner_text("#moSugg"); why=pg.inner_text(".mowhy")
    ok("Finish W1 Inconsistent: says there is no simpler drill yet", "no simpler drill for this behaviour yet" in why and "GAME-LIKE" in t.upper() and "so this is a simpler drill" not in why, why)
    ok("Finish W1: the hidden Lateral Cross Activity is not offered", "Lateral Cross Activity" not in t and pg.locator("#moAlt").count()==0)
    # 4) Not enough opportunities: offers to watch again, link back to Pre-Game of the same card
    pg.click(".mowatch >> nth=0 >> text=Not enough opportunities"); pg.wait_for_timeout(200)
    ok("Not enough opportunities: offers to watch it again", "watch it again in the next game" in pg.inner_text(".mowhy") and pg.get_attribute(".moagain a","href")=="#pre/u11-12-9v9-attacking-finish")
    pg.click(".moagain a"); pg.wait_for_timeout(300)
    ok("…and the link opens Pre-Game of that card with the rating kept", pg.inner_text("#moTitle")=="Pre-Game" and pg.url.endswith("#pre/u11-12-9v9-attacking-finish"))
    # 5) Consistent on a behaviour with a game-like option
    pg.goto(MO+"#post/u11-12-9v9-attacking-build-play"); pg.wait_for_timeout(300)
    pg.click(".mowatch >> nth=1 >> text=Consistent"); pg.click("[data-focus='1']"); pg.wait_for_timeout(200)
    ok("Consistent with a game-like option: reason matches the drill shown", "so this is a game-like drill" in pg.inner_text(".mowhy") and "GAME-LIKE" in pg.inner_text("#moSugg .mokick").upper())
    # 6) Library unreachable: no drill is shown, honest message
    ctx2=b.new_context(); p2=ctx2.new_page(); p2.route('**/fonts.g*/**',lambda r: r.abort()); p2.route('**/docs.google.com/**',lambda r: r.abort())
    p2.goto(MO+"#post/u11-12-9v9-attacking-build-play"); p2.wait_for_timeout(900); p2.click("[data-focus='0']"); p2.wait_for_timeout(200)
    ok("library unreachable: no drill shown, says why", p2.locator("#moSugg .modrill").count()==0 and "couldn't load the library" in p2.inner_text("#moSugg"))
    # 7) Content check page: same numbers as the audit
    p2=ctx.new_page(); RS.route(p2); p2.goto(ROOT+"content-check.html"); p2.wait_for_timeout(1200)
    sm=p2.inner_text(".ccsum").replace("\n"," ")
    ok("content check: 158 options, 56 destinations, 11 hidden, 33 affected, 5 behaviours", all(x in sm for x in ["158 drill options","56 library destinations","11 destinations hidden","33 options affected","5 behaviours with no visible drill"]), sm)
    # control file compared by card/watch/level/drill, not by row: shuffled copy with one row removed and one rule changed
    import csv, io, random
    o=json.loads(subprocess.run(["node","-e",'global.window={};eval(require("fs").readFileSync(0,"utf8"));console.log(JSON.stringify(window.MATCH_OBS_DRILLS))'],input=BUNDLE_15DEC,capture_output=True,text=True,cwd=os.path.join(os.path.dirname(__file__),"../..")).stdout)
    random.seed(3); random.shuffle(o); removed=o.pop(); o[0]=dict(o[0],rule="changed rule")
    buf=io.StringIO(); w=csv.DictWriter(buf,fieldnames=["card_id","watch","level","drill_url","rule","ask"]); w.writeheader(); w.writerows(o)
    open("/tmp/Control_Post_Game_test.csv","w").write(buf.getvalue())
    p2.set_input_files("#ccFile","/tmp/Control_Post_Game_test.csv"); p2.wait_for_timeout(500)
    ct=p2.inner_text("#ccCtl")
    ok("control file: shuffled rows still match; reports 1 missing row and 1 changed rule", "157 rows in the control file" in ct and "content has changed" in ct and ct.count(removed["card_id"])>=1, ct[:160].replace("\n"," | "))
    b.close()
print("\n".join(R)); print(sum(r.startswith("FAIL") for r in R),"fails")
