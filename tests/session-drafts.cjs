// Run with Node 22+ from a checkout: node --test tests/session-drafts.cjs
// Each visit runs the production scripts with fresh controls, in-memory storage and synthetic CSV.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

function library(players = "8", age = "U11-U12", objective = "Passing", visible = "Yes") {
  return [
    "Exercise,Image,Category,Players,Age,Objective,Visible,Duration,Alias",
    `Circle,,Rondo,${players},${age},${objective},${visible},10,Pass and Move Squares`,
    "Final,,Game,12,U11-U12,Passing,Yes,20,Game 7v7 Break the Line",
    "Older,,Game,12,U15-U19,Passing,Yes,12",
    "Large,,Rondo,16,U11-U12,Passing,Yes,15",
    "Other,,Technical,12,U11-U12,Pressing,Yes,7,Third-Man Passing Activation",
    "Hidden,,Rondo,8,U11-U12,Passing,No,10"
  ].join("\n");
}

// Only the control behavior used by the session form. No browser profile or network access.
class Field extends EventTarget {
  constructor(id) {
    super();
    this.id = id;
    this.value = "";
    this.dataset = {};
    this.parentElement = {};
    this.classList = { add() {}, toggle() {} };
  }
  insertAdjacentHTML(where, html) { this.innerHTML += html; }
  contains() { return false; }
  setAttribute() {}
  focus() {}
  select() {}
  scrollIntoView() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
async function visit(csv = library(), draft, pin, { offer, now, failBuildSave, memory = new Map(), failCopySave, failHistory, search = "", hash = "#build", weekly = () => "Age,Date,Exercise 1" } = {}) {
  const ui = Object.fromEntries([...read("sessions.html").matchAll(/id="(\w+)"/g)]
    .map(([, id]) => [id, new Field(id)]));
  const buttons = [2,3,4,5].map(n => ({
    dataset: { n: String(n) },
    setAttribute(key, value) { if (key === "aria-checked") this.selected = value; }
  }));
  ui.bN.querySelectorAll = () => buttons;
  ui.bN.querySelector = () => buttons.find(b => b.selected);
  if (draft) memory.set("fsc-s-build", JSON.stringify(draft));
  if (offer) memory.set("fsc-s-offer", JSON.stringify(offer));
  if (pin) memory.set("fsc-s-pin", JSON.stringify(pin));
  const window = new EventTarget();
  window.FSC_NOW = now;
  const document = Object.assign(new Field(), { title: "Sessions", getElementById: id => ui[id] });
  document.querySelectorAll = selector => selector.startsWith(".libsync") ? [ui.libSync] : [];
  const location = { hash, search, pathname: "/sessions.html" };
  const history = { replaceState(_data, _title, path) { location.search = new URL(path, "https://example.org").search; } };
  ui.buildView.hidden = ui.weekView.hidden = true;
  const requests = [], previews = [];
  let printed = "";
  Object.assign(window, { scrollTo() {}, requestIdleCallback() {}, print() { printed = ui.printSheet.innerHTML; } });
  const ctx = vm.createContext({ window, document, location, history, URLSearchParams, requestIdleCallback: window.requestIdleCallback, CustomEvent, setTimeout, clearTimeout,
    localStorage: { get length() { return memory.size; }, key: i => [...memory.keys()][i],
      getItem: k => memory.get(k) ?? null, setItem: (k,v) => {
      if (failHistory && k === "fsc-s-history-v1") throw new Error("storage full");
      if (failCopySave && k.startsWith("fsc-s-copy:")) throw new Error("storage full");
      if (failBuildSave && k === "fsc-s-build") throw new Error("storage full");
      memory.set(k,v);
    }, removeItem: k => memory.delete(k) },
    fetch: async url => {
      const tab = new URL(url).searchParams.get("sheet");
      requests.push(tab);
      return { ok: true, text: async () => tab === "Sesiones" ? weekly() : csv };
    }
  });
  vm.runInContext(read("sheet.js"), ctx, { filename: "sheet.js" });
  window.FSCSheet.preparePrint = list => previews.push(...list.map(x => x.name));
  vm.runInContext(read("session-planner.js"), ctx, { filename: "session-planner.js" });
  vm.runInContext(read("saved-sessions.js"), ctx, { filename: "saved-sessions.js" });
  vm.runInContext(read("sessions.js"), ctx, { filename: "sessions.js" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ui.sEmpty.hidden, true, ui.sEmpty.innerHTML);
  const saved = () => JSON.parse(memory.get("fsc-s-build"));
  const names = () => saved().items.map(x => x.name);
  return { ui, document, window, printedHTML: () => printed, saved, names, requests, previews, location, externalDraft: draft => memory.set("fsc-s-build", JSON.stringify(draft)), stored: k => JSON.parse(memory.get("fsc-s-" + k) || "null"),
    build(n = 2, obj = "Passing") {
      ui.bAge.value = "U11-U12"; ui.bPlayers.value = "12"; ui.bObj.value = obj;
      buttons.forEach(b => b.selected = +b.dataset.n === n);
      ui.bForm.dispatchEvent(new Event("submit"));
    },
    async refresh(next) { csv = next; await window.FSCSheet.refreshLibrary(); },
    printButton() { printed = ""; ui.bPrint.dispatchEvent(new Event("click")); return printed; },
    route(hash) { location.hash = hash; window.dispatchEvent(new Event("hashchange")); },
    print() { window.dispatchEvent(new Event("beforeprint")); return ui.printSheet.innerHTML; }
  };
}
const published = "Age,Date,Exercise 1,Title\nU11-U12,2025-01-06,Circle,Club plan";
const settled = () => new Promise(resolve => setImmediate(resolve));
test("builder skips weekly data and a slow week cannot replace a visible draft", async () => {
  const week = Promise.withResolvers();
  const page = await visit(library(), { names: ["Final"] }, null, { weekly: () => week.promise });
  assert.deepEqual(page.requests, ["Ejercicios"]);
  assert.deepEqual(page.previews, ["Final"]);
  page.route("#week-1");
  page.route("#week-2");
  assert.match(page.print(), /Loading weekly sessions/);
  assert.ok(page.ui.weekPrint.hidden);
  page.route("#build");
  week.resolve(published);
  await settled();
  assert.match(page.print(), /Final/);
  assert.ok(!page.previews.includes("Circle"));
  page.route("#week-2");
  assert.match(page.print(), /Club plan/);
  assert.deepEqual(page.requests, ["Ejercicios", "Sesiones"]);
});
test("a weekly link prepares only its own diagrams until the builder opens", async () => {
  const page = await visit(library(), { names: ["Final"] }, null,
    { hash: "#week-2/2025-01-06", weekly: () => published });
  assert.deepEqual(page.previews, ["Circle"]);
  assert.match(page.print(), /Club plan/);
  page.route("#build");
  assert.deepEqual(page.previews, ["Circle", "Final"]);
  assert.match(page.print(), /Final/);
});
test("weekly sheet failure has a retry and never prints an empty schedule as fact", async () => {
  let valid = false;
  const page = await visit(library(), null, null, { hash: "#week-2", weekly: () => valid ? published : "Invalid" });
  assert.match(page.ui.weekBody.innerHTML, /weekRetry/);
  assert.match(page.print(), /load the weekly sessions/);
  valid = true;
  page.ui.weekBody.closest = selector => selector === "#weekRetry";
  page.ui.weekBody.dispatchEvent(new Event("click"));
  await settled();
  assert.match(page.print(), /Club plan/);
  assert.equal(page.requests.filter(t => t === "Sesiones").length, 2);
});
async function ready() {
  const page = await visit();
  page.build();
  assert.equal(page.ui.bPrint.disabled, false);
  assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
  return page;
}

test("filters, order, target time, requested count and no silent fillers", async () => {
  const page = await visit();
  page.ui.bTarget.value = "60";
  const change = new Event("change");
  Object.defineProperty(change, "target", { value: page.ui.bTarget });
  page.ui.bForm.dispatchEvent(change);
  for (const n of [2,3,4,5]) {
    page.build(n);
    assert.deepEqual(page.names(), ["Circle", "Final"]);
    assert.equal(page.saved().applied.n, n);
    assert.match(page.ui.bNote.innerHTML, /total 60 min.*target 60 min: on target/);
    assert.equal(page.ui.bPrint.disabled, false);
    assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
  }
  page.build(3, "");
  assert.deepEqual(page.names(), ["Other", "Circle", "Final"]);
});
test("unchanged draft restores the reminder and current form separately", async () => {
  const page = await ready();
  const restored = await visit(library(), page.saved());
  assert.deepEqual(restored.saved(), page.saved());
  assert.match(restored.print(), /Adapt exercise 1 to include all 12 players/);
  restored.ui.bPlayers.value = "10";
  restored.ui.bForm.dispatchEvent(new Event("change"));
  const pending = await visit(library(), restored.saved());
  assert.equal(pending.saved().applied.players, "12");
  assert.equal(pending.saved().form.players, "10");
  assert.equal(pending.ui.bPrint.disabled, true);
  assert.match(pending.print(), /filters changed/);
});
test("one reminder for multiple exercises, no saved choices or print gate", async () => {
  const csv = library("6").replace("Final,,Game,12", "Final,,Game,10");
  const page = await visit(csv);
  page.build();
  const old = page.saved();
  old.items[0].org = "6 play, the other 6 work at another station";
  const restored = await visit(csv, old);
  for (const plan of [page, restored]) {
    assert.equal(plan.ui.bPrint.disabled, false);
    assert.doesNotMatch(plan.ui.bBody.innerHTML, /data-org|another station|rotate in/);
    assert.ok(plan.saved().items.every(item => !("org" in item)));
    for (const output of [plan.ui.bNote.innerHTML, plan.printButton(), plan.print()]) {
      assert.equal(output.split("Adapt exercises 1 and 2 to include all 12 players.").length, 2);
      assert.doesNotMatch(output, /another station|rotate in/);
    }
  }
});
test("any number only prompts for incompatible player ranges", async () => {
  for (const players of ["8","8-12","8+"]) {
    const page = await visit(library(players).replace(/^(Older|Large),.*$/gm, ""));
    page.build();
    page.ui.bPlayers.value = "";
    page.ui.bForm.dispatchEvent(new Event("submit"));
    for (const output of [page.print(), page.ui.bNote.innerHTML])
      assert.equal(output.includes("Adapt them to your group size"), players === "8");
  }
});
for (const mode of ["refresh", "restore"]) {
  async function change(csv) {
    const page = await ready();
    if (mode === "restore") return visit(csv, page.saved());
    await page.refresh(csv);
    return page;
  }
  test(mode + " updates the player count without requiring a decision", async () => {
    const page = await change(library("10"));
    assert.deepEqual(page.names(), ["Circle", "Final"]);
    assert.equal(page.ui.bPrint.disabled, false);
    assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
    assert.match(page.print(), /<b>Players<\/b> 10/);
  });
  test(mode + " drops the reminder when all 12 can play", async () => {
    const page = await change(library("8-12"));
    assert.equal(page.ui.bPrint.disabled, false);
    assert.doesNotMatch(page.print(), /Adapt exercise|Organisation/);
    assert.doesNotMatch(page.ui.bNote.innerHTML, /Adapt exercise/);
  });
  for (const [label, csv] of [
    ["more players than available", library("14")],
    ["a different age", library("8", "U15-U19")],
    ["a different concept", library("8", "U11-U12", "Dribbling")]
  ]) {
    test(mode + " keeps but flags an exercise now requiring " + label, async () => {
      const page = await change(csv);
      assert.deepEqual(page.names(), ["Circle", "Final"]);
      assert.equal(page.ui.bPrint.disabled, true);
      assert.match(page.ui.bNote.innerHTML, /Circle.*no longer match/);
      assert.match(page.print(), /Circle.*no longer match/);
      assert.doesNotMatch(page.ui.bBody.innerHTML.split("</article>")[0], /Works on Passing/);
      page.ui.bAgain.dispatchEvent(new Event("click"));
      assert.deepEqual(page.names(), ["Final"]);
      assert.equal(page.ui.bPrint.disabled, false);
    });
  }
  test(mode + " keeps a relevant reminder", async () => {
    const page = await change(library("6-8"));
    assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
    assert.equal(page.ui.bPrint.disabled, false);
  });
  test(mode + " retires unpublished exercises from draft and print", async () => {
    const page = await change(library("8","U11-U12","Passing","No"));
    assert.deepEqual(page.names(), ["Final"]);
    assert.match(page.ui.bNote.innerHTML, /Taken out of your plan/);
    assert.doesNotMatch(page.print(), /Circle/);
  });
}
test("a refresh in the weekly view also updates the builder", async () => {
  const page = await ready();
  page.route("#week-2");
  await page.refresh(library("10"));
  page.route("#build");
  assert.match(page.ui.bNote.innerHTML, /Adapt exercise 1 to include all 12 players/);
  assert.equal(page.ui.bPrint.disabled, false);
  assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
});
test("Post-Game block stays fixed through regeneration and refresh", async () => {
  const page = await visit(library(), null, { id: "circle", name: "Circle", principle: "Support", watch: "1", rule: "Look up" });
  page.build();
  page.ui.bAgain.dispatchEvent(new Event("click"));
  await page.refresh(library("10"));
  assert.deepEqual(page.names(), ["Circle", "Final"]);
  assert.equal(page.saved().items[0].kind, "pinned");
  assert.equal(page.ui.bPrint.disabled, false);
  assert.match(page.print(), /Look up/);
});

test("a failed refresh keeps a good plan and its reminder", async () => {
  const page = await ready();
  const before = page.saved();
  await page.refresh("invalid sheet");
  assert.match(page.ui.libSync.innerHTML, /Couldn't refresh/);
  assert.deepEqual(page.saved(), before);
  assert.match(page.print(), /Adapt exercise 1 to include all 12 players/);
});
test("the button and browser print command show the same reminder", async () => {
  const page = await ready();
  assert.equal(page.printButton(), page.print());
  await page.refresh(library("10"));
  assert.match(page.printButton(), /Adapt exercise 1 to include all 12 players/);
  assert.equal(page.printButton(), page.print());
});
test("a deliberately off-topic Post-Game block is still printable", async () => {
  const page = await visit(library(), null, { id: "other", name: "Other", principle: "Cover", watch: "2", rule: "Check behind" });
  page.build(3);
  assert.deepEqual(page.names(), ["Other", "Circle", "Final"]);
  assert.equal(page.ui.bPrint.disabled, false);
  assert.match(page.print(), /Check behind/);
  assert.match(page.print(), /Passing \(2 of 3 exercises\)/);
});
test("no matches prevents stale output and a new build recovers", async () => {
  const page = await ready();
  page.ui.bPlayers.value = "6";
  page.ui.bAgain.dispatchEvent(new Event("click"));
  assert.deepEqual(page.names(), []);
  assert.match(page.ui.bBody.innerHTML, /No Passing exercise fits/);
  assert.doesNotMatch(page.print(), /Circle|Final/);
  page.build();
  assert.deepEqual(page.names(), ["Circle", "Final"]);
});

// Synthetic counts let us exercise the slot rules without a network or a live sheet.
const duels = [
  "Exercise,Image,Category,Players,Age,Objective,Visible,Duration",
  "1v1 Competition,,Technical,12,U11-U12,1v1,Yes,12",
  "1v1 +4,,Technical,12,U11-U12,1v1,Yes,10",
  "1v1 Two-Sided Game,,Technical,12,U11-U12,1v1,Yes,10",
  "Individual Defense Game,,Technical,12,U11-U12,1v1,Yes,15",
  "Game 7v7 Build Up,,Game,12,U11-U12,Build-up,Yes,20",
  "Game 7v7 Break the Line,,Game,14,U11-U12,1v1,Yes,20"
].join("\n");
function bodyEvent(page, event, key, index, value) {
  const selector = "[data-" + key + "]";
  const control = { dataset: { [key]: String(index) }, value };
  page.ui.bBody.closest = query => query === selector ? control : null;
  page.ui.bBody.dispatchEvent(new Event(event));
}
function changeSetting(page, id, value) {
  const event = new Event("change");
  page.ui[id].value = String(value);
  Object.defineProperty(event, "target", { value: page.ui[id] });
  page.ui.bForm.dispatchEvent(event);
}

test("1v1 without an eligible transfer keeps the requested count and recommends a game in both print paths", async () => {
  const page = await visit(duels);
  for (const n of [2, 3, 4]) {
    page.build(n, "1v1");
    const roles = page.saved().items.map(x => x.role);
    assert.equal(new Set(page.names()).size, n);
    assert.equal(roles.includes("A"), n > 2);
    if (n > 2) assert.equal(roles[0], "A");
    assert.equal(roles.at(-1), "P");
    assert.ok(!roles.includes("T"));
    assert.match(page.ui.bBody.innerHTML, /Real Game.*take on a defender/);
    assert.match(page.print(), /Real Game.*take on a defender/);
    assert.equal(page.printButton(), page.print());
  }
});

test("transfer is preferred even outside Game, with one candidate reserved for the last slot", async () => {
  const page = await visit(duels + "\nBuild Up 8v6,,Situation Game,12,U11-U12,1v1,Yes,20");
  page.build(4, "1v1");
  assert.deepEqual(page.saved().items.map(x => x.role), ["A","D","P","T"]);
  assert.equal(page.names().at(-1), "Build Up 8v6");
  assert.doesNotMatch(page.ui.bBody.innerHTML, /Real Game/);
  assert.doesNotMatch(page.print(), /Real Game/);
  await page.refresh(duels);
  assert.match(page.print(), /Real Game/);
});

test("manual minutes survive same-role swaps, reload and a library refresh", async () => {
  const page = await visit(duels);
  page.build(3, "1v1");
  changeSetting(page, "bGap", 0);
  changeSetting(page, "bTarget", 75);
  const first = page.saved().items;
  assert.equal(first.reduce((sum, x) => sum + x.minutes, 0), 75);
  bodyEvent(page, "change", "minutes", 0, "38");
  bodyEvent(page, "click", "swap", 0);
  const swapped = page.saved().items;
  assert.equal(swapped[0].role, "A");
  assert.equal(swapped[0].minutes, 38);
  assert.ok(swapped[0].id !== first[0].id);
  assert.deepEqual(swapped.slice(1), first.slice(1));
  const restored = await visit(duels, page.saved());
  await restored.refresh(duels);
  assert.deepEqual(restored.saved().items, swapped);
  assert.match(restored.print(), /38 min/);
  assert.match(restored.print(), /Suggested timings are flexible/);
  changeSetting(restored, "bGap", 3);
  assert.equal(restored.saved().items.reduce((sum, x) => sum + x.minutes, 0), 69);
  assert.match(restored.print(), /on target/);
});

test("role priority never consumes the only activation and position games stay in the middle", async () => {
  const page = await visit([
    duels.split("\n")[0], duels.split("\n")[1],
    "Position Game Attacking Mid Third,,Game,12,U11-U12,1v1,Yes,15",
    "Break the Line 4v2,,Position Game,12,U11-U12,1v1,Yes,10"
  ].join("\n"));
  page.build(3, "1v1");
  assert.equal(page.names()[0], "1v1 Competition");
  assert.deepEqual(page.saved().items.map(x => x.role), ["A","D","P"]);
  bodyEvent(page, "click", "swap", 0);
  assert.equal(page.names()[0], "1v1 Competition");
});

test("five exercises without transfer and one pinned block keep five distinct slots", async () => {
  const csv = duels + "\nRondo 4v2,,Rondo,12,U11-U12,1v1,Yes,4x3";
  const page = await visit(csv, null, { id: "1v1-competition", name: "1v1 Competition", rule: "Change pace" });
  page.build(5, "1v1");
  page.ui.bAgain.dispatchEvent(new Event("click"));
  assert.equal(new Set(page.names()).size, 5);
  assert.equal(page.saved().items[0].role, "A");
  assert.equal(page.saved().items.filter(x => x.kind === "pinned").length, 1);
  assert.match(page.print(), /Change pace/);
  assert.match(page.print(), /Real Game/);
});

test("timing reset keeps the exercises and restores the requested length", async () => {
  const page = await visit(duels);
  page.build(2, "1v1");
  changeSetting(page, "bTarget", 60);
  const names = page.names();
  bodyEvent(page, "change", "minutes", 0, "38");
  assert.equal(page.saved().items[0].minutes, 38);
  page.ui.bReset.dispatchEvent(new Event("click"));
  assert.deepEqual(page.names(), names);
  assert.match(page.ui.bNote.innerHTML, /Work 58 min.*breaks 2 min.*total 60 min/);
  assert.equal(page.printButton(), page.print());
});

test("a general activation is only added explicitly and does not displace a transfer", async () => {
  const page = await visit(library("12"));
  page.build(3);
  assert.deepEqual(page.names(), ["Circle", "Final"]);
  assert.match(page.ui.bNote.innerHTML, /bFill/);
  page.ui.bNote.closest = selector => selector === "#bFill";
  page.ui.bNote.dispatchEvent(new Event("click"));
  assert.deepEqual(page.names(), ["Other", "Circle", "Final"]);
  assert.deepEqual(page.saved().items.map(x => x.role), ["A", "D", "T"]);
  assert.match(page.print(), /Passing \(2 of 3 exercises\)/);
  assert.doesNotMatch(page.print(), /Real Game/);
});

test("repair legacy transition roles in place, including a draft already saved with four activations", async () => {
  const names = ["Directional Rondo", "5 Team Rondo", "Conditional Rondo", "Rondo 4v2", "Game 7v7 Build Up"];
  const csv = [duels.split("\n")[0], ...names.map((name, i) =>
    name + ",," + (i === 4 ? "Game" : "Rondo") + ",18,U11-U12,Transition,Yes,12")].join("\n");
  const applied = { age: "U11-U12", players: "18", obj: "Transition", n: 5 };
  const items = names.map((name, i) => ({ name, role: i === 4 ? "T" : "A", minutes: [10,12,16,20,24][i] }));
  for (const draft of [{ ...applied, names }, { applied, items, target: "90", gap: 2 }]) {
    const page = await visit(csv, draft);
    assert.deepEqual(page.names(), names);
    assert.deepEqual(page.saved().items.map(x => x.role), ["A","D","D","D","T"]);
    if (draft.items) assert.deepEqual(page.saved().items.map(x => x.minutes), items.map(x => x.minutes));
    assert.deepEqual((await visit(csv, page.saved())).saved(), page.saved());
    assert.doesNotMatch(page.print(), /Real Game/);
  }
});

test("repair respects the two-drill exception and never invents a role for an activation-only drill", async () => {
  const csv = duels + "\nRondo 4v1,,Rondo,12,U11-U12,1v1,Yes,10";
  const draft = { n: 2, obj: "1v1", names: ["1v1 Competition", "Individual Defense Game"] };
  const page = await visit(csv, draft);
  assert.deepEqual(page.saved().items.map(x => x.role), ["D","P"]);
  assert.match(page.print(), /Real Game/);
  const old = await visit(csv, { ...draft, names: ["1v1 Competition", "Rondo 4v1"] });
  assert.deepEqual(old.saved().items.map(x => x.role), ["D", null]);
  assert.match(old.ui.bNote.innerHTML, /Some saved exercises/);
  assert.match(old.print(), /Rondo 4v1/);
});

const rotation = [duels.split("\n")[0], ...["Pass and Move Profiles", "Rondo 4v1",
  "Mannequin Rondo", "Wheel of Passes: Progressive Passing", "Individual Defense Game", "Game 7v7 Break the Line"]
  .map(name => name + ",,Technical,12,U11-U12,1v1,Yes,12")].join("\n");

test("rotate four suitable openings across builds and reloads without changing the closing block", async () => {
  let page = await visit(rotation);
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    page.build(3, "1v1");
    assert.deepEqual(page.saved().items.map(x => x.role), ["A","D","T"]);
    assert.equal(page.names()[2], "Game 7v7 Break the Line");
    seen.add(page.names()[0]);
    page = await visit(rotation, page.saved());
  }
  assert.equal(seen.size, 4);
  page.build(2, "1v1");
  assert.deepEqual(page.saved().items.map(x => x.role), ["D","T"]);
  for (let i = 0; i < 15; i++) page.build(3, "1v1");
  assert.equal(page.saved().recent.length, 12);
});

test("repeated swaps prefer unused activations and preserve the other exercises", async () => {
  const page = await visit(rotation);
  page.build(3, "1v1");
  const middleAndEnd = page.saved().items.slice(1);
  const seen = new Set([page.names()[0]]);
  for (let i = 0; i < 3; i++) {
    bodyEvent(page, "click", "swap", 0);
    assert.deepEqual(page.saved().items.slice(1), middleAndEnd);
    seen.add(page.names()[0]);
  }
  assert.equal(seen.size, 4);
});

test("when both fit, prefer a simpler closing situation for younger players", async () => {
  const csv = [duels.split("\n")[0], ...["Individual Defense Game", "One-Minute 2v2 Promotion Games", "Game 7v7 Break the Line"]
    .map(name => name + ",,Situation Game,12,U7-U19,1v1,Yes,12")].join("\n");
  const page = await visit(csv);
  page.build(2, "1v1");
  for (const [age, last] of [["U7-U8","One-Minute 2v2 Promotion Games"], ["U15-U19","Game 7v7 Break the Line"]]) {
    page.ui.bAge.value = age;
    page.ui.bForm.dispatchEvent(new Event("submit"));
    assert.equal(page.names().at(-1), last);
    assert.deepEqual(page.saved().items.map(x => x.role), ["D","T"]);
  }
});

test("a repeated development phase progresses from simpler to more complex tasks", async () => {
  const csv = [duels.split("\n")[0], ...["Pass and Move Profiles", "Positional Rondo 5v2",
    "1v1 Competition", "3 Team Possession Breaking the Line", "Game 7v7 Break the Line"]
    .map(name => name + ",,Rondo,12,U11-U12,Passing,Yes,12")].join("\n");
  const page = await visit(csv);
  page.build(5);
  assert.deepEqual(page.saved().items.map(x => x.role), ["A","D","D","P","T"]);
  assert.deepEqual(page.names().slice(1,3), ["1v1 Competition","Positional Rondo 5v2"]);
});

const tuesday = [
  duels.split("\n")[0],
  "Rondo 4v1,,Rondo,15,U11-U19,Finishing,Yes,10",
  "Individual Defense Game,,Technical,15,U11-U19,Finishing,Yes,12",
  "Game 7v7 Break the Line,,Game,15,U11-U19,Finishing,Yes,20",
  "Build Up 8v6,,Situation Game,15,U11-U19,Build-up,Yes,20",
  "Directional Rondo,,Rondo,15,U11-U19,Build-up,Yes,10",
  "Possession 8v5,,Possession Game,15,U11-U19,Build-up,Yes,12"
].join("\n");
const suggestion = { id: "build-up-8v6", name: "Build Up 8v6", age: "U15-U19", principle: "Build play",
  card: "shared", watch: "1", rule: "Start at the goalkeeper", ask: "Where is the support?", ref: "abc", added: 10 };
const finishing = { applied: { age: "U15-U19", obj: "Finishing", players: "15", n: 3 }, gap: 2, target: "75",
  items: ["Rondo 4v1", "Individual Defense Game", "Game 7v7 Break the Line"].map((name, i) =>
    ({ name, kind: "match", minutes: [12, 38, 21][i], role: "ADT"[i] })) };
const choose = (page, action) => page.ui["choice" + action].dispatchEvent(new Event("click"));

test("opening, rejecting or cancelling a Post-Game offer never replaces the plan or the existing pin", async () => {
  const prior = { ...suggestion, id: "rondo-4v1", added: 2 };
  const page = await visit(tuesday, finishing, prior, { offer: suggestion });
  assert.equal(page.ui.bChoice.hidden, false);
  assert.deepEqual(page.saved(), finishing);
  assert.deepEqual(page.stored("pin"), prior);
  assert.match(page.print(), /Choose a session/);
  page.ui.choicePlayers.value = "12";
  for (const action of ["Mix", "Match"]) {
    choose(page, action);
    assert.match(page.ui.choiceError.textContent, /at least 15/);
    assert.deepEqual(page.saved(), finishing);
    assert.deepEqual(page.stored("pin"), prior);
  }
  choose(page, "Cancel");
  assert.deepEqual(page.saved(), finishing);
  assert.equal(page.stored("offer"), null);
  assert.deepEqual(page.stored("pin"), prior);
});

test("combine keeps the complete weekly draft, timings, order and closing transfer across reload", async () => {
  const page = await visit(tuesday, finishing, null, { offer: suggestion });
  assert.match(page.ui.choiceDetail.textContent, /97 min including breaks/);
  choose(page, "Mix");
  assert.equal(page.saved().applied.obj, "Finishing");
  assert.deepEqual(page.names(), ["Rondo 4v1", "Individual Defense Game", "Build Up 8v6", "Game 7v7 Break the Line"]);
  assert.deepEqual(page.saved().items.map(x => x.minutes), [12,38,20,21]);
  assert.match(page.print(), /Start at the goalkeeper/);
  assert.match(page.ui.bPin.innerHTML, /#post\/shared\?age=U15-U19&amp;ref=abc/);
  const again = await visit(tuesday, page.saved(), page.stored("pin"), { offer: suggestion });
  choose(again, "Mix");
  assert.deepEqual(again.names(), page.names());
  assert.deepEqual(again.saved().items, page.saved().items);
});

test("match-only switches from Finishing to Build-up and keeps the selected drill fixed", async () => {
  const page = await visit(tuesday, finishing, null, { offer: suggestion });
  choose(page, "Match");
  assert.equal(page.saved().applied.obj, "Build-up");
  assert.equal(page.saved().items.filter(x => x.kind === "pinned").length, 1);
  assert.deepEqual(page.names(), ["Directional Rondo", "Possession 8v5", "Build Up 8v6"]);
  assert.match(page.print(), /Where is the support/);
  assert.doesNotMatch(page.print(), /Finishing/);
});

test("weekly only keeps the coach's exact plan even when the suggestion is unavailable", async () => {
  const page = await visit(tuesday, finishing, null, { offer: { ...suggestion, id: "missing" } });
  choose(page, "Keep");
  assert.deepEqual(page.saved(), finishing);
  assert.equal(page.stored("pin"), null);
  assert.equal(page.stored("offer"), null);
  assert.doesNotMatch(page.print(), /Start at the goalkeeper/);
});

test("a coach starting on Tuesday can choose a new weekly objective with or without the match block", async () => {
  for (const action of ["Keep", "Mix"]) {
    const page = await visit(tuesday, null, null, { offer: suggestion });
    page.ui.choiceWeek.value = "new:Finishing";
    page.ui.choiceCount.value = "4";
    choose(page, action);
    assert.equal(page.saved().applied.obj, "Finishing");
    assert.equal(page.names().includes("Build Up 8v6"), action === "Mix");
    assert.equal(page.names().at(-1), "Game 7v7 Break the Line");
    assert.equal(page.saved().items[0].role, "A");
  }
});

test("published club plan uses this week and observation age only, leaving private draft alone on weekly-only", async () => {
  const options = { offer: suggestion, now: "2026-12-29T18:00:00Z", weekly: () => [
    "Age,Date,Objective,Exercise 1,Exercise 2,Exercise 3",
    "U15-U19,2026-12-21,Build-up,Directional Rondo,Possession 8v5,Build Up 8v6",
    "U15-U19,2026-12-28,Finishing,Rondo 4v1,Individual Defense Game,Game 7v7 Break the Line"
  ].join("\n") };
  for (const action of ["Keep","Mix"]) {
    const page = await visit(tuesday, finishing, null, options);
    assert.match(page.ui.choiceWeek.innerHTML, /Club · Finishing/);
    page.ui.choiceWeek.value = "club";
    choose(page, action);
    if (action === "Keep") {
      assert.equal(page.location.hash, "#week-4/2026-12-28");
      assert.deepEqual(page.saved(), finishing);
    } else {
      assert.deepEqual(page.names(), ["Rondo 4v1", "Individual Defense Game", "Build Up 8v6", "Game 7v7 Break the Line"]);
    }
  }
});

test("Post-Game hand-off returns to the original team, game and shared age without sending notes", async () => {
  const ui = Object.fromEntries([...read("match-observation.html").matchAll(/id="(\w+)"/g)]
    .map(([, id]) => [id, new Field(id)]));
  const document = Object.assign(new Field(), { title: "Sessions", getElementById: id => ui[id], body: new Field() });
  const window = Object.assign(new EventTarget(), { scrollTo() {}, FSCSheet: {
    rows: async tab => tab === "Match Observation" ? [{ id: "shared", age_group: "U13-U14, U15-U19",
      phase: "Attacking", principle: "Build play", watch_1: "Support", watch_2: "Move" }]
      : [{ card_id: "shared", watch: "1", drill_url: "build-up-8v6", rule: "Support", ask: "Where?" }],
    library: async () => ({ resolve: () => ({ ...suggestion, visible: true }) }),
    syncLine() {}, imgSrc() { return ""; }, pic() { return ""; }, preparePrint() {}
  } });
  const location = { hash: "#pre/shared?age=U15-U19" };
  const history = { replaceState(a, b, hash) { location.hash = hash; } };
  const localStorage = { getItem(k) { return this[k] || null; }, setItem(k,v) { this[k] = v; }, removeItem(k) { delete this[k]; } };
  vm.runInNewContext(read("match-observation.js"), { document, window, location, history, localStorage,
    URLSearchParams, crypto: require("node:crypto").webcrypto, setTimeout, clearTimeout });
  await settled();
  assert.equal(ui.pAge.value, "U15-U19");
  assert.match(ui.moActions.innerHTML, /#post\/shared\?age=U15-U19/);
  const route = hash => { ui.pAge.value = ""; location.hash = hash; window.dispatchEvent(new Event("hashchange")); };
  route("#post/shared?age=U15-U19");
  ui.mTeam.value = "Team A";
  ui.mGame.value = "2";
  ui.moMatch.dispatchEvent(new Event("change"));
  ui.moPriority.value = "private note";
  ui.moPriority.dispatchEvent(new Event("input"));
  ui.moFocus.closest = () => ({ dataset: { focus: "0" } });
  ui.moFocus.dispatchEvent(new Event("click"));
  ui.moSugg.closest = selector => selector === "#moAddNext";
  ui.moSugg.dispatchEvent(new Event("click"));
  const offer = JSON.parse(localStorage["fsc-s-offer"]);
  assert.equal(localStorage["fsc-s-pin"], undefined);
  assert.doesNotMatch(JSON.stringify(offer), /Team A|private note/);
  assert.equal(location.href, "sessions.html#build");
  ui.mTeam.value = "Team B";
  ui.mGame.value = "1";
  ui.moMatch.dispatchEvent(new Event("change"));
  const page = await visit(tuesday, finishing, null, { offer });
  const link = page.ui.choiceBack.href;
  assert.doesNotMatch(link, /Team A|private note/);
  route(link.slice(link.indexOf("#")));
  assert.equal(ui.mTeam.value, "Team A");
  assert.equal(ui.mGame.value, "2");
  assert.equal(ui.pAge.value, "U15-U19");
  assert.equal(ui.moPriority.value, "private note");
  route(location.hash + "x");
  assert.equal(ui.moCard.hidden, true);
  assert.match(ui.moEmpty.innerHTML, /unavailable/);
});

test("storage failure rolls back the pin and leaves the weekly plan and proposal recoverable", async () => {
  const prior = { ...suggestion, id: "rondo-4v1", added: 2 };
  const page = await visit(tuesday, finishing, prior, { offer: suggestion, failBuildSave: true });
  choose(page, "Match");
  assert.match(page.ui.choiceError.textContent, /storage/);
  assert.deepEqual(page.saved(), finishing);
  assert.deepEqual(page.stored("pin"), prior);
  assert.deepEqual(page.stored("offer"), suggestion);
});

test("a multi-concept suggestion requires a deliberate match focus and uses the selected alternative's cues", async () => {
  const alt = { id: "directional-rondo", name: "Directional Rondo", rule: "Scan first", ask: "Who is free?" };
  const csv = tuesday.replace("Directional Rondo,,Rondo,15,U11-U19,Build-up,", "Directional Rondo,,Rondo,15,U11-U19,Build-up;Possession,");
  const page = await visit(csv, finishing, null, { offer: { ...suggestion, alts: [alt] } });
  page.ui.choiceDrill.value = "1";
  page.ui.choiceDrill.dispatchEvent(new Event("change"));
  choose(page, "Match");
  assert.match(page.ui.choiceError.textContent, /Choose a match focus/);
  assert.deepEqual(page.saved(), finishing);
  page.ui.choiceFocus.value = "Build-up";
  choose(page, "Match");
  assert.equal(page.stored("pin").id, alt.id);
  assert.match(page.print(), /Scan first/);
  assert.doesNotMatch(page.print(), /Start at the goalkeeper/);
});

const startLibrary = page => page.ui.libStart.dispatchEvent(new Event("click"));
const setupLibrary = (page, id, value) => {
  page.ui[id].value = value;
  page.ui.libSetup.dispatchEvent(new Event("change"));
};
const buildUpLink = "?exercise=build-up-8v6&age=U15-U19&players=15&obj=Build-up";

test("a library proposal previews the actual plan and only replaces a draft on confirmation", async () => {
  const page = await visit(tuesday, finishing, suggestion, { search: buildUpLink });
  assert.equal(page.ui.bEditor.hidden, true);
  assert.deepEqual(page.saved(), finishing);
  assert.deepEqual(page.stored("pin"), suggestion);
  assert.match(page.print(), /cancel before printing/);
  assert.deepEqual(page.requests, ["Ejercicios"]);
  assert.match(page.ui.libPreview.innerHTML, /Transfer · Build Up 8v6 <strong>\(fixed\)/);
  startLibrary(page);
  assert.equal(page.location.search, "");
  assert.deepEqual(page.saved().applied, { age: "U15-U19", players: "15", obj: "Build-up", n: 3 });
  assert.equal(page.saved().target, "75");
  assert.deepEqual(page.names(), ["Directional Rondo", "Possession 8v5", "Build Up 8v6"]);
  assert.equal(page.stored("pin").source, "library");
  assert.match(page.ui.bPin.innerHTML, /library.html\?resume=1#build-up-8v6/);
  assert.doesNotMatch(page.ui.bPin.innerHTML, /match notes|match observation/);
  assert.match(page.print(), /Fixed from Exercise Library/);
  assert.doesNotMatch(page.print(), /From your match|Start at the goalkeeper/);
});

test("a library selection stays fixed across swaps, regeneration and reload without forcing a transfer", async () => {
  const page = await visit(duels, null, null, { search: "?exercise=1v1-competition&age=U11-U12&players=12" });
  setupLibrary(page, "libCount", "2");
  startLibrary(page);
  assert.equal(page.names().length, 2);
  assert.equal(page.saved().items.find(i => i.kind === "pinned").role, "D");
  assert.match(page.print(), /Real Game/);
  const next = await visit(duels, page.saved(), page.stored("pin"));
  bodyEvent(next, "click", "swap", next.names().indexOf("1v1 Competition"));
  next.ui.bAgain.dispatchEvent(new Event("click"));
  assert.equal(next.names().filter(name => name === "1v1 Competition").length, 1);
  assert.match(next.print(), /Fixed from Exercise Library/);
  next.build(3, "Build-up");
  assert.match(next.ui.bNote.textContent, /remove the fixed exercise/);
  assert.ok(next.names().includes("1v1 Competition"));
  next.ui.bPin.closest = () => ({ dataset: { pinfix: "remove" } });
  next.ui.bPin.dispatchEvent(new Event("click"));
  assert.equal(next.stored("pin"), null);
  assert.ok(!next.names().includes("1v1 Competition"));
});

test("a two-exercise setup cannot silently discard an activation-only selection", async () => {
  const page = await visit(tuesday, finishing, null, { search: "?exercise=rondo-4v1" });
  setupLibrary(page, "libCount", "2");
  assert.match(page.ui.libError.textContent, /activation/);
  startLibrary(page);
  assert.deepEqual(page.saved(), finishing);
  setupLibrary(page, "libCount", "3");
  startLibrary(page);
  assert.equal(page.saved().items[0].kind, "pinned");
  assert.equal(page.saved().items[0].role, "A");
});

test("a hidden or withdrawn exercise cannot overwrite a plan, even after a refresh", async () => {
  const page = await visit(library(), finishing, suggestion, { search: "?exercise=circle" });
  assert.equal(page.ui.libStart.disabled, false);
  await page.refresh(library("8", "U11-U12", "Passing", "No"));
  assert.match(page.ui.libError.textContent, /no longer published/);
  startLibrary(page);
  assert.deepEqual(page.saved(), finishing);
  assert.deepEqual(page.stored("pin"), suggestion);
  page.ui.libCancel.dispatchEvent(new Event("click"));
  assert.equal(page.ui.bEditor.hidden, false);
  assert.deepEqual(page.saved(), finishing);
  assert.equal(page.location.search, "");
});

test("library proposals validate multiple objectives, age and players without losing a pending match offer", async () => {
  const page = await visit(library("12", "U11-U12", "Pressing;Passing"), finishing, null,
    { search: "?exercise=circle&age=U15-U19&players=8", offer: suggestion });
  assert.match(page.ui.libError.textContent, /Choose which concept/);
  setupLibrary(page, "libConcept", "Passing");
  assert.match(page.ui.libError.textContent, /U11-U12.*12 players/);
  setupLibrary(page, "libPlayers", "12");
  setupLibrary(page, "libAge", "U11-U12");
  assert.equal(page.ui.libStart.disabled, false);
  startLibrary(page);
  assert.equal(page.saved().applied.obj, "Passing");
  assert.deepEqual(page.stored("offer"), suggestion);
  assert.equal(page.stored("pin").id, "circle");
});

test("a newer draft or failed save leaves the library proposal and prior pin intact", async () => {
  for (const failBuildSave of [false, true]) {
    const page = await visit(tuesday, finishing, suggestion, { search: buildUpLink, failBuildSave });
    const current = failBuildSave ? finishing : { ...finishing, target: "90" };
    page.externalDraft(current);
    startLibrary(page);
    assert.match(page.ui.libError.textContent, failBuildSave ? /storage/ : /another tab/);
    assert.deepEqual(page.saved(), current);
    assert.deepEqual(page.stored("pin"), suggestion);
    assert.equal(page.ui.bLibrary.hidden, false);
  }
});

// Saved sessions are immutable copies. The active draft remains separately editable.
const press = (page, id) => page.ui[id].dispatchEvent(new Event("click"));
function saveCopy(page, name = "Tuesday") {
  press(page, "bSave");
  page.ui.saveName.value = name;
  page.ui.saveForm.dispatchEvent(new Event("submit", { cancelable: true }));
}
function previewCopy(page, key = "fsc-s-copy:tuesday") {
  press(page, "savedToggle");
  page.ui.savedPick.value = key;
  page.ui.savedPick.dispatchEvent(new Event("change"));
}
test("save and reopen a named copy after reload without changing the original", async () => {
  const memory = new Map();
  const first = await visit(tuesday, finishing, null, { memory });
  saveCopy(first);
  const original = first.stored("copy:tuesday");
  assert.ok(!("recent" in original.plan));
  bodyEvent(first, "change", "minutes", 1, "18");
  assert.equal(first.saved().items[1].minutes, 18);
  const page = await visit(tuesday, undefined, null, { memory });
  previewCopy(page);
  assert.match(page.ui.savedPreview.innerHTML, /38 min/);
  assert.match(page.ui.savedPreview.innerHTML, /replaces your current draft/);
  press(page, "savedClose");
  assert.equal(page.saved().items[1].minutes, 18);
  previewCopy(page);
  press(page, "savedOpen");
  assert.deepEqual(page.saved().items, original.plan.items);
  assert.deepEqual(page.saved().applied, finishing.applied);
  assert.equal(page.ui.bTarget.value, "75");
  assert.equal(page.ui.bGap.value, "2");
  assert.match(page.print(), /38 min/);
  press(page, "bAgain");
  assert.deepEqual(page.stored("copy:tuesday"), original);
});
test("a duplicate name cannot overwrite a saved session and deleting a copy leaves the draft alone", async () => {
  const page = await visit(tuesday, finishing);
  saveCopy(page);
  const original = page.stored("copy:tuesday");
  bodyEvent(page, "change", "minutes", 1, "14");
  saveCopy(page, " TUESDAY ");
  assert.match(page.ui.saveStatus.textContent, /in use/);
  assert.deepEqual(page.stored("copy:tuesday"), original);
  press(page, "saveCancel");
  saveCopy(page, "Thursday");
  const draft = page.saved();
  previewCopy(page);
  press(page, "savedDelete");
  assert.ok(page.stored("copy:tuesday"));
  press(page, "savedDelete");
  assert.equal(page.stored("copy:tuesday"), null);
  assert.ok(page.stored("copy:thursday"));
  assert.deepEqual(page.saved(), draft);
});
test("a partial copy skips unpublished and incompatible exercises, keeping the full original for later", async () => {
  const page = await visit(tuesday, finishing);
  saveCopy(page);
  const full = page.stored("copy:tuesday");
  await page.refresh(tuesday.replace("Yes,10", "No,10").replace("Technical,15", "Technical,18"));
  previewCopy(page);
  assert.match(page.ui.savedPreview.innerHTML, /Only 1 of 3/);
  assert.match(page.ui.savedPreview.innerHTML, /player count/);
  press(page, "savedOpen");
  assert.deepEqual(page.names(), ["Game 7v7 Break the Line"]);
  assert.doesNotMatch(page.print(), /Rondo 4v1|Individual Defense/);
  assert.deepEqual(page.stored("copy:tuesday"), full);
  await page.refresh(tuesday);
  previewCopy(page);
  press(page, "savedOpen");
  assert.deepEqual(page.saved().items, full.plan.items);
});
test("copies with no available exercises cannot replace a current draft", async () => {
  const memory = new Map();
  saveCopy(await visit(tuesday, finishing, null, { memory }));
  memory.delete("fsc-lib"); // Start the new visit with a fresh library.
  const page = await visit(library(), { names: ["Circle"] }, null, { memory });
  previewCopy(page);
  assert.equal(page.ui.savedOpen.hidden, true, page.ui.savedPreview.innerHTML);
  press(page, "savedOpen");
  assert.deepEqual(page.names(), ["Circle"]);
});
test("copies preserve Post-Game cues and fixed exercises but never copy private notes", async () => {
  const memory = new Map();
  const page = await visit(tuesday, finishing, null, { memory, offer: { ...suggestion, notes: "Private data" } });
  choose(page, "Mix");
  saveCopy(page);
  const key = "fsc-s-copy:tuesday";
  assert.doesNotMatch(memory.get(key), /Private data/);
  memory.delete("fsc-s-pin");
  const next = await visit(tuesday, finishing, null, { memory });
  previewCopy(next);
  press(next, "savedOpen");
  assert.equal(next.stored("pin").id, suggestion.id);
  assert.equal(next.saved().items.length, 4);
  assert.match(next.print(), /Where is the support/);
  assert.match(next.print(), /38 min/);
});
test("a library hand-off retains the pin and wider player range when restored", async () => {
  const memory = new Map();
  const pin = { id: "circle", source: "library", name: "Circle" };
  const seed = { applied: { age: "U11-U12", players: "28", obj: "Passing", n: 2 },
    items: [{ id: "circle", role: "D", kind: "pinned", minutes: 32 }, { id: "final", role: "T", kind: "match", minutes: 19 }] };
  saveCopy(await visit(library(), seed, pin, { memory }));
  memory.delete("fsc-s-pin");
  const next = await visit(library(), { names: ["Final"] }, null, { memory });
  previewCopy(next);
  press(next, "savedOpen");
  assert.equal(next.stored("pin").source, "library");
  assert.match(next.ui.bPlayers.innerHTML, /28 players/);
  assert.equal(next.ui.bPlayers.value, "28");
  assert.match(next.print(), /32 min/);
});
test("stale filters, unreadable copies and storage failure leave the draft intact", async () => {
  const memory = new Map([["fsc-s-copy:broken", "{"]]);
  const page = await visit(tuesday, finishing, null, { memory, failCopySave: true });
  const initial = page.saved();
  saveCopy(page);
  assert.match(page.ui.saveStatus.textContent, /not saved/);
  assert.equal(page.stored("copy:tuesday"), null);
  assert.deepEqual(page.saved(), initial);
  page.ui.bPlayers.value = "19";
  page.ui.bForm.dispatchEvent(new Event("change"));
  assert.equal(page.ui.bSave.disabled, true);
  previewCopy(page, "fsc-s-copy:broken");
  assert.equal(page.ui.savedOpen.hidden, true);
});
test("restoring never overwrites a newer draft or deletes another tab's new copy", async () => {
  const memory = new Map();
  const page = await visit(tuesday, finishing, null, { memory });
  saveCopy(page);
  previewCopy(page);
  page.externalDraft({ names: ["Other"] });
  press(page, "savedOpen");
  assert.match(page.ui.savedStatus.textContent, /another tab/);
  assert.deepEqual(page.saved().names, ["Other"]);
  press(page, "savedDelete");
  memory.set("fsc-s-copy:tuesday", JSON.stringify({ ...page.stored("copy:tuesday"), at: 1 }));
  press(page, "savedDelete");
  assert.equal(page.stored("copy:tuesday").at, 1);
});
test("restore rolls back the pin when writing the new draft fails", async () => {
  const memory = new Map();
  saveCopy(await visit(tuesday, finishing, null, { memory }));
  const page = await visit(tuesday, finishing, suggestion, { memory, failBuildSave: true });
  previewCopy(page);
  press(page, "savedOpen");
  assert.match(page.ui.savedStatus.textContent, /storage/);
  assert.deepEqual(page.stored("pin"), suggestion);
  assert.deepEqual(page.saved(), finishing);
});
test("named copies use exact IDs even when a different exercise acquires an old alias", async () => {
  const page = await visit(library(), { names: ["Circle", "Final"] });
  saveCopy(page);
  await page.refresh(library().replace("Circle,,Rondo", "Renamed,,Rondo").replace("Pass and Move Squares", "Circle;Pass and Move Squares"));
  previewCopy(page);
  assert.match(page.ui.savedPreview.innerHTML, /Circle · 10 min — skipped/);
  press(page, "savedOpen");
  assert.deepEqual(page.names(), ["Final"]);
  assert.match(page.ui.savedStatus.textContent, /1 skipped/);
});
test("saved names are escaped, and a refresh invalidates a previously reviewed selection", async () => {
  const page = await visit(library(), { names: ["Circle", "Final"] });
  saveCopy(page, "<b>Tuesday</b>");
  previewCopy(page, "fsc-s-copy:<b>tuesday</b>");
  assert.match(page.ui.savedPick.innerHTML, /&lt;b&gt;Tuesday/);
  assert.match(page.ui.savedPreview.innerHTML, /&lt;b&gt;Tuesday/);
  await page.refresh(library("8", "U11-U12", "Passing", "No"));
  assert.ok(page.ui.savedPanel.hidden);
  press(page, "savedOpen");
  assert.deepEqual(page.names(), ["Final"]);
  assert.equal(page.stored("copy:<b>tuesday</b>").plan.items.length, 2);
});

// Whole drafts have a separate history from the generator's repetition costs.
const historyOf = page => page.stored("history-v1") || [];
function searchCopies(page, text) {
  page.ui.savedSearch.value = text;
  page.ui.savedSearch.dispatchEvent(new Event("input"));
  return page.ui.savedPick.innerHTML;
}
test("recent drafts recover the applied group and edited times after the filters change and the browser reloads", async () => {
  const memory = new Map();
  const page = await visit(tuesday, finishing, null, { memory });
  bodyEvent(page, "change", "minutes", 1, "36");
  const prior = page.saved();
  changeSetting(page, "bObj", "Build-up");
  assert.deepEqual(historyOf(page), []);
  press(page, "bAgain");
  const current = page.saved();
  const [old] = historyOf(page);
  assert.deepEqual(old.plan.applied, finishing.applied);
  assert.deepEqual(old.plan.items, prior.items);
  assert.equal(current.applied.obj, "Build-up");
  const again = await visit(tuesday, undefined, null, { memory });
  assert.equal(historyOf(again).length, 1);
  previewCopy(again, "draft:" + old.at);
  assert.match(again.ui.savedPreview.innerHTML, /36 min/);
  assert.equal(again.ui.savedFavorite.hidden, true);
  assert.deepEqual(again.saved(), current);
  press(again, "savedOpen");
  assert.deepEqual(again.saved().items, prior.items);
  assert.deepEqual(historyOf(again)[0].plan.items, current.items);
  assert.match(again.print(), /36 min/);
  saveCopy(again, "Reused");
  assert.deepEqual(again.stored("copy:reused").plan, old.plan);
  assert.equal(historyOf(again).length, 1);
});
test("only the last ten distinct drafts are kept and named copies do not expire", async () => {
  const page = await visit(library());
  page.build();
  saveCopy(page);
  const copy = page.stored("copy:tuesday");
  press(page, "bAgain");
  assert.deepEqual(historyOf(page), []);
  for (let i = 0; i < 13; i++) {
    bodyEvent(page, "change", "minutes", 0, String(50+i));
    press(page, "bAgain");
  }
  const rows = historyOf(page);
  assert.equal(rows.length, 10);
  assert.equal(new Set(rows.map(x => x.at)).size, 10);
  assert.deepEqual(rows.map(x => x.plan.items[0].minutes), [62,61,60,59,58,57,56,55,54,53]);
  bodyEvent(page, "change", "minutes", 0, "59");
  press(page, "bAgain");
  assert.equal(historyOf(page)[0].plan.items[0].minutes, 59);
  assert.equal(historyOf(page).filter(x => x.plan.items[0].minutes === 59).length, 1);
  assert.deepEqual(page.stored("copy:tuesday"), copy);
});
test("favorites are ordered first and searches combine name, exercise, age and objective without changing the editor", async () => {
  const memory = new Map();
  const page = await visit(tuesday, finishing, null, { memory });
  saveCopy(page, "Álpha");
  saveCopy(page, "Beta");
  const draft = page.saved(), original = page.stored("copy:álpha");
  previewCopy(page, "fsc-s-copy:álpha");
  press(page, "savedFavorite");
  assert.equal(page.stored("copy:álpha").favorite, true);
  assert.deepEqual(page.stored("copy:álpha").plan, original.plan);
  const reload = await visit(tuesday, undefined, null, { memory });
  press(reload, "savedToggle");
  const all = reload.ui.savedPick.innerHTML;
  assert.ok(all.indexOf("Favorites") < all.indexOf("Saved sessions"));
  assert.ok(all.indexOf("Álpha") < all.indexOf("Beta"));
  const hits = searchCopies(reload, "ALPHA u15 defense finishing");
  assert.match(hits, /Álpha/);
  assert.doesNotMatch(hits, /Beta/);
  searchCopies(reload, "missing");
  assert.equal(reload.ui.savedLabel.hidden, true);
  assert.match(reload.ui.savedStatus.textContent, /No matches/);
  assert.match(searchCopies(reload, ""), /Beta/);
  assert.deepEqual(reload.saved(), draft);
  press(page, "savedFavorite");
  assert.equal(page.stored("copy:álpha").favorite, false);
});
test("swaps, refresh and timing changes do not create copies, replacing a draft captures the final version", async () => {
  const page = await visit(duels);
  page.build(3, "1v1");
  bodyEvent(page, "click", "swap", 0);
  changeSetting(page, "bGap", 3);
  changeSetting(page, "bTarget", 90);
  bodyEvent(page, "change", "minutes", 1, "31");
  await page.refresh(duels);
  assert.deepEqual(historyOf(page), []);
  const prior = page.saved();
  page.build(2, "1v1");
  const [old] = historyOf(page);
  assert.deepEqual(old.plan.items, prior.items);
  assert.equal(old.plan.target, "90");
  assert.equal(old.plan.gap, 3);
});
test("failed or cancelled proposals leave no new history, confirmed hand-offs preserve the old plan", async () => {
  for (const failBuildSave of [true, false]) {
    const page = await visit(tuesday, finishing, null, { search: buildUpLink, failBuildSave });
    assert.deepEqual(historyOf(page), []);
    startLibrary(page);
    assert.equal(historyOf(page).length, failBuildSave ? 0 : 1);
    if (!failBuildSave) assert.equal(historyOf(page)[0].plan.items[1].minutes, 38);
  }
  const cancelled = await visit(tuesday, finishing, null, { offer: suggestion });
  choose(cancelled, "Cancel");
  assert.deepEqual(historyOf(cancelled), []);
  const mixed = await visit(tuesday, finishing, null, { offer: { ...suggestion, notes: "private note" } });
  choose(mixed, "Mix");
  const previous = historyOf(mixed)[0];
  previewCopy(mixed, "draft:" + previous.at);
  press(mixed, "savedOpen");
  assert.equal(mixed.stored("pin"), null);
  const combined = historyOf(mixed)[0];
  assert.equal(combined.plan.pin.id, suggestion.id);
  assert.doesNotMatch(JSON.stringify(combined), /private note/);
  previewCopy(mixed, "draft:" + combined.at);
  press(mixed, "savedOpen");
  assert.equal(mixed.saved().items.length, 4);
  assert.match(mixed.print(), /Where is the support/);
});
test("a withdrawn exercise stays out when reopening a history entry; the stored draft stays intact", async () => {
  const page = await visit(library());
  page.build();
  bodyEvent(page, "change", "minutes", 0, "26");
  press(page, "bAgain");
  const [old] = historyOf(page);
  await page.refresh(library("8", "U11-U12", "Passing", "No"));
  previewCopy(page, "draft:" + old.at);
  assert.match(page.ui.savedPreview.innerHTML, /skipped \(unavailable\)/);
  press(page, "savedOpen");
  assert.deepEqual(page.names(), ["Final"]);
  assert.doesNotMatch(page.print(), /Circle/);
  assert.deepEqual(historyOf(page).find(x => x.at === old.at), old);
});
test("changing a search cancels deletion and a history removal never touches a named copy or the editor", async () => {
  const page = await visit(tuesday, finishing);
  changeSetting(page, "bObj", "Build-up");
  press(page, "bAgain");
  saveCopy(page);
  const saved = page.saved(), named = page.stored("copy:tuesday");
  const key = "draft:" + historyOf(page)[0].at;
  previewCopy(page, key);
  press(page, "savedDelete");
  searchCopies(page, "Tuesday");
  press(page, "savedDelete");
  assert.equal(historyOf(page).length, 1);
  press(page, "savedClose");
  previewCopy(page, key);
  press(page, "savedDelete");
  press(page, "savedDelete");
  assert.deepEqual(historyOf(page), []);
  assert.deepEqual(page.saved(), saved);
  assert.deepEqual(page.stored("copy:tuesday"), named);
});
test("storage errors in history do not prevent building or saving sessions", async () => {
  const page = await visit(tuesday, finishing, null, { failHistory: true });
  changeSetting(page, "bObj", "Build-up");
  press(page, "bAgain");
  assert.equal(page.saved().applied.obj, "Build-up");
  assert.match(page.ui.historyWarning.textContent, /could not be added/);
  assert.deepEqual(historyOf(page), []);
  saveCopy(page);
  assert.ok(page.stored("copy:tuesday"));
});
test("reordered history cannot silently replace or delete the wrong draft", async () => {
  const memory = new Map();
  const page = await visit(library(), null, null, { memory });
  page.build();
  bodyEvent(page, "change", "minutes", 0, "26");
  press(page, "bAgain");
  const [old] = historyOf(page);
  previewCopy(page, "draft:" + old.at);
  press(page, "savedDelete");
  const other = { ...old, at: old.at + 1, name: "Another" };
  memory.set("fsc-s-history-v1", JSON.stringify([other]));
  press(page, "savedDelete");
  assert.deepEqual(historyOf(page), [other]);
  assert.match(page.ui.savedStatus.textContent, /another tab/);
});

test("field and full print share edited intervals, respect breaks and restore the tab title", async () => {
  const csv = tuesday.split("\n").map((line, i) => line + (i ? ",Play out wide. Coaching Points: Scan first." : ",Description")).join("\n");
  const page = await visit(csv, finishing);
  bodyEvent(page, "change", "minutes", 0, "14");
  const draft = page.saved();
  const full = page.printButton();
  assert.match(full, /Play out wide/);
  assert.match(full, /16–54 min/);
  page.ui.bFormat.value = "field";
  const brief = page.printButton();
  assert.match(brief, /Field summary/);
  assert.match(brief, /0–14 min/);
  assert.match(brief, /56–77 min/);
  assert.doesNotMatch(brief, /Play out wide|Scan first/);
  assert.equal(page.print(), brief);
  assert.match(page.document.title, /Field summary/);
  page.window.dispatchEvent(new Event("afterprint"));
  assert.equal(page.document.title, "Sessions");
  assert.deepEqual(page.saved(), draft);
});

test("weekly summary keeps original step numbers, notes and known time without inferring breaks", async () => {
  const page = await visit(library(), null, null, { hash: "#week-2/2025-01-06",
    weekly: () => "Age,Date,Exercise 1,Exercise 2,Exercise 3,Title,Notes\nU11-U12,2025-01-06,Circle,Hidden,Final,Club plan,Bring bibs" });
  page.ui.weekFormat.value = "field";
  const brief = page.print();
  for (const value of ["INCOMPLETE", "Field summary", "Known time", "Bring bibs", 'pnum">3']) assert.ok(brief.includes(value), value);
  assert.doesNotMatch(brief, /pclock|pnum">2/);
});

test("leaving the builder cancels a pending diagram even if its load event is queued", async () => {
  const page = await visit(tuesday, finishing);
  const image = { complete: false };
  page.ui.printSheet.querySelectorAll = () => [image];
  page.printButton();
  const loaded = image.onload;
  assert.equal(page.ui.bPrint.disabled, true);
  page.route("#week-2");
  loaded();
  assert.equal(page.printedHTML(), "");
  assert.equal(page.document.title, "Sessions");
});

test("a failed image still prints the Post-Game coaching cues in field mode", async () => {
  const page = await visit(tuesday, finishing, null, { offer: suggestion });
  choose(page, "Mix");
  page.ui.bFormat.value = "field";
  const image = { complete: false };
  page.ui.printSheet.querySelectorAll = () => [image];
  page.printButton();
  image.onerror();
  assert.match(page.printedHTML(), /Start at the goalkeeper/);
  assert.match(page.printedHTML(), /Where is the support/);
  assert.equal(page.ui.bPrint.disabled, false);
});
