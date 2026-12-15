vec3 commuter(vec2 p,vec3 bg,float mask) {
  if(uEvent.x<.0||uEvent.x>1. || mask<.001) return bg;
  float x=uEvent.y>0.?p.x:1.-p.x;
  float h = uEvent.x*1.37+.205;
  float s = (h-x)*7.82;
  float y = (p.y-.471)*14.45;
  float end = 6.;
  float car = fract(s);
  float edge = min(car,1.-car);
  vec2 lamps=vec2((s-.042)*7.5, (y-.63)*4.);
  float glow = gauss(lamps);
  vec3 headlight=vec3(1.,.83,.53)*glow;
  vec3 tint=mix(vec3(.113,.139,.184),vec3(.393,.426,.504),.21+.67*y);
  float roof=range(.035,.116,.011,y);
  tint+=roof*.18;
  tint=mix(tint,vec3(.72,.15,.063),range(.64,.735,.007,y));
  float cell = car*8.;
  float win=range(.115,.886,.04,fract(cell))*range(.22,.588,.023,y)*range(.081,.942,.024,car);
  float passenger=noise3(vec3(s*60.,4.,1.23));
  float shade=smoothstep(.46,.55,y)*smoothstep(.23,.65,passenger);
  tint=mix(tint,vec3(1.,.808,.487)*(.89+.16*passenger-.67*shade),win);
  tint*=.41+.59*smoothstep(.009,.03,edge);
  float lowerRail=range(.78,.889,.011,y);
  float rounded=exp(-max(0.,s)*23.);
  float area=range(.0,end,.009,s)*range(.04+.23*rounded,.97,.018,y)*(1.-lowerRail*.86);
  float across=range(.306,.708,.021,p.x)*mask;
  return mix(bg,tint,area*across)+headlight*across;
}
float streak(vec2 p,float density,float speed,float slant,float phase){
  vec2 cell=vec2((p.x-slant*p.y)*density,(p.y-speed*uTime)*12.7);
  // Hash the row into a second coordinate before sampling noise. This
  // prevents the 256-row texture from replaying a strip of falling rain.
  int band=int(floor(cell.y/256.));
  uint h=uint(band)*747796405u+2891336453u;
  h=((h>>((h>>28u)+4u))^h)*277803737u;
  vec2 seed=vec2(h&255u,(h>>12u)&255u);
  vec4 n=rand4(floor(cell)+phase+seed);
  vec2 d=fract(cell)-.5;
  d.x+=n.y*.71-.355;
  d.y+=n.x*.57-.285;
  float a=range(-.12,.12,.079,d.y)*max(0.,1.-abs(d.x)*10.);
  return a*(1.-step(uPower*.89,n.z))*(.12+.88*n.w);
}
vec3 renderWorld(vec2 uv){
  vec2 p=uStyle==1 ? brush(uv,.68) : uv;
  vec3 color=pic(uv);
  vec3 m=region(uv);
  vec2 cells=p*vec2(115.,74.);
  vec4 r=rand4(floor(cells));
  float t=uDrift;
  float cycle=t*(.015+.074*r.w)+r.z*27.;
  float change=smoothstep(.65,.73,value(vec2(cycle,r.x*785.)));
  float lit=smoothstep(.49,.87,max(color.g,color.r))*m.b;
  lit*=1.-range(.634,.698,.009,uv.x)*(1.-smoothstep(.38,.412,uv.y));
  color*=1.-lit*.31*change;
  color+=lit*vec3(.83,.44,.17)*smoothstep(.71,.99,r.y)*change*.43;
  float twinkle=sin(r.w*13.+uTime*3.84+.4*uWeather.w);
  color+=vec3(.26,.026,.023)*twinkle*smoothstep(.45,.8,color.r-color.g)*step(p.y,.44);
  if(m.r>.01){
    float n=waves(p,t*2.);
    color=water(p,color,m.r,.62*uPower,t*1.74);
    color+=m.r*vec3(.37,.26,.24)*(.42+n)*max(0.,sin(86.*p.x+.34*t))*uPower;
  }
  color=commuter(p,color,m.g);
  if(uv.y<.4){
    float clouds=fbm(vec2(uv.x*6.+t*.041,uv.y*23.));
    color+=vec3(.215,.206,.325)*(.15+uEvent.w)*clouds*(1.-smoothstep(.13,.36,uv.y));
  }
  float slant=-.071-.064*(uWeather.x-.5);
  float rain=streak(p,325.,1.13,slant,52.)*.34+streak(p,217.,1.61,slant,13.)*.45+
    streak(p,154.,2.06,slant,37.)*.54;
  vec3 light=vec3(.72,.81,1.)+vec3(.52,.12,-.22)*color.r;
  color+=light*rain*(.33+.49*color.r+.27*uWeather.y);
  color+=vec3(.163,.19,.29)*uEvent.w*uPower;
  return color;
}
