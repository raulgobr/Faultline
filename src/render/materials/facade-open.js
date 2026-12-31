// Windows of the storeys that are open around the player. The pane stays one
// flat box and keeps its look, but where clear glass is, most pixels are
// left out and the room or the street behind it shows. The rest carries the
// mirror image, and the temporal filter blends the two into thin glass.
// `openStorey` holds building, storey and how far each has opened, so no
// instance is packed again when a storey opens.
import {STOREYS} from '../../game/room-light.js'

export const facadeOpenGLSL=`
uniform vec4 openStorey[${STOREYS}]; // building, storey, share open
float openness(Site a){
  if(a.released)return 0.;
  for(int i=0;i<${STOREYS};i++)if(openStorey[i].x==a.lot&&openStorey[i].y==a.level)return openStorey[i].z;
  return 0.;
}
// From the street the painted room takes over where parallax gets small.
float openOutside(Site a){return openness(a)*(1.-smoothstep(13.,19.,dist));}
// Share of clear glass that has to stay for its mirror image.
float paneMirror(float fres){return clamp(fres*1.5+.05,.09,1.);}
// From inside only a flat angle shows one. The street is far brighter.
float paneInner(float fres){return smoothstep(.09,.7,fres);}

struct Opening{vec2 half_;vec2 mid;float deep,frame,bar;float rail;float panes;};
// The wall seen from inside: plaster round the opening, the depth of the
// wall, a sill, frame and bars, thin glass.
void openInside(inout Surface s,Site a,Opening o,vec2 spot,vec2 span,vec2 hm,float real,float f0,vec3 glassColour){
  vec2 p=spot-o.mid,slope=a.ray.xy/a.ray.z,rear=p+slope*o.deep;
  float mouth=over(o.half_.x-abs(p.x),hm.x)*over(o.half_.y-abs(p.y),hm.y);
  vec2 e=o.half_-abs(rear);
  float back=mouth*over(e.x,hm.x)*over(e.y,hm.y);
  vec2 g=e-o.frame;
  float glass=back*over(g.x,hm.x)*over(g.y,hm.y);
  if(o.panes>1.5){
    float w_=2.*(o.half_.x-o.frame)/o.panes,x=fract((rear.x+o.half_.x-o.frame)/w_)*w_;
    float q=(rear.x+o.half_.x-o.frame)/w_;
    if(q>.5&&q<o.panes-.5)glass*=1.-over(o.bar+.006-min(x,w_-x),hm.x);
  }
  if(o.rail>0.)glass*=1.-over(.034-abs(rear.y+o.mid.y-o.rail),hm.y);
  vec3 wall=s.albedo;
  float nv=clamp(dot(N,V),.02,1.),fres=f0+(1.-f0)*pow(1.-nv,5.),keep=mix(1.,paneInner(fres),real);
  if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)<glass*(1.-keep))discard;
  float side=mouth-back,trim=back-glass,rest=max(1.-glass*(1.-keep),.02);
  // Sides of the opening, and a sill of stone at the bottom.
  if(side>max(trim,1.-mouth)&&side>glass*keep){
    vec2 to=(o.half_-sign(slope)*p)/max(abs(slope),1e-4);
    bool jamb=to.x<to.y,sill=!jamb&&slope.y<0.;
    vec3 inward=jamb?-sign(slope.x)*a.along:-sign(slope.y)*a.up;
    s.normal=normalize(mix(N,inward,.94));
    float deep=clamp(min(to.x,to.y)/max(o.deep,.01),0.,1.);
    s.albedo=sill?vec3(.60,.585,.55)*(.92+.1*noise2(a.metres*7.)):wall*1.05;
    s.rough=sill?.25:.8;
    s.ao=mix(.85,1.,deep);
    return;
  }
  if(trim>max(1.-mouth,glass*keep)){
    // A round edge on the frame catches the light of the window.
    vec2 q=e/o.frame;
    s.albedo=a.brick?vec3(.55,.53,.48):vec3(.10,.105,.11);
    s.rough=.4;
    s.normal=normalize(N-a.along*sign(rear.x)*smoothstep(1.,.6,q.x)*.35-a.up*sign(rear.y)*smoothstep(1.,.6,q.y)*.35);
    s.ao=.85;
    return;
  }
  if(glass*keep>1.-mouth){
    s.albedo=vec3(.01);
    s.normal=N;
    s.rough=.03;
    s.f0=mix(f0,min(1.,fres/max(keep,.01)),real);
    // The street outside where the pane is not open.
    s.emit=acrossStreet(a,hm)*glassColour*.8*(1.-real);
    return;
  }
  // A board under the opening, where people put things.
  float board=over(.016-abs(p.y+o.half_.y+.014),hm.y)*over(o.half_.x+.05-abs(p.x),hm.x);
  s.albedo=mix(s.albedo,vec3(.62,.605,.57),board);
  s.rough=mix(s.rough,.28,board);
  s.normal=normalize(s.normal+a.up*board*.7);
  s.albedo*=1.-.4*over(.012-abs(p.y+o.half_.y+.042),hm.y)*over(o.half_.x+.05-abs(p.x),hm.x);
}
// Coordinates on the back of a panel, running the same way as on the front.
vec2 openPlace(){
  float bays=max(1.,floor(size.x/5.2+.5));
  return vec2((local.x/size.x+.5)*bays,uv.y);
}
void openStoreyInside(inout Surface s,Site a,float real){
  Layout l=facadeLayout(a);
  vec2 at=openPlace(),span=vec2(a.width/l.count,4.),spot=fract(at*vec2(l.count,1.))*span,hm=a.h*vec2(a.width,4.);
  Opening o=Opening(.5*vec2(span.x-2.*l.pier,l.head-l.sill),vec2(.5*span.x,.5*(l.head+l.sill)),.36-l.recess,l.frame,l.bar,l.rail,l.panes);
  openInside(s,a,o,spot,span,hm,real,l.f0,l.pass);
}
void openStreetInside(inout Surface s,Site a,float real){
  // The big windows between the columns, see facade-street.js.
  float W=a.width,post=.5-2.02/W,at=openPlace().x-post;
  vec2 spot=vec2(fract(at)*W,fract(uv.y)*4.),hm=a.h*vec2(W,4.);
  Opening o=Opening(vec2(.5*W-.5,1.49),vec2(.5*W,1.69),.06,.05,.03,2.62,2.);
  openInside(s,a,o,spot,vec2(W,4.),hm,real,.052,vec3(.6));
}
`
