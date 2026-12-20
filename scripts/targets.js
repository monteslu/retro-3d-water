// Both MSX generations use blueMSX. Select the BIOS explicitly so a
// V9938 feature cannot silently slip into a test of the TMS9918 build.
export function target(id) {
  if (id === 'atari7800') return { platform: id, boot: 161 };
  if (id === 'gametank') return { platform: id, boot: 200 };
  if (id === 'msx' || id === 'msx2') {
    const model = id === 'msx' ? 'MSX' : 'MSX2';
    return {
      platform: 'msx',
      boot: 300,
      build: { crt0: '.module empty\n' },
      load: { coreOptions: { bluemsx_msxtype: model + ' - C-BIOS' } },
    };
  }
  return {
    platform: id === 'maccolor' ? 'mac' : id,
    boot: id === 'amiga' ? 1600 : id === 'c64' ? 250 : 150,
  };
}
