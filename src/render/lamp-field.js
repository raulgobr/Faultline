import {ID,MAT,vec} from '../game/common.js'
import {heightAt} from '../game/terrain.js'

// The street lamps of the whole city. Every point of the picture asks the cell
// of 28 metres that it lies in for the lamps around it, so hundreds of lamps
// cost the graphics card a dozen distances and the processor nothing at all.
// The table is written once per city; afterwards only the rows in which a lamp
// fell or a block lost its power.
// It reaches from the timber town to the new town and from the summit to the
// runways: everything that anybody has put a lamp on.
export const FIELD={cell:28,left:-1064,top:-2016,width:92,depth:126,slots:12,reach:27}
// Glows drawn at the lamp heads take their places from a second, plain list.
export const LIST=8192,ROW=2048
// Radiance that a lamp gives a white surface one metre away. Straight below,
// eight metres deep, that is .4: a pavement then looks like one in deep shade.
const POWER=25
// Share of the lamps that are looked at again in one picture.
const ROUNDS=24
const head=vec()
// Power of a light in the list: 1 for a lamp, 2 for a red warning light, and from
// 3 to 7 the white, amber, green, blue and red lights of a runway.
const WARNING=2
const NOWHERE=vec()
const LANTERNS=new Set(['lantern','shelter','mast'])
const warns=c=>(c>>16&255)>190&&(c>>8&255)<100

export class LampField{
  constructor(ctx){
    this.ctx=ctx
    this.table=new Float32Array(FIELD.width*FIELD.slots*FIELD.depth*4)
    this.list=new Float32Array(LIST*4)
    this.field=this.storage(FIELD.width*FIELD.slots,FIELD.depth)
    this.places=this.storage(ROW,LIST/ROW)
    this.release()
  }
  storage(width,height){
    const gl=this.ctx.gl,texture=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,width,height)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    return texture
  }
  release(){
    this.lamps=[]
    this.city=null
    this.count=this.next=0
    this.owners=new Map()
  }
  // Collects the lamps of a city: the lit head of every post, of lanterns, bus
  // shelters and flood masts, and the floods and warning lights on the cranes,
  // sheds and towers of the districts.
  enter(arena,power){
    this.release()
    this.city=arena.city
    this.table.fill(0)
    this.list.fill(0)
    const glowing=o=>o.parts.find(a=>a.mat===MAT.GLOW)
    for(const post of arena.lamps??[])this.add(glowing(post),post)
    for(const o of arena.city.props??[])if(LANTERNS.has(o.kind))this.add(glowing(o),o)
    for(const s of arena.structures?.list??[])for(const m of s.members)for(const part of m.parts){
      if(part.mat!==MAT.GLOW)continue
      if(warns(part.color))this.add(part,s,m,WARNING)
      else if(part.s.y<.17)this.add(part,s,m)
    }
    // One in the ground goes out when a crater opens below it.
    for(const {p,tone} of arena.city.beacons??[])
      this.add({p,mat:MAT.GLOW},{p:NOWHERE,q:ID,get active(){return arena.streetHeight?.(p)<-.1}},null,tone)
    this.count=this.lamps.length
    this.lamps.forEach((lamp,i)=>this.settle(lamp,i))
    for(const lamp of this.lamps)lamp.lit=this.shines(lamp,power)
    this.write(0,FIELD.depth)
  }
  // `holder` is what the part is measured from, `member` what has to stand.
  add(part,holder,member=null,power=1){
    if(!part||this.lamps.length>=LIST)return
    head.copy(part.p).applyQuaternion(holder.q).add(holder.p)
    // Floods on high masts are stronger, or their light would not reach the ground.
    const strength=Math.max(1,Math.min(6,((head.y-Math.max(0,heightAt(head.x,head.z)))/9)**2))
    this.lamps.push({part,holder,member,power,strength,x:head.x,y:head.y,z:head.z,lit:0,slots:[]})
  }
  // Gives a lamp its place in the list and in every cell that it reaches. Only
  // where more than a dozen meet does the nearest one count.
  settle(lamp,i){
    this.list.set([lamp.x,lamp.y,lamp.z,0],i*4)
    // A warning light is there to be seen, it lights nothing. Nor do those of a runway.
    if(lamp.power>=WARNING)return
    const {cell,left,top,width,depth,slots,reach}=FIELD,at=v=>Math.floor(v/cell)
    for(let z=Math.max(0,at(lamp.z-reach-top));z<=Math.min(depth-1,at(lamp.z+reach-top));z++)
      for(let x=Math.max(0,at(lamp.x-reach-left));x<=Math.min(width-1,at(lamp.x+reach-left));x++){
        const away=Math.hypot(Math.max(0,left+x*cell-lamp.x,lamp.x-left-(x+1)*cell),Math.max(0,top+z*cell-lamp.z,lamp.z-top-(z+1)*cell))
        if(away>=reach)continue
        const from=(z*width+x)*slots,mine=this.vacancy(from,slots,left+(x+.5)*cell,top+(z+.5)*cell,lamp)
        if(mine>=0)this.occupy(mine,lamp,i)
      }
  }
  vacancy(from,slots,x,z,lamp){
    let worst=-1,far=(lamp.x-x)**2+(lamp.z-z)**2
    for(let s=from;s<from+slots;s++){
      const o=s*4
      if(!this.table[o+1])return s
      const d=(this.table[o]-x)**2+(this.table[o+2]-z)**2
      if(d>far){far=d;worst=s}
    }
    return worst
  }
  occupy(slot,lamp,i){
    const owners=this.owners??=new Map(),before=owners.get(slot)
    if(before!==undefined&&this.lamps[before])this.lamps[before].slots=this.lamps[before].slots.filter(s=>s!==slot)
    owners.set(slot,i)
    this.table.set([lamp.x,lamp.y,lamp.z,0],slot*4)
    lamp.slots.push(slot)
  }
  // A post that was knocked loose loses its light, see Arena.activate. Warning
  // lights have a battery.
  shines({part,holder,member,power,x,z},mains){
    return part.mat===MAT.GLOW&&!holder.active&&(!member||member.standing)&&(power===WARNING||mains.lit(x,z))?power:0
  }
  // Looks at a few lamps in turn, at all of them when the power changed.
  update(frame){
    const {arena,power}=frame
    if(this.city!==arena.city)return this.enter(arena,power)
    if(!this.count||!(frame.look.night>0))return
    const all=this.version!==power.version,n=all?this.count:Math.ceil(this.count/ROUNDS)
    this.version=power.version
    let first=FIELD.depth,last=-1
    for(let k=0;k<n;k++){
      const lamp=this.lamps[this.next=(this.next+1)%this.count],lit=this.shines(lamp,power)
      if(lit===lamp.lit)continue
      this.light(lamp,this.next,lit)
      for(const slot of lamp.slots){
        const row=Math.floor(slot/(FIELD.width*FIELD.slots))
        first=Math.min(first,row);last=Math.max(last,row)
      }
    }
    if(last>=0)this.write(first,last+1)
  }
  light(lamp,i,lit){
    lamp.lit=lit
    this.list[i*4+3]=lit
    for(const slot of lamp.slots)this.table[slot*4+3]=lit*lamp.strength
  }
  write(first,last){
    const gl=this.ctx.gl,width=FIELD.width*FIELD.slots
    for(let i=0;i<this.count;i++)this.light(this.lamps[i],i,this.lamps[i].lit)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.field)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,first,width,last-first,gl.RGBA,gl.FLOAT,this.table,first*width*4)
    gl.bindTexture(gl.TEXTURE_2D,this.places)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,ROW,LIST/ROW,gl.RGBA,gl.FLOAT,this.list)
  }
  bind(program){return program.tex('lampField',this.field)}
}

// Most lamps are warm. A few streets have had theirs replaced by white ones.
// While night falls they come on one after the other, each when it is dark enough for it.
export const lampHueGLSL=`
float lampOn(vec2 xz){
  if(hour.x>.58)return 1.;
  float own=.06+.46*fract(sin(dot(floor(xz),vec2(41.31,289.17)))*43758.5453);
  return smoothstep(own,own+.04,hour.x);
}
vec3 lampHue(vec2 xz){
  float street=fract(sin(dot(floor(xz/56.+.5),vec2(12.9898,78.233)))*43758.5453);
  return mix(mix(vec3(1.,.66,.34),vec3(1.,.76,.47),street*1.6),vec3(.93,.95,.90),step(.78,street));
}
`
// Light of the lamps around a point. Needs cityMapGLSL for the houses between.
export const lampFieldGLSL=lampHueGLSL+`
uniform sampler2D lampField; // four numbers a lamp: place and power, a dozen lamps a cell
const int LAMPS_PER_CELL=${FIELD.slots};
const float LAMP_REACH=${FIELD.reach}.;
// Tells whether a house stands between a point and a lamp.
float lampFree(vec3 p,vec3 lamp){
  float free=1.;
  for(int i=1;i<4;i++){
    vec3 q=mix(p,lamp,float(i)*.25);
    free*=step(cityRoof(q.xz,-99.),q.y+3.);
  }
  return free;
}
// Direction and power of lamp i near p. Returns false after the last one.
bool lampNear(vec3 p,int i,out vec3 L,out vec3 power){
  L=vec3(0.,1.,0.);power=vec3(0.);
  ivec2 c=ivec2(floor((p.xz-vec2(${FIELD.left}.,${FIELD.top}.))/${FIELD.cell}.));
  if(any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,ivec2(${FIELD.width},${FIELD.depth}))))return false;
  vec4 lamp=texelFetch(lampField,ivec2(c.x*LAMPS_PER_CELL+i,c.y),0);
  if(lamp.y==0.)return false;
  vec3 d=lamp.xyz-p;
  float d2=dot(d,d);
  if(lamp.w<=0.||d2>LAMP_REACH*LAMP_REACH)return true;
  L=d*inversesqrt(d2);
  // The head throws its light down and sideways, next to nothing above itself.
  float window=1.-d2/(LAMP_REACH*LAMP_REACH),beam=.05+.95*smoothstep(-.04,.46,L.y);
  power=lampHue(lamp.xz)*(${POWER}.*lamp.w*lampOn(lamp.xz)*window*window*beam/(d2+1.));
  return true;
}
`
