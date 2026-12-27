// One photo from src/data/photos.js, always sharp and never bigger than it needs to be.
// `sizes` says how wide it is shown on a laptop, `phone` how wide on a phone (in hundredths of the screen), and
// `x` and `y` (in %) which part to keep when it is cropped.
import { PHOTOS } from '../data/photos';
import { middlePhotoUrl, photoUrl, smallPhotoUrl, TINY, tinyPhotoUrl } from '../utils/photoUrl';

export default function Photo({ name, sizes = '40vw', phone = 92, x, y, ...rest }) {
  const { w, h, alt } = PHOTOS[name];
  const widthAt = longSide => Math.round(longSide * Math.min(1, w / h));
  const files = [
    [tinyPhotoUrl(name), Math.min(TINY, widthAt(760))],
    [smallPhotoUrl(name), widthAt(760)],
    [middlePhotoUrl(name), widthAt(1120)],
    [photoUrl(name), w],
  ];
  return (
    <img
      src={smallPhotoUrl(name)}
      srcSet={files.filter(([url]) => url).map(([url, width]) => `${url} ${width}w`).join(', ')}
      // A phone with three dots to the pixel gets the photo for two: nobody sees it, and it is half the download.
      sizes={`(max-width: 699px) and (min-resolution: 2.5dppx) ${Math.round(phone * 0.66)}vw, (max-width: 699px) ${phone}vw, ${sizes}`}
      width={w}
      height={h}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={x === undefined && y === undefined ? undefined : { objectPosition: `${x ?? 50}% ${y ?? 50}%` }}
      {...rest}
    />
  );
}
