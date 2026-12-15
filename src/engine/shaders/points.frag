precision highp float;
in float kind, opacity, angle;
uniform float uBrightness;
uniform int uStyle;
out vec4 result;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float c=cos(angle),s=sin(angle);
  vec2 q=mat2(c,-s,s,c)*p;
  vec3 col;
  float a=opacity;
  float d=length(p);
  if(kind<1.5) {
    float k=length(q*vec2(3.35,1.));
    col=mix(vec3(1.,.28,.02),vec3(1.,.93,.47),1.-smoothstep(.0,.7,k));
    a*=1.-smoothstep(.16,.98,k)+.29*exp(-d*d*3.);
  } else if(kind<2.5){
    col=vec3(.9,.955,1.);
    a*=1.-smoothstep(.15,1.,d);
  } else if((kind>2.5 && kind<3.5) || (kind>5.5 && kind<6.5)) {
    q.y+=q.x*q.x*.33;
    float r=length(q*vec2(1.14,1.7+1.5*sin(angle)*sin(angle)));
    col=kind>5.?vec3(.95,.82,.23):mix(vec3(1.,.46,.58),vec3(1.,.92,.93),c*.5+.5);
    a*=1.-smoothstep(.61,.94,r);
  } else {
    col=kind<4.5?vec3(1.,.953,.53):vec3(.66,.9,1.);
    a*=(exp(-d*d*29.)+.57*exp(-d*d*4.));
  }
  if(uStyle==STYLE_NEON) {
    if(kind<1.5) col=mix(vec3(1.,.086,.57),vec3(1.,.947,.636),a);
    else if(kind>2.5 && kind<3.5) col=mix(vec3(1.,.061,.56),vec3(.51,.788,1.),c*.5+.5);
    else col=mix(col,vec3(.37,.905,1.),.63);
  }
  if(uStyle==STYLE_WOOD || uStyle==STYLE_PAPER || uStyle==STYLE_GLASS) {
    a=smoothstep(.052,.32,a)*opacity;
    if(uStyle==STYLE_WOOD) col=mix(col,vec3(1.,.84,.589),.32);
  }
  if(uStyle==STYLE_PIXEL) a=ceil(a*3.-.06)/3.;
  result=vec4(col*uBrightness,clamp(a,0.,1.));
}
