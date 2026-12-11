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

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("fsc-mo-" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("fsc-mo-" + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem("fsc-mo-" + k); } catch (e) {} },
};
const blank = () => ({ notes: ["", ""], ratings: [null, null], focus: null, priority: "" });
const draftOf = id => Object.assign(blank(), store.get("draft-" + id) || {});

let CARDS = [], card = null, view = "pre", draft = blank();

/* ---------- Data: the sheet tab if it is there and has the right columns, otherwise the bundled cards ---------- */
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const clean = r => {
  const c = {}; KEYS.forEach(k => c[k] = String(r[k] || "").trim());
  if (!c.id) c.id = slug([c.age_group, c.format, c.phase, c.principle].join(" "));
  return c;
};
const valid = c => c.id && c.age_group && c.phase && c.principle && c.watch_1 && c.watch_2;
function load() {
  const bundled = (window.MATCH_OBS || []).map(clean).filter(valid);
  if (!window.FSCSheet) return Promise.resolve(bundled);
  return window.FSCSheet.rows("Match Observation").then(rows => {
    // An unknown tab name makes Google return the first tab instead, so check the columns before trusting it.
    if (!rows.length || !("watch_1" in rows[0]) || !("principle" in rows[0])) throw new Error("no tab");
    const cards = rows.map(clean).filter(valid);
    if (!cards.length) throw new Error("empty");
    return cards;
  }).catch(() => bundled);
}

/* ---------- Training ideas: "Name | Setup: … | Rule: … | Ask: …" ---------- */
function parseIdea(text) {
  const out = { name: "", setup: "", rule: "", ask: "", extra: [] };
  String(text || "").split("|").map(s => s.trim()).filter(Boolean).forEach((part, i) => {
    const m = part.match(/^(setup|organi[sz]ation|rule|ask|question|cue|coaching question)\s*:\s*(.*)$/is);
    if (!m) { if (i === 0 && !out.name) out.name = part; else out.extra.push(part); return; }
    const k = m[1].toLowerCase();
    if (k === "setup" || k.startsWith("organi")) out.setup = m[2];
    else if (k === "rule") out.rule = m[2];
    else out.ask = m[2];
  });
  return out;
}
const ideaText = p => [p.name, p.setup && "Setup: " + p.setup, p.rule && "Rule: " + p.rule, p.ask && "Ask the players: " + p.ask].filter(Boolean).join("\n");

/* ---------- Selection (age → format → phase → principle), only with options that have cards ---------- */
const uniq = a => [...new Set(a)];
const byAge = (a, b) => (AGE_ORDER.indexOf(a) + 1 || 99) - (AGE_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b);
const byPhase = (a, b) => (PHASES.indexOf(a) + 1 || 99) - (PHASES.indexOf(b) + 1 || 99);
function fill(sel, opts, cur) {
  sel.innerHTML = opts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
  sel.value = opts.includes(cur) ? cur : opts[0] || "";
  return sel.value;
}
function syncPickers(c) {
  const age = fill($("pAge"), uniq(CARDS.map(x => x.age_group)).sort(byAge), c.age_group);
  const fmts = uniq(CARDS.filter(x => x.age_group === age).map(x => x.format || "—")).sort((a, b) => (parseInt(a) || 99) - (parseInt(b) || 99));
  $("pFormatWrap").hidden = fmts.length < 2;
  const fmt = fill($("pFormat"), fmts, c.format || "—");
  const inFmt = CARDS.filter(x => x.age_group === age && (x.format || "—") === fmt);
  const phase = fill($("pPhase"), uniq(inFmt.map(x => x.phase)).sort(byPhase), c.phase);
  fill($("pPrinciple"), uniq(inFmt.filter(x => x.phase === phase).map(x => x.principle)), c.principle);
}
function pickedCard() {
  const [age, fmt, phase, pr] = ["pAge", "pFormat", "pPhase", "pPrinciple"].map(id => $(id).value);
  return CARDS.find(x => x.age_group === age && (x.format || "—") === fmt && x.phase === phase && x.principle === pr);
}
$("moPick").addEventListener("change", e => {
  // Re-run the cascade so later selectors only offer options with content, then open that card.
  const want = { age_group: $("pAge").value, format: $("pFormat").value, phase: $("pPhase").value, principle: $("pPrinciple").value };
  if (e.target.id === "pAge") { want.format = ""; want.phase = ""; want.principle = ""; }
  if (e.target.id === "pFormat") { want.phase = ""; want.principle = ""; }
  if (e.target.id === "pPhase") want.principle = "";
  syncPickers(want);
  const c = pickedCard();
  if (c) go(view, c.id);
});

/* ---------- Routing ---------- */
function parseHash() {
  const m = (location.hash || "").match(/^#(pre|post)(?:\/(.+))?$/);
  return { view: m ? m[1] : "pre", id: m && m[2] ? decodeURIComponent(m[2]) : "" };
}
function go(v, id) { const h = "#" + v + "/" + encodeURIComponent(id); if (location.hash !== h) location.hash = h; else route(); }
function route() {
  const h = parseHash();
  view = h.view;
  card = CARDS.find(x => x.id === h.id) || CARDS.find(x => x.id === store.get("last")) || CARDS[0];
  if (!card) return;
  if (h.id !== card.id) { history.replaceState(null, "", "#" + view + "/" + encodeURIComponent(card.id)); }
  store.set("last", card.id);
  draft = draftOf(card.id);
  syncPickers(card);
  render();
  if (window.__moRouted) window.scrollTo(0, 0);
  window.__moRouted = true;
}
window.addEventListener("hashchange", route);
const save = () => store.set("draft-" + card.id, draft);

/* ---------- Rendering ---------- */
function tagsHTML(c) {
  return [["Age group", c.age_group], ["Format", c.format], ["Phase", c.phase], ["Principle", c.principle]]
    .filter(x => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
}
function render() {
  const post = view === "post";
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
       <a class="btn monext" href="#post/${encodeURIComponent(card.id)}">After the game: Post-Game →</a>`;
  $("moStatus").textContent = "";
  $("moSource").textContent = card.source_reference ? "Source: " + card.source_reference : "";
}
function renderPost() {
  $("moFocus").innerHTML = [0, 1].map(i => `<button type="button" role="radio" data-focus="${i}" aria-checked="${draft.focus === i}">
      <b>Watch ${i + 1}</b><span>${esc(card["watch_" + (i + 1)])}</span></button>`).join("");
  $("moPriority").value = draft.priority || "";
  renderSugg();
}
function renderSugg() {
  const f = draft.focus, box = $("moSugg");
  if (f !== 0 && f !== 1) { box.hidden = true; box.innerHTML = ""; $("moUse").hidden = true; return; }
  const raw = card["training_idea_" + (f + 1)], p = parseIdea(raw), url = card["drill_url_" + (f + 1)];
  box.hidden = false;
  if (!String(raw || "").trim()) {
    box.innerHTML = `<p class="mokick">Suggested training activity · for Watch ${f + 1}</p><p class="mohint">There is no suggested activity for this behaviour yet. Write your own priority.</p>`;
    $("moUse").hidden = true; return;
  }
  box.innerHTML = `<p class="mokick">Suggested training activity · for Watch ${f + 1}</p>
    ${p.name ? `<h4>${esc(p.name)}</h4>` : ""}
    <dl class="moidea">
      ${p.setup ? `<div><dt>Setup</dt><dd>${esc(p.setup)}</dd></div>` : ""}
      ${p.rule ? `<div><dt>Rule</dt><dd>${esc(p.rule)}</dd></div>` : ""}
      ${p.ask ? `<div><dt>Ask the players</dt><dd>“${esc(p.ask.replace(/^["“]|["”]$/g, ""))}”</dd></div>` : ""}
      ${p.extra.map(x => `<div><dd>${esc(x)}</dd></div>`).join("")}
    </dl>
    ${url ? `<a class="molib" href="${esc(url)}" target="_blank" rel="noopener">Open the related drill in the library ↗</a>` : ""}`;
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
  draft.ratings[i] = draft.ratings[i] === v ? null : v; save();
  b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", x.dataset.val === draft.ratings[i]));
});
$("moFocus").addEventListener("click", e => {
  const b = e.target.closest("[data-focus]"); if (!b) return;
  draft.focus = +b.dataset.focus; save();   // the priority the coach wrote is kept as it is
  $("moFocus").querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", +x.dataset.focus === draft.focus));
  renderSugg();
});
$("moPriority").addEventListener("input", e => { draft.priority = e.target.value; save(); });
$("moUse").addEventListener("click", () => {
  if (draft.focus !== 0 && draft.focus !== 1) return;
  const t = ideaText(parseIdea(card["training_idea_" + (draft.focus + 1)]));
  const cur = draft.priority.trim();
  draft.priority = cur ? cur + "\n\n" + t : t;   // add below what the coach already wrote, never overwrite it
  $("moPriority").value = draft.priority; save();
  $("moPriority").focus();
  status(cur ? "Suggestion added below your text. Edit it as you like." : "Suggestion added. Edit it as you like.");
});

let clearArmed = 0;
$("moActions").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act;
  if (act === "print") return printNow();
  if (act === "copy") return copy(reportText(), "Report copied. Paste it into your game report.");
  if (act === "share") return copy(shareURL(), "Link copied. It opens this card without your notes.");
  if (act === "clear") {
    if (Date.now() - clearArmed > 4000) { clearArmed = Date.now(); b.textContent = "Tap again to clear"; status("This clears the notes, ratings and priority for this card."); return; }
    clearArmed = 0; store.del("draft-" + card.id); draft = blank(); render(); status("Draft cleared. Ready for a new observation.");
  }
});
let stT;
function status(msg) { $("moStatus").textContent = msg; clearTimeout(stT); stT = setTimeout(() => { $("moStatus").textContent = ""; }, 5000); }
function shareURL() { return location.origin + location.pathname + "#pre/" + encodeURIComponent(card.id); }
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
  L.push("MATCH OBSERVATION · " + [c.age_group, c.format].filter(Boolean).join(" · "));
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
  const head = `<div class="pl-head"><img src="logo.png" alt="" class="pl-logo"><div><div class="pl-club">${esc((window.CONFIG || {}).club || "Firebirds SC")}</div>
    <div class="pl-kick">Match Observation · ${post ? "Post-Game summary" : "Pre-Game card"}</div></div></div>
    <dl class="pl-tags">${tagsHTML(c)}</dl>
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
    const p = parseIdea(c["training_idea_" + (f + 1)]);
    if (p.name || p.setup || p.rule) tail += `<section class="pl-sugg"><h3>Suggested training activity${p.name ? ": " + esc(p.name) : ""}</h3>
      ${p.setup ? `<p><b>Setup</b> ${esc(p.setup)}</p>` : ""}${p.rule ? `<p><b>Rule</b> ${esc(p.rule)}</p>` : ""}${p.ask ? `<p><b>Ask the players</b> ${esc(p.ask)}</p>` : ""}</section>`;
  }
  tail += pr ? `<section class="pl-prio"><h3>Next session priority</h3><p>${esc(pr)}</p></section>`
    : `<section class="pl-prio"><h3>Next session priority</h3>${lines(4)}</section>`;
  return head + watches + tail;
}
function printNow() {
  $("moPrint").innerHTML = printHTML();
  const img = $("moPrint").querySelector("img");
  let fired = false;
  const go = () => { if (!fired) { fired = true; window.print(); } };
  if (img && !img.complete) { img.onload = img.onerror = go; setTimeout(go, 1500); } else go();
}
window.addEventListener("beforeprint", () => { if (card) $("moPrint").innerHTML = printHTML(); });

/* ---------- Start ---------- */
$("crumbs").innerHTML = `<span>Match Observation</span>`;
load().then(cards => {
  CARDS = cards;
  if (!CARDS.length) { $("moEmpty").hidden = false; $("moEmpty").textContent = "No observation cards yet."; $("moPick").hidden = true; return; }
  route();
});
}
