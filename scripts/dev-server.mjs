/*
 * Local test server. Node only, nothing to install.
 *
 *   node scripts/dev-server.mjs [folder] [port]  serves the folder (dist if not named) and /api/theories
 *   node dev-server.mjs [folder] --unconfigured  the same, but as if no database were connected
 *
 * The API runs against an in-memory stand-in for Upstash, so everything is forgotten when this stops.
 * It uses <folder>/api/theories.js if there is one, else the one in this repository.
 * The owner page's key is ADMIN_KEY from the environment, or "local-test-key-1234".
 */
import http from 'node:http';
import path from 'node:path';
import { createReadStream, existsSync, realpathSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* ---------- a stand-in for Upstash Redis ---------- */

// Knows only the commands and options api/theories.js uses. Anything else is an error, as a typing slip should be.
export function createFakeRedis() {
  const data = new Map(); // key -> {type, value, expires}
  const calls = [];

  const read = (key, type) => {
    const entry = data.get(key);
    if (entry && entry.expires <= Date.now()) data.delete(key);
    const live = data.get(key);
    if (live && live.type !== type) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
    return live;
  };
  const write = (key, type, fresh) => {
    if (!read(key, type)) data.set(key, { type, value: fresh, expires: Infinity });
    return data.get(key);
  };
  const number = (s) => {
    const n = s === '+inf' ? Infinity : s === '-inf' ? -Infinity : Number(s);
    if (s === '' || Number.isNaN(n)) throw new Error('ERR value is not a valid number');
    return n;
  };
  const bump = (key, by) => {
    const entry = write(key, 'string', '0');
    entry.value = String(number(entry.value) + by);
    return Number(entry.value);
  };
  const zset = (key) => read(key, 'zset')?.value ?? new Map();
  const ranked = (key) => [...zset(key)].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
  const flat = (rows, scores) => rows.flatMap(([m, s]) => (scores ? [m, String(s)] : [m]));
  const syntax = () => new Error('ERR syntax error');

  const commands = {
    GET: ([key]) => read(key, 'string')?.value ?? null,
    MGET: (keys) => keys.map((key) => read(key, 'string')?.value ?? null),
    GETDEL: ([key]) => { const value = commands.GET([key]); data.delete(key); return value; },
    DEL: (keys) => keys.filter((key) => data.delete(key)).length,
    INCR: ([key]) => bump(key, 1),
    DECR: ([key]) => bump(key, -1),
    SET: ([key, value, ...options]) => {
      let expires = Infinity;
      let onlyNew = false;
      while (options.length) {
        const option = options.shift();
        if (option === 'EX') expires = Date.now() + number(options.shift()) * 1000;
        else if (option === 'NX') onlyNew = true;
        else throw syntax();
      }
      if (onlyNew && read(key, 'string')) return null;
      data.set(key, { type: 'string', value, expires });
      return 'OK';
    },
    HINCRBY: ([key, field, by]) => {
      const hash = write(key, 'hash', new Map()).value;
      hash.set(field, String(number(hash.get(field) ?? '0') + number(by)));
      return Number(hash.get(field));
    },
    HGETALL: ([key]) => [...(read(key, 'hash')?.value ?? [])].flat(),
    ZADD: ([key, ...rest]) => {
      if (rest[0] === 'XX' && rest[1] === 'INCR' && rest.length === 4) {
        if (!zset(key).has(rest[3])) return null;
        return commands.ZINCRBY([key, rest[2], rest[3]]);
      }
      if (rest.length !== 2) throw syntax();
      const set = write(key, 'zset', new Map()).value;
      const added = !set.has(rest[1]);
      set.set(rest[1], number(rest[0]));
      return Number(added);
    },
    ZINCRBY: ([key, by, member]) => {
      const set = write(key, 'zset', new Map()).value;
      set.set(member, (set.get(member) ?? 0) + number(by));
      return String(set.get(member));
    },
    ZREM: ([key, ...members]) => members.filter((m) => zset(key).delete(m)).length,
    ZCARD: ([key]) => zset(key).size,
    ZSCORE: ([key, member]) => (zset(key).has(member) ? String(zset(key).get(member)) : null),
    ZMSCORE: ([key, ...members]) => members.map((m) => commands.ZSCORE([key, m])),
    ZREVRANGE: ([key, from, to, withScores]) => {
      if (withScores !== undefined && withScores !== 'WITHSCORES') throw syntax();
      return flat(ranked(key).slice(number(from), number(to) + 1), withScores);
    },
    ZREVRANGEBYSCORE: ([key, max, min, withScores, limit, offset, count]) => {
      if (withScores !== 'WITHSCORES' || limit !== 'LIMIT') throw syntax();
      const rows = ranked(key).filter(([, s]) => s <= number(max) && s >= number(min));
      return flat(rows.slice(number(offset), number(offset) + number(count)), true);
    },
  };

  const run = (command) => {
    const [name, ...args] = command;
    calls.push(command);
    if (!commands[name]) return { error: `ERR unknown command '${name}'` };
    if (!args.length || args.some((a) => typeof a !== 'string')) return { error: 'ERR wrong arguments' };
    try { return { result: commands[name](args) }; } catch (e) { return { error: e.message }; }
  };

  const token = 'fake-' + Math.random().toString(36).slice(2);
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.headers.authorization !== 'Bearer ' + token) return reply(401, { error: 'WRONGPASS' });
    if (req.method !== 'POST' || req.url !== '/pipeline') return reply(404, { error: 'not found' });
    reply(200, JSON.parse(Buffer.concat(chunks)).map(run));
  });
  return {
    token, data, calls, run,
    async listen() {
      await new Promise((done) => server.listen(0, '127.0.0.1', done));
      server.unref();
      return `http://127.0.0.1:${server.address().port}`;
    },
    close: () => { server.closeAllConnections(); server.close(); },
  };
}

/* ---------- files and the API ---------- */

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

async function serveFile(root, req, res) {
  const plain = (status, text, headers) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
    res.end(text);
  };
  let wanted;
  try { wanted = decodeURIComponent(req.url.split('?')[0]); } catch { return plain(400, 'Bad address'); }
  let file = path.join(root, path.normalize('/' + wanted));
  let info = await stat(file).catch(() => null);
  if (info?.isDirectory()) {
    if (!wanted.endsWith('/')) return plain(308, 'Moved', { Location: path.posix.normalize('/' + wanted.replace(/^\/+/, '')) + '/' });
    file = path.join(file, 'index.html');
    info = await stat(file).catch(() => null);
  }
  const inside = info?.isFile() && (realpathSync(file) + path.sep).startsWith(root + path.sep);
  if (!inside || wanted.includes('\0')) return plain(404, 'Not found');
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

export function createDevServer(folder, handler) {
  const root = realpathSync(folder);
  return http.createServer((req, res) => {
    const pathname = req.url.split('?')[0];
    if (pathname === '/api/theories') {
      // Vercel throws these away and writes its own, so a visitor cannot choose their address.
      for (const name of ['x-forwarded-for', 'x-real-ip', 'x-vercel-forwarded-for']) delete req.headers[name];
      req.headers['x-forwarded-for'] = req.socket.remoteAddress;
      return handler(req, res);
    }
    if (pathname.startsWith('/api/')) { res.writeHead(404); return res.end('Not found'); }
    serveFile(root, req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
}

async function main() {
  const options = process.argv.slice(2);
  const unconfigured = options.includes('--unconfigured');
  const [folder = path.join(HERE, '..', 'dist'), port = '3000'] = options.filter((o) => !o.startsWith('--'));
  for (const name of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) {
    delete process.env[name]; // never touch a real database from here
  }
  process.env.ADMIN_KEY ||= 'local-test-key-1234';
  if (!unconfigured) {
    const fake = createFakeRedis();
    process.env.KV_REST_API_URL = await fake.listen();
    process.env.KV_REST_API_TOKEN = fake.token;
  }
  const own = path.join(path.resolve(folder), 'api', 'theories.js');
  const handler = createRequire(import.meta.url)(existsSync(own) ? own : path.join(HERE, '..', 'api', 'theories.js'));
  createDevServer(folder, handler).listen(Number(port), '127.0.0.1', function () {
    console.log(`Serving ${path.resolve(folder)} at http://localhost:${this.address().port}/`);
    console.log(unconfigured ? 'No database: the page keeps things on this device.' : 'Theories are kept in memory until this stops.');
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
