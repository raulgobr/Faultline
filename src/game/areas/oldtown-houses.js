import {H,ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {fireEscape} from '../boroughs.js'
import {floorPlan} from '../floor-plan.js'
import {houseRoofs} from './oldtown-roofs.js'

// A row of old houses is one tower to the physics and several addresses to the
// eye: every house has its own bays, colour, windows, shop and roof. All that
// is mounted here belongs to a tile, so it goes where the tile goes.
const iron=0x2f3437,amber=0xffd08a
export const PAPER=7             // the param of a lantern of paper, see beds.js in the renderer
export const trimming=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})
const quarter=TAU/4
// Light colours are plaster, dark ones are bare brick. The facade shader draws
// the same line, see facade-walls.js.
export const plastered=color=>Math.max(color>>16,color>>8&255,color&255)>=0xc4
export const wallOf=color=>plastered(color)?M.PLAIN:M.BRICK

const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
// A quarter turn: 0 looks along +z, 1 +x, 2 -z, 3 -x, as in floor-plan.js.
export function sideOf(q){
  const n=vec(0,0,1).applyQuaternion(q)
  return Math.abs(n.x)>.5?(n.x>0?1:3):n.z>0?0:2
}

// Paper lanterns or bulbs on a wire from the wall to the middle of the lane.
// The house across the lane holds the other half.
export function lanternString(high,reach,kind='bulbs',sag=.9){
  const from=vec(0,high,.2),to=vec(0,high-sag,reach),out=[trimming(link(from,to,.035,iron,M.METAL))]
  const n=kind==='paper'?3:5
  for(let i=0;i<n;i++){
    const p=from.clone().lerp(to,(i+.7)/n)
    if(kind==='paper'){
      const hue=[0xc42410,0xd04812,0xc42410][i]
      out.push(trimming(part(0,p.y-.42,p.z,.56,.52,.56,hue,M.GLOW,ID,'ball',PAPER)),
        trimming(part(0,p.y-.14,p.z,.24,.07,.24,0x3a1a12,M.PLAIN,ID,'drum')),
        trimming(part(0,p.y-.71,p.z,.24,.07,.24,0x3a1a12,M.PLAIN,ID,'drum')))
    }else out.push(trimming(part(0,p.y-.12,p.z,.17,.2,.17,[0xffc877,0xffb45a][i&1],M.GLOW,ID,'ball')))
  }
  return out
}

export function windows(out,house,f,seed){
  const {trim,shutters,flowers}=house
  for(const s of [-1,1]){
    out.push(trimming(part(s*1.3,.6,.26,1.66,.13,.34,trim)),
      trimming(part(s*1.3,3.6,.235,1.7,.22,.26,trim)))
    if(shutters)for(const e of [-1,1])out.push(trimming(part(s*1.3+e*.98,2.08,.225,.46,2.72,.075,shutters)))
    if(flowers&&(seed+f+s)%3){
      const bloom=[0xc7324a,0xe06a86,0xd9a02e][(seed+f)%3]
      out.push(trimming(part(s*1.3,.82,.4,1.36,.22,.28,0x6d4630,M.WOOD)),
        trimming(part(s*1.3,1,.42,1.3,.22,.3,0x4d6b34,M.PLAIN,ID,'rock')),
        trimming(part(s*1.3+.2,1.05,.47,.8,.17,.24,bloom,M.PLAIN,ID,'rock')))
    }
  }
}
// A bay window over the door: glass on three sides between painted posts.
function oriel(out,house,f,levels){
  const {trim,color}=house
  out.push(part(0,2,.62,2.5,3.5,.9,trim),
    trimming(part(0,2.15,1.085,2.1,2.3,.03,0x24343d,M.GLASS)),
    trimming(part(-1.262,2.15,.64,.03,2.3,.6,0x24343d,M.GLASS)),
    trimming(part(1.262,2.15,.64,.03,2.3,.6,0x24343d,M.GLASS)),
    trimming(part(0,2.15,1.1,.1,2.3,.05,trim)),trimming(part(0,2.62,1.1,2.1,.08,.05,trim)),
    trimming(part(0,.55,1.09,2.2,.6,.05,color)))
  if(f===1)out.push(trimming(part(0,.12,.52,2.1,.26,.68,trim)))
  if(f===levels-1)out.push(trimming(part(0,3.84,.62,2.8,.2,1.1,0x4a4f52,M.METAL)))
}
export function cornice(out,trim){
  out.push(trimming(part(0,3.62,.3,5.22,.2,.28,trim)),part(0,3.88,.46,5.24,.26,.62,trim))
  for(let i=0;i<5;i++)out.push(trimming(part((i-2)*1.04,3.68,.42,.2,.22,.46,trim)))
}

// The ground floor: painted shop front with a board, a name, light and awning.
function shopFront(kit,out,house,{entry,at}){
  const {shop,trim}=house,board=shop?.board??iron
  out.push(trimming(part(0,3.3,.3,5.16,.6,.26,board)),trimming(part(0,3.68,.36,5.22,.16,.44,trim)),
    trimming(part(0,.24,.23,5.16,.48,.14,board)))
  if(!shop)return
  out.push(trimming(part(0,2.96,.44,4.2,.05,.09,amber,M.GLOW)))
  if(entry||at===1)out.push(kit.sign(shop.name,0,3.31,.445,Math.min(4.3,.44*shop.name.length),.42,shop.ink??0xf3e6c8))
  if(shop.awning&&!entry){
    const tilt=rot(.3)
    out.push(part(0,2.98,1.05,4.9,.09,1.62,shop.awning,M.PLAIN,tilt),
      trimming(part(0,2.63,1.84,4.9,.3,.05,shop.awning)))
    for(let i=-2;i<=2;i++)out.push(trimming(part(i*.98,3.035,1.05,.42,.02,1.6,0xefe6d2,M.PLAIN,tilt)),
      trimming(part(i*.98,2.63,1.872,.42,.29,.02,0xefe6d2)))
  }
  // A board on a bracket, to be read by those who walk along the houses.
  if(shop.blade&&at===0){
    out.push(trimming(part(-2.3,4.02,.75,.05,.05,1.1,iron,M.METAL)),part(-2.3,3.5,.86,.1,.86,1,shop.board))
    for(const s of [-1,1])out.push(kit.sign(shop.name,-2.3+s*.062,3.5,.86,.86,.24,0xf3e6c8,rot(0,s*quarter)))
  }
  if(shop.lanterns)for(const s of [-1,1])out.push(
    trimming(part(s*2.28,3.02,.62,.05,.05,.7,iron,M.METAL)),
    trimming(part(s*2.28,2.62,.82,.44,.52,.44,0xc42410,M.GLOW,ID,'ball',PAPER)),
    trimming(part(s*2.28,2.9,.82,.2,.07,.2,0x3a1a12,M.PLAIN,ID,'drum')))
}
// The glass keeps the number by which people, light and doors find it.
export function doors(out,house){
  const wood=house.door??0x4d2f22
  out.push(part(0,1.49,.55,3.23,2.98,.14,0x162632,M.GLASS,ID,'box',3),
    trimming(part(0,1.5,.64,.14,3,.08,wood)),trimming(part(0,2.42,.64,3.2,.1,.08,wood)))
  for(const s of [-1,1])out.push(trimming(part(s*1.62,1.5,.62,.2,3,.2,wood)),
    trimming(part(s*.82,.42,.635,1.36,.8,.06,wood)),trimming(part(s*.2,1.2,.7,.05,.5,.06,0xc9a25a,M.METAL)))
}

// Big fields of colour on a bare end wall, one piece per tile. The pattern is
// given as rows of letters from the top storey down, the letters as colours.
function mural(out,{rows,paint},f,levels,column){
  const line=rows[levels-1-f],hue=line&&paint[line[column%line.length]]
  if(hue===undefined)return
  out.push(trimming(part(0,2,.2,5.18,3.98,.045,hue.color??hue)))
  if(hue.disc!==undefined)out.push(trimming(part(0,2,.235,3.5,.03,3.5,hue.disc,M.PLAIN,rot(quarter),'drum')))
}

// Keeps panes and what carries, repainted and slimmer. Everything else that
// the towers of the island have at street level goes.
function strip(b,tile,f,house,party,brick=true){
  const kept=[]
  for(const a of tile.parts){
    if(isPane(a)){
      if(brick)a.param+=64
      a.color=house(a).color
      kept.push(a)
    }else if(a.pillar&&a.s.x<.2){
      if(party.includes(sideOf(a.q)))continue
      a.s=vec(.26,H,.44)
      a.color=house(a).color
      kept.push(a)
    }else if(a.pillar&&a.s.x>.4&&a.s.x<.5){
      a.color=house(a).trim
      a.mat=M.CONCRETE
      kept.push(a)
    }else if(a.pillar&&a.p.x===tile.p.x&&a.p.z===tile.p.z)kept.push(a)
    else if((a.pillar||a.structural)&&f===0&&!party.includes(sideOf(a.q))){
      a.color=a.pillar?house(a).trim:0x5b554c
      a.mat=M.CONCRETE
      kept.push(a)
    }
  }
  return kept
}

// The same for a single building of its own: repaints it and lists its panes
// with their storey, side, place along the wall and foot. `brick:false` keeps
// the front of its style, of dressed stone for example.
export function bare(b,{name,use,color,trim,fronts,party=[],brick=true}){
  const list=[],paint={color,trim}
  Object.assign(b,{use,name,residential:brick,startHeight:b.top,floorsAtStart:b.levels,fronts,
    neighborhood:'Lantern Quarter',shade:color,crown:[],pitched:true})
  for(const {f,tiles} of b.rows)for(const tile of tiles){
    if(!tile.wall)continue
    tile.parts=strip(b,tile,f,()=>paint,party,brick)
    for(const pane of tile.parts.filter(isPane)){
      const side=sideOf(pane.q),across=side%2?b.nz:b.nx
      list.push({tile,pane,f,side,i:side%2?tile.j:tile.i,across,mount:parts=>tile.parts.push(...placed(parts,vec(pane.p.x,b.base+f*H,pane.p.z),pane.q))})
    }
  }
  return list
}

// houses: from the lowest bay to the highest, {bays,color,trim,roof,...}
// fronts: sides with doors and shops, party: sides that touch a neighbour,
// strings: {side,reach,kind,high,sag,bays} lanterns across the lane.
export function dressHouses(kit,b,{name,use='housing',houses,fronts=[0,2],party=[],strings=[],murals=null}){
  const alongX=b.nx>=b.nz,owner=houses.flatMap(h=>Array(h.bays).fill(h))
  const offsets=owner.map((h,i)=>i-owner.indexOf(h))
  const bayOf=a=>Math.max(0,Math.min(owner.length-1,Math.floor(alongX?(a.p.x-b.x+b.w/2)/b.dx:(a.p.z-b.z+b.d/2)/b.dz)))
  const house=a=>owner[bayOf(a)]
  Object.assign(b,{use,name,residential:true,startHeight:b.top,floorsAtStart:b.levels,fronts,
    neighborhood:'Lantern Quarter',shade:houses[0].color,tints:owner.map(h=>h.color)})
  for(const {f,tiles} of b.rows)for(const tile of tiles){
    if(!tile.wall)continue
    tile.parts=strip(b,tile,f,house,party)
    for(const pane of tile.parts.filter(isPane)){
      const side=sideOf(pane.q),long=side%2===0===alongX,i=long?alongX?tile.i:tile.j:-1
      const out=[],own=house(pane),at=vec(pane.p.x,b.base+f*H,pane.p.z)
      if(party.includes(side)&&f<(murals?.from??99))continue
      if(!long&&murals?.side===side)mural(out,murals,f,b.levels,alongX?tile.j:tile.i)
      else if(f===0){
        const door=fronts.includes(side)&&(side%2?tile.j===Math.min(2,b.nz-1):tile.i===Math.min(2,b.nx-1))
        shopFront(kit,out,long?own:{...own,shop:null},{entry:door,at:long?offsets[i]:0})
        if(door)doors(out,own)
      }else if(long){
        const middle=offsets[i]===Math.floor((own.bays-1)/2),bow=own.bow&&middle&&fronts[0]===side
        if(bow)oriel(out,own,f,b.levels)
        else windows(out,own,f,b.index+i)
        if(own.escape&&middle&&!bow&&fronts.at(-1)===side)out.push(...placed(fireEscape(f),vec(0,2,0)))
      }else windows(out,own,f,b.index)
      if(f&&f===b.levels-1&&murals?.side!==side)cornice(out,own.trim)
      if(f===1&&long)out.push(trimming(part(0,.02,.24,5.22,.18,.3,own.trim)))
      if(long&&i>0&&owner[i-1]!==own){
        // The downpipe marks where one house ends and the next begins.
        const edge=(side===0||side===3?-1:1)*2.56
        out.push(trimming(part(edge,2,.29,.13,H,.13,0x6b6f6c,M.METAL)))
      }
      for(const {side:to,reach,kind,high=7.4,sag,bays} of strings){
        if(to===side&&long&&f===1&&(!bays||bays.includes(i)))out.push(...lanternString(high-H,reach,kind,sag))
      }
      tile.parts.push(...placed(out,at,pane.q))
    }
  }
  b.crown=houseRoofs(b,houses)
  // Its stairs lead to the roof only where that house has a flat one.
  const {core}=floorPlan(b),above=owner[alongX?core.i:core.j].roof
  b.pitched=above==='gable'||above==='eaves'
  return b
}
