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
  scrollIntoView() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
}
async function visit(csv = library(), draft, pin, { hash = "#build", weekly = () => "Age,Date,Exercise 1" } = {}) {
  const ui = Object.fromEntries([...read("sessions.html").matchAll(/id="(\w+)"/g)]
    .map(([, id]) => [id, new Field(id)]));
  const buttons = [2,3,4,5].map(n => ({
    dataset: { n: String(n) },
    setAttribute(key, value) { if (key === "aria-checked") this.selected = value; }
  }));
  ui.bN.querySelectorAll = () => buttons;
  ui.bN.querySelector = () => buttons.find(b => b.selected);
  const memory = new Map();
  if (draft) memory.set("fsc-s-build", JSON.stringify(draft));
  if (pin) memory.set("fsc-s-pin", JSON.stringify(pin));
  const window = new EventTarget();
  const document = Object.assign(new Field(), { getElementById: id => ui[id] });
  document.querySelectorAll = selector => selector.startsWith(".libsync") ? [ui.libSync] : [];
  const location = { hash };
  ui.buildView.hidden = ui.weekView.hidden = true;
  const requests = [], previews = [];
  let printed = "";
  Object.assign(window, { scrollTo() {}, requestIdleCallback() {}, print() { printed = ui.printSheet.innerHTML; } });
  const ctx = vm.createContext({ window, document, location, requestIdleCallback: window.requestIdleCallback, CustomEvent, setTimeout, clearTimeout,
    localStorage: { getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,v), removeItem: k => memory.delete(k) },
    fetch: async url => {
      const tab = new URL(url).searchParams.get("sheet");
      requests.push(tab);
      return { ok: true, text: async () => tab === "Sesiones" ? weekly() : csv };
    }
  });
  vm.runInContext(read("sheet.js"), ctx, { filename: "sheet.js" });
  window.FSCSheet.preparePrint = list => previews.push(...list.map(x => x.name));
  vm.runInContext(read("session-planner.js"), ctx, { filename: "session-planner.js" });
  vm.runInContext(read("sessions.js"), ctx, { filename: "sessions.js" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ui.sEmpty.hidden, true, ui.sEmpty.innerHTML);
  const saved = () => JSON.parse(memory.get("fsc-s-build"));
  const names = () => saved().items.map(x => x.name);
  return { ui, saved, names, requests, previews,
    build(n = 2, obj = "Passing") {
      ui.bAge.value = "U11-U12"; ui.bPlayers.value = "12"; ui.bObj.value = obj;
      buttons.forEach(b => b.selected = +b.dataset.n === n);
      ui.bForm.dispatchEvent(new Event("submit"));
    },
    organise(value = "8 play, the other 4 rotate in every few minutes") {
      ui.bBody.closest = selector => selector === "[data-org]" ? { dataset: { org: "0" }, value } : null;
      ui.bBody.dispatchEvent(new Event("change"));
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
  page.organise();
  assert.equal(page.ui.bPrint.disabled, false);
  assert.match(page.print(), /8 play, the other 4 rotate/);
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
    assert.equal(page.ui.bPrint.disabled, true);
    assert.match(page.print(), /choose how all 12 players/);
  }
  page.build(3, "");
  assert.deepEqual(page.names(), ["Other", "Circle", "Final"]);
});
test("unchanged draft restores the organisation and current form separately", async () => {
  const page = await ready();
  const restored = await visit(library(), page.saved());
  assert.deepEqual(restored.saved(), page.saved());
  assert.match(restored.print(), /8 play, the other 4 rotate/);
  restored.ui.bPlayers.value = "10";
  restored.ui.bForm.dispatchEvent(new Event("change"));
  const pending = await visit(library(), restored.saved());
  assert.equal(pending.saved().applied.players, "12");
  assert.equal(pending.saved().form.players, "10");
  assert.equal(pending.ui.bPrint.disabled, true);
  assert.match(pending.print(), /filters changed/);
});
test("the compact list and wide menu share one choice per exercise", async () => {
  const page = await visit(library("6"));
  page.build();
  const body = page.ui.bBody;
  const radios = [...body.innerHTML.matchAll(/type="radio" name="org-0" data-org="0" value="([^"]+)"/g)]
    .map(([, value]) => ({ type: "radio", value, dataset: { org: "0" } }));
  assert.equal(radios.length, 3);
  const menu = { type: "select-one", value: "", dataset: { org: "0" } };
  body.querySelectorAll = selector => selector === '[data-org="0"]' ? [menu, ...radios] : [];
  function choose(control) {
    body.closest = selector => selector === "[data-org]" ? control : null;
    body.dispatchEvent(new Event("change"));
  }
  choose(radios[2]);
  assert.equal(menu.value, "6 play, the other 6 work at another station");
  assert.equal(page.saved().items[0].org, menu.value);
  assert.match(page.print(), /6 play, the other 6 work at another station/);
  menu.value = radios[0].value;
  choose(menu);
  assert.deepEqual(radios.map(r => r.checked), [true, false, false]);
  const restored = await visit(library("6"), page.saved());
  assert.match(restored.ui.bBody.innerHTML, /value="2 groups of 6 at the same time" checked/);
  assert.match(restored.print(), /2 groups of 6 at the same time/);
  menu.value = "";
  choose(menu);
  assert.ok(radios.every(r => !r.checked));
  assert.equal(page.ui.bPrint.disabled, true);
});
for (const mode of ["refresh", "restore"]) {
  async function change(csv) {
    const page = await ready();
    if (mode === "restore") return visit(csv, page.saved());
    await page.refresh(csv);
    return page;
  }
  test(mode + " requires a new choice after 8 becomes 10", async () => {
    const page = await change(library("10"));
    assert.deepEqual(page.names(), ["Circle", "Final"]);
    assert.equal(page.saved().items[0].org, "");
    assert.equal(page.ui.bPrint.disabled, true);
    assert.match(page.print(), /choose how all 12 players/);
    page.organise("10 play, the other 2 rotate in every few minutes");
    assert.equal(page.ui.bPrint.disabled, false);
    assert.match(page.print(), /10 play, the other 2 rotate/);
  });
  test(mode + " drops obsolete rotations when all 12 can play", async () => {
    const page = await change(library("8-12"));
    assert.equal(page.ui.bPrint.disabled, false);
    assert.doesNotMatch(page.print(), /8 play|Organisation/);
    assert.equal(page.saved().items[0].org, "");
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
  test(mode + " preserves a choice that is still offered", async () => {
    const page = await change(library("6-8"));
    assert.match(page.print(), /8 play, the other 4 rotate/);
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
  assert.match(page.ui.bBody.innerHTML, /Uses 10 of your 12/);
  assert.equal(page.ui.bPrint.disabled, true);
  assert.match(page.print(), /choose how all 12 players/);
});
test("Post-Game block stays fixed through regeneration and refresh", async () => {
  const page = await visit(library(), null, { id: "circle", name: "Circle", principle: "Support", watch: "1", rule: "Look up" });
  page.build();
  page.ui.bAgain.dispatchEvent(new Event("click"));
  page.organise();
  await page.refresh(library("10"));
  assert.deepEqual(page.names(), ["Circle", "Final"]);
  assert.equal(page.saved().items[0].kind, "pinned");
  assert.equal(page.ui.bPrint.disabled, true);
  page.organise("10 play, the other 2 rotate in every few minutes");
  assert.match(page.print(), /Look up/);
});

test("a failed refresh keeps a good plan and its selected rotation", async () => {
  const page = await ready();
  const before = page.saved();
  await page.refresh("invalid sheet");
  assert.match(page.ui.libSync.innerHTML, /Couldn't refresh/);
  assert.deepEqual(page.saved(), before);
  assert.match(page.print(), /8 play, the other 4 rotate/);
});
test("the button and browser print command both reject stale rotations", async () => {
  const page = await ready();
  assert.equal(page.printButton(), page.print());
  await page.refresh(library("10"));
  assert.equal(page.printButton(), "");
  assert.doesNotMatch(page.print(), /8 play/);
  page.organise("10 play, the other 2 rotate in every few minutes");
  assert.equal(page.printButton(), page.print());
});
test("a deliberately off-topic Post-Game block is still printable", async () => {
  const page = await visit(library(), null, { id: "other", name: "Other", principle: "Cover", watch: "2", rule: "Check behind" });
  page.build(3);
  bodyEvent(page, "change", "org", 1, "8 play, the other 4 rotate in every few minutes");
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
