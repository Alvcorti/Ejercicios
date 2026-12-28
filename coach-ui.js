// The fragment belongs to the current session, exercise or methodology route.
{
  const skip = document.querySelector(".skip");
  skip.addEventListener("click", () => {
    const target = document.getElementById(skip.getAttribute("aria-controls"));
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  });

  // One Tab stop per custom radio group. Native rotation inputs use browser behaviour.
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const radio = event.target.closest('button[role="radio"]');
    if (!radio) return;
    const group = radio.closest('[role="radiogroup"]');
    if (!group) return;
    const options = [...group.querySelectorAll('button[role="radio"]:enabled')];
    const index = options.indexOf(radio);
    let next;
    switch (event.key) {
      case "ArrowUp": case "ArrowLeft": next = (index + options.length - 1) % options.length; break;
      case "ArrowDown": case "ArrowRight": next = (index + 1) % options.length; break;
      case "Home": next = 0; break;
      case "End": next = options.length - 1; break;
      default: return;
    }
    event.preventDefault();
    if (index !== next) {
      options[next].focus();
      options[next].click();
    }
  });
}
