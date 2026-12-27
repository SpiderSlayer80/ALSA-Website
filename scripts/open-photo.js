// Opens a photo for `npm run photo` and `npm run portrait`, the right way up. Phones save some lying on their side.
// Throws an Error with a message for people when that does not work.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export async function openPhoto(file) {
  if (!fs.existsSync(file)) throw new Error(`There is no file at ${file}`);
  try {
    return await sharp(file).rotate().toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error(`${path.basename(file)} could not be opened. If it is an iPhone photo (HEIC), save it as a JPG first.`);
  }
}
