// "Your mood, in your words": a note that lives with the profile (one for movies, one for TV) and keeps shaping
// Home, Moods and the AI until it is changed or cleared. It lives behind a button in the top bar.
import { aiOn } from '../core/aiaccess.js';
import { ACTIVE, S, save } from '../core/state.js';
import { toast } from '../core/library.js';
import { note, setNote, summary } from '../core/taste.js';
import { interpret } from '../core/interpret.js';
import { $, $$, esc } from '../core/utils.js';
import { route } from '../router.js';

const IDEAS = {
  movie: ['No superheroes', 'Something light', 'Slow and cosy', 'No horror', 'Nothing too long', 'Make me think', 'No sad endings'],
  tv: ['No reality shows', 'Easy to binge', 'Short episodes', 'No crime', 'Something funny', 'A good mystery', 'No kids’ shows'],
};
let pop = null, tab = 'movie';

export function refreshMoodBtn() {
  const b = $('#moodBtn'); if (!b) return;
  const on = !!(note('movie') || note('tv'));
  b.classList.toggle('has', on); b.title = on ? 'Your mood is on. It shapes your picks.' : 'Your mood';
}

const chipsOf = sm => [sm.skip.length ? `<span class="ns-chip no">Skipping ${sm.skip.map(esc).join(', ')}</span>` : '', sm.rules.length ? `<span class="ns-chip rule">${sm.rules.map(esc).join(' · ')}</span>` : '', sm.lean.length ? `<span class="ns-chip yes">Leaning towards ${sm.lean.map(esc).join(', ')}</span>` : ''].join('');
const chips = t => note(t) ? chipsOf(summary(note(t), t)) : '';

function body() {
  const t = tab, has = !!note(t);
  return `<div class="mp-h"><div><b>Your mood</b><p>Tell us what you are, or are not, in the mood for. It stays until you change or clear it.</p></div><button class="mp-x" data-mp-close aria-label="Close">✕</button></div>
    <div class="seg2 mp-tabs" role="tablist"><button role="tab" data-mt="movie" class="${t === 'movie' ? 'on' : ''}">Movies${note('movie') ? ' •' : ''}</button><button role="tab" data-mt="tv" class="${t === 'tv' ? 'on' : ''}">TV shows${note('tv') ? ' •' : ''}</button></div>
    <textarea id="mpTxt" rows="3" maxlength="400" placeholder="${t === 'tv' ? 'No reality shows. Something I can binge.' : 'Not in the mood for superheroes. More slow, cosy stories.'}">${esc(note(t))}</textarea>
    <div class="mp-ideas">${IDEAS[t].map(x => `<button type="button" class="gchip" data-idea="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <div class="nsum" id="mpSum">${has ? chips(t) : '<span class="mut">Try a quick idea above, or write your own.</span>'}</div>
    <div class="mp-f"><button type="button" id="mpClear" ${has ? '' : 'hidden'}>Clear</button><span class="grow"></span><button type="button" class="primary" id="mpSave">Save mood</button></div>`;
}

function place() { const r = $('#moodBtn').getBoundingClientRect(), w = Math.min(380, innerWidth - 16); Object.assign(pop.style, { width: w + 'px', top: r.bottom + 10 + 'px', left: Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px' }); }
function close() { if (!pop) return; pop.remove(); pop = null; $('#moodBtn')?.setAttribute('aria-expanded', 'false'); }
function draw() { if (!pop) return; const keep = $('#mpTxt', pop)?.value; pop.innerHTML = body(); if (keep !== undefined && $('#mpTxt', pop) && $('#mpTxt', pop).value !== keep && false) $('#mpTxt', pop).value = keep; }

function apply(v) {
  setNote(v, tab); save();
  try { if (ACTIVE.id) localStorage.removeItem(`wn:next:${ACTIVE.id}:${tab}`); } catch {}
  refreshMoodBtn(); toast(v ? 'Mood saved. Refreshing your picks…' : 'Mood cleared. Back to normal picks.', 2200);
  const type = tab; close(); route();
  // With a Gemini key, the AI also reads the note, so words the built-in reader has never seen still count.
  if (v && aiOn()) interpret(v, type).then(ok => { if (!ok) return; save(); refreshMoodBtn(); toast('Understood your mood. Picks updated.', 2200); route(); });
}

function open() {
  if (pop) return close();
  tab = S.cfg.type === 'tv' ? 'tv' : 'movie';
  pop = document.createElement('div'); pop.id = 'moodPop'; pop.className = 'moodpop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Your mood');
  pop.innerHTML = body(); document.body.appendChild(pop); place(); $('#moodBtn').setAttribute('aria-expanded', 'true');
  pop.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-mp-close]')) return close();
    let b;
    if ((b = t.closest('[data-mt]'))) { tab = b.dataset.mt; draw(); }
    else if ((b = t.closest('[data-idea]'))) { const ta = $('#mpTxt', pop), v = ta.value.trim(); if (!v.toLowerCase().includes(b.dataset.idea.toLowerCase())) ta.value = (v ? v.replace(/[.\s]*$/, '') + '. ' : '') + b.dataset.idea + '.'; ta.focus(); $('#mpSum', pop).innerHTML = chips(tab) || ''; }
    else if (t.closest('#mpSave')) { const v = $('#mpTxt', pop).value.trim(); if (v === note(tab)) { toast('Already saved.', 1400); close(); } else apply(v); }
    else if (t.closest('#mpClear')) apply('');
  });
  $('#mpTxt', pop).addEventListener('input', e => { const v = e.target.value.trim(); $('#mpSum', pop).innerHTML = v ? chips2(v) : '<span class="mut">Try a quick idea above, or write your own.</span>'; $('#mpClear', pop).hidden = !note(tab); });
  $('#mpTxt', pop).focus();
}
// A live preview of what the words will mean, before they are saved.
const chips2 = v => chipsOf(summary(v, tab)) || '<span class="mut">Keep going…</span>';

export function initMoodButton() {
  const b = $('#moodBtn'); if (!b) return;
  b.onclick = e => { e.stopPropagation(); open(); };
  document.addEventListener('pointerdown', e => { if (pop && !e.target.closest('#moodPop, #moodBtn')) close(); });
  window.addEventListener('resize', () => { if (pop) place(); });
  window.addEventListener('hashchange', close);
  document.addEventListener('wn:type', () => { if (pop) { tab = S.cfg.type === 'tv' ? 'tv' : 'movie'; draw(); } refreshMoodBtn(); });
  document.addEventListener('wn:route', refreshMoodBtn);
  refreshMoodBtn();
}
