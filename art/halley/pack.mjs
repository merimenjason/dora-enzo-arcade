// node pack.mjs <folder of raw lists> <out.bin>     called by pack.py: reorders the corners and squeezes every list
// The file: "HBM1", the length of the head, the head as JSON (its `parts` say where each list lies), then the lists.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder as E } from 'meshoptimizer';

const [from, to] = process.argv.slice(2),
  head = JSON.parse(readFileSync(`${from}/head.json`, 'utf8')),
  raw = (k) => new Uint8Array(readFileSync(`${from}/${k}`)),
  size = { at: 8, normal: 4, uv: 4, joint: 4, weight: 4 };
await E.ready;
const index = new Uint32Array(raw('index').buffer.slice(0)),
  [remap, n] = E.reorderMesh(index, true, true),
  parts = {},
  out = [];
let at = 0;
const put = (k, b, count, stride) => {
  parts[k] = [at, b.length, count, stride];
  out.push(b);
  at += b.length;
};
for (const [k, s] of Object.entries(size)) {
  const a = raw(k),
    b = new Uint8Array(n * s);
  for (let i = 0; i < head.n; i++)
    if (remap[i] !== 0xffffffff) b.set(a.subarray(i * s, i * s + s), remap[i] * s);
  put(k, E.encodeVertexBuffer(b, n, s), n, s);
}
put('index', E.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4), index.length, 4);
head.n = n;
head.parts = parts;
let j = JSON.stringify(head);
while ((j.length + 8) % 4) j += ' ';
const b = Buffer.alloc(8 + j.length + at);
b.write('HBM1', 0, 'latin1');
b.writeUInt32LE(j.length, 4);
b.write(j, 8, 'latin1');
let o = 8 + j.length;
for (const q of out) {
  b.set(q, o);
  o += q.length;
}
writeFileSync(to, b);
