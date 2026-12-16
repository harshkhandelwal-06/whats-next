// The search box predicts as you type: a dropdown of the best-known matches, popular first.
import { IMG } from '../core/config.js';
import { loadIndex, rank, search, indexed, fold, inScope } from '../core/searchrank.js';
import { ITEMS } from '../core/state.js';
import { $, esc, key } from '../core/utils.js';
import { openQuick } from './quickview.js';

let box, rows = [], cur = -1, tok = 0, timer;
const mount = () => { if (box) return box; box = document.createElement('div'); box.id = 'sugg'; box.className = 'sugg'; box.hidden = true; box.setAttribute('role', 'listbox'); document.body.appendChild(box); return box; };
export const hide = () => { if (box) box.hidden = true; cur = -1; rows = []; };
const place = () => { const r = $('#q').closest('.cmdbar').getBoundingClientRect(); Object.assign(box.style, { left: Math.max(8, Math.min(r.left, innerWidth - Math.min(480, innerWidth - 16) - 8)) + 'px', top: r.bottom + 8 + 'px', width: Math.min(480, innerWidth - 16) + 'px' }); };
const mark = (title, q) => { const T = String(title), Q = fold(q); if (!Q) return esc(T); const i = fold(T).indexOf(Q.split(' ').pop()); if (i < 0) return esc(T); const n = Q.split(' ').pop().length; return esc(T.slice(0, i)) + '<mark>' + esc(T.slice(i, i + n)) + '</mark>' + esc(T.slice(i + n)); };

function paint(q, items, people = []) {
  mount(); place();
  rows = [...items.slice(0, 7).map(x => ({ t: 'it', x })), ...people.filter(p => p.poster).slice(0, 2).map(x => ({ t: 'pe', x }))];
  box.innerHTML = rows.length
    ? rows.map((r, i) => r.t === 'it'
      ? `<div class="sg" role="option" data-i="${i}"><img src="${r.x.poster ? IMG + 'w92' + r.x.poster : ''}" alt="" loading="lazy"><div><b>${mark(r.x.title, q)}</b><span>${esc(r.x.year || '')} · ${r.x.type === 'tv' ? 'TV show' : 'Movie'}${r.x.rating ? ' · ★ ' + (+r.x.rating).toFixed(1) : ''}</span></div></div>`
      : `<div class="sg" role="option" data-i="${i}"><img class="pe" src="${IMG}w92${r.x.poster}" alt="" loading="lazy"><div><b>${mark(r.x.title, q)}</b><span>${esc(r.x.sub || 'Person')}</span></div></div>`).join('') + `<div class="sg all" role="option" data-all>See all results for “${esc(q)}”</div>`
    : `<div class="sg none">Nothing yet. Keep typing, or press Enter to search everything.</div>`;
  box.hidden = false;
}
const open = r => { hide(); $('#q').blur(); if (r.t === 'pe') location.hash = '#/p/' + r.x.id; else { ITEMS.set(key(r.x), ITEMS.get(key(r.x)) || r.x); openQuick(r.x.type, r.x.id); } };

/** Wires the box. `isNL` marks sentences that belong to the assistant instead of search. */
export function wireSuggest(input, { isNL, onAll }) {
  input.addEventListener('focus', () => { loadIndex(); });
  input.addEventListener('input', () => {
    clearTimeout(timer); const q = input.value.trim(), my = ++tok;
    if (q.length < 1 || isNL(q)) return hide();
    mount();
    const quick = inScope(rank(q, indexed())); if (quick.length) paint(q, quick);       // instant, from the local list of well-known titles
    timer = setTimeout(async () => {
      try { const r = await search(q); if (my !== tok || input.value.trim() !== q) return; paint(q, r.items, r.people); } catch { if (my === tok && !quick.length) hide(); }
    }, 170);
  });
  input.addEventListener('keydown', e => {
    if (!box || box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + rows.length + 1) % (rows.length + 1); box.querySelectorAll('.sg').forEach((n, i) => n.classList.toggle('on', i === cur)); }
    else if (e.key === 'Escape') hide();
    else if (e.key === 'Enter' && cur >= 0 && cur < rows.length) { e.preventDefault(); e.stopImmediatePropagation(); open(rows[cur]); }
  }, true);
  document.addEventListener('pointerdown', e => { if (!box || box.hidden) return; const g = e.target.closest?.('#sugg .sg'); if (g) { e.preventDefault(); if (g.dataset.all != null) { hide(); onAll(input.value.trim()); } else if (g.dataset.i != null) open(rows[+g.dataset.i]); return; } if (e.target !== input) hide(); }, true);
  window.addEventListener('hashchange', hide); window.addEventListener('resize', () => { if (box && !box.hidden) place(); });
}
