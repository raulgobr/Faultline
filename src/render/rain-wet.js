import {coverGLSL} from './rain-cover.js'

// What falling rain does to the surfaces that it reaches: rings on puddles and
// on the harbour, a film of water that runs over the street, and trickles down
// the walls. The wetness itself belongs to the look, see flood() in ground.js.
// Needs mathGLSL, the materials and the world position w.
export const wetGLSL=coverGLSL+`
uniform vec4 rainfall;        // rain, gust, storm, light of a flash in the air
// Rings in cells of one size. Each cell lets one drop fall per beat.
vec2 ringSlope(vec2 p,float size,float beat){
  vec2 g=floor(p/size);
  float clock=time/beat+hash12(g+size*91.)*5.,k=floor(clock),t=clock-k;
  vec2 h=hash22(g+mod(k,1024.)*vec2(.71,.37)),d=p-(g+.32+.36*h)*size;
  if(hash12(h*311.)>rainfall.x)return vec2(0.);
  float r=length(d),x=(r-size*.3*sqrt(t))/(size*.055);
  return d/max(r,1e-4)*(sin(x*1.9)*exp(-x*x*.42)*(1.-t)*(1.-t));
}
void rings(inout Surface s,float open){
  bool sea=s.kind==5;
  float film=sea?1.:max(pooled,.24*rainfall.x*smoothstep(.75,.3,s.rough)),px=pixelSize();
  // A sheet of water a millimetre deep runs over everything that is flat.
  if(!sea&&id!=8.){
    vec2 run=texture(turbulence,w.xz*vec2(.71,1.9)+time*vec2(.05,.31)).ba+texture(turbulence,w.xz*vec2(2.3,.83)-time*vec2(.27,.04)).ba-1.;
    float sheet=rainfall.x*open*smoothstep(.1,.5,rainfall.x);
    s.rough=mix(s.rough,min(s.rough,.2),sheet*.62);
    s.albedo*=1.-.16*sheet*(1.-pooled);
    s.normal=normalize(s.normal+vec3(run.x,0.,run.y)*(.05*sheet*smoothstep(.09,.01,px)));
  }
  float close=smoothstep(.034,.006,px);
  vec2 slope=vec2(0.);
  if(close>0.){
    slope=ringSlope(w.xz,.23,.57)+ringSlope(w.zx+vec2(3.7,1.9),.31,.71);
    if(quality>.5)slope+=ringSlope(w.xz+vec2(.11,.17),.17,.49)+ringSlope(w.zx+7.3,.41,.83);
  }
  s.normal=normalize(s.normal+vec3(slope.x,0.,slope.y)*(film*open*close*(sea?.42:.5)));
  // Too small to be seen, the rings still blur whatever is mirrored.
  float lost=film*open*rainfall.x*mix(.2,.09,close);
  s.rough=sqrt(s.rough*s.rough+lost*lost);
}
// Water finds the same way down again and again, with drops that hurry along.
void trickles(inout Surface s,float open){
  bool east=abs(N.x)>abs(N.z);
  vec2 q=vec2(east?w.z:w.x,w.y);
  float px=pixelSize(),close=smoothstep(.026,.007,px);
  if(close<=0.)return;
  float lane=floor(q.x/.075),h=hash12(vec2(lane,floor(N.x*3.)+17.));
  if(h>.52*rainfall.x)return;
  float x=(fract(q.x/.075)-.5+.2*sin(q.y*2.1+h*40.)*sin(q.y*.7+h*9.))*2.;
  float run=q.y*(.33+.3*fract(h*13.))+time*(.32+.5*fract(h*29.))+h*31.,bead=fract(run);
  float body=smoothstep(.62,.1,abs(x))*(.3+.7*smoothstep(.0,.06,bead)*smoothstep(.62,.05,bead))*open*close;
  vec3 along=east?vec3(0.,0.,1.):vec3(1.,0.,0.);
  s.normal=normalize(s.normal+along*(x*body*.55));
  s.rough=mix(s.rough,.1,body*.8);
  if(id!=8.)s.albedo*=1.-.3*body;
}
void rainOn(inout Surface s){
  if(rainfall.x<=0.||device>.5||dist>160.||id==9.||id==37.||id==7.||id==40.||id==5.)return;
  float open=smoothstep(.45,.08,underCover(w+N*.2));
  if(open<=0.)return;
  if(N.y>.55)rings(s,open);
  else if(abs(N.y)<.4&&dist<26.&&s.kind!=5)trickles(s,open);
}
`
