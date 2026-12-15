// Moonlight moves slowly across the stone and the desk. Mask the sky by
// both the shape of the arch and its blue light so that the tracery stays still.
uniform vec4 uRoom;
vec3 renderWorld(vec2 p) {
  vec3 base=pic(p);
  if(uPower<.001) return base;
  float t=uDrift;
  vec2 moon=uTall?vec2(.596,.274):vec2(.612,.145);
  vec2 lamp=uTall?vec2(.313,.415):vec2(.34,.445);
  vec2 stretch=vec2(uTall?.563:1.777,1.);
  vec2 v=(p-moon)*stretch;
  float overcast=turbulence(vec3(v*5.4+vec2(t*.068,.015*t),t*.043));
  float clear=.96-.72*smoothstep(.24,.79,overcast);
  float dusk=smoothstep(.025,.17,base.b-base.r);
  float pane=range(.395,.657,.016,p.x)*range(uTall?.204:.0,uTall?.421:.553,.02,p.y);
  vec3 col=base*mix(1.,.68+.42*clear,pane*dusk);
  col+=vec3(.18,.41,.88)*(.13+.18*clear)*gauss(v*(uTall?22.:11.));
  float ray=v.x+v.y*.43;
  float shaft=value(vec2(ray*53.+uSeed+t*.106,t*.076))*value(vec2(ray*10.-t*.04,uSeed));
  float beam=gauss((v-vec2(-.04,.16))*vec2(uTall?7.:4.4,uTall?5.:3.2));
  col+=vec3(.32,.58,.99)*beam*clear*(.021+.16*shaft)*smoothstep(-.04,.13,v.y);
  float stars=speck(v,45.,.57,t*1.4)*pane*dusk;
  col+=stars*vec3(.72,.84,1.)*clear;
  float pulse=exp(-uPulse.z*1.72)*smoothstep(0.,.15,uPulse.z);
  float glow=.63+.32*noise3(vec3(.7,.34,t*.34))+.57*pulse;
  vec3 warm=uStyle==STYLE_NEON?vec3(1.,.18,.38):vec3(1.,.57,.17);
  vec2 l=(p-lamp)*stretch;
  float cone=gauss(vec2(l.x*(uTall?8.:4.2), (l.y-.07)*(uTall?12.:5.)));
  col+=warm*cone*(.072+.096*glow)*smoothstep(-.036,.016,l.y);
  col+=warm*.31*pulse*gauss((p-uPulse.xy)*stretch*(uTall?10.:6.));
  vec2 page=(p-uRoom.xy)/uRoom.zw;
  float turn=sin(PI*sat(uPulse.z/1.24))*uPulse.w;
  float shadow=gauss(vec2((page.x-.44*cos(PI*sat(uPulse.z/1.24)))*1.67,(page.y-.28)*1.06));
  col*=1.-.46*turn*shadow;
  return mix(base,col,min(uPower*1.38,1.));
}
