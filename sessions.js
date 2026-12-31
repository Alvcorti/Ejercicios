// Sessions: the club's weekly session (from the "Sesiones" tab) and a session builder from the exercise library.
{
const C = window.CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const fold = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
if (C.club) { $("clubName").textContent = C.club; $("footClub").textContent = C.club; }
const AGES = window.FSCSheet.AGES;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("fsc-s-" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("fsc-s-" + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem("fsc-s-" + k); } catch (e) {} },
};

/* ---------- Exercise library ---------- */
const planner = window.FSCPlanner;
const minutes = s => { s = String(s); const m = s.match(/(\d+)\s*x\s*(\d+)/i); if (m) return m[1] * m[2]; const n = s.match(/\d+/); return n ? +n[0] : 0; };
// The original diagram (print and zoom); the page shows a small copy that fits the screen (sheet.js pic).
const imgSrc = e => window.FSCSheet.imgSrc(e);
// How wide a session diagram shows: one column up to 760 px, then next to the text (sessions.css .sx).
// Copies of 480 and 960 px only: on most screens that is the 960 px copy, the same one the PDF uses (no second download).
const SX_SIZES = "(max-width: 760px) calc(90vw - 88px), (max-width: 1290px) calc(47vw - 60px), 525px";
let EX = [];
// The library comes from the shared adapter (sheet.js): same columns, visibility and references as the other pages.
let LIB = null;
const loadEx = fresh => (fresh ? window.FSCSheet.refreshLibrary() : window.FSCSheet.library()).then(L => { LIB = L; EX = L.visible; window.FSCSheet.syncLine($("libSync"), L); return EX; });
// A published exercise from a name, image or ID; hidden or unknown references give nothing.
const byName = n => { const e = LIB && LIB.resolve(n); return e && e.visible ? e : undefined; };

/* ---------- One exercise inside a session ---------- */
function exHTML(e, n, swap, extra = "", swapOff = "") {
  const facts = [["Players", e.players], ["Space", e.space], [swap ? "Library duration" : "Duration", e.dur], ["Equipment", e.equip], ["Objective", e.obj]].filter(f => f[1]);
  // Only a real video is called a video; a web page is offered as a related page.
  const vid = window.FSCSheet.isVideo(e.vid) ? `<a class="vlink" href="${esc(e.vid.trim())}" target="_blank" rel="noopener">▶ Watch the video ↗</a>`
    : /^https?:\/\//i.test(e.vid) ? `<a class="vlink" href="${esc(e.vid.trim())}" target="_blank" rel="noopener">Related page ↗</a>` : "";
  return `<article class="sx">
    <div class="sxn">${n}</div>
    <div class="sxpic">${imgSrc(e) ? `<img ${window.FSCSheet.pic(e, SX_SIZES, [480, 960])} alt="${esc(e.name)}" loading="lazy" decoding="async" data-zoom role="button" tabindex="0" aria-label="Enlarge diagram for ${esc(e.name)}" title="Tap to enlarge">` : ""}</div>
    <div class="sxinfo">
      <span class="cat">${esc(e.cat)}</span>
      <h3>${esc(e.name)}</h3>
      ${facts.length ? `<dl class="sxfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      ${e.desc ? `<details class="sxdesc"><summary>Description &amp; coaching points</summary><p class="desc">${esc(e.desc)}</p></details>` : ""}
      ${vid}
      ${extra}
      ${swap ? (swapOff ? `<button type="button" class="btn ghost noprint sxswap" disabled title="${esc(swapOff)}">${esc(swapOff)}</button>`
        : `<button type="button" class="btn ghost noprint sxswap" data-swap="${n - 1}">↻ Swap exercise</button>`) : ""}
    </div></article>`;
}
const total = list => { const t = list.reduce((s, e) => s + minutes(e.dur), 0); return t ? ` · about ${t} min` : ""; };

/* ---------- This week's session ---------- */
// The club week runs Monday to Sunday in the club's time zone (Lombard, Illinois), whatever the coach's own clock says.
const CLUB_TZ = C.timeZone || "America/Chicago";
const DAY = 864e5;
const dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);              // calendar day, no time of day
const ymd = n => new Date(n * DAY).toISOString().slice(0, 10);
const mondayOf = n => n - ((new Date(n * DAY).getUTCDay() + 6) % 7);
function clubToday() {
  const now = window.FSC_NOW ? new Date(window.FSC_NOW) : new Date();          // FSC_NOW: a fixed "now" for tests only
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: CLUB_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number);
  return dayNum(y, m, d);
}
const fmtDay = (n, withYear = true) => new Date(n * DAY).toLocaleDateString("en-US", Object.assign({ month: "short", day: "numeric", timeZone: "UTC" }, withYear ? { year: "numeric" } : {}));
// "Dec 14–20, 2026", or "Nov 30–Dec 6, 2026" across two months.
const weekRange = mon => { const a = new Date(mon * DAY), z = new Date((mon + 6) * DAY);
  return a.getUTCMonth() === z.getUTCMonth() ? `${fmtDay(mon, false)}–${z.getUTCDate()}, ${z.getUTCFullYear()}` : `${fmtDay(mon, false)}–${fmtDay(mon + 6)}`; };
const parseKey = k => window.FSCSheet.parseDay(k);
// Only rows coaches may see (sheet.js sessionRow): Visible, not a draft or example in the optional Estado column (older
// rows without it count as published), not a template ("EXAMPLE ·" / "EJEMPLO ·" title), with a date and exercises.
// Anything else never reaches the week, the picker, a direct link or the PDF.
let SESS = [], SESS_ERR = null, weekRequest = null, weekReady = false;
const loadSess = () => window.FSCSheet.rows("Sesiones", { need: ["edad|age", "fecha|date|start", "ejercicio 1|exercise 1"] }).then(rows => {
  SESS_ERR = null;
  SESS = rows.map(window.FSCSheet.sessionRow).filter(s => s.state === "shown").map(s => Object.assign(s, { mon: mondayOf(s.day) }));
}).catch(err => { SESS = []; SESS_ERR = err || window.FSCSheet.fail("network"); });
// Start in parallel with the library on a weekly link, or on first visit from the builder.
function requestWeek() {
  if (weekRequest) return;
  weekReady = false;
  weekRequest = loadSess().then(() => {
    weekReady = true;
    if (SESS_READY && !isBuildRoute()) renderWeek(curAge(), curWeekKey());
  });
}
// Published sessions for an age up to the current club week, newest first (future weeks stay hidden).
function weeksFor(age) {
  const thisMon = mondayOf(clubToday());
  return SESS.filter(s => fold(s.age) === fold(age) && s.mon <= thisMon).sort((a, b) => b.day - a.day);
}
// The plan shown for an age and a chosen session (by its date), used both on screen and for printing.
function weekPlan(ai, key) {
  const age = AGES[ai][0], list = weeksFor(age), thisMon = mondayOf(clubToday());
  const current = list.find(s => s.mon === thisMon) || null;
  if (!list.length) return { age, list, s: null, current, thisMon };
  const linked = key ? list.find(x => ymd(x.day) === key) : null, s = linked || current || list[0];
  // A link to a session that isn't shown (hidden, a draft, an example or template, a future week): only its week is named.
  const linkGone = key && !linked && parseKey(key) != null ? `The session in this link (week of ${weekRange(mondayOf(parseKey(key)))}) isn't available.` : "";
  const ex = s.ex.map(n => byName(n) || { name: n, missing: true }), found = ex.filter(e => !e.missing), missing = ex.filter(e => e.missing);
  const isCurrent = s.mon === thisMon, label = isCurrent ? `This week · ${weekRange(s.mon)}` : `Week of ${weekRange(s.mon)}`;
  const warn = missing.length ? `Incomplete plan: ${missing.length} of ${ex.length} exercises aren't available in the library right now (${missing.map(e => e.name).join(", ")}).` : "";
  return { age, list, s, ex, found, missing, current, isCurrent, thisMon, label, warn, linkGone,
    print: { kicker: `${age} · ${s.week ? "Week " + s.week + " · " : ""}${weekRange(s.mon)}${missing.length ? " · INCOMPLETE" : ""}`, title: s.title || "Session",
      notes: [warn, s.notes].filter(Boolean).join("\n\n"), ex: ex.map((e, i) => ({ ...e, step: i + 1 })).filter(e => !e.missing),
      meta: [s.obj && `<span><b>Objective</b> ${esc(s.obj)}</span>`, `<span><b>Exercises</b> ${found.length}${missing.length ? ` of ${ex.length}` : ""}</span>`, total(found) && `<span><b>${missing.length || found.some(e => !minutes(e.dur)) ? "Known time" : "Total"}</b> ${esc(total(found).replace(" · about ", ""))}</span>`].filter(Boolean).join("") } };
}
function renderWeek(ai, key) {
  const age = AGES[ai][0];
  $("weekTitle").textContent = `${age} · This week's session`;
  if (!weekReady) {
    $("weekPick").parentElement.hidden = $("weekTools").hidden = $("weekPrint").hidden = true;
    $("weekBody").innerHTML = '<p class="note" role="status">Loading weekly sessions…</p>';
    return;
  }
  const W = weekPlan(ai, key), list = W.list;
  $("weekPick").innerHTML = list.map(s => `<option value="${ymd(s.day)}">${s.mon === W.thisMon ? "This week" : "Week " + esc(s.week || "")} · ${weekRange(s.mon)}</option>`).join("");
  $("weekPick").parentElement.hidden = $("weekTools").hidden = $("weekPrint").hidden = !list.length;
  // A network failure is not the same as "no session": say which one it is.
  if (SESS_ERR) { $("weekBody").innerHTML = `<div class="smiss"><h3>Couldn't load the weekly sessions</h3><p>${esc(window.FSCSheet.why(SESS_ERR).replace(/^./, c => c.toUpperCase()))}. Try again in a moment. This doesn't mean there is no session for ${esc(age)}.</p><div class="sfix"><button type="button" class="btn ghost" id="weekRetry">Try again</button></div></div>`; return; }
  if (!list.length) { $("weekBody").innerHTML = `<p class="note">There is no session published for ${esc(age)} yet.</p>`; return; }
  const s = W.s, ex = W.ex;
  $("weekPick").value = ymd(s.day);
  // The latest published session is not passed off as this week's.
  const head = (W.linkGone ? `<p class="note">${esc(W.linkGone)} Showing ${W.isCurrent ? "this week's session" : "the latest published session"} instead.</p>` : "")
    + (W.isCurrent ? "" : W.current ? `<p class="note">You are looking at an earlier week. <a href="#week-${ai}">Go to this week's session →</a></p>`
    : `<p class="note warn"><b>There is no session for this week (${weekRange(W.thisMon)}) yet.</b> Below is the latest published session, from the week of ${weekRange(s.mon)}.</p>`);
  $("weekBody").innerHTML = head + `<div class="shead">
      <span class="modnum">${esc(age)} · ${esc(W.isCurrent ? "This week" : W.current ? "Earlier week" : "Latest published")}${s.week ? " · Week " + esc(s.week) : ""} · ${weekRange(s.mon)}</span>
      <h3 class="stitle">${esc(s.title || "Session")}</h3>
      <p class="smeta">${s.obj ? `<b>Objective:</b> ${esc(s.obj)}` : ""}${esc(total(W.found))}</p>
      ${s.notes ? `<p class="snotes">${esc(s.notes)}</p>` : ""}
    </div>` + (W.warn ? `<p class="note warn"><b>${esc(W.warn)}</b> The rest of the plan is below; check with your director before running it.</p>` : "")
    + ex.map((e, j) => e.missing ? `<p class="note">Exercise ${j + 1}: "${esc(e.name)}" isn't available in the library right now.</p>` : exHTML(e, j + 1, false)).join("");
  window.FSCSheet.preparePrint(W.found);
}
$("weekPick").addEventListener("change", () => {
  clearSheet();
  try { history.replaceState(null, "", "#week-" + curAge() + "/" + $("weekPick").value); } catch (e) {}   // the link keeps the week
  renderWeek(curAge(), $("weekPick").value);
});
$("weekBody").addEventListener("click", e => {
  if (!e.target.closest("#weekRetry")) return;
  weekRequest = null;
  requestWeek();
  renderWeek(curAge(), curWeekKey());
});
$("weekPrint").addEventListener("click", () => printSession($("weekPrint")));
// The browser's own print (Cmd/Ctrl+P) uses the same source as the buttons: whatever this view shows now.
window.addEventListener("beforeprint", beforePrint);
for (const id of ["weekFormat", "bFormat"]) $(id).addEventListener("change", clearSheet);
window.addEventListener("afterprint", () => clearSheet());

/* ---------- Build my session ---------- */
const TIMING_NOTE = "Suggested timings are flexible. Coaches are encouraged to adapt each activity through progressions, constraints and variations according to their players’ needs.";
const targets = [45, 60, 75, 90, 105, 120];
const validGap = n => Number.isInteger(n) && n >= 0 && n <= 5 ? n : 2;
const SAVED = store.get("build") || {};
const asFilters = f => ({ age: String((f && f.age) || ""), players: String((f && f.players) || ""), obj: String((f && f.obj) || ""), n: [2, 3, 4, 5].includes(+(f && f.n)) ? +f.n : 3 });
// Each draft slot keeps the chosen drill, source, role and minutes.
let B = asFilters(SAVED.applied || SAVED), built = [], MISS = null, TARGET = String(SAVED.target || "");
// Exercises taken out of the plan because the library no longer publishes them (shown until the next build).
let REMOVED = [], gap = validGap(SAVED.gap);
const duration = x => x.minutes ?? minutes(x.e.dur);
function retime(items = built) {
  const values = planner.distribute(items.map(x => minutes(x.e.dur)), +TARGET, gap);
  items.forEach((x, i) => { x.minutes = values[i] || null; });
}
function gameNote() {
  const last = built[built.length - 1];
  if (!last || (last.role === "T" && fitsObj(last.e, B))) return "";
  const cues = {
    "1v1": "Encourage players to recognize when to take on a defender, change pace or pass to a teammate.",
    "breaking lines": "Watch for passes that take an opposing line out of the game.",
    "build-up": "Watch how players support the goalkeeper against pressure.",
    "defending": "Watch how defenders adjust their distance and protect the goal.",
    "dribbling": "Look for changes of direction and carries into open space.",
    "finishing": "Watch how players create space to shoot before a defender closes them down.",
    "passing & receiving": "Watch for scanning before receiving and a first touch that sets up the next pass.",
    "possession": "Look for passing options around the player receiving under pressure.",
    "pressing": "Watch who starts the press and how teammates support it.",
    "progression": "Watch when players choose to carry forward or pass ahead.",
    "transition": "Focus on the first decision after winning or losing the ball."
  };
  const key = fold(B.obj);
  const cue = Object.hasOwn(cues, key) ? cues[key] : "Look for the decisions the players practised today.";
  return "Recommended finish · Real Game — Finish with a free game. " + cue + " Adjust the exercise times to leave room for the game.";
}
// The only place that reads the four values of the form.
function readForm() {
  const on = $("bN").querySelector('[aria-checked="true"]');
  return asFilters({ age: $("bAge").value, players: $("bPlayers").value, obj: $("bObj").value, n: on ? on.dataset.n : B.n });
}
function selectCount(n) {
  $("bN").querySelectorAll("button").forEach(x => {
    const active = +x.dataset.n === n;
    x.setAttribute("aria-checked", active);
    x.tabIndex = active ? 0 : -1;
  });
}
function setForm(f) {
  f = asFilters(f);
  $("bAge").value = f.age; $("bPlayers").value = f.players; $("bObj").value = f.obj;
  selectCount(f.n);
}
const sameFilters = (a, b) => ["age", "players", "obj", "n"].every(k => String(a[k]) === String(b[k]));
// True when the form no longer matches the plan on screen: the plan can't be swapped or printed until it is rebuilt.
const pending = () => (built.length > 0 || !!MISS) && !sameFilters(readForm(), B);
const filtersText = f => [f.age || "All ages", f.players ? f.players + " players" : "any number of players", f.obj || "any concept", f.n + " exercises"].join(" · ");
// Local to this browser. Retain only filter values and drill IDs from
// up to three recent choices per setup, with a bound across all setups.
const recent = Array.isArray(SAVED.recent) ? SAVED.recent.filter(x => x?.filters && Array.isArray(x.ids)).slice(0, 12) : [];
function remember(items) {
  if (!items.length) return;
  recent.unshift({ filters: B, ids: items.map(x => x.e.id) });
  if (recent.length > 12) recent.pop();
}
function repetitionCosts(filters = B) {
  const costs = new Map();
  recent.filter(x => sameFilters(x.filters, filters)).slice(0, 3).forEach(({ ids }, i) => {
    for (const id of ids) costs.set(id, (costs.get(id) || 0) + [12, 7, 4][i]);
  });
  return costs;
}
const draftState = (applied, items, form) => ({ recent, applied, items: items.map(x => ({ id: x.e.id, name: x.e.name, kind: x.kind, role: x.role, minutes: x.minutes })), gap, form, target: TARGET });
let lastDraft = JSON.stringify(store.get("build"));
function saveBuild() {
  const draft = draftState(B, built, readForm());
  if (store.set("build", draft)) lastDraft = JSON.stringify(draft);
}

const { fitsPlayers, fitsAge, fitsObj, matching } = window.FSCSheet.filters;
const fitsGroup = (e, b) => fitsPlayers(e, b) && fitsAge(e, b);
// Give one reminder for the plan. The coach decides how to adapt each exercise.
function playerNote() {
  const ranges = built.map(x => x.e.playerRange);
  if (!B.players) {
    const known = ranges.filter(Boolean);
    return Math.max(...known.map(r => r[0])) > Math.min(...known.map(r => r[1]))
      ? "These exercises use different numbers of players. Adapt them to your group size." : "";
  }
  const ids = ranges.flatMap((r, i) => r && +B.players > r[1] ? [i + 1] : []);
  if (!ids.length) return "";
  const which = ids.length === 1 ? "exercise " + ids[0]
    : "exercises " + ids.slice(0, -1).join(", ") + " and " + ids[ids.length - 1];
  return `Adapt ${which} to include all ${B.players} players.`;
}

const poolFor = (kind, filters) => EX.filter(matching(filters, kind));
// Show Swap as soon as one alternative qualifies. Score all the options
// only when the coach actually requests a replacement.
function swapCandidate(x) {
  const matches = matching(B, x.kind);
  return e => matches(e) && planner.allows(e, x.role) && !built.some(y => y.e.id === e.id);
}

/* ---------- Fixed exercise from Post-Game or the library ----------
   Match behaviour, rule and question stay on the device. No match notes in a pin or URL. */
const initialPin = store.get("pin");
let PIN = initialPin;
const pinEx = () => PIN && byName(PIN.id);          // only if the library still publishes it
// Can the block go into a session with these filters? If not, why, and what the coach can do instead.
function pinCheck(b, pin = PIN) {
  if (!pin) return null;
  const e = byName(pin.id), fixes = [];
  if (!e) return { ok: false, why: `"${pin.name}" isn't published in the library right now.`, fixes: [{ label: "Remove the block", remove: true }] };
  const probs = [];
  if (b.age && !fitsAge(e, b)) { probs.push(`it is for ${e.age}, not ${b.age}`); if (pin.age && pin.age !== b.age) fixes.push({ label: `Use ${pin.age}`, set: { age: pin.age } }); }
  if (b.players && !fitsPlayers(e, b)) { const need = (e.playerRange || [0])[0]; probs.push(`it needs at least ${need} players and you have ${b.players}`); fixes.push({ label: `Use ${need} players`, set: { players: String(need) } }); }
  if (b.n === 2 && planner.profile(e).roles === "A") {
    probs.push("it is an activation and a two-exercise plan assumes you have your own");
    fixes.push({ label: "Use 3 exercises", set: { n: 3 } });
  }
  if (b.obj && !fitsObj(e, b) && (pin.source === "library" || planner.profile(e).roles === "T")) {
    probs.push(pin.source === "library" ? "it does not cover this concept" : "its only role is transfer for a different concept");
    fixes.push({ label: "Use any concept", set: { obj: "" } });
  }
  (pin.alts || []).forEach((a, i) => { const x = byName(a.id); if (x && x.id !== e.id && fitsGroup(x, b)) fixes.push({ label: `Use ${x.name} instead`, alt: i }); });
  fixes.push({ label: "Remove the block", remove: true });
  return { ok: !probs.length, e, why: probs.length ? `${e.name} can't go in this session: ${probs.join(" and ")}.` : "", fixes };
}
function renderPin() {
  const box = $("bPin"); if (!box) return;
  if (!PIN) { box.innerHTML = ""; return; }
  const c = pinCheck(B), inPlan = built.some(x => x.kind === "pinned");
  box.innerHTML = `<div class="spin${c.ok ? "" : " bad"}">
    <p class="spink">${fromLibrary() ? "From Exercise Library" : `From your match observation · ${esc(PIN.principle || "")}${PIN.watch ? ", Watch " + esc(PIN.watch) : ""}`}${PIN.age ? " · " + esc(PIN.age) : ""}</p>
    <h3>${esc(PIN.name)}</h3>
    ${PIN.behaviour ? `<p class="spinb">${esc(PIN.behaviour)}</p>` : ""}
    ${!c.ok ? `<p class="spinw"><b>${esc(c.why)}</b> Choose an alternative:</p><div class="sfix">${c.fixes.map((f, i) => `<button type="button" class="btn ghost" data-pinfix="${i}">${esc(f.label)}</button>`).join("")}</div>`
      : `<p class="spinok">${inPlan ? "It is fixed in your plan below; Generate again keeps it." : "Build the session to add it."}</p>`}
    <div class="sfix"><a class="btn ghost" href="${esc(fromLibrary() ? libraryLink(PIN.id) : matchLink(PIN))}">← Back to ${fromLibrary() ? "exercise" : "the match"}</a>
      ${c.ok ? `<button type="button" class="btn ghost" data-pinfix="remove">Remove from this session</button>` : ""}</div>
    <p class="mohint">${fromLibrary() ? "Removing the exercise only changes this session." : "Removing the block doesn't touch your match notes."}</p></div>`;
}
function removePin() {
  PIN = null; store.del("pin");
  built = built.filter(x => x.kind !== "pinned");
  showBuilt();
}

// A Post-Game suggestion is separate from the active block and draft. Opening
// this screen, changing options or failing validation must not replace either.
let offer = store.get("offer");
if (!offer && PIN?.fresh) { offer = PIN; PIN = null; } // legacy hand-off
const matchLink = pin => "match-observation.html#post/" + encodeURIComponent(pin.card || "")
  + "?age=" + encodeURIComponent(pin.age || "") + (pin.ref ? "&ref=" + encodeURIComponent(pin.ref) : "");
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;

// Library links stage a proposal in this page only. Never store a pending
// selection as a pin or let it replace a Post-Game suggestion on arrival.
const request = new URLSearchParams(location.search);
let libraryId = location.hash === "#build" && request.get("exercise");
let proposal = null;
const libraryLink = id => "library.html?resume=1#" + encodeURIComponent(id);
const fromLibrary = () => PIN?.source === "library";
function openLibrary(refresh = false) {
  const drill = byName(libraryId);
  $("bLibrary").hidden = false;
  $("buildIntro").hidden = $("bEditor").hidden = true;
  $("libBack").href = libraryLink(libraryId);
  $("libTitle").textContent = drill ? drill.name : "Exercise unavailable";
  $("libFacts").textContent = drill ? [drill.age, drill.players && drill.players + " players",
    [...planner.profile(drill).roles].filter(r => planner.allows(drill, r)).map(r => planner.labels[r]).join(" or ")].filter(Boolean).join(" · ") : "";
  const replacing = built.length || PIN || REMOVED.length;
  $("libStart").textContent = replacing ? "Replace my session" : "Build my session";
  $("libSummary").textContent = (replacing
    ? "This replaces your saved plan (" + filtersText(B) + ") and any fixed exercise only when you confirm."
    : "Generate again will keep this exercise in your plan.")
    + (offer ? " Your Post-Game suggestion will stay available next time you open the builder." : "");
  if (!refresh) {
    $("libAge").innerHTML = $("bAge").innerHTML;
    $("libPlayers").innerHTML = $("bPlayers").innerHTML;
    $("libCount").innerHTML = [2,3,4,5].map(n => option(n, n)).join("");
    $("libCount").value = "3";
    const age = request.get("age"), players = request.get("players");
    $("libAge").value = AGES.some(a => a[0] === age) ? age : "";
    $("libPlayers").value = /^(?:[2-9]|[12]\d|30)$/.test(players) ? players : "";
  }
  const concepts = drill?.objs || [], focus = refresh ? $("libConcept").value : request.get("obj");
  $("libConcept").innerHTML = (concepts.length === 1 ? "" : option("", concepts.length ? "Choose a concept" : "Any concept"))
    + concepts.map(o => option(o, o)).join("");
  $("libConcept").value = concepts.length === 1 ? concepts[0] : concepts.find(o => fold(o) === fold(focus)) || "";
  $("libConcept").disabled = concepts.length < 2;
  previewLibrary();
}
function previewLibrary() {
  proposal = null;
  $("libPreview").innerHTML = $("libError").textContent = "";
  $("libStart").disabled = true;
  const drill = byName(libraryId);
  const fail = msg => { $("libError").textContent = msg; };
  if (!drill) return fail("This exercise is no longer published. Choose another exercise from the library.");
  const filters = { age: $("libAge").value, players: $("libPlayers").value, n: +$("libCount").value, obj: $("libConcept").value };
  if (drill.objs.length && (!filters.obj || !fitsObj(drill, filters)))
    return fail("Choose which concept to train with this exercise.");
  const pin = { source: "library", id: drill.id, name: drill.name, age: filters.age };
  const check = pinCheck(filters, pin);
  if (!check.ok) return fail(check.why + " Adjust the setup to keep this exercise.");
  const next = selectPlan(filters, pin);
  if (!next.some(x => x.kind === "pinned")) return fail("Try a different exercise count to fit this exercise.");
  proposal = { filters, pin, next };
  $("libPreview").innerHTML = `<b>${next.length} of ${filters.n} exercises</b><ol>`
    + next.map(x => `<li>${planner.labels[x.role]} · ${esc(x.e.name)}${x.kind === "pinned" ? " <strong>(fixed)</strong>" : ""}</li>`).join("")
    + "</ol>" + (filters.n === 2 ? "Use your own activation." : next[0].role !== "A" ? "Add your own activation." : "");
  $("libStart").disabled = false;
}
function closeLibrary() {
  libraryId = proposal = null;
  $("bLibrary").hidden = true;
  $("buildIntro").hidden = $("bEditor").hidden = false;
  try { history.replaceState(null, "", location.pathname + "#build"); } catch {}
  clearSheet();
  $("bAge").focus?.();
}
$("libSetup").addEventListener("change", previewLibrary);
$("libCancel").addEventListener("click", () => {
  closeLibrary();
  if (offer) openChoice();
});
$("libStart").addEventListener("click", () => {
  if (!proposal) return;
  const fail = msg => { $("libError").textContent = msg; };
  if (JSON.stringify(store.get("build") || {}) !== JSON.stringify(SAVED) ||
      JSON.stringify(store.get("pin")) !== JSON.stringify(initialPin))
    return fail("Your plan changed in another tab. Reload before replacing it.");
  const { filters, pin, next } = proposal;
  commitPlan(filters, pin, next, true, fail);
});

const sameAge = () => !B.age || B.age === offer.age;
const offeredDrills = () => [offer, ...(offer.alts || [])];
const offered = () => offeredDrills()[+$("choiceDrill").value] || offer;
const offerAge = () => AGES.findIndex(a => a[0] === offer.age);
const clubWeek = () => weekReady && !SESS_ERR && offerAge() >= 0 ? weekPlan(offerAge(), "").current : null;

function weeklyChoices() {
  const prior = $("choiceWeek").value, club = clubWeek();
  const saved = built.length && sameAge();
  const objectives = [...new Set(EX.flatMap(e => e.objs))].sort();
  const values = [["", "Choose a weekly objective"]];
  if (saved) values.push(["draft", "My session · " + (B.obj || "Any concept")]);
  if (club) values.push(["club", "Club · " + (club.obj || club.title || "This week")]);
  for (const obj of objectives) values.push(["new:" + obj, "New · " + obj]);
  $("choiceWeek").innerHTML = values.map(([v, label]) => option(v, label)).join("");
  $("choiceWeek").value = prior && values.some(([v]) => v === prior) ? prior : saved ? "draft" : club ? "club" : "";
  choiceDetail(false);
}
function matchChoices() {
  const e = byName(offered().id), options = e?.objs || [];
  $("choiceFocus").innerHTML = (options.length === 1 ? "" : option("", options.length ? "Choose a focus" : "No concept available"))
    + options.map(o => option(o, o)).join("");
  $("choiceFocus").value = options.length === 1 ? options[0] : "";
  $("choiceFocus").disabled = options.length < 2;
}
function choiceDetail(clear = true) {
  if (clear) $("choiceError").textContent = "";
  const source = $("choiceWeek").value, club = clubWeek();
  const names = source === "draft" ? built.map(x => x.e.name) : source === "club" && club ? club.ex : [];
  $("choiceDetail").textContent = names.length
    ? "Combine keeps these exercises and includes the match drill once. " + names.join(" · ")
    : "For a new plan, Combine includes the match drill in your exercise count. The other exercises follow the weekly objective.";
  const drill = byName(offered().id);
  if (names.length && drill) {
    const list = source === "draft" ? built.slice() : names.map(name => ({ e: byName(name) }));
    if (list.every(x => x.e)) {
      if (!list.some(x => x.e.id === drill.id)) list.push({ e: drill });
      const timing = timeInfo(list);
      if (!timing.unknown.length) $("choiceDetail").textContent +=
        " · " + timing.tot + " min including breaks" + (timing.target ? " (target " + timing.target + " min)" : "") + ". You can adjust the times.";
    }
  }
  if (SESS_ERR) $("choiceDetail").textContent += " Could not load the club schedule. You can still select a weekly objective.";
  if (!weekReady) $("choiceDetail").textContent += " Checking the club schedule…";
  $("choiceKeep").textContent = names.length ? "Keep weekly session" : "Weekly objective only";
}
function openChoice() {
  $("buildIntro").hidden = $("bEditor").hidden = true;
  $("bChoice").hidden = false;
  $("choiceFrom").textContent = [offer.age, offer.principle, "Watch " + offer.watch].join(" · ");
  $("choiceSummary").textContent = [offer.behaviour, built.length
    ? "Your saved plan (" + filtersText(B) + ") stays unchanged until you choose a new plan."
    : "Choose how to use this observation in your next session."].filter(Boolean).join(" ");
  $("choiceBack").href = matchLink(offer);
  $("choiceDrill").innerHTML = offeredDrills().map((d, i) => option(i, byName(d.id)?.name || d.name + " (unavailable)")).join("");
  $("choiceDrill").value = "0";
  $("choiceDrill").disabled = offeredDrills().length === 1;
  $("choicePlayers").innerHTML = $("bPlayers").innerHTML;
  $("choicePlayers").value = sameAge() ? B.players : "";
  $("choiceCount").innerHTML = [2,3,4,5].map(n => option(n, n)).join("");
  $("choiceCount").value = String(sameAge() ? B.n : 3);
  matchChoices();
  weeklyChoices();
  requestWeek();
  weekRequest.then(() => { if (offer) weeklyChoices(); });
}
function closeChoice() {
  if (store.get("offer")?.added === offer.added) store.del("offer");
  if (store.get("pin")?.fresh) store.del("pin");
  offer = null;
  $("bChoice").hidden = true;
  $("buildIntro").hidden = $("bEditor").hidden = false;
  clearSheet();
  $("bAge").focus?.();
}

// Preserve all existing exercises, their order, custom times and rotations.
// Prefer a middle role so a different concept cannot take over the finish.
function combineWeek(items, e, filters) {
  const same = items.find(x => x.e.id === e.id);
  if (same) {
    if (same.role === "T" && !fitsObj(e, filters)) return false;
    same.kind = "pinned";
    return true;
  }
  const role = ["D", "P", "A", "T"].find(r => planner.allows(e, r) &&
    (r !== "A" || filters.n > 2 && !items.some(x => x.role === "A")) &&
    (r !== "T" || fitsObj(e, filters) && !items.some(x => x.role === "T")));
  if (!role) return false;
  const index = items.findIndex(x => "ADPT".indexOf(x.role) > "ADPT".indexOf(role));
  items.splice(index < 0 ? items.length : index, 0, { e, role, kind: "pinned", minutes: minutes(e.dur) || null });
  return true;
}
function chooseSession(mode) {
  if (!offer) return;
  const fail = msg => { $("choiceError").textContent = msg + " Your saved session has not changed."; };
  const source = $("choiceWeek").value, club = clubWeek();
  const weekly = mode !== "match", useDraft = weekly && source === "draft", useClub = weekly && source === "club";
  if (weekly && !source) return fail("Choose a weekly session or objective first.");
  if (useClub && !club) return fail("This week's club session is unavailable.");
  if (mode === "keep" && (useDraft || useClub)) {
    const ageIndex = offerAge();
    closeChoice();
    if (useClub) location.hash = "#week-" + ageIndex + "/" + ymd(club.day);
    return;
  }
  if (JSON.stringify(store.get("build") || {}) !== JSON.stringify(SAVED) ||
      (store.get("offer")?.added !== offer.added && !offer.fresh))
    return fail("Your plan or match suggestion changed in another tab. Reload this page before choosing.");
  const selected = offered(), drill = byName(selected.id);
  const filters = { age: offer.age, players: $("choicePlayers").value, n: +$("choiceCount").value,
    obj: !weekly ? $("choiceFocus").value : useDraft ? B.obj : useClub ? club.obj : source.slice(4) };
  if (offerAge() < 0) return fail("Check the age group in Post-Game.");
  if (useDraft) {
    if (B.obj && !EX.some(e => e.objs.includes(B.obj))) return fail("The saved objective is no longer available.");
    filters.n = B.n;
  }
  if (useClub) {
    filters.n = Math.max(2, club.ex.length);
    // Published objectives can be free text. Never create an invalid filter.
    filters.obj = EX.flatMap(e => e.objs).find(o => fold(o) === fold(club.obj)) || "";
  }
  const pin = mode === "keep" ? null : { ...offer, ...selected, fresh: false,
    alts: offeredDrills().filter(d => d.id !== selected.id).map(({ id, name, level, rule, ask }) => ({ id, name, level, rule, ask })) };
  if (pin) {
    if (!drill) return fail("This drill is no longer published. Choose another suggestion.");
    if (!weekly && (!filters.obj || !fitsObj(drill, filters))) return fail("Choose a match focus for this drill.");
    const check = pinCheck(filters, pin);
    if (!check.ok) return fail(check.why + " Adjust the setup or choose another suggestion.");
  }
  let next;
  if (useDraft || useClub) {
    if (useDraft && (REMOVED.length || built.some(x => mismatch(x) || (x.kind === "pinned" && x.e.id !== drill.id))))
      return fail("The draft has an incompatible exercise or another fixed block. Review it before combining.");
    next = useDraft ? built.map(x => ({ ...x })) : club.ex.map(name => ({ e: byName(name), kind: "general" }));
    if (!next.length || next.some(x => !x.e || !fitsGroup(x.e, filters)))
      return fail("A weekly exercise is unavailable or does not fit this age or group size.");
    if (useClub) {
      next.forEach(x => { x.kind = fitsObj(x.e, filters) ? "match" : "general"; });
      planner.restoreRoles(next, filters.n, e => fitsObj(e, filters));
    }
    if (!combineWeek(next, drill, filters)) return fail("This drill cannot fit the weekly progression. Choose another suggestion.");
  } else {
    next = selectPlan(filters, pin);
    if (!next.length || (pin && !next.some(x => x.kind === "pinned")) ||
        (mode === "mix" && !next.some(x => x.kind === "match")))
      return fail("There is no compatible plan for this setup. Try a different group size, count or drill.");
  }
  commitPlan(filters, pin, next, !useDraft && !useClub, fail);
}
// A failed draft write must also leave the previous fixed block in place.
function writePlan(pin, draft) {
  const priorPin = store.get("pin");
  try {
    const json = JSON.stringify(draft);
    if (pin) localStorage.setItem("fsc-s-pin", JSON.stringify(pin));
    else localStorage.removeItem("fsc-s-pin");
    localStorage.setItem("fsc-s-build", json);
    lastDraft = json;
    return true;
  } catch {
    if (priorPin) store.set("pin", priorPin); else store.del("pin");
    return false;
  }
}
function commitPlan(filters, pin, next, adjustTimes, fail) {
  // Commit only after the incoming exercise and the whole candidate plan pass.
  const priorRecent = recent.slice();
  remember(built);
  if (adjustTimes) retime(next);
  if (!writePlan(pin, draftState(filters, next, filters))) {
    recent.splice(0, recent.length, ...priorRecent);
    return fail("This browser could not save the plan. Check device storage and try again.");
  }
  const previous = currentPlan();
  B = filters; built = next; PIN = pin; MISS = null; REMOVED = [];
  if (libraryId) {
    offer = null; // Keep any pending Post-Game suggestion in storage.
    closeLibrary();
  } else closeChoice();
  setForm(B);
  showBuilt();
  rememberDraft(previous);
}
$("choiceDrill").addEventListener("change", () => { matchChoices(); choiceDetail(); });
$("choiceWeek").addEventListener("change", choiceDetail);
$("choiceMix").addEventListener("click", () => chooseSession("mix"));
$("choiceMatch").addEventListener("click", () => chooseSession("match"));
$("choiceKeep").addEventListener("click", () => chooseSession("keep"));
$("choiceCancel").addEventListener("click", closeChoice);

function selectPlan(filters, pin, recentCosts = new Map()) {
  const kind = filters.obj ? "match" : "any", pc = pinCheck(filters, pin);
  const pool = poolFor(kind, filters).map(e => ({ e, kind }));
  if (pc && pc.ok) {
    pool.unshift({ e: pc.e, kind: "pinned", fixed: true, offTopic: !fitsObj(pc.e, filters) });
  }
  return planner.select(pool, filters, recentCosts);
}
function build(previous = currentPlan()) {
  const filters = readForm();
  if (fromLibrary()) {
    const check = pinCheck(filters);
    if (!check.ok) {
      $("bBar").hidden = false;
      $("bNote").textContent = check.why + " Adjust the filters or remove the fixed exercise first.";
      $("bNote").classList.toggle("warn", true);
      return;
    }
  }
  const recentBefore = recent.slice();
  remember(built);
  const next = selectPlan(filters, PIN, repetitionCosts(filters));
  if (fromLibrary() && !next.some(x => x.kind === "pinned")) {
    recent.splice(0, recent.length, ...recentBefore);
    $("bBar").hidden = false;
    $("bNote").textContent = "The fixed exercise no longer fits. Adjust the filters or remove it first.";
    return;
  }
  B = filters; MISS = null; REMOVED = [];
  built = next;
  if (!built.length) MISS = diagnose(B);
  retime();
  showBuilt();
  rememberDraft(previous);
}
// General exercises still require the coach's explicit choice. Preserve existing roles.
function withGeneral() {
  const fixed = built.map(x => ({ ...x, fixed: true, offTopic: !fitsObj(x.e, B) }));
  const other = poolFor("general", B).filter(e => !built.some(x => x.e.id === e.id))
    .map(e => ({ e, kind: "general", offTopic: true }));
  return planner.select([...fixed, ...other], B, repetitionCosts());
}
function addGeneral() {
  const next = withGeneral();
  if (next.length <= built.length) return;
  built = next;
  retime();
  showBuilt();
}
// Why nothing (or not enough) matches, and the changes that would help. Counts come from the library itself.
function diagnose(b) {
  const conc = b.obj ? EX.filter(e => fitsObj(e, b)) : EX.slice(), name = b.obj || "these filters";
  const byAge = conc.filter(e => fitsAge(e, b)), byPl = conc.filter(e => fitsPlayers(e, b));
  const need = byAge.map(e => (e.playerRange || [0])[0]).filter(n => n > 0 && n <= 24).sort((x, y) => x - y);
  const lines = [], fixes = [];
  if (b.obj) lines.push(`The library has ${conc.length} visible exercise${conc.length === 1 ? "" : "s"} for <b>${esc(b.obj)}</b>.`);
  if (b.age) lines.push(`${byAge.length} of them fit <b>${esc(b.age)}</b>${byAge.length && b.players ? ` and they need at least ${need[0]} players` : ""}.`);
  if (b.players) lines.push(`${byPl.length} of them work with <b>${esc(b.players)} players</b>${b.age ? " for any age" : ""}.`);
  if (b.players && need.length && need[0] > +b.players) fixes.push({ label: `Use ${need[0]} players`, set: { players: String(need[0]) } });
  if (b.age && byPl.length) fixes.push({ label: "Any age group", set: { age: "" } });
  if (b.obj) fixes.push({ label: "Any concept", set: { obj: "" } });
  return { title: b.obj ? `No ${b.obj} exercise fits ${[b.age, b.players && b.players + " players"].filter(Boolean).join(" with ")}.` : "No exercise fits these filters.", lines, fixes, name };
}
// Time: work (exercise durations) and breaks between exercises, against the coach's target length.
function timeInfo(list) {
  const work = list.reduce((s, x) => s + duration(x), 0), unknown = list.filter(x => !duration(x)).map(x => x.e.name);
  const breaks = Math.max(list.length - 1, 0) * gap, tot = work + breaks, target = +TARGET || 0;
  const diff = target ? target - tot : null;
  return { work, breaks, tot, target, diff, unknown,
    text: `Work ${work} min · breaks ${breaks} min (${gap} min between exercises) · total ${tot} min` +
      (target ? ` · target ${target} min: ${diff === 0 ? "on target" : diff > 0 ? `${diff} min left` : `${-diff} min over`}` : "") +
      (unknown.length ? ` · no duration for ${unknown.join(", ")}` : "") };
}
// A published drill can keep its ID while its requirements change. Keep the
// coach's plan visible, but apply the same checks as a new build before printing.
function mismatch(x, filters = B, libraryPin = fromLibrary()) {
  if (!fitsPlayers(x.e, filters)) return "player count";
  if (!fitsAge(x.e, filters)) return "age group";
  // A general exercise or a Post-Game block can intentionally be off topic.
  if ((x.kind === "match" || (x.kind === "pinned" && libraryPin)) && !fitsObj(x.e, filters)) return "concept";
  if (x.role && !planner.allows(x.e, x.role)) return "session role";
  return "";
}
// The print button and the browser's own print command must agree.
function printBlocker() {
  if (pending()) return "The filters changed. Build the session again before printing it.";
  if (!built.length) return "Build a session first, then print it.";
  for (const x of built) {
    const reason = mismatch(x);
    if (reason) return `${x.e.name} no longer matches the selected ${reason}. Generate the session again before printing.`;
  }
  return "";
}
// One count for the summary, the warnings and the PDF: how many exercises of the plan work on the concept. Each one is
// checked against the concept whatever its origin (chosen for it, general, or the block fixed from a match); kind only
// says where a block comes from and what the coach can do with it.
function conceptCount(list, b) {
  const off = x => !!b.obj && !fitsObj(x.e, b), on = list.filter(x => !off(x)).length;
  return { on, general: list.filter(x => x.kind === "general" && off(x)).length, pinnedOff: list.filter(x => x.kind === "pinned" && off(x)).length };
}
const tagFor = x => x.kind === "pinned" ? fromLibrary() ? "Fixed from Exercise Library" : `From your match · ${PIN ? PIN.principle + ", Watch " + PIN.watch : "observation"}${B.obj && !fitsObj(x.e, B) ? ` · not ${B.obj}` : ""}`
  : B.obj ? (fitsObj(x.e, B) ? `Works on ${B.obj}` : `General exercise · not ${B.obj}`) : "";
function itemExtra(x, j) {
  const reason = mismatch(x), tag = reason ? `Check ${reason} · library updated` : tagFor(x);
  const role = planner.labels[x.role] || "Saved exercise";
  const timing = `<label class="sxtime"><span>${esc(role)} · Minutes</span><input type="number" min="1" step="1" inputmode="numeric" data-minutes="${j}" aria-label="Minutes for ${esc(x.e.name)}" value="${duration(x) || ""}"></label>`;
  return timing + (tag ? `<p class="${reason ? "note warn" : "sxtag " + x.kind}">${esc(tag)}</p>` : "") +
    (x.kind === "pinned" && PIN && !fromLibrary() ? `<dl class="sxpin">${PIN.rule ? `<div><dt>Rule for this behaviour</dt><dd>${esc(PIN.rule)}</dd></div>` : ""}${PIN.ask ? `<div><dt>Ask the players</dt><dd>“${esc(PIN.ask)}”</dd></div>` : ""}</dl>` : "");
}
function showBuilt() {
  renderPin();
  if (MISS && !built.length) {
    $("bBody").innerHTML = `<div class="smiss"><h3>${esc(MISS.title)}</h3>${MISS.lines.map(l => `<p>${l}</p>`).join("")}
      <p>We don't build a ${esc(B.obj || "")} session with exercises that don't work on it. Choose what to change:</p>
      <div class="sfix">${MISS.fixes.map((f, i) => `<button type="button" class="btn ghost" data-fix="${i}">${esc(f.label)}</button>`).join("")}</div></div>`;
  } else {
    $("bBody").innerHTML = (built.length ? built.map((x, j) => {
      const alt = x.kind !== "pinned" && EX.some(swapCandidate(x));
      return exHTML(x.e, j + 1, true, itemExtra(x, j), x.kind === "pinned" ? (fromLibrary() ? "Fixed from Exercise Library" : "Fixed from your match") : alt ? "" : "No alternative for this role");
    }).join("") : `<p class="note">No exercises match these filters yet. Try another age group, more players or any concept.</p>`)
      + (MISS ? `<div class="smiss"><h3>${esc(MISS.title)}</h3>${MISS.lines.map(l => `<p>${l}</p>`).join("")}<div class="sfix">${MISS.fixes.map((f, i) => `<button type="button" class="btn ghost" data-fix="${i}">${esc(f.label)}</button>`).join("")}</div></div>` : "");
  }
  if (built.length) {
    const finish = gameNote();
    const guidance = (finish ? `<p class="sfinish">${esc(finish)}</p>` : "") +
      `<p class="note">${TIMING_NOTE}</p>`;
    $("bBody").insertAdjacentHTML("beforeend", guidance);
  }
  clearSheet();
  refreshBuild();
  if (!$("buildView").hidden && !libraryId && !offer) prepareBuilderPrint();
}
function prepareBuilderPrint() { window.FSCSheet.preparePrint(built.map(x => x.e)); }
// Note, buttons and saved state follow whether the plan on screen still matches the form and is complete.
function refreshBuild() {
  if (preparing) clearSheet();
  copies?.close();
  const stale = pending(), blocker = printBlocker(), cc = conceptCount(built, B);
  const short = !MISS && built.length > 0 && built.length < B.n;
  $("bBar").hidden = !built.length && !MISS && !REMOVED.length;
  let note = "";
  if (stale) note = `<b>Filters changed.</b> The plan below is still for ${esc(filtersText(B))}. Press <b>Build my session</b> or <b>Generate again</b> to update it.`;
  else if (built.length) {
    note = `${built.length} exercise${built.length === 1 ? "" : "s"}` + (B.obj ? `: ${cc.on} work${cc.on === 1 ? "s" : ""} on <b>${esc(B.obj)}</b>${cc.general ? `, ${cc.general} general (not ${esc(B.obj)})` : ""}${cc.pinnedOff ? `, ${cc.pinnedOff} from ${fromLibrary() ? "Exercise Library" : "your match"} (not ${esc(B.obj)})` : ""}` : "") + `.<br>${esc(timeInfo(built).text)}.`;
    if (built.length > B.n) note += `<br>Includes an extra match exercise. Generate again will build a new plan with ${B.n} exercises in total.`;
    if (B.n === 2) note += "<br>Use your own activation before these exercises.";
    if (built.some(x => !x.role)) note += "<br>Some saved exercises do not fit the session progression. Keep your plan or generate again to update it.";
    if (short) {
      note += `<br><b>Your plan has ${built.length} of ${B.n} exercises.</b>`;
      if (B.n > 2 && built[0].role !== "A") note += " Add your own activation or change the filters.";
      const extra = B.obj && !REMOVED.length ? withGeneral().length - built.length : 0;
      if (extra > 0) note += ` <button type="button" class="linkbtn" id="bFill">Add ${extra} general exercise${extra === 1 ? "" : "s"} (not ${esc(B.obj)})</button>.`;
      else note += " Generate again or adjust the filters.";
    }
    const reminder = !blocker && playerNote();
    if (reminder) note += `<br><b>${esc(reminder)}</b>`;
    if (blocker) note += `<br><b>${esc(blocker)}</b>`;
  }
  if (REMOVED.length) note += (note ? "<br>" : "") + `<b>Taken out of your plan:</b> ${REMOVED.map(esc).join(", ")}. ${REMOVED.length === 1 ? "It is" : "They are"} no longer published in the library. Press <b>Generate again</b> to fill the gap.`;
  $("bNote").innerHTML = note;
  $("bNote").classList.toggle("warn", stale || (!!built.length && !!blocker));
  $("bBody").classList.toggle("stale", stale);
  $("bPrint").disabled = !!blocker;
  $("bSave").disabled = !!blocker;
  $("bBody").querySelectorAll("[data-swap],[data-fix],[data-minutes]").forEach(b => { b.disabled = stale; });
  if ($("bPin")) $("bPin").querySelectorAll("[data-pinfix]").forEach(b => { b.disabled = stale && !fromLibrary(); });
  $("bReset").disabled = stale || !built.length;
  if (!offer && !libraryId) saveBuild();
}
// The plan the builder can print: only one that matches the filters on screen and is ready to run.
function buildPrint() {
  const T = timeInfo(built), cc = conceptCount(built, B);
  return { kicker: [B.age || "All ages", B.players && B.players + " players"].filter(Boolean).join(" · "),
    title: B.obj ? B.obj + " session" : "Training session", notes: [playerNote(), TIMING_NOTE].filter(Boolean).join(" "), finish: gameNote(),
    gap, shortNotes: [playerNote(), B.n === 2 && "Use your own activation before these exercises."].filter(Boolean).join(" "),
    ex: built.map(x => Object.assign({}, x.e, { work: duration(x), dur: duration(x) ? duration(x) + " min" : x.e.dur,
      ptag: [planner.labels[x.role], tagFor(x)].filter(Boolean).join(" · "),
      prule: x.kind === "pinned" && PIN ? PIN.rule : "", pask: x.kind === "pinned" && PIN ? PIN.ask : "", pbeh: x.kind === "pinned" && PIN ? PIN.behaviour : "" })),
    meta: [B.obj && `<span><b>Concept</b> ${esc(B.obj)} (${cc.on} of ${built.length} exercises)</span>`, `<span><b>Work</b> ${T.work} min</span>`,
      `<span><b>Breaks</b> ${T.breaks} min${T.breaks ? " (" + gap + " min each)" : ""}</span>`,
      T.unknown.length ? `<span><b>Time not set</b> ${esc(T.unknown.join(", "))}</span>` : `<span><b>Total</b> ${T.tot} min</span>`,
      T.target && `<span><b>Target</b> ${T.target} min${T.unknown.length ? "" : " (" + (T.diff === 0 ? "on target" : T.diff > 0 ? T.diff + " min left" : -T.diff + " min over") + ")"}</span>`].filter(Boolean).join("") };
}
// Concepts offered in the form: the objectives of the published exercises.
function fillObj() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`, cur = $("bObj").value;
  const objs = [...new Set(EX.flatMap(e => e.objs))].sort((a, b) => a.localeCompare(b));
  $("bObj").innerHTML = opt("", "Any concept") + objs.map(o => opt(o, o)).join("");
  $("bObj").value = objs.includes(cur) ? cur : "";
}
// Store the plan the coach sees, without the recent-draw history, match
// notes, exercise descriptions or media. Resolve IDs against today's library.
function copyPin(pin) {
  if (!pin) return null;
  const drill = ({ id, name, level, rule, ask }) => ({ id, name, level, rule, ask });
  const { source, card, age, principle, watch, behaviour, ref } = pin;
  return { ...drill(pin), source, card, age, principle, watch, behaviour, ref,
    alts: Array.isArray(pin.alts) ? pin.alts.filter(Boolean).map(drill) : [] };
}
function snapshot() {
  return offer || libraryId || printBlocker() ? null : currentPlan();
}
// When a build replaces a draft the controls may already show the NEXT
// setup. Capture the applied filters and effective timings of the old plan.
function currentPlan() {
  if (!built.length) return null;
  const { applied, items, target, gap } = draftState(B, built, B);
  items.forEach((it, i) => { it.minutes = duration(built[i]) || null; });
  const fixed = items.find(it => it.kind === "pinned");
  return { applied, items, target, gap, pin: fixed ? copyPin(PIN) : null };
}
// Only whole-plan replacements enter history. Swaps, timing edits, page
// loads and library refreshes continue to update just the working draft.
function rememberDraft(previous) {
  if (previous && JSON.stringify(previous) !== JSON.stringify(currentPlan())) copies?.remember(previous);
}
function review(plan) {
  const { applied, items, target, gap, pin } = plan;
  if (!applied || typeof applied.age !== "string" || typeof applied.players !== "string" ||
      !sameFilters(asFilters(applied), applied) ||
      (applied.age && !AGES.some(a => a[0] === applied.age)) ||
      (applied.players && !/^([2-9]|[12]\d|30)$/.test(applied.players)) ||
      typeof applied.obj !== "string" || !Number.isInteger(applied.n) ||
      typeof target !== "string" || (target && !targets.includes(+target)) || validGap(gap) !== gap ||
      !Array.isArray(items) || !items.length || items.length > 6) return null;
  const next = [], lines = [], ids = new Set();
  let fixed = null;
  for (const it of items) {
    if (!it || typeof it.id !== "string" || !it.id || typeof it.name !== "string" ||
        !["pinned","general","match","any"].includes(it.kind) ||
        (it.role != null && !Object.hasOwn(planner.labels, it.role)) ||
        (it.minutes !== null && (!Number.isSafeInteger(it.minutes) || it.minutes <= 0))) return null;
    // Named copies always have stable IDs. An alias with the same text
    // on a different drill is not a reason to silently substitute it.
    const candidate = byName(it.id);
    const e = candidate?.id === it.id ? candidate : null;
    const isPin = it.kind === "pinned";
    if (isPin && (!pin || pin.id !== it.id || fixed)) return null;
    const reason = !e ? "unavailable" : ids.has(e.id) ? "duplicate" :
      mismatch({ ...it, e }, applied, pin?.source === "library");
    if (!reason) {
      ids.add(e.id);
      next.push({ e, role: it.role, kind: it.kind, minutes: it.minutes });
      if (isPin) fixed = { ...copyPin(pin), id: e.id, name: e.name };
    }
    const detail = reason ? " — skipped (" + reason + ")" : isPin ? " · fixed" : "";
    lines.push("<li>" + esc(e?.name || it.name) + (it.minutes ? " · " + it.minutes + " min" : "") + detail + "</li>");
  }
  const missing = items.length - next.length;
  const replacing = !!(built.length || PIN || REMOVED.length);
  let html = "<p>" + esc(filtersText({ ...applied, n: items.length })) + " · " + gap + " min breaks" +
    (target ? " · " + target + " min target" : "") + "</p><ol>" + lines.join("") + "</ol>";
  if (applied.obj && !EX.some(e => e.objs.includes(applied.obj))) {
    html += "<strong>This concept is no longer available.</strong>";
    next.length = 0;
  } else if (missing) {
    html += "<strong>" + (next.length ? "Only " + next.length + " of " + items.length + " exercises can be opened." :
      "None of these exercises are available for this group.") + " The saved copy stays intact.</strong>";
  }
  if (next.length && replacing) html += "<strong>Opening this copy replaces your current draft. Use Save session first to keep a named copy.</strong>";
  return { html, skipped: missing, label: replacing ? "Replace draft" : "Open copy", applied, items: next, pin: fixed, target, gap };
}
function restore(plan) {
  if (offer || libraryId) return "Finish the current selection first.";
  const draft = { ...draftState(plan.applied, plan.items, plan.applied), target: plan.target, gap: plan.gap };
  if (JSON.stringify(store.get("build")) !== lastDraft || JSON.stringify(store.get("pin")) !== JSON.stringify(PIN))
    return "Your draft changed in another tab. Reload before opening this copy.";
  if (!writePlan(plan.pin, draft)) return "Could not open this copy. Check browser storage and try again.";
  const previous = currentPlan();
  B = plan.applied; built = plan.items; PIN = plan.pin; TARGET = plan.target; gap = plan.gap;
  MISS = null; REMOVED = [];
  fillPlayers();
  setForm(B);
  $("bTarget").value = TARGET;
  $("bGap").value = String(gap);
  showBuilt();
  rememberDraft(previous);
  return "";
}
const copies = window.FSCSavedSessions?.({ snapshot, review, restore, esc });
if (!copies) {
  // A missing optional script must not disable the builder or weekly view.
  $("bSave").hidden = $("savedToggle").hidden = true;
  $("savedStatus").textContent = "Saved sessions unavailable. Reload to try again.";
}

function fillPlayers() {
  // Keep the wider library range for a hand-off and its saved draft.
  const wide = libraryId || fromLibrary() || [B.players, SAVED.form?.players].some(p => p && (+p < 4 || +p > 24));
  let p = option("", "Any number");
  for (let n = wide ? 2 : 4; n <= (wide ? 30 : 24); n++) p += option(n, n + " players");
  $("bPlayers").innerHTML = p;
}
function initForm() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  $("bAge").innerHTML = opt("", "All ages") + AGES.map(a => opt(a[0], a[0])).join("");
  fillPlayers();
  fillObj();
  $("bN").innerHTML = [2, 3, 4, 5].map(n => `<button type="button" role="radio" data-n="${n}" aria-checked="${n === +B.n}">${n}</button>`).join("");
  $("bTarget").innerHTML = opt("", "No target") + targets.map(m => opt(m, m + " min")).join("");
  $("bTarget").value = TARGET;
  $("bGap").value = String(gap);
  // Restore the last plan with the filters it was built with, and the form as the coach left it.
  // Older saved plans only kept names: work out whether each one works on the concept.
  const items = SAVED.items || (SAVED.names || []).map(name => ({ name }));
  // A saved exercise the library no longer publishes is not kept: it leaves the plan and the coach is told.
  REMOVED = items.filter(it => !byName(it.id || it.name)).map(it => it.name || it.id).filter(Boolean);
  built = items.map(it => {
    const e = byName(it.id || it.name);
    if (!e) return null;
    const role = Object.hasOwn(planner.labels, it.role) ? it.role : null;
    const savedMinutes = Number.isSafeInteger(it.minutes) && it.minutes > 0 ? it.minutes : null;
    return { e, role, minutes: savedMinutes, kind: it.kind || (B.obj ? (fitsObj(e, B) ? "match" : "general") : "any") };
  }).filter(x => x && (x.kind !== "pinned" || (PIN && pinEx() === x.e)));
  planner.restoreRoles(built, B.n, e => fitsObj(e, B));
  setForm(SAVED.form || B);
  if (libraryId) openLibrary();
  else if (offer) openChoice();
  showBuilt();
}
// Changing a filter only changes the form; the plan on screen is marked as out of date until it is rebuilt.
$("bN").addEventListener("click", e => { const b = e.target.closest("[data-n]"); if (!b) return; selectCount(+b.dataset.n); refreshBuild(); });
$("bForm").addEventListener("change", e => {
  if (e.target.id === "bTarget" || e.target.id === "bGap") {
    TARGET = $("bTarget").value;
    gap = validGap(+$("bGap").value);
    retime(); showBuilt(); return;
  }
  refreshBuild();
});
$("bForm").addEventListener("submit", e => { e.preventDefault(); build(); $("bBar").scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); });
$("bReset").addEventListener("click", () => { if (!pending()) { retime(); showBuilt(); } });
$("bAgain").addEventListener("click", () => build());   // reads the four current values, like the main button
$("bPrint").addEventListener("click", () => printSession($("bPrint")));
$("bNote").addEventListener("click", e => { if (e.target.closest("#bFill") && !pending()) addGeneral(); });
$("bBody").addEventListener("change", e => {
  if (pending()) return;
  const input = e.target.closest("[data-minutes]");
  if (input) {
    const x = built[+input.dataset.minutes], value = +input.value;
    if (Number.isSafeInteger(value) && value > 0) x.minutes = value;
    input.value = duration(x) || "";
    clearSheet(); refreshBuild(); return;
  }
});
$("bPin") && $("bPin").addEventListener("click", e => {
  const b = e.target.closest("[data-pinfix]"); if (!b || (pending() && !fromLibrary())) return;
  if (b.dataset.pinfix === "remove") return removePin();
  const f = pinCheck(B).fixes[+b.dataset.pinfix]; if (!f) return;
  if (f.remove) return removePin();
  if (f.set) { setForm(Object.assign(readForm(), f.set)); build(); return; }
  // Another drill written for the same behaviour, with its own rule and question.
  const previous = currentPlan();
  const a = PIN.alts[f.alt]; PIN = Object.assign({}, PIN, { id: a.id, name: a.name, level: a.level, rule: a.rule, ask: a.ask, alts: PIN.alts.filter((_, i) => i !== f.alt).concat([{ id: PIN.id, name: PIN.name, level: PIN.level, rule: PIN.rule, ask: PIN.ask }]) });
  store.set("pin", PIN); build(previous);
});
$("bBody").addEventListener("click", e => {
  const f = e.target.closest("[data-fix]");
  if (f && MISS && !pending()) { setForm(Object.assign(readForm(), MISS.fixes[+f.dataset.fix].set)); build(); return; }
  const b = e.target.closest("[data-swap]"); if (!b || pending()) return;
  const k = +b.dataset.swap, old = built[k]; if (old.kind === "pinned") return;
  const choices = EX.filter(swapCandidate(old));
  const next = planner.replacement(choices, built, k, B, repetitionCosts());
  if (next) {
    remember([old]);
    built[k] = { e: next, kind: old.kind, role: old.role, minutes: duration(old) || null };
    showBuilt();
    $("bBody").querySelector(`[data-swap="${k}"]`)?.focus();
  }
});

/* ---------- Printable session plan: a clean page layout, one block per exercise that never splits ---------- */
// Splits a description into its explanation and its "Coaching Points:" list.
function splitDesc(d) {
  const m = String(d || "").split(/\n?\s*coaching points\s*:?\s*\n?/i);
  const text = (m[0] || "").trim(), pts = m.length > 1 ? m.slice(1).join("\n").split(/\n/).map(x => x.replace(/^\s*[-•*·]\s*/, "").trim()).filter(Boolean) : [];
  return { text, pts };
}
// The field sheet keeps setup, timings, diagrams and match cues. The full
// plan also includes the complete description and coaching points.
function diagram(e) {
  if (!imgSrc(e)) return "";
  return `<img class="pdiagram" src="${esc(window.FSCSheet.printSrc(e))}" alt="Diagram unavailable">`;
}
function bodyHTML(e) {
  const { text, pts } = splitDesc(e.desc);
  const side = pts.length ? `<div class="pside"><h3>Coaching points</h3><ul>${pts.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`
    : `<div class="pside">${text ? `<p>${esc(text)}</p>` : "<i>No description yet.</i>"}</div>`;
  return `<div class="pbody">${diagram(e)}${side}</div>${pts.length && text ? `<p class="ptext">${esc(text)}</p>` : ""}`;
}
function printHTML(p, compact) {
  const club = esc(C.club || "Firebirds SC");
  const facts = e => [["Players", e.players], ["Space", e.space], ["Time", e.dur || "Not set"], ["Equipment", e.equip]].filter(f => f[1])
    .map(([k, v]) => `<span><b>${k}</b> ${esc(v)}</span>`).join("");
  // Elapsed time includes breaks. A missing duration makes subsequent
  // start times unknown. Weekly plans specify durations but no break policy.
  let start = 0;
  const blocks = p.ex.map((e, j) => {
    const timed = p.gap != null && start != null && e.work > 0;
    const end = timed ? start + e.work : null;
    const clock = timed ? `<span class="pclock">${start}–${end} min</span>` : "";
    start = timed ? end + p.gap : null;
    const cues = [["Behaviour", e.pbeh], ["Rule", e.prule], ["Ask the players", e.pask]]
      .filter(([, v]) => v).map(([key, value]) => `<p class="porg"><b>${key}</b> ${esc(value)}</p>`).join("");
    return `<li class="pex">${compact ? diagram(e) : ""}
      <div class="pdetails">
        <div class="pexhead"><span class="pnum">${e.step || j + 1}</span><div><h2>${esc(e.name)}</h2>
          ${!compact ? `<span class="pcat">${esc(e.cat)}${e.obj ? " · " + esc(e.obj) : ""}</span>` : ""}
          ${e.ptag ? `<span class="ptag">${esc(e.ptag)}</span>` : ""}</div>${clock}</div>
        <div class="pfacts">${facts(e)}</div>${cues}
      </div>${compact ? "" : bodyHTML(e)}
    </li>`;
  }).join("");
  const notes = compact ? p.shortNotes ?? p.notes : p.notes;
  return `<header class="phead">
      <img src="${esc(window.FSCSheet.printLogo())}" alt="" class="plogo" onerror="this.remove()">
      <div class="ptop"><span class="pclub">${club} · ${compact ? "Field summary" : "Session plan"}</span><span class="pkick">${esc(p.kicker)}</span></div>
    </header>
    <h1 class="ptitle">${esc(p.title)}</h1>
    <div class="pmeta">${p.meta}</div>
    ${notes ? `<p class="pnotes">${esc(notes)}</p>` : ""}
    <ol class="plist${compact ? " pcompact" : ""}">${blocks}</ol>
    ${p.finish ? `<p class="pnotes">${esc(p.finish)}</p>` : ""}
    <footer class="pfoot">${club} · Coaching Platform</footer>`;
}
// What this view would print now, worked out from the route and the plan on screen (never kept between views).
function currentPrint() {
  if (!SESS_READY) return { plan: null, empty: "The exercise library is not ready." };
  if (isBuildRoute()) {
    const empty = offer || libraryId ? "Choose a session or cancel before printing." : printBlocker();
    return { plan: empty ? null : buildPrint(), empty };
  }
  if (!$("weekView").hidden) {
    if (!weekReady || SESS_ERR) return { plan: null, empty: weekReady ? "Couldn't load the weekly sessions." : "Loading weekly sessions…" };
    const W = weekPlan(curAge(), curWeekKey());
    return { plan: W.s ? W.print : null, empty: `There is no session published for ${W.age} yet.` };
  }
  return { plan: null, empty: "There is no session to print on this page." };
}
// A print request belongs to one view, plan and format. A later edit or
// navigation cancels the pending dialog, including when a diagram is slow.
const pageTitle = document.title;
let preparing = null;
function stopPreparing() {
  if (!preparing) return;
  const { btn, label, cancel } = preparing;
  preparing = null;
  cancel();
  btn.textContent = label;
  btn.disabled = btn.id === "bPrint" && !!printBlocker();
}
function clearSheet() {
  stopPreparing();
  document.title = pageTitle;
  $("printSheet").innerHTML = "";
}
function fillSheet() {
  const { plan, empty } = currentPrint();
  const compact = $(isBuildRoute() ? "bFormat" : "weekFormat").value === "field";
  $("printSheet").innerHTML = plan ? printHTML(plan, compact) : `<p class="pempty">${esc(empty)}</p>`;
  if (!plan) return null;
  const title = [C.club || "Firebirds SC", plan.kicker, plan.title, compact ? "Field summary" : "Session plan"];
  return title.join(" - ").replace(/[\\/:*?"<>|]/g, "-");
}
function beforePrint() {
  // Keep loaded images when the browser fires beforeprint after our button.
  if (preparing?.printing) return;
  stopPreparing();
  document.title = fillSheet() || pageTitle;
}
function printSession(btn) {
  if (preparing) return;
  const title = fillSheet();
  if (!title) return;
  const waiting = [...$("printSheet").querySelectorAll("img")].filter(i => !i.complete);
  let timeout;
  const job = preparing = { btn, label: btn.textContent, cancel() {
    clearTimeout(timeout);
    waiting.forEach(i => { i.onload = i.onerror = null; });
  }};
  function print() {
    if (preparing !== job || job.printing) return;
    job.printing = true;
    job.cancel();
    btn.textContent = job.label;
    btn.disabled = false;
    document.title = title;
    try { window.print(); }
    finally {
      // Safari can return before the dialog closes. Keep its print DOM
      // available through afterprint, but never leave the tab renamed.
      if (preparing === job) stopPreparing();
      document.title = pageTitle;
    }
  }
  if (!waiting.length) return print();
  btn.disabled = true;
  btn.textContent = "Preparing the PDF…";
  let left = waiting.length;
  for (const image of waiting) image.onload = image.onerror = () => { if (--left === 0) print(); };
  timeout = setTimeout(print, 10000);
}
/* ---------- Routing: #week-<age index> or #build ---------- */
// #week-<age index>[/<session date>]; #week alone opens the age group the coach used last.
const curAge = () => { const m = location.hash.match(/^#week-(\d)/); const r = +(store.get("age") ?? 2); return m ? Math.min(+m[1], AGES.length - 1) : Math.min(Math.max(r, 0), AGES.length - 1); };
const curWeekKey = () => (location.hash.match(/^#week-\d\/(\d{4}-\d{2}-\d{2})/) || [])[1] || "";
const isBuildRoute = () => location.hash === "#build";
let SESS_READY = false;
function route() {
  clearSheet();
  const isBuild = isBuildRoute();
  if (!isBuild) requestWeek();
  if (!SESS_READY) return;
  if (isBuild && $("buildView").hidden && !offer && !libraryId) prepareBuilderPrint();
  $("weekView").hidden = isBuild; $("buildView").hidden = !isBuild;
  $("crumbs").innerHTML = isBuild ? `<span>Sessions</span><b>›</b><strong>Build my session</strong>`
    : `<span>Sessions</span><b>›</b><span>This week's session</span><b>›</b><strong>${AGES[curAge()][0]}</strong>`;
  if (!isBuild && !/^#week-\d/.test(location.hash)) { try { history.replaceState(null, "", "#week-" + curAge()); } catch (e) {} }
  if (!isBuild) { store.set("age", curAge()); renderWeek(curAge(), curWeekKey()); }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
$("crumbs").innerHTML = `<span>Sessions</span>`;
function start(fresh) {
  $("sEmpty").hidden = true;
  if (!isBuildRoute()) requestWeek();
  loadEx(fresh).then(() => { SESS_READY = true; initForm(); route(); }).catch(err => {
    clearSheet();
    $("sEmpty").hidden = false;
    $("sEmpty").innerHTML = `Couldn't load the exercise library: ${esc(window.FSCSheet.why(err))}. <button type="button" class="btn ghost" id="sRetry">Try again</button>`;
  });
}
$("sEmpty").addEventListener("click", e => { if (e.target.closest("#sRetry")) { $("sEmpty").textContent = "Loading…"; start(true); } });
// After Refresh: the newest library. An exercise it no longer publishes leaves the plan on screen, and the coach is told.
window.addEventListener("fsc:library", ev => {
  if (!SESS_READY) return;
  LIB = ev.detail; EX = LIB.visible;
  const gone = [];
  built = built.map(x => { const e = byName(x.e.id); if (!e) gone.push(x.e.name); return e ? Object.assign(x, { e }) : null; }).filter(Boolean);
  REMOVED = REMOVED.concat(gone.filter(n => !REMOVED.includes(n)));
  fillObj();
  if (libraryId) openLibrary(true);
  else if (offer) { matchChoices(); weeklyChoices(); }
  showBuilt();
  if (!isBuildRoute()) renderWeek(curAge(), curWeekKey());
});
start(false);
}
