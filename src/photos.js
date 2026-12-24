import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const MAX_UPLOAD = 6 * 1024 * 1024;

// Фото портфолио лежат в data/photos. Браузер админа заранее уменьшает их и сохраняет в JPEG.
export function openPhotos(dataDir) {
  const dir = join(dataDir, 'photos');
  mkdirSync(dir, { recursive: true });
  const path = (id) => join(dir, `${id}.jpg`);
  return {
    // Возвращает id или null, если это не JPEG.
    async save(base64) {
      const bytes = Buffer.from(base64, 'base64');
      if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
      const id = randomUUID();
      await writeFile(path(id), bytes);
      return id;
    },
    read: (id) => readFile(path(id)),
    remove: (id) => unlink(path(id)).catch((e) => { if (e.code !== 'ENOENT') throw e; }),
  };
}
