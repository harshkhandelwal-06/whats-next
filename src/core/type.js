// Movies / TV is one global choice. Every page and every local switch reads and writes it here,
// so changing it once (anywhere) changes it everywhere.
import { S, save } from './state.js';

export const curType = () => S.cfg.type === 'tv' ? 'tv' : 'movie';

/** Sets the global type. Pages that are open can listen for `wn:type` to refresh themselves. */
export function setType(t) {
  t = t === 'tv' ? 'tv' : 'movie';
  if (S.cfg.type === t) return false;
  S.cfg.type = t; S.cfg.f.genres = []; S.cfg.f.seasons = ''; S.cfg.listType = ''; save();
  document.dispatchEvent(new CustomEvent('wn:type', { detail: t }));
  return true;
}
