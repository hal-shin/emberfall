vec3 stars(vec2 coord,float count,float t,float sparkle){
  vec2 p=coord*count;
  vec4 r=rand4(floor(p));
  vec2 q=(fract(p)-.5)-(r.xy-.5)*.7;
  float s=(.002+.029*pow(r.z,7.))*sparkle;
  float dist=length(q);
  float flare=1.-smoothstep(.088,.15,dist);
  float glow=s*s/(s*s+dot(q,q)) * flare;
  float spike=max(0.,1.-min(abs(q.x),abs(q.y))*285.)*flare;
  float bright=glow+.34*spike*step(.976,r.z);
  vec3 tint=mix(vec3(.42,.79,1.),vec3(1.,.61,.39),smoothstep(.087,.942,r.y));
  return tint*bright*(.72+.33*sin(t*r.z+r.w*8.))*1.84;
}
vec3 renderWorld(vec2 uv){
  vec2 p=(uStyle==1?brush(uv,1.35):uv)-.5;
  p.x*=1.777;
  float t=uDrift*.034;
  vec2 d=rot(p,.38+.085*noise3(vec3(1.,2.,t*.17)));
  float q=length(d);
  vec2 v=rot(d,-.2+.71*q);
  vec3 a=vec3(v*vec2(3.,6.)+vec2(4.1+t*.087,-.27*t),t*.24+.96);
  vec3 b=vec3(turbulence(a),turbulence(a+14.27),turbulence(a+5.12));
  float h=turbulence(a+2.18*(b-.51)+vec3(t*.34,0.,.0));
  float strands=turbulence(a*3.1+6.7*(b-.5)+1.71*h+10.17);
  float dust=turbulence(a*7.21-12.1*b+h*6.3);
  float filament=1.-smoothstep(.0,.24,abs(strands-.48));
  float cloud=smoothstep(.23,.82,h+.21*(dust-.4))*(.57+.42*filament);
  float lane=exp(-sq((v.y-.091*sin(3.2*d.x)+.43*(b.y-.5))*3.3));
  float core=exp(-dot(v*vec2(1.3,2.15),v*vec2(1.3,2.15))*1.6);
  float ridge=pow(max(0.,lane*(.3+cloud)+core*.25),2.34);
  vec3 base=vec3(.012,.011,.062)+vec3(.055,.021,.117)*b.z;
  vec3 body=mix(vec3(.17,.18,.61),vec3(.93,.154,.49),smoothstep(.28,.7,b.r+.17*p.x));
  body=mix(body,vec3(.15,.83,1.),smoothstep(.49,.84,b.b));
  vec3 nebula=body*(lane*.23+ridge*.66)*(.45+.66*dust);
  nebula+=vec3(1.,.69,.53)*pow(cloud,2.6)*lane*core*(1.2+1.81*strands);
  nebula+=vec3(.37,.18,.76)*cloud*.47;
  vec3 color=base+nebula*uPower*1.48;
  for(int i=0;i<3;i++) {
    float z=float(i);
    vec2 star=rot(p,t*(.007+.004*z))*(1.35+.3*z)+uSeed*.01;
    color+=stars(star,32.+64.*z,uTime*.57,.64+.39*z)*(.46+.55*lane);
  }
  color+=meteor(uv);
  if(uStyle==1) color+=.14*vec3(.72,.61,.81)*value(p*329.);
  return color;
}
