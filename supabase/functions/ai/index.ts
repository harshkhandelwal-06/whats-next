// Supabase Edge Function "ai": lets signed-in users of the app use YOUR Gemini key without ever seeing it.
// Secrets (Edge Functions -> Secrets): GEMINI_API_KEY (required), AI_DAILY_LIMIT (optional, default 60 calls per person per day).
// Deploy: supabase functions deploy ai    (or paste this file in Dashboard -> Edge Functions -> Deploy a new function, name it "ai")
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

const MODELS = { smart: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'], fast: ['gemini-2.5-flash-lite', 'gemini-2.5-flash'] } as Record<string, string[]>;

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const GEMINI = Deno.env.get('GEMINI_API_KEY');
  if (!GEMINI) return reply(500, { error: 'The AI is not set up on this server yet.' });

  const url = Deno.env.get('SUPABASE_URL')!, service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return reply(401, { error: 'Sign in again to use the AI.' });

  let b: any; try { b = await req.json(); } catch { return reply(400, { error: 'Bad request.' }); }
  const messages = Array.isArray(b.messages) ? b.messages.slice(-30) : [];
  const system = String(b.system || '').slice(0, 24000);
  if (!messages.length || JSON.stringify(messages).length > 40000) return reply(400, { error: 'That request is too large.' });

  const limit = Number(Deno.env.get('AI_DAILY_LIMIT') || 60);
  const { data: used, error: he } = await admin.rpc('wn_ai_hit', { p_user: u.user.id });
  if (he) return reply(500, { error: 'The AI usage counter is not set up (run supabase/ai.sql).' });
  if (used > limit) return reply(429, { code: 'limit', error: `You have used today's ${limit} free AI requests. They come back tomorrow, or add your own Gemini key in Settings for unlimited use.` });

  const contents = messages.map((m: any) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '').slice(0, 20000) }] }));
  const gen = { maxOutputTokens: Math.min(Math.max(Number(b.max) || 1024, 64), 3000), temperature: 0.8, ...(b.json ? { responseMimeType: 'application/json' } : {}) };
  let busy = false;
  for (const model of MODELS[b.tier === 'fast' ? 'fast' : 'smart']) {
    for (const think of [{ thinkingBudget: 0 }, null]) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { ...gen, ...(think ? { thinkingConfig: think } : {}) } }),
      }).catch(() => null);
      if (!r) { busy = true; break; }
      if (r.ok) {
        const j = await r.json();
        const text = (j.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('').trim();
        if (text) return reply(200, { text, used, limit });
        if (j.promptFeedback?.blockReason) return reply(422, { error: 'The AI declined that request.' });
        break;
      }
      if ([429, 500, 502, 503, 504].includes(r.status)) { busy = true; break; }
      if (r.status === 400 && think) continue;          // this model does not take the thinking setting: retry without it
      break;
    }
  }
  return reply(503, { busy, error: busy ? 'The AI is busy right now (high demand). Try again in a minute.' : 'The AI could not answer that.' });
});
