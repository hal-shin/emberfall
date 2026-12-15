// Work on the complete moving image, including particles. Framebuffer textures
// have their origin at bottom left, just like gl_FragCoord.
precision highp float;
uniform sampler2D uScene, uNoise;
uniform vec2 uSize;
uniform float uTime, uBrightness;
uniform int uStyle;
uniform bool uGenerated;
out vec4 fragColor;

float luma(vec3 c) { return dot(c, vec3(.26,.62,.12)); }
float ink(vec2 p) { return texture(uNoise,(p+.5)/256.).r; }
vec3 sampleAt(vec2 uv) { return texture(uScene,uv).rgb; }
vec3 crossBlur(vec2 uv, vec2 d) {
  return .25*(sampleAt(uv+d)+sampleAt(uv-d)+sampleAt(uv+vec2(d.x,-d.y))+sampleAt(uv+vec2(-d.x,d.y)));
}
float paperFiber(vec2 p) {
  return (ink(p)-.5)*.079+(ink(p*vec2(.81,.43))-.5)*.074+(ink(p*.17)-.5)*.044;
}

// Lay short, curved ridges of pigment tangent to the moving silhouette.
// Indigo shadows hold together as the brightest strokes turn golden.
vec3 impasto(vec3 c,vec2 uv,vec2 px,vec2 p) {
  vec2 direction=vec2(luma(sampleAt(uv+vec2(0.,px.y)*4.))-luma(sampleAt(uv-vec2(0.,px.y)*4.)),
      luma(sampleAt(uv-vec2(px.x,0.)*4.))-luma(sampleAt(uv+vec2(px.x,0.)*4.)));
  float a=ink(p*.0043)*7.7+.51*sin(p.y*.041+p.x*.021);
  vec2 axis=normalize(direction+vec2(cos(a),sin(a))*.208);
  vec2 normal=vec2(-axis.y,axis.x);
  vec2 brush=p/6.3;
  float nearest=1e3;
  vec2 center=brush;
  float depth=0., ridges=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
    vec2 slot=floor(brush)+vec2(i,j);
    vec3 grain=texture(uNoise,(slot+.5)/256.).rgb;
    vec2 anchor=slot+.15+.7*grain.rg;
    vec2 delta=brush-anchor;
    float along=dot(delta,axis);
    float across=dot(delta,normal)+along*along*.119;
    float k=along*along*.29+across*across*2.42-grain.b*.31;
    if (k<nearest) {
      nearest=k;
      center=anchor;
      depth=grain.b;
      ridges=sin(across*39.+grain.g*6.2);
    }
  }
  vec3 stroke=mix(c,sampleAt(center*6.3*px),.65);
  float v=pow(max(0.,luma(stroke)),.75);
  float mark=.71*(depth-.5)-.55*nearest;
  vec3 cobalt=mix(vec3(.024,.047,.183),vec3(.056,.304,.671),smoothstep(.02,.41,v));
  vec3 paint=mix(cobalt,vec3(.171,.762,.84),smoothstep(.21,.53,v));
  paint=mix(paint,vec3(1.,.643,.124),smoothstep(.437,.671,v));
  paint=mix(paint,vec3(1.,.949,.648),smoothstep(.645,.947,v));
  return paint*(1.+.59*mark+.063*ridges)+.089*mark+.061*stroke;
}

vec3 printSilver(vec3 c, vec2 uv, vec2 px) {
  // Warm highlights and sky blue expose the emulsion differently. Scatter
  // light from bright windows into nearby shadows before applying contrast.
  float exposure = dot(c,vec3(.36,.51,.13));
  float light = .59*luma(crossBlur(uv,px*2.3))+.41*luma(crossBlur(uv,px*6.55));
  float v = (exposure + .18*light*light);
  v = mix(v,smoothstep(.046,.92,v),.56);
  vec2 q = uv-.5;
  v *= 1.058-.61*dot(q,q);
  float frame = floor(16.*uTime);
  vec2 offset = floor(fract(vec2(.361341,.692531)*frame)*256.);
  float grain = ink(gl_FragCoord.xy+offset)-.5;
  v = .012+.98*v+grain*(.026+.053*sqrt(max(0.,v*(1.-v))));
  return vec3(v);
}

vec3 electric(vec3 c,vec2 uv,vec2 px) {
  vec3 nearLight = crossBlur(uv,px*1.95);
  vec3 light = .58*nearLight+.42*crossBlur(uv,px*5.8);
  if(uGenerated) {
    // Map the nebula and the jelly's contractile ribs to pink and cyan tubes.
    float edge = length(c-nearLight);
    float shine = .864*smoothstep(.06,.65,max(c.r,c.g))+.41*edge;
    float band = smoothstep(-.38,.39, (c.r-c.g)*1.2+.31*sin(12.*c.b-.6));
    vec3 tube = mix(vec3(.035,.898,1.),vec3(1.,.057,.56),band);
    c = vec3(.02,.006,.103)+vec3(.28,.015,.46)*c.b+tube*shine+vec3(.67)*smoothstep(.53,.98,luma(c));
  }
  return c+.28*light*light*(1.-c)+.035*vec3(.46,.01,1.)*length(light);
}

// A small set of ink blocks, hand-cut edges and faint horizontal woodgrain.
vec3 woodcut(vec3 c,vec2 pos) {
  float fiber = paperFiber(pos);
  float l = pow(max(.0,luma(c)),.72)+.019*(ink(pos*vec2(.023,.62))-.5);
  float bands=clamp(l*7.95,0.,7.98);
  float contour=1.-smoothstep(.0,.27,fract(bands));
  vec3 ramp[8]=vec3[8](vec3(.035,.09,.152),vec3(.078,.17,.259),vec3(.103,.283,.379),
    vec3(.20,.435,.515),vec3(.37,.617,.64),vec3(.636,.768,.706),
    vec3(.933,.841,.613),vec3(1.,.938,.782));
  vec3 col=ramp[int(bands)];
  if(c.r>c.g+.079) col=mix(col,vec3(.913,.321,.148),smoothstep(.08,.38,c.r-c.g));
  col*=1.-.34*contour;
  return col+.80*fiber+.036*(ink(pos*vec2(.018,.48))-.5);
}

vec3 wash(vec3 c,vec2 uv,vec2 px,vec2 pos) {
  float fiber=paperFiber(pos);
  vec2 flow=texture(uNoise,pos*.049/256.).rg-.5;
  vec3 bleed=crossBlur(uv+flow*px*5.,px*3.44);
  float rim=clamp(length(c-bleed)*1.42,0.,1.);
  vec3 pigment=mix(c,bleed,.36);
  vec3 paper=vec3(1.,.948,.851);
  float wet=ink(pos*.016)+.5*ink(pos*.031+27.);
  vec3 base=mix(vec3(.08,.163,.382),vec3(.926,.946,.837),smoothstep(.002,.86,luma(pigment)*1.49));
  base+=.87*(pigment-luma(pigment));
  vec3 col=mix(base,paper,.107+.19*wet);
  return col*(1.-rim*.21)+fiber+.07*(ink(pos*.15)-.5);
}

// Contour layers have a light-catching upper cut and cast a little shadow
// onto the next sheet. All planes follow the current bell or nebula shape.
float plane(vec3 c) {
  return floor(min(8.99,sqrt(max(luma(c),0.))*9.3));
}
vec3 cutout(vec3 c,vec2 uv,vec2 px,vec2 pos) {
  float z=plane(c);
  float stepUp=plane(sampleAt(uv+vec2(-1.,1.)*px*1.3));
  float occluder=plane(sampleAt(uv+vec2(-2.15,4.6)*px));
  float shadow=clamp(occluder-z,0.,1.);
  float lip=clamp(z-stepUp,0.,1.);
  vec3 ramp[9]=vec3[9](vec3(.033,.048,.109),vec3(.055,.105,.219),vec3(.085,.214,.368),
    vec3(.055,.336,.443),vec3(.085,.502,.552),vec3(.39,.711,.688),
    vec3(1.,.488,.311),vec3(1.,.736,.392),vec3(1.,.897,.689));
  vec3 col=ramp[int(z)];
  return col*(.99-.29*shadow)+.144*lip+paperFiber(pos)*.44;
}

// Flowing pieces of hand-cut glass. Leading follows warped cell edges and
// the brightest silhouettes, so light stays inside the individual pieces.
vec3 leaded(vec3 c,vec2 uv,vec2 pos) {
  vec2 p=pos/63.;
  p+=.28*sin(vec2(p.y*.95,p.x*.61)+.7*sin(p*1.2));
  vec2 base=floor(p);
  vec2 nearest=vec2(9.);
  float tone=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
    vec2 slot=vec2(i,j);
    vec3 r=texture(uNoise,(base+slot+.5)/256.).rgb;
    vec2 d=slot+.5+.87*(r.xy-.5)-fract(p);
    float k=dot(d,d);
    if(k<nearest.x) {
      nearest=vec2(k,nearest.x);
      tone=r.z;
    } else nearest.y=min(nearest.y,k);
  }
  float margin=sqrt(nearest.y)-sqrt(nearest.x);
  float seam=smoothstep(.015,.052,margin);
  float glint=(1.-smoothstep(.0,.045,abs(margin-.07)))*.179;
  float marble=.56*ink(pos*.05+vec2(0.,.067*uTime))+.44*ink(pos*.14);
  float l=pow(max(luma(c),.0),.69);
  vec3 tint = mix(vec3(.116,.395,1.),vec3(.683,.107,1.),smoothstep(.31,.81,tone));
  tint=mix(tint,vec3(.053,.914,.88),smoothstep(.59,.96,tone));
  vec3 col=mix(tint*(.29+l),vec3(1.,.577,.093),smoothstep(.53,.84,l));
  col += smoothstep(.65,.99,l)*vec3(.56,.55,.63);
  col *= .6+.88*marble;
  return mix(vec3(.012,.012,.038),col+glint,seam);
}

void main() {
  vec2 uv=gl_FragCoord.xy/uSize;
  vec2 px=vec2(max(1.,min(uSize.x,uSize.y)/940.))/uSize;
  vec2 pos=uv/px;
  vec3 c=sampleAt(uv);
  if (uStyle==STYLE_OIL) c=impasto(c,uv,px,pos);
  else if (uStyle==STYLE_NOIR) c=printSilver(c,uv,px);
  else if (uStyle==STYLE_NEON) c=electric(c,uv,px);
  else if (uStyle==STYLE_WOOD) c=woodcut(c,pos);
  else if (uStyle==STYLE_WASH) c=wash(c,uv,px,pos);
  else if (uStyle==STYLE_PAPER) c=cutout(c,uv,px,pos);
  else if (uStyle==STYLE_GLASS) c=leaded(c,uv,pos);
  fragColor=vec4(clamp(c,0.,1.)*uBrightness,1.);
}
