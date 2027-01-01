import {LIVERIES,PAINT,REGION as R,REGISTRATIONS,TYPES} from '../../game/airliner-types.js'
import {movers,reachAt,section,shapeOf} from '../../game/airliner-shape.js'
import {inscriptions} from '../../game/labels.js'

// The painted skin of the airliners: liveries, lettering, rows of windows, doors,
// seams and rivets, all worked out per pixel in the metres of the plane. So a plane has
// one mesh for all airlines, and its windows are as sharp from two metres as they are
// calm from two kilometres. A painted corner brings [region, place] as its texture
// coordinates, see REGION in airliner-types.js. Needs finish.js.
const types=Object.values(TYPES),looks=Object.values(LIVERIES),num=x=>{const v=+x.toFixed(4);return Number.isInteger(v)?v+'.':String(v)}
const linear=n=>[n>>16&255,n>>8&255,n&255].map(v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})
const table=(kind,name,rows)=>`const ${kind} ${name}[${rows.length}]=${kind}[${rows.length}](${rows.map(r=>kind+'('+r.map(num)+')').join(',')});`
const list=(name,rows)=>`const float ${name}[${rows.length}]=float[${rows.length}](${rows.map(num)});`
const COLOURS=['hull','belly','tail','mark','accent','engine','letters'],DOORS=4,HOLDS=3
const level=t=>t.sill+(t.r>2.4?1.12:t.r>1.3?1.02:.82)
// Rows of windows: metres up along the skin, from, to, distance between two.
const cabin=t=>{
  if(t.cargo)return [0,0,0,1]
  const {nose,tail}=shapeOf(t.id),from=-t.long/2+nose[0]*(t.id==='heavy'?.92:1.12),to={bizjet:1.6,regional:7,narrow:9.4,wide:t.long*.265,heavy:t.long*.25}[t.id]
  return [reachAt(t.id,level(t)),from,to,t.id==='bizjet'?1.05:t.propellers?.78:.533]
}
const upper=t=>t.id==='heavy'?[reachAt('heavy',8.72),-t.long*.36,8.6,.533]:[0,1,0,1]
const doorRow=t=>{
  const seen=new Set(),out=[]
  for(const [z,side,w,h] of t.doors){
    const both=t.doors.some(d=>d[0]===z&&d[1]!==side)
    if(seen.has(z))continue
    seen.add(z)
    const u0=reachAt(t.id,t.sill),u1=reachAt(t.id,t.sill+h*.97)
    out.push([z,w*.5,(u0+u1)/2,(both?10:0)+side*(u1-u0)*.5])
  }
  while(out.length<DOORS)out.push([999,0,0,10])
  return out
}
const holdRow=t=>{
  const out=t.holds.map(([z,w,h])=>{const u0=reachAt(t.id,t.hold),u1=reachAt(t.id,t.hold+h);return [z,w*.5,(u0+u1)/2,(u1-u0)*.5]})
  if(t.bay){const u0=reachAt(t.id,t.sill),u1=reachAt(t.id,t.sill+t.bay[2]*.98);out.push([t.bay[0],t.bay[1]*.5,(u0+u1)/2,-(u1-u0)*.5])}
  while(out.length<HOLDS)out.push([999,0,0,1])
  return out
}
// Where the name of the airline stands: from, height, foot of the letters.
const titleOf=t=>{
  const {nose}=shapeOf(t.id),tall={bizjet:.44,regional:.64,narrow:1.14,wide:1.66,heavy:1.8}[t.like??t.id]
  return [-t.long/2+nose[0]*(t.id==='heavy'?1.3:1.42),tall,t.cargo?reachAt(t.id,t.axis+t.tall*.1):reachAt(t.id,level(t))+(t.id==='heavy'?.42:.34),t.cargo?1.35:1]
}
// The registration: from, foot, height, width.
const markOf=t=>{
  const tall={bizjet:.3,regional:.34,narrow:.46,wide:.66,heavy:.74}[t.model],z={bizjet:3.1,regional:8.35,narrow:11.25,wide:19.9,heavy:21}[t.model]
  return [z,reachAt(t.id,t.sill+(t.id==='bizjet'?.62:.86)),tall,tall*3.9]
}
const finOf=t=>{const [a,b]=shapeOf(t.id).fin;return [a[3],b[3]-a[3],a[1]+a[2]*.5,b[1]+b[2]*.5]}
const hingeOf=t=>movers(t.id).find(m=>m.id==='rudder').at
const row=word=>{const i=inscriptions.indexOf(word);return i<0?0:i}

export const airlinerGLSL=`
${table('vec3','linerPaint',looks.flatMap(l=>COLOURS.map(c=>linear(l[c]))))}
${table('vec4','linerHull',types.map(t=>{const s=section(t.id,0);return [s.yc,t.r,s.down,t.long*.5-shapeOf(t.id).tail[0]]}))}
${table('vec4','linerCabin',types.map(cabin))}
${table('vec4','linerUpper',types.map(upper))}
${table('vec4','linerDoor',types.flatMap(doorRow))}
${table('vec4','linerHold',types.flatMap(holdRow))}
${table('vec4','linerTitle',types.map(titleOf))}
${table('vec4','linerMark',types.map(markOf))}
${table('vec4','linerFin',types.map(finOf))}
${table('vec3','linerRudder',types.map(hingeOf))}
${list('linerWord',looks.map(l=>row(l.name)))}
${list('linerSpread',looks.map(l=>l.name.length*.66))}
${list('linerNumber',REGISTRATIONS.map(row))}
bool airlinerPart(){return id==0.&&seed>=${PAINT.CODE}.&&seed<${PAINT.CODE+PAINT.LOOKS*PAINT.TYPES*REGISTRATIONS.length}.;}
float linerBox(vec2 p,vec2 half_,float r){vec2 d=abs(p)-half_+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float inked(float d,float px){return 1.-smoothstep(-px*.6,px*.6,d);}
// A line of the lettering at st, 0 to 1 over the word. Its steps per pixel go to the
// card, which takes many samples along thin pixels: a name stays sharp when one looks
// along the hull. From close by the edge is drawn finer than the mask has it.
float linerLetters(float line,vec2 st,vec2 dx,vec2 dy){
  if(min(st.x,st.y)<0.||max(st.x,st.y)>1.)return 0.;
  float rows=float(textureSize(labels,0).y)/32.,texels=max(length(dx*vec2(384.,32.)),length(dy*vec2(384.,32.)));
  float m=textureGrad(labels,vec2(st.x,(clamp(st.y,.03,.97)+line)/rows),dx/vec2(1.,rows),dy/vec2(1.,rows)).r;
  float soft=clamp(texels*.5,.14,1.);
  return clamp((m-mix(.42,.5,soft))/soft+.5,0.,1.);
}
vec3 linerColour(int look,int which){return linerPaint[look*${COLOURS.length}+which];}
// The shapes on the hull. t runs from 0 at the nose to 1 at the tail, h is the height
// over the widest line in radii, e the width of a soft edge in the same measure.
vec3 linerFigure(int look,float t,float h,float e){
  vec3 hull=linerColour(look,0),belly=linerColour(look,1),tail=linerColour(look,2),mark=linerColour(look,3),accent=linerColour(look,4),c=hull;
  if(look==0){
    // A wave that lifts from the belly to the tail, with a yellow crest.
    float line=-.56+.035*sin(t*17.)+2.4*pow(smoothstep(.5,.95,t),1.75);
    c=mix(c,accent,inked(h-line-.115,e));
    c=mix(c,belly,inked(h-line,e));
  }else if(look==1){
    float line=-.5;
    c=mix(c,belly,inked(h-line,e));
    // Three breakers run towards the tail.
    float s=(t-.735-h*.045)*13.;
    c=mix(c,accent,inked(.42-abs(s-.25)-.1*sin(h*5.),e*2.)*0.+smoothstep(-e*2.,e*2.,s+.16*sin(h*5.)));
    c=mix(c,mark,smoothstep(-e*2.,e*2.,s-.42+.16*sin(h*5.+.7)));
    c=mix(c,tail,smoothstep(-e*2.,e*2.,s-.72+.16*sin(h*5.+1.4)));
  }else if(look==2){
    c=mix(c,belly,inked(h+.62,e));
    // The points of a crown, gold in front of purple.
    float tooth=abs(fract(h*1.35+.12)-.5)*2.,edge=t-.70-.075*tooth;
    c=mix(c,mark,smoothstep(-e*.2,e*.2,edge+.012));
    c=mix(c,tail,smoothstep(-e*.2,e*.2,edge-.006));
  }else if(look==3){
    c=mix(c,belly,inked(h+.48,e));
    float s=(t-.60-h*.055)/.062,bar=smoothstep(0.,1.,1.);
    if(s>-.2&&s<3.3){float q=fract(s);bar=smoothstep(-e*2.,e*2.,q-.06)*smoothstep(-e*2.,e*2.,.62-q)*step(0.,s)*step(s,3.);c=mix(c,s<1.?accent:tail,bar);}
    c=mix(c,tail,smoothstep(-e*.2,e*.2,t-.815-h*.055));
  }else if(look==4){
    // Night above, the last light in lines that rise to the tail.
    float line=-.42+1.9*pow(smoothstep(.38,1.,t),2.);
    c=mix(c,belly,inked(h+.6,e));
    float d=h-line;
    c=mix(c,mark,inked(abs(d-.12)-.05*smoothstep(.02,.4,t),e));
    c=mix(c,accent,inked(abs(d+.03)-.06*smoothstep(.02,.4,t),e));
    c=mix(c,accent*.45,inked(abs(d+.22)-.08*smoothstep(.1,.5,t),e));
  }else{
    // Circles of longitude around a point below the tail.
    vec2 q=vec2((t-.985)*9.4,h*1.02+.55);
    float r=length(q);
    c=mix(c,mark,inked(abs(r-3.05)-.05,e));
    c=mix(c,accent,inked(abs(r-2.72)-.115,e));
    c=mix(c,tail,inked(r-2.36,e));
    c=mix(c,vec3(.62,.66,.67),inked(h+.72,e));
  }
  return c;
}
// The shapes on the fin: x across from the leading edge, y up, both from 0 to 1.
vec3 linerEmblem(int look,vec2 p,float e){
  vec3 tail=linerColour(look,2),mark=linerColour(look,3),accent=linerColour(look,4),c=tail;
  vec2 q=vec2((p.x-.5)*(1.-.52*p.y),p.y-.5);
  if(look==0){
    // A gull of three strokes.
    for(float i=0.;i<3.;i++){
      vec2 a=q-vec2(-.03+i*.05,.22-i*.2);
      float bow=a.y-.30*a.x-1.5*a.x*a.x+.05;
      c=mix(c,i==1.?accent:mark,inked(abs(bow)-.052*(1.-smoothstep(.12,.36-.03*i,abs(a.x))),e)*step(abs(a.x),.36));
    }
  }else if(look==1){
    float v=p.y*3.2-.35*p.x,w=v+.16*sin(p.x*7.+p.y*3.);
    float band=abs(fract(w)-.5);
    c=mix(c,mark,inked(band-.13,e*3.2)*step(.2,v)*step(v,2.75));
    c=mix(c,accent,smoothstep(-e,e,.13-p.y+.05*sin(p.x*7.)));
  }else if(look==2){
    // A crown: a band with three points and three balls.
    float point=abs(fract((q.x+.24)/.16)-.5)*2.,top=.02+.17*(1.-point);
    float crown=max(max(q.y-top,-.13-q.y),abs(q.x)-.24);
    c=mix(c,mark,inked(crown,e));
    c=mix(c,tail,inked(abs(q.y+.065)-.012,e)*step(abs(q.x),.24));
    for(float i=-1.;i<=1.;i++)c=mix(c,mark,inked(length((q-vec2(i*.16,.245)))-.032,e));
    c=mix(c,accent,smoothstep(-e,e,p.y-.9)+smoothstep(-e,e,.1-p.y));
  }else if(look==3){
    // A beam of iron.
    float d=min(max(abs(q.x)-.075,abs(q.y)-.26),max(abs(q.x)-.2,abs(abs(q.y)-.225)-.05));
    c=mix(c,mark,inked(d,e));
    c=mix(c,accent,smoothstep(-e,e,.07-p.y));
  }else if(look==4){
    // The sun has gone down behind bands of cloud.
    float v=p.y+.08*p.x,s=pow(clamp(v,0.,1.),.8)*6.5,k=floor(s),f=fract(s);
    vec3 glow=mix(accent*.5,accent,smoothstep(0.,3.,k));
    glow=mix(glow,mark,smoothstep(2.,5.,k));
    c=mix(tail,glow,smoothstep(-e*6.,e*6.,f-.12-.075*k)*step(k,5.5));
    c=mix(c,vec3(.9,.72,.5),inked(length(vec2(q.x+.02,q.y+.12))-.15,e)*step(.5,1.-step(q.y,-.12)));
  }else{
    vec2 a=vec2(p.x-1.15,p.y-.12);
    float r=length(a*vec2(.8,1.15));
    for(float i=0.;i<5.;i++)c=mix(c,i<1.?accent:mark,inked(abs(r-.34-i*.145)-(.045-.006*i),e));
  }
  return c;
}
// Joints of the sheets and the rivets beside them. d: metres to the joint, along: metres
// along it.
void linerJoint(inout Surface s,float d,float along,float px,float strong){
  float line=lineAA(d,.0034,px);
  float dots=length(vec2(abs(abs(d)-.021),(fract(along/.027)-.5)*.027))-.0034,seen=resolved(.027,px);
  s.albedo*=(1.-.55*line*strong)*(1.-.22*inked(dots,px)*seen);
  s.ao*=1.-.35*line*strong;
}
void linerGlass(inout Surface s,vec2 q,float key,float cover,float px){
  // Glass with a blind behind it, drawn as far down as somebody liked.
  float blind=key<.55?-1.:key<.75?.35:key<.88?.62:1.1,drawn=smoothstep(-px,px,q.x-(.17-blind*.36)-1e-4);
  vec3 to=inPart(-V);
  vec3 room=mix(vec3(.012,.0135,.016),vec3(.42,.38,.31),drawn);
  s.albedo=mix(s.albedo,room,cover);
  s.rough=mix(s.rough,mix(.05,.12,drawn),cover);
  s.f0=mix(s.f0,.085,cover);
  float night=max(nightTime(),climate.y*.35),lit=step(.18,fract(key*7.31));
  s.emit+=vec3(1.,.72,.42)*cover*night*lit*mix(1.5,.28,drawn)*(.65+.35*smoothstep(-.17,.12,q.x));
}
void linerSkin(inout Surface s,int look,int type,int number,vec3 at,float px){
  vec4 hull=linerHull[type],cabin=linerCabin[type],upper=linerUpper[type],title=linerTitle[type];
  float u=uv.y,side=at.x<0.?-1.:1.,h=(at.y-hull.x)/hull.y,t=at.z/size.z+.5,e=px/hull.y;
  vec3 c=linerFigure(look,t,h,e);
  // The name reads from nose to tail on the left, from tail to nose on the right.
  float tall=title.y*(look==4?1.35:1.)*title.w,wide=min(linerSpread[look]*tall,size.z*.42),foot=title.z-(look==4?tall*.52:0.);
  vec2 st=vec2(side<0.?(at.z-title.x)/wide:1.-(at.z-title.x)/wide,(u-foot)/tall);
  vec2 dx=vec2(dFdx(at.z),dFdx(u)),dy=vec2(dFdy(at.z),dFdy(u));
  if(abs(at.z-title.x-wide*.5)<wide*.6)c=mix(c,linerColour(look,6),linerLetters(linerWord[look],st,dx/vec2(wide,tall),dy/vec2(wide,tall)));
  // The registration stands behind the last door, light on dark or dark on light.
  vec4 mark=linerMark[type];
  st=vec2(side<0.?(at.z-mark.x)/mark.w:1.-(at.z-mark.x)/mark.w,(u-mark.y)/mark.z);
  if(abs(at.z-mark.x-mark.w*.5)<mark.w*.6){
    vec3 ground=linerFigure(look,(mark.x+mark.w*.5)/size.z+.5,(mark.y+mark.z*.5)/hull.y,.01);
    c=mix(c,luma(ground)>.2?vec3(.03,.035,.045):vec3(.78),linerLetters(linerNumber[number],st,dx/mark.wz,dy/mark.wz));
  }
  s.albedo=c;
  // Sheets of three to five metres around the hull, lap joints along it.
  float step_=size.z/15.,cell=floor(at.z/step_),jz=abs(at.z-(floor(at.z/step_+.5))*step_);
  linerJoint(s,jz,u,px,1.);
  float r=hull.y;
  float ju=min(min(abs(u-r*.98),abs(u-r*.42)),min(abs(u+r*.36),abs(u+r*.92)));
  linerJoint(s,ju,at.z,px,.8);
  // Every sheet is a little hollow between its frames.
  vec3 wave=vec3(0.,sin(u*9.4)*.35,sin(at.z*11.8+cell*2.))*.0042*resolved(.6,px);
  relief(s,wave);
  s.albedo*=.975+.05*hash12(vec2(cell,floor(u/r*1.7)));
  // Windows.
  float gap=9.;
  for(int i=0;i<${DOORS};i++)gap=min(gap,abs(at.z-linerDoor[type*${DOORS}+i].x)-linerDoor[type*${DOORS}+i].y);
  for(int k=0;k<2;k++){
    vec4 row=k==0?cabin:upper;
    if(row.z<=row.y||at.z<row.y||at.z>row.z||abs(u-row.x)>.42)continue;
    float n=floor((at.z-row.y)/row.w),zc=(fract((at.z-row.y)/row.w)-.5)*row.w,big=row.w>.7?1.32:1.;
    bool door=abs(gap)<9.&&gap<.2-abs(zc)*0.+(.5*row.w-abs(zc))*0.;
    if(k==0&&door)continue;
    // The windows whose middle is too close to a door are left out as a whole.
    float mid=row.y+(n+.5)*row.w,near_=9.;
    for(int i=0;i<${DOORS};i++)near_=min(near_,abs(mid-linerDoor[type*${DOORS}+i].x)-linerDoor[type*${DOORS}+i].y);
    if(k==0&&near_<.26)continue;
    vec2 q=vec2(u-row.x,zc),half_=vec2(.175,.12)*big;
    float d=linerBox(q,half_,.1*big),seen=resolved(row.w*.62,px),key=hash12(vec2(n*3.1+side*7.,float(k)*5.+float(number)));
    float pane=mix(inked(abs(q.x)-half_.x,px)*(half_.y*1.75/row.w),inked(d,px),seen);
    float frame=inked(d-.034,px)*seen*(1.-pane);
    s.albedo=mix(s.albedo,mix(s.albedo,vec3(.55,.56,.57),.75),frame);
    s.rough=mix(s.rough,.34,frame);
    s.ao*=1.-.4*inked(abs(d-.004)-.005,px)*seen;
    linerGlass(s,q/big,key,pane,px);
  }
  // Doors: the gap, a rim, a strip in a contrasting colour that rescuers look for.
  for(int i=0;i<${DOORS+HOLDS};i++){
    bool cargo=i>=${DOORS};
    vec4 o=cargo?linerHold[type*${HOLDS}+i-${DOORS}]:linerDoor[type*${DOORS}+i];
    if(abs(at.z-o.x)>o.y+.4)continue;
    float way=cargo?(o.w>0.?1.:-1.):abs(o.w)>5.?side:sign(o.w),high=cargo?abs(o.w):abs(o.w)>5.?abs(o.w-10.*sign(o.w)):abs(o.w);
    if(way!=side)continue;
    vec2 q=vec2(u-o.z,at.z-o.x);
    float d=linerBox(q,vec2(high,o.y),cargo?.1:.17);
    vec3 strip=luma(s.albedo)>.3?vec3(.2,.22,.24):vec3(.6);
    s.albedo=mix(s.albedo,strip,inked(abs(d-.075)-.021,px)*(cargo?.55:.9));
    s.albedo=mix(s.albedo,vec3(.012),inked(abs(d)-.0075,px)*.92);
    s.ao*=1.-.6*inked(abs(d)-.012,px);
    if(cargo){
      // Arrows and rows of latches.
      s.albedo=mix(s.albedo,vec3(.4,.025,.02),inked(linerBox(vec2(q.x+high*.86,abs(q.y)-o.y*.6),vec2(.035,.12),.01),px)*.9);
      continue;
    }
    float pane=inked(linerBox(q-vec2(high*.42,0.),vec2(.15,.105),.09),px);
    s.albedo=mix(s.albedo,vec3(.5),inked(linerBox(q-vec2(high*.42,0.),vec2(.19,.145),.12),px)*.7);
    linerGlass(s,q-vec2(high*.42,0.),.2,pane,px);
    s.albedo=mix(s.albedo,vec3(.4,.025,.02),inked(linerBox(q-vec2(-high*.02,o.y*.44),vec2(.16,.016),.006),px)*.8);
  }
  // Dirt: under the belly, in runs down from the joints, soot at the tail.
  float cloud=grain3(vec3(at.x*.9,at.y*.9,at.z*.35)).x,streak=grain3(vec3(at.x*7.+u*5.,at.y*3.,at.z*.42)).x,run=grain3(vec3(at.z*13.,u*.8,side*3.)).x;
  float low=smoothstep(-.35,-1.,h),film=low*(.16+.34*smoothstep(.42,.8,streak))+.055*smoothstep(.55,.85,run)*smoothstep(1.,.2,abs(h))*smoothstep(.35,.7,cloud)*smoothstep(.12,.24,t);
  film+=smoothstep(.965,1.,t)*.75*(.6+.5*streak)+exp(-jz/.05)*.05+low*exp(-jz/.12)*.12;
  s.albedo=mix(s.albedo,vec3(.075,.068,.058),clamp(film,0.,.8));
  s.rough=.23+.1*cloud+.35*clamp(film,0.,.8);
}
void linerWing(inout Surface s,vec3 at,bool plain,float px){
  float c=uv.y,span=abs(at.x);
  bool top=face.y>0.;
  s.albedo=top?vec3(.47,.485,.49):vec3(.56,.57,.57);
  float cloud=grain3(vec3(at.x*.7,1.,at.z*.7)).x,streak=grain3(vec3(at.x*6.5,2.,at.z*.45)).x;
  s.albedo*=.93+.14*cloud;
  s.rough=.31+.12*cloud;
  float wide=size.x/34.,cell=floor(span/wide),d=abs(span-floor(span/wide+.5)*wide);
  linerJoint(s,d,at.z,px,step(.1,c)*step(c,.68));
  float chord=max(length(vec2(dFdx(at.z),dFdy(at.z)))/max(length(vec2(dFdx(c),dFdy(c))),1e-6),.2);
  for(int i=0;i<4;i++){float k=i==0?.135:i==1?.33:i==2?.52:.665;linerJoint(s,abs(c-k)*chord,span,px,plain||i<3?1.:.4);}
  s.albedo*=.965+.07*hash12(vec2(cell,floor(c*5.)));
  if(plain){
    // From further away the edges of flaps, slats and spoilers are lines.
    float cut=max(lineAA(abs(c-.82)*chord,.012,px)*(top?1.:0.),lineAA(abs(c-.66)*chord,.012,px));
    s.albedo*=1.-.5*cut;
    float rib=abs(fract(span/(size.x*.062))-.5)*size.x*.062;
    s.albedo*=1.-.45*lineAA(size.x*.031-rib,.012,px)*step(.66,c);
  }
  // The leading edge stays bare for the hot air that melts the ice.
  float bare=1.-smoothstep(.034,.034+max(px/chord,.002),c);
  if(bare>.5){s.albedo=vec3(.62,.63,.64)*(.9+.15*cloud);s.metal=1.;s.rough=.24+.1*streak;}
  if(top){
    // Where people may walk: a line around it, and a rough dark mat at the root.
    float edge=min(abs(c-.2),abs(c-.6))*chord,in_=step(.2,c)*step(c,.6)*step(span,size.x*.3);
    s.albedo=mix(s.albedo,vec3(.03),lineAA(edge,.016,px)*step(span,size.x*.3)*.85);
    s.albedo=mix(s.albedo,vec3(.1),in_*step(span,size.x*.062+.6)*.75);
  }
  float dirt=smoothstep(.45,.85,streak)*(top?.14:.24)+smoothstep(.6,1.,c)*.10;
  s.albedo=mix(s.albedo,vec3(.09,.082,.07),dirt*step(bare,.5));
}
void linerCowl(inout Surface s,int look,float px){
  float t=uv.y,cloud=grain3(local*2.1).x,streak=grain3(vec3(atan(local.y,local.x)*7.,t*2.,3.)).x;
  vec3 c=linerColour(look,5);
  if(look==2)c=mix(c,linerColour(look,3),inked(abs(t-.27)-.035,px));
  if(look==0)c=mix(c,linerColour(look,4),inked(abs(t-.2)-.018,px));
  if(look==5)c=mix(c,linerColour(look,3),inked(abs(t-.24)-.02,px));
  if(look==1)c=mix(c,linerColour(look,3),inked(abs(t-.24+.02*sin(atan(local.y,local.x)*6.))-.02,px));
  s.albedo=c*(.95+.1*cloud);
  s.rough=.24+.1*cloud;
  // Warning of the suction, in red around the lip.
  s.albedo=mix(s.albedo,vec3(.45,.03,.02),inked(abs(t-.335)-.006,px)*.9);
  float film=smoothstep(.55,1.,t)*(.25+.5*smoothstep(.4,.8,streak))+smoothstep(-.6,-1.,normalize(local.xy+1e-5).y)*.3*streak;
  s.albedo=mix(s.albedo,vec3(.06,.055,.05),clamp(film*.75,0.,.75));
  s.rough+=.25*film;
}
void airlinerSurface(inout Surface s){
  float code=seed-${PAINT.CODE}.;
  int look=int(mod(code,${PAINT.LOOKS}.)),type=int(mod(floor(code/${PAINT.LOOKS}.),${PAINT.TYPES}.)),number=int(floor(code/${PAINT.LOOKS*PAINT.TYPES}.));
  float region=uv.x,px=pixelSize();
  bool loose=size.x==size.z;
  vec3 at=local+vec3(0.,size.y*.5,0.);
  s.f0=.046;
  if(region<${R.HULL}.5){linerSkin(s,look,type,number,at,px);return;}
  if(region<${R.WING}.9){linerWing(s,at,region>${R.WING}.1,px);return;}
  if(region<${R.FIN}.5){
    vec4 fin=linerFin[type];
    if(loose)at=local+linerRudder[type];
    float v=(at.y-fin.x)/fin.y,cloud=grain3(at*.9).x,streak=grain3(vec3(at.y*7.,at.z*.6,1.)).x;
    float c=uv.y>1.5?.5:uv.y;
    s.albedo=linerEmblem(look,vec2(c,v),px/fin.y)*(.96+.08*cloud);
    s.rough=.23+.1*cloud;
    float every=fin.y/6.;
    linerJoint(s,abs(at.y-floor(at.y/every+.5)*every),at.z,px,.8);
    if(uv.y<1.5&&!loose){float chord=max(length(vec2(dFdx(at.z),dFdy(at.z)))/max(length(vec2(dFdx(c),dFdy(c))),1e-6),.2);linerJoint(s,abs(c-.13)*chord,at.y,px,.8);linerJoint(s,abs(c-.4)*chord,at.y,px,.5);s.albedo*=1.-.5*lineAA(abs(c-.68)*chord,.012,px);}
    s.albedo=mix(s.albedo,vec3(.07,.064,.056),.14*smoothstep(.5,.85,streak));
    // Lamps on the tailplane light the emblem at night.
    s.emit+=s.albedo*.5*nightTime()*step(abs(N.y),.7);
    return;
  }
  float cloud=grain3(local*1.1).x,streak=grain3(vec3(local.x*7.,local.y*3.,local.z*.5)).x;
  s.rough=.26+.12*cloud;
  if(region<${R.TAIL}.5){
    s.albedo=vec3(.55,.56,.565)*(.94+.12*cloud);
    if(!loose){linerJoint(s,abs(abs(at.x)-floor(abs(at.x)/.9+.5)*.9),at.z,px,.7);if(uv.y<.04){s.metal=1.;s.albedo=vec3(.62);s.rough=.25;}}
    s.albedo=mix(s.albedo,vec3(.09,.082,.07),.2*smoothstep(.5,.85,streak));
    return;
  }
  if(region<${R.COWL}.5){linerCowl(s,look,px);return;}
  if(region<${R.TIP}.5){s.albedo=mix(linerColour(look,2),linerColour(look,3),inked(abs(uv.y-.62)-.09,px));return;}
  if(region<${R.FLAP}.5||region>${R.TRACK-1}.5&&region<${R.TRACK}.5){
    s.albedo=vec3(.5,.51,.515)*(.92+.14*cloud);
    s.albedo=mix(s.albedo,vec3(.09,.082,.07),.3*smoothstep(.45,.85,streak));
    s.rough+=.08;
    return;
  }
  bool belly=region<${R.BELLY}.5;
  vec4 hull=linerHull[type];
  s.albedo=(belly?look==5||look==2?linerColour(look,0)*.93:linerColour(look,1):linerColour(look,0))*(.95+.1*cloud);
  if(belly&&!loose)linerJoint(s,min(abs(at.z-floor(at.z/1.7+.5)*1.7),abs(abs(at.x)-hull.y*.62)),at.x+at.z,px,.8);
  s.albedo=mix(s.albedo,vec3(.07,.062,.052),(belly?.38:.12)*smoothstep(.4,.85,streak));
  s.rough+=belly?.16*streak:0.;
}
`
