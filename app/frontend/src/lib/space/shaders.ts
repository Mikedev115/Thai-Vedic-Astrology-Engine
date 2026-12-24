// The programs of the graphics card. Colours leave them multiplied by their alpha.
import { RING_FROM, RING_SIZE, RING_TO } from './surfaces'

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`

const NOISE = `
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`

/* The Milky Way, painted once into a picture of the whole sky. */
export const FILL = `${HEAD}
out vec2 at;
void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0, 1); }`
export const MILKY = `${HEAD}${NOISE}
in vec2 at; out vec4 colour;
uniform vec3 pole, middle; // of the galaxy
void main() {
  float a = at.x * 6.2831853, b = (at.y - .5) * 3.14159265;
  vec3 d = vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a));
  float h = dot(d, pole), c = max(dot(d, middle), 0.);
  float wide = mix(.13, .24, pow(c, 5.));
  float glow = exp(-h * h / (wide * wide)) * (.35 + .9 * pow(c, 3.));
  float cloud = fbm(d * 5. + 3.), dust = fbm(d * 9. + 20.);
  glow *= .35 + 1.1 * cloud;
  glow *= 1. - .85 * exp(-h * h / .0035) * smoothstep(.38, .62, dust);
  vec3 tint = mix(vec3(.56, .66, .95), vec3(1., .83, .64), pow(c, 2.) * .8);
  colour = vec4(tint * glow * .34 + vec3(.004, .006, .014), 1);
}`
export const SKY = `${HEAD}
in vec2 at; out vec4 colour;
uniform sampler2D picture; uniform vec3 right, up, back; uniform vec3 lens; uniform float shown;
void main() {
  vec2 p = at * 2. - 1.;
  vec3 d = normalize(right * p.x * lens.x + up * (p.y - lens.z) * lens.y - back);
  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
  colour = vec4(textureLod(picture, uv, 0.).rgb * shown, 1);
}`

/* Stars: points as large as they are bright. */
export const STAR = `${HEAD}
layout(location = 0) in vec4 star; // place, magnitude
layout(location = 1) in vec3 tint;
uniform mat4 camera; uniform vec3 eye, back; uniform float far, ratio, shown;
out vec4 look;
void main() {
  // Far stars go with the eye. Those of the figures hang on a globe about the zodiac.
  vec3 p = far > .5 ? eye + star.xyz * 60. : star.xyz;
  gl_Position = camera * vec4(p, 1);
  float bright = pow(10., -.17 * star.w);
  float size = clamp(1.5 + 4.2 * bright, 1.7, 8.) * (far > .5 ? 1. : 1.55);
  gl_PointSize = size * ratio * 1.5;
  float near = far > .5 ? 1. : mix(1., smoothstep(.25, -.35, dot(normalize(star.xyz), back)), shown);
  look = vec4(tint, clamp(.34 + bright * 1.2, 0., 1.) * near);
}`
export const STAR_INK = `${HEAD}
in vec4 look; out vec4 colour;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = (smoothstep(1., .0, d) * .55 + smoothstep(.55, .25, d) * .7) * look.a;
  colour = vec4(look.rgb * a, a * .4);
}`

/* Lines as ribbons of a width in pixels. One instance is one piece. */
export const LINE = `${HEAD}
layout(location = 0) in vec4 a; // place, how far along (0-1)
layout(location = 1) in vec4 b;
layout(location = 2) in vec4 ink;
layout(location = 3) in vec2 shape; // width, kind: 0 plain, 1 light that runs, 2 dashes, 3 plain and faded in front, 4 only from outside, 5 light that runs, softer
uniform mat4 camera; uniform vec3 eye, back; uniform vec2 size; uniform float ratio, shown;
out vec4 tint; out vec3 way; flat out float kind;
void main() {
  vec4 p = a, q = b;
  float dp = dot(p.xyz - eye, -back), dq = dot(q.xyz - eye, -back);
  const float near = .06;
  if (dp < near && dq < near) { gl_Position = vec4(2, 2, 2, 1); return; }
  if (dp < near) p = mix(p, q, (near - dp) / (dq - dp));
  else if (dq < near) q = mix(q, p, (near - dq) / (dp - dq));
  vec4 P = camera * vec4(p.xyz, 1), Q = camera * vec4(q.xyz, 1);
  vec2 u = (Q.xy / Q.w - P.xy / P.w) * size;
  u = length(u) > 1e-4 ? normalize(u) : vec2(1, 0);
  float side = float(gl_VertexID & 1) * 2. - 1.;
  bool end = gl_VertexID > 1;
  vec4 at = end ? Q : P;
  float wide = shape.x * ratio + 1.;
  at.xy += vec2(-u.y, u.x) * side * wide / size * at.w;
  gl_Position = at;
  vec3 here = end ? q.xyz : p.xyz;
  float front = shape.y > 3.5 ? shown : shape.y > 2.5 ? mix(1., mix(1., .3, smoothstep(-.2, .5, dot(normalize(here), back))), shown) : 1.;
  tint = vec4(ink.rgb, ink.a * front);
  way = vec3(end ? q.w : p.w, side * wide, shape.x * ratio * .5);
  kind = shape.y;
}`
export const LINE_INK = `${HEAD}
in vec4 tint; in vec3 way; flat in float kind; out vec4 colour;
uniform float time;
void main() {
  float a = tint.a * clamp(way.z + .5 - abs(way.y), 0., 1.) * min(1., way.z * 2.);
  vec3 c = tint.rgb;
  if (kind > .5 && kind < 1.5) {
    float s = fract(way.x * 1.0 - time * .32); // it runs from the planet to the Earth
    float light = exp(-pow((s - .5) * 13., 2.));
    c = mix(c, vec3(1), light * .75);
    a *= .62 + 1.1 * light;
  } else if (kind > 4.5) {
    float light = exp(-pow((fract(way.x - time * .22) - .5) * 9., 2.));
    c = mix(c, vec3(1), light * .55);
    a *= .72 + .55 * light;
  } else if (kind > 1.5 && kind < 2.5) a *= step(.45, fract(way.x * 26.));
  a = min(a, 1.);
  colour = vec4(c * a, a * .35);
}`

/* The twelve signs, as panes of the zodiac. */
export const PANE = `${HEAD}
layout(location = 0) in vec3 place;
layout(location = 1) in vec3 where; // along the sign, up the band, which sign
layout(location = 2) in vec3 tint;
uniform mat4 camera; uniform vec3 back; uniform float shown, chosen;
out vec4 look; out vec2 at;
void main() {
  gl_Position = camera * vec4(place, 1);
  float front = mix(1., mix(1., .22, smoothstep(-.2, .5, dot(normalize(place), back))), shown);
  look = vec4(tint, (abs(where.z - chosen) < .5 ? .34 : .15) * front);
  at = where.xy;
}`
export const PANE_INK = `${HEAD}
in vec4 look; in vec2 at; out vec4 colour;
void main() {
  vec2 e = abs(at * 2. - 1.);
  float a = look.a * (.45 + .75 * pow(e.y, 3.) + .5 * pow(e.x, 10.)); // stronger at the edges
  colour = vec4(look.rgb * a, a * .5);
}`

/* The bodies while the program below is still being made: a plain lit sphere. */
export const PLAIN_INK = `${HEAD}
in vec3 place; out vec4 colour;
uniform vec3 eye, centre, back, light, ink; uniform vec2 depth; uniform float radius, dim; uniform int kind;
void main() {
  vec3 ray = normalize(place - eye), c = centre - eye;
  float b = dot(c, ray), h = sqrt(max(dot(c, c) - b * b, 0.));
  float inside = clamp((radius - h) / max(fwidth(h), 1e-5) + .5, 0., 1.);
  if (b < 0. || inside < .01) discard;
  float t = b - sqrt(max(radius * radius - h * h, 0.));
  float lit = kind == 0 ? 1. : .05 + max(dot(normalize(ray * t - c), light), 0.);
  colour = vec4(ink * lit, 1) * inside * dim;
  float z = dot(ray, -back) * t;
  gl_FragDepth = clamp((-depth.x * z + depth.y) / z * .5 + .5, 0., 1.);
}`

/* A body: a square that faces the eye, in which a true sphere is worked out. */
export const BALL = `${HEAD}
uniform mat4 camera; uniform vec3 eye, centre, right, up; uniform float radius, reach;
out vec3 place;
void main() {
  vec3 c = centre - eye; float d = length(c), r = radius * reach;
  vec3 w = c / d;
  vec3 u = normalize(cross(abs(w.y) > .99 ? right : vec3(0, 1, 0), w)), v = cross(w, u);
  float k = r * d / sqrt(max(d * d - r * r, d * d * .06));
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  place = centre + (u * p.x + v * p.y) * k;
  gl_Position = camera * vec4(place, 1);
}`
/**
 * One kind of body, lit. Its surface comes from a cube map (skins.ts); only light,
 * air, glow and rings are worked out here. Each kind is a small program of its own:
 * one for all of them takes the card many seconds to make.
 * 0 Sun, 1 Moon, 2 Mercury, 3 Venus, 4 Earth, 5 Mars, 6 Jupiter, 7 Saturn, 8 Uranus, 9 Rahu, 10 Ketu
 */
export const ballInk = (kind: number) => `${HEAD}#define kind ${kind}
#define solid_ground (kind == 1 || kind == 2 || kind == 4 || kind == 5)
#define ringed (kind == 7 || kind == 8)
${kind > 8 ? NOISE : ''}
in vec3 place; out vec4 colour;
uniform vec3 eye, centre, back, light; uniform vec2 depth; uniform float radius, reach, time, dim;
uniform float fill; // light on the dark side, so that small bodies can be seen from afar
uniform mat3 pose; uniform int soft;
uniform mediump samplerCube skin, relief, clouds; uniform sampler2D rings;
// How much wider than high it is: they turn fast.
const float SQUASH = ${kind === 7 ? '.1086' : kind === 6 ? '.0694' : kind === 8 ? '.0235' : '0.'};

#if ringed
vec4 ring(float r, float wide) { // r in radii of the planet, wide is that of a pixel
  float x = (r - ${RING_FROM}.) / ${RING_TO - RING_FROM};
  if (x < 0. || x > 1.) return vec4(0);
  return textureLod(rings, vec2(x, .5), log2(max(wide * ${(RING_SIZE / (RING_TO - RING_FROM)).toFixed(1)}, 1.)));
}
#endif
vec3 heat(float h) { // from a dark red through orange to a pale yellow
  vec3 c = mix(vec3(.42, .07, .01), vec3(.93, .33, .04), smoothstep(0., .36, h));
  c = mix(c, vec3(1., .60, .14), smoothstep(.30, .62, h));
  return mix(c, vec3(1., .90, .58), smoothstep(.58, 1.05, h));
}

void main() {
  vec3 ray = normalize(place - eye), c = centre - eye, axis = pose[2];
  // A flattened body is a sphere in a space that is stretched along its axis.
  vec3 R = ray + axis * dot(ray, axis) * SQUASH, C = c + axis * dot(c, axis) * SQUASH;
  float L = length(R); R /= L;
  float b = dot(C, R); vec3 off = R * b - C; // from the middle to the nearest point of the ray
  float h = length(off), d = h / radius;
  float inside = clamp((radius - h) / max(fwidth(h), 1e-5) + .5, 0., 1.);
  float into = sqrt(max(radius * radius - h * h, 0.)), t = (b - into) / L;
  vec3 m = normalize(off - R * into), q = m * pose; // pose is a rotation, so this turns back
  vec3 qx = dFdx(q), qy = dFdy(q);
#if ringed
  float k = dot(c, axis) / dot(ray, axis); vec3 rp = ray * k - c; float rr = length(rp) / radius, rw = fwidth(rr);
#endif
  if (b < 0.) discard;
#if !ringed && kind != 10
  if (soft == 1 && inside >= 1.) discard; // it is drawn already
#endif
  vec4 ink = vec4(0); float at = 1e6;

  if (inside > 0.) {
    vec3 n = normalize(m + axis * dot(m, axis) * SQUASH);
    float face = max(dot(n, -ray), 0.), sun = dot(n, light), a = 1.;
    vec3 s;
#if kind == 0
    // The gas drifts: two pictures of it that slide and take turns.
    vec3 flow = cross(q, textureLod(skin, q.yzx, 3.).gra - vec3(.5, .5, .2)) * .09;
    float p0 = fract(time * .045), p1 = fract(time * .045 + .5);
    vec4 g = mix(textureGrad(skin, q + flow * (p0 - .5), qx, qy), textureGrad(skin, q + flow * (p1 - .5), qx, qy), abs(p0 * 2. - 1.));
    float limb = pow(face, .5);
    float warm = .40 + 1.05 * (g.g - .42) + .20 * (g.r - .4) + .62 * g.a * (1.3 - .7 * limb);
    s = heat(warm * mix(.50, 1.16, limb));
    s *= mix(vec3(1.), vec3(.26, .10, .06), clamp(g.b * 1.15, 0., 1.));
    s += vec3(1., .42, .10) * pow(1. - face, 4.) * .35;
#elif kind == 9
    s = vec3(.022, .02, .034) + vec3(.34, .30, .50) * pow(1. - face, 4.) * (.6 + .8 * fbm(q * 5. + time * .05)); // Rahu, a shadow
#elif kind == 10
    float mist = fbm(q * 3. + vec3(0, 0, time * .05) + fbm(q * 6. - time * .04) * 1.3);
    a = .12 + .78 * pow(1. - face, 2.) + .30 * smoothstep(.45, .75, mist);
    s = mix(vec3(.30, .52, .68), vec3(.88, .97, 1.), pow(1. - face, 2.5) + smoothstep(.5, .8, mist) * .4);
#else
    vec4 g = textureGrad(skin, q, qx, qy);
    s = g.rgb;
    float lit;
  #if solid_ground
    vec4 rough = textureGrad(relief, q, qx, qy);
    vec3 N = normalize(m + pose * ((rough.rgb - .50196) * 1.6 * ${kind === 4 ? '1.' : '.95'}));
    float bump = max(dot(N, light), 0.);
    lit = bump * smoothstep(-.06, .10, sun);
    #if kind == 1 || kind == 2
    lit = mix(lit, 1.7 * lit / (lit + max(dot(N, -ray), .05) + .12), .5); // dust shines back: the full Moon is flat
    #endif
  #else
    lit = pow(smoothstep(-.09, 1., sun), 1.15) * mix(.62, 1., pow(face, .45)); // cloud tops, darker at the rim
  #endif
  #if kind == 4
    float turn = time * .0035, cs = cos(turn), sn = sin(turn); mat3 blow = mat3(cs, sn, 0, -sn, cs, 0, 0, 0, 1);
    vec3 cq = blow * q, l = light * pose;
    float cloud = textureGrad(clouds, cq, blow * qx, blow * qy).r;
    float shade = textureGrad(clouds, blow * normalize(q + l * .014), blow * qx, blow * qy).r;
    float wet = g.a * (1. - cloud);
    s *= lit * (1. - shade * .55 * smoothstep(.0, .4, sun)) * 1.75;
    vec3 half_ = normalize(light - ray);
    s += vec3(1., .86, .62) * wet * (pow(max(dot(n, half_), 0.), 190.) * .9 + pow(max(dot(n, half_), 0.), 22.) * .13) * smoothstep(0., .2, sun);
    float day = smoothstep(-.12, .30, sun);
    vec3 top = mix(vec3(1., .56, .33), vec3(1.), smoothstep(-.02, .35, sun)) * (.10 + .95 * max(sun, 0.)) * day;
    s = mix(s, top, cloud * .93 * smoothstep(-.2, .1, sun) + cloud * .5 * (1. - smoothstep(-.2, .1, sun)));
    s += vec3(1., .69, .34) * rough.a * (1. - smoothstep(-.16, .04, sun)) * (1. - cloud * .8) * 1.15; // towns at night
    float air = pow(1. - face, 2.4);
    s += mix(vec3(.95, .42, .20), vec3(.26, .52, 1.), smoothstep(-.05, .30, sun)) * air * (.03 + .92 * smoothstep(-.18, .5, sun));
    s += vec3(.05, .11, .24) * day * .5 + g.rgb * fill * 1.2 * (.45 + .55 * face);
  #else
    #if kind == 7 || kind == 8
    { // the shadow of the ring
      vec3 l = light * pose, o = m * pose * vec3(1, 1, ${(1 - (kind === 7 ? 0.098 : 0.023)).toFixed(3)}); float f = -o.z / l.z;
      if (f > 0.) lit *= 1. - .82 * ring(length((o + l * f).xy), .012).a;
    }
    #endif
    s *= lit * ${({ 1: '1.32', 2: '1.55', 3: '1.02', 5: '1.32', 6: '1.10', 7: '1.05', 8: '1.05' } as Record<number, string>)[kind] ?? '1.'} * (1. - fill * .6) + fill * (.45 + .55 * face);
    #if kind == 3
    s += vec3(1., .82, .52) * pow(1. - face, 3.) * smoothstep(-.25, .5, sun) * .22;
    #elif kind == 5
    s += mix(vec3(.50, .58, .75), vec3(.95, .62, .42), smoothstep(-.05, .4, sun)) * pow(1. - face, 3.2) * smoothstep(-.12, .45, sun) * .30;
    #elif kind == 8
    s += vec3(.45, .85, .95) * pow(1. - face, 3.) * smoothstep(-.1, .6, sun) * .18;
    #endif
  #endif
#endif
    s = min(s, vec3(1.));
    ink = vec4(s * a, a) * inside;
    at = t;
  }

  float x = clamp((d - 1.) / (reach - 1.), 0., 1.), out_ = 1. - inside;
#if kind == 0
  { // The corona: rays that follow the surface below, and flames at the rim
    vec4 g = textureLod(skin, q, 3.5), fine = textureLod(skin, normalize(q + vec3(0, 0, time * .002)), 1.5);
    float e = d - 1., end = (1. - x) * (1. - x);
    float rays = mix(1., .45 + 1.15 * g.g + .5 * (fine.g - .5), smoothstep(0., .25, e));
    vec3 glow = vec3(1., .57, .20) * (.62 * exp(-e * 3.4) * rays + .13 * rays / (1. + e * 2.6)) * end;
    float flame = smoothstep(.52, .80, fine.g + fine.a * .4) * exp(-e * 26.) * smoothstep(0., .02, e + .012);
    ink += vec4((glow + vec3(1., .30, .07) * flame * .9) * out_, 0);
  }
#elif kind == 3 || kind == 4 || kind == 5
  if (d > .985) { // air
    float day = dot(normalize(off), light);
    vec3 air = ${kind === 4 ? 'vec3(.26, .54, 1.) * pow(1. - x, 3.2) * (.05 + .85 * smoothstep(-.3, .6, day))' : kind === 3 ? 'vec3(1., .85, .58) * pow(1. - x, 3.) * .34 * smoothstep(-.35, .6, day)' : 'vec3(.92, .60, .44) * pow(1. - x, 3.) * .22 * smoothstep(-.2, .6, day)'};
    ink += vec4(air * out_, 0);
  }
#elif kind == 9
  {
    float rays = .35 + 1.1 * noise(q * 5. + 2.) * noise(q * 11. + time * .03) * 1.6, e = d - 1.;
    ink += vec4((vec3(.96, .93, 1.) * .9 * exp(-e * 16.) + vec3(.66, .60, 1.) * (.42 * exp(-e * 5.) + .26 * exp(-e * 1.7) * rays)) * (1. - x) * out_, 0);
  }
#endif
#if ringed
  if (k > 0. && rr < ${RING_TO}) {
    vec4 r = ring(rr, rw);
    float side = dot(light, axis) * dot(-ray, axis) > 0. ? 1. : mix(.62, .22, r.a); // the side without the Sun
    float along = dot(rp, light), away = length(rp - light * along) / radius;
    float shadow = along < 0. ? smoothstep(.95, 1.02, away) : 1.;
    vec4 p = vec4(r.rgb * r.a * side * (.05 + 1.02 * shadow), r.a);
    if (k < at) { ink = p + ink * (1. - p.a); if (r.a > .3) at = min(at, k); } else ink = ink + p * (1. - ink.a);
    if (ink.a > .3 && at > 1e5) at = k;
  }
#endif
  if (max(ink.a, max(ink.r, max(ink.g, ink.b))) < .003) discard;
  bool solid = at < 1e5 && ink.a > .5;
  if (solid == (soft == 1)) discard;
  float z = dot(ray, -back) * at;
  gl_FragDepth = solid ? clamp((-depth.x * z + depth.y) / z * .5 + .5, 0., 1.) : gl_FragCoord.z;
  colour = ink * dim;
}`
