import { describe, expect, it, beforeEach } from 'vitest';
import { S } from '../src/core/state.js';
import { blocked, KW, discoverRules, needsKeywords, lean, note, parse, setNote, summary } from '../src/core/taste.js';

const T = (o = {}) => ({ id: 1, type: 'movie', title: 'X', overview: '', genres: [], lang: 'en', ...o });
beforeEach(() => { setNote('', 'movie'); setNote('', 'tv'); });

describe('mood note', () => {
  it('understands "not in the mood for superheroes and stuff"', () => {
    setNote('I am not in the mood for superheroes and stuff', 'movie');
    expect(summary().skip).toEqual(['superheroes']);
    expect(blocked(T({ title: 'The Avengers' }))).toBe(true);
    expect(blocked(T({ title: 'Heat', overview: 'A crew of thieves.' }))).toBe(false);
    expect(blocked(T({ overview: 'A young hero with super powers fights crime' }))).toBe(true);
  });
  it('a list of things to skip, then something to lean towards', () => {
    setNote('no horror, zombies or war. more comedy please', 'movie');
    const s = summary(); expect(s.skip).toEqual(expect.arrayContaining(['horror', 'zombies', 'war'])); expect(s.lean).toEqual(['comedy']);
    expect(blocked(T({ genres: [27] }))).toBe(true); expect(blocked(T({ genres: [35] }))).toBe(false);
    expect(lean(T({ genres: [35] }))).toBeGreaterThan(0); expect(lean(T({ genres: [18] }))).toBe(0);
  });
  it('"but" flips the mood; plain words are matched in the blurb', () => {
    setNote('no romance but I want sci-fi. sick of cowboys', 'movie');
    const p = parse(note('movie')); expect(p.avoid.map(x => x.id)).toEqual(['romance']); expect(p.want.map(x => x.id)).toEqual(['scifi']);
    expect(blocked(T({ overview: 'A lone cowboy rides into town' }))).toBe(true);
  });
  it('movies and TV keep separate notes', () => {
    setNote('no superheroes', 'movie'); setNote('no reality shows', 'tv');
    expect(blocked(T({ title: 'Avengers' }))).toBe(true); expect(blocked(T({ type: 'tv', title: 'Avengers' }))).toBe(false);
    expect(blocked(T({ type: 'tv', genres: [10764] }))).toBe(true); expect(blocked(T({ genres: [10764] }))).toBe(false);
  });
  it('an empty note blocks nothing', () => { expect(blocked(T({ genres: [27], title: 'Marvel' }))).toBe(false); });
});

describe('mood button in the top bar', () => {
  it('opens a popover, saves a note for the chosen type, and lights up', async () => {
    document.body.innerHTML = '<button id="moodBtn" aria-expanded="false"><i class="dot"></i></button>';
    const { initMoodButton } = await import('../src/ui/notebox.js'); initMoodButton();
    S.cfg.type = 'tv'; document.querySelector('#moodBtn').click();
    const pop = document.querySelector('#moodPop'); expect(pop).toBeTruthy(); expect(pop.querySelector('[data-mt="tv"]').classList.contains('on')).toBe(true);
    pop.querySelector('[data-idea="No reality shows"]').click(); expect(pop.querySelector('#mpTxt').value).toContain('No reality shows');
    pop.querySelector('#mpSave').click();
    expect(note('tv')).toContain('No reality shows'); expect(note('movie')).toBe('');
    expect(document.querySelector('#moodBtn').classList.contains('has')).toBe(true); expect(document.querySelector('#moodPop')).toBeFalsy();
    S.cfg.type = 'movie'; setNote('', 'tv');
  });

  it('catches superhero titles by name or TMDB keyword, and understands "not too old"', () => {
    setNote('no superheroes, not too old ,no anime', 'movie');
    expect(summary().skip).toEqual(['superheroes', 'anime', 'titles before 2000']);
    for (const t of ['Deadpool & Wolverine', 'Thor: Ragnarok', 'The Batman', 'Logan']) expect(blocked(T({ title: t, year: '2020' }))).toBe(true);
    expect(blocked(T({ title: 'Logan Lucky', year: '2017' }))).toBe(false);
    expect(blocked(T({ title: 'Heat', year: '1995' }))).toBe(true);          // before 2000
    expect(blocked(T({ title: 'Dune', year: '2021' }))).toBe(false);
    expect(blocked(T({ title: 'Spirited Away', year: '2001', lang: 'ja', genres: [16] }))).toBe(true);
    const odd = T({ id: 77, title: 'Mystery Powers', year: '2019', genres: [28] });
    expect(needsKeywords(odd)).toBe(true); expect(blocked(odd)).toBe(false);
    KW.set('movie:77', ['superhero', 'based on comic']); expect(blocked(odd)).toBe(true); KW.delete('movie:77');
    expect(discoverRules('movie').minYear).toBe(2000); expect(discoverRules('movie').q).toContain('superhero');
    expect(discoverRules('tv').q).toEqual([]);                              // the TV note is separate
  });
});
