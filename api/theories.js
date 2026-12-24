'use strict';

/*
 * Visitors' theories and backings for The Map of the Unknown.
 * One Vercel Node function, no dependencies, Upstash Redis over its REST pipeline.
 *
 * GET  /api/theories?q=<id>             idea counts, the 50 most backed theories, total
 * GET  /api/theories?q=<id>&sort=new    the 50 newest theories for that question
 * GET  /api/theories?popular=1          the most backed theories on the whole map, totals
 * POST /api/theories  {action, ...}     post, back, unback, report
 *                                       list, hide, restore, delete (need ADMIN_KEY)
 *
 * What is stored (every key starts with "motu:"):
 *   t:<id>        one theory as JSON {q, text, name, at}
 *   b:<question>  visible theories, scored by backings then age (see BACKING)
 *   n:<question>  visible theories, scored by time
 *   i:<question>  hash of idea id -> number of backings
 *   pop           every visible theory on the map, scored like b:
 *   new           every theory not deleted, hidden ones too, scored by time
 *   hidden        hidden theories, keeping the score they had
 *   rep           report counts. KEPT or a little above it: the owner decided to keep it
 *   total         number of backings on the whole map
 *   v:, a:        who backed or reported what: keyed hashes of a browser token or address
 *   r:, d:        rate limits and repeated texts, also hashes
 * Everything derived from an address expires. No address or token is stored, logged or returned.
 */

const crypto = require('crypto');
const net = require('net');

const DAY = 86400;
const MAX_BODY = 8 * 1024;
const TEXT_MIN = 20;
const TEXT_MAX = 600;
const NAME_MAX = 40;
const MIN_WAIT_MS = 4000;
const PAGE = 50;
const POPULAR = 20;
const REPORTS_TO_HIDE = 3;
const ADDRESS_TTL = 30 * DAY;
const TOKEN_TTL = 365 * DAY;
const REPEAT_TTL = 30 * DAY;
const KEPT = -1000000;
const REDIS_TIMEOUT_MS = 4000;
const MEMO_MS = 15000;

// One number sorts by backings first and then by newest: backings * BACKING + seconds since 1970.
// Exact in a double up to 900,000 backings.
const BACKING = 1e10;

// [allowed, seconds]. All are per address except postEveryone.
const LIMITS = {
  postHour: [4, 3600],
  postDay: [10, DAY],
  postEveryone: [300, 3600],
  back: [60, 600],
  report: [10, 3600],
  admin: [10, 900],
};

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const THEORY_ID = /^[0-9a-z]{18}$/;
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

/* ---------- questions the map knows ---------- */

// {"dark-matter": ["axions", "wimps"], ...}: each question id with the ids of its scientific ideas.
const QUESTIONS = loadQuestions();

function loadQuestions() {
  const known = new Map();
  let raw = null;
  try {
    raw = require('../data/ids.json');
  } catch (e) {
    console.error('theories: data/ids.json is missing, so every question is refused');
    return known;
  }
  if (Array.isArray(raw)) {
    console.error('theories: data/ids.json lists no ideas, so ideas cannot be backed');
    raw.forEach((id) => { if (typeof id === 'string' && ID.test(id)) known.set(id, new Set()); });
  } else if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach((id) => {
      const ideas = Array.isArray(raw[id]) ? raw[id].filter((x) => typeof x === 'string' && ID.test(x)) : [];
      if (ID.test(id)) known.set(id, new Set(ideas));
    });
  }
  return known;
}

/* ---------- refusals ---------- */

class Refusal extends Error {
  constructor(status, code, message, extra) {
    super(code);
    this.status = status;
    this.body = Object.assign({ error: code, message }, extra);
  }
}

const badRequest = () => new Refusal(400, 'bad_request', 'That request did not make sense.');

/* ---------- Redis ---------- */

class StorageError extends Error {}

function credentials() {
  const e = process.env;
  const pairs = [
    [e.KV_REST_API_URL, e.KV_REST_API_TOKEN],
    [e.UPSTASH_REDIS_REST_URL, e.UPSTASH_REDIS_REST_TOKEN],
  ];
  const pair = pairs.find((p) => p[0] && p[1]);
  return pair ? { url: pair[0].trim().replace(/\/+$/, ''), token: pair[1].trim() } : null;
}

// Sends several commands in one request and returns their results in order.
// The error it throws never carries the address, the token, a key or a visitor's text.
async function redis(db, commands) {
  let answers;
  try {
    const response = await fetch(db.url + '/pipeline', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + db.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands.map((c) => c.map(String))),
      redirect: 'error',
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.arrayBuffer().catch(() => {});
      throw new StorageError('http ' + response.status);
    }
    answers = await response.json();
  } catch (e) {
    if (e instanceof StorageError) throw e;
    throw new StorageError(e && e.name === 'TimeoutError' ? 'timeout' : 'no answer');
  }
  if (!Array.isArray(answers) || answers.length !== commands.length) throw new StorageError('odd answer');
  return answers.map((a, i) => {
    if (!a || typeof a !== 'object' || a.error || !('result' in a)) {
      const why = a && /limit exceeded|quota/i.test(String(a.error)) ? 'over its limit' : 'refused';
      throw new StorageError(commands[i][0] + ' ' + why);
    }
    return a.result;
  });
}

/* ---------- hashes ---------- */

// Keyed with a secret derived from the database token, so the owner has nothing extra to set and a copy of
// the data alone cannot be matched to addresses. Each purpose and item gives a different hash of one visitor.
function digest(db, ...parts) {
  const salt = crypto.createHmac('sha256', db.token).update('motu theories salt 1').digest();
  return crypto.createHmac('sha256', salt).update(JSON.stringify(parts)).digest('base64url').slice(0, 24);
}

// Vercel sets these headers itself and discards whatever a visitor sent under the same names.
function addressOf(req) {
  const h = req.headers;
  const given = h['x-vercel-forwarded-for'] || h['x-real-ip'] || h['x-forwarded-for'] ||
    (req.socket && req.socket.remoteAddress) || '';
  const address = String(given).split(',')[0].trim().replace(/%.*$/, '').toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address);
  if (mapped) return mapped[1];
  if (net.isIPv4(address)) return address;
  if (net.isIPv6(address)) return networkOf(address);
  return 'unknown';
}

// Home connections are given an IPv6 /64 and often a whole /56, so the first 56 bits stand for one visitor.
function networkOf(address) {
  const [head, tail] = address.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const size = right.length && right[right.length - 1].includes('.') ? right.length + 1 : right.length;
  while (address.includes('::') && left.length + size < 8) left.push('0');
  const groups = left.concat(right).slice(0, 4).map((g) => parseInt(g, 16));
  groups[3] &= 0xff00;
  return groups.map((g) => g.toString(16)).join(':') + '::/56';
}

/* ---------- rate limits ---------- */

// Remembers refusals on this instance, so a flood stops costing Redis commands.
const refusedUntil = new Map();

function tooMany(until) {
  const seconds = Math.max(1, Math.ceil((until - Date.now()) / 1000));
  const minutes = Math.ceil(seconds / 60);
  const wait = minutes < 2 ? 'a minute' : minutes < 90 ? minutes + ' minutes' : Math.ceil(minutes / 60) + ' hours';
  return new Refusal(429, 'too_many', 'That is a lot in a short time from your connection. Try again in about ' + wait + '.',
    { retryAfter: seconds });
}

const busy = () => new Refusal(429, 'busy', 'A lot of theories are arriving at once, so posting has paused. Try again in an hour.');

async function limit(db, names, address) {
  const now = Date.now();
  const checks = names.map((name) => {
    const [allowed, seconds] = LIMITS[name];
    const slot = Math.floor(now / 1000 / seconds);
    const who = name === 'postEveryone' ? 'everyone' : address;
    return { allowed, seconds, name, until: (slot + 1) * seconds * 1000, key: 'motu:r:' + digest(db, 'limit', name, slot, who) };
  });
  for (const c of checks) if (refusedUntil.has(c.key)) throw c.name === 'postEveryone' ? busy() : tooMany(c.until);

  const commands = [];
  for (const c of checks) commands.push(['SET', c.key, '0', 'EX', c.seconds, 'NX'], ['INCR', c.key]);
  const answers = await redis(db, commands);
  for (let i = 0; i < checks.length; i++) {
    const c = checks[i];
    if (Number(answers[i * 2 + 1]) <= c.allowed) continue;
    for (const [key, until] of refusedUntil) if (until <= now) refusedUntil.delete(key);
    if (refusedUntil.size < 5000) refusedUntil.set(c.key, c.until);
    throw c.name === 'postEveryone' ? busy() : tooMany(c.until);
  }
  return checks;
}

/* ---------- cleaning and the spam filter ---------- */

// Bidirectional overrides, zero-width characters, blank fillers and tag characters: all can hide or disguise text.
const INVISIBLE = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFB\u{E0000}-\u{E0FFF}]/gu;

function clean(value, oneLine) {
  let s = value
    .replace(/\r\n?|[\u0085\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/(?!\n)[\p{Cc}\p{Cs}\p{Co}]/gu, '')
    .replace(INVISIBLE, '')
    .replace(/[\u200C\u200D]{2,}/g, '\u200D')
    .normalize('NFC')
    .replace(/(\p{M}{4})\p{M}+/gu, '$1');
  if (oneLine) s = s.replace(/\n/g, ' ');
  s = s.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return (s.match(/\n/g) || []).length > 12 ? s.replace(/\n+/g, ' ') : s;
}

// Endings that are also everyday words (top, live, me, to) are left out, because people forget spaces.
const TLD = 'com|net|org|info|biz|io|co|ru|cn|xyz|tk|ly|gg|gl|uk|eu|de|ai|tv|dev|app';
const LINKS = [
  /:\/\//,
  /\bwww\s*\./i,
  /\b(?:https?|mailto):/i,
  /<\s*\/?\s*a\b|\bhref\s*=|\[\/?url\b|\]\(/i,
  /[^\s@]@[^\s@]+\.[a-z]{2,}/i,
  // A lower-case ending only, so a missing space between two sentences ("matter.Me too") is not taken for a link.
  new RegExp('[\\p{L}\\p{N}-]{2,}\\.(?:' + TLD + '|' + TLD.toUpperCase() + ')(?![\\p{L}\\p{N}])', 'u'),
  /[\p{L}\p{N}-]\.[a-z]{2,}\/\S/iu,
  /\b\w+\s*(?:\(dot\)|\[dot\]|\sdot\s)\s*(?:com|net|org|io|co|ru|xyz)\b/i,
];

const hasLink = (s) => {
  const plain = s.normalize('NFKC').replace(/[\u200C\u200D]/g, '');
  return LINKS.some((pattern) => pattern.test(plain));
};

// Short on purpose. Reports and the owner deal with the rest. Matched against lower-case text with accents
// removed and the usual digit-for-letter swaps undone.
const UNWELCOME = [
  /\b(?:viagra|cialis|onlyfans|whatsapp|porn\w*|forex|payday loans?|online casino|casino bonus|crypto giveaway)\b/,
  /\b(?:click here|buy now|buy followers|free money|dm me|earn \$?\d+)\b/,
  /\b(?:\w*fuck\w*|cunts?|cock ?suckers?|kill yourself|kys)\b/,
  /\b(?:nigg(?:er|a)s?|faggots?|kikes?|trann(?:y|ies)|gas the \w+|heil hitler)\b/,
];

const SWAPS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

function looksLikeSpam(s) {
  const plain = s.normalize('NFKD').replace(/[\p{M}\u200C\u200D]/gu, '').toLowerCase();
  const unswapped = plain.replace(/[013457@$!](?=\p{L})|(?<=\p{L})[013457@$!](?=\p{L})/gu, (c) => SWAPS[c]);
  if (UNWELCOME.some((p) => p.test(plain) || p.test(unswapped))) return true;
  if (/([^\d\s.])\1{9,}/u.test(plain)) return true;
  const words = plain.match(/[\p{L}\p{N}]+/gu) || [];
  return words.length >= 10 && new Set(words).size / words.length < 0.3;
}

const lengthOf = (s) => Array.from(s).length;

function readTheory(body) {
  if (typeof body.text !== 'string') throw badRequest();
  if (body.name != null && typeof body.name !== 'string') throw badRequest();
  // The form hides a "website" box that only a program would fill in.
  if (body.website != null && body.website !== '') {
    throw new Refusal(400, 'automated', 'That looked automated, so it was not posted.');
  }
  if (typeof body.waited !== 'number' || !(body.waited >= MIN_WAIT_MS)) {
    throw new Refusal(400, 'too_fast', 'That was sent very quickly after the page opened. Wait a few seconds and send it again.');
  }
  const text = clean(body.text, false);
  const name = clean(body.name || '', true);
  const length = lengthOf(text);
  if (length < TEXT_MIN || (text.match(/[\p{L}\p{N}]/gu) || []).length < TEXT_MIN / 2) {
    throw new Refusal(400, 'too_short', 'Write a little more. A theory needs at least ' + TEXT_MIN + ' characters.');
  }
  if (length > TEXT_MAX) {
    throw new Refusal(400, 'too_long', 'That is ' + (length - TEXT_MAX) + ' characters too long. The most is ' + TEXT_MAX + '.');
  }
  if (lengthOf(name) > NAME_MAX) {
    throw new Refusal(400, 'name_too_long', 'That name is too long. The most is ' + NAME_MAX + ' characters.');
  }
  if (hasLink(text) || hasLink(name)) {
    throw new Refusal(400, 'link', 'Links and email addresses are not allowed. Take them out and send it again.');
  }
  if (looksLikeSpam(text) || looksLikeSpam(name)) {
    throw new Refusal(400, 'spam', 'The spam filter stopped this. If it is a real theory, try putting it another way.');
  }
  return { text, name };
}

/* ---------- reading ---------- */

const memberOf = (q, id) => q + '/' + id;
const backsIn = (score) => Math.max(0, Math.floor(Number(score) / BACKING));

function pairs(flat) {
  const out = [];
  for (let i = 0; Array.isArray(flat) && i + 1 < flat.length; i += 2) out.push([String(flat[i]), flat[i + 1]]);
  return out;
}

function parseTheory(raw) {
  if (raw == null) return null;
  try {
    const t = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return t && typeof t.text === 'string' ? t : null;
  } catch (e) {
    return null;
  }
}

const publicTheory = (id, t, backs) => ({ id, text: t.text, name: t.name || '', at: t.at, backs });

async function readQuestion(db, q) {
  const [ranked, counts] = await redis(db, [
    ['ZREVRANGE', 'motu:b:' + q, 0, PAGE - 1, 'WITHSCORES'],
    ['HGETALL', 'motu:i:' + q],
  ]);
  const ideas = {};
  for (const [id, n] of pairs(counts)) if (QUESTIONS.get(q).has(id) && Number(n) > 0) ideas[id] = Number(n);
  const rows = pairs(ranked);
  let total = rows.length;
  let theories = [];
  if (rows.length) {
    const commands = [['MGET', ...rows.map((r) => 'motu:t:' + r[0])]];
    if (rows.length === PAGE) commands.push(['ZCARD', 'motu:b:' + q]);
    const [texts, card] = await redis(db, commands);
    theories = rows.map(([id, score], i) => {
      const t = parseTheory(texts[i]);
      return t && publicTheory(id, t, backsIn(score));
    }).filter(Boolean);
    if (card != null) total = Number(card);
  }
  return { q, ideas, theories, total };
}

async function readNewest(db, q) {
  const [ids, card] = await redis(db, [
    ['ZREVRANGE', 'motu:n:' + q, 0, PAGE - 1],
    ['ZCARD', 'motu:n:' + q],
  ]);
  if (!ids.length) return { q, theories: [], total: 0 };
  const [texts, scores] = await redis(db, [
    ['MGET', ...ids.map((id) => 'motu:t:' + id)],
    ['ZMSCORE', 'motu:b:' + q, ...ids],
  ]);
  const theories = ids.map((id, i) => {
    const t = parseTheory(texts[i]);
    return t && scores[i] != null ? publicTheory(id, t, backsIn(scores[i])) : null;
  }).filter(Boolean);
  return { q, theories, total: Number(card) };
}

async function readPopular(db) {
  const [ranked, card, backings] = await redis(db, [
    ['ZREVRANGE', 'motu:pop', 0, POPULAR - 1, 'WITHSCORES'],
    ['ZCARD', 'motu:pop'],
    ['GET', 'motu:total'],
  ]);
  const rows = pairs(ranked).map(([member, score]) => [...member.split('/'), score]);
  const theories = [];
  if (rows.length) {
    const [texts] = await redis(db, [['MGET', ...rows.map((r) => 'motu:t:' + r[1])]]);
    rows.forEach(([q, id, score], i) => {
      const t = parseTheory(texts[i]);
      if (t && QUESTIONS.has(q)) theories.push(Object.assign({ q }, publicTheory(id, t, backsIn(score))));
    });
  }
  return { theories, totals: { theories: Number(card), backings: Math.max(0, Number(backings) || 0) } };
}

// A few seconds of memory behind Vercel's own cache, so several regions asking at once cost one read.
const memo = new Map();

function forget(q) {
  memo.delete('q ' + q);
  memo.delete('new ' + q);
  memo.delete('popular');
}

async function get(db, url) {
  const search = url.includes('?') ? url.slice(url.indexOf('?')) : '';
  // Only these exact spellings are answered. Anything looser would let a made-up parameter get past the cache.
  const match = /^\?q=([a-z0-9][a-z0-9-]{0,63})(&sort=new)?$/.exec(search);
  if (!match && search !== '?popular=1') throw badRequest();
  if (match && !QUESTIONS.has(match[1])) throw new Refusal(404, 'unknown_question', 'The map has no mystery by that name.');

  const key = !match ? 'popular' : (match[2] ? 'new ' : 'q ') + match[1];
  const held = memo.get(key);
  if (held && Date.now() - held.at < MEMO_MS) return held.answer;
  const answer = !match ? readPopular(db) : match[2] ? readNewest(db, match[1]) : readQuestion(db, match[1]);
  const entry = { at: Date.now(), answer };
  memo.set(key, entry);
  answer.catch(() => { if (memo.get(key) === entry) memo.delete(key); });
  return answer;
}

/* ---------- visitors' actions ---------- */

function readQuestionId(body) {
  if (typeof body.q !== 'string' || !ID.test(body.q)) throw badRequest();
  if (!QUESTIONS.has(body.q)) throw new Refusal(404, 'unknown_question', 'The map has no mystery by that name.');
  return body.q;
}

function readToken(body) {
  if (typeof body.token !== 'string' || !TOKEN.test(body.token)) throw badRequest();
  return body.token;
}

function readTheoryId(body) {
  if (typeof body.theory !== 'string' || !THEORY_ID.test(body.theory)) throw badRequest();
  return body.theory;
}

function readItem(body, q) {
  if ((body.idea == null) === (body.theory == null)) throw badRequest();
  if (body.theory != null) return { kind: 'theory', id: readTheoryId(body) };
  if (typeof body.idea !== 'string' || !ID.test(body.idea)) throw badRequest();
  if (!QUESTIONS.get(q).has(body.idea)) throw new Refusal(404, 'unknown_idea', 'That idea is not on the list.');
  return { kind: 'idea', id: body.idea };
}

const gone = () => new Refusal(404, 'gone', 'That theory is no longer shown.');

function newTheoryId() {
  let tail = '';
  while (tail.length < 9) tail += crypto.randomInt(36).toString(36);
  return Date.now().toString(36).padStart(9, '0') + tail;
}

async function post(db, body, address) {
  const q = readQuestionId(body);
  const token = readToken(body);
  const { text, name } = readTheory(body);
  // Everyone's shared limit is counted second, so one address cannot use it up.
  await limit(db, ['postHour', 'postDay'], address);
  await limit(db, ['postEveryone'], address);

  const id = newTheoryId();
  const at = Date.now();
  const bare = text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const repeatKey = 'motu:d:' + digest(db, 'text', bare);
  const mark = id + ':' + digest(db, 'author', q, token);
  // Claimed for a minute first, so a failed write does not lock the visitor's words out for a month.
  const [claimed] = await redis(db, [['SET', repeatKey, mark, 'EX', 60, 'NX']]);
  if (claimed == null) return repeated(db, q, repeatKey, mark);

  const seconds = Math.floor(at / 1000);
  await redis(db, [
    ['SET', 'motu:t:' + id, JSON.stringify({ q, text, name, at })],
    ['ZADD', 'motu:b:' + q, seconds, id],
    ['ZADD', 'motu:n:' + q, at, id],
    ['ZADD', 'motu:pop', seconds, memberOf(q, id)],
    ['ZADD', 'motu:new', at, memberOf(q, id)],
    ['SET', repeatKey, mark, 'EX', REPEAT_TTL],
  ]);
  forget(q);
  return [201, { ok: true, theory: publicTheory(id, { text, name, at }, 0) }];
}

// The same words again. If this browser sent them and they are on the map, the first answer probably got lost
// on the way back, so give it again. Otherwise it is a copy.
async function repeated(db, q, repeatKey, mark) {
  const [first] = await redis(db, [['GET', repeatKey]]);
  const [id, author] = String(first || '').split(':');
  if (THEORY_ID.test(id) && author === mark.split(':')[1]) {
    const [raw, score] = await redis(db, [['GET', 'motu:t:' + id], ['ZSCORE', 'motu:b:' + q, id]]);
    const t = parseTheory(raw);
    if (t && score != null) return [200, { ok: true, theory: publicTheory(id, t, backsIn(score)) }];
  }
  throw new Refusal(409, 'repeat', 'Those exact words have already been posted.');
}

// One claim for the browser and one for the address. Both must be new, so clearing a browser's storage
// or changing networks is not enough on its own to count twice.
async function claim(db, purpose, q, item, token, address) {
  const what = [purpose, q, item.kind, item.id];
  const v = 'motu:v:' + digest(db, 'token', ...what, token);
  const a = 'motu:a:' + digest(db, 'address', ...what, address);
  const [byToken, byAddress] = await redis(db, [
    ['SET', v, a, 'EX', TOKEN_TTL, 'NX'],
    ['SET', a, '1', 'EX', ADDRESS_TTL, 'NX'],
  ]);
  const release = [];
  if (byToken != null) release.push(v);
  if (byAddress != null) release.push(a);
  if (byToken != null && byAddress != null) return { ok: true, release };
  if (release.length) await redis(db, [['DEL', ...release]]);
  return { ok: false, mine: byToken == null };
}

async function back(db, body, address) {
  const q = readQuestionId(body);
  const token = readToken(body);
  const item = readItem(body, q);
  await limit(db, ['back'], address);
  const claimed = await claim(db, 'back', q, item, token, address);
  if (!claimed.ok) {
    if (claimed.mine) return [200, { ok: true, backed: true, already: true }];
    throw new Refusal(409, 'address_backed', 'Someone on your connection has already backed this, and each connection counts once.');
  }
  const backs = await count(db, q, item, 1);
  if (backs == null) {
    await redis(db, [['DEL', ...claimed.release], ['DECR', 'motu:total']]);
    throw gone();
  }
  forget(q);
  return [200, { ok: true, backed: true, backs }];
}

// Adds or takes away one backing and returns the new number, or null if the theory is not on show.
async function count(db, q, item, by) {
  const total = [by > 0 ? 'INCR' : 'DECR', 'motu:total'];
  if (item.kind === 'idea') {
    const [n] = await redis(db, [['HINCRBY', 'motu:i:' + q, item.id, by], total]);
    return Math.max(0, Number(n));
  }
  const [score] = await redis(db, [
    ['ZADD', 'motu:b:' + q, 'XX', 'INCR', by * BACKING, item.id],
    ['ZADD', 'motu:pop', 'XX', 'INCR', by * BACKING, memberOf(q, item.id)],
    total,
  ]);
  return score == null ? null : backsIn(score);
}

async function unback(db, body, address) {
  const q = readQuestionId(body);
  const token = readToken(body);
  const item = readItem(body, q);
  await limit(db, ['back'], address);
  const [a] = await redis(db, [['GETDEL', 'motu:v:' + digest(db, 'token', 'back', q, item.kind, item.id, token)]]);
  if (a == null) return [200, { ok: true, backed: false, already: true }];
  if (/^motu:a:[\w-]{24}$/.test(a)) await redis(db, [['DEL', a]]);
  const backs = await count(db, q, item, -1);
  if (backs == null) {
    // Hidden meanwhile: keep its tally right in case the owner restores it.
    await redis(db, [['ZADD', 'motu:hidden', 'XX', 'INCR', -BACKING, memberOf(q, item.id)]]);
    return [200, { ok: true, backed: false }];
  }
  forget(q);
  return [200, { ok: true, backed: false, backs }];
}

async function report(db, body, address) {
  const q = readQuestionId(body);
  const token = readToken(body);
  const id = readTheoryId(body);
  await limit(db, ['report'], address);
  const [score] = await redis(db, [['ZSCORE', 'motu:b:' + q, id]]);
  if (score == null) throw gone();
  const claimed = await claim(db, 'report', q, { kind: 'theory', id }, token, address);
  if (!claimed.ok) return [200, { ok: true, already: true, hidden: false }];
  const member = memberOf(q, id);
  const [reports] = await redis(db, [['ZINCRBY', 'motu:rep', 1, member]]);
  const hidden = Number(reports) >= REPORTS_TO_HIDE;
  if (hidden) await takeDown(db, q, id, score);
  return [200, { ok: true, hidden }];
}

/* ---------- the owner's actions ---------- */

async function takeDown(db, q, id, score, extra) {
  const member = memberOf(q, id);
  await redis(db, [
    ['ZADD', 'motu:hidden', score, member],
    ['ZREM', 'motu:b:' + q, id],
    ['ZREM', 'motu:n:' + q, id],
    ['ZREM', 'motu:pop', member],
  ].concat(extra || []));
  forget(q);
}

const compareKey = crypto.randomBytes(32);

// Both sides are hashed to the same length first, so the time taken says nothing about the key.
function sameSecret(a, b) {
  const mac = (s) => crypto.createHmac('sha256', compareKey).update(s).digest();
  return crypto.timingSafeEqual(mac(a), mac(b));
}

function adminKey() {
  const key = (process.env.ADMIN_KEY || '').trim();
  return key.length >= 16 ? key : null;
}

async function requireOwner(db, req, address) {
  const key = adminKey();
  if (!key) throw new Refusal(403, 'admin_off', 'The owner page is off. Set ADMIN_KEY, at least 16 characters long, and redeploy.');
  const given = /^Bearer (.{1,256})$/.exec(req.headers.authorization || '');
  if (!given) throw new Refusal(401, 'wrong_key', 'That key is not right.');
  // Counted before it is compared, so guesses sent all at once are limited too. A right key clears the count.
  const [check] = await limit(db, ['admin'], address);
  if (!sameSecret(given[1].trim(), key)) throw new Refusal(401, 'wrong_key', 'That key is not right.');
  await redis(db, [['DEL', check.key]]);
}

async function list(db, body) {
  const from = body.from == null ? 0 : body.from;
  if (!Number.isInteger(from) || from < 0 || from > 100000) throw badRequest();
  const [hiddenFlat, reportedFlat, newest, all, visible] = await redis(db, [
    ['ZREVRANGE', 'motu:hidden', 0, 199, 'WITHSCORES'],
    ['ZREVRANGEBYSCORE', 'motu:rep', '+inf', KEPT + 1, 'WITHSCORES', 'LIMIT', 0, 200],
    ['ZREVRANGE', 'motu:new', from, from + PAGE - 1],
    ['ZCARD', 'motu:new'],
    ['ZCARD', 'motu:pop'],
  ]);
  const hidden = new Map(pairs(hiddenFlat));
  const reported = new Map(pairs(reportedFlat));
  const members = [...new Set([...hidden.keys(), ...reported.keys(), ...newest])];
  const out = { ok: true, hidden: [], reported: [], newest: [], total: Number(all), visible: Number(visible) };
  if (!members.length) return [200, out];
  const [texts, scores, reports, hiddenScores] = await redis(db, [
    ['MGET', ...members.map((m) => 'motu:t:' + m.split('/')[1])],
    ['ZMSCORE', 'motu:pop', ...members],
    ['ZMSCORE', 'motu:rep', ...members],
    ['ZMSCORE', 'motu:hidden', ...members],
  ]);
  const items = new Map();
  members.forEach((m, i) => {
    const t = parseTheory(texts[i]);
    if (!t) return;
    const n = Number(reports[i]) || 0;
    const isHidden = hiddenScores[i] != null;
    items.set(m, Object.assign(publicTheory(m.split('/')[1], t, backsIn(isHidden ? hiddenScores[i] : scores[i])), {
      q: m.split('/')[0], hidden: isHidden, kept: n < 0, reports: n < 0 ? n - KEPT : n,
    }));
  });
  const newestFirst = (a, b) => b.at - a.at;
  const pick = (keys) => keys.map((m) => items.get(m)).filter(Boolean);
  // Hidden by reports comes before hidden by the owner, because only the first kind is waiting for a decision.
  out.hidden = pick([...hidden.keys()]).sort((a, b) => (b.reports > 0) - (a.reports > 0) || newestFirst(a, b));
  out.reported = pick([...reported.keys()]).filter((t) => !t.hidden).sort((a, b) => b.reports - a.reports || newestFirst(a, b));
  out.newest = pick(newest);
  return [200, out];
}

async function decide(db, action, body) {
  // The question may have left the map since, and the owner must still be able to clear its theories.
  if (typeof body.q !== 'string' || !ID.test(body.q)) throw badRequest();
  const q = body.q;
  const id = readTheoryId(body);
  const member = memberOf(q, id);
  const [raw, score, hiddenScore] = await redis(db, [
    ['GET', 'motu:t:' + id],
    ['ZSCORE', 'motu:b:' + q, id],
    ['ZSCORE', 'motu:hidden', member],
  ]);
  const t = parseTheory(raw);
  if (t ? t.q !== q : action !== 'delete') throw new Refusal(404, 'gone', 'That theory has been deleted.');
  if (action === 'delete') {
    await redis(db, [
      ['DEL', 'motu:t:' + id],
      ['ZREM', 'motu:b:' + q, id],
      ['ZREM', 'motu:n:' + q, id],
      ['ZREM', 'motu:pop', member],
      ['ZREM', 'motu:new', member],
      ['ZREM', 'motu:hidden', member],
      ['ZREM', 'motu:rep', member],
    ]);
    forget(q);
    return [200, { ok: true }];
  }
  if (action === 'hide') {
    // The reports are dealt with, so they are cleared.
    const from = score != null ? score : hiddenScore != null ? hiddenScore : Math.floor(t.at / 1000);
    await takeDown(db, q, id, from, [['ZREM', 'motu:rep', member]]);
  } else {
    // Restoring also marks it as kept, so later reports are listed but cannot hide it again.
    const back = hiddenScore != null ? hiddenScore : score != null ? score : Math.floor(t.at / 1000);
    await redis(db, [
      ['ZADD', 'motu:b:' + q, back, id],
      ['ZADD', 'motu:n:' + q, t.at, id],
      ['ZADD', 'motu:pop', back, member],
      ['ZREM', 'motu:hidden', member],
      ['ZADD', 'motu:rep', KEPT, member],
    ]);
    forget(q);
  }
  return [200, { ok: true }];
}

/* ---------- requests ---------- */

// A browser always sends Origin with a POST and will not let another site fake it or send JSON unasked.
function requireSameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  let host = '';
  try { host = new URL(req.headers.origin).host; } catch (e) { /* missing or "null" */ }
  if (!host || host !== String(req.headers.host || '').toLowerCase() || (site && site !== 'same-origin')) {
    throw new Refusal(403, 'other_site', 'This only works from the map itself.');
  }
  if (!/^application\/json\s*(?:;|$)/i.test(req.headers['content-type'] || '')) throw badRequest();
}

const tooLarge = () => new Refusal(413, 'too_large', 'That is too much text to send.');

async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY) throw tooLarge();
  let body;
  if ('body' in req) {
    // Vercel has already read it. Its getter throws when the JSON is broken.
    try { body = req.body; } catch (e) { throw badRequest(); }
  } else {
    body = await new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY) reject(tooLarge());
        else chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', () => reject(badRequest()));
    });
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  const size = Buffer.byteLength(typeof body === 'string' ? body : JSON.stringify(body) || '');
  if (size > MAX_BODY) throw tooLarge();
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { throw badRequest(); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest();
  return body;
}

const VISITOR = { post, back, unback, report };
const OWNER = ['list', 'hide', 'restore', 'delete'];

async function act(db, req) {
  requireSameOrigin(req);
  const body = await readBody(req);
  const action = typeof body.action === 'string' ? body.action : '';
  const address = addressOf(req);
  if (Object.prototype.hasOwnProperty.call(VISITOR, action)) return VISITOR[action](db, body, address);
  if (!OWNER.includes(action)) throw badRequest();
  await requireOwner(db, req, address);
  return action === 'list' ? list(db, body) : decide(db, action, body);
}

// Browsers always ask again. Vercel's own cache answers most of them, for up to 20 seconds, and then for up to
// a minute more while it fetches a fresh copy. The second header is for Vercel alone and never leaves it.
function sendShared(res, body) {
  res.setHeader('Vercel-CDN-Cache-Control', 'max-age=20, stale-while-revalidate=60');
  send(res, 200, body, 'public, max-age=0, must-revalidate');
}

function send(res, status, body, cache) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', cache || 'no-store');
  if (body.retryAfter) res.setHeader('Retry-After', String(body.retryAfter));
  res.end(JSON.stringify(body));
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      throw new Refusal(405, 'method', 'Only GET and POST work here.');
    }
    const db = credentials();
    if (!db) return send(res, 503, { configured: false });
    if (req.method === 'GET') {
      return sendShared(res, await get(db, req.url));
    }
    const [status, body] = await act(db, req);
    return send(res, status, body);
  } catch (e) {
    if (e instanceof Refusal) {
      if (e.status === 413) res.setHeader('Connection', 'close');
      return send(res, e.status, e.body);
    }
    // Only our own wording or the error's type is logged, never the request.
    console.error('theories: ' + (e instanceof StorageError ? 'storage ' + e.message : 'failed, ' + (e && e.name)));
    return send(res, 503, { error: 'unavailable', message: 'The theories cannot be reached right now.' });
  }
};
