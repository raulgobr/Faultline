// All bay addresses, room masks and damage bits are the same in the merged
// towers and nearby physical panels. No extra geometry or render targets.
export const facades=`
// Integrate a narrow joint across the pixel. Just widening it with distance
// turns a curtain wall into a black grid when it reaches the next block.
float facadeLine(float d,float halfWidth,float aa){
  return clamp((d+halfWidth+aa)*.5/aa,0.,1.)-clamp((d-halfWidth+aa)*.5/aa,0.,1.);
}
// Integral of a repeating opening. Counting complete cells and both
// partial ends also covers pixels wider than one bay at grazing angles.
vec2 paneCoverage(vec2 p,vec2 width,vec2 dx){
  vec2 hi=p+.5*width+dx,lo=hi-2.*dx;
  vec2 total=(floor(hi)-floor(lo))*width+min(fract(hi),width)-min(fract(lo),width);
  return clamp(total/(2.*dx),0.,1.);
}
vec3 windowMaterial(vec3 V,vec3 N,vec3 diffuse,vec3 base,vec3 R,float shadowFactor){
  if(abs(face.z)<.8)return vec3(.32,.33,.33)*diffuse;
  float floorN=mod(floor(seed),64.)+floor(uv.y);
  bool lobby=floorN<.5;
  bool masonry=mod(floor(seed),128.)>=64.&&!lobby;
  bool stone=!lobby&&!masonry&&(id==12.||id==14.||id==11.);
  float count=masonry?2.:(id==10.||id==13.)?3.:id==15.?4.:2.;
  vec2 panelUV=fract(uv);
  vec2 cell=vec2(uv.x*count,uv.y);
  vec2 unit=fract(cell);
  vec2 dx=max(fwidth(cell)*.56,vec2(.0001));
  vec3 tangent=paneAxis,vertical=cross(N,tangent);
  float layoutKey=floor(seed/1024.);
  float layoutTurn=floor(layoutKey/4096.);
  float address=mod(layoutKey,4096.)-1.+floor(uv.x)*round(dot(tangent.xz,vec2(6.,1.)));
  vec2 bay=vec2(address,floorN);
  bool released=tint.a<0.;
  vec2 windowID=bay*vec2(count,1.)+vec2(floor(panelUV.x*count),0.);
  float variation=noise21(windowID);
  float suite=noise21(bay+17.7);
  float lot=floor(address/36.);
  float finish=noise21(vec2(lot,13.7));
  float facing=clamp(dot(N,V),0.,1.);
  float fres=pow(1.-facing,3.);
  float viewDistance=length(eye-w);
  float detail=1.-smoothstep(.085,.32,max(dx.x,dx.y));
  vec2 coord=released?local.xy:vec2(dot(w,tangent),w.y);

  // A small tilt and bow vary independently by sealed unit. Keep the sky
  // continuous across floors and soften the offsets only at grazing range.
  float drip=noise2(coord*vec2(.19,.035))-.36;
  vec2 bow=(unit-.5)*(.005+variation*.008);
  bow+=(vec2(variation,noise21(windowID*3.1))-.5)*.006+drip*.005;
  reflectNormal=normalize(N+(tangent*bow.x+vertical*bow.y)*detail);
  vec3 reflected=reflect(-V,reflectNormal);
  vec3 ref=environment(reflected,w,min(3.2,viewDistance*.009+dx.x*3.));

  // Trace only nearby interiors. The far view uses the same rear wall,
  // entrance height and power state. Neighboring offices share work hours.
  float motif=noise21(bay+vec2(.73,7.19));
  float index=mod(7.*lot+2.*mod(floor(address/6.),6.)+4.*mod(address,6.)+floorN*5.,9.);
  vec2 atlas=vec2(mod(index,3.),floor(index/3.));
  float lod=clamp(log2(max(.66,viewDistance*.139)),0.,4.7);
  float shift=noise21(vec2(lot,floorN)+.37);
  float lights=.68*noise21(bay+3.45)+.32*shift;
  float lit=smoothstep(.57,.74,lights+.155*climate.x+.094*climate.y);
  if(lobby)lit=max(lit,.53+.4*motif);
  float damage=floor(mod(seed,1024.)/128.);
  if(damage>.5||released)lit=0.;
  vec2 viewPlane=vec2(dot(V,tangent),dot(V,vertical));
  vec3 ray=vec3(-viewPlane*vec2(1.,1.3),max(.001,facing));
  float nearWeight=1.-smoothstep(15.+quality*9.,37.+quality*14.,viewDistance);
  vec3 interior=vec3(0.);
  if(nearWeight<1.){
    vec2 back=clamp((panelUV-.5)*.81+.5+.17*ray.xy/max(.25,facing),.026,.974);
    back.x=mix(back.x,1.-back.x,step(.49,motif));
    interior=roomImage(lobby,atlas,back,lod)*(.61+.39*facing);
  }
  if(nearWeight>0.){
    vec3 room=roomSurfaces(panelUV,ray,atlas,layoutTurn,suite,motif,lit,lod,lobby,masonry);
    interior=mix(interior,room,nearWeight);
  }
  float blindY=.93-.71*suite-.19*(variation-.5);
  float blind=smoothstep(blindY-dx.y,blindY+dx.y,unit.y)*step(.58,.7*motif+.3*variation);
  if(lobby||masonry)blind=0.;
  float slats=.9+.1*sin(unit.y*174.)*(1.-smoothstep(.007,.036,dx.y));
  vec3 lamp=mix(vec3(1.38,1.21,.96),vec3(1.18,1.24,1.26),motif);
  interior*=mix(vec3(.56,.69,.79),lamp,lit);
  if(tint.a>1.5 && face.z>.8){
    vec4 figure=occupant();
    figure.rgb*=mix(vec3(.7,.82,.99),vec3(1.14,1.02,.92),lit);
    interior=mix(interior,figure.rgb,figure.a*.984);
  }
  interior=mix(interior,vec3(.39,.412,.418)*slats*(.85+.28*lit),blind*.85);
  if(masonry){
    float curtain=step(.73,suite)*smoothstep(.09,.17,abs(unit.x-.5));
    interior=mix(interior,vec3(.47,.401,.335)*slats*(.64+.47*lit),curtain);
  }
  if(released)interior*=vec3(.51,.57,.62)*(.68+.32*suite);

  // Combine reflected and transmitted light in approximate linear space.
  // Retain a continuous reflection over blind edges. Shopfronts have a
  // clearer coating and a larger view of the street-facing displays.
  vec3 paneTint=stone||masonry?vec3(.32,.37,.4):base;
  vec3 coating=vec3(.56,.655,.705)+paneTint*.46;
  float mirror=(.71+.14*finish+.074*variation+.08*drip);
  float inside=.43+.19*nearWeight+.115*lit+.074*climate.x;
  if(lobby){inside=.9;mirror=.42;}
  if(masonry){inside=.71;mirror=.53;}
  vec3 reflection=ref*mix(coating*mirror,vec3(.958),fres);
  vec3 transmitted=interior*inside*(1.-fres);
  vec3 glass=sqrt(reflection*reflection+transmitted*transmitted);
  float glint=pow(max(0.,dot(reflected,sun)),230.);
  glass+=sunTint()*(climate.w*shadowFactor*glint)*(.56+.72*glint);
  if(damage>.5){
    // Radial fractures meet shorter, offset rings of delaminated glass.
    float center=.123+.746*suite;
    float setback=.017+.146*noise21(bay+9.36);
    vec2 origin=damage<1.5?vec2(-setback,center):damage<2.5?vec2(1.+setback,center):
      damage<3.5?vec2(center,.064-setback):vec2(center,.936+setback);
    vec2 p=(panelUV-origin)*vec2(1.3,1.);
    float distanceToHit=length(p);
    float debris=texture(asphalt,p*2.7).r-.35;
    vec2 stress=texture(turbulence,vec2(suite)+.73*p).rg-.5;
    p+=.068*stress+debris*.014;
    float angle=atan(p.y,p.x)*(2.74+1.93*suite)+suite*41.;
    float sector=noise21(vec2(floor(angle),suite));
    float spoke=abs(fract(angle)-.5)*distanceToHit*.29;
    float ring=abs(fract(length(p)*12.+sector*2.09+.469*angle)-.5)*.085;
    float crack=min(spoke,ring+.016*step(.47,sector));
    float px=max(.0004,dx.y*.851);
    float strength=1.-smoothstep(.086,.29+.483*sector,distanceToHit);
    float line=(1.-smoothstep(0.,.0016+px,crack))*min(1.,.0018/px);
    glass*=1.-strength*(.39+debris*.49);
    glass+=vec3(.44,.513,.54)*line*strength;
    glass+=vec3(.079,.097,.117)*strength*(.21+sector);
  }

  // Ray into the recess behind the front plane. Off-axis views expose
  // jambs and the upper face of the sill. All dimensions below are metres.
  vec2 span=vec2(5.2/count,4.);
  vec2 aa=span*dx;
  vec2 front=(unit-.5)*span;
  float pier=lobby?.057:masonry?.56:id==12.?.33:id==14.?.205:id==13.?.101:.034;
  float band=lobby?.193:masonry?.66:id==11.?.682:id==14.?.753:id==12.?.502:
             id==15.?.21:.303+.19*finish;
  float recess=lobby?.065:masonry?.215:stone?.19:id==13.?.096:.047;
  vec2 margin=vec2(pier,band);
  vec2 aperture=.5*span-margin;
  vec2 offset=viewPlane*(recess/max(.055,facing));
  vec2 rear=front-offset;
  vec2 faceGap=aperture-abs(front);
  vec2 rearGap=aperture-abs(rear);
  vec2 projected=max(vec2(0.),2.*aperture-abs(offset))/span;
  vec2 opening=paneCoverage(unit-.5,2.*aperture/span,dx);
  vec2 visible=min(opening,paneCoverage((front-.5*offset)/span,projected,dx));
  float mouth=opening.x*opening.y;
  float pane=visible.x*visible.y;
  vec3 trim=(id==13.?vec3(.64,.65,.636):vec3(.187,.202,.214))*diffuse+.077*ref;
  vec3 shell;
  if(masonry){
    vec3 bricks=texture(brick,coord*.265).rgb;
    shell=(bricks*(.41+base*1.25)+base*.19)*diffuse*1.14;
    float sash=facadeLine(rear.y,.029,aa.y)*detail;
    glass=mix(glass,vec3(.18,.161,.147)*diffuse,sash);
  }else if(stone){
    vec3 pigment=id==11.?vec3(.685,.656,.6):base;
    float aggregate=quality>.5?texture(concrete,coord*.244).r:.44;
    shell=pigment*diffuse*(.906+.105*suite+.152*(aggregate-.44)+drip*.24);
    if(id==11.)shell=mix(shell,trim,1.-opening.x);
    // Only the stonework carries expansion joints and rain streaks.
    float joint=max(facadeLine(.5*span.x-abs(front.x),.014,aa.x),
                    facadeLine(2.-abs(front.y),.016,aa.y));
    shell*=1.-joint*.42*detail;
  }else{
    // Opaque backing between floors. The panorama continues over this
    // section without leaking furniture and lights through the floor slab.
    vec3 enamel=paneTint*diffuse*(.27+.14*finish)+ref*coating*(.243+.13*fres);
    shell=lobby?trim:mix(trim,enamel,opening.x);
  }
  float jamb=step(rearGap.x,rearGap.y);
  vec3 side=mix(-sign(rear.y)*vertical,-sign(rear.x)*tangent,jamb);
  float sideSun=max(0.,dot(side,sun))*shadowFactor*climate.w*smoothstep(0.,.11,dot(N,sun));
  float skyFill=.39+.21*side.y;
  vec3 reveal=(masonry||stone?shell:trim)*skyFill+sunTint()*sideSun*(stone?.38:.19);
  // A darker gasket, directional bevel and lower drip edge restore depth
  // on a front-on view without adding new geometry to the physics world.
  float gasket=max(facadeLine(rearGap.x-.02,.02,aa.x),
                   facadeLine(rearGap.y-.026,.026,aa.y))*detail;
  float cavity=1.-smoothstep(.0,.224,min(rearGap.x,rearGap.y));
  glass*=1.-.24*cavity*detail;
  glass=mix(glass,trim*.48,gasket);
  float rail=0.;
  if(id==15.||lobby){
    rail=facadeLine(rear.y-.92,.029,aa.y)*detail;
    glass=mix(glass,trim,rail);
  }
  vec3 result=shell*(1.-mouth)+reveal*(mouth-pane)+glass*pane;
  float lip=facadeLine(front.y+aperture.y+.012,.018,aa.y)*opening.x;
  float bevel=facadeLine(faceGap.x+.011,.012,aa.x)*opening.y;
  result+=detail*(lip*(stone||masonry?.31:.18)+bevel*.12)*diffuse;
  result*=mix(.84,1.,smoothstep(0.,19.,w.y));
  reflectivity=(.152+.456*fres)*pane*(1.-max(rail,gasket))*(1.-blind*.29);
  if(masonry||lobby)reflectivity*=.59;
  return result;
}
`
