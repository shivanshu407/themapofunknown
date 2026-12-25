// Run with: npm test
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createDevServer, createFakeSupabase } from '../scripts/dev-server.mjs';

const require = createRequire(import.meta.url);
const API = require.resolve('../api/theories.js');
const KEY = 'a-long-enough-owner-key';
// Whatever list has been generated: two questions, the first with at least two ideas.
const ids = require('../data/ids.json');
const Q = Object.keys(ids).find((q) => ids[q].length > 1);
const Q2 = Object.keys(ids).find((q) => q !== Q);
const [IDEA, IDEA2] = ids[Q];
const TEXT = 'Perhaps the missing mass is ordinary matter hiding in a fold we cannot see into.';
const VARS = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'ADMIN_KEY'];

// One Postgres for the whole file, emptied for each test.
const fake = await createFakeSupabase();
const url = await fake.listen();
after(() => fake.close());
const rows = async (query) => (await fake.sql.query(query)).rows;

let people = 0;
const person = () => { people += 1; return { token: 'browser-token-number-' + people, ip: `198.51.${people >> 8}.${people & 255}` }; };

// A fresh function, database and environment for each test.
async function start(t, { env = {}, vercelBody = false } = {}) {
  await fake.clear();
  fake.calls.length = 0;
  const before = VARS.map((v) => [v, process.env[v]]);
  VARS.forEach((v) => delete process.env[v]);
  for (const [k, v] of Object.entries({ SUPABASE_URL: url, SUPABASE_SECRET_KEY: fake.secret, ADMIN_KEY: KEY, ...env })) {
    if (v !== undefined) process.env[k] = v;
  }
  const logged = [];
  t.mock.method(console, 'error', (...a) => logged.push(a.join(' ')));
  delete require.cache[API];
  const handler = require(API);
  const server = http.createServer(async (req, res) => {
    if (vercelBody) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      Object.defineProperty(req, 'body', { get: () => JSON.parse(Buffer.concat(chunks).toString()) });
    }
    handler(req, res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    before.forEach(([k, v]) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  });
  const { port } = server.address();
  const request = (method, path, body, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ port, host: '127.0.0.1', method, path, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString();
        resolve({ status: res.statusCode, headers: res.headers, raw, body: JSON.parse(raw) });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
  const headersFor = (who) => ({
    Origin: `http://127.0.0.1:${port}`, 'Content-Type': 'application/json', 'X-Forwarded-For': who.ip,
  });
  const site = {
    fake, logged, port, request, headersFor,
    get: (query) => request('GET', '/api/theories' + query),
    send: (who, body, headers) => request('POST', '/api/theories', JSON.stringify({ token: who.token, ...body }), { ...headersFor(who), ...headers }),
    post: (who, text = TEXT, more = {}) => site.send(who, { action: 'post', q: Q, text, waited: 9000, ...more }),
    admin: (body, key = KEY, who = person()) => site.send(who, body, { Authorization: 'Bearer ' + key }),
  };
  return site;
}

const refused = (answer, status, code) => {
  assert.equal(answer.body.error, code, answer.raw);
  assert.equal(answer.status, status);
  assert.equal(answer.headers['cache-control'], 'no-store');
  assert.equal(answer.headers['vercel-cdn-cache-control'], undefined);
};

test('a theory appears at once, with only its public fields', async (t) => {
  const s = await start(t);
  const sent = await s.post(person(), TEXT, { name: ' Ada  ' });
  assert.equal(sent.status, 201);
  assert.equal(sent.headers['cache-control'], 'no-store');
  const { body, headers } = await s.get('?q=' + Q);
  assert.equal(body.total, 1);
  assert.deepEqual(body.theories, [sent.body.theory]);
  assert.deepEqual(Object.keys(body.theories[0]).sort(), ['at', 'backs', 'id', 'name', 'text']);
  assert.equal(body.theories[0].name, 'Ada');
  assert.equal(headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.match(headers['vercel-cdn-cache-control'], /^max-age=\d\d,/);
  assert.equal((await s.get('?q=' + Q2)).body.total, 0);
});

test('text and names are cleaned, not trusted', async (t) => {
  const s = await start(t);
  const messy = 'Time\u0000 is\u202E an\u200B  <b>illusion</b>\r\n\r\n\r\n\r\nand \uD800space\tis e\u0301lastic\u0007 & odd.';
  const { body } = await s.post(person(), messy, { name: 'A\nB\u2066' });
  assert.equal(body.theory.text, 'Time is an <b>illusion</b>\n\nand space is élastic & odd.');
  assert.equal(body.theory.name, 'A B');
  const zalgo = await s.post(person(), 'Gravity leaks o' + '\u0301'.repeat(200) + 'ut into other dimensions');
  assert.ok(zalgo.body.theory.text.length < 50);
});

test('what a theory may not be', async (t) => {
  const s = await start(t);
  const cases = [
    ['Too short to be one', {}, 'too_short'],
    ['.'.repeat(40), {}, 'too_short'],
    ['\u200B'.repeat(40), {}, 'too_short'],
    ['a b c d e '.repeat(61), {}, 'too_long'],
    [TEXT, { name: 'Forty-one characters are one too many, sir' }, 'name_too_long'],
    [TEXT, { name: 'cheap.com' }, 'link'],
    ['Read all about it at https://example.org/ today', {}, 'link'],
    ['Read all about it at www.example.org today', {}, 'link'],
    ['Read all about it at example.com today please', {}, 'link'],
    ['Read all about it at exam\u200Dple.com today please', {}, 'link'],
    ['Read all about it at ｅｘａｍｐｌｅ．ｃｏｍ today please', {}, 'link'],
    ['Read all about it at example dot com today', {}, 'link'],
    ['Read all about it at example.travel/page today', {}, 'link'],
    ['Write to me at someone@example.museum today', {}, 'link'],
    ['Buy v1agra from the dark matter shop today', {}, 'spam'],
    ['Dark matter is aaaaaaaaaaaaaaaaaaaaaaaaaaaa', {}, 'spam'],
    ['dark matter dark matter dark matter dark matter dark matter dark matter', {}, 'spam'],
    [TEXT, { website: 'x' }, 'automated'],
    [TEXT, { waited: 200 }, 'too_fast'],
    [TEXT, { waited: 'NaN' }, 'too_fast'],
    [TEXT, { waited: undefined }, 'too_fast'],
    [42, {}, 'bad_request'],
    [[TEXT], {}, 'bad_request'],
    [TEXT, { name: { a: 1 } }, 'bad_request'],
    [TEXT, { token: 'short' }, 'bad_request'],
    [TEXT, { token: ['browser-token-number-1'] }, 'bad_request'],
    [TEXT, { q: 'no-such-mystery' }, 'unknown_question'],
    [TEXT, { q: 'constructor' }, 'unknown_question'],
    [TEXT, { q: '__proto__' }, 'bad_request'],
    [TEXT, { q: '../' + Q }, 'bad_request'],
  ];
  for (const [text, more, code] of cases) {
    const answer = await s.post(person(), text, more);
    assert.equal(answer.body.error, code, JSON.stringify([text, more, answer.body]));
    assert.ok(answer.body.message.length > 10);
  }
  assert.equal(s.fake.calls.length, 0, 'a refused theory never reaches the database');
});

test('honest science is not taken for spam', async (t) => {
  const s = await start(t);
  const fine = [
    'The answer is not in the matter.It is in the vacuum, e.g. at 10.5km/s or 0.5c, i.e. near light.',
    'There are 100000000000000000000 stars, and 299792458 m/s is the limit. Homo erectus never knew!',
    '意識は脳の中ではなく、世界との関係の中に生まれるものだと私は思います。',
    'क्या समय केवल हमारी स्मृति का एक भ्रम है और कुछ नहीं?',
    'Eels follow scent... or magnetism? I think both!!! Maybe 50/50 and/or neither :) 👩‍🚀',
  ];
  for (const text of fine) {
    const answer = await s.post(person(), text);
    assert.equal(answer.status, 201, answer.raw);
    assert.equal(answer.body.theory.text, text);
  }
});

test('lengths are counted in characters, not in halves of an emoji', async (t) => {
  const s = await start(t);
  const words = Array.from({ length: 150 }, (_, i) => (100 + i) + '\u{1F30A}').join('');
  assert.equal(Array.from(words).length, 600);
  assert.equal((await s.post(person(), words)).status, 201);
  refused(await s.post(person(), words + 'x'), 400, 'too_long');
  assert.equal((await s.post(person(), TEXT, { name: '\u{1F30A}\u{1F419}'.repeat(20) })).status, 201);
});

test('the same words cannot be posted twice, but a lost answer can be asked for again', async (t) => {
  const s = await start(t);
  const ada = person();
  const first = await s.post(ada);
  const again = await s.post(ada);
  assert.equal(again.status, 200);
  assert.deepEqual(again.body.theory, first.body.theory);
  refused(await s.post(person(), TEXT.toUpperCase() + '..'), 409, 'repeat');
  refused(await s.post(ada, TEXT, { q: Q2 }), 409, 'repeat');
  assert.equal((await s.get('?q=' + Q)).body.total, 1);
});

test('one address can only post so much, and cannot use up the limit for everyone', async (t) => {
  const s = await start(t);
  const flood = person();
  const answers = [];
  for (let i = 0; i < 8; i++) answers.push(await s.post({ ...flood, token: 'another-browser-token-' + i }, TEXT + ' Version ' + i));
  assert.deepEqual(answers.map((a) => a.status), [201, 201, 201, 201, 429, 429, 429, 429]);
  assert.ok(Number(answers[4].headers['retry-after']) > 0);
  assert.match(answers[4].body.message, /Try again in about/);
  const before = s.fake.calls.length;
  await s.post(flood, TEXT + ' Once more');
  assert.equal(s.fake.calls.length, before, 'a known flood never reaches the database');
  assert.equal((await s.post(person(), 'Somebody else entirely has an idea about this.')).status, 201);
});

test('an IPv6 household counts as one address', async (t) => {
  const s = await start(t);
  const back = (ip) => s.send({ ...person(), ip }, { action: 'back', q: Q, idea: IDEA });
  assert.equal((await back('2001:db8:1:2:aaaa::1')).status, 200);
  refused(await back('2001:DB8:1:2:bbbb:cccc:dddd:eeee'), 409, 'address_backed');
  refused(await back('2001:db8:1:ff::1'), 409, 'address_backed');
  assert.equal((await back('2001:db8:1:100::1')).status, 200);
  assert.equal((await back('::ffff:203.0.113.9')).status, 200);
  refused(await back('203.0.113.9, 10.0.0.1'), 409, 'address_backed');
});

test('backing an idea counts once and can be taken back', async (t) => {
  const s = await start(t);
  const ada = person();
  const idea = { q: Q, idea: IDEA };
  assert.deepEqual((await s.send(ada, { action: 'back', ...idea })).body, { ok: true, backed: true, backs: 1 });
  assert.equal((await s.send(ada, { action: 'back', ...idea })).body.already, true);
  refused(await s.send({ ...person(), ip: ada.ip }, { action: 'back', ...idea }), 409, 'address_backed');
  assert.equal((await s.send({ ...ada, ip: person().ip }, { action: 'back', ...idea })).body.already, true);
  assert.equal((await s.send(person(), { action: 'back', ...idea })).body.backs, 2);
  assert.equal((await s.send(ada, { action: 'back', q: Q, idea: IDEA2 })).body.backs, 1);
  assert.deepEqual((await s.get('?q=' + Q)).body.ideas, { [IDEA]: 2, [IDEA2]: 1 });
  // Taken back from another network, which must also free the first one.
  assert.equal((await s.send({ ...ada, ip: person().ip }, { action: 'unback', ...idea })).body.backs, 1);
  assert.equal((await s.send(ada, { action: 'unback', ...idea })).body.already, true);
  assert.equal((await s.send(ada, { action: 'back', ...idea })).body.backs, 2);
});

test('a burst of the same backing counts once', async (t) => {
  const s = await start(t);
  const ada = person();
  await Promise.all(Array.from({ length: 12 }, () => s.send(ada, { action: 'back', q: Q, idea: IDEA })));
  assert.deepEqual((await s.get('?q=' + Q)).body.ideas, { [IDEA]: 1 });
  assert.equal((await s.get('?popular=1')).body.totals.backings, 1);
});

test('theories rank by backings, then newest first', async (t) => {
  const s = await start(t);
  const made = [];
  for (const n of ['one', 'two', 'three']) {
    made.push((await s.post(person(), `This is honestly my theory number ${n} about it.`)).body.theory.id);
    await new Promise((r) => setTimeout(r, 1010));
  }
  const other = (await s.post(person(), 'A theory about something else altogether.', { q: Q2 })).body.theory.id;
  await s.send(person(), { action: 'back', q: Q, theory: made[0] });
  await s.send(person(), { action: 'back', q: Q2, theory: other });
  await s.send(person(), { action: 'back', q: Q2, theory: other });
  const { theories } = (await s.get('?q=' + Q)).body;
  assert.deepEqual(theories.map((x) => [x.id, x.backs]), [[made[0], 1], [made[2], 0], [made[1], 0]]);
  const newest = (await s.get(`?q=${Q}&sort=new`)).body;
  assert.deepEqual(newest.theories.map((x) => [x.id, x.backs]), [[made[2], 0], [made[1], 0], [made[0], 1]]);
  const popular = (await s.get('?popular=1')).body;
  assert.deepEqual(popular.theories.slice(0, 2).map((x) => [x.q, x.id, x.backs]), [[Q2, other, 2], [Q, made[0], 1]]);
  assert.deepEqual(popular.totals, { theories: 4, backings: 3 });
});

test('a crowded mystery returns fifty and the true total', async (t) => {
  const s = await start(t);
  for (let i = 0; i < 60; i++) assert.equal((await s.post(person(), `Crowd theory ${i} says that it is all one wave.`)).status, 201);
  const body = (await s.get('?q=' + Q)).body;
  assert.equal(body.theories.length, 50);
  assert.equal(body.total, 60);
  const newest = (await s.get(`?q=${Q}&sort=new`)).body;
  assert.equal(newest.theories.length, 50);
  assert.equal(newest.total, 60);
});

test('only real, visible things can be backed or reported', async (t) => {
  const s = await start(t);
  const nobody = '0'.repeat(18);
  refused(await s.send(person(), { action: 'back', q: Q, idea: 'made-up-idea' }), 404, 'unknown_idea');
  refused(await s.send(person(), { action: 'back', q: Q, theory: nobody }), 404, 'gone');
  refused(await s.send(person(), { action: 'report', q: Q, theory: nobody }), 404, 'gone');
  refused(await s.send(person(), { action: 'back', q: Q }), 400, 'bad_request');
  refused(await s.send(person(), { action: 'back', q: Q, idea: IDEA, theory: nobody }), 400, 'bad_request');
  refused(await s.send(person(), { action: 'back', q: Q, theory: 'x/y' }), 400, 'bad_request');
  refused(await s.send(person(), { action: 'report', q: Q, idea: IDEA }), 400, 'bad_request');
  assert.equal((await s.get('?popular=1')).body.totals.backings, 0);
});

test('three different people hide a theory, and one person cannot', async (t) => {
  const s = await start(t);
  const { id } = (await s.post(person())).body.theory;
  const report = (who) => s.send(who, { action: 'report', q: Q, theory: id });
  await s.send(person(), { action: 'back', q: Q, theory: id });
  const angry = person();
  assert.deepEqual((await report(angry)).body, { ok: true, hidden: false });
  assert.equal((await report(angry)).body.already, true);
  assert.equal((await report({ ...angry, token: person().token })).body.already, true);
  assert.equal((await report({ ...angry, ip: person().ip })).body.already, true);
  assert.equal((await report(person())).body.hidden, false);
  assert.equal((await s.get('?q=' + Q)).body.total, 1);
  assert.equal((await report(person())).body.hidden, true);
  assert.equal((await s.get('?q=' + Q)).body.total, 0);
  assert.equal((await s.get(`?q=${Q}&sort=new`)).body.total, 0);
  assert.equal((await s.get('?popular=1')).body.theories.length, 0);
  refused(await s.send(person(), { action: 'back', q: Q, theory: id }), 404, 'gone');

  const listed = (await s.admin({ action: 'list' })).body;
  assert.deepEqual(listed.hidden.map((x) => [x.id, x.q, x.reports, x.backs, x.hidden]), [[id, Q, 3, 1, true]]);
  assert.equal((await s.admin({ action: 'restore', q: Q, theory: id })).status, 200);
  assert.deepEqual((await s.get('?q=' + Q)).body.theories.map((x) => [x.id, x.backs]), [[id, 1]]);
  for (let i = 0; i < 4; i++) assert.equal((await report(person())).body.hidden, false, 'the owner has decided');
  assert.equal((await s.get('?q=' + Q)).body.total, 1);
  const after = (await s.admin({ action: 'list' })).body;
  assert.deepEqual(after.reported.map((x) => [x.id, x.reports, x.kept]), [[id, 4, true]]);
});

test('taking a backing off a hidden theory keeps its tally right', async (t) => {
  const s = await start(t);
  const ada = person();
  const { id } = (await s.post(person())).body.theory;
  await s.send(ada, { action: 'back', q: Q, theory: id });
  await s.admin({ action: 'hide', q: Q, theory: id });
  assert.equal((await s.send(ada, { action: 'unback', q: Q, theory: id })).status, 200);
  await s.admin({ action: 'restore', q: Q, theory: id });
  assert.equal((await s.get('?q=' + Q)).body.theories[0].backs, 0);
});

test('the owner can hide and delete', async (t) => {
  const s = await start(t);
  const { id } = (await s.post(person())).body.theory;
  assert.equal((await s.admin({ action: 'hide', q: Q, theory: id })).status, 200);
  assert.equal((await s.get('?q=' + Q)).body.total, 0);
  assert.equal((await s.admin({ action: 'list' })).body.hidden[0].reports, 0);
  refused(await s.admin({ action: 'delete', q: Q2, theory: id }), 404, 'gone');
  assert.equal((await s.admin({ action: 'delete', q: Q, theory: id })).status, 200);
  const listed = (await s.admin({ action: 'list' })).body;
  assert.deepEqual([listed.hidden, listed.reported, listed.newest, listed.total], [[], [], [], 0]);
  refused(await s.admin({ action: 'restore', q: Q, theory: id }), 404, 'gone');
  refused(await s.admin({ action: 'list', from: -1 }), 400, 'bad_request');
  assert.deepEqual(await rows('select * from motu.theories'), []);
});

test('owner actions need the right key', async (t) => {
  const s = await start(t);
  const { id } = (await s.post(person())).body.theory;
  for (const action of ['list', 'hide', 'restore', 'delete']) {
    refused(await s.send(person(), { action, q: Q, theory: id }), 401, 'wrong_key');
    refused(await s.admin({ action, q: Q, theory: id }, KEY + 'x'), 401, 'wrong_key');
    refused(await s.send(person(), { action, q: Q, theory: id, key: KEY }, { Authorization: KEY }), 401, 'wrong_key');
  }
  assert.equal((await s.get('?q=' + Q)).body.total, 1);
});

test('guessing the key is limited, even all at once', async (t) => {
  const s = await start(t);
  const thief = person();
  const answers = await Promise.all(Array.from({ length: 30 }, (_, i) => s.admin({ action: 'list' }, 'wrong-key-number-' + i, thief)));
  assert.equal(answers.filter((a) => a.status === 401).length, 10);
  assert.equal(answers.filter((a) => a.status === 429).length, 20);
  refused(await s.admin({ action: 'list' }, KEY, thief), 429, 'too_many');
  const owner = person();
  for (let i = 0; i < 15; i++) assert.equal((await s.admin({ action: 'list' }, KEY, owner)).status, 200);
});

test('no key or a short key turns the owner page off', async (t) => {
  for (const ADMIN_KEY of [undefined, '', 'fifteen-letters', '                    ']) {
    const s = await start(t, { env: { ADMIN_KEY } });
    refused(await s.admin({ action: 'list' }, ADMIN_KEY || 'x'), 403, 'admin_off');
    t.mock.restoreAll();
  }
});

test('without a database it says so', async (t) => {
  const s = await start(t, { env: { SUPABASE_URL: undefined, SUPABASE_SECRET_KEY: undefined } });
  for (const answer of [await s.get('?q=' + Q), await s.get('?popular=1'), await s.post(person()), await s.admin({ action: 'list' })]) {
    assert.equal(answer.status, 503);
    assert.deepEqual(answer.body, { configured: false });
    assert.equal(answer.headers['cache-control'], 'no-store');
  }
});

test('half a connection counts as none, and a stray slash or space does no harm', async (t) => {
  const s = await start(t);
  const key = process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_SECRET_KEY;
  assert.equal((await s.get('?q=' + Q)).body.configured, false);
  process.env.SUPABASE_SECRET_KEY = key + '\n';
  process.env.SUPABASE_URL += '/';
  assert.equal((await s.get('?q=' + Q)).status, 200);
});

test('until the script has been run, theories stay on the device', async (t) => {
  const s = await start(t);
  await fake.sql.exec('alter function public.motu_read rename to motu_read_away');
  t.after(() => fake.sql.exec('alter function public.motu_read_away rename to motu_read'));
  const answer = await s.get('?q=' + Q);
  assert.equal(answer.status, 503);
  assert.deepEqual(answer.body, { configured: false });
  assert.match(s.logged.join(), /run supabase\/setup\.sql/);
});

test('a failing database gives nothing away', async (t) => {
  const s = await start(t);
  const who = person();
  await s.post(who);
  const real = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY };
  t.after(() => fake.sql.exec('alter table if exists motu.away rename to theories; alter table if exists motu.ideas_away rename to ideas'));
  const broken = {
    'not listening': () => { process.env.SUPABASE_URL = 'http://127.0.0.1:1'; },
    'not an address': () => { process.env.SUPABASE_URL = 'nonsense-address'; },
    'wrong key': () => { process.env.SUPABASE_URL = real.url; process.env.SUPABASE_SECRET_KEY = 'secret-but-wrong'; },
    'publishable key': () => { process.env.SUPABASE_SECRET_KEY = fake.publishable; },
    'function fails': () => {
      process.env.SUPABASE_SECRET_KEY = real.key;
      return fake.sql.exec('alter table motu.theories rename to away; alter table motu.ideas rename to ideas_away');
    },
  };
  for (const [name, breakIt] of Object.entries(broken)) {
    await breakIt();
    for (const answer of [
      await s.get('?q=' + Q2), await s.get('?popular=1'),
      await s.post(person(), 'A theory written while it is broken: ' + name),
      await s.send(person(), { action: 'back', q: Q, idea: IDEA }),
    ]) {
      assert.equal(answer.status, 503, name + answer.raw);
      assert.deepEqual(Object.keys(answer.body), ['error', 'message']);
      assert.equal(answer.body.error, 'unavailable');
      assert.equal(answer.headers['cache-control'], 'no-store');
    }
  }
  const log = s.logged.join('\n');
  assert.ok(log.includes('storage'));
  for (const secret of [real.key, real.url, fake.publishable, 'secret-but-wrong', who.ip, who.token, 'nonsense', 'motu.', 'written while']) {
    assert.ok(!log.includes(secret), 'logged ' + secret);
  }
});

test('nothing stored gives away an address or a browser token, and address hashes expire', async (t) => {
  const s = await start(t);
  const who = person();
  const { id } = (await s.post(who)).body.theory;
  await s.send(who, { action: 'back', q: Q, theory: id });
  await s.send(who, { action: 'back', q: Q, idea: IDEA });
  await s.send(who, { action: 'report', q: Q, theory: id });
  await s.admin({ action: 'list' }, 'wrong-key-wrong-key', who);
  const everything = JSON.stringify(s.fake.calls) + s.logged.join();
  for (const secret of [who.ip, who.token, KEY, 'wrong-key']) assert.ok(!everything.includes(secret));
  const count = async () => (await rows('select (select count(*) from motu.claims) + (select count(*) from motu.repeats) + (select count(*) from motu.limits) as n'))[0].n;
  assert.ok(await count() >= 8);
  await fake.sql.exec(`update motu.claims set expires = expires - interval '366 days'; update motu.repeats set expires = expires - interval '366 days';
    update motu.limits set expires = expires - interval '366 days'`);
  delete require.cache[API];
  await require(API).tidy();
  assert.equal(await count(), 0, 'every hash expires');
  assert.equal((await rows('select * from motu.theories')).length, 1);
});

test('expired claims and limits no longer count, even before they are cleared out', async (t) => {
  const s = await start(t);
  const ada = person();
  const idea = { q: Q, idea: IDEA };
  await s.send(ada, { action: 'back', ...idea });
  await fake.sql.exec(`update motu.claims set expires = now() - interval '1 second'`);
  assert.equal((await s.send(ada, { action: 'unback', ...idea })).body.already, true);
  assert.equal((await s.send(ada, { action: 'back', ...idea })).body.backs, 2);
});

test('taking back a backing does not free an address somebody else is using by then', async (t) => {
  const s = await start(t);
  const ada = person();
  const eve = { ...person(), ip: ada.ip };
  const idea = { q: Q, idea: IDEA };
  await s.send(ada, { action: 'back', ...idea });
  await fake.sql.exec(`update motu.claims set expires = now() - interval '1 second' where expires < now() + interval '40 days'`);
  assert.equal((await s.send(eve, { action: 'back', ...idea })).body.backs, 2);
  assert.equal((await s.send(ada, { action: 'unback', ...idea })).body.backs, 1);
  refused(await s.send({ ...person(), ip: ada.ip }, { action: 'back', ...idea }), 409, 'address_backed');
});

test('the publishable key opens nothing', async () => {
  const names = await rows(`select proname, pronargs from pg_proc where pronamespace = 'public'::regnamespace and proname like 'motu%'`);
  assert.equal(names.length, 11);
  const [{ open }] = await rows(`select count(*)::int as open from pg_proc p, (values ('anon'), ('authenticated')) as r (who)
    where p.proname like 'motu%' and has_function_privilege(r.who, p.oid, 'execute')`);
  assert.equal(open, 0);
  const [{ seen }] = await rows(`select count(*)::int as seen from (values ('anon'), ('authenticated'), ('service_role')) as r (who) where has_schema_privilege(r.who, 'motu', 'usage')`);
  assert.equal(seen, 0);
  const [{ bare }] = await rows(`select count(*)::int as bare from pg_class where relnamespace = 'motu'::regnamespace and relkind = 'r' and not relrowsecurity`);
  assert.equal(bare, 0);
});

test('running the script again keeps what is there', async (t) => {
  const s = await start(t);
  await s.post(person());
  await fake.sql.exec(readFileSync(new URL('../supabase/setup.sql', import.meta.url), 'utf8'));
  assert.equal((await s.get('?q=' + Q)).body.total, 1);
});

test('requests from elsewhere, and odd requests, are refused', async (t) => {
  const s = await start(t);
  const who = person();
  const good = JSON.stringify({ action: 'back', q: Q, idea: IDEA, token: who.token });
  const raw = (body, headers) => s.request('POST', '/api/theories', body, { ...s.headersFor(who), ...headers });
  refused(await raw(good, { Origin: 'https://elsewhere.example' }), 403, 'other_site');
  refused(await raw(good, { Origin: 'null' }), 403, 'other_site');
  refused(await raw(good, { 'Sec-Fetch-Site': 'cross-site' }), 403, 'other_site');
  refused(await s.request('POST', '/api/theories', good, { 'Content-Type': 'application/json' }), 403, 'other_site');
  refused(await raw(good, { 'Content-Type': 'text/plain' }), 400, 'bad_request');
  for (const body of ['', '{', 'null', '[]', '"back"', '7', '{}', '{"action":"toString"}', '{"action":["back"]}', '{"action":"__proto__"}']) {
    refused(await raw(body), 400, 'bad_request');
  }
  const big = JSON.stringify({ action: 'post', q: Q, token: who.token, waited: 9000, text: 'x'.repeat(9000) });
  refused(await raw(big), 413, 'too_large');
  refused(await raw(big, { 'Transfer-Encoding': 'chunked' }), 413, 'too_large');
  refused(await s.request('DELETE', '/api/theories'), 405, 'method');
  assert.equal(s.fake.calls.length, 0);
});

test('only exact addresses are answered, so the cache cannot be sidestepped', async (t) => {
  const s = await start(t);
  for (const query of ['', '?', '?q=', `?q=${Q}&x=1`, `?x=1&q=${Q}`, `?q=${Q}&`, `?q=${Q}&q=${Q}`, `?q=${Q}&sort=old`, '?popular=2', '?popular=1&', `?q=${Q.toUpperCase()}`, '?q=a%2Fb', `?sort=new&q=${Q}`]) {
    refused(await s.get(query), 400, 'bad_request');
  }
  refused(await s.get('?q=nowhere'), 404, 'unknown_question');
  refused(await s.get('?q=constructor'), 404, 'unknown_question');
  assert.equal(s.fake.calls.length, 0);
});

test('reading stays cheap', async (t) => {
  const s = await start(t);
  const cost = async (query) => {
    const before = s.fake.calls.length;
    assert.equal((await s.get(query)).status, 200);
    return s.fake.calls.length - before;
  };
  assert.equal(await cost('?q=' + Q2), 1, 'an empty mystery');
  await s.post(person());
  assert.equal(await cost('?q=' + Q), 1, 'a mystery with theories');
  assert.equal(await cost('?q=' + Q), 0, 'asked again at once');
  assert.equal(await cost('?popular=1'), 1);
});

test('works with the body already read, as Vercel does it', async (t) => {
  const s = await start(t, { vercelBody: true });
  assert.equal((await s.post(person())).status, 201);
  refused(await s.request('POST', '/api/theories', '{broken', s.headersFor(person())), 400, 'bad_request');
  refused(await s.post(person(), 'x'.repeat(9000)), 413, 'too_large');
});

test('the test server serves files, and nothing outside its folder', async (t) => {
  const server = createDevServer(new URL('..', import.meta.url).pathname, (req, res) => res.end(req.headers['x-forwarded-for']));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const get = (path) => new Promise((resolve) => http.get({ port: server.address().port, host: '127.0.0.1', path, headers: { 'X-Forwarded-For': '6.6.6.6' } }, (res) => {
    let raw = ''; res.on('data', (c) => { raw += c; }); res.on('end', () => resolve({ status: res.statusCode, raw, headers: res.headers }));
  }));
  assert.equal((await get('/data/ids.json')).status, 200);
  assert.equal((await get('/data')).headers.location, '/data/');
  for (const path of ['/../../../../etc/passwd', '/%2e%2e/%2e%2e/%2e%2e/%2e%2e/etc/passwd', '/a%00b', '/data/', '/api/other']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('/api/theories')).raw, '127.0.0.1');
});
