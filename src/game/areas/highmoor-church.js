import {MAT as M,part,vec} from '../common.js'
import {model} from './east-models.js'
import {box,fine,member,slope,turned,turnBox} from './hills-carpentry.js'
import {moor} from './highmoor-models.js'

// The chapel over the square. Its front, the tower, looks along +z; the nave
// lies behind it. The bell is a member of its own: it hangs in the belfry and
// falls out of it when that breaks.
const WHITE=0xf0ebde,SLATE=0x4b525a,COPPER=0x4c7466,BRONZE=0x9a7434,OAK=0x7c5a3c
const W=8.8,BAYS=3,BAY=5.6,HIGH=4.6,RISE=5,BACK=-2
export const BELL_HIGH=13.7
export function chapel(){
  const members=[],end=BACK-BAYS*BAY
  members.push(member('shaft',[moor('moorShaft',WHITE)],7.5,[box(0,6,0,4,12,4)],[],{hp:210}),
    member('belfry',[moor('moorBelfry',WHITE,M.PLAIN,{at:vec(0,12,0)})],2.2,[box(-1.6,13.8,-1.6,.7,3.6,.7),box(1.6,13.8,-1.6,.7,3.6,.7),box(-1.6,13.8,1.6,.7,3.6,.7),box(1.6,13.8,1.6,.7,3.6,.7),box(0,15.3,0,3.9,.6,3.9)],['shaft'],{hp:84}),
    member('bell',[model('churchBell',BRONZE,M.METAL,{at:vec(0,BELL_HIGH-.35,0)}),part(0,14.95,0,2.6,.2,.2,OAK,M.WOOD)],.9,[box(0,13.7,0,1.5,1.5,1.5)],['belfry'],{hp:260}),
    member('steeple',[moor('moorSteeple',COPPER,M.PLAIN,{at:vec(0,15.6,0)})],1.7,[box(0,16.8,0,3.2,2.4,3.2),box(0,20.4,0,1.9,4.8,1.9),box(0,25.2,0,.9,4.8,.9)],['belfry'],{hp:62}))
  // The nave: a wall to a bay on each side, two ends, and slopes over them.
  for(const s of [-1,1])for(let n=0;n<BAYS;n++){
    const z=BACK-(n+.5)*BAY
    members.push(member((s>0?'R':'L')+n,turned([moor('moorNave',WHITE)],s>0?1:3,s*W/2,z),2.1,[box(s*W/2,HIGH/2,z,.5,HIGH,BAY)],[],{hp:88}))
  }
  for(const [id,z,k] of [['front',BACK-.25,0],['apse',end+.25,2]])members.push(member(id,turned([moor('moorNave',WHITE,M.PLAIN,{sx:W/BAY}),part(0,HIGH+RISE/2,0,W,RISE,.4,WHITE,M.PLAIN,undefined,'gable')],k,0,z),2.6,
    [box(0,HIGH/2,z,W,HIGH,.5),box(0,HIGH+RISE*.24,z,W*.7,RISE*.48,.4)],[],{hp:92}))
  const long=BAYS*BAY/2,look={roof:SLATE,trim:WHITE,shingles:true,sheet:4.4,ridge:SLATE}
  for(const s of [-1,1])for(const n of [0,1]){
    // Along the eave x runs towards -z on the right and towards +z on the left.
    const z0=BACK-(n+1)*long-(n?.5:0),z1=BACK-n*long,[x0,x1]=s>0?[-z1,-z0]:[z0,z1],k=s>0?1:3
    const sheet=slope({x0,x1,eaveY:HIGH-.55,eaveZ:W/2+.55,ridgeY:HIGH+RISE+.05,look,ends:s>0?[0,n]:[n,0],cap:s>0})
    const parts=turned(sheet.parts,k)
    if(s<0)parts.push(...turned([moor('moorSnow',0xf1f5f8,M.PLAIN,{at:sheet.hull.p.clone().add(vec(.6,-.9,.12)),q:sheet.hull.q,sx:1.1,sy:.7})],k))
    members.push(member((s>0?'roofR':'roofL')+n,parts,1.5,[turnBox(sheet.hull,k)],[(s>0?'R':'L')+n*2,n?'apse':'front','pews'],{needs:2,hp:58}))
  }
  const middle=BACK-BAYS*BAY/2,pews=[part(0,.09,middle,W-.5,.06,BAYS*BAY-.6,0x8a857b,M.CONCRETE),part(0,.75,end+2.2,2.2,1.1,1,OAK,M.WOOD)]
  const beams=[-3.6,0,3.6].map(z=>box(0,HIGH-.1,middle+z,W-.5,.26,.26))
  pews.push(...beams.map(({p,s})=>part(p.x,p.y,p.z,s.x,s.y,s.z,OAK,M.WOOD)))
  for(let i=0;i<6;i++)for(const s of [-1,1])pews.push(fine(part(s*2.2,.45,middle+4.6-i*1.7,3,.08,.42,OAK,M.WOOD)),fine(part(s*2.2,.7,middle+4.84-i*1.7,3,.86,.06,OAK,M.WOOD)))
  members.push(member('pews',pews,1.6,[...beams,box(-2.2,.5,middle+.4,3,1,9.6),box(2.2,.5,middle+.4,3,1,9.6)],[],{hp:90}))
  return {name:'Highmoor chapel',category:'structure',members,bell:{id:'bell',at:vec(0,14.95,0)}}
}
