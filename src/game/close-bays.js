// Close-up bays: what the front of a tower shows within a few dozen metres.
//
// A maker is registered for one kind of front. It gets a `site`, one bay of one
// storey, and returns the parts that are drawn there instead of the usual ones,
// or null to leave them. Only the picture changes: what one can hit and break
// are still the parts of the tile. close-facades.js decides where and when.
import {H,MAT as M,part,placed,vec} from './common.js'
import {loaded} from './close-ups.js'

export const BAY=5.2
// Marks in `glassEdge`, where a pane notes its torn edge (facade-layout.js): a
// close-up, and one whose uv begins in the middle of the bay instead of the left.
export const CLOSE_UP=6, RIGHT_HALF=7
const STYLES=['curtain','grid','stone','piers','deco','steel']
const makers=new Map(),mounts=[],crowns=[]
// A street door comes before the shop or lobby whose bay it stands in, no matter
// which of the two makers is registered first. make(site) returns null elsewhere.
let entrance=()=>null
export const closeEntrance=make=>{entrance=make}
const doorFirst=make=>site=>entrance(site)??make(site)
makers.set('street',{make:doorFirst(()=>null),recess:0,strip:false})

// street: the storey with shops and lobbies. brick: homes. The rest: offices.
// `bays` of a tower names kinds of its own, by storey.
export const kindOf=(b,f)=>b.bays?.[f]??(!f&&!b.plain?'street':b.residential?'brick':STYLES[b.style])
// make(site) returns a list of parts in world space, or null. recess: metres
// from the wall to its deepest glass. strip: openings run on past the floors.
// Several makers may share a kind, such as shops and doorways of the street:
// the first one that returns parts has the bay.
export const closeBay=(kind,make,{recess=.3,strip=false}={})=>{
  const other=makers.get(kind)
  makers.set(kind,{make:other?site=>other.make(site)??make(site):make,recess:Math.max(recess,other?.recess??0),strip:strip||!!other?.strip})
}
// change(site,parts) returns the list with other pieces in it: fire escapes,
// air conditioners, balconies. Runs on every close bay, whatever its kind.
export const closeMount=change=>{mounts.push(change)}
// make(b,parts) returns what stands on a roof near by.
export const closeCrown=make=>{crowns.push(make)}
// The storeys of a works wear a skin of sheets instead of windows, and it brings its
// own maker, see areas/power-buildings.js. A sheet is the pane of its bay. The old
// town dresses its shops and halls itself.
export const frontOf=(b,f)=>{
  const skin=b.rows[f]?.skin
  return skin?skin.close:b.ownStreet&&!f?undefined:makers.get(kindOf(b,f))
}
export const crownOf=b=>crowns.reduce((parts,make)=>make(b,parts)??parts,b.crown)

export const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
export const isSheet=a=>!!a.skin&&!a.joint
const isFront=a=>isPane(a)||isSheet(a)
// A quarter turn: 0 looks along +z, 1 +x, 2 -z, 3 -x.
const sideOf=q=>Math.abs(q.y)<.3?0:Math.abs(q.y)>.9?2:q.y*q.w>0?1:3
export const NORMALS=[[0,1],[1,0],[0,-1],[-1,0]]

// A whole number as even as dice from four small ones, the same in every game.
function mixed(a,b,c,d){
  let h=Math.imul(a+1,0x9e3779b1)^Math.imul(b+7,0x85ebca6b)^Math.imul(c+13,0xc2b2ae35)^Math.imul(d+29,0x27d4eb2f)
  h=Math.imul(h^h>>>15,0x2c1b3c6d)
  h=Math.imul(h^h>>>12,0x297a2d39)
  return (h^h>>>15)>>>0
}

class Site{
  constructor(b,row,tile,pane,usual){
    const side=sideOf(pane.q),{i,j}=tile
    const across=side%2?b.nz:b.nx,at=[i,b.nz-1-j,b.nx-1-i,j][side]
    Object.assign(this,{b,row,tile,pane,side,usual,f:row.f,
      n:across,at,                              // bays in this front, and which one from the left
      first:at===0,last:at===across-1,          // at a corner of the building
      top:row.f===b.rows.length-1,
      normal:NORMALS[side]})
    // Panes are cut short at the corners. A close-up fills its whole bay.
    this.p=side%2?vec(pane.p.x,tile.p.y,tile.p.z):vec(tile.p.x,tile.p.y,pane.p.z)
  }
  // Dice of this bay, from 0 to 1, one for each k.
  dice(k){return mixed(this.b.index??0,this.f*8+this.side,this.at,k)/4294967296}
  // The same for the whole building, or for all of one storey.
  house(k){return mixed(this.b.index??0,991,0,k)/4294967296}
  storey(k){return mixed(this.b.index??0,this.f,997,k)/4294967296}
  // A shape in the material of the facade. Its box is that of the pane: 5.2 x 4
  // x .36 m around the middle of the wall, whose outer face is at z=.18. The
  // model of a left window shows the right one of the bay with `right`.
  facade(shape,right=false){
    this.uses(shape)
    const p=this.p.clone()
    if(right)p.add(vec(BAY/2,0,0).applyQuaternion(this.pane.q))
    return {...this.pane,p,s:vec(BAY,H,.36),shape,glassEdge:right?RIGHT_HALF:CLOSE_UP}
  }
  // Another shape in the box of the bay, with a colour and material of its own.
  piece(shape,color,mat=M.CONCRETE,param=0){
    this.uses(shape)
    return {...part(0,0,0,BAY,H,.36,color,mat,this.pane.q,shape,param),p:this.p.clone()}
  }
  // Without its models (they load last, and simple graphics have none) a bay
  // keeps its usual parts.
  uses(shape){if(!loaded.names.has(shape))this.lacking=true}
  // Parts in the frame of the bay: x to the right, y up from the middle, z out.
  place(parts){return placed(parts,this.p,this.pane.q)}
}

// Which of a tile's parts hang on this front. A corner tile has two.
function mountedOn(tile,side,first){
  const [x,z]=NORMALS[side],out=a=>(a.p.x-tile.p.x)*x+(a.p.z-tile.p.z)*z
  const other=tile.parts.filter(isFront).map(a=>sideOf(a.q)).find(k=>k!==side)
  if(other===undefined)return tile.parts
  const [u,w]=NORMALS[other],aside=a=>(a.p.x-tile.p.x)*u+(a.p.z-tile.p.z)*w
  return tile.parts.filter(a=>{const d=out(a)-aside(a);return Math.abs(d)<.02?first:d>0})
}
// Bullets and blades leave shorter pieces, holes and cracked glass. What has
// been hit is drawn as it is. An open doorway (openings.js) cuts ribs as well.
const whole=tile=>tile.parts.every(a=>!a.pitting&&(a.entry||!isFront(a)&&!a.pillar||!a.glassEdge&&a.s.y===H))

// The sides on which a tile is at the edge of its tower.
const sidesOf=(b,{i,j})=>[j===b.nz-1&&0,i===b.nx-1&&1,j===0&&2,i===0&&3].filter(k=>k!==false)
// The fronts of one tile: [{site, parts}], parts null where the usual ones stay.
export function frontsOf(b,row,tile){
  const front=frontOf(b,row.f),panes=tile.parts.filter(isFront)
  const untouched=front&&whole(tile)
  // A wall of brick or sheets has no pane that could be replaced.
  if(!panes.length)return sidesOf(b,tile).map((side,k)=>({site:{p:tile.p,normal:NORMALS[side],side},usual:k?[]:tile.parts,parts:null}))
  return panes.map((pane,k)=>{
    const usual=mountedOn(tile,sideOf(pane.q),!k),site=new Site(b,row,tile,pane,usual)
    let parts=untouched?front.make(site):null
    if(site.lacking)parts=null
    if(parts)for(const change of mounts)parts=change(site,parts)??parts
    return {site,usual,parts}
  })
}
