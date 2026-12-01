import { api } from '../core/api.js';
import { search } from '../core/searchrank.js';
import { $, esc } from '../core/utils.js';
import { RT } from '../router.js';
import { card, mountGrid } from '../ui/components.js';

export async function pageSearch(m, tok, q = '') {
  $('#q').value = q;
  m.innerHTML = `<div class="head"><h1>Results for “${esc(q)}”</h1></div><div id="people"></div><div id="g"></div>`;
  const first = await search(q);
  if (tok !== RT) return;
  const people = first.people.filter(x => x.poster).slice(0, 12);
  if (people.length) $('#people').innerHTML = `<h2>People</h2><div class="row">${people.map(card).join('')}</div><h2>Titles</h2>`;
  mountGrid($('#g'), async p => p === 1 ? { results: first.items, total_pages: first.total_pages } : { results: (await search(q, { page: p })).items, total_pages: first.total_pages }, { filter: false });
}
