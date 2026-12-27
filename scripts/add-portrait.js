// Adds somebody's photo to the credits ("Made by students, between lectures"):
//   npm run portrait -- "path/to/photo.jpg" Binuk 51 52 21
//
// The name is the one in TEAM (src/data/site.js); that is how the page finds the photo. The three numbers say where the
// face is, in % of the photo: how far from the left, how far from the top, and how wide it is. With them every face
// comes out the same size. Without them the top middle of the photo is used. Run it again to replace a photo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { openPhoto } from './open-photo.js';
import { portraitFile } from '../src/utils/portraitFile.js';

const WIDTH = 480;
const TALL = 1.25; // height for every bit of width
const FACE = 0.4; // how much of the width the face takes
const EYES = 0.45; // how far down the middle of the face is

const between = (value, most) => Math.round(Math.min(Math.max(0, value), Math.max(0, most)));

// Throws an Error with a message for people when something is wrong. Nothing has been written by then.
export async function addPortrait({ file, name, face, root }) {
  if (!file || !name) throw new Error('Two things are needed: the photo and the name in TEAM. For example:\n  npm run portrait -- "C:/Users/me/Pictures/IMG_1234.jpg" Binuk 51 52 21');
  if (!portraitFile(name)) throw new Error(`"${name}" has no letters in it.`);
  if (face && (face.length !== 3 || face.some(n => !(n > 0 && n < 100)))) {
    throw new Error('Give all three numbers for the face, each between 0 and 100: from the left, from the top, and how wide.');
  }

  const upright = await openPhoto(file);
  const { width: w, height: h } = upright.info;
  const [x, y, size] = face ?? [50, 30, 100 * FACE];
  const width = Math.floor(Math.min((w * size) / 100 / FACE, w, h / TALL));
  const height = Math.floor(width * TALL);

  const to = path.join(root, 'src/Photos/team');
  fs.mkdirSync(to, { recursive: true });
  await sharp(upright.data)
    .extract({
      left: between((w * x) / 100 - width / 2, w - width),
      top: between((h * y) / 100 - height * EYES, h - height),
      width,
      height,
    })
    .resize({ width: WIDTH, height: WIDTH * TALL })
    .webp({ quality: 80, effort: 5 })
    .toFile(path.join(to, `${portraitFile(name)}.webp`));
  return { across: width };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, name, ...numbers] = process.argv.slice(2);
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const { across } = await addPortrait({ file, name, face: numbers.length ? numbers.map(Number) : undefined, root });
    console.log(`Saved ${name}'s photo.${across < 300 ? ' The face is small in this one, so it will look a little soft.' : ''}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
