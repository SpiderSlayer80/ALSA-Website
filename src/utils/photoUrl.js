// Where the photos on the film are: src/Photos/film/ has them large, and its folders middle/ and small/ have them smaller.
const large = import.meta.glob('../Photos/film/*.webp', { eager: true, import: 'default', query: '?url' });
const middle = import.meta.glob('../Photos/film/middle/*.webp', { eager: true, import: 'default', query: '?url' });
const small = import.meta.glob('../Photos/film/small/*.webp', { eager: true, import: 'default', query: '?url' });
// The build makes the smallest ones itself, for photos that stand two or three next to each other on a phone.
export const TINY = 440;
const tiny = import.meta.glob('../Photos/film/small/*.webp', { eager: true, import: 'default', query: '?w=440' });

export const photoUrl = name => large[`../Photos/film/${name}.webp`];
export const middlePhotoUrl = name => middle[`../Photos/film/middle/${name}.webp`]; // undefined when the photo is not big enough
export const smallPhotoUrl = name => small[`../Photos/film/small/${name}.webp`];
export const tinyPhotoUrl = name => tiny[`../Photos/film/small/${name}.webp`];
