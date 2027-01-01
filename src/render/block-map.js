import {H,MAT} from '../game/common.js'
import {WATER} from '../game/world.js'
import {SURFACE,hash12,wallOf} from './block-walls.js'
import {HOME,Regions} from './block-shores.js'
import {MAP,MapFrame,meets,overlap} from './block-frame.js'

// The city as a height field, one metre per texel. Light and reflections trace
// against it. It covers the surroundings of the player, see block-frame.js.
export {HOME,MAP,SURFACE}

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
export const SEA=word(.013,.028,.031,SURFACE.WATER)
const deck=word(.062,.064,.066,SURFACE.DECK)

// Two colours, the second with this share. It also says what the texel is once
// it covers more than half of it.
function mixed(old,paint,cover){
  let word=(cover>=.5?paint:old)&0xff000000
  for(let shift=0;shift<24;shift+=8){
    const from=old>>>shift&255,to=paint>>>shift&255
    word|=Math.round(Math.sqrt(from*from*(1-cover)+to*to*cover))<<shift
  }
  return word>>>0
}
// Half extents of a part on the map, for any turn about the vertical axis.
function footprint(a){
  const c=Math.abs(1-2*a.q.y*a.q.y),s=Math.abs(2*a.q.y*a.q.w)
  return [(c*a.s.x+s*a.s.z)*.5,(s*a.s.x+c*a.s.z)*.5]
}
const storeys=(rows,i)=>{let f=rows.length;while(f&&!rows[f-1].tiles[i].alive)f--;return f}
// Rooftop plant and stepped crowns that change the silhouette.
const silhouette=a=>!a.cosmetic&&a.s.y>1.2&&Math.min(a.s.x,a.s.z)>2&&Math.abs(a.q.x)+Math.abs(a.q.z)<.01
// The shores across the water rise while the game is running: rows that are
// finished together, and milliseconds of one picture for this work.
const STRIP=64,BUDGET=.8
// Texels that one step of this work writes at most: a third of a millisecond.
const STROKE=24000
// Open water that is spread out at once where the window has moved.
const SHEET=[128,256]
const middle=(r,x,z)=>Math.hypot((r.x0+r.x1)*.5-x,(r.z0+r.z1)*.5-z)

export class BlockMap{
  constructor(){
    // Two channels per texel: the roof height, and room for the height of the
    // shadow edge which the graphics card fills in.
    this.levels=Array.from({length:MAP.levels},(_,l)=>new Float32Array((MAP.width>>l)*(MAP.depth>>l)*2))
    // Two words per texel. The first is colour and kind, the second the corner
    // of the building, or colour and height of the tree above the ground.
    this.facade=new Uint32Array(MAP.width*MAP.depth*2)
    this.street=new Uint32Array(MAP.width*MAP.depth).fill(SEA)
    this.crowns=new Uint32Array(MAP.width*MAP.depth)
    for(const level of this.levels)level.fill(WATER)
    this.changes=[]
    this.frame=new MapFrame()
    this.regions=null
    this.moving=false     // the window has moved, and what came in is not there yet
    this.hurry=false      // the picture was cut: all of it in the next update
    // Rectangles that hold more than open water, and the shores still to come.
    this.land=[]
    this.rising=[]
    this.towers=[]
    this.spans=[]
    this.high=0
  }
  get growing(){return this.rising.length>0}
  // Moves the window with the player. The land that comes in rises behind it, like
  // the shores at the start, or at once where the picture is cut anyway.
  follow(eye,atOnce=false){
    if(!this.regions||this.growing&&!this.moving||!this.frame.follow(eye))return false
    const {unknown}=this.frame,x=eye.x-MAP.left,z=eye.z-MAP.top
    this.moving=true
    this.rising=[this.wash(unknown)]
    for(const region of this.regions.all.sort((a,b)=>middle(a.rect,x,z)-middle(b.rect,x,z)))for(const r of unknown){
      const part=overlap(region.rect,r)
      if(part)this.rising.push(this.raise(region,part))
    }
    this.hurry=atOnce
    return true
  }
  // Everything that came in is there. Returns what that was.
  arrive(){
    const {unknown}=this.frame
    this.moving=false
    this.frame.known=this.frame.whole
    return unknown
  }
  // Returns the changed rectangles in texels, an empty list most of the time.
  update(arena){
    this.changes.length=0
    const bridges=arena.bridges??[]
    if(arena.city!==this.city)return this.build(arena,bridges)
    if(this.rising.length)this.grow()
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
  // The island at once, as one change of the whole map.
  build(arena,bridges){
    const {city}=arena,regions=this.regions=new Regions(city)
    this.flood()
    this.city=city
    this.version=arena.revision
    this.bridgeWork=bridges.reduce((n,b)=>n+b.revision,0)
    this.deal(city,regions)
    this.towers=[]
    this.spans=bridges.map(b=>({b,rect:this.spanRect(b)})).filter(e=>e.rect)
    for(const _ of this.raise(regions.home));
    for(const {rect} of this.spans){this.reduce(rect);this.land.push(rect)}
    this.rising=regions.rising.filter(region=>meets(region.rect,this.frame.whole)).map(region=>this.raise(region))
    this.changes.length=0
    this.changes.push({x0:0,z0:0,x1:MAP.width,z1:MAP.depth})
    return this.changes
  }
  // The last city leaves open water behind.
  flood(){
    const {frame}=this,all=frame.away||this.moving
    this.rising=[]
    this.moving=false
    frame.home()
    for(const r of all?[frame.whole]:this.land)this.drown(r)
    this.land=[]
  }
  drown(rect){
    for(const r of this.frame.stored(rect))for(let z=r.z0,i=z*MAP.width;z<r.z1;z++,i+=MAP.width){
      this.street.fill(SEA,i+r.x0,i+r.x1)
      this.crowns.fill(0,i+r.x0,i+r.x1)
    }
    this.clear(rect)
    this.reduce(rect)
  }
  *wash(rects){
    const [w,d]=SHEET
    for(const r of rects)for(let z0=r.z0;z0<r.z1;z0+=d)for(let x0=r.x0;x0<r.x1;x0+=w){
      const sheet={x0,z0,x1:Math.min(r.x1,x0+w),z1:Math.min(r.z1,z0+d),water:true}
      this.drown(sheet)
      this.changes.push(sheet)
      yield
    }
  }
  deal({fixed,props,towers},regions){
    for(const a of fixed){
      const flat=flats.get(a.mat),top=a.p.y+a.s.y*.5
      if(!flat||a.sector!==undefined||a.s.y>=.9||top<=-.5||top>=1.2||a.s.x*a.s.z<=.3)continue
      regions.at(a.p.x-MAP.left,a.p.z-MAP.top,...footprint(a))?.parts.push(a)
    }
    // Conifers and the solid trunks of the woods have no round crown.
    for(const o of props??[])if(o.kind==='tree'&&o.parts[1])regions.at(o.p.x-MAP.left,o.p.z-MAP.top,o.s.x,o.s.z)?.trees.push(o)
    for(const b of towers)regions.at(b.x-MAP.left,b.z-MAP.top,b.w*.5,b.d*.5)?.towers.push(b)
  }
  grow(){
    const until=this.hurry?Infinity:performance.now()+BUDGET
    while(this.rising.length&&performance.now()<until)if(this.rising[0].next().done)this.rising.shift()
  }
  // Ground colours never change, so they are painted first and buildings can be
  // erased over them. Then the region goes into the map strip by strip.
  // Only what lies within `bounds` is painted.
  *raise(region,bounds=region.rect){
    const {lands,parts,trees,towers}=region,rect=overlap(bounds,this.frame.whole)
    if(!rect)return
    // A restart may interrupt this shore at any yield. Remember the area
    // before the first write so flood() can erase a partial map too.
    this.land.push(rect)
    const slab=paintWord(0x686663,SURFACE.PAVING,.75)
    for(const l of lands){
      const land=overlap(this.box((l.left+l.right)/2,(l.top+l.bottom)/2,(l.right-l.left)/2,(l.bottom-l.top)/2),rect)
      if(land)for(const r of this.frame.stored(land))
        for(let z=r.z0;z<r.z1;z++)this.street.fill(slab,z*MAP.width+r.x0,z*MAP.width+r.x1)
    }
    yield
    for(let i=0;i<parts.length;i++){
      const a=parts[i],[kind,gain]=flats.get(a.mat)
      if(a.s.x*a.s.z>STROKE)yield* this.spread(a,kind,gain,rect)
      else this.blend(a,kind,gain,rect)
      if(i%32===31)yield
    }
    for(const [i,o] of trees.entries()){this.plant(o,rect);if(i%8===7)yield}
    if(!region.entries){
      region.entries=[]
      for(const b of towers){
        const entry={b,tops:new Uint8Array(b.nx*b.nz),rect:this.box(b.x,b.z,b.w*.5,b.d*.5)}
        this.measure(entry)
        region.entries.push(entry)
        this.towers.push(entry)
        yield
      }
    }
    const rows=Math.min(STRIP,Math.max(8,Math.floor(STROKE/(rect.x1-rect.x0))))
    for(let z0=rect.z0;z0<rect.z1;z0+=rows){
      const strip={x0:rect.x0,z0,x1:rect.x1,z1:Math.min(rect.z1,z0+rows)}
      this.clear(strip)
      for(const entry of this.spans)if(meets(entry.rect,strip))this.span(entry)
      for(const entry of this.towers)if(meets(entry.rect,strip))this.tower(entry)
      this.reduce(strip)
      this.changes.push(strip)
      yield
    }
  }
  // Nothing in the city reaches higher than this.
  get ceiling(){
    if(!this.high){
      const top=this.levels[MAP.levels-1]
      this.high=8
      for(let i=0;i<top.length;i+=2)if(top[i]>this.high)this.high=top[i]
    }
    return this.high+.5
  }
  box(x,z,hx,hz){
    return {x0:Math.round(x-hx-MAP.left)|0,z0:Math.round(z-hz-MAP.top)|0,x1:Math.round(x+hx-MAP.left)|0,z1:Math.round(z+hz-MAP.top)|0}
  }
  // Trees break up the bright pavements, in the light and in every mirror.
  plant(o,bounds){
    const crown=o.parts[1]
    // A bare pole in the timber town shades nothing.
    if(!crown)return
    const at=crown.p.clone().applyQuaternion(o.q).add(o.p),reach=crown.s.x*.5
    const top=Math.min(255,Math.round((at.y+crown.s.y*.5)*8)),paint=word(...linear(crown.color).map((v,i)=>v*LEAF[i]),top)
    const r=overlap(this.box(at.x,at.z,reach,reach),bounds)
    if(!r)return
    for(let z=r.z0;z<r.z1;z++)for(let x=r.x0;x<r.x1;x++){
      const away=Math.hypot(x+.5+MAP.left-at.x,z+.5+MAP.top-at.z),i=this.frame.index(x,z)
      // The ragged edge is drawn from the corner of the island.
      if(away>reach*(.66+.34*hash12(x-HOME.x0,z-HOME.z0))||this.street[i]>>>24===SURFACE.WATER)continue
      this.street[i]=(this.street[i]&0xffffff|SURFACE.TREE<<24)>>>0
      this.crowns[i]=paint
    }
  }
  // A meadow or an airfield goes down in bands.
  *spread(a,kind,gain,bounds){
    const [hx,hz]=footprint(a),part=overlap(this.box(a.p.x,a.p.z,hx+1,hz+1),bounds)
    if(!part)return
    const rows=Math.max(1,Math.floor(STROKE/(part.x1-part.x0)))
    for(let z0=part.z0;z0<part.z1;z0+=rows){
      this.blend(a,kind,gain,{...part,z0,z1:Math.min(part.z1,z0+rows)})
      yield
    }
  }
  // Narrow markings only tint the texels they cross.
  blend(a,kind,gain,bounds){
    const [hx,hz]=footprint(a),x0=a.p.x-hx-MAP.left,x1=x0+hx*2,z0=a.p.z-hz-MAP.top,z1=z0+hz*2
    if(x1<=bounds.x0||x0>=bounds.x1||z1<=bounds.z0||z0>=bounds.z1)return
    const {street,frame}=this,{seamX}=frame,share=Math.min(1,a.s.x*a.s.z/(4*hx*hz)),paint=paintWord(a.color,kind,gain)
    const from=Math.max(bounds.x0,Math.floor(x0))|0,left=Math.max(bounds.z0,Math.floor(z0))|0
    const endX=Math.ceil(Math.min(bounds.x1,x1))|0,endZ=Math.ceil(Math.min(bounds.z1,z1))|0
    for(let z=left;z<endZ;z++){
      const deep=share*(Math.min(z+1,z1)-Math.max(z,z0))
      for(let x=from,i=frame.index(from,z);x<endX;x++,i++){
        if(x===seamX&&x>from)i-=MAP.width
        const cover=deep*(Math.min(x+1,x1)-Math.max(x,x0))
        street[i]=cover>.96?paint:mixed(street[i],paint,cover)
      }
    }
  }
  clear(rect){
    const roof=this.levels[0]
    for(const {x0,z0,x1,z1} of this.frame.stored(rect))for(let z=z0;z<z1;z++)for(let x=x0,i=z*MAP.width+x0;x<x1;x++,i++){
      const s=this.street[i]
      roof[i*2]=s>>>24===SURFACE.WATER?WATER:0
      this.facade[i*2]=s
      this.facade[i*2+1]=this.crowns[i]
    }
  }
  fill(rect,height,paint,corner){
    const roof=this.levels[0]
    for(const {x0,z0,x1,z1} of this.frame.stored(rect))for(let z=z0;z<z1;z++)for(let x=x0,i=z*MAP.width+x0;x<x1;x++,i++){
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
    const rect=overlap(entry.rect,this.frame.whole)
    if(!rect)return
    this.clear(rect)
    draw()
    this.reduce(rect)
    this.changes.push(rect)
  }
  tower({b,tops}){
    const pane=b.residential?b.rows[0]?.tiles[0].parts.find(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF):null
    const wall=wallOf(b,linear(pane?.color??b.shade)),paint=word(...wall.paint,wall.kind)
    // The numbers begin again after 2 km along x and 4 km along z.
    const corner=(Math.round((b.x-b.w*.5-MAP.left)*32)&65535|Math.round((b.z-b.d*.5-MAP.top)*16)<<16)>>>0
    let standing=false
    for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;j++){
      const n=tops[i*b.nz+j]
      if(!n)continue
      standing=true
      this.fill(this.box(b.x+(i+.5)*b.dx-b.w*.5,b.z+(j+.5)*b.dz-b.d*.5,b.dx*.5,b.dz*.5),b.base+n*H,paint,corner)
    }
    if(!standing)return
    for(const a of b.crown)if(silhouette(a)){
      const [hx,hz]=footprint(a)
      this.fill(this.box(a.p.x,a.p.z,hx,hz),a.p.y+a.s.y*.5,paintWord(a.color,SURFACE.PLAIN,.8),0)
    }
  }
  spanRect(b){
    let r=null
    for(const u of b.units){
      const [hx,hz]=footprint(u),part=this.box(u.p.x,u.p.z,hx,hz)
      r=r?{x0:Math.min(r.x0,part.x0),z0:Math.min(r.z0,part.z0),x1:Math.max(r.x1,part.x1),z1:Math.max(r.z1,part.z1)}:part
    }
    return r
  }
  // The deck counts as street level. Pier legs are solid columns.
  span(entry){
    const {b}=entry
    entry.revision=b.revision
    for(const u of b.deck)if(u.standing)this.fill(this.box(u.p.x,u.p.z,...footprint(u)),0,deck,0)
    for(const p of b.pylons??[])for(const u of p.legs??[])if(u.standing)
      this.fill(this.box(u.p.x,u.p.z,...footprint(u)),u.top??u.p.y+u.s.y*.5,paintWord(0xb4b2aa,SURFACE.PLAIN,.8),0)
  }
  // Carry the highest roof of every 2 x 2 group up the pyramid.
  reduce(rect){
    this.high=0
    for(const r of this.frame.stored(rect))this.lift(r)
  }
  lift({x0,z0,x1,z1}){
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
