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
    "Exercise,Image,Category,Players,Age,Objective,Visible,Duration",
    `Circle,,Rondo,${players},${age},${objective},${visible},10`,
    "Final,,Game,12,U11-U12,Passing,Yes,20",
    "Older,,Game,12,U15-U19,Passing,Yes,12",
    "Large,,Rondo,16,U11-U12,Passing,Yes,15",
    "Other,,Technical,12,U11-U12,Pressing,Yes,7",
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
      ui.bBody.closest = () => ({ dataset: { org: "0" }, value });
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
    assert.match(page.ui.bNote.innerHTML, /total 32 min.*target 60 min: 28 min left/);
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
    body.closest = () => control;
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
  page.ui.bBody.closest = () => ({ dataset: { org: "1" }, value: "8 play, the other 4 rotate in every few minutes" });
  page.ui.bBody.dispatchEvent(new Event("change"));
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
