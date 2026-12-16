# Print / Save as PDF of a built session: how long until the print starts and whether every picture is loaded,
# before (8766) and after (8765), on fast, 4G and slow 3G networks. Serve both with tests/audit-8/serve.py first.
# Does "Print / Save as PDF" of a built session still include the diagrams? Before (8766) vs after (8765), slow network.
import sys, os, time, subprocess, socket
sys.path.insert(0, 'tests/audit-8')
import measure as M
from playwright.sync_api import sync_playwright
port = M.free_port()
fg = subprocess.Popen([sys.executable, 'tests/audit-8/fake_google.py', str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
HOOK = "() => { window.__printed = null; window.print = () => { window.__printed = { t: performance.now(), imgs: [...document.querySelectorAll('#printSheet img')].map(i => i.complete && i.naturalWidth > 0) }; }; }"
try:
  with sync_playwright() as p:
    b = M.launch(p, port)
    for label, base in [("before", "http://localhost:8766/Ejercicios/"), ("after", "http://localhost:8765/Ejercicios/")]:
      for net in ["fast", "4G", "slow 3G"]:
        ctx = b.new_context(ignore_https_errors=True, viewport={"width": 1440, "height": 900}); pg = ctx.new_page()
        if net != "fast":
            cdp = ctx.new_cdp_session(pg); cdp.send("Network.enable")
            lat, kbps = (170, 9000) if net == "4G" else (400, 400)
            cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": lat, "downloadThroughput": kbps * 1024 / 8, "uploadThroughput": kbps * 1024 / 8})
        pg.goto(base + "sessions.html#build"); pg.wait_for_load_state("networkidle")
        pg.select_option("#bAge", "U11-U12"); pg.select_option("#bPlayers", "12"); pg.click("#bN [data-n='4']"); pg.click("#bForm button[type=submit]")
        pg.wait_for_timeout(300)
        for i in range(pg.locator("[data-org]").count()): pg.locator("[data-org]").nth(i).select_option(index=1)
        pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(500)
        names = pg.eval_on_selector_all("#bBody h3", "h => h.map(x => x.textContent)")
        # 2) Ctrl+P / browser menu first: the browser prints right after "beforeprint"
        snap = pg.evaluate("() => { dispatchEvent(new Event('beforeprint')); return [...document.querySelectorAll('#printSheet img')].map(i => i.complete && i.naturalWidth > 0); }")
        pg.evaluate("dispatchEvent(new Event('afterprint'))")
        pg.evaluate(HOOK)
        # 1) the button
        t0 = pg.evaluate("performance.now()"); pg.click("#bPrint")
        pg.wait_for_function("window.__printed", timeout=10000); pr = pg.evaluate("window.__printed")
        btn = (round((pr['t'] - t0) / 1000, 1), pr["imgs"])
        pg.evaluate("dispatchEvent(new Event('afterprint')); window.__printed = null")
        print(f"{label:6} {net:8} plan {len(names)} · button: print after {btn[0]} s, images ready (logo + diagrams) {sum(btn[1])}/{len(btn[1])} · Ctrl+P: ready at print time {sum(snap)}/{len(snap)}")
        ctx.close()
    b.close()
finally:
  fg.terminate()
