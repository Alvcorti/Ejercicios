// node --test tests/scale.cjs (Node 22+). Timings are diagnostic, not pass thresholds.
// Repeats representative reviewed profiles with unique synthetic exercise IDs.
// No network requests, Google Sheet writes or browser storage.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const scripts = [read("sheet.js"), read("session-planner.js")];
const profiles = ["1v1 Competition", "Rondo 4v1", "Pass and Move Squares",
  "Possession 7v5 Switch to Progress", "Game 7v7 Build Up", "Individual Defense Game",
  "Break the Line 4v2", "New activity"];

function fixture(size) {
  const records = ["ID,Ejercicio,Imagen,Categoría,Jugadores,Edad,Objetivo,Descripción,Visible"];
  for (let i = 0; i < size; i++) {
    records.push(["id-" + i, "Practice " + i, i + ".jpg", i % 8 === 6 ? "Position Game" : "Game",
      i % 13 ? "6-10" : "16+", i % 11 ? "U9-U12" : "U15+", i % 7 ? "Passing;Possession" : "Pressing",
      "Long description ".repeat(70), "Sí"].join(","));
  }
  records.push("hidden,Hidden,h.jpg,Game,8,All,Passing,,No");
  return records.join("\n");
}
function setup(csv) {
  const window = { addEventListener() {} };
  let seed = 42;
  const ctx = vm.createContext({ window, document: { addEventListener() {} }, setTimeout, clearTimeout,
    Math: Object.assign(Object.create(Math), { random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 }),
    fetch: async () => ({ ok: true, text: async () => csv }) });
  scripts.forEach(code => vm.runInContext(code, ctx));
  return { S: window.FSCSheet, planner: window.FSCPlanner, replace: text => { csv = text; } };
}

for (const size of [98, 250, 500, 1000]) {
  test(size + " exercises: selection, swap and reload", async () => {
    const { S, planner, replace } = setup(fixture(size));
    const start = Date.now();
    const library = await S.library();
    const readMs = Date.now() - start;
    assert.equal(library.visible.length, size);
    assert.equal(library.resolve("hidden").visible, false);
    assert.equal(library.resolve("library.html#id-" + (size - 1)), library.visible.at(-1));
    // Apply repeated profiles only to the test candidates, never to the resolver.
    const pool = library.visible.map((e, i) => ({ e: { ...e, aliases: [S.slug(profiles[i % profiles.length])] }, kind: "match" }));
    const filters = { age: "U11-U12", players: "12", obj: "Pássing", n: 5 };
    const matches = S.filters.matching(filters);
    const filtered = pool.filter(x => matches(x.e));
    assert.deepEqual(Array.from(filtered, x => x.e.id),
      Array.from(pool.filter((_, i) => i % 13 && i % 11 && i % 7), x => x.e.id));
    const general = S.filters.matching(filters, "general");
    assert.ok(pool.every((x, i) => general(x.e) === !!(i % 13 && i % 11 && !(i % 7))));
    const fixed = { ...filtered.find(x => planner.allows(x.e, "D")), fixed: true, role: "D", minutes: 38 };
    for (const n of [2, 3, 4, 5]) {
      const items = planner.select([fixed, ...filtered], { ...filters, n });
      assert.equal(new Set(items.map(x => x.e.id)).size, n);
      assert.equal(items.length, n);
      assert.equal(items.find(x => x.e === fixed.e)?.minutes, 38);
      assert.equal(items.at(-1).role, "T");
      assert.equal(items.some(x => x.role === "A"), n > 2);
      assert.ok(items.every(x => matches(x.e) && planner.allows(x.e, x.role)));
      const last = items.at(-1);
      const choices = filtered.map(x => x.e).filter(e =>
        planner.allows(e, last.role) && !items.some(x => x.e === e));
      const swap = planner.replacement(choices, items, n - 1, filters, new Map());
      assert.ok(choices.includes(swap));
    }
    const noTransfer = pool.filter(x => !planner.allows(x.e, "T"));
    function median(items) {
      const samples = [];
      for (let i = 0; i < 9; i++) {
        const t = Date.now();
        const plan = planner.select(items, { n: 5 });
        samples.push(Date.now() - t);
        assert.equal(plan.length, 5);
        assert.equal(plan.at(-1).role === "T", items === pool);
      }
      return samples.sort((a,b) => a - b)[4];
    }
    console.log({ size, readMs, selectMs: median(pool), noTransferMs: median(noTransfer) });
    replace("Image,Age,Exercise,Players,Objective,ID,Visible\nnew.jpg,All,Fresh,8+,Passing,id-0,Yes");
    const fresh = await S.library({ fresh: true });
    assert.equal(fresh.resolve("id-0").name, "Fresh");
    assert.equal(fresh.resolve("id-1"), null);
    assert.equal(fresh.visible.length, 1);
  });
}

// Exercise the actual library event handlers, forcing one frame at a time.
// This measures rendering work in cards, not browser layout or image downloads.
async function gridVisit(hash = "") {
  const frames = new Map(), ui = {};
  let frame = 0, csv = fixture(1000);
  class Element extends EventTarget {
    constructor() {
      super();
      this.value = this.innerHTML = "";
      const classes = new Set();
      this.classList = { contains: c => classes.has(c), add: c => classes.add(c), remove: c => classes.delete(c), toggle() {} };
      this.dataset = {};
      this.style = {};
    }
    set textContent(value) { this.innerHTML = String(value); }
    get textContent() { return this.innerHTML; }
    insertAdjacentHTML(where, html) { this.innerHTML += html; }
    setAttribute() {}
    removeAttribute() {}
    contains() { return false; }
    querySelector(selector) {
      const key = selector.match(/data-view="\d+"/)?.[0];
      return key && this.innerHTML.includes(key) ? this : null;
    }
    focus() { this.focused = true; }
  }
  for (const [, id] of read("library.html").matchAll(/id="(\w+)"/g)) ui[id] = new Element();
  const document = Object.assign(new Element(), { body: { children: [], style: {} },
    getElementById: id => ui[id], contains: el => el === ui.grid, querySelectorAll: () => [] });
  const window = new EventTarget();
  const ctx = vm.createContext({ window, document, location: { hash, search: "", pathname: "/library.html" },
    history: { replaceState() {} }, URLSearchParams, setTimeout, clearTimeout, CustomEvent,
    fetch: async () => ({ ok: true, text: async () => csv }),
    requestAnimationFrame(fn) { frames.set(++frame, fn); return frame; },
    cancelAnimationFrame(id) { frames.delete(id); } });
  for (const file of ["sheet.js", "app.js"]) vm.runInContext(read(file), ctx);
  await window.FSCSheet.library();
  return {
    ui,
    search(value) { ui.q.value = value; ui.q.dispatchEvent(new Event("input")); },
    count() { return (ui.grid.innerHTML.match(/class="card"/g) || []).length; },
    async refresh(next) { csv = next; await window.FSCSheet.refreshLibrary(); },
    finish() {
      let calls = 0;
      while (frames.size) {
        const [id, fn] = frames.entries().next().value;
        frames.delete(id);
        fn();
        assert.ok(++calls < 1000, "unbounded rendering");
      }
    }
  };
}
test("rapid search and refresh cancel stale cards, including hidden drills", async () => {
  const page = await gridVisit();
  assert.equal(page.ui.count.textContent, "1000 exercises");
  assert.ok(page.count() > 0 && page.count() < 1000);
  page.search("Practice 2");
  page.search("Practice 999");
  page.finish();
  assert.equal(page.count(), 1);
  assert.match(page.ui.grid.innerHTML, /Practice 999/);
  page.search("");
  page.finish();
  assert.equal(page.count(), 1000);
  const ids = [...page.ui.grid.innerHTML.matchAll(/class="thumb" data-view="(\d+)"/g)].map(m => +m[1]);
  assert.deepEqual(ids, Array.from({ length: 1000 }, (_, i) => i));
  page.search("Practice");
  await page.refresh("Exercise,Image,Visible\nPractice fresh,,Yes\nPractice withdrawn,,No");
  page.finish();
  assert.equal(page.count(), 1);
  assert.match(page.ui.grid.innerHTML, /Practice fresh/);
  assert.doesNotMatch(page.ui.grid.innerHTML, /withdrawn/);
  page.search("missing");
  assert.equal(page.count(), 0);
});
test("a direct link to the final exercise retains the return target", async () => {
  const page = await gridVisit("#id-999");
  assert.equal(page.ui.lbTtl.textContent, "Practice 999");
  assert.ok(page.count() < 1000, "preview should not wait for all 1000 cards");
  page.ui.lbClose.dispatchEvent(new Event("click"));
  assert.ok(page.ui.grid.focused);
  page.finish();
  assert.equal(page.count(), 1000);
});
