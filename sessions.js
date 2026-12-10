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
function renderWeek(ai, k) {
  const age = AGES[ai][0], list = weeksFor(age);
  $("weekTitle").textContent = `${age} · This week's session`;
  $("weekPick").innerHTML = list.map((s, j) => `<option value="${j}">${j === 0 ? "This week" : "Week " + esc(s.week || "")} · ${fmtDate(s.date)}</option>`).join("");
  $("weekPick").parentElement.hidden = $("weekPrint").hidden = !list.length;
  if (!list.length) { $("weekBody").innerHTML = `<p class="note">There is no session published for ${esc(age)} yet.</p>`; return; }
  k = Math.min(+k || 0, list.length - 1); $("weekPick").value = k;
  const s = list[k], ex = s.ex.map(n => byName(n) || { name: n, missing: true });
  const found = ex.filter(e => !e.missing);
  PRINT = { kicker: `${age} · Week ${s.week || ""} · ${fmtDate(s.date)}`, title: s.title || "Session", notes: s.notes, ex: found,
    meta: [s.obj && `<span><b>Objective</b> ${esc(s.obj)}</span>`, `<span><b>Exercises</b> ${found.length}</span>`, total(found) && `<span><b>Total</b> ${esc(total(found).replace(" · about ", ""))}</span>`].filter(Boolean).join("") };
  $("weekBody").innerHTML = `<div class="shead">
      <span class="modnum">${esc(age)} · Week ${esc(s.week || "")} · ${fmtDate(s.date)}</span>
      <h3 class="stitle">${esc(s.title || "Session")}</h3>
      <p class="smeta">${s.obj ? `<b>Objective:</b> ${esc(s.obj)}` : ""}${esc(total(ex.filter(e => !e.missing)))}</p>
      ${s.notes ? `<p class="snotes">${esc(s.notes)}</p>` : ""}
    </div>` + ex.map((e, j) => e.missing ? `<p class="note">Exercise ${j + 1}: "${esc(e.name)}" is not in the library. Check the name in the Sesiones tab.</p>` : exHTML(e, j + 1, false)).join("");
}
$("weekPick").addEventListener("change", () => renderWeek(curAge(), $("weekPick").value));
$("weekPrint").addEventListener("click", () => printSession());
// Also when the coach prints with the browser (Cmd/Ctrl+P) instead of the button.
window.addEventListener("beforeprint", () => { if (PRINT) $("printSheet").innerHTML = printHTML(PRINT); });

/* ---------- Build my session ---------- */
const PLAN = { 2: [3, 5], 3: [2, 3, 5], 4: [2, 3, 4, 5], 5: [1, 2, 3, 4, 5] };
let B = store.get("build") || { age: "", players: "", obj: "", n: 3 }, built = [];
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
  const used = [];
  for (const t of PLAN[B.n]) { const e = choose(t, used, B); if (e) used.push(e); }
  built = used.sort((a, b) => stage(a) - stage(b));
  showBuilt();
}
function showBuilt() {
  const strict = built.filter(e => fits(e, B, true)).length;
  $("bBar").hidden = !built.length;
  $("bNote").innerHTML = !built.length ? "" : `${built.length} exercises${esc(total(built))}.` +
    (B.obj && strict < built.length ? ` ${strict} of them work on <b>${esc(B.obj)}</b>; the others are a warm-up or a related exercise.` : "");
  $("bBody").innerHTML = built.length ? built.map((e, j) => exHTML(e, j + 1, true)).join("")
    : `<p class="note">No exercises match these filters yet. Try another age group, more players or any concept.</p>`;
  store.set("build", Object.assign({}, B, { names: built.map(e => e.name) }));
  PRINT = built.length ? { kicker: [B.age || "All ages", B.players && B.players + " players"].filter(Boolean).join(" · "),
    title: B.obj ? B.obj + " session" : "Training session", notes: "", ex: built,
    meta: [B.obj && `<span><b>Concept</b> ${esc(B.obj)}</span>`, `<span><b>Exercises</b> ${built.length}</span>`, total(built) && `<span><b>Total</b> ${esc(total(built).replace(" · about ", ""))}</span>`].filter(Boolean).join("") } : null;
}
function initForm() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  $("bAge").innerHTML = opt("", "All ages") + AGES.map(a => opt(a[0], a[0])).join("");
  let p = opt("", "Any number"); for (let n = 4; n <= 24; n++) p += opt(n, n + " players"); $("bPlayers").innerHTML = p;
  const objs = [...new Set(EX.flatMap(objectives))].sort((a, b) => a.localeCompare(b));
  $("bObj").innerHTML = opt("", "Any concept") + objs.map(o => opt(o, o)).join("");
  $("bN").innerHTML = [2, 3, 4, 5].map(n => `<button type="button" role="radio" data-n="${n}" aria-checked="${n === +B.n}">${n}</button>`).join("");
  $("bAge").value = B.age; $("bPlayers").value = B.players; $("bObj").value = B.obj;
  if (B.names) { built = B.names.map(byName).filter(Boolean); if (built.length) showBuilt(); }
}
$("bN").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (!b) return; B.n = +b.dataset.n; $("bN").querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", x === b)); });
$("bForm").addEventListener("submit", e => { e.preventDefault(); B.age = $("bAge").value; B.players = $("bPlayers").value; B.obj = $("bObj").value; build(); $("bBar").scrollIntoView({ behavior: "smooth", block: "start" }); });
$("bAgain").addEventListener("click", build);
$("bPrint").addEventListener("click", () => printSession());
$("bBody").addEventListener("click", e => {
  const b = e.target.closest("[data-swap]"); if (!b) return;
  const k = +b.dataset.swap, old = built[k], next = choose(stage(old), built, B);
  if (next) { built[k] = next; built.sort((a, b) => stage(a) - stage(b)); showBuilt(); }
});

/* ---------- Printable session plan: a clean page layout, one block per exercise that never splits ---------- */
let PRINT = null; // { kicker, title, meta, notes, ex }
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
function printSession() {
  if (!PRINT) return;
  const box = $("printSheet"); box.innerHTML = printHTML(PRINT);
  const imgs = [...box.querySelectorAll("img")].filter(i => !i.complete);
  // Wait for the diagrams to load so none is missing from the PDF.
  Promise.race([Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 4000))]).then(() => window.print());
}

/* ---------- Routing: #week-<age index> or #build ---------- */
const curAge = () => { const m = location.hash.match(/^#week-(\d)/); return m ? Math.min(+m[1], AGES.length - 1) : 2; };
function route() {
  const isBuild = location.hash === "#build";
  $("weekView").hidden = isBuild; $("buildView").hidden = !isBuild;
  $("crumbs").innerHTML = isBuild ? `<span>Sessions</span><b>›</b><strong>Build my session</strong>`
    : `<span>Sessions</span><b>›</b><span>This week's session</span><b>›</b><strong>${AGES[curAge()][0]}</strong>`;
  if (!isBuild) renderWeek(curAge(), 0);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
$("crumbs").innerHTML = `<span>Sessions</span>`;
Promise.all([loadEx(), loadSess()]).then(() => { initForm(); route(); }).catch(() => {
  $("sEmpty").hidden = false; $("sEmpty").textContent = "Couldn't load the sessions. Check your connection and reload the page.";
});
}
