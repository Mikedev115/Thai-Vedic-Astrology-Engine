// The surfaces of the bodies, painted once each into the six sides of a cube. All
// that is costly happens here: a frame only looks the colours up.
// Directions are those of the body: z is its north, x its first meridian.

const RAD = Math.PI / 180
const real = (x: number) => (Number.isInteger(x) ? `${x}.` : String(+x.toFixed(5)))
const vec = (...v: number[]) => `vec${v.length}(${v.map(real).join(',')})`
/** latitude, longitude and radius in degrees, how strong. */
type Spot = [number, number, number, number?]
/** The strongest of many round regions with soft, ragged edges. */
const regions = (name: string, spots: Spot[], soft = 0.35) => `
float ${name}(vec3 n, float ragged) {
  float s = 0.;
  ${spots.map(([lat, lon, r, k = 1]) => {
    const c = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]
    const w = r * RAD
    return `s = max(s, ${real(k)} * smoothstep(${real(w * (1 + soft))}, ${real(w * (1 - soft))}, distance(n, ${vec(...c)}) + ragged * ${real(Math.min(1, w * 4))}));`
  }).join('\n  ')}
  return s;
}`
/** Colours by latitude in degrees, from south to north. */
const bands = (rows: [number, number, number, number][]) => `
vec3 belt(float l) {
  const vec4 B[${rows.length}] = vec4[](${rows.map(([lat, ...c]) => vec(...c, lat)).join(', ')});
  vec3 c = B[0].rgb;
  for (int i = 1; i < ${rows.length}; i++) c = mix(c, B[i].rgb, smoothstep(B[i - 1].a, B[i].a, l));
  return c;
}`
/** Bright rays about young craters. */
const rays = (name: string, spots: Spot[]) => `
float ${name}(vec3 n) {
  float s = 0.;
  ${spots.map(([lat, lon, r, k = 1], i) => {
    const c = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]
    return `s += ${real(k)} * ray(n, ${vec(...c)}, ${real(r * RAD)}, ${real(i * 7.3)});`
  }).join('\n  ')}
  return s;
}`

const HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
out vec4 ink;
uniform int face; uniform float texel; uniform sampler2D land;
uniform int part; // 0 the skin, 1 the relief. Two pictures at once would make the card build the program again.
uniform int none; // always 0; loops that start here are kept as loops, which are made many times faster

// Chance from a small picture: worked out here instead, it takes the card far longer to make the program.
uniform mediump sampler3D dice;
vec3 rnd(ivec3 p) { return texelFetch(dice, p & 31, 0).rgb; }
float knot(ivec3 i, vec3 f, ivec3 o) { return dot(rnd(i + o) * 2. - 1., f - vec3(o)); }
float noise(vec3 p) { // about -0.7 to 0.7
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(knot(i, f, ivec3(0,0,0)), knot(i, f, ivec3(1,0,0)), u.x), mix(knot(i, f, ivec3(0,1,0)), knot(i, f, ivec3(1,1,0)), u.x), u.y),
             mix(mix(knot(i, f, ivec3(0,0,1)), knot(i, f, ivec3(1,0,1)), u.x), mix(knot(i, f, ivec3(0,1,1)), knot(i, f, ivec3(1,1,1)), u.x), u.y), u.z);
}
const mat3 TURN = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);
float fbm(vec3 p, int n) { float s = 0., a = .6; for (int i = none; i < n; i++) { s += a * noise(p); p = TURN * p * 2.03 + 17.1; a *= .52; } return s; }
float ridge(vec3 p, int n) { float s = 0., a = .5; for (int i = none; i < n; i++) { float r = 1. - abs(noise(p)) * 1.9; s += a * r * r; p = TURN * p * 2.1 + 9.7; a *= .5; } return s; }
vec3 wind(vec3 p, int n) { return vec3(fbm(p, n), fbm(p + 31.7, n), fbm(p + 71.3, n)); }

/* Craters of one size: how high the ground is, and in y how bright they are. */
vec2 pits(vec3 n, float k, float share) {
  vec3 p = n * k; ivec3 i = ivec3(floor(p - .5)); vec2 s = vec2(0);
  for (int j = none; j < 8; j++) {
    ivec3 g = i + ivec3(j & 1, (j >> 1) & 1, j >> 2);
    vec3 r = rnd(g), more = rnd(g + 101);
    if (more.x > share) continue;
    float wide = .09 + .2 * more.y * more.y, d = distance(p, vec3(g) + r) / wide;
    if (d > 1.7) continue;
    float bowl = d < 1. ? max(d * d - 1., -.72) : 0.;
    float x = (d - 1.) / (d < 1. ? .17 : .34), rim = exp(-x * x);
    s += vec2((bowl + rim * .5) * wide, (more.z > .7 ? 1. : .25) * (rim * .7 + smoothstep(1.7, .6, d) * .5));
  }
  return s;
}
/* Craters of all sizes that the picture can hold. */
vec2 craters(vec3 n, float first, float share) {
  vec2 s = vec2(0); float k = first;
  for (int i = none; i < 6; i++) {
    if (k * texel > .3) break;
    vec2 p = pits(TURN * n + float(i) * 3.1, k, share);
    s += vec2(p.x / k, p.y * .5); k *= 1.93;
  }
  return s;
}
float ray(vec3 n, vec3 c, float reach, float seed) {
  float d = distance(n, c); if (d > reach) return 0.;
  vec3 u = normalize(cross(vec3(.13, .2, 1.), c)), v = cross(c, u);
  vec2 a = normalize(vec2(dot(n, u), dot(n, v)) + 1e-5);
  float s = smoothstep(.12, .5, noise(vec3(a * 5., seed)) + .45 * noise(vec3(a * 13., seed + 3.)) + .25 * noise(n * 30.));
  return (s * .8 + smoothstep(.14, .02, d / reach) + .12) * pow(1. - d / reach, 1.6);
}
vec3 about(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(c * n.x - s * n.y, s * n.x + c * n.y, n.z); }
`

/** colour gives the skin; high the height of the ground in radii, for bodies with a solid ground. */
const paint = (body: string, solid: boolean) => `${HEAD}${body}
void main() {
  vec2 p = at * 2. - 1.;
  vec3 n = normalize(face == 0 ? vec3(1, -p.y, -p.x) : face == 1 ? vec3(-1, -p.y, p.x) : face == 2 ? vec3(p.x, 1, p.y) :
    face == 3 ? vec3(p.x, -1, -p.y) : face == 4 ? vec3(p.x, -p.y, 1) : vec3(-p.x, -p.y, -1));
  ${solid ? `if (part == 1) {
    vec3 u = normalize(cross(abs(n.z) > .9 ? vec3(1, 0, 0) : vec3(0, 0, 1), n)), v = cross(n, u);
    float h[3];
    for (int i = none; i < 3; i++) h[i] = high(normalize(n + (i == 1 ? u : i == 2 ? v : vec3(0)) * texel));
    vec3 slope = (u * (h[1] - h[0]) + v * (h[2] - h[0])) / texel;
    ink = vec4(clamp((normalize(n - slope) - n) / 1.6 + .5, 0., 1.), ${body.includes('lamps(') ? 'lamps(n)' : '0.'});
    return;
  }` : ''}
  ink = colour(n);
}`

const SUN = `
// Red: the grain. Green: wide clouds of it. Blue: spots. Alpha: threads of light.
vec4 colour(vec3 n) {
  vec3 p = n * 30. + wind(n * 9., 3) * 1.6; ivec3 i = ivec3(floor(p)); vec3 f = fract(p); vec2 near = vec2(9);
  for (int j = none; j < 27; j++) {
    ivec3 o = ivec3(j % 3, j / 3 % 3, j / 9) - 1; vec3 d = vec3(o) + rnd(i + o) - f; float q = dot(d, d);
    near = q < near.x ? vec2(q, near.x) : vec2(near.x, min(near.y, q));
  }
  near = sqrt(near);
  float grain = smoothstep(.0, .32, near.y - near.x) * (1. - .45 * near.x);
  float wide = .5 + .62 * fbm(n * 2.6 + wind(n * 3., 3) * .9, 6);
  float threads = pow(clamp(ridge(n * 5.5 + wind(n * 6., 3) * .55, 5), 0., 1.), 2.4);
  // Spots come in two belts beside the equator, in groups.
  float belt = smoothstep(.10, .20, abs(n.z)) * smoothstep(.62, .42, abs(n.z));
  float group = smoothstep(.17, .42, noise(n * 2.7 + 4.)) * belt;
  float s = noise(n * 11. + 2.) + .35 * noise(n * 27.) + .12 * noise(n * 70.);
  float spot = group * (smoothstep(.26, .40, s) * .5 + smoothstep(.40, .47, s) * .5);
  return vec4(grain, wide, spot, threads);
}`

const MOON = `
${regions('sea', [[33, -16, 18], [28, 17, 11], [8, 31, 13], [17, 59, 7.5], [15, -52, 17], [-2, -38, 13], [-13, -22, 13], [-24, -39, 7], [-6, 51, 11], [-15, 35, 6], [50, -5, 9, 0.6], [55, -40, 7, 0.5], [27, 148, 5], [-20, 95, 6, 0.5], [-33, 163, 6, 0.6]])}
${rays('young', [[-43.3, -11.2, 74], [9.6, -20.1, 22, 0.8], [8.1, -38, 17, 0.8], [23.7, -47.4, 13, 1.2], [16, 47, 14, 0.5], [-9, 61, 14, 0.4], [36, 103, 24, 0.7], [-22, -120, 26, 0.6]])}
float seas(vec3 n) { return sea(n, fbm(n * 5., 5) * .55); }
float high(vec3 n) {
  float s = seas(n);
  vec2 c = craters(n, 3.2, mix(.62, .13, s));
  return c.x * 1.15 + (fbm(n * 9., 6) * .016 + fbm(n * 40., 3) * .004) * (1. - .7 * s) - s * .012;
}
vec4 colour(vec3 n) {
  float s = seas(n), rough = fbm(n * 7., 7);
  vec2 c = craters(n, 3.2, mix(.62, .13, s));
  float g = .60 + rough * .2 + c.y * .11 * (1. - .6 * s) + c.x * .5;
  vec3 dark = mix(vec3(.25, .255, .275), vec3(.33, .30, .27), smoothstep(-.15, .2, fbm(n * 2.4 + 3., 3)));
  vec3 k = mix(vec3(g) * vec3(1., .975, .93), dark * (1. + rough * .45 + c.y * .12), s * .9);
  return vec4(min(k + young(n) * .27, 1.), 1);
}`

const MERCURY = `
${regions('plain', [[31, 162, 14], [60, 40, 26, 0.7], [-10, -70, 15, 0.6], [15, -150, 12, 0.5]])}
${rays('young', [[-34, -13, 42, 0.9], [11, -31, 26, 0.8], [58, -20, 60, 0.8], [-22, 95, 30, 0.8], [5, 125, 34, 0.7], [-55, -140, 36, 0.8], [27, -100, 22]])}
float high(vec3 n) {
  float s = plain(n, fbm(n * 5., 4) * .5);
  return craters(n, 2.7, .82).x * (1. - .6 * s) * 1.1 + fbm(n * 8., 6) * .018;
}
vec4 colour(vec3 n) {
  float s = plain(n, fbm(n * 5., 4) * .5), rough = fbm(n * 6., 7), wide = fbm(n * 1.9 + 2., 4);
  vec2 c = craters(n, 2.7, .82);
  vec3 k = mix(vec3(.40, .365, .335), vec3(.50, .435, .365), smoothstep(-.2, .3, wide)); // brown, and blue where the ground is old
  k = mix(k, vec3(.345, .355, .38), smoothstep(.02, .35, -wide) * .8);
  k = mix(k, vec3(.57, .49, .40), s * .6);
  return vec4(min(k * (1. + rough * .5 + c.y * .22) + young(n) * vec3(.33, .34, .35), 1.), 1);
}`

const VENUS = `
vec4 colour(vec3 n) {
  // The wind is fastest at the equator, which draws the clouds into a lying Y.
  vec3 q = about(n, -abs(n.z) * 2.1 - .4 * n.z * n.z);
  vec3 w = wind(vec3(q.xy * 1.7, q.z * 3.2), 4);
  float wide = fbm(vec3(q.xy * 1.3, q.z * 4.6) + w * 1.1, 6);
  float fine = fbm(vec3(q.xy * 4., q.z * 17.) + w * 2.6, 6);
  float thread = ridge(vec3(q.xy * 2.6, q.z * 11.) + w * 2.2, 5);
  float g = .5 + wide * .95 + fine * .42 + (thread - .45) * .22;
  vec3 k = mix(vec3(.58, .40, .22), vec3(.86, .70, .46), smoothstep(.12, .55, g));
  k = mix(k, vec3(.97, .90, .74), smoothstep(.5, .95, g));
  return vec4(mix(k, vec3(.93, .86, .71), smoothstep(.80, .97, abs(n.z)) * .7), 1);
}`

const EARTH = `
${regions('dry', [[23, 3, 15], [23, 20, 14], [22, 31, 9], [23, 46, 11], [31, 58, 8, 0.8], [41, 62, 8, 0.7], [40, 84, 8], [42, 104, 9, 0.9], [27, 71, 5, 0.8], [-24, 132, 13, 0.95], [-29, 122, 7, 0.8], [-23, 18, 8, 0.8], [-23, -69, 4], [-43, -68, 6, 0.6], [35, -112, 9, 0.8], [27, -103, 6, 0.7], [7, 46, 7, 0.7]], 0.5)}
${regions('wet', [[-4, -62, 17], [2, 20, 11], [2, 113, 15], [18, 98, 9, 0.8], [-6, 143, 8], [10, -84, 7, 0.8], [6, -8, 8, 0.7], [-15, -42, 7, 0.5], [24, 92, 6, 0.6]], 0.5)}
${regions('peaks', [[34, 79, 7], [31, 88, 8], [32, 96, 6], [38, 73, 5], [42, 78, 5, 0.8], [0, -78, 4], [-10, -76, 4.5], [-19, -67, 6], [-31, -70, 4], [-42, -72, 4, 0.8], [38, -107, 6, 0.8], [46, -113, 6, 0.8], [54, -122, 6, 0.8], [62, -145, 7, 0.9], [46, 10, 4, 0.8], [42, 44, 4, 0.8], [33, 50, 6, 0.6], [10, 39, 5, 0.6], [50, 96, 7, 0.6], [66, 135, 9, 0.5], [62, 10, 5, 0.5]], 0.6)}
${regions('crowds', [[50, 8, 11], [53, -1, 5], [43, 12, 6, 0.8], [52, 30, 11, 0.6], [39, -78, 8], [41, -88, 7, 0.9], [31, -88, 9, 0.6], [35, -118, 4], [24, 78, 11, 0.9], [27, 85, 7], [34, 116, 8], [25, 113, 6, 0.9], [36, 138, 5], [37, 127, 3], [14, 101, 4], [11, 107, 4, 0.8], [-7, 110, 5], [14, 121, 3], [-23, -46, 6, 0.9], [-34, -59, 4, 0.8], [30, 31, 3.5], [7, 5, 6, 0.6], [-27, 28, 4, 0.8], [-35, 147, 5, 0.6], [20, -99, 5, 0.8], [34, 38, 6, 0.6], [25, 52, 4, 0.7]], 0.6)}
vec2 chart(vec3 n) { return vec2(atan(n.y, n.x) / 6.2831853 + .5, .5 - asin(clamp(n.z, -1., 1.)) / 3.14159265); }
float ground(vec3 n) { return smoothstep(.36, .64, textureLod(land, chart(n + wind(n * 38., 3) * .0035), 0.).r); }
float high(vec3 n) { return ground(n) * (.002 + peaks(n, fbm(n * 8., 3) * .5) * ridge(n * 13., 6) * .035 + ridge(n * 9., 6) * .007); }
vec4 colour(vec3 n) {
  float g = ground(n), rough = fbm(n * 9., 7), lat = abs(n.z), edge = rough * .5;
  float hill = peaks(n, fbm(n * 8., 3) * .5), top = ridge(n * 13., 6);
  float shelf = max(textureLod(land, chart(n), 3.).r, textureLod(land, chart(n), 5.).r * .8);
  vec3 sea = mix(vec3(.008, .035, .115), vec3(.012, .062, .175), .5 + fbm(n * 3., 4));
  sea = mix(sea, vec3(.03, .20, .30), smoothstep(.12, .75, shelf) * mix(1., .5, smoothstep(.4, .8, lat)));
  vec3 k = mix(vec3(.13, .20, .065), vec3(.25, .27, .11), smoothstep(-.25, .3, rough)); // grass and fields
  k = mix(k, vec3(.075, .145, .06), smoothstep(.70, .82, lat + rough * .06)); // northern forests
  k = mix(k, vec3(.035, .135, .035) * (1. + rough * .8), wet(n, edge) * .9);
  k = mix(k, mix(vec3(.60, .44, .26), vec3(.78, .64, .42), smoothstep(-.2, .3, rough)), dry(n, edge) * .92);
  k = mix(k, vec3(.33, .33, .26), smoothstep(.885, .935, lat + rough * .05)); // tundra
  k = mix(k, vec3(.37, .29, .20), hill * .6);
  k = mix(k, vec3(.94), hill * smoothstep(.52, .80, top + lat * .12));
  float green = smoothstep(.27, .16, distance(n, ${vec(Math.cos(74 * RAD) * Math.cos(-41 * RAD), Math.cos(74 * RAD) * Math.sin(-41 * RAD), Math.sin(74 * RAD))}) + rough * .06);
  float ice = max(green, smoothstep(.900, .915, -n.z + rough * .02));
  k = mix(sea, mix(k, vec3(.93, .955, .98) * (1. + rough * .12), ice), g);
  float pack = smoothstep(.965, .980, n.z + rough * .05) + smoothstep(.915, .935, -n.z + rough * .04);
  k = mix(k, vec3(.86, .91, .95) * (1. + rough * .15), min(pack, 1.) * (1. - g));
  return vec4(k, (1. - g) * (1. - min(pack, 1.)));
}
float lamps(vec3 n) {
  float many = crowds(n, fbm(n * 9., 3) * .4) + .05;
  float town = smoothstep(.20, .52, noise(n * 46.) + .5 * noise(n * 101.)), dust = smoothstep(.05, .5, noise(n * 170.) + .3 * noise(n * 80.));
  return ground(n) * clamp(many * (town * .9 + dust * .5), 0., 1.) * (1. - smoothstep(.93, .96, abs(n.z)));
}`

const CLOUDS = `
vec4 colour(vec3 n) {
  float lat = n.z; vec3 q = about(n, .55 * sin(lat * 7.));
  vec3 p = vec3(q.xy, q.z * 1.45);
  // Whirls of the middle latitudes
  for (int i = none; i < 9; i++) {
    vec3 r = rnd(ivec3(i, 5, 9)); float up = (i & 1) == 0 ? 1. : -1., b = up * (.60 + .28 * r.x), a = r.y * 6.283 + float(i) * .7;
    vec3 c = vec3(sqrt(1. - b * b) * vec2(cos(a), sin(a)), b); float d = distance(n, c), w = .13 + .13 * r.z;
    if (d < w * 2.) p += cross(c, n) * up * 2.6 * exp(-d * d / (w * w) * 2.2);
  }
  vec3 w = wind(p * 2.2, 5);
  float g = fbm(p * 2.5 + w * 1.25, 8) + .16 * ridge(p * 7. + w * 2., 5);
  float damp = .10 * exp(-pow((lat - .08) / .11, 2.)) + .10 * smoothstep(.45, .8, abs(lat)) - .10 * exp(-pow((abs(lat) - .38) / .13, 2.));
  float puffs = smoothstep(.16, .5, fbm(p * 16. + w * 3., 5)) * smoothstep(.75, .2, abs(lat)) * .4;
  return vec4(clamp(smoothstep(.09, .50, g + damp) + puffs, 0., 1.), 0, 0, 1);
}`

const MARS = `
${regions('dark', [[9, 69, 9], [-1, 66, 7], [44, -32, 15, 0.95], [58, -20, 9, 0.7], [-3, -4, 7], [-9, 18, 8, 0.9], [-9, 32, 7, 0.9], [-22, 108, 12, 0.85], [-25, 135, 11, 0.95], [-34, 160, 11, 0.9], [-32, 190, 12, 0.9], [-36, 215, 10, 0.8], [-26, -38, 14, 0.85], [-20, -60, 8, 0.7], [-27, -92, 6, 0.8], [46, 115, 14, 0.5], [-57, 130, 13, 0.6], [-52, 20, 14, 0.6], [-50, -110, 12, 0.5], [-60, -30, 12, 0.6]], 0.5)}
${regions('dust', [[-42, 70, 14], [5, -110, 20, 0.7], [22, 25, 16, 0.6], [20, 160, 20, 0.6], [-49, -43, 9, 0.7]], 0.5)}
float cone(vec3 n, vec3 c, float r) { float d = distance(n, c) / r; return d > 1. ? 0. : smoothstep(1., .88, d) * .35 + (1. - d) * .65 - smoothstep(.17, .13, d) * .22; }
float rift(vec3 n, out float along) { // Valles Marineris
  const vec3 a = ${vec(Math.cos(-6 * RAD) * Math.cos(-98 * RAD), Math.cos(-6 * RAD) * Math.sin(-98 * RAD), Math.sin(-6 * RAD))}, b = ${vec(Math.cos(-13 * RAD) * Math.cos(-48 * RAD), Math.cos(-13 * RAD) * Math.sin(-48 * RAD), Math.sin(-13 * RAD))};
  vec3 w = n + wind(n * 9., 4) * .05; along = clamp(dot(w - a, b - a) / dot(b - a, b - a), 0., 1.);
  float d = distance(w, normalize(mix(a, b, along))), wide = .012 + .032 * sin(along * 3.1) ;
  return smoothstep(wide * 1.25, wide * .45, d + noise(n * 34.) * .012);
}
float high(vec3 n) {
  float x, south = smoothstep(.25, -.25, n.z + fbm(n * 3., 4) * .5);
  float h = craters(n, 3.4, .5).x * mix(.18, .95, south) + fbm(n * 6., 8) * .022 + ridge(n * 14., 5) * .006 - rift(n, x) * .035;
  h += cone(n, ${vec(Math.cos(18.6 * RAD) * Math.cos(-134 * RAD), Math.cos(18.6 * RAD) * Math.sin(-134 * RAD), Math.sin(18.6 * RAD))}, .16) * .055;
  h += cone(n, ${vec(Math.cos(-9 * RAD) * Math.cos(-120.4 * RAD), Math.cos(-9 * RAD) * Math.sin(-120.4 * RAD), Math.sin(-9 * RAD))}, .11) * .035;
  h += cone(n, ${vec(Math.cos(1.5 * RAD) * Math.cos(-113 * RAD), Math.cos(1.5 * RAD) * Math.sin(-113 * RAD), Math.sin(1.5 * RAD))}, .09) * .03;
  h += cone(n, ${vec(Math.cos(11.9 * RAD) * Math.cos(-104 * RAD), Math.cos(11.9 * RAD) * Math.sin(-104 * RAD), Math.sin(11.9 * RAD))}, .10) * .035;
  return h;
}
vec4 colour(vec3 n) {
  vec3 w = wind(n * 4., 4);
  float rough = fbm(n * 6. + w * .7, 8), streak = fbm(vec3(n.xy * 5., n.z * 11.) + w * 2., 6), x;
  vec3 k = mix(vec3(.60, .295, .15), vec3(.80, .47, .26), smoothstep(-.28, .32, rough));
  k = mix(k, vec3(.88, .60, .37), dust(n, rough * .5) * .55);
  k = mix(k, vec3(.265, .16, .12) * (1. + streak * .7), dark(n, rough * .55 + streak * .22) * .85);
  k = mix(k, vec3(.34, .17, .11), rift(n, x) * .6);
  k *= 1. + craters(n, 3.4, .5).y * .13 + streak * .16;
  float turn = atan(n.y, n.x), swirl = noise(vec3(cos(turn + n.z * 60.), sin(turn + n.z * 60.), 2.) * 1.6);
  k = mix(k, vec3(.30, .19, .15), smoothstep(.93, .965, n.z + rough * .03) * .6);
  float cap = smoothstep(.976, .983, n.z + rough * .022 + swirl * .008) + smoothstep(.985, .991, dot(n, normalize(vec3(.05, -.04, -1.))) + rough * .016);
  k = mix(k, vec3(.93, .925, .91) * (1. + rough * .1), min(cap, 1.));
  return vec4(k, 1);
}`

const JUPITER = `
${bands([
    [-90, 0.42, 0.43, 0.46], [-66, 0.5, 0.48, 0.46], [-54, 0.62, 0.56, 0.5], [-46, 0.71, 0.65, 0.57], [-41, 0.55, 0.46, 0.39], [-36, 0.83, 0.77, 0.68], [-32, 0.6, 0.49, 0.4], [-27, 0.89, 0.84, 0.75],
    [-21, 0.87, 0.79, 0.68], [-18, 0.52, 0.33, 0.22], [-13, 0.67, 0.46, 0.32], [-9, 0.49, 0.29, 0.19], [-6, 0.9, 0.84, 0.72], [-1, 0.85, 0.75, 0.59], [4, 0.92, 0.87, 0.76], [7, 0.83, 0.74, 0.61], [9.5, 0.45, 0.26, 0.17],
    [14, 0.57, 0.35, 0.23], [18, 0.62, 0.43, 0.31], [21.5, 0.9, 0.84, 0.74], [25.5, 0.6, 0.42, 0.3], [29, 0.82, 0.75, 0.65], [36, 0.7, 0.63, 0.55], [40, 0.55, 0.47, 0.41], [47, 0.67, 0.61, 0.54], [60, 0.51, 0.49, 0.47], [90, 0.4, 0.42, 0.46],
  ])}
vec4 colour(vec3 n) {
  float l = degrees(asin(clamp(n.z, -1., 1.))), a = atan(n.y, n.x);
  // The great red spot, and the stormy wake behind it
  vec2 s = vec2(a - .7, radians(l + 22.)) / vec2(.155, .098); float d = length(s);
  float wake = smoothstep(1.2, 0., abs(l + 15.) / 7.) * smoothstep(-.1, .25, .55 - a) * smoothstep(-1.1, .2, a);
  float bend = exp(-d * d * .32) * sign(s.y) * 4.5 * smoothstep(.4, 1.3, d); // the winds go round it
  // Winds of other speeds beside each other roll into whirls
  vec3 q = vec3(n.xy, n.z * 3.2);
  float shear = sin(radians(l) * 22.) * .8;
  vec3 w1 = wind(about(q, shear) * 3.6, 4), w2 = wind(q * 8.5 + w1 * 2.4, 5);
  float roll = w1.z * 3.2 + w2.z * (2.6 + 4.5 * wake), calm = smoothstep(75., 45., abs(l));
  vec3 k = belt(l - bend + roll * mix(.5, 1., calm));
  float fine = fbm(vec3(q.xy * 7., q.z * 17.) + w2 * 2.2, 7), thread = ridge(vec3(q.xy * 5., q.z * 15.) + w2 * 2.6, 5);
  k *= 1. + fine * .34 + (thread - .42) * .2;
  k = mix(k, vec3(.93, .88, .79), wake * smoothstep(.12, .5, w2.x + fine * .6) * .7);
  // Blue-grey plumes at the south edge of the north belt
  float plume = smoothstep(.05, .42, noise(vec3(cos(a - l * .05), sin(a - l * .05), 0) * 5.2) + fine * .3) * smoothstep(3.2, 0., abs(l - 6.2 + roll * .4));
  k = mix(k, vec3(.40, .43, .50), plume * .75);
  // A string of white ovals, small dark barges, and storms about the poles
  for (int i = none; i < 8; i++) {
    float r = rnd(ivec3(i, 2, 7)).x; vec2 o = vec2(mod(a - 1.9 - float(i) * .42 - r * .16 + 3.14159, 6.28318) - 3.14159, radians(l + 33.5 + r)) / vec2(.052, .034) ;
    float e = length(o); k = mix(k, vec3(.60, .49, .41), smoothstep(1.55, 1.2, e) * .5); k = mix(k, vec3(.95, .92, .86), smoothstep(1.1, .75, e + fine * .3) * .9);
    vec2 b = vec2(mod(a + float(i) * .83 + r * .6 + 3.14159, 6.28318) - 3.14159, radians(l - 16.2 - r * 1.5)) / vec2(.055, .014);
    k = mix(k, vec3(.30, .15, .10), smoothstep(1.2, .6, length(b)) * step(.35, r) * .8);
  }
  float mottle = smoothstep(.2, .45, noise(n * 15. + w1 * .8)); k = mix(k, k * 1.28, mottle * smoothstep(48., 64., abs(l)) * .7);
  // The spot itself: a pale hollow, and arms that wind inward
  k = mix(k, vec3(.90, .84, .74) * (1. + fine * .2), smoothstep(1.6, 1.12, d + fine * .25) * .85);
  float t = atan(s.y, s.x), arm = fbm(vec3(cos(t + d * 5.5), sin(t + d * 5.5), d * 1.6) * 2.4, 5);
  vec3 red = mix(vec3(.60, .225, .125), vec3(.80, .42, .27), smoothstep(-.25, .3, arm));
  k = mix(k, mix(red, vec3(.55, .18, .10), smoothstep(.45, .1, d) * .6), smoothstep(1.08, .90, d + arm * .07));
  return vec4(clamp(k, 0., 1.), 1);
}`

const SATURN = `
${bands([
    [-90, 0.55, 0.5, 0.38], [-68, 0.67, 0.59, 0.43], [-55, 0.77, 0.68, 0.49], [-46, 0.83, 0.74, 0.54], [-38, 0.76, 0.65, 0.45], [-30, 0.88, 0.78, 0.56], [-22, 0.8, 0.68, 0.47], [-14, 0.87, 0.77, 0.55], [-8, 0.93, 0.85, 0.65],
    [0, 0.95, 0.88, 0.69], [8, 0.92, 0.83, 0.62], [14, 0.8, 0.68, 0.46], [20, 0.88, 0.79, 0.57], [27, 0.81, 0.7, 0.49], [34, 0.86, 0.78, 0.58], [42, 0.75, 0.66, 0.48], [50, 0.8, 0.73, 0.55], [60, 0.69, 0.65, 0.5], [70, 0.61, 0.6, 0.49], [76, 0.5, 0.53, 0.46], [90, 0.42, 0.45, 0.4],
  ])}
vec4 colour(vec3 n) {
  float l = degrees(asin(clamp(n.z, -1., 1.))), a = atan(n.y, n.x);
  vec3 q = vec3(n.xy, n.z * 4.5), w = wind(q * 3.4, 5);
  float hex = cos(a * 6.) * 1.5 * smoothstep(64., 74., l); // six sides about the north pole
  vec3 k = belt(l + hex + w.z * 1.9);
  float thin = noise(vec3(3., 1., n.z * 46.)) * .6 + noise(vec3(8., 2., n.z * 105.)) * .4;
  k *= 1. + thin * .13 + fbm(vec3(q.xy * 5., q.z * 13.) + w * 1.6, 6) * .16;
  float ring6 = l + hex; k *= 1. - .22 * exp(-pow((ring6 - 77.) / .9, 2.)) - .4 * smoothstep(86.5, 89., l);
  float storm = smoothstep(.30, .5, noise(vec3(n.xy * 9., n.z * 26.) + w * 1.4)) * smoothstep(4., 0., abs(abs(l) - 36.)); // small white storms
  return vec4(clamp(mix(k, vec3(.97, .93, .82), storm * .5), 0., 1.), 1);
}`

const URANUS = `
${bands([[-90, 0.4, 0.64, 0.72], [-45, 0.42, 0.67, 0.75], [-10, 0.46, 0.71, 0.78], [10, 0.48, 0.73, 0.79], [28, 0.53, 0.77, 0.82], [42, 0.63, 0.83, 0.86], [50, 0.69, 0.87, 0.88], [70, 0.72, 0.89, 0.89], [90, 0.75, 0.9, 0.9]])}
vec4 colour(vec3 n) {
  float l = degrees(asin(clamp(n.z, -1., 1.)));
  vec3 q = vec3(n.xy, n.z * 4.), w = wind(q * 2.4, 4);
  vec3 k = belt(l + w.z * 2.5);
  k *= 1. + noise(vec3(4., 9., n.z * 19.)) * .055 + noise(vec3(1., 6., n.z * 48.)) * .03 + fbm(vec3(q.xy * 2.6, q.z * 6.) + w, 6) * .07;
  float puff = smoothstep(.36, .58, noise(vec3(n.xy * 7., n.z * 22.) + w * 1.2)) * (smoothstep(7., 0., abs(l - 34.)) + smoothstep(5., 0., abs(l + 27.)) * .6);
  return vec4(clamp(mix(k, vec3(.93, .98, .98), puff * .6), 0., 1.), 1);
}`

/** 32 x 32 x 32 random colours, always the same ones. */
export function dicePicture(): Uint8Array {
  const out = new Uint8Array(32 ** 3 * 4)
  let x = 0x2545f491
  for (let i = 0; i < out.length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5
    out[i] = x >>> 24
  }
  return out
}

/** By the number of the body in the shader; 11 is the clouds of the Earth. */
export const CLOUD = 11
export const SURFACES: Record<number, { ink: string; relief: boolean }> = {
  0: { ink: paint(SUN, false), relief: false },
  1: { ink: paint(MOON, true), relief: true },
  2: { ink: paint(MERCURY, true), relief: true },
  3: { ink: paint(VENUS, false), relief: false },
  4: { ink: paint(EARTH, true), relief: true },
  5: { ink: paint(MARS, true), relief: true },
  6: { ink: paint(JUPITER, false), relief: false },
  7: { ink: paint(SATURN, false), relief: false },
  8: { ink: paint(URANUS, false), relief: false },
  [CLOUD]: { ink: paint(CLOUDS, false), relief: false },
}

/* Rings ------------------------------------------------------------------------- */

/** From the middle to the rim of the picture, in radii of the planet. */
export const RING_FROM = 1, RING_TO = 2.4
export const RING_SIZE = 2048

function wave(seed: number) { // smooth chance along one line
  const at = (i: number) => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x) }
  return (x: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return at(i) + (at(i + 1) - at(i)) * u }
}
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Colour and thickness of the rings from the planet outward. */
export function ringPicture(planet: 'Saturn' | 'Uranus'): Uint8Array {
  const out = new Uint8Array(RING_SIZE * 4)
  const [n1, n2, n3] = [wave(1), wave(2), wave(3)]
  for (let i = 0; i < RING_SIZE; i++) {
    const r = RING_FROM + ((i + 0.5) / RING_SIZE) * (RING_TO - RING_FROM)
    let a = 0, k = [0.8, 0.8, 0.8]
    if (planet === 'Saturn') {
      const fine = 0.5 * n1(r * 60) + 0.3 * n2(r * 170) + 0.2 * n3(r * 420)
      const within = (from: number, to: number, soft = 0.006) => step(from - soft, from + soft, r) * (1 - step(to - soft, to + soft, r))
      const [d, c, b, cassini, aa, f] = [within(1.11, 1.236, 0.02), within(1.239, 1.527), within(1.527, 1.951), within(1.951, 2.027), within(2.027, 2.269), within(2.322, 2.33, 0.003)]
      a = d * 0.03 + c * (0.1 + 0.22 * step(1.24, 1.52, r) + 0.18 * (fine - 0.5)) + b * (0.8 + 0.4 * (fine - 0.35)) + cassini * (0.06 + 0.12 * fine) + aa * (0.6 + 0.22 * (fine - 0.5)) + f * 0.3
      if (Math.abs(r - 2.214) < 0.0035) a *= 0.08 // the gaps of Encke and Keeler
      if (Math.abs(r - 2.265) < 0.0015) a *= 0.3
      const light = b * (0.72 + 0.42 * (fine - 0.35) + 0.12 * step(1.6, 1.9, r)) + aa * (0.66 + 0.16 * (fine - 0.5)) + c * (0.42 + 0.2 * fine) + cassini * 0.42 + (d + f) * 0.5
      const warm = b * 0.9 + aa * 0.55 + c * 0.6 + cassini * 0.4
      k = [light * 1.06, light * (1.0 - 0.07 * warm), light * (0.96 - 0.24 * warm)]
    } else {
      // Thin and dark; the outermost one is the brightest.
      for (const [at, wide, strong] of [[1.637, 0.002, 0.16], [1.652, 0.002, 0.16], [1.666, 0.002, 0.18], [1.75, 0.003, 0.26], [1.786, 0.003, 0.26], [1.834, 0.002, 0.18], [1.863, 0.002, 0.2], [1.9, 0.003, 0.26], [2.006, 0.006, 0.62]]) {
        a = Math.max(a, strong * (1 - step(wide * 0.6, wide * 1.8, Math.abs(r - at))))
      }
      k = [0.62, 0.68, 0.72]
    }
    out.set([...k.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)), Math.round(Math.min(1, Math.max(0, a)) * 255)], i * 4)
  }
  return out
}
