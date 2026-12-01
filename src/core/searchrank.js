// Search that predicts what you are typing and puts what people actually know first.
import { api, norm as toItem } from './api.js';
import { S } from './state.js';

export const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const strip = s => s.replace(/^(the|a|an) /, '');

/** How well a title matches what has been typed so far (prefix-aware), then how famous it is. */
export function score(q, it) {
  const Q = fold(q); if (!Q) return 0;
  const T = fold(it.title), tq = strip(Q), tt = strip(T), words = T.split(' '), qs = Q.split(' ');
  let m = 0;
  if (T === Q || tt === tq) m = 1000;
  else if (T.startsWith(Q) || tt.startsWith(tq)) m = 640;
  else if (qs.every((w, i) => i < qs.length - 1 ? words.includes(w) : words.some(x => x.startsWith(w)))) m = 380;           // "mentalist", "ment" → The Mentalist
  else if (qs.every(w => T.includes(w))) m = 190;
  else if (T.includes(Q)) m = 150;
  else m = 0;
  if (!m && !it._net) return 0;
  const pop = Math.log10(1 + (it.pop || 0)) * 60, votes = Math.log10(1 + (it.votes || 0)) * 16;
  const fresh = it.date && it.date > new Date().toISOString().slice(0, 10) ? -70 : 0;
  return m + pop + votes + fresh + (it.poster ? 0 : -80) + (it.type === S.cfg.type ? 45 : 0) + (it._net && !m ? 20 : 0);
}

export const rank = (q, items) => items.map(x => [score(q, x), x]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, x]) => x);

/* A small, cached index of well-known titles so that suggestions can appear instantly while the network catches up. */
const K = 'wn:pidx', TTL = 3 * 864e5;
let IDX = null, loading = null;
const slim = x => [x.type, x.id, x.title, x.year, x.poster, Math.round(x.pop || 0), x.votes || 0, +(x.rating || 0).toFixed(1), x.date || '', x.lang || '', x.genres || []];
const fat = r => ({ type: r[0], id: r[1], title: r[2], year: r[3], poster: r[4], pop: r[5], votes: r[6], rating: r[7], date: r[8], lang: r[9], genres: r[10], overview: '' });
export function indexed() { return IDX || []; }
export function loadIndex() {
  if (IDX) return Promise.resolve(IDX);
  if (loading) return loading;
  try { const c = JSON.parse(localStorage.getItem(K) || 'null'); if (c && Date.now() - c.t < TTL && c.items?.length) { IDX = c.items.map(fat); return Promise.resolve(IDX); } } catch {}
  loading = (async () => {
    const paths = []; for (const ty of ['movie', 'tv']) for (const kind of ['popular', 'top_rated']) for (let p = 1; p <= 5; p++) paths.push([`/${ty}/${kind}`, ty, p]);
    const rs = await Promise.all(paths.map(([path, ty, page]) => api(path, { page }).then(r => (r.results || []).map(x => ({ ...toItem(x, ty), pop: x.popularity || 0, votes: x.vote_count || 0 }))).catch(() => [])));
    const seen = new Set(), out = [];
    for (const it of rs.flat()) { const k = it.type + it.id; if (!seen.has(k) && it.title) { seen.add(k); out.push(it); } }
    IDX = out; try { localStorage.setItem(K, JSON.stringify({ t: Date.now(), items: out.map(slim) })); } catch {}
    return out;
  })().catch(() => (IDX = [])).finally(() => { loading = null; });
  return loading;
}

/** Everything that matches, best first: instant matches from the local index merged with TMDB's live search. */
export async function search(q, { page = 1, net = null } = {}) {
  const r = net || await api('/search/multi', { query: q, page, include_adult: 'false' });
  const live = r.results.filter(x => x.media_type !== 'person').map(x => ({ ...toItem(x), pop: x.popularity || 0, votes: x.vote_count || 0, _net: 1 }));
  const people = r.results.filter(x => x.media_type === 'person').map(x => toItem(x));
  const have = new Set(live.map(x => x.type + x.id));
  const local = page === 1 ? indexed().filter(x => !have.has(x.type + x.id)) : [];
  return { items: rank(q, [...live, ...local]), people, total_pages: r.total_pages };
}
