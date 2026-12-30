// node --test tests/exercise-check.cjs
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const ui = {};
const ctx = vm.createContext({
  window: { addEventListener() {} },
  document: { addEventListener() {}, getElementById(id) {
    return ui[id] ||= {addEventListener(type, fn) { this[type] = fn; }};
  }}
});
function run(file) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), ctx);
}
["sheet.js","session-planner.js","exercise-check.js"].forEach(run);
const audit = ctx.window.FSCExerciseCheck;
const header = "ID,Ejercicio,Imagen,Categoría,Descripción,Jugadores,Edad,Objetivo,Duración,Visible,Alias\r\n";
const valid = 'one,Directional Rondo,one.jpg,Rondo,"Keep, move\nand play",6-10,U9-U12,Possession;Transition,12,Sí,old';
const inspect = text => audit.check(audit.csv(header + text));
test("real planner profile, optional video, Spanish headers, quoted text and supported ranges", () => {
  for (const values of ["6-10,U9-U12","8,All","6+,U11+","8,U11","6–12,U9–U19"]) {
    const report = inspect(valid.replace("6-10,U9-U12", values));
    assert.equal(report.count, 1);
    assert.equal(report.issues.length, 0, String(report.issues));
  }
});
test("check unnamed and hidden records before filtering and compare IDs and aliases", () => {
  const report = inspect(valid + "\n\nONE,,two.jpg,Game,Play,10-8,U13-U9,Unknown,10,No,Old");
  assert.equal(report.count, 2);
  const [row,,visible,why] = report.issues[0];
  assert.equal(row, 4);
  assert.equal(visible, "No");
  for (const text of ["name","players","age","objective","Duplicate ID","Shared reference","pending"])
    assert.ok(why.includes(text), why);
});
test("English headers, missing fields and malformed ranges", () => {
  const [issue] = audit.check(audit.csv("Exercise,Image,Players,Age,Visible\nNew,,0,football,maybe")).issues;
  for (const text of ["diagram","description","players","age","duration","objective","visibility","category"])
    assert.ok(issue[3].includes(text), issue[3]);
});
test("reject the wrong tab, duplicate headers and shifted columns", () => {
  assert.throws(() => audit.csv("Age,Date\nU11,Today"), /Exercise/);
  assert.throws(() => audit.csv("Exercise,Image,IMAGE"), /duplicate/);
  assert.throws(() => inspect(valid + ",unexpected"), /column count/);
});
test("local file and live results stay separate and escape names", async () => {
  const S = ctx.window.FSCSheet;
  const rows = audit.csv(header + valid);
  S.rows = async () => [];
  S.library = async () => ({ rows, all: [], visible: [], loadedAt: new Date(), resolve() {} });
  run("content-check.js");
  await new Promise(resolve => setImmediate(resolve));
  assert.match(ui.ccOut.innerHTML, /Library records · 1 checked · 0 to review/);
  const file = {name:"<test>.csv", text: async () => header + valid.replace("Directional Rondo","<img>")};
  await ui.exerciseFile.change({target:{files:[file]}});
  assert.match(ui.exerciseResult.innerHTML, /&lt;test&gt;.*&lt;img&gt;/s);
  assert.doesNotMatch(ui.ccOut.innerHTML, /test&gt;/);
});
