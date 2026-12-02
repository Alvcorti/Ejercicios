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
