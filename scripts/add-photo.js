// Adds a photo to the site:
//   npm run photo -- "path/to/photo.jpg" name "What the photo shows"
//
// It saves the photo in the three sizes the page uses, without the hidden data phones put in (such as where it was
// taken), and adds its line to src/data/photos.js. After that, use the name anywhere in src/data/site.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { openPhoto } from './open-photo.js';

const SIZES = [
  { folder: '', longSide: 1600, quality: 78 },
  { folder: 'middle', longSide: 1120, quality: 78 },
  { folder: 'small', longSide: 760, quality: 74 },
];
const BIG_ENOUGH = 1300; // a photo smaller than this does without the middle size

// Throws an Error with a message for people when something is wrong. Nothing has been written by then.
export async function addPhoto({ file, name, shows, root }) {
  if (!file || !name || !shows) throw new Error('Three things are needed: the photo, a short name, and what it shows. For example:\n  npm run photo -- "C:/Users/me/Pictures/IMG_1234.jpg" cricket27 "The whole team after the match"');
  if (!/^[a-z][a-z0-9]*$/.test(name)) throw new Error(`"${name}" can only have small letters and numbers, and starts with a letter. For example: cricket27`);
  if (shows.trim().length < 11) throw new Error('Say a little more about what the photo shows. Screen readers read it out.');

  const film = path.join(root, 'src/Photos/film');
  const list = path.join(root, 'src/data/photos.js');
  const text = fs.readFileSync(list, 'utf8');
  if (new RegExp(`^ {2}${name}: `, 'm').test(text) || fs.existsSync(path.join(film, `${name}.webp`))) {
    throw new Error(`There is already a photo called "${name}". Pick another name.`);
  }

  const upright = await openPhoto(file);
  const longest = Math.max(upright.info.width, upright.info.height);
  if (longest < 760) throw new Error(`This photo is only ${longest} pixels on its long side. It needs at least 760, and 1600 is best.`);
  let large;
  for (const { folder, longSide, quality } of SIZES) {
    if (folder === 'middle' && longest < BIG_ENOUGH) continue;
    fs.mkdirSync(path.join(film, folder), { recursive: true });
    const saved = await sharp(upright.data)
      .resize({ width: longSide, height: longSide, fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toFile(path.join(film, folder, `${name}.webp`));
    large ??= saved;
  }

  // its line goes in alphabetical order
  const line = `  ${name}: { w: ${large.width}, h: ${large.height}, alt: '${shows.trim().replace(/\\/g, '').replace(/'/g, '’')}' },`;
  const lines = text.split('\n');
  const isPhoto = l => /^ {2}[a-z0-9]+: \{/.test(l);
  const next = lines.findIndex(l => isPhoto(l) && l.trim().split(':')[0] > name);
  lines.splice(next < 0 ? lines.findLastIndex(isPhoto) + 1 : next, 0, line);
  fs.writeFileSync(list, lines.join('\n'));
  return { width: large.width, height: large.height };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, name, shows] = process.argv.slice(2);
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const { width, height } = await addPhoto({ file, name, shows, root });
    console.log(`\nDone. "${name}" is ${width} x ${height}. Use it in src/data/site.js, for example  photo: '${name}'\n`);
  } catch (error) {
    console.error(`\n${error.message}\n`);
    process.exitCode = 1;
  }
}
