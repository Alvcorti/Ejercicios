// Sessions: the club's weekly session (from the "Sesiones" tab) and a session builder from the exercise library.
{
const C = window.CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const fold = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
if (C.club) { $("clubName").textContent = C.club; $("footClub").textContent = C.club; }
const AGES = [["U7-U8", 7, 8], ["U9-U10", 9, 10], ["U11-U12", 11, 12], ["U13-U14", 13, 14], ["U15-U19", 15, 19]];
const yes = v => !/^(no|false|0)$/i.test(fold(v || "yes"));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("fsc-s-" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("fsc-s-" + k, JSON.stringify(v)); } catch (e) {} },
};
// Reads a column by the start of its header, in Spanish or English.
const pick = (r, ...names) => { for (const n of names) { const k = Object.keys(r).find(h => fold(h).startsWith(n)); if (k && r[k]) return r[k]; } return ""; };

/* ---------- Exercise library ---------- */
const minPlayers = s => { const m = String(s).match(/\d+/); return m ? +m[0] : null; };
function ageRange(s) {
  s = fold(s); if (!s) return null;
  if (/all|todas|todos/.test(s)) return [0, 99];
  const n = (s.match(/\d+/g) || []).map(Number); if (!n.length) return null;
  return [n[0], /\+/.test(s) ? 99 : n.length > 1 ? n[n.length - 1] : n[0]];
}
const objectives = e => e.obj.split(/[,;/]/).map(x => x.trim()).filter(Boolean);
const STAGE = { "technical": 1, "rondo": 2, "possession game": 3, "position game": 3, "situation game": 4, "finishing": 4, "game": 5 };
const stage = e => STAGE[fold(e.cat)] || 3;
const minutes = s => { s = String(s); const m = s.match(/(\d+)\s*x\s*(\d+)/i); if (m) return m[1] * m[2]; const n = s.match(/\d+/); return n ? +n[0] : 0; };
const imgSrc = e => !e.img ? "" : /^https:\/\//i.test(e.img) ? e.img : encodeURI(e.img);
let EX = [];
const loadEx = () => window.FSCSheet.rows(C.sheetName || "Ejercicios").then(rows => {
  EX = rows.map((r, i) => ({ i, name: pick(r, "ejercicio", "exercise"), cat: pick(r, "categor", "category") || "Other", img: pick(r, "imagen", "image"),
    desc: pick(r, "descrip"), vid: pick(r, "video", "vídeo"), players: pick(r, "jugadores", "players"), age: pick(r, "edad", "age"),
    obj: pick(r, "objetivo", "objective"), space: pick(r, "espacio", "space"), equip: pick(r, "material", "equipment"), dur: pick(r, "duracion", "duration"),
    visible: yes(pick(r, "visible")) })).filter(e => e.name && e.visible);
  return EX;
});
const byName = n => EX.find(e => fold(e.name) === fold(n));

/* ---------- One exercise inside a session ---------- */
function exHTML(e, n, swap) {
  const facts = [["Players", e.players], ["Space", e.space], ["Duration", e.dur], ["Equipment", e.equip], ["Objective", e.obj]].filter(f => f[1]);
  const vid = /^https?:\/\//i.test(e.vid) ? `<a class="vlink" href="${esc(e.vid)}" target="_blank" rel="noopener">▶ Watch the video ↗</a>` : "";
  return `<article class="sx">
    <div class="sxn">${n}</div>
    <div class="sxpic">${imgSrc(e) ? `<img src="${esc(imgSrc(e))}" alt="${esc(e.name)}" loading="lazy" data-zoom title="Tap to enlarge">` : ""}</div>
    <div class="sxinfo">
      <span class="cat">${esc(e.cat)}</span>
      <h3>${esc(e.name)}</h3>
      ${facts.length ? `<dl class="sxfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      ${e.desc ? `<details class="sxdesc"><summary>Description &amp; coaching points</summary><p class="desc">${esc(e.desc)}</p></details>` : ""}
      ${vid}
      ${swap ? `<button type="button" class="btn ghost noprint sxswap" data-swap="${n - 1}">↻ Swap exercise</button>` : ""}
    </div></article>`;
}
const total = list => { const t = list.reduce((s, e) => s + minutes(e.dur), 0); return t ? ` · about ${t} min` : ""; };

/* ---------- This week's session ---------- */
const parseDate = s => { s = String(s || "").trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(+m[1], m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], m[1] - 1, +m[2]) : null; };
const fmtDate = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
let SESS = [];
const loadSess = () => window.FSCSheet.rows("Sesiones").then(rows => {
  SESS = rows.map(r => ({ age: pick(r, "edad", "age"), week: pick(r, "semana", "week"), date: parseDate(pick(r, "fecha", "date", "start")),
    title: pick(r, "titulo", "title"), obj: pick(r, "objetivo", "objective"), notes: pick(r, "notas", "notes"),
    ex: [1, 2, 3, 4, 5].map(i => pick(r, "ejercicio " + i, "exercise " + i)).filter(Boolean), visible: yes(pick(r, "visible")) }))
    .filter(s => s.visible && s.date && s.ex.length);
}).catch(() => { SESS = []; });
function weeksFor(age) {
  const today = new Date(); today.setHours(23, 59, 59);
  return SESS.filter(s => fold(s.age) === fold(age) && s.date <= today).sort((a, b) => b.date - a.date);
}
// The plan shown for an age and a week, used both on screen and for printing.
function weekPlan(ai, k) {
  const age = AGES[ai][0], list = weeksFor(age);
  if (!list.length) return { age, list, s: null };
  k = Math.min(Math.max(+k || 0, 0), list.length - 1);
  const s = list[k], ex = s.ex.map(n => byName(n) || { name: n, missing: true }), found = ex.filter(e => !e.missing);
  return { age, list, k, s, ex, found, print: { kicker: `${age} · Week ${s.week || ""} · ${fmtDate(s.date)}`, title: s.title || "Session", notes: s.notes, ex: found,
    meta: [s.obj && `<span><b>Objective</b> ${esc(s.obj)}</span>`, `<span><b>Exercises</b> ${found.length}</span>`, total(found) && `<span><b>Total</b> ${esc(total(found).replace(" · about ", ""))}</span>`].filter(Boolean).join("") } };
}
function renderWeek(ai, k) {
  const W = weekPlan(ai, k), age = W.age, list = W.list;
  $("weekTitle").textContent = `${age} · This week's session`;
  $("weekPick").innerHTML = list.map((s, j) => `<option value="${j}">${j === 0 ? "This week" : "Week " + esc(s.week || "")} · ${fmtDate(s.date)}</option>`).join("");
  $("weekPick").parentElement.hidden = $("weekPrint").hidden = !list.length;
  if (!list.length) { $("weekBody").innerHTML = `<p class="note">There is no session published for ${esc(age)} yet.</p>`; return; }
  $("weekPick").value = W.k;
  const s = W.s, ex = W.ex;
  $("weekBody").innerHTML = `<div class="shead">
      <span class="modnum">${esc(age)} · Week ${esc(s.week || "")} · ${fmtDate(s.date)}</span>
      <h3 class="stitle">${esc(s.title || "Session")}</h3>
      <p class="smeta">${s.obj ? `<b>Objective:</b> ${esc(s.obj)}` : ""}${esc(total(ex.filter(e => !e.missing)))}</p>
      ${s.notes ? `<p class="snotes">${esc(s.notes)}</p>` : ""}
    </div>` + ex.map((e, j) => e.missing ? `<p class="note">Exercise ${j + 1}: "${esc(e.name)}" is not in the library. Check the name in the Sesiones tab.</p>` : exHTML(e, j + 1, false)).join("");
}
$("weekPick").addEventListener("change", () => { clearSheet(); renderWeek(curAge(), $("weekPick").value); });
$("weekPrint").addEventListener("click", () => printSession());
// The browser's own print (Cmd/Ctrl+P) uses the same source as the buttons: whatever this view shows now.
window.addEventListener("beforeprint", () => fillSheet());
window.addEventListener("afterprint", () => clearSheet());

/* ---------- Build my session ---------- */
const PLAN = { 2: [3, 5], 3: [2, 3, 5], 4: [2, 3, 4, 5], 5: [1, 2, 3, 4, 5] };
// B: the filters the plan on screen was built with. The form can differ until the coach builds again.
const SAVED = store.get("build") || {};
const asFilters = f => ({ age: String((f && f.age) || ""), players: String((f && f.players) || ""), obj: String((f && f.obj) || ""), n: [2, 3, 4, 5].includes(+(f && f.n)) ? +f.n : 3 });
let B = asFilters(SAVED.applied || SAVED), built = [];
// The only place that reads the four values of the form.
function readForm() {
  const on = $("bN").querySelector('[aria-checked="true"]');
  return asFilters({ age: $("bAge").value, players: $("bPlayers").value, obj: $("bObj").value, n: on ? on.dataset.n : B.n });
}
function setForm(f) {
  f = asFilters(f);
  $("bAge").value = f.age; $("bPlayers").value = f.players; $("bObj").value = f.obj;
  $("bN").querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", +x.dataset.n === f.n));
}
const sameFilters = (a, b) => ["age", "players", "obj", "n"].every(k => String(a[k]) === String(b[k]));
// True when the form no longer matches the plan on screen: the plan can't be swapped or printed until it is rebuilt.
const pending = () => built.length > 0 && !sameFilters(readForm(), B);
const filtersText = f => [f.age || "All ages", f.players ? f.players + " players" : "any number of players", f.obj || "any concept", f.n + " exercises"].join(" · ");
const saveBuild = () => store.set("build", { applied: B, names: built.map(e => e.name), form: readForm() });
const fits = (e, b, withObj) => {
  if (b.players) { const p = minPlayers(e.players); if (p === null || p > +b.players) return false; }
  if (b.age) { const r = ageRange(e.age), a = AGES.find(x => x[0] === b.age); if (!r || r[1] < a[1] || r[0] > a[2]) return false; }
  if (withObj && b.obj && !objectives(e).some(o => fold(o) === fold(b.obj))) return false;
  return true;
};
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Picks an exercise for a stage of the session (1 warm-up/technical … 5 game): first one that matches the concept,
// then, for the warm-up stages, any exercise that fits the age and players, then the closest stage available.
function choose(target, used, b) {
  const [main, rest] = [EX.filter(e => fits(e, b, true)), EX.filter(e => fits(e, b, false))].map(p => p.filter(e => !used.includes(e)));
  const exact = p => shuffle(p.filter(e => stage(e) === target))[0];
  const near = p => shuffle(p).sort((x, y) => Math.abs(stage(x) - target) - Math.abs(stage(y) - target))[0];
  return exact(main) || (target <= 2 && exact(rest)) || near(main) || near(rest) || null;
}
function build() {
  B = readForm();
  const used = [];
  for (const t of PLAN[B.n]) { const e = choose(t, used, B); if (e) used.push(e); }
  built = used.sort((a, b) => stage(a) - stage(b));
  showBuilt();
}
function showBuilt() {
  $("bBody").innerHTML = built.length ? built.map((e, j) => exHTML(e, j + 1, true)).join("")
    : `<p class="note">No exercises match these filters yet. Try another age group, more players or any concept.</p>`;
  clearSheet();
  refreshBuild();
}
// Note, buttons and saved state follow whether the plan on screen still matches the form.
function refreshBuild() {
  const stale = pending(), strict = built.filter(e => fits(e, B, true)).length;
  $("bBar").hidden = !built.length;
  $("bNote").innerHTML = !built.length ? "" : stale
    ? `<b>Filters changed.</b> The plan below is still for ${esc(filtersText(B))}. Press <b>Build my session</b> or <b>Generate again</b> to update it.`
    : `${built.length} exercises${esc(total(built))}.` + (B.obj && strict < built.length ? ` ${strict} of them work on <b>${esc(B.obj)}</b>; the others are a warm-up or a related exercise.` : "");
  $("bNote").classList.toggle("warn", stale);
  $("bBody").classList.toggle("stale", stale);
  $("bPrint").disabled = stale || !built.length;
  $("bBody").querySelectorAll("[data-swap]").forEach(b => { b.disabled = stale; });
  saveBuild();
}
// The plan the builder can print: only one that matches the filters on screen.
function buildPrint() {
  if (!built.length || pending()) return null;
  return { kicker: [B.age || "All ages", B.players && B.players + " players"].filter(Boolean).join(" · "),
    title: B.obj ? B.obj + " session" : "Training session", notes: "", ex: built,
    meta: [B.obj && `<span><b>Concept</b> ${esc(B.obj)}</span>`, `<span><b>Exercises</b> ${built.length}</span>`, total(built) && `<span><b>Total</b> ${esc(total(built).replace(" · about ", ""))}</span>`].filter(Boolean).join("") };
}
function initForm() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  $("bAge").innerHTML = opt("", "All ages") + AGES.map(a => opt(a[0], a[0])).join("");
  let p = opt("", "Any number"); for (let n = 4; n <= 24; n++) p += opt(n, n + " players"); $("bPlayers").innerHTML = p;
  const objs = [...new Set(EX.flatMap(objectives))].sort((a, b) => a.localeCompare(b));
  $("bObj").innerHTML = opt("", "Any concept") + objs.map(o => opt(o, o)).join("");
  $("bN").innerHTML = [2, 3, 4, 5].map(n => `<button type="button" role="radio" data-n="${n}" aria-checked="${n === +B.n}">${n}</button>`).join("");
  // Restore the last plan with the filters it was built with, and the form as the coach left it.
  built = (SAVED.names || []).map(byName).filter(Boolean);
  setForm(SAVED.form || B);
  showBuilt();
}
// Changing a filter only changes the form; the plan on screen is marked as out of date until it is rebuilt.
$("bN").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (!b) return; $("bN").querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", x === b)); refreshBuild(); });
$("bForm").addEventListener("change", refreshBuild);
$("bForm").addEventListener("submit", e => { e.preventDefault(); build(); $("bBar").scrollIntoView({ behavior: "smooth", block: "start" }); });
$("bAgain").addEventListener("click", build);   // reads the four current values, like the main button
$("bPrint").addEventListener("click", () => printSession());
$("bBody").addEventListener("click", e => {
  const b = e.target.closest("[data-swap]"); if (!b || pending()) return;
  const k = +b.dataset.swap, old = built[k], next = choose(stage(old), built, B);
  if (next) { built[k] = next; built.sort((a, b) => stage(a) - stage(b)); showBuilt(); }
});

/* ---------- Printable session plan: a clean page layout, one block per exercise that never splits ---------- */
// Splits a description into its explanation and its "Coaching Points:" list.
function splitDesc(d) {
  const m = String(d || "").split(/\n?\s*coaching points\s*:?\s*\n?/i);
  const text = (m[0] || "").trim(), pts = m.length > 1 ? m.slice(1).join("\n").split(/\n/).map(x => x.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean) : [];
  return { text, pts };
}
// Diagram large on the left, coaching points beside it, explanation across the full width underneath.
function bodyHTML(e) {
  const { text, pts } = splitDesc(e.desc);
  const side = pts.length ? `<div class="pside"><h3>Coaching points</h3><ul>${pts.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`
    : `<div class="pside">${text ? `<p>${esc(text)}</p>` : "<i>No description yet.</i>"}</div>`;
  return `<div class="pbody">${imgSrc(e) ? `<img src="${esc(imgSrc(e))}" alt="">` : ""}${side}</div>${pts.length && text ? `<p class="ptext">${esc(text)}</p>` : ""}`;
}
function printHTML(p) {
  const club = esc(C.club || "Firebirds SC");
  const facts = e => [["Players", e.players], ["Space", e.space], ["Time", e.dur], ["Equipment", e.equip]].filter(f => f[1])
    .map(([k, v]) => `<span><b>${k}</b> ${esc(v)}</span>`).join("");
  return `<header class="phead">
      <img src="logo.png" alt="" class="plogo" onerror="this.remove()">
      <div class="ptop"><span class="pclub">${club} · Session plan</span><span class="pkick">${esc(p.kicker)}</span></div>
    </header>
    <h1 class="ptitle">${esc(p.title)}</h1>
    <div class="pmeta">${p.meta}</div>
    ${p.notes ? `<p class="pnotes">${esc(p.notes)}</p>` : ""}
    <ol class="plist">${p.ex.map((e, j) => `<li class="pex">
      <div class="pexhead"><span class="pnum">${j + 1}</span><div><h2>${esc(e.name)}</h2><span class="pcat">${esc(e.cat)}${e.obj ? " · " + esc(e.obj) : ""}</span></div></div>
      ${facts(e) ? `<div class="pfacts">${facts(e)}</div>` : ""}
      ${bodyHTML(e)}
    </li>`).join("")}</ol>
    <footer class="pfoot">${club} · Coaching Platform</footer>`;
}
// What this view would print now, worked out from the route and the plan on screen (never kept between views).
function currentPrint() {
  if (isBuildRoute()) return { plan: buildPrint(), empty: pending() ? "The filters changed. Build the session again before printing it." : "Build a session first, then print it." };
  if (!$("weekView").hidden && SESS_READY) {
    const W = weekPlan(curAge(), $("weekPick").value);
    return { plan: W.s ? W.print : null, empty: `There is no session published for ${W.age} yet.` };
  }
  return { plan: null, empty: "There is no session to print on this page." };
}
function clearSheet() { $("printSheet").innerHTML = ""; }
// Fills the print sheet from the current view; if there is nothing to print, the sheet says so instead of printing an old plan.
function fillSheet() {
  const { plan, empty } = currentPrint();
  $("printSheet").innerHTML = plan ? printHTML(plan) : `<p class="pempty">${esc(empty)}</p>`;
  return plan;
}
function printSession() {
  const plan = fillSheet();
  if (!plan) return;
  const box = $("printSheet");
  const imgs = [...box.querySelectorAll("img")].filter(i => !i.complete);
  // Wait for the diagrams to load so none is missing from the PDF.
  Promise.race([Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 4000))]).then(() => window.print());
}

/* ---------- Routing: #week-<age index> or #build ---------- */
const curAge = () => { const m = location.hash.match(/^#week-(\d)/); return m ? Math.min(+m[1], AGES.length - 1) : 2; };
const isBuildRoute = () => location.hash === "#build";
let SESS_READY = false;
function route() {
  clearSheet();
  const isBuild = isBuildRoute();
  $("weekView").hidden = isBuild; $("buildView").hidden = !isBuild;
  $("crumbs").innerHTML = isBuild ? `<span>Sessions</span><b>›</b><strong>Build my session</strong>`
    : `<span>Sessions</span><b>›</b><span>This week's session</span><b>›</b><strong>${AGES[curAge()][0]}</strong>`;
  if (!isBuild) renderWeek(curAge(), 0);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
$("crumbs").innerHTML = `<span>Sessions</span>`;
Promise.all([loadEx(), loadSess()]).then(() => { SESS_READY = true; initForm(); route(); }).catch(() => {
  clearSheet();
  $("sEmpty").hidden = false; $("sEmpty").textContent = "Couldn't load the sessions. Check your connection and reload the page.";
});
}
