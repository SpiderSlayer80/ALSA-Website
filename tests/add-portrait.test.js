import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addPortrait } from '../scripts/add-portrait.js';
import { portraitFile } from '../src/utils/portraitFile.js';

sharp.cache(false); // Windows cannot remove a file that sharp still has open

describe('npm run portrait', () => {
  let root;
  let file;
  beforeEach(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'alsa-portrait-'));
    file = path.join(root, 'photo.jpg');
    await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#123' } }).jpeg().toFile(file);
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const saved = name => path.join(root, 'src/Photos/team', name);

  it('saves every portrait in the same shape, also with a face near the edge', async () => {
    for (const face of [undefined, [50, 40, 20], [3, 98, 30], [50, 50, 90]]) {
      await addPortrait({ file, name: 'Nimali', face, root });
      const { width, height } = await sharp(saved('nimali.webp')).metadata();
      expect([width, height]).toEqual([480, 600]);
    }
  });

  it('names the file the way the page looks for it', async () => {
    expect(portraitFile('Zoë O’Neil-Perera')).toBe('zoeoneilperera');
    await addPortrait({ file, name: 'Zoë O’Neil-Perera', root });
    expect(fs.existsSync(saved('zoeoneilperera.webp'))).toBe(true);
  });

  it('says what is wrong and writes nothing', async () => {
    await expect(addPortrait({ root })).rejects.toThrow('Two things are needed');
    await expect(addPortrait({ file: path.join(root, 'no.jpg'), name: 'Nimali', root })).rejects.toThrow('There is no file');
    await expect(addPortrait({ file, name: 'Nimali', face: [50, 40], root })).rejects.toThrow('all three numbers');
    expect(fs.existsSync(path.join(root, 'src'))).toBe(false);
  });
});
