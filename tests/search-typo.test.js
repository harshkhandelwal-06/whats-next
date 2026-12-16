import { describe, expect, it } from 'vitest';
import { dl, rank, variants } from '../src/core/searchrank.js';

const T = (title, type, pop, votes, year = '2020') => ({ type, id: Math.random(), title, year, poster: '/x', pop, votes, rating: 7, date: year + '-01-01' });
const items = [T('The Gentleman', 'tv', 3, 20, '2026'), T('The Gentleman', 'movie', 2, 15, '2025'), T('The Gentlemen', 'tv', 60, 4000, '2024'), T('The Gentlemen', 'movie', 40, 6000, '2019'), T('Inception', 'movie', 90, 38000), T('The Godfather', 'movie', 80, 20000, '1972'), T('The Mentalist', 'tv', 50, 4000, '2008')];

describe('search understands typing slips', () => {
  it('puts the well-known near match above an obscure exact one, for movies and TV', () => {
    const r = rank('the gentleman', items);
    expect(r.slice(0, 2).map(x => x.title)).toEqual(['The Gentlemen', 'The Gentlemen']);
    expect(new Set(r.slice(0, 2).map(x => x.type))).toEqual(new Set(['movie', 'tv']));
  });
  it('handles swapped, missing and extra letters', () => {
    expect(dl('godfater', 'godfather')).toBe(1);
    expect(rank('godfater', items)[0].title).toBe('The Godfather');
    expect(rank('incepton', items)[0].title).toBe('Inception');
    expect(rank('mentalst', items)[0].title).toBe('The Mentalist');
  });
  it('asks TMDB for the singular or plural spelling too', () => { expect(variants('the gentleman')).toContain('the gentlemen'); });
});
