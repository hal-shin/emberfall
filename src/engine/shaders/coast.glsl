float gull(vec2 z,float a,float k){
  float y=z.y-.39*sqrt(abs(z.x))*(.3+cos(a))+.4*sq(z.x);
  return (1.-smoothstep(.024,.15,abs(y)))*(1.-smoothstep(.42,1.,abs(z.x)))*k;
}
vec3 renderWorld(vec2 uv) {
  vec2 p=uStyle==STYLE_OIL ? brush(uv,.62) : uv;
  float t=uDrift;
  vec3 color=pic(uv);
  vec3 m=region(uv);
  float strength=uPower/.65;
  if(m.r>.01){
    float depth=sat((uv.y-.467)*2.94);
    float w=waves(p,t);
    float tide=noise3(vec3(p*vec2(30.,125.)+vec2(.62,-.65)*t,t*.39));
    float glint=smoothstep(.11,.34,w+.39*(tide-.5));
    float reflection=exp(-sq((p.x-.551)/(.04+.069*depth)));
    float flow=m.r*strength*(.2+.96*sqrt(depth));
    color=water(p,color,m.r,flow*1.56,t*.91);
    color+=vec3(.94,.68,.324)*glint*flow*(reflection*1.25+.23);
    color+=vec3(.095,.098,.119)*m.r*(tide-.5)*strength;
  }
  if(m.b>.01){
    float glow=fbm(p*vec2(5.,16.)+vec2(-t*.019,t*.004));
    color+=m.b*vec3(.135,.11,.09)*(glow-.48);
  }
  // Independent flights drift across the coastal thermals.
  for(int i=0; i<5; i++){
    float fi=float(i);
    float k=t*(.0078+.00046*fi)+uSeed*.28-.033*fi;
    vec4 r=rand4(vec2(floor(k),fi));
    vec2 center=vec2(fract(k)*1.53-.28,.22+r.x*.158+sin(k*17.+fi)*.029);
    float span=.007+.006*r.y;
    vec2 d=(p-center)*vec2(1.0,.65)/span;
    float flap=sin(t*.68+fi)>.42?sin(5.7*t+fi)+1.44:1.04;
    float bird=gull(d,flap,.78);
    color=mix(color,vec3(.222,.127,.157),bird*sat(strength*2.));
  }
  color+=gauss((uv-vec2(.553,.392))*vec2(9.,5.))*vec3(.18,.125,.035)*(.68+.43*uWeather.y);
  return color;
}
