/*
 * Local test server.
 *
 *   node scripts/dev-server.mjs [folder] [port]  serves the folder (dist if not named) and /api/theories
 *   node dev-server.mjs [folder] --unconfigured  the same, but as if no database were connected
 *
 * The API runs against a Postgres kept in memory, so everything is forgotten when this stops.
 * It uses <folder>/api/theories.js if there is one, else the one in this repository.
 * The owner page's key is ADMIN_KEY from the environment, or "local-test-key-1234".
 */
import http from 'node:http';
import path from 'node:path';
import { createReadStream, existsSync, readFileSync, realpathSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* ---------- a stand-in for Supabase ---------- */

// A real Postgres, in memory, set up with supabase/setup.sql, behind the one part of Supabase's API that the site uses:
// POST /rest/v1/rpc/<function> with a JSON object of named arguments.
export async function createFakeSupabase() {
  const { PGlite } = await import('@electric-sql/pglite');
  const sql = new PGlite();
  await sql.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;');
  await sql.exec(readFileSync(path.join(HERE, '..', 'supabase', 'setup.sql'), 'utf8'));
  const calls = [];
  const secret = 'sb_secret_' + Math.random().toString(36).slice(2);
  const publishable = 'sb_publishable_' + Math.random().toString(36).slice(2);
  const roles = { [secret]: 'service_role', [publishable]: 'anon' };

  const run = (role, name, args) => sql.transaction(async (tx) => {
    const { rows: [found] } = await tx.query(`
      select p.proargnames as names, p.prorettype = 'void'::regtype as nothing,
        (select array_agg(t::regtype::text order by n) from unnest(p.proargtypes) with ordinality as a(t, n)) as types
      from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [name]);
    const names = found?.names ?? [];
    if (!found || Object.keys(args).sort().join() !== [...names].sort().join()) {
      return [404, { code: 'PGRST202', message: `Could not find the function public.${name} in the schema cache` }];
    }
    await tx.exec('set local role ' + role);
    const given = names.map((n, i) => `${n} => (select r.${n} from json_to_record($1::json) as r(${n} ${found.types[i]}))`);
    const { rows: [row] } = await tx.query(`select to_json(public.${name}(${given.join(', ')})) as answer`, names.length ? [JSON.stringify(args)] : []);
    return found.nothing ? [204] : [200, row.answer];
  }).catch((e) => [e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }]);

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const role = roles[req.headers.apikey];
    const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(req.url)?.[1];
    let answer = [401, { message: 'Invalid API key' }];
    if (role && (req.method !== 'POST' || !name)) answer = [404, { message: 'not found' }];
    else if (role) {
      const args = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      calls.push([name, args]);
      answer = await run(role, name, args);
    }
    res.writeHead(answer[0], { 'Content-Type': 'application/json' });
    res.end(answer.length > 1 ? JSON.stringify(answer[1]) : undefined);
  });
  return {
    secret, publishable, calls, sql,
    clear: () => sql.exec('truncate motu.theories, motu.ideas, motu.claims, motu.repeats, motu.limits'),
    async listen() {
      await new Promise((done) => server.listen(0, '127.0.0.1', done));
      server.unref();
      return `http://127.0.0.1:${server.address().port}`;
    },
    close: async () => { server.closeAllConnections(); server.close(); await sql.close(); },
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
  for (const name of ['SUPABASE_URL', 'SUPABASE_SECRET_KEY']) delete process.env[name]; // never touch a real database from here
  process.env.ADMIN_KEY ||= 'local-test-key-1234';
  if (!unconfigured) {
    const fake = await createFakeSupabase();
    process.env.SUPABASE_URL = await fake.listen();
    process.env.SUPABASE_SECRET_KEY = fake.secret;
  }
  const own = path.join(path.resolve(folder), 'api', 'theories.js');
  const handler = createRequire(import.meta.url)(existsSync(own) ? own : path.join(HERE, '..', 'api', 'theories.js'));
  createDevServer(folder, handler).listen(Number(port), '127.0.0.1', function () {
    console.log(`Serving ${path.resolve(folder)} at http://localhost:${this.address().port}/`);
    console.log(unconfigured ? 'No database: the page keeps things on this device.' : 'Theories are kept in memory until this stops.');
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
