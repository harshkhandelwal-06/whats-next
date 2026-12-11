// Back and Home on detail pages. "Back" exists only when you got here by clicking something on another detail page
// (a suggested title, a cast member...), and takes you to exactly that page, including a title's quick view.
let TRAIL = [], pending = null, seen = '', backing = false, pt = 0, reopen = null;
const isDetail = h => /^#\/(t|p|c)\//.test(h);

/** The quick view registers how to reopen itself, so Back can return to it. */
export const onReopen = fn => { reopen = fn; };
/** Remember where the next navigation came from. `qv` is set when it came from a title's quick view. */
export function markFrom(entry) { pending = entry; clearTimeout(pt); pt = setTimeout(() => { pending = null; }, 2500); }

function sync() {
  const h = location.hash;
  if (h === seen) return;
  seen = h;
  if (!isDetail(h)) TRAIL = [];
  else if (backing) backing = false;
  else if (pending) TRAIL.push(pending);
  else TRAIL = [];
  pending = null;
}
export const canBack = () => { sync(); return TRAIL.length > 0; };

export function goBack() {
  sync(); const e = TRAIL.pop(); if (!e) return;
  const go = () => { if (e.qv && reopen) reopen(e.qv); };
  if (e.hash && e.hash !== location.hash) { backing = isDetail(e.hash); location.hash = e.hash; setTimeout(go, 80); } else go();
}

/** The buttons themselves. `flow` puts them in the page; otherwise they float over a title's banner. */
export const navBar = (flow = false) => `<div class="dnav${flow ? ' flow' : ''}">${canBack() ? '<button class="dn" data-dback type="button">‹ Back</button>' : ''}<a class="dn" href="#/">Home</a></div>`;

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest?.('[data-dback]')) { e.preventDefault(); goBack(); return; }
  if (isDetail(location.hash) && t.closest?.('#view') && t.closest('[data-person],a[href^="#/"],[data-open]:not(.card)') && !t.closest('.dnav')) markFrom({ hash: location.hash });
}, true);
window.addEventListener('hashchange', () => { if (!isDetail(location.hash)) { TRAIL = []; seen = ''; pending = null; } });
