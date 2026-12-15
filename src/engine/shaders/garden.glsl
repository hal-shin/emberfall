vec3 renderWorld(vec2 uv) {
  float t=uDrift;
  vec3 zones=region(uv);
  float rain=uPower/.65;
  vec2 pos = uStyle==STYLE_OIL ? brush(uv,.78) : uv;
  vec3 color=pic(uv);
#ifdef FOREST
  float bend = value(vec2(uv.x*37.+.4*t,uv.y*11.))-.5;
  float w = (.39+.8*uWeather.x)*uMotion;
  float canopy = (1.-smoothstep(.27,.391,uv.y))*smoothstep(.2,.42,color.g);
  if(canopy>.01){
    color=pic(uv+vec2(.0027*bend,.0006*sin(uv.x*40.+1.2*t))*w*canopy);
  }
  if(zones.g>.01){
    float k=sat((pos.y-.405)*5.1);
    float h=sqrt(k+.05);
    float flow=uFlow;
    vec2 stream=vec2(pos.x*286.,h*4.5);
    float a=noise3(vec3(stream-vec2(0.,flow*4.2),.56*flow));
    float b=noise3(vec3(stream*vec2(2.63,1.6)-vec2(0.,flow*6.1),.63*flow));
    float mask=zones.g*smoothstep(.19,.57,color.b);
    float spray=smoothstep(.37,.91,b+.18*a);
    vec2 surface=vec2(uv.x+.0026*(a-.5)*k,uv.y+(b-.5)*.068*k);
    vec3 v=pic(surface);
    v=mix(v,vec3(.81,.945,1.),(.36*spray+.37*a)*rain);
    v*=.72+.41*a+.26*b;
    color=mix(color,v,mask*sat(1.35*rain));
  }
  color=water(pos,color,zones.r,1.05*rain,t*1.63);
  if(zones.b>.01) {
    float mist=fbm(vec2(pos.x*47.,pos.y*132.+3.2*t));
    color+=zones.b*vec3(.65,.74,.84)*mist*.61*rain;
  }
  float ray=pos.x-.56*(1.-pos.y);
  float shafts=noise3(vec3(ray*41.,.09*t,1.7))*.65+noise3(vec3(ray*119.,.14*t,4.3))*.35;
  float beam=smoothstep(.28,.79,shafts)*.22*gauss((uv-vec2(.711,.238))*vec2(3.,2.35));
  color+=vec3(1.,.91,.54)*beam;
#else
  if (zones.g>.01) {
    float b=noise3(vec3(pos*vec2(21.,13.),.42*t))-.5;
    float small=noise3(vec3(pos*vec2(69.,42.),.75*t))-.5;
    vec2 drift=vec2(.004*b,.002*small)*zones.g*uMotion*(.33+uWeather.x);
    color=pic(uv+drift);
    color+=vec3(.11,.075,.06)*b*zones.g;
  }
  color=water(pos,color,zones.r,.94,t*.64);
  if(zones.r>.12){
    vec2 cell = pos*vec2(11.,13.);
    vec4 r=rand4(floor(cell));
    // Each impact has its own lifetime and fresh position in the pond.
    float age = t*(.118+.173*r.y) + r.z;
    vec4 drop=rand4(floor(cell)+vec2(31.,71.)*floor(age));
    float phase=fract(age);
    float rad=length((fract(cell)-.5-(drop.xy-.5)*vec2(.32,.62))*vec2(1.,3.8));
    float wave=exp(-abs(rad-(.25+.12*drop.z)*phase)*84.);
    float ring = wave*sq(1.-phase)*smoothstep(.0,.15,phase)*step(.69,drop.w);
    color+=vec3(.81,.87,.84)*ring*.78*zones.r;
  }
  color+=vec3(1.,.46,.11)*gauss((uv-vec2(.888,.619))*vec2(23.,14.))*(.14+.18*uFlicker);
#endif
  return color;
}
