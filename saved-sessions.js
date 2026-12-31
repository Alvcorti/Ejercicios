// Named copies are independent of the rolling draft. One key per name avoids
// rewriting unrelated sessions, even when another tab is also saving.
{
const prefix = "fsc-s-copy:";
const keyFor = name => prefix + name.trim().toLowerCase();
const $ = id => document.getElementById(id);
// Recent drafts have a separate, bounded store. Never evict a named copy.
// Use a stable key, not a list index that another tab could reorder.
const historyKey = "fsc-s-history-v1";
const draftKey = at => "draft:" + at;
const dates = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
function historyEntries() {
  const raw = localStorage.getItem(historyKey);
  if (!raw) return [];
  let data;
  try { data = JSON.parse(raw); } catch { return []; }
  return Array.isArray(data) ? data.filter(x => x?.plan && typeof x.name === "string" &&
    Number.isSafeInteger(x.at) && x.at > 0 && x.at < 8640000000000000).slice(0, 10) : [];
}
function read(key) {
  if (key.startsWith("draft:")) return historyEntries().find(x => draftKey(x.at) === key) || null;
  if (!key.startsWith(prefix)) return null;
  const raw = localStorage.getItem(key);
  try {
    const copy = JSON.parse(raw);
    if (copy?.version === 1 && typeof copy.name === "string" && keyFor(copy.name) === key &&
        Number.isFinite(copy.at) && Math.abs(copy.at) <= 8640000000000000 && copy.plan) return copy;
  } catch {} // A damaged record must not prevent access to the others.
  return null;
}
function list() {
  const copies = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const copy = read(key);
    if (copy) copies.push(copy);
  }
  return copies.sort((a, b) => b.at - a.at);
}
function sessionLabel(copy) {
  const { age, obj } = copy.plan.applied || {};
  const extra = [age, obj].filter(value => value && !copy.name.includes(value));
  return [copy.name, ...extra].join(" · ");
}
function searchText(entry) {
  const { applied, items } = entry.plan;
  const names = Array.isArray(items) ? items.map(it => it?.name) : [];
  return window.FSCSheet.fold([entry.name, applied?.age, applied?.obj, applied?.players, ...names].join(" "));
}
const storageError = "Could not access saved sessions. Check browser storage and try again.";
window.FSCSavedSessions = function ({ snapshot, review, restore, esc }) {
  const pick = $("savedPick"), name = $("saveName"), save = $("bSave"), toggle = $("savedToggle");
  const panel = $("savedPanel"), form = $("saveForm"), open = $("savedOpen"), remove = $("savedDelete");
  const status = $("savedStatus"), notice = $("saveStatus"), preview = $("savedPreview");
  const search = $("savedSearch"), favorite = $("savedFavorite");
  let selected = null, deleting = false, entries = [];
  const isDraft = () => pick.value.startsWith("draft:");
  function remember(plan) {
    try {
      const saved = list(), drafts = historyEntries();
      const text = JSON.stringify(plan);
      // The coach can already recover a plan saved under a name.
      if (saved.some(x => JSON.stringify(x.plan) === text)) return;
      const at = Math.max(Date.now(), (drafts[0]?.at || 0) + 1);
      const { age, obj, players } = plan.applied;
      const title = [age, obj || "Training", players && players + " players", plan.items[0].name].filter(Boolean).join(" · ");
      const unique = drafts.filter(x => JSON.stringify(x.plan) !== text);
      const next = [{ at, name: title, plan }, ...unique].slice(0, 10);
      localStorage.setItem(historyKey, JSON.stringify(next));
      $("historyWarning").textContent = "";
      count(saved, next);
    } catch {
      $("historyWarning").textContent = "The previous draft could not be added to Recent drafts. Check browser storage.";
    }
  }
  function close() {
    panel.hidden = form.hidden = true;
    save.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-expanded", "false");
    status.textContent = notice.textContent = "";
    selected = null;
  }
  function count(copies, drafts) {
    const total = copies.length + drafts.length;
    toggle.textContent = total ? "Saved sessions (" + total + ")" : "Saved sessions";
  }
  function loadEntries() {
    const saved = list(), drafts = historyEntries();
    count(saved, drafts);
    entries = [
      ["Favorites", saved.filter(x => x.favorite), false],
      ["Saved sessions", saved.filter(x => !x.favorite), false],
      ["Recent drafts", drafts, true]
    ].map(([label, group, recent]) => ({ label, options: group.map((x, index) => ({
      key: recent ? draftKey(x.at) : keyFor(x.name),
      label: recent ? (index + 1) + ". " + x.name + " · " + dates.format(x.at) : sessionLabel(x),
      text: searchText(x)
    })) }));
    return saved.length + drafts.length;
  }
  function filter(keep = "") {
    const terms = window.FSCSheet.fold(search.value).split(/\s+/);
    let matches = 0;
    const groups = entries.map(group => {
      const visible = group.options.filter(x => terms.every(term => x.text.includes(term)));
      matches += visible.length;
      if (!visible.length) return "";
      return '<optgroup label="' + group.label + '">' + visible.map(x =>
        '<option value="' + esc(x.key) + '">' + esc(x.label) + '</option>').join("") + "</optgroup>";
    }).join("");
    pick.innerHTML = '<option value="">Choose a session</option>' + groups;
    pick.value = keep;
    $("savedLabel").hidden = !matches;
    inspect();
    if (!matches) status.textContent = "No matches. Try another search.";
    else if (search.value && !keep) status.textContent = matches + (matches === 1 ? " match" : " matches");
  }
  search.addEventListener("input", () => filter());
  function inspect() {
    open.hidden = favorite.hidden = remove.hidden = true;
    remove.textContent = "Delete saved copy";
    status.textContent = preview.textContent = "";
    deleting = false;
    selected = null;
    if (!pick.value) return;
    try { selected = read(pick.value); } catch { status.textContent = storageError; return; }
    if (!selected) { status.textContent = "This copy is unavailable. Reopen Saved sessions."; return; }
    remove.hidden = false;
    remove.textContent = isDraft() ? "Delete recent draft" : "Delete saved copy";
    const result = review(selected.plan);
    if (!result) { preview.textContent = "This saved session cannot be read."; return; }
    favorite.hidden = isDraft();
    favorite.textContent = selected.favorite ? "Remove from favorites" : "Add to favorites";
    const heading = isDraft() ? "Recent draft" : selected.name;
    const when = (isDraft() ? "Replaced " : "Saved ") + dates.format(selected.at);
    preview.innerHTML = "<b>" + esc(heading) + "</b><small>" + esc(when) + "</small>" + result.html;
    open.hidden = !result.items.length;
    open.textContent = result.label;
  }
  toggle.addEventListener("click", () => {
    const show = panel.hidden;
    close();
    if (!show) return;
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    $("savedSearchLabel").hidden = $("savedLabel").hidden = true;
    search.value = pick.value = "";
    inspect();
    try {
      const total = loadEntries();
      if (!total) { status.textContent = "No sessions yet. Save a session or replace a draft to see it here."; return; }
      $("savedSearchLabel").hidden = total < 2;
      filter();
      (total > 1 ? search : pick).focus();
    } catch { status.textContent = storageError; }
  });
  pick.addEventListener("change", inspect);
  $("savedClose").addEventListener("click", () => { close(); toggle.focus(); });
  $("saveCancel").addEventListener("click", () => { close(); save.focus(); });
  save.addEventListener("click", () => {
    const show = form.hidden;
    close();
    if (!show || save.disabled) return;
    const plan = snapshot();
    if (!plan) return;
    form.hidden = false;
    save.setAttribute("aria-expanded", "true");
    const base = [plan.applied.age, plan.applied.obj || "Training", new Date().toLocaleDateString("en-US")].filter(Boolean).join(" · ").slice(0, 74);
    let suggested = base;
    try {
      for (let i = 2; localStorage.getItem(keyFor(suggested)) !== null; i++) suggested = base + " (" + i + ")";
    } catch { notice.textContent = storageError; }
    name.value = suggested;
    name.focus();
    name.select();
  });
  form.addEventListener("submit", ev => {
    ev.preventDefault();
    const title = name.value.trim(), plan = snapshot();
    if (form.hidden || !plan) return;
    if (!title || title.length > 80) { notice.textContent = "Enter a name of up to 80 characters."; name.focus(); return; }
    try {
      const key = keyFor(title);
      if (localStorage.getItem(key) !== null) {
        notice.textContent = "That name is already in use. Choose another name to keep both copies.";
        name.focus();
        return;
      }
      localStorage.setItem(key, JSON.stringify({ version: 1, name: title, at: Date.now(), plan }));
    } catch { notice.textContent = "Session not saved. Check browser storage and try again."; return; }
    // If a recovered draft is now named, show it only in the saved list.
    try {
      const drafts = historyEntries(), text = JSON.stringify(plan);
      const remaining = drafts.filter(x => JSON.stringify(x.plan) !== text);
      if (remaining.length !== drafts.length) localStorage.setItem(historyKey, JSON.stringify(remaining));
    } catch {} // The named copy has already been written successfully.
    close();
    refreshCount();
    notice.textContent = "Saved “" + title + "” in Saved sessions on this device.";
    save.focus();
  });
  function unchanged() {
    if (selected && JSON.stringify(read(pick.value)) === JSON.stringify(selected)) return true;
    inspect();
    status.textContent = "This copy changed in another tab. Check it again before continuing.";
    return false;
  }
  favorite.addEventListener("click", () => {
    if (favorite.hidden || !selected || panel.hidden || isDraft()) return;
    try {
      if (!unchanged()) return;
      const key = pick.value, updated = { ...selected, favorite: !selected.favorite };
      localStorage.setItem(key, JSON.stringify(updated));
      loadEntries();
      filter(key);
      status.textContent = updated.favorite ? "Added to favorites." : "Removed from favorites.";
    } catch { status.textContent = storageError; }
  });
  open.addEventListener("click", () => {
    if (open.hidden || !selected || panel.hidden) return;
    try { if (!unchanged()) return; } catch { status.textContent = storageError; return; }
    const result = review(selected.plan);
    if (!result?.items.length) return inspect();
    const title = selected.name, recent = isDraft();
    const error = restore(result);
    if (error) { status.textContent = error; return; }
    close();
    status.textContent = (recent ? "Draft restored. " : "Opened “" + title + "”. ") +
      (result.skipped ? result.skipped + " skipped. " : "") +
      (recent ? "Use Save session to keep a named copy." : "Edits affect your draft only.");
    $("bAge").focus();
  });
  remove.addEventListener("click", () => {
    if (!selected || panel.hidden) return;
    try {
      if (!unchanged()) return;
      if (!deleting) {
        deleting = true;
        favorite.hidden = open.hidden = true;
        remove.textContent = "Confirm deletion";
        status.textContent = "Delete “" + selected.name + "” permanently? Your current draft will stay in place.";
        return;
      }
      if (isDraft()) {
        const remaining = historyEntries().filter(x => draftKey(x.at) !== pick.value);
        localStorage.setItem(historyKey, JSON.stringify(remaining));
      } else localStorage.removeItem(pick.value);
    } catch { status.textContent = storageError; return; }
    close();
    refreshCount();
    status.textContent = isDraft() ? "Recent draft deleted. Your current draft is unchanged." :
      "Saved copy deleted. Your draft is unchanged.";
    toggle.focus();
  });
  function refreshCount() { try { count(list(), historyEntries()); } catch {} }
  window.addEventListener("storage", ev => {
    if (ev.key === null || ev.key === historyKey || ev.key?.startsWith(prefix)) refreshCount();
  });
  refreshCount();
  return { close, remember };
};
}
