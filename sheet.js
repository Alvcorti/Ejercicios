// Reads a tab of the club's Google Sheet (shared as "anyone with the link can view") as a list of rows.
{
  const parseCSV = text => {
    const rows = []; let row = [], cell = "", inQ = false;
    for (let i = 0; i < text.length; i++) {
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
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };
  const cache = {};
  const low = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  // An error that says why a tab couldn't be read (err.kind), so pages can tell the coach.
  const fail = (kind, detail) => Object.assign(new Error(kind), { kind, detail });
  window.FSCSheet = {
    parseCSV, fail,
    // Resolves to an array of objects keyed by lower-cased header text, or rejects if the tab can't be read.
    // err.kind: timeout, offline, network, http, not-shared, invalid (columns missing).
    // opts.need: beginnings of headers the tab must have, e.g. ["ejercicio|exercise"]. Google answers an unknown tab
    // name with the first tab of the sheet, so the columns are checked before the rows are trusted.
    // opts.fresh: ask again even if this page already has the answer.
    rows(tab, opts = {}) {
      if (cache[tab] && !opts.fresh) return cache[tab];
      const C = window.CONFIG || {};
      const url = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(C.sheetId || "") +
        "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(tab) + "&t=" + Date.now();
      const p = new Promise((resolve, reject) => {
        const ctl = typeof AbortController === "function" ? new AbortController() : null;
        let over = false;
        const end = (f, v) => { if (over) return; over = true; clearTimeout(timer); f(v); };
        // A sheet that doesn't answer in time is a failure the page can name and retry, not an endless "Loading…".
        const timer = setTimeout(() => { end(reject, fail("timeout")); if (ctl) ctl.abort(); }, window.FSC_TIMEOUT || 8000);   // FSC_TIMEOUT: tests only
        fetch(url, ctl ? { signal: ctl.signal } : {})
          .then(r => { if (!r.ok) throw fail("http", r.status); return r.text(); })
          .then(t => {
            if (/^\s*</.test(t)) throw fail("not-shared");          // Google's sign-in page instead of the data
            const [head = [], ...body] = parseCSV(t);
            const keys = head.map(h => h.trim().toLowerCase());
            const miss = (opts.need || []).filter(n => !n.split("|").some(a => keys.some(k => low(k).startsWith(a))));
            if (miss.length) throw fail("invalid", miss.map(n => n.split("|")[0]).join(", "));
            return body.filter(r => r.some(c => c.trim())).map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])));
          })
          .then(v => end(resolve, v), e => end(reject, e && e.kind ? e : fail(navigator.onLine === false ? "offline" : "network")));
      });
      cache[tab] = p;
      p.catch(() => { if (cache[tab] === p) delete cache[tab]; });
      return p;
    },
    // Why a tab couldn't be read, in words for the coach.
    why(err) {
      const k = err && err.kind, d = err && err.detail;
      return k === "timeout" ? "the sheet took too long to answer"
        : k === "offline" ? "this device is offline"
        : k === "http" ? "Google Sheets answered with an error" + (d ? " (" + d + ")" : "")
        : k === "not-shared" ? "the sheet isn't shared as “Anyone with the link can view”"
        : k === "invalid" ? "the tab doesn't have the expected columns" + (d ? " (missing: " + d + ")" : "")
        : k === "empty" ? "the tab has no exercises"
        : "there is no connection to Google Sheets";
    },
    // Learning Path content: the sheet's Modules and Quiz tabs, or the bundled copy (learning-data.js) if the sheet can't be read.
    learning() {
      if (this._learning) return this._learning;
      const yes = v => !/^(no|false|0)$/i.test(String(v || "yes").trim());
      const fromSheet = Promise.all([this.rows("Modules"), this.rows("Quiz").catch(() => [])]).then(([m, q]) => {
        const modules = m.map((r, i) => ({ order: +r.order || i + 1, id: r.id || "m" + (i + 1), pillar: r.pillar || "Other", title: r.module || "", board: r.board || "",
          desc: r.description || "", video: r["video (link)"] || r.video || "", usedIn: r["used in"] || "", visible: yes(r.visible) }))
          .filter(x => x.title && x.visible).sort((a, b) => a.order - b.order);
        if (!modules.length) throw new Error("empty");
        const quiz = q.map(r => ({ module: r["module id"] || r.module || "", q: r.question || "",
          opts: ["option a", "option b", "option c", "option d"].map(k => r[k] || "").filter(Boolean),
          correct: "ABCD".indexOf(String(r["correct (a-d)"] || r.correct || "A").trim().toUpperCase()), why: r.explanation || "" }))
          .filter(x => x.q && x.opts.length >= 2);
        return { modules, quiz, live: true };
      });
      const bundled = () => { const L = window.LEARNING || { modules: [], quiz: [] }; return { modules: L.modules.filter(x => x.visible !== false), quiz: L.quiz, live: false }; };
      // Modules grouped by pillar, in the club's order, then by the Order column.
      const PILLARS = ["Tactical", "Technical", "Psychosocial", "Physical"];
      const group = L => {
        const names = PILLARS.filter(p => L.modules.some(x => x.pillar === p)).concat([...new Set(L.modules.map(x => x.pillar))].filter(p => !PILLARS.includes(p)));
        L.pillars = names.map(p => ({ name: p, modules: L.modules.filter(x => x.pillar === p) }));
        L.modules = L.pillars.flatMap(p => p.modules);
        return L;
      };
      this._learning = fromSheet.catch(bundled).then(group);
      return this._learning;
    },
  };
}

// Exercise library: one normalised copy shared by the library, the session builder and Match Observation.
// Every page reads the same columns the same way, sees the same visibility, and resolves references the same way.
{
  const fold = s => String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  const slug = s => fold(s).replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // One header per CSV. Resolve each prefix once, including missing columns.
  // The lookup belongs to this import only, so a refresh can reorder columns.
  function columnReader(first) {
    const keys = Object.keys(first || {}), headers = keys.map(fold);
    const fields = new Map();
    return (row, ...prefixes) => {
      for (const prefix of prefixes) {
        if (!fields.has(prefix)) fields.set(prefix, keys[headers.findIndex(h => h.startsWith(prefix))]);
        const key = fields.get(prefix);
        if (key && row[key]) return String(row[key]).trim();
      }
      return "";
    };
  }
  const AGES = [["U7-U8", 7, 8], ["U9-U10", 9, 10], ["U11-U12", 11, 12], ["U13-U14", 13, 14], ["U15-U19", 15, 19]];
  // "U9-U12", "U11", "U9+", "All" -> [from, to]; null when not set.
  const ageRange = s => { s = fold(s); if (!s) return null; if (/all|todas|todos/.test(s)) return [0, 99];
    const n = (s.match(/\d+/g) || []).map(Number); if (!n.length) return null; return [n[0], /\+/.test(s) ? 99 : n.length > 1 ? n[n.length - 1] : n[0]]; };
  // "10", "4-12", "12+" -> [min, max] players.
  const playerRange = s => { const n = (String(s || "").match(/\d+/g) || []).map(Number); if (!n.length) return null; return [n[0], /\+/.test(String(s)) ? Infinity : n[n.length - 1]]; };
  // Visible unless the cell says No / False / 0. A missing column means everything is visible (older sheets).
  const visibleCell = v => !/^(no|false|0)$/i.test(fold(v || "yes"));
  // References used in links and other tabs: "library.html#3v2-build-up", "#3v2-build-up", "3v2-build-up.jpg", "3v2 Build Up" or an ID.
  const refKey = ref => { ref = String(ref || "").trim(); const h = ref.indexOf("#"); if (h >= 0) ref = ref.slice(h + 1);
    try { ref = decodeURIComponent(ref); } catch (e) {} ref = ref.split("/").pop(); return slug(ref); };
  const toRecord = (r, i, pick) => {
    const name = pick(r, "ejercicio", "exercise"), img = pick(r, "imagen", "image"), key = slug(String(img).split("/").pop());
    const obj = pick(r, "objetivo", "objective");
    const rec = { i, name, cat: pick(r, "categor", "category") || "Other", img, key, desc: pick(r, "descrip"), vid: pick(r, "video", "vídeo"),
      players: pick(r, "jugadores", "players"), age: pick(r, "edad", "age"), obj, objs: obj.split(/[,;/]/).map(x => x.trim()).filter(Boolean),
      space: pick(r, "espacio", "space"), equip: pick(r, "material", "equipment"), dur: pick(r, "duracion", "duration"),
      visible: visibleCell(pick(r, "visible")) };
    rec.ageRange = ageRange(rec.age); rec.playerRange = playerRange(rec.players);
    // Stable ID: the ID column when the sheet has one; until then the image name, which is what links already use.
    rec.id = slug(pick(r, "id")) || key || slug(name);
    rec.aliases = [...new Set([rec.id, key, slug(name), ...pick(r, "alias").split(/[,;]/).map(slug)].filter(Boolean))];
    return rec;
  };
  // A playable video link (YouTube, Google Drive, a video file), not a web page.
  const isVideo = u => { u = String(u || "").trim(); return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{11}/i.test(u)
    || /drive\.google\.com\/(?:file\/d\/|open\?id=)[\w-]+/i.test(u) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u); };
  // Also used before the library drops unnamed rows, for internal content checks.
  window.FSCSheet.exerciseRecord = (row, i) => toRecord(row, i, columnReader(row));
  window.FSCSheet.isVideo = isVideo;
  window.FSCSheet.AGES = AGES; window.FSCSheet.ageRange = ageRange; window.FSCSheet.playerRange = playerRange;
  window.FSCSheet.fold = fold; window.FSCSheet.slug = slug; window.FSCSheet.refKey = refKey;

  // Shared eligibility. Search, category and video are library-only, while
  // exercise roles belong to the planner. The coach may adapt smaller drills.
  const ageGroups = new Map(AGES.map(a => [a[0], a]));
  const fitsPlayers = (e, b) => !b.players || !!e.playerRange && e.playerRange[0] <= +b.players;
  function fitsAge(e, b) {
    if (!b.age) return true;
    const a = ageGroups.get(b.age), r = e.ageRange;
    return !!a && !!r && r[1] >= a[1] && r[0] <= a[2];
  }
  const hasObjective = (e, key) => !key || e.objs.some(o => fold(o) === key);
  const fitsObj = (e, b) => hasObjective(e, fold(b.obj));
  function matching(filters, kind = "match") {
    const objective = fold(filters.obj);
    return e => {
      if (!fitsPlayers(e, filters) || !fitsAge(e, filters)) return false;
      if (kind === "any") return true;
      const match = hasObjective(e, objective);
      return kind === "general" ? !match : match;
    };
  }
  window.FSCSheet.filters = { fitsPlayers, fitsAge, fitsObj, matching };

  // Weekly sessions ("Sesiones" tab): one row read the same way by Sessions and the content check.
  // Coaches only see a row when it is Visible, its optional Estado / Status column doesn't mark it as a draft or an
  // example (older sheets have no such column: an empty value means published), its title doesn't start with the
  // reserved template prefix "EXAMPLE ·" / "EJEMPLO ·", and it has a start date and at least one exercise.
  // The words example / ejemplo anywhere else in a title change nothing.
  const DAY = 864e5, dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  // "2026-12-14" or "12/14/2026" -> a calendar day number (no time of day), or null.
  const parseDay = v => { v = String(v || "").trim(); let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return dayNum(+m[1], +m[2], +m[3]);
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? dayNum(+m[3], +m[1], +m[2]) : null; };
  const sessionStatus = v => { v = fold(v); return /draft|borrador/.test(v) ? "draft" : /example|ejemplo/.test(v) ? "example" : "published"; };
  const isTemplateTitle = t => /^(example|ejemplo)\s*([\u00b7\u2022:|\-\u2013\u2014]|$)/.test(fold(t));
  // { age, week, day, title, obj, notes, ex, visible, estado, status, template, state }; state is "shown" or why not:
  // "hidden" (Visible = No), "draft" or "example" (Estado), "template" (title prefix), "no-date", "no-exercises".
  const sessionRow = r => {
    const pick = columnReader(r);
    const estado = pick(r, "estado", "status"), title = pick(r, "titulo", "title");
    const s = { age: pick(r, "edad", "age"), week: pick(r, "semana", "week"), day: parseDay(pick(r, "fecha", "date", "start")), title,
      obj: pick(r, "objetivo", "objective"), notes: pick(r, "notas", "notes"),
      ex: [1, 2, 3, 4, 5].map(i => pick(r, "ejercicio " + i, "exercise " + i)).filter(Boolean),
      visible: visibleCell(pick(r, "visible")), estado, status: sessionStatus(estado), template: isTemplateTitle(title) };
    s.state = !s.visible ? "hidden" : s.status !== "published" ? s.status : s.template ? "template" : s.day == null ? "no-date" : !s.ex.length ? "no-exercises" : "shown";
    return s;
  };
  Object.assign(window.FSCSheet, { DAY, dayNum, parseDay, sessionRow, isTemplateTitle });
  // The library is read once and kept on this device for KEEP_MIN minutes, so going from page to page doesn't download
  // it again. Pages show when it was checked and until when it is kept, with a Refresh button.
  // If the sheet can't be read, the last copy is used and marked as out of date, never shown as current.
  const SAVE_KEY = "fsc-lib", KEEP_MIN = 10, KEEP = KEEP_MIN * 60000;
  // The copy belongs to one sheet and tab: if config.js points elsewhere, it isn't used.
  const source = () => { const C = window.CONFIG || {}; return (C.sheetId || "") + "/" + (C.sheetName || "Ejercicios"); };
  const saved = () => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.v === 1 && s.src === source() && Array.isArray(s.rows) && s.at > 0 ? s : null; } catch (e) { return null; } };
  const keep = (rows, at) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, src: source(), at, rows })); } catch (e) {} };
  const make = (rows, meta) => {
    const pick = columnReader(rows[0]);
    const all = rows.map((r, i) => toRecord(r, i, pick)).filter(e => e.name);
    const index = new Map();
    // First come first served: an ID wins over an alias that happens to be the same text.
    all.forEach(e => { if (!index.has(e.id)) index.set(e.id, e); });
    all.forEach(e => e.aliases.forEach(a => { if (!index.has(a)) index.set(a, e); }));
    return Object.assign({ all, visible: all.filter(e => e.visible), rows, loadedAt: new Date(meta.at), savedAt: meta.at, keepUntil: meta.at + KEEP,
      // The record a reference points to, visible or not (callers decide what to show), or null if there is none.
      resolve: ref => index.get(refKey(ref)) || null }, meta);
  };
  // Resolves to { all, visible, resolve(ref), loadedAt, savedAt, keepUntil, source: "sheet" | "device", stale, error }.
  // One request per page at most, whatever asks for it; none while the copy on this device is still valid.
  // opts.fresh: ask the sheet now (Refresh, Try again).
  window.FSCSheet.library = function (opts = {}) {
    if (this._library && !opts.fresh) return this._library;
    const C = window.CONFIG || {}, copy = saved(), now = Date.now();
    const p = !opts.fresh && copy && now >= copy.at && now - copy.at < KEEP
      ? Promise.resolve(make(copy.rows, { at: copy.at, source: "device", stale: false, error: null }))
      : this.rows(C.sheetName || "Ejercicios", { need: ["ejercicio|exercise", "imagen|image"], fresh: opts.fresh }).then(rows => {
          const pick = columnReader(rows[0]);
          if (!rows.some(r => pick(r, "ejercicio", "exercise"))) throw window.FSCSheet.fail("empty");
          const at = Date.now(); keep(rows, at);
          return make(rows, { at, source: "sheet", stale: false, error: null });
        }).catch(err => {
          // The last good copy (this device, or this page if the device can't store it), marked with what went wrong.
          const last = copy || (this._last && { rows: this._last.rows, at: this._last.at });
          if (!last) throw err;
          return make(last.rows, { at: last.at, source: "device", stale: !(Date.now() >= last.at && Date.now() - last.at < KEEP), error: err });
        });
    this._library = p;
    p.then(L => { if (!L.error) this._last = { rows: L.rows, at: L.savedAt }; }, () => { if (this._library === p) this._library = null; });
    return p;
  };
  // Refresh / Try again: ask the sheet now; every part of the page that uses the library hears about it ("fsc:library").
  window.FSCSheet.refreshLibrary = function () {
    return this.library({ fresh: true }).then(L => { window.dispatchEvent(new CustomEvent("fsc:library", { detail: L })); return L; },
      err => { window.dispatchEvent(new CustomEvent("fsc:library-failed", { detail: err })); throw err; });
  };

  // The line that tells the coach how current the exercises are (checked at, valid until) and lets him refresh them.
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const when = t => { const d = new Date(t), hm = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? hm : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + hm; };
  const btn = label => `<button type="button" class="libbtn" data-libsync>${label}</button>`;
  window.FSCSheet.syncLine = function (el, L, err) {
    if (!el) return;
    el.hidden = false; el.setAttribute("aria-live", "polite");
    // Keyboard users who pressed Refresh stay on the button that replaces it.
    const refocus = el.dataset.refocus === "1" || el.contains(document.activeElement); delete el.dataset.refocus;
    setTimeout(() => { const b = refocus && el.querySelector("[data-libsync]"); if (b) b.focus(); });
    const why = e => esc(window.FSCSheet.why(e));
    const set = (bad, html) => { el.classList.add("libsync"); el.classList.toggle("bad", bad); el.innerHTML = html; };
    if (!L) return set(true, `<b>Couldn't load the exercise library:</b> ${why(err)}. ${btn("Try again")}`);
    if (L.error && L.stale) return set(true, `<b>Couldn't update the exercise library</b> (${why(L.error)}). Showing the copy saved on this device at ${when(L.savedAt)}, out of date since ${when(L.keepUntil)}: exercises hidden or changed after that may still appear. ${btn("Try again")}`);
    if (L.error) return set(true, `<b>Couldn't refresh the exercise library</b> (${why(L.error)}). Still showing the copy checked at ${when(L.savedAt)}, valid until ${when(L.keepUntil)}. ${btn("Try again")}`);
    set(false, `Exercise library checked at ${when(L.savedAt)} · valid until ${when(L.keepUntil)} · ${btn("Refresh")}`);
  };
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("[data-libsync]"); if (!b) return;
    const line = b.closest(".libsync"); if (line) line.dataset.refocus = "1";
    b.disabled = true; b.textContent = "Checking…";
    window.FSCSheet.refreshLibrary().catch(() => {});
  });
  // Every line on the page follows the latest answer.
  window.addEventListener("fsc:library", ev => document.querySelectorAll(".libsync[data-auto]").forEach(el => window.FSCSheet.syncLine(el, ev.detail)));
  // Nothing at all to show (no copy anywhere): a line already on screen says why; otherwise the page's own message does.
  window.addEventListener("fsc:library-failed", ev => document.querySelectorAll(".libsync[data-auto]:not([hidden])").forEach(el => window.FSCSheet.syncLine(el, null, ev.detail)));
}

// Diagrams: the page shows a small copy that fits the screen (thumbs/, made by tools/make_thumbs.py); zoom, download
// and print use the original JPG. A diagram without small copies yet (just uploaded) shows the original.
{
  const S = window.FSCSheet;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  S.imgSrc = e => { const img = e && e.img; return !img ? "" : /^https?:\/\//i.test(img) ? img : encodeURI(img); };
  // The list of small copies (thumbs/index.js), for a diagram stored in the site's main folder.
  S.thumbsOf = img => { const T = window.FSC_THUMBS; return T && img && !/[\/\\]|^https?:/i.test(img) && T[img] && (T[img].s || []).length ? T[img] : null; };
  // Attributes for <img>: src = the original, srcset = the small copies, sizes = how wide it shows on this page.
  // widths: which copies to offer (sessions and Post-Game skip 640, so the screen shows the same 960 px copy that prints).
  S.pic = (e, sizes, widths) => {
    const src = S.imgSrc(e); if (!src) return "";
    const t = S.thumbsOf(e.img), stem = t ? encodeURIComponent(e.img.replace(/\.[^.]+$/, "")) : "";
    const ws = t ? t.s.filter(w => !widths || widths.includes(w)) : [];
    return `src="${esc(src)}" data-full="${esc(src)}"` + (ws.length ? ` srcset="${ws.map(w => `thumbs/${stem}-${w}.jpg?v=${esc(t.v)} ${w}w`).join(", ")}" sizes="${esc(sizes)}"` +
      (t.w && t.h ? ` width="${t.w}" height="${t.h}"` : "") : "");
  };
  // Printing: browsers print at once, so a picture that isn't loaded yet comes out blank, and Safari may refuse a print
  // that starts long after the click. The print layout therefore uses pictures that are already loaded: the 960 px
  // copy (sharp on paper), loaded in the background once a plan is on screen, or else the copy the screen shows.
  const READY = new Set(), LOADING = new Map();
  S.printCopy = e => { const t = S.thumbsOf(e && e.img);
    return t && t.s.includes(960) ? `thumbs/${encodeURIComponent(e.img.replace(/\.[^.]+$/, ""))}-960.jpg?v=${t.v}` : S.imgSrc(e); };
  const fetchCopy = url => {
    if (!url || READY.has(url) || LOADING.has(url)) return;
    const im = new Image(); LOADING.set(url, im);
    im.onload = () => { READY.add(url); LOADING.delete(url); }; im.onerror = () => LOADING.delete(url);
    im.src = url;
  };
  // Called when a plan is shown: its print copies load after what the coach is looking at.
  S.preparePrint = list => {
    const go = () => (list || []).forEach(e => { if (e && e.img) fetchCopy(S.printCopy(e)); });
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
  };
  // What to print a diagram with: the print copy if it is loaded, else the copy on screen if that is loaded.
  S.printSrc = e => {
    const copy = S.printCopy(e); if (!copy) return "";
    if (READY.has(copy)) return copy;
    const full = S.imgSrc(e), shown = [...document.querySelectorAll("img[data-full]")].find(i => i.dataset.full === full && i.complete && i.naturalWidth);
    return shown ? shown.currentSrc : copy;
  };
  // The logo already shown in the top bar (no extra download); logo.png if there is none.
  S.printLogo = () => { const i = document.querySelector(".brand img"); return i && i.complete && i.naturalWidth ? i.currentSrc : "logo.png"; };

  // A small copy that fails to load falls back to the original before any other error handler sees the failure.
  document.addEventListener("error", ev => {
    const i = ev.target;
    if (!i || i.tagName !== "IMG" || !i.dataset || !i.dataset.full || !i.hasAttribute("srcset")) return;
    ev.stopImmediatePropagation(); ev.stopPropagation();
    i.removeAttribute("srcset"); i.removeAttribute("sizes");
  }, true);
}
