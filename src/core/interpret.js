// Reads a mood note the way a person would, so every word counts ("no vampires", "only English", "under two hours").
// It needs the optional Gemini key. Without one, the built-in reader in taste.js still handles the common cases.
import { aiOn } from './aiaccess.js';
import { ai, jparse } from './ai.js';
import { TOPIC_IDS, VIBE_IDS, note } from './taste.js';
import { S } from './state.js';

const SYS = `You turn a viewer's note about what they want to watch into JSON rules. Read EVERY phrase and be generous: if they mention a theme, setting, subject or kind of story they dislike, put it in avoid_words as a short TMDB-style keyword (one or two words, singular, e.g. "vampire", "time travel", "gore", "courtroom"). If they want something, use want_words the same way.
Return only JSON with these keys (omit any that do not apply):
{"avoid": [topic ids to avoid], "want": [topic or vibe ids to lean towards], "avoid_genres": [TMDB genre numbers], "want_genres": [TMDB genre numbers], "avoid_words": [], "want_words": [], "only_language": "two-letter code, only when they ask for just one language", "avoid_languages": ["codes"], "want_languages": ["codes"], "min_year": number, "max_year": number, "max_runtime": minutes, "min_runtime": minutes, "min_rating": number from 4 to 9}
Topic ids: ${TOPIC_IDS.join(', ')}. Vibe ids (for "want" only): ${VIBE_IDS.join(', ')}.
Language codes follow TMDB (en, hi, ta, te, ml, kn, bn, mr, pa, ko, ja, zh, es, fr, de, it, pt, tr, th, ru, ar). "Not too old" means min_year 2000. "Nothing too long" means max_runtime 115. Only include what the note actually says.`;

/** Ask the AI what a note means and keep the answer with the profile. Returns true when something was learned. */
export async function interpret(text, type) {
  const t = String(text || '').trim().toLowerCase(), ty = type === 'tv' ? 'tv' : 'movie';
  if (!t || !aiOn()) return false;
  try {
    const raw = await ai(SYS, [{ role: 'user', content: `Note for ${ty === 'tv' ? 'TV shows' : 'movies'}: ${text}` }], { tier: 'fast', max: 600, json: true, limit: 9000 });
    const r = jparse(raw); if (!r || typeof r !== 'object') return false;
    if (note(ty).toLowerCase() !== t) return false;   // the note changed while the AI was thinking
    (S.cfg.noteAI = S.cfg.noteAI || {})[ty] = { text: t, r, ts: Date.now() };
    return true;
  } catch { return false; }
}
