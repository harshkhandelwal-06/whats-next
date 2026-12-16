import { BASE, DEFAULT_TMDB } from './config.js';
import { ITEMS, S } from './state.js';
import { key } from './utils.js';
import { isSafeFor } from './safety.js';
import { cget, cset } from './store.js';
import { blocked, discoverRules, needsKeywords, KW } from './taste.js';

export const cache = new Map();
const inflight = new Map();
// How long a saved answer counts as fresh. Lists change daily; details barely change.
const ttl = path => /^\/(trending|movie\/(now_playing|upcoming)|tv\/(on_the_air|airing_today))/.test(path) ? 2 * 36e5 : /^\/(movie|tv|person)\/\d+$/.test(path) ? 24 * 36e5 : 8 * 36e5;

// At most 8 requests at once, so a busy page does not stall behind its own traffic.
let active = 0; const waiting = [];
const slot = () => new Promise(r => { if (active < 8) { active++; r(); } else waiting.push(r); });
const free = () => { const n = waiting.shift(); if (n) n(); else active--; };

/* Titles that have not come out yet are hidden everywhere except search, people, the release radar and Browse with its toggle on. */
const today = () => new Date().toISOString().slice(0, 10);
const keepable = x => { const d = x.release_date || x.first_air_date; return !d || d <= today(); };
/* The mood note ("no superheroes, not too old") is applied here, so every list in the app respects it:
   Discover lists ask TMDB to leave those keywords out and start at the earliest year allowed,
   and every other list (trending, recommendations, similar...) is checked against each title's TMDB keywords. */
const KID = new Map();
const kwIds = async qs => {
  const out = [];
  for (const q of qs) {
    if (!KID.has(q)) KID.set(q, rawApi('/search/keyword', { query: q }).then(j => (j.results || []).filter(k => { const n = String(k.name).toLowerCase(); return n === q || n.startsWith(q + ' ('); }).map(k => k.id)).catch(() => { KID.delete(q); return []; }));
    out.push(...await KID.get(q));
  }
  return out;
};
const typeOf = (path, x) => /^\/(movie|tv)\b/.test(path) ? path.split('/')[1] : /^\/(trending|discover)\/(movie|tv)/.test(path) ? path.split('/')[2] : x.media_type === 'tv' ? 'tv' : 'movie';
const asItem = (x, type) => ({ id: x.id, type, title: x.title || x.name || '', overview: x.overview || '', genres: x.genre_ids || [], lang: x.original_language || '', year: (x.release_date || x.first_air_date || '').slice(0, 4), rating: x.vote_average || 0, votes: x.vote_count ?? null });
/** Drop titles the mood note rules out, fetching TMDB keywords for the ones that could be in doubt. */
export async function purge(list, path = '') {
  if (!Array.isArray(list) || !list.length) return list;
  const rows = list.filter(x => x && x.media_type !== 'person').map(x => ({ x, it: asItem(x, typeOf(path, x)) }));
  if (!rows.some(r => note0(r.it.type))) return list;
  await Promise.all(rows.filter(r => needsKeywords(r.it)).map(async ({ it }) => {
    try { const j = await rawApi(`/${it.type}/${it.id}/keywords`); KW.set(it.type + ':' + it.id, (j.keywords || j.results || []).map(k => String(k.name).toLowerCase())); }
    catch { /* unknown keywords: the title and blurb checks still apply */ }
  }));
  const drop = new Set(rows.filter(r => blocked(r.it)).map(r => r.x));
  return list.filter(x => !drop.has(x));
}
const note0 = type => String(S.cfg?.notes?.[type === 'tv' ? 'tv' : 'movie'] || '').trim();
export async function api(path, params = {}) {
  const { unreleased, ...rest } = params;
  const disc = /^\/discover\/(movie|tv)$/.exec(path);
  if (disc && S.cfg?.notes) {
    const t = disc[1], rule = discoverRules(t);
    if (rule.q.length && !rest.without_keywords) { const ids = await kwIds(rule.q); if (ids.length) rest.without_keywords = ids.join('|'); }
    const dk = t === 'tv' ? 'first_air_date' : 'primary_release_date';
    const dated = Object.keys(rest).some(k => k.startsWith(dk) || /^(year|first_air_date_year|primary_release_year)$/.test(k));
    if (rule.minYear && !dated) rest[dk + '.gte'] = rule.minYear + '-01-01';
    if (rule.maxYear && !dated) rest[dk + '.lte'] = rule.maxYear + '-12-31';
    if (rule.lang && !rest.with_original_language) rest.with_original_language = rule.lang;
    if (rule.minRating && !(+rest['vote_average.gte'] >= rule.minRating)) rest['vote_average.gte'] = rule.minRating;
    if (rule.maxRt && !rest['with_runtime.lte']) rest['with_runtime.lte'] = rule.maxRt;
    if (rule.minRt && !rest['with_runtime.gte']) rest['with_runtime.gte'] = rule.minRt;
  }
  const j = await rawApi(path, rest);
  if (!j || !Array.isArray(j.results) || /^\/(search|person|collection|genre|watch|discover\/.*\/keywords)/.test(path) || /\/(keywords|videos|images|credits|reviews)$/.test(path)) return j;
  const kept = unreleased ? j.results : j.results.filter(keepable);
  return { ...j, results: /^\/(movie|tv)\/\d+$/.test(path) ? kept : await purge(kept, path) };
}

async function rawApi(path, params = {}) {
  const k = (S.cfg.key || DEFAULT_TMDB).trim(), headers = {};
  const u = new URL(BASE + path);
  if (k.length > 40) headers.Authorization = 'Bearer ' + k; else u.searchParams.set('api_key', k);
  for (const [a, b] of Object.entries(params)) if (b !== '' && b != null) u.searchParams.set(a, b);
  u.searchParams.set('language', 'en-US');
  if (S.cfg.kids) u.searchParams.set('include_adult', 'false');
  const ck = path + '?' + [...u.searchParams].filter(([a]) => a !== 'api_key').sort().map(([a, b]) => a + '=' + b).join('&');
  if (cache.has(ck)) return cache.get(ck);
  if (inflight.has(ck)) return inflight.get(ck);
  const run = (async () => {
    const saved = await cget(ck);
    if (saved && Date.now() - saved.t < ttl(path)) { cache.set(ck, saved.v); return saved.v; }
    await slot();
    try {
      let r, last;
      for (const ms of [8000, 12000]) {           // a hung request must never hold a slot forever
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { r = await fetch(u, { headers, signal: ac.signal }); clearTimeout(t); if (r.status < 500 && r.status !== 429) break; last = new Error('TMDB error ' + r.status); last.status = r.status; r = null; }
        catch (e) { clearTimeout(t); last = e.name === 'AbortError' ? Object.assign(new Error('TMDB is responding slowly. Your network may be throttling it; try a different DNS such as 1.1.1.1, or a VPN'), { status: 0 }) : e; }
      }
      if (!r) throw last;
      if (!r.ok) { const e = new Error('TMDB error ' + r.status); e.status = r.status; throw e; }
      const j = await r.json(); cache.set(ck, j); cset(ck, j); return j;
    } catch (e) { if (saved && e.status !== 401) { cache.set(ck, saved.v); return saved.v; } throw e; }
    finally { free(); }
  })();
  inflight.set(ck, run); run.finally(() => inflight.delete(ck)).catch(() => {});
  return run;
}

export function norm(x, type) {
  const t = x.media_type || type || (x.first_air_date !== undefined ? 'tv' : 'movie');
  if (t === 'person') {
    const p = { id: x.id, type: 'person', title: x.name, poster: x.profile_path, sub: x.known_for_department || '' };
    return p;
  }
  const it = { id: x.id, type: t, title: x.title || x.name || '', year: (x.release_date || x.first_air_date || '').slice(0, 4),
    poster: x.poster_path || null, backdrop: x.backdrop_path || null, rating: x.vote_average || 0,
    date: x.release_date || x.first_air_date || '', genres: x.genre_ids || (x.genres || []).map(g => g.id), overview: x.overview || '', lang: x.original_language || '', pop: x.popularity || 0, votes: x.vote_count || 0 };
  ITEMS.set(key(it), it);
  return it;
}

/** Watched or hidden titles stay off the home screen (Browse has its own Hide seen toggle). */
export const isSeen = it => ['watched', 'hidden'].includes(S.lib[key(it)]?.status);
export const L = (path, params, type) => async page => {
  const r = await api(path, { ...params, page });
  return { results: (r.results || []).map(x => norm(x, type)).filter(it => isSafeFor(S.cfg.kids, it) && !blocked(it)), total_pages: Math.min(r.total_pages || 1, 500) };
};
