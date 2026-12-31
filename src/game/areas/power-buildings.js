import {vec,part,placed,rot,ID,H,TAU,MAT as M} from '../common.js'
import {entrances} from '../floor-plan.js'
import {SHEET,cladding,pale} from './power-coal.js'
import {isSheet} from '../close-bays.js'
import {piece} from './power-models.js'

// The buildings of the power block. They are towers like any other, with
// floors, stairs and rooms, in a skin of corrugated steel instead of windows.
export const HALL=200           // a tall strip of glass in every bay, see plant.js
const steel=0x4e595e,dark=0x32393d,concrete=0xa7a196,glass=0x162632,brass=0xb9b49f,red=0x9c3a2a,yellow=0xc99a35
const half=TAU/4
const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const cosmetic=a=>Object.assign(a,{cosmetic:true})
const trim=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})

// A bay within a few dozen metres, see close-bays.js: real sheets on their rails, bars
// around every pane, and what hangs on the wall of a works. `at` counts the bays from
// the left, so that pipes and ladders run on from storey to storey.
function closeUp(site){
  const {pane,usual,f,at,n}=site,glazed=pane.param>=HALL,kind=usual.find(a=>a.foot)?.foot
  const wall={...pane,p:site.p,s:vec(5.2,H,.36),shape:!glazed?'pwSheet':site.dice(1)<.3?'pwGlazedOpen':'pwGlazed'}
  const steelwork=(name,color=steel,x=0)=>piece(name,color,{at:vec(x)}),list=[]
  if(kind==='roller')list.push(steelwork('pwRoller',usual.find(a=>a.foot&&a.mat===M.LOUVER)?.color??steel))
  else if(kind==='door')list.push(steelwork('pwDoor'))
  else if(kind)list.push(steelwork('pwPlinth'))
  const ladder=!glazed&&n>3&&at===1&&f>0
  if(at%3===2&&(f||kind==='plinth'))list.push(steelwork('pwDownpipe',steel,2.33))
  if(ladder)list.push(steelwork('pwWallLadder'))
  else if(!glazed&&f>1&&site.dice(2)<.16)list.push(steelwork('pwGrille',0x7f8b90))
  if(!glazed&&f===1&&n>3)list.push(steelwork('pwTrays'))
  return [wall,...usual.filter(a=>!isSheet(a)&&(!a.foot||a.foot==='door')),...site.place(list)]
}
// One storey of the wall. `kind` picks the material, `color` its paint.
export const skin=(color,kind=SHEET)=>({color,kind,mat:M.LOUVER,close:{make:closeUp}})

// Takes the shop fronts and windows off a building and puts a skin on. `rows`
// gives one skin a storey; storeys that share the same object are drawn as one
// sheet from afar, see exterior() in tower-parts.js.
export function clad(b,rows,shade){
  const doors=entrances(b)
  b.shade=shade
  b.plain=true
  for(const row of b.rows){
    const cover=row.skin=rows[Math.min(row.f,rows.length-1)]
    for(const tile of row.tiles)if(tile.wall){
      const parts=[]
      for(const a of tile.parts){
        if(isPane(a)){
          parts.push({...part(a.p.x,a.p.y,a.p.z,a.s.x,a.s.y,a.s.z,cover.color,cover.mat,a.q,'box',cover.kind+row.f),skin:true})
          if(!row.f)parts.push(...foot(b,tile,a,doors))
        }else if(a.pillar||a.structural)parts.push(a)
      }
      tile.parts=parts
    }
  }
}
// The street level: a concrete plinth, a door where the plan has one, and
// roller doors in some of the other bays.
function foot(b,tile,pane,doors){
  const n=vec(0,0,1).applyQuaternion(pane.q),side=Math.abs(n.x)>.5?n.x>0?1:3:n.z>0?0:2
  const door=doors.some(d=>d.side===side&&d.i===tile.i&&d.j===tile.j),index=side%2?tile.j:tile.i,count=side%2?b.nz:b.nx
  const list=[]
  let kind='door'
  if(door)list.push(
    part(0,1.49,.28,3.23,2.98,.14,glass,M.GLASS,ID,'box',3),
    part(0,1.5,.371,.105,3,.086,steel,M.METAL),
    trim(part(-1.6,1.48,.36,.111,2.96,.14,steel,M.METAL)),trim(part(1.6,1.48,.36,.111,2.96,.14,steel,M.METAL)),
    trim(part(.17,1.25,.47,.064,.63,.1,brass,M.METAL)),
    part(0,3.3,.9,4.2,.2,1.5,yellow,M.METAL),cosmetic(part(0,3.17,.9,2.6,.06,.12,0xffdb9c,M.GLOW)))
  else{
    kind=index%2===1&&index<count-1?'roller':'plinth'
    if(kind==='roller')list.push(
      cosmetic(part(0,1.85,.25,4.1,3.5,.16,side===3?red:0x7b8a8f,M.LOUVER)),
      cosmetic(part(0,3.75,.3,4.5,.3,.3,steel,M.METAL)),cosmetic(part(-2.15,1.85,.28,.2,3.7,.24,yellow,M.METAL)),cosmetic(part(2.15,1.85,.28,.2,3.7,.24,yellow,M.METAL)))
    else list.push(cosmetic(part(0,.55,.23,pane.s.x,1.1,.18,concrete,M.CONCRETE)))
  }
  return placed(list,vec(pane.p.x,b.base,pane.p.z),pane.q).map(a=>Object.assign(a,{foot:kind}))
}

function parapet(b,parts,color){
  for(const s of [-1,1])parts.push(part(0,.45,s*(b.d/2-.14),b.w+.1,1,.34,color,M.METAL),part(s*(b.w/2-.14),.45,0,.34,1,b.d,color,M.METAL))
}
const roof=(b,parts)=>{b.crown=placed(parts,vec(b.x,b.top,b.z))}

// The turbine hall: long and low, with glass strips from the crane rail down
// and a ventilator along its ridge.
export function hallRoof(b){
  const parts=[],long=b.d-4.2
  parapet(b,parts,steel)
  parts.push(part(2.2,1.1,0,6.4,2.2,long,0x8b9ca3,M.LOUVER),part(2.2,2.35,0,7.4,.3,long+.6,steel,M.METAL))
  for(let i=-2;i<=2;i++)parts.push(part(-5.6,.55,i*5.2,2.2,1.1,2.2,0xb5b7b2,M.LOUVER),trim(part(-5.6,1.15,i*5.2,1.7,.1,1.7,0x353942,M.VENT,ID,'drum')))
  roof(b,parts)
}
// The boiler house: a block nine storeys high with pipes that blow off steam,
// the bunkers under a smaller storey, and the name of the works.
export function boilerRoof(b,sign){
  const parts=[]
  parapet(b,parts,steel)
  parts.push(part(3,2.3,0,12,4.6,b.d-3,cladding,M.LOUVER,ID,'box',SHEET),part(3,4.75,0,12.6,.3,b.d-2.4,pale,M.METAL))
  for(const z of [-7,-3.5,0,3.5,7])parts.push(part(-7.4,1.8,z,.75,3.6,.75,0xb9c0bf,M.METAL,ID,'drum'),trim(part(-7.4,3.75,z,1,.35,1,dark,M.METAL,ID,'drum')))
  for(const z of [-8.5,8.5])parts.push(part(3,6.1,z,2.6,2.6,2.6,0x8b999c,M.VENT,ID,'barrel'))
  if(sign){
    // Letters taller than a man, on a frame along the edge towards the city.
    const x=-b.w/2+.5
    for(let i=-3;i<=3;i++)parts.push(part(x+.5,2.6,i*3.9,.18,5.2,.18,steel,M.METAL),part(x+1.3,1.6,i*3.9,.14,3.8,.14,steel,M.METAL,rot(0,0,.42)))
    for(const y of [1.3,3.1,4.9])parts.push(part(x+.42,y,0,.14,.14,b.d-1,steel,M.METAL))
    parts.push({...sign,p:vec(x+.28,3.1,0),q:rot(0,-half)})
  }
  roof(b,parts)
}
export function plainRoof(b,color=steel){
  const parts=[]
  parapet(b,parts,color)
  parts.push(part(b.w*.24,.8,b.d*.2,2.8,1.6,2.6,0xb5b7b2,M.LOUVER),part(-b.w*.3,.55,-b.d*.25,2.2,1.1,1.6,0x949491,M.LOUVER))
  roof(b,parts)
}
// Steel between two halls that stand a passage apart. It hangs on the storeys
// of the first, and leaves the ground free.
export function join(b,gap,cover){
  for(const row of b.rows)if(row.f)for(const t of row.tiles)if(t.j===b.nz-1&&(t.i===0||t.i===b.nx-1)){
    const s=t.i?1:-1
    t.parts.push({...part(b.x+s*(b.w/2-.5),t.p.y,b.z+b.d/2+gap/2,.24,H,gap,cover.color,cover.mat,ID,'box',SHEET+row.f),skin:true,joint:true})
  }
}
