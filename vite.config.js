import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

// Loads .env.local manually so the API handler can read STRIPE_SECRET_KEY in dev
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

// Dev-only middleware that serves files inside /api as serverless functions,
// mirroring how Vercel runs them in production.
const vercelApiPlugin = () => ({
  name: 'vercel-api-dev',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/')) return next();
      const route = req.url.split('?')[0].replace('/api/', '');
      if (!/^[a-z0-9-]+$/i.test(route)) return next(); // plain names only: no `..` walking out of /api
      const fnPath = path.resolve(process.cwd(), 'api', `${route}.js`);
      if (!fs.existsSync(fnPath)) return next();

      try {
        // Bust the import cache so edits to the API file are picked up without restart.
        // pathToFileURL is required on Windows — raw paths like C:\... aren't valid ESM URLs.
        const fnUrl = `${pathToFileURL(fnPath).href}?t=${Date.now()}`;
        const mod = await import(fnUrl);
        const handler = mod.default;

        // Collect request body
        let body = '';
        for await (const chunk of req) body += chunk;
        req.body = body ? JSON.parse(body) : {};

        // Polyfill Vercel's res.status().json() helpers
        res.status = code => { res.statusCode = code; return res; };
        res.json = data => {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
          return res;
        };

        await handler(req, res);
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        console.error(err);
        res.end(JSON.stringify({ error: 'Server error. See the terminal running npm run dev.' }));
      }
    });
  },
});

// Responsive images without a new dependency: import any photo with `?w=<width>`
// (e.g. `import hero from '../Photos/a.jpg?w=1200'`, or `query: '?w=360'` in import.meta.glob)
// and the build ships a WebP resized to that width, with the phone's EXIF rotation applied.
// The dev server serves the original file so it stays fast.
//
// Adding `&face` (used for the exec photos) cuts a square portrait around the face first, from
// the full-size original, so even a full-length photo becomes a sharp head-and-shoulders shot.
// The face position comes from that person's `face` entry in TEAM in src/data/site.js.
const SITE_DATA = path.resolve(process.cwd(), 'src/data/site.js');
const FACE_ZOOM = 2.8;   // crop width = face width x this (the face fills about a third of the circle)
const FACE_LIFT = 0.08;  // the face sits this fraction of the crop above centre, leaving room for shoulders

async function loadFaces() {
  const mod = await import(`${pathToFileURL(SITE_DATA).href}?t=${Date.now()}`);
  const faces = {};
  for (const m of mod.TEAM || []) if (m.photo && m.face) faces[m.photo] = m.face;
  return faces;
}

async function faceCrop(sharp, file, face) {
  const meta = await sharp(file).metadata();
  const turned = (meta.orientation || 1) >= 5; // EXIF says the phone was held sideways
  const W = turned ? meta.height : meta.width;
  const H = turned ? meta.width : meta.height;
  const side = Math.round(Math.min(W, H, (W * face.size * FACE_ZOOM) / 100));
  const cx = (W * face.x) / 100;
  const cy = (H * face.y) / 100 + side * FACE_LIFT;
  const left = Math.round(Math.min(Math.max(cx - side / 2, 0), W - side));
  const top = Math.round(Math.min(Math.max(cy - side / 2, 0), H - side));
  return { left, top, width: side, height: side };
}

const resizeImagesPlugin = () => {
  let isBuild = false;
  const PREFIX = '\0alsa-img:';
  return {
    name: 'alsa-resize-images',
    enforce: 'pre',
    configResolved(config) { isBuild = config.command === 'build'; },
    async resolveId(source, importer) {
      const m = source.match(/^(.*\.(?:jpe?g|png|webp))\?w=(\d+)(&face)?$/i);
      if (!m) return null;
      const resolved = await this.resolve(m[1], importer, { skipSelf: true });
      return resolved ? `${PREFIX}${resolved.id}?w=${m[2]}${m[3] || ''}` : null;
    },
    async load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const [file, query] = id.slice(PREFIX.length).split('?w=');
      const width = Number.parseInt(query, 10);
      const wantsFace = query.endsWith('&face');
      const face = wantsFace ? (await loadFaces())[path.basename(file)] : null;
      if (wantsFace) this.addWatchFile(SITE_DATA);
      // dev: serve the original, unless a face crop is needed (then crop it here too, so the
      // committee sees the same portrait in `npm run dev` as on the live site)
      if (!isBuild && !face) return `export default ${JSON.stringify('/@fs/' + file.replace(/^\/+/, ''))};`;
      const { default: sharp } = await import('sharp');
      let img = sharp(file).rotate();
      if (face) img = img.extract(await faceCrop(sharp, file, face));
      const source = await img
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 76, effort: 5 })
        .toBuffer();
      if (!isBuild) return `export default ${JSON.stringify(`data:image/webp;base64,${source.toString('base64')}`)};`;
      const name = `${path.basename(file).replace(/\.[^.]+$/, '').replace(/\s+/g, '-')}-${width}${face ? '-face' : ''}.webp`;
      const ref = this.emitFile({ type: 'asset', name, source });
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
  };
};

export default defineConfig({
  plugins: [
    react(),
    vercelApiPlugin(),
    resizeImagesPlugin(),
    // Auto-compresses the remaining images on build. The resized WebPs above are already
    // encoded, so they are skipped here rather than compressed twice.
    ViteImageOptimizer({
      exclude: /\.webp$/i,
      jpg: { quality: 75 },
      jpeg: { quality: 75 },
      png: { quality: 80 },
      webp: { quality: 75 },
    }),
  ],
  // The dev server only answers this computer. To test on a phone, run `npm run dev:phone` on a network you trust.
});
