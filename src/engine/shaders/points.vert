precision highp float;
layout(location=0) in vec4 particle;
layout(location=1) in vec2 meta;
uniform vec4 uFrame;
uniform vec2 uSize;
out float kind, opacity, angle;
void main(){
  vec2 p=(particle.xy-uFrame.zw)/uFrame.xy;
  gl_Position=vec4(p*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  gl_PointSize=max(1.2,particle.z*uSize.y/uFrame.y);
  opacity=particle.w;
  kind=meta.x;
  angle=meta.y;
}
