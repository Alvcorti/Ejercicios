// Match Observation: pick a club principle, watch two behaviours in the game (Pre-Game),
// then rate them, choose a training focus and prepare the game report (Post-Game).
// Routes: #pre/<card id> and #post/<card id>. Drafts are kept per card in localStorage.
{
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const PHASES = ["Attacking", "Transition to Defend", "Defending", "Transition to Attack"];
const AGE_ORDER = ["U7-U8", "U9-U10", "U11-U12", "U13-U14", "U15-U19"];
const RATINGS = ["Consistent", "Inconsistent", "Not enough opportunities"];
const KEYS = ["id", "age_group", "format", "phase", "principle", "when_to_watch", "watch_1", "watch_2",
  "training_idea_1", "drill_url_1", "training_idea_2", "drill_url_2", "source_reference"];

// Local storage. set() says whether it worked, so the coach knows when his notes are not being kept.
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("fsc-mo-" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("fsc-mo-" + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem("fsc-mo-" + k); } catch (e) {} },
  keys(prefix) { try { return Object.keys(localStorage).filter(k => k.startsWith("fsc-mo-" + prefix)).map(k => k.slice(7)); } catch (e) { return []; } },
};
const STORAGE_OK = (() => { try { localStorage.setItem("fsc-mo-test", "1"); localStorage.removeItem("fsc-mo-test"); return true; } catch (e) { return false; } })();
const blank = () => ({ notes: ["", ""], ratings: [null, null], focus: null, priority: "", alt: [0, 0] });
const hasContent = d => !!d && ((d.notes || []).some(n => String(n || "").trim()) || (d.ratings || []).some(Boolean) || d.focus != null || String(d.priority || "").trim());

/* ---------- One observation = this card, watched in one match ----------
   The card (principle, behaviours, drills) is reusable content. What the coach writes belongs to one match:
   club, team, date, game of the day, age group and card. Two teams of the same age, or two games the same day,
   never share notes, and Pre-Game and Post-Game of the same match always do. */
const localDay = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const slugK = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
let match = Object.assign({ team: "", date: localDay(), game: "1", opp: "" }, store.get("match") || {});
const curAgeOf = () => $("pAge").value || (card ? agesOf(card)[0] : "") || "";
const obsKey = () => ["obs", slugK((window.CONFIG || {}).club || "club"), slugK(match.team) || "no-team", match.date || "no-date", "g" + (match.game || "1"), slugK(curAgeOf()), card.id].join("|");
function draftOf() {
  const o = store.get(obsKey()), d = Object.assign(blank(), (o && o.data) || {});
  if (!Array.isArray(d.alt)) d.alt = [0, 0];
  if (o && o.meta && o.meta.opp && !match.opp) match.opp = o.meta.opp;
  return d;
}

let CARDS = [], card = null, view = "pre", draft = blank();

/* ---------- Where the cards and the drill options came from ----------
   The club sheet, or the copy bundled with the site (match-observation-data.js, dated with the export it was made
   from when the file says so). The exercise library reports its own origin (#libSync). A saved copy is always said
   next to what it affects, with a Retry that keeps the coach's notes, ratings, focus and priority. */
const SRC = { cards: { from: "sheet", at: null }, opts: { from: "sheet", at: null } };
const savedDate = k => { const m = String((window.MATCH_OBS_DATES || {})[k] || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : ""; };
const whyNot = e => e && e.message === "empty" ? "the tab is empty" : window.FSCSheet ? window.FSCSheet.why(e) : "the sheet can't be read here";
let retrying = false, suggNote = "";
// "Observation cards are using a saved copy from Dec 20, 2026 (the club sheet couldn't be read: …). Retry"
const backupLine = (k, what) => {
  const s = SRC[k]; if (s.from !== "saved") return "";
  const d = savedDate(k === "opts" ? "drills" : k);   // match-observation-data.js dates its two parts: cards and drills
  return `<p class="libsync bad mobackup" data-src="${k}">${what} are using a saved copy${d ? " from " + d : ""}${s.err ? ` (the club sheet couldn't be read: ${esc(whyNot(s.err))})` : ""}. <button type="button" class="libbtn" data-srcretry${retrying ? " disabled" : ""}>${retrying ? "Checking the sheet…" : "Retry"}</button></p>`;
};
function paintBackup() { const el = $("moBackup"); if (!el) return; el.innerHTML = backupLine("cards", "Observation cards"); el.hidden = !el.innerHTML; }

/* ---------- Data: the sheet tab if it is there and has the right columns, otherwise the bundled cards ---------- */
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const clean = r => {
  const c = {}; KEYS.forEach(k => c[k] = String(r[k] || "").trim());
  if (!c.id) c.id = slug([c.age_group, c.format, c.phase, c.principle].join(" "));
  return c;
};
const valid = c => c.id && c.age_group && c.phase && c.principle && c.watch_1 && c.watch_2;
function load(fresh) {
  const bundled = (window.MATCH_OBS || []).map(clean).filter(valid);
  const saved = err => { SRC.cards = { from: "saved", at: null, err: err || null }; return bundled; };
  if (!window.FSCSheet) return Promise.resolve(saved(null));
  // An unknown tab name makes Google return the first tab instead, so the columns are checked before trusting it.
  return window.FSCSheet.rows("Match Observation", { need: ["watch_1", "principle"], fresh }).then(rows => {
    const cards = rows.map(clean).filter(valid);
    if (!cards.length) throw new Error("empty");
    SRC.cards = { from: "sheet", at: new Date() };
    return cards;
  }).catch(saved);
}
// Drill options per behaviour: the "Match Observation Drills" tab (card_id, watch, level, drill_url, rule, ask),
// or the bundled copy. Several rows for the same card and watch give the coach alternatives.
let OPTS = [];
function loadOpts(fresh) {
  const norm = r => ({ card: String(r.card_id || "").trim(), watch: String(r.watch || "").replace(/\D/g, ""), level: String(r.level || "").trim(),
    url: String(r.drill_url || "").trim(), setup: String(r.setup || "").trim(), rule: String(r.rule || "").trim(), ask: String(r.ask || "").trim() });
  const ok = o => o.card && (o.watch === "1" || o.watch === "2") && (o.url || o.rule);
  const bundled = (window.MATCH_OBS_DRILLS || []).map(norm).filter(ok);
  const saved = err => { SRC.opts = { from: "saved", at: null, err: err || null }; return bundled; };
  if (!window.FSCSheet) return Promise.resolve(saved(null));
  return window.FSCSheet.rows("Match Observation Drills", { need: ["card_id", "drill_url"], fresh }).then(rows => {
    const o = rows.map(norm).filter(ok); if (!o.length) throw new Error("empty");
    SRC.opts = { from: "sheet", at: new Date() };
    return o;
  }).catch(saved);
}

/* ---------- Library drills: a drill_url points to a library exercise (library.html#<id>, image name or exercise name) ---------- */
// The library comes from the shared adapter (sheet.js). A drill is only shown if the sheet publishes it (Visible).
let LIBR = null, LIB_STATE = "loading", LIB = null, LIB_ERR = null;
function loadLib() {
  if (!LIB) LIB = (window.FSCSheet && window.FSCSheet.library ? window.FSCSheet.library() : Promise.reject(new Error("no adapter")))
    .then(L => { LIBR = L; LIB_STATE = "ok"; window.FSCSheet.syncLine($("libSync"), L); return L; })
    .catch(err => { LIB_STATE = "failed"; LIB_ERR = err; LIB = null; return null; });
  return LIB;
}
// Refresh / Try again (sheet.js): the drills shown follow the newest library; a drill it no longer publishes disappears.
window.addEventListener("fsc:library", ev => { const before = suggKey(); LIBR = ev.detail; LIB_STATE = "ok"; LIB = Promise.resolve(LIBR); if (card && view === "post") { renderSugg(); noteChange(before, "the latest exercise library"); } });
window.addEventListener("fsc:library-failed", ev => { if (LIB_STATE !== "ok") { LIB_STATE = "failed"; LIB_ERR = ev.detail; if (card && view === "post") renderSugg(); } });
function drillOf(url) {
  const rec = LIBR && url ? LIBR.resolve(url) : null; if (!rec) return null;
  const img = rec.img || rec.key + ".jpg";
  return { key: rec.id, href: "library.html#" + encodeURIComponent(rec.id), name: rec.name, desc: rec.desc, visible: rec.visible,
    img, src: window.FSCSheet.imgSrc({ img }) };
}
// An option can be shown when it has no drill (text only) or its drill is published in the library.
const shownOpt = o => !o.url || (LIB_STATE === "ok" && !!drillOf(o.url) && drillOf(o.url).visible);
// How wide the drill diagram shows in Post-Game (match-observation.css .mopost): one column up to 900 px.
const DRILL_SIZES = "(max-width: 900px) calc(90vw - 40px), (max-width: 1240px) calc(50vw - 50px), 570px";
const drillHTML = (d, alt) => `<figure class="modrill">
    <img ${window.FSCSheet.pic({ img: d.img }, DRILL_SIZES, [480, 960])} alt="${esc("Diagram: " + (d.name || alt))}" data-zoom role="button" tabindex="0" aria-label="${esc('Enlarge diagram for ' + (d.name || alt))}" loading="lazy" decoding="async" onerror="this.closest('figure').hidden=true">
    <figcaption><span>Library drill${d.name ? ": <b>" + esc(d.name) + "</b>" : ""} · tap to enlarge</span><a href="${esc(d.href)}" target="_blank" rel="noopener">Open in the library ↗</a></figcaption>
  </figure>`;

/* ---------- Training ideas: "Name | Setup: … | Rule: … | Ask: …" ---------- */
function parseIdea(text) {
  const out = { name: "", setup: "", rule: "", ask: "", extra: [] };
  String(text || "").split("|").map(s => s.trim()).filter(Boolean).forEach((part, i) => {
    const m = part.match(/^(setup|organi[sz]ation|rule|ask|question|cue|coaching question)\s*:\s*(.*)$/is);
    if (!m) { if (i === 0 && !out.name) out.name = part; else out.extra.push(part); return; }
    const k = m[1].toLowerCase(); m[2] = m[2].charAt(0).toUpperCase() + m[2].slice(1);
    if (k === "setup" || k.startsWith("organi")) out.setup = m[2];
    else if (k === "rule") out.rule = m[2];
    else out.ask = m[2];
  });
  return out;
}

/* ---------- Selection (age → format → phase → principle), only with options that have cards ---------- */
const uniq = a => [...new Set(a)];
const byAge = (a, b) => (AGE_ORDER.indexOf(a) + 1 || 99) - (AGE_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b);
const byPhase = (a, b) => (PHASES.indexOf(a) + 1 || 99) - (PHASES.indexOf(b) + 1 || 99);
function fill(sel, opts, cur) {
  sel.innerHTML = opts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
  sel.value = opts.includes(cur) ? cur : opts[0] || "";
  return sel.value;
}
// A card can serve several age groups: "U13-U14, U15-U19".
const agesOf = c => String(c.age_group || "").split(/[,;]/).map(a => a.trim()).filter(Boolean);
const forAge = (x, age) => agesOf(x).includes(age);
function syncPickers(c, preferred) {
  const curAge = preferred || $("pAge").value, want = agesOf(c).includes(curAge) ? curAge : (c.age_group && !agesOf(c).length ? c.age_group : agesOf(c)[0] || curAge);
  const age = fill($("pAge"), uniq(CARDS.flatMap(agesOf)).sort(byAge), want);
  const fmts = uniq(CARDS.filter(x => forAge(x, age)).map(x => x.format || "—")).sort((a, b) => (parseInt(a) || 99) - (parseInt(b) || 99));
  $("pFormatWrap").hidden = fmts.length < 2;
  const fmt = fill($("pFormat"), fmts, c.format || "—");
  const inFmt = CARDS.filter(x => forAge(x, age) && (x.format || "—") === fmt);
  const phase = fill($("pPhase"), uniq(inFmt.map(x => x.phase)).sort(byPhase), c.phase);
  fill($("pPrinciple"), uniq(inFmt.filter(x => x.phase === phase).map(x => x.principle)), c.principle);
}
function pickedCard() {
  const [age, fmt, phase, pr] = ["pAge", "pFormat", "pPhase", "pPrinciple"].map(id => $(id).value);
  return CARDS.find(x => forAge(x, age) && (x.format || "—") === fmt && x.phase === phase && x.principle === pr);
}
$("moPick").addEventListener("change", e => {
  // Re-run the cascade so later selectors only offer options with content, then open that card.
  const want = { age_group: $("pAge").value, format: $("pFormat").value, phase: $("pPhase").value, principle: $("pPrinciple").value };
  if (e.target.id === "pAge") { want.format = ""; want.phase = ""; want.principle = ""; }
  // keep the coach's phase and principle when only the age or format changes, if that card exists there
  if (e.target.id === "pAge" || e.target.id === "pFormat") { want.phase = $("pPhase").value; want.principle = $("pPrinciple").value; }
  if (e.target.id === "pFormat") { want.phase = ""; want.principle = ""; }
  if (e.target.id === "pPhase") want.principle = "";
  syncPickers(want);
  const c = pickedCard();
  if (c) go(view, c.id);
});

/* ---------- Routing ---------- */
// Shared URLs identify content and age only. A private return link can
// additionally point to a local observation, never to a team name or notes.
const cardLink = (v, id, age = curAgeOf()) =>
  "#" + v + "/" + encodeURIComponent(id) + "?age=" + encodeURIComponent(age);
function parseHash() {
  const [path, query] = location.hash.split("?");
  const m = path.match(/^#(pre|post)(?:\/(.+))?$/);
  const params = new URLSearchParams(query);
  return { view: m ? m[1] : "pre", id: m && m[2] ? decodeURIComponent(m[2]) : "",
    age: params.get("age"), ref: params.get("ref") };
}
function go(v, id) { const h = cardLink(v, id); if (location.hash !== h) location.hash = h; else route(); }
function route() {
  disarmClear(); suggNote = "";
  const h = parseHash();
  view = h.view;
  const requested = CARDS.find(x => x.id === h.id);
  card = requested || CARDS.find(x => x.id === store.get("last")) || CARDS[0];
  if (!card) return;
  const validAge = agesOf(card).includes(h.age);
  if (h.ref) {
    const meta = store.keys("obs|").map(k => store.get(k)?.meta).find(m =>
      m && m.ref === h.ref && m.card === h.id && m.age === h.age && m.club === ((window.CONFIG || {}).club || ""));
    if (!requested || !validAge || !meta) {
      card = null;
      $("moMatch").hidden = $("moPick").hidden = $("moLegacy").hidden = true;
      $("moPrint").innerHTML = "";
      $("moCard").hidden = true;
      $("moEmpty").hidden = false;
      $("moEmpty").innerHTML = 'The original observation is unavailable on this device. <a href="#post">Choose a match</a>';
      return;
    }
    match = { team: meta.team, date: meta.date, game: meta.game, opp: meta.opp };
    store.set("match", match);
  }
  $("moMatch").hidden = $("moPick").hidden = $("moLegacy").hidden = false;
  $("moEmpty").hidden = true;
  const lastAge = store.get("last") === card.id ? store.get("age") : "";
  store.set("last", card.id);
  syncPickers(card, validAge ? h.age : lastAge);
  store.set("age", curAgeOf());
  if (!h.ref) { try { history.replaceState(null, "", cardLink(view, card.id)); } catch (e) {} }
  draft = draftOf();
  render();
  if (window.__moRouted) window.scrollTo(0, 0);
  window.__moRouted = true;
}
window.addEventListener("hashchange", route);
let lastSaved = null;
function save() {
  const ref = store.get(obsKey())?.meta?.ref || Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const ok = hasContent(draft) ? store.set(obsKey(), { meta: { ref, club: (window.CONFIG || {}).club || "", team: match.team, date: match.date, game: match.game, opp: match.opp,
    age: curAgeOf(), card: card.id, principle: card.principle }, data: draft, updated: Date.now() }) : (store.del(obsKey()), true);
  lastSaved = ok ? new Date() : null;
  saveState(ok);
  return ok;
}
// Says where the notes are: kept on this device, or not kept at all.
function saveState(ok) {
  const el = $("moSave"); if (!el) return;
  if (!STORAGE_OK || ok === false) { el.className = "mosave bad"; el.textContent = "Your notes are not being saved: this browser is blocking storage (private mode or full). Copy the report or print before leaving the page."; return; }
  el.className = "mosave";
  el.textContent = lastSaved ? `Saved on this device at ${lastSaved.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Notes stay on this device only.` : "Notes are saved on this device only.";
}

/* ---------- Match details ---------- */
const GAMES = ["1", "2", "3", "4"];
function renderMatch() {
  $("mTeam").value = match.team; $("mDate").value = match.date; $("mGame").value = match.game; $("mOpp").value = match.opp || "";
  const teams = [...new Set(store.keys("obs|").map(k => (store.get(k) || {}).meta).filter(Boolean).map(m => m.team).filter(Boolean))];
  $("mTeams").innerHTML = teams.map(t => `<option value="${esc(t)}">`).join("");
}
$("moMatch").addEventListener("change", e => {
  disarmClear();   // another team, date or game is another draft
  match = { team: $("mTeam").value.trim(), date: $("mDate").value || localDay(), game: $("mGame").value || "1", opp: $("mOpp").value.trim() };
  store.set("match", match);
  try { history.replaceState(null, "", cardLink(view, card.id)); } catch (err) {}
  if (e.target.id === "mOpp") { if (hasContent(draft)) save(); return; }   // the opponent is a label, not a new match
  lastSaved = null; draft = draftOf(); refreshDraftUI();
});
function syncChoices(group, selected) {
  const buttons = [...group.querySelectorAll('button[role="radio"]')];
  const current = buttons.find(selected);
  buttons.forEach(b => {
    b.setAttribute("aria-checked", b === current);
    b.tabIndex = b === (current || buttons[0]) ? 0 : -1;
  });
}
function syncRatings() {
  document.querySelectorAll(".morate").forEach(group =>
    syncChoices(group, b => draft.ratings[+b.dataset.rate] === b.dataset.val));
}
// Shows another match's notes without rebuilding the page, so the field the coach is moving to stays in place.
function refreshDraftUI() {
  document.querySelectorAll("[data-note]").forEach(t => { t.value = draft.notes[+t.dataset.note] || ""; });
  if (view === "post") renderPost();
  renderMatch(); renderLegacy(); saveState(STORAGE_OK);
}

/* ---------- Notes saved before matches existed: kept, and assigned only when the coach says so ---------- */
const legacyOf = id => { const d = store.get("draft-" + id); return d && !d.assignedTo && hasContent(d) ? d : null; };
function renderLegacy() {
  const d = legacyOf(card.id), box = $("moLegacy");
  if (!d) { box.innerHTML = ""; return; }
  const busy = hasContent(draft);
  box.innerHTML = `<div class="molegacy"><b>Notes saved before matches were added.</b> This card has notes from an earlier observation that aren't linked to a team or match.
    ${busy ? "This match already has notes, so they can't be added here. Choose an empty match to assign them." : `Assign them to this match (${esc(matchLabel())}, ${esc(curAgeOf())})?`}
    <div class="sfix">${busy ? "" : `<button type="button" class="btn ghost" id="moAssign">Assign to this match</button>`}<span class="mohint">They stay saved until you assign them.</span></div></div>`;
}
const matchLabel = () => [match.team || "No team", match.date, "Game " + match.game, match.opp && "vs " + match.opp].filter(Boolean).join(" · ");


/* ---------- Rendering ---------- */
function tagsHTML(c) {
  return [["Age group", c.age_group], ["Format", c.format], ["Phase", c.phase], ["Principle", c.principle]]
    .filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
}
function render() {
  disarmClear();   // the buttons are rebuilt, so no confirmation stays pending behind a "Clear draft" label
  paintBackup();
  const post = view === "post";
  renderMatch(); renderLegacy(); saveState(STORAGE_OK);
  document.body.classList.toggle("mo-is-post", post);
  $("moTitle").textContent = post ? "Post-Game" : "Pre-Game";
  $("moLede").textContent = post
    ? "Rate the two behaviours, choose which one to train next and prepare your summary for the game report."
    : "Prepare your observation the day before or on match day. Watch these two behaviours during the game and jot down a short note if you need to.";
  $("crumbs").innerHTML = `<span>Match Observation</span><b>›</b><strong>${post ? "Post-Game" : "Pre-Game"}</strong>`;
  document.title = (post ? "Post-Game" : "Pre-Game") + " · Match Observation · Firebirds SC";
  $("moCard").hidden = false;
  $("moTags").innerHTML = tagsHTML(card);
  $("moWhen").textContent = card.when_to_watch || "During the game.";
  $("moWatches").innerHTML = [0, 1].map(i => `<section class="mowatch">
      <h3><span class="mon">${i + 1}</span>Watch ${i + 1}</h3>
      <p class="moq">${esc(card["watch_" + (i + 1)])}</p>
      ${post ? `<div class="morate" role="radiogroup" aria-label="Rating for Watch ${i + 1}">${RATINGS.map(r =>
        `<button type="button" role="radio" data-rate="${i}" data-val="${esc(r)}" aria-checked="${draft.ratings[i] === r}">${r}</button>`).join("")}</div>` : ""}
      <label class="monote"><span>${post ? "Notes" : "Note (optional)"}</span>
        <textarea data-note="${i}" rows="${post ? 3 : 2}" maxlength="400" placeholder="${post ? "What did you see? Minute, player, situation…" : "Short note during the game"}">${esc(draft.notes[i])}</textarea></label>
    </section>`).join("");
  $("moPost").hidden = !post;
  if (post) renderPost();
  $("moActions").innerHTML = post
    ? `<button type="button" class="btn" data-act="copy">Copy report</button>
       <button type="button" class="btn ghost" data-act="print">Print summary</button>
       <button type="button" class="btn ghost" data-act="clear">Clear draft</button>`
    : `<button type="button" class="btn ghost" data-act="print">Print card</button>
       <button type="button" class="btn ghost" data-act="share">Copy share link</button>
       <button type="button" class="btn ghost" data-act="clear">Clear draft</button>
       <a class="btn monext" href="${esc(cardLink("post", card.id))}">After the game: Post-Game →</a>`;
  $("moStatus").textContent = "";
  $("moSource").textContent = card.source_reference ? "Source: " + card.source_reference : "";
}
function renderPost() {
  syncRatings();
  $("moFocus").innerHTML = [0, 1].map(i => `<button type="button" role="radio" data-focus="${i}" aria-checked="${draft.focus === i}">
      <b>Watch ${i + 1}</b><span>${esc(card["watch_" + (i + 1)])}</span></button>`).join("");
  syncChoices($("moFocus"), x => +x.dataset.focus === draft.focus);
  $("moPriority").value = draft.priority || "";
  renderSugg();
}
// The rating decides which kind of drill comes first: Inconsistent or Not enough opportunities -> a simpler drill
// with more repetitions; Consistent -> a game-like drill. The coach can still flip through the others.
const WANT = { "Inconsistent": "simpler", "Not enough opportunities": "simpler", "Consistent": "game-like" };
// The reason shown above a drill is written from the drill actually shown: it never promises a level that isn't there.
function whyFor(rating, o, list) {
  const want = WANT[rating]; if (!want) return "";
  const lv = String(o.level || "").toLowerCase(), has = list.some(x => String(x.level || "").toLowerCase() === want);
  if (rating === "Not enough opportunities") return "The situation didn't happen often enough to judge it, so watch it again in the next game. " +
    (lv === "simpler" ? "If you want to train it now, this simpler drill makes it happen many times." : "If you want to train it now, this drill works on it.");
  // Inconsistent: say what to do with the drill, not that it has fewer players (a Simpler drill can need as many or more).
  if (lv === want) return rating === "Inconsistent" ? "You rated this Inconsistent. Focus on one cue from the match. Repeat the situation, then check whether the players recognise the cue without a reminder."
    : "You rated this Consistent, so this is a game-like drill to test it under more pressure.";
  if (!has) return rating === "Inconsistent" ? "You rated this Inconsistent, but the library has no simpler drill for this behaviour yet. This one is game-like: make it easier (more space, fewer opponents) if your players need it."
    : "You rated this Consistent, but the library has no game-like drill for this behaviour yet. This one is simpler: add pressure (less space, fewer touches) to make it harder.";
  return "";   // the coach moved to another option himself
}
// Every option written for a behaviour, before checking the library (used to explain why none can be shown).
function allOptionsFor(c, i) {
  let list = OPTS.filter(o => o.card === c.id && o.watch === String(i + 1));
  if (!list.length) {
    const raw = c["training_idea_" + (i + 1)];
    if (!String(raw || "").trim()) return [];
    const p = parseIdea(raw);
    list = [{ level: "", url: c["drill_url_" + (i + 1)], name: p.name, setup: p.setup, rule: p.rule, ask: p.ask }];
  }
  return list;
}
function optionsFor(c, i) {
  const list = allOptionsFor(c, i).filter(shownOpt), want = WANT[draft.ratings[i]];
  return want ? list.filter(o => o.level.toLowerCase() === want).concat(list.filter(o => o.level.toLowerCase() !== want)) : list.slice();
}
const optName = o => { const d = drillOf(o.url); return (d && d.name) || o.name || (d ? d.key.replace(/-/g, " ").replace(/^./, x => x.toUpperCase()) : "Suggested activity"); };
function currentOpt(i) {
  const list = optionsFor(card, i); if (!list.length) return null;
  const k = ((draft.alt[i] || 0) % list.length + list.length) % list.length;
  return { o: list[k], k, n: list.length };
}
const optText = o => [optName(o), o.setup && "Setup: " + o.setup, o.rule && "Rule: " + o.rule, o.ask && "Ask the players: " + o.ask].filter(Boolean).join("\n");
const cap1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;

// Not enough opportunities: offer to keep watching it in the next game (the card and the notes stay as they are).
const neHTML = f => draft.ratings[f] === "Not enough opportunities" && view === "post"
  ? `<p class="moagain"><a href="${esc(cardLink("pre", card.id))}">Watch it again in the next game: back to Pre-Game →</a></p>` : "";
function renderSugg() {
  const f = draft.focus, box = $("moSugg");
  if (f !== 0 && f !== 1) { box.hidden = true; box.innerHTML = ""; $("moUse").hidden = true; return; }
  const cur = currentOpt(f);
  box.hidden = false;
  if (!cur) {
    // Honest state: say why there is nothing to show, and let the coach write his own priority.
    const written = allOptionsFor(card, f).length, why = LIB_STATE === "loading" ? "Checking the library…"
      : LIB_STATE === "failed" && written ? `We couldn't load the library to check the drills for this behaviour: ${window.FSCSheet.why(LIB_ERR)}.`
      : written ? "None of the drills for this behaviour is published in the library right now."
      : "There is no suggested activity for this behaviour yet.";
    const retry = LIB_STATE === "failed" && written ? ` <button type="button" class="libbtn" data-libsync>Try again</button>` : "";
    box.innerHTML = backupLine("opts", "Training suggestions") + suggNote + `<p class="mokick">Suggested training activity · for Watch ${f + 1}</p><p class="mohint">${esc(why)}${retry} Write your own priority in the box.</p>${neHTML(f)}`;
    $("moUse").hidden = true;
    if (LIB_STATE === "loading") loadLib().then(() => { if (draft.focus === f) renderSugg(); });
    return;
  }
  const { o, k, n } = cur, why = whyFor(draft.ratings[f], o, optionsFor(card, f));
  const paint = () => {
    const now = currentOpt(f);
    if (draft.focus !== f || !now || now.o !== o) return;   // the coach moved on meanwhile
    const dr = drillOf(o.url);
    box.innerHTML = backupLine("opts", "Training suggestions") + suggNote + `<p class="mokick">Suggested training activity · for Watch ${f + 1}${n > 1 ? ` · option ${k + 1} of ${n}` : ""}${o.level ? ` · ${esc(o.level)}` : ""}</p>
    ${why ? `<p class="mowhy">${esc(why)}</p>` : ""}${neHTML(f)}
    <h4>${esc(optName(o))}</h4>
    ${dr ? drillHTML(dr, optName(o)) : ""}
    <dl class="moidea">
      ${o.setup ? `<div><dt>Setup</dt><dd>${esc(cap1(o.setup))}</dd></div>` : ""}
      ${o.rule ? `<div><dt>${dr ? "Rule for this behaviour" : "Rule"}</dt><dd>${esc(cap1(o.rule))}</dd></div>` : ""}
      ${o.ask ? `<div><dt>Ask the players</dt><dd>“${esc(o.ask.replace(/^["“]|["”]$/g, ""))}”</dd></div>` : ""}
    </dl>
    ${dr && dr.desc ? `<details class="modesc"><summary>How the drill works</summary><p>${esc(dr.desc)}</p></details>` : ""}
    ${n > 1 ? `<button type="button" class="btn ghost moalt" id="moAlt">Show another drill</button>` : ""}
    ${dr && view === "post" ? `<button type="button" class="btn moadd" id="moAddNext">Plan next session</button>
      <p class="mohint">Combine this drill with your weekly plan, train the match focus or keep the weekly plan. Your notes stay here.</p>` : ""}`;
    if (dr) window.FSCSheet.preparePrint([{ img: dr.img }]);   // the printed summary shows this drill too
  };
  paint();
  $("moUse").hidden = false;
}

/* ---------- Interaction ---------- */
$("moWatches").addEventListener("input", e => {
  const t = e.target.closest("[data-note]"); if (!t) return;
  draft.notes[+t.dataset.note] = t.value; save();
});
$("moWatches").addEventListener("click", e => {
  const b = e.target.closest("[data-rate]"); if (!b) return;
  const i = +b.dataset.rate, v = b.dataset.val;
  draft.ratings[i] = draft.ratings[i] === v ? null : v; draft.alt[i] = 0; suggNote = ""; save();
  syncRatings();
  if (draft.focus === i) renderSugg();
});
$("moFocus").addEventListener("click", e => {
  const b = e.target.closest("[data-focus]"); if (!b) return;
  draft.focus = +b.dataset.focus; suggNote = ""; save();   // the priority the coach wrote is kept as it is
  syncChoices($("moFocus"), x => +x.dataset.focus === draft.focus);
  renderSugg();
});
// Post-Game only: fix the drill shown, with its rule and question, in the next session (this device only, no notes).
let adding = false;
function addToNextSession() {
  if (adding || view !== "post" || (draft.focus !== 0 && draft.focus !== 1)) return;   // a double click adds it once
  const f = draft.focus, cur = currentOpt(f), dr = cur && drillOf(cur.o.url);
  if (!dr || !dr.visible) return;
  if (!save()) return;
  adding = true;
  const alts = optionsFor(card, f).filter(o => o !== cur.o).map(o => ({ o, d: drillOf(o.url) })).filter(x => x.d && x.d.visible && x.d.key !== dr.key)
    .map(x => ({ id: x.d.key, name: x.d.name, level: x.o.level, rule: cap1(x.o.rule), ask: x.o.ask }));
  const pin = { id: dr.key, name: dr.name, card: card.id, age: curAgeOf(), principle: card.principle, watch: String(f + 1),
    behaviour: card["watch_" + (f + 1)], level: cur.o.level, rule: cap1(cur.o.rule), ask: cur.o.ask, alts, ref: store.get(obsKey())?.meta?.ref, added: Date.now() };
  try { localStorage.setItem("fsc-s-offer", JSON.stringify(pin)); } catch (e) { adding = false; status("Couldn't save the block on this device (storage blocked)."); return; }
  location.href = "sessions.html#build";
}
$("moSugg").addEventListener("click", e => {
  if (e.target.closest("#moAddNext")) return addToNextSession();
  if (!e.target.closest("#moAlt") || (draft.focus !== 0 && draft.focus !== 1)) return;
  draft.alt[draft.focus] = (draft.alt[draft.focus] || 0) + 1; suggNote = ""; save();
  renderSugg();
  const h = $("moSugg").querySelector("h4"); if (h) h.scrollIntoView({ block: "nearest", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
});
$("moPriority").addEventListener("input", e => { draft.priority = e.target.value; save(); });
$("moUse").addEventListener("click", () => {
  if (draft.focus !== 0 && draft.focus !== 1) return;
  const c = currentOpt(draft.focus); if (!c) return;
  const t = optText(c.o);
  const cur = draft.priority.trim();
  draft.priority = cur ? cur + "\n\n" + t : t;   // add below what the coach already wrote, never overwrite it
  $("moPriority").value = draft.priority; save();
  $("moPriority").focus();
  status(cur ? "Suggestion added below your text. Edit it as you like." : "Suggestion added. Edit it as you like.");
});

$("moLegacy").addEventListener("click", e => {
  if (!e.target.closest("#moAssign") || hasContent(draft)) return;
  const d = store.get("draft-" + card.id); if (!d) return;
  draft = Object.assign(blank(), { notes: d.notes || ["", ""], ratings: d.ratings || [null, null], focus: d.focus ?? null, priority: d.priority || "", alt: d.alt || [0, 0] });
  if (!save()) { status("Couldn't save on this device, so the old notes were not moved."); return; }
  // The old copy is kept (marked as assigned), never sent to a second team or age group.
  store.set("draft-" + card.id, Object.assign({}, d, { assignedTo: obsKey(), assignedAt: Date.now() }));
  render(); status("Old notes assigned to this match.");
});
// Clear draft asks twice. The confirmation belongs to one draft (its exact storage key) and lasts 4 seconds:
// a second press on another match, card, age group or view only asks again. Anything that changes the draft on
// screen cancels it, and a timer from an earlier confirmation can never cancel a newer one.
const CLEAR_MS = 4000, CLEAR_ASK = "This clears the notes, ratings and priority for this card in this match.";
let clearArm = null;   // { key, until, timer }
function disarmClear() {
  if (!clearArm) return;
  clearTimeout(clearArm.timer); clearArm = null;
  document.querySelectorAll('#moActions [data-act="clear"]').forEach(b => { b.textContent = "Clear draft"; });
  if ($("moStatus").textContent === CLEAR_ASK) { clearTimeout(stT); $("moStatus").textContent = ""; }
}
function armClear(b) {
  disarmClear();
  const arm = { key: obsKey(), until: Date.now() + CLEAR_MS };
  arm.timer = setTimeout(() => { if (clearArm === arm) disarmClear(); }, CLEAR_MS);
  clearArm = arm;
  b.textContent = "Tap again to clear"; status(CLEAR_ASK);
}
const clearConfirmed = () => !!clearArm && clearArm.key === obsKey() && Date.now() < clearArm.until;
window.addEventListener("pageshow", e => { if (e.persisted) { adding = false; disarmClear(); } });   // back from another page (bfcache)
$("moActions").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act;
  if (act === "print") return printNow();
  if (act === "copy") return copy(reportText(), "Report copied. Paste it into your game report.");
  if (act === "share") return copy(shareURL(), "Link copied. It opens this card without your notes.");
  if (act === "clear") {
    if (!clearConfirmed()) return armClear(b);
    const key = clearArm.key; disarmClear();
    store.del(key); draft = blank(); render(); status("Draft cleared for this match. Ready for a new observation.");
  }
});
let stT;
function status(msg) { $("moStatus").textContent = msg; clearTimeout(stT); stT = setTimeout(() => { $("moStatus").textContent = ""; }, 5000); }
function shareURL() { return location.origin + location.pathname + cardLink("pre", card.id); }
function copy(text, ok) {
  const done = () => status(ok), fail = () => {
    const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    let good = false; try { good = document.execCommand("copy"); } catch (e) {}
    t.remove(); good ? done() : status("Couldn't copy automatically. Select the text and copy it manually.");
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fail); else fail();
}

/* ---------- Report (plain English text for the club's game report) ---------- */
function reportText() {
  const c = card, d = draft, L = [];
  L.push("MATCH OBSERVATION · " + [curAgeOf() || c.age_group, c.format].filter(Boolean).join(" · "));
  L.push("Match: " + matchLabel());
  L.push("Phase: " + c.phase);
  L.push("Principle: " + c.principle);
  [0, 1].forEach(i => {
    const note = (d.notes[i] || "").trim(), rate = d.ratings[i];
    if (!note && !rate) return;
    L.push("", "Watch " + (i + 1) + ": " + c["watch_" + (i + 1)]);
    if (rate) L.push("Rating: " + rate);
    if (note) L.push("Notes: " + note);
  });
  if (d.focus === 0 || d.focus === 1) L.push("", "Training focus: Watch " + (d.focus + 1));
  const pr = (d.priority || "").trim();
  if (pr) L.push("", "Next session priority:", pr);
  return L.join("\n");
}

/* ---------- Print ---------- */
const lines = n => `<div class="pl-lines">${"<span></span>".repeat(n)}</div>`;
function printHTML() {
  const c = card, d = draft, post = view === "post";
  const head = `<div class="pl-head"><img src="${esc(window.FSCSheet.printLogo())}" alt="" class="pl-logo"><div><div class="pl-club">${esc((window.CONFIG || {}).club || "Firebirds SC")}</div>
    <div class="pl-kick">Match Observation · ${post ? "Post-Game summary" : "Pre-Game card"}</div></div></div>
    <dl class="pl-tags">${tagsHTML(c)}</dl>
    <p class="pl-match"><b>Match</b> ${esc(matchLabel())}</p>
    <div class="pl-when"><b>When to watch</b> ${esc(c.when_to_watch)}</div>`;
  const watches = [0, 1].map(i => {
    const note = (d.notes[i] || "").trim(), rate = d.ratings[i];
    return `<section class="pl-watch"><h2><span>${i + 1}</span>Watch ${i + 1}</h2><p class="pl-q">${esc(c["watch_" + (i + 1)])}</p>
      ${post ? (rate ? `<p class="pl-rate"><b>Rating</b> ${esc(rate)}</p>` : `<p class="pl-rate pl-muted"><b>Rating</b> Not rated</p>`)
        : `<p class="pl-boxes">${RATINGS.map(r => `<span><i></i>${r}</span>`).join("")}</p>`}
      ${note ? `<p class="pl-note"><b>Notes</b> ${esc(note)}</p>` : ""}
      ${post ? "" : `<p class="pl-lab">${note ? "More notes" : "Notes"}</p>${lines(note ? 4 : 6)}`}
    </section>`;
  }).join("");
  if (!post) return head + watches + `<p class="pl-foot">Training suggestions are in the Post-Game view after the match.</p>`;
  const f = d.focus, pr = (d.priority || "").trim();
  let tail = "";
  if (f === 0 || f === 1) {
    tail += `<p class="pl-focus"><b>Training focus</b> Watch ${f + 1}</p>`;
    const cur = currentOpt(f);
    if (cur) { const p = cur.o, dr = drillOf(p.url);
      tail += `<section class="pl-sugg"><h3>Suggested training activity: ${esc(optName(p))}</h3>
      ${dr ? `<img class="pl-drill" src="${esc(window.FSCSheet.printSrc({ img: dr.img }))}" alt="">` : ""}
      ${p.setup ? `<p><b>Setup</b> ${esc(cap1(p.setup))}</p>` : ""}${p.rule ? `<p><b>Rule</b> ${esc(cap1(p.rule))}</p>` : ""}${p.ask ? `<p><b>Ask the players</b> ${esc(p.ask)}</p>` : ""}</section>`; }
  }
  tail += pr ? `<section class="pl-prio"><h3>Next session priority</h3><p>${esc(pr)}</p></section>`
    : `<section class="pl-prio"><h3>Next session priority</h3>${lines(4)}</section>`;
  return head + watches + tail;
}
function printNow() {
  $("moPrint").innerHTML = printHTML();
  const imgs = [...$("moPrint").querySelectorAll("img")].filter(i => !i.complete);
  let fired = false, left = imgs.length;
  const go = () => { if (!fired) { fired = true; window.print(); } };
  if (!left) return go();
  imgs.forEach(i => { i.onload = i.onerror = () => { if (--left <= 0) go(); }; });
  setTimeout(go, 2500);
}
window.addEventListener("beforeprint", () => { if (card) $("moPrint").innerHTML = printHTML(); });

/* ---------- Retry a saved copy ---------- */
// The suggestion on screen (name and level), to tell the coach when reading the sheet again changes it.
const suggKey = () => { if (!card || view !== "post" || (draft.focus !== 0 && draft.focus !== 1)) return null;
  const c = currentOpt(draft.focus); return c ? { name: optName(c.o), level: c.o.level || "" } : null; };
// A block already added to the next session (Build my session) is never changed from here.
const pinFor = f => { try { const p = JSON.parse(localStorage.getItem("fsc-s-pin")); return p && p.card === card.id && p.watch === String(f + 1) ? p : null; } catch (e) { return null; } };
function noteChange(before, what) {
  const after = suggKey();
  if (!before || !after || (before.name === after.name && before.level === after.level)) return;
  const pin = pinFor(draft.focus);
  suggNote = `<p class="mowhy mochange">The suggestion changed with ${what}: now ${esc(after.name)}${after.level ? " (" + esc(after.level) + ")" : ""}, before ${esc(before.name)}${before.level ? " (" + esc(before.level) + ")" : ""}.${pin ? ` The block already in your next session (${esc(pin.name)}) stays as it is until you change it there.` : ""}</p>`;
  renderSugg();
}
// Reads again only the tabs that came from the saved copy. Notes, ratings, focus and priority stay as they are.
function retrySources() {
  if (retrying) return;
  const jobs = [], before = suggKey(), hadCards = SRC.cards.from === "saved", hadOpts = SRC.opts.from === "saved";
  if (SRC.cards.from === "saved") jobs.push(load(true).then(c => { if (SRC.cards.from === "sheet") CARDS = c; }));
  if (SRC.opts.from === "saved") jobs.push(loadOpts(true).then(o => { if (SRC.opts.from === "sheet") OPTS = o; }));
  if (!jobs.length) return;
  retrying = true; paintBackup(); if (view === "post") renderSugg();
  Promise.all(jobs).then(() => {
    retrying = false;
    if (hadCards && SRC.cards.from === "sheet" && card) {
      card = CARDS.find(x => x.id === card.id) || card;   // the same card from the sheet; the draft in memory is kept
      syncPickers(card); render();
    } else { paintBackup(); if (view === "post") renderSugg(); }
    const back = [hadCards && SRC.cards.from === "sheet" && "observation cards", hadOpts && SRC.opts.from === "sheet" && "training suggestions"].filter(Boolean);
    const still = [SRC.cards.from === "saved" && "observation cards", SRC.opts.from === "saved" && "training suggestions"].filter(Boolean);
    status((back.length ? `Read from the club sheet: ${back.join(" and ")}. ` : "") + (still.length ? `The club sheet still can't be read: the saved copy is still used for ${still.join(" and ")}.` : ""));
    noteChange(before, "the club sheet");
  });
}
document.addEventListener("click", e => { if (e.target.closest("[data-srcretry]")) retrySources(); });

/* ---------- Start ---------- */
$("crumbs").innerHTML = `<span>Match Observation</span>`;
Promise.all([load(), loadOpts(), loadLib()]).then(([cards, opts]) => {
  OPTS = opts;
  CARDS = cards;
  if (!CARDS.length) { $("moEmpty").hidden = false; $("moEmpty").textContent = "No observation cards yet."; $("moPick").hidden = true; return; }
  route();
});
}
