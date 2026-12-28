// Tap a diagram (exercise image or tactical board) to see it full screen. Close with ✕, a tap outside or Escape.
{
  let box = null, last = null, behind = [], overflow = "";
  function close() {
    if (!box) return;
    box.remove(); box = null;
    document.documentElement.style.overflow = overflow;
    behind.forEach(el => el.removeAttribute("inert"));
    behind = [];
    if (last?.isConnected) last.focus({ preventScroll: true });
  }
  function open(el) {
    close();
    last = el.closest("button, [tabindex]") || document.activeElement;
    overflow = document.documentElement.style.overflow;
    // Leave pre-existing inert elements alone when zoom opens above a library dialog.
    behind = [...document.body.children].filter(e => !e.matches("script, [inert]"));
    box = document.createElement("div"); box.className = "zoomv"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Diagram, full screen"); box.setAttribute("aria-modal", "true");
    // A diagram shown as a small copy (srcset) enlarges to its original JPG (data-full), never to the small copy.
    const pic = el.tagName === "IMG" ? Object.assign(new Image(), { src: (el.dataset && el.dataset.full) || el.currentSrc || el.src, alt: el.alt }) : el.cloneNode(true);
    if (pic.tagName.toLowerCase() === "svg") { const vb = (el.getAttribute("viewBox") || "").split(/\s+/).map(Number); if (vb[3]) pic.style.setProperty("--ar", vb[2] / vb[3]); pic.removeAttribute("width"); pic.removeAttribute("height"); }
    const x = document.createElement("button"); x.type = "button"; x.className = "zoomx"; x.setAttribute("aria-label", "Close"); x.textContent = "✕";
    box.append(pic, x); document.body.appendChild(box); document.documentElement.style.overflow = "hidden"; x.focus();
    behind.forEach(el => el.setAttribute("inert", ""));
    box.addEventListener("click", e => { if (e.target === box || e.target === x) close(); });
  }
  document.addEventListener("click", e => {
    if (box) return;
    const img = e.target.closest("img[data-zoom]");
    const svg = !img && e.target.closest(".bigfield, .mini")?.querySelector("svg");
    if (img || svg) { e.preventDefault(); e.stopPropagation(); open(img || svg); }
  }, true);
  document.addEventListener("keydown", e => {
    if (box && e.key === "Escape") { e.stopImmediatePropagation(); close(); return; }
    // Only the close button can take focus while the diagram is enlarged.
    if (box && e.key === "Tab") { e.preventDefault(); box.querySelector(".zoomx").focus(); return; }
    // Keyboard: Enter or Space on a focusable diagram enlarges it too.
    const el = !box && (e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest("img[data-zoom][tabindex]");
    if (el) { e.preventDefault(); open(el); }
  }, true);
}
