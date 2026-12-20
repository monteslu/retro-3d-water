import { target } from './targets.js';
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

import systems from '../systems.json' with { type: 'json' };
import { server } from './server.js';

const [platform = 'all', flag] = process.argv.slice(2);
if (platform === 'all') {
  // Release each emulator and asset compiler before moving on to the next system.
  for (const id of Object.keys(systems)) {
    const child = spawnSync(process.execPath, [process.argv[1], id, ...(flag ? [flag] : [])], {
      stdio: 'inherit',
    });
    if (child.status !== 0) process.exit(child.status ?? 1);
  }
} else {
  if (!Object.hasOwn(systems, platform)) throw Error('Choose all or ' + Object.keys(systems).join(', '));
  const romdev = process.env.ROMDEVTOOLS_DIR
    ? pathToFileURL(resolve(process.env.ROMDEVTOOLS_DIR) + '/')
    : new URL('./', import.meta.resolve('romdevtools/package.json'));
  const { buildToolRegistry, runTool } = await import(new URL('src/http/tool-registry.js', romdev));
  const { clearHost } = await import(new URL('src/mcp/state.js', romdev));
  const { makeProject } = await import('../src/' + platform + '.js');
  const { asm, cfg, files, ext, pack, sources, language = 'asm' } = await makeProject();
  const out = resolve('build', platform);
  await mkdir(out, { recursive: true });
  const layout = {
    atari2600: null,
    atari5200: 'scene-supercart.cfg',
    atari7800: 'scene-souper.cfg',
    nes: 'scene-mmc5.cfg',
    pce: 'scene-hucard.cfg',
    c64: 'scene-easyflash.cfg',
  };
  const project = {
    ...files,
    ...(sources ?? { [cfg ? 'main.s' : 'main.asm']: asm }),
  };
  if (cfg) project[layout[platform]] = cfg;
  for (const [name, data] of Object.entries(project)) await writeFile(join(out, name), data);
  const session = 'water-' + platform,
    http = server(session),
    registry = http ? null : buildToolRegistry(session);
  const call = async (name, args) => {
    if (http) return http(name, args);
    const r = await runTool(registry.get(name), args, session);
    if (!r.ok) throw Error(r.result?.log || r.result?.logTail || r.error);
    return r.result;
  };
  try {
    const path = resolve('build', 'Water-' + platform + '.' + ext);
    const machine = target(platform);
    const built = await call('build', {
      platform: machine.platform,
      ...machine.build,
      language,
      // GameTank project discovery picks the 32 KiB EEPROM preset.
      ...(platform === 'gametank'
        ? { output: 'rom', sources: { 'main.s': project['main.s'] }, linkerConfig: project['game.cfg'] }
        : { output: 'project', path: out }),
      outputPath: path,
    });
    if (!built.ok) throw Error(built.log);
    if (pack) {
      await writeFile(path, pack(await readFile(path)));
    }
    console.log(path);
    const data = await readFile(path);
    if (ext !== systems[platform].format) throw Error('Unexpected ROM extension ' + ext);
    if (flag === '--verify') {
      const old = await readFile(resolve('downloads', 'Water-' + platform + '.' + ext));
      if (!data.equals(old)) throw Error('Rebuild differs from shipped file');
    } else await writeFile(resolve('downloads', 'Water-' + platform + '.' + ext), data);
    console.log(createHash('sha256').update(data).digest('hex'));
  } finally {
    if (!http) await clearHost(session);
  }
}
