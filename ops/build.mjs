import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createRequire } from 'node:module';

// Next loads .env before evaluating next.config.mjs. Give it only the app inputs.
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const project = mkdtempSync('.next-build-');
try {
  for (const input of [
    'components',
    'hooks',
    'pages',
    'public',
    'styles',
    'utils',
    'next.config.mjs',
    'package.json',
  ]) {
    cpSync(input, join(project, input), {
      recursive: true,
      filter: (path) => !/^\.env(\.|$)/.test(basename(path)),
    });
  }
  execFileSync(process.execPath, [next, 'build', ...process.argv.slice(2)], {
    cwd: project,
    stdio: 'inherit',
  });
  rmSync('.next', { recursive: true, force: true });
  renameSync(join(project, '.next'), '.next');
} finally {
  rmSync(project, { recursive: true, force: true });
}
