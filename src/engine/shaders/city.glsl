// The ends pass behind the buildings on either side of the viaduct.
// Carriage positions and the rail joints share the same speed as the audio.
vec3 commuter(vec2 p,vec3 bg,float mask) {
  if(uEvent.x<.0||uEvent.x>1. || mask<.01) return bg;
  float x=uEvent.y>0.?p.x:1.-p.x;
  float s = (uEvent.x*1.51+.121-x)*7.82;
  float y = (p.y-.467)*12.2;
  if(s<-.21 || s>6.09) return bg;
  float car = fract(s);
  float edge = min(car,1.-car);
  float joint = smoothstep(.008,.018,edge);
  float fx = uStyle==STYLE_PIXEL ? .002 : .009;
  float fy = uStyle==STYLE_PIXEL ? .005 : .014;
  vec3 metal=mix(vec3(.11,.148,.242),vec3(.49,.515,.58),sat(y));
  vec3 ink=vec3(.036,.046,.105);
  float roof=range(.035,.097,fy,y);
  metal+=roof*vec3(.21,.207,.263);
  metal*=1.-.72*range(.102,.14,fy,y);
  float band=range(.61,.702,fy,y);
  metal=mix(metal,vec3(.828,.183,.096),band);
  metal+=range(.70,.724,fy,y)*.23;
  float doors=range(.106,.207,fx,edge);
  metal*=1.-.35*doors;
  metal=mix(metal,ink,range(.15,.164,fx,edge)*range(.17,.862,fy,y));
  float cell = car*8.-.5;
  float win=range(.091,.909,fx*7.,fract(cell))*range(.219,.536,fy,y)*range(.054,.946,fx,car);
  float n=rand4(vec2(floor(s*8.-.5),23.)).b;
  float shade=smoothstep(.43,.55,y)*smoothstep(.37,.69,noise3(vec3(s*69.,4.,1.23)));
  vec3 interior=mix(vec3(1.,.67,.255),vec3(1.,.943,.724),n);
  interior*=1.-.63*shade;
  float glass=range(.067,.933,fx*7.,fract(cell))*range(.18,.56,fy,y)*step(.047,edge);
  metal=mix(metal,ink,glass);
  metal=mix(metal,interior,win);
  metal=mix(ink,metal,joint);
  metal=mix(metal,ink,smoothstep(.815,.85,y));
  float rounded=exp(-max(0.,s)*34.);
  float area=range(.0,6.,fx,s)*range(.02+.21*rounded,.994,fy,y);
  // Keep the signal poles, safety rail and bridge parapet in front of the cars.
  float pole=max(range(.385,.397,.001,p.x),range(.699,.710,.001,p.x));
  float across=smoothstep(.38,.62,mask)*(1.-pole*smoothstep(.46,.478,p.y));
  across*=1.-smoothstep(.539,.549,p.y);
  vec2 lamps=vec2((s-.026)*7.1,(y-.649)*4.55);
  vec3 headlight=vec3(1.,.84,.59)*(gauss(lamps)*.87+gauss(lamps*3.25));
  // The passing train shares the palette and texture of the city.
  if(uStyle==STYLE_NEON) {
    metal=mix(vec3(.018,.014,.138),vec3(.135,.19,.43),sat(y))*(.61+.39*joint);
    metal+=vec3(.031,.756,.974)*roof*.86+vec3(1.,.042,.581)*band;
    metal=mix(metal,ink,glass);
    metal=mix(metal,mix(vec3(1.,.334,.648),vec3(.377,.98,1.),n)*(1.-.57*shade),win);
    metal*=mix(.31,1.,joint);
    headlight*=vec3(.65,1.14,1.9);
  }
  if(uStyle==STYLE_WASH) metal=mix(bg,metal,.81)+.115*(rand4(gl_FragCoord.xy).r-.5);
  if(uStyle==STYLE_WOOD) {
    metal=mix(vec3(.054,.124,.176),vec3(.476,.634,.643),metal.g);
    metal=mix(metal,vec3(.799,.239,.098),band*joint);
    metal=mix(metal,interior*vec3(1.,.977,.849),win)+.08*(rand4(gl_FragCoord.xy).r-.5);
  }
  if(uStyle==STYLE_PAPER) metal*=.96+.064*rand4(gl_FragCoord.xy).r-.33*doors;
  if(uStyle==STYLE_GLASS) {
    float shine=value(vec2(s*27.,y*7.));
    metal*=vec3(.79,.865,1.68)*(.57+.83*shine);
    metal+=win*vec3(.44,.25,.021);
  }
  return mix(bg,metal,area*across)+headlight*across;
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
  vec2 p=uStyle==STYLE_OIL ? brush(uv,.68) : uv;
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
