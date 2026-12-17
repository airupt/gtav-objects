import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { toWebp } from './webp.mjs';

const run = promisify(execFile);
const [rawDir = 'raw', dataDir = 'data'] = process.argv.slice(2);
const cli = path.resolve('node_modules/gltfpack/cli.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gtav-objects-'));
fs.mkdirSync(path.join(dataDir, 'models'), { recursive: true });
fs.copyFileSync(path.join(rawDir, 'props.json'), path.join(dataDir, 'props.json'));

const files = fs.readdirSync(path.join(rawDir, 'models')).filter((f) => f.endsWith('.glb') && !fs.existsSync(path.join(dataDir, 'models', f)));
let done = 0;
const failed = [];

async function one(file) {
  const src = path.join(tmp, file);
  try {
    fs.writeFileSync(src, await toWebp(fs.readFileSync(path.join(rawDir, 'models', file))));
    await run(process.execPath, [cli, '-i', src, '-o', path.join(dataDir, 'models', file), '-cc', '-kn']);
  } catch {
    failed.push(file);
  } finally {
    fs.rmSync(src, { force: true });
  }
  if (++done % 500 === 0) console.log(`${done}/${files.length}`);
}

const queue = [...files];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) await one(queue.shift());
}));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`packed ${done - failed.length}, failed ${failed.length}${failed.length ? `: ${failed.slice(0, 10).join(' ')}` : ''}`);
