import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

export async function playerAssetHash(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const paths = entries.filter(entry => entry.isFile()).map(entry =>
    relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/')
  ).sort();

  const hash = createHash('sha256');
  for (const path of paths) {
    const bytes = await readFile(join(directory, path));
    hash.update(path).update('\0').update(createHash('sha256').update(bytes).digest());
  }
  return hash.digest('hex');
}
