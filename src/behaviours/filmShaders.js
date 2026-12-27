// The drawing instructions film.js gives to the graphics card (GLSL, for WebGL 2).
// VERT and FRAG draw one frame of film: the strip, its holes, the gold print on the edge, the photo and the light.
// SMEAR_V and SMEAR_F blur the finished picture along the way it moves while the film runs fast.
export const VERT = `#version 300 es
in vec2 at, q; in float bend; uniform vec2 size; out vec2 a, p; out float b;
void main() { a = at; p = q; b = bend; gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.); }`;
export const FRAG = `#version 300 es
precision highp float; in vec2 a, p; in float b; out vec4 o;
uniform sampler2D photo, edge; uniform vec4 g, cut, spot, dusk; uniform vec3 film, ink, cold, warm, hot; uniform float shown, turn, power, shade, size0, solid;
float box(vec2 q, vec2 h, float r) { q = abs(q) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float wide(float v) { return max(length(vec2(dFdx(v), dFdy(v))), 1e-4); }
float grain(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
void main() {
  // how much light reaches this spot: none in the dark part, most of it near the lamp
  float lit = smoothstep(dusk.z, dusk.w, dot(a, dusk.xy)) * power; vec2 away = (a - spot.xy) / spot.zw; float near = exp(-dot(away, away)), beam = lit * (.42 + .58 * near);
  vec3 lamp = cold * (1. - smoothstep(.02, .08, beam)) + warm * smoothstep(.04, .18, beam); lamp = mix(lamp, hot, smoothstep(.6, 1.02, beam)); // blue fades into shadow, then gold comes up, then cream: never the grey in between
  lamp += grain(a) * .012;
  float S = g.x, lip = min(p.y, S - p.y), u = wide(p.y);
  float hole = box(vec2(mod(p.x, 4.75) - 2.375, lip - 2.62), vec2(.98, 1.2), .46), open = clamp(.5 - hole / u, 0., 1.);
  vec3 c = film * mix(.92, 1.12, near * lit) + vec3(.55, .66, 1.) * b * (.03 + .13 * lit);               // the film, and the sheen where it bends
  c += lamp * beam * (.34 * exp(-max(hole, 0.) * 7.) + .20 * exp(-lip * 6.));                            // light creeping round the holes and the rim
  if (lip < 1.44) { float v = p.y < S * .5 ? p.y / 1.44 * .5 : .5 + (p.y - S + 1.44) / 1.44 * .5; c = mix(c, mix(ink * .2 + film * .75, ink, lit), texture(edge, vec2(p.x / g.w, v)).a); }
  vec2 q = vec2(p.x - g.w * .5, p.y - S * .5); float f = box(q, g.yz * .5, .5);
  vec2 uv = turn > .5 ? vec2(.5 - q.y / g.z, .5 + q.x / g.y) : vec2(.5 + q.x / g.y, .5 + q.y / g.z);
  vec3 pic = texture(photo, cut.xy + uv * cut.zw).rgb; pic = pic * (.93 + .15 * near) + vec3(1., .95, .84) * b * .05;
  float seen = shown * smoothstep(.12, .8, lit); vec3 empty = mix(film * 1.5, cold, (.42 + .5 * smoothstep(-.9, .35, (dot(a, dusk.xy) - dusk.z) / size0)));
  c = mix(c, mix(empty, pic, seen), clamp(.5 - f / u, 0., 1.));
  float body = clamp(lip / u + .5, 0., 1.) * mix(max(.62, solid), 1., smoothstep(0., .4, lit)), through = mix(.55, 1., smoothstep(0., .3, lit));
  o = (vec4(c, 1.) * (1. - open) + vec4(lamp, 1.) * through * open) * body;
  if (lip < 0.) o.a = max(o.a, shade * exp(lip * (p.y < 0. ? 1.5 : .62)) * smoothstep(0., .4, lit + .15)); // the shadow a strip throws on the one behind it
}`;
// when the film runs fast it smears along its own direction, like anything a camera catches moving
export const SMEAR_V = `#version 300 es
in vec2 at; out vec2 t; void main() { t = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`;
export const SMEAR_F = `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform sampler2D pic; uniform vec2 byA, byB; uniform vec4 split;
void main() { vec2 by = dot(vec2(t.x, 1. - t.y), split.xy) < split.z ? byB : byA; vec4 s = vec4(0.); float w = 0.; for (int i = 0; i < 19; i++) { float k = (float(i) + .5) / 19. - .5, z = 1. - abs(k) * 1.1; s += texture(pic, t + by * k) * z; w += z; } o = s / w; }`;
