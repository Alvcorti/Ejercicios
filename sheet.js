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
  window.FSCSheet = {
    parseCSV,
    // Resolves to an array of objects keyed by lower-cased header text, or rejects if the tab can't be read.
    rows(tab) {
      if (cache[tab]) return cache[tab];
      const C = window.CONFIG || {};
      const url = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(C.sheetId || "") +
        "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(tab) + "&t=" + Date.now();
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : null;
      cache[tab] = fetch(url, ctl ? { signal: ctl.signal } : {}).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => {
        if (timer) clearTimeout(timer);
        if (/^\s*</.test(t)) throw new Error("not shared");
        const [head, ...body] = parseCSV(t);
        const keys = head.map(h => h.trim().toLowerCase());
        return body.filter(r => r.some(c => c.trim())).map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])));
      });
      cache[tab].catch(() => { delete cache[tab]; });
      return cache[tab];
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
  // A column by the start of its header, in Spanish or English.
  const pick = (r, ...names) => { for (const n of names) { const k = Object.keys(r).find(h => fold(h).startsWith(n)); if (k && r[k]) return String(r[k]).trim(); } return ""; };
  const hasCol = (rows, n) => rows.length && Object.keys(rows[0]).some(h => fold(h).startsWith(n));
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
  const toRecord = (r, i, idCol) => {
    const name = pick(r, "ejercicio", "exercise"), img = pick(r, "imagen", "image"), key = slug(String(img).split("/").pop());
    const obj = pick(r, "objetivo", "objective");
    const rec = { i, name, cat: pick(r, "categor", "category") || "Other", img, key, desc: pick(r, "descrip"), vid: pick(r, "video", "vídeo"),
      players: pick(r, "jugadores", "players"), age: pick(r, "edad", "age"), obj, objs: obj.split(/[,;/]/).map(x => x.trim()).filter(Boolean),
      space: pick(r, "espacio", "space"), equip: pick(r, "material", "equipment"), dur: pick(r, "duracion", "duration"),
      visible: visibleCell(pick(r, "visible")) };
    rec.ageRange = ageRange(rec.age); rec.playerRange = playerRange(rec.players);
    // Stable ID: the ID column when the sheet has one; until then the image name, which is what links already use.
    rec.id = (idCol && slug(pick(r, "id"))) || key || slug(name);
    rec.aliases = [...new Set([rec.id, key, slug(name), ...pick(r, "alias").split(/[,;]/).map(slug)].filter(Boolean))];
    return rec;
  };
  // A playable video link (YouTube, Google Drive, a video file), not a web page.
  const isVideo = u => { u = String(u || "").trim(); return /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{11}/i.test(u)
    || /drive\.google\.com\/(?:file\/d\/|open\?id=)[\w-]+/i.test(u) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u); };
  window.FSCSheet.isVideo = isVideo;
  window.FSCSheet.AGES = AGES; window.FSCSheet.ageRange = ageRange; window.FSCSheet.playerRange = playerRange;
  window.FSCSheet.fold = fold; window.FSCSheet.slug = slug; window.FSCSheet.refKey = refKey;
  // Resolves to { all, visible, resolve(ref), loadedAt }. One request per page, whatever asks for it.
  window.FSCSheet.library = function () {
    if (this._library) return this._library;
    const C = window.CONFIG || {};
    this._library = this.rows(C.sheetName || "Ejercicios").then(rows => {
      const idCol = hasCol(rows, "id");
      const all = rows.map((r, i) => toRecord(r, i, idCol)).filter(e => e.name);
      const index = new Map();
      // First come first served: an ID wins over an alias that happens to be the same text.
      all.forEach(e => { if (!index.has(e.id)) index.set(e.id, e); });
      all.forEach(e => e.aliases.forEach(a => { if (!index.has(a)) index.set(a, e); }));
      return { all, visible: all.filter(e => e.visible), loadedAt: new Date(),
        // The record a reference points to, visible or not (callers decide what to show), or null if there is none.
        resolve: ref => index.get(refKey(ref)) || null };
    });
    this._library.catch(() => { this._library = null; });
    return this._library;
  };
}
