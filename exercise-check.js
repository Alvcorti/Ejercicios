// Internal report only. Use the same references and planner profiles as the coach pages.
window.FSCExerciseCheck = (() => {
  const S = window.FSCSheet;
  const categories = new Set(["Technical", "Rondo", "Possession Game", "Position Game", "Situation Game", "Game", "Finishing"]);
  const objectives = new Set(["1v1", "Breaking lines", "Build-up", "Defending", "Dribbling", "Finishing",
    "Passing & receiving", "Possession", "Pressing", "Progression", "Transition"].map(S.fold));

  function csv(text) {
    const [header = [], ...data] = S.parseCSV(text);
    const keys = header.map(S.fold);
    if (!keys.some(k => /^(exercise|ejercicio)/.test(k)) || !keys.some(k => /^(image|imagen)/.test(k)))
      throw Error("Use an Exercises CSV with Exercise and Image columns (Ejercicio and Imagen).");
    const named = keys.filter(Boolean);
    if (new Set(named).size !== named.length) throw Error("Rename duplicate column headers.");
    return data.map((cells, i) => {
      if (!cells.some(c => c.trim())) return null;
      if (cells.length !== keys.length) throw Error("Check the column count in CSV row " + (i + 2) + ".");
      return Object.fromEntries(keys.map((k, j) => [k, cells[j].trim()]));
    });
  }

  function check(rows) {
    const issues = [], seen = new Map();
    let count = 0;
    rows.forEach((row, i) => {
      if (!row) return;
      count++;
      const e = S.exerciseRecord(row, i), review = [];
      const label = e.name || e.img || "(unnamed)";
      if (!e.name) review.push("Add a name or the library will skip this row");
      if (!e.img) review.push("Add a diagram filename");
      if (!e.id) review.push("Add a usable ID or filename");
      if (!categories.has(e.cat)) review.push("Check category: " + e.cat);
      if (!e.desc) review.push("Add a description");
      if (!e.objs.length) review.push("Add an objective");
      for (const o of e.objs) if (!objectives.has(S.fold(o))) review.push("Check objective: " + o);
      const valid = r => r && r[0] > 0 && r[1] >= r[0];
      if (!valid(e.playerRange) || !/^\d+\s*(?:[-–—]\s*\d+|\+)?$/.test(e.players))
        review.push("Check players (8, 6-10 or 12+)");
      if (!/^(all|todos|todas)$/i.test(e.age) && (!valid(e.ageRange) ||
          !/^U?\d+\s*(?:[-–—]\s*U?\d+|\+)?$/i.test(e.age) ||
          !S.AGES.some(([, a, b]) => e.ageRange[0] <= b && e.ageRange[1] >= a)))
        review.push("Check age (U11, U9-U12, U9+ or All)");
      if (!(parseInt(e.dur.match(/\d+/)?.[0], 10) > 0)) review.push("Check duration");
      const visibility = Object.keys(row).find(k => S.fold(k).startsWith("visible"));
      if (visibility && !/^(yes|si|true|1|no|false|0)$/.test(S.fold(row[visibility])))
        review.push("Confirm visibility (currently shown)");
      const p = window.FSCPlanner.reviewedProfile(e);
      if (!p) review.push("Club review pending: default Development role");
      else if (!/^[ADPT]+$/.test(p.roles) || new Set(p.roles).size !== p.roles.length ||
          ![p.complexity, p.realism].every(n => [1, 2, 3].includes(n)))
        review.push("Review role, complexity and realism");
      for (const key of e.aliases) {
        const first = seen.get(key);
        if (!first) seen.set(key, { number: i + 2, label, id: e.id });
        else review.push((first.id === key && e.id === key ? "Duplicate ID" : "Shared reference") +
          ' "' + key + '" with ' + first.label + ' (#' + first.number + ')');
      }
      if (review.length) issues.push([i + 2, label, e.visible ? "Yes" : "No", review.join(" · ")]);
    });
    return { count, issues };
  }
  return { csv, check };
})();
