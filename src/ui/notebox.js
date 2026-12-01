// "Your mood, in your words": a note that lives with the profile (one for movies, one for TV) and keeps shaping
// Home, Moods and the AI until it is changed or cleared. Shown on Home and on the Moods page.
import { ACTIVE, save } from '../core/state.js';
import { toast } from '../core/library.js';
import { note, setNote, summary } from '../core/taste.js';
import { $, esc } from '../core/utils.js';
import { route } from '../router.js';

const sumHtml = t => { const s = summary(note(t)); return note(t) ? `<span class="ns-ok">Saved. It stays until you change or clear it.</span>${s.skip.length ? `<span class="ns-chip no">Skipping ${s.skip.map(esc).join(', ')}</span>` : ''}${s.lean.length ? `<span class="ns-chip yes">Leaning towards ${s.lean.map(esc).join(', ')}</span>` : ''}` : '<span class="mut">Say what you are, or are not, in the mood for. It sticks around, and it shapes your Home picks.</span>'; };
export const noteBox = t =>  `<form class="notebox${note(t) ? ' has' : ''}" id="noteForm" autocomplete="off"><label for="noteTxt">Your ${t === 'tv' ? 'TV' : 'movie'} mood, in your words</label>
  <div class="noterow"><input id="noteTxt" maxlength="400" value="${esc(note(t))}" placeholder="${t === 'tv' ? 'No reality shows. Something I can binge.' : 'Not in the mood for superheroes. More slow, cosy stories.'}"><button class="primary" id="noteSave" type="submit">Save</button><button type="button" id="noteClear" ${note(t) ? '' : 'hidden'}>Clear</button></div><div class="nsum" id="nSum">${sumHtml(t)}</div></form>`;
export function wireNote(m, t) {
  const NK = () => !ACTIVE.id ? null : `wn:next:${ACTIVE.id}:${t}`;
  const f = $('#noteForm', m); if (!f) return;
  const apply = v => { setNote(v, t); save(); try { const k = NK(); if (k) localStorage.removeItem(k); } catch {} toast(v ? 'Mood saved. Refreshing your picks…' : 'Mood cleared. Back to normal picks.', 2200); route(); };
  f.onsubmit = e => { e.preventDefault(); const v = $('#noteTxt', m).value.trim(); if (v !== note(t)) apply(v); else toast('Already saved.', 1400); };
  $('#noteClear', m).onclick = () => apply('');
  $('#noteTxt', m).oninput = e => { $('#noteSave', m).classList.toggle('dirty', e.target.value.trim() !== note(t)); };
}

