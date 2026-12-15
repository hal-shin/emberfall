uniform vec4 uRoom; // Latte center, half-width and height of the steam plume.

// Partial panes stop short of the frames, the vase and the hanging lamps.
float glassAt(vec2 uv) {
  float x=uv.x,y=uv.y;
  if(uTall) {
    float arch=.093+.305*sq(x-.735);
    float pane=range(.321,.94,.014,x)*range(arch,.392+.035*x,.013,y);
    pane*=1.-range(.379,.394,.008,x);
    pane*=1.-range(.817,.866,.009,x);
    pane*=1.-range(.173-.049*x,.192-.049*x,.007,y);
    pane*=1.-range(.37,.546,.02,x)*(1.-smoothstep(.155,.177,y));
    return pane*(1.-smoothstep(.35,.385,y)*smoothstep(.8,.871,x));
  }
  float pane=range(.334,.956,.008,x)*(1.-smoothstep(.536+.04*x,.549+.04*x,y));
  pane*=1.-range(.389,.409,.006,x);
  pane*=1.-range(.817,.853,.006,x);
  pane*=1.-smoothstep(.405,.489,y)*smoothstep(.862,.922,x);
  return pane*(1.-smoothstep(.499,.557,y)*range(.41,.59,.014,x));
}

// A lens refracts the street and catches a pin of light along its lower rim.
void lens(inout vec4 field, vec2 q, float amount, float radius) {
  float d=dot(q,q);
  float body=(1.-smoothstep(.67,1.,d))*amount;
  field.xy+=q*radius*body;
  float edge=1.-smoothstep(.0,.31,abs(d-.62));
  float glint=gauss((q-vec2(.23,.57))*vec2(4.,7.));
  field.z+=amount*(.077*edge+.51*glint+.12*gauss((q+vec2(.35,.47))*5.));
  field.w+=body*(.18-.13*q.y);
}

void droplets(inout vec4 field, vec2 p, float scale, float t, float size, bool running) {
  vec2 grid=p*scale;
  if(running) {
    grid.y*=.15;
    grid.y-=rand4(vec2(floor(grid.x),78.)).y*19.;
    grid.y-=t;
  }
  vec2 id=floor(grid);
  vec4 r=rand4(id+uSeed);
  float k=r.z+t*(.13+.19*r.x);
  vec4 n=rand4(id+vec2(floor(k),uSeed));
  float age=fract(k);
  vec2 q=fract(grid)-.5;
  float strength;
  float radius=size*(.51+.67*n.x);
  if(running) {
    q.y+=.124*sin(14.*t+r.y*6.28);
    q.x+=.15*sin(6.*p.y+r.x*31.)+.08*sin(27.*p.y+r.w*18.);
    strength=smoothstep(.62,.76,r.z)*smoothstep(0.,.14,min(age,1.-age));
    float trail=(1.-smoothstep(.006,.052,abs(q.x)))*range(-.33,-.014,.035,q.y);
    field.z+=strength*trail*.12;
    q.y*=4.63;
  } else {
    strength=smoothstep(.27,.48,n.z)*smoothstep(0.,.07,age)*(1.-smoothstep(.63,1.,age));
    q+=(n.yw-.5)*.62;
    q.y*=.87;
  }
  lens(field,q/radius,strength,radius/scale);
}

float rain(vec2 q,float t,float scale){
  vec2 cell=vec2(q.x+.088*q.y, q.y*.079)*scale;
  cell.y-=t;
  vec4 r=rand4(floor(cell));
  vec2 local=fract(cell)-.5+(r.yz-.5)*.61;
  return smoothstep(.74,.96,r.x)*gauss(local*vec2(12.,7.));
}

// Warmer air in several thin ribbons rises and spreads as it cools.
float steam(vec2 p,float t,float puff){
  float y=p.y;
  if(y<=0. || y>1.16 || abs(p.x)>1.57)return 0.;
  float flow=t*(.62+.09*uWeather.y);
  float sway=sin(5.3*y-flow)*.19+sin(8.1*y-.58*flow+.34)*.13;
  vec2 q=vec2(p.x+sway*(y+.25),y-flow*.24);
  float eddies=turbulence(vec3(q*vec2(2.1,4.1),t*.16));
  float curl=(eddies-.5)*(.55+y*1.56);
  float across=p.x+curl+sway;
  float breath=.55+.43*noise3(vec3(p.x*2.,q.y*3.,t*.24));
  float mist=exp(-sq(across*1.88))*.44;
  mist+=.85*exp(-sq((across+.22)*7.6))+.92*exp(-sq((across-.21-.13*cos(y*8.))*8.8));
  float strength=smoothstep(.0,.11,y)*(1.-smoothstep(.23+puff*.19,1.08,y));
  float vapor=mist*strength*breath*(.46+puff*.38);
  if(uStyle==STYLE_PAPER || uStyle==STYLE_WOOD || uStyle==STYLE_PIXEL) vapor=floor(vapor*7.+.45)/7.;
  return vapor;
}

vec3 renderWorld(vec2 p){
  vec3 col=pic(p);
  if(uPower<.001)return col;
  float age=uPulse.z;
  float excite=smoothstep(.0,.19,age)*exp(-age*1.43)*uPulse.w;
  float density=min(1.,uPower*1.43);
  float aspect=uTall?.563:1.777;
  float scale=uTall?1.85:1.;
  vec2 world=p*vec2(aspect,1.)*scale;
  float pane=glassAt(p);
  if(pane>.001){
    vec4 field=vec4(0.);
    float speed=uFlow*.39;
    droplets(field,world,23.,speed,.124,false);
    droplets(field,world+17.,46.,speed*1.19,.136,false);
    droplets(field,world,11.,speed*.62,.053,true);
    if(age<2.85 && uPulse.w<.5){
      vec2 q=(p-uPulse.xy)*vec2(aspect,1.)*scale;
      q.y-=.046*age*age;
      q.x+=.005*sin(5.*age);
      lens(field,q/vec2(.0095,.014),1.-smoothstep(1.8,2.85,age),.011);
    }
    vec3 outside=pic(p-field.xy*vec2(1./aspect,1.)*1.52/scale);
    float slant=rain(world,uFlow*3.61,114.)+.7*rain(world+15.,uFlow*4.2,79.);
    vec3 light=vec3(.79,.9,1.);
    vec3 wet=outside*(1.-field.w)+light*(field.z+slant*.47);
    wet=mix(wet,vec3(.58,.665,.744),.071+.08*uWeather.y);
    col=mix(col,wet,density*pane);
  }
  vec2 cup=(p-uRoom.xy)/uRoom.zw;
  float fog=steam(vec2(cup.x,-cup.y),uDrift,excite*1.61);
  vec3 tint=uStyle==STYLE_NEON?vec3(.69,.94,1.):vec3(1.,.957,.871);
  col=mix(col,tint,density*sat(fog));
  col+=vec3(1.,.69,.37)*excite*.27*gauss(cup*vec2(.92,5.7));
  return col;
}
