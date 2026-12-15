void main(){
  vec2 uv=uFrame.zw+vScreen*uFrame.xy;
  vec3 color=renderWorld(uv);
  if(uStyle==2) color=pixelGrade(color);
  fragColor=vec4(max(vec3(0),color)*uBrightness,1.);
}
