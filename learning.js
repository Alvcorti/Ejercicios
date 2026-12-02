{
const C = window.CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
if (C.club) { $("clubName").textContent = C.club; $("footClub").textContent = C.club; }
const SC = window.SCENES || {};
const { sceneSVG, legendHTML } = window.FSCBoard;
const num = i => String(i + 1).padStart(2, "0");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("fsc-lp-" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("fsc-lp-" + k, JSON.stringify(v)); } catch (e) {} },
};
let L = { modules: [], quiz: [] };

// Description: blank lines split paragraphs; a paragraph starting "Key actions:" becomes a checklist.
function descHTML(text) {
  return String(text || "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const m = p.match(/^key actions\s*:\s*(.*)$/is);
    if (m) return `<h4 class="ka">Key actions</h4><ul class="checks">${m[1].split(/;\s*/).map(x => x.replace(/\.$/, "").trim()).filter(Boolean)
      .map(x => `<li>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</li>`).join("")}</ul>`;
    return `<p>${esc(p).replace(/\n/g, "<br>")}</p>`;
  }).join("");
}

// YouTube, Google Drive or a video file in the repository.
function videoHTML(url, title) {
  url = String(url || "").trim();
  if (!url) return `<div class="novideo"><b>Video coming soon</b><span>Add the link in the "Video (link)" column of the Modules tab.</span></div>`;
  let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (m) return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
  m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/i);
  if (m) return `<div class="video"><iframe src="https://drive.google.com/file/d/${m[1]}/preview" title="${esc(title)}" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe></div>`;
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) && (/^https:\/\//i.test(url) || /^[\w.\-\/ ]+$/.test(url)))
    return `<div class="video"><video controls preload="metadata" playsinline src="${esc(encodeURI(url))}"></video></div>`;
  if (/^https:\/\//i.test(url)) return `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Watch the video ↗</a>`;
  return `<div class="novideo"><b>Video coming soon</b></div>`;
}

/* ---------- Path overview: one block per pillar ---------- */
const PILLAR_NOTE = { Tactical: "How we play: our game model in and out of possession.", Technical: "The individual skills with the ball.",
  Psychosocial: "The person behind the player: team, confidence, respect and responsibility.", Physical: "Moving well and staying fit to play our way." };
const where = m => { const p = L.pillars.find(p => p.modules.includes(m)); return { p, i: p ? p.modules.indexOf(m) : 0 }; };
function renderPath() {
  $("pathList").innerHTML = L.pillars.map(p => `<li class="pillar"><div class="pillhead"><h3>${esc(p.name)}</h3><span>${p.modules.length} module${p.modules.length === 1 ? "" : "s"}</span>${PILLAR_NOTE[p.name] ? `<p>${esc(PILLAR_NOTE[p.name])}</p>` : ""}</div>
    <ol class="path">${p.modules.map((m, i) => {
      const r = store.get("quiz-" + m.id), qn = L.quiz.filter(q => q.module === m.id).length;
      const first = (m.desc.split(/(?<=\.)\s/)[0] || "").trim();
      const status = r && qn ? `<span class="done${r.score === r.total ? " full" : ""}">Quiz ${r.score}/${r.total}</span>` : "";
      return `<li><a href="#m-${esc(m.id)}/concept"><span class="pn">${num(i)}</span><span class="pt"><b>${esc(m.title)}</b><span>${esc(first)}</span></span>${status}<span class="go" aria-hidden="true">→</span></a></li>`;
    }).join("")}</ol></li>`).join("");
}

/* ---------- Module ---------- */
let answers = {};
function renderModule(m) {
  const { p, i } = where(m);
  $("modNum").textContent = (p ? p.name + " · " : "") + "Module " + num(i);
  $("modTitle").textContent = m.title;
  $("modUsed").hidden = !m.usedIn;
  $("modUsed").innerHTML = m.usedIn ? `<b>Used in the curriculum:</b> ${esc(m.usedIn)}` : "";
  $("modDesc").innerHTML = descHTML(m.desc);
  const s = SC[m.board];
  $("modBoard").parentElement.hidden = !s;
  $("modBoard").innerHTML = s ? sceneSVG(m.board, true) : "";
  $("modZone").innerHTML = s ? `<i class="lz"></i>${esc(s.label)}` : "";
  $("modLegend").hidden = !s;
  $("modLegend").innerHTML = legendHTML();
  $("modVideo").innerHTML = videoHTML(m.video, m.title);
  answers = {};
  renderQuiz(m);
}

/* ---------- The three parts of a module ---------- */
const PARTS = [["concept", "Concept"], ["lesson", "Lesson"], ["quiz", "Quiz"]];
function showPart(m, part) {
  $("partConcept").hidden = part !== "concept";
  $("partLesson").hidden = part !== "lesson";
  $("partQuiz").hidden = part !== "quiz";
}

function renderQuiz(m) {
  const qs = L.quiz.filter(q => q.module === m.id);
  if (!qs.length) { $("modQuiz").innerHTML = `<p class="note">No questions yet. Add them in the Quiz tab with this module's ID: <b>${esc(m.id)}</b>.</p>`; return; }
  const done = Object.keys(answers).length, score = qs.filter((q, k) => answers[k] === q.correct).length;
  $("modQuiz").innerHTML = qs.map((q, k) => {
    const a = answers[k], answered = a !== undefined;
    return `<div class="qcard${answered ? (a === q.correct ? " ok" : " ko") : ""}"><p class="qq"><span>${k + 1}</span>${esc(q.q)}</p>
      <div class="opts">${q.opts.map((o, j) => {
        const cls = answered ? (j === q.correct ? " right" : j === a ? " wrong" : " dim") : "";
        return `<button type="button" class="opt${cls}" data-q="${k}" data-o="${j}"${answered ? " disabled" : ""}><b>${"ABCD"[j]}</b>${esc(o)}</button>`;
      }).join("")}</div>
      ${answered ? `<p class="why"><b>${a === q.correct ? "Correct." : "Not quite."}</b> ${esc(q.why)}</p>` : ""}</div>`;
  }).join("") + (done === qs.length
    ? `<div class="qscore"><div><b>${score}/${qs.length}</b><span>${score === qs.length ? "Perfect, you have this module covered." : "Go back to the concept and the lesson, then try again."}</span></div><button type="button" class="btn" id="qRetry">Try again</button></div>`
    : `<p class="note">${done}/${qs.length} answered</p>`);
}

$("modQuiz").addEventListener("click", e => {
  const m = current(); if (!m) return;
  if (e.target.closest("#qRetry")) { answers = {}; renderQuiz(m); return; }
  const b = e.target.closest(".opt"); if (!b || b.disabled) return;
  answers[+b.dataset.q] = +b.dataset.o;
  const qs = L.quiz.filter(q => q.module === m.id);
  renderQuiz(m);
  if (Object.keys(answers).length === qs.length) {
    store.set("quiz-" + m.id, { score: qs.filter((q, k) => answers[k] === q.correct).length, total: qs.length });
  }
});

/* ---------- Routing ---------- */
const parseHash = () => { const r = location.hash.match(/^#m-([^/]+)(?:\/(concept|lesson|quiz))?$/) || []; return { id: decodeURIComponent(r[1] || ""), part: r[2] || "concept" }; };
function current() { const { id } = parseHash(); return L.modules.find(m => m.id === id); }
let shown = null;
function route() {
  const m = current();
  $("pathView").hidden = !!m; $("moduleView").hidden = !m;
  if (m) {
    const { p, i } = where(m);
    const part = parseHash().part, label = PARTS.find(x => x[0] === part)[1];
    $("crumbs").innerHTML = `<span>Learning Path</span><b>›</b><span>${esc(p ? p.name : "")}</span><b>›</b><span>${num(i)} ${esc(m.title)}</span><b>›</b><strong>${label}</strong>`;
    if (shown !== m) { renderModule(m); shown = m; }
    else if (part === "quiz") renderQuiz(m);
    showPart(m, part);
  } else {
    $("crumbs").innerHTML = `<strong>Learning Path</strong>`;
    shown = null;
    renderPath();
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
$("crumbs").innerHTML = `<span>Learning Path</span>`;
window.FSCSheet.learning().then(data => {
  L = data;
  if (!L.modules.length) { $("lpEmpty").hidden = false; $("lpEmpty").textContent = "No modules yet."; return; }
  route();
});
}
