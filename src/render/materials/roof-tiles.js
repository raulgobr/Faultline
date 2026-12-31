// Pitched roofs. The param of a ROOF part names the covering: 0 is a flat city
// roof, 1 clay pantiles, 2 slates. See areas/oldtown-roofs.js.
export const roofTilesGLSL=`
void tiledSurface(inout Surface s,Piece p,bool slate){
  if(p.form==BOX&&abs(p.o.y)<.9||p.form==BOX&&p.o.y<-.9){
    // Boards below, and the ends of the battens at the verge.
    s.albedo=p.o.y<-.9?vec3(.13,.088,.055):base*.42;
    s.rough=.85;
    return;
  }
  bool along=abs(p.u.y)>abs(p.v.y);
  float way=(along?p.u.y:p.v.y)>0.?-1.:1.,px=p.px;
  float fall=(along?p.m.x:p.m.y)*way,side=along?p.m.y:p.m.x;
  vec2 tile=slate?vec2(.27,.23):vec2(.235,.34);
  float row=floor(fall/tile.y),col=side/tile.x+(slate?.5*mod(row,2.):0.);
  vec2 cell=vec2(floor(col),row),f=vec2(fract(col),fract(fall/tile.y));
  vec2 h=hash22(cell+p.rnd.xy*17.),g=hash22(cell.yx*1.7+5.3);
  float near=1.-smoothstep(.05,.17,px);
  vec4 slow=cloud(p,p.m+p.rnd.xy*11.,.06),blot=cloud(p,p.m+p.rnd.zx*5.,.37);
  // Every tile left the kiln in a colour of its own. Some were replaced.
  vec3 tone=base*mix(slate?.72:.76,slate?1.3:1.2,h.x);
  if(!slate)tone=mix(tone,tone*vec3(.66,.6,.62),step(.88,h.y));
  tone=mix(base*.97,tone,mix(.35,1.,near));
  float lap=(1.-smoothstep(0.,.16,f.y))*near+(1.-near)*.12,lip=smoothstep(.9,1.,f.y)*near;
  float wave=slate?0.:sin(6.2831853*f.x),valley=slate?0.:.5+.5*cos(6.2831853*f.x);
  float seam=slate?bandAA(min(f.x,1.-f.x)*tile.x,-1.,.005,px)*near:0.;
  s.albedo=tone*(1.+.42*blot.g+.3*slow.r)*(1.-.52*lap)*(1.-.5*seam)*(1.-.3*valley*mix(.5,1.,near));
  // Moss sits in the shade of the laps, soot below the chimneys.
  float moss=smoothstep(.1,.3,slow.b+.3*blot.a+.12*lap);
  s.albedo=mix(s.albedo,vec3(.075,.092,.036)*(1.+blot.g),moss*(slate?.42:.5));
  s.rough=mix(slate?.76:.84,.95,moss);
  s.ao=1.-.35*lap;
  vec2 lean=vec2(lip*.5+(g.x-.5)*.07,-wave*(slate?0.:.62)+(g.y-.5)*.06)*near;
  pieceTilt(s,p,along?vec2(lean.x*way,lean.y):vec2(lean.y,lean.x*way));
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
}
`
