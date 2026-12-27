// Movie film that hangs along any path, lit from behind, and never stops running.
// It is drawn with WebGL 2 (the shaders are in filmShaders.js), so the holes, the gold edge print and the photos stay sharp while they move.
// Sizes on the film are real film millimetres. `mm` on a strip turns them into pixels.
import { SMEAR_F, SMEAR_V, FRAG, VERT } from './filmShaders';
import { clamp, onResize, whileSeen } from '../utils/dom';

// turns a list of points into something you can ask "where is the film after this many pixels, and which way does it point?"
function along(pts) {
  const S = [0];
  for (let i = 1; i < pts.length; i++)
    S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const D = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  });
  let i = 0;
  return {
    L: S[S.length - 1],
    at(s) {
      while (i < S.length - 2 && S[i + 1] < s) i++;
      while (i > 0 && S[i] > s) i--;
      const t = (s - S[i]) / (S[i + 1] - S[i]),
        a = pts[i],
        b = pts[i + 1],
        d = D[i],
        e = D[i + 1],
        x = d[0] + (e[0] - d[0]) * t,
        y = d[1] + (e[1] - d[1]) * t,
        m = Math.hypot(x, y);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, x / m, y / m];
    },
  };
}
export const curve = (from, to, f, n = 90) =>
  along(Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n)));

// strip width, picture along the film, picture across it, one frame to the next
const TALL = [35, 17.8, 26.2, 19];
const RUN = 3.5,
  N = 24,
  mod = (k, n) => ((k % n) + n) % n,
  heavy = t => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  easeOut = t => 1 - (1 - t) ** 4;

const way = s => Math.sign(s.speed || s.way || 1);

// A slow device gets a lighter film, one step at a time: less sharp, then half as many pictures a second and no smear,
// and in the end a film that stands still. `sharp` is a share of the full sharpness, `gap` the least time between two
// pictures, and `late` what is too long, both in milliseconds.
const EFFORTS = [
  { sharp: 1, gap: 12, late: 22 },
  { sharp: 0.7, gap: 12, late: 22 },
  { sharp: 0.5, gap: 28, late: 45 },
  { sharp: 0.5, gap: 28, late: Infinity, still: true },
];
const MOST = 4.6e6; // pixels in the whole picture, however big the screen is
// Where to start. Few browsers tell how much memory there is; the others start with everything, and are timed as well.
const firstEffort = () => {
  const memory = navigator.deviceMemory || 8;
  if (memory <= 2) return 2;
  return memory <= 4 || (navigator.hardwareConcurrency || 8) <= 2 ? 1 : 0;
};
// Hangs film in `host` until `signal` aborts. Returns null when the browser cannot draw it.
// layout(width, height) says how it hangs, in pixels: {
//   strips: from the back to the front, each { frames, path, mm, speed, turn, ... } (hero.js shows all of it)
//   spot:   [x, y, half width, half height] of the lamp behind it
//   dusk:   [x, y, from, to] the direction the light comes from, and where it starts and is full
//   split:  optional [x, y, distance]: a line between two parts of the picture that smear on their own
// }
export function film(host, { layout, signal, allowed = () => true, onLost = () => {} }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true, // without a real graphics card the plain strips run better
  });
  if (!gl) return null;
  host.prepend(canvas);
  const program = (v, f, names) => {
    const p = gl.createProgram();
    for (const [t, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    names.forEach((n, k) => gl.bindAttribLocation(p, k, n));
    gl.linkProgram(p);
    return p;
  };
  const later = gl.getExtension('KHR_parallel_shader_compile');
  let main, // draws the film
    smear, // blurs it while it runs fast
    mainAt = null,
    smearAt = null;
  const mesh = new Float32Array((N + 1) * 10),
    meshBuf = gl.createBuffer(),
    full = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, full);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.byteLength, gl.DYNAMIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const bindMesh = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
    [
      [2, 0],
      [2, 8],
      [1, 16],
    ].forEach(([n, o], k) => {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, n, gl.FLOAT, false, 20, o);
    });
  };
  const css = getComputedStyle(host),
    dab = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgb = n => {
    dab.fillStyle = css.getPropertyValue(n).trim() || '#000';
    dab.fillRect(0, 0, 1, 1);
    return [...dab.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255);
  };
  const tint = () => {
    if (!mainAt) return;
    gl.useProgram(main);
    for (const n of ['film', 'ink', 'cold', 'warm', 'hot']) gl.uniform3fv(mainAt[n], rgb('--f-' + n));
  };
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const upload = (unit, textures, img, mips) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (mips) {
      gl.generateMipmap(gl.TEXTURE_2D);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
  };
  // the smear needs the finished picture first, so it is drawn off screen while the film runs fast
  let room = null;
  const offscreen = () => {
    const w = canvas.width,
      h = canvas.height;
    if (room?.w === w && room.h === h) return room.f;
    if (room) {
      gl.deleteTexture(room.t);
      gl.deleteFramebuffer(room.f);
    }
    const t = gl.createTexture(),
      f = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    room = { w, h, t, f };
    return f;
  };

  let width = 0,
    height = 0,
    dpr = 1,
    scene = null,
    stopped = false,
    strips = [],
    raf = 0,
    last = 0,
    rate = 0,
    slow = false,
    seen = false,
    drag = null,
    effort = firstEffort(),
    times = [],
    idle = 17, // how long the screen takes for a picture when there is nothing to draw
    power = 0,
    opened = 0,
    blur = [0, 0],
    axis = [
      [0, 1],
      [0, 1],
    ],
    aim = [0, 0],
    to = [0, 0];
  const textures = new Map(),
    jobs = []; // one photo or one edge print is handed to the graphics card per frame, so nothing stutters
  const slot = f => {
    if (textures.has(f)) return textures.get(f);
    const t = { photo: gl.createTexture(), edge: gl.createTexture(), at: 0, asked: false, cut: [0, 0, 1, 1] };
    textures.set(f, t);
    upload(0, t.photo, new ImageData(1, 1));
    upload(1, t.edge, new ImageData(1, 1));
    return t;
  };
  // photos are fetched only when their frame is about to come into view, in the size this screen needs
  function fetchPhoto(t, f, s) {
    if (t.asked || !f.src) return;
    t.asked = true;
    const wide = (s.turn ? s.geo[2] : s.geo[1]) * s.mm * dpr,
      want = s.turn ? s.geo[2] / s.geo[1] : 1.5;
    fetch(f.src(wide), { priority: 'low' })
      .then(r => (r.ok ? r.blob() : Promise.reject()))
      .then(b => createImageBitmap(b))
      .then(img => {
        const { width: w, height: h } = img,
          i = Math.min(1, (want * h) / w),
          j = Math.min(1, w / h / want);
        t.cut = [(1 - i) * (f.x ?? 0.5), (1 - j) * (f.y ?? 0.5), i, j];
        jobs.push(() => {
          upload(0, t.photo, img, true);
          img.close();
          t.at = performance.now();
        });
        wake();
      })
      .catch(() => {});
  }
  // small gold lettering along the edge, the way film makers print it
  function print(t, f, s, k) {
    const h = Math.round(1.44 * s.mm * dpr),
      w = Math.min(2048, Math.round(s.geo[3] * s.mm * dpr)),
      as = w + ' ' + h;
    if (h < 9 || t.as === as) return;
    t.as = as;
    jobs.push(() => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h * 2;
      const x = c.getContext('2d'),
        z = h * 0.8;
      x.fillStyle = '#fff';
      x.textBaseline = 'alphabetic';
      const base = h * 0.78,
        tri = (a, b) => {
          x.beginPath();
          x.moveTo(a, b - z * 0.62);
          x.lineTo(a + z * 0.5, b - z * 0.31);
          x.lineTo(a, b);
          x.fill();
        };
      const word = f.edge || 'ALSA';
      x.font = `600 ${/[\u0b80-\u0dff]/.test(word) ? z * 0.72 : z}px Yaldevi, sans-serif`;
      const n = String(k + 1),
        nx = w * 0.62,
        one = s.flip ? h : 0,
        two = h - one;
      x.fillText(word, w * 0.06, one + base);
      x.font = `600 ${z}px Yaldevi, sans-serif`;
      tri(nx - z * 0.75, one + base);
      x.fillText(n, nx, one + base);
      x.fillText(n + 'A', w * 0.12, two + base);
      tri(w * 0.12 - z * 0.75, two + base);
      if (s.stops)
        for (let i = 0, b = h * 0.3, a = w * 0.303; i < 11; i++)
          for (const r of [0, 1])
            if ((Math.imul(k * 31 + i * 7 + r * 13 + 5, 2654435761) >>> 24) % 5 > 1)
              x.fillRect(a + i * b * 1.25, one + h * (0.24 + r * 0.31), b, h * 0.26);
      upload(1, t.edge, c);
    });
  }
  function draw(now) {
    const fast = effort < 2 && Math.max(...blur) > 1.2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fast ? offscreen() : null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(main);
    bindMesh();
    gl.uniform2f(mainAt.size, width, height);
    gl.uniform1f(mainAt.power, power);
    gl.uniform4f(mainAt.spot, scene.spot[0] + aim[0], scene.spot[1] + aim[1], scene.spot[2], scene.spot[3]);
    gl.uniform4fv(mainAt.dusk, scene.dusk);
    gl.uniform1f(mainAt.size0, width);
    let busy = false;
    for (const s of strips) {
      const step = s.step,
        n = s.frames.length,
        k0 = Math.floor(s.pos / step),
        k1 = Math.floor((s.pos + s.path.L) / step),
        pad = s.shade ? 5 : 0,
        half = (s.geo[0] / 2 + pad) * s.mm;
      gl.uniform4fv(mainAt.g, s.geo);
      gl.uniform1f(mainAt.shade, s.shade || 0);
      gl.uniform1f(mainAt.solid, s.stops ? 1 : 0);
      gl.uniform1f(mainAt.turn, s.turn ? 1 : 0);
      for (let k = k0 - 2; k <= k1 + 2; k++) {
        const i = mod(k, n),
          f = s.frames[i],
          t = slot(f);
        print(t, f, s, f.no ?? i);
        fetchPhoto(t, f, s);
      }
      for (let k = k0; k <= k1; k++) {
        const t = slot(s.frames[mod(k, n)]),
          shown = t.at ? Math.min(1, (now - t.at) / 450) : 0;
        if (t.at && shown < 1) busy = true;
        for (let j = 0; j <= N; j++) {
          const mmx = (s.geo[3] * j) / N,
            [x, y, c, d] = s.path.at(k * step + mmx * s.mm - s.pos),
            sheen = s.sheen ? s.sheen(y / height, x / width) : 0;
          mesh.set(
            [
              x + d * half,
              y - c * half,
              mmx,
              -pad,
              sheen,
              x - d * half,
              y + c * half,
              mmx,
              s.geo[0] + pad,
              sheen,
            ],
            j * 10,
          );
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh);
        gl.uniform1f(mainAt.shown, shown);
        gl.uniform4fv(mainAt.cut, t.cut);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t.photo);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, t.edge);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (N + 1) * 2);
      }
    }
    if (fast) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(smear);
      gl.bindBuffer(gl.ARRAY_BUFFER, full);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, room.t);
      gl.uniform1i(smearAt.pic, 2);
      gl.uniform2f(smearAt.byA, (axis[0][0] * blur[0]) / width, (-axis[0][1] * blur[0]) / height);
      gl.uniform2f(smearAt.byB, (axis[1][0] * blur[1]) / width, (-axis[1][1] * blur[1]) / height);
      const c = scene.split;
      gl.uniform4f(smearAt.split, c ? c[0] * width : 0, c ? c[1] * height : 0, c ? c[2] : -1, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return busy;
  }
  const moves = () => allowed() && !EFFORTS[effort].still;
  // Does this device keep up? It is judged by forty pictures, or by a second's worth when they come slowly. If half of
  // them are late the film gets a step lighter, and two steps when they are very late.
  function time(ms, now) {
    if (!opened || now - opened < 800 || drag || !moves()) return;
    times.push(ms);
    if (times.length < 40 && (times.length < 5 || times.reduce((sum, t) => sum + t) < 1000)) return;
    const usual = times.sort((a, b) => a - b)[times.length >> 1];
    const late = Math.max(EFFORTS[effort].late, idle * 1.4);
    times = [];
    if (usual < late) return;
    effort = Math.min(EFFORTS.length - 1, effort + (usual > 3 * late ? 2 : 1));
    size();
  }
  // a push moves a strip by so many pixels on top of its own slow run
  const push = (s, by, ms, ease = heavy) => s.pushes.push({ by, ms, ease, t: 0, e: 0 });
  function tick(now) {
    if (now - last < EFFORTS[effort].gap) {
      raf = requestAnimationFrame(tick); // sixty pictures a second are enough, also on a faster screen
      return;
    }
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    time(now - last, now);
    last = now;
    const run = moves() && !drag && opened,
      top = [0, 0];
    let settling = false;
    rate += ((run ? (slow ? 0.3 : 1) : 0) - rate) * Math.min(1, dt * 5);
    if (opened) {
      const t = now - opened;
      power = allowed()
        ? clamp(t < 90 ? (t / 90) * 0.55 : t < 170 ? 0.3 : 0.3 + easeOut(clamp((t - 170) / 700)) * 0.7)
        : 1;
    } // the lamp catches, dips, then burns steady
    for (let k = 0; k < 2; k++) aim[k] += (to[k] - aim[k]) * Math.min(1, dt * 4);
    for (const s of strips) {
      let by = (s.speed * rate + (s.fling || 0)) * dt;
      if (s.fling) {
        s.fling *= Math.exp(-dt * 3);
        if (Math.abs(s.fling) < 3) s.fling = 0;
      }
      s.pushes = s.pushes.filter(p => {
        p.t += dt * 1000;
        const e = p.ease(clamp(p.t / p.ms));
        by += p.by * (e - p.e);
        p.e = e;
        return p.t < p.ms;
      });
      if (s.stops && opened && !s.pushes.length && drag?.s !== s) {
        const home = Math.round((s.pos + s.rest + (s.fling || 0) * 0.3) / s.step) * s.step - s.rest;
        s.fling = 0;
        by = (home - s.pos) * Math.min(1, dt * 7);
        if (Math.abs(home - s.pos) > 0.3) settling = true;
      } // some strips stop only on a whole frame
      s.pos += by;
      top[s.zone || 0] = Math.max(top[s.zone || 0], Math.abs(by / dt));
    }
    blur = blur.map((b, k) => b + (Math.min(70, top[k] * 0.0135) - b) * Math.min(1, dt * 24));
    jobs.shift()?.();
    const busy =
      draw(now) ||
      jobs.length ||
      drag ||
      rate > 0.002 ||
      power < 1 ||
      Math.max(...blur) > 0.5 ||
      Math.hypot(to[0] - aim[0], to[1] - aim[1]) > 0.5 ||
      settling ||
      strips.some(s => s.fling || s.pushes.length);
    raf = seen && !document.hidden && busy ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (!raf && width && mainAt && !stopped) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function size() {
    host.dataset.effort = effort;
    if (!mainAt) return;
    const r = host.getBoundingClientRect(),
      full = Math.min(2, devicePixelRatio || 1, Math.sqrt(MOST / (r.width * r.height))),
      d = Math.min(full, Math.max(0.6, full * EFFORTS[effort].sharp));
    if (!r.width || (r.width === width && r.height === height && d === dpr)) return;
    const old = strips;
    width = r.width;
    height = r.height;
    dpr = d;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scene = layout(width, height);
    strips = scene.strips.map((s, k) => {
      const geo = s.geo || TALL,
        step = geo[3] * s.mm,
        o = old[k],
        rest = s.rest || 0;
      return {
        speed: 0,
        pushes: [],
        ...s,
        geo,
        step,
        rest,
        pos: o
          ? s.stops
            ? Math.round((o.pos + o.rest) / o.step) * step - rest
            : (o.pos / o.mm) * s.mm
          : -rest - (moves() && !opened ? way(s) * step * RUN : 0),
      };
    });
    for (const s of strips) axis[s.zone || 0] = s.path.at(s.path.L / 2).slice(2);
    if (!opened) open();
    wake();
  }
  // wait for the first photos (never longer than a second), then the lamp comes on and the film runs in
  let waiting = false;
  function open() {
    if (waiting) return;
    waiting = true;
    const t0 = performance.now();
    const look = () => {
      if (stopped) return;
      const ready = [...textures.values()].filter(t => t.at).length;
      if (ready >= Math.min(5, textures.size) || performance.now() - t0 > 1000) {
        opened = performance.now();
        if (moves()) strips.forEach(s => push(s, way(s) * s.step * RUN, 1500, easeOut));
        host.dataset.on = '';
        wake();
      } else {
        wake();
        setTimeout(look, 40);
      }
    };
    look();
  }
  const refit = () => {
    width = 0;
    size();
  };
  onResize(host, size, signal);
  whileSeen(
    host,
    now => {
      seen = now;
      if (seen) wake();
    },
    signal,
  );
  signal.addEventListener('abort', () => {
    stopped = true;
    cancelAnimationFrame(raf);
    canvas.remove();
    delete host.dataset.on;
    host.classList.remove('held');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden && seen) wake();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextlost',
    e => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      onLost();
    },
    { signal },
  );

  // scrolling the page pulls the film along a little
  let y0 = scrollY;
  addEventListener(
    'scroll',
    () => {
      const by = scrollY - y0;
      y0 = scrollY;
      if (seen && !drag && moves()) {
        for (const s of strips) if (!s.stops) s.pos += by * 0.4 * way(s);
        wake();
      }
    },
    { signal, passive: true },
  );

  // hold it, pull it, throw it
  const near = e => {
    const r = host.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    let best = null;
    for (const s of strips)
      for (let k = 0; k <= 40; k++) {
        const [a, c, i, j] = s.path.at((s.path.L * k) / 40),
          d = Math.hypot(a - x, c - y);
        if (!best || d < best.d) best = { d, s, i, j };
      }
    return best;
  };
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    host.addEventListener(
      'pointerleave',
      () => {
        slow = false;
        to = [0, 0];
        wake();
      },
      { signal },
    );
    host.addEventListener(
      'pointermove',
      e => {
        if (!scene || !moves()) return;
        const r = host.getBoundingClientRect();
        slow = (e.clientX - r.left) * scene.dusk[0] + (e.clientY - r.top) * scene.dusk[1] > scene.dusk[3];
        to = [(e.clientX - r.left - scene.spot[0]) * 0.35, (e.clientY - r.top - scene.spot[1]) * 0.35];
        wake();
      },
      { signal },
    );
  }
  host.addEventListener(
    'pointerdown',
    e => {
      if (e.button || !strips.length) return;
      const n = near(e);
      drag = {
        ...n,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        from: n.s.pos,
        t: e.timeStamp,
        was: 0,
        v: 0,
        on: false,
      };
    },
    { signal },
  );
  host.addEventListener(
    'pointermove',
    e => {
      if (!drag || e.pointerId !== drag.id) return;
      const by = (e.clientX - drag.x) * drag.i + (e.clientY - drag.y) * drag.j;
      if (!drag.on) {
        if (Math.abs(by) < 6) return;
        drag.on = true;
        host.setPointerCapture(e.pointerId);
        host.classList.add('held');
        drag.s.fling = 0;
        drag.s.pushes = [];
      }
      const dt = Math.max(1, e.timeStamp - drag.t);
      drag.v = drag.v * 0.6 - ((by - drag.was) / dt) * 400;
      drag.was = by;
      drag.t = e.timeStamp;
      drag.s.pos = drag.from - by;
      wake();
    },
    { signal },
  );
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    host.classList.remove('held');
    if (d.on && moves() && e.timeStamp - d.t < 90) d.s.fling = clamp(d.v, -3200, 3200);
    wake();
  };
  host.addEventListener('pointerup', drop, { signal });
  host.addEventListener('pointercancel', drop, { signal });
  host.addEventListener(
    'keydown',
    e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d || e.target !== host) return;
      e.preventDefault();
      pull(d, 520, easeOut);
    },
    { signal },
  );
  // move every strip by whole frames, each its own way
  function pull(frames, ms = 1000, ease = heavy) {
    for (const s of strips) {
      const by = frames * s.step * way(s);
      if (moves()) push(s, by, ms, ease);
      else s.pos += by;
    }
    wake();
  }
  // the film's part in the rhythm of the opening: one frame on, unless it stands still
  const advance = ms => {
    if (moves()) pull(1, ms);
  };
  // the graphics card gets ready in the background, so the page answers straight away. Meanwhile the screen is timed: a
  // phone that saves its battery shows thirty pictures a second whatever is on them, and that is not the film's fault
  const waits = [];
  let before = 0;
  const begin = now => {
    if (stopped) return;
    if (before) waits.push(now - before);
    before = now;
    if (
      waits.length < 5 ||
      (later &&
        !gl.isContextLost() &&
        !(
          gl.getProgramParameter(main, later.COMPLETION_STATUS_KHR) &&
          gl.getProgramParameter(smear, later.COMPLETION_STATUS_KHR)
        ))
    )
      return requestAnimationFrame(begin);
    idle = Math.min(...waits);
    if (!gl.getProgramParameter(main, gl.LINK_STATUS) || !gl.getProgramParameter(smear, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(main), gl.getProgramInfoLog(smear));
      return onLost();
    }
    const at = (p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));
    smearAt = at(smear, ['pic', 'byA', 'byB', 'split']);
    mainAt = at(main, [
      'size',
      'photo',
      'edge',
      'g',
      'cut',
      'spot',
      'dusk',
      'film',
      'ink',
      'cold',
      'warm',
      'hot',
      'shown',
      'turn',
      'power',
      'shade',
      'size0',
      'solid',
    ]);
    gl.useProgram(main);
    gl.uniform1i(mainAt.photo, 0);
    gl.uniform1i(mainAt.edge, 1);
    tint();
    size();
  };
  // a moment later, so a tap in the first second never has to wait for all of it
  setTimeout(() => {
    if (stopped) return;
    main = program(VERT, FRAG, ['at', 'q', 'bend']);
    smear = program(SMEAR_V, SMEAR_F, ['at']);
    requestAnimationFrame(begin);
  });
  return { wake, refit, advance };
}
