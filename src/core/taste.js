// "Right now I am not in the mood for ..." — a short note in the person's own words that keeps shaping
// what the home screen recommends until they edit or clear it. It is saved with the profile (cfg.note).
import { GN, S } from './state.js';

const HEROES = ['batman', 'superman', 'spider-?man', 'spider-verse', 'x-men', 'wolverine', 'deadpool', 'iron man', 'captain america', 'captain marvel', 'the marvels', 'thor', 'hulk', 'she-hulk', 'black widow', 'black panther', 'ant-man', 'doctor strange', 'shang-chi', 'eternals', 'guardians of the galaxy', 'fantastic four', 'daredevil', 'the punisher', 'jessica jones', 'luke cage', 'iron fist', 'moon knight', 'ms\\.? marvel', 'wandavision', 'hawkeye', 'loki', 'falcon and the winter soldier', 'agatha all along', 'ironheart', 'werewolf by night', 'blade(?! runner)', 'venom', 'morbius', 'kraven', 'madame web', 'aquaman', 'shazam', 'the flash', 'wonder woman', 'green lantern', 'justice league', 'suicide squad', 'the suicide squad', 'peacemaker', 'black adam', 'blue beetle', 'batgirl', 'batwoman', 'supergirl', 'smallville', 'gotham', 'pennyworth', 'titans', 'doom patrol', 'watchmen', 'kick-ass', 'hancock', 'the incredibles', 'big hero 6', 'the boys', 'gen v', 'invincible', 'the umbrella academy', 'the tick', 'legion', 'jupiter.s legacy', 'my hero academia', 'one-punch man', 'one punch man', 'sky high', 'chronicle', 'megamind', 'unbreakable', 'arrow', 'the gifted', 'agents of s\\.h\\.i\\.e\\.l\\.d\\.', 'the joker', 'joker', 'catwoman', 'dark phoenix', 'new mutants', 'logan(?! lucky)', 'x-?men', 'avengers', 'ultraman', 'kamen rider', 'power rangers'].join('|');

/* say = how a person might mention it, re = how it shows up in a title or blurb, g = TMDB genre ids it stands for. */
const TOPICS = [
  { id: 'hero', name: 'superheroes', say: /super\s?-?hero|marvel|\bdc\b|avengers|comic\s?-?book|batman|superman|spider\s?-?man|x-men|capes?\b/, re: new RegExp('super\\s?-?hero|marvel|avengers|justice league|comic[- ]book|super\\s?-?(powers?|human|villain)|mutants?\\b|\\bdc (comics|universe)|vigilante|caped|masked (crime|hero|avenger)', 'i'), tre: new RegExp('^(the )?(' + HEROES + ')\\b', 'i'),
    kw: /^(superhero|superheroes|dc comics|marvel comics|marvel cinematic universe|dc extended universe|superhero team|supervillain|super power|superhuman|female superhero)/, q: ['superhero', 'dc comics', 'marvel cinematic universe', 'supervillain', 'super power'], cg: [28, 12, 14, 878, 10759, 10765, 16, 18, 35, 80], g: [] },
  { id: 'horror', name: 'horror', say: /horror|scary|creepy|spooky|slasher|jump ?scares?/, re: /\bslasher|haunted|possess(ed|ion)|demonic|serial killer/i, g: [27] },
  { id: 'romance', name: 'romance', say: /romance|romantic|rom-?com|love stor|mushy|cheesy love/, re: /\bromance|falls? in love|love story/i, g: [10749] },
  { id: 'war', name: 'war', say: /\bwars?\b|military|battlefield|soldiers?/, re: /\bworld war|battlefield|soldiers?\b/i, g: [10752] },
  { id: 'anime', name: 'anime', say: /anime/, fn: it => it.lang === 'ja' && (it.genres || []).includes(16), g: [] },
  { id: 'animation', name: 'animation', say: /animat|cartoon|pixar|kids? stuff/, re: /$^/, g: [16] },
  { id: 'comedy', name: 'comedy', say: /comed|funny|sitcom|slapstick/, re: /$^/, g: [35] },
  { id: 'action', name: 'action', say: /\baction\b|explosion|shoot-?outs?|fight scenes?/, re: /$^/, g: [28, 10759] },
  { id: 'scifi', name: 'sci-fi', say: /sci-?fi|science fiction|\baliens?\b|\bspace\b|futuristic/, re: /\baliens?\b|outer space|spaceship|dystopi/i, g: [878, 10765] },
  { id: 'fantasy', name: 'fantasy', say: /fantasy|wizards?|\bdragons?\b|sword and sorcery/, re: /\bwizards?\b|\bdragons?\b|sorcer/i, g: [14] },
  { id: 'crime', name: 'crime', say: /\bcrime|gangsters?|mafia|heists?/, re: /\bgangsters?\b|\bmafia\b|\bheist\b|drug lord/i, g: [80] },
  { id: 'thriller', name: 'thrillers', say: /thriller|suspense|edge of (my|the) seat/, re: /$^/, g: [53] },
  { id: 'doc', name: 'documentaries', say: /documentar/, re: /$^/, g: [99] },
  { id: 'musical', name: 'musicals', say: /musicals?|singing|sing-?along/, re: /\bmusical\b/i, g: [10402] },
  { id: 'zombie', name: 'zombies', say: /zombie|undead|apocalypse|post-?apocalyptic/, re: /zombie|undead|apocalyp/i, g: [] },
  { id: 'sad', name: 'heavy, sad stories', say: /\bsad\b|depress|tragic|heavy|bleak|tearjerker|cry\b/, re: /tragic|grief|bleak|heartbreak|terminal(ly)? ill|loses? (his|her|their) (wife|husband|child|son|daughter)/i, g: [] },
  { id: 'reality', name: 'reality TV', say: /reality|talk shows?|game shows?/, re: /$^/, g: [10764, 10767] },
  { id: 'sports', name: 'sports', say: /sports?\b|football|cricket|boxing|basketball/, re: /\bsports?\b|football|cricket|boxing|basketball|wrestl/i, g: [] },
  { id: 'violence', name: 'violence and gore', say: /violen|gore|gory|brutal|bloody/, re: /brutal|gore|massacre|bloodbath|slasher/i, g: [27] },
  { id: 'kids', name: 'kids’ shows', say: /\bkids?\b|childish|children/, re: /$^/, g: [10762] },
  { id: 'drama', name: 'drama', say: /\bdrama/, re: /$^/, g: [18] },
  { id: 'mystery', name: 'mysteries', say: /mystery|mysteries|whodunn?it|detective|murder mystery/, re: /\bwhodunn?it|\bdetectives?\b/i, g: [9648] },
  { id: 'history', name: 'history and true stories', say: /histor(y|ical)|period (piece|drama)|true stor(y|ies)|biopics?/, re: /\bbiopic|true story|based on a true/i, g: [36] },
  { id: 'western', name: 'westerns', say: /westerns?|cowboys?/, re: /\bcowboy|\bwild west\b/i, g: [37] },
  { id: 'family', name: 'family films', say: /\bfamily\b|all ages/, re: /$^/, g: [10751] },
  { id: 'adventure', name: 'adventure', say: /adventure|treasure hunt|quests?\b/, re: /$^/, g: [12, 10759] },
  { id: 'light', name: 'light and easy', vibe: true, say: /\b(light|light-?hearted|feel-?good|fun|funny|uplifting|wholesome|cheerful|cosy|cozy|comfort(ing)?|relax(ing)?|chill|easy[- ]?going|easy watch|easy)\b/, re: /$^/, g: [35, 10751, 10749, 16], bad: [27, 53, 80, 10752] },
  { id: 'think', name: 'clever and thoughtful', vibe: true, say: /make me think|thought[- ]provoking|mind[- ]?bending|cerebral|clever|intelligent|twisty|plot twists?|smart/, re: /$^/, g: [9648, 878, 53, 18], bad: [10751, 10762] },
  { id: 'gripping', name: 'gripping and bingeable', vibe: true, say: /binge(-?able)?|addictive|gripping|hooked|edge of (my|the) seat|can'?t stop/, re: /$^/, g: [9648, 80, 53, 10765, 18], bad: [] },
  { id: 'slow', name: 'slow and gentle', vibe: true, say: /slow(-?burn)?|gentle|calm|quiet|soothing|mellow|peaceful/, re: /$^/, g: [18, 10749, 10751], bad: [28, 10759, 27] },
];

const ERA_OLD = /\b(not|no|nothing|never|avoid|skip|without|nor)\b[^,.;]*\b(old|older|ancient|dated|vintage|classics?)\b/;
const ERA_NEW = /\b(recent|modern|newer|latest|new releases?|only new|brand new)\b/;
const NEG = /\b(not in the mood|no more|not into|not a fan|don'?t want|do not want|don'?t like|do not like|dont want|dont like|avoid|skip|hate|sick of|tired of|bored of|fed up|without|never|nothing|no\b|not\b|less|nor)\b/;
const FILLER = 'old|older|ancient|dated|vintage|classics?|recent|modern|newer|latest|new|i am|i\'m|im|i do not|i don\'?t|dont|not in the mood for|not in the mood of|not in the mood|in the mood for|in the mood|want|wanna|love|like|prefer|crave|into|more|less|no more|avoid|skip|hate|sick of|tired of|bored of|fed up with|fed up|without|never|nothing|please|right now|today|tonight|anything|something|with|any|for|of|to|see|watch|watching|recommend|recommendations?|suggest|me|my|the|a|an|and|or|but|also|just|really|too|much|stuff|things?|type|types|kind|kinds|genre|genres|movies?|films?|shows?|series|tv|content|that|those|these|this|is|are|be|have|has|get|got|some|so|very|not|no|nor|only|ones?|endings?|ending|long|short|shorter|longer|quick|brief|hours?|hrs?|minutes?|mins?|under|below|than|over|about|around|least|most|good|great|best|bad|well|lot|lots|many|few|bit|little|can|cant|could|would|should|will|wont|need|feel|feeling|looking|find|give|show|pick|choose|tonight|weekend|night|day|evening|language|languages|subtitles?|subtitled|dubbed|foreign|non|style|vibe|vibes|mood|moods|time|times|one|two|three|from|into|onto|out|off|up|down|them|their|its|it|you|your|we|our|us|him|her|his|they|was|were|been|being|does|did|done|doing|what|when|where|which|who|how|why|if|then|than|because|while|still|even|ever|always|maybe|probably|actually|literally|totally|kinda|sorta|pretty|quite|rather|instead|though|although|yet|already|again|both|either|neither|each|every|all|none|other|another|else|such|same|different|own|way|ways|sure|okay|ok|yes|yeah|nah|hmm|hey|hi|thanks|thank|ready|enough|fine|nice|cool|awesome|amazing|boring|bored|tired|sleepy|sleep|lazy|busy|free|alone|together|friends?|family|stor(y|ies)|highly|rated|rating|ratings|top|acclaimed|masterpieces?|award|winning|reviewed|critically|quality|reading|read|date|partner|wife|husband|kids?|children|parents?|mom|dad|girlfriend|boyfriend'.replace(/'/g, "'");
const CUE = new RegExp('\\b(' + FILLER + ')\\b', 'g');
const POS = /\b(want|wanna|love|crave|prefer|into|more|in the mood for|feel like|only|need|looking for|give me|show me)\b/;

/* Languages a person might name, and what TMDB calls them. */
const LANGMAP = { english: 'en', hindi: 'hi', tamil: 'ta', telugu: 'te', malayalam: 'ml', kannada: 'kn', bengali: 'bn', bangla: 'bn', marathi: 'mr', punjabi: 'pa', korean: 'ko', japanese: 'ja', chinese: 'zh', mandarin: 'zh', cantonese: 'cn', spanish: 'es', french: 'fr', german: 'de', italian: 'it', portuguese: 'pt', turkish: 'tr', thai: 'th', russian: 'ru', arabic: 'ar', bollywood: 'hi', kollywood: 'ta', tollywood: 'te', kdrama: 'ko', 'k-drama': 'ko', 'k drama': 'ko', hollywood: 'en' };
const LNAME = { en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi', ko: 'Korean', ja: 'Japanese', zh: 'Chinese', cn: 'Cantonese', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', tr: 'Turkish', th: 'Thai', ru: 'Russian', ar: 'Arabic' };
const LK = Object.keys(LANGMAP).map(k => k.replace(/[-.]/g, '\\$&')).join('|');
const ONLY = new RegExp('\\b(?:only|just|strictly|exclusively|solely)\\s+(?:in\\s+)?(' + LK + ')\\b|\\b(' + LK + ')\\s+(?:language\\s+)?(?:only|exclusively)\\b', 'g');
const NOSUB = /\b(no|not|without|avoid|hate|skip|never|nothing|dont|don'?t|can'?t|cant)\b[^,.;]*\b(subtitles?|subtitled|non-?english|foreign|dubbed|reading)\b/;

let memo = { key: null, val: null };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const aiOf = (type, t) => { const a = S.cfg?.noteAI?.[type === 'tv' ? 'tv' : 'movie']; return a && a.text === t && a.r ? a : null; };

/** What a note means: topics to steer away from, topics to lean towards, languages, length, rating, era and any other words. */
export function parse(text, type) {
  const t = String(text || '').toLowerCase().trim();
  const ai = aiOf(type, t);
  const mk = t + '|' + type + '|' + (ai ? ai.ts : 0);
  if (memo.key === mk && memo.val) return memo.val;
  const avoid = new Map(), want = new Map(), words = new Set(), wantWords = new Set(), avoidLangs = new Set(), wantLangs = new Set();
  const stem = w => w.replace(/('s|’s)$/, '').replace(/ies$/, 'y').replace(/s$/, '');
  for (const sent of t.split(/[.;!\n]+/).map(s => s.trim()).filter(Boolean)) {
    let prev = 'pos', flip = false;
    sent.split(/(\bbut\b|\binstead\b|\brather\b|,|\band\b|\bor\b|&|\/)/).forEach(part => {
      if (/^(but|instead|rather)$/.test(part)) { flip = true; return; }
      if (/^(,|and|or|&|\/)$/.test(part)) return;
      // Each clause says "no" or "yes". A clause with no cue of its own follows the one before it, or flips it after "but".
      const vibeOnly = !NEG.test(part) && !POS.test(part) && TOPICS.some(tp => tp.vibe && tp.say.test(part)) && !TOPICS.some(tp => !tp.vibe && tp.say.test(part));
      const mode = NEG.test(part) ? 'neg' : POS.test(part) || vibeOnly ? 'pos' : flip ? (prev === 'neg' ? 'pos' : 'neg') : prev;
      prev = mode; flip = false;
      let rest = part;
      for (const tp of TOPICS) if (tp.say.test(part)) {
        if (tp.vibe) { if (mode === 'pos') want.set(tp.id, tp); }
        else (mode === 'neg' ? avoid : want).set(tp.id, tp);
        rest = rest.replace(new RegExp(tp.say.source, 'g'), ' ');
      }
      for (const m of part.matchAll(new RegExp('\\b(' + LK + ')\\b', 'g'))) { const c = LANGMAP[m[1]]; if (c) (mode === 'neg' ? avoidLangs : wantLangs).add(c); }
      rest = rest.replace(new RegExp('\\b(' + LK + ')\\b', 'g'), ' ');
      for (const w of rest.replace(CUE, ' ').split(/[^a-z0-9'’-]+/)) { const x = stem(w); if (x.length >= 4) (mode === 'neg' ? words : wantWords).add(x); }
    });
  }
  for (const id of avoid.keys()) want.delete(id);
  const yr = new Date().getFullYear(), rule = {};
  let minYear = 0, maxYear = 0;
  if (ERA_OLD.test(t)) minYear = 2000;
  else if (ERA_NEW.test(t) && !/\b(not|no|nothing|never)\b[^,.;]*\b(recent|modern|new|newer|latest)\b/.test(t)) minYear = yr - 12;
  if (!ERA_OLD.test(t) && /\b(only|just|want|love|prefer|more|into|crave|feel like)\b[^,.;]*\b(classics?|old school|oldies|retro|vintage|older)\b/.test(t)) maxYear = 1999;

  // language: "only English" is strict, "no Hindi" removes one, "more Tamil" leans
  let langOnly = ''; for (const m of t.matchAll(ONLY)) langOnly = LANGMAP[m[1] || m[2]] || langOnly;
  if (!langOnly && NOSUB.test(t)) langOnly = 'en';
  if (langOnly) { wantLangs.delete(langOnly); avoidLangs.delete(langOnly); }

  // length
  let maxRt = 0, minRt = 0;
  const num = /(?:under|below|less than|within|max(?:imum)?|shorter than|no more than|at most|up to)\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/.exec(t);
  const negShort = /\b(not|no|nothing|never|avoid|without)\b[^,.;]*\b(?:too |very |overly )?(short|brief|quick)\b/.test(t);
  const negLong = /\b(not|no|nothing|never|avoid|without)\b[^,.;]*\b(?:too |very |overly )?(long|lengthy|epic|drawn[- ]out)\b/.test(t);
  if (num) maxRt = Math.round(+num[1] * (/^h/.test(num[2]) ? 60 : 1));
  else if (negLong) maxRt = 115;
  else if (negShort) minRt = 90;
  else if (/\b(short|shorter|quick watch|brief|bite-?sized|under two hours)\b/.test(t)) maxRt = 105;
  else if (/\b(long|lengthy|epic|marathon|sprawling)\b/.test(t)) minRt = 135;

  // quality
  let minRating = 0;
  if (/\b(highly rated|top[- ]rated|best|acclaimed|masterpieces?|only good|good ones|great ones|quality|well[- ]reviewed|award[- ]winning|critically)\b/.test(t) && !/\b(not|no|nothing|never)\b[^,.;]*\b(best|acclaimed|good|great|quality|rated)\b/.test(t)) minRating = 7;

  const val = { avoid: [...avoid.values()], want: [...want.values()], words: [...words].slice(0, 8), wantWords: [...wantWords].slice(0, 8), minYear, maxYear, langOnly, avoidLangs: [...avoidLangs], wantLangs: [...wantLangs], maxRt, minRt, minRating };

  // What the AI made of the same words, when a Gemini key is set: it adds to, never replaces, the rules above.
  const r = ai?.r;
  if (r && typeof r === 'object') {
    const arr = v => Array.isArray(v) ? v : [];
    for (const id of arr(r.avoid)) { const tp = TOPICS.find(x => x.id === id && !x.vibe); if (tp && !val.avoid.includes(tp)) val.avoid.push(tp); }
    for (const id of arr(r.want)) { const tp = TOPICS.find(x => x.id === id); if (tp && !val.want.includes(tp) && !val.avoid.includes(tp)) val.want.push(tp); }
    for (const g of arr(r.avoid_genres).map(Number).filter(Boolean)) if (!val.avoid.some(x => (x.g || []).includes(g))) val.avoid.push({ id: 'g' + g, name: GN[g] || 'that genre', g: [g], re: /$^/ });
    for (const g of arr(r.want_genres).map(Number).filter(Boolean)) if (!val.want.some(x => (x.g || []).includes(g))) val.want.push({ id: 'g' + g, name: GN[g] || 'that genre', g: [g], re: /$^/ });
    for (const w of arr(r.avoid_words).map(x => stem(String(x).toLowerCase().trim())).filter(x => x.length >= 3)) if (!val.words.includes(w)) val.words.push(w);
    for (const w of arr(r.want_words).map(x => stem(String(x).toLowerCase().trim())).filter(x => x.length >= 3)) if (!val.wantWords.includes(w)) val.wantWords.push(w);
    val.words = val.words.slice(0, 10); val.wantWords = val.wantWords.slice(0, 10);
    const code = c => /^[a-z]{2}$/.test(c) ? c : '';
    if (!val.langOnly && code(r.only_language)) val.langOnly = r.only_language;
    for (const c of arr(r.avoid_languages).map(code).filter(Boolean)) if (!val.avoidLangs.includes(c) && c !== val.langOnly) val.avoidLangs.push(c);
    for (const c of arr(r.want_languages).map(code).filter(Boolean)) if (!val.wantLangs.includes(c) && c !== val.langOnly) val.wantLangs.push(c);
    const n = (v, a, b) => Number.isFinite(+v) && +v >= a && +v <= b ? Math.round(+v) : 0;
    val.minYear = val.minYear || n(r.min_year, 1900, yr); val.maxYear = val.maxYear || n(r.max_year, 1900, yr);
    val.maxRt = val.maxRt || n(r.max_runtime, 30, 400); val.minRt = val.minRt || n(r.min_runtime, 30, 400);
    if (!val.minRating) { const q = Number(r.min_rating); if (q >= 4 && q <= 9) val.minRating = q; }
  }
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  val.re = val.words.length ? new RegExp('\\b(' + val.words.map(esc).join('|') + ')', 'i') : null;
  val.wre = val.words.length ? new RegExp('\\b(' + val.words.map(esc).join('|') + ')', 'i') : null;
  val.wantRe = val.wantWords.length ? new RegExp('\\b(' + val.wantWords.map(esc).join('|') + ')', 'i') : null;
  memo = { key: mk, val };
  return val;
}

const ty = t => t === 'tv' ? 'tv' : 'movie';
/** Movies and TV shows each keep their own note: what you want from a film tonight is not what you want from a series. */
export const note = (type = S.cfg?.type) => String(S.cfg?.notes?.[ty(type)] || '').trim();
export const setNote = (v, type = S.cfg.type) => { const n = S.cfg.notes = S.cfg.notes || { movie: '', tv: '', movieTs: 0, tvTs: 0 }; n[ty(type)] = String(v || '').trim().slice(0, 400); n[ty(type) + 'Ts'] = Date.now(); };
const cur = type => parse(note(type), ty(type));
const hm = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + ' min';

/** Short, readable list of what the note was understood to mean. */
export function summary(text = note(), type) {
  const p = parse(text, type ? ty(type) : undefined);
  const rules = [];
  if (p.langOnly) rules.push((LNAME[p.langOnly] || p.langOnly) + ' only');
  for (const c of p.avoidLangs) rules.push('no ' + (LNAME[c] || c));
  if (p.maxRt) rules.push('under ' + hm(p.maxRt)); if (p.minRt) rules.push('over ' + hm(p.minRt));
  if (p.minRating) rules.push('rated ' + p.minRating + '+');
  if (p.maxYear) rules.push('classics, before ' + (p.maxYear + 1));
  return { skip: [...p.avoid.map(x => x.name), ...p.words, ...(p.minYear ? ['titles before ' + p.minYear] : [])], lean: [...p.want.map(x => x.name), ...p.wantLangs.map(c => LNAME[c] || c), ...p.wantWords], rules };
}

/** Keyword names TMDB lists for a title, kept by "type:id" once they have been fetched. */
export const KW = new Map();
const kws = it => KW.get(it.type + ':' + it.id);
const hits = (tp, it) => (tp.kw && (kws(it) || []).some(n => tp.kw.test(n))) || (tp.g || []).some(g => (it.genres || []).includes(g)) || (tp.fn ? tp.fn(it) : false) || (tp.re ? tp.re.test((it.title || '') + ' ' + (it.overview || '')) : false) || (tp.tre ? tp.tre.test(it.title || '') : false);

/** True when a title is something the person said they are not in the mood for (in the note for its own type). */
export function blocked(it) {
  if (!it || it.type === 'person' || !note(it.type)) return false;
  const p = cur(it.type), y = +it.year;
  if (p.minYear && y && y < p.minYear) return true;
  if (p.maxYear && y && y > p.maxYear) return true;
  if (it.lang) { if (p.langOnly && it.lang !== p.langOnly) return true; if (p.avoidLangs.includes(it.lang)) return true; }
  if (p.minRating && it.rating && (it.votes == null || it.votes >= 50) && it.rating < p.minRating) return true;
  return p.avoid.some(tp => hits(tp, it)) || !!(p.re && p.re.test((it.title || '') + ' ' + (it.overview || ''))) || !!(p.wre && (kws(it) || []).some(n => p.wre.test(n)));
}

/** A small score bonus for what the person said they do want, and a small penalty for the mood's opposite. */
export function lean(it) {
  if (!it || !note(it.type)) return 0;
  const p = cur(it.type); let s = p.want.reduce((a, tp) => a + (hits(tp, it) ? .7 : 0), 0);
  for (const tp of p.want) if (tp.bad && tp.bad.some(g => (it.genres || []).includes(g))) s -= .5;
  if (p.wantLangs.includes(it.lang)) s += .8;
  if (p.wantRe && p.wantRe.test((it.title || '') + ' ' + (it.overview || ''))) s += .6;
  return s;
}

/** One line for the AI, so its picks respect the note too. */
export const noteBrief = type => note(type) ? `\nTHE VIEWER SAYS RIGHT NOW (follow strictly, in their words): "${note(type)}"` : '';

/** What to ask TMDB to leave out of or require in a Discover list. */
export function discoverRules(type) {
  if (!note(type)) return { q: [], minYear: 0 };
  const p = cur(type), movie = ty(type) === 'movie';
  return { q: [...p.avoid.flatMap(tp => tp.q || []), ...p.words], minYear: p.minYear, maxYear: p.maxYear, lang: p.langOnly, minRating: p.minRating, maxRt: movie ? p.maxRt : 0, minRt: movie ? p.minRt : 0 };
}
/** True when a title's keywords still need fetching to tell whether it is something the person skips. */
export function needsKeywords(it) {
  if (!it || !note(it.type) || KW.has(it.type + ':' + it.id)) return false;
  const p = cur(it.type);
  return !!p.words.length || p.avoid.some(tp => tp.kw && (!tp.cg || (it.genres || []).some(g => tp.cg.includes(g))));
}

/** For the AI reader (interpret.js): which topic ids it may name. */
export const TOPIC_IDS = TOPICS.filter(x => !x.vibe).map(x => x.id);
export const VIBE_IDS = TOPICS.filter(x => x.vibe).map(x => x.id);
