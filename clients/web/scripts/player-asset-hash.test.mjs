import { expect, test } from 'vitest';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { playerAssetHash } from './player-asset-hash.mjs';

test('player URL depends on all shipped paths and bytes, independent of creation order', async () => {
  const root = await mkdtemp(join(tmpdir(), 'player-assets-'));
  try {
    const first = join(root, 'first');
    const second = join(root, 'second');
    for (const tree of [first, second]) await mkdir(join(tree, 'codecs'), { recursive: true });
    async function worker(tree) { await writeFile(join(tree, '573.avplayer.js'), 'patched'); }
    async function codec(tree) { await writeFile(join(tree, 'codecs/hevc.wasm'), Buffer.from([0, 255])); }
    await worker(first);
    await codec(first);
    await codec(second);
    await worker(second);
    const initial = await playerAssetHash(first);
    expect(await playerAssetHash(second)).toBe(initial);
    await writeFile(join(first, '573.avplayer.js'), 'updated');
    expect(await playerAssetHash(first)).not.toBe(initial);
    await writeFile(join(second, 'codecs/hevc.wasm'), Buffer.from([0, 254]));
    const updated = await playerAssetHash(second);
    expect(updated).not.toBe(initial);
    await rename(join(second, 'codecs/hevc.wasm'), join(second, 'codecs/hevc-simd.wasm'));
    expect(await playerAssetHash(second)).not.toBe(updated);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
