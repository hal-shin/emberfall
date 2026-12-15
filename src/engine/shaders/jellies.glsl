// Local coordinates follow the swimming bell. A pulse contracts it sideways,
// lengthens the dome and sends a delayed wave down each trailing filament.
vec3 medusa(vec2 q,float phase,float f,float depth,float power) {
  if(q.y< -1.23 || q.y>4.1 || abs(q.x)>1.81) return vec3(0.);
  float pulse=sin(phase+.53*sin(phase+.57));
  q.x/=.87+.14*pulse;
  q.y/=.92-.12*pulse;
  vec3 tint=mix(vec3(.141,.812,1.),vec3(.99,.337,.72),f);
  vec3 white=mix(tint,vec3(1.),.69);
  vec3 lum=vec3(0.);
  float h=q.y;
  float x=q.x;
  float curve=h+.11+.12*x*x;
  float radius=length(vec2(x,curve*1.31));
  float az=atan(x,-curve);
  float folds=cos(az*15.+sin(az*3.+phase)*.64);
  float lip=h-.135+.12*x*x+.032*sin(x*24.+phase);
  float d=radius+.014*folds;
  float cover=(1.-smoothstep(.981,1.016,d))*(1.-smoothstep(-.012,.01,lip));
  float rim=exp(-abs(1.-d)*28.)*(1.-smoothstep(-.13,.02,lip));
  float skirt=exp(-abs(lip)*39.)*(1.-smoothstep(.91,1.04,abs(x)));
  float ribs=pow(.5+.5*cos(az*16.+.29*radius+phase*.17),7.)*cover*smoothstep(.08,.7,d);
  float bloom=gauss(q*vec2(.84,.93));
  float spec=gauss((q+vec2(.34,.596))*vec2(3.75,8.));
  lum+=tint*(.24+pow(min(1.,d),4.)*.32)*cover;
  lum+=white*(rim*.86+skirt*.88+spec*.37+ribs*.35);
  lum+=tint*bloom*.12;
  for(int i=0;i<5;i++){
    float fi=float(i)-2.;
    vec2 l=rot(vec2(.09,.19),fi*1.256+phase*.14);
    lum+=white*gauss((q-l+vec2(.0,.17))*vec2(12.,8.))*.42;
  }
  if(h>-.09){
    for(int i=0;i<14;i++){
      float fi=float(i);
      float strand=sin(fi*34.69)*.5+.5;
      float lengthOfArm=1.43+2.37*strand;
      float along=max(0.,h)/lengthOfArm;
      float a=phase+fi*2.735-h*(3.+1.45*strand);
      float x0=sin(fi*.449+phase*.068)*.84;
      float trail=x0*(1.-along*.76)+sin(a)*(.024+.17*along)+.14*h*sin(phase*.35-h*.77);
      float width=.009+(.5+.5*cos(3.*a))*.004;
      if(i<4) {
        trail*=.62;
        width=.025+.04*abs(sin(2.7*a));
      }
      float thread=exp(-abs(q.x-trail)/width)*smoothstep(-.09,.09,h)*(1.-smoothstep(.23,1.,along));
      lum+=mix(white,tint,.46)*thread*(.51+.28*cos(a));
    }
  }
  return lum*(.31+1.18*power)*depth;
}

vec3 renderWorld(vec2 uv) {
  vec2 p=uStyle==1?brush(uv,1.51):uv;
  float t=uDrift;
  float sun=gauss((p-vec2(.43,-.1))*vec2(1.7,2.24));
  float ray=(p.x-.47)/(.47+p.y);
  float beams=fbm(vec2(ray*27.+t*.077,t*.123));
  vec3 color=mix(vec3(.002,.019,.068),vec3(.012,.143,.26),1.-p.y);
  color+=vec3(.041,.405,.564)*sun*beams;
  if(uPulse.z<4.) {
    float t0=uPulse.z;
    vec2 d=(p-uPulse.xy)*vec2(1.77,1.);
    float spark=noise3(vec3(d*73.,t0*.61));
    float flash=gauss(d/(.042+.11*t0))*(1.-exp(-t0*17.))*exp(-1.17*t0);
    color+=vec3(.16,.89,1.)*flash*(.35+spark)*uPower;
  }
  for(int i=0;i<9;i++) {
    float fi=float(i);
    float z=.29+.71*fract(fi*.379+.227);
    float k=t*(.002+.0041*z)+fi*.57+fract(uSeed)*.174;
    vec4 r=rand4(vec2(floor(k),fi+21.));
    vec2 center=vec2(.08+fract(fi*.626+r.x*.12)*.86,1.57-fract(k)*2.19);
    if(i<8 && z>.65) center.x=fi<4.? .15+r.x*.14 : .72+.15*r.x;
    float phase=t*(1.1+z*.86)+fi*1.86;
    center.x+=.04*sin(t*.173+fi)+.035*sin(t*.214-fi);
    center.y+=.009*z*sin(phase+.83);
    if (i==8){
      z=1.;
      vec2 current = vec2(value(vec2(.043*t,3.)),value(vec2(.07*t,19.)))-.5;
      center=vec2(.512+.088*sin(.062*t+.99),.389+.066*sin(t*.13)+.015*sin(phase+.83))+.081*current;
    }
    vec2 q=(p-center)*vec2(1.778,1.)/((.024+.11*z*z)*(i==8?1.34:1.));
    q=rot(q,.18*sin(.37*t+fi)+(i==8?.19:.0));
    float f=i==8?.43:smoothstep(.15,.78,r.z);
    color+=medusa(q,phase,f,z*z,uPower);
  }
  if(uStyle==1) color+=.075*vec3(.31,.71,.82)*value(p*423.);
  return color;
}
