import {H,ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {fireEscape} from '../boroughs.js'
import {closeMount} from '../close-bays.js'
import {floorPlan} from '../floor-plan.js'
import {model} from './east-models.js'
import {houseRoofs} from './oldtown-roofs.js'

// A row of old houses is one tower to the physics and several addresses to the
// eye: every house has its own bays, colour, windows, shop and roof. All that
// is mounted here belongs to a tile, so it goes where the tile goes.
const iron=0x2f3437,amber=0xffd08a
export const PAPER=7             // the param of a lantern of paper, see beds.js in the renderer
export const trimming=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})
const quarter=TAU/4,WALL=.18        // metres from the middle of a pane to the face of the wall
// Light colours are plaster, dark ones are bare brick. The facade shader draws
// the same line, see facade-walls.js.
export const plastered=color=>Math.max(color>>16,color>>8&255,color&255)>=0xc4
export const wallOf=color=>plastered(color)?M.PLAIN:M.BRICK

// A model on the wall of a bay, in its colour. Fittings go with the wall.
const onWall=(name,color,{z=WALL,x=0,y=0,mat=M.PLAIN}={})=>model(name,color,mat,{at:vec(x,y,z)})
const fitting=(...a)=>trimming(onWall(...a))
// These houses bring their own sills and hoods, see masonry-bays.js.
closeMount((site,parts)=>site.b.ownStreet?parts.filter(a=>a.shape!=='brickTrim'):parts)

const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
// A quarter turn: 0 looks along +z, 1 +x, 2 -z, 3 -x, as in floor-plan.js.
export function sideOf(q){
  const n=vec(0,0,1).applyQuaternion(q)
  return Math.abs(n.x)>.5?(n.x>0?1:3):n.z>0?0:2
}

// Paper lanterns or bulbs on a wire from the wall to the middle of the lane.
// The house across the lane holds the other half.
export function lanternString(high,reach,kind='bulbs',sag=.9){
  if(kind!=='paper'){
    const at=vec(0,high,.2),size={at,sy:sag/1.5,sz:reach/11.6}
    return [trimming(model('bulbString',iron,M.METAL,size)),trimming(model('bulbStringLit',0xffc06a,M.GLOW,size))]
  }
  const out=[trimming(model('paperString',0x3a1a12,M.PLAIN,{at:vec(0,high,.2),sy:sag/.9,sz:reach/4}))]
  for(let i=0;i<3;i++){
    const t=(i+.7)/3
    out.push(trimming(part(0,high-sag*(2*t-t*t)-.42,.2+(reach-.2)*t,.56,.52,.56,[0xc42410,0xd04812,0xc42410][i],M.GLOW,ID,'ball',PAPER)))
  }
  return out
}

export function windows(out,house,f,seed){
  const {trim,shutters,flowers}=house
  out.push(fitting('bayTrim',trim))
  if(shutters)out.push(fitting('bayShutters',shutters))
  if(flowers)for(const s of [-1,1])if((seed+f+s)%3)
    out.push(fitting('flowerBox',[0xc7324a,0xe06a86,0xd9a02e][(seed+f)%3],{x:s*1.3,y:.66,z:WALL+.04}))
}
// A bay window over the door: glass on three sides between painted posts.
function oriel(out,house,f,levels){
  const {trim}=house
  out.push(onWall('oriel',trim))
  if(f===1)out.push(fitting('orielFoot',trim))
  if(f===levels-1)out.push(fitting('orielRoof',0x5f8a78,{mat:M.METAL}))
}
export function cornice(out,trim){
  out.push(onWall('oldCornice',trim))
}

// The ground floor: painted shop front with a board, a name, light and awning.
function shopFront(kit,out,house,{entry,at}){
  const {shop,trim}=house,board=shop?.board??iron
  out.push(fitting('shopBoard',board),fitting('shopRiser',board))
  if(!shop)return
  out.push(fitting('shopLamps',amber,{mat:M.GLOW}))
  if(entry||at===1)out.push(kit.sign(shop.name,0,3.31,.445,Math.min(4.3,.44*shop.name.length),.42,shop.ink??0xf3e6c8))
  if(shop.awning&&!entry)out.push(onWall('awning',shop.awning))
  // A board on a bracket, to be read by those who walk along the houses.
  if(shop.blade&&at===0){
    out.push(model('bladeSign',shop.board,M.PLAIN,{at:vec(-2.3,3.5,.86)}))
    for(const s of [-1,1])out.push(kit.sign(shop.name,-2.3+s*.058,3.5,.86,.8,.24,0xf3e6c8,rot(0,s*quarter)))
  }
  if(!shop.lanterns)return
  out.push(fitting('lanternArms',iron,{mat:M.METAL}))
  for(const s of [-1,1])out.push(trimming(part(s*2.28,2.64,.8,.44,.5,.44,0xc42410,M.GLOW,ID,'ball',PAPER)))
}
// The glass keeps the number by which people, light and doors find it.
export function doors(out,house){
  const wood=house.door??0x4d2f22
  out.push(part(0,1.49,.55,3.23,2.98,.14,0x162632,M.GLASS,ID,'box',3),
    trimming(model('shopDoor',wood,M.PLAIN,{at:vec(0,0,.62)})))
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
  Object.assign(b,{use,name,ownStreet:true,residential:brick,startHeight:b.top,floorsAtStart:b.levels,fronts,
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
  Object.assign(b,{use,name,ownStreet:true,residential:true,startHeight:b.top,floorsAtStart:b.levels,fronts,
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
      if(f===1&&long)out.push(fitting('belt',own.trim,{y:.02,z:.24}))
      if(long&&i>0&&owner[i-1]!==own){
        // The downpipe marks where one house ends and the next begins.
        const edge=(side===0||side===3?-1:1)*2.56
        out.push(fitting('oldPipe',0x6b6f6c,{x:edge,z:.29,mat:M.METAL}))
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
