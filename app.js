{
const CFG = window.CONFIG || {};
const ORDER = ["Technical","Rondo","Possession Game","Position Game","Situation Game","Game","Finishing"];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const fold = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const grid = $("grid"), chips = $("chips"), q = $("q"), lb = $("lb");
let EX = [], cat = "";

if (CFG.club) { $("clubName").textContent = CFG.club; $("footClub").textContent = CFG.club; }

// Downloads and zoom always use the original diagram.
const imgSrc = e => window.FSCSheet.imgSrc(e);
// How wide a card's diagram shows: 1 column under 580 px, then 2, 3 and 4 columns (styles.css .grid).
const CARD_SIZES = "(max-width: 579px) 90vw, (max-width: 910px) calc(45vw - 10px), (max-width: 1221px) calc(30vw - 14px), 287px";

// Turns a YouTube or Google Drive link into an embeddable player.
function embed(url) {
  // A video file uploaded to the repository (e.g. "rondo-4v1.mp4").
  if (!/^https?:\/\//i.test(url)) return /^[\w.\-\/ ]+\.(mp4|webm|mov|m4v)$/i.test(url) ? { type: "video", src: encodeURI(url) } : null;
  let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) return { type: "iframe", src: "https://www.youtube-nocookie.com/embed/" + m[1] };
  m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/i);
  if (m) return { type: "iframe", src: "https://drive.google.com/file/d/" + m[1] + "/preview" };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { type: "video", src: url };
  return { type: "link", src: url };
}

// A real video (YouTube, Google Drive or a video file) as opposed to a link to a web page or plain text in the video column.
const hasVideo = e => e.media?.type === "iframe" || e.media?.type === "video";

/* ---------- Filters: players available, age group, objective, with video ---------- */
// Ages and player numbers are read by the shared adapter, the same way on every page.
const AGES = window.FSCSheet.AGES;
const F = { players: "", age: "", obj: "", vid: false };
function renderFilters() {
  const box = $("filters"), opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  const sel = (id, label, first, opts) => `<label class="fsel"><span>${label}</span><select id="${id}">${opt("", first)}${opts}</select></label>`;
  let h = "";
  if (EX.some(e => e.playerRange)) {
    const max = Math.max(...EX.map(e => e.playerRange?.[0] || 0), 12);
    let o = ""; for (let n = 2; n <= Math.min(max + 4, 30); n++) o += opt(n, n + " players");
    h += sel("fPlayers", "I have", "Any number", o);
  }
  if (EX.some(e => e.ageRange)) h += sel("fAge", "Age group", "All ages", AGES.map(a => opt(a[0], a[0])).join(""));
  const objs = [...new Set(EX.flatMap(e => e.objs))].sort((a, b) => a.localeCompare(b));
  if (objs.length) h += sel("fObj", "Objective", "Any objective", objs.map(o => opt(o, o)).join(""));
  if (EX.some(hasVideo)) h += `<label class="fchk"><input type="checkbox" id="fVid"${F.vid ? " checked" : ""}> With video <small>${EX.filter(hasVideo).length}</small></label>`;
  if (h) h += `<button type="button" class="fclear" id="fClear" hidden>Clear filters</button>`;
  box.innerHTML = h; box.hidden = !h;
  // A refresh can remove a column or an option. Never apply a filter the coach can no longer see.
  [["fPlayers", "players"], ["fAge", "age"], ["fObj", "obj"]].forEach(([id, k]) => {
    const s = $(id);
    if (!s) { F[k] = ""; return; }
    if (k === "obj" && F.obj && !objs.includes(F.obj)) {
      F.obj = objs.find(o => fold(o) === fold(F.obj)) || "";
    }
    s.value = F[k];
    if (!s.value) s.value = F[k] = "";
    s.addEventListener("change", () => { F[k] = s.value; render(); });
  });
  const fv = $("fVid");
  if (fv) fv.addEventListener("change", () => { F.vid = fv.checked; render(); });
  else F.vid = false;
  const cl = $("fClear"); if (cl) cl.addEventListener("click", () => { F.players = F.age = F.obj = ""; F.vid = false; renderFilters(); render(); q.focus(); });
}

// Pitch-side summary: the key facts a coach needs before reading the full description.
function facts(e) {
  return [["Players", e.players], ["Age", e.age], ["Space", e.space], ["Duration", e.dur], ["Equipment", e.equip], ["Objective", e.obj]].filter(f => f[1]);
}

function cats() {
  const present = [...new Set(EX.map(e => e.cat))];
  return ORDER.filter(c => present.includes(c)).concat(present.filter(c => !ORDER.includes(c)));
}

function renderChips() {
  const counts = {}; EX.forEach(e => counts[e.cat] = (counts[e.cat] || 0) + 1);
  chips.innerHTML = [["", "All", EX.length]].concat(cats().map(c => [c, c, counts[c]]))
    .map(([v, l, n]) => `<button type="button" class="chip" data-cat="${esc(v)}" aria-pressed="${v === cat}">${esc(l)}<small>${n}</small></button>`).join("");
}

function render() {
  const t = fold(q.value.trim());
  const matches = window.FSCSheet.filters.matching(F);
  const list = EX.filter(e => (!cat || e.cat === cat) && matches(e) &&
    (!F.vid || hasVideo(e)) && (!t || e.searchText.includes(t)));
  const cl = $("fClear"); if (cl) cl.hidden = !(F.players || F.age || F.obj || F.vid);
  $("count").textContent = list.length + (list.length === 1 ? " exercise" : " exercises");
  $("empty").hidden = list.length > 0;
  $("empty").textContent = "No exercises match your search.";
  cards.show(list);
}

function cardHTML(e) {
  return `<article class="card">
    <button type="button" class="thumb" data-view="${e.i}" aria-label="Preview ${esc(e.name)}">${imgSrc(e) ? `<img ${window.FSCSheet.pic(e, CARD_SIZES)} alt="${esc(e.name)}" loading="lazy" decoding="async">` : ""}</button>
    <div class="info"><h3 class="ttl">${esc(e.name)}</h3>
      <div class="tags"><span class="cat">${esc(e.cat)}</span>${hasVideo(e) ? '<span class="badge">▶ Video</span>' : ""}</div>
      ${e.players || e.dur ? `<p class="meta">${[e.players && esc(e.players) + " players", e.dur && esc(e.dur)].filter(Boolean).join(" · ")}</p>` : ""}
      <div class="acts"><button type="button" class="btn ghost" data-view="${e.i}" aria-label="View ${esc(e.name)}">View</button>${imgSrc(e) ? `<a class="btn" aria-label="Download ${esc(e.name)}" href="${esc(imgSrc(e))}" download="${esc(e.img.split("/").pop())}">Download</a>` : ""}</div>
    </div></article>`;
}

// Always search and count the entire library. Draw the first rows immediately,
// then yield between batches. New results cancel the previous work.
function cardGrid(element, batchSize) {
  let current = [], cursor = 0, frame = null;
  function append(end) {
    element.insertAdjacentHTML("beforeend", current.slice(cursor, end).map(cardHTML).join(""));
    cursor = end;
  }
  function next() {
    append(Math.min(cursor + batchSize, current.length));
    frame = cursor < current.length ? requestAnimationFrame(next) : null;
  }
  function show(list) {
    // A refresh creates new records even if IDs are unchanged.
    if (list.length === current.length && list.every((e, i) => e === current[i])) return;
    if (frame !== null) cancelAnimationFrame(frame);
    current = list;
    cursor = 0;
    element.textContent = "";
    next();
  }
  function returnButton(id) {
    // A direct or resumed link can target a card well below the first batch.
    const index = current.findIndex(e => e.id === id);
    if (index < 0) return null;
    if (index >= cursor) append(index + 1);
    return element.querySelector(`button.btn[data-view="${current[index].i}"]`);
  }
  return { show, returnButton };
}
const cards = cardGrid(grid, 36);

// Keep the search in this tab only. Back also works without session storage.
function libraryState(id) {
  return { id, cat, search: q.value, filters: { ...F } };
}
$("lbBuild")?.addEventListener("click", () => {
  try { sessionStorage.setItem("fsc-library-return", JSON.stringify(libraryState(shownId))); } catch {}
});
function restoreLibrary() {
  try {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const state = history.state?.library || (new URLSearchParams(location.search).has("resume")
      && JSON.parse(sessionStorage.getItem("fsc-library-return")));
    if (state?.id !== id) return;
    cat = state.cat; q.value = state.search;
    Object.assign(F, state.filters);
  } catch {} // A direct link still opens the exercise.
}
function openLb(e) {
  const build = $("lbBuild");
  if (build) {
    const params = new URLSearchParams({ exercise: e.id });
    for (const key of ["age", "players", "obj"]) if (F[key]) params.set(key, F[key]);
    build.href = "sessions.html?" + params + "#build";
    build.hidden = !e.id;
  }
  $("lbTtl").textContent = e.name; $("lbCat").textContent = e.cat;
  const src = imgSrc(e);
  // Reuse the 960px preview for large JPGs. WebP originals can be smaller than the JPG preview.
  const img = $("lbImg");
  const preview = /\.jpe?g$/i.test(e.img) && window.FSCSheet.thumbsOf(e.img)?.w > 960
    ? window.FSCSheet.printCopy(e) : src;
  img.dataset.full = src;
  img.alt = e.name; img.hidden = !src;
  img.onerror = preview === src ? null : () => { img.onerror = null; img.src = src; };
  if (src) img.src = preview; else img.removeAttribute("src");
  const dl = $("lbDl"); dl.hidden = !src; dl.href = src; dl.setAttribute("download", e.img.split("/").pop());
  const fx = facts(e);
  $("lbFacts").innerHTML = fx.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  $("lbFacts").hidden = !fx.length;
  $("lbDesc").innerHTML = e.desc ? `<p class="desc">${esc(e.desc)}</p>` : `<p class="muted">No description yet for this exercise.</p>`;
  const v = e.media;
  let h = "";
  if (v && v.type === "iframe") h = `<div class="video"><iframe src="${esc(v.src)}" title="Video: ${esc(e.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div><p class="vlink"><a href="${esc(e.vid)}" target="_blank" rel="noopener">Open video in a new tab ↗</a></p>`;
  else if (v && v.type === "video") h = `<div class="video"><video controls preload="metadata" playsinline src="${esc(v.src)}"></video></div>`;
  // Without a video the video section is not shown; a link to a web page is offered as a related page, not as a video.
  $("lbVid").innerHTML = h;
  $("lbVidSec").hidden = !h;
  const link = v?.type === "link" ? v.src : "";
  $("lbLink").innerHTML = link ? `<a href="${esc(link)}" target="_blank" rel="noopener">Related page ↗</a>` : "";
  $("lbLinkSec").hidden = !link;
  if (!lb.classList.contains("open")) opener = document.activeElement;
  shownId = e.id;
  lb.classList.add("open"); lb.removeAttribute("aria-hidden"); lb.scrollTop = 0; document.body.style.overflow = "hidden";
  setBackground(true); $("lbClose").focus();
  history.replaceState({ library: libraryState(e.id) }, "", "#" + encodeURIComponent(e.id || e.i));
}
function closeLb() {
  if (!lb.classList.contains("open")) return;
  if (!opener || !document.contains(opener)) opener = cards.returnButton(shownId) || q;
  shownId = null;
  lb.classList.remove("open"); lb.setAttribute("aria-hidden", "true"); $("lbVid").innerHTML = ""; document.body.style.overflow = "";
  setBackground(false);
  history.replaceState(null, "", location.pathname + location.search);
  // Back to the card the coach opened it from; search and filters are untouched.
  if (opener && document.contains(opener)) opener.focus();
  opener = null;
}
// While the exercise is open, the page behind can't be reached with the keyboard or a screen reader.
let opener = null, shownId = null, opened = false;
const BACK = () => [...document.body.children].filter(el => el !== lb && el.tagName !== "SCRIPT" && !el.classList.contains("zoomv"));
function setBackground(off) { BACK().forEach(el => { if (off) el.setAttribute("inert", ""); else el.removeAttribute("inert"); }); }
// Tab and Shift+Tab stay inside the open exercise.
lb.addEventListener("keydown", ev => {
  if (ev.key !== "Tab" || document.querySelector(".zoomv")) return;
  const f = [...lb.querySelectorAll('a[href], button:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"]), summary')].filter(el => !el.closest("[hidden]") && el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
});

chips.addEventListener("click", ev => { const b = ev.target.closest(".chip"); if (!b) return; cat = b.dataset.cat;
  chips.querySelectorAll(".chip").forEach(chip => chip.setAttribute("aria-pressed", chip === b));
  render(); });
q.addEventListener("input", render);
grid.addEventListener("click", ev => { const v = ev.target.closest("[data-view]"); if (v) openLb(EX[+v.dataset.view]); });
$("lbClose").addEventListener("click", closeLb);
lb.addEventListener("click", ev => { if (ev.target === lb) closeLb(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && lb.classList.contains("open")) closeLb(); });

// The library comes from the shared adapter (sheet.js), so it reads the sheet exactly like the other pages.
function apply(L) {
  if (!opened) restoreLibrary();
  // Normalize the searchable text and video once per library update, not on every keystroke.
  EX = L.visible.map((e, i) => ({ ...e, i, media: e.vid ? embed(e.vid) : null,
    searchText: fold(e.name + " " + e.cat + " " + e.obj + " " + e.desc) }));
  if (cat && !EX.some(e => e.cat === cat)) cat = "";
  // Counts come from the data: only real videos count as "with video".
  $("nEx").textContent = EX.length; $("nCat").textContent = cats().length; $("nVid").textContent = EX.filter(hasVideo).length;
  renderChips(); renderFilters(); render();
  window.FSCSheet.syncLine($("libSync"), L);
}
function load(fresh) {
  $("count").textContent = "Loading exercises…"; $("empty").hidden = true;
  (fresh ? window.FSCSheet.refreshLibrary() : window.FSCSheet.library()).then(L => {
    if (!fresh) apply(L);                     // after a refresh, "fsc:library" below has already shown it
    if (!opened) { opened = true; openFromHash(L); }
  }).catch(err => {
    $("count").textContent = "";
    $("empty").hidden = false;
    $("empty").innerHTML = `Couldn't load the library: ${esc(window.FSCSheet.why(err))}. <button type="button" class="btn ghost" id="libRetry">Try again</button>`;
  });
}
$("empty").addEventListener("click", ev => { if (ev.target.closest("#libRetry")) load(true); });
// After Refresh: the newest list. Search, category and filters stay; an exercise that is no longer published closes.
window.addEventListener("fsc:library", ev => {
  apply(ev.detail);
  if (shownId && !EX.some(e => e.id === shownId)) closeLb();
});
// A link to one exercise (library.html#<id>): open it if it's published; never show one that is hidden in the sheet.
function openFromHash(L) {
  const h = location.hash.slice(1); if (!h) return;
  const rec = L.resolve(h), hit = rec && rec.visible && EX.find(e => e.id === rec.id);
  if (hit) {
    openLb(hit);
    opener = null; // Resolve the return target when closing, after cards have drawn.
    return;
  }
  const box = document.createElement("p");
  box.className = "note libnote"; box.setAttribute("role", "status");
  box.textContent = rec ? "That exercise isn't published in the library right now. Here are the exercises that are."
    : "We couldn't find that exercise in the library. It may have been renamed or removed.";
  $("count").before(box);
  history.replaceState(null, "", location.pathname + location.search);
}
load();
}
