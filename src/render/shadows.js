import {limits} from './gl.js'
import {Matrix4,OrthographicCamera} from 'three'
import {vec} from '../game/common.js'
import {closeSun,nearCasters,FlashViews,LAND,landSun} from '../game/shadow-projection.js'
import {LandCasters} from '../game/land-casters.js'
import {casterOf,meetsView} from '../game/static-sectors.js'
import {heightAt} from '../game/terrain.js'

// Three sun views and the six views around the strongest flash.
//   0 near   76 x 76 m around the camera, every small part
//   1 city   522 x 446 m, everything that stands
//   2 shore  the whole land as far as the opposite shores, drawn once per look and
//            again some seconds after something large has come down
const sizes=[{near:1024,city:2048,shore:1024,flash:96},{near:1536,city:3072,shore:2048,flash:144},{near:2048,city:4096,shore:2048,flash:224}]
const TALL=1.25        // height of the third map as a share of its width
const REST=3           // seconds between two looks at what has come down
const NEAR_HALF=38,CITY=[522,446],DEPTH_RANGE=859
const STEP=112         // two blocks: what the wide map moves at once

export const shadowGLSL=`
uniform sampler2DShadow nearShadow,cityShadow,shoreShadow,flashDepth;
uniform sampler2D nearBlock,cityBlock;
uniform vec4 shadowTexel;  // metres per texel: near, city. shore and flash: 1 / size
const float SUN_RANGE=${DEPTH_RANGE.toFixed(1)}; // metres covered by the shadow depth
const vec2 NEAR_SPAN=vec2(${(NEAR_HALF*2).toFixed(1)}),CITY_SPAN=vec2(${CITY.map(v=>v.toFixed(1)).join()});
vec2 spiral(int i,float count,float turn){
  float r=sqrt((float(i)+.5)/count),a=float(i)*2.39996323+turn;
  return r*vec2(cos(a),sin(a));
}
// Contact-hardening shadow. The blur follows the real size of the sun:
// a rail at arm's length is crisp, a cornice 100 m up is half a metre soft.
float softShadow(sampler2DShadow map,sampler2D blockers,mat4 m,vec2 span,float texel,float reach,vec3 p,vec3 n,float noise){
  vec3 c=(m*vec4(p,1.)).xyz*.5+.5;
  vec3 across=normalize(vec3(m[0][0],m[1][0],m[2][0])),along=normalize(vec3(m[0][1],m[1][1],m[2][1]));
  // Depth of the receiving plane at each tap, so wide blurs stay clean.
  vec2 slope=clamp(vec2(dot(n,across),dot(n,along))/max(dot(n,sun),.1),-5.,5.)/SUN_RANGE;
  float turn=noise*6.2831853,bias=(texel*.55+.01)/SUN_RANGE,sum=0.,hits=0.;
  int search=quality>1.5?10:6;
  for(int i=0;i<search;i++){
    vec2 o=spiral(i,float(search),turn)*reach;
    float gap=c.z+dot(o,slope)-bias-textureLod(blockers,c.xy+o/span,0.).r;
    if(gap>0.){sum+=gap;hits+=1.;}
  }
  // The search can step over a thin bar. Then the centre decides.
  if(hits<.5)return textureLod(map,vec3(c.xy,c.z-bias),0.);
  float radius=clamp(sum/hits*SUN_RANGE*.00465,texel*1.05,reach),lit=0.;
  int taps=quality>1.5?14:8;
  for(int i=0;i<taps;i++){
    vec2 o=spiral(i,float(taps),turn+2.1)*radius;
    lit+=textureLod(map,vec3(c.xy+o/span,c.z+dot(o,slope)-bias),0.);
  }
  return lit/float(taps);
}
float sunlight(vec3 p,vec3 n,float noise){
  if(sunOn<.5)return 0.;
  vec3 q=p+n*(shadowTexel.x*.8+.012);
  vec3 c=abs((sunVP[0]*vec4(q,1.)).xyz);
  if(max(c.x,c.y)+noise*.09<.985)return softShadow(nearShadow,nearBlock,sunVP[0],NEAR_SPAN,shadowTexel.x,.55,q,n,noise);
  q=p+n*(shadowTexel.y*.75+.03);
  c=abs((sunVP[1]*vec4(q,1.)).xyz);
  if(max(c.x,c.y)+noise*.05<.985&&c.z<1.)return softShadow(cityShadow,cityBlock,sunVP[1],CITY_SPAN,shadowTexel.y,1.1,q,n,noise);
  c=(sunVP[2]*vec4(p+n*1.35,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(c-.5),vec3(.499))))return 1.;
  float lit=0.;
  for(int i=0;i<5;i++)lit+=textureLod(shoreShadow,vec3(c.xy+spiral(i,5.,noise*6.28)*shadowTexel.z*vec2(1.2,${(1.2/TALL).toFixed(3)}),c.z-${(1/LAND.depth).toFixed(6)}),0.);
  return lit*.2;
}
// One filtered tap for fog, dust and particles.
float sunlightFast(vec3 p){
  if(sunOn<.5)return 0.;
  vec3 c=(sunVP[1]*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(c-.5),vec3(.499))))return 1.;
  return textureLod(cityShadow,vec3(c.xy,c.z-.0004),0.);
}
// Light 0 owns a 3 x 2 atlas of depth views. Matches FlashViews.
float flashVisibility(vec3 d){
  vec3 a=abs(d);
  vec2 st,cell;
  float r;
  if(a.x>=max(a.y,a.z)){r=a.x;st=vec2(d.x>0.?-d.z:d.z,-d.y);cell=vec2(d.x>0.?0.:1.,0.);}
  else if(a.y>=a.z){r=a.y;st=vec2(d.x,d.y>0.?d.z:-d.z);cell=d.y>0.?vec2(2.,0.):vec2(0.,1.);}
  else{r=a.z;st=vec2(d.z>0.?d.x:-d.x,-d.y);cell=vec2(d.z>0.?1.:2.,1.);}
  if(r<.36)return 1.;
  vec2 q=clamp(st*(.5/r)+.5,.57*shadowTexel.w,1.-.57*shadowTexel.w);
  float z=max(.19,r-.16-.005*r);
  return textureLod(flashDepth,vec3((q+cell)/vec2(3.,2.),(132.-132.*.19/z)/(132.-.19)),0.);
}
`

export class Shadows{
  constructor(ctx){
    this.ctx=ctx
    const gl=ctx.gl
    const view=label=>{const t=ctx.target({colors:[],depth:'depth24',label});return t}
    this.near=view('near shadow');this.city=view('city shadow');this.shore=view('shore shadow');this.flash=view('flash shadow')
    this.compare=this.sampler(gl.LINEAR,gl.COMPARE_REF_TO_TEXTURE)
    this.plain=this.sampler(gl.NEAREST,gl.NONE)
    this.flashViews=new FlashViews()
    this.light=new OrthographicCamera(-CITY[0]/2,CITY[0]/2,CITY[1]/2,-CITY[1]/2,1,1+DEPTH_RANGE)
    this.centred=new Matrix4()
    this.offset=new Matrix4()
    this.lastEye=vec(1e9,0,0)
    this.due=-1
    this.rest=false                // the wide map is still to come
    this.calm=0                    // pictures until the third one has to come
    this.limit=limits(gl).size
  }
  sampler(filter,mode){
    const gl=this.ctx.gl,s=gl.createSampler()
    gl.samplerParameteri(s,gl.TEXTURE_MIN_FILTER,filter)
    gl.samplerParameteri(s,gl.TEXTURE_MAG_FILTER,filter)
    gl.samplerParameteri(s,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.samplerParameteri(s,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.samplerParameteri(s,gl.TEXTURE_COMPARE_MODE,mode)
    gl.samplerParameteri(s,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
    return s
  }
  resize(quality){
    if(this.quality===quality)return
    this.quality=quality
    const s=sizes[quality],near=Math.min(s.near,this.limit),city=Math.min(s.city,this.limit)
    const shore=Math.min(s.shore,this.limit)
    this.near.resize(near,near)
    this.city.resize(city,city)
    this.due=-1
    if(this.shore.resize(shore,Math.min(shore*TALL,this.limit)))this.shoreDue=true
    if(this.flash.resize(s.flash*3,s.flash*2))this.flashViews.valid=false
    this.texels=[NEAR_HALF*2/near,CITY[0]/city,1/shore,1/s.flash]
  }
  // All three maps in this picture, or one in each while the sun is hidden.
  setSun(sun,hidden=false){
    if(this.sun?.equals(sun))return
    this.sun=sun.clone()
    this.calm=hidden?2:0
    const l=this.light
    l.position.copy(sun).multiplyScalar(400)
    l.position.y+=39
    l.lookAt(0,39,0)
    l.updateMatrixWorld()
    this.centred.multiplyMatrices(l.projectionMatrix,l.matrixWorldInverse)
    this.shoreVP=null
    this.sx=undefined
    this.shoreDue=true
    this.due=-1
  }
  // `sectors` are the lists of static-sectors.js.
  reset(arena,sectors){
    this.land=new LandCasters(arena,sectors)
    this.shoreVP=null
    this.shoreDue=true
    this.nextLook=0
    this.flashViews.valid=false
    this.due=-1
  }
  // All maps in this picture.
  invalidate(){this.due=-1}
  // Something in the city has changed: the near map now, the wide one next.
  hurry(){if(this.due>0)this.due=0}
  release(){this.land=null}
  // Follow the player in block pairs, so small moves never shift a texel. On a
  // mountain the map lies as high as the slope below him: with the sun in the
  // south, ground that is 300 m up would be past the edge of a map at the street.
  follow(frame){
    const {x,z}=frame.eye
    const sx=Math.abs(x)<140?0:Math.round(x/STEP)*STEP,sz=Math.abs(z)<140?0:Math.round(z/STEP)*STEP
    if(sx!==this.sx||sz!==this.sz){
      this.sx=sx;this.sz=sz
      const sy=Math.round(Math.max(0,heightAt(sx,sz))/STEP*2)*STEP*.5
      frame.sunVP[1].multiplyMatrices(this.centred,this.offset.makeTranslation(-sx,-sy,-sz))
      this.due=this.calm?0:-1
    }
    if(this.land)frame.sunVP[2].copy(this.shoreVP??=landSun(this.sun,this.land.points))
    if(frame.cut||this.lastEye.distanceToSquared(frame.eye)>64)this.due=-1
  }
  // Whether this picture needs fresh casters. The wide map uses those that were
  // collected for the near one.
  isDue(time){return this.due<0||!this.rest&&time>=this.due}
  // `draw(batch, matrix, sorted)` renders depth only. When sorted, it leaves out
  // the shapes of which none lies in the map. `people(matrix, coarser)` the
  // smooth bodies, that many levels of detail below those on screen.
  render(frame,scene,terrain,draw,people=null){
    const gl=this.ctx.gl
    gl.enable(gl.POLYGON_OFFSET_FILL)
    if(this.calm)this.calm--
    else if(this.land)this.castLand(frame,draw)
    // The two maps take turns, so that no picture has to bear both.
    if(this.isDue(frame.time)){
      const all=this.due<0
      if(all)this.castWide(frame,scene,terrain,draw,people)
      this.castNear(frame,scene,terrain,draw,people)
      this.rest=!all
      this.due=frame.time+(frame.quality===0?.1:.03)
    }else if(this.rest){
      this.rest=false
      this.castWide(frame,scene,terrain,draw,people)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
  }
  castLand(frame,draw){
    const gl=this.ctx.gl
    if(this.land.busy||frame.time>=this.nextLook){
      if(this.land.update())this.shoreDue=true
      this.nextLook=frame.time+REST
    }
    if(!this.shoreDue)return
    this.shoreDue=false
    this.shore.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.polygonOffset(1.33,2)
    draw(this.land.batch,this.shoreVP)
  }
  castWide(frame,scene,terrain,draw,people){
    const gl=this.ctx.gl,city=frame.sunVP[1]
    this.city.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.polygonOffset(1.4,2)
    draw(scene.shadowCity,city,true)
    if(terrain.active)draw(terrain.surface,city)
    draw(scene.shadowObjects,city,true)
    this.castSectors(scene,city,draw)
    people?.(city,2)
  }
  castNear(frame,scene,terrain,draw,people){
    const gl=this.ctx.gl,near=frame.sunVP[0]
    this.lastEye.copy(frame.eye)
    closeSun(near,frame.sunVP[1],frame.eye,frame.forward,NEAR_HALF,this.near.width)
    this.near.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.polygonOffset(1.2,1)
    nearCasters(scene.nearCity,scene.shadowCity,near)
    draw(scene.nearCity,near,true)
    if(terrain.active)draw(terrain.surface,near)
    draw(scene.shadowObjects,near,true)
    draw(scene.mounted,near,true)
    this.castSectors(scene,near,draw)
    people?.(near,1)
  }
  castSectors({sectors},matrix,draw){
    for(const sector of sectors?.cast??[])if(meetsView(sector,matrix.elements))draw(casterOf(sector),matrix,true)
  }
  // Depth views around light 0. `flash` is [x,y,z,power].
  renderFlash(flash,arena,scene,draw){
    if(!flash||Math.abs(flash[3])<=5)return false
    if(this.flashViews.update(flash,arena.revision,arena.ruinRevision)){
      this.flashViews.gather(scene.shadowCity,scene.shadowPiles)
      const gl=this.ctx.gl,side=this.flash.width/3
      this.flash.bind()
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.POLYGON_OFFSET_FILL)
      gl.polygonOffset(1.05,1)
      // A flash may start inside a caster: its exit face blocks light too.
      gl.disable(gl.CULL_FACE)
      for(let i=0;i<6;i++){
        gl.viewport((i%3)*side,(i<3?0:1)*side,side,side)
        draw(this.flashViews.casters[i],this.flashViews.matrices[i])
      }
      gl.enable(gl.CULL_FACE)
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }
    return true
  }
  bind(p){
    const t=this.ctx.gl.TEXTURE_2D
    p.set('shadowTexel',this.texels)
    p.tex('nearShadow',this.near.depth,t,this.compare).tex('cityShadow',this.city.depth,t,this.compare)
    p.tex('shoreShadow',this.shore.depth,t,this.compare).tex('flashDepth',this.flash.depth,t,this.compare)
    p.tex('nearBlock',this.near.depth,t,this.plain).tex('cityBlock',this.city.depth,t,this.plain)
    return p
  }
}
