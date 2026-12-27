// `npm run photo`: tried on a small made-up photo in a temporary folder.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { addPhoto } from '../scripts/add-photo.js';

sharp.cache(false); // lets go of the files, so Windows can remove the folder afterwards
let root;
let file;
const film = (...parts) => path.join(root, 'src', 'Photos', 'film', ...parts);
const list = () => fs.readFileSync(path.join(root, 'src', 'data', 'photos.js'), 'utf8');

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'alsa-photo-'));
  fs.mkdirSync(path.join(root, 'src', 'data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'data', 'photos.js'), "export const PHOTOS = {\n  boats: { w: 1, h: 1, alt: 'Boats on the water' },\n  zebra: { w: 1, h: 1, alt: 'The last one in line' },\n};\n");
  file = path.join(root, 'phone.jpg');
  // a photo a phone saved on its side, with hidden data in it
  await sharp({ create: { width: 2000, height: 1500, channels: 3, background: '#13206b' } })
    .withExif({ IFD0: { Copyright: 'hidden' } }).withMetadata({ orientation: 6 }).jpeg().toFile(file);
});
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe('npm run photo', () => {
  it('saves three upright sizes without the hidden data, and adds the line in order', async () => {
    expect(await addPhoto({ file, name: 'cricket27', shows: "The team's whole side", root })).toEqual({ width: 1200, height: 1600 });
    const sizes = await Promise.all([film('cricket27.webp'), film('middle', 'cricket27.webp'), film('small', 'cricket27.webp')].map(f => sharp(f).metadata()));
    expect(sizes.map(m => m.height)).toEqual([1600, 1120, 760]);
    expect(sizes.every(m => !m.exif)).toBe(true);
    expect(list().split('\n').map(l => l.trim().split(':')[0]).slice(1, 4)).toEqual(['boats', 'cricket27', 'zebra']);
    expect(list()).toContain("alt: 'The team’s whole side'");
  });
  it('never writes over a photo that is already there', async () => {
    await expect(addPhoto({ file, name: 'boats', shows: 'Something else entirely', root })).rejects.toThrow(/already a photo/);
    await expect(addPhoto({ file, name: 'cricket27', shows: 'Something else entirely', root })).rejects.toThrow(/already a photo/);
  });
  it('says plainly what is wrong', async () => {
    await expect(addPhoto({ root })).rejects.toThrow(/Three things are needed/);
    await expect(addPhoto({ file, name: 'My Photo', shows: 'Everyone in the park', root })).rejects.toThrow(/small letters and numbers/);
    await expect(addPhoto({ file: 'nowhere.jpg', name: 'park27', shows: 'Everyone in the park', root })).rejects.toThrow(/no file/);
    const heic = path.join(root, 'photo.heic'); fs.writeFileSync(heic, 'not a picture');
    await expect(addPhoto({ file: heic, name: 'park27', shows: 'Everyone in the park', root })).rejects.toThrow(/HEIC/);
    expect(list()).not.toContain('park27');
  });
});
