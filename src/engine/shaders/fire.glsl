// A stack of turbulent flame sheets. Height is measured up from the fuel.
// The expanding plume carries longer wavelengths faster than the tiny eddies.
// The heat itself drives both emissivity and transmittance through each sheet.
bool graphicFire() {
  return uStyle==STYLE_WOOD || uStyle==STYLE_PAPER || uStyle==STYLE_GLASS;
}

vec2 sheet(vec2 p, float t, float layer, float breadth) {
  float y = max(0., p.y);
  vec3 q = vec3(p*vec2(3.5,3.65)-vec2(layer*11.,t*3.6),.94*t+layer*7.);
  vec2 eddy = vec2(turbulence(q*.87), turbulence(q*.78+8.35)) - .5;
  float air = .24*(uWeather.x-.5);
  float side = y*(air+.40*(value(vec2(t*.83,layer))-0.5));
  vec2 w = p + eddy*vec2(.36+y*.87,.29+y*.43)+vec2(side,0.);
  float stretch = .78 + .34*noise3(vec3(w.x*2.1,t*1.7,layer));
  vec3 g=vec3(w*vec2(8.4,2.2),layer*13.25+t*.82)-vec3(0.,t*2.7,0.);
  float rip = turbulence(g);
  float grain = noise3(q*6.+11.64);
  float x = w.x + (rip-.5)*(.10+.33*y);
  float fuel = .453 + .52*noise3(vec3(x*6.55, t*1.68, layer*4.2));
  float taper = pow(abs(x),1.38)*(1.10+.68*y)/breadth;
  float plume = fuel*stretch-taper-w.y;
  float tongues = (rip-.5)*1.84+(grain-.5)*.14;
  if(graphicFire()) tongues = (rip-.5)*1.64;
  float heat = plume + tongues;
  float vertical = smoothstep(-.05,.1,p.y)*(1.-smoothstep(.8,1.23,y));
  float opacity = smoothstep(-.075,.119,heat)*vertical*(1.-smoothstep(.94,1.13,abs(p.x)));
  return vec2(opacity, max(heat,0.));
}

vec3 burn(vec3 color,vec2 density,float heatScale) {
  float heat = density.y*heatScale;
  if (uStyle==STYLE_PIXEL) {
    // Cluster the tongues into distinct red, orange, gold and ivory shapes.
    // Routing density into the ramp avoids translucent fog in front of logs.
    float level = heat + .13*density.x;
    vec3 ink = vec3(.95,.145,.067);
    if(level>.14) ink=vec3(1.,.325,.045);
    if(level>.25) ink=vec3(1.,.545,.055);
    if(level>.365) ink=vec3(1.,.731,.112);
    if(level>.48) ink=vec3(1.,.89,.306);
    if(level>.69) ink=vec3(1.,.97,.656);
    if(level>.97) ink=vec3(1.,1.,.90);
    float alpha=floor(4.*sat((density.x-.19)*1.38)+.5)*.25;
    return mix(color,ink,alpha);
  }
  if (graphicFire()) {
    float alpha = smoothstep(.16,.49,density.x);
    float level = max(0.,heat + .146*density.x);
    float grain = rand4(gl_FragCoord.xy).r - .5;
    vec3 paint;
    if (uStyle==STYLE_PAPER) {
      // Offset rims give each cut shape a lit edge and a strip of shadow.
      float layer=min(level*3.48,3.85);
      vec3 cuts[4]=vec3[4](vec3(.912,.221,.085),vec3(1.,.47,.066),
                            vec3(1.,.735,.145),vec3(1.,.923,.53));
      float bevel=.136*exp(-fract(layer)*10.)-.192*exp((fract(layer)-1.)*9.);
      paint=cuts[int(layer)]*(1.+bevel)+.064*grain;
    } else if(uStyle==STYLE_GLASS) {
      float marble=value(gl_FragCoord.xy*.061+vec2(1.3,-.42*uTime));
      float band=min(3.7,level*3.57+.15*marble);
      float seam=1.-smoothstep(.008,.071,abs(fract(band+.5)-.5));
      vec3 glass[4]=vec3[4](vec3(1.,.094,.015),vec3(1.,.423,.014),
                             vec3(1.,.772,.04),vec3(1.,.977,.542));
      paint=glass[int(band)]*(.82+.38*marble)+.059*grain;
      paint=mix(paint,vec3(.15,.032,.044),seam*.84);
    } else {
      paint=mix(vec3(.906,.235,.063),vec3(.985,.542,.135),smoothstep(.228,.265,level));
      paint=mix(paint,vec3(1.,.813,.384),smoothstep(.502,.539,level));
      paint=mix(paint,vec3(1.,.927,.706),smoothstep(.788,.825,level));
      paint=mix(vec3(.192,.106,.107),paint,smoothstep(.272,.539,density.x))+.09*grain;
    }
    return mix(color,paint,alpha);
  }
  vec3 red = vec3(1.,.232,.013);
  vec3 gold = vec3(1.,.65,.127);
  vec3 hot = vec3(1.,.961,.631);
  vec3 flame = mix(red,gold,smoothstep(.0,.35,heat));
  flame = mix(flame,hot,smoothstep(.21,.75,heat));
  flame = mix(flame,vec3(1.,.999,.92),smoothstep(.76,1.19,heat));
  if(uStyle==STYLE_NEON) {
    flame=mix(vec3(.972,.006,.508),vec3(1.,.213,.206),smoothstep(.015,.35,heat));
    flame=mix(flame,vec3(1.,.675,.212),smoothstep(.17,.59,heat));
    flame=mix(flame,vec3(1.,.935,.738),smoothstep(.49,.91,heat));
    flame+=vec3(.16,.016,.31)*(1.-smoothstep(.016,.127,heat));
  }
  if(uStyle==STYLE_WASH) {
    float grain=rand4(gl_FragCoord.xy).r;
    float rim=1.-smoothstep(.0,.12,heat);
    flame=mix(flame,vec3(1.,.876,.715),.16)+.15*(grain-.5)-.11*rim;
    return mix(color,flame,pow(density.x,.81)*(.75+.23*grain));
  }
  if(uStyle==STYLE_OIL){
    flame = floor(flame*7.)/7.+vec3(.034,.038,.02);
    flame += (value(gl_FragCoord.xy*.45)-.5)*vec3(.19,.19,.1);
  }
  float absorption=clamp(density.x*(.58+.55*smoothstep(.0,.39,heat)),0.,1.);
  return color*(1.-absorption)+flame*density.x*1.04;
}

vec3 renderWorld(vec2 uv){
#ifdef HEARTH
  vec2 base = vec2(.493,.785);
  vec2 extent = vec2(.293,.71);
#else
  vec2 base = uTall?vec2(.5,.496):vec2(.501,.762);
  vec2 extent = uTall?vec2(.149,.185):vec2(.119,.456);
#endif
  float stoke=uPulse.w*smoothstep(.0,.17,uPulse.z)*exp(-1.48*uPulse.z);
  float strength = uPower/.65*(1.+.49*stoke);
  float t=uTime*.88;
  float bright = (.75+.26*uWeather.y+.23*uFlicker)*sqrt(strength);
  float height = max(.05, .23+.64*strength+.21*(uWeather.y-.05));
  vec2 p = (uv-base)*vec2(1.,-1.)/extent;
  p.y /= height;
  float x2=sq(p.x), y2=sq(p.y-.32);
  vec3 mask=region(uv);
  vec2 samplePos=uv;
  float hotAir=exp(-1.62*x2 - 2.85*sq(p.y-.88))*uMotion;
  if(hotAir>.005 && uStyle!=STYLE_PIXEL && !graphicFire()) {
    vec2 thermal=rand4(uv*vec2(92.,42.)+vec2(uSeed,t*17.)).rg-.5;
    samplePos += hotAir*thermal*vec2(.0031,.0027)*strength;
  }
  vec3 color=pic(samplePos);
#ifndef HEARTH
  color=water(uv,color,mask.r,.70,uDrift*.64);
  if(mask.r>.001) {
    float w=waves(uv,uDrift*.58);
    float reflection=exp(-sq(p.x*1.75+w*.91))*smoothstep(.02,.48,abs(w));
    color+=mask.r*reflection*(uStyle==STYLE_NEON?vec3(.57,.064,.30):vec3(.57,.195,.068))*bright;
  }
  // A veil of cool mist skims the tree line.
  float level = uTall?.331:.478;
  float fog=gauss(vec2((uv.x-.454)*3.6,(uv.y-level)*(uTall?97.:44.)));
  if (fog>.001) {
    float rolling=fbm(uv*vec2(10.,94.)+vec2(.046*uDrift,0.));
    color+=vec3(.315,.461,.555)*fog*pow(rolling,2.35)*.72;
  }
  if(uv.y<.31) {
    float sky=(1.-smoothstep(.085,uTall?.236:.17,uv.y))*range(.26,.77,.04,uv.x);
    color+=(.84*speck(uv*vec2(uTall?.562:1.777,1.),106.,.04,t)+meteor(uv))*sky;
  }
  vec2 lantern=uTall?vec2(.753,.413):vec2(.795,.613);
  float glitter=gauss((uv-lantern)*(uTall?vec2(24.,60.):vec2(42.,23.)));
  color+=vec3(1.,.45,.12)*glitter*(.14+.14*uFlicker);
  vec2 tent = (uv-(uTall?vec2(.837,.391):vec2(.898,.506)))*(uTall?vec2(8.,21.):vec2(11.,7.));
  color+=gauss(tent)*vec3(.085,.041,.008)*uFlicker*color.r;
#endif
  float light = exp(-.59*x2-.99*sq(p.y-.12));
  vec3 warmth=uStyle==STYLE_NEON ? vec3(1.,.058,.467):vec3(1.,.35,.062);
  color+=mask.b*warmth*bright*(.043+.13*color.r)*(.55+uFlicker)*(1.-mask.g*.79);
  color*=1.+mask.b*(uFlicker-.47)*.28;
  color+=warmth*light*bright*.142*(1.-mask.g*.79);
  // Individual coals brighten and cool, including when the flame dies away.
  if (mask.b>.03 && color.r>color.b+.13) {
    float coal=smoothstep(.26,.82,color.r-color.b)*mask.b;
    float oxygen=noise3(vec3(uv*vec2(83.,59.),t*1.43))-.5;
    color+=vec3(.31,.24,.045)*coal*oxygen*(.62+.47*bright);
  }
  if(abs(p.x)>1.8 || p.y < -.24 || p.y>2. || uPower<.001) return color;
  vec2 b=p;
  if(uStyle==STYLE_OIL) b+=(brush(uv,1.25)-uv)*vec2(1.,-1.)/extent*1.44;
  float glow=exp(-2.1*x2-3.45*y2);
  color+=(uStyle==STYLE_NEON?vec3(1.,.049,.35):vec3(1.,.294,.014))*glow*bright*.21*(1.-mask.g*.76);
  // Transparent, drifting combustion products above the fire.
  if (p.y>.52 && uStyle!=STYLE_PIXEL && !graphicFire()) {
    float smoke=turbulence(vec3(b*vec2(1.1,2.79)-vec2(0.,t*1.22),.21*t));
    color=mix(color,vec3(.555,.496,.48),.15*smoke*gauss((b-vec2(.05,.95))*vec2(1.16,2.4))*bright);
  }
  if (b.y>1.26 || b.y<-.1 || abs(b.x)>1.37) return color;
  float live = smoothstep(.01,.16,uPower);
  #ifdef HEARTH
    // The arch and the front bed of logs sit in front of the flame.
    float arch=.039+.67*sq(uv.x-.5);
    live*=smoothstep(arch,arch+.051,uv.y);
    vec2 behind=sheet(b,t,1.,1.88);
  #else
    vec2 behind=sheet(b,t,1.,1.28);
  #endif
  vec2 core=sheet(b*vec2(1.17,1.035)+vec2(.12,-.035),t*.88,4.1,.91);
  float occlusion=mask.g;
  #ifdef HEARTH
    float baseShade=1.-smoothstep(.488,.685,uv.y);
    occlusion=max(occlusion,.92*smoothstep(.541,.652,uv.y));
    behind.y*=mix(.14,1.,baseShade);
    core.y*=mix(.15,1.,baseShade);
  #else
    float baseShade=smoothstep(.055,.365,p.y*height);
    behind.y*=mix(.24,1.,baseShade);
    core.y*=mix(.26,1.,baseShade);
  #endif
  float occult=(1.-occlusion*.99)*smoothstep(-.038,.16,b.y)*mix(.28,1.,baseShade);
  behind.x*=live*occult;
  core.x*=live*occult;
  color=burn(color,behind,1.2);
  color=burn(color,core,1.61);
  #ifdef HEARTH
    vec2 third=sheet(vec2(b.x*1.04-.23,b.y*1.21),t*1.09,8.8,1.24);
    third.x*=live*occult*.8;
    third.y*=mix(.23,1.,baseShade);
    color=burn(color,third,1.35);
  #endif
  vec2 nearP = b;
  nearP.x+=.23*(value(vec2(2.,.55*t))-.5);
  nearP.y*=1.66+.22*uWeather.x;
  vec2 front=sheet(nearP,t*1.19,9.3,1.23);
  float openings=smoothstep(.26,.74,noise3(vec3(nearP.x*4.,nearP.y*.8,t*1.4)));
  front.x *= live*(.084+.86*openings)*(.87-.70*mask.g);
  #ifdef HEARTH
    front.y*=mix(.20,1.,baseShade);
    front.x*=mix(.09,1.,baseShade);
  #else
    front.y*=mix(.27,1.,baseShade);
    front.x*=mix(.42,1.,baseShade);
  #endif
  color=burn(color,front,1.23);
  // Fine tongues from separate pockets of fuel flicker across the split wood.
  float seam = abs(b.x)-.50+(value(vec2(t*.75,13.))-.5)*.37;
  float drift = (turbulence(vec3(b*vec2(5.1,4.6)-vec2(.0,t*4.1),t*1.3))-.5);
  float tongue = .34-abs(seam+drift*.7)*1.8-b.y*.69+drift*.53;
  float attack = smoothstep(.017,.10,b.y)*(1.-smoothstep(.36,.79,b.y));
  color=burn(color,vec2(smoothstep(-.03,.13,tongue)*attack*live*(.23+.67*openings)*(.57+.43*baseShade),tongue),1.94);
  float licks=range(-.03,.32,.07,b.y)*range(-.98,.98,.09,b.x);
  color+=vec3(.125,.036,.001)*licks*uFlicker*bright;
  return color;
}
