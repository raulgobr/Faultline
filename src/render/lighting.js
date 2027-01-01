import {frameBlock,lightBlock,mathGLSL,brdfGLSL,readGLSL} from './glsl.js'
import {shadeGLSL} from './shade.js'
import {waterLightGLSL} from './water-light.js'
import {indoorGLSL} from './indoor-light.js'
import {starsGLSL} from './environment-night.js'
import {lampFieldGLSL} from './lamp-field.js'
import {beamAirGLSL,beamGLSL} from './light-beams.js'
import {flashGLSL} from './rain-bolt.js'
import {environmentGLSL,cityLightGLSL,hazeGLSL,occlusionGLSL,reflectionGLSL,dustShadeGLSL} from './modules.js'

// Turns the geometry buffers into light: sun, sky, bounced light, point
// lights and reflections. Everything is linear, nothing is tone mapped.
const fragment=frameBlock+lightBlock+mathGLSL+beamGLSL+beamAirGLSL+brdfGLSL+readGLSL+shadeGLSL+environmentGLSL+starsGLSL+cityLightGLSL+lampFieldGLSL+indoorGLSL+hazeGLSL+occlusionGLSL+reflectionGLSL+waterLightGLSL+dustShadeGLSL+`
in vec2 uv;
out vec4 color;

struct Lobe{vec3 V;float nv,alpha;};
vec3 specular(Lobe l,vec3 N,vec3 L,vec3 f0,float nl){
  vec3 H=normalize(l.V+L);
  float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(l.V,H),0.,1.);
  return fresnel(f0,vh)*(ggxD(nh,l.alpha)*ggxV(l.nv,nl,l.alpha)*PI*nl);
}
// Diffuse response including light that passes through leaves and the soft
// terminator of skin and cloth.
vec3 diffuseSun(Pixel p,float nl,vec3 V){
  if(p.kind==1){
    float through=pow(clamp(dot(-V,sun),0.,1.),3.)*.8+.35;
    return p.albedo*max(nl,0.)+p.albedo*vec3(1.15,1.25,.45)*through*clamp(.35-nl*.65,0.,1.);
  }
  if(p.kind==2){
    // Light creeps around the edge of a shadow inside skin, red the furthest.
    // Skin mirrors less than cloth, which is how the two are told apart.
    vec3 wrap=p.f0.g<.0315?vec3(.17,.115,.09):vec3(.13);
    return p.albedo*max((vec3(nl)+wrap)/((1.+wrap)*(1.+wrap)),0.);
  }
  return p.albedo*max(nl,0.);
}
// Light of one lamp or flash: what it scatters and what it mirrors.
vec3 litBy(Pixel p,Lobe l,vec3 L,vec3 power){
  float nl=dot(p.normal,L);
  float wrapped=p.kind==1?.35+.65*abs(nl):max(nl,0.);
  vec3 sum=power*(p.albedo*wrapped);
  if(nl>0.)sum+=power*specular(l,p.normal,L,p.f0,nl);
  return sum;
}
// Houses stop a searchlight. Steps along its way ask the map of the blocks.
float beamFree(vec3 p,vec3 lamp){
  for(int i=0;i<10;i++){
    vec3 q=mix(p,lamp,(float(i)+.35)*.1);
    if(cityRoof(q.xz,-99.)>q.y+1.6)return 0.;
  }
  return 1.;
}
vec3 pointLights(Pixel p,Lobe l,float flashShade){
  vec3 sum=vec3(0.);
  for(int i=0;i<lightCount.x;i++){
    vec3 d=lightPlace[i].xyz-p.world;
    float r=lightPlace[i].w,d2=dot(d,d);
    if(d2>r*r)continue;
    float window=sq(1.-sq(d2/(r*r)));
    vec3 L=d*inversesqrt(max(d2,1e-4));
    vec3 power=lightPower[i].rgb*window/(d2+.6);
    if(i==0)power*=flashShade;
    if(i>=lightCount.z){
      power*=lightCone(i,L);
      if(power.g<1e-4)continue;
      if(quality>.5)power*=beamFree(p.world+p.normal,lightPlace[i].xyz);
    }
    sum+=litBy(p,l,L,power);
  }
  return sum;
}
${flashGLSL}
// Lightning: hard light from the channel, soft light from the clouds around it.
vec3 lightning(Pixel p,Lobe l,vec3 around,float open,float outside){
  vec3 d=boltPlace.xyz-p.world;
  float far=length(d);
  vec3 L=d/far,power=FLASH_TINT*(boltPlace.w*1.3/(1.+sq(far/300.)));
  return (litBy(p,l,L,power)*flashFree(p.world+p.normal*.4,L,min(far,320.))+p.albedo*around*(boltPlace.w*2.2*open))*outside;
}
vec3 streetLamps(Pixel p,Lobe l){
  vec3 sum=vec3(0.),L,power;
  for(int i=0;i<LAMPS_PER_CELL;i++){
    if(!lampNear(p.world,i,L,power))break;
    float strength=power.r;
    if(strength<.0004||dot(p.normal,L)<=0.&&p.kind!=1)continue;
    if(quality>.5&&strength>.002)power*=lampFree(p.world+p.normal*.4,p.world+L*8.);
    sum+=litBy(p,l,L,power);
  }
  return sum;
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  float depth=texelFetch(gDepthMap,px,0).r;
  if(depth>=1.){
    vec3 d=normalize(worldAt(uv,1.)-eye);
    vec3 far=skyRadiance(d)+sunDisc(d,sun,sunColor);
    if(hour.x>0.)far+=nightSky(d);
    if(boltPlace.w>0.)far+=flashSky(d,far);
    // Towards the horizon the air never ends, and below it lies more of the sea
    // than is drawn: both melt into the same haze.
    float air=mix(4e4,2200.,smoothstep(-.002,.05,d.y));
    color=vec4(throughAir(far,eye,eye+d*air)+cityGlow(eye,eye+d*2200.),1.);
    if(quality<.5&&lightCount.w>0)color.rgb+=beamAir(eye,d,1200.,.5);
    return;
  }
  Pixel p=readPixel(px);
  bool hand=p.kind==3,water=p.kind==5;
  if(hand){
    // The device has its own lens and a compressed depth range.
    vec4 c=invDevice*vec4(vec3(uv,depth/.032)*2.-1.,1.);
    c.xyz/=c.w;
    p.world=eye+rightDir*c.x+upDir*c.y+cross(rightDir,upDir)*c.z;
  }
  vec3 V=normalize(eye-p.world);
  float nv=clamp(abs(dot(p.normal,V)),.02,1.);
  Lobe l=Lobe(V,nv,max(p.rough*p.rough,.0025));
  vec2 occlusion=hand?vec2(1.):occlusionAt(uv,depth,p.normal);
  float open=min(occlusion.x,p.ao);
  vec2 cloud=dustShade(p.world); // sun and sky left under a dust cloud

  // Sun
  vec2 shade=texelFetch(shadeMap,px,0).rg;
  float nl=dot(p.normal,sun);
  vec3 light=sunColor*(shade.x*occlusion.y*cloud.x);
  vec3 c=diffuseSun(p,nl,V)*light;
  float clean=p.f0.g*50.; // water: the part without foam
  if(nl>0.)c+=(water?vec3(waterSun(p.world,V,p.normal,l.alpha)*clean):specular(Lobe(V,nv,clamp(l.alpha+.0045,0.,1.)),p.normal,sun,p.f0,nl))*light;

  // Sky and light bounced between buildings. Rooms have light of their own.
  RoomPlace room=roomPlace(p.world+p.normal*.035);
  vec3 around=vec3(0.);
  if(room.share<1.){
    around=cityIrradiance(p.world,p.normal);
    if(p.kind==1)around=mix(around,cityIrradiance(p.world,-p.normal),.35);
  }
  if(room.share>0.)around=mix(around,roomIrradiance(room,p.world,p.normal),room.share);
  around*=mix(.3,1.,cloud.y);
  c+=p.albedo*around*multiBounce(open,p.albedo);

  // Reflections: what is on screen, then the city's block model, then sky
  vec3 R=reflect(-V,p.normal);
  R=water?waterRay(V,p.normal,l.alpha):normalize(mix(R,p.normal,l.alpha*.6));
  vec3 from=p.world;
  vec4 indoors=vec4(0.,0.,0.,1.);
  if(room.share>0.)indoors=roomMirror(room,p.world,R,p.rough,from);
  vec3 mirror=envSpecular(R,p.rough);
  if(boltPlace.w>0.)mirror+=flashSky(R,mirror);
  // One ray stands for a narrow lobe only. On skin or satin paint it would
  // draw the sharp outline of a building, so those take the average below.
  if(!hand&&p.rough<.55){
    if(indoors.a>0.){
      vec4 city=cityReflection(from,R,p.rough);
      mirror=mix(mirror,city.rgb,city.a*(1.-smoothstep(.3,.55,p.rough)));
    }
    mirror=mix(mirror,mix(indoors.rgb,mirror,indoors.a),room.share);
    vec4 seen=reflectionAt(uv,depth,p.normal);
    mirror=mix(mirror,seen.rgb,seen.a);
  }else mirror=mix(mirror,mix(indoors.rgb,around,.5+.5*indoors.a),room.share);
  if(p.rough>.3&&!water&&room.share<1.){
    // Rough surfaces see the same darkened street as their diffuse light.
    vec3 local=cityIrradiance(p.world,R),freeSky=skyIrradiance(R);
    mirror*=mix(vec3(1.),clamp(local/max(freeSky,vec3(.01)),0.,1.6),smoothstep(.3,.6,p.rough)*(1.-room.share));
  }
  c+=mirror*(water?vec3(waterMirror(nv,l.alpha)*clean):envBRDF(p.f0,p.rough,nv))*specularOcclusion(nv,open,p.rough);

  c+=pointLights(p,l,shade.y)*mix(open,1.,.5);
  if(hour.x>0.&&room.share<1.&&!hand)c+=streetLamps(p,l)*(hour.x*(1.-room.share)*mix(open,1.,.35)*cloud.y);
  if(boltPlace.w>0.&&!hand)c+=lightning(p,l,around,open,1.-.92*room.share);
  // Lamps, screens and signs of a storey fail together.
  c+=p.emit*mix(1.,room.power,hand?0.:room.share);
  if(!hand)c=throughAir(c,eye,p.world)+cityGlow(eye,p.world);
  // The volume pass draws the cones otherwise.
  if(quality<.5&&lightCount.w>0&&!hand)c+=beamAir(eye,-V,distance(eye,p.world),.5);
  color=vec4(min(c,vec3(6e4)),1.);
}
`

export class Lighting{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'lighting')
    this.target=ctx.target({colors:['rgba16f'],label:'light'})
  }
  resize(w,h){this.target.resize(w,h)}
  // `parts` are the modules that provide textures and uniforms.
  render(frame,g,parts){
    const gl=this.ctx.gl
    this.target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    const p=this.program.use()
    p.tex('gAlbedoMap',g.albedo).tex('gNormalMap',g.normal).tex('gEmitMap',g.emit).tex('gDepthMap',g.depth)
    for(const part of parts)part.bind(p)
    this.ctx.quad()
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
    return this.target.texture
  }
}
