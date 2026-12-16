import { api } from '../core/api.js';
import { scope, search } from '../core/searchrank.js';
import { S } from '../core/state.js';
import { $, esc } from '../core/utils.js';
import { RT } from '../router.js';
import { card, mountGrid } from '../ui/components.js';

export async function pageSearch(m, tok, q = '') {
  $('#q').value = q;
  const word = S.cfg.type === 'tv' ? 'TV shows' : 'Movies';
  m.innerHTML = `<div class="head"><h1>Results for “${esc(q)}”</h1></div>
    <div class="chips sscope"><button class="gchip ${scope.all ? '' : 'on'}" data-sc="one">${word}</button><button class="gchip ${scope.all ? 'on' : ''}" data-sc="all">Movies and TV shows</button></div><div id="people"></div><div id="g"></div>`;
  m.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { scope.all = b.dataset.sc === 'all'; pageSearch(m, tok, q); });
  const first = await search(q);
  if (tok !== RT) return;
  const people = first.people.filter(x => x.poster).slice(0, 12);
  if (people.length) $('#people').innerHTML = `<h2>People</h2><div class="row">${people.map(card).join('')}</div><h2>Titles</h2>`;
  mountGrid($('#g'), async p => p === 1 ? { results: first.items, total_pages: first.total_pages } : { results: (await search(q, { page: p })).items, total_pages: first.total_pages }, { filter: false });
}
