// Runs part of `npm test` for CI, so several machines can share it:
//   node tests/ci-shard.mjs <shard> <of>   runs one shard, one command per CPU at a time
//   node tests/ci-shard.mjs plan <of>      prints every shard without running anything
//   node tests/ci-shard.mjs all <jobs>     runs everything here, <jobs> at a time, and prints each command's seconds
// The list of tests is package.json's `test` script and nothing else: a command added there is picked up here. Each
// shard first runs the script's leading `tsc`. Jade Street's bot is one long process, so it is split with `--part=i/n`.
// With CI_BASE set to a commit, Jade Street's commands are left out when nothing they depend on differs from it (Jade
// imports no other game). Anything uncertain, such as a commit that cannot be read, runs them.
// tests/ci-weights.json holds measured seconds, used only to balance the shards: a command missing from it still runs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const JADE = 'node tests/jade-bot.mjs --quick', JADE_PARTS = 8, DEFAULT = 5;
const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const [compile, ...listed] = read('../package.json').scripts.test.split('&&').map((c) => c.trim());
assert.ok(compile.startsWith('tsc '), 'npm test starts by compiling the engines');
// every command must be a plain one: anything else (quotes, pipes, `cd`) could mean something different on its own
for (const c of listed) assert.match(c, /^(node [\w./-]+( --?[\w=-]+)*|npm run [\w:-]+)$/, `ci-shard cannot split: ${c}`);
assert.equal(new Set(listed).size, listed.length, 'no command is listed twice');
assert.ok(listed.includes(JADE), `npm test runs ${JADE}`);

// what Jade's tests read besides Jade's own files; of package.json, only the parts in `jadeView`
const JADE_SHARED = [/jade/i, /^public\/_headers$/, /^package-lock\.json$/, /^\.npmrc$/, /^tsconfig/, /^\.github\//, /^tests\/ci-/];
const isJade = (c) => /^node tests\/jade/.test(c);
export function jadeView(text) {
  const { scripts, ...rest } = JSON.parse(text), [tsc, ...cmds] = scripts.test.split('&&').map((c) => c.trim());
  return JSON.stringify([rest, tsc.split(' ').filter((w) => !w.startsWith('lib/') || /jade/.test(w)), cmds.filter(isJade), Object.entries(scripts).filter(([k, v]) => k !== 'test' && /jade/.test(k + v))]);
}
export const touchesJade = (files) => files.some((f) => JADE_SHARED.some((r) => r.test(f)));
function jadeChanged(base) {
  if (!base) return 'no base to compare with';
  try {
    const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    const files = git('diff', '--name-only', '--no-renames', '-z', base, 'HEAD').split('\0').filter(Boolean);
    if (touchesJade(files)) return 'its files, or shared ones, changed';
    if (files.includes('package.json') && jadeView(git('show', `${base}:package.json`)) !== jadeView(git('show', 'HEAD:package.json'))) return 'package.json changed for it';
    return '';
  } catch { return 'the base could not be read'; }
}
const why = jadeChanged(process.env.CI_BASE);
console.log(why ? `Jade Street: tested (${why})` : `Jade Street: SKIPPED, nothing it depends on differs from ${process.env.CI_BASE}`);
const jobs = listed.filter((c) => why || !isJade(c)).flatMap((c) => c === JADE ? Array.from({ length: JADE_PARTS }, (_, i) => `${JADE} --part=${i + 1}/${JADE_PARTS}`) : [c]);
const weights = read('./ci-weights.json'), weight = (c) => weights[c] ?? DEFAULT;

// longest first, each to the lightest shard so far
function plan(n) {
  const shards = Array.from({ length: n }, () => ({ t: 0, cmds: [] }));
  for (const c of [...jobs].sort((a, b) => weight(b) - weight(a) || (a < b ? -1 : 1))) {
    const s = shards.reduce((a, b) => b.t < a.t ? b : a); s.cmds.push(c); s.t += weight(c);
  }
  assert.deepEqual(shards.flatMap((s) => s.cmds).sort(), [...jobs].sort(), 'every command is in exactly one shard');
  return shards;
}

const run = (cmd) => new Promise((done) => {
  const t0 = Date.now(); let out = '';
  const p = spawn(cmd, { shell: true, env: { ...process.env, PATH: `node_modules/.bin:${process.env.PATH}` } });
  p.stdout.on('data', (d) => out += d); p.stderr.on('data', (d) => out += d);
  p.on('close', (code, signal) => done({ cmd, code: code ?? 1, signal, out, s: Math.round((Date.now() - t0) / 100) / 10 }));
});
async function runAll(cmds, at) {
  const c0 = await run(compile); console.log(`compile ${c0.s}s`);
  if (c0.code) { console.log(c0.out); process.exit(1); }
  const queue = [...cmds], failed = []; let ran = 0;
  // every command runs even after a failure, so one run shows everything that is broken
  await Promise.all(Array.from({ length: at }, async () => {
    for (let c; (c = queue.shift());) {
      const r = await run(c); ran++;
      console.log(`${r.code ? 'FAIL' : 'ok  '} ${String(r.s).padStart(7)}s  ${r.cmd}${r.signal ? ` (${r.signal})` : ''}`);
      console.log(`::group::${r.cmd}\n${r.out}\n::endgroup::`);
      if (r.code) failed.push(r.cmd);
    }
  }));
  assert.equal(ran, cmds.length, 'every command ran');
  console.log(failed.length ? `FAILED ${failed.length} of ${ran}:\n  ${failed.join('\n  ')}` : `PASS ${ran} commands`);
  process.exit(failed.length ? 1 : 0);
}

const [a, b] = process.argv.slice(2), n = Number(b);
assert.ok(Number.isInteger(n) && n >= 1, 'usage: ci-shard.mjs <shard>|plan|all <count>');
if (a === 'plan') { plan(n).forEach((s, i) => console.log(`${i + 1}/${n}: ${s.cmds.length} commands, about ${Math.round(s.t)}s; longest ${s.cmds[0]} (${weight(s.cmds[0])}s)`)); console.log(`${jobs.length} commands`); }
else if (a === 'all') await runAll(jobs, n);
else {
  const i = Number(a); assert.ok(Number.isInteger(i) && i >= 1 && i <= n, 'shard is between 1 and the count');
  await runAll(plan(n)[i - 1].cmds, availableParallelism());
}
