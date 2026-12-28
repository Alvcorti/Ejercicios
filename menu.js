// Site menu: the three-bar button in the top bar opens a side panel with every section.
{
  const AGES = ["U7-U8", "U9-U10", "U11-U12", "U13-U14", "U15-U19"];
  const TREE = [
    { name: "Session Guide", id: "guide", items: AGES },
    { name: "Game Model", id: "model", items: ["Attacking", "Transition to Defend", "Defending", "Transition to Attack"] },
    { name: "System of Play", id: "system", items: ["7v7", "9v9", "11v11"] },
    { name: "Curriculum", id: "curriculum", items: AGES },
  ];
  const page = document.body.dataset.page || "";
  const onMethod = page === "methodology", onLearn = page === "learning", onSess = page === "sessions", onObs = page === "observation";
  const base = onMethod ? "" : "methodology.html";
  const current = () => { const h = (location.hash || "").slice(1); return /^m-[^/]+$/.test(h) ? h + "/concept" : h; };
  const caret = '<svg class="caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const nav = document.querySelector(".topnav");
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "burger"; btn.setAttribute("aria-label", "Open menu");
  btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "drawer");
  btn.innerHTML = "<span></span><span></span><span></span>";
  nav.appendChild(btn);

  const shade = document.createElement("div"); shade.className = "shade"; shade.hidden = true;
  const drawer = document.createElement("aside");
  drawer.id = "drawer"; drawer.className = "drawer"; drawer.setAttribute("aria-label", "Site menu"); drawer.hidden = true;
  const sub = TREE.map(g => `<details class="lvl2"${onMethod && current().startsWith(g.id) ? " open" : ""}>
      <summary>${g.name}${caret}</summary>
      <ul>${g.items.map((it, i) => `<li><a href="${base}#${g.id}-${i}" data-route="${g.id}-${i}">${it}</a></li>`).join("")}</ul>
    </details>`).join("");
  drawer.innerHTML = `<div class="drawer-top"><span>Menu</span><button type="button" class="dclose" aria-label="Close menu">✕</button></div>
    <a class="lvl1 link${page === "home" ? " on" : ""}" href="index.html">Home</a>
    <a class="lvl1 link${page === "library" ? " on" : ""}" href="library.html">Exercise Library</a>
    <details class="lvl1"${onSess ? " open" : ""}><summary>Sessions${caret}</summary>
      <details class="lvl2"${onSess && /^week/.test(current()) ? " open" : ""}><summary>This week's session${caret}</summary>
        <ul>${AGES.map((a, i) => `<li><a href="${onSess ? "" : "sessions.html"}#week-${i}" data-route="week-${i}" data-sess="1">${a}</a></li>`).join("")}</ul></details>
      <a class="lvl2 l2link" href="${onSess ? "" : "sessions.html"}#build" data-route="build" data-sess="1">Build my session</a>
    </details>
    <details class="lvl1"${onObs ? " open" : ""}><summary>Match Observation${caret}</summary>
      <a class="lvl2 l2link" href="${onObs ? "" : "match-observation.html"}#pre" data-route="pre" data-obs="1">Pre-Game</a>
      <a class="lvl2 l2link" href="${onObs ? "" : "match-observation.html"}#post" data-route="post" data-obs="1">Post-Game</a>
    </details>
    <details class="lvl1"${onMethod ? " open" : ""}><summary>Methodology${caret}</summary>${sub}</details>
    <details class="lvl1" id="lpMenu"${onLearn ? " open" : ""}><summary>Learning Path${caret}</summary><ul class="lplist"><li><span class="muted-li">Loading modules…</span></li></ul></details>`;
  document.body.append(shade, drawer);

  drawer.querySelector("a.lvl1.on")?.setAttribute("aria-current", "page");
  const mark = () => drawer.querySelectorAll("[data-route]").forEach(a => {
    const on = a.dataset.obs ? onObs && (current() || "pre").split("/")[0] === a.dataset.route
      // a week (sessions "#week-2/2026-12-07", methodology "#guide-2-w3") still marks its age group
      : (a.dataset.learn ? onLearn : a.dataset.sess ? onSess : onMethod) && a.dataset.route === (a.dataset.learn ? current() : current().replace(/\/.*$/, "").replace(/-w\d+$/, ""));
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
    if (on) for (let d = a.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  });
  // Outside the course, the closed submenu needs neither of its two sheet tabs.
  const fillModules = () => window.FSCSheet.learning().then(L => {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const cur = (location.hash.match(/^#m-([^/]+)/) || [])[1];
    const PARTS = [["concept", "Concept"], ["lesson", "Lesson"], ["quiz", "Quiz"]];
    const pre = onLearn ? "" : "learning.html";
    drawer.querySelector(".lplist").outerHTML = L.pillars.map(p => `<details class="lvl2"${onLearn && p.modules.some(x => x.id === cur) ? " open" : ""}>
      <summary>${esc(p.name)}${caret}</summary>${p.modules.map((x, i) =>
      `<details class="lvl3"${onLearn && x.id === cur ? " open" : ""}><summary><span class="lpn">${String(i + 1).padStart(2, "0")}</span>${esc(x.title)}${caret}</summary><ul>${PARTS.map(([k, label]) =>
      `<li><a href="${pre}#m-${esc(x.id)}/${k}" data-route="m-${esc(x.id)}/${k}" data-learn="1">${label}</a></li>`).join("")}</ul></details>`).join("")}</details>`).join("");
    mark();
  });
  if (window.FSCSheet) {
    const section = drawer.querySelector("#lpMenu");
    if (onLearn || section.open) fillModules();
    else section.addEventListener("toggle", function whenOpened() {
      if (!section.open) return;
      section.removeEventListener("toggle", whenOpened);
      fillModules();
    });
  }
  // While the menu is open, the page behind it can't be reached with Tab or a screen reader (like an open exercise).
  // Only what the menu itself made inert is released when it closes.
  let behind = [];
  const setBehind = off => {
    if (off) { behind = [...document.body.children].filter(el => el !== drawer && el !== shade && el.tagName !== "SCRIPT" && !el.hasAttribute("inert")); behind.forEach(el => el.setAttribute("inert", "")); }
    else { behind.forEach(el => el.removeAttribute("inert")); behind = []; }
  };
  let hideTimer, openFrame;
  const open = () => {
    clearTimeout(hideTimer);
    drawer.inert = false;
    drawer.hidden = shade.hidden = false;
    setBehind(true);
    openFrame = requestAnimationFrame(() => document.body.classList.add("menu-open"));
    btn.setAttribute("aria-expanded", "true");
    mark();
    drawer.querySelector(".dclose").focus();
  };
  const close = () => {
    if (drawer.hidden || drawer.inert) return;
    cancelAnimationFrame(openFrame);
    document.body.classList.remove("menu-open");
    btn.setAttribute("aria-expanded", "false");
    setBehind(false);
    btn.focus();
    drawer.inert = true;
    hideTimer = setTimeout(() => { drawer.hidden = shade.hidden = true; }, 250);
  };
  btn.addEventListener("click", open);
  shade.addEventListener("click", close);
  drawer.querySelector(".dclose").addEventListener("click", close);
  drawer.addEventListener("click", e => { if (e.target.closest("a")) close(); });
  document.addEventListener("keydown", e => {
    if (drawer.hidden || drawer.inert) return;
    if (e.key === "Escape") { close(); return; }
    if (e.key !== "Tab") return;
    const items = [...drawer.querySelectorAll("button, summary, a[href]")].filter(el => el.getClientRects().length);
    const first = items[0], last = items[items.length - 1];
    if (e.target === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  window.addEventListener("hashchange", mark);
}
