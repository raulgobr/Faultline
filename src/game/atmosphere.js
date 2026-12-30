// One panorama supplies sky, cloud structure and reflected light.
// A change of solar elevation remaps the bright patch around a fixed
// horizon. The same direction controls the three shadow projections.
export const atmosphere=`
const float pi=3.14159265;
vec2 sphereUV(vec3 d){
  return vec2(atan(d.x,-d.z)*.15915494+.466,asin(clamp(d.y,-1.,1.))*.31830989+.457);
}
vec3 sunTint(){
  return mix(vec3(1.,.959,.887),vec3(1.,.71,.421),climate.x);
}
vec3 panorama(vec3 d,float level){
  vec2 u=sphereUV(d);
  float daylight=1.-climate.x-climate.y;
  // The sun in the source is at (0.619, 0.570). Remap only the warm sky.
  // Daylight uses the unlit flanks for cloud definition at the horizon.
  float a=max(0.,dot(d,sun));
  float elevation=clamp(d.y,0.,1.);
  u.y+=climate.x*.036*smoothstep(0.,.24,elevation)*(1.-smoothstep(.32,.93,elevation));
  u.x+=.239*daylight+.124*climate.y;
  vec3 c=textureLod(sky,u,level).rgb;
  float edge=smoothstep(.42,.50,abs(fract(u.x)-.5));
  if(edge>0.)c=mix(c,textureLod(sky,vec2(1.-u.x,u.y),level).rgb,.5*edge);
  float lum=dot(c,vec3(.31,.59,.1));
  float haze=exp(-elevation*5.7);
  float solar=pow(a,15.);
  if(daylight>.5){
    vec3 clear=mix(vec3(.184,.453,.746),vec3(.796,.888,.966),pow(1.-elevation,3.8));
    float warm=clamp((c.r-c.b)*1.8,0.,1.);
    float clouds=smoothstep(.33,.86,lum+.083*warm+.116*elevation);
    c=mix(clear,vec3(.95,.976,1.)*(.46+.646*lum),clouds);
    c+=vec3(.25,.213,.169)*solar;
  }else if(climate.y>.5){
    // Use a second, wider bank of clouds to fill the openings in the first.
    vec3 high=textureLod(sky,vec2(u.x*2.+.13,.561+elevation*.27),level+1.4).rgb;
    float bank=dot(high,vec3(.27,.62,.11));
    c=mix(vec3(.164,.236,.297),vec3(.862,.899,.925),
      smoothstep(.30,.901,lum*.7+bank*.36))+.114*haze+solar*.121;
  }else{
    c*=vec3(1.09,.993,.94);
    c+=vec3(.226,.113,.034)*solar;
  }
  c=mix(c,mix(vec3(.78,.848,.903),vec3(.965,.76,.565),climate.x),
        .67*exp(-abs(d.y)*18.));
  float disk=smoothstep(.999918,.999979,a);
  // Let the core of the disk approach neutral white as it saturates.
  float aureole=pow(a,1800.);
  c+=mix(sunTint(),vec3(1.,.945,.84),.59)*climate.w*pow(a,193.)*.25;
  float flare=(1.-climate.y)*(.63*aureole+2.42*disk);
  return c+vec3(1.,.993,.965)*flare;
}
vec3 skyColor(vec3 d){return panorama(d,.25);}
vec3 filmLight(vec3 c){
  float peak=max(max(c.r,c.g),c.b);
  float x=max(0.,peak-.748);
  return c*((.748+x/(1.+3.6*x))/max(.748,peak));
}
`
