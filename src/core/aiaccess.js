// The AI works two ways: with the person's own Gemini key, or through the app owner's key kept on the server
// (supabase/functions/ai), which only answers signed-in users and limits each person per day.
import { S } from './state.js';
import { hasServer, server, signedIn, token } from './supa.js';

let off = false;   // set when the server has no AI function, so the app falls back to its basic mode
export const ownKey = () => (S.cfg.geminiKey || '').trim();
export const aiOn = () => !!ownKey() || (!off && hasServer() && signedIn());

/** One AI call through the server. Same shape as a direct call: returns the text, or throws an error with a plain message. */
export async function viaServer({ system, messages, tier, max, json }, limit = 14000) {
  if (!aiOn()) throw new Error('Add your free Gemini API key in Settings to use the AI features.');
  let at; try { at = await token(); } catch { throw new Error('Sign in again to use the AI.'); }
  const sv = server(), ac = new AbortController(), timer = setTimeout(() => ac.abort(), limit + 6000);
  let r;
  try { r = await fetch(sv.url + '/functions/v1/ai', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + at, apikey: sv.key }, body: JSON.stringify({ system, messages, tier, max, json }), signal: ac.signal }); }
  catch (e) { clearTimeout(timer); throw Object.assign(new Error(e.name === 'AbortError' ? 'The AI took too long to answer. Try again in a moment.' : 'Could not reach Gemini. Check your connection.'), { busy: true }); }
  clearTimeout(timer);
  let j = {}; try { j = await r.json(); } catch {}
  if (r.ok && j.text) return j.text;
  if (r.status === 404) { off = true; throw Object.assign(new Error('The AI is not set up on this server yet.'), { busy: true, note: '' }); }
  if (r.status === 429 && j.code === 'limit') throw Object.assign(new Error(j.error), { busy: true, note: j.error + ' This answer comes from the movie database instead. ' });
  if (r.status === 401) throw new Error(j.error || 'Sign in again to use the AI.');
  throw Object.assign(new Error(j.error || 'The AI could not answer that.'), { busy: r.status >= 500 || !!j.busy });
}
