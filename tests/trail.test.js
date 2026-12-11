import { describe, expect, it } from 'vitest';
import { canBack, goBack, markFrom, navBar } from '../src/core/trail.js';

const go = h => { location.hash = h; };
describe('back and home on detail pages', () => {
  it('shows Back only after arriving from another detail page, and walks back one step at a time', async () => {
    go('#/foryou'); window.dispatchEvent(new Event('hashchange'));
    go('#/t/movie/1'); expect(canBack()).toBe(false); expect(navBar()).not.toContain('data-dback'); expect(navBar()).toContain('href="#/"');
    markFrom({ hash: '#/t/movie/1' }); go('#/t/movie/2'); expect(canBack()).toBe(true);
    markFrom({ hash: '#/t/movie/2' }); go('#/p/9'); expect(canBack()).toBe(true);
    goBack(); expect(location.hash).toBe('#/t/movie/2'); expect(canBack()).toBe(true);
    goBack(); expect(location.hash).toBe('#/t/movie/1'); expect(canBack()).toBe(false);
  });
  it('a title opened fresh, or after visiting another page, starts with no Back', () => {
    go('#/t/movie/5'); expect(canBack()).toBe(false);
    markFrom({ hash: '#/t/movie/5' }); go('#/t/movie/6'); expect(canBack()).toBe(true);
    go('#/browse'); window.dispatchEvent(new Event('hashchange')); go('#/t/movie/6'); expect(canBack()).toBe(false);
  });
});
