// Top-left and size of the glass within this particular painting.
uniform vec4 uRoom;

// Generate an unbounded line of firs from the distance travelled. The
// direction of each little branch depends on its own height on the trunk.
float grove(vec2 p,float travel,float spacing,float height,float elevation,float seed) {
  float x=(p.x+travel)*spacing;
  // Vary the distance between trunks. Use whole noise texels for each fir
  // so that interpolation can't average an entire hillside to one height.
  x+=.97*value(vec2(x*.32,seed+uSeed))+.49*value(vec2(x*.58,seed));
  float i=floor(x);
  vec4 r=rand4(vec2(mod(i,236.),mod(floor(i/236.)+seed,256.))+floor(uSeed));
  float group=value(vec2((i+seed)*.152,seed+uSeed));
  float h=height*(.21+.79*r.z)*smoothstep(.16,.64,group);
  float top=elevation-h;
  if(p.y<top || h<.013)return 0.;
  float y=(p.y-top)/h;
  float offset=fract(x)-.5+(r.y-.5)*.32+(r.w-.5)*.047*y;
  float fade=uStyle==STYLE_PIXEL?.004:.024;
  float trunk=(1.-smoothstep(.004,.014+fade,abs(offset)))*smoothstep(.14,1.,y);
  if(y>1.06)return trunk;
  float tip=sat(y);
  float side=offset>0.?r.w:r.x;
  float twigs=sin(y*117.+side*15.)*.085+sin(y*287.+side*67.)*.055;
  float branch=fract(tip*(10.+r.z*11.)+r.w+twigs-abs(offset)*1.71);
  float needles=.52+.48*branch+twigs;
  float size=(.016+.36*tip)*(.64+.36*r.x)*needles*min(1.,h*16.);
  float crown=(1.-smoothstep(size-fade,size+fade,abs(offset)))*(1.-smoothstep(.91,1.04,y));
  return max(crown,trunk);
}

vec3 crossing(vec2 q,vec3 sky) {
  float x=(q.x-1.)*8.2+uPulse.z*6.8;
  float edgeOfBridge=range(0.,23.76,.019,x);
  if(edgeOfBridge<.001)return sky;
  float deck=.77;
  float edge=abs(fract(x)-.5);
  float girder=range(deck,deck+.027,.004,q.y);
  float bracket=(1.-smoothstep(.026,.044,edge))*smoothstep(deck-.01,deck+.01,q.y);
  float brace=range(deck+.025,deck+.135,.004,q.y)*(1.-smoothstep(.021,.041,abs(edge-(q.y-deck-.025)*4.46)));
  float foot=smoothstep(deck+.136,deck+.141,q.y);
  float metal=max(max(girder,brace),max(bracket,foot));
  float rim=range(deck,deck+.006,.003,q.y)+range(deck+.134,deck+.144,.003,q.y);
  vec3 iron=vec3(.055,.062,.103)+vec3(.24,.111,.063)*(rim+.18*brace);
  float top=abs(fract(x*.2)-.5);
  float pole=(1.-smoothstep(.012,.016,top))*range(deck-.17,deck+.35,.004,q.y);
  vec2 lamp=vec2(top*1.48,q.y-deck+.17);
  vec3 col=mix(sky,iron,max(metal,pole));
  col+=vec3(1.,.553,.205)*(gauss(lamp*11.)*.44+gauss(lamp*46.)*1.67);
  return mix(sky,col,edgeOfBridge);
}

vec3 renderWorld(vec2 p){
  vec3 col=pic(p);
  if(uPower<.001)return col;
  vec2 q=(p-uRoom.xy)/uRoom.zw;
  vec2 d=abs(q-.5)-vec2(.432,.342);
  float rounded=length(max(d*vec2(2.31,1.),vec2(0.)))-.158;
  float opacity=1.-smoothstep(-.006,.004,rounded);
  float k=min(1.,uPower*1.46);
  float bridge=uPulse.w*smoothstep(.0,.61,uPulse.z)*(1.-smoothstep(3.72,4.7,uPulse.z));
  vec3 dusk=vec3(.06,.081,.148);
  if(uStyle==STYLE_NEON)dusk=vec3(.103,.014,.156);
  if(uStyle==STYLE_WOOD)dusk=vec3(.027,.127,.21);
  if(uStyle==STYLE_WASH)dusk=vec3(.171,.168,.296);
  if(opacity>.001){
    vec3 outside=col;
    float tint=.045*(value(vec2(uSeed,uTime*.048))-.5);
    outside+=tint*vec3(1.,.73,-.31);
    float waterline=range(.802,1.,.018,q.y);
    float ripples=waves(q,uDrift*.47);
    outside=mix(outside,pic(p+vec2(0.,ripples*uRoom.w*.02)),.62*waterline);
    if(q.y<.36) outside+=.46*speck(q*vec2(2.33,1.),38.,.32,uDrift*.62)*(1.-smoothstep(.1,.33,q.y));
    if(q.y>.28){
      float far=grove(q,uFlow*.0072,66.,.146,1.018,17.);
      float mid=grove(q,uFlow*.031,32.,.261,1.047,107.);
      float near=grove(q,uFlow*.105,12.,.643,1.103,81.);
      outside=mix(outside,dusk+vec3(.155,.142,.231),far*.85);
      outside=mix(outside,dusk+vec3(.041,.049,.102),mid*.94);
      outside=mix(outside,dusk,near*min(1.,uPower*1.61)*smoothstep(.3,.72,uMotion));
      if(bridge>.001) outside=crossing(q,outside);
    }
    col=mix(col,outside,k*opacity);
  }
  vec2 glow=uTall?vec2(.4,.477):vec2(.408,.724);
  float light=gauss((p-glow)*vec2(uTall?8.:16.,uTall?16.:9.));
  float room=(uFlicker-.37)*.27*light;
  float gleam=bridge*gauss(vec2((fract(uPulse.z*.34)+p.x-1.)*6.,(q.y-1.)*2.8));
  col+=vec3(1.,.52,.18)*(room+.145*gleam*(1.-opacity))*k;
  return col;
}
