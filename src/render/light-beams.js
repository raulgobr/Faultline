// Lights with a direction: searchlights and head lamps. They follow the bulbs
// in the Lights block, see lights.js. The first half of this file is what they
// throw on surfaces, the second the cone that the misty air shows of them.
// Needs frameBlock, lightBlock and mathGLSL.
export const beamGLSL=`
// Share of light i that leaves the lamp towards a point. L leads to the lamp.
float lightCone(int i,vec3 L){
  vec4 beam=lightBeam[i];
  return beam.w<-1.?1.:smoothstep(beam.w,mix(beam.w,1.,.42),-dot(L,beam.xyz));
}
`
export const beamAirGLSL=`
// The cone is convex, so a view ray crosses it in one piece. A few samples in
// there are enough: only the distance to the lamp changes along the way.
vec3 beamAir(vec3 from,vec3 dir,float limit,float noise){
  vec3 sum=vec3(0.);
  for(int i=lightCount.z;i<lightCount.z+lightCount.w;i++){
    float glare=lightPower[i].w;
    vec4 beam=lightBeam[i];
    vec3 o=from-lightPlace[i].xyz;
    float reach=lightPlace[i].w,ahead=dot(o,beam.xyz),run=dot(dir,beam.xyz),cc=beam.w*beam.w;
    // Between the lamp and the end of the beam
    float start=0.,stop=limit;
    if(abs(run)<1e-4){if(ahead<0.||ahead>reach)continue;}
    else{
      float a=-ahead/run,b=(reach-ahead)/run;
      start=max(start,min(a,b));stop=min(stop,max(a,b));
    }
    float a=run*run-cc,b=ahead*run-dot(dir,o)*cc,c=ahead*ahead-cc*dot(o,o),d=b*b-a*c;
    if(d<=0.||abs(a)<1e-6)continue;
    float root=sqrt(d),near=(-b-root)/a,far=(-b+root)/a;
    if(a<0.){start=max(start,min(near,far));stop=min(stop,max(near,far));}
    else if(run>0.)start=max(start,max(near,far));
    else stop=min(stop,min(near,far));
    if(stop<=start)continue;
    float part_=0.;
    const int STEPS=8;
    for(int k=0;k<STEPS;k++){
      vec3 x=o+dir*mix(start,stop,(float(k)+noise)/float(STEPS));
      float r2=dot(x,x),away=sqrt(r2);
      part_+=smoothstep(beam.w,mix(beam.w,1.,.6),dot(x,beam.xyz)/away)*sq(1.-sq(min(1.,away/reach)))/(r2+3.);
    }
    // Drops throw most of the light forward: a beam that points at the eye glares.
    float along=-run,phase=.3+1.4*pow(max(0.,.5+.5*along),6.);
    sum+=lightPower[i].rgb*(glare*phase*part_*(stop-start)/float(STEPS));
  }
  return sum*mix(1.,1.7,hour.y);
}
`
