// Build My Session only. Exercise eligibility and stable IDs still come from sheet.js.
window.FSCPlanner = (() => {
  const labels = { A: "Activation", D: "Development", P: "Application", T: "Transfer" };
  // Club review of 28 Dec 2026. Name or alias, preferred then alternate role,
  // complexity and game realism (1 to 3). Never match on spreadsheet row number.
  const profiles = new Map([
    ["1v1 Competition", "AD", 1, 2],
    ["Directional Rondo", "AD", 2, 2],
    ["Pass and Move Profiles", "A", 1, 1],
    ["Possession 7v5 Switch to Progress", "PT", 3, 3],
    ["Game 7v7 Break the Line", "T", 3, 3],
    ["Pass and Move Squares", "DP", 3, 2],
    ["4v4+4 Overloads", "DP", 2, 2],
    ["Game 7v7 Build Up", "T", 3, 3],
    ["Build Up 8v6", "PT", 3, 3],
    ["7v4 Finishing Rondo", "DP", 2, 2],
    ["8v5 Attacking Situation", "PT", 3, 3],
    ["Individual Defense Game", "DP", 2, 2],
    ["Possession 8v5", "DP", 3, 2],
    ["Rondo Transition to 8v4", "PD", 3, 2],
    ["Possession 5v5 +3", "DP", 2, 2],
    ["6v6 Small Sided", "TP", 2, 3],
    ["Break the Line 4v2", "DP", 3, 2],
    ["3v3 Finishing", "PT", 1, 3],
    ["5 Team Rondo", "AD", 2, 2],
    ["Conditional Rondo", "AD", 2, 2],
    ["Directional Rondo 2", "DP", 2, 2],
    ["Penetrating Pass Rondo", "AD", 2, 2],
    ["Positional Rondo 5v2", "AD", 3, 2],
    ["Positional Rondo", "AD", 2, 2],
    ["Rondo 4v1", "A", 1, 2],
    ["Rondo 4v2", "AD", 2, 2],
    ["Transfer and Score Rondo", "DP", 3, 2],
    ["Transitional Rondo", "PD", 2, 2],
    ["3 Team 4v2 Rondo", "AD", 2, 2],
    ["4 Team Fitness Rondo", "AD", 3, 2],
    ["4-2-3-1 Rondo", "DP", 3, 3],
    ["7v4 Rondo", "DP", 3, 2],
    ["Breakout Finish Rondo", "DP", 3, 2],
    ["Finishing Rondo", "DP", 2, 2],
    ["Mannequin Rondo", "A", 1, 2],
    ["Overloads Directional Rondo", "DP", 2, 2],
    ["Progressive Rondo", "DP", 3, 2],
    ["Switching Play Fitness Rondos", "A", 3, 2],
    ["1v1 +4", "AD", 2, 2],
    ["2v2 Lateral Cross and Counter", "AD", 2, 2],
    ["2v2 Overloads", "DP", 2, 3],
    ["3 Team Possession 6v3", "DP", 2, 2],
    ["3 Team Possession Breaking the Line", "PD", 3, 2],
    ["3v1 Possession Transfers", "DP", 3, 2],
    ["3v2 Build Up", "PT", 2, 3],
    ["3v3 +2 Creating Opportunities in Central Areas", "PD", 3, 3],
    ["4v2 Build Up", "PT", 3, 3],
    ["4v4 +3 Finishing", "PD", 2, 2],
    ["4v4 +3 Positional Possession", "DP", 2, 2],
    ["5v5 +2 Possession Game", "DP", 2, 2],
    ["Breaking Lines Position Game", "DP", 2, 2],
    ["Build Up Center Midfields", "PT", 3, 3],
    ["Position Game 4v4 +3", "DP", 3, 2],
    ["Position Game Attacking Mid Third", "PD", 3, 2],
    ["Third-Man Passing Activation", "A", 2, 1],
    ["4v2 Possession into 3v2 Final Third Attack", "PD", 3, 2],
    ["Attacking Waves: 1v0 to 4v4", "PD", 2, 2],
    ["Wheel of Passes: 1-2 Combinations", "A", 1, 1],
    ["Wheel of Passes: Progressive Passing", "A", 1, 1],
    ["1v1 Two-Sided Game", "DP", 2, 2],
    ["1v1 Changing Direction", "AD", 1, 2],
    ["1v1 Different Directions", "AD", 2, 2],
    ["2v2 + 4 Small-Sided Game", "PD", 2, 3],
    ["3-Phase Attacking in the Final Third", "PD", 3, 2],
    ["3v2 Attacking Race", "PD", 2, 2],
    ["3v3 + 2 Attacking in the Middle Third", "PT", 2, 3],
    ["3v3 Small-Sided Game with Recovery Runs", "PD", 2, 3],
    ["4v4 Progressing Forward", "TP", 2, 3],
    ["4v4 + 4 Breaking Lines with Bouncers", "PD", 2, 2],
    ["7v3 Hexagonal Possession", "DP", 2, 2],
    ["4v2 Small-Sided Build-Up Game", "PT", 2, 3],
    ["7v5 Build-Up Using Fullbacks", "PT", 3, 3],
    ["8v5 Building Up Centrally", "PT", 3, 3],
    ["Build-Up Using Designated Zones", "PT", 3, 3],
    ["Finish, Recover and Attack Again", "PD", 2, 2],
    ["1v1 Defending Against Crosses", "AD", 2, 2],
    ["1v1 Finishing After a Change of Direction", "AD", 2, 2],
    ["4v3 Counterattack After a Misplaced Pass", "PD", 2, 3],
    ["5v3 Positional Game with Counterpressing", "PD", 3, 2],
    ["6v6 Counterattacking Game", "TP", 3, 3],
    ["6v6 Timing Runs Behind the Line", "TP", 3, 3],
    ["Continuous 3v2 Waves", "PD", 2, 2],
    ["Half-Pitch Build-Up in Parallel Channels", "PT", 3, 3],
    ["High Press Small-Sided Game", "TP", 3, 3],
    ["8v5 Overload Possession in Six Zones", "PT", 3, 3],
    ["Possession to Break Lines and Finish", "PT", 2, 3],
    ["Switch of Play Rondo", "DA", 2, 2],
    ["Break the Press and Attack 4v2", "PD", 3, 2],
    ["Build Through the Fullbacks or Carry Through the Middle", "TP", 3, 3],
    ["From a 3v1 Build-Up to a 3v2 Finish", "PD", 3, 2],
    ["Three 2v2 Attacks from Different Angles", "PD", 2, 2],
    ["Win the 1v1 to Earn a Second Finish", "AD", 2, 2],
    ["1v1 Escape on the Whistle", "AD", 2, 2],
    ["4v4 + 3 Neutrals with Four Counterattack Goals", "PD", 3, 2],
    ["6v4 Possession with Two Inside Players", "DP", 2, 2],
    ["3v3 Midfield Play to Four Gates", "PD", 2, 2],
    ["Conditioning Rondos — From 4v1 to 4v2", "AD", 3, 2],
    ["One-Minute 2v2 Promotion Games", "TP", 1, 3],
  ].map(([name, roles, complexity, realism]) =>
    [window.FSCSheet.slug(name), { roles, complexity, realism }]));

  function profile(e) {
    for (const key of e.aliases) {
      if (profiles.has(key)) return profiles.get(key);
    }
    // A new drill needs a club review before it can open or close a session.
    return { roles: "D", complexity: 2, realism: 2 };
  }
  function allows(e, role) {
    const p = profile(e);
    if (!role || !p.roles.includes(role)) return false;
    if (role === "T" && p.realism !== 3) return false;
    return !["A", "T"].includes(role) || window.FSCSheet.fold(e.cat) !== "position game";
  }
  function patterns(n, transfer) {
    if (transfer) return { 2: ["PT", "DT"], 3: ["APT", "ADT"], 4: ["ADPT"], 5: ["ADPPT", "ADDPT"] }[n];
    const start = n === 2 ? "" : "A", middle = n - start.length;
    return Array.from({ length: middle + 1 }, (_, i) => start + "D".repeat(i) + "P".repeat(middle - i));
  }
  function score(e, role, filters) {
    const p = profile(e);
    const age = window.FSCSheet.AGES.findIndex(a => a[0] === filters.age);
    const target = Math.min(3, (role === "A" || role === "D" ? 1 : 2) + (age >= (role === "A" ? 3 : 2) ? 1 : 0));
    let penalty = 0;
    if (filters.players && e.playerRange && +filters.players > e.playerRange[1]) {
      const [min, max] = e.playerRange;
      penalty = Math.floor(filters.players / Math.ceil(filters.players / max)) >= min ? 3 : 6;
    }
    return (p.roles[0] === role ? 5 : 0) - 2 * Math.abs(target - p.complexity) - penalty + (role === "P" ? p.realism : 0);
  }

  // At most five slots. Each mask records the best assignment to a subset of
  // slots. Walk backwards so the same drill cannot be used twice. This keeps
  // a flexible drill available for the one slot no other exercise can fill.
  function select(candidates, filters, previous = []) {
    const unique = new Map();
    for (const x of candidates) {
      if (!unique.has(x.e.id) || x.fixed) unique.set(x.e.id, x);
    }
    const pool = [...unique.values()].sort((a, b) => Number(!!b.fixed) - Number(!!a.fixed));
    const canClose = x => !x.offTopic && allows(x.e, "T");
    const hasTransfer = pool.some(canClose);
    const recent = new Set(previous);
    let best = null;
    for (const pattern of patterns(filters.n, hasTransfer)) {
      const states = [{ score: 0, items: [] }], end = (1 << pattern.length) - 1;
      for (const x of pool) {
        const variety = Math.random() * 1.8 - (recent.has(x.e.id) ? 10 : 0);
        const weights = [...pattern].map(role => {
          if (x.role && x.role !== role) return null;
          if (role === "T" ? !canClose(x) : !allows(x.e, role)) return null;
          return score(x.e, role, filters) + variety;
        });
        for (let mask = end - 1; mask >= 0; mask--) {
          const old = states[mask];
          if (!old) continue;
          for (let j = 0; j < pattern.length; j++) {
            const bit = 1 << j, next = mask | bit;
            if ((mask & bit) || weights[j] === null) continue;
            const value = old.score + weights[j];
            if (states[next] && states[next].score >= value) continue;
            const items = old.items.slice();
            items[j] = { ...x, role: pattern[j] };
            states[next] = { score: value, items };
          }
        }
        // Keep coach-selected blocks in all subsequent assignments.
        if (x.fixed) states.forEach((state, mask) => {
          if (!state.items.some(item => item.e === x.e)) delete states[mask];
        });
      }
      for (const state of states) {
        if (!state) continue;
        const items = state.items.filter(Boolean);
        const roles = items.map(x => x.role);
        const balanced = roles.includes("D") && roles.includes("P");
        // Compare length, closing and opening slots first. Keep a shorter draft
        // if needed. Only then consider role balance, suitability and variety.
        const rank = [items.length, Number(roles.includes("T")), Number(roles.includes("A")),
          state.score + (!hasTransfer && balanced ? 30 : 0)];
        const difference = best && rank.findIndex((value, i) => value !== best.rank[i]);
        if (!best || (difference !== -1 && rank[difference] > best.rank[difference])) best = { items, rank };
      }
    }
    return best ? best.items : [];
  }

  // Round cumulative shares so every minute is accounted for, even with odd totals.
  function distribute(weights, target, gap) {
    const work = target - gap * (weights.length - 1);
    if (!target || work < weights.length || weights.some(n => !n)) return weights.slice();
    const sum = weights.reduce((s, n) => s + n, 0);
    let accumulated = 0, used = 0;
    return weights.map((n, i) => {
      accumulated += n;
      const to = Math.min(work - (weights.length - 1 - i), Math.max(used + 1, Math.round(work * accumulated / sum)));
      const duration = to - used;
      used = to;
      return duration;
    });
  }
  return { labels, profile, allows, select, distribute };
})();
