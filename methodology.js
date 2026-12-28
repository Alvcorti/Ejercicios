{
const M = window.METHODOLOGY, C = window.CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
if (C.club) { $("clubName").textContent = C.club; $("footClub").textContent = C.club; }

const CORNERS = [["tech", "Technical"], ["tac", "Tactical"], ["phys", "Physical"], ["psy", "Psychosocial"]];
const splitBar = c => `<div class="split">${c.split.map((p, i) => `<div class="c-${CORNERS[i][0]}" style="width:${p}%" title="${CORNERS[i][1]} ${p}%">${p >= 10 ? p + "%" : ""}</div>`).join("")}</div>
  <div class="legend">${CORNERS.map(([k, n], i) => `<span><i class="c-${k}"></i>${n} ${c.split[i]}%</span>`).join("")}</div>`;
const themes = c => c.themes.map((t, i) => i ? `<span>·</span> ${esc(t)}` : esc(t)).join(" ");
const remember = (key, val) => { try { localStorage.setItem("fsc-" + key, val); } catch (e) {} };
const recall = key => { try { return localStorage.getItem("fsc-" + key); } catch (e) { return null; } };
const isReview = s => /extra attention/i.test(s);


/* ---------------- Field diagrams (board.js) ---------------- */
const SC = window.SCENES || {}, SCENE_FOR = window.SCENE_FOR || {};
const { sceneSVG, legendHTML } = window.FSCBoard;
function boardButton(key, big) {
  const svg = sceneSVG(key, big);
  if (!svg) return "";
  const label = SC[key]?.label || "tactical diagram";
  return `<button type="button" class="${big ? "bigfield" : "mini"}" aria-label="Enlarge ${esc(label)}">${svg}</button>`;
}
// Restore keyboard focus only when the activated control was replaced.
function refocus(container, selector) {
  container.querySelector(selector)?.focus({ preventScroll: true });
}

/* ---------------- Session guide ---------------- */
let age = Math.min(+(recall("age") || 0), M.curriculum.length - 1), week = 0;
function ageChips(el, cur, onPick) {
  el.innerHTML = M.curriculum.map((c, i) => `<button type="button" aria-pressed="${i === cur}" data-i="${i}">${esc(c.age)}<small>${esc(c.stage)}</small></button>`).join("");
  el.onclick = e => { const b = e.target.closest("button"); if (b) { onPick(+b.dataset.i); refocus(el, '[aria-pressed="true"]'); } };
}
function renderGuide() {
  const c = M.curriculum[age];
  ageChips($("ageChips"), age, i => { age = i; week = 0; remember("age", i); renderGuide(); setHash("guide", i, 0); });
  $("ageBar").innerHTML = `<div><div class="themes">${themes(c)}</div><div class="sub">${esc(c.age)} · ${esc(c.stage)} curriculum · 12-week season</div></div><div>${splitBar(c)}</div>`;
  $("weekChips").innerHTML = c.weeks.map((w, i) => `<button type="button" aria-pressed="${i === week}" data-i="${i}" aria-label="Week ${esc(w.w)}">${esc(w.w)}</button>`).join("");
  const w = c.weeks[week];
  const vals = [w.tech, w.tac, w.phys, w.psy];
  $("weekCards").innerHTML = CORNERS.map(([k, n], i) => {
    const v = vals[i] || "";
    const parts = v.split(" · ");
    const main = parts.length > 1 ? `${esc(parts[1])}<small>${esc(parts[0])}</small>` : esc(v);
    return `<div class="corner ${k}${isReview(v) ? " review" : ""}"><div class="k"><span>${n}</span><span>${c.split[i]}%</span></div><div class="v">${isReview(v) ? "Review: areas that need extra attention" : main}</div></div>`;
  }).join("");
  $("agePrinciples").innerHTML = c.principles.map(p => `<li>${esc(p)}</li>`).join("");
  $("ageOutcomes").innerHTML = (c.outcomesNote ? `<p class="note">${esc(c.outcomesNote)}</p>` : "") +
    c.outcomes.map(g => (g.h ? `<div class="ghead">${esc(g.h)}</div>` : "") + `<ul class="checks">${g.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("");
}
// The link keeps the age group and the week, so it can be shared and survives a reload.
$("weekChips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { week = +b.dataset.i; renderGuide(); setHash("guide", age, week); refocus($("weekChips"), '[aria-pressed="true"]'); } });

/* ---------------- Game model ---------------- */
const G = M.gameModel;
$("gmIntro").textContent = G.intro.join(" ");
// Each identity trait: what it means, what the coach sees on the field, a question for the player and an example of feedback.
$("identity").innerHTML = G.identity.map((x, i) => `<div class="idcard"><div class="num">0${i + 1}</div><h3>${esc(x.h)}</h3><p>${esc(x.d)}</p>
  ${x.see ? `<dl class="idcoach"><div><dt>What you see</dt><dd>${esc(x.see)}</dd></div><div><dt>Ask the player</dt><dd>“${esc(x.ask)}”</dd></div><div><dt>Say it</dt><dd>“${esc(x.say)}”</dd></div></dl>` : ""}</div>`).join("");
$("legendBar").innerHTML = legendHTML();

// The detailed cards for each phase, in the same order as the phase card buttons.
const details = i => [G.attacking, G.transDefend, G.defending, G.transAttack][i] || [];
const PH_COL = ["#c8102e", "#6b6b6b", "#141414", "#e8a33d"];
let phase = 0, sub = 0;
// Each phase shows only what belongs to it: principles for attacking/defending, the matching transition for the transition phases.
function phaseLayout() {
  $("prTitle").textContent = G.phases[phase].name + " principles";
  renderFlow();
  renderDecisions();
}

/* Coaching decisions: in the transition phases, the coach reads a situation, chooses and sees the club's answer. */
const DEC = G.decisions || {};
let picked = {};
function renderDecisions() {
  const list = phase === 1 ? DEC.lose : phase === 3 ? DEC.win : null;
  $("decBlock").hidden = !list;
  if (!list) return;
  $("decList").innerHTML = list.map((d, i) => {
    const k = phase + "-" + i, p = picked[k], done = p !== undefined, ok = p === d.ans;
    return `<article class="dcard">
      ${boardButton(done ? d.s1 : d.s0, true)}
      <div class="dinfo">
        <p class="dsit">${esc(d.sit)}</p>
        <h4>${esc(d.q)}</h4>
        <div class="dopts">${d.opts.map((o, j) => `<button type="button" data-k="${k}" data-j="${j}" aria-pressed="${p === j}" class="${done ? (j === d.ans ? "right" : p === j ? "wrong" : "") : ""}">${esc(o)}</button>`).join("")}</div>
        ${done ? `<div class="dans ${ok ? "ok" : "ko"}"><b>${ok ? "Right" : "Not this time"}: ${esc(d.opts[d.ans])}.</b> ${esc(d.why)}
          <div class="dcues"><span>Cues to read</span><ul>${d.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ul></div>
          <button type="button" class="dagain" data-reset="${k}">Try again</button></div>` : ""}
      </div></article>`;
  }).join("");
}
$("decList").addEventListener("click", e => {
  const b = e.target.closest("[data-k]"), r = e.target.closest("[data-reset]");
  if (r) { delete picked[r.dataset.reset]; renderDecisions();
    refocus($("decList"), `[data-k="${r.dataset.reset}"]`); return; }
  if (b && picked[b.dataset.k] === undefined) { picked[b.dataset.k] = +b.dataset.j; renderDecisions();
    refocus($("decList"), `[data-k="${b.dataset.k}"][data-j="${b.dataset.j}"]`); }
});
function arc(cx, cy, r, a0, a1) {
  const p = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
function renderCycle() {
  const gap = 0.07, out = [];
  G.phases.forEach((p, i) => {
    const a0 = -Math.PI / 2 + i * Math.PI / 2 + gap, a1 = a0 + Math.PI / 2 - 2 * gap, mid = (a0 + a1) / 2;
    const on = i === phase;
    out.push(`<g class="seg-arc" data-i="${i}" style="opacity:${on ? 1 : .45}">
      <path d="${arc(160, 160, 118, a0, a1)}" stroke="${PH_COL[i]}" stroke-width="${on ? 44 : 36}" fill="none" stroke-linecap="butt"/>
      <path d="${arc(160, 160, 118, a1 - .02, a1 + .05)}" stroke="${PH_COL[i]}" stroke-width="2" fill="none"/>
      <text x="${(160 + 118 * Math.cos(mid)).toFixed(1)}" y="${(160 + 118 * Math.sin(mid)).toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#fff" style="font:700 15px Oswald,sans-serif">${p.n}</text></g>`);
  });
  out.push(`<text x="160" y="148" text-anchor="middle" style="font:700 22px Oswald,sans-serif;fill:currentColor">${esc(G.phases[phase].name)}</text>
    <text x="160" y="178" text-anchor="middle" style="font:500 13px Karla,sans-serif;fill:var(--muted)">Phase ${G.phases[phase].n} of 4</text>`);
  $("cycleSvg").innerHTML = out.join("");
  const p = G.phases[phase], items = details(phase).map(d => d.name);
  if (sub >= items.length) sub = 0;
  const key = SCENE_FOR[items[sub]];
  const sc = SC[key] || {};
  $("phaseCard").innerHTML = `<div class="pchead"><div><div class="pn">Phase ${p.n}</div><h4>${esc(p.name)}</h4></div></div>
    <div class="pcgrid"><div>${boardButton(key, true)}<p class="zcap"><i class="lz"></i>${esc(sc.label || "")}</p></div>
    <div><ul class="acts">${items.map((x, i) => `<li><button type="button" data-s="${i}" aria-pressed="${i === sub}">${esc(x)}</button></li>`).join("")}</ul>
    </div></div>`;
  phaseLayout();
}
$("phaseCard").addEventListener("click", e => { const b = e.target.closest("[data-s]"); if (b) { sub = +b.dataset.s; renderCycle(); refocus($("phaseCard"), '[aria-pressed="true"]'); } });

function renderFlow() {
  const list = details(phase);
  $("flow").style.setProperty("--n", list.length);
  $("flow").innerHTML = list.map(s => `<div class="step">${boardButton(SCENE_FOR[s.name], false)}<span class="sn">${s.n}</span><h4>${esc(s.name)}</h4><p class="purpose">${esc(s.purpose)}</p><ul>${s.actions.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>`).join("");
}

/* ---------------- System of play ---------------- */
let fmt = Math.min(+(recall("fmt") || 2), M.sop.length - 1), mom = "shape", selNum = null;
const W = 80, H = 100;
function pitchMarkings() {
  const s = 'stroke="rgba(255,255,255,.75)" stroke-width=".5" fill="none"';
  let stripes = "";
  for (let i = 0; i < 10; i++) stripes += `<rect x="0" y="${i * 10}" width="${W}" height="10" fill="${i % 2 ? "#226a3c" : "#1f6137"}"/>`;
  return stripes + `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" ${s}/>
    <line x1="2" y1="${H / 2}" x2="${W - 2}" y2="${H / 2}" ${s}/><circle cx="${W / 2}" cy="${H / 2}" r="9" ${s}/>
    <rect x="${W / 2 - 18}" y="2" width="36" height="14" ${s}/><rect x="${W / 2 - 8}" y="2" width="16" height="5" ${s}/>
    <rect x="${W / 2 - 18}" y="${H - 16}" width="36" height="14" ${s}/><rect x="${W / 2 - 8}" y="${H - 7}" width="16" height="5" ${s}/>`;
}
const pos = (x, y) => [2 + x * (W - 4), 2 + y * (H - 4)];
const roleFor = (s, n) => s.roles.find(([r]) => r.split(" - ")[0].split("/").includes(String(n)));
function buildPitch() {
  const s = M.sop[fmt];
  const dots = s.dots.shape.map(([n]) => `<g class="dot" data-n="${n}" tabindex="0" role="button" aria-label="Player ${n} ${esc(roleFor(s, n)?.[0].split(" - ")[1] || "")}"><g><circle r="3.4"/><text>${n}</text></g></g>`).join("");
  $("pitch").innerHTML = pitchMarkings() + dots;
  placeDots();
}
function placeDots() {
  const s = M.sop[fmt], list = s.dots[mom];
  list.forEach(([n, x, y]) => {
    const g = $("pitch").querySelector(`.dot[data-n="${n}"] > g`);
    if (!g) return;
    const [px, py] = pos(x, y);
    g.style.transform = `translate(${px}px, ${py}px)`;
  });
  $("pitch").querySelectorAll(".dot").forEach(d => {
    const active = selNum != null && roleFor(s, d.dataset.n) === roleFor(s, selNum);
    d.classList.toggle("sel", active);
    d.setAttribute("aria-pressed", active);
  });
}
function renderSopInfo() {
  const s = M.sop[fmt];
  document.querySelectorAll("#momSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mom));
  $("fmtSeg").innerHTML = M.sop.map((x, i) => `<button type="button" aria-pressed="${i === fmt}" data-i="${i}">${esc(x.fmt)}</button>`).join("");
  let h = `<p class="formation">${esc(s.shape)}</p>`;
  if (mom === "shape") {
    h += `<div class="tag">${esc(s.fmt)} basic shape · tap a player</div><ul class="roles">${s.roles.map(([r, d]) => {
      const [nums, name] = r.split(" - ");
      const on = selNum != null && roleFor(s, selNum) && roleFor(s, selNum)[0] === r;
      return `<li data-n="${esc(nums.split("/")[0])}" class="${on ? "sel" : ""}"><button type="button" aria-pressed="${on}"><span class="rn">${esc(nums)}</span><span><b>${esc(name)}</b>${esc(d)}</span></button></li>`;
    }).join("")}</ul>`;
  } else {
    const inP = mom === "in";
    h += `<div class="tag">${inP ? "In possession · expand, connect, penetrate, finish" : "Out of possession · protect the center, press together, recover"}</div>
      <ol class="ideas">${(inP ? s.inPos : s.outPos).map(x => `<li>${esc(x)}</li>`).join("")}</ol>
      <div class="pq"><small>PLAYER QUESTION</small><b>${esc(inP ? s.inQ : s.outQ)}</b></div>`;
    if (selNum != null) { const r = roleFor(s, selNum); if (r) h += `<p class="posnote"><b>${esc(r[0])}:</b> ${esc(r[1])}</p>`; }
  }
  $("sopInfo").innerHTML = h;
}
function renderSop(rebuild) { if (rebuild) buildPitch(); else placeDots(); renderSopInfo(); }
$("fmtSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; fmt = +b.dataset.i; remember("fmt", fmt); selNum = null; renderSop(true); setHash("system", fmt); refocus($("fmtSeg"), '[aria-pressed="true"]'); });
$("momSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; mom = b.dataset.m; renderSop(false); });
const pickDot = n => { selNum = selNum != null && roleFor(M.sop[fmt], selNum) === roleFor(M.sop[fmt], n) ? null : n; placeDots(); renderSopInfo(); };
$("pitch").addEventListener("click", e => { const d = e.target.closest(".dot"); if (d) pickDot(d.dataset.n); });
$("pitch").addEventListener("keydown", e => { const d = e.target.closest(".dot"); if (d && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickDot(d.dataset.n); } });
$("sopInfo").addEventListener("click", e => {
  const li = e.target.closest(".roles li");
  if (li) {
    pickDot(li.dataset.n);
    refocus($("sopInfo"), `.roles li[data-n="${li.dataset.n}"] button`);
  }
});

/* ---------------- Curriculum ---------------- */
$("curIntro").textContent = M.curriculumIntro + " Each age group is broken into the four corners of development.";
let curI = 0;
function renderCur(i) {
  curI = i;
  const c = M.curriculum[i];
  ageChips($("curChips"), i, j => { renderCur(j); setHash("curriculum", j); });
  $("curHead").innerHTML = `<div><div class="themes">${themes(c)}</div><p>${esc(c.intro)}</p></div><div>${splitBar(c)}</div>`;
  $("curCorners").innerHTML = CORNERS.map(([k, n], j) => {
    const items = c.corners[j].items;
    return `<div class="corner ${k}"><div class="k"><span>${n}</span><span>${c.split[j]}%</span></div>
      <ul>${items.map(it => `<li><details><summary>${esc(it.t)}</summary><p>${esc(it.d)}</p></details></li>`).join("")}</ul></div>`;
  }).join("");
  $("curScheme").innerHTML = `<table><thead><tr><th>Week</th>${CORNERS.map(([, n], j) => `<th>${n} (${c.split[j]}%)</th>`).join("")}</tr></thead><tbody>${
    c.weeks.map(w => `<tr><td>${esc(w.w)}</td>${[w.tech, w.tac, w.phys, w.psy].map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

/* ---------------- Views: one section at a time, chosen from the menu ---------------- */
const VIEWS = { guide: "Session Guide", model: "Game Model", system: "System of Play", curriculum: "Curriculum" };
const AGES = M.curriculum.map(c => c.age);
const SUBS = { guide: AGES, model: G.phases.map(p => p.name), system: M.sop.map(s => s.fmt), curriculum: AGES };
// #guide-<age>-w<week> (week from 1), #model-<phase>, #system-<format>, #curriculum-<age>
function setHash(view, i, w) { try { history.replaceState(null, "", "#" + view + "-" + i + (view === "guide" ? "-w" + ((w || 0) + 1) : "")); } catch (e) {} crumbs(view, i); }
function crumbs(view, i) {
  const wk = view === "guide" ? `<b>›</b><strong>Week ${esc(M.curriculum[i].weeks[week].w)}</strong>` : "";
  $("crumbs").innerHTML = `<span>Methodology</span><b>›</b><span>${esc(VIEWS[view])}</span><b>›</b>${wk ? `<span>${esc(SUBS[view][i] || "")}</span>${wk}` : `<strong>${esc(SUBS[view][i] || "")}</strong>`}`;
}
function route(scroll) {
  const m = (location.hash || "").slice(1).match(/^(guide|model|system|curriculum)(?:-(\d+))?(?:-w(\d+))?$/);
  const view = m ? m[1] : "guide";
  const max = SUBS[view].length - 1;
  let i = m && m[2] != null ? Math.min(+m[2], max) : null;
  if (view === "guide") { if (i == null) i = age; age = i; remember("age", i);
    week = m && m[3] ? Math.min(Math.max(+m[3] - 1, 0), M.curriculum[i].weeks.length - 1) : 0; renderGuide(); }
  if (view === "model") { if (i == null) i = phase; phase = i; sub = 0; renderCycle(); renderFlow(); }
  if (view === "system") { if (i == null) i = fmt; fmt = i; mom = "shape"; selNum = null; remember("fmt", i); renderSop(true); }
  if (view === "curriculum") { if (i == null) i = curI; renderCur(i); }
  Object.keys(VIEWS).forEach(v => { $(v).hidden = v !== view; });
  crumbs(view, i);
  if (scroll) $("crumbs").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}
renderFlow(); renderCur(age);
route(!!location.hash);
window.addEventListener("hashchange", () => route(true));
}
