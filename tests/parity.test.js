import { describe, expect, it } from 'vitest';
import { mergeData } from '../src/core/merge.js';
import { score, rank } from '../src/core/searchrank.js';
import { S } from '../src/core/state.js';
import { setType } from '../src/core/type.js';
import { heroBtns } from '../src/ui/components.js';

describe('movies and TV behave the same', () => {
  it('the home hero offers "Mark as watched" for shows too', () => {
    for (const ty of ['movie', 'tv']) { const h = heroBtns(ty + ':1', ty); expect(h).toContain('Mark as watched'); expect(h).toContain('Add to watchlist'); }
  });
  it('a sync from another device never flips the Movies/TV switch or your filters', () => {
    const t = { lib: {}, del: {}, meta: {}, cfg: { type: 'movie', f: { genres: [], mood: '' }, region: 'IN' } };
    mergeData(t, { lib: {}, del: {}, cfg: { type: 'tv', f: { genres: [18], mood: 'x' }, region: 'IN' } });
    expect(t.cfg.type).toBe('movie'); expect(t.cfg.f.genres).toEqual([]);
  });
  it('setType is the one global switch: it announces itself and clears genre filters', () => {
    let heard = null; document.addEventListener('wn:type', e => heard = e.detail, { once: true });
    S.cfg.type = 'movie'; S.cfg.f.genres = [28];
    expect(setType('tv')).toBe(true); expect(S.cfg.type).toBe('tv'); expect(heard).toBe('tv'); expect(S.cfg.f.genres).toEqual([]);
    expect(setType('tv')).toBe(false); setType('movie');
  });
});

describe('search predicts and puts the well-known first', () => {
  const I = (title, pop, votes, extra = {}) => ({ type: 'tv', id: title, title, pop, votes, poster: '/p.jpg', date: '2010-01-01', ...extra });
  it('"ment" finds The Mentalist before obscure titles', () => {
    const list = [I('Mentally Yours', 3, 10), I('The Mentalist', 90, 8000), I('Amentia', 1, 2), I('Mental', 20, 500)];
    expect(rank('ment', list)[0].title).toBe('The Mentalist');
  });
  it('an exact title beats a more popular partial match', () => {
    expect(rank('lost', [I('Lost in Space', 800, 9000), I('Lost', 200, 20000)])[0].title).toBe('Lost');
  });
  it('titles with no match are dropped; the current type is nudged up', () => {
    expect(score('zzz', I('Breaking Bad', 500, 9000))).toBe(0);
    S.cfg.type = 'movie';
    expect(score('heat', I('Heat', 50, 5000, { type: 'movie' }))).toBeGreaterThan(score('heat', I('Heat', 50, 5000, { type: 'tv' })));
  });
});
