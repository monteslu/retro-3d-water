import { execFileSync } from 'node:child_process';
import systems from '../systems.json' with { type: 'json' };
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : Object.keys(systems)) {
  const run = (name, ...args) =>
    execFileSync(process.execPath, ['scripts/' + name + '.js', id, ...args], { stdio: 'inherit' });
  run('build');
  run('play');
  run('play', '--video');
  run('media', '--native');
}
