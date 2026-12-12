// The About overlay (<dialog id="about"> in index.html): opened by the "i" button in the title row; closed by its
// close button, Escape (built into modal dialogs) or a click outside the text column. While it is open the rest of the
// page is inert; when it closes, focus goes back to the button.
export function wireAbout() {
  const dlg = document.getElementById('about'), btn = document.getElementById('aboutBtn');
  if (!dlg || !btn) return;
  btn.addEventListener('click', () => { if (!dlg.open) dlg.showModal(); });
  document.getElementById('aboutClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });   // the see-through area around the text
  dlg.addEventListener('close', () => btn.focus({preventScroll: true}));
}
