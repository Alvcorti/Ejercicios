// Content check: incidents between the Match Observation drill options, the sessions and the exercise library.
// Reads the live sheet (falls back to the bundled cards and options only if their tabs can't be read). Writes nothing.
{
const $ = id => document.getElementById(id), S = window.FSCSheet;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const col = (r, ...n) => { const k = Object.keys(r).find(h => n.some(x => S.fold(h) === x || S.fold(h).startsWith(x))); return k ? String(r[k]).trim() : ""; };
const table = (head, rows) => rows.length ? `<table class="cct"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="ccok">None.</p>`;
// A tab of the sheet, checked by one of its columns (an unknown tab name makes Google return the first tab instead).
const tab = (name, fallback, mustHave) => S.rows(name).then(rows => { if (mustHave && !(rows.length && mustHave in rows[0])) throw new Error("no tab"); return { rows, live: true }; })
  .catch(() => ({ rows: fallback, live: false }));
// English (sheet) or Spanish (club control file) headers.
const normOpt = r => ({ card: col(r, "card_id", "id tarjeta"), watch: col(r, "watch").replace(/\D/g, ""), level: col(r, "level", "nivel"),
  url: col(r, "drill_url", "url ejercicio", "url"), rule: col(r, "rule"), ask: col(r, "ask"), row: col(r, "fila csv original") });
function exerciseReport({ count, issues }, title, file) {
  if (!count) return '<p class="ccbad">No exercises to check.</p>';
  return `<section class="ccsec"><h3>${esc(title)} · ${count} checked · ${issues.length} to review</h3>
    <p class="ccnote">Includes hidden exercises. ${file ? "Row numbers include the header and blank rows." : "Record numbers include the header but skip empty rows."} Checks filenames and references, not image availability.</p>
    ${table([file ? "Row" : "Record", "Exercise", "Visible", "Review"], issues)}</section>`;
}
$("exerciseFile").addEventListener("change", async event => {
  const input = event.target, file = input.files[0], output = $("exerciseResult");
  output.textContent = file ? "Checking…" : "";
  if (!file) return;
  try {
    const text = await file.text();
    if (input.files[0] !== file) return;
    const audit = window.FSCExerciseCheck;
    output.innerHTML = exerciseReport(audit.check(audit.csv(text)), file.name, true);
  } catch (error) {
    if (input.files[0] === file) output.textContent = "Could not check this CSV. " + error.message;
  }
});
let STATE = null;

// Always the sheet as it is now (not the copy kept on this device for coaches).
Promise.all([S.library({ fresh: true }), tab("Match Observation Drills", window.MATCH_OBS_DRILLS || [], "card_id"), tab("Match Observation", window.MATCH_OBS || [], "watch_1"), tab("Sesiones", [])]).then(([L, D, C, SE]) => {
  const opts = D.rows.map(normOpt).filter(o => o.card && o.url);
  const cards = C.rows.map(r => ({ id: col(r, "id"), principle: col(r, "principle"), age: col(r, "age_group"), w1: col(r, "watch_1"), w2: col(r, "watch_2") })).filter(c => c.id);
  const dest = [...new Set(opts.map(o => S.refKey(o.url)))];
  const recOf = u => L.resolve(u);
  const hiddenDest = dest.filter(k => { const r = recOf(k); return r && !r.visible; }), missingDest = dest.filter(k => !recOf(k));
  const bad = opts.filter(o => { const r = recOf(o.url); return !r || !r.visible; });
  const beh = cards.flatMap(c => ["1", "2"].map(w => ({ c, w, list: opts.filter(o => o.card === c.id && o.watch === w) })));
  const empty = beh.filter(b => b.list.length && !b.list.some(o => { const r = recOf(o.url); return r && r.visible; }));
  const noOpts = beh.filter(b => !b.list.length);
  const orphan = opts.filter(o => !cards.some(c => c.id === o.card));
  // Age: the drill's age range must cover every age group of the card.
  const ageOk = (cardAge, rec) => !rec || !rec.ageRange || String(cardAge).split(/[,;]/).map(a => S.ageRange(a.trim())).filter(Boolean).every(a => !(rec.ageRange[1] < a[0] || rec.ageRange[0] > a[1]));
  const ageBad = opts.map(o => ({ o, c: cards.find(c => c.id === o.card), r: recOf(o.url) })).filter(x => x.c && x.r && !ageOk(x.c.age, x.r));
  const noSimpler = beh.filter(b => b.list.length && !b.list.some(o => S.fold(o.level) === "simpler" && (recOf(o.url) || {}).visible));
  // Sessions: every row of the Sesiones tab, read like the Sessions page does (sheet.js sessionRow), and whether coaches see it.
  // An unknown tab name makes Google return the first tab: without a start-date column it isn't the Sesiones tab.
  const seOk = SE.live && (!SE.rows.length || Object.keys(SE.rows[0]).some(h => /^(fecha|date|start)/.test(S.fold(h))));
  const sessRows = seOk ? SE.rows.map((r, i) => Object.assign(S.sessionRow(r), { row: i + 2 })) : [];
  const monday = d => d - (new Date(d * S.DAY).getUTCDay() + 6) % 7, iso = d => new Date(d * S.DAY).toISOString().slice(0, 10);
  // Estado values the page understands; anything else counts as published, so it is listed.
  const knownEstado = v => !S.fold(v) || /draft|borrador|example|ejemplo|publi|^(si|yes|ok|live)$/.test(S.fold(v));
  const oddEstado = sessRows.filter(x => x.state === "shown" && !knownEstado(x.estado));
  const WHY = { hidden: "No · Visible = No", draft: "No · Estado: draft", example: "No · Estado: example",
    template: "No · template (the title starts with EXAMPLE · or EJEMPLO ·)", "no-date": "No · no valid start date", "no-exercises": "No · no exercises" };
  const coachesSee = x => x.state === "shown" ? `Yes · from the week of ${iso(monday(x.day))}${knownEstado(x.estado) ? "" : ` · Estado "${x.estado}" isn't a known value, so it counts as published`}` : WHY[x.state];
  // Exercises named in a session that are hidden or not in the library (sessions coaches see count as incidents).
  const sess = sessRows.flatMap(x => x.ex.map(ref => ({ x, ref, rec: recOf(ref) }))).filter(y => !y.rec || !y.rec.visible);
  const sessShown = sess.filter(y => y.x.state === "shown");
  const exercises = window.FSCExerciseCheck.check(L.rows);
  STATE = { opts, L };
  const n = bad.length + empty.length + missingDest.length + sessShown.length + oddEstado.length + orphan.length + exercises.issues.length + ageBad.length;
  $("ccOut").innerHTML = `
    <p>${n ? `<span class="ccbad">${n} incident${n === 1 ? "" : "s"} to review.</span>` : `<span class="ccok">No incidents.</span>`}
      <span class="ccnote">${L.error ? `<b class="ccbad">The sheet couldn't be read now (${esc(S.why(L.error))}): this is the copy saved on this device.</b> ` : ""}Library read ${L.loadedAt.toLocaleString()}. Options from ${D.live ? "the sheet" : "the bundled copy (sheet tab not readable)"}; cards from ${C.live ? "the sheet" : "the bundled copy"}; weekly sessions ${seOk ? "from the sheet" : '<b class="ccbad">not checked: the Sesiones tab couldn\'t be read</b>'}.</span></p>
    ${exerciseReport(exercises, "Library records", false)}
    <div class="ccsum">
      <div><b>${opts.length}</b>drill options</div><div><b>${dest.length}</b>library destinations</div>
      <div><b>${hiddenDest.length}</b>destinations hidden</div><div><b>${missingDest.length}</b>destinations not found</div>
      <div><b>${bad.length}</b>options affected</div><div><b>${empty.length}</b>behaviours with no visible drill</div>
    </div>
    <section class="ccsec"><h2>Behaviours with no visible drill</h2><p class="ccnote">Coaches see an honest message and write their own priority. Publish a drill or add another option.</p>
      ${table(["Card", "Age", "Watch", "Behaviour", "Drills written (all hidden or missing)"], empty.map(b => [b.c.id, b.c.age, b.w, b.c["w" + b.w], b.list.map(o => S.refKey(o.url)).join(", ")]))}</section>
    <section class="ccsec"><h2>Drill age doesn't cover the card's age group</h2><p class="ccnote">Validate the adaptation or choose another drill.</p>
      ${table(["Card", "Card age", "Watch", "Level", "Drill", "Drill age"], ageBad.map(x => [x.o.card, x.c.age, x.o.watch, x.o.level, x.r.name, x.r.age]))}</section>
    <section class="ccsec"><h2>Behaviours with no visible Simpler drill</h2><p class="ccnote">Not an error: coaches are told there is no simpler drill yet. A Simpler variant would help.</p>
      ${table(["Card", "Watch", "Behaviour"], noSimpler.map(b => [b.c.id, b.w, b.c["w" + b.w]]))}</section>
    <section class="ccsec"><h2>Options pointing to a hidden or missing drill</h2><p class="ccnote">They are not shown to coaches while the drill is hidden.</p>
      ${table(["Card", "Watch", "Level", "Drill", "State"], bad.map(o => { const r = recOf(o.url); return [o.card, o.watch, o.level, S.refKey(o.url), r ? `hidden: ${r.name}` : "not in the library"]; }))}</section>
    <section class="ccsec"><h2>Hidden destinations</h2>${table(["Drill", "Name", "Options using it"], hiddenDest.map(k => [k, recOf(k).name, opts.filter(o => S.refKey(o.url) === k).length]))}</section>
    <section class="ccsec"><h2>Destinations not found</h2>${table(["Reference", "Options using it"], missingDest.map(k => [k, opts.filter(o => S.refKey(o.url) === k).length]))}</section>
    <section class="ccsec"><h2>Behaviours without any option</h2>${table(["Card", "Watch", "Behaviour"], noOpts.map(b => [b.c.id, b.w, b.c["w" + b.w]]))}</section>
    <section class="ccsec"><h2>Options for a card that doesn't exist</h2>${table(["Card", "Watch", "Drill"], orphan.map(o => [o.card, o.watch, S.refKey(o.url)]))}</section>
    <section class="ccsec"><h2>Weekly sessions: what coaches see</h2><p class="ccnote">Coaches only see a row that is Visible, isn't marked Draft or Example in the optional Estado column, whose title doesn't start with EXAMPLE · or EJEMPLO ·, and that has a start date and at least one exercise. A week is shown from its Monday. To keep a template or a model session in the sheet, write <b>Example</b> in the Estado column (or <b>Draft</b> while you prepare it); starting its title with EXAMPLE · also keeps it hidden. <b>Every row, hidden or not, can be read in the sheet's public CSV: never write private comments (players, families, staff) in this tab.</b></p>
      ${table(["Row", "Age", "Week", "Start date", "Title", "Shown to coaches"], sessRows.map(x => [x.row, x.age, x.week, x.day == null ? "" : iso(x.day), x.title, coachesSee(x)]))}</section>
    <section class="ccsec"><h2>Weekly sessions with a hidden or missing exercise</h2><p class="ccnote">Fix these before publishing a session: coaches see an incomplete plan. Rows not shown to coaches are listed for reference.</p>${table(["Row", "Age", "Week", "Exercise", "State", "Session shown to coaches"], sess.map(y => [y.x.row, y.x.age, y.x.week, y.ref, y.rec ? "hidden" : "not in the library", y.x.state === "shown" ? "Yes" : "No"]))}</section>

    <section class="ccsec"><h2>Published diagrams without small copies</h2><p class="ccnote">Not an error: these pages show the full-size JPG (slower to load) until tools/make_thumbs.py runs, which GitHub does by itself when a diagram is uploaded (Actions → Diagram thumbnails).
      ${L.visible.filter(e => e.img && S.thumbsOf(e.img)).length} of ${L.visible.filter(e => e.img).length} published diagrams have small copies.</p>
      ${table(["Exercise", "Diagram", "Why"], L.visible.filter(e => e.img && !S.thumbsOf(e.img)).map(e => [e.name, e.img, /^https?:/i.test(e.img) ? "image stored outside the site" : /[\/\\]/.test(e.img) ? "image in a subfolder" : "no small copies yet"]))}</section>
    <section class="ccsec"><h2>Pending resources (published exercises)</h2><p class="ccnote">Editorial list, not errors: the library shows these honestly (no empty player, no invented content).
      ${L.visible.filter(e => S.isVideo(e.vid)).length} of ${L.visible.length} published exercises have a real video.</p>
      ${table(["Exercise", "Missing or to review"], L.visible.map(e => [e.name, [!e.desc && "description", !e.vid && "video", e.vid && !S.isVideo(e.vid) && (/^https?:/i.test(e.vid) ? "video column links to a web page, not a video" : "video column has text, not a link"), !e.img && "diagram"].filter(Boolean).join(" · ")]).filter(r => r[1]))}</section>`;
}).catch(e => { $("ccOut").innerHTML = `<p class="ccbad">Couldn't read the library: ${esc(S.why(e))}. Check the connection and that the sheet is shared.</p>`; });

// Control file: compare by card, watch, level and drill.
$("ccFile").addEventListener("change", ev => {
  const f = ev.target.files[0]; if (!f || !STATE) return;
  f.text().then(text => {
    const [head, ...body] = S.parseCSV(text.replace(/^﻿/, ""));
    const keys = head.map(h => h.trim().toLowerCase());
    const ctl = body.filter(r => r.some(c => c.trim())).map(r => normOpt(Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()]))));
    const key = o => [o.card, o.watch, S.fold(o.level), S.refKey(o.url)].join("|");
    const now = new Map(STATE.opts.map(o => [key(o), o])), was = new Map(ctl.map(o => [key(o), o]));
    const gone = ctl.filter(o => !now.has(key(o))), added = STATE.opts.filter(o => !was.has(key(o)));
    const changed = ctl.filter(o => now.has(key(o)) && ((o.rule && o.rule !== now.get(key(o)).rule) || (o.ask && o.ask !== now.get(key(o)).ask)));
    const moved = ctl.filter((o, i) => STATE.opts[i] && key(STATE.opts[i]) !== key(o) && now.has(key(o))).length;
    $("ccCtl").innerHTML = `<p>${ctl.length} rows in the control file, ${STATE.opts.length} options in the sheet. ${moved} rows are in a different position (matched by card, watch, level and drill, so that doesn't matter). ${!gone.length && !added.length && !changed.length ? '<span class="ccok">Same content.</span>' : '<span class="ccbad">The content has changed.</span>'}</p>
      <h3>In the control file, not in the sheet</h3>${table(["Card", "Watch", "Level", "Drill"], gone.map(o => [o.card, o.watch, o.level, S.refKey(o.url)]))}
      <h3>In the sheet, not in the control file</h3>${table(["Card", "Watch", "Level", "Drill"], added.map(o => [o.card, o.watch, o.level, S.refKey(o.url)]))}
      <h3>Same option, different rule or question</h3>${table(["Card", "Watch", "Level", "Drill"], changed.map(o => [o.card, o.watch, o.level, S.refKey(o.url)]))}`;
  });
});
}
