// Named copies are independent of the rolling draft. One key per name avoids
// rewriting unrelated sessions, even when another tab is also saving.
{
const prefix = "fsc-s-copy:";
const keyFor = name => prefix + name.trim().toLowerCase();
const $ = id => document.getElementById(id);
function read(key) {
  const raw = localStorage.getItem(key);
  try {
    const copy = JSON.parse(raw);
    if (copy?.version === 1 && typeof copy.name === "string" && keyFor(copy.name) === key &&
        Number.isFinite(copy.at) && copy.plan) return copy;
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
const storageError = "Could not access saved sessions. Check browser storage and try again.";
window.FSCSavedSessions = function ({ snapshot, review, restore, esc }) {
  const pick = $("savedPick"), name = $("saveName"), save = $("bSave"), toggle = $("savedToggle");
  const panel = $("savedPanel"), form = $("saveForm"), open = $("savedOpen"), remove = $("savedDelete");
  const status = $("savedStatus"), notice = $("saveStatus"), preview = $("savedPreview");
  let selected = null, deleting = false;
  function close() {
    panel.hidden = form.hidden = true;
    save.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-expanded", "false");
    status.textContent = notice.textContent = "";
    selected = null;
  }
  function count(copies) {
    toggle.textContent = copies.length ? "Saved sessions (" + copies.length + ")" : "Saved sessions";
  }
  function inspect() {
    open.hidden = remove.hidden = true;
    remove.textContent = "Delete saved copy";
    status.textContent = preview.textContent = "";
    deleting = false;
    selected = null;
    if (!pick.value) return;
    try { selected = read(pick.value); } catch { status.textContent = storageError; return; }
    if (!selected) { status.textContent = "This copy is unavailable. Reopen Saved sessions."; return; }
    remove.hidden = false;
    const result = review(selected.plan);
    if (!result) { preview.textContent = "This saved session cannot be read."; return; }
    preview.innerHTML = "<b>" + esc(selected.name) + "</b>" + result.html;
    open.hidden = !result.items.length;
    open.textContent = result.label;
  }
  toggle.addEventListener("click", () => {
    const show = panel.hidden;
    close();
    if (!show) return;
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    $("savedLabel").hidden = true;
    pick.value = "";
    inspect();
    try {
      const copies = list();
      count(copies);
      if (!copies.length) { status.textContent = "No saved sessions yet. Build a session and choose Save session."; return; }
      $("savedLabel").hidden = false;
      pick.innerHTML = '<option value="">Choose a session</option>' + copies.map(copy =>
        '<option value="' + esc(keyFor(copy.name)) + '">' + esc(copy.name) + '</option>').join("");
      pick.focus();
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
  open.addEventListener("click", () => {
    if (open.hidden || !selected || panel.hidden) return;
    try { if (!unchanged()) return; } catch { status.textContent = storageError; return; }
    const result = review(selected.plan);
    if (!result?.items.length) return inspect();
    const title = selected.name;
    const error = restore(result);
    if (error) { status.textContent = error; return; }
    close();
    status.textContent = "Opened “" + title + "”. " +
      (result.skipped ? result.skipped + " skipped. " : "") + "Edits affect your draft only.";
    $("bAge").focus();
  });
  remove.addEventListener("click", () => {
    if (!selected || panel.hidden) return;
    try {
      if (!unchanged()) return;
      if (!deleting) {
        deleting = true;
        open.hidden = true;
        remove.textContent = "Confirm deletion";
        status.textContent = "Delete “" + selected.name + "” permanently? Your current draft will stay in place.";
        return;
      }
      localStorage.removeItem(pick.value);
    } catch { status.textContent = storageError; return; }
    close();
    refreshCount();
    status.textContent = "Saved copy deleted. Your draft is unchanged.";
    toggle.focus();
  });
  function refreshCount() { try { count(list()); } catch {} }
  window.addEventListener("storage", ev => {
    if (ev.key === null || ev.key?.startsWith(prefix)) refreshCount();
  });
  refreshCount();
  return { close };
};
}
