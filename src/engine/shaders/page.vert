precision highp float;
uniform vec4 uFrame, uRoom;
uniform float uProgress;
uniform bool uTall;
out vec2 sheet;
out float light;
void main(){
  float s=float(gl_VertexID/2)/48.;
  float t=float(gl_VertexID%2);
  sheet=vec2(s,t);
  float k=sin(uProgress*3.14159265);
  float turn=uProgress*uProgress*(3.-2.*uProgress);
  // Integrate a bending strip of constant arc length about the spine.
  // The nearer corner leads and the free edge flexes as the sheet lands.
  float arc=.0008+k*(.96+.22*t);
  float start=3.14159265*turn+(.19*t-.11)*k-.39*arc;
  float angle=start+s*arc;
  float x=(sin(angle)-sin(start))/arc;
  float z=(cos(start)-cos(angle))/arc;
  z+=.073*sin(s*3.14159265)+.053*s;
  float width=uRoom.z*(1.+.21*t);
  float rise=width*(uTall?.56:1.775);
  vec2 p=uRoom.xy+vec2(x*width,t*uRoom.w-.89*z*rise);
  gl_Position=vec4((p-uFrame.zw)/uFrame.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  light=.59+.28*abs(cos(angle))+.15*sin(angle)*sin(start)+.07*t;
}
