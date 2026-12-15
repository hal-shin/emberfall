precision highp float;
precision highp int;

in vec2 vScreen;
out vec4 fragColor;
uniform sampler2D uImage;
uniform sampler2D uNoise;
uniform sampler2D uMask;
uniform vec4 uFrame;    // Crop of the world in normalized top-left coordinates
uniform vec4 uWeather;  // wind, intensity, movement, fine detail
uniform vec4 uEvent;    // train, direction, meteor, lightning
uniform vec4 uStreak;   // new sky position, slope and direction per meteor
uniform vec4 uPulse;    // last point of contact, age, fire intensity
uniform float uTime, uDrift, uFlow, uPower, uSeed, uFlicker, uBrightness, uMotion;
uniform int uStyle;
uniform bool uTall;
uniform vec2 uSize;

const float PI = 3.14159265;
const vec3 LUMA = vec3(.2126, .7152, .0722);
float sat(float x) { return clamp(x,0.,1.); }
float sq(float x) {return x*x;}
float gauss(vec2 p) {return exp(-dot(p,p));}
float range(float a, float b, float w, float x){
  return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
vec2 rot(vec2 p, float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c)*p;
}
vec4 rand4(vec2 p) {
  return texture(uNoise,(p+.5)/256.);
}
float value(vec2 p) {
  vec2 f=fract(p);
  return rand4(floor(p)+f*f*(3.-2.*f)).r;
}
float noise3(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  // Reduce the slice index before multiplying. After several hours,
  // large float coordinates would otherwise lose sub-texel detail.
  vec2 uv=mod(i.xy+vec2(49.,139.)*mod(i.z,256.),256.)+f.xy+uSeed;
  vec2 n=rand4(uv).rg;
  return mix(n.r,n.g,f.z);
}
float fbm(vec2 p){
  mat2 r=mat2(1.68,-1.23,1.23,1.68);
  float h=value(p)*.55;
  p=r*p+14.23; h+=value(p)*.265;
  p=r*p+32.89; h+=value(p)*.126;
  p=r*p+92.56; h+=value(p)*.059;
  return h;
}
float turbulence(vec3 p){
  float h=noise3(p)*.56;
  p*=2.07; h+=noise3(p)*.27;
  p*=2.11; h+=noise3(p)*.12;
  p*=2.19; return h+noise3(p)*.05;
}
// Sampling inside a fragment branch has no reliable implicit derivatives.
// All paintings share the same linear projection onto the screen.
vec3 pic(vec2 p) {
  // The pixel illustration has deliberate hard ramps and single-cell highlights.
  // Never average it against a smaller mip level when sampling a pixel cell.
  if(uStyle==STYLE_PIXEL) return textureLod(uImage,p,0.).rgb;
  return textureGrad(uImage,p,vec2(uFrame.x/uSize.x,0.),vec2(0.,-uFrame.y/uSize.y)).rgb;
}
vec3 region(vec2 p){return texture(uMask,p).rgb;}
float speck(vec2 p, float scale, float chance, float age){
  vec2 k=p*scale;
  vec4 r=rand4(floor(k));
  vec2 q=fract(k)-.15-r.yz*.7;
  float twinkle=.22+.78*sq(sin(6.28*r.y+age*(.4+r.z)));
  return step(1.-chance,r.x)*twinkle*.002/(.002+dot(q,q))*(1.-smoothstep(.08,.16,length(q)));
}
float waves(vec2 p, float t) {
  float a=noise3(vec3(p*vec2(45.,285.)+vec2(.37,-1.24)*t,t*.33));
  float b=noise3(vec3(p*vec2(125.,740.)+vec2(-.61,1.71)*t,t*.64));
  return a*.65+b*.35-.5;
}
vec3 water(vec2 uv, vec3 color, float amount, float size, float time) {
  if(amount<.002) return color;
  float amp = (.45+.66*uWeather.x+.4*uWeather.z)*size;
  float w=waves(uv,time);
  float h=waves(uv*.56+vec2(4.,9.),time*.67);
  vec2 offset=vec2(h*.006,(w+.44*h)*.019)*amp;
  float ripple=0.;
  if (uPulse.z<3.2 && uPulse.w<.5) {
    float t=uPulse.z;
    vec2 pos=(uv-uPulse.xy)*vec2(uTall?.563:1.778,3.2);
    float r=length(pos);
    float d=r-(.14*t-.012*t*t);
    float intensity = exp(-sq(d/(.024+.017*t)))*smoothstep(0.,.13,t)*sq(1.-t/3.2);
    ripple=sin(254.*d)*intensity;
    offset+=ripple*pos*vec2(.0021,.010)/max(.021,r);
  }
  if (uStyle==STYLE_GLASS) offset*=.23;
  if (uStyle==STYLE_WOOD || uStyle==STYLE_PAPER) offset*=.59;
  vec3 current=pic(uv+offset);
  current+=vec3(.36,.42,.45)*ripple;
  current*=1.+amp*(w*.32+.09*h);
  current+=vec3(.33,.5,.59)*smoothstep(.28,.49,w)*.37*amp;
  if(uStyle==STYLE_GLASS) current+=current*smoothstep(.056,.46,w)*.33*amp;
  return mix(color,current,amount);
}
float meteor(vec2 p) {
  if (uEvent.z<0.) return 0.;
  vec2 d=(p-uStreak.xy)*vec2((uTall?.563:1.78)*uStreak.w,1.);
  vec2 q=rot(d,uStreak.z)+vec2(.35*uEvent.z,0.);
  float s=smoothstep(0.,.13,uEvent.z)*(1.-smoothstep(.3,1.,uEvent.z));
  float width=max(.0014,uFrame.y/uSize.y*1.25);
  float shaft=(1.-smoothstep(.0,width,abs(q.y)))*range(.0,.12,.001,q.x)*exp(-q.x*28.);
  return s*(shaft+gauss(q*165.)*.33);
}
// Chunky tangential daubs in the painted light, weather and reflections.
vec2 brush(vec2 p, float size) {
  vec2 h = p*vec2(315.,174.)/size;
  vec4 r=rand4(floor(h+value(h*.22)*.81));
  float a = value(p*24.)*5.;
  vec2 d = rot(h,a);
  return p+(r.zw-.5)*vec2(.003,.006)*size + .00065*sin(d.y*6.);
}
vec3 pixelGrade(vec3 color){
  // Five-bit channels, without a screen-wide checkerboard in the shadows.
  return floor(clamp(color,0.,1.)*31.+.5)/31.;
}

// A short midnight-to-lilac palette for the two worlds built without an
// illustration. The discrete light levels follow the objects as they move.
vec3 pixelGlow(vec3 color) {
  float v=dot(color,vec3(.27,.54,.19));
  vec3 ramp[10]=vec3[10](vec3(.025,.016,.085),vec3(.068,.051,.192),
    vec3(.142,.105,.302),vec3(.221,.169,.448),vec3(.35,.24,.612),
    vec3(.413,.405,.825),vec3(.53,.71,1.),vec3(.917,.68,.922),
    vec3(1.,.85,.69),vec3(1.,.977,.934));
  vec3 tint=ramp[int(clamp(10.*sqrt(max(0.,v)),0.,9.))];
  float cool=smoothstep(.037,.33,color.g-color.r);
  if(v>.13 && v<.65) tint=mix(tint,vec3(.288,.862,.984),cool*.74);
  return tint;
}
