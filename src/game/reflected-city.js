import {H} from './common.js'

// One metre per cell. The uppermost surviving floor of each structural bay
// supplies the silhouette, including partial demolitions and missing roofs.
// A cell has no colour or height after its last attached storey is gone.
export const reflectionSpan=512
export class ReflectedCity{
  constructor(){
    this.data=new Uint8Array(reflectionSpan**2*4)
  }
  update(arena,eye){
    const bank=eye?.z<-349?-600:0
    if(this.city===arena.city&&this.version===arena.revision&&this.bank===bank)return false
    this.bank=bank
    this.city=arena.city
    this.version=arena.revision
    const a=this.data, size=reflectionSpan
    a.fill(0)
    for(const b of this.city.towers){
      const f=b.rows.length-1
      if(f<0||Math.abs(b.z-bank)>size*.5+b.d)continue
      const color=b.shade
      const r=color>>16&255,g=color>>8&255,blue=color&255
      for(const [index,tile] of b.rows[f].tiles.entries()){
        let floor=f
        while(floor>=0&&!b.rows[floor].tiles[index].alive)floor--
        if(floor<0)continue
        const height=Math.min(255,Math.round(b.base+(floor+1)*H))
        const x0=Math.max(0,Math.round(tile.p.x-b.dx*.5+size*.5)),x1=Math.min(size,Math.round(tile.p.x+b.dx*.5+size*.5))
        const z0=Math.max(0,Math.round(tile.p.z-bank-b.dz*.5+size*.5)),z1=Math.min(size,Math.round(tile.p.z-bank+b.dz*.5+size*.5))
        for(let z=z0;z<z1;z++){
          let i=4*(z*size+x0)
          for(let x=x0;x<x1;x++,i+=4){
            a[i]=r;a[i+1]=g;a[i+2]=blue;a[i+3]=height
          }
        }
      }
    }
    return true
  }
}

// Nearby off-screen buildings fill the lost end of a screen-space ray.
// Trace against the real block and roof heights. No per-frame scene copy.
export const offscreenReflection=`
uniform highp sampler2D blockMap;
uniform float reflectedBank;
vec4 blockAt(vec2 xz){
  return texelFetch(blockMap,ivec2(floor(xz)+${reflectionSpan/2}.),0);
}
vec4 outsideFrame(vec3 start,vec3 dir,float viewDepth){
  start.z-=reflectedBank;
  if(viewDepth>146.||any(greaterThan(abs(start.xz),vec2(247.))))return vec4(0.);
  float travel=1.6;
  for(int i=0;i<20;i++){
    travel+=5.5;
    vec3 at=start+travel*dir;
    if(at.y<0.||at.y>185.||any(greaterThan(abs(at.xz),vec2(248.))))break;
    vec4 wall=blockAt(at.xz);
    if(wall.a*255.<=at.y)continue;
    float stride=2.75;
    for(int k=0;k<4;k++){
      vec3 middle=start+(travel-stride)*dir;
      vec4 sampleWall=blockAt(middle.xz);
      if(sampleWall.a*255.>middle.y){
        travel-=stride;
        wall=sampleWall;
        at=middle;
      }
      stride*=.5;
    }
    // A held-out map is coarser than the scene. Limit contrast, keep the
    // window cadence in metres and let very distant bays blend together.
    float top=wall.a*255.;
    float roof=step(top-.51,at.y)*step(dir.y,0.);
    bool side=blockAt(at.xz-vec2(sign(dir.x)*.8,0.)).a*255.<at.y;
    float along=side?at.z:at.x;
    vec2 grid=vec2(along/2.6,at.y/4.);
    vec2 pane=abs(fract(grid)-.5);
    float glass=1.-smoothstep(.285,.48,max(pane.x,pane.y));
    float light=fract(dot(floor(grid),vec2(.72362,.3234))+.83*wall.b);
    vec3 lit=vec3(.99,.709,.403)*smoothstep(.83,.96,light);
    float facing=side?step(dir.x,0.):step(0.,dir.z);
    vec3 frame=wall.rgb*(.54+.35*facing);
    vec3 tint=mix(frame,vec3(.149,.207,.28)+wall.rgb*.22+lit*.52,glass);
    tint=mix(tint,wall.rgb*.85,roof);
    tint*=.7+.3*smoothstep(0.,47.,at.y);
    float weight=(1.-smoothstep(74.,111.,travel))*(1.-smoothstep(85.,146.,viewDepth));
    return vec4(tint,.71*weight);
  }
  return vec4(0.);
}
`
