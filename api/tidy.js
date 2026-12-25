'use strict';

/*
 * Vercel calls this once a day (see "crons" in vercel.json) to clear out hashes that have expired.
 * It takes nothing and tells nothing, and running it twice does no harm, so it needs no key.
 */

const { tidy } = require('./theories.js');

const AT_MOST_EVERY_MS = 10 * 60 * 1000;
let last = -Infinity;

module.exports = async (req, res) => {
  let ok = true;
  if (Date.now() - last > AT_MOST_EVERY_MS) {
    last = Date.now();
    await tidy().catch((e) => {
      ok = false;
      console.error('tidy: ' + (e && e.message));
    });
  }
  res.statusCode = ok ? 200 : 503;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ ok }));
};
