/**
 * Runs every test of the teacher's pages: each other *.ts / *.tsx file of this
 * folder, in a process of its own, a few at a time. A new test file needs no
 * change anywhere else; shared helpers go in ./support, which is not run.
 *
 * Plain script run by `tsx` (package.json `test:teacher`). Prints one line per
 * file and the output of those that fail; fails when one fails or when it
 * finds none.
 */
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const AT_A_TIME = 3;
const LIMIT_MS = 120_000;

const files = readdirSync(__dirname, { withFileTypes: true })
  .filter(f => f.isFile() && /\.tsx?$/.test(f.name) && f.name !== path.basename(__filename))
  .map(f => f.name)
  .sort();

const tsx = require.resolve('tsx/cli');

function run(file: string): Promise<boolean> {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [tsx, path.join(__dirname, file)], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', d => (output += d));
    child.stderr.on('data', d => (output += d));
    const timer = setTimeout(() => child.kill('SIGKILL'), LIMIT_MS);
    child.on('close', code => {
      clearTimeout(timer);
      const ok = code === 0;
      const count = /(\d+) checks passed/.exec(output)?.[1];
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${file}${count ? ` (${count} checks)` : ''}`);
      if (!ok) console.log(output.trimEnd());
      resolve(ok);
    });
  });
}

async function main() {
  if (files.length === 0) {
    console.error('FAIL: no test file found');
    process.exit(1);
  }
  const results: boolean[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_A_TIME }, async () => {
      while (next < files.length) {
        const at = next++;
        results[at] = await run(files[at]);
      }
    }),
  );
  const failed = results.filter(ok => !ok).length;
  console.log(`\nteacher: ${files.length - failed} of ${files.length} files passed`);
  process.exit(failed ? 1 : 0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
