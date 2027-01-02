/**
 * The crowd, drawn by the graphics card alone: every frame sets a few numbers, and each block works out its own height and colour.
 * `p` is the way through the story, from 0 to 1.
 */
export const VERTEX = `
attribute vec4 place; attribute vec2 seed;
uniform float p, t, reach; uniform vec3 mouse;
varying vec3 vN, vW; varying float vUp, vSeal, vShare, vHot, vLogo, vEdge, vSeed, vStand;
float step01(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
void main() {
  float d = length(place.xy * vec2(1., reach > 50. ? 1.3 : .8)) / reach;
  // Anyone can see it: every request its own height, and a few tall ones set off the rest.
  float rush = step01(.02, .3, p);
  float wave = sin(place.x * .2 - t * .8 + seed.x * 2.) * cos(place.y * .17 + t * .5) * .5 + .5;
  float tall = smoothstep(.94 - rush * .12, 1., place.w);
  float open = .5 + seed.y * 1.1 + wave * .9 + tall * (2.5 + seed.x * 4.5) * (.45 + rush * .75);
  // The seal runs out from the middle. What it has passed is one size, and dark.
  float seal = smoothstep(0., .22, step01(.30, .54, p) * 1.5 - d);
  float front = seal * (1. - seal) * 4.;
  float crest = step(.5, place.z) * step01(.5, .62, p) * (1. - step01(.7, .78, p));
  // The same part of every request is paid, whatever its size: all fill to one line.
  float share = smoothstep(0., .25, step01(.72, .88, p) * 1.5 - d);
  float lift = share * (1. - share) * 4.;
  // Only some of them stay up for the last picture, so that the line can be seen on every one.
  float stands = step(mod(place.x - .5, 4.), .5) * step(mod(place.y - .5, 7.), .5);
  float h = mix(mix(open, .8 + crest * 1.3, seal), mix(.1, 4., stands), share) + front * (1. + seed.x * 4.) + lift * seed.y * 1.6;
  h += exp(-dot(place.xy - mouse.xz, place.xy - mouse.xz) * .07) * .9 * (1. - share);
  float wide = mix(mix(.74, .93, seal), mix(.93, 1.3, stands), share) * (1. - front * .3);
  vec3 q = position * vec3(wide, 1., wide);
  q.y = q.y > 0. ? q.y - .5 + h : q.y - .5;
  float turn = front * (seed.y - .5) * 3.; mat2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
  q.xz = m * q.xz; vec3 nn = normal; nn.xz = m * nn.xz;
  vec4 w = vec4(q.x + place.x, q.y, q.z + place.y, 1.);
  vN = nn; vW = w.xyz; vUp = clamp(q.y / max(h, .01), 0., 1.); vSeal = seal; vShare = share; vLogo = place.z * step(.01, crest); vSeed = crest;
  vHot = step(.3, tall) * (1. - smoothstep(0., .3, seal)); vStand = stands; vEdge = front + lift * .5;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export const FRAGMENT = `
uniform vec3 ground, accent; uniform vec2 field; uniform float p, paid;
varying vec3 vN, vW; varying float vUp, vSeal, vShare, vHot, vLogo, vEdge, vSeed, vStand;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), R = reflect(-V, N), L = normalize(vec3(-.5, .8, .45));
  float fres = pow(1. - max(dot(N, V), 0.), 4.), dark = vSeal * (1. - vShare);
  float light = .52 + .48 * max(dot(N, L), 0.), deep = mix(.42, 1., smoothstep(0., .9, vUp));
  vec3 pearl = mix(vec3(.42, .5, .74), vec3(.86, .89, .97), smoothstep(0., .95, vUp));
  vec3 graphite = mix(vec3(.008, .009, .012), vec3(.026, .029, .036), vUp);
  vec3 open = mix(pearl, accent, vHot);
  vec3 shut = mix(graphite, vLogo > 1.5 ? accent : vec3(.72, .78, .93), step(.5, vLogo) * vSeed);
  float line = smoothstep(.004, -.004, vUp - paid) * vStand;
  vec3 level = mix(mix(vec3(.62, .71, .96), vec3(.9, .92, .97), vStand), accent, line);
  vec3 base = mix(mix(open, shut, vSeal), level, vShare);
  float shade = mix(deep, mix(.62, 1., smoothstep(0., .5, vUp)), vShare);
  float strip = smoothstep(.7, 1., dot(R, normalize(vec3(-.55, .6, -.58))));
  vec3 c = base * light * shade * 1.12;
  c += (mix(vec3(.75, .82, 1.), vec3(1., .72, .5), max(vHot, line * vShare)) * fres * mix(.3, .16, dark) + strip * mix(.12, .07, dark)) * shade;
  c += vec3(.85, .9, 1.) * vEdge * .22 * smoothstep(.6, 1., vUp);
  c = mix(c, ground, smoothstep(.62, 1., length(vW.xz / field)));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`
