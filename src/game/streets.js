// Material branches for the city's existing surface pass. The road paint
// shares the asphalt's wheel paths and waterline, including on the spans.
export const streets = `
  }else if(id==2.||(id==17.&&seed==18.)||
           (id==18.&&w.y>0.&&w.y<.19&&N.y>.99)){
    bool paint=id==18.;
    bool deck=id==17.||(paint&&w.y>.09);
    vec2 grid=abs(mod(w.xz+28.,56.)-28.);
    bool avenue=deck?abs(w.x)<236.:grid.x<grid.y;
    float edge=avenue?grid.x:grid.y;
    float along=avenue?w.z:w.x;
    float lengthwise=deck?1.:smoothstep(5.4,8.5,max(grid.x,grid.y));
    float curb=lengthwise*smoothstep(5.95,7.23,edge);
    // Keep detail bound to a piece of deck as it departs the road plane.
    float level=deck?smoothstep(.935,.999,N.y):1.;
    vec2 p=mix(plane,w.xz,level);
    vec4 flow=texture(turbulence,mat2(.026,.013,-.013,.026)*p);
    vec3 chips=texture(asphalt,p*.176).rgb;
    float grit=chips.r-.35;
    // The inside and parking lanes have centres at 1.82 and 5.48 m.
    // Rubber and runoff collect in paired paths which fade at junctions.
    float lane=min(abs(edge-1.82),abs(edge-5.48));
    float path=abs(lane-.77+(flow.r-.5)*.25);
    float rubber=(1.-smoothstep(.055,.41,path))*lengthwise*level;
    float cut=abs(edge-3.52+(flow.b-.5)*.12+grit*.092);
    float joint=(1.-smoothstep(.005,.067,cut))*lengthwise*level;
    float rain=climate.z*level;
    float basin=dot(flow,vec4(.49,.26,.16,.09))+.15*curb+.049*rubber-.23*grit;
    float depth=basin-(.84-.344*rain);
    float pool=smoothstep(-.061,.051,depth)*min(1.,rain*2.);
    float film=rain*(.26+.26*flow.a)+pool*.6;
    float fresnel=pow(max(0.,1.-abs(dot(N,V))),2.7);
    float glint=.16+.84*fresnel;
    if(paint){
      // Aggregate shows through the white at worn edges and in wheel ruts.
      vec2 margin=min(uv,1.-uv);
      float fringe=1.-smoothstep(.002,.063,min(margin.x,margin.y));
      float pigment=smoothstep(.17,.315,chips.r-.057*fringe-.047*rubber+.13*(flow.a-.5));
      c=mix(chips*.83,base*(.914-.155*rubber+.43*grain),pigment)*diffuse;
      c*=1.-film*.23-joint*.125;
    }else{
      vec3 tar=mix(vec3(.332,.339,.349),vec3(.39,.386,.371),flow.r);
      tar+=.96*(chips-vec3(.35))+.49*grain;
      tar*=1.+.32*(flow.g-.5)+.19*(flow.b-.5)-.177*rubber-.21*curb-.29*joint;
      if(quality>.5&&!deck){
        // Occasional darker inlaid repairs with a narrow bitumen seal.
        // Work in signed lane coordinates to avoid mirrored patch pairs.
        vec2 strip=avenue?p:p.yx;
        vec2 interval=strip/vec2(3.5,9.7);
        float site=noise21(floor(interval));
        vec2 delta=abs(fract(interval)-.5)*vec2(3.5,9.7);
        vec2 bounds=delta-vec2(.89+.41*site,.68+1.79*fract(site*18.9));
        float lip=max(bounds.x,bounds.y)+.24*grit+.107*(flow.a-.5);
        float repair=lengthwise*step(.804,site)*(1.-smoothstep(37.,94.,dist));
        float inset=1.-smoothstep(-.025,.034,lip);
        float seal=1.-smoothstep(.0,.045,abs(lip));
        tar*=1.-repair*(.19*inset+.17*seal);
      }
      c=max(vec3(.064),tar)*diffuse*(1.-film*.419);
    }
    // A continuous film breaks up the reflected image. In deeper patches
    // water fills the pores, leaving a smoother and sharper reflection.
    vec2 slope=(flow.ba-.5)*mix(.088,.022,pool)+vec2(grain,grit)*mix(.26,.061,pool);
    reflectNormal=normalize(N+vec3(slope.x,0.,slope.y));
    vec3 reflected=reflect(-V,reflectNormal);
    float lobe=max(0.,dot(reflected,sun));
    float wetLight=film*(paint?.77:1.);
    reflectivity=wetLight*(.094+.574*glint);
    if(climate.z>.0){
      vec3 probe=environment(reflected,w,5.1-3.47*pool);
      c=mix(c,probe,wetLight*(.092+.424*glint));
    }
    c+=warmth*shadowFactor*climate.w*(.065*pow(lobe,22.)+.87*wetLight*pow(lobe,184.));
  }else if(id==1.||id==3.||id==16.||id==17.){
    vec4 aging=texture(turbulence,plane*vec2(.047,.036));
    vec3 cement=texture(concrete,plane*.265).rgb;
    float grit=dot(cement,vec3(.31,.53,.16))-.55;
    c*=clamp(1.+grain*.51+grit*1.14+.26*(aging.g-.5),.44,1.42);
    if(id==1.||id==17.){
      float drip=noise2(plane*vec2(.63,.08));
      float upright=1.-abs(N.y);
      float streak=smoothstep(.311,.43,drip+.074*(aging.r-.5));
      c*=1.+.153*(streak-.5)*upright;
      if(!torn){
        float splash=1.-smoothstep(.18,.79,w.y+.26*aging.b);
        c*=1.-upright*splash*(.184+.16*climate.z);
      }
      if((seed==4.||seed==1028.)&&abs(face.y)>.9){
        vec2 cell=plane*1.613;
        vec2 edge=min(fract(cell),1.-fract(cell));
        float gap=max(lineAA(edge.x,.008,fwidth(cell.x)),lineAA(edge.y,.008,fwidth(cell.y)));
        float weave=noise21(floor(cell));
        c*=face.y<0.?vec3(1.31,1.364,1.385):vec3(.824,.947,1.045);
        c*=.841+.209*weave-gap*.379;
        c+=vec3(.056,.05,.035)*smoothstep(.49,.74,weave);
      }
    }else{
      bool roof=id==16.;
      vec2 tile=plane/(roof?vec2(3.26,1.32):vec2(1.48));
      vec2 edge=min(fract(tile),1.-fract(tile));
      vec2 aa=max(vec2(.001),fwidth(tile)*.56);
      vec2 gap=(1.-smoothstep(.006-aa,.006+aa,edge))*min(vec2(1.),.009/aa);
      float joint=max(gap.x,gap.y);
      float panel=noise21(floor(tile));
      float seam=1.-smoothstep(.0,.052,min(edge.x,edge.y));
      float soil=smoothstep(.46,.79,aging.r+.24*(aging.a-.5));
      c*=1.+.166*(panel-.5)-.38*joint-.109*seam-.131*soil;
      if(roof){
        float streak=noise2(plane*vec2(.064,.63));
        c*=.95+.19*streak-.087*aging.b;
      }
      if(!roof){
        float stain=1.-smoothstep(6.99,9.3,min(abs(mod(w.x+28.,56.)-28.),abs(mod(w.z+28.,56.)-28.)));
        c*=.93-.16*stain*aging.b;
      }
      float wet=climate.z*smoothstep(.94,.997,N.y);
      float fresnel=pow(max(0.,1.-abs(dot(N,V))),3.);
      float puddle=smoothstep(.53,.706,aging.g+.23*soil+.046*seam-.22*grit);
      float cover=wet*(.21+.53*puddle);
      c*=1.-cover*.46;
      reflectivity=cover*(.09+.535*fresnel);
      if(climate.z>.0){
        vec2 slope=vec2(grain,grit)*(.21-.156*puddle);
        reflectNormal=normalize(N+vec3(slope.x,0.,slope.y));
        c=mix(c,environment(reflect(-V,reflectNormal),w,4.7-2.8*puddle),
          cover*(.064+.36*fresnel));
      }
      c+=warmth*climate.w*shadowFactor*(.034*pow(spec,12.)+.294*cover*pow(spec,81.));
    }
`

// Remaining marking materials include basketball courts, helipad paint,
// door mats, small reflective tabs and displaced bridge fragments.
export const markings = `
  }else if(id==18.) {
    float faded=smoothstep(.33,.51,noise2(plane*.48)+grain*.19);
    c*=.924+grain*.67-faded*.302;
    float wet=climate.z*smoothstep(.94,.999,N.y);
    c*=1.-.154*wet;
    reflectivity=wet*.19*pow(max(0.,1.-abs(dot(N,V))),3.);
`
