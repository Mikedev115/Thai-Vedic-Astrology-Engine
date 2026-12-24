(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=typeof matchMedia==`function`?matchMedia(`(prefers-reduced-motion: reduce)`):null,t=()=>!!e?.matches,n=class{x;to;rate;constructor(e,t=11){this.x=this.to=e,this.rate=t}set(e,t=!1){this.to=e,t&&(this.x=e)}step(e){let n=this.to-this.x;return Math.abs(n)<8e-4||t()?(this.x=this.to,!1):(this.x+=n*(1-Math.exp(-e*this.rate)),!0)}},r=class{#e=0;#t=0;#n;constructor(e){this.#n=e}wake=()=>{this.#e||=(this.#t=performance.now(),requestAnimationFrame(this.#r))};stop(){cancelAnimationFrame(this.#e),this.#e=0}#r=e=>{this.#e=0;let t=Math.min(.05,Math.max(0,e-this.#t)/1e3);this.#t=e,this.#n(t,e)&&!this.#e&&(this.#e=requestAnimationFrame(this.#r))}},i=(e,t)=>e+((t-e)%360+540)%360-180,a=[`มกราคม`,`กุมภาพันธ์`,`มีนาคม`,`เมษายน`,`พฤษภาคม`,`มิถุนายน`,`กรกฎาคม`,`สิงหาคม`,`กันยายน`,`ตุลาคม`,`พฤศจิกายน`,`ธันวาคม`],o=[`Sun`,`Moon`,`Mars`,`Mercury`,`Jupiter`,`Venus`,`Saturn`,`Rahu`,`Ketu`,`Uranus`],s=(e,t)=>{let n=(t%360+360)%360,r=Math.floor(n/30)+1;return{body:e,longitude:n,sign:r,degreeInSign:n-(r-1)*30}},c=[`Mercury`,`Venus`,`Mars`,`Jupiter`,`Saturn`,`Uranus`],l=Math.PI/180,u=864e5,d=173.1446,f=149597870.7,p=e=>Math.sin(e*l),m=e=>Math.cos(e*l),h=e=>(e%360+360)%360,g=e=>(e-Date.UTC(2e3,0,1,12))/u/36525,_=e=>23.857092+(5028.796195*e+1.1054348*e*e)/3600,v={Mercury:[.38709843,0,.20563661,2123e-8,7.00559432,-.00590158,252.25166724,149472.67486623,77.45771895,.15940013,48.33961819,-.12214182],Venus:[.72332102,-26e-8,.00676399,-5107e-8,3.39777545,43494e-8,181.9797085,58517.8156026,131.76755713,.05679648,76.67261496,-.27274174],Earth:[1.00000018,-3e-8,.01673163,-3661e-8,-54346e-8,-.01337178,100.46691572,35999.37306329,102.93005885,.3179526,-5.11260389,-.24123856],Mars:[1.52371243,97e-8,.09336511,9149e-8,1.85181869,-.00724757,-4.56813164,19140.29934243,-23.91744784,.45223625,49.71320984,-.26852431],Jupiter:[5.20248019,-2864e-8,.0485359,18026e-8,1.29861416,-.00322699,34.33479152,3034.90371757,14.27495244,.18199196,100.29282654,.13024619,-12452e-8,.0606406,-.35635438,38.35125],Saturn:[9.54149883,-3065e-8,.05550825,-32044e-8,2.49424102,.00451969,50.07571329,1222.11494724,92.86136063,.54179478,113.63998702,-.25015002,25899e-8,-.13434469,.87320147,38.35125],Uranus:[19.18797948,-20455e-8,.0468574,-155e-7,.77298127,-.00180155,314.20276625,428.49512595,172.43404441,.09266985,73.96250215,.05739699,58331e-8,-.97731848,.17689245,7.67025]};function y(e,t){let n=v[e],r=e=>n[e]+n[e+1]*t,[i=0,a=0,o=0,s=0]=n.slice(12);return{a:r(0),e:r(2),incl:r(4),peri:r(8),node:r(10),M:r(6)-r(8)+i*t*t+a*m(s*t)+o*p(s*t)}}function b({a:e,e:t,incl:n,peri:r,node:i},a){let[o,s]=[e*(Math.cos(a)-t),e*Math.sqrt(1-t*t)*Math.sin(a)],c=r-i,[l,u]=[o*m(c)-s*p(c),o*p(c)+s*m(c)];return[l*m(i)-u*p(i)*m(n),l*p(i)+u*m(i)*m(n),u*p(n)]}function x(e,t){let n=y(e,t),r=(h(n.M+180)-180)*l,i=r;for(let e=0;e<9;e++)i-=(i-n.e*Math.sin(i)-r)/(1-n.e*Math.cos(i));return b(n,i)}var S=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],ee=e=>Math.hypot(...e);function te(e){return{lon:h(Math.atan2(e[1],e[0])/l-_(0)),lat:Math.atan2(e[2],Math.hypot(e[0],e[1]))/l,au:ee(e)}}function ne(e){let t=218.3164477+481267.88123421*e,n=297.8501921+445267.1114034*e,r=357.5291092+35999.0502909*e,i=134.9633964+477198.8675055*e,a=93.272095+483202.0175233*e,o=t+6.288774*p(i)+1.274027*p(2*n-i)+.658314*p(2*n)+.213618*p(2*i)-.185116*p(r)-.114332*p(2*a)+.058793*p(2*n-2*i)+.057066*p(2*n-r-i)+.053322*p(2*n+i)+.045758*p(2*n-r)-.040923*p(r-i)-.03472*p(n)-.030383*p(r+i)+.015327*p(2*n-2*a),s=5.128122*p(a)+.280602*p(i+a)+.277693*p(i-a)+.173237*p(2*n-a)+.055413*p(2*n-i+a)+.046271*p(2*n-i-a)+.032573*p(2*n+a),c=385000.56-20905.355*m(i)-3699.111*m(2*n-i)-2955.968*m(2*n)-569.925*m(2*i);return{lon:h(o-_(e)),lat:s,au:c/f}}var re=e=>h(125.0445479-1934.1362891*e-_(e));function C(e,t,n=x(`Earth`,g(t))){let r=g(t);return te(S(x(e,r-ee(S(x(e,r),n))/d/36525),n))}function ie(e){let t=g(e),n=x(`Earth`,t),r={Sun:te(S([0,0,0],n)),Moon:ne(t),Rahu:{lon:re(t),lat:0,au:384400/f}};for(let t of c)r[t]=C(t,e,n);return r}var ae=(e,t)=>te(x(e,g(t))),oe=e=>v[e][0];function se(e,t,n){let r=y(e,g(t));return Array.from({length:n+1},(e,t)=>te(b(r,t/n*2*Math.PI)))}function ce(e,t){let n=re(g(e));return Array.from({length:t+1},(e,r)=>{let i=r/t*360;return{lon:h(n+Math.atan2(p(i)*m(5.145),m(i))/l),lat:Math.asin(p(i)*p(5.145))/l,au:384400/f}})}function w(e,t,n){let r=23.4392911-.0130042*n,[i,a,o]=[m(t)*m(e),m(t)*p(e),p(t)];return{lon:h(Math.atan2(a*m(r)+o*p(r),i)/l-_(n)),lat:Math.asin(o*m(r)-a*p(r))/l}}var le=e=>h(280.46061837+360.98564736629*g(e)*36525),ue=e=>e===`Sun`||e===`Moon`||e===`Rahu`||c.includes(e),T=e=>Math.round(e*10)/10;function E(e,t,n=500){let r=e*Math.PI/180;return[T(n+t*Math.cos(r)),T(n-t*Math.sin(r))]}var de=e=>75+e,et=e=>90+(e-1)*30;function tt(e,t,n){let r=``;for(let i=0;i<e;i++){let a=de(i*360/e);r+=`M${E(a,t)}L${E(a,n)}`}return r}var nt=(e,t)=>e.filter(e=>e.sign===t).map(e=>e.body);function rt({r:e,h:t},n,r,i){let a=Math.abs(n),o=Math.abs(r);if(Math.hypot(n,r)>e-i)return 0;if(a<t-i&&o>t+i)return r>0?1:7;if(o<t-i&&a>t+i)return n<0?4:10;if(a>t+i&&o>t+i&&Math.abs(a-o)/Math.SQRT2>i){let e=o>a;return n<0?r>0?e?2:3:e?6:5:r<0?e?8:9:e?12:11}return 0}var it=new Map;function at(e,t,n,r){if(n===0)return[];let i=[e.r,e.h,t,n,r].join(),a=it.get(i);return a||it.set(i,a=ot(e,t,n,r)),a}function ot(e,t,n,r){let i=(t-1)%3==0,[a,o]=E(et(t),.7*e.r,0),s=-o;if(n===1)return[{x:a,y:s,gap:r}];if(n===2&&i)return[{x:a-r/2,y:s,gap:r},{x:a+r/2,y:s,gap:r}];for(let i=r;;i*=.96){let r=null,o=1/0,c=Math.ceil(e.r/i)*i;for(let l=0;l<8;l++)for(let u=0;u<8;u++){let d=[];for(let n=c+u*i/8;n>-e.r;n-=i)for(let r=-c-l*i/8;r<e.r;r+=i)rt(e,r,n,i*.55)===t&&d.push({x:r,y:n,gap:i});if(d.length<n)continue;let f=e=>Math.hypot(e.x-a,e.y-s),p=d.sort((e,t)=>f(e)-f(t)).slice(0,n),m=p.reduce((e,t)=>e+f(t),0);m<o-1e-6&&([r,o]=[p,m])}if(r)return st(e,t,r.sort((e,t)=>Math.abs(e.y-t.y)>.01?t.y-e.y:e.x-t.x))}}function st(e,t,n){let r=[];for(let e of n){let t=r.at(-1);t&&Math.abs(t[0].y-e.y)<.01?t.push(e):r.push([e])}let i=e=>(e[0].x+e[e.length-1].x)/2,a=i(r.reduce((e,t)=>t.length>e.length?t:e));for(let n of r){let r=a-i(n);if(n.every(n=>rt(e,n.x+r,n.y,n.gap*.55)===t))for(let e of n)e.x+=r}return n}function ct({r:e,h:t},n){let r=T(Math.sqrt(e*e-t*t)),i=T(e*Math.SQRT1_2),a=``;for(let e of[-t,t])a+=`M${n+e} ${n-r}V${n+r}M${n-r} ${n+e}H${n+r}`;for(let e of[-1,1])for(let r of[-1,1])a+=`M${n+e*t} ${n+r*t}L${n+e*i} ${n+r*i}`;return a}var lt=Object.entries({Ari:`Gam2 Bet Alp 41`,Tau:`Bet Eps Del1 Gam The2 Alp Zet, Gam Lam Omi`,Gem:`Alp Tau Eps Mu Eta, Alp Bet Del Zet Gam, Del Lam Xi`,Cnc:`Iot Gam Del Alp, Del Bet`,Leo:`Eps Mu Zet Gam1 Eta Alp The Bet Del Gam1, Del The`,Vir:`Bet Eta Gam The Alp, Gam Del Eps, Del Zet Tau`,Lib:`Gam Bet Alp2 Sig`,Sco:`Bet1 Del Pi, Del Sig Alp Tau Eps Mu1 Zet2 Eta The Iot1 Kap Lam Ups`,Sgr:`Gam2 Del Eps Gam2, Del Lam Phi Zet Eps Eta, Phi Sig Tau Zet`,Cap:`Alp2 Bet Psi Ome Zet Del Gam Iot The Bet`,Aqr:`Eps Bet Alp Gam Zet2 Eta, Alp The Lam Tau2 Del`,Psc:`Gam Kap Lam Iot The Gam, Iot Ome Del Eps Mu Nu Alp Omi Eta Phi Tau`}).flatMap(([e,t],n)=>t.split(`, `).flatMap(t=>{let r=t.split(` `).map(t=>`${t} ${e}`);return r.slice(1).map((e,t)=>[r[t],e,n])})),ut={usual:{text:`ปกติ`,note:`เดินหน้า`,ink:[.72,.78,.9]},back:{text:`พักร`,note:`ถอยหลัง`,ink:[1,.36,.72]},slow:{text:`มนท์`,note:`ช้ากว่าปกติ`,ink:[1,.74,.2]},fast:{text:`เสริด`,note:`เร็วกว่าปกติ`,ink:[.2,.92,.72]}},D=864e5,dt={Mercury:[.9,1.7],Venus:[.6,1.25],Mars:[.27,.68],Jupiter:[.05,.2],Saturn:[.025,.1],Uranus:null};function en(e,t){if(t<0)return`back`;let n=dt[e];return n?t<n[0]?`slow`:t>=n[1]?`fast`:`usual`:`usual`}function tn(e,t){let n=e(0);for(let r=t;n&&r<760;r+=t){let i=e(r);if(!i)return null;if(i===n)continue;let a=r-t+1;for(;a<r&&e(a)===n;)a++;return{pace:e(a),days:a}}return null}var nn={Mercury:1,Venus:3,Mars:4,Jupiter:6,Saturn:6,Uranus:6},rn=class{world;step;#e=new Map;constructor(e){this.world=e,this.step=nn[e]*D}#t(e){let t=this.#e.get(e);if(!t){let n=e*this.step,[r,i]=[C(this.world,n),C(this.world,n+D/2)],a=(h(i.lon-r.lon+180)-180)*2;this.#e.size>3e3&&this.#e.clear(),this.#e.set(e,t={t:n,sun:ae(this.world,n),sky:r,pace:en(this.world,a)})}return t}about(e,t){let[n,r]=[Math.floor((e-t*D)/this.step),Math.ceil((e+t*D)/this.step)];return Array.from({length:r-n+1},(e,t)=>this.#t(n+t))}next(e){return tn(t=>{let n=e+t*D;return en(this.world,h(C(this.world,n+D/2).lon-C(this.world,n-D/2).lon+180)-180)},nn[this.world])}},O=Math.PI/180,k=e=>Number.isInteger(e)?`${e}.`:String(+e.toFixed(5)),A=(...e)=>`vec${e.length}(${e.map(k).join(`,`)})`,j=(e,t,n=.35)=>`
float ${e}(vec3 n, float ragged) {
  float s = 0.;
  ${t.map(([e,t,r,i=1])=>{let a=[Math.cos(e*O)*Math.cos(t*O),Math.cos(e*O)*Math.sin(t*O),Math.sin(e*O)],o=r*O;return`s = max(s, ${k(i)} * smoothstep(${k(o*(1+n))}, ${k(o*(1-n))}, distance(n, ${A(...a)}) + ragged * ${k(Math.min(1,o*4))}));`}).join(`
  `)}
  return s;
}`,an=e=>`
vec3 belt(float l) {
  const vec4 B[${e.length}] = vec4[](${e.map(([e,...t])=>A(...t,e)).join(`, `)});
  vec3 c = B[0].rgb;
  for (int i = 1; i < ${e.length}; i++) c = mix(c, B[i].rgb, smoothstep(B[i - 1].a, B[i].a, l));
  return c;
}`,on=(e,t)=>`
float ${e}(vec3 n) {
  float s = 0.;
  ${t.map(([e,t,n,r=1],i)=>{let a=[Math.cos(e*O)*Math.cos(t*O),Math.cos(e*O)*Math.sin(t*O),Math.sin(e*O)];return`s += ${k(r)} * ray(n, ${A(...a)}, ${k(n*O)}, ${k(i*7.3)});`}).join(`
  `)}
  return s;
}`,sn=`#version 300 es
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
`,M=(e,t)=>`${sn}${e}
void main() {
  vec2 p = at * 2. - 1.;
  vec3 n = normalize(face == 0 ? vec3(1, -p.y, -p.x) : face == 1 ? vec3(-1, -p.y, p.x) : face == 2 ? vec3(p.x, 1, p.y) :
    face == 3 ? vec3(p.x, -1, -p.y) : face == 4 ? vec3(p.x, -p.y, 1) : vec3(-p.x, -p.y, -1));
  ${t?`if (part == 1) {
    vec3 u = normalize(cross(abs(n.z) > .9 ? vec3(1, 0, 0) : vec3(0, 0, 1), n)), v = cross(n, u);
    float h[3];
    for (int i = none; i < 3; i++) h[i] = high(normalize(n + (i == 1 ? u : i == 2 ? v : vec3(0)) * texel));
    vec3 slope = (u * (h[1] - h[0]) + v * (h[2] - h[0])) / texel;
    ink = vec4(clamp((normalize(n - slope) - n) / 1.6 + .5, 0., 1.), ${e.includes(`lamps(`)?`lamps(n)`:`0.`});
    return;
  }`:``}
  ink = colour(n);
}`,cn=`
${j(`sea`,[[33,-16,18],[28,17,11],[8,31,13],[17,59,7.5],[15,-52,17],[-2,-38,13],[-13,-22,13],[-24,-39,7],[-6,51,11],[-15,35,6],[50,-5,9,.6],[55,-40,7,.5],[27,148,5],[-20,95,6,.5],[-33,163,6,.6]])}
${on(`young`,[[-43.3,-11.2,74],[9.6,-20.1,22,.8],[8.1,-38,17,.8],[23.7,-47.4,13,1.2],[16,47,14,.5],[-9,61,14,.4],[36,103,24,.7],[-22,-120,26,.6]])}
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
}`,ln=`
${j(`plain`,[[31,162,14],[60,40,26,.7],[-10,-70,15,.6],[15,-150,12,.5]])}
${on(`young`,[[-34,-13,42,.9],[11,-31,26,.8],[58,-20,60,.8],[-22,95,30,.8],[5,125,34,.7],[-55,-140,36,.8],[27,-100,22]])}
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
}`,un=`
${j(`dry`,[[23,3,15],[23,20,14],[22,31,9],[23,46,11],[31,58,8,.8],[41,62,8,.7],[40,84,8],[42,104,9,.9],[27,71,5,.8],[-24,132,13,.95],[-29,122,7,.8],[-23,18,8,.8],[-23,-69,4],[-43,-68,6,.6],[35,-112,9,.8],[27,-103,6,.7],[7,46,7,.7]],.5)}
${j(`wet`,[[-4,-62,17],[2,20,11],[2,113,15],[18,98,9,.8],[-6,143,8],[10,-84,7,.8],[6,-8,8,.7],[-15,-42,7,.5],[24,92,6,.6]],.5)}
${j(`peaks`,[[34,79,7],[31,88,8],[32,96,6],[38,73,5],[42,78,5,.8],[0,-78,4],[-10,-76,4.5],[-19,-67,6],[-31,-70,4],[-42,-72,4,.8],[38,-107,6,.8],[46,-113,6,.8],[54,-122,6,.8],[62,-145,7,.9],[46,10,4,.8],[42,44,4,.8],[33,50,6,.6],[10,39,5,.6],[50,96,7,.6],[66,135,9,.5],[62,10,5,.5]],.6)}
${j(`crowds`,[[50,8,11],[53,-1,5],[43,12,6,.8],[52,30,11,.6],[39,-78,8],[41,-88,7,.9],[31,-88,9,.6],[35,-118,4],[24,78,11,.9],[27,85,7],[34,116,8],[25,113,6,.9],[36,138,5],[37,127,3],[14,101,4],[11,107,4,.8],[-7,110,5],[14,121,3],[-23,-46,6,.9],[-34,-59,4,.8],[30,31,3.5],[7,5,6,.6],[-27,28,4,.8],[-35,147,5,.6],[20,-99,5,.8],[34,38,6,.6],[25,52,4,.7]],.6)}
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
  float green = smoothstep(.27, .16, distance(n, ${A(Math.cos(74*O)*Math.cos(-41*O),Math.cos(74*O)*Math.sin(-41*O),Math.sin(74*O))}) + rough * .06);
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
}`,dn=`
${j(`dark`,[[9,69,9],[-1,66,7],[44,-32,15,.95],[58,-20,9,.7],[-3,-4,7],[-9,18,8,.9],[-9,32,7,.9],[-22,108,12,.85],[-25,135,11,.95],[-34,160,11,.9],[-32,190,12,.9],[-36,215,10,.8],[-26,-38,14,.85],[-20,-60,8,.7],[-27,-92,6,.8],[46,115,14,.5],[-57,130,13,.6],[-52,20,14,.6],[-50,-110,12,.5],[-60,-30,12,.6]],.5)}
${j(`dust`,[[-42,70,14],[5,-110,20,.7],[22,25,16,.6],[20,160,20,.6],[-49,-43,9,.7]],.5)}
float cone(vec3 n, vec3 c, float r) { float d = distance(n, c) / r; return d > 1. ? 0. : smoothstep(1., .88, d) * .35 + (1. - d) * .65 - smoothstep(.17, .13, d) * .22; }
float rift(vec3 n, out float along) { // Valles Marineris
  const vec3 a = ${A(Math.cos(-6*O)*Math.cos(-98*O),Math.cos(-6*O)*Math.sin(-98*O),Math.sin(-6*O))}, b = ${A(Math.cos(-13*O)*Math.cos(-48*O),Math.cos(-13*O)*Math.sin(-48*O),Math.sin(-13*O))};
  vec3 w = n + wind(n * 9., 4) * .05; along = clamp(dot(w - a, b - a) / dot(b - a, b - a), 0., 1.);
  float d = distance(w, normalize(mix(a, b, along))), wide = .012 + .032 * sin(along * 3.1) ;
  return smoothstep(wide * 1.25, wide * .45, d + noise(n * 34.) * .012);
}
float high(vec3 n) {
  float x, south = smoothstep(.25, -.25, n.z + fbm(n * 3., 4) * .5);
  float h = craters(n, 3.4, .5).x * mix(.18, .95, south) + fbm(n * 6., 8) * .022 + ridge(n * 14., 5) * .006 - rift(n, x) * .035;
  h += cone(n, ${A(Math.cos(18.6*O)*Math.cos(-134*O),Math.cos(18.6*O)*Math.sin(-134*O),Math.sin(18.6*O))}, .16) * .055;
  h += cone(n, ${A(Math.cos(-9*O)*Math.cos(-120.4*O),Math.cos(-9*O)*Math.sin(-120.4*O),Math.sin(-9*O))}, .11) * .035;
  h += cone(n, ${A(Math.cos(1.5*O)*Math.cos(-113*O),Math.cos(1.5*O)*Math.sin(-113*O),Math.sin(1.5*O))}, .09) * .03;
  h += cone(n, ${A(Math.cos(11.9*O)*Math.cos(-104*O),Math.cos(11.9*O)*Math.sin(-104*O),Math.sin(11.9*O))}, .10) * .035;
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
}`,er=`
${an([[-90,.42,.43,.46],[-66,.5,.48,.46],[-54,.62,.56,.5],[-46,.71,.65,.57],[-41,.55,.46,.39],[-36,.83,.77,.68],[-32,.6,.49,.4],[-27,.89,.84,.75],[-21,.87,.79,.68],[-18,.52,.33,.22],[-13,.67,.46,.32],[-9,.49,.29,.19],[-6,.9,.84,.72],[-1,.85,.75,.59],[4,.92,.87,.76],[7,.83,.74,.61],[9.5,.45,.26,.17],[14,.57,.35,.23],[18,.62,.43,.31],[21.5,.9,.84,.74],[25.5,.6,.42,.3],[29,.82,.75,.65],[36,.7,.63,.55],[40,.55,.47,.41],[47,.67,.61,.54],[60,.51,.49,.47],[90,.4,.42,.46]])}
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
}`,tr=`
${an([[-90,.55,.5,.38],[-68,.67,.59,.43],[-55,.77,.68,.49],[-46,.83,.74,.54],[-38,.76,.65,.45],[-30,.88,.78,.56],[-22,.8,.68,.47],[-14,.87,.77,.55],[-8,.93,.85,.65],[0,.95,.88,.69],[8,.92,.83,.62],[14,.8,.68,.46],[20,.88,.79,.57],[27,.81,.7,.49],[34,.86,.78,.58],[42,.75,.66,.48],[50,.8,.73,.55],[60,.69,.65,.5],[70,.61,.6,.49],[76,.5,.53,.46],[90,.42,.45,.4]])}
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
}`,nr=`
${an([[-90,.4,.64,.72],[-45,.42,.67,.75],[-10,.46,.71,.78],[10,.48,.73,.79],[28,.53,.77,.82],[42,.63,.83,.86],[50,.69,.87,.88],[70,.72,.89,.89],[90,.75,.9,.9]])}
vec4 colour(vec3 n) {
  float l = degrees(asin(clamp(n.z, -1., 1.)));
  vec3 q = vec3(n.xy, n.z * 4.), w = wind(q * 2.4, 4);
  vec3 k = belt(l + w.z * 2.5);
  k *= 1. + noise(vec3(4., 9., n.z * 19.)) * .055 + noise(vec3(1., 6., n.z * 48.)) * .03 + fbm(vec3(q.xy * 2.6, q.z * 6.) + w, 6) * .07;
  float puff = smoothstep(.36, .58, noise(vec3(n.xy * 7., n.z * 22.) + w * 1.2)) * (smoothstep(7., 0., abs(l - 34.)) + smoothstep(5., 0., abs(l + 27.)) * .6);
  return vec4(clamp(mix(k, vec3(.93, .98, .98), puff * .6), 0., 1.), 1);
}`;function rr(){let e=new Uint8Array(32**3*4),t=625341585;for(let n=0;n<e.length;n++)t^=t<<13,t^=t>>>17,t^=t<<5,e[n]=t>>>24;return e}var ir={0:{ink:M(`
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
}`,!1),relief:!1},1:{ink:M(cn,!0),relief:!0},2:{ink:M(ln,!0),relief:!0},3:{ink:M(`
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
}`,!1),relief:!1},4:{ink:M(un,!0),relief:!0},5:{ink:M(dn,!0),relief:!0},6:{ink:M(er,!1),relief:!1},7:{ink:M(tr,!1),relief:!1},8:{ink:M(nr,!1),relief:!1},11:{ink:M(`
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
}`,!1),relief:!1}},ar=2.4,or=2048;function sr(e){let t=t=>{let n=Math.sin(t*127.1+e*311.7)*43758.5453;return n-Math.floor(n)};return e=>{let n=Math.floor(e),r=e-n,i=r*r*(3-2*r);return t(n)+(t(n+1)-t(n))*i}}var cr=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function lr(e){let t=new Uint8Array(or*4),[n,r,i]=[sr(1),sr(2),sr(3)];for(let a=0;a<or;a++){let o=1+(a+.5)/or*1.4,s=0,c=[.8,.8,.8];if(e===`Saturn`){let e=.5*n(o*60)+.3*r(o*170)+.2*i(o*420),t=(e,t,n=.006)=>cr(e-n,e+n,o)*(1-cr(t-n,t+n,o)),[a,l,u,d,f,p]=[t(1.11,1.236,.02),t(1.239,1.527),t(1.527,1.951),t(1.951,2.027),t(2.027,2.269),t(2.322,2.33,.003)];s=a*.03+l*(.1+.22*cr(1.24,1.52,o)+.18*(e-.5))+u*(.8+.4*(e-.35))+d*(.06+.12*e)+f*(.6+.22*(e-.5))+p*.3,Math.abs(o-2.214)<.0035&&(s*=.08),Math.abs(o-2.265)<.0015&&(s*=.3);let m=u*(.72+.42*(e-.35)+.12*cr(1.6,1.9,o))+f*(.66+.16*(e-.5))+l*(.42+.2*e)+d*.42+(a+p)*.5,h=u*.9+f*.55+l*.6+d*.4;c=[m*1.06,m*(1-.07*h),m*(.96-.24*h)]}else{for(let[e,t,n]of[[1.637,.002,.16],[1.652,.002,.16],[1.666,.002,.18],[1.75,.003,.26],[1.786,.003,.26],[1.834,.002,.18],[1.863,.002,.2],[1.9,.003,.26],[2.006,.006,.62]])s=Math.max(s,n*(1-cr(t*.6,t*1.8,Math.abs(o-e))));c=[.62,.68,.72]}t.set([...c.map(e=>Math.round(Math.min(1,Math.max(0,e))*255)),Math.round(Math.min(1,Math.max(0,s))*255)],a*4)}return t}var N=`#version 300 es
precision highp float;
precision highp int;
`,ur=`
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`,dr=`${N}
out vec2 at;
void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0, 1); }`,ei=`${N}${ur}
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
}`,ti=`${N}
in vec2 at; out vec4 colour;
uniform sampler2D picture; uniform vec3 right, up, back; uniform vec3 lens; uniform float shown;
void main() {
  vec2 p = at * 2. - 1.;
  vec3 d = normalize(right * p.x * lens.x + up * (p.y - lens.z) * lens.y - back);
  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
  colour = vec4(textureLod(picture, uv, 0.).rgb * shown, 1);
}`,ni=`${N}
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
}`,ri=`${N}
in vec4 look; out vec4 colour;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = (smoothstep(1., .0, d) * .55 + smoothstep(.55, .25, d) * .7) * look.a;
  colour = vec4(look.rgb * a, a * .4);
}`,ii=`${N}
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
}`,ai=`${N}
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
}`,oi=`${N}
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
}`,si=`${N}
in vec4 look; in vec2 at; out vec4 colour;
void main() {
  vec2 e = abs(at * 2. - 1.);
  float a = look.a * (.45 + .75 * pow(e.y, 3.) + .5 * pow(e.x, 10.)); // stronger at the edges
  colour = vec4(look.rgb * a, a * .5);
}`,ci=`${N}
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
}`,li=`${N}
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
}`,ui=e=>`${N}#define kind ${e}
#define solid_ground (kind == 1 || kind == 2 || kind == 4 || kind == 5)
#define ringed (kind == 7 || kind == 8)
${e>8?ur:``}
in vec3 place; out vec4 colour;
uniform vec3 eye, centre, back, light; uniform vec2 depth; uniform float radius, reach, time, dim;
uniform float fill; // light on the dark side, so that small bodies can be seen from afar
uniform mat3 pose; uniform int soft;
uniform mediump samplerCube skin, relief, clouds; uniform sampler2D rings;
// How much wider than high it is: they turn fast.
const float SQUASH = ${e===7?`.1086`:e===6?`.0694`:e===8?`.0235`:`0.`};

#if ringed
vec4 ring(float r, float wide) { // r in radii of the planet, wide is that of a pixel
  float x = (r - 1.) / ${ar-1};
  if (x < 0. || x > 1.) return vec4(0);
  return textureLod(rings, vec2(x, .5), log2(max(wide * ${(or/(ar-1)).toFixed(1)}, 1.)));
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
    vec3 N = normalize(m + pose * ((rough.rgb - .50196) * 1.6 * ${e===4?`1.`:`.95`}));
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
      vec3 l = light * pose, o = m * pose * vec3(1, 1, ${(1-(e===7?.098:.023)).toFixed(3)}); float f = -o.z / l.z;
      if (f > 0.) lit *= 1. - .82 * ring(length((o + l * f).xy), .012).a;
    }
    #endif
    s *= lit * ${{1:`1.32`,2:`1.55`,3:`1.02`,5:`1.32`,6:`1.10`,7:`1.05`,8:`1.05`}[e]??`1.`} * (1. - fill * .6) + fill * (.45 + .55 * face);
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
    vec3 air = ${e===4?`vec3(.26, .54, 1.) * pow(1. - x, 3.2) * (.05 + .85 * smoothstep(-.3, .6, day))`:e===3?`vec3(1., .85, .58) * pow(1. - x, 3.) * .34 * smoothstep(-.35, .6, day)`:`vec3(.92, .60, .44) * pow(1. - x, 3.) * .22 * smoothstep(-.2, .6, day)`};
    ink += vec4(air * out_, 0);
  }
#elif kind == 9
  {
    float rays = .35 + 1.1 * noise(q * 5. + 2.) * noise(q * 11. + time * .03) * 1.6, e = d - 1.;
    ink += vec4((vec3(.96, .93, 1.) * .9 * exp(-e * 16.) + vec3(.66, .60, 1.) * (.42 * exp(-e * 5.) + .26 * exp(-e * 1.7) * rays)) * (1. - x) * out_, 0);
  }
#endif
#if ringed
  if (k > 0. && rr < ${ar}) {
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
}`,di=256,ea=256,ta=3,na=class{gl;programs;land;none;#e=new Map;#t=new Map;#n=[];#r;#i;#a;constructor(e,t,n,r){this.gl=e,this.programs=t,this.land=n,this.none=r,this.#r=e.createFramebuffer(),this.#i=e.createTexture(),e.bindTexture(e.TEXTURE_3D,this.#i),e.texImage3D(e.TEXTURE_3D,0,e.RGBA8,32,32,32,0,e.RGBA,e.UNSIGNED_BYTE,rr()),e.texParameteri(e.TEXTURE_3D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_3D,e.TEXTURE_MAG_FILTER,e.NEAREST),this.#a=e.getExtension(`EXT_texture_filter_anisotropic`)}get busy(){return this.#n.length>0}get left(){return this.#n.length}of(e){return this.#t.get(e)??this.#e.get(e)??null}first(e){this.#n.push({kind:e,size:di,tile:0,made:null})}want(e,t,n){let r=this.of(e);if(!r||!ir[e])return;let i=t*2,a=i>di*2.4?1024:i>di*1.15?512:di;if(this.#t.has(e)){let t=this.#t.get(e);this.#t.delete(e),this.#t.set(e,t)}if(!(Math.min(a,n)<=r.size||this.#n.some(t=>t.kind===e)))for(let t of e===4?[4,11]:[e])this.#n.push({kind:t,size:Math.min(a,n),tile:0,made:null})}work(){let e=this.#n[0];if(!e)return;let{gl:t}=this,n=this.programs.get(e.kind)();if(!n){this.#n.push(this.#n.shift());return}let{program:r,at:i}=n;e.made??={size:e.size,skin:this.#c(e.size,e.kind===11),relief:ir[e.kind].relief?this.#c(e.size):null};let{skin:a,relief:o}=e.made,s=Math.ceil(e.size/ea),c=6*s*s,l=Math.floor(e.tile/c),u=Math.floor(e.tile/(s*s))%6,d=e.tile%(s*s);if(t.bindFramebuffer(t.FRAMEBUFFER,this.#r),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+u,l?o:a,0),t.viewport(0,0,e.size,e.size),t.enable(t.SCISSOR_TEST),t.scissor(d%s*ea,Math.floor(d/s)*ea,ea,ea),t.disable(t.DEPTH_TEST),t.disable(t.BLEND),t.useProgram(r),t.bindVertexArray(this.none),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_3D,this.#i),t.uniform1i(i.dice,1),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.land),t.uniform1i(i.land,0),t.uniform1i(i.face,u),t.uniform1i(i.part,l),t.uniform1f(i.texel,2/e.size),t.drawArrays(t.TRIANGLES,0,3),t.disable(t.SCISSOR_TEST),t.bindFramebuffer(t.FRAMEBUFFER,null),!(++e.tile<c*(o?2:1))){for(let e of[a,o])e&&(t.bindTexture(t.TEXTURE_CUBE_MAP,e),t.generateMipmap(t.TEXTURE_CUBE_MAP));this.#n.shift(),this.#o(e.kind,e.made)}}#o(e,t){if(t.size===di){this.#e.set(e,t);return}this.#s(e),this.#t.set(e,t);let n=[...this.#t.keys()].filter(e=>e!==11);n.length>ta&&(this.#s(n[0]),n[0]===4&&this.#s(11))}#s(e){let t=this.#t.get(e);t&&(this.gl.deleteTexture(t.skin),this.gl.deleteTexture(t.relief),this.#t.delete(e))}#c(e,t=!1){let{gl:n}=this,r=n.createTexture();return n.bindTexture(n.TEXTURE_CUBE_MAP,r),n.texStorage2D(n.TEXTURE_CUBE_MAP,Math.log2(e)+1,t?n.R8:n.RGBA8,e,e),n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MIN_FILTER,n.LINEAR_MIPMAP_LINEAR),n.texParameteri(n.TEXTURE_CUBE_MAP,n.TEXTURE_MAG_FILTER,n.LINEAR),this.#a&&n.texParameteri(n.TEXTURE_CUBE_MAP,this.#a.TEXTURE_MAX_ANISOTROPY_EXT,4),r}},ra=`modulepreload`,ia=function(e,t){return new URL(e,t).href},aa={},oa={},sa=function(e){return e.pathname.endsWith(`.css`)},ca=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},la=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);r=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(t.map(t=>{var r;t=ia(t,n);let i=(r=t,import.meta.resolve?new URL(import.meta.resolve(r)):new URL(r,import.meta.url)),o=sa(i);return ca(aa,i.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=o?e.styles:e.all,n=o?oa[i.href]:void 0;if(!n&&t.has(i.href))return;let r=document.createElement(`link`);if(r.rel=o?`stylesheet`:ra,o||(r.as=`script`),r.crossOrigin=``,r.href=i.href,a&&r.setAttribute(`nonce`,a),n&&delete oa[i.href],n?.isConnected?n.replaceWith(r):document.head.appendChild(r),o)return new Promise((e,t)=>{let n=a=>{r.removeEventListener(`load`,n),r.removeEventListener(`error`,n),a.type===`error`?(oa[i.href]=r,t(Error(`Unable to preload CSS for ${i}`))):e(a)};r.addEventListener(`load`,n),r.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},P={Sun:{r:.8,eye:2.6,ink:[1,.78,.36],kind:0,reach:5,pole:[286.13,63.87],spin:.01},Moon:{r:.11,eye:2.2,ink:[.86,.88,.94],kind:1,reach:1.02,pole:[270,66.56],spin:0},Mercury:{r:.17,eye:.8,ink:[.8,.72,.62],kind:2,reach:1.02,pole:[281.01,61.41],spin:.01},Venus:{r:.27,eye:1.2,ink:[1,.9,.66],kind:3,reach:1.12,pole:[272.76,67.16],spin:-.02},Earth:{r:.32,eye:0,ink:[.4,.65,1],kind:4,reach:1.2,pole:[0,90],spin:0},Mars:{r:.21,eye:1,ink:[1,.46,.28],kind:5,reach:1.1,pole:[317.68,52.89],spin:.03},Jupiter:{r:.58,eye:1.7,ink:[.98,.78,.56],kind:6,reach:1.02,pole:[268.06,64.5],spin:.06},Saturn:{r:.4,eye:1.2,ink:[.95,.82,.55],kind:7,reach:2.4,pole:[40.59,83.54],spin:.06},Uranus:{r:.32,eye:.8,ink:[.58,.9,.94],kind:8,reach:2.05,pole:[257.31,-15.18],spin:.04},Rahu:{r:.1,eye:1.5,ink:[.68,.64,.84],kind:9,reach:3.2,pole:[270,66.56],spin:0},Ketu:{r:.09,eye:1,ink:[.58,.7,.8],kind:10,reach:1.02,pole:[270,66.56],spin:.1}},ua={Mercury:1.75,Venus:2.75,Earth:4.1,Mars:5.9,Jupiter:7.7,Saturn:9.6,Uranus:11.4},da=.75,eo=.95,to=o.filter(e=>P[e]),F=12.9,no=8,ro=16,io=e=>e<.02?1.35:4.35+1.9*Math.log(e),ao=2.1,oo={Mercury:44,Venus:112.4,Mars:343.5,Jupiter:600,Saturn:760,Uranus:1100},so={Mercury:62,Venus:140,Mars:230,Jupiter:300,Saturn:380,Uranus:400},I=Math.PI/180,co=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],lo=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],L=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],R=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],z=e=>R(e,1/(Math.hypot(...e)||1));function B(e,t,n){let r=de(e)*I,i=t*I;return[n*Math.cos(i)*Math.cos(r),n*Math.sin(i),-n*Math.cos(i)*Math.sin(r)]}var uo=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n],es=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],ts=(e,t,n=t.lon)=>B(n,t.lat,ua[e]*t.au/oe(e)),ns=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},rs=[{ratio:2,skin:1024,half:!1},{ratio:1.25,skin:1024,half:!1},{ratio:1,skin:512,half:!0},{ratio:.7,skin:256,half:!0}],is=`space-level-2`;function as(){try{return Math.min(rs.length-1,Math.max(0,Number(localStorage.getItem(is))||0))}catch{return 0}}var os=[[1,.42,.3],[.45,.85,.42],[1,.82,.36],[.36,.66,1]],ss=e=>`rgb(${os[e%4].map(e=>Math.round((.35+.65*e)*255)).join(` `)})`,cs=`# Stars to magnitude 5.2: ecliptic longitude and latitude (J2000, degrees), magnitude, B-V, name.\r
# Source: Bright Star Catalogue, 5th revised edition (Hoffleit and Warren 1991), VizieR V/50.\r
104.08	-39.61	-1.5	0.0	Alp CMa\r
104.96	-75.82	-0.7	0.1	Alp Car\r
204.23	30.74	-0.0	1.2	Alp Boo\r
239.48	-42.60	-0.0	0.7	Alp1 Cen\r
285.32	61.73	0.0	0.0	Alp Lyr\r
81.86	22.86	0.1	0.8	Alp Aur\r
76.83	-31.12	0.1	-0.0	Bet Ori\r
115.79	-16.02	0.4	0.4	Alp CMi\r
345.31	-59.38	0.5	-0.2	Alp Eri\r
88.75	-16.03	0.5	1.9	Alp Ori\r
233.79	-44.14	0.6	-0.2	Bet Cen\r
69.79	-5.47	0.8	1.5	Alp Tau\r
301.78	29.30	0.8	0.2	Alp Aql\r
203.84	-2.05	1.0	-0.2	Alp Vir\r
249.76	-4.57	1.0	1.8	Alp Sco\r
113.22	6.68	1.1	1.0	Bet Gem\r
333.86	-21.14	1.2	0.1	Alp PsA\r
221.87	-52.88	1.3	-0.2	Alp1 Cru\r
221.65	-48.64	1.3	-0.2	Bet Cru\r
239.48	-42.60	1.3	0.9	Alp2 Cen\r
335.33	59.91	1.3	0.1	Alp Cyg\r
149.83	0.46	1.4	-0.1	Alp Leo\r
110.76	-51.36	1.5	-0.2	Eps CMa\r
80.95	-16.82	1.6	-0.2	Gam Ori\r
82.57	5.39	1.6	-0.1	Bet Tau\r
216.74	-47.83	1.6	1.6	Gam Cru\r
264.59	-13.79	1.6	-0.2	Lam Sco\r
83.46	-24.51	1.7	-0.2	Eps Ori\r
211.97	-72.24	1.7	0.0	Bet Car\r
221.87	-52.88	1.7	-0.3	Alp2 Cru\r
315.91	-32.91	1.7	-0.1	Alp Gru\r
62.08	30.13	1.8	0.5	Alp Per\r
113.40	-48.45	1.8	0.7	Del CMa\r
147.35	-64.46	1.8	-0.2	Gam2 Vel\r
135.20	49.68	1.8	1.1	Alp UMa\r
158.93	54.32	1.8	-0.0	Eps UMa\r
89.91	21.51	1.9	0.0	Bet Aur\r
99.10	-6.74	1.9	0.0	Gam Gem\r
173.13	-72.68	1.9	1.3	Eps Car\r
176.93	54.39	1.9	-0.2	Eta UMa\r
260.90	-46.15	1.9	1.4	Alp TrA\r
265.60	-19.65	1.9	0.4	The Sco\r
275.08	-11.05	1.9	-0.0	Eps Sgr\r
293.82	-36.27	1.9	-0.2	Alp Pav\r
2.58	-20.78	2.0	1.0	Bet Cet\r
88.57	66.10	2.0	0.6	Alp UMi\r
37.66	9.97	2.0	1.1	Alp Ari\r
84.68	-25.29	2.0	-0.2	Zet Ori\r
97.19	-41.25	2.0	-0.2	Bet CMa\r
110.24	10.10	2.0	0.0	Alp Gem\r
168.95	-67.20	2.0	0.0	Del Vel\r
147.28	-22.38	2.0	1.4	Alp Hya\r
230.10	45.27	2.0	0.1	\r
282.39	-3.45	2.0	-0.2	Sig Sgr\r
14.31	25.68	2.1	-0.1	Alp And\r
30.41	25.94	2.1	1.6	Bet And\r
56.17	22.43	2.1	-0.1	Bet Per\r
86.40	-33.07	2.1	-0.2	Kap Ori\r
171.62	12.27	2.1	0.1	Bet Leo\r
222.31	-22.08	2.1	1.0	The Cen\r
133.32	72.99	2.1	1.5	Bet UMi\r
262.45	35.84	2.1	0.1	Alp Oph\r
322.33	-35.43	2.1	1.6	Bet Gru\r
37.78	46.62	2.2	1.2	Alp Cas\r
82.36	-23.55	2.2	-0.2	Del Ori\r
161.19	-55.87	2.2	1.7	Lam Vel\r
212.32	-40.16	2.2	-0.0	Gam Cen\r
222.30	44.32	2.2	-0.0	Alp CrB\r
267.97	74.92	2.2	1.5	Gam Dra\r
324.84	57.12	2.2	0.7	Gam Cyg\r
35.12	51.21	2.3	0.3	Bet Cas\r
44.23	27.81	2.3	1.4	Gam1 And\r
138.55	-58.35	2.3	-0.3	Zet Pup\r
185.33	-67.12	2.3	0.2	Iot Car\r
165.70	56.38	2.3	0.0	Zet UMa\r
225.55	-39.59	2.3	-0.2	Eps Cen\r
230.25	-25.51	2.3	-0.2	Eta Cen\r
233.50	-30.03	2.3	-0.2	Alp Lup\r
242.57	-1.99	2.3	-0.1	Del Sco\r
255.34	-11.74	2.3	1.1	Eps Sco\r
345.49	-40.63	2.4	1.1	Alp Phe\r
139.43	45.13	2.4	-0.0	Bet UMa\r
150.48	47.14	2.4	0.0	Gam UMa\r
257.97	7.20	2.4	0.1	Eta Oph\r
266.47	-15.64	2.4	-0.2	Kap Sco\r
12.78	68.91	2.4	0.2	Alp Cep\r
331.89	22.10	2.4	1.5	Eps Peg\r
359.37	31.14	2.4	1.7	Bet Peg\r
43.93	48.81	2.5	-0.1	Gam Cas\r
44.32	-12.59	2.5	1.6	Alp Cet\r
119.54	-50.61	2.5	-0.1	Eta CMa\r
178.89	-63.72	2.5	-0.2	Kap Vel\r
224.95	-32.94	2.5	-0.2	Zet Cen\r
327.75	49.42	2.5	1.0	Eps Cyg\r
353.49	19.41	2.5	-0.0	Alp Peg\r
33.97	8.49	2.6	0.1	Bet Ari\r
81.38	-41.06	2.6	0.2	Alp Lep\r
82.17	-57.38	2.6	-0.1	Alp Col\r
89.94	13.77	2.6	-0.1	The Aur\r
149.61	8.81	2.6	1.1	Gam1 Leo\r
161.32	14.33	2.6	0.1	Del Leo\r
207.48	-44.51	2.6	-0.1	Del Cen\r
190.73	-14.50	2.6	-0.1	Gam Crv\r
197.37	-18.04	2.6	0.9	Bet Crv\r
229.37	8.50	2.6	-0.1	Bet Lib\r
232.08	25.51	2.6	1.2	Alp Ser\r
243.19	1.01	2.6	-0.1	Bet1 Sco\r
249.23	11.39	2.6	0.0	Zet Oph\r
283.64	-7.18	2.6	0.1	Zet Sgr\r
47.93	46.40	2.7	0.1	Del Cas\r
76.64	10.45	2.7	1.5	Iot Aur\r
120.30	-58.52	2.7	1.6	Pi Pup\r
190.52	-51.09	2.7	0.9	Mu Vel\r
230.37	-56.56	2.7	-0.2	Alp Mus\r
199.34	28.08	2.7	0.6	Eta Boo\r
208.11	40.62	2.7	1.0	Eps Boo\r
235.03	-25.05	2.7	-0.2	Bet Lup\r
242.30	17.24	2.7	1.6	Del Oph\r
194.49	78.44	2.7	0.9	Eta Dra\r
264.01	-14.01	2.7	-0.2	Ups Sco\r
274.58	-6.47	2.7	1.4	Del Sgr\r
300.94	31.24	2.7	1.5	Gam Aql\r
9.16	12.60	2.8	-0.2	Gam Peg\r
300.97	-64.78	2.8	0.6	Bet Hyi\r
75.28	-27.86	2.8	0.1	Bet Eri\r
79.67	-43.91	2.8	0.8	Bet Lep\r
83.00	-29.20	2.8	-0.2	Iot Ori\r
131.39	-43.27	2.8	0.4	Rho Pup\r
209.19	-62.14	2.8	-0.2	The Car\r
215.66	-50.42	2.8	-0.2	Del Cru\r
189.94	16.20	2.8	0.9	Eps Vir\r
213.13	-26.02	2.8	0.0	Iot Cen\r
225.08	0.33	2.8	0.1	Alp2 Lib\r
241.50	-21.24	2.8	-0.2	Gam Lup\r
241.09	42.70	2.8	0.9	Bet Her\r
251.46	-6.12	2.8	-0.3	Tau Sco\r
241.46	53.11	2.8	0.7	Zet Her\r
251.97	75.28	2.8	1.0	Bet Dra\r
265.34	27.94	2.8	1.2	Bet Oph\r
276.32	-2.14	2.8	1.0	Lam Sgr\r
342.12	-64.24	2.9	0.3	Alp Hyi\r
60.02	34.53	2.9	0.7	Gam Per\r
59.99	4.05	2.9	-0.1	Eta Tau\r
63.12	11.33	2.9	0.1	Zet Per\r
65.68	19.11	2.9	-0.2	Eps Per\r
95.30	-0.82	2.9	1.6	Mu Gem\r
117.73	-72.85	2.9	1.2	Tau Pup\r
112.19	-13.49	2.9	-0.1	Bet CMi\r
110.24	10.10	2.9	0.0	Alp Gem\r
174.57	40.12	2.9	-0.1	Alp2 CVn\r
249.39	-48.10	2.9	0.0	Gam TrA\r
251.84	-41.95	2.9	0.3	Bet TrA\r
242.94	-5.48	2.9	-0.2	Pi Sco\r
247.80	-4.04	2.9	0.1	Sig Sco\r
264.21	-32.27	2.9	1.5	Bet Ara\r
286.25	1.44	2.9	0.3	Pi Sgr\r
316.25	64.41	2.9	-0.0	Del Cyg\r
323.39	8.62	2.9	0.8	Bet Aqr\r
323.54	-2.60	2.9	0.3	Del Cap\r
309.67	-45.40	2.9	1.4	Alp Tuc\r
355.71	35.11	2.9	0.9	Eta Peg\r
42.35	20.58	3.0	0.1	Bet Tri\r
31.52	-15.94	3.0	1.4	Omi Cet\r
64.80	27.30	3.0	-0.1	Del Per\r
53.87	-33.20	3.0	1.6	Gam Eri\r
78.84	20.94	3.0	0.5	Eps Aur\r
84.78	-2.20	3.0	-0.2	Zet Tau\r
97.38	-53.37	3.0	-0.2	Zet CMa\r
99.94	2.07	3.0	1.4	Eps Gem\r
111.00	-46.13	3.0	-0.1	Omi2 CMa\r
140.70	9.72	3.0	0.8	Eps Leo\r
202.89	-67.50	3.0	0.3	Ups Car\r
141.23	29.00	3.0	1.6	Mu UMa\r
148.81	35.54	3.0	1.1	Psi UMa\r
191.67	-19.67	3.0	1.3	Eps Crv\r
193.45	-12.20	3.0	-0.1	Del Crv\r
230.15	-55.24	3.0	-0.2	Bet Mus\r
207.02	-13.74	3.0	0.9	Gam Hya\r
221.54	-28.98	3.0	-0.2	Mu Cen\r
197.66	49.55	3.0	0.2	Gam Boo\r
141.60	75.24	3.0	0.1	Gam UMi\r
264.93	-26.56	3.0	-0.2	Alp Ara\r
267.52	-16.71	3.0	0.5	Iot1 Sco\r
271.26	-6.99	3.0	1.0	Gam2 Sgr\r
289.80	36.19	3.0	0.0	Zet Aql\r
317.42	-23.05	3.0	-0.1	Gam Gru\r
333.35	10.66	3.0	1.0	Alp Aqr\r
86.42	-59.18	3.1	1.2	Bet Col\r
134.58	-10.97	3.1	1.0	Zet Hya\r
122.80	29.58	3.1	0.2	Iot UMa\r
131.84	17.96	3.1	1.6	Alp Lyn\r
184.21	-64.24	3.1	1.6	\r
170.37	-21.80	3.1	1.3	Nu Hya\r
214.54	-56.79	3.1	-0.0	Lam Cen\r
234.79	-24.03	3.1	-0.2	Kap Cen\r
256.16	-15.42	3.1	-0.2	Mu1 Sco\r
259.82	-33.09	3.1	1.6	Zet Ara\r
254.76	47.69	3.1	0.1	Del Her\r
273.63	-13.38	3.1	1.6	Eta Sgr\r
17.16	82.89	3.1	1.0	Del Dra\r
301.25	48.97	3.1	1.1	Bet1 Cyg\r
304.05	4.59	3.1	0.8	Bet Cap\r
299.10	-27.75	3.1	1.0	Alp Ind\r
23.27	-53.74	3.2	0.1	The1 Eri\r
310.47	-76.76	3.2	1.6	Gam Hyi\r
71.92	-15.38	3.2	0.5	Pi3 Ori\r
79.45	18.28	3.2	-0.2	Eta Aur\r
72.06	-44.96	3.2	1.5	Eps Lep\r
107.15	-66.07	3.2	-0.1	Nu Pup\r
127.26	34.90	3.2	0.5	The UMa\r
242.36	-46.20	3.2	0.2	Alp Cir\r
238.66	-21.43	3.2	-0.2	Del Lup\r
243.51	16.44	3.2	1.0	Eps Oph\r
251.82	31.84	3.2	1.1	Kap Oph\r
183.38	84.76	3.2	-0.1	Zet Dra\r
252.07	59.55	3.2	1.4	Pi Her\r
267.92	-13.62	3.2	1.2	\r
280.18	-3.95	3.2	-0.1	Phi Sgr\r
291.92	55.01	3.2	-0.1	Gam Lyr\r
304.91	18.73	3.2	-0.1	The Aql\r
333.04	43.69	3.2	1.0	Zet Cyg\r
35.55	71.15	3.2	-0.2	Bet Cep\r
60.09	64.67	3.2	1.0	Gam Cep\r
21.81	24.35	3.3	1.3	Del And\r
350.44	-48.20	3.3	0.9	Bet Phe\r
37.83	-74.58	3.3	-0.1	Alp Dor\r
75.39	-39.05	3.3	-0.1	Mu Lep\r
93.44	-0.89	3.3	1.6	Eta Gem\r
144.11	-83.04	3.3	0.2	Alp Pic\r
128.69	-63.77	3.3	1.5	Sig Pup\r
126.04	-44.94	3.3	1.2	Xi Pup\r
217.44	-67.38	3.3	-0.1	Ome Car\r
203.06	-61.45	3.3	-0.1	\r
163.42	9.67	3.3	-0.0	The Leo\r
151.07	51.66	3.3	0.1	Del UMa\r
218.62	-13.05	3.3	1.1	Pi Hya\r
230.69	-7.64	3.3	1.7	Sig Lib\r
184.95	71.09	3.3	1.2	Iot Dra\r
260.74	-20.18	3.3	0.4	Eta Sco\r
261.39	-1.84	3.3	-0.2	The Oph\r
264.29	-33.11	3.3	-0.1	Gam Ara\r
269.75	13.67	3.3	1.0	Nu Oph\r
275.68	20.44	3.3	0.9	Eta Ser\r
284.83	-5.09	3.3	1.2	Tau Sgr\r
338.87	-8.19	3.3	0.1	Del Aqr\r
40.25	47.01	3.4	0.6	Eta Cas\r
358.14	-47.59	3.4	1.6	Gam Phe\r
54.76	47.55	3.4	-0.1	Eps Cas\r
36.86	16.80	3.4	0.5	Alp Tri\r
54.91	20.57	3.4	1.6	Rho Per\r
7.51	-78.04	3.4	0.9	Alp Ret\r
67.96	-5.84	3.4	0.2	The2 Tau\r
80.16	-25.53	3.4	-0.2	Eta Ori\r
101.21	-10.10	3.4	0.4	Xi Gem\r
113.00	40.24	3.4	0.8	Omi UMa\r
132.35	-11.10	3.4	0.7	Eps Hya\r
183.41	-67.53	3.4	-0.2	\r
147.57	11.86	3.4	0.3	Zet Leo\r
200.08	-62.60	3.4	1.5	\r
191.46	8.61	3.4	1.6	Del Vir\r
202.13	8.64	3.4	0.1	Zet Vir\r
221.15	-28.27	3.4	-0.2	Nu Cen\r
240.76	-32.83	3.4	0.9	Zet Lup\r
240.12	-25.24	3.4	-0.2	Eps Lup\r
245.77	-17.44	3.4	-0.2	Eta Lup\r
265.22	51.10	3.4	0.8	Mu Her\r
287.33	17.57	3.4	-0.1	Lam Aql\r
293.64	24.82	3.4	0.3	Del Aql\r
292.49	-45.95	3.4	0.2	Bet Pav\r
4.68	71.78	3.4	0.9	Eta Cep\r
13.96	61.15	3.4	1.6	Zet Cep\r
346.15	17.68	3.4	-0.1	Zet Peg\r
11.77	-16.12	3.5	1.2	Eta Cet\r
17.82	-24.82	3.5	0.7	Tau Cet\r
39.43	-12.00	3.5	0.1	Gam Cet\r
50.86	-28.68	3.5	0.9	Del Eri\r
60.63	-7.96	3.5	-0.1	Lam Tau\r
68.47	-2.57	3.5	1.0	Eps Tau\r
83.71	-13.37	3.5	-0.2	Lam Ori\r
85.99	-38.22	3.5	0.1	Zet Lep\r
111.56	-50.23	3.5	1.7	Sig CMa\r
108.52	-0.18	3.5	0.3	Del Gem\r
150.73	-70.33	3.5	-0.2	Chi Car\r
124.26	-10.29	3.5	1.5	Bet Cnc\r
144.25	-3.76	3.5	0.5	Omi Leo\r
185.95	-59.95	3.5	-0.1	Phi Vel\r
147.91	4.87	3.5	-0.0	Eta Leo\r
139.55	29.89	3.5	0.0	Lam UMa\r
156.65	26.16	3.5	1.4	Nu UMa\r
187.99	-31.60	3.5	0.9	Xi Hya\r
228.79	-30.19	3.5	-0.2	Iot Lup\r
204.25	54.15	3.5	1.0	Bet Boo\r
213.16	48.97	3.5	0.9	Del Boo\r
235.94	16.24	3.5	-0.0	Mu Ser\r
238.79	60.29	3.5	0.9	Eta Her\r
256.15	37.29	3.5	1.4	Alp1 Her\r
264.55	7.93	3.5	0.3	Xi Ser\r
275.07	-22.65	3.5	-0.2	Alp Tel\r
288.88	55.98	3.5	0.0	Bet Lyr\r
283.45	1.66	3.5	1.2	Xi2 Sgr\r
307.04	39.19	3.5	1.6	Gam Sge\r
336.83	16.34	3.5	0.1	The Peg\r
320.73	-39.79	3.5	0.1	Eps Gru\r
354.39	29.39	3.5	0.9	Mu Peg\r
33.24	62.62	3.5	1.1	Iot Cep\r
0.92	-10.02	3.6	1.2	Iot Cet\r
16.23	-15.77	3.6	1.1	The Cet\r
26.82	5.38	3.6	1.0	Eta Psc\r
42.44	35.41	3.6	1.3	51 And\r
1.00	-58.99	3.6	-0.1	Phi Eri\r
48.20	10.45	3.6	-0.1	41 Ari\r
51.16	-9.33	3.6	0.9	Omi Tau\r
60.36	3.92	3.6	-0.1	27 Tau\r
65.81	-5.73	3.6	1.0	Gam Tau\r
52.50	-53.96	3.6	-0.1	Ups4 Eri\r
77.85	-29.84	3.6	-0.1	Tau Ori\r
84.85	-45.82	3.6	0.5	Gam Lep\r
101.12	11.03	3.6	0.1	The Gem\r
108.78	-5.64	3.6	0.1	Lam Gem\r
113.67	3.08	3.6	0.9	Kap Gem\r
130.89	-57.73	3.6	1.7	\r
164.73	-66.28	3.6	-0.2	\r
123.94	28.98	3.6	0.0	Kap UMa\r
164.74	-51.16	3.6	0.4	Psi Vel\r
159.37	-22.01	3.6	1.0	Lam Hya\r
176.69	-17.57	3.6	1.1	Del Crt\r
220.99	-58.51	3.6	0.2	Lam Mus\r
177.16	0.69	3.6	0.6	Bet Vir\r
218.28	-51.21	3.6	1.4	Eps Cru\r
190.14	2.79	3.6	0.4	Gam Vir\r
236.19	-56.78	3.6	1.2	Del Mus\r
157.46	66.36	3.6	-0.1	Alp Dra\r
202.79	42.45	3.6	1.3	Rho Boo\r
237.49	-17.18	3.6	1.5	Phi1 Lup\r
238.61	-8.51	3.6	1.4	Ups Lib\r
256.25	-15.38	3.6	-0.2	Mu2 Sco\r
257.24	-19.64	3.6	1.4	Zet2 Sco\r
265.56	-37.36	3.6	-0.1	Del Ara\r
267.97	-41.31	3.6	1.2	Eta Pav\r
75.93	83.57	3.6	0.5	Chi Dra\r
287.61	-44.70	3.6	0.8	Del Pav\r
303.86	6.93	3.6	0.9	Alp2 Cap\r
316.34	31.92	3.6	0.4	Bet Del\r
297.79	-39.16	3.6	1.3	Bet Ind\r
7.78	43.75	3.6	-0.1	Omi And\r
35.07	44.72	3.7	-0.2	Zet Cas\r
21.95	-20.33	3.7	1.1	Zet Cet\r
356.25	-57.02	3.7	0.8	Chi Eri\r
40.11	-38.51	3.7	1.6	Tau4 Eri\r
51.91	-8.80	3.7	-0.1	Xi Tau\r
48.17	-27.72	3.7	0.9	Eps Eri\r
59.41	4.19	3.7	-0.1	17 Tau\r
72.10	-16.77	3.7	-0.2	Pi4 Ori\r
72.49	-20.01	3.7	-0.2	Pi5 Ori\r
89.92	30.85	3.7	1.0	Del Aur\r
88.90	-37.60	3.7	0.3	Eta Lep\r
135.08	-59.70	3.7	1.0	\r
146.50	-48.92	3.7	-0.2	Alp Pyx\r
120.82	45.17	3.7	0.3	23 UMa\r
197.07	-66.31	3.7	1.2	\r
153.66	41.54	3.7	1.2	Chi UMa\r
190.14	2.79	3.7	0.5	Gam Vir\r
218.52	17.10	3.7	-0.0	109 Vir\r
219.12	46.05	3.7	0.3	Bet CrB\r
239.35	-10.02	3.7	-0.2	Tau Lib\r
229.95	34.33	3.7	0.1	Bet Ser\r
234.33	24.01	3.7	0.1	Eps Ser\r
269.20	52.69	3.7	0.9	Xi Her\r
271.19	-26.66	3.7	-0.1	The Ara\r
272.16	32.99	3.7	0.1	72 Oph\r
302.42	26.66	3.7	0.9	Bet Aql\r
340.80	56.58	3.7	1.6	Xi Cyg\r
338.61	50.55	3.7	0.4	Tau Cyg\r
316.94	-6.99	3.7	1.0	Zet Cap\r
321.79	-2.56	3.7	0.3	Gam Cap\r
341.58	-0.39	3.7	1.6	Lam Aqr\r
340.02	-14.49	3.7	1.2	88 Aqr\r
351.45	7.26	3.7	0.9	Gam Psc\r
58.70	37.48	3.8	1.7	Eta Per\r
57.69	26.08	3.8	1.0	Kap Per\r
61.14	12.18	3.8	0.1	Omi Per\r
63.82	22.15	3.8	0.4	Nu Per\r
66.87	-3.97	3.8	1.0	Del1 Tau\r
67.96	-5.74	3.8	0.9	The1 Tau\r
59.89	-51.82	3.8	1.0	Ups2 Eri\r
78.63	18.20	3.8	1.2	Zet Aur\r
52.12	-85.04	3.8	0.8	Bet Dor\r
84.10	-25.93	3.8	-0.2	Sig Ori\r
87.17	-44.30	3.8	1.0	Del Lep\r
104.99	-2.04	3.8	0.8	Zet Gem\r
219.86	-82.62	3.8	1.0	Gam2 Vol\r
108.96	5.76	3.8	1.0	Iot Gem\r
195.17	-75.59	3.8	1.1	Bet Vol\r
156.54	-61.15	3.8	0.7	\r
183.69	-70.14	3.8	-0.1	\r
163.82	-59.32	3.8	1.2	\r
130.57	20.10	3.8	0.1	38 Lyn\r
126.27	42.65	3.8	0.3	Ups UMa\r
149.62	8.81	3.8	0.5	Gam2 Leo\r
165.04	-24.67	3.8	1.5	Mu Hya\r
197.85	-59.89	3.8	0.3	\r
187.39	-51.06	3.8	0.3	\r
150.88	24.93	3.8	1.0	46 LMi\r
202.44	-57.57	3.8	0.9	\r
130.33	57.24	3.8	1.6	Lam Dra\r
223.04	-28.00	3.8	-0.2	Phi Cen\r
254.43	-58.23	3.8	1.4	Alp Aps\r
228.34	28.88	3.8	0.3	Del Ser\r
228.34	28.88	3.8	0.3	Del Ser\r
224.87	44.51	3.8	0.0	Gam CrB\r
239.21	40.01	3.8	0.3	Gam Her\r
245.59	23.56	3.8	0.0	Lam Oph\r
258.90	-36.28	3.8	1.6	Eta Ara\r
259.89	69.27	3.8	-0.2	Iot Her\r
266.63	26.11	3.8	0.0	Gam Oph\r
264.75	80.28	3.8	1.2	Xi Dra\r
272.70	52.18	3.8	-0.0	Omi Her\r
277.80	45.05	3.8	1.2	109 Her\r
284.99	0.86	3.8	1.0	Omi Sgr\r
314.92	73.80	3.8	1.0	Kap Cyg\r
317.97	71.45	3.8	0.1	Iot2 Cyg\r
303.39	38.91	3.8	1.4	Del Sge\r
32.69	79.49	3.8	0.9	Eps Dra\r
328.07	63.60	3.8	1.3	31 Cyg\r
317.38	33.02	3.8	-0.1	Alp Del\r
311.72	8.08	3.8	0.0	Eps Aqr\r
289.69	-57.78	3.8	1.0	Nu Oct\r
344.41	34.26	3.8	0.4	Iot Peg\r
336.71	8.24	3.8	-0.1	Gam Aqr\r
17.61	59.54	3.8	0.6	Del Cep\r
8.14	53.29	3.8	0.0	Alp Lac\r
18.29	43.78	3.8	1.0	Lam And\r
339.65	-41.96	3.9	1.0	Eps Phe\r
344.52	-41.79	3.9	0.2	Kap Phe\r
29.18	29.66	3.9	0.1	Mu And\r
342.38	-55.13	3.9	-0.1	Zet Phe\r
38.75	-24.55	3.9	1.1	Eta Eri\r
34.61	-44.69	3.9	0.5	Alp For\r
59.68	4.39	3.9	-0.1	20 Tau\r
351.39	-76.09	3.9	1.1	Bet Ret\r
59.92	-14.45	3.9	0.0	Nu Tau\r
45.82	-61.73	3.9	1.1	Alp Hor\r
66.81	-25.12	3.9	-0.2	Nu Eri\r
65.25	-36.00	3.9	1.1	53 Eri\r
78.70	-58.63	3.9	1.1	Eps Col\r
82.54	-74.42	3.9	0.2	Bet Pic\r
98.42	-56.71	3.9	0.9	Del Col\r
108.16	-46.77	3.9	1.7	Omi1 CMa\r
115.63	-48.56	3.9	-0.2	Ome CMa\r
119.28	-30.45	3.9	1.0	Alp Mon\r
129.85	-22.45	3.9	-0.0	\r
128.72	0.08	3.9	1.1	Del Cnc\r
157.50	-60.14	3.9	0.0	\r
140.29	-13.05	3.9	-0.1	The Hya\r
147.64	-14.28	3.9	1.3	Iot Hya\r
141.43	12.35	3.9	1.2	Mu Leo\r
177.00	-48.26	3.9	0.1	\r
156.39	0.15	3.9	-0.1	Rho Leo\r
205.13	-56.29	3.9	1.2	\r
202.20	-51.81	3.9	-0.1	Pi Cen\r
167.57	6.11	3.9	0.4	Iot Leo\r
184.83	1.37	3.9	0.0	Eta Vir\r
210.73	-42.39	3.9	-0.2	Sig Cen\r
234.02	-58.87	3.9	-0.1	Gam Mus\r
136.26	61.76	3.9	-0.1	Kap Dra\r
211.33	-40.13	3.9	0.1	Tau Cen\r
216.48	-27.62	3.9	1.2	\r
224.34	-30.45	3.9	-0.2	Ups1 Cen\r
220.13	9.67	3.9	0.4	Mu Vir\r
239.47	-29.65	3.9	-0.1	Kap1 Lup\r
235.14	4.39	3.9	1.0	Gam Lib\r
243.15	-8.60	3.9	-0.2	Rho Sco\r
232.78	35.20	3.9	0.5	Gam Ser\r
254.86	-41.61	3.9	1.1	Del TrA\r
224.38	65.83	3.9	-0.1	Tau Her\r
262.70	-56.01	3.9	0.9	Gam Aps\r
248.33	53.25	3.9	-0.0	Eps Her\r
268.48	60.68	3.9	1.4	The Her\r
273.21	2.34	3.9	0.2	Mu Sgr\r
279.02	14.92	3.9	1.3	Alp Sct\r
289.45	4.22	3.9	0.2	Rho1 Sgr\r
300.43	21.52	3.9	0.9	Eta Aql\r
312.93	54.27	3.9	1.0	Eta Cyg\r
336.14	54.91	3.9	0.0	Nu Cyg\r
323.12	20.12	3.9	0.5	Alp Equ\r
328.50	-36.25	3.9	1.0	Iot Gru\r
353.62	-52.58	4.0	1.0	Del Phe\r
63.56	54.39	4.0	-0.0	50 Cas\r
19.43	-31.03	4.0	1.6	Ups Cet\r
43.52	18.95	4.0	0.0	Gam Tri\r
57.91	34.37	4.0	0.7	Tau Per\r
12.36	-61.40	4.0	2.1	\r
59.27	30.63	4.0	0.6	Iot Per\r
64.97	14.94	4.0	0.0	Xi Per\r
69.50	26.24	4.0	-0.0	48 Per\r
59.43	-27.45	4.0	0.3	Omi1 Eri\r
54.49	-54.54	4.0	1.5	43 Eri\r
69.34	-25.37	4.0	-0.1	Mu Eri\r
81.27	37.43	4.0	0.9	Bet Cam\r
88.29	15.72	4.0	1.1	Nu Aur\r
89.61	-66.25	4.0	1.1	Eta Col\r
94.25	-29.66	4.0	1.3	Gam Mon\r
101.74	-42.32	4.0	1.1	Nu2 CMa\r
108.57	-55.15	4.0	-0.2	Kap CMa\r
199.42	-82.48	4.0	0.8	Del Vol\r
125.88	-49.21	4.0	0.2	3 Pup\r
225.76	-79.39	4.0	1.0	Zet Vol\r
146.80	-51.16	4.0	0.9	Bet Pyx\r
126.35	10.43	4.0	1.0	Iot Cnc\r
145.47	-43.29	4.0	1.3	Gam Pyx\r
125.28	23.71	4.0	0.4	\r
200.59	-72.20	4.0	0.1	Alp Vol\r
190.86	-69.48	4.0	-0.2	\r
228.08	-67.88	4.0	0.3	\r
168.71	1.70	4.0	-0.1	Sig Leo\r
174.16	4.59	4.0	1.5	Nu Vir\r
192.24	-21.75	4.0	0.3	Alp Crv\r
209.39	-45.58	4.0	-0.1	Rho Cen\r
221.74	-54.16	4.0	-0.2	Zet Cru\r
220.61	-46.07	4.0	-0.2	Mu1 Cru\r
165.71	56.38	4.0	0.1	Zet UMa\r
165.87	56.55	4.0	0.2	80 UMa\r
225.69	-22.50	4.0	-0.0	Psi Cen\r
182.61	60.11	4.0	0.5	The Boo\r
233.62	-32.17	4.0	-0.1	Rho Lup\r
229.93	-20.99	4.0	-0.2	\r
229.38	-18.40	4.0	1.4	\r
237.71	-26.52	4.0	-0.2	Lam Lup\r
242.84	-13.18	4.0	-0.0	Chi Lup\r
196.67	74.44	4.0	0.5	The Dra\r
243.67	0.22	4.0	-0.0	Ome1 Sco\r
244.64	1.63	4.0	0.0	Nu Sco\r
252.07	-28.26	4.0	1.1	Gam2 Nor\r
270.18	26.37	4.0	0.0	67 Oph\r
271.52	25.93	4.0	0.9	70 Oph\r
275.12	-48.18	4.0	1.1	Zet Pav\r
295.23	66.18	4.0	1.6	13 Lyr\r
288.26	37.57	4.0	1.1	Eps Aql\r
286.05	16.85	4.0	1.1	12 Aql\r
285.78	-22.14	4.0	-0.1	Bet1 Sgr\r
286.64	-18.38	4.0	-0.1	Alp Sgr\r
283.53	-50.89	4.0	-0.0	Eps Pav\r
329.79	64.29	4.0	1.5	32 Cyg\r
320.72	47.45	4.0	0.4	41 Cyg\r
314.06	29.07	4.0	-0.1	Eps Del\r
350.14	55.19	4.0	0.9	Rho Cyg\r
321.60	-31.35	4.0	1.0	Del1 Gru\r
340.40	8.15	4.0	-0.1	Eta Aqr\r
353.06	28.80	4.0	1.1	Lam Peg\r
338.60	-5.66	4.0	1.6	Tau2 Aqr\r
320.44	-47.85	4.0	0.4	Gam Tuc\r
343.46	-14.79	4.0	1.1	98 Aqr\r
2.58	6.36	4.0	0.4	Ome Psc\r
20.58	17.62	4.1	1.1	Zet And\r
38.55	28.98	4.1	0.5	Ups And\r
44.59	36.85	4.1	-0.0	Phi Per\r
329.18	-69.80	4.1	0.0	Del Hyi\r
37.57	-14.46	4.1	-0.2	Del Cet\r
18.77	-51.71	4.1	1.0	Iot Eri\r
54.67	31.62	4.1	0.5	The Per\r
331.91	-71.22	4.1	-0.1	Eps Hyi\r
34.53	-38.91	4.1	0.2	Tau3 Eri\r
53.59	-5.92	4.1	1.1	5 Tau\r
70.79	26.71	4.1	0.9	Mu Per\r
74.34	-9.06	4.1	1.1	Omi2 Ori\r
79.58	-30.92	4.1	1.0	29 Ori\r
84.13	-14.03	4.1	0.9	Phi2 Ori\r
90.60	-13.79	4.1	0.2	Mu Ori\r
106.18	-34.72	4.1	1.4	The CMa\r
109.61	-37.99	4.1	-0.1	Gam CMa\r
111.34	5.22	4.1	1.5	Ups Gem\r
139.07	-65.23	4.1	-0.2	\r
239.30	-75.41	4.1	0.4	Alp Cha\r
151.97	-58.26	4.1	0.1	\r
153.69	-57.36	4.1	0.9	\r
188.74	-65.37	4.1	0.0	\r
155.69	-26.08	4.1	0.9	Ups1 Hya\r
240.42	-68.08	4.1	1.6	Gam Cha\r
173.69	-22.72	4.1	1.1	Alp Crt\r
179.23	-19.67	4.1	0.2	Gam Crt\r
213.83	-54.60	4.1	0.9	\r
177.69	8.52	4.1	1.0	Omi Vir\r
226.56	-57.04	4.1	1.6	Eps Mus\r
199.20	25.20	4.1	1.5	Ups Boo\r
213.80	7.20	4.1	0.5	Iot Vir\r
244.31	-38.93	4.1	0.1	Bet Cir\r
250.48	-45.29	4.1	1.2	Eps TrA\r
219.45	48.55	4.1	-0.1	The CrB\r
229.78	37.11	4.1	1.6	Kap Ser\r
259.58	-30.27	4.1	1.4	Eps1 Ara\r
275.24	-25.76	4.1	1.0	Zet Tel\r
284.13	-15.31	4.1	0.0	Alp CrA\r
284.06	-16.75	4.1	1.2	Bet CrA\r
292.56	-20.66	4.1	1.1	Iot Sgr\r
307.16	-7.03	4.1	0.4	Psi Cap\r
307.96	-8.96	4.1	1.6	Ome Cap\r
313.84	-0.59	4.1	-0.0	The Cap\r
330.31	33.28	4.1	1.1	1 Peg\r
338.93	36.64	4.1	0.4	Kap Peg\r
9.71	64.19	4.1	2.4	Mu Cep\r
354.01	44.39	4.1	1.5	1 Lac\r
321.57	-31.61	4.1	1.6	Del2 Gru\r
321.93	-41.99	4.1	1.0	Zet Gru\r
357.64	7.15	4.1	0.5	Iot Psc\r
17.30	41.72	4.1	-0.1	Kap And\r
322.37	-57.72	4.2	0.6	Zet Tuc\r
42.60	52.28	4.2	0.1	Kap Cas\r
51.84	20.94	4.2	0.3	16 Per\r
66.58	39.53	4.2	0.4	\r
63.75	27.97	4.2	-0.1	Psi Per\r
59.70	3.96	4.2	-0.1	23 Tau\r
47.36	-41.89	4.2	0.4	Tau6 Eri\r
41.76	-54.31	4.2	0.9	\r
68.20	0.63	4.2	0.1	Kap1 Tau\r
82.39	-17.30	4.2	-0.1	32 Ori\r
84.68	-25.29	4.2	0.5	Zet Ori\r
90.95	-0.17	4.2	0.8	1 Gem\r
96.80	-3.06	4.2	-0.1	Nu Gem\r
109.54	-22.72	4.2	-0.0	Del Mon\r
109.09	9.81	4.2	0.3	Rho Gem\r
142.49	-66.46	4.2	-0.1	\r
127.64	-42.58	4.2	0.7	11 Pup\r
130.30	-12.39	4.2	0.0	Del Hya\r
144.54	25.07	4.2	0.9	Bet LMi\r
220.90	-55.46	4.2	0.3	Eta Cru\r
216.68	-20.60	4.2	0.4	1 Cen\r
218.03	-21.61	4.2	1.5	2 Cen\r
214.49	2.91	4.2	1.3	Kap Vir\r
186.96	54.65	4.2	0.1	Lam Boo\r
239.87	3.47	4.2	1.0	The Lib\r
229.12	46.07	4.2	1.2	Eps CrB\r
246.74	-15.62	4.2	-0.2	The Lup\r
251.47	-12.68	4.2	-0.2	\r
262.95	-54.55	4.2	1.1	Bet Aps\r
252.59	-13.07	4.2	1.6	\r
233.24	63.16	4.2	-0.0	Sig Her\r
99.14	73.92	4.2	0.9	Eps UMi\r
262.33	-0.96	4.2	0.3	44 Oph\r
71.09	84.88	4.2	-0.1	Phi Dra\r
284.78	43.40	4.2	0.5	110 Her\r
282.38	18.19	4.2	1.1	Bet Sct\r
277.81	-39.10	4.2	-0.1	Lam Pav\r
309.88	52.59	4.2	1.8	Chi Cyg\r
303.77	6.99	4.2	1.1	Alp1 Cap\r
4.85	73.93	4.2	0.2	The Cep\r
325.67	46.48	4.2	1.1	52 Cyg\r
340.35	51.49	4.2	0.1	Sig Cyg\r
298.61	-46.97	4.2	0.5	Gam Pav\r
357.18	56.94	4.2	-0.1	Pi2 Cyg\r
13.05	59.94	4.2	0.3	Eps Cep\r
333.26	2.71	4.2	1.0	The Aqr\r
331.33	-17.27	4.2	-0.1	Eps PsA\r
288.02	-62.65	4.2	0.2	Bet Oct\r
347.95	18.40	4.2	0.5	Xi Peg\r
332.19	-23.64	4.2	1.0	Del PsA\r
347.14	-1.05	4.2	1.6	Phi Aqr\r
346.31	-4.00	4.2	1.1	Psi1 Aqr\r
0.49	-32.51	4.3	-0.2	Alp Scl\r
81.45	65.21	4.3	1.2	\r
17.53	1.09	4.3	1.0	Eps Psc\r
36.42	36.37	4.3	-0.1	Phi And\r
41.80	43.12	4.3	0.2	The Cas\r
27.74	-1.62	4.3	1.0	Omi Psc\r
29.38	-9.06	4.3	0.0	Alp Psc\r
37.47	-5.86	4.3	-0.1	Xi2 Cet\r
7.94	-57.01	4.3	-0.1	Kap Eri\r
33.76	-28.25	4.3	-0.1	Pi Cet\r
41.94	-5.57	4.3	0.3	Mu Cet\r
23.28	-53.74	4.3	0.1	The2 Eri\r
50.85	1.82	4.3	1.0	Del Ari\r
27.22	-58.11	4.3	0.7	\r
44.21	-39.44	4.3	-0.1	Tau5 Eri\r
51.95	-18.44	4.3	0.6	10 Tau\r
59.56	4.52	4.3	-0.1	19 Tau\r
69.75	28.89	4.3	0.0	Lam Per\r
63.58	-12.18	4.3	-0.1	Mu Tau\r
36.55	-70.14	4.3	0.3	Gam Dor\r
67.53	-3.69	4.3	0.1	Del3 Tau\r
68.50	1.11	4.3	0.3	Ups Tau\r
73.58	19.01	4.3	1.2	58 Per\r
68.80	-11.74	4.3	0.2	88 Tau\r
69.76	-9.50	4.3	0.1	90 Tau\r
64.73	-41.38	4.3	1.6	54 Eri\r
72.15	0.71	4.3	-0.1	Tau Tau\r
80.98	43.42	4.3	0.0	Alp Cam\r
75.21	-31.54	4.3	-0.2	Lam Eri\r
77.78	-36.19	4.3	-0.3	Lam Lep\r
26.44	-88.25	4.3	0.2	Del Dor\r
89.99	22.50	4.3	1.7	Pi Aur\r
93.36	6.10	4.3	1.0	Kap Aur\r
100.66	-46.56	4.3	-0.2	Xi1 CMa\r
99.15	35.44	4.3	0.8	15 Lyn\r
112.35	-12.82	4.3	1.4	Gam CMi\r
112.63	7.45	4.3	1.1	Sig Gem\r
125.14	-22.59	4.3	1.0	Zet Mon\r
147.35	-64.48	4.3	-0.2	Gam1 Vel\r
204.17	-77.78	4.3	-0.1	Eps Vol\r
117.56	23.11	4.3	1.6	31 Lyn\r
241.07	-75.05	4.3	1.2	The Cha\r
132.30	-14.25	4.3	-0.2	Eta Hya\r
178.32	-71.04	4.3	-0.1	\r
138.36	-30.27	4.3	0.9	12 Hya\r
133.64	-5.08	4.3	0.1	Alp Cnc\r
181.83	-66.07	4.3	1.6	\r
104.48	60.69	4.3	1.5	\r
137.87	7.89	4.3	1.5	Lam Leo\r
174.84	-57.96	4.3	0.2	\r
172.44	-37.43	4.3	1.4	Alp Ant\r
195.74	-56.57	4.3	1.0	\r
175.04	-3.05	4.3	1.0	Ups Leo\r
217.51	-56.21	4.3	-0.1	\r
193.45	-31.47	4.3	-0.1	Bet Hya\r
218.78	-54.82	4.3	0.3	The1 Cru\r
245.44	-63.59	4.3	-0.1	Bet Cha\r
193.82	-11.69	4.3	0.4	Eta Crv\r
167.71	40.54	4.3	0.6	Bet CVn\r
214.44	-39.19	4.3	1.4	\r
209.38	-31.45	4.3	0.2	\r
217.56	-38.91	4.3	-0.2	Xi2 Cen\r
184.37	32.51	4.3	0.6	Bet Com\r
225.29	-30.97	4.3	0.6	Ups2 Cen\r
207.75	13.06	4.3	0.1	Tau Vir\r
259.03	-62.33	4.3	1.3	Del Oct\r
233.98	-39.61	4.3	0.1	\r
229.76	-29.12	4.3	0.4	Tau2 Lup\r
128.39	71.45	4.3	1.4	5 UMi\r
233.87	-25.86	4.3	-0.1	Omi Lup\r
240.37	-28.50	4.3	-0.1	Mu Lup\r
235.00	-11.50	4.3	1.1	2 Lup\r
213.18	53.42	4.3	0.3	Mu1 Boo\r
242.44	-22.46	4.3	1.4	Ome Lup\r
117.40	75.12	4.3	0.0	Zet UMi\r
243.84	0.05	4.3	0.8	Ome2 Sco\r
221.63	63.78	4.3	-0.1	Phi Her\r
248.67	5.20	4.3	0.9	Phi Oph\r
260.30	10.26	4.3	0.0	Nu Ser\r
262.88	-6.63	4.3	0.4	45 Oph\r
260.59	27.31	4.3	1.5	Sig Oph\r
265.25	-15.29	4.3	1.1	\r
265.39	10.49	4.3	0.1	Omi Ser\r
271.25	-40.24	4.3	0.2	Pi Pav\r
277.89	59.37	4.3	1.2	Kap Lyr\r
291.67	59.32	4.3	1.7	Del2 Lyr\r
285.83	-22.50	4.3	0.3	Bet2 Sgr\r
343.40	71.58	4.3	0.1	33 Cyg\r
311.72	16.79	4.3	0.9	71 Aql\r
319.37	32.70	4.3	1.0	Gam2 Del\r
317.68	-1.37	4.3	0.9	Iot Cap\r
317.25	-18.34	4.3	-0.1	Iot PsA\r
335.01	29.03	4.3	1.2	9 Peg\r
14.35	65.48	4.3	0.5	Nu Cep\r
24.22	65.75	4.3	0.3	Xi Cep\r
328.72	-2.08	4.3	-0.1	Iot Aqr\r
349.55	40.98	4.3	0.5	Pi2 Peg\r
327.18	-21.37	4.3	0.0	Bet PsA\r
328.84	-34.44	4.3	0.4	The Gru\r
355.19	9.03	4.3	1.1	The Psc\r
16.08	41.03	4.3	-0.1	Iot And\r
355.54	-18.77	4.4	1.7	7 Cet\r
326.59	-57.35	4.4	-0.1	Bet1 Tuc\r
22.68	27.15	4.4	-0.1	Pi And\r
20.92	23.02	4.4	0.9	Eps And\r
335.34	-54.46	4.4	0.0	Eta Phe\r
14.15	2.18	4.4	1.5	Del Psc\r
22.38	15.93	4.4	0.9	Eta And\r
25.51	-4.69	4.4	1.4	Nu Psc\r
1.32	-52.57	4.4	1.6	Psi Phe\r
34.04	-4.27	4.4	0.9	Xi1 Cet\r
62.61	28.05	4.4	1.4	Sig Per\r
50.97	-31.12	4.4	1.6	Pi Eri\r
63.46	1.26	4.4	1.1	37 Tau\r
60.18	-28.42	4.4	0.8	Omi2 Eri\r
19.61	-76.32	4.4	1.1	Eps Ret\r
72.37	-13.48	4.4	0.0	Pi2 Ori\r
71.05	-27.79	4.4	0.3	Ome Eri\r
75.90	-35.81	4.4	-0.1	Kap Lep\r
83.40	-4.69	4.4	2.1	119 Tau\r
83.61	-13.81	4.4	-0.2	Phi1 Ori\r
88.68	-3.16	4.4	0.6	Chi1 Ori\r
89.03	-58.72	4.4	-0.2	Gam Col\r
91.85	-8.66	4.4	-0.2	Nu Ori\r
96.48	-58.49	4.4	1.0	Kap Col\r
96.25	-18.72	4.4	0.2	Eps Mon\r
111.83	-75.75	4.4	-0.0	\r
102.01	-41.28	4.4	1.1	Nu3 CMa\r
121.23	-75.71	4.4	0.9	\r
107.52	-39.64	4.4	-0.1	Iot CMa\r
105.44	7.75	4.4	1.3	Tau Gem\r
116.38	-46.61	4.4	-0.1	Tau CMa\r
145.70	-67.05	4.4	-0.2	\r
122.24	-17.75	4.4	1.3	\r
129.96	-38.32	4.4	-0.1	16 Pup\r
142.28	-57.86	4.4	1.2	\r
131.21	-14.60	4.4	1.2	Sig Hya\r
132.91	-11.55	4.4	-0.0	Rho Hya\r
150.41	-1.42	4.4	1.4	31 Leo\r
187.32	-43.84	4.4	0.1	\r
158.85	12.92	4.4	0.1	60 Leo\r
157.34	24.72	4.4	0.6	Xi UMa\r
173.89	28.40	4.4	1.1	Gam Com\r
198.24	1.74	4.4	-0.0	The Vir\r
224.15	-26.59	4.4	-0.2	Chi Cen\r
226.80	-23.85	4.4	-0.2	\r
233.13	-33.44	4.4	-0.2	Sig Lup\r
213.04	27.88	4.4	0.1	Zet Boo\r
228.48	-11.10	4.4	1.4	58 Hya\r
222.62	18.55	4.4	1.0	110 Vir\r
232.40	26.54	4.4	0.6	Lam Ser\r
247.98	3.22	4.4	0.3	Chi Oph\r
250.64	32.50	4.4	-0.1	Iot Oph\r
260.91	2.02	4.4	0.4	Xi Oph\r
259.90	49.29	4.4	1.4	Lam Her\r
269.45	53.63	4.4	0.4	Nu Her\r
272.86	44.23	4.4	-0.2	102 Her\r
91.20	69.95	4.4	0.0	Del UMi\r
273.52	-38.13	4.4	1.5	Xi Pav\r
288.11	60.34	4.4	0.2	Zet1 Lyr\r
284.86	41.02	4.4	0.1	111 Her\r
277.63	-44.17	4.4	0.7	Kap Pav\r
300.06	60.68	4.4	-0.1	Eta Lyr\r
300.52	59.57	4.4	1.3	The Lyr\r
299.51	45.86	4.4	1.5	Alp Vul\r
295.84	20.01	4.4	-0.1	Iot Aql\r
301.07	38.79	4.4	0.8	Alp Sge\r
301.21	38.22	4.4	1.1	Bet Sge\r
294.87	-14.39	4.4	-0.1	The1 Sgr\r
63.08	75.49	4.4	-0.1	Kap Cep\r
320.04	49.57	4.4	1.3	39 Cyg\r
318.12	31.94	4.4	0.3	Del Del\r
312.96	12.38	4.4	1.6	3 Aqr\r
304.20	-35.78	4.4	0.2	The Ind\r
337.26	47.46	4.4	-0.1	Ups Cyg\r
309.80	-39.46	4.4	0.3	Del Ind\r
8.63	55.56	4.4	1.0	Bet Lac\r
338.91	8.85	4.4	0.4	Zet2 Aqr\r
5.23	51.41	4.4	1.7	5 Lac\r
53.55	65.56	4.4	0.8	Pi Cep\r
346.73	-4.28	4.4	-0.1	Psi2 Aqr\r
337.00	-25.69	4.4	1.1	Gam Scl\r
1.98	24.79	4.4	0.6	Ups Peg\r
343.91	-15.57	4.4	1.5	99 Aqr\r
337.24	-31.71	4.4	-0.1	Bet Scl\r
358.05	-5.71	4.4	1.6	30 Psc\r
20.40	31.60	4.5	0.1	Sig And\r
326.58	-57.36	4.5	0.1	Bet2 Tuc\r
32.46	39.31	4.5	-0.1	Omi Cas\r
29.15	32.56	4.5	-0.1	Nu And\r
28.32	20.74	4.5	1.1	Tau Psc\r
61.91	53.23	4.5	0.2	48 Cas\r
62.23	48.98	4.5	0.1	Iot Cas\r
32.11	-32.75	4.5	0.5	Tau1 Eri\r
48.37	12.48	4.5	1.1	39 Ari\r
26.23	-45.86	4.5	1.0	Bet For\r
50.95	17.79	4.5	1.6	17 Per\r
55.24	10.30	4.5	1.6	\r
66.29	38.49	4.5	0.6	\r
71.87	44.13	4.5	1.9	\r
4.97	-76.54	4.5	1.6	Gam Ret\r
67.37	-6.00	4.5	0.3	71 Tau\r
59.49	-50.94	4.5	1.0	Ups1 Eri\r
56.15	-62.99	4.5	0.3	Alp Cae\r
79.27	30.90	4.5	-0.0	7 Cam\r
73.54	-20.85	4.5	1.4	Pi6 Ori\r
68.41	-57.89	4.5	1.2	Gam1 Cae\r
75.76	-34.72	4.5	-0.1	Iot Lep\r
77.57	-20.08	4.5	1.2	Rho Ori\r
81.14	10.25	4.5	1.3	16 Aur\r
87.82	15.76	4.5	0.9	Tau Aur\r
82.18	-79.54	4.5	1.1	Gam Pic\r
90.02	-26.51	4.5	1.2	\r
92.93	-9.20	4.5	-0.2	Xi Ori\r
93.11	35.62	4.5	0.0	2 Lyn\r
100.58	-55.76	4.5	-0.2	Lam CMa\r
98.48	-15.86	4.5	0.0	13 Mon\r
101.66	-46.05	4.5	-0.1	Xi2 CMa\r
100.86	-9.80	4.5	1.2	30 Gem\r
102.78	-20.50	4.5	1.1	18 Mon\r
95.68	53.83	4.5	1.4	\r
124.74	-68.02	4.5	0.3	\r
112.27	-9.71	4.5	1.3	6 CMi\r
120.47	-43.28	4.5	0.5	\r
126.47	-55.37	4.5	-0.1	\r
123.45	-47.41	4.5	-0.2	\r
126.06	-46.05	4.5	-0.1	Omi Pup\r
134.02	-58.08	4.5	-0.2	\r
140.84	-57.40	4.5	1.6	\r
141.09	-54.13	4.5	0.2	\r
173.30	-68.48	4.5	-0.2	\r
157.04	-54.72	4.5	0.7	\r
123.12	33.45	4.5	0.3	15 UMa\r
221.32	-73.28	4.5	0.6	\r
135.30	10.43	4.5	1.2	Kap Leo\r
161.00	-47.35	4.5	1.4	Eps Ant\r
127.43	35.36	4.5	0.0	26 UMa\r
133.82	20.75	4.5	0.9	10 LMi\r
193.68	-66.19	4.5	-0.1	\r
141.01	22.10	4.5	0.2	21 LMi\r
154.12	-11.12	4.5	-0.0	Alp Sex\r
192.80	-58.66	4.5	-0.1	\r
197.57	-58.33	4.5	1.6	\r
245.66	-67.79	4.5	-0.2	Del2 Cha\r
155.51	16.50	4.5	0.0	54 Leo\r
178.55	-25.64	4.5	0.0	Bet Crt\r
171.48	-7.65	4.5	0.2	Phi Leo\r
168.97	17.31	4.5	0.6	93 Leo\r
200.05	-41.42	4.5	1.3	\r
207.38	-44.48	4.5	-0.1	\r
228.05	-47.25	4.5	-0.1	\r
231.27	-50.09	4.5	0.8	\r
197.93	26.51	4.5	0.5	Tau Boo\r
179.96	58.90	4.5	0.2	Kap2 Boo\r
216.95	0.49	4.5	0.1	Lam Vir\r
203.90	42.14	4.5	0.4	Sig Boo\r
213.55	33.77	4.5	0.8	Xi Boo\r
223.15	11.97	4.5	0.3	16 Lib\r
213.51	42.17	4.5	1.2	Psi Boo\r
231.00	-1.85	4.5	-0.1	Iot1 Lib\r
245.44	-39.17	4.5	0.2	Gam Cir\r
237.93	-17.68	4.5	-0.1	Phi2 Lup\r
242.69	-24.88	4.5	-0.2	\r
227.18	38.10	4.5	0.0	Iot Ser\r
247.44	-2.65	4.5	0.8	Omi Sco\r
247.55	1.55	4.5	1.0	Psi Oph\r
252.87	-25.49	4.5	-0.1	Eps Nor\r
249.63	0.43	4.5	0.1	Ome Oph\r
255.37	60.12	4.5	-0.0	Rho Her\r
261.26	18.10	4.5	0.4	\r
267.24	-4.42	4.5	0.8	3 Sgr\r
270.48	24.74	4.5	0.0	68 Oph\r
272.11	-22.54	4.5	1.0	Eps Tel\r
55.01	80.69	4.5	1.3	Tau Dra\r
296.81	28.66	4.5	1.2	Mu Aql\r
318.64	69.62	4.5	0.4	The Cyg\r
295.92	-6.32	4.5	1.5	59 Sgr\r
20.36	78.16	4.5	1.3	Rho Dra\r
315.36	46.05	4.5	1.3	23 Vul\r
298.67	-32.49	4.5	0.3	Eta Ind\r
354.59	69.16	4.5	0.5	\r
329.75	51.61	4.5	-0.1	Lam Cyg\r
311.84	-8.10	4.5	1.6	24 Cap\r
345.10	59.54	4.5	1.6	63 Cyg\r
316.40	4.76	4.5	0.9	Nu Aqr\r
324.44	24.73	4.5	0.5	Del Equ\r
317.58	-6.57	4.5	0.9	36 Cap\r
318.94	-25.97	4.5	1.4	Lam Gru\r
322.12	-20.08	4.5	0.1	Mu PsA\r
354.93	46.30	4.5	1.4	\r
307.17	-49.91	4.5	-0.0	Del Tuc\r
1.44	47.54	4.5	-0.1	6 Lac\r
4.62	47.50	4.5	1.3	11 Lac\r
331.33	-23.65	4.5	-0.0	Gam PsA\r
348.59	9.05	4.5	-0.1	Bet Psc\r
338.34	-16.59	4.5	0.9	86 Aqr\r
351.56	13.88	4.5	1.6	55 Peg\r
15.73	48.58	4.5	0.3	7 And\r
358.09	14.76	4.5	0.9	70 Peg\r
356.59	3.42	4.5	0.2	Lam Psc\r
350.20	-11.62	4.5	-0.0	Ome2 Aqr\r
31.05	51.17	4.5	1.2	Rho Cas\r
318.77	-56.65	4.5	-0.1	Eps Tuc\r
353.77	-16.24	4.5	-0.1	2 Cet\r
358.95	-5.77	4.6	1.0	33 Psc\r
21.20	33.39	4.6	0.1	The And\r
345.82	-45.27	4.6	1.0	Mu Phe\r
42.59	47.57	4.6	1.0	Ups2 Cas\r
27.52	-7.92	4.6	0.9	Xi Psc\r
48.50	4.17	4.6	0.0	Eps Ari\r
48.50	4.17	4.6	0.0	Eps Ari\r
56.36	20.97	4.6	1.1	Ome Per\r
34.93	-57.09	4.6	1.0	\r
38.91	-54.84	4.6	1.2	\r
74.65	49.62	4.6	0.0	Gam Cam\r
7.05	-75.91	4.6	1.6	Del Ret\r
71.81	28.45	4.6	0.0	\r
76.79	-1.20	4.6	0.2	Iot Tau\r
81.18	-20.09	4.6	-0.2	Psi2 Ori\r
81.91	-30.54	4.6	-0.3	Ups Ori\r
83.04	-28.13	4.6	-0.2	42 Ori\r
84.50	-19.22	4.6	-0.1	Ome Ori\r
88.52	4.18	4.6	-0.0	136 Tau\r
90.92	-3.30	4.6	0.3	Chi2 Ori\r
98.29	-30.27	4.6	-0.1	Bet Mon\r
116.55	-49.57	4.6	1.6	\r
105.71	26.95	4.6	-0.0	21 Lyn\r
122.92	-49.12	4.6	-0.1	\r
123.46	-47.41	4.6	0.5	\r
125.58	-48.70	4.6	1.6	1 Pup\r
144.28	-67.80	4.6	-0.2	\r
127.01	-38.07	4.6	0.1	\r
112.81	44.03	4.6	1.2	Pi2 UMa\r
135.54	-24.44	4.6	0.8	\r
127.54	20.89	4.6	1.0	\r
149.39	-40.11	4.6	1.6	Kap Pyx\r
158.41	-49.90	4.6	0.5	\r
145.58	-16.70	4.6	0.5	Tau1 Hya\r
116.33	51.25	4.6	0.8	24 UMa\r
145.74	-14.97	4.6	0.1	Tau2 Hya\r
129.35	38.26	4.6	0.0	Phi UMa\r
175.45	-54.23	4.6	1.2	\r
158.33	-23.18	4.6	-0.1	Ups2 Hya\r
191.22	-58.05	4.6	1.6	\r
203.18	-59.66	4.6	1.7	\r
183.04	-39.82	4.6	1.0	Iot Ant\r
164.51	1.34	4.6	0.3	Chi Leo\r
209.46	-58.85	4.6	1.0	\r
207.50	-56.88	4.6	0.6	\r
160.48	16.79	4.6	1.7	72 Leo\r
204.45	-50.38	4.6	-0.1	\r
206.57	-32.47	4.6	-0.1	\r
222.25	-47.69	4.6	-0.1	Lam Cru\r
225.62	-47.06	4.6	-0.1	\r
217.93	-20.07	4.6	-0.1	3 Cen\r
229.69	-28.98	4.6	-0.1	Tau1 Lup\r
212.81	31.26	4.6	1.0	Omi Boo\r
160.81	72.03	4.6	1.6	\r
238.89	-19.38	4.6	0.0	\r
233.69	8.90	4.6	1.0	37 Lib\r
243.61	-24.35	4.6	0.4	\r
241.12	-5.49	4.6	-0.1	1 Sco\r
227.03	44.76	4.6	0.8	Del CrB\r
241.62	-4.95	4.6	-0.1	2 Sco\r
218.24	60.30	4.6	0.6	Chi Her\r
251.24	-36.22	4.6	0.2	Iot1 Nor\r
246.25	-6.68	4.6	-0.2	13 Sco\r
241.58	35.17	4.6	0.0	Ome Her\r
246.55	13.21	4.6	0.2	Ups Oph\r
265.45	-23.16	4.6	-0.0	Sig Ara\r
264.32	15.21	4.6	0.1	Mu Oph\r
103.80	84.19	4.6	0.4	Psi1 Dra\r
270.13	19.75	4.6	0.4	Zet Ser\r
270.07	27.81	4.6	-0.0	66 Oph\r
271.78	-5.03	4.6	0.9	\r
272.13	32.16	4.6	1.0	71 Oph\r
274.68	-38.97	4.6	-0.1	Nu Pav\r
276.54	-19.06	4.6	1.0	The CrA\r
288.06	45.23	4.6	0.8	113 Her\r
285.76	26.88	4.6	0.2	The1 Ser\r
283.58	-17.86	4.6	1.1	Del CrA\r
289.73	6.10	4.6	0.1	Ups Sgr\r
3.38	81.83	4.6	0.0	Pi Dra\r
291.85	-3.26	4.6	-0.1	52 Sgr\r
307.04	43.94	4.6	-0.1	13 Vul\r
297.07	-7.11	4.6	1.6	62 Sgr\r
310.85	46.99	4.6	0.2	15 Vul\r
324.91	51.61	4.6	1.6	47 Cyg\r
325.61	42.59	4.6	0.8	31 Vul\r
334.13	36.14	4.6	1.6	2 Peg\r
38.53	70.28	4.6	1.1	11 Cep\r
2.25	51.30	4.6	-0.1	2 Lac\r
5.87	53.32	4.6	0.1	4 Lac\r
338.91	8.85	4.6	0.5	Zet1 Aqr\r
10.73	53.68	4.6	0.2	9 Lac\r
1.05	25.57	4.6	0.2	Tau Peg\r
345.57	-24.56	4.6	0.0	Del Scl\r
34.67	45.66	4.7	-0.1	Lam Cas\r
24.53	12.44	4.7	1.0	Chi Psc\r
26.46	15.50	4.7	1.0	Phi Psc\r
54.96	52.86	4.7	1.1	Psi Cas\r
48.42	45.01	4.7	1.0	Chi Cas\r
21.35	-20.49	4.7	0.3	Chi Cet\r
329.03	-67.11	4.7	0.9	Eta2 Hyi\r
16.34	-38.92	4.7	-0.2	Nu For\r
51.81	33.70	4.7	1.5	65 And\r
46.94	11.31	4.7	-0.1	35 Ari\r
53.90	21.73	4.7	0.1	Pi Per\r
45.09	-7.79	4.7	-0.1	Lam Cet\r
62.87	29.56	4.7	-0.1	34 Per\r
48.85	-23.34	4.7	-0.1	17 Eri\r
355.12	-73.80	4.7	0.4	Kap Ret\r
40.56	-55.56	4.7	-0.0	\r
48.87	-43.65	4.7	-0.1	Tau8 Eri\r
50.97	-43.47	4.7	-0.1	Tau9 Eri\r
69.15	18.93	4.7	1.0	52 Per\r
67.29	-6.90	4.7	1.0	Pi Tau\r
69.05	-7.04	4.7	0.3	Rho Tau\r
70.51	-6.17	4.7	0.1	Sig2 Tau\r
73.49	-8.23	4.7	1.8	Omi1 Ori\r
73.59	-12.37	4.7	0.1	Pi1 Ori\r
76.54	-7.39	4.7	-0.1	11 Ori\r
48.68	-78.94	4.7	0.5	Zet Dor\r
81.85	16.95	4.7	0.6	Lam Aur\r
77.09	-44.24	4.7	-0.1	\r
79.57	-23.48	4.7	-0.2	22 Ori\r
81.69	-24.31	4.7	1.6	31 Ori\r
88.16	13.88	4.7	1.6	Ups Aur\r
79.09	-86.47	4.7	1.1	\r
91.90	-38.36	4.7	0.1	The Lep\r
100.37	-13.18	4.7	-0.3	15 Mon\r
103.49	-9.62	4.7	0.3	38 Gem\r
107.88	-42.72	4.7	0.4	Pi CMa\r
115.33	-48.17	4.7	-0.2	27 CMa\r
120.56	-58.11	4.7	-0.1	\r
122.38	-51.88	4.7	0.9	\r
122.78	-46.05	4.7	-0.1	\r
139.48	-65.93	4.7	1.1	\r
122.82	-21.45	4.7	1.5	28 Mon\r
128.57	-32.08	4.7	0.9	19 Pup\r
127.54	3.19	4.7	0.0	Gam Cnc\r
168.90	-64.57	4.7	-0.1	\r
117.60	44.58	4.7	0.3	Tau UMa\r
214.25	-73.03	4.7	-0.1	\r
153.06	-39.03	4.7	1.6	The Pyx\r
155.03	-41.51	4.7	0.9	Lam Pyx\r
152.83	-35.18	4.7	1.1	\r
145.34	-8.93	4.7	1.3	\r
149.31	-3.91	4.7	1.6	Pi Leo\r
145.41	22.24	4.7	0.3	30 LMi\r
196.20	-59.17	4.7	0.5	\r
223.39	-66.84	4.7	0.0	\r
148.84	21.64	4.7	0.8	37 LMi\r
200.38	-59.17	4.7	1.5	\r
146.52	33.06	4.7	-0.1	Ome UMa\r
167.58	-8.02	4.7	1.6	61 Leo\r
178.59	-11.30	4.7	-0.1	The Crt\r
191.17	-33.44	4.7	-0.1	Omi Hya\r
184.07	-18.30	4.7	1.0	Zet Crt\r
221.44	-58.37	4.7	1.5	Mu Mus\r
177.56	6.15	4.7	0.1	Pi Vir\r
218.79	-54.62	4.7	-0.1	The2 Cru\r
177.42	18.33	4.7	1.0	11 Com\r
192.15	-3.47	4.7	1.2	Chi Vir\r
212.42	-39.95	4.7	1.1	\r
222.51	-49.83	4.7	1.1	Iot Cru\r
218.71	-46.12	4.7	-0.2	\r
216.56	-37.70	4.7	-0.1	\r
177.81	44.19	4.7	0.3	20 CVn\r
205.01	-9.30	4.7	0.7	61 Vir\r
203.59	3.12	4.7	1.6	74 Vir\r
174.37	52.85	4.7	0.1	24 CVn\r
169.30	57.83	4.7	1.6	83 UMa\r
225.54	-37.31	4.7	1.0	\r
190.09	42.27	4.7	1.7	\r
217.80	-18.97	4.7	-0.1	4 Cen\r
154.93	65.37	4.7	1.6	10 Dra\r
235.23	-47.38	4.7	1.1	\r
237.63	-28.40	4.7	-0.1	Pi Lup\r
240.70	-14.47	4.7	1.0	Psi1 Lup\r
237.76	-0.02	4.7	1.6	Kap Lib\r
248.87	-27.91	4.7	0.9	Eta Nor\r
248.51	-23.83	4.7	0.2	Del Nor\r
261.51	-55.99	4.7	1.7	Del1 Aps\r
252.41	11.59	4.7	0.5	20 Oph\r
257.12	-19.66	4.7	0.5	Zet1 Sco\r
258.24	22.55	4.7	1.1	41 Oph\r
252.95	60.11	4.7	0.1	69 Her\r
270.02	40.19	4.7	1.3	93 Her\r
271.10	-6.15	4.7	0.8	Gam1 Sgr\r
274.03	-3.67	4.7	1.7	\r
276.03	14.38	4.7	0.9	Zet Sct\r
277.15	8.69	4.7	0.1	Gam Sct\r
280.76	13.99	4.7	0.3	Del Sct\r
314.89	80.80	4.7	1.2	Omi Dra\r
293.43	22.04	4.7	0.6	Nu Aql\r
304.27	55.20	4.7	-0.1	8 Cyg\r
30.29	80.92	4.7	0.8	Sig Dra\r
304.93	50.62	4.7	1.0	Phi Cyg\r
302.63	28.72	4.7	1.1	Xi Aql\r
295.85	-5.42	4.7	0.8	Ome Sgr\r
315.76	32.15	4.7	0.1	Zet Del\r
313.06	8.24	4.7	0.3	Mu Aqr\r
308.43	-14.67	4.7	0.9	Gam Mic\r
343.09	60.08	4.7	-0.1	59 Cyg\r
323.43	25.18	4.7	0.3	Gam Equ\r
311.93	-15.65	4.7	0.1	Eps Mic\r
320.20	-4.98	4.7	-0.2	Eps Cap\r
324.12	5.96	4.7	0.2	Xi Aqr\r
14.97	66.77	4.7	0.3	9 Cep\r
321.65	-4.84	4.7	0.9	Kap Cap\r
358.28	58.88	4.7	-0.1	Pi1 Cyg\r
340.46	39.50	4.7	0.5	Mu1 Cyg\r
309.63	-41.41	4.7	1.1	Eps Ind\r
332.11	9.16	4.7	-0.1	Omi Aqr\r
338.60	10.47	4.7	-0.0	Pi Aqr\r
335.24	-9.96	4.7	1.4	66 Aqr\r
72.57	67.77	4.7	1.3	\r
75.68	67.53	4.7	1.4	\r
14.65	49.90	4.7	1.1	3 And\r
339.59	-15.71	4.7	0.7	89 Aqr\r
345.40	-16.52	4.7	0.0	101 Aqr\r
334.91	-36.12	4.7	0.1	Iot Phe\r
333.64	-38.86	4.7	0.1	\r
10.08	23.16	4.7	1.6	Psi Peg\r
11.60	17.05	4.8	1.6	Chi Peg\r
351.58	-32.71	4.8	1.6	Eta Scl\r
341.62	-46.57	4.8	0.0	Lam1 Phe\r
33.48	41.45	4.8	-0.1	Xi Cas\r
5.89	-14.11	4.8	1.0	Phi1 Cet\r
43.75	49.40	4.8	0.5	\r
11.75	-6.29	4.8	1.6	20 Cet\r
42.16	47.52	4.8	1.2	Ups1 Cas\r
28.79	17.47	4.8	0.0	Ups Psc\r
38.80	33.31	4.8	0.4	Ome And\r
23.14	-3.06	4.8	1.4	Mu Psc\r
33.19	7.16	4.8	0.5	Gam1 Ari\r
33.18	7.16	4.8	-0.0	Gam2 Ari\r
17.91	-32.04	4.8	1.4	56 Cet\r
35.69	10.83	4.8	0.3	Lam Ari\r
1.09	-53.80	4.8	0.9	\r
44.23	27.81	4.8	0.0	Gam2 And\r
43.26	23.33	4.8	0.1	58 And\r
46.83	28.91	4.8	1.5	60 And\r
30.10	-28.53	4.8	0.5	Sig Cet\r
33.34	-26.00	4.8	0.5	Eps Cet\r
15.98	-54.25	4.8	0.1	\r
334.41	-71.53	4.8	0.1	Zet Hyi\r
32.63	-35.52	4.8	0.9	Tau2 Eri\r
310.22	-72.92	4.8	1.3	Nu Hyi\r
61.49	37.50	4.8	1.0	\r
43.83	-25.92	4.8	0.2	Zet Eri\r
67.88	45.26	4.8	-0.1	\r
56.30	15.38	4.8	1.5	\r
48.33	-14.45	4.8	0.7	Kap1 Cet\r
70.49	42.16	4.8	0.8	\r
55.63	-22.72	4.8	0.9	32 Eri\r
63.25	-11.75	4.8	0.8	47 Tau\r
71.62	24.62	4.8	-0.0	53 Per\r
67.13	-4.11	4.8	0.1	Del2 Tau\r
68.46	-5.59	4.8	0.2	\r
76.14	14.07	4.8	1.4	2 Aur\r
72.00	-35.04	4.8	0.3	64 Eri\r
73.21	-29.76	4.8	-0.2	Psi Eri\r
77.79	-7.31	4.8	0.3	15 Ori\r
73.54	-57.73	4.8	1.0	Omi Col\r
346.88	-85.42	4.8	1.3	The Dor\r
84.16	8.89	4.8	0.3	Chi Aur\r
82.88	-29.29	4.8	-0.3	\r
83.92	-30.54	4.8	0.1	49 Ori\r
87.97	-21.57	4.8	1.4	56 Ori\r
89.55	2.52	4.8	-0.1	139 Tau\r
92.39	45.92	4.8	0.0	\r
97.33	-78.34	4.8	-0.2	Del Pic\r
97.67	19.31	4.8	1.2	Psi2 Aur\r
101.98	-37.18	4.8	1.5	\r
102.13	-14.91	4.8	1.4	17 Mon\r
107.24	-42.87	4.8	-0.2	15 CMa\r
118.43	-61.41	4.8	-0.2	\r
127.09	-69.32	4.8	-0.1	\r
115.26	-45.09	4.8	1.7	\r
119.38	-44.20	4.8	0.2	\r
129.06	-58.42	4.8	-0.2	\r
130.93	-49.68	4.8	0.1	\r
180.72	-77.11	4.8	-0.2	\r
112.60	30.56	4.8	0.1	27 Lyn\r
174.72	-75.09	4.8	0.4	\r
143.61	-60.46	4.8	0.2	\r
139.00	-53.81	4.8	-0.1	\r
139.76	-50.57	4.8	1.4	\r
153.05	-64.33	4.8	-0.1	\r
157.47	-61.66	4.8	0.1	\r
113.97	47.95	4.8	1.5	Rho UMa\r
115.30	47.83	4.8	0.5	Sig2 UMa\r
123.31	36.11	4.8	0.2	18 UMa\r
146.53	-26.15	4.8	0.9	26 Hya\r
145.81	-23.82	4.8	0.9	27 Hya\r
192.77	-68.59	4.8	0.9	\r
132.78	23.83	4.8	1.0	\r
157.04	-35.07	4.8	-0.1	\r
159.94	-38.61	4.8	0.5	The Ant\r
149.70	8.45	4.8	0.5	40 Leo\r
178.40	-47.11	4.8	1.1	\r
134.60	42.52	4.8	0.5	36 UMa\r
116.20	58.60	4.8	1.0	\r
143.88	28.88	4.8	0.2	\r
166.29	-20.40	4.8	2.7	\r
209.21	-62.24	4.8	-0.1	\r
208.61	-61.78	4.8	-0.1	\r
209.71	-61.79	4.8	-0.1	\r
164.92	-2.52	4.8	1.2	58 Leo\r
154.21	30.78	4.8	0.1	55 UMa\r
176.25	-13.47	4.8	1.6	Eps Crt\r
174.38	-5.70	4.8	1.5	87 Leo\r
173.34	6.12	4.8	0.2	Xi Vir\r
174.11	25.79	4.8	0.5	12 Com\r
157.83	48.12	4.8	0.9	5 CVn\r
211.35	-43.54	4.8	-0.1	\r
178.45	24.12	4.8	0.0	23 Com\r
196.20	-3.43	4.8	1.6	Psi Vir\r
186.41	21.78	4.8	1.6	36 Com\r
216.72	-38.85	4.8	0.0	Xi1 Cen\r
183.40	31.82	4.8	1.5	41 Com\r
211.92	-27.72	4.8	0.7	\r
233.41	-53.30	4.8	-0.1	Eta Mus\r
195.79	12.65	4.8	1.7	Sig Vir\r
206.14	-6.32	4.8	1.1	69 Vir\r
185.42	42.48	4.8	0.2	25 CVn\r
230.66	-37.57	4.8	0.9	\r
200.08	35.67	4.8	0.5	12 Boo\r
122.81	70.33	4.8	1.4	4 UMi\r
181.10	58.84	4.8	0.2	Iot Boo\r
195.97	45.75	4.8	1.1	\r
228.66	-29.30	4.8	0.3	\r
222.59	-12.79	4.8	1.3	51 Hya\r
215.45	11.76	4.8	0.7	Phi Vir\r
213.04	27.88	4.8	0.5	Zet Boo\r
207.97	39.99	4.8	1.7	34 Boo\r
213.81	40.17	4.8	1.5	Ome Boo\r
237.63	-28.40	4.8	0.5	Pi Lup\r
197.78	60.54	4.8	0.7	44 Boo\r
238.20	-25.57	4.8	-0.2	\r
241.37	-14.62	4.8	-0.1	Psi2 Lup\r
229.52	40.00	4.8	1.5	Rho Ser\r
222.67	53.93	4.8	1.0	Kap CrB\r
232.13	42.45	4.8	0.1	Pi Ser\r
241.31	9.23	4.8	0.5	Xi Sco\r
218.38	64.32	4.8	-0.1	Ups Her\r
228.02	55.96	4.8	1.0	Tau CrB\r
247.68	-7.12	4.8	0.0	\r
243.41	22.24	4.8	0.3	Sig Ser\r
235.24	51.42	4.8	1.0	Xi CrB\r
249.74	-3.24	4.8	-0.1	22 Sco\r
244.23	32.99	4.8	1.5	29 Her\r
184.41	81.63	4.8	1.2	18 Dra\r
219.26	76.91	4.8	0.4	\r
236.69	67.39	4.8	0.1	52 Her\r
254.49	18.43	4.8	1.5	30 Oph\r
264.98	-44.50	4.8	1.2	Zet Aps\r
253.92	55.95	4.8	-0.2	68 Her\r
263.47	-0.69	4.8	0.0	51 Oph\r
266.45	-26.04	4.8	0.4	Lam Ara\r
132.27	86.90	4.8	0.4	Ome Dra\r
267.67	-8.29	4.8	-0.0	\r
268.04	-16.67	4.8	0.3	Iot2 Sco\r
269.95	-0.38	4.8	-0.0	4 Sgr\r
275.94	2.77	4.8	1.3	21 Sgr\r
342.27	87.18	4.8	1.2	42 Dra\r
295.68	79.76	4.8	0.6	45 Dra\r
276.43	-41.69	4.8	0.2	\r
285.94	49.47	4.8	1.2	\r
282.47	0.11	4.8	1.4	Nu1 Sgr\r
284.84	16.86	4.8	1.1	Eta Sct\r
50.30	83.22	4.8	1.1	Ups Dra\r
282.35	-19.33	4.8	-0.0	Zet CrA\r
287.04	-2.93	4.8	0.6	Psi Sgr\r
294.65	43.21	4.8	-0.1	1 Vul\r
296.56	-5.46	4.8	0.9	60 Sgr\r
295.07	-17.15	4.8	1.4	\r
328.04	63.69	4.8	0.1	30 Cyg\r
314.23	43.98	4.8	-0.2	\r
321.78	55.45	4.8	0.4	34 Cyg\r
304.43	6.58	4.8	-0.1	Nu Cap\r
305.17	1.20	4.8	0.4	Rho Cap\r
293.86	-40.32	4.8	0.3	Phi1 Pav\r
319.11	38.13	4.8	-0.0	29 Vul\r
338.43	59.93	4.8	0.4	55 Cyg\r
337.92	58.06	4.8	-0.1	57 Cyg\r
312.74	-2.99	4.8	0.2	Eta Cap\r
309.53	-24.01	4.8	0.0	The1 Mic\r
335.31	15.69	4.8	1.4	Nu Peg\r
42.94	68.44	4.8	0.9	24 Cep\r
320.00	-28.34	4.8	0.8	Mu1 Gru\r
349.50	35.56	4.8	0.0	32 Peg\r
340.47	13.31	4.8	1.1	35 Peg\r
335.39	-1.23	4.8	-0.1	Sig Aqr\r
310.50	-47.79	4.8	1.6	Nu Tuc\r
354.91	34.42	4.8	-0.0	Omi Peg\r
325.41	-30.61	4.8	1.0	Rho Gru\r
318.79	-41.46	4.8	1.2	Eta Gru\r
358.80	28.47	4.8	1.3	56 Peg\r
25.37	56.78	4.8	-0.0	1 Cas\r
16.42	47.77	4.8	1.7	8 And\r
40.00	61.40	4.8	0.8	Omi Cep\r
348.61	-14.51	4.8	0.8	104 Aqr\r
26.19	45.94	4.8	1.8	\r
300.09	-63.49	4.8	1.3	The Oct\r
356.28	-15.28	4.9	0.5	6 Cet\r
31.42	38.33	4.9	0.2	Pi Cas\r
35.01	41.28	4.9	-0.1	Nu Cas\r
322.27	-64.47	4.9	0.5	Kap Tuc\r
37.86	33.83	4.9	1.1	Xi And\r
13.95	-21.82	4.9	1.2	46 Cet\r
38.90	27.93	4.9	-0.1	Tau And\r
41.20	15.99	4.9	0.8	6 Tri\r
43.60	19.32	4.9	0.6	Del Tri\r
29.72	-25.24	4.9	-0.0	Rho Cet\r
24.51	-40.69	4.9	-0.1	Ome For\r
38.39	-9.18	4.9	0.9	Nu Cet\r
50.84	23.24	4.9	0.6	12 Per\r
52.54	17.44	4.9	1.2	24 Per\r
72.37	53.53	4.9	0.0	\r
51.94	2.89	4.9	-0.0	Zet Ari\r
39.47	-39.13	4.9	0.9	15 Eri\r
44.93	-61.23	4.9	0.3	Del Hor\r
59.33	-30.93	4.9	1.2	39 Eri\r
66.06	-0.75	4.9	0.3	Ome2 Tau\r
69.17	12.91	4.9	0.9	54 Per\r
66.19	-21.68	4.9	1.3	45 Eri\r
75.69	14.92	4.9	1.4	\r
77.64	15.10	4.9	0.0	Ome Aur\r
71.20	-42.54	4.9	-0.1	\r
80.57	15.43	4.9	0.2	Mu Aur\r
80.57	-1.01	4.9	0.9	109 Tau\r
82.50	-1.29	4.9	-0.1	114 Tau\r
85.49	-6.83	4.9	-0.1	126 Tau\r
85.28	-21.89	4.9	1.2	51 Ori\r
87.50	1.15	4.9	1.0	132 Tau\r
87.40	-10.76	4.9	-0.1	134 Tau\r
87.36	-57.22	4.9	-0.1	Lam Col\r
91.56	-39.92	4.9	0.2	17 Lep\r
95.57	-26.29	4.9	1.6	\r
94.51	25.95	4.9	2.0	Psi1 Aur\r
110.06	-70.99	4.9	0.9	\r
97.26	36.29	4.9	0.1	12 Lyn\r
100.93	22.20	4.9	0.0	16 Lyn\r
123.55	-71.17	4.9	0.1	\r
104.39	16.77	4.9	1.4	63 Aur\r
109.64	-26.49	4.9	1.0	20 Mon\r
123.71	-66.49	4.9	-0.0	\r
110.74	12.91	4.9	0.4	Omi Gem\r
141.74	-71.70	4.9	1.4	\r
120.42	-36.09	4.9	1.6	\r
115.09	-2.65	4.9	1.4	81 Gem\r
122.96	-23.76	4.9	1.2	27 Mon\r
117.24	7.23	4.9	1.1	Chi Gem\r
172.92	-70.44	4.9	1.0	\r
143.32	-45.89	4.9	0.9	Zet Pyx\r
137.96	-32.90	4.9	1.1	9 Hya\r
165.65	-66.22	4.9	-0.2	\r
157.84	-59.17	4.9	0.1	\r
146.86	-42.85	4.9	0.1	Del Pyx\r
180.89	-69.08	4.9	-0.2	\r
159.22	-50.94	4.9	1.1	\r
157.45	-35.28	4.9	0.5	\r
161.51	-36.01	4.9	1.2	\r
158.34	-29.61	4.9	1.6	\r
185.06	-56.69	4.9	-0.1	\r
191.94	-55.93	4.9	0.5	\r
226.40	-67.20	4.9	1.7	\r
172.82	-33.17	4.9	1.6	\r
168.05	-23.50	4.9	0.9	Phi3 Hya\r
179.32	-30.28	4.9	0.4	Chi1 Hya\r
157.34	24.72	4.9	0.5	Xi UMa\r
214.09	-55.72	4.9	1.1	\r
195.98	-37.85	4.9	0.7	\r
219.66	-57.02	4.9	-0.1	\r
242.32	-63.94	4.9	-0.1	Eps Cha\r
221.88	-52.90	4.9	-0.1	\r
135.97	61.98	4.9	1.3	6 Dra\r
220.75	-49.07	4.9	-0.0	\r
185.51	13.54	4.9	0.1	Rho Vir\r
205.70	-26.15	4.9	-0.0	\r
179.87	30.21	4.9	0.7	31 Com\r
183.34	24.70	4.9	0.9	35 Com\r
180.09	33.95	4.9	1.2	37 Com\r
159.67	55.24	4.9	0.4	78 UMa\r
225.26	-46.24	4.9	0.5	\r
177.25	43.45	4.9	1.1	\r
232.52	-52.31	4.9	1.5	\r
200.40	12.54	4.9	0.0	78 Vir\r
196.79	30.23	4.9	1.4	6 Boo\r
216.04	-2.94	4.9	1.7	\r
254.81	-60.57	4.9	0.3	Eta Aps\r
206.52	28.44	4.9	1.2	20 Boo\r
235.51	-41.35	4.9	0.9	\r
211.86	30.37	4.9	-0.0	Pi1 Boo\r
215.23	22.68	4.9	1.0	31 Boo\r
229.66	-18.33	4.9	0.0	\r
226.79	-8.98	4.9	0.3	54 Hya\r
221.02	13.47	4.9	1.0	11 Lib\r
225.28	8.25	4.9	0.0	Del Lib\r
215.31	40.47	4.9	0.4	45 Boo\r
234.69	-13.01	4.9	0.4	1 Lup\r
246.53	-43.44	4.9	1.3	Eps Cir\r
231.35	8.04	4.9	0.4	Eps Lib\r
240.40	6.09	4.9	-0.1	48 Lib\r
246.47	-17.51	4.9	-0.1	\r
243.19	1.01	4.9	-0.0	Bet2 Sco\r
252.01	-32.84	4.9	1.0	Kap Nor\r
242.92	10.87	4.9	0.1	Psi Sco\r
258.68	-47.54	4.9	0.6	Zet TrA\r
253.53	-21.83	4.9	0.1	Mu Nor\r
229.33	69.52	4.9	1.6	42 Her\r
184.91	83.32	4.9	0.5	19 Dra\r
258.39	-11.24	4.9	0.3	\r
253.59	35.41	4.9	0.1	60 Her\r
250.33	78.15	4.9	0.3	Nu1 Dra\r
250.40	78.14	4.9	0.3	Nu2 Dra\r
266.15	1.70	4.9	0.5	58 Oph\r
269.39	-20.90	4.9	1.2	\r
269.57	-18.28	4.9	1.6	\r
275.83	26.71	4.9	0.9	74 Oph\r
279.21	-12.56	4.9	-0.2	\r
281.14	14.74	4.9	1.1	Eps Sct\r
280.11	-30.01	4.9	-0.1	Lam Tel\r
299.51	72.79	4.9	0.9	\r
282.04	-14.28	4.9	0.4	Eps CrA\r
292.14	54.44	4.9	1.5	Lam Lyr\r
283.62	-14.41	4.9	0.5	Gam CrA\r
287.47	-26.09	4.9	1.1	Iot Tel\r
294.92	1.41	4.9	0.9	56 Sgr\r
310.17	57.21	4.9	0.9	15 Cyg\r
314.87	57.50	4.9	-0.1	22 Cyg\r
329.40	69.98	4.9	0.1	Psi Cyg\r
292.02	-31.85	4.9	1.6	Xi Tel\r
318.29	54.99	4.9	-0.1	28 Cyg\r
309.06	15.63	4.9	1.1	69 Aql\r
293.75	-41.30	4.9	0.4	Rho Pav\r
310.92	15.50	4.9	1.6	70 Aql\r
322.68	41.47	4.9	1.2	30 Vul\r
301.66	-27.34	4.9	1.5	Zet Ind\r
328.28	49.71	4.9	1.3	\r
305.63	-15.45	4.9	1.0	Alp Mic\r
344.31	49.10	4.9	1.1	72 Cyg\r
21.13	65.86	4.9	1.8	\r
322.66	-19.81	4.9	0.5	Tau PsA\r
0.37	43.20	4.9	-0.2	10 Lac\r
6.38	45.56	4.9	1.6	15 Lac\r
348.57	14.49	4.9	0.0	Rho Peg\r
352.90	4.43	4.9	0.0	Kap Psc\r
28.16	54.07	4.9	-0.1	\r
9.10	28.30	4.9	0.9	78 Peg\r
31.06	52.68	4.9	1.1	Tau Cas\r
358.28	-3.13	4.9	0.9	27 Psc\r
30.13	49.41	4.9	-0.1	Sig Cas\r
356.81	-10.08	4.9	1.6	3 Cet\r
24.45	40.42	5.0	0.4	22 And\r
34.27	33.57	5.0	0.1	41 And\r
353.40	-48.12	5.0	0.6	Nu Phe\r
45.51	45.10	5.0	0.7	Phi Cas\r
40.49	31.49	5.0	0.9	Chi And\r
40.09	29.70	5.0	0.6	\r
22.43	-13.36	5.0	1.4	\r
351.84	-57.50	5.0	0.0	\r
59.15	51.69	5.0	-0.1	Ome Cas\r
49.95	39.00	5.0	-0.1	4 Per\r
37.25	9.25	5.0	0.1	Kap Ari\r
39.02	12.12	5.0	0.3	14 Ari\r
42.00	13.94	5.0	0.0	10 Tri\r
314.72	-71.04	5.0	1.1	Kap Hyi\r
346.34	-71.35	5.0	0.1	Bet Hor\r
61.02	31.54	5.0	1.1	\r
61.24	30.59	5.0	-0.1	31 Per\r
59.47	24.00	5.0	0.0	32 Per\r
62.49	29.19	5.0	-0.1	\r
61.13	13.91	5.0	-0.0	40 Per\r
41.97	-49.80	5.0	-0.2	Del For\r
72.04	41.53	5.0	-0.1	\r
71.31	39.65	5.0	1.4	\r
8.86	-75.98	5.0	1.4	Iot Ret\r
67.91	5.80	5.0	1.1	Phi Tau\r
67.99	-5.35	5.0	1.1	75 Tau\r
67.56	-8.63	5.0	0.2	79 Tau\r
76.18	30.60	5.0	1.1	3 Cam\r
65.91	-33.88	5.0	0.1	\r
59.38	-58.53	5.0	0.4	Bet Cae\r
68.45	-38.36	5.0	1.0	60 Eri\r
70.16	-48.72	5.0	1.1	\r
80.61	28.59	5.0	0.3	9 Aur\r
77.53	-4.23	5.0	0.7	104 Tau\r
60.72	-71.62	5.0	1.5	Eta2 Pic\r
86.89	55.89	5.0	0.5	\r
80.50	9.62	5.0	0.2	14 Aur\r
81.57	10.81	5.0	0.3	19 Aur\r
80.15	-19.58	5.0	-0.1	23 Ori\r
82.77	14.17	5.0	1.4	Sig Aur\r
81.47	-5.79	5.0	0.5	111 Tau\r
80.54	-21.30	5.0	-0.2	Psi1 Ori\r
84.74	-24.48	5.0	-0.2	\r
89.14	32.27	5.0	0.1	Xi Aur\r
88.17	-60.55	5.0	1.1	Xi Col\r
89.73	-33.00	5.0	0.2	2 Mon\r
90.55	-34.04	5.0	-0.1	3 Mon\r
91.13	-49.72	5.0	1.3	\r
93.06	-60.67	5.0	-0.1	The Col\r
100.63	-85.53	5.0	1.3	\r
92.92	-7.28	5.0	-0.1	69 Ori\r
93.40	-29.95	5.0	-0.2	\r
92.71	38.12	5.0	1.8	1 Lyn\r
94.09	-11.11	5.0	0.4	74 Ori\r
94.80	-37.09	5.0	-0.1	\r
140.88	-88.50	5.0	1.6	Eta2 Dor\r
98.23	21.39	5.0	1.5	Psi4 Aur\r
99.96	18.78	5.0	1.3	Psi7 Aur\r
109.46	-56.95	5.0	1.4	\r
107.04	-36.66	5.0	1.2	Mu CMa\r
119.09	-70.74	5.0	1.7	\r
107.62	-26.72	5.0	-0.2	19 Mon\r
107.70	-6.16	5.0	1.7	51 Gem\r
95.77	59.43	5.0	1.7	\r
104.18	26.99	5.0	0.1	\r
119.94	-58.05	5.0	-0.2	\r
116.26	-46.22	5.0	-0.1	29 CMa\r
108.85	2.97	5.0	0.9	57 Gem\r
115.94	-40.62	5.0	-0.0	\r
111.66	-12.57	5.0	1.0	Eps CMi\r
109.70	6.19	5.0	0.1	64 Gem\r
109.84	6.01	5.0	1.1	65 Gem\r
118.31	-35.69	5.0	1.4	\r
113.68	-3.74	5.0	1.6	74 Gem\r
106.35	36.72	5.0	0.1	24 Lyn\r
121.85	-35.12	5.0	0.3	4 Pup\r
115.24	5.78	5.0	0.1	Phi Gem\r
131.38	-54.19	5.0	0.4	\r
144.15	-62.88	5.0	1.5	\r
130.03	-34.71	5.0	1.1	20 Pup\r
151.09	-60.49	5.0	-0.2	\r
158.75	-64.43	5.0	1.3	\r
139.89	-39.46	5.0	0.7	\r
136.28	-29.72	5.0	1.4	6 Hya\r
137.39	-11.03	5.0	1.2	Ome Hya\r
163.40	-56.80	5.0	0.2	\r
141.65	-3.16	5.0	1.1	Xi Leo\r
153.79	-33.52	5.0	1.0	\r
176.47	-59.72	5.0	-0.2	\r
144.32	-6.96	5.0	1.1	10 Leo\r
153.26	-19.71	5.0	0.0	Gam Sex\r
126.21	50.22	5.0	-0.1	\r
211.36	-65.24	5.0	-0.1	\r
185.32	-50.50	5.0	1.0	\r
125.12	54.11	5.0	1.4	\r
151.71	24.50	5.0	1.1	46 UMa\r
149.07	31.06	5.0	0.6	47 UMa\r
164.01	-0.21	5.0	0.2	59 Leo\r
151.97	35.78	5.0	1.0	56 UMa\r
188.31	-36.35	5.0	1.5	\r
171.51	-0.55	5.0	1.0	Tau Leo\r
187.55	-30.93	5.0	1.6	\r
214.98	-55.79	5.0	0.8	\r
226.86	-60.38	5.0	1.4	\r
239.22	-62.91	5.0	1.5	Kap Cha\r
173.63	23.47	5.0	1.0	7 Com\r
169.05	31.63	5.0	1.1	\r
213.00	-47.23	5.0	1.6	\r
183.35	5.06	5.0	1.2	16 Vir\r
167.57	37.76	5.0	1.0	6 CVn\r
174.28	27.45	5.0	0.3	14 Com\r
174.63	27.11	5.0	0.1	16 Com\r
136.92	61.19	5.0	1.6	4 Dra\r
180.46	20.30	5.0	1.1	24 Com\r
167.11	45.10	5.0	2.5	\r
204.84	-14.58	5.0	1.1	Psi Hya\r
202.78	-7.92	5.0	0.5	53 Vir\r
242.71	-58.01	5.0	1.1	Iot1 Mus\r
194.97	21.34	5.0	0.7	70 Vir\r
209.42	-12.90	5.0	1.6	\r
184.19	42.99	5.0	0.4	\r
226.54	-40.42	5.0	-0.1	\r
206.71	1.71	5.0	1.6	82 Vir\r
211.96	-6.38	5.0	1.1	89 Vir\r
195.35	36.54	5.0	1.4	9 Boo\r
210.00	14.80	5.0	-0.1	\r
224.25	-14.07	5.0	-0.1	52 Hya\r
232.12	-20.31	5.0	-0.2	\r
241.05	-28.38	5.0	0.5	Nu1 Lup\r
141.65	74.96	5.0	1.4	11 UMi\r
212.54	57.08	5.0	1.6	Nu1 Boo\r
212.75	57.21	5.0	0.1	Nu2 Boo\r
238.32	-4.14	5.0	1.3	42 Lib\r
120.12	74.72	5.0	1.6	The UMi\r
240.48	0.09	5.0	-0.0	Lam Lib\r
246.40	-20.74	5.0	1.0	\r
204.09	71.25	5.0	0.3	\r
243.88	-5.03	5.0	1.2	\r
229.01	49.16	5.0	-0.1	Iot CrB\r
235.72	37.22	5.0	0.9	Kap Her\r
251.54	-28.27	5.0	0.8	Gam1 Nor\r
248.44	-1.76	5.0	0.2	Rho Oph\r
120.32	77.83	5.0	0.4	Eta UMi\r
231.55	62.31	5.0	1.5	30 Her\r
155.35	81.04	5.0	-0.1	15 Dra\r
251.30	4.43	5.0	1.1	\r
247.10	46.75	5.0	1.3	51 Her\r
257.57	-9.33	5.0	-0.1	\r
252.72	36.68	5.0	1.6	\r
257.74	33.86	5.0	1.6	\r
257.45	41.07	5.0	1.6	\r
146.55	86.88	5.0	1.1	27 Dra\r
263.66	74.16	5.0	0.0	30 Dra\r
93.29	79.57	5.0	0.5	35 Dra\r
270.50	45.03	5.0	0.1	95 Her\r
272.57	53.99	5.0	0.5	99 Her\r
273.46	66.88	5.0	0.9	\r
272.68	-0.29	5.0	1.1	11 Sgr\r
274.41	54.80	5.0	1.6	104 Her\r
305.27	87.40	5.0	0.4	36 Dra\r
276.70	45.28	5.0	1.6	106 Her\r
281.69	72.34	5.0	1.7	\r
292.16	81.78	5.0	0.1	39 Dra\r
275.98	-22.64	5.0	-0.1	Del1 Tel\r
282.38	25.02	5.0	-0.1	4 Aql\r
299.87	77.87	5.0	-0.1	46 Dra\r
282.70	0.16	5.0	1.3	Nu2 Sgr\r
285.76	26.88	5.0	0.2	The2 Ser\r
299.98	68.78	5.0	0.2	16 Lyr\r
283.62	-14.41	5.0	0.5	Gam CrA\r
288.35	3.26	5.0	1.0	43 Sgr\r
322.77	77.72	5.0	1.2	54 Dra\r
284.04	-31.99	5.0	0.0	Eta Tel\r
290.95	16.57	5.0	0.9	26 Aql\r
289.34	-2.49	5.0	0.2	Chi1 Sgr\r
299.66	50.92	5.0	-0.1	2 Cyg\r
293.99	18.78	5.0	1.8	36 Aql\r
299.90	40.79	5.0	-0.1	9 Vul\r
294.85	14.35	5.0	0.0	Kap Aql\r
308.91	53.63	5.0	0.5	17 Cyg\r
304.04	39.42	5.0	0.1	Zet Sge\r
305.79	42.66	5.0	-0.1	12 Vul\r
328.45	70.86	5.0	1.3	20 Cyg\r
298.44	5.08	5.0	0.1	61 Sgr\r
343.38	74.84	5.0	1.6	\r
296.51	-11.43	5.0	1.2	\r
327.97	67.53	5.0	1.1	26 Cyg\r
310.11	34.08	5.0	0.1	Rho Aql\r
319.91	54.57	5.0	0.1	29 Cyg\r
336.02	64.04	5.0	-0.1	Ome1 Cyg\r
320.36	40.88	5.0	-0.1	28 Vul\r
315.25	27.49	5.0	0.7	Kap Del\r
300.09	-32.55	5.0	1.1	Iot Ind\r
336.68	58.07	5.0	0.2	56 Cyg\r
326.78	43.28	5.0	1.5	32 Vul\r
293.59	-50.62	5.0	1.6	Omi Pav\r
344.51	55.31	5.0	-0.0	68 Cyg\r
346.32	50.52	5.0	0.2	74 Cyg\r
318.61	-16.55	5.0	0.0	The PsA\r
342.72	40.25	5.0	-0.0	14 Peg\r
44.67	69.41	5.0	0.4	16 Cep\r
321.70	-21.07	5.0	1.5	Ups PsA\r
15.97	61.90	5.0	0.3	Lam Cep\r
341.95	20.85	5.0	-0.1	31 Peg\r
339.42	4.11	5.0	1.1	Kap Aqr\r
12.79	50.40	5.0	1.8	\r
21.17	55.59	5.0	1.4	\r
346.80	-4.78	5.0	-0.0	Psi3 Aqr\r
353.03	8.87	5.0	1.2	7 Psc\r
31.97	57.19	5.0	1.7	4 Cas\r
7.91	31.03	5.0	1.4	72 Peg\r
349.67	-11.04	5.0	0.2	Ome1 Aqr\r
19.94	42.95	5.0	1.1	Psi And\r
358.27	4.55	5.0	2.6	19 Psc\r
42.86	59.03	5.0	-0.0	\r
320.10	-55.58	5.0	0.1	Eta Tuc\r
347.72	-27.28	5.0	-0.1	Zet Scl\r
0.20	-8.57	5.1	1.6	\r
356.65	-20.49	5.1	1.8	\r
13.62	13.63	5.1	1.6	47 Psc\r
326.66	-57.50	5.1	0.0	Bet3 Tuc\r
35.13	45.01	5.1	-0.1	\r
28.56	36.70	5.1	1.6	\r
17.91	10.76	5.1	0.5	64 Psc\r
307.29	-65.19	5.1	1.4	Lam Hyi\r
14.06	-14.60	5.1	0.5	37 Cet\r
11.73	-28.63	5.1	0.0	48 Cet\r
4.86	-49.48	5.1	-0.1	Phi Phe\r
33.52	5.46	5.1	0.9	Iot Ari\r
4.70	-52.06	5.1	1.5	Chi Phe\r
19.69	-45.19	5.1	0.1	Phi For\r
51.17	14.44	5.1	-0.0	21 Per\r
358.12	-69.46	5.1	0.3	Mu Hor\r
45.38	-18.40	5.1	0.6	94 Cet\r
53.64	2.13	5.1	1.2	Tau2 Ari\r
65.00	35.22	5.1	0.1	\r
53.09	-7.44	5.1	-0.0	4 Tau\r
69.88	42.16	5.1	1.6	\r
57.35	-8.64	5.1	-0.1	30 Tau\r
62.42	12.72	5.1	0.1	42 Per\r
60.38	4.00	5.1	-0.1	28 Tau\r
44.00	-53.24	5.1	-0.1	\r
81.90	58.04	5.1	0.6	\r
71.80	37.53	5.1	0.5	\r
65.75	-11.98	5.1	0.1	66 Tau\r
49.98	-65.33	5.1	-0.2	Del Cae\r
65.33	-29.85	5.1	1.7	47 Eri\r
70.46	-6.28	5.1	0.1	Sig1 Tau\r
85.74	57.98	5.1	1.3	\r
73.76	-3.64	5.1	0.2	97 Tau\r
81.48	35.93	5.1	-0.1	11 Cam\r
75.02	-27.40	5.1	-0.1	66 Eri\r
75.59	-27.26	5.1	0.4	68 Eri\r
74.52	-49.79	5.1	-0.1	\r
77.03	-47.78	5.1	0.7	\r
80.27	-24.03	5.1	1.0	27 Ori\r
83.21	11.23	5.1	1.4	Phi Aur\r
59.43	-81.45	5.1	1.0	Lam Dor\r
82.98	-28.68	5.1	0.0	The1 Ori\r
83.01	-28.71	5.1	-0.1	The2 Ori\r
340.01	-88.95	5.1	-0.1	Eps Dor\r
90.81	-3.75	5.1	-0.1	64 Ori\r
251.05	-87.57	5.1	-0.1	Nu Dor\r
95.54	-40.17	5.1	1.3	\r
265.30	-81.77	5.1	0.7	Alp Men\r
97.90	-28.01	5.1	-0.2	10 Mon\r
99.24	-24.39	5.1	-0.1	\r
96.77	44.43	5.1	-0.2	42 Cam\r
103.88	-31.87	5.1	1.8	\r
96.89	45.77	5.1	-0.1	43 Cam\r
114.46	-69.00	5.1	0.5	\r
92.87	63.83	5.1	1.6	\r
112.18	-56.43	5.1	-0.2	\r
105.95	-11.61	5.1	1.4	\r
124.14	-73.04	5.1	1.6	\r
126.06	-70.16	5.1	1.2	\r
123.43	-65.96	5.1	1.6	\r
120.68	-58.11	5.1	-0.2	\r
106.86	14.51	5.1	1.1	65 Aur\r
109.15	-1.64	5.1	1.5	56 Gem\r
135.50	-71.06	5.1	1.1	\r
117.02	-25.30	5.1	0.4	25 Mon\r
135.53	-64.60	5.1	0.8	\r
112.70	12.07	5.1	1.6	Pi Gem\r
131.98	-58.10	5.1	-0.1	\r
119.64	-18.84	5.1	-0.1	Zet CMi\r
139.77	-62.57	5.1	-0.2	\r
128.47	-42.86	5.1	1.1	12 Pup\r
120.62	-7.06	5.1	0.0	8 Cnc\r
139.42	-54.17	5.1	-0.2	\r
148.34	-63.82	5.1	-0.1	\r
120.97	7.47	5.1	0.5	Chi Cnc\r
192.13	-76.13	5.1	1.1	\r
126.94	-11.32	5.1	0.9	\r
161.23	-67.61	5.1	0.3	\r
159.35	-60.13	5.1	-0.2	\r
115.21	47.51	5.1	1.5	Sig1 UMa\r
133.21	5.42	5.1	1.0	Xi Cnc\r
119.29	42.83	5.1	0.6	16 UMa\r
164.26	-55.78	5.1	1.7	\r
177.44	-62.11	5.1	-0.1	\r
142.16	-4.66	5.1	1.4	6 Leo\r
173.68	-57.99	5.1	-0.1	\r
152.68	-26.60	5.1	-0.1	Kap Hya\r
247.59	-70.62	5.1	-0.1	Zet Cha\r
132.71	30.69	5.1	0.6	\r
174.24	-53.73	5.1	-0.1	\r
136.63	26.74	5.1	0.5	19 LMi\r
179.67	-53.45	5.1	0.9	\r
159.50	-9.32	5.1	-0.1	Bet Sex\r
170.17	-30.19	5.1	1.6	44 Hya\r
157.72	-1.85	5.1	0.9	48 Leo\r
200.51	-59.65	5.1	1.2	\r
128.43	51.41	5.1	1.2	38 UMa\r
153.49	13.97	5.1	0.0	41 LMi\r
139.39	42.99	5.1	1.4	44 UMa\r
149.98	30.09	5.1	0.2	49 UMa\r
209.08	-58.36	5.1	0.2	\r
179.37	-20.81	5.1	0.4	Lam Crt\r
215.54	-59.10	5.1	-0.1	\r
193.69	-41.44	5.1	-0.0	\r
209.48	-54.58	5.1	1.1	Omi1 Cen\r
188.85	-25.49	5.1	1.6	\r
119.53	64.25	5.1	0.3	\r
177.60	15.23	5.1	0.1	6 Com\r
190.23	-10.37	5.1	1.1	\r
206.32	-33.75	5.1	0.2	\r
183.92	19.81	5.1	1.4	27 Com\r
210.03	-21.58	5.1	1.0	\r
215.67	-28.33	5.1	1.2	\r
222.35	-38.30	5.1	0.1	\r
220.20	-13.10	5.1	1.2	50 Hya\r
233.51	-40.55	5.1	-0.1	\r
253.89	-59.78	5.1	-0.1	Eps Aps\r
213.38	11.01	5.1	1.0	Ups Vir\r
210.54	21.42	5.1	-0.0	\r
211.70	19.02	5.1	0.1	\r
208.11	40.63	5.1	0.5	Eps Boo\r
243.09	-43.56	5.1	0.0	The Cir\r
245.17	-40.98	5.1	-0.1	Del Cir\r
158.20	74.10	5.1	0.5	\r
226.88	19.39	5.1	0.5	5 Ser\r
215.31	55.79	5.1	1.6	Mu CrB\r
218.27	53.95	5.1	-0.1	Zet2 CrB\r
253.98	-46.89	5.1	1.1	Kap TrA\r
236.28	16.66	5.1	0.1	36 Ser\r
244.15	-13.25	5.1	0.1	Xi1 Lup\r
233.49	37.57	5.1	1.0	5 Her\r
241.31	9.23	5.1	0.5	Xi Sco\r
246.24	-8.20	5.1	1.1	\r
250.63	-25.68	5.1	-0.1	The Nor\r
222.75	72.93	5.1	-0.0	17 Dra\r
260.16	-44.30	5.1	-0.1	\r
260.59	-21.52	5.1	0.9	\r
248.43	63.28	5.1	1.3	\r
260.01	-3.55	5.1	0.9	36 Oph\r
260.01	-3.55	5.1	0.8	36 Oph\r
256.78	47.49	5.1	-0.0	70 Her\r
263.14	-20.94	5.1	-0.1	\r
266.16	49.02	5.1	1.2	87 Her\r
272.00	45.65	5.1	1.6	98 Her\r
272.87	43.46	5.1	0.1	101 Her\r
274.51	-15.30	5.1	1.5	\r
277.51	52.17	5.1	0.2	107 Her\r
280.24	62.73	5.1	0.0	Mu Lyr\r
276.04	-22.49	5.1	-0.1	Del2 Tel\r
277.48	4.83	5.1	0.0	\r
278.80	12.19	5.1	0.9	\r
278.88	-15.22	5.1	0.1	Lam CrA\r
288.63	62.39	5.1	0.2	Eps1 Lyr\r
288.62	62.34	5.1	0.2	Eps2 Lyr\r
283.27	7.21	5.1	0.2	\r
279.08	-37.22	5.1	1.4	Ome Pav\r
283.41	2.12	5.1	0.1	Xi1 Sgr\r
289.79	33.37	5.1	-0.1	18 Aql\r
319.40	77.20	5.1	1.0	53 Dra\r
69.35	78.70	5.1	0.3	59 Dra\r
291.42	23.08	5.1	1.1	23 Aql\r
301.26	48.97	5.1	-0.1	Bet2 Cyg\r
293.81	10.93	5.1	1.1	37 Aql\r
294.66	5.15	5.1	0.3	55 Sgr\r
315.06	65.07	5.1	0.4	\r
302.23	30.80	5.1	0.6	Omi Aql\r
313.21	58.09	5.1	1.7	19 Cyg\r
338.94	74.16	5.1	-0.1	23 Cyg\r
289.10	-37.94	5.1	1.5	\r
309.09	39.28	5.1	1.1	Eta Sge\r
310.92	42.65	5.1	-0.2	17 Vul\r
299.29	-24.91	5.1	1.0	Nu Mic\r
294.56	-40.48	5.1	0.5	Phi2 Pav\r
307.66	0.22	5.1	1.7	Ups Cap\r
302.21	-25.15	5.1	0.3	Iot Mic\r
319.36	32.70	5.1	0.5	Gam1 Del\r
327.95	15.34	5.1	1.0	25 Aqr\r
349.55	52.64	5.1	1.6	75 Cyg\r
325.41	4.21	5.1	1.1	46 Cap\r
325.83	-0.68	5.1	0.4	Mu Cap\r
341.22	36.11	5.1	-0.2	16 Peg\r
357.41	51.54	5.1	1.6	\r
19.83	64.30	5.1	0.1	19 Cep\r
288.25	-61.26	5.1	1.5	Eps Oct\r
320.03	-28.66	5.1	0.9	Mu2 Gru\r
329.32	-10.59	5.1	1.1	47 Aqr\r
47.70	67.01	5.1	0.4	31 Cep\r
3.48	45.09	5.1	1.0	13 Lac\r
8.25	44.05	5.1	0.1	2 And\r
332.73	-26.31	5.1	0.3	Pi PsA\r
351.85	12.96	5.1	1.5	57 Peg\r
347.06	-2.84	5.1	1.6	Chi Aqr\r
345.31	-8.33	5.1	0.8	94 Aqr\r
356.50	14.95	5.1	1.3	66 Peg\r
0.35	11.12	5.1	1.7	77 Peg\r
289.21	-65.05	5.1	0.9	Gam1 Oct\r
6.16	18.23	5.1	1.6	Phi Peg\r
332.20	-46.82	5.1	1.1	Pi Phe\r
359.21	-2.96	5.1	-0.1	29 Psc\r
21.63	32.38	5.2	0.4	Rho And\r
352.32	-28.50	5.2	1.0	Iot Scl\r
26.84	37.37	5.2	0.0	\r
356.88	-24.72	5.2	0.1	\r
7.26	-14.73	5.2	0.5	Phi2 Cet\r
41.16	43.14	5.2	0.7	Mu Cas\r
28.79	22.01	5.2	0.2	82 Psc\r
19.32	-4.26	5.2	0.1	89 Psc\r
59.50	53.92	5.2	-0.0	42 Cas\r
54.02	39.00	5.2	0.4	9 Per\r
51.47	33.52	5.2	1.0	64 And\r
47.37	20.08	5.2	1.5	14 Tri\r
67.58	53.30	5.2	0.9	\r
42.65	-3.34	5.2	0.2	38 Ari\r
40.53	-19.63	5.2	0.1	\r
61.19	30.74	5.2	-0.1	29 Per\r
72.31	31.75	5.2	0.1	\r
63.31	-24.98	5.2	0.1	Xi Eri\r
73.71	-11.10	5.2	0.1	6 Ori\r
78.31	-6.91	5.2	1.5	\r
85.44	2.54	5.2	-0.1	125 Tau\r
279.56	-79.98	5.2	1.1	Gam Men\r
84.75	-55.68	5.2	-0.3	Mu Col\r
84.40	-75.50	5.2	1.0	\r
99.43	-35.57	5.2	1.3	\r
102.25	-32.16	5.2	1.5	\r
104.21	1.54	5.2	0.9	Ome Gem\r
200.01	-84.07	5.2	1.4	\r
135.21	-77.65	5.2	-0.0	\r
106.68	18.44	5.2	1.2	66 Aur\r
111.74	16.07	5.2	1.6	\r
132.32	-60.62	5.2	1.1	\r
123.68	-37.52	5.2	1.3	6 Pup\r
123.35	-34.16	5.2	0.6	9 Pup\r
141.38	-63.85	5.2	1.3	\r
169.80	-75.59	5.2	1.7	\r
181.60	-75.32	5.2	0.1	\r
158.43	-66.73	5.2	-0.2	\r
164.85	-66.41	5.2	-0.1	\r
161.26	-63.50	5.2	-0.2	\r
122.96	25.08	5.2	1.0	35 Lyn\r
162.50	-59.94	5.2	0.3	\r
181.12	-68.75	5.2	0.4	\r
115.16	53.66	5.2	1.0	27 UMa\r
209.13	-65.78	5.2	0.2	\r
134.57	43.79	5.2	0.3	37 UMa\r
142.87	34.90	5.2	0.3	\r
189.16	-43.49	5.2	0.0	\r
169.40	-2.38	5.2	1.5	75 Leo\r
214.43	-58.26	5.2	0.5	\r
209.57	-54.63	5.2	0.5	Omi2 Cen\r
212.51	-55.46	5.2	1.1	\r
213.35	-55.76	5.2	-0.0	\r
218.31	-58.10	5.2	0.8	\r
186.10	-16.09	5.2	-0.0	Eta Crt\r
200.72	-37.91	5.2	0.4	\r
237.27	-62.16	5.2	1.3	\r
226.52	-56.42	5.2	0.2	Zet2 Mus\r
174.39	26.20	5.2	0.1	13 Com\r
220.61	-46.06	5.2	-0.1	Mu2 Cru\r
216.64	-40.81	5.2	-0.1	\r
199.74	-3.26	5.2	1.1	49 Vir\r
170.27	51.79	5.2	-0.1	21 CVn\r
218.26	-23.47	5.2	-0.0	\r
207.19	9.60	5.2	1.1	90 Vir\r
216.31	-12.07	5.2	-0.1	47 Hya\r
225.03	0.36	5.2	0.4	Alp1 Lib\r
244.92	-44.36	5.2	0.9	Eta Cir\r
235.65	-22.69	5.2	1.0	\r
237.87	-22.51	5.2	0.6	\r
224.28	32.95	5.2	1.7	Tau1 Ser\r
229.24	20.09	5.2	0.2	10 Ser\r
238.07	-8.55	5.2	1.3	36 Lib\r
233.54	9.77	5.2	-0.1	\r
179.91	75.35	5.2	0.0	\r
248.56	30.65	5.2	1.5	43 Her\r
267.22	-28.43	5.2	0.7	Mu Ara\r
267.13	63.43	5.2	1.2	90 Her\r
269.80	-6.81	5.2	1.8	\r
270.49	45.03	5.2	0.9	95 Her\r
276.48	-16.45	5.2	0.1	\r
279.21	-29.09	5.2	0.9	Kap Tel\r
281.56	-29.57	5.2	0.5	Rho Tel\r
290.30	24.44	5.2	-0.1	21 Aql\r
298.12	47.70	5.2	-0.1	3 Vul\r
295.17	33.55	5.2	0.8	31 Aql\r
297.13	41.25	5.2	1.0	4 Vul\r
303.20	57.30	5.2	-0.1	4 Cyg\r
312.70	64.59	5.2	0.9	\r
297.81	26.47	5.2	0.0	Sig Aql\r
315.30	55.87	5.2	-0.2	25 Cyg\r
315.31	46.99	5.2	0.2	21 Vul\r
313.44	41.98	5.2	1.0	22 Vul\r
320.06	52.57	5.2	0.7	35 Cyg\r
291.79	-46.36	5.2	-0.1	Ups Pav\r
312.43	18.25	5.2	1.1	1 Aqr\r
320.88	29.74	5.2	1.1	17 Del\r
286.99	-56.33	5.2	0.5	Alp Oct\r
301.15	-36.18	5.2	1.2	Mu Ind\r
309.48	-15.07	5.2	1.1	\r
18.55	69.98	5.2	-0.0	6 Cep\r
325.44	21.03	5.2	0.1	Bet Equ\r
322.98	-0.20	5.2	0.7	42 Cap\r
41.51	70.41	5.2	1.1	\r
27.20	62.03	5.2	0.1	30 Cep\r
348.32	15.70	5.2	0.5	Sig Peg\r
352.38	12.78	5.2	0.1	59 Peg\r
332.09	-43.71	5.2	-0.2	Sig Phe\r
350.30	-16.45	5.2	-0.1	108 Aqr\r
`.split(/\r?\n/).filter(e=>e&&!e.startsWith(`#`)).map(e=>{let[t,n,r,i,a]=e.split(`	`);return{lon:Number(t)-23.857092,lat:Number(n),mag:Number(r),bv:Number(i),name:a}}),ls=class{data=new Float32Array(7168);count=0;add(e,t,n,r,i,a=0,o=0,s=1){let c=this.count++*14;if(c+14>this.data.length){let e=new Float32Array(this.data.length*2);e.set(this.data),this.data=e}let l=this.data;l[c++]=e[0],l[c++]=e[1],l[c++]=e[2],l[c++]=o,l[c++]=t[0],l[c++]=t[1],l[c++]=t[2],l[c++]=s,l[c++]=n[0],l[c++]=n[1],l[c++]=n[2],l[c++]=r,l[c++]=i,l[c]=a}get used(){return this.data.subarray(0,this.count*14)}};function us(){let e=new ls,t=[.92,.94,1];for(let n=0;n<240;n++){let[r,i]=[n*1.5,(n+1)*1.5];for(let n of[-8,no])e.add(B(r,n,F),B(i,n,F),t,.8,2,3);e.add(B(r,0,F),B(i,0,F),[1,.8,.45],.3,1.5,3)}for(let n=0;n<360;n++)if(n%30==0)e.add(B(n,-9.6,F),B(n,no,F),t,1,2.6,3);else{let r=n%10==0?1.5:n%5==0?1.1:.6;e.add(B(n,-8,F),B(n,-8+r,F),t,.6,1.5,3)}let n=new Map(cs.map(e=>[e.name,e]));for(let[t,r,i]of lt){let[a,o]=[n.get(t),n.get(r)];if(!a||!o)continue;let s=os[i%4].map(e=>.3+.7*e),[c,l]=[B(a.lon,a.lat,ro),B(o.lon,o.lat,ro)];e.add(c,l,s,.16,9,3),e.add(c,l,s,.95,2.2,3)}return e}function ds(e,t,n){let r=e.createProgram(),i=[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]].map(([t,n])=>{let i=e.createShader(t);return e.shaderSource(i,n),e.compileShader(i),e.attachShader(r,i),i});return e.linkProgram(r),{program:r,shaders:i}}function ec(e,{program:t,shaders:n}){if(!e.getProgramParameter(t,e.LINK_STATUS)&&!e.isContextLost())throw Error([e.getProgramInfoLog(t),...n.map(t=>e.getShaderInfoLog(t))].filter(Boolean).join(`
`));for(let t of n)e.deleteShader(t);let r={};for(let n=0;n<(e.getProgramParameter(t,e.ACTIVE_UNIFORMS)??0);n++){let i=e.getActiveUniform(t,n).name;r[i]=e.getUniformLocation(t,i)}return{program:t,at:r}}function tc(e){let t=e.createTexture();return e.bindTexture(e.TEXTURE_2D,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),t}function nc(e){let t=document.createElement(`canvas`),[n,r]=[t.width,t.height]=[1536,768],i=t.getContext(`2d`);i.fillRect(0,0,n,r),i.fillStyle=`#fff`,i.filter=`blur(1px)`,i.beginPath();for(let t of e.split(/\r?\n/))t&&!t.startsWith(`#`)&&(t.split(` `).forEach((e,t)=>{let[a,o]=e.split(`,`).map(Number);i[t?`lineTo`:`moveTo`]((a+180)/360*n,(90-o)/180*r)}),i.closePath());return i.fill(`evenodd`),t}function rc(e,t,n){let r=new Float32Array(t.flatMap(e=>[...B(e.lon,e.lat,n),e.mag,...function(e){let t=Math.min(1,Math.max(0,(e+.2)/1.8));return t<.4?[.68+.8*t,.79+.52*t,1]:[1,1-(t-.4)*.42,1-(t-.4)*.95]}(e.bv)])),i=e.createVertexArray();return e.bindVertexArray(i),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,r,e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,4,e.FLOAT,!1,28,0),e.enableVertexAttribArray(1),e.vertexAttribPointer(1,3,e.FLOAT,!1,28,16),{vao:i,count:t.length}}function ic(e){let t=e.createVertexArray(),n=e.createBuffer();e.bindVertexArray(t),e.bindBuffer(e.ARRAY_BUFFER,n);for(let[t,n,r]of[[0,4,0],[1,4,16],[2,4,32],[3,2,48]])e.enableVertexAttribArray(t),e.vertexAttribPointer(t,n,e.FLOAT,!1,56,r),e.vertexAttribDivisor(t,1);return{vao:t,buffer:n,count:0,key:``}}function ac(e,t,n,r){if(t.key===n)return;let i=new ls;r(i),t.key=n,t.count=i.count,e.bindBuffer(e.ARRAY_BUFFER,t.buffer),e.bufferData(e.ARRAY_BUFFER,i.used,e.DYNAMIC_DRAW)}function oc(e,t){let n=tc(e);return e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,or,1,0,e.RGBA,e.UNSIGNED_BYTE,lr(t)),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),n}function sc(e){let t=[];for(let e=0;e<12;e++)for(let n=0;n<12;n++){let r=(n,r)=>t.push(...B((e+n)*30,-8+r*2*no,F),n,r,e,...os[e%4]),[i,a]=[n/12,(n+1)/12];for(let[e,t]of[[i,0],[a,0],[i,1],[i,1],[a,0],[a,1]])r(e,t)}let n=e.createVertexArray();e.bindVertexArray(n),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array(t),e.STATIC_DRAW);for(let t=0;t<3;t++)e.enableVertexAttribArray(t),e.vertexAttribPointer(t,3,e.FLOAT,!1,36,t*12);return{vao:n,count:t.length/9}}function cc(e){let t=e.getContext(`webgl2`,{antialias:!1,alpha:!1,powerPreference:`high-performance`});if(!t)return null;let[n,r,i,a]=[ds(t,ni,ri),ds(t,ii,ai),ds(t,oi,si),ds(t,li,ci)].map(e=>ec(t,e)),o=new Set(lt.flatMap(([e,t])=>[e,t])),s=ic(t),c=us();t.bufferData(t.ARRAY_BUFFER,c.used,t.STATIC_DRAW);let[l,u]=[tc(t),t.createVertexArray()],d=new Map,f={gl:t,star:n,line:r,pane:i,plain:a,balls:[],skins:new na(t,d,l,u),sky:null,milky:null,land:l,none:u,rings:{7:oc(t,`Saturn`),8:oc(t,`Uranus`)},far:rc(t,cs.filter(e=>!o.has(e.name)),1),figures:rc(t,cs.filter(e=>o.has(e.name)),ro),panes:sc(t),still:{vao:s.vao,count:c.count},orbits:ic(t),ways:ic(t),loops:ic(t),moving:ic(t),later:[]};t.bindTexture(t.TEXTURE_2D,f.land),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,1,1,0,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));let p=t.getExtension(`KHR_parallel_shader_compile`),m=(e,n,r)=>{let i=null;return()=>i?p&&!t.isContextLost()&&!t.getProgramParameter(i.program,p.COMPLETION_STATUS_KHR)?!1:(r(ec(t,i)),!0):(i=ds(t,e,n),!1)};for(let[e,{ink:t}]of Object.entries(ir)){let n=null,r=null;d.set(Number(e),()=>(r??=m(dr,t,e=>n=e),n||r(),n))}let h=null;return f.later=[()=>{if(h===null&&(h=``,la(()=>import(`./land-Btz6Qdp-.js`).then(e=>h=e.default,()=>h=null),[],import.meta.url)),!h)return!1;t.bindTexture(t.TEXTURE_2D,f.land),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,t.RGBA,t.UNSIGNED_BYTE,nc(h)),t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR_MIPMAP_LINEAR);for(let e of[4,11])f.skins.first(e);return!0},...[`Sun`,`Earth`,`Jupiter`,`Saturn`,`Moon`,`Venus`,`Mars`,`Uranus`,`Mercury`,`Rahu`,`Ketu`].map(e=>{let{kind:t}=P[e];return ir[t]&&t!==4&&f.skins.first(t),m(li,ui(t),e=>f.balls[t]=e)}),m(dr,ti,e=>f.sky=e),m(dr,ei,e=>f.milky=lc(t,e,f.none))],f}function lc(e,{program:t,at:n},r){let i=tc(e);e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,1024,512,0,e.RGBA,e.UNSIGNED_BYTE,null);let a=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,a),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0),e.viewport(0,0,1024,512),e.disable(e.DEPTH_TEST),e.disable(e.BLEND),e.useProgram(t),e.bindVertexArray(r);let[o,s]=[w(192.859,27.128,0),w(266.405,-28.936,0)];return e.uniform3fv(n.pole,B(o.lon,o.lat,1)),e.uniform3fv(n.middle,B(s.lon,s.lat,1)),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.deleteFramebuffer(a),e.deleteProgram(t),i}var uc=class{canvas;pick;#e;#t=null;#n=null;#r=NaN;#i=``;#a=new Map;#o=new Map(c.map(e=>[e,new rn(e)]));#s=[];#c=new ls;#l=[];#u=[];#d=!1;#f=new r((e,t)=>this.#ae(e,t));#p;#m=0;#h=0;#g=1;#_=new n(0,6);#v=new n(90,5);#y=new n(Math.log(49),5);#b=new n(36,5);#x=new n(1,10);#S=new n(1,5);#C=new n(1,5);#w=[0,0,0];#T=[new n(0,5),new n(0,5),new n(0,5)];#E=NaN;#D=new n(0,5);#O=new Map;#k=new Map;#A=new n(0,5);#j=null;#M=new Map;#N=new Map;#P=null;#F=new Float32Array(16);works;constructor(e,t){this.canvas=e,this.pick=t,this.#e=cc(e),this.works=!!this.#e,this.#p=new ResizeObserver(()=>{this.#I(),this.#d&&(this.#ae(0,performance.now()),this.#f.wake())}),this.#p.observe(e),e.addEventListener(`pointerdown`,this.#J),e.addEventListener(`pointermove`,this.#Y),e.addEventListener(`pointerup`,this.#X),e.addEventListener(`pointercancel`,()=>this.#j=null),e.addEventListener(`wheel`,this.#Z,{passive:!1}),e.addEventListener(`webglcontextlost`,this.#H),e.addEventListener(`webglcontextrestored`,this.#U)}#I(){this.#m=this.canvas.clientWidth,this.#h=this.canvas.clientHeight;let{ratio:e}=rs[this.#L];this.#g=e<1?e:Math.min(devicePixelRatio||1,e),this.canvas.width=Math.max(1,Math.round(this.#m*this.#g)),this.canvas.height=Math.max(1,Math.round(this.#h*this.#g))}#L=as();#R={sum:0,count:0};#z(e){if(this.#e.later.length||this.#e.skins.busy||e<=0||e>250)return;let t=this.#R;if(t.sum+=e,++t.count<45)return;let n=t.sum/t.count;if(this.#R={sum:0,count:0},!(n<27||this.#L===rs.length-1)){this.#L+=n>60?Math.min(2,rs.length-1-this.#L):1;try{localStorage.setItem(is,String(this.#L))}catch{}this.#I()}}#B=0;#V=0;#H=e=>{e.preventDefault(),this.#e=null};#U=()=>{this.#e=cc(this.canvas),this.#f.wake()};rest(){this.#d=!1,this.#f.stop(),this.#t=this.#j=null,this.#l=[],this.#u=[],this.#P=null,this.#O.clear(),this.#k.clear(),this.#_.set(0,!0),this.#y.set(Math.log(49),!0),this.#b.set(36,!0),this.#x.set(1,!0),this.#D.set(0,!0),this.#w=[0,0,0],this.#se=`Sun`,this.#B=this.#V=0,this.#R={sum:0,count:0}}labels(e,t,n){this.#P=n,this.#l=[...e].map(([e,t])=>({body:e,node:t,dy:0,w:0,h:0})),this.#u=t,this.#f.wake()}show(e){let t=this.#t;this.#t=e,t||(this.#v.set(90,!0),this.#A.set(le(e.ms),!0),this.#S.set(e.view===`earth`?0:1,!0),this.#C.set(e.view===`earth`||e.view===`home`?0:1,!0)),(!t||t.view!==e.view||e.selected&&t.selected!==e.selected&&(e.view===`near`||e.view===`earth`))&&this.#W(e),this.#d=this.#ce=!0,this.#f.wake()}#W(e){this.#te();let{view:t}=e;e.selected&&this.#M.has(e.selected)&&(this.#se=e.selected);let n=this.#se,r=e=>{this.#_.to=i(this.#_.x,Math.atan2(e[0],e[2])/I)},a=this.#K(t);if(this.#T.forEach((e,t)=>{e.x=this.#w[t]-a[t],e.to=0}),this.#S.set(t===`earth`?0:1),this.#C.set(t===`earth`||t===`home`?0:1),this.#E=NaN,this.#x.set(1),this.#b.set(t===`earth`?62:36),t===`top`)this.#v.set(90),this.#_.to=i(this.#_.x,0);else if(t===`side`)this.#v.set(27),this.#_.to=i(this.#_.x,-18);else if(t===`home`)this.#v.set(32),this.#_.to=i(this.#_.x,-18);else if(t===`earth`){let{lon:e,lat:t}=this.#q(n),i=B(e,t,1);r(R(i,-1)),this.#v.set(-Math.asin(i[1])/I-3)}else{this.#v.set(17);let{at:e,earth:t}=this.#G(n);if(n===`Sun`)r(R(t,-1));else if(c.includes(n)){let[n,i]=[z(R(e,-1)),z(L(t,e))];r(z([n[0]+i[0]*.4,0,n[2]+i[2]*.4])),this.#_.to+=46}else{r(z(L(t,e)));let n=lo(z(L(t,e)),z(R(e,-1)))[1];this.#_.to+=n>0?42:-42}}}#G(e){let[t,n]=[this.#S.x,this.#C.x];this.#S.x=this.#C.x=1,this.#te();let r={at:this.#M.get(e),earth:this.#M.get(`Earth`)};return this.#S.x=t,this.#C.x=n,this.#te(),r}#K(e){return e===`near`?this.#M.get(this.#se):e===`earth`||e===`home`?this.#M.get(`Earth`):[0,0,0]}#q(e){let t=e===`Ketu`||e===`Lagna`?0:this.#n[e]?.lat??0;return{lon:this.#O.get(e).x,lat:t}}#J=e=>{e.button||(this.canvas.setPointerCapture(e.pointerId),this.#j={x:e.clientX,y:e.clientY,far:0})};#Y=e=>{let t=this.#j;if(!t){this.canvas.style.cursor=this.#Q(e)?`pointer`:``;return}let[n,r]=[e.clientX-t.x,e.clientY-t.y];if(t.x=e.clientX,t.y=e.clientY,t.far+=Math.abs(n)+Math.abs(r),t.far<4)return;let i=this.#t?.view===`earth`,a=i?this.#b.x*this.#x.x/Math.max(1,this.#h):.3,o=i?-1:1;this.#_.to-=n*a*o,this.#v.to=Math.min(90,Math.max(i?-88:-60,this.#v.to+r*a*o)),this.#ce=!0,this.#f.wake()};#X=e=>{let t=this.#j;if(this.#j=null,!t||t.far>=4)return;let n=this.#Q(e);this.pick(n&&n!==this.#t?.selected?n:null)};#Z=e=>{e.ctrlKey||(e.preventDefault(),this.zoom(Math.exp(Math.sign(e.deltaY)*Math.min(100,Math.abs(e.deltaY))*.0014)))};zoom(e){let t=this.#t?.view;this.#x.to=Math.min(t===`earth`?1.4:2,Math.max(t===`home`?.06:.3,this.#x.to*e)),this.#f.wake()}turn(e,t){this.#_.to+=e,this.#v.to=Math.min(90,Math.max(this.#t?.view===`earth`?-88:-60,this.#v.to+t)),this.#f.wake()}#Q(e){let t=null,n=1/0;for(let r of to){let i=this.#ie(this.#M.get(r));if(!i)continue;let a=Math.max(12,this.#oe(r)/i[2]*this.#ne);Math.hypot(i[0]-e.offsetX,i[1]-e.offsetY)<a&&i[2]<n&&([t,n]=[r,i[2]])}return t}#$(e,t,r,a){let o=this.#O.get(e);return o||this.#O.set(e,o={x:t,to:t,off:new n(0,14)}),r&&(o.off.x=i(t,o.x)-t),o.off.step(a)&&(this.#ee=!0),o.to=t,o.x=t+o.off.x}#ee=!1;#te(e=0){let t=this.#t,n=Math.abs(t.ms-this.#r)>1728e6||this.#i!==String(t.real)+t.chart;if(this.#i=String(t.real)+t.chart,this.#r!==t.ms){this.#n=ie(t.ms);for(let e of[`Earth`,...c])this.#a.set(e,ae(e,t.ms));this.#s=ce(t.ms,72),this.#r=t.ms}this.#ee=!1;let r=this.#n,i=this.#S.x,a=this.#C.x,o=t=>{let r=this.#a.get(t);return ts(t,r,this.#$(`o ${t}`,r.lon,n,e))},s=R(o(`Earth`),a);this.#M.set(`Earth`,s);for(let l of to){let u=t.spots.find(e=>e.body===l)?.longitude??0,d=l===`Ketu`?null:r[l],f=this.#$(l,t.real&&d?d.lon:u,n,e),p=d?.lat??0,m=d?io(d.au):ao;this.#N.set(l,m);let h=B(f,p,m);this.#M.set(l,l===`Sun`?R(h,1-a):c.includes(l)?uo(h,o(l),a):es(s,R(h,1+((l===`Ketu`?eo:da)/m-1)*i)))}return this.#ee}get#ne(){return this.#h/2/Math.tan(this.#re*I/2)}get#re(){return this.#b.x*(this.#b.x>45?this.#x.x:1)}#ie(e){if(!e)return null;let t=this.#F,n=t[3]*e[0]+t[7]*e[1]+t[11]*e[2]+t[15];if(n<.05)return null;let r=(t[0]*e[0]+t[4]*e[1]+t[8]*e[2]+t[12])/n,i=(t[1]*e[0]+t[5]*e[1]+t[9]*e[2]+t[13])/n;return[(r+1)/2*this.#m,(1-i)/2*this.#h,n]}#ae(e,r){let[a,o]=[this.#t,this.#e];if(!a||!o||!this.#d||!this.#m)return!1;if(e&&this.#V){let e=o.later.slice(0,2).findIndex(e=>e());e>=0&&o.later.splice(e,1),o.skins.work(),this.canvas.dataset.left=String(o.later.length+o.skins.left)}if(e&&this.#z(r-this.#B),this.#B=r,e&&r-this.#V<25&&(rs[this.#L].half||!this.#ce))return!0;e&&=Math.min(.05,(r-this.#V)/1e3),this.#V=r;let s=!1,l=t=>(t.step(e)&&(s=!0),t.x),u=l(this.#S);l(this.#C),this.#te(e)&&(s=!0);let{view:d}=a,f=this.#m/this.#h,p=this.#se,m=this.#K(d),h=this.#w=m.map((e,t)=>e+l(this.#T[t]));if(d===`near`&&p!==`Sun`){let e=this.#O.get(`o ${c.includes(p)?p:`Earth`}`).x,t=Number.isNaN(this.#E)?0:i(0,e-this.#E);this.#E=e,this.#_.x+=t,this.#_.to+=t}let g=Math.max(1,1.3/f);this.#y.set(Math.log(d===`near`?P[p].r*(p===`Saturn`?9:p===`Uranus`?7.5:6)*Math.max(1,1/f):d===`earth`?.02:(d===`top`?57:38)*g)),this.#D.set(d===`earth`?0:.1);let _=l(this.#x);l(this.#b);let v=Math.exp(l(this.#y))*(this.#b.x>45?1:_),y=l(this.#_)*I,b=l(this.#v)*I,x=[Math.cos(y),0,-Math.sin(y)],S=[Math.sin(y)*Math.cos(b),Math.sin(b),Math.cos(y)*Math.cos(b)],ee=lo(S,x),te=[h[0]+S[0]*v,h[1]+S[1]*v,h[2]+S[2]*v],[ne,re]=[.04,200],C=1/Math.tan(this.#re*I/2),ie=l(this.#D),ae=[(re+ne)/(ne-re),2*re*ne/(ne-re)],oe=e=>[e[0],e[1],e[2],-co(e,te)],[se,ce,w]=[oe(x),oe(ee),oe(S)];for(let e=0;e<4;e++)this.#F[e*4]=C/f*se[e],this.#F[e*4+1]=C*ce[e]-ie*w[e],this.#F[e*4+2]=ae[0]*w[e]+(e===3?ae[1]:0),this.#F[e*4+3]=-w[e];let ue=le(a.ms),T=i(this.#A.x,ue);(Math.abs(T-this.#A.x)<25||!e||r-this.#ue>250)&&(this.#A.to=T),a.ms!==this.#le&&(this.#le=a.ms,this.#ue=r),r-this.#ue<=250&&(s=!0),l(this.#A);for(let e of to){let t=this.#k.get(e);t||this.#k.set(e,t=new n(1,10)),t.set(!a.selected||a.selected===`Lagna`?.75:a.selected===e?1:.16),l(t)}let E=t()?0:r/1e3%3600;return this.#pe=S,this.#me(o,{right:x,up:ee,back:S,eye:te,depth:ae,cot:C,aspect:f,lift:ie,shown:u,time:E,far:v}),this.#Se(u,d,e),this.#ce=s||!!this.#j,this.#d&&(s||o.later.length>0||o.skins.busy||!t())}#oe(e){let{eye:t}=P[e],n=P[e].r*(e===`Sun`?.4+.6*this.#C.x:1);if(e===`Earth`)return n;let r=this.#N.get(e)*Math.sin(t*I);return r+(n-r)*this.#S.x}#se=`Sun`;#ce=!0;#le=NaN;#ue=0;#de(e,t){let n=g(this.#t.ms),r,i;if(e===`Earth`){let[e,t]=[w(0,90,n),w(this.#A.x,0,n)];r=B(e.lon,e.lat,1),i=B(t.lon,t.lat,1)}else{let n=w(...P[e].pole,0);r=B(n.lon,n.lat,1);let a=e===`Moon`?L(this.#M.get(`Earth`),this.#M.get(`Moon`)):B(0,0,1);i=z(L(a,R(r,co(a,r))));let o=t*P[e].spin,s=lo(r,i);i=[0,1,2].map(e=>i[e]*Math.cos(o)+s[e]*Math.sin(o))}return[...i,...lo(r,i),...r]}#fe=0;#pe=[0,1,0];#me(e,n){let{gl:r}=e,i=this.#t,[a,o]=[this.canvas.width,this.canvas.height];r.viewport(0,0,a,o),r.clearColor(0,0,0,1),r.depthMask(!0),r.clear(r.COLOR_BUFFER_BIT|r.DEPTH_BUFFER_BIT),r.enable(r.BLEND),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA),r.disable(r.DEPTH_TEST),r.activeTexture(r.TEXTURE0);let s;e.sky&&e.milky&&(s=e.sky.at,r.useProgram(e.sky.program),r.bindVertexArray(e.none),r.bindTexture(r.TEXTURE_2D,e.milky),r.uniform1i(s.picture,0),r.uniform3fv(s.right,n.right),r.uniform3fv(s.up,n.up),r.uniform3fv(s.back,n.back),r.uniform3f(s.lens,n.aspect/n.cot,1/n.cot,n.lift),this.#fe=Math.min(1,this.#fe+.03),r.uniform1f(s.shown,(.75-.2*n.shown)*(t()?1:this.#fe)),r.drawArrays(r.TRIANGLES,0,3)),s=e.star.at,r.useProgram(e.star.program),r.uniformMatrix4fv(s.camera,!1,this.#F),r.uniform3fv(s.eye,n.eye),r.uniform3fv(s.back,n.back),r.uniform1f(s.ratio,this.#g),r.uniform1f(s.shown,n.shown);for(let[t,n]of[[e.far,1],[e.figures,0]])r.uniform1f(s.far,n),r.bindVertexArray(t.vao),r.drawArrays(r.POINTS,0,t.count);r.enable(r.DEPTH_TEST),r.depthFunc(r.LEQUAL),r.bindVertexArray(e.none);let c=this.#M.get(`Sun`),l=this.#M.get(`Earth`),u=to.map(e=>{let t=this.#M.get(e);return[e,t,Math.hypot(...L(t,n.eye))]});n.shown>.01&&u.push([`Earth`,l,Math.hypot(...L(l,n.eye))]);let[d,f]=[Math.hypot(1,1/n.cot),Math.hypot(1,n.aspect/n.cot)];for(let[t,i,a]of u.sort((e,t)=>t[2]-e[2])){let u=P[t],p=this.#oe(t),m=Math.max(1.02,Math.min(u.reach,a/p*.8)),h=L(i,n.eye),g=-co(h,n.back),_=p*m*1.15;if(g<-_||Math.abs(co(h,n.right))>g*n.aspect/n.cot+_*f||Math.abs(co(h,n.up)-n.lift*g/n.cot)>g/n.cot+_*d)continue;let v=p/Math.max(g,p)*n.cot*o*.5,y=e.skins.of(u.kind),b=u.kind===4?e.skins.of(11):null;v>90&&e.skins.want(u.kind,v,rs[this.#L].skin);let x=(!ir[u.kind]||y)&&(u.kind!==4||b)?e.balls[u.kind]:void 0,S=x??e.plain;s=S.at,r.useProgram(S.program),x?[[`skin`,r.TEXTURE_CUBE_MAP,y?.skin],[`relief`,r.TEXTURE_CUBE_MAP,y?.relief],[`clouds`,r.TEXTURE_CUBE_MAP,b?.skin],[`rings`,r.TEXTURE_2D,e.rings[u.kind]]].forEach(([e,t,n],i)=>{s[e]&&(r.activeTexture(r.TEXTURE1+i),r.bindTexture(t,n??null),r.uniform1i(s[e],1+i))}):(r.uniform1i(s.kind,u.kind),r.uniform3fv(s.ink,u.ink)),r.uniformMatrix4fv(s.camera,!1,this.#F),r.uniform3fv(s.eye,n.eye),r.uniform3fv(s.right,n.right),r.uniform3fv(s.back,n.back),r.uniform2fv(s.depth,n.depth),r.uniform1f(s.time,n.time),r.uniform3fv(s.centre,i),r.uniform1f(s.radius,p),r.uniform1f(s.fill,.05+.3*ns(70,25,v)),r.uniform1f(s.reach,m),r.uniform1f(s.dim,t===`Earth`?n.shown:1),r.uniform3fv(s.light,z(t===`Sun`?n.back:t===`Moon`?L(c,l):L(c,i))),r.uniformMatrix3fv(s.pose,!1,this.#de(t,n.time));for(let e of x&&(u.reach>1.05||t===`Ketu`)?[0,1]:[0])r.depthMask(!e),r.uniform1i(s.soft,e),r.drawArrays(r.TRIANGLE_STRIP,0,4)}r.activeTexture(r.TEXTURE0),this.#ge(e);let p=this.#c;if(p.count=0,n.shown>.01){let e=Math.min(1,14/n.far),t=null;for(let n of this.#s){let r=es(l,B(n.lon,n.lat,da));t&&p.add(t,r,P.Moon.ink,i.selected&&i.selected!==`Moon`?.15:.2+.3*e,1.3,4),t=r}}for(let e of to){let t=this.#M.get(e),r=this.#k.get(e).x,a=this.#he.get(e)??P[e].ink,o=P[e].ink,{lon:s,lat:c}=this.#q(e),u=B(s,c,F);if(n.shown>.01){let o=z(L(t,l)),s=z(L(u,t)),c=i.selected===e,[d,f]=[L(t,R(o,this.#oe(e)*1.04)),es(l,R(o,P.Earth.r*1.05))];c&&p.add(d,f,a,.2*r*n.shown,9,1),p.add(d,f,a,(c?.95:.42)*r*n.shown,c?2:1.3,1),p.add(es(t,R(s,this.#oe(e)*1.04)),u,a,(c?.75:.34)*r*n.shown,1.3,2)}p.add(B(s,c-.9,F),B(s,c+.9,F),o,Math.min(1,1.3*r),5),Math.abs(c)>1&&p.add(u,B(s,0,F),o,.5*r,1)}if(i.lagna!==null){let e=[1,.27,.23],[t,r]=[R(B(i.lagna,0,1),F),l],a=z(L(t,r));p.add(t,es(r,R(a,P.Earth.r)),e,.9*n.shown,2,1),p.add(B(i.lagna,-8,F),B(i.lagna,no,F),e,1,3)}r.depthMask(!1),s=e.pane.at,r.useProgram(e.pane.program),r.uniformMatrix4fv(s.camera,!1,this.#F),r.uniform3fv(s.back,n.back),r.uniform1f(s.shown,n.shown),r.uniform1f(s.chosen,this.#xe),r.bindVertexArray(e.panes.vao),r.drawArrays(r.TRIANGLES,0,e.panes.count),s=e.line.at,r.useProgram(e.line.program),r.uniformMatrix4fv(s.camera,!1,this.#F),r.uniform3fv(s.eye,n.eye),r.uniform3fv(s.back,n.back),r.uniform2f(s.size,a,o),r.uniform1f(s.ratio,this.#g),r.uniform1f(s.shown,n.shown),r.uniform1f(s.time,n.time);let m=this.#C.x,h=n.shown*(1-m);h>.01&&this.#be(e);for(let[t,i]of[[e.still,n.shown],[e.orbits,m],[e.ways,m],[e.loops,h]])t.count&&(t!==e.loops||h>.01)&&(r.uniform1f(s.shown,i),r.bindVertexArray(t.vao),r.drawArraysInstanced(r.TRIANGLE_STRIP,0,4,t.count));r.uniform1f(s.shown,n.shown),r.bindVertexArray(e.moving.vao),r.bindBuffer(r.ARRAY_BUFFER,e.moving.buffer),r.bufferData(r.ARRAY_BUFFER,p.used,r.DYNAMIC_DRAW),r.drawArraysInstanced(r.TRIANGLE_STRIP,0,4,p.count)}#he=new Map;#ge({gl:e,orbits:t,ways:n}){let r=this.#t;ac(e,t,String(Math.round(r.ms/31536e7)),e=>{for(let t of[`Earth`,...c]){let n=se(t,r.ms,240).map(e=>ts(t,e));for(let r=1;r<n.length;r++)e.add(n[r-1],n[r],t===`Earth`?P.Earth.ink:ut.usual.ink,t===`Earth`?.5:.2,t===`Earth`?1.8:1.2,4)}}),ac(e,n,this.#_e,e=>{for(let t of c){let n=this.#o.get(t),i=r.selected===t,a=r.selected&&!i?.32:1,o=n.about(r.ms,oo[t]),s=Math.round(o[0].t/n.step)%720,c=o.map(e=>ts(t,e.sun));this.#he.set(t,ut[this.#ve(t,o[Math.round((o.length-1)/2)])].ink);for(let n=1;n<o.length;n++){let{ink:l}=ut[this.#ve(t,o[n])],u=Math.abs(o[n].t-r.ms)/(oo[t]*864e5),d=(1-.75*u*u)*a*(o[n].t<r.ms?.55:.95),[f,p]=[(s+n-1)/40,(s+n)/40];i&&e.add(c[n-1],c[n],l,d*.2,9,4),e.add(c[n-1],c[n],l,d,i?3:2.5,5,f,p)}if(!i)continue;let l=n.about(r.ms,so[t]),u=Math.round(l[0].t/n.step)%720;for(let n=1;n<l.length;n++){let[i,a]=[l[n-1].sky,l[n].sky],{ink:o}=ut[this.#ve(t,l[n])],s=Math.abs(l[n].t-r.ms)/(so[t]*864e5),c=1-.8*s*s,[d,f]=[B(this.#ye(t,l[n-1]),i.lat,F*.992),B(this.#ye(t,l[n]),a.lat,F*.992)];e.add(d,f,o,c*.2,9),e.add(d,f,o,c,2.8,1,(u+n-1)/40,(u+n)/40)}}})}get#_e(){let e=this.#t;return`${c.map(t=>Math.floor(e.ms/this.#o.get(t).step)).join(` `)} ${e.selected} ${e.real?`real`:`${e.almanac.version} ${Math.round(e.ms/864e5)}`}`}#ve(e,t){let n=this.#t;return n.real?t.pace:n.almanac.at(e,t.t)?.pace??`usual`}#ye(e,t){let n=this.#t;return n.real?t.sky.lon:n.almanac.at(e,t.t)?.lon??t.sky.lon}#be({gl:e,loops:t}){let n=this.#t;ac(e,t,this.#_e,e=>{let t=se(`Earth`,n.ms,240).map(e=>B(e.lon+180,-e.lat,io(e.au)));for(let r=1;r<t.length;r++)e.add(t[r-1],t[r],P.Sun.ink,n.selected&&n.selected!==`Sun`?.25:.55,1.6,4);for(let t of c){let r=this.#o.get(t),i=n.selected===t,a=r.about(n.ms,so[t]),o=Math.round(a[0].t/r.step)%720,s=a.map(e=>B(this.#ye(t,e),e.sky.lat,io(e.sky.au)));for(let r=1;r<a.length;r++){let c=Math.abs(a[r].t-n.ms)/(so[t]*864e5),l=Math.max(0,1-c*c)*(n.selected&&!i?.25:.9);e.add(s[r-1],s[r],ut[this.#ve(t,a[r])].ink,l,i?3:2,5,(o+r-1)/40,(o+r)/40)}}})}get#xe(){let e=this.#t,t=e.selected===`Lagna`?e.lagna:e.selected&&this.#O.get(e.selected)?.to;return t==null?-1:Math.floor((t%360+360)%360/30)}#Se(e,n,r){let i=this.#t,a=this.#xe;this.#u.forEach((t,n)=>{let r=ns(.1,-.25,co(B(n*30+15,0,1),this.#pe)),i=B(n*30+15,-11.2*(1-e)+r*e*10.8,F),o=B(n*30+15,0,F*1.075),s=ns(55,80,this.#v.x)*e,c=this.#ie([0,1,2].map(e=>i[e]+(o[e]-i[e])*s));t.style.visibility=c?``:`hidden`,t.classList.toggle(`on`,n===a),c&&(t.style.transform=`translate(${c[0].toFixed(1)}px, ${c[1].toFixed(1)}px) translate(-50%, -50%)`)});let o=[];for(let e of this.#l){let t=e.body===`Lagna`?i.lagna===null?void 0:B(i.lagna,9,F):this.#M.get(e.body),r=this.#ie(t),a=r&&r[0]>-40&&r[0]<this.#m+40&&r[1]>-60&&r[1]<this.#h+60;if(e.node.style.visibility=a?``:`hidden`,!r||!a)continue;e.w&&n===`near`||(e.w=e.node.offsetWidth,e.h=e.node.offsetHeight);let s=e.body===`Lagna`?0:this.#oe(e.body)/r[2]*this.#ne;o.push({m:e,x:r[0],y:r[1]-Math.min(s,this.#h*.36)-e.h/2-3,z:r[2],r:s,dy:0})}let s=this.#P;if(s){let t=this.#ie(this.#M.get(`Earth`));s.style.visibility=t&&e>.5?``:`hidden`,t&&(s.style.transform=`translate(${t[0].toFixed(1)}px, ${(t[1]+P.Earth.r/t[2]*this.#ne+9).toFixed(1)}px) translate(-50%, -50%)`)}o.sort((e,t)=>e.y-t.y||e.x-t.x);for(let e=0;e<6;e++)for(let e=0;e<o.length;e++)for(let t=e+1;t<o.length;t++){let[n,r]=[o[e],o[t]],i=(n.m.h+r.m.h)/2-(r.y+r.dy-n.y-n.dy);i<=0||Math.abs(n.x-r.x)>(n.m.w+r.m.w)/2||(n.dy-=i/2,r.dy+=i/2)}for(let e of o)e.m.dy+=(e.dy-e.m.dy)*(r&&!t()?1-Math.exp(-r*12):1),e.m.node.style.transform=`translate(${e.x.toFixed(1)}px, ${(e.y+e.m.dy).toFixed(1)}px) translate(-50%, -50%)`,e.m.node.style.zIndex=String(1e3-Math.round(e.z*10))}},V=21600,H=10800,dc=5400,el=1800,U=86400,tl=292207,nl=Math.floor,rl=e=>e,W=(e,t)=>{let n=(e%t+t)%t;return n>=t?0:n},il=(e,t)=>e===rl?t:Math.floor(t+.5);function al(e,t=0){let n=Math.floor(e/1e3)+24120,r=Math.floor(n/U),i=n-r*U+t*U,a=Math.floor(i/U);return{h:r+2440588-1954167+a,s:i-a*U}}var ol=(e,t)=>800*(t.h-1)-373+e(t.s*800/U);function sl(e,t){let n=W(t,tl);if(e===rl)return n*V/tl-3;let r=Math.floor(n/24350);n-=r*24350;let i=Math.floor(n/811);return r*el+i*60+Math.floor((n-i*811)/14)-3}function cl(e,t){let n=ol(e,t);return(Math.floor(n/tl)-610)*V+sl(e,n)-23}function ll(e){let t=W(e,V);return t<dc?[t,dc-t,-1,1]:t<H?[H-t,t-dc,-1,-1]:t<16200?[t-H,16200-t,1,-1]:[V-t,t-H-dc,1,1]}var ul=[0,35,67,94,116,129,134],dl=[0,77,148,209,256,286,296];function eu(e,t,n,r){let[i,,a]=ll(t-n),o=Math.floor(i/900);return W(t+a*(o<6?r[o]+e((i-o*900)*(r[o+1]-r[o])/900):r[6]),V)}function tu(e,t){let n=t<el?t*8:t<2*el?14400+(t-el)*6:25200+(t-2*el)*2;return n+e(n/60)}function nu(e,t,n,r,i,a=!1){return(o,s)=>{let c=cl(o,s),l=W(c,V),u=W(e(o,c),V),[d,f]=a?[l,u]:[u,l],[p,m,h,g]=ll(d-t),_=n+g*o(il(o,tu(o,m)/60)/2),v=d+h*o(tu(o,p)*60/_);[p,m,h,g]=ll(v-f);let y=tu(o,p),b=i?o(_*r/i):r;return _=o(il(o,y/60)/3)+b+g*il(o,tu(o,m)/60),W(v+h*o(y*60/_),V)}}var ru={Sun:(e,t)=>eu(e,sl(e,ol(e,t)),4800,ul),Moon:function(e,t){let n=t.h-1,r=W(n*703+650+e(t.s*703/U),20760),i=Math.floor(r/692),a=r-i*692;return eu(e,i*720+a+e(a/25)-40+sl(e,ol(e,t)),e((W(n-621,3232)*U+t.s)*V/(3232*U))+2,dl)},Mars:nu((e,t)=>e(t/2)+e(t*16/505)+5420,7620,2700,4,15),Mercury:nu((e,t)=>t*4+e(t*7/46)+10642,13200,6e3,1260,0,!0),Jupiter:nu((e,t)=>e(t/12)+e(t/1032)+14297,10320,5520,3,7),Venus:nu((e,t)=>e(t*10/6)-e(t*10/243)+10944,4800,19200,660,0,!0),Saturn:nu((e,t)=>e(t/30)+e(t*6/1e4)+11944,14820,3780,7,6),Rahu:(e,t)=>{let n=cl(e,t);return W(15150-e(n/20)-e(n/265),V)},Ketu:(e,t)=>W(-e((W(t.h-345,679)*U+t.s)*V/(679*U)),V),Uranus:nu((e,t)=>e(t/84)+e(t/7224)+16277,7440,38640,21,49)},iu=e=>o.map(t=>ru[t](nl,al(e))/60),au={Mercury:0,Venus:15,Mars:36,Jupiter:23,Saturn:20,Uranus:0};function ou(e,t){let n=n=>ru[e](rl,al(t,n)),r=e=>W(n(e)-n(-e)+H,V)-H;if(r(.5)<0)return`back`;let i=dt[e],a=au[e]+.5,o=r(a)/60/(2*a);return i?o<i[0]?`slow`:o>=i[1]?`fast`:`usual`:`usual`}var su=new Map,cu={version:0,at(e,t){let n=Math.round(t/864e5),r=`${e} ${n}`,i=su.get(r);return i||(su.size>2e4&&su.clear(),su.set(r,i={lon:ru[e](nl,al(n*864e5))/60,pace:ou(e,n*864e5)})),i}},lu={r:320,h:66},uu=([e,t])=>`x="${e}" y="${t}"`;function du(e,t,n,r){let i=o.map((e,n)=>s(e,t[n])),a=`<circle class="face" cx="500" cy="500" r="480"/><path class="lines" d="${ct(lu,500)}"/><circle class="lines" cx="500" cy="500" r="${lu.r}"/>`;a+=`<circle class="thin" cx="500" cy="500" r="440"/><circle class="thin" cx="500" cy="500" r="454"/><path class="thin" d="${tt(12,lu.r,440)}${tt(72,440,454)}"/>`,n.forEach((e,t)=>{a+=`<text class="sign" ${uu(E(et(t+1),380))}>${e}</text>`}),a+=`<g id="bodies">`;for(let e=1;e<=12;e++){let t=nt(i,e);at(lu,e,t.length,62).forEach((e,n)=>{a+=`<text class="body" data-body="${t[n]}" ${uu([500+e.x,500-e.y])}>${r[t[n]]}</text>`})}for(let e of i){let[t,n]=E(75+e.longitude,440);a+=`<circle cx="${t}" cy="${n}" r="6" fill="#fff"/>`}return e.innerHTML=a+`</g>`,new Map([...e.querySelectorAll(`.body`)].map(e=>[e.dataset.body,e]))}var G=e=>document.getElementById(e),ed=[`เมษ`,`พฤษภ`,`เมถุน`,`กรกฎ`,`สิงห์`,`กันย์`,`ตุลย์`,`พิจิก`,`ธนู`,`มังกร`,`กุมภ์`,`มีน`],td={Sun:`อาทิตย์`,Moon:`จันทร์`,Mars:`อังคาร`,Mercury:`พุธ`,Jupiter:`พฤหัสบดี`,Venus:`ศุกร์`,Saturn:`เสาร์`,Rahu:`ราหู`,Ketu:`เกตุ`,Uranus:`มฤตยู`},nd={Sun:`๑`,Moon:`๒`,Mars:`๓`,Mercury:`๔`,Jupiter:`๕`,Venus:`๖`,Saturn:`๗`,Rahu:`๘`,Ketu:`๙`,Uranus:`๐`},rd={Sun:`#ffc75c`,Moon:`#dbe0f0`,Mars:`#ff7547`,Mercury:`#ccb89e`,Jupiter:`#fac78f`,Venus:`#ffe6a8`,Saturn:`#f2d18c`,Rahu:`#ada3d6`,Ketu:`#94b3cc`,Uranus:`#94e6f0`},id=864e5,ad=252e5,od=e=>{let t=new Date(e+ad);return`${t.getUTCDate()} ${a[t.getUTCMonth()]} ${t.getUTCFullYear()+543}`},sd=e=>new Date(e+ad).toISOString().slice(11,16),cd=e=>{let t=Math.floor((e%360+360)%360*60+1e-6);return`${ed[Math.floor(t/1800)]} ${Math.floor(t%1800/60)}°${String(t%60).padStart(2,`0`)}′`};function ld(e,t){let n=iu(e);if(!t)return n;let r=ie(e);return o.map((e,t)=>ue(e)?r[e].lon:n[t])}var ud={hero:{view:`near`,look:`Saturn`,zoom:.86,shift:0,rise:17,turn:1.1},orbits:{view:`side`,zoom:1.12,shift:0,rise:20,turn:.8},point:{view:`home`,zoom:1.12,shift:0,rise:22},birth:{view:`home`,zoom:1.32,shift:0,lift:18,rise:24,tilt:-4},why:{view:`earth`,look:`Jupiter`,shift:.5,rise:0,turn:.35,tilt:-13},end:{view:`near`,look:`Moon`,zoom:1.25,shift:0,rise:18,turn:.9}},K=G(`stage`),dd=G(`sky`),q=`hero`,J=null,ef=!1,Y=Date.UTC(1992,6,25,1,20),tf=Date.now(),nf=!t(),rf=!0,af=new Map;for(let e of o){let t=document.createElement(`button`);t.type=`button`,t.tabIndex=-1,t.innerHTML=`<b>${nd[e]}</b><span>${td[e]}</span>`,t.addEventListener(`click`,()=>df(e)),G(`marks`).append(t),af.set(e,t)}var of=ed.map((e,t)=>{let n=document.createElement(`span`);return n.textContent=e,n.style.color=ss(t),G(`signs`).append(n),n}),X=new uc(G(`canvas`),()=>{});X.works||K.classList.add(`none`);var sf=()=>X.labels(af,of,null);sf();var cf=e=>e===`birth`?Y:e===`orbits`?tf:Date.now();function Z(e=null){if(!rf)return;let t=cf(q),n=q===`birth`&&!ef,r=iu(t),i={ms:t,real:!n,almanac:cu,lagna:null,view:ud[q].view,chart:q===`birth`?String(Y):`now`,selected:e??J,spots:o.map((e,t)=>s(e,r[t]))};X.show(i)}var lf=0;function uf(e){lf=performance.now(),q=e,J=null;let t=ud[e];document.body.dataset.now=e,dd.style.setProperty(`--shift`,String(t.shift)),dd.style.setProperty(`--lift`,String(t.lift??0)),dd.style.setProperty(`--rise`,String(t.rise)),e===`orbits`&&(tf=Date.now()),Z(t.look),t.zoom&&X.zoom(t.zoom),t.tilt&&X.turn(0,t.tilt),op(),t.look&&Z()}function df(e){J=J===e?null:e,op(),Z()}var ep=new Map;for(let e of o.filter(e=>e!==`Ketu`)){let t=document.createElement(`li`);t.innerHTML=`<button type="button" aria-pressed="false"><b>${nd[e]}</b><span>${td[e]}</span><span></span></button>`;let n=t.firstElementChild;n.addEventListener(`click`,()=>df(e)),G(`list`).append(t),ep.set(e,{button:n,place:n.lastElementChild})}function tp(){let e=Date.now(),t=ld(e,!0);ep.forEach(({place:e},n)=>e.textContent=cd(t[o.indexOf(n)])),G(`now-place`).textContent=`ราศี${cd(t[o.indexOf(`Saturn`)])}`,G(`now-time`).textContent=`${od(e)} เวลา ${sd(e)} น. ตามเวลาไทย`}var np=G(`beams`),rp=new Map(o.map(e=>{let[t,n]=[``,`light`].map(t=>{let n=document.createElementNS(`http://www.w3.org/2000/svg`,`path`);return n.setAttribute(`class`,t),n.style.stroke=rd[e],n.style.animationDelay=`${-o.indexOf(e)*.37}s`,np.append(n),n});return[e,{line:t,light:n}]})),ip=new Map;function ap(){let e=ld(Y,ef);ip=du(G(`wheel`),e,ed,nd);for(let[t,n]of ip)n.style.fill=rd[t],n.setAttribute(`tabindex`,`0`),n.setAttribute(`role`,`button`),n.setAttribute(`aria-label`,`${td[t]} ${cd(e[o.indexOf(t)])}`),n.addEventListener(`click`,()=>df(t)),n.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),df(t))});G(`chart-title`).textContent=`${od(Y)} เวลา ${sd(Y)} น.`,G(`source-note`).textContent=ef?`ตำแหน่งที่ดาวอยู่จริงตามดาราศาสตร์ วัดบนจักรราศีแบบลาหิรี ส่วนเกตุไทยมีเฉพาะในสุริยยาตร์`:`ตำแหน่งตามคัมภีร์ที่โหรไทยใช้ และเป็นแบบที่โปรแกรมใช้ผูกดวง ลัคนาต้องใช้ที่เกิดด้วย โปรแกรมคำนวณให้`,op()}function op(){af.forEach((e,t)=>e.classList.toggle(`on`,t===J)),ep.forEach(({button:e},t)=>e.setAttribute(`aria-pressed`,String(t===J))),ip.forEach((e,t)=>e.classList.toggle(`on`,t===J)),G(`wheel`).querySelector(`#bodies`)?.classList.toggle(`picked`,!!J),np.classList.toggle(`picked`,!!J),rp.forEach(({line:e,light:t},n)=>{e.classList.toggle(`on`,n===J),t.classList.toggle(`on`,n===J)}),G(`chart-pick`).textContent=J&&q===`birth`?`${td[J]} ${cd(ld(Y,ef)[o.indexOf(J)])}`:`กดเลขดาวเพื่อดูที่มา`}function sp(){np.classList.toggle(`far`,G(`chart`).getBoundingClientRect().top>innerHeight*.8);for(let[e,{line:t,light:n}]of rp){let r=af.get(e),i=ip.get(e);if(!i||r.style.visibility===`hidden`){t.setAttribute(`d`,``),n.setAttribute(`d`,``);continue}let a=r.getBoundingClientRect(),o=i.getBoundingClientRect(),[s,c,l,u]=[a.x+a.width/2,a.bottom+4,o.x+o.width/2,o.y+o.height/2],d=`M${s.toFixed(1)} ${c.toFixed(1)}Q${((s+l)/2).toFixed(1)} ${(Math.min(c,u)-30).toFixed(1)} ${l.toFixed(1)} ${u.toFixed(1)}`;t.setAttribute(`d`,d),n.setAttribute(`d`,d)}}var Q=G(`day`),cp=G(`month`),lp=G(`year`),up=G(`time`);for(let e=1;e<=31;e++)Q.add(new Option(String(e),String(e)));a.forEach((e,t)=>cp.add(new Option(e,String(t))));{let e=new Date(Y+ad);Q.value=String(e.getUTCDate()),cp.value=String(e.getUTCMonth()),lp.value=String(e.getUTCFullYear()+543),up.value=sd(Y)}G(`form`).addEventListener(`submit`,e=>{e.preventDefault();let t=new Date(Date.now()+ad).getUTCFullYear()+543,n=Number(lp.value.replace(/[๐-๙]/g,e=>String(e.charCodeAt(0)-3664))),[r,i]=up.value.split(`:`).map(Number),o=Date.UTC(n-543,Number(cp.value),Number(Q.value),r,i)-ad,s=``,c=null;!Number.isInteger(n)||n<2464||n>t?[s,c]=[`ใส่ปี พ.ศ. ระหว่าง 2464 ถึง ${t}`,lp]:up.value?new Date(o+ad).getUTCDate()!==Number(Q.value)&&([s,c]=[`${a[Number(cp.value)]} ${n} ไม่มีวันที่ ${Q.value}`,Q]):[s,c]=[`ใส่เวลาเกิด ถ้าไม่รู้ให้ใส่ 12:00`,up];for(let e of[Q,lp,up])e.setAttribute(`aria-invalid`,String(e===c));G(`error`).textContent=s,c?c.focus():(Y=o,J=null,ap(),Z(),matchMedia(`(max-width: 900px)`).matches&&G(`chart`).scrollIntoView({block:`end`}))}),G(`source`).addEventListener(`change`,e=>{ef=e.target.value===`real`,ap(),Z()});var dp=G(`run`),em=()=>dp.textContent=nf?`หยุดเวลา`:`ให้เวลาเดิน`;dp.addEventListener(`click`,()=>{nf=!nf,em()}),em();var tm=performance.now(),nm=0;function rm(e){requestAnimationFrame(rm);let n=Math.min(.05,(e-tm)/1e3);if(tm=e,e-nm>5e3&&(nm=e,tp(),q!==`orbits`&&q!==`birth`&&Z()),!rf)return;q===`orbits`&&(nf&&(tf+=n*9*id,Z()),G(`run-time`).textContent=od(tf));let{turn:r,view:i}=ud[q];r&&!t()&&!$&&X.turn(r*n*(i===`near`?Math.cos((e-lf)/9e3):1),0),q===`birth`&&sp()}var $=null;K.addEventListener(`pointerdown`,e=>{e.button||e.target.closest(`button`)||($={x:e.clientX,y:e.clientY},K.setPointerCapture(e.pointerId),K.classList.add(`held`))}),K.addEventListener(`pointermove`,e=>{if(!$)return;let t=q===`why`?-.08:.25;X.turn(($.x-e.clientX)*t,(e.clientY-$.y)*t),$={x:e.clientX,y:e.clientY}});var im=()=>{$=null,K.classList.remove(`held`)};K.addEventListener(`pointerup`,im),K.addEventListener(`pointercancel`,im),ap(),tp();var am=new IntersectionObserver(e=>{for(let t of e)t.isIntersecting&&uf(t.target.dataset.scene)},{rootMargin:`-50% 0px -50% 0px`});document.querySelectorAll(`[data-scene]`).forEach(e=>am.observe(e)),new IntersectionObserver(([e])=>{let t=e.intersectionRatio>0&&e.boundingClientRect.top<=0&&e.boundingClientRect.bottom>=innerHeight;t!==!rf&&(rf=!t,t?X.rest():(sf(),uf(q)))},{threshold:Array.from({length:101},(e,t)=>t/100)}).observe(G(`solid`)),requestAnimationFrame(rm);