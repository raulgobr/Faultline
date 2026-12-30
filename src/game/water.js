// The packed turbulence texture has four different cell sizes. Work in a
// wind-aligned basis, using long, fast crests and progressively shorter,
// slower ripples. Mip filtering removes the small waves in distant pixels.
export const water=`
  }else if(id==4.){
    const mat2 wind=mat2(.826,-.564,.564,.826);
    vec2 sea=wind*w.xz;
    vec4 swell=texture(turbulence,sea*vec2(.023,.009)-time*vec2(.046,.002))-.5;
    vec2 crossSea=mat2(.928,.373,-.373,.928)*sea;
    vec4 ridges=texture(turbulence,crossSea*vec2(.106,.044)+swell.rg*.035-time*vec2(.108,.007))-.5;
    vec4 capillary=vec4(0.);
    if(quality>.5){
      capillary=texture(turbulence,sea*vec2(.51,.21)+ridges.gb*.046-time*vec2(.207,-.028))-.5;
    }
    float ripple=swell.g+.42*swell.r;
    float wave=ridges.b+.34*ridges.g;
    float chop=clamp(.5+ridges.a*.72+capillary.g*.58,0.,1.);
    vec2 slope=swell.gr*vec2(.121,.076)+swell.ab*vec2(.096,.067);
    slope+=ridges.gr*vec2(.161,.121)+ridges.ab*vec2(.114,.077);
    slope+=capillary.rg*vec2(.104,.072)+capillary.ba*vec2(.074,.05);
    slope=(slope*wind)*(.93+.19*climate.y+.34*swell.r);
    reflectNormal=N+vec3(slope.x,0.,slope.y);
    float foam=0.;
    for(int i=0;i<8;i++){
      vec4 f=ripples[i];
      if(f.w<=0.)break;
      vec2 delta=w.xz-f.xy;
      float radius=(.12+1.57*sqrt(f.z))*f.w+f.z*4.;
      if(dot(delta,delta)>(radius+4.)*(radius+4.))continue;
      float d=length(delta);
      float crest=d-radius+(.36*wave+.39*(chop-.5)+.46*ripple+.38*grain)*min(3.2,f.w);
      float edge=1.-smoothstep(.0,.4+.13*f.w,abs(crest));
      float life=1.-f.z;
      float froth=life*life*(1.-smoothstep(.0,radius,d))*(.36+1.2*chop);
      foam=max(foam,(edge*life+froth)*clamp(.24+.93*wave+.76*chop+.29*grain,0.,1.));
      reflectNormal.xz+=delta/max(d,.01)*.17*life*edge*sin(crest*2.7);
    }
    reflectNormal=normalize(reflectNormal);
    vec3 reflected=reflect(-V,reflectNormal);
    // At grazing angles a crest can face below the horizon. Sample the
    // sky above its neighbour while keeping the real ray for pier tests.
    vec3 skyRay=vec3(reflected.x,abs(reflected.y),reflected.z);
    vec3 ambient=panorama(skyRay,1.58+.88*climate.y);
    float grazing=1.-clamp(dot(V,reflectNormal),0.,1.);
    float fresnel=.022+.81*pow(grazing,5.);
    float directSun=shadowFactor*climate.w;
    vec3 body=mix(vec3(.073,.211,.232),vec3(.11,.189,.205),climate.y);
    body*=.84+.19*directSun-.1*climate.x+.24*ripple+.19*wave;
    // Approximate linear-light mixing for the display-coded panorama.
    c=sqrt(mix(body*body,ambient*ambient,fresnel));
    float sunPath=clamp(dot(reflected,sun),0.,1.);
    float sharp=1.-smoothstep(80.,290.,dist);
    c+=warmth*directSun*(.16*pow(sunPath,98.)+(.32+1.21*sharp)*pow(sunPath,1152.));
    c=quayLight(c,w,reflected,dist,chop);
    c=mix(c,vec3(.79,.858,.876)*(.74+.26*directSun),min(.9,foam));
    reflectivity=(.31+.42*fresnel)*max(.1,1.-foam);
`
