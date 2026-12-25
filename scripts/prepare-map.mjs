// Reads content/*.json, checks it, works out where every mystery lies, and writes src/generated/map.json and data/ids.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { depthOf, heightAt } from '../src/world/height.js';
import { SEAS, FACT_CHECKED } from '../src/fields.js';

const NOW = new Date().getFullYear();
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'content');
const questions = [], answered = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  questions.push(...d.questions);
  answered.push(...(d.answered || []));
}
const problems = [];
const byId = new Map(questions.map((q) => [q.id, q]));
if (byId.size !== questions.length) problems.push('two mysteries share an id');
const seaIds = new Set(SEAS.map((s) => s.id));
for (const q of [...questions, ...answered]) if (!seaIds.has(q.field)) problems.push(`${q.id}: unknown sea "${q.field}"`);
for (const q of questions) for (const d of q.doors) if (!byId.has(d.to)) problems.push(`${q.id}: door to unknown "${d.to}"`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

/* Links run both ways. Where both sides wrote a sentence, each reader sees the one written from where they stand. */
const links = new Map();
for (const q of questions) for (const d of q.doors) {
  const key = [q.id, d.to].sort().join('|');
  if (!links.has(key)) links.set(key, {});
  links.get(key)[q.id] = d.why;
}
for (const q of questions) {
  const own = new Set(q.doors.map((d) => d.to));
  q.exits = q.doors.map((d) => ({ to: d.to, why: d.why }));
  for (const [key, l] of links) {
    const [a, b] = key.split('|');
    const other = a === q.id ? b : b === q.id ? a : null;
    if (other && !own.has(other)) q.exits.push({ to: other, why: l[other] });
  }
  delete q.doors;
}

/* Depth is years open. The angle is the sea, spread out by a small relaxation so names have room. */
const total = questions.length + SEAS.length * 1.2;
let at = 0;
const seas = SEAS.map((s) => {
  const mine = questions.filter((q) => q.field === s.id);
  const width = ((mine.length + 1.2) / total) * Math.PI * 2;
  const sea = { ...s, from: at, to: at + width, mid: at + width / 2, count: mine.length };
  at += width;
  return sea;
});
const place = (q) => {
  const y = depthOf(NOW - q.asked.year);
  // Walk outwards from the coast until the ground is that deep.
  let r = 10;
  while (r < 140 && heightAt(Math.cos(q.theta) * r, Math.sin(q.theta) * r) > y) r += 0.25;
  q.pos = [Math.cos(q.theta) * r, y + 1.1, Math.sin(q.theta) * r];
  q.r = r;
};
for (const sea of seas) {
  const mine = questions.filter((q) => q.field === sea.id).sort((a, b) => a.asked.year - b.asked.year || a.id.localeCompare(b.id));
  const pad = 0.07, lo = sea.from + pad, hi = sea.to - pad;
  // Start by dealing them out alternately from the middle, so neighbours in time are apart in angle.
  const order = mine.map((_, i) => (i * 0.618034 + 0.31) % 1);
  mine.forEach((q, i) => { q.theta = lo + (hi - lo) * order[i]; q.y = depthOf(NOW - q.asked.year); });
  for (let k = 0; k < 400; k++) for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) {
    const a = mine[i], b = mine[j];
    const radius = 17 - (a.y + b.y) / 2;
    let dx = (b.theta - a.theta) * radius; const dy = (b.y - a.y) * 2.6;
    if (!dx) dx = 0.01;
    const d = Math.hypot(dx, dy);
    if (d < 13) {
      const push = ((13 - d) / 13) * 0.35 * Math.sign(dx) / radius;
      a.theta = Math.max(lo, Math.min(hi, a.theta - push)); b.theta = Math.max(lo, Math.min(hi, b.theta + push));
    }
  }
}
questions.forEach((q) => { place(q); q.years = NOW - q.asked.year; delete q.y; if (!FACT_CHECKED) delete q.checked; });

/* Answered questions stand on the coast of their own sea. */
answered.forEach((a) => {
  const sea = seas.find((s) => s.id === a.field);
  const same = answered.filter((b) => b.field === a.field);
  const t = sea.mid + (same.indexOf(a) - (same.length - 1) / 2) * 0.25;
  let r = 14;
  while (r > 3 && heightAt(Math.cos(t) * r, Math.sin(t) * r) < 1.1) r -= 0.2;
  a.theta = t; a.pos = [Math.cos(t) * r, heightAt(Math.cos(t) * r, Math.sin(t) * r) + 0.25, Math.sin(t) * r];
});

const round = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(3) : v);
fs.mkdirSync(path.join(root, 'src/generated'), { recursive: true });
fs.mkdirSync(path.join(root, 'data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/generated/map.json'), JSON.stringify({ seas, questions, answered, links: [...links.keys()].map((k) => k.split('|')) }, round));
fs.writeFileSync(path.join(root, 'data/ids.json'), JSON.stringify(Object.fromEntries(questions.map((q) => [q.id, q.ideas.map((i) => i.id)])), null, 1) + '\n');
console.log(`${questions.length} mysteries, ${links.size} links, ${answered.length} answered`);
