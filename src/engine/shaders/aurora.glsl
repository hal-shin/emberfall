// Integrate a bundle of vertical rays along each folded curtain.
vec3 veil(vec2 pos,float seconds,float index){
  float t=seconds*(.16+.039*index);
  vec2 a=vec2(pos.x*4.2+t*.43+index*8., t*.41+uSeed);
  float n=fbm(a*vec2(.72,.85));
  float ripple=value(a*1.77+2.75);
  float wave=.092*sin(a.x*1.24+t*.34)+.038*sin(a.x*2.7+t*.71);
  float base=.362+wave+(n-.5)*.267+index*.083;
  float scale=1.+.16*sin(t*.44+index*7.);
  vec3 outLight=vec3(0.);
  for(int i=0;i<5;i++){
    float z=float(i)*.036;
    float x=pos.x+.16*(pos.x-.5)*(pos.y-base)+z*(.4-ripple);
    float fold=fbm(vec2(x*9.+t*.69+index*57.,t*.47+z*1.74))-.5;
    float h=base-pos.y+.18*fold-z*.29;
    float rays=value(vec2(127.*x+fold*13.-t*1.7,t*.69+index));
    float fine=value(vec2(623.*x+t*3.+3.*fold, z+.71*t));
    float strength=smoothstep(-.012,.025,h)*exp(-max(0.,h)*(8.4+fold*5.)/scale);
    float filament=.33+.61*rays+.19*fine;
    vec3 cyan=vec3(.072,1.,.66);
    vec3 high=vec3(.571,.17,.86);
    vec3 c=mix(cyan,high,smoothstep(.03,.22,h+rays*.067));
    c=mix(c,vec3(.14,.74,1.),.13+.13*sin(2.3*t+x*4.));
    if(uStyle==STYLE_NEON) c=mix(vec3(.121,.865,1.),vec3(1.,.005,.656),smoothstep(.012,.16,h+rays*.05));
    if(uStyle==STYLE_WOOD) c=mix(vec3(.209,.815,.697),vec3(.498,.53,.63),smoothstep(.026,.131,h));
    if(uStyle==STYLE_GLASS) c=mix(vec3(.144,.949,.664),vec3(.532,.168,.958),smoothstep(.016,.14,h));
    outLight+=strength*filament*c;
  }
  return outLight*(.18+.22*n)*(.44+.91*ripple);
}
vec3 renderWorld(vec2 uv) {
  bool painted = uStyle==STYLE_OIL;
  vec2 p=painted ? brush(uv,2.) : uv;
  vec3 mask=region(p);
  vec3 color=pic(p);
  float t=uDrift;
  if(painted) {
    vec2 tang=rot(vec2(.003,.0),fbm(uv*7.)*12.);
    vec3 edge=pic(p-tang)-pic(p+tang);
    float brushLight=noise3(vec3(p*vec2(213.,413.),.0));
    color=color*vec3(1.4,1.,1.32)+edge*.72+vec3(.095,.078,.11)*(brushLight-.35);
  }
  float mirror=mask.r;
  if(mirror>.001) {
    color=water(p,color,mirror,.79,t*.87);
    p.y=1.338-p.y+waves(p,t)*.128;
    p.x+=.008*waves(uv,t*.74);
  }
  if(mask.g+mirror>.01) {
    vec3 aurora=veil(p,t,.0)+veil(p,t,1.)*.62;
    if (uStyle==STYLE_PAPER || uStyle==STYLE_WOOD) {
      vec3 bands=aurora*6.;
      aurora=(floor(bands)+smoothstep(vec3(.21),vec3(.33),fract(bands)))/7.;
    }
    if (uStyle==STYLE_GLASS) aurora*=smoothstep(.021,.127,color.b);
    color+=aurora*(mask.g+mirror*.4)*uPower*(.94+uWeather.y*.39);
    color+=mask.g*speck(p*vec2(1.77,1.),135.,.14,t)*vec3(.78,.91,1.);
    color+=mask.g*meteor(uv);
  }
  color+=vec3(.13,.057,.018)*smoothstep(.54,.94,color.r)*uFlicker;
  return color;
}
