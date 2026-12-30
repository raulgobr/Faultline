import {H,MAT} from '../game/common.js'
import {CENTRAL,NORTH,WATER} from '../game/world.js'
import {SURFACE,hash12,wallOf} from './block-walls.js'

// The city as a height field, one metre per texel. Both islands fit, so the
// map never moves with the player. Light and reflections trace against it.
export const MAP={left:-256,top:-768,width:512,depth:1024,levels:8}
export {SURFACE}

const decode=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
const curve=Array.from({length:256},(_,i)=>decode(i))
// Colours are stored as the square root of linear light in eight bits.
const encode=v=>Math.min(255,Math.round(Math.sqrt(Math.max(0,v))*255))
const word=(r,g,b,kind)=>(encode(r)|encode(g)<<8|encode(b)<<16|kind<<24)>>>0
const linear=color=>[curve[color>>16&255],curve[color>>8&255],curve[color&255]]
export const paintWord=(color,kind,gain=1)=>word(...linear(color).map(v=>v*gain),kind)

// Flat street surfaces: what they are, and what brings the authored colour to
// the average albedo of the material that is drawn there.
const flats=new Map([[MAT.ROAD,[SURFACE.ROAD,.48]],[MAT.PAVING,[SURFACE.PAVING,.435]],[MAT.GRASS,[SURFACE.GRASS,.39]],
  [MAT.MARK,[SURFACE.ROAD,.8]],[MAT.CONCRETE,[SURFACE.PAVING,.5]],[MAT.WOOD,[SURFACE.PAVING,.5]],
  [MAT.GLASS,[SURFACE.PAVING,.2]],[MAT.VENT,[SURFACE.PAVING,.4]]])
// What light the leaf photographs and the gaps between them leave of a tint.
const LEAF=[.5,.6,.33]
const sea=word(.013,.028,.031,SURFACE.WATER),deck=word(.062,.064,.066,SURFACE.DECK)

// Half extents of a part on the map, for any turn about the vertical axis.
function footprint(a){
  const c=Math.abs(1-2*a.q.y*a.q.y),s=Math.abs(2*a.q.y*a.q.w)
  return [(c*a.s.x+s*a.s.z)*.5,(s*a.s.x+c*a.s.z)*.5]
}
const storeys=(rows,i)=>{let f=rows.length;while(f&&!rows[f-1].tiles[i].alive)f--;return f}
// Rooftop plant and stepped crowns that change the silhouette.
const silhouette=a=>!a.cosmetic&&a.s.y>1.2&&Math.min(a.s.x,a.s.z)>2&&Math.abs(a.q.x)+Math.abs(a.q.z)<.01

export class BlockMap{
  constructor(){
    // Two channels per texel: the roof height, and room for the height of the
    // shadow edge which the graphics card fills in.
    this.levels=Array.from({length:MAP.levels},(_,l)=>new Float32Array((MAP.width>>l)*(MAP.depth>>l)*2))
    // Two words per texel. The first is colour and kind, the second the corner
    // of the building, or colour and height of the tree above the ground.
    this.facade=new Uint32Array(MAP.width*MAP.depth*2)
    this.street=new Uint32Array(MAP.width*MAP.depth)
    this.crowns=new Uint32Array(MAP.width*MAP.depth)
    this.changes=[]
  }
  // Returns the changed rectangles in texels, an empty list most of the time.
  update(arena){
    this.changes.length=0
    const bridges=arena.bridges??[]
    if(arena.city!==this.city)return this.build(arena,bridges)
    let work=0
    for(const b of bridges)work+=b.revision
    if(this.version===arena.revision&&this.bridgeWork===work)return this.changes
    this.version=arena.revision
    for(const entry of this.towers)if(this.measure(entry))this.redraw(entry,()=>this.tower(entry))
    if(this.bridgeWork!==work){
      this.bridgeWork=work
      for(const entry of this.spans)if(entry.revision!==entry.b.revision)this.redraw(entry,()=>this.span(entry))
    }
    return this.changes
  }
  build(arena,bridges){
    const {city}=arena
    this.city=city
    this.version=arena.revision
    this.bridgeWork=bridges.reduce((n,b)=>n+b.revision,0)
    this.pave(city.fixed)
    this.plant(city.props??[])
    const all={x0:0,z0:0,x1:MAP.width,z1:MAP.depth}
    this.clear(all)
    this.towers=city.towers.map(b=>({b,tops:new Uint8Array(b.nx*b.nz),rect:this.rect(b.x,b.z,b.w*.5,b.d*.5)}))
      .filter(e=>e.rect)
    this.spans=bridges.map(b=>({b,rect:this.spanRect(b)})).filter(e=>e.rect)
    for(const entry of this.spans)this.span(entry)
    for(const entry of this.towers){this.measure(entry);this.tower(entry)}
    this.reduce(all)
    this.changes.push(all)
    return this.changes
  }
  // Nothing in the city reaches higher than this.
  get ceiling(){
    const top=this.levels[MAP.levels-1]
    let high=8
    for(let i=0;i<top.length;i+=2)if(top[i]>high)high=top[i]
    return high+.5
  }
  rect(x,z,hx,hz){
    const x0=Math.max(0,Math.round(x-hx-MAP.left)),x1=Math.min(MAP.width,Math.round(x+hx-MAP.left))
    const z0=Math.max(0,Math.round(z-hz-MAP.top)),z1=Math.min(MAP.depth,Math.round(z+hz-MAP.top))
    return x1>x0&&z1>z0?{x0,z0,x1,z1}:null
  }
  // Ground colours never change, so buildings can be erased over them.
  pave(fixed){
    const ground=this.street
    ground.fill(sea)
    const slab=paintWord(0x686663,SURFACE.PAVING,.75)
    for(const l of [CENTRAL,NORTH]){
      const r=this.rect((l.left+l.right)/2,(l.top+l.bottom)/2,(l.right-l.left)/2,(l.bottom-l.top)/2)
      for(let z=r.z0;z<r.z1;z++)ground.fill(slab,z*MAP.width+r.x0,z*MAP.width+r.x1)
    }
    for(const a of fixed){
      const flat=flats.get(a.mat),top=a.p.y+a.s.y*.5
      if(flat&&a.s.y<.9&&top>-.5&&top<1.2&&a.s.x*a.s.z>.3)this.blend(a,...flat)
    }
  }
  // Trees break up the bright pavements, in the light and in every mirror.
  plant(props){
    this.crowns.fill(0)
    for(const o of props)if(o.kind==='tree'){
      const crown=o.parts[1],at=crown.p.clone().applyQuaternion(o.q).add(o.p),reach=crown.s.x*.5
      const top=Math.min(255,Math.round((at.y+crown.s.y*.5)*8)),paint=word(...linear(crown.color).map((v,i)=>v*LEAF[i]),top)
      const r=this.rect(at.x,at.z,reach,reach)
      if(!r)continue
      for(let z=r.z0;z<r.z1;z++)for(let x=r.x0;x<r.x1;x++){
        const away=Math.hypot(x+.5+MAP.left-at.x,z+.5+MAP.top-at.z),i=z*MAP.width+x
        if(away>reach*(.66+.34*hash12(x,z))||this.street[i]>>>24===SURFACE.WATER)continue
        this.street[i]=(this.street[i]&0xffffff|SURFACE.TREE<<24)>>>0
        this.crowns[i]=paint
      }
    }
  }
  // Narrow markings only tint the texels they cross.
  blend(a,kind,gain){
    const [hx,hz]=footprint(a),x0=a.p.x-hx-MAP.left,x1=x0+hx*2,z0=a.p.z-hz-MAP.top,z1=z0+hz*2
    const share=Math.min(1,a.s.x*a.s.z/(4*hx*hz)),paint=paintWord(a.color,kind,gain)
    for(let z=Math.max(0,Math.floor(z0));z<Math.min(MAP.depth,z1);z++)for(let x=Math.max(0,Math.floor(x0));x<Math.min(MAP.width,x1);x++){
      const i=z*MAP.width+x,old=this.street[i]
      const cover=share*(Math.min(x+1,x1)-Math.max(x,x0))*(Math.min(z+1,z1)-Math.max(z,z0))
      if(cover>.96){this.street[i]=paint;continue}
      let mixed=(cover>=.5?paint:old)&0xff000000
      for(const shift of [0,8,16]){
        const from=old>>>shift&255,to=paint>>>shift&255
        mixed|=Math.round(Math.sqrt(from*from*(1-cover)+to*to*cover))<<shift
      }
      this.street[i]=mixed>>>0
    }
  }
  clear({x0,z0,x1,z1}){
    const roof=this.levels[0]
    for(let z=z0;z<z1;z++)for(let x=x0,i=z*MAP.width+x0;x<x1;x++,i++){
      const s=this.street[i]
      roof[i*2]=s>>>24===SURFACE.WATER?WATER:0
      this.facade[i*2]=s
      this.facade[i*2+1]=this.crowns[i]
    }
  }
  fill(rect,height,paint,corner){
    if(!rect)return
    const roof=this.levels[0]
    for(let z=rect.z0;z<rect.z1;z++)for(let x=rect.x0,i=z*MAP.width+rect.x0;x<rect.x1;x++,i++){
      if(roof[i*2]>height)continue
      roof[i*2]=height
      this.facade[i*2]=paint
      this.facade[i*2+1]=corner
    }
  }
  // Reads which bays still stand. True when the silhouette has changed.
  measure(entry){
    const {b,tops}=entry
    let changed=entry.crown!==b.crown||entry.fittings!==b.crown.length
    entry.crown=b.crown
    entry.fittings=b.crown.length
    for(let i=0;i<tops.length;i++){
      const n=storeys(b.rows,i)
      if(tops[i]!==n){tops[i]=n;changed=true}
    }
    return changed
  }
  redraw(entry,draw){
    this.clear(entry.rect)
    draw()
    this.reduce(entry.rect)
    this.changes.push({...entry.rect})
  }
  tower({b,tops}){
    const pane=b.residential?b.rows[0]?.tiles[0].parts.find(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF):null
    const wall=wallOf(b,linear(pane?.color??b.shade)),paint=word(...wall.paint,wall.kind)
    const corner=(Math.round((b.x-b.w*.5-MAP.left)*32)|Math.round((b.z-b.d*.5-MAP.top)*16)<<14)>>>0
    let standing=false
    for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;j++){
      const n=tops[i*b.nz+j]
      if(!n)continue
      standing=true
      this.fill(this.rect(b.x+(i+.5)*b.dx-b.w*.5,b.z+(j+.5)*b.dz-b.d*.5,b.dx*.5,b.dz*.5),b.base+n*H,paint,corner)
    }
    if(!standing)return
    for(const a of b.crown)if(silhouette(a)){
      const [hx,hz]=footprint(a)
      this.fill(this.rect(a.p.x,a.p.z,hx,hz),a.p.y+a.s.y*.5,paintWord(a.color,SURFACE.PLAIN,.8),0)
    }
  }
  spanRect(b){
    let r=null
    for(const u of b.units){
      const [hx,hz]=footprint(u),part=this.rect(u.p.x,u.p.z,hx,hz)
      if(part)r=r?{x0:Math.min(r.x0,part.x0),z0:Math.min(r.z0,part.z0),x1:Math.max(r.x1,part.x1),z1:Math.max(r.z1,part.z1)}:part
    }
    return r
  }
  // The deck counts as street level. Pier legs are solid columns.
  span(entry){
    const {b}=entry
    entry.revision=b.revision
    for(const u of b.deck)if(u.standing)this.fill(this.rect(u.p.x,u.p.z,...footprint(u)),0,deck,0)
    for(const p of b.pylons??[])for(const u of p.legs??[])if(u.standing)
      this.fill(this.rect(u.p.x,u.p.z,...footprint(u)),u.top??u.p.y+u.s.y*.5,paintWord(0xb4b2aa,SURFACE.PLAIN,.8),0)
  }
  // Carry the highest roof of every 2 x 2 group up the pyramid.
  reduce({x0,z0,x1,z1}){
    for(let l=1;l<MAP.levels;l++){
      const fine=this.levels[l-1],coarse=this.levels[l],w=MAP.width>>l
      x0>>=1;z0>>=1;x1=x1+1>>1;z1=z1+1>>1
      for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
        const i=(z*w*2+x)*4,j=i+w*4
        const a=fine[i]>fine[i+2]?fine[i]:fine[i+2],b=fine[j]>fine[j+2]?fine[j]:fine[j+2]
        coarse[(z*w+x)*2]=a>b?a:b
      }
    }
  }
}
