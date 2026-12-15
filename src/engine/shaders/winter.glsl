vec3 renderWorld(vec2 uv) {
  vec2 p=uStyle==STYLE_OIL ? brush(uv,1.) : uv;
  vec3 color=pic(uv);
  float t=uDrift;
  // The chimney plume follows the changing breeze and diffuses into cold air.
  float h=.133-p.y;
  if(h>-.008 && p.x>.61 && p.x<.9){
    float x=p.x-.754-h*(.24+uWeather.x*.5);
    vec3 q=vec3(p*vec2(49.,18.)+vec2(-.84*t,1.67*t),t*.23);
    float fog=turbulence(q);
    float d=x+(fog-.5)*(.012+h*.61);
    float smoke=exp(-sq(d/(.016+.25*h)))*range(.008,.142,.02,h)*fog;
    color=mix(color,vec3(.84,.855,.97),smoke*.52);
  }
  float b=(color.r-color.b)*smoothstep(.56,.96,color.r);
  float lamp=max(0.,b)*(.22*(uFlicker-.45)+.12*(noise3(vec3(uv*54.,.51*t))-.5));
  color+=vec3(1.,.6,.2)*lamp;
  color+=vec3(1.,.47,.12)*(.14+.06*uFlicker)*
    (gauss((uv-vec2(.248,.534))*vec2(19.,10.))+gauss((uv-vec2(.408,.59))*vec2(24.,16.)));
  float drift=gauss((p-vec2(.244,.39))*vec2(4.9,8.4))*fbm(vec2(17.*p.x-.054*t,51.*p.y));
  color+=vec3(.21,.31,.49)*drift*uPower;
  return color;
}
