precision highp float;
precision highp int;
in vec2 sheet;
in float light;
uniform sampler2D uNoise;
uniform float uProgress,uPower,uBrightness;
uniform int uStyle;
out vec4 result;
void main(){
  vec2 p=sheet;
  float edge=min(min(1.-p.x,p.x),min(1.-p.y,p.y));
  float grain=texture(uNoise,p*3.7).b;
  float y=floor(p.y*28.);
  float words=texture(uNoise,vec2(floor(p.x*28.),y)/256.).r;
  float ink=step(.21,words)*step(.14,edge)*(1.-smoothstep(.2,.37,abs(fract(p.y*28.)-.5)));
  float shade=light*(.68+.32*smoothstep(0.,.14,p.x))*(.94+.11*grain-.16*ink);
  vec3 tint=uStyle==STYLE_NEON?vec3(.98,.51,.66):vec3(1.,.818,.562);
  if(uStyle==STYLE_WASH) tint=vec3(1.,.91,.73);
  vec3 paper=tint*shade;
  if(uStyle==STYLE_PIXEL || uStyle==STYLE_PAPER || uStyle==STYLE_WOOD) paper=floor(paper*10.+.5)/10.;
  if(uStyle==STYLE_GLASS || uStyle==STYLE_WOOD) paper*=mix(.21,1.,smoothstep(.008,.022,edge));
  float opacity=smoothstep(0.,.16,min(uProgress,1.-uProgress))*min(1.,3.*uPower);
  result=vec4(paper*uBrightness,opacity);
}
