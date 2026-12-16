// Search that predicts what you are typing and puts what people actually know first.
import { api, norm as toItem } from './api.js';
import { S } from './state.js';

export const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const strip = s => s.replace(/^(the|a|an) /, '');

/** Edit distance counting a swapped pair of letters as one slip, so "godfater" is one step from "godfather". Gives up above `max`. */
export function dl(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length; let p2 = null, p1 = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < lo) lo = v;
    }
    if (lo > max) return max + 1;
    p2 = p1; p1 = c;
  }
  return p1[m];
}
const allow = len => len <= 4 ? 0 : len <= 7 ? 1 : len <= 12 ? 2 : 3;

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
  // Typing slips: a missing, extra, wrong or swapped letter still finds the title ("the gentleman" → The Gentlemen)
  if (m < 985 && tq.length >= 5) {
    const a = allow(tq.length), d = dl(tq, tt, a);
    if (d <= a) m = Math.max(m, 1000 - 15 * d);
    else if (m < 600) {
      const dp = dl(tq, tt.slice(0, tq.length), a);                                   // a slip while the title is still being typed
      if (dp <= a) m = Math.max(m, 560 - 15 * dp);
      else if (qs.length > 1 || words.length > 1) {                                     // every word close to some word of the title
        const ok = qs.every((w, i) => w.length < 4 ? words.includes(w) : words.some(x => dl(w, x, allow(w.length)) <= allow(w.length) || (i === qs.length - 1 && dl(w, x.slice(0, w.length), allow(w.length)) <= allow(w.length))));
        if (ok) m = Math.max(m, 330);
      }
    }
  }
  if (!m && !it._net) return 0;
  const pop = Math.log10(1 + (it.pop || 0)) * 70, votes = Math.log10(1 + (it.votes || 0)) * 26;   // what people actually watch outweighs an obscure title with the same name
  const fresh = it.date && it.date > new Date().toISOString().slice(0, 10) ? -70 : 0;
  return m + pop + votes + fresh + (it.poster ? 0 : -80) + (it.type === S.cfg.type ? 45 : 0) + (it._net && !m ? 20 : 0);
}

/** Search follows the Movies / TV switch; the results page can widen it to both. */
export const scope = { all: false };
export const inScope = list => scope.all ? list : list.filter(x => x.type === S.cfg.type);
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
/** Other spellings worth asking TMDB about: singular or plural, and a shortened last word that skips a typo near the end. */
export function variants(q) {
  const Q = fold(q), w = Q.split(' '), last = w[w.length - 1], out = new Set();
  if (Q.length < 4) return [];
  const flip = x => /men$/.test(x) ? x.replace(/men$/, 'man') : /man$/.test(x) ? x.replace(/man$/, 'men') : /ies$/.test(x) ? x.replace(/ies$/, 'y') : /y$/.test(x) ? x.replace(/y$/, 'ies') : /s$/.test(x) ? x.slice(0, -1) : x + 's';
  out.add([...w.slice(0, -1), flip(last)].join(' '));
  if (last.length >= 6) out.add([...w.slice(0, -1), last.slice(0, Math.max(4, last.length - 3))].join(' '));
  if (w.length === 1 && Q.length >= 7) out.add(Q.slice(0, Math.ceil(Q.length * .6)));
  out.delete(Q); return [...out].slice(0, 3);
}

export async function search(q, { page = 1, net = null } = {}) {
  const [r, ...extra] = await Promise.all([net || api('/search/multi', { query: q, page, include_adult: 'false' }), ...(page === 1 ? variants(q).map(v => api('/search/multi', { query: v, include_adult: 'false' }).catch(() => ({ results: [] }))) : [])]);
  const live = r.results.filter(x => x.media_type !== 'person').map(x => ({ ...toItem(x), pop: x.popularity || 0, votes: x.vote_count || 0, _net: 1 }));
  const seenLive = new Set(live.map(x => x.type + x.id));
  // results for the other spellings only count when they really resemble what was typed (they are not given the live-search bonus)
  for (const e of extra) for (const x of e.results || []) { if (x.media_type === 'person') continue; const it = { ...toItem(x), pop: x.popularity || 0, votes: x.vote_count || 0 }; if (!seenLive.has(it.type + it.id)) { seenLive.add(it.type + it.id); live.push(it); } }
  const people = r.results.filter(x => x.media_type === 'person').map(x => toItem(x));
  const have = new Set(live.map(x => x.type + x.id));
  const local = page === 1 ? indexed().filter(x => !have.has(x.type + x.id)) : [];
  return { items: inScope(rank(q, [...live, ...local])), people, total_pages: r.total_pages };
}
