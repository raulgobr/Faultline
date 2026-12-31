import {frameBlock,mathGLSL,readGLSL,KIND} from './glsl.js'
import {exposureGLSL} from './post-exposure.js'
import {visorGLSL} from './visor.js'
import {WarmBodies,BODIES,FLAMES,CREW,FLOATS} from '../game/mask.js'

// The picture of the vision mask: a heat camera laid over what the eye sees.
// Walls and streets stay as they are, cooler and with drawn outlines, under a
// cold dark sky. People, engines, tyres and fires glow. The passes before it
// have taken the dust out already (visor.js). It works on the lit image, so
// flames and flashes are drawn on top in their own colours, and the temporal
// filter smooths its lines like all others.
const ROWS=FLOATS/4
const fragment=frameBlock+mathGLSL+readGLSL+exposureGLSL+visorGLSL+`
in vec2 uv;
out vec4 color;
uniform sampler2D litMap;
uniform vec4 body[${BODIES*ROWS}],flame[${FLAMES}],chest[${CREW}]; // see WarmBodies in src/game/mask.js
uniform int bodies,flames,crew;
const vec3 SHADE=vec3(.70,.96,1.28),SUNLIT=vec3(.95,1.,1.04);

// Heat from 0 to 1, as bright as it is to look on the screen.
vec3 glowOf(float t){
  vec3 c=mix(vec3(.30,.05,.03),vec3(1.0,.27,.05),smoothstep(.08,.5,t));
  c=mix(c,vec3(1.35,.72,.2),smoothstep(.45,.78,t));
  return mix(c,vec3(1.9,1.5,.92),smoothstep(.76,1.,t));
}
// Skin is hottest, clothes let less through, hair and gear least. Where a body
// turns away from the eye it looks cooler, which is what makes it round. The
// materials in materials/people.js differ in their reflectance.
float personHeat(Pixel p,float facing){
  float cover=p.f0.x<.0313?1.:p.f0.x<.0357?.7:.54;
  return cover*(.46+.54*facing)*(.6+.4*p.ao);
}
// Vehicles: an engine behind its grille, wheels as warm as they roll fast, and
// a hull that is only warm on armour and wrecks.
float vehicleHeat(Pixel p){
  vec4 h=vec4(p.world,1.);
  float t=0.,rubber=step(.7,p.rough)*step(luma(p.albedo),.08);
  for(int i=0;i<bodies;i++){
    int o=i*${ROWS};
    vec4 size=body[o+3];
    vec3 q=vec3(dot(body[o],h),dot(body[o+1],h),dot(body[o+2],h));
    if(any(greaterThan(abs(q),size.xyz+.35)))continue;
    vec4 engine=body[o+4],wheel=body[o+5];
    // An engine room warms the plates from one side to the other.
    float wide=max(size.x*1.05,wheel.x==0.?engine.z*1.6:0.);
    vec3 e=vec3(q.x/wide,(q.y-engine.x)/engine.z,(q.z-engine.y)/engine.z);
    float grille=max(0.,sign(engine.y)*dot(body[o+2].xyz,p.normal));
    float spots=.5+.5*sin(q.x*4.7+2.*sin(q.z*2.3))*sin(q.y*5.1+1.7*sin(q.x*1.9+q.z));
    t=max(t,max(size.w*(.55+.45*spots),engine.w*exp(-1.7*dot(e,e))*(.74+.36*grille)));
    if(wheel.x==0.||abs(q.x)<size.x*.84-.32)continue;
    // A tyre is warm by itself, hottest at the hub. In a belt or a row of
    // wheels it is the rubber, and what hangs beside it a little.
    float r=abs(wheel.x),hub=q.y+size.y-r;
    if(wheel.x<0.)t=max(t,wheel.w*smoothstep(1.35,.5,length(vec2(max(0.,hub),max(0.,max(wheel.y-q.z,q.z-wheel.z))))/r)*mix(.45,1.,rubber));
    else{
      float off=length(vec2(hub,min(abs(q.z-wheel.y),abs(q.z-wheel.z))))/r;
      t=max(t,wheel.w*smoothstep(1.22,1.05,off)*(1.12-.35*off));
    }
  }
  // Glass is as cold as what it mirrors, and polished metal nearly so.
  bool pane=p.rough<.2&&abs(p.f0.x-.0453)<.0016;
  return t*(pane?.12:p.metal>.5?.6:1.)*(.55+.45*p.ao);
}
// People who are part of a model. Around the line from lap to face, whatever
// looks away from it is a person, and what looks at it is the bench or the
// canvas behind them. Rifles are nearly black, and cold.
float crewHeat(Pixel p,float facing){
  if(luma(p.albedo)<.03)return 0.;
  for(int i=0;i<crew;i++){
    vec3 d=p.world-chest[i].xyz;
    if(abs(d.y)>.8||dot(d.xz,d.xz)>.13)continue;
    d.y-=clamp(d.y,-.2,.42);
    if(dot(d,p.normal)>-.01)return .72*(.46+.54*facing)*(.6+.4*p.ao);
  }
  return 0.;
}
float fireHeat(Pixel p){
  float t=0.;
  for(int i=0;i<flames;i++){
    vec3 d=(flame[i].xyz-p.world)/flame[i].w;
    float r2=dot(d,d);
    if(r2<4.)t=max(t,.84*exp(-1.6*r2)*(.62+.38*max(0.,dot(d,p.normal)*inversesqrt(r2+.01))));
  }
  return t;
}
// Depth is a straight function of 1/z, and that is flat on every plane. Where
// it bends towards the eye there is an outline or a corner.
float outline(ivec2 px,float depth){
  ivec2 last=ivec2(screen.xy)-1;
  float l=texelFetch(gDepthMap,max(px-ivec2(1,0),0),0).r,r=texelFetch(gDepthMap,min(px+ivec2(1,0),last),0).r;
  float d=texelFetch(gDepthMap,max(px-ivec2(0,1),0),0).r,u=texelFetch(gDepthMap,min(px+ivec2(0,1),last),0).r;
  float bend=max(l+r,d+u)-2.*depth,pixel=2.*tanY*screen.w;
  return smoothstep(1.4,9.,bend/((1.-depth+5.2e-5)*pixel));
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec4 lit=texelFetch(litMap,px,0);
  float share=visorAt(uv);
  if(share<=0.){color=lit;return;}
  Pixel p=readPixel(px);
  // From here on in screen brightness: middle grey is .18, white about 4.
  float gain=adaptedExposure();
  vec3 seen=lit.rgb*gain,c;
  float l=max(luma(seen),1e-4);
  if(p.depth>=1.){
    // Nothing is as cold as the sky.
    vec3 dir=normalize(p.world-eye);
    c=mix(vec3(l),seen,.3)*.05/(1.+.4*l)+vec3(.022,.034,.052)*(1.+1.6*exp(-7.*max(dir.y,0.)));
  }else{
    // Lamps, signals and signs keep their colour. The rest nearly loses it.
    float lamp=clamp(luma(p.emit)*gain/l,0.,1.);
    float tone=.18*pow(l/.18,1.12);
    tone*=(1.+.12*tone)/(1.+.62*tone);
    c=mix(vec3(l),seen,mix(.36,.92,lamp))/l*tone;
    c*=mix(mix(SHADE,SUNLIT,smoothstep(.06,.7,l)),vec3(1.),lamp);
    if(p.kind!=${KIND.DEVICE}){
      vec3 away=eye-p.world;
      float far=length(away),facing=clamp(dot(p.normal,away/far),0.,1.),heat=fireHeat(p);
      if(p.kind==${KIND.SKIN})heat=max(heat,personHeat(p,facing));
      else if(p.kind==${KIND.MOVING})heat=max(heat,max(vehicleHeat(p)*(.82+.18*facing),crewHeat(p,facing)));
      c=mix(c,glowOf(heat)*(.66+.44*sqrt(min(l,1.))),smoothstep(.06,.4,heat));
      float line=p.kind==${KIND.LEAF}?0.:outline(px,p.depth)*exp(-far*.0035);
      c+=line*mix(vec3(.13,.2,.27),glowOf(heat+.2)*.34,smoothstep(.1,.5,heat));
    }
  }
  color=vec4(mix(lit.rgb,c/gain,share),lit.a);
}
`

// What the wearer sees of the mask itself, over the finished picture: rubber
// in the corners, the edge of the glass, a light vignette, and for a moment
// the lower rim that is pulled across the eyes.
const rim=frameBlock+visorGLSL+`
in vec2 uv;
out vec4 color;
void main(){
  float wide=tanX/tanY,worn=smoothstep(.45,1.,visor);
  vec2 p=(uv*2.-1.)*vec2(wide,1.),q=pow(abs(p)/vec2(wide*1.03,1.05),vec2(7.));
  float r=pow(q.x+q.y,1./7.),soft=2.*screen.w;
  float rubber=smoothstep(1.-soft,1.+soft,r);
  float shade=1.-(1.-.42*pow(smoothstep(.5,1.06,r),2.))*(1.-.35*smoothstep(.965,1.,r));
  float hide=worn*mix(shade,1.,rubber);
  vec3 c=vec3(.012,.014,.016)*(1.+2.*smoothstep(1.03,1.,r))*rubber;
  // The bevel of the glass catches light from above.
  c+=vec3(.5,.62,.7)*exp(-pow((r-.991)/.0028,2.))*(.05+.17*smoothstep(-.6,1.,p.y));
  float band=smoothstep(.22,.1,abs(uv.y-visorEdge()+.05*p.x*p.x/(wide*wide)));
  hide=1.-(1.-hide)*(1.-band*.985);
  color=vec4(c*worn*(1.-band)+vec3(.008,.009,.01)*band,hide);
}
`

export class Mask{
  constructor(ctx){
    this.ctx=ctx
    this.sensor=ctx.screen(fragment,'mask')
    this.rim=ctx.screen(rim,'mask rim')
    this.image=ctx.target({colors:['rgba16f'],filter:'nearest',label:'mask'})
    this.warm=new WarmBodies()
  }
  // Returns the image to go on with. It holds memory from the first use on.
  render(frame,g,lit,exposure){
    const {ctx,image}=this,gl=ctx.gl,warm=this.warm.gather(frame.arena,frame.viewState)
    image.resize(lit.width,lit.height)
    image.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.BLEND)
    this.sensor.use().tex('litMap',lit.texture).tex('gAlbedoMap',g.albedo).tex('gNormalMap',g.normal).tex('gEmitMap',g.emit)
      .tex('gDepthMap',g.depth).tex('exposureMap',exposure)
      .set('body',warm.data).set('bodies',warm.count).set('flame',warm.flames).set('flames',warm.burning)
      .set('chest',warm.chests).set('crew',warm.crew)
    ctx.quad()
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
    return image
  }
  // Over the finished picture on the canvas.
  frame(){
    const gl=this.ctx.gl
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.rim.use()
    this.ctx.quad()
    gl.disable(gl.BLEND)
  }
}
