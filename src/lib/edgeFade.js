// Rows that scroll sideways on a phone (tabs, filter chips, segmented controls, wide tables) get a soft fade on the
// side that has more, so a cut-off "Fro…" reads as "swipe for more" instead of a broken layout. The selected tab is
// scrolled into view. One listener for the whole app; works for every page without changing each one.
const SEL = '[role="tablist"], [role="radiogroup"], .dbf-hscroll, .tabs, .table-wrap, .dbf-tabs';

function update(el) {
  const over = el.scrollWidth > el.clientWidth + 2;
  const left = over && el.scrollLeft > 2;
  const right = over && el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
  el.classList.toggle('dbf-fade-l', left);
  el.classList.toggle('dbf-fade-r', right);
  if (over && !el.dataset.dbfSeen) {
    el.dataset.dbfSeen = '1';
    const on = el.querySelector('[aria-selected="true"], [aria-checked="true"], [aria-pressed="true"]');
    if (on) {
      const r = on.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      if (r.right > b.right - 24 || r.left < b.left) el.scrollLeft += r.left - b.left - 16;
    }
  }
}

let queued = false;
function scan() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    document.querySelectorAll(SEL).forEach(update);
  });
}

export function startEdgeFade() {
  if (typeof window === 'undefined' || window.__dbfEdgeFade) return;
  window.__dbfEdgeFade = true;
  document.addEventListener('scroll', (e) => { const t = e.target; if (t && t.matches && t.matches(SEL)) update(t); }, true);
  window.addEventListener('resize', scan);
  document.addEventListener('click', (e) => {
    const tab = e.target.closest && e.target.closest('[role="tab"], [role="radio"]');
    const row = tab && tab.parentElement && tab.parentElement.closest(SEL);
    if (row && row.scrollWidth > row.clientWidth + 2) tab.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, true);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
}
