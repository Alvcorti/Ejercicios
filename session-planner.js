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

  function reviewedProfile(e) {
    for (const key of e.aliases) {
      if (profiles.has(key)) return profiles.get(key);
    }
    return null;
  }
  function profile(e) {
    // A new drill needs a club review before it can open or close a session.
    return reviewedProfile(e) || { roles: "D", complexity: 2, realism: 2 };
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
  // Legacy drafts stored names only, or the preferred role of each exercise
  // in isolation. Keep the coach's order and never invent a role to fill a gap.
  function restoreRoles(items, n, onTopic) {
    if (!items.length || items.length > 5) return;
    const options = items.map(({ e }, i) => [...profile(e).roles].filter(role =>
      allows(e, role) && (role !== "A" || (i === 0 && n > 2)) &&
      (role !== "T" || (i === items.length - 1 && onTopic(e)))));
    const ordered = roles => !roles.join("").includes("PD");
    if (items.every((x, i) => options[i].includes(x.role)) && ordered(items.map(x => x.role))) return;

    // At most five slots. Prefer a complete assignment, then endpoints,
    // a development/application progression and the original labels.
    let best, highest = -1;
    function assign(roles, points) {
      const i = roles.length;
      if (i === items.length) {
        if (roles.includes("D") && roles.includes("P")) points += 20;
        if (points > highest) { highest = points; best = roles; }
        return;
      }
      for (const role of options[i]) {
        const next = [...roles, role];
        if (!ordered(next)) continue;
        const endpoint = role === "A" || role === "T";
        assign(next, points + 200 + (endpoint ? 50 : 0) + (role === items[i].role ? 2 : 0)
          + Number(role === profile(items[i].e).roles[0]));
      }
      assign([...roles, null], points);
    }
    assign([], 0);
    items.forEach((x, i) => { x.role = best[i]; });
  }

  // Soft complexity targets for the club's curriculum stages. Eligibility
  // still comes from the library. Later phases move towards match decisions.
  const targets = {
    "U7-U8":   { A: 1, D: 1, P: 1, T: 1 }, // simple individual actions
    "U9-U10":  { A: 1, D: 1, P: 2, T: 2 }, // solve small-group problems
    "U11-U12": { A: 1, D: 2, P: 2, T: 3 }, // technique into tactical decisions
    "U13-U14": { A: 2, D: 2, P: 3, T: 3 }, // tactical awareness
    "U15-U19": { A: 2, D: 3, P: 3, T: 3 }  // positional and transition demands
  };
  function score(e, role, filters) {
    const p = profile(e);
    const target = targets[filters.age]?.[role];
    let penalty = target ? 3 * Math.abs(target - p.complexity) : 0;
    if (filters.players && e.playerRange && +filters.players > e.playerRange[1]) {
      const [min, max] = e.playerRange;
      penalty += Math.floor(filters.players / Math.ceil(filters.players / max)) >= min ? 3 : 6;
    }
    return (p.roles[0] === role ? 5 : 0) - penalty + (role === "P" ? p.realism : 0);
  }

  // A preference, never a filter. Penalize repeated formats and steps
  // backwards in complexity, especially within the same phase.
  function progression(left, right) {
    if (!left || !right) return 0;
    const a = left.profile || profile(left.e), b = right.profile || profile(right.e);
    const repeat = left.e.cat === right.e.cat ? 2 : 0;
    const drop = Math.max(0, a.complexity - b.complexity);
    return repeat + (left.role === right.role ? 4 : 2) * drop;
  }
  function variety(e, recent) {
    return Math.random() * 1.8 - (recent.get(e.id) || 0);
  }
  function replacement(choices, items, i, filters, recent) {
    let best, highest = -Infinity;
    const role = items[i].role;
    for (const e of choices) {
      const x = { e, role };
      const value = score(e, role, filters) + variety(e, recent)
        - progression(items[i - 1], x) - progression(x, items[i + 1]);
      if (value > highest) { best = e; highest = value; }
    }
    return best;
  }

  // One draw per unique drill, shared by all slots and progression patterns.
  // Only the chosen steps will be copied into the coach's plan.
  function prepare(candidate, filters, recent) {
    const { e, offTopic } = candidate, p = profile(e);
    const bonus = variety(e, recent), steps = {};
    for (const role of p.roles) {
      if (candidate.role && candidate.role !== role) continue;
      if ((role === "T" && offTopic) || !allows(e, role)) continue;
      steps[role] = { candidate, e, role, profile: p, weight: score(e, role, filters) + bonus };
    }
    return { candidate, steps };
  }

  // Each mask represents a subset of the (at most five) slots. Traverse
  // backwards to avoid assigning a drill twice, even for repeated roles.
  function assignments(pattern, prepared) {
    const states = [{ score: 0, items: [] }], end = (1 << pattern.length) - 1;
    for (const { candidate, steps } of prepared) {
      for (let mask = end - 1; mask >= 0; mask--) {
        const old = states[mask];
        if (!old) continue;
        for (let j = 0; j < pattern.length; j++) {
          const bit = 1 << j, next = mask | bit;
          if (mask & bit) continue;
          const step = steps[pattern[j]];
          if (!step) continue;
          const value = old.score + step.weight
            - progression(old.items[j - 1], step) - progression(step, old.items[j + 1]);
          if (states[next] && states[next].score >= value) continue;
          const items = old.items.slice();
          items[j] = step;
          states[next] = { score: value, items };
        }
      }
      // A coach-selected block must survive every later assignment.
      if (candidate.fixed) states.forEach((state, mask) => {
        if (!state.items.some(step => step.candidate === candidate)) delete states[mask];
      });
    }
    return states;
  }

  function select(candidates, filters, recent = new Map()) {
    const unique = new Map();
    for (const x of candidates) {
      if (!unique.has(x.e.id) || x.fixed) unique.set(x.e.id, x);
    }
    const pool = [...unique.values()].sort((a, b) => Number(!!b.fixed) - Number(!!a.fixed));
    const hasTransfer = pool.some(x => !x.offTopic && allows(x.e, "T"));
    const prepared = pool.map(x => prepare(x, filters, recent));
    let best = null;
    for (const pattern of patterns(filters.n, hasTransfer)) {
      for (const state of assignments(pattern, prepared)) {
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
    const result = best ? best.items.map(({ candidate, role }) => ({ ...candidate, role })) : [];
    // Only order new blocks within the same phase. Never move a saved draft
    // or rearrange the coach's existing blocks when filling a short session.
    if (!pool.some(x => x.role)) {
      result.sort((a, b) => "ADPT".indexOf(a.role) - "ADPT".indexOf(b.role)
        || profile(a.e).complexity - profile(b.e).complexity
        || profile(a.e).realism - profile(b.e).realism);
    }
    return result;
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
  return { labels, reviewedProfile, profile, allows, restoreRoles, select, replacement, distribute };
})();
