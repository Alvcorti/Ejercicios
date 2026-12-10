{
const CFG = window.CONFIG || {};
const ORDER = ["Technical","Rondo","Possession Game","Position Game","Situation Game","Game","Finishing"];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const fold = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const grid = $("grid"), chips = $("chips"), q = $("q"), lb = $("lb");
let EX = [], cat = "";

if (CFG.club) { $("clubName").textContent = CFG.club; $("footClub").textContent = CFG.club; }

// CSV parser that handles quotes, commas and line breaks inside cells.
function parseCSV(text) {
  const rows = []; let row = [], cell = "", i = 0, inQ = false;
  while (i < text.length) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
    i++;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function toExercises(rows) {
  const head = rows.shift().map(h => fold(h.trim()));
  const col = name => head.findIndex(h => h.startsWith(name));
  const col2 = (a, b) => { const k = col(a); return k >= 0 ? k : col(b); };
  const c = { name: col2("ejercicio", "exercise"), cat: col2("categoria", "category"), img: col2("imagen", "image"), desc: col2("descripcion", "description"), vid: col("video"), vis: col("visible"),
    players: col2("jugadores", "players"), age: col2("edad", "age"), obj: col2("objetivo", "objective"),
    space: col2("espacio", "space"), equip: col2("material", "equipment"), dur: col2("duracion", "duration") };
  const get = (r, k) => (k >= 0 ? (r[k] || "") : "").trim();
  return rows.map((r, i) => ({
    i,
    name: (r[c.name] || "").trim(),
    cat: (r[c.cat] || "").trim() || "Other",
    img: (r[c.img] || "").trim(),
    desc: (r[c.desc] || "").trim(),
    vid: (r[c.vid] || "").trim(),
    players: get(r, c.players), age: get(r, c.age), obj: get(r, c.obj),
    space: get(r, c.space), equip: get(r, c.equip), dur: get(r, c.dur),
    visible: c.vis < 0 || fold((r[c.vis] || "yes").trim()) !== "no"
  })).filter(e => e.name && e.visible);
}

const imgSrc = e => !e.img ? "" : /^https:\/\//i.test(e.img) ? e.img : encodeURI(e.img);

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

/* ---------- Filters: players available, age group, objective ---------- */
const AGES = [["U7-U8", 7, 8], ["U9-U10", 9, 10], ["U11-U12", 11, 12], ["U13-U14", 13, 14], ["U15-U19", 15, 19]];
const F = { players: "", age: "", obj: "" };
// "10", "8-12", "8+" → smallest number of players the drill needs.
const minPlayers = s => { const m = String(s).match(/\d+/); return m ? +m[0] : null; };
// "U9-U12", "U11", "U9+", "All" → [from, to] ages; null when not set.
function ageRange(s) {
  s = fold(s); if (!s) return null;
  if (/all|todas|todos/.test(s)) return [0, 99];
  const n = (s.match(/\d+/g) || []).map(Number); if (!n.length) return null;
  return [n[0], /\+/.test(s) ? 99 : n.length > 1 ? n[n.length - 1] : n[0]];
}
const objectives = e => e.obj.split(/[,;/]/).map(x => x.trim()).filter(Boolean);
function passes(e) {
  if (F.players) { const p = minPlayers(e.players); if (p === null || p > +F.players) return false; }
  if (F.age) { const r = ageRange(e.age), a = AGES.find(x => x[0] === F.age); if (!r || r[1] < a[1] || r[0] > a[2]) return false; }
  if (F.obj && !objectives(e).some(o => fold(o) === fold(F.obj))) return false;
  return true;
}
function renderFilters() {
  const box = $("filters"), opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  const sel = (id, label, first, opts) => `<label class="fsel"><span>${label}</span><select id="${id}">${opt("", first)}${opts}</select></label>`;
  let h = "";
  if (EX.some(e => minPlayers(e.players) !== null)) {
    const max = Math.max(...EX.map(e => minPlayers(e.players) || 0), 12);
    let o = ""; for (let n = 2; n <= Math.min(max + 4, 30); n++) o += opt(n, n + " players");
    h += sel("fPlayers", "I have", "Any number", o);
  }
  if (EX.some(e => ageRange(e.age))) h += sel("fAge", "Age group", "All ages", AGES.map(a => opt(a[0], a[0])).join(""));
  const objs = [...new Set(EX.flatMap(objectives))].sort((a, b) => a.localeCompare(b));
  if (objs.length) h += sel("fObj", "Objective", "Any objective", objs.map(o => opt(o, o)).join(""));
  if (h) h += `<button type="button" class="fclear" id="fClear" hidden>Clear filters</button>`;
  box.innerHTML = h; box.hidden = !h;
  [["fPlayers", "players"], ["fAge", "age"], ["fObj", "obj"]].forEach(([id, k]) => { const s = $(id); if (s) { s.value = F[k]; s.addEventListener("change", () => { F[k] = s.value; render(); }); } });
  const cl = $("fClear"); if (cl) cl.addEventListener("click", () => { F.players = F.age = F.obj = ""; renderFilters(); render(); });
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
  const list = EX.filter(e => (!cat || e.cat === cat) && passes(e) && (!t || fold(e.name + " " + e.cat + " " + e.obj + " " + e.desc).includes(t)));
  const cl = $("fClear"); if (cl) cl.hidden = !(F.players || F.age || F.obj);
  $("count").textContent = list.length + (list.length === 1 ? " exercise" : " exercises");
  $("empty").hidden = list.length > 0;
  $("empty").textContent = "No exercises match your search.";
  grid.innerHTML = list.map(e => `<article class="card">
    <button type="button" class="thumb" data-view="${e.i}" aria-label="View ${esc(e.name)}">${imgSrc(e) ? `<img src="${esc(imgSrc(e))}" alt="${esc(e.name)}" loading="lazy">` : ""}</button>
    <div class="info"><h3 class="ttl">${esc(e.name)}</h3>
      <div class="tags"><span class="cat">${esc(e.cat)}</span>${e.vid ? '<span class="badge">▶ Video</span>' : ""}</div>
      ${e.players || e.dur ? `<p class="meta">${[e.players && esc(e.players) + " players", e.dur && esc(e.dur)].filter(Boolean).join(" · ")}</p>` : ""}
      <div class="acts"><button type="button" class="btn ghost" data-view="${e.i}">View</button>${imgSrc(e) ? `<a class="btn" href="${esc(imgSrc(e))}" download="${esc(e.img.split("/").pop())}">Download</a>` : ""}</div>
    </div></article>`).join("");
}

function openLb(e) {
  $("lbTtl").textContent = e.name; $("lbCat").textContent = e.cat;
  const src = imgSrc(e);
  $("lbImg").src = src; $("lbImg").alt = e.name; $("lbImg").hidden = !src;
  const dl = $("lbDl"); dl.hidden = !src; dl.href = src; dl.setAttribute("download", e.img.split("/").pop());
  const fx = facts(e);
  $("lbFacts").innerHTML = fx.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  $("lbFacts").hidden = !fx.length;
  $("lbDesc").innerHTML = e.desc ? `<p class="desc">${esc(e.desc)}</p>` : `<p class="muted">No description yet for this exercise.</p>`;
  const v = e.vid ? embed(e.vid) : null;
  let h = `<p class="muted">No video yet for this exercise.</p>`;
  if (v && v.type === "iframe") h = `<div class="video"><iframe src="${esc(v.src)}" title="Video: ${esc(e.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div><p class="vlink"><a href="${esc(e.vid)}" target="_blank" rel="noopener">Open video in a new tab ↗</a></p>`;
  else if (v && v.type === "video") h = `<div class="video"><video controls preload="metadata" playsinline src="${esc(v.src)}"></video></div>`;
  else if (v) h = `<a class="btn" href="${esc(v.src)}" target="_blank" rel="noopener">Watch video ↗</a>`;
  $("lbVid").innerHTML = h;
  lb.classList.add("open"); lb.scrollTop = 0; document.body.style.overflow = "hidden"; $("lbClose").focus();
  history.replaceState(null, "", "#" + encodeURIComponent(e.img.replace(/\.[a-z]+$/i, "") || e.i));
}
function closeLb() {
  lb.classList.remove("open"); $("lbVid").innerHTML = ""; document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname + location.search);
}

chips.addEventListener("click", ev => { const b = ev.target.closest(".chip"); if (!b) return; cat = b.dataset.cat; renderChips(); render(); });
q.addEventListener("input", render);
grid.addEventListener("click", ev => { const v = ev.target.closest("[data-view]"); if (v) openLb(EX[+v.dataset.view]); });
$("lbClose").addEventListener("click", closeLb);
lb.addEventListener("click", ev => { if (ev.target === lb) closeLb(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && lb.classList.contains("open")) closeLb(); });

function load() {
  const url = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(CFG.sheetId) +
    "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(CFG.sheetName || "Ejercicios") + "&t=" + Date.now();
  fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(text => {
    if (/^\s*</.test(text)) throw new Error("private");
    EX = toExercises(parseCSV(text));
    EX.forEach((e, i) => e.i = i);
    $("nEx").textContent = EX.length; $("nCat").textContent = cats().length; $("nVid").textContent = EX.filter(e => e.vid).length;
    renderChips(); renderFilters(); render();
    const h = decodeURIComponent(location.hash.slice(1));
    const hit = h && EX.find(e => e.img.replace(/\.[a-z]+$/i, "") === h);
    if (hit) openLb(hit);
  }).catch(() => {
    $("count").textContent = "";
    $("empty").hidden = false;
    $("empty").textContent = "Couldn't load the library. Check your connection and reload the page.";
  });
}
load();
}
